/**
 * Eco Corazón · Level 1 Ultrasound & Probe Movement Trainer
 * Orchestrates:
 * - 3 Independent Layers (Surface, Structures, Probe & Beam)
 * - English Probe Movements (Slide, Rotate, Tilt, Rock, Compress) + Individual Axis Locks + Live Demos
 * - Real NIH HRA v1.3 18-mesh cardiac atlas + Anatomical Pericardium + Bilobar Liver + Compressible Vessels
 * - Real-time Floating Ultrasound Monitor (Draggable, Collapsible, Resizable, Marker L/R, Gain, Depth, Freeze)
 * - Live Educational Hover Tooltips over UI controls, 3D parts (including Notch), and 2D ultrasound structures
 */

import { decodeAtlasGzip, computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261220g";
import { evaluateCardiacCycle } from "../lib/cardiac-cycle.mjs?v=20261220g";
import { createPose, applyProbeControls } from "../lib/probe-geometry.mjs?v=20261220g";
import {
  PROBE_SPECS,
  buildThoraxSurfaceStructures,
  buildRightArmSurfaceStructures,
  buildFlatPhantomSurfaceStructures,
  buildRightArmStructures,
  rightArmVolarSurfaceZ,
  buildPericardiumAndLiverStructures,
  buildProbeModel,
  transformLocalToWorldMesh,
  applyCompressionAndPulse,
} from "./mesh-builders.js?v=20261220g";
import {
  initCardiopulmonaryKinematics,
  updateCardiopulmonaryHeart,
  applyThoraxRespiration,
  evaluateRespiration,
} from "./cardiopulmonary-kinematics.js?v=20261220g";
import { Viewport3D } from "./webgl3d.js?v=20261220g";
import { initFloatingMonitor } from "./monitor-window.js?v=20261220g";
import { AxisGizmo } from "./axis-gizmo.js?v=20261220g";
import {
  buildProbeGizmoItems,
  buildWindowSpotItems,
  buildSurfaceBlenderGizmo,
  buildThoraxContactHaloItem,
} from "./probe-gizmo.js?v=20261220g";
import { TOOLTIPS, lookupStructureTooltip } from "./tooltip-catalog.js?v=20261220g";
import { StylusOverlayLayer } from "../lapiz-spen-simulado/spen-overlay-layer.js?v=20261220g";
import { NotesCaptureStudio } from "../notas-captura-spen/notes-capture-studio.js?v=20261220g";
import { UltrasoundMonitorConsole } from "../monitor-ecografia-real/monitor-console.js?v=20261220g";
import { DualScreenMonitorBridge } from "../monitor-ecografia-real/dual-screen-bridge.mjs?v=20261220g";
import { UniversalTvCastBridge } from "../monitor-ecografia-real/tv-cast-bridge.mjs?v=20261220g";
import { ThoraxSurfaceField } from "../superficie-torax/thorax-surface-field.mjs?v=20261220g";
import { CENTERLINE_STYLE } from "../transductor/transductor-specs.mjs?v=20261220g";
import { initA5cCoach } from "../coach-a5c/a5c-coach-ui.js?v=20261220g";

const $ = (id) => document.getElementById(id);
const thoraxSurfaceField = new ThoraxSurfaceField();
let a5cCoachController = null;
let lastThoraxContact = null;
let rawAcousticWindowsList = [];

// =============================================================================
// APPLICATION STATE
// =============================================================================
const state = {
  activeLab: "orientation", // orientation | thorax | tte
  activeWindowId: "plax", // plax | psax_ao | psax_mv | psax_pm | a4c | a5c | subx_4c | subx_ivc
  thoraxExploreMode: false, // Free-gliding thorax window-discovery exercise
  thoraxReliefView: false,  // Sculpted body-relief emphasis mode on skin layer
  discoveredWindows: { parasternal: false, apical: false, subxiphoid: false },
  forearmLevel: "mid", // arm | cubital | mid | wrist
  isolatedLayer: "all", // all | l1 | l2 | l3

  // Visual Style & Personalization (Atlas HD + Hyrule + 4 more palettes, saved in localStorage)
  visualStyle: "hyrule", // atlas | hyrule | zonai | paper | anime | soft
  accentColor: "default", // default | sapphire | amber | coral | violet
  uiDensity: "normal", // normal | compact
  showInk: true,
  inkWidthScale: 0.85,
  detailStrength: 0.82, // 0..1 procedural bone/cartilage/myocardium/diaphragm detail
  thoraxOpacity: 1.0, // 0.2..1.0 ribcage/sternum/cartilage opacity (X-ray mode <= 0.40)
  lightPreset: "anatomical", // anatomical | dramatic | soft
  sliceContourColor: "gold", // gold | cyan | tissue
  sliceContourMode: "xray", // xray (visible inside heart, occluded by anterior ribs) | surface
  tooltipMode: "autofade", // autofade | always | off
  tooltipHoldSec: 2.2,
  tooltipQuietDuringProbe: true,
  gizmoMode: "isolated", // isolated (1 ring per axis) | free (all 3 rings)
  gizmoScale: 0.78,
  gizmoOpacity: 0.85,
  showProbeGizmo: true,
  showWindowSpots: true,
  mechTelemetry: true,
  mechEcgCine: true,
  mechTgc8Filters: true,
  mechMMode: true,
  touchPadVisible: true,
  touchPadLayout: "bottom", // bottom | left | right
  hoverAxisGizmo: null, // temporarily previews Blender gizmo when hovering a movement slider

  // Layer 1: Surface
  showSurface: true,
  surfaceType: "phantom", // phantom | neck (Right Forearm) | thorax
  surfaceLocked: true,
  autoAlignToSurface: true, // Keep Structures underneath & Probe flush on top!
  surfaceOpacity: 0.28,
  surfaceTransform: { rx: 0, ry: 0, rz: 0, tx: 0, ty: 0, tz: 0, scale: 1.0 },
  surfaceEditTool: "grab", // grab | rotate | scale | pan | orbit
  surfaceAxis: "free", // free | x | y | z
  showRibs: true,
  showCartilage: true,
  showSternum: true,
  showSkin: true,

  // Layer 2: Structures
  showStructures: true,
  anatomyPack: "vessels", // vessels (Right Forearm Netter) | heart (NIH + Netter)
  structLocked: true,
  structTransform: { rx: 0, ry: 0, rz: 0, tx: 0, ty: 0 },
  showIjv: true, // Superficial veins (Cephalic, Basilic, Median Cubital)
  showCca: true, // Deep arteries (Brachial, Radial, Ulnar) + paired Venae Comitantes
  showNerves: true, // Median, Ulnar & Radial Nerves
  showMuscles: true, // Real skeletal muscle compartments & tendons (Netter Lám. 419-437)
  showTrachea: true, // Upper limb bones (Humerus, Radius, Ulna & Interosseous Membrane)
  showHeartNih: true,
  showPericardium: true,
  showLiver: true,
  showNetterExtras: true, // Coronary Sinus + Moderator Band
  showDiaphragm: true, // Diaphragmatic dome
  showLungs: false, // Bilateral lung pleura with cardiac notch (air artifact)
  playPulse: true,
  bpm: 72,
  cyclePhase: 0.18,
  playResp: true,
  respRate: 14, // 14 breaths/min (~4.3s cycle, I:E = 1:2)
  respPhase: 0.0,

  // Layer 3: Probe & Movements (English names)
  showProbe: true,
  showBeam: true,
  sliceCut3D: false,
  showSliceContours3D: true,
  showNotchPin: true,
  showCenterLine: true,
  probeType: "linear", // linear | phased | curvilinear
  probeFixed: false,
  savedProbePose: null,
  soloAxis: null, // null | slide | rotate | tilt | rock | compress
  moves: {
    slideX: 0,
    slideY: 0,
    rotate: 0,
    tilt: 0,
    rock: 0,
    compress: 0, // 0..100%
  },
  targetMoves: {
    slideX: 0,
    slideY: 0,
    rotate: 0,
    tilt: 0,
    rock: 0,
    compress: 0,
  },
  locks: {
    slide: false,
    rotate: false,
    tilt: false,
    rock: false,
    compress: false,
  },
  activeDemo: null, // null | slide | rotate | tilt | rock | compress
  demoTime: 0,
  gestureMode: "orbit", // orbit | slide | rotate | tilt | rock | compress
  uiDirty: false,

  // Ultrasound Monitor (Real B-Mode & Color Doppler Console)
  markerSide: "left", // left | right
  gain: 1.0,
  depthCm: 5.5,
  isFrozen: false,
  showLabels2D: true,
  labelMode2D: "margin", // "margin" | "hover" | "off"
  tgcNear: 1.0,
  tgcMid: 1.0,
  tgcFar: 1.0,
  dynamicRangeDb: 55,
  focusCm: 2.4,
  chroma: "gray", // gray | amber | ice | gold
  colorDoppler: false,
  tourniquet: false,
  useGel: true,
  monitorQuality: "hd", // standard | hd | ultra

  // Camera
  camera: {
    yaw: 0.38,
    pitch: 0.32,
    distance: 21.5,
    target: [0, 0, 2.2],
  },

  hoveredId: null,
};

// Organic Anime / Medical Illustration pigment palette for NIH HRA v1.3 18-piece heart
const ORGANIC_HEART_PALETTE = {
  lv: [0.85, 0.33, 0.34],
  rv: [0.76, 0.36, 0.42],
  la: [0.88, 0.44, 0.46],
  ra: [0.64, 0.37, 0.50],
  septum: [0.79, 0.31, 0.34],
  papillary: [0.72, 0.27, 0.31],
  aorta: [0.92, 0.31, 0.28],
  desc_aorta: [0.86, 0.29, 0.28],
  pulmonary: [0.43, 0.56, 0.84],
  pulmonary_veins: [0.88, 0.41, 0.44],
  svc: [0.31, 0.54, 0.86],
  ivc: [0.28, 0.51, 0.82],
  coronaries: [0.95, 0.38, 0.32],
  cardiac_veins: [0.33, 0.58, 0.88],
  mitral: [0.95, 0.89, 0.76],
  aortic_valve: [0.96, 0.90, 0.77],
  tricuspid: [0.93, 0.87, 0.75],
  pulmonary_valve: [0.92, 0.88, 0.78],
};

// =============================================================================
// ASSETS & GEOMETRY CACHES
// =============================================================================
const surfaceSets = {
  phantom: buildFlatPhantomSurfaceStructures(),
  neck: buildRightArmSurfaceStructures(),
  thorax: buildThoraxSurfaceStructures(),
};

const vesselStructures = buildRightArmStructures();
const extraHeartStructures = [
  ...buildPericardiumAndLiverStructures(),
];
let nihHeartStructures = [];
let nihKinematicsData = null;

const probeModels = {
  linear: buildProbeModel("linear"),
  phased: buildProbeModel("phased"),
  curvilinear: buildProbeModel("curvilinear"),
};

// =============================================================================
// 5 ECHOCARDIOGRAPHIC ACOUSTIC WINDOWS (CALIBRATED TO NIH HEART + ANGIOTAC RIBS)
// =============================================================================
const CHEST_WINDOW_SPOTS = [
  {
    id: "parasternal",
    defaultWin: "plax",
    label: "1. Paraesternal (PLAX / PSAX)",
    position: [2.2, 1.8, 8.95],
    normal: [0.16, 0.08, 0.98],
    tooltipKey: "win_plax",
    windows: ["plax", "psax_ao", "psax_mv", "psax_pm"],
  },
  {
    id: "apical",
    defaultWin: "a4c",
    label: "2. Apical (A4C / A5C)",
    position: [7.6, -4.8, 6.2],
    normal: [0.64, -0.35, 0.68],
    tooltipKey: "win_a4c",
    windows: ["a4c", "a5c"],
  },
  {
    id: "subxiphoid",
    defaultWin: "subx_4c",
    label: "3. Subxifoidea (4C / VCI)",
    position: [-2.1, -11.3, 6.1],
    normal: [-0.08, -0.56, 0.82],
    tooltipKey: "win_subx",
    windows: ["subx_4c", "subx_ivc"],
  },
];

const WINDOW_GUIDE_META = {
  plax: {
    place: "3.º–4.º espacio intercostal izq., borde esternal",
    notch: "Hombro derecho (10–11 h)",
    see: "VD arriba, septo continuo con aorta, válvula aórtica, mitral, VI y AI.",
    tip: "Prueba <strong>W · Rotate +90°</strong> (o el botón PSAX) para rotar a Paraesternal Eje Corto.",
    cam: { yaw: 0.42, pitch: 0.16, distance: 37.0, target: [2.2, -1.5, 0.5] },
    chestPullCm: 2.0,
    depthCm: 17.0,
    showLiver: false,
  },
  psax_ao: {
    place: "3.º–4.º EIC izq. · Rotate +90° desde PLAX (nivel basal)",
    notch: "Hombro izquierdo (1–2 h)",
    see: "Válvula aórtica central (3 velos), AI atrás, AD, tricúspide y arteria pulmonar.",
    tip: "Usa <strong>E · Tilt</strong> hacia el ápex para barrer de Aórtica → Mitral → Papilares.",
    cam: { yaw: 0.36, pitch: 0.24, distance: 36.5, target: [2.0, -1.0, 0.5] },
    chestPullCm: 1.9,
    depthCm: 16.5,
    showLiver: false,
  },
  psax_mv: {
    place: "3.º–4.º EIC izq. · Rotate +90° desde PLAX (nivel mitral)",
    notch: "Hombro izquierdo (1–2 h)",
    see: "VI circular rodeando ambos velos mitrales («boca de pez») y VD semilunar arriba.",
    tip: "Usa <strong>E · Tilt</strong> arriba/abajo para comparar Aórtica, Mitral y Papilares.",
    cam: { yaw: 0.40, pitch: 0.20, distance: 36.5, target: [2.0, -1.2, 0.5] },
    chestPullCm: 2.0,
    depthCm: 16.5,
    showLiver: false,
  },
  psax_pm: {
    place: "3.º–4.º EIC izq. · Eje corto inclinado al ápex",
    notch: "Hombro izquierdo (1–2 h)",
    see: "Anillo del VI en «dona» con músculos papilares, septo y VD anterior.",
    tip: "Desliza hacia el 5.º EIC lateral (o pulsa <strong>A4C</strong>) para pasar a ventana Apical.",
    cam: { yaw: 0.42, pitch: 0.16, distance: 36.5, target: [2.0, -1.5, 0.5] },
    chestPullCm: 1.7,
    depthCm: 16.0,
    showLiver: false,
  },
  a4c: {
    place: "5.º espacio intercostal izq., línea medioclavicular (ápex)",
    notch: "Izquierda del paciente / camilla (3 h)",
    see: "Las 4 cámaras simultáneas (VI y VD arriba; AI y AD abajo) + mitral y tricúspide.",
    tip: "Desde A4C usa <strong>E · Tilt</strong> anterior (o pulsa <strong>A5C</strong>) para abrir la válvula aórtica.",
    cam: { yaw: 0.88, pitch: -0.05, distance: 36.0, target: [3.2, -2.2, 0.8] },
    chestPullCm: 1.4,
    depthCm: 19.5,
    showLiver: false,
  },
  a5c: {
    place: "Mismo apoyo apical (5.º EIC) con cola del transductor más baja",
    notch: "Izquierda del paciente (3 h)",
    see: "Las 4 cámaras + TSVI y válvula/raíz aórtica en el centro («5.ª cámara»).",
    tip: "Activa <strong>PW</strong> en el monitor ECO 2D y arrastra el Gate <strong>[=]</strong> en vivo por el TSVI (-5 mm de la válvula aórtica).",
    cam: { yaw: 0.92, pitch: -0.10, distance: 36.0, target: [3.2, -2.2, 0.8] },
    chestPullCm: 1.2,
    depthCm: 21.0,
    showLiver: false,
  },
  subx_4c: {
    place: "Epigastrio bajo apófisis xifoides, haz hacia hombro izquierdo",
    notch: "Izquierda del paciente (3 h)",
    see: "Hígado real arriba como ventana acústica → VD, AD, septo interauricular, VI y AI.",
    tip: "Desde Subx 4C pulsa <strong>W · Rotate −90°</strong> (o <strong>Subx VCI</strong>) para ver la Vena Cava Inferior.",
    cam: { yaw: 0.24, pitch: -0.34, distance: 38.0, target: [0.5, -5.2, 0.8] },
    chestPullCm: 0.6,
    depthCm: 21.0,
    showLiver: true,
  },
  subx_ivc: {
    place: "Epigastrio subxifoideo · Rotate −90° antihorario desde Subx 4C",
    notch: "Cabeza del paciente (12 h)",
    see: "Corte longitudinal hepático mostrando la VCI real entrando a la aurícula derecha.",
    tip: "Usa <strong>E · Tilt</strong> suavemente derecha/izquierda para comparar VCI vs. Aorta abdominal.",
    cam: { yaw: -0.30, pitch: -0.28, distance: 38.0, target: [-1.2, -5.8, 0.8] },
    chestPullCm: 0.5,
    depthCm: 21.0,
    showLiver: true,
  },
};

const cardiacWindowPoses = new Map();
let currentHeartBasePose = createPose([2.8, 1.35, 8.95], [0.95, -0.55, 0.25], [-0.54, 0.78, -0.26]);
let targetHeartBasePose = currentHeartBasePose;
let targetCamera = null;

function orthonormalizePose(origin, beamDir, markDir) {
  let bx = beamDir[0], by = beamDir[1], bz = beamDir[2];
  const bl = Math.hypot(bx, by, bz) || 1;
  bx /= bl; by /= bl; bz /= bl;

  // Gram-Schmidt markDir perpendicular to beamDir
  const dot = markDir[0] * bx + markDir[1] * by + markDir[2] * bz;
  let mx = markDir[0] - dot * bx;
  let my = markDir[1] - dot * by;
  let mz = markDir[2] - dot * bz;
  const ml = Math.hypot(mx, my, mz) || 1;
  mx /= ml; my /= ml; mz /= ml;

  // planeNormal = beamDir x markDir (matching lib/probe-geometry.mjs convention)
  let nx = by * mz - bz * my;
  let ny = bz * mx - bx * mz;
  let nz = bx * my - by * mx;
  const nl = Math.hypot(nx, ny, nz) || 1;
  nx /= nl; ny /= nl; nz /= nl;

  return {
    origin: [origin[0], origin[1], origin[2]],
    beamDir: [bx, by, bz],
    markDir: [mx, my, mz],
    planeNormal: [nx, ny, nz],
  };
}

function lerpPose(a, b, t) {
  const origin = [
    a.origin[0] + (b.origin[0] - a.origin[0]) * t,
    a.origin[1] + (b.origin[1] - a.origin[1]) * t,
    a.origin[2] + (b.origin[2] - a.origin[2]) * t,
  ];
  const beamDir = [
    a.beamDir[0] + (b.beamDir[0] - a.beamDir[0]) * t,
    a.beamDir[1] + (b.beamDir[1] - a.beamDir[1]) * t,
    a.beamDir[2] + (b.beamDir[2] - a.beamDir[2]) * t,
  ];
  const markDir = [
    a.markDir[0] + (b.markDir[0] - a.markDir[0]) * t,
    a.markDir[1] + (b.markDir[1] - a.markDir[1]) * t,
    a.markDir[2] + (b.markDir[2] - a.markDir[2]) * t,
  ];
  return orthonormalizePose(origin, beamDir, markDir);
}

function seatAllCardiacWindowsToThoraxSurface() {
  for (const w of rawAcousticWindowsList) {
    if (!w.basePose) continue;
    const bp = w.basePose;
    let seatedPose = null;

    if (w.id === "plax" || w.id.startsWith("psax_")) {
      // Left parasternal 3rd-4th intercostal space (lateral to AngioTAC sternum max X = +2.11 cm),
      // seated 100% flush onto the true recognized thoracic skin contour while aiming at the exact cardiac target!
      const targetDepth = 7.4;
      const heartTarget = [
        bp.origin[0] + bp.beamDir[0] * targetDepth,
        bp.origin[1] + bp.beamDir[1] * targetDepth,
        bp.origin[2] + bp.beamDir[2] * targetDepth,
      ];
      const paraAnchor = [
        Math.max(2.75, bp.origin[0] - bp.beamDir[0] * 1.4),
        w.id === "psax_ao" ? 2.35 : w.id === "psax_mv" ? 1.75 : w.id === "psax_pm" ? 1.25 : 1.75,
        8.6,
      ];
      const surf = thoraxSurfaceField.findNearestAcousticWindow(paraAnchor, {
        maxRadiusCm: 1.45,
        insp01: 0,
      });
      const origin = [
        surf.point[0] + surf.normal[0] * 0.04,
        surf.point[1] + surf.normal[1] * 0.04,
        surf.point[2] + surf.normal[2] * 0.04,
      ];
      const effBeam = [
        heartTarget[0] - origin[0],
        heartTarget[1] - origin[1],
        heartTarget[2] - origin[2],
      ];
      seatedPose = orthonormalizePose(origin, effBeam, bp.markDir);
    } else if (w.id.startsWith("subx_")) {
      // Subxiphoid / epigastric soft-tissue pocket just below the xiphoid process
      const targetDepth = 9.0;
      const heartTarget = [
        bp.origin[0] + bp.beamDir[0] * targetDepth,
        bp.origin[1] + bp.beamDir[1] * targetDepth,
        bp.origin[2] + bp.beamDir[2] * targetDepth,
      ];
      const subxAnchor = [
        bp.origin[0],
        Math.max(-11.8, Math.min(-9.8, bp.origin[1] + 0.5)),
        7.5,
      ];
      const surf = thoraxSurfaceField.projectPoint(subxAnchor, 0);
      const origin = [
        surf.point[0] + surf.normal[0] * 0.04,
        surf.point[1] + surf.normal[1] * 0.04,
        surf.point[2] + surf.normal[2] * 0.04,
      ];
      const effBeam = [
        heartTarget[0] - origin[0],
        heartTarget[1] - origin[1],
        heartTarget[2] - origin[2],
      ];
      seatedPose = orthonormalizePose(origin, effBeam, bp.markDir);
    } else {
      // Apical windows (A4C / A5C): raycast outward from internal cardiac target onto true anterolateral chest skin
      seatedPose = thoraxSurfaceField.seatWindowPoseOnSurface(bp, { targetDepthCm: 7.4, insp01: 0 });
    }

    cardiacWindowPoses.set(w.id, seatedPose);
  }

  // Re-seat the 3 clickable 3D Chest Acoustic Window rings flush onto the true thorax surface & normals!
  const spotAnchorById = {
    parasternal: cardiacWindowPoses.get("plax")?.origin || [2.8, 1.75, 8.6],
    apical: cardiacWindowPoses.get("a4c")?.origin || [8.8, -5.5, 7.6],
    subxiphoid: cardiacWindowPoses.get("subx_4c")?.origin || [-2.2, -10.9, 7.2],
  };
  for (const sp of CHEST_WINDOW_SPOTS) {
    const anchor = spotAnchorById[sp.id];
    if (!anchor) continue;
    const surf = thoraxSurfaceField.projectPoint(anchor, 0);
    sp.position = [
      surf.point[0] + surf.normal[0] * 0.14,
      surf.point[1] + surf.normal[1] * 0.14,
      surf.point[2] + surf.normal[2] * 0.14,
    ];
    sp.normal = surf.normal;
  }

  // Register real seated acoustic window regions for live free-exploration landmark detection
  thoraxSurfaceField.setWindowTargets([
    {
      id: "parasternal",
      label: "Paraesternal (PLAX/PSAX)",
      hint: "W Rotate (10–11h PLAX / 1–2h PSAX) · E Tilt",
      position: CHEST_WINDOW_SPOTS[0].position,
      radiusCm: 2.8,
    },
    {
      id: "apical",
      label: "Apical (A4C/A5C)",
      hint: "W Rotate (3–4h) · E Tilt anterior para A5C",
      position: CHEST_WINDOW_SPOTS[1].position,
      radiusCm: 3.1,
    },
    {
      id: "subxiphoid",
      label: "Subxifoidea (4C/VCI)",
      hint: "T Compresión suave · E Tilt cefálico hacia corazón",
      position: CHEST_WINDOW_SPOTS[2].position,
      radiusCm: 3.5,
    },
  ]);

  if (!state.thoraxExploreMode && cardiacWindowPoses.has(state.activeWindowId)) {
    currentHeartBasePose = cardiacWindowPoses.get(state.activeWindowId);
    targetHeartBasePose = currentHeartBasePose;
  }
}

async function loadAcousticWindows() {
  try {
    const res = await fetch("./data/acoustic-windows.json");
    if (!res.ok) throw new Error("Failed loading acoustic-windows.json");
    const data = await res.json();
    rawAcousticWindowsList = data.windows || [];
    seatAllCardiacWindowsToThoraxSurface();
  } catch (err) {
    console.warn("Could not load acoustic-windows.json:", err);
  }
}

/**
 * Compute camera target dynamically centered inside the FREE visible area to the left of
 * `#monitor-window` when the 2D monitor is open on the right in landscape (so the 3D arm/heart
 * never collides with ECO 2D · LIVE whether the left sidebar is open or closed!).
 */
function computeSmartFreeTarget(baseTarget, distance, yaw) {
  const stageEl = $("canvas-3d");
  const monEl = $("monitor-window");
  const out = [baseTarget[0], baseTarget[1], baseTarget[2]];
  if (!stageEl || !monEl || window.innerWidth <= 900 || monEl.classList.contains("is-collapsed")) {
    return out;
  }
  const stageRect = stageEl.getBoundingClientRect();
  const monRect = monEl.getBoundingClientRect();
  if (stageRect.width < 520 || monRect.width < 120 || monRect.left <= stageRect.left + stageRect.width * 0.30) {
    return out;
  }
  const freeLeftWidth = Math.max(200, monRect.left - stageRect.left);
  const shiftPx = Math.max(0, (stageRect.width - freeLeftWidth) * 0.50);
  const fovRad =
    typeof viewport3d !== "undefined" && viewport3d && viewport3d.lastCamBasis
      ? viewport3d.lastCamBasis.fov
      : (40 * Math.PI) / 180;
  const worldPerPx = (2 * distance * Math.tan(fovRad * 0.5)) / Math.max(240, stageRect.height);
  const worldShift = Math.max(0, Math.min(distance * 0.34, shiftPx * worldPerPx));
  out[0] += Math.cos(yaw) * worldShift;
  out[2] -= Math.sin(yaw) * worldShift;
  return out;
}

function selectCardiacWindow(winId, animate = true) {
  if (!WINDOW_GUIDE_META[winId]) return;
  state.thoraxExploreMode = false;
  state.activeWindowId = winId;
  state.activeDemo = null;
  state.probeFixed = false;
  state.moves = { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 0 };
  state.targetMoves = { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 0 };

  const meta = WINDOW_GUIDE_META[winId];
  state.depthCm = meta.depthCm;
  state.focusCm = Number((meta.depthCm * (winId === "a5c" || winId === "a4c" ? 0.68 : 0.52)).toFixed(1));
  state.showLiver = Boolean(meta.showLiver);

  if (cardiacWindowPoses.has(winId)) {
    targetHeartBasePose = cardiacWindowPoses.get(winId);
    if (!animate) currentHeartBasePose = targetHeartBasePose;
  }
  if (typeof monitorConsole !== "undefined" && monitorConsole) {
    monitorConsole.setSettings({ te7Preset: "cardiac" }, true);
    if (monitorConsole.settings.pwActive && targetHeartBasePose) {
      monitorConsole._lastPose = targetHeartBasePose;
      monitorConsole._lastSectorType = "phased";
      monitorConsole.settings.depthCm = state.depthCm;
      monitorConsole.snapGateToOptimalLvot(true);
    }
  }
  if (meta.cam) {
    const baseT = [meta.cam.target[0] * 0.35, meta.cam.target[1], meta.cam.target[2]];
    const smartT = computeSmartFreeTarget(baseT, meta.cam.distance, meta.cam.yaw);
    if (animate) {
      targetCamera = {
        yaw: meta.cam.yaw,
        pitch: meta.cam.pitch,
        distance: meta.cam.distance,
        target: smartT,
      };
    } else {
      state.camera = {
        yaw: meta.cam.yaw,
        pitch: meta.cam.pitch,
        distance: meta.cam.distance,
        target: smartT,
      };
      targetCamera = null;
    }
  }
  syncUiFromState();
}

/**
 * Start Free Thorax Exploration Exercise:
 * Seats the transducer neutrally at the Angle of Louis / upper sternal landmark (perpendicular to chest),
 * activates direct 1:1 chest-surface Slide (`Q`), enhances chest skin relief readability,
 * and lets the operator glide freely across the sculpted thorax to reach Parasternal, Apical & Subxiphoid
 * windows by themselves — then use Rotate (W) / Tilt (E) / Rock (R) / Compress (T) in place!
 */
function startThoraxFreeExplore(resetDiscovery = true) {
  if (state.anatomyPack !== "heart") return;
  state.thoraxExploreMode = true;
  state.activeDemo = null;
  state.probeFixed = false;
  state.showSkin = true;
  if (state.surfaceOpacity < 0.42) {
    state.surfaceOpacity = 0.46;
  }
  state.showLiver = true; // ready for subxiphoid window arrival!
  if (resetDiscovery) {
    state.discoveredWindows = { parasternal: false, apical: false, subxiphoid: false };
  }

  // Neutral palpation starting point: Angle of Louis / upper midline sternum (theta = 0.02, y = +5.8 cm)
  const startSurf = thoraxSurfaceField.evaluateAt(0.02, 5.8, 0);
  const startOrigin = [
    startSurf.point[0] + startSurf.normal[0] * 0.04,
    startSurf.point[1] + startSurf.normal[1] * 0.04,
    startSurf.point[2] + startSurf.normal[2] * 0.04,
  ];
  const natBeam = [-startSurf.normal[0], -startSurf.normal[1], -startSurf.normal[2]];
  // Standard bedside echocardiography starting orientation: Notch toward right shoulder (~10–11 o'clock)
  const neutralPose = orthonormalizePose(startOrigin, natBeam, [-0.70, 0.70, -0.14]);
  currentHeartBasePose = neutralPose;
  targetHeartBasePose = neutralPose;

  state.moves = { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 0 };
  state.targetMoves = { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 0 };
  state.depthCm = 17.0;
  state.focusCm = 8.8;

  // Put user directly into Slide (Q) mode so dragging anywhere on the thorax glides 1:1!
  setGestureMode("slide");

  // Frame the ENTIRE chest (clavicles down through Subxiphoid & right-to-left flanks) cleanly ABOVE
  // the bottom touch keypad (#touch-dock-probe) and clear of both the sidebar & right ECO 2D monitor!
  const dist = window.innerWidth <= 900 ? 41.5 : 39.5;
  const yaw = 0.14;
  targetCamera = {
    yaw,
    pitch: 0.08,
    distance: dist,
    target: computeSmartFreeTarget([-0.6, -3.8, 1.5], dist, yaw),
  };
  syncUiFromState();
}

/** Toggle sculpted body-relief emphasis on the thoracic skin layer for surface palpation practice. */
function toggleThoraxReliefView() {
  state.thoraxReliefView = !state.thoraxReliefView;
  state.showSkin = true;
  state.surfaceOpacity = state.thoraxReliefView ? 0.68 : state.thoraxExploreMode ? 0.44 : 0.28;
  syncUiFromState();
}

const FOREARM_LEVEL_META = {
  arm: {
    label: "Brazo (PICC)",
    slideX: 0.0,
    slideY: 11.5,
    depthCm: 6.0,
    cam: { yaw: 0.34, pitch: 0.22, distance: 33.5, target: [0.0, 9.6, 2.2] },
    see: "V. Basílica perforando fascia (PICC), A. Braquial + 2 V. Braquiales, cruce del N. Mediano, N. Cubital posterior, Bíceps, Braquial y sombra del Húmero (Netter Lám. 423).",
  },
  cubital: {
    label: "Codo (Fosa Cubital)",
    slideX: 0.0,
    slideY: 5.6,
    depthCm: 5.5,
    cam: { yaw: 0.30, pitch: 0.22, distance: 32.0, target: [0.0, 4.4, 2.3] },
    see: "V. Mediana Cubital sobre Aponeurosis Bicipital, regla TAN lateral→medial (Tendón Bíceps · A. Braquial · N. Mediano), Braquiorradial, Pronador Redondo y Húmero/Radio-Cúbito (Lám. 421, 434).",
  },
  mid: {
    label: "Antebrazo Medio",
    slideX: 0.0,
    slideY: -2.0,
    depthCm: 5.5,
    cam: { yaw: 0.32, pitch: 0.20, distance: 44.0, target: [0.0, -4.5, 2.2] },
    see: "N. Mediano en el plano exacto entre FDS y FDP, A. Radial + N. Radial bajo Braquiorradial, A./N. Cubital bajo FCU, V. Cefálica/Basílica y Radio/Cúbito + Membrana Interósea (Lám. 437).",
  },
  wrist: {
    label: "Muñeca (Radial/Carpo)",
    slideX: 0.0,
    slideY: -11.4,
    depthCm: 4.5,
    cam: { yaw: 0.28, pitch: 0.24, distance: 34.0, target: [0.0, -14.8, 2.8] },
    see: "A. Radial superficial sobre Pronador Cuadrado y Radio distal (pulso/línea arterial), N. Mediano + tendones flexores bajo Retináculo Flexor (Túnel Carpiano) y Canal de Guyon (Lám. 437).",
  },
};

function getSlideXRange() {
  return state.anatomyPack === "heart" || state.surfaceType === "thorax" ? [-26.0, 26.0] : [-4.5, 4.5];
}

function getSlideYRange() {
  if (state.anatomyPack === "vessels") return [-12.5, 14.5];
  if (state.anatomyPack === "heart" || state.surfaceType === "thorax") return [-24.0, 24.0];
  return [-4.5, 4.5];
}

function selectForearmLevel(levelId, animate = true) {
  const meta = FOREARM_LEVEL_META[levelId];
  if (!meta) return;
  state.forearmLevel = levelId;
  state.activeDemo = null;
  state.depthCm = meta.depthCm;
  state.focusCm = Number((meta.depthCm * 0.44).toFixed(1));
  state.targetMoves.slideX = meta.slideX || 0;
  state.targetMoves.slideY = meta.slideY;
  if (!animate) {
    state.moves.slideX = meta.slideX || 0;
    state.moves.slideY = meta.slideY;
  }
  if (meta.cam) {
    const isNarrow = window.innerWidth <= 900;
    const dist = isNarrow ? meta.cam.distance + 2.5 : meta.cam.distance;
    const camTarget = {
      yaw: meta.cam.yaw,
      pitch: meta.cam.pitch,
      distance: dist,
      target: computeSmartFreeTarget(meta.cam.target, dist, meta.cam.yaw),
    };
    if (animate) targetCamera = camTarget;
    else {
      state.camera = camTarget;
      targetCamera = null;
    }
  }
  syncUiFromState();
}

// Base probe poses anchored cleanly to each anatomy/surface configuration
function getBaseProbePose() {
  if (state.anatomyPack === "heart" || state.surfaceType === "thorax") {
    return currentHeartBasePose;
  }
  // Right Arm volar transverse short-axis pose (supination):
  // Dynamically seats the linear transducer lens flush on the real tapered volar skin contour!
  // Notch (+markDir) pointing toward Lateral / Radial (-X, thumb side) so Left screen = Radial, Right screen = Ulnar!
  const yNow = state.moves.slideY;
  const xNow = state.moves.slideX;
  const surfaceZ =
    state.surfaceType === "neck"
      ? rightArmVolarSurfaceZ(yNow, xNow) + 0.08
      : 5.62;
  return createPose([0.0, 0.0, surfaceZ], [0.0, 0.0, 0.0], [-1, 0, 0]);
}

function getActiveProbePose() {
  const base = getBaseProbePose();
  if (state.anatomyPack === "heart" || state.surfaceType === "thorax") {
    const respState = evaluateRespiration(state.respPhase);
    const insp01 = state.playResp ? respState.insp01 : 0;
    const solved = thoraxSurfaceField.solveProbeOnThorax(
      base,
      state.moves,
      PROBE_SPECS[state.probeType],
      insp01,
      { useGel: state.useGel }
    );
    lastThoraxContact = solved.contact;
    return solved.pose;
  }
  lastThoraxContact = null;
  const indentCm = (state.moves.compress / 100) * 0.58;
  return applyProbeControls(base, {
    slideMarkCm: -state.moves.slideX,
    slideElevCm: state.moves.slideY,
    slideDepthCm: indentCm,
    rotationDeg: state.moves.rotate,
    tiltDeg: state.moves.tilt,
    rockDeg: state.moves.rock,
  });
}

// =============================================================================
// NIH HEART & REAL ANGIOTAC THORAX/LIVER LOADING
// =============================================================================
async function loadRealThoraxAtlas() {
  try {
    const res = await fetch("./assets/thorax-angiotac/thorax-angiotac.bin.gz");
    if (!res.ok) throw new Error("Failed loading real AngioTAC thorax asset");
    const gzBytes = new Uint8Array(await res.arrayBuffer());
    const meshes = await decodeAtlasGzip(gzBytes);
    const byId = new Map(meshes.map((m) => [m.id, m]));

    // Fit the Thorax Surface Recognition & Wall Physics Field directly to the real AngioTAC ribcage!
    thoraxSurfaceField.fitFromAngioTacMeshes({
      sternum: byId.get("sternum"),
      costal_cartilage: byId.get("costal_cartilage"),
      ribs: byId.get("ribs"),
    });

    // Replace parametric sternum, ribs & skin in Layer 1 Thorax with real AngioTAC meshes + fitted anatomical skin
    const skinEntry = surfaceSets.thorax.find((s) => s.id === "skin");
    const nextThorax = [];
    if (skinEntry) {
      const fittedSkinMesh = thoraxSurfaceField.buildFittedSkinMesh();
      nextThorax.push({
        ...skinEntry,
        name: "Piel y pared torácica (ajustada AngioTAC)",
        thoraxPhysicsManaged: true,
        restPositions: new Float32Array(fittedSkinMesh.positions),
        mesh: fittedSkinMesh,
      });
    }

    if (byId.has("sternum")) {
      const m = byId.get("sternum");
      nextThorax.push({
        id: "sternum",
        name: "Esternón (AngioTAC real)",
        shortLabel: "Sternum",
        layer: "surface",
        color3D: [0.94, 0.90, 0.81],
        opacity3D: 0.96,
        echogenicity: 0.98,
        acousticImpedance: 0.99,
        acousticShadow: true,
        compressible: false,
        outlineScale: 0.58,
        shininess: 30,
        restPositions: new Float32Array(m.positions),
        mesh: m,
      });
    }
    if (byId.has("costal_cartilage")) {
      const m = byId.get("costal_cartilage");
      nextThorax.push({
        id: "costal_cartilage",
        name: "Cartílagos costales (AngioTAC real)",
        shortLabel: "Cartilage",
        layer: "surface",
        color3D: [0.58, 0.81, 0.86],
        opacity3D: 0.94,
        echogenicity: 0.72,
        acousticImpedance: 0.68,
        acousticShadow: false,
        compressible: false,
        outlineScale: 0.50,
        shininess: 58,
        restPositions: new Float32Array(m.positions),
        mesh: m,
      });
    }
    if (byId.has("ribs")) {
      const m = byId.get("ribs");
      nextThorax.push({
        id: "ribs",
        name: "Parrilla costal 1–9 (AngioTAC real)",
        shortLabel: "Ribs",
        layer: "surface",
        color3D: [0.92, 0.87, 0.77],
        opacity3D: 0.96,
        echogenicity: 0.97,
        acousticImpedance: 0.98,
        acousticShadow: true,
        compressible: false,
        outlineScale: 0.56,
        shininess: 28,
        restPositions: new Float32Array(m.positions),
        mesh: m,
      });
    }
    if (nextThorax.length >= 3) {
      surfaceSets.thorax = nextThorax;
    }

    // Re-seat all cardiac acoustic windows & 3D rings onto the newly fitted real AngioTAC skin surface!
    if (rawAcousticWindowsList.length > 0) {
      seatAllCardiacWindowsToThoraxSurface();
    }

    // Replace parametric liver in Layer 2 Heart Extras with real EcoCorazón anatomical liver
    if (byId.has("liver")) {
      const m = byId.get("liver");
      const liverIdx = extraHeartStructures.findIndex((s) => s.id === "liver");
      const realLiver = {
        id: "liver",
        name: "Hígado anatómico real (EcoCorazón)",
        shortLabel: "Liver",
        layer: "structures",
        group: "liver",
        color3D: [0.69, 0.36, 0.31],
        opacity3D: 0.96,
        echogenicity: 0.48,
        acousticImpedance: 0.44,
        acousticShadow: false,
        compressible: true,
        outlineScale: 0.9,
        restPositions: new Float32Array(m.positions),
        mesh: m,
      };
      if (liverIdx >= 0) extraHeartStructures[liverIdx] = realLiver;
      else extraHeartStructures.push(realLiver);
    }
  } catch (err) {
    console.warn("Using parametric thorax fallback:", err);
  }
}

async function loadNihHeartAtlas() {
  try {
    const [catalogRes, atlasRes] = await Promise.all([
      fetch("./data/anatomy-catalog.json"),
      fetch("./assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz"),
    ]);
    if (!catalogRes.ok || !atlasRes.ok) throw new Error("Failed loading NIH atlas resources");
    const catalog = await catalogRes.json();
    const byId = new Map(catalog.structures.map((s) => [s.id, s]));
    const gzBytes = new Uint8Array(await atlasRes.arrayBuffer());
    const meshes = await decodeAtlasGzip(gzBytes);

    nihHeartStructures = meshes
      .filter((m) => byId.has(m.id))
      .map((m) => {
        const meta = byId.get(m.id);
        return {
          id: m.id,
          name: meta.name,
          shortLabel: meta.shortLabel,
          layer: "structures",
          group: meta.group,
          color3D: ORGANIC_HEART_PALETTE[m.id] || meta.color3D,
          opacity3D: 0.96,
          echogenicity: meta.echogenicity,
          acousticImpedance: meta.acousticImpedance,
          acousticShadow: false,
          hollowLumen: false,
          noOutline:
            m.id === "coronaries" ||
            m.id === "cardiac_veins" ||
            m.id === "papillary" ||
            m.id === "mitral" ||
            m.id === "tricuspid" ||
            m.id === "aortic_valve" ||
            m.id === "pulmonary_valve",
          outlineScale: 0.85,
          restPositions: new Float32Array(m.positions),
          workPositions: new Float32Array(m.positions),
          mesh: m,
        };
      });

    // Precompute zero-gap watertight cardiopulmonary kinematics (AV piston, Hermite roots, epicardial coronaries)
    nihKinematicsData = initCardiopulmonaryKinematics(nihHeartStructures);
  } catch (err) {
    console.error("Error loading NIH atlas:", err);
  }
}

function updateNihHeartKinematics(kin, respState, skip3D = false) {
  if (!nihKinematicsData || !nihHeartStructures.length) return;
  updateCardiopulmonaryHeart(
    nihHeartStructures,
    extraHeartStructures,
    nihKinematicsData,
    kin,
    respState,
    state.playResp,
    {
      showLungs: state.showLungs,
      showLiver: state.showLiver,
      showPericardium: state.showPericardium,
      showDiaphragm: state.showDiaphragm,
      showNetterExtras: state.showNetterExtras,
      skip3DOnly: skip3D,
    }
  );
  if (!skip3D && state.surfaceType === "thorax" && surfaceSets.thorax) {
    applyThoraxRespiration(surfaceSets.thorax, respState, state.playResp);
  }
}

// =============================================================================
// USER PREFERENCES PERSISTENCE (localStorage)
// =============================================================================
const PREFS_STORAGE_KEY = "ecocorazon_prefs_v1";
const DEFAULT_PREFS = {
  visualStyle: "hyrule",
  accentColor: "default",
  uiDensity: "normal",
  showInk: true,
  inkWidthScale: 0.85,
  detailStrength: 0.82,
  thoraxOpacity: 1.0,
  lightPreset: "anatomical",
  showSliceContours3D: true,
  sliceContourColor: "gold",
  sliceContourMode: "xray",
  tooltipMode: "autofade",
  tooltipHoldSec: 2.2,
  tooltipQuietDuringProbe: true,
  gizmoMode: "isolated",
  gizmoScale: 0.78,
  gizmoOpacity: 0.85,
  showProbeGizmo: true,
  showWindowSpots: true,
  mechTelemetry: true,
  mechEcgCine: true,
  mechTgc8Filters: true,
  mechMMode: true,
  touchPadVisible: true,
  touchPadLayout: "bottom",
};

function loadUserPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return;
    const p = JSON.parse(raw);
    if (["atlas", "hyrule", "zonai", "paper", "anime", "soft"].includes(p.visualStyle)) state.visualStyle = p.visualStyle;
    if (["default", "sapphire", "amber", "coral", "violet"].includes(p.accentColor)) state.accentColor = p.accentColor;
    if (["normal", "compact"].includes(p.uiDensity)) state.uiDensity = p.uiDensity;
    if (typeof p.showInk === "boolean") state.showInk = p.showInk;
    if (typeof p.inkWidthScale === "number") state.inkWidthScale = Math.max(0.4, Math.min(1.6, p.inkWidthScale));
    if (typeof p.detailStrength === "number") state.detailStrength = Math.max(0.0, Math.min(1.0, p.detailStrength));
    if (typeof p.thoraxOpacity === "number") state.thoraxOpacity = Math.max(0.2, Math.min(1.0, p.thoraxOpacity));
    if (["anatomical", "dramatic", "soft"].includes(p.lightPreset)) state.lightPreset = p.lightPreset;
    if (typeof p.showSliceContours3D === "boolean") state.showSliceContours3D = p.showSliceContours3D;
    if (["gold", "cyan", "tissue"].includes(p.sliceContourColor)) state.sliceContourColor = p.sliceContourColor;
    if (["xray", "surface"].includes(p.sliceContourMode)) state.sliceContourMode = p.sliceContourMode;
    if (["autofade", "always", "off"].includes(p.tooltipMode)) state.tooltipMode = p.tooltipMode;
    if (typeof p.tooltipHoldSec === "number") state.tooltipHoldSec = Math.max(0.8, Math.min(6.0, p.tooltipHoldSec));
    if (typeof p.tooltipQuietDuringProbe === "boolean") state.tooltipQuietDuringProbe = p.tooltipQuietDuringProbe;
    if (["isolated", "free"].includes(p.gizmoMode)) state.gizmoMode = p.gizmoMode;
    if (typeof p.gizmoScale === "number") state.gizmoScale = Math.max(0.55, Math.min(1.3, p.gizmoScale));
    if (typeof p.gizmoOpacity === "number") state.gizmoOpacity = Math.max(0.35, Math.min(1.0, p.gizmoOpacity));
    if (typeof p.showProbeGizmo === "boolean") state.showProbeGizmo = p.showProbeGizmo;
    if (typeof p.showWindowSpots === "boolean") state.showWindowSpots = p.showWindowSpots;
    if (typeof p.mechTelemetry === "boolean") state.mechTelemetry = p.mechTelemetry;
    if (typeof p.mechEcgCine === "boolean") state.mechEcgCine = p.mechEcgCine;
    if (typeof p.mechTgc8Filters === "boolean") state.mechTgc8Filters = p.mechTgc8Filters;
    if (typeof p.mechMMode === "boolean") state.mechMMode = p.mechMMode;
    if (typeof p.touchPadVisible === "boolean") state.touchPadVisible = p.touchPadVisible;
    if (["bottom", "left", "right"].includes(p.touchPadLayout)) state.touchPadLayout = p.touchPadLayout;
  } catch {
    // ignore storage errors
  }
}

function saveUserPrefs() {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify({
      visualStyle: state.visualStyle,
      accentColor: state.accentColor,
      uiDensity: state.uiDensity,
      showInk: state.showInk,
      inkWidthScale: state.inkWidthScale,
      detailStrength: state.detailStrength,
      thoraxOpacity: state.thoraxOpacity,
      lightPreset: state.lightPreset,
      showSliceContours3D: state.showSliceContours3D,
      sliceContourColor: state.sliceContourColor,
      sliceContourMode: state.sliceContourMode,
      tooltipMode: state.tooltipMode,
      tooltipHoldSec: state.tooltipHoldSec,
      tooltipQuietDuringProbe: state.tooltipQuietDuringProbe,
      gizmoMode: state.gizmoMode,
      gizmoScale: state.gizmoScale,
      gizmoOpacity: state.gizmoOpacity,
      showProbeGizmo: state.showProbeGizmo,
      showWindowSpots: state.showWindowSpots,
      mechTelemetry: state.mechTelemetry,
      mechEcgCine: state.mechEcgCine,
      mechTgc8Filters: state.mechTgc8Filters,
      mechMMode: state.mechMMode,
      touchPadVisible: state.touchPadVisible,
      touchPadLayout: state.touchPadLayout,
    }));
  } catch {
    // ignore storage errors
  }
}

// =============================================================================
// EDUCATIONAL HOVER TOOLTIP ENGINE (SMART SLOW AUTO-FADE + QUIET PROBE MODE)
// =============================================================================
const tooltipEl = $("edu-tooltip");
const ttTermEl = $("tt-term");
const ttBadgeEl = $("tt-badge");
const ttSummaryEl = $("tt-summary");
const ttScreenEl = $("tt-screen");
const hoverReadoutEl = $("hover-readout");

let activeTooltipKey = null;
let lastTooltipId = null;
let dismissedTooltipId = null;
let tooltipHoldTimer = null;
let tooltipFadeTimer = null;

function clearTooltipTimers() {
  if (tooltipHoldTimer) { clearTimeout(tooltipHoldTimer); tooltipHoldTimer = null; }
  if (tooltipFadeTimer) { clearTimeout(tooltipFadeTimer); tooltipFadeTimer = null; }
}

function shouldSuppressTooltip(source = "ui") {
  if (state.tooltipMode === "off") return true;
  const notesWin = $("ncs-notes-window");
  const capBack = $("ncs-capture-backdrop");
  if ((notesWin && !notesWin.hidden) || (capBack && !capBack.hidden)) return true;
  if (!state.tooltipQuietDuringProbe) return false;
  // Suppress tooltips while actively using any probe movement mode on 3D canvas or dragging sliders
  const inProbeMove = state.gestureMode !== "orbit" && state.gestureMode !== "pan";
  if (source === "3d" && inProbeMove) return true;
  if (source === "slider") return true;
  return false;
}

let spenLayer = null;

function showTooltip(keyOrObj, clientX, clientY, source = "ui", pointerType = "mouse") {
  if (shouldSuppressTooltip(source)) {
    hideTooltip(false);
    return;
  }
  const data = typeof keyOrObj === "string" ? TOOLTIPS[keyOrObj] : keyOrObj;
  if (!data) {
    hideTooltip(true);
    return;
  }
  const id = typeof keyOrObj === "string" ? keyOrObj : data.term;

  // If this tooltip already slowly faded away while pointer stayed on the same element, don't re-pop it!
  if (state.tooltipMode === "autofade" && dismissedTooltipId === id) {
    return;
  }

  const isNewTarget = id !== lastTooltipId;
  lastTooltipId = id;
  activeTooltipKey = id;

  if (isNewTarget) {
    dismissedTooltipId = null;
    clearTooltipTimers();
    ttTermEl.textContent = data.term;
    ttBadgeEl.textContent = data.badge || "";
    ttSummaryEl.textContent = data.summary;
    ttScreenEl.textContent = data.screenEffect ? `En el monitor: ${data.screenEffect}` : "";
    ttScreenEl.style.display = data.screenEffect ? "block" : "none";
    tooltipEl.classList.remove("is-fading");
    tooltipEl.classList.add("is-visible");

    // Start slow auto-fade countdown so tooltips inform briefly and gently disappear!
    if (state.tooltipMode === "autofade") {
      const holdMs = Math.round(state.tooltipHoldSec * 1000);
      tooltipHoldTimer = setTimeout(() => {
        tooltipEl.classList.add("is-fading");
        tooltipFadeTimer = setTimeout(() => {
          tooltipEl.classList.remove("is-visible", "is-fading");
          dismissedTooltipId = id;
        }, 860);
      }, holdMs);
    }
  }

  // Only reposition while visible and not mid-fade
  if (!tooltipEl.classList.contains("is-fading")) {
    const pad = 12;
    const rect = tooltipEl.getBoundingClientRect();
    const tw = rect.width || 290;
    const th = rect.height || 140;

    // Never cover the live 2D ultrasound monitor when hovering inside it!
    const monEl = $("monitor-window");
    const monRect = monEl && !monEl.classList.contains("is-collapsed") ? monEl.getBoundingClientRect() : null;
    const insideMonitor =
      monRect &&
      clientX >= monRect.left - 4 &&
      clientX <= monRect.right + 4 &&
      clientY >= monRect.top - 4 &&
      clientY <= monRect.bottom + 4;

    if (insideMonitor) {
      let x;
      let y = Math.max(pad, Math.min(window.innerHeight - th - pad, clientY - th * 0.4));
      if (monRect.left - tw - 12 >= pad) {
        x = monRect.left - tw - 12;
      } else if (monRect.right + 12 + tw <= window.innerWidth - pad) {
        x = monRect.right + 12;
      } else {
        x = Math.max(pad, Math.min(window.innerWidth - tw - pad, monRect.left));
        if (monRect.bottom + 10 + th <= window.innerHeight - pad) {
          y = monRect.bottom + 10;
        } else {
          y = Math.max(pad, monRect.top - th - 10);
        }
      }
      tooltipEl.style.left = `${Math.round(x)}px`;
      tooltipEl.style.top = `${Math.round(y)}px`;
    } else if (spenLayer && spenLayer.shouldUseHandSafePopups(pointerType)) {
      // Hand-safe placement: UP-LEFT for right-handed S-Pen users, UP-RIGHT for left-handed!
      const safe = spenLayer.computeSafePopupPosition(clientX, clientY, tw, th, { gap: 22, pad });
      tooltipEl.style.left = `${safe.x}px`;
      tooltipEl.style.top = `${safe.y}px`;
    } else {
      let x = clientX + 16;
      let y = clientY + 16;
      if (x + tw > window.innerWidth - pad) x = Math.max(pad, clientX - tw - 16);
      if (y + th > window.innerHeight - pad) y = Math.max(pad, clientY - th - 16);
      tooltipEl.style.left = `${Math.round(x)}px`;
      tooltipEl.style.top = `${Math.round(y)}px`;
    }
  }
}

function hideTooltip(resetDismissed = true) {
  clearTooltipTimers();
  activeTooltipKey = null;
  lastTooltipId = null;
  if (resetDismissed) dismissedTooltipId = null;
  tooltipEl.classList.remove("is-visible", "is-fading");
}

// Shared bridge so isolated modules (Lab 5 Eco Pulmonar, Lab 6 Coach 3D) reuse the exact same #edu-tooltip engine
window.__ecoTooltip = {
  show: (keyOrObj, x, y, source = "ui", pointerType = "mouse") => showTooltip(keyOrObj, x, y, source, pointerType),
  hide: (reset = true) => hideTooltip(reset),
};

// Bind declarative UI hover tooltips (Mouse & S-Pen Air View hover only — never sticky on finger touch!)
document.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch") return;
  const c3d = $("canvas-3d");
  const c2d = $("canvas-2d");
  if (e.target === c3d || e.target === c2d) return;

  // Don't pop tooltips while adjusting a range slider or interacting inside the Customize / S-Pen console
  if (e.target.tagName === "INPUT" && e.target.type === "range") {
    if (state.tooltipQuietDuringProbe) {
      hideTooltip(false);
      return;
    }
  }
  if (
    e.target.closest("#customize-panel") ||
    e.target.closest("#spen-console") ||
    e.target.closest("#ncs-capture-backdrop") ||
    e.target.closest("#ncs-notes-window")
  ) {
    if (activeTooltipKey) hideTooltip(true);
    return;
  }

  const target = e.target.closest("[data-tooltip]");
  if (target) {
    const key = target.getAttribute("data-tooltip");
    showTooltip(key, e.clientX, e.clientY, "ui", e.pointerType);
  } else if (activeTooltipKey || dismissedTooltipId) {
    hideTooltip(true);
  }
});

// =============================================================================
// RENDERERS, FLOATING MONITOR & OPTIONAL PORTABLE S-PEN LAYER INIT
// =============================================================================
const canvas3d = $("canvas-3d");
const canvas2d = $("canvas-2d");
const viewport3d = new Viewport3D(canvas3d);
let isBooted = false;

let dualScreenBridge = null;
let tvCastBridge = null;

function getCurrentMonitorContextLabel() {
  if (state.activeLab === "thorax") {
    return `Lab 2 · Corazón y Tórax · ${String(state.activeWindowId || "plax").toUpperCase()}`;
  }
  if (state.activeLab === "tte") {
    return `Lab 3 · Mediciones ETT · ${String(state.activeWindowId || "a5c").toUpperCase()}`;
  }
  const lvl = (FOREARM_LEVEL_META[state.forearmLevel] || FOREARM_LEVEL_META.mid).label;
  return `Lab 1 · Brazo Derecho · ${lvl}`;
}

function applyConsoleConfigToState(cfg) {
  if (!cfg) return;
  if (cfg.markerSide != null) state.markerSide = cfg.markerSide;
  if (cfg.gain != null) state.gain = cfg.gain;
  if (cfg.depthCm != null) state.depthCm = cfg.depthCm;
  if (cfg.isFrozen != null) state.isFrozen = cfg.isFrozen;
  if (cfg.showLabels != null) state.showLabels2D = cfg.showLabels;
  if (cfg.labelMode != null) state.labelMode2D = cfg.labelMode;
  else if (cfg.showLabels != null) state.labelMode2D = cfg.showLabels ? "margin" : "off";
  if (cfg.tgcNear != null) state.tgcNear = cfg.tgcNear;
  if (cfg.tgcMid != null) state.tgcMid = cfg.tgcMid;
  if (cfg.tgcFar != null) state.tgcFar = cfg.tgcFar;
  if (cfg.dynamicRangeDb != null) state.dynamicRangeDb = cfg.dynamicRangeDb;
  if (cfg.focusCm != null) state.focusCm = cfg.focusCm;
  if (cfg.chroma != null) state.chroma = cfg.chroma;
  if (cfg.colorDoppler != null) state.colorDoppler = cfg.colorDoppler;
  if (cfg.tourniquet != null) state.tourniquet = Boolean(cfg.tourniquet);
  if (cfg.showCenterLine != null) state.showCenterLine = Boolean(cfg.showCenterLine);
  if (cfg.quality != null) state.monitorQuality = cfg.quality;
}

const monitorConsole = new UltrasoundMonitorConsole({
  canvas: canvas2d,
  controlsHost: $("monitor-controls"),
  initialSettings: {
    markerSide: state.markerSide,
    gain: state.gain,
    depthCm: state.depthCm,
    isFrozen: state.isFrozen,
    showLabels: state.showLabels2D,
    labelMode: state.labelMode2D,
    tgcNear: state.tgcNear,
    tgcMid: state.tgcMid,
    tgcFar: state.tgcFar,
    dynamicRangeDb: state.dynamicRangeDb,
    focusCm: state.focusCm,
    chroma: state.chroma,
    colorDoppler: state.colorDoppler,
    tourniquet: state.tourniquet,
    showCenterLine: state.showCenterLine,
    quality: state.monitorQuality,
    mechTelemetry: state.mechTelemetry,
    mechEcgCine: state.mechEcgCine,
    mechTgc8Filters: state.mechTgc8Filters,
    mechMMode: state.mechMMode,
  },
  onChange: (cfg) => {
    applyConsoleConfigToState(cfg);
    if (isBooted) syncUiFromState();
  },
  onPinsChange: (pins) => {
    dualScreenBridge?.syncFromMain({ pinnedIds: pins });
  },
  onRequestRender: () => {
    if (isBooted) renderOnce(true);
  },
});
const monitor2d = monitorConsole;

const floatingMonitor = initFloatingMonitor({
  windowEl: $("monitor-window"),
  headerEl: $("monitor-header"),
  resizeHandleEl: $("monitor-resize"),
  collapseBtn: $("btn-monitor-collapse"),
  sizeBtns: document.querySelectorAll(".monitor-size-btn"),
  onResize: () => { if (isBooted) renderOnce(true); },
});

const popoutBtn = $("btn-monitor-popout");
let autoCollapsedByDual = false;
dualScreenBridge = new DualScreenMonitorBridge({
  popupUrl: "./monitor-ecografia-real/dual-screen-monitor.html?v=20261220g",
  onControlChange: (cfg) => {
    applyConsoleConfigToState(cfg);
    if (isBooted) syncUiFromState();
  },
  onHoverChange: (id) => {
    if (state.hoveredId !== id) {
      state.hoveredId = id;
      if (isBooted) renderOnce(true);
    }
  },
  onStatusChange: (status) => {
    if (popoutBtn) {
      popoutBtn.classList.toggle("is-active", status.isOpen);
      popoutBtn.classList.toggle("is-amber", !status.isOpen);
      popoutBtn.textContent = status.isOpen ? "● 2.ª ON" : "↗ 2.ª";
    }
    if (status.isOpen) {
      if (status.autoCollapseMain && !floatingMonitor.isCollapsed()) {
        floatingMonitor.setCollapsed(true);
        autoCollapsedByDual = true;
      } else if (!status.autoCollapseMain && autoCollapsedByDual) {
        floatingMonitor.setCollapsed(false);
        autoCollapsedByDual = false;
      }
    } else if (autoCollapsedByDual) {
      floatingMonitor.setCollapsed(false);
      autoCollapsedByDual = false;
    }
  },
  onRequestRender: () => {
    if (isBooted) renderOnce(true);
  },
});
state.monitorQuality = dualScreenBridge.getPrefs().quality || "hd";

popoutBtn?.addEventListener("click", () => {
  hideTooltip(true);
  const ok = dualScreenBridge.toggle({
    settings: monitorConsole.getSettings(),
    probeSpec: PROBE_SPECS[state.probeType],
    contextLabel: getCurrentMonitorContextLabel(),
  });
  if (ok === false && !dualScreenBridge.isOpen) {
    hoverReadoutEl.textContent = "Permite ventanas emergentes (pop-ups) en tu navegador para abrir la 2.ª Pantalla.";
  }
});

const tvCastBtn = $("btn-monitor-tv");
let autoCollapsedByTv = false;
tvCastBridge = new UniversalTvCastBridge({
  receiverPath: "./tv.html",
  dualScreenUrl: "./monitor-ecografia-real/dual-screen-monitor.html?v=20261220g",
  onRemoteControlChange: (patch) => {
    applyConsoleConfigToState(patch);
    if (isBooted) {
      syncUiFromState();
      renderOnce(true);
    }
  },
  onStatusChange: (status) => {
    if (tvCastBtn) {
      const live = status.clientCount > 0;
      tvCastBtn.classList.toggle("is-active", live);
      tvCastBtn.classList.toggle("is-amber", status.isStreaming && !live);
      tvCastBtn.textContent = live ? `● TV (${status.clientCount})` : status.isStreaming ? "📺 Sala ON" : "📺 TV";
    }
    if (status.clientCount > 0) {
      if (status.autoCollapseMain && !floatingMonitor.isCollapsed()) {
        floatingMonitor.setCollapsed(true);
        autoCollapsedByTv = true;
      } else if (!status.autoCollapseMain && autoCollapsedByTv) {
        floatingMonitor.setCollapsed(false);
        autoCollapsedByTv = false;
      }
      if (isBooted) renderOnce(true);
    } else if (autoCollapsedByTv) {
      floatingMonitor.setCollapsed(false);
      autoCollapsedByTv = false;
    }
  },
  onRequestRender: () => {
    if (isBooted) renderOnce(true);
  },
  onOpenDualCine: () => {
    dualScreenBridge.setPrefs({ extLayout: "cine" });
    dualScreenBridge.open({
      settings: monitorConsole.getSettings(),
      probeSpec: PROBE_SPECS[state.probeType],
      contextLabel: getCurrentMonitorContextLabel(),
    });
  },
});

tvCastBtn?.addEventListener("click", () => {
  hideTooltip(true);
  tvCastBridge.syncState({
    settings: monitorConsole.getSettings(),
    contextLabel: getCurrentMonitorContextLabel(),
  });
  tvCastBridge.toggleModal();
});

spenLayer = new StylusOverlayLayer({
  stageEl: document.querySelector(".stage-wrap"),
  toggleBtn: $("btn-spen-layer"),
  popupSelector: "#edu-tooltip",
  handedness: "right",
  onPressureChange: (pct) => {
    if (state.probeFixed || state.locks.compress) return;
    state.activeDemo = null;
    state.targetMoves.compress = clampNum(pct, 0, 100);
    state.uiDirty = true;
  },
});

const PALETTE_CAPTURE_BG = {
  hyrule: "#dce8e3",
  zonai: "#151f1d",
  paper: "#f1ece1",
  anime: "#181720",
  soft: "#181b22",
};

const notesCaptureStudio = new NotesCaptureStudio({
  captureBtn: $("btn-capture"),
  notesBtn: $("btn-notes"),
  spenLayer,
  appTitle: "Eco Corazón · Apuntes S-Pen",
  onBeforeCapture: () => {
    hideTooltip(true);
    if (isBooted) renderOnce(true);
  },
  getContextLabel: () => {
    if (state.activeLab === "thorax") {
      return `Lab 2 · Tórax & Corazón · ${String(state.activeWindowId || "plax").toUpperCase()}`;
    }
    if (state.activeLab === "tte") {
      return `Lab 3 · Mediciones ETT · ${String(state.activeWindowId || "a5c").toUpperCase()}`;
    }
    const lvl = (FOREARM_LEVEL_META[state.forearmLevel] || FOREARM_LEVEL_META.mid).label;
    return `Lab 1 · Notch & Brazo Derecho · ${lvl}`;
  },
  getCaptureTargets: () => ({
    stageCanvas: canvas3d,
    monitorWindow: $("monitor-window"),
    monitorCanvas: canvas2d,
    backgroundColor: PALETTE_CAPTURE_BG[state.visualStyle] || "#dce8e3",
  }),
});
$("btn-notes")?.addEventListener("click", () => hideTooltip(true));
$("btn-capture")?.addEventListener("click", () => hideTooltip(true));

function shortestAngleRad(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

const axisGizmo = new AxisGizmo(
  $("axis-gizmo"),
  (axis, allAxes) => {
    stopCamInertia();
    const nearSame =
      Math.abs(shortestAngleRad(state.camera.yaw, axis.yaw)) < 0.18 &&
      Math.abs(state.camera.pitch - axis.pitch) < 0.18;
    const goal = nearSame && allAxes ? (allAxes.find((a) => a.id === axis.opp) || axis) : axis;
    const smoothYaw = state.camera.yaw + shortestAngleRad(state.camera.yaw, goal.yaw);
    targetCamera = {
      yaw: smoothYaw,
      pitch: goal.pitch,
      distance: state.camera.distance,
      target: [...state.camera.target],
    };
  },
  {
    onOrbitDrag: (dx, dy) => {
      stopCamInertia();
      targetCamera = null;
      state.camera.yaw -= dx * 0.011;
      state.camera.pitch = clampNum(state.camera.pitch + dy * 0.011, -1.52, 1.52);
    },
  }
);

// =============================================================================
// 3D GESTURE ENGINE (TABLET TOUCH + S-PEN + MULTI-TOUCH KEYPAD + PC KEYBOARD/MOUSE)
// =============================================================================
const GESTURE_META = {
  slide: { key: "Q", label: "Slide", hint: "Arrastra ↔ / ↕ para deslizar sonda" },
  rotate: { key: "W", label: "Rotate", hint: "Arrastra ↔ para rotar eje axial" },
  tilt: { key: "E", label: "Tilt", hint: "Arrastra ↕ / ↔ para abanicar haz" },
  rock: { key: "R", label: "Rock", hint: "Arrastra ↔ para balancear (heel-toe)" },
  compress: { key: "T", label: "Compress", hint: "Arrastra ↓ presionar (↑ soltar)" },
  pan: { key: "H", label: "✋ Pan", hint: "Arrastra en cualquier parte para mover todo el 3D" },
  orbit: { key: "Y", label: "Orbit 3D", hint: "Modelo=Rotar · Sonda/Anillo=Mover · Fondo=Pan · 2 dedos=Zoom+Pan" },
};

const clampNum = (v, min, max) => Math.max(min, Math.min(max, v));

// Last rendered world-space probe bases for camera-aligned touch/S-Pen/mouse dragging
let lastWorldPose = null;
let lastWorldBasePose = null;
let directDragAxis = null; // Temporary axis override when dragging a 3D gizmo ring or the probe directly!
let directSurfaceAxis = null; // Temporary axis override when grabbing a 3D Blender RGB ring/arrow on the Arm/Thorax!

// Smooth camera release inertia (momentum) for native-feeling tablet/S-Pen 3D navigation
const camInertia = { yaw: 0, pitch: 0, panX: 0, panY: 0 };
function stopCamInertia() {
  camInertia.yaw = 0;
  camInertia.pitch = 0;
  camInertia.panX = 0;
  camInertia.panY = 0;
}

/** Viewport-normalized orbit radians/px so phones, tablets, and desktop monitors feel consistent. */
function getOrbitSensitivity() {
  const dim = clampNum(Math.min(canvas3d.clientWidth || 720, canvas3d.clientHeight || 600), 340, 1080);
  return (Math.PI * 1.18) / dim;
}

/**
 * Nonlinear precision curve for touch/S-Pen deltas:
 * - Micro-movements (< 3.5 px): gently damped for surgical 1° control without fingertip jitter
 * - Wide sweeps (> 14 px): smoothly accelerated so 90°-180° turns take one comfortable stroke
 * - Mouse stays crisp 1:1
 */
function shapeMotionDelta(dx, dy, pointerType = "mouse") {
  if (pointerType === "mouse") return [dx, dy];
  const speed = Math.hypot(dx, dy);
  if (speed < 1e-4) return [0, 0];
  let gain;
  if (pointerType === "pen") {
    gain = speed < 3.5 ? 0.78 : speed < 14 ? 0.78 + ((speed - 3.5) / 10.5) * 0.28 : Math.min(1.32, 1.06 + (speed - 14) * 0.016);
  } else {
    gain = speed < 3.5 ? 0.68 : speed < 14 ? 0.68 + ((speed - 3.5) / 10.5) * 0.40 : Math.min(1.42, 1.08 + (speed - 14) * 0.02);
  }
  return [dx * gain, dy * gain];
}

function wrapDeg360(deg) {
  let v = ((deg + 180) % 360 + 360) % 360 - 180;
  return Math.round(v * 10) / 10;
}

function formatModeValue(mode) {
  if (mode === "slide") return `${state.moves.slideX.toFixed(1)}, ${state.moves.slideY.toFixed(1)} cm`;
  if (mode === "rotate") return `${state.moves.rotate.toFixed(1)}°`;
  if (mode === "tilt") return `${state.moves.tilt.toFixed(1)}°`;
  if (mode === "rock") return `${state.moves.rock.toFixed(1)}°`;
  if (mode === "compress") return `${Math.round(state.moves.compress)}%`;
  if (mode === "pan") return "✋ Pan";
  return "Orbit";
}

function inverseRotateDirByRigid(dir, tf) {
  const rx = -((tf.rx || 0) * Math.PI) / 180;
  const ry = -((tf.ry || 0) * Math.PI) / 180;
  const rz = -((tf.rz || 0) * Math.PI) / 180;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);

  let [x, y, z] = dir;
  // Exact inverse of Rx -> Ry -> Rz is Rz^-1 -> Ry^-1 -> Rx^-1
  let x1 = x * cz - y * sz;
  let y1 = x * sz + y * cz;
  x = x1; y = y1;
  let x2 = x * cy + z * sy;
  let z2 = -x * sy + z * cy;
  x = x2; z = z2;
  let y3 = y * cx - z * sx;
  let z3 = y * sx + z * cx;
  const len = Math.hypot(x, y3, z3) || 1;
  return [x / len, y3 / len, z3 / len];
}

function inverseTransformPointByRigid(pt, tf, pivot) {
  const [px, py, pz] = pivot;
  const sc = Math.max(0.05, tf.scale ?? 1);
  const v = [pt[0] - px - (tf.tx || 0), pt[1] - py - (tf.ty || 0), pt[2] - pz - (tf.tz || 0)];
  const rx = -((tf.rx || 0) * Math.PI) / 180;
  const ry = -((tf.ry || 0) * Math.PI) / 180;
  const rz = -((tf.rz || 0) * Math.PI) / 180;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);

  let [x, y, z] = v;
  let x1 = x * cz - y * sz;
  let y1 = x * sz + y * cz;
  x = x1; y = y1;
  let x2 = x * cy + z * sy;
  let z2 = -x * sy + z * cy;
  x = x2; z = z2;
  let y3 = y * cx - z * sx;
  let z3 = y * sx + z * cx;
  return [x / sc + px, y3 / sc + py, z3 / sc + pz];
}

/** Raycast a CSS pointer coordinate directly onto the sculpted 3D thorax skin surface. */
function raycastThoraxSurfaceAtCss(cssX, cssY) {
  if (!(state.anatomyPack === "heart" || state.surfaceType === "thorax")) return null;
  const ray = viewport3d.screenToRay(cssX, cssY);
  if (!ray) return null;
  let origin = ray.origin;
  let dir = ray.dir;
  if (hasRigidTransform(state.surfaceTransform)) {
    const surfPivot = [0, 0, 1.5];
    origin = inverseTransformPointByRigid(origin, state.surfaceTransform, surfPivot);
    dir = inverseRotateDirByRigid(dir, state.surfaceTransform);
  }
  const respState = evaluateRespiration(state.respPhase);
  const insp01 = state.playResp ? respState.insp01 : 0;
  return thoraxSurfaceField.raycastChestFromCamera(origin, dir, insp01);
}

let thoraxSlideGrab = null;

function applyProbeDelta(mode, rawDx, rawDy, pointerType = "mouse", opts = null) {
  if (state.probeFixed || state.locks[mode]) return false;
  const [dx, dy] = shapeMotionDelta(rawDx, rawDy, pointerType);
  const k = pointerType === "pen" ? 0.88 : 1.0;
  const cam = viewport3d.lastCamBasis;
  const useScreenAlign = !(opts && opts.fromKeycap) && Boolean(cam && lastWorldPose && lastWorldBasePose);
  state.activeDemo = null;

  // Screen drag vector in 3D world coordinates (CSS +Y is down -> -cam.up)
  let wx = 0, wy = 0, wz = 0;
  if (useScreenAlign) {
    const r = cam.right;
    const u = cam.up;
    wx = r[0] * dx - u[0] * dy;
    wy = r[1] * dx - u[1] * dy;
    wz = r[2] * dx - u[2] * dy;
  }
  const dot3 = (ax, ay, az, b) => ax * b[0] + ay * b[1] + az * b[2];

  if (mode === "slide") {
    const [xMin, xMax] = getSlideXRange();
    const [yMin, yMax] = getSlideYRange();
    const isThorax = state.anatomyPack === "heart" || state.surfaceType === "thorax";

    // 1:1 Direct Pointer-to-Thorax Surface Gliding along sculpted anatomical reliefs!
    if (isThorax && opts && opts.thoraxDirectHit) {
      const respState = evaluateRespiration(state.respPhase);
      const insp01 = state.playResp ? respState.insp01 : 0;
      const delta = thoraxSurfaceField.computeSlideForSurfaceTarget(
        getBaseProbePose(),
        opts.thoraxDirectHit.theta,
        opts.thoraxDirectHit.y,
        insp01
      );
      state.targetMoves.slideX = clampNum(delta.slideX, xMin, xMax);
      state.targetMoves.slideY = clampNum(delta.slideY, yMin, yMax);
    } else if (isThorax) {
      // Anatomical chest-tangent fallback (virtual keycaps, keyboard, or cursor past chest silhouette)
      const scaleT = 0.036 * k;
      if (useScreenAlign && lastThoraxContact && lastThoraxContact.tangentTheta && lastThoraxContact.tangentY) {
        const hasTf = hasRigidTransform(state.surfaceTransform);
        const axTheta = hasTf
          ? rotateDirByRigid(lastThoraxContact.tangentTheta, state.surfaceTransform)
          : lastThoraxContact.tangentTheta;
        const axY = hasTf
          ? rotateDirByRigid(lastThoraxContact.tangentY, state.surfaceTransform)
          : lastThoraxContact.tangentY;
        const projX = dot3(wx, wy, wz, axTheta);
        const projY = dot3(wx, wy, wz, axY);
        const rLenX = Math.hypot(dot3(cam.right[0], cam.right[1], cam.right[2], axTheta), dot3(cam.up[0], cam.up[1], cam.up[2], axTheta));
        const rLenY = Math.hypot(dot3(cam.right[0], cam.right[1], cam.right[2], axY), dot3(cam.up[0], cam.up[1], cam.up[2], axY));
        const dX = rLenX > 0.22 ? projX / Math.max(0.45, rLenX) : dx;
        const dY = rLenY > 0.22 ? projY / Math.max(0.45, rLenY) : -dy;
        state.targetMoves.slideX = clampNum(state.targetMoves.slideX + dX * scaleT, xMin, xMax);
        state.targetMoves.slideY = clampNum(state.targetMoves.slideY + dY * scaleT, yMin, yMax);
      } else {
        state.targetMoves.slideX = clampNum(state.targetMoves.slideX + dx * scaleT, xMin, xMax);
        state.targetMoves.slideY = clampNum(state.targetMoves.slideY - dy * scaleT, yMin, yMax);
      }
    } else {
      const scaleX = 0.022 * k;
      const scaleY = (state.anatomyPack === "vessels" ? 0.045 : 0.022) * k;
      if (useScreenAlign) {
        // Right Arm: +slideX moves along -base.markDir; +slideY moves along +base.planeNormal
        const axisX = lastWorldBasePose.markDir;
        const axisY = lastWorldBasePose.planeNormal;
        const projX = -dot3(wx, wy, wz, axisX);
        const projY = dot3(wx, wy, wz, axisY);
        const rLenX = Math.hypot(dot3(cam.right[0], cam.right[1], cam.right[2], axisX), dot3(cam.up[0], cam.up[1], cam.up[2], axisX));
        const rLenY = Math.hypot(dot3(cam.right[0], cam.right[1], cam.right[2], axisY), dot3(cam.up[0], cam.up[1], cam.up[2], axisY));
        const dX = rLenX > 0.22 ? projX / Math.max(0.45, rLenX) : dx;
        const dY = rLenY > 0.22 ? projY / Math.max(0.45, rLenY) : -dy;
        state.targetMoves.slideX = clampNum(state.targetMoves.slideX + dX * scaleX, xMin, xMax);
        state.targetMoves.slideY = clampNum(state.targetMoves.slideY + dY * scaleY, yMin, yMax);
      } else {
        state.targetMoves.slideX = clampNum(state.targetMoves.slideX + dx * scaleX, xMin, xMax);
        state.targetMoves.slideY = clampNum(state.targetMoves.slideY - dy * scaleY, yMin, yMax);
      }
    }
  } else if (mode === "rotate") {
    let dRot = dx * 0.52 * k;
    // Circular screen-space angular tracking when directly grabbing the 3D Rotate ring or Notch!
    if (opts && opts.circularPivotCss && opts.prevCss && opts.curCss && cam && lastWorldPose) {
      const px = opts.circularPivotCss.x;
      const py = opts.circularPivotCss.y;
      const r1 = Math.hypot(opts.prevCss.x - px, opts.prevCss.y - py);
      const r2 = Math.hypot(opts.curCss.x - px, opts.curCss.y - py);
      const faceDot = dot3(cam.forward[0], cam.forward[1], cam.forward[2], lastWorldPose.beamDir);
      if (r1 > 16 && r2 > 16 && Math.abs(faceDot) > 0.28) {
        let dAng = Math.atan2(opts.curCss.y - py, opts.curCss.x - px) - Math.atan2(opts.prevCss.y - py, opts.prevCss.x - px);
        if (dAng > Math.PI) dAng -= Math.PI * 2;
        if (dAng < -Math.PI) dAng += Math.PI * 2;
        const sign = faceDot >= 0 ? -1 : 1;
        dRot = (dAng * 180) / Math.PI * sign * k;
      }
    }
    let next = state.targetMoves.rotate + dRot;
    if (next > 180) next -= 360;
    if (next < -180) next += 360;
    state.targetMoves.rotate = next;
  } else if (mode === "tilt") {
    if (useScreenAlign) {
      // +tilt swings probe handle (-beamDir) toward +planeNormal
      const n = lastWorldPose.planeNormal;
      const vis = Math.hypot(dot3(cam.right[0], cam.right[1], cam.right[2], n), dot3(cam.up[0], cam.up[1], cam.up[2], n));
      const dProj = vis > 0.25 ? dot3(wx, wy, wz, n) / Math.max(0.45, vis) : (dy + dx * 0.35);
      state.targetMoves.tilt = clampNum(state.targetMoves.tilt + dProj * 0.30 * k, -45, 45);
    } else {
      state.targetMoves.tilt = clampNum(state.targetMoves.tilt + (dy * 0.28 + dx * 0.10) * k, -45, 45);
    }
  } else if (mode === "rock") {
    if (useScreenAlign) {
      // +rock swings probe handle (-beamDir) toward -markDir
      const m = lastWorldPose.markDir;
      const vis = Math.hypot(dot3(cam.right[0], cam.right[1], cam.right[2], m), dot3(cam.up[0], cam.up[1], cam.up[2], m));
      const dProj = vis > 0.25 ? -dot3(wx, wy, wz, m) / Math.max(0.45, vis) : dx;
      state.targetMoves.rock = clampNum(state.targetMoves.rock + dProj * 0.30 * k, -35, 35);
    } else {
      state.targetMoves.rock = clampNum(state.targetMoves.rock + dx * 0.28 * k, -35, 35);
    }
  } else if (mode === "compress") {
    if (useScreenAlign) {
      const b = lastWorldPose.beamDir;
      const vis = Math.hypot(dot3(cam.right[0], cam.right[1], cam.right[2], b), dot3(cam.up[0], cam.up[1], cam.up[2], b));
      const dProj = vis > 0.38 ? dot3(wx, wy, wz, b) / Math.max(0.5, vis) : dy;
      state.targetMoves.compress = clampNum(state.targetMoves.compress + dProj * 0.55 * k, 0, 100);
    } else {
      state.targetMoves.compress = clampNum(state.targetMoves.compress + dy * 0.55 * k, 0, 100);
    }
  } else {
    return false;
  }
  state.uiDirty = true;
  return true;
}

function applySurfaceDelta(tool, rawDx, rawDy, pointerType = "mouse", axisOverride = null) {
  const [dx, dy] = shapeMotionDelta(rawDx, rawDy, pointerType);
  const tf = state.surfaceTransform;
  const ax = axisOverride || state.surfaceAxis;
  const cam = viewport3d.lastCamBasis;

  if (tool === "grab") {
    if (cam) {
      const r = cam.right;
      const u = cam.up;
      const wx = r[0] * dx - u[0] * dy;
      const wy = r[1] * dx - u[1] * dy;
      const wz = r[2] * dx - u[2] * dy;
      const scale = 0.032;
      if (ax === "x") {
        const vis = Math.hypot(r[0], u[0]);
        tf.tx = clampNum(tf.tx + (vis > 0.22 ? wx / Math.max(0.45, vis) : dx) * scale, -10, 10);
      } else if (ax === "y") {
        const vis = Math.hypot(r[1], u[1]);
        tf.ty = clampNum(tf.ty + (vis > 0.22 ? wy / Math.max(0.45, vis) : -dy) * scale, -10, 10);
      } else if (ax === "z") {
        const vis = Math.hypot(r[2], u[2]);
        tf.tz = clampNum(tf.tz + (vis > 0.22 ? wz / Math.max(0.45, vis) : dx - dy) * scale, -10, 10);
      } else {
        tf.tx = clampNum(tf.tx + wx * scale, -10, 10);
        tf.ty = clampNum(tf.ty + wy * scale, -10, 10);
        tf.tz = clampNum(tf.tz + wz * scale, -10, 10);
      }
    } else {
      if (ax === "x") tf.tx = clampNum(tf.tx + dx * 0.035, -10, 10);
      else if (ax === "y") tf.ty = clampNum(tf.ty - dy * 0.035, -10, 10);
      else if (ax === "z") tf.tz = clampNum(tf.tz + (dx - dy) * 0.03, -10, 10);
      else {
        tf.tx = clampNum(tf.tx + dx * 0.035, -10, 10);
        tf.ty = clampNum(tf.ty - dy * 0.035, -10, 10);
      }
    }
  } else if (tool === "rotate") {
    if (ax === "x") tf.rx = wrapDeg360(tf.rx + (dy + dx * 0.45) * 0.68);
    else if (ax === "y") tf.ry = wrapDeg360(tf.ry + dx * 0.72);
    else if (ax === "z") tf.rz = wrapDeg360(tf.rz - (dx + dy * 0.35) * 0.72);
    else {
      tf.ry = wrapDeg360(tf.ry + dx * 0.68);
      tf.rx = wrapDeg360(tf.rx + dy * 0.68);
    }
  } else if (tool === "scale") {
    tf.scale = Number(clampNum(tf.scale + (dx - dy) * 0.005, 0.3, 2.5).toFixed(2));
  } else {
    return false;
  }
  state.uiDirty = true;
  return true;
}

// Floating Live Scrub Pill (feedback right above Finger / S-Pen when scrubbing a letter key or holding + dragging)
const scrubPillEl = $("touch-scrub-pill");
const scrubKeyEl = $("scrub-pill-key");
const scrubLabelEl = $("scrub-pill-label");
const scrubValEl = $("scrub-pill-val");
let lastScrubX = -1;
let lastScrubY = -1;

function showScrubPill(keyText, labelText, valText, clientX, clientY, isAmber = false) {
  if (!scrubPillEl) return;
  if (scrubKeyEl.textContent !== keyText) scrubKeyEl.textContent = keyText;
  if (scrubLabelEl.textContent !== labelText) scrubLabelEl.textContent = labelText;
  if (scrubValEl.textContent !== valText) scrubValEl.textContent = valText;
  scrubPillEl.classList.toggle("is-compress", isAmber);
  if (scrubPillEl.hidden) scrubPillEl.hidden = false;
  const x = Math.round(clampNum(clientX, 78, window.innerWidth - 78));
  const y = Math.round(clampNum(clientY - 18, 62, window.innerHeight - 28));
  if (x !== lastScrubX || y !== lastScrubY) {
    lastScrubX = x;
    lastScrubY = y;
    scrubPillEl.style.left = `${x}px`;
    scrubPillEl.style.top = `${y}px`;
  }
}

function hideScrubPill() {
  if (scrubPillEl) scrubPillEl.hidden = true;
  lastScrubX = -1;
  lastScrubY = -1;
}

function syncTouchPadUi() {
  const stageWrap = document.querySelector(".stage-wrap");
  const probeDock = $("touch-dock-probe");
  const surfDock = $("touch-dock-surface");
  const padBtn = $("btn-touch-pad");
  if (stageWrap) stageWrap.classList.toggle("is-pad-hidden", !state.touchPadVisible);
  if (padBtn) padBtn.classList.toggle("is-active", state.touchPadVisible);

  const layout = state.touchPadLayout || "bottom";
  if (probeDock) probeDock.dataset.padLayout = layout;
  if (surfDock) surfDock.dataset.padLayout = layout;

  // Keep floating monitor clear of Right Thumb Pad (for left-handed tablet/S-Pen users)
  const monEl = $("monitor-window");
  if (monEl && state.touchPadVisible && layout === "right") {
    const mRect = monEl.getBoundingClientRect();
    const rightReserve = window.innerWidth - 166;
    if (mRect.right > rightReserve && mRect.bottom > 130) {
      const safeLeft = Math.max(12, rightReserve - mRect.width);
      monEl.style.left = `${Math.round(safeLeft)}px`;
      monEl.style.right = "auto";
    }
  }

  const layoutIcon = layout === "bottom" ? "◧" : layout === "left" ? "◨" : "⬓";
  const layoutTitle =
    layout === "bottom"
      ? "Cambiar a Pulgar Izquierdo (ideal S-Pen derecho)"
      : layout === "left"
        ? "Cambiar a Pulgar Derecho (ideal S-Pen zurdo)"
        : "Cambiar a Barra Inferior";
  for (const id of ["btn-pad-layout", "btn-pad-layout-surf"]) {
    const b = $(id);
    if (b) {
      b.textContent = layoutIcon;
      b.title = layoutTitle;
    }
  }
}

function updateGestureHud() {
  const hud = $("gesture-hud");
  const keyEl = $("gesture-hud-key");
  const textEl = $("gesture-hud-text");
  const probeDock = $("touch-dock-probe");
  const surfDock = $("touch-dock-surface");
  const padValEl = $("pad-active-val");
  const padFreezeBtn = $("pad-freeze");

  syncTouchPadUi();

  const isPanActive = state.surfaceLocked
    ? state.gestureMode === "pan"
    : state.surfaceEditTool === "pan";
  const isOrbitActive = state.surfaceLocked
    ? state.gestureMode === "orbit"
    : state.surfaceEditTool === "orbit";

  $("nav-pan").classList.toggle("is-active", isPanActive);
  $("nav-orbit").classList.toggle("is-active", isOrbitActive);
  canvas3d.classList.toggle("is-pan-mode", isPanActive);
  if (padFreezeBtn) padFreezeBtn.classList.toggle("is-amber", state.isFrozen);

  // When Layer 1 Surface is unlocked (Blender Surface Edit Mode), switch dock & HUD seamlessly
  if (!state.surfaceLocked) {
    probeDock.style.display = "none";
    surfDock.style.display = "flex";
    const t = state.surfaceEditTool;
    const ax = state.surfaceAxis.toUpperCase();
    const tf = state.surfaceTransform;
    if (t === "grab") {
      keyEl.textContent = "G";
      textEl.textContent = `Surface MOVE [${ax}] (${tf.tx.toFixed(1)}, ${tf.ty.toFixed(1)}, ${tf.tz.toFixed(1)} cm)`;
    } else if (t === "rotate") {
      keyEl.textContent = "R";
      textEl.textContent = `Brazo Libre 360° [${ax}] (${Math.round(tf.rx)}°, ${Math.round(tf.ry)}°, ${Math.round(tf.rz)}°)`;
    } else if (t === "scale") {
      keyEl.textContent = "S";
      textEl.textContent = `Escala Brazo (${tf.scale.toFixed(2)}×)`;
    } else if (t === "pan") {
      keyEl.textContent = "H";
      textEl.textContent = `✋ Pan · Arrastra para mover encuadre`;
    } else {
      keyEl.textContent = "Y";
      textEl.textContent = `Orbit 3D · Toca G/R/S para mover brazo libre`;
    }
    hud.classList.toggle("is-compress", t === "scale");
    canvas3d.classList.toggle("is-probe-gesture", t !== "orbit" && t !== "pan");

    for (const tool of ["grab", "rotate", "scale", "pan", "orbit"]) {
      const dockBtn = $(`sdock-${tool}`);
      if (dockBtn) dockBtn.classList.toggle("is-active", t === tool);
      const sideBtn = $(`stool-${tool}`);
      if (sideBtn) sideBtn.classList.toggle("is-active", t === tool);
    }
    for (const a of ["free", "x", "y", "z"]) {
      const ab = $(`saxis-${a}`);
      if (ab) ab.classList.toggle("is-active", state.surfaceAxis === a);
      const dab = $(`sdock-axis-${a}`);
      if (dab) dab.classList.toggle("is-active", state.surfaceAxis === a);
    }
    return;
  }

  probeDock.style.display = "flex";
  surfDock.style.display = "none";

  const mode = state.gestureMode;
  const meta = GESTURE_META[mode] || GESTURE_META.orbit;
  keyEl.textContent = meta.key;

  const valStr = formatModeValue(mode);
  const valuePart = mode === "orbit" || mode === "pan" ? "" : ` (${valStr})`;

  const locked = mode !== "orbit" && mode !== "pan" && (state.probeFixed || state.locks[mode]);
  textEl.textContent = state.probeFixed && mode !== "orbit" && mode !== "pan"
    ? `Sonda FIJA · Arrastra para orbitar 360°`
    : locked
      ? `${meta.label} FIJO · desbloquea en Panel`
      : `${meta.label}${valuePart} · ${meta.hint}`;

  if (padValEl) {
    padValEl.textContent = mode === "orbit" || mode === "pan"
      ? `${meta.key} · ${valStr}`
      : `${meta.key} · ${valStr}`;
  }

  hud.classList.toggle("is-compress", mode === "compress" || state.probeFixed);
  canvas3d.classList.toggle("is-probe-gesture", mode !== "orbit" && mode !== "pan" && !state.probeFixed);

  for (const m of Object.keys(GESTURE_META)) {
    const btn = $(`gmode-${m}`);
    if (btn) btn.classList.toggle("is-active", m === mode);
  }
}

function setGestureMode(mode) {
  if (!GESTURE_META[mode]) return;
  state.gestureMode = mode;
  if (mode !== "orbit" && mode !== "pan") state.activeDemo = null;
  updateGestureHud();
}

function setSurfaceEditTool(tool) {
  state.surfaceEditTool = tool;
  updateGestureHud();
}

function centerSurface() {
  state.surfaceTransform.rx = 0;
  state.surfaceTransform.ry = 0;
  state.surfaceTransform.rz = 0;
  state.surfaceTransform.tx = 0;
  state.surfaceTransform.ty = 0;
  state.surfaceTransform.tz = 0;
  state.surfaceTransform.scale = 1.0;
  syncUiFromState();
}

function centerCameraView() {
  stopCamInertia();
  const tf = state.surfaceTransform;
  const isNarrow = window.innerWidth <= 900;
  if (state.anatomyPack === "heart") {
    const dist = isNarrow ? 34.0 : 32.0;
    state.camera.distance = dist;
    state.camera.target = computeSmartFreeTarget([0.2 + tf.tx, -1.0 + tf.ty, 1.0 + tf.tz], dist, state.camera.yaw);
  } else {
    const meta = FOREARM_LEVEL_META[state.forearmLevel] || FOREARM_LEVEL_META.mid;
    const dist = isNarrow ? meta.cam.distance + 2.5 : meta.cam.distance;
    state.camera.distance = dist;
    state.camera.target = computeSmartFreeTarget(
      [(meta.cam.target[0] || 0) + tf.tx, meta.cam.target[1] + tf.ty, meta.cam.target[2] + tf.tz],
      dist,
      state.camera.yaw
    );
  }
}

function fixSurfaceAndReturn() {
  state.surfaceLocked = true;
  if (state.isolatedLayer === "l1") {
    setIsolatedLayer("all");
  } else {
    syncUiFromState();
  }
}

// Blender Navigation Cluster buttons (Hand Pan, Orbit, Zoom +/-, Center View)
$("nav-pan").addEventListener("click", () => {
  if (!state.surfaceLocked) setSurfaceEditTool("pan");
  else setGestureMode("pan");
});
$("nav-orbit").addEventListener("click", () => {
  if (!state.surfaceLocked) setSurfaceEditTool("orbit");
  else setGestureMode("orbit");
});
$("nav-zoom-in").addEventListener("click", () => {
  stopCamInertia();
  state.camera.distance = clampNum(state.camera.distance - 2.4, 8.0, 48.0);
});
$("nav-zoom-out").addEventListener("click", () => {
  stopCamInertia();
  state.camera.distance = clampNum(state.camera.distance + 2.4, 8.0, 48.0);
});
$("nav-center-cam").addEventListener("click", centerCameraView);

// =============================================================================
// 3-IN-1 VIRTUAL KEYCAP ENGINE FOR SAMSUNG TABLET (TOUCH + S-PEN + MULTI-TOUCH)
// 1) Tap a letter -> Latches mode active for single-finger / S-Pen dragging
// 2) Hold a letter with Thumb + Drag 3D canvas with 2nd Finger/S-Pen -> Keyboard+Mouse! (auto-returns on release)
// 3) Press a letter & Scrub directly off the key -> Continuous precision adjustment with live floating pill!
// =============================================================================
let heldVirtualKey = null;

function bindVirtualKeycaps(selector, isSurfaceDock) {
  for (const btn of document.querySelectorAll(selector)) {
    const mode = isSurfaceDock ? btn.dataset.stool : btn.dataset.gesture;
    if (!mode) continue;

    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      hideTooltip(true);
      stopCamInertia();

      const prevMode = isSurfaceDock ? state.surfaceEditTool : state.gestureMode;
      if (isSurfaceDock) setSurfaceEditTool(mode);
      else setGestureMode(mode);

      btn.classList.add("is-held");
      try { btn.setPointerCapture(e.pointerId); } catch {}

      heldVirtualKey = {
        pointerId: e.pointerId,
        btn,
        isSurfaceDock,
        mode,
        prevMode,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        scrubbed: false,
        usedWithCanvas: false,
        pointerType: e.pointerType || "touch",
      };
    });

    btn.addEventListener("pointermove", (e) => {
      if (!heldVirtualKey || heldVirtualKey.pointerId !== e.pointerId) return;
      const dx = e.clientX - heldVirtualKey.lastX;
      const dy = e.clientY - heldVirtualKey.lastY;
      heldVirtualKey.lastX = e.clientX;
      heldVirtualKey.lastY = e.clientY;

      const distFromStart = Math.hypot(e.clientX - heldVirtualKey.startX, e.clientY - heldVirtualKey.startY);
      if (!heldVirtualKey.scrubbed && distFromStart > 9) {
        heldVirtualKey.scrubbed = true;
      }
      if (!heldVirtualKey.scrubbed) return;

      if (isSurfaceDock) {
        if (mode === "pan") viewport3d.panCamera(state.camera, dx, dy);
        else if (mode === "orbit") {
          const [sdx, sdy] = shapeMotionDelta(dx, dy, heldVirtualKey.pointerType);
          const sens = getOrbitSensitivity();
          state.camera.yaw -= sdx * sens;
          state.camera.pitch = clampNum(state.camera.pitch + sdy * sens, -1.48, 1.48);
        } else {
          applySurfaceDelta(mode, dx, dy, heldVirtualKey.pointerType);
        }
        const keyMap = { grab: "G", rotate: "R", scale: "S", pan: "H", orbit: "Y" };
        showScrubPill(keyMap[mode] || "G", mode.toUpperCase(), state.surfaceAxis.toUpperCase(), e.clientX, e.clientY, mode === "scale");
      } else {
        if (mode === "pan") {
          viewport3d.panCamera(state.camera, dx, dy);
        } else if (mode === "orbit") {
          const [sdx, sdy] = shapeMotionDelta(dx, dy, heldVirtualKey.pointerType);
          const sens = getOrbitSensitivity();
          state.camera.yaw -= sdx * sens;
          state.camera.pitch = clampNum(state.camera.pitch + sdy * sens, -1.48, 1.48);
        } else if (mode === "compress") {
          // Near the bottom bezel of a tablet, dragging UP (-dy) gives 500+ px of open screen to reach 100%!
          const btnRect = btn.getBoundingClientRect();
          const nearBottom = btnRect.bottom > window.innerHeight - 140;
          applyProbeDelta("compress", dx, nearBottom ? -dy : dy, heldVirtualKey.pointerType, { fromKeycap: true });
        } else {
          applyProbeDelta(mode, dx, dy, heldVirtualKey.pointerType, { fromKeycap: true });
        }
        const meta = GESTURE_META[mode] || GESTURE_META.orbit;
        showScrubPill(meta.key, meta.label, formatModeValue(mode), e.clientX, Math.min(e.clientY - 38, window.innerHeight - 104), mode === "compress");
      }
    });

    const releaseKey = (e) => {
      if (!heldVirtualKey || heldVirtualKey.pointerId !== e.pointerId) return;
      const hk = heldVirtualKey;
      heldVirtualKey = null;
      hk.btn.classList.remove("is-held");
      hideScrubPill();
      if (hk.scrubbed && hk.mode !== "orbit" && hk.mode !== "pan") {
        scheduleHdRefine2d();
      }

      // True Keyboard+Mouse emulation: if user held this key with thumb while dragging canvas with other finger/S-Pen,
      // spring back smoothly to previous mode (usually Orbit) when releasing the key!
      if (hk.usedWithCanvas && !hk.scrubbed && hk.prevMode !== hk.mode) {
        if (hk.isSurfaceDock) setSurfaceEditTool(hk.prevMode);
        else setGestureMode(hk.prevMode);
      }
    };

    btn.addEventListener("pointerup", releaseKey);
    btn.addEventListener("pointercancel", releaseKey);
  }
}

bindVirtualKeycaps("#touch-dock-probe .touch-key-btn[data-gesture]", false);
bindVirtualKeycaps("#touch-dock-surface .touch-key-btn[data-stool]", true);

$("sdock-center").addEventListener("click", centerSurface);
$("sdock-fix").addEventListener("click", fixSurfaceAndReturn);

// Surface dock axis toggles
for (const btn of document.querySelectorAll("#touch-dock-surface [data-saxis]")) {
  btn.addEventListener("click", () => {
    state.surfaceAxis = btn.dataset.saxis;
    updateGestureHud();
  });
}

// Precision Micro-Strip on Touch Keypad (-, +, +90°, Reset Axis, Freeze, Layout Switch)
function nudgeActiveAxis(dir) {
  const mode = state.gestureMode;
  if (mode === "orbit" || mode === "pan") {
    state.camera.distance = clampNum(state.camera.distance - dir * 2.0, 8.0, 48.0);
    return;
  }
  if (state.probeFixed || state.locks[mode]) return;
  state.activeDemo = null;
  if (mode === "rotate") {
    let next = state.targetMoves.rotate + dir * 1;
    if (next > 180) next -= 360;
    if (next < -180) next += 360;
    state.targetMoves.rotate = next;
  } else if (mode === "tilt") {
    state.targetMoves.tilt = clampNum(state.targetMoves.tilt + dir * 1, -45, 45);
  } else if (mode === "rock") {
    state.targetMoves.rock = clampNum(state.targetMoves.rock + dir * 1, -35, 35);
  } else if (mode === "compress") {
    state.targetMoves.compress = clampNum(state.targetMoves.compress + dir * 5, 0, 100);
  } else if (mode === "slide") {
    const [xMin, xMax] = getSlideXRange();
    state.targetMoves.slideX = clampNum(state.targetMoves.slideX + dir * 0.25, xMin, xMax);
  }
  state.uiDirty = true;
}

$("pad-step-minus").addEventListener("click", () => nudgeActiveAxis(-1));
$("pad-step-plus").addEventListener("click", () => nudgeActiveAxis(1));
$("pad-rot-90").addEventListener("click", () => {
  if (state.probeFixed || state.locks.rotate) return;
  let next = state.targetMoves.rotate + 90;
  if (next > 180) next -= 360;
  state.targetMoves.rotate = next;
  setGestureMode("rotate");
  syncUiFromState();
});
$("pad-zero-axis").addEventListener("click", () => {
  const mode = state.gestureMode;
  if (mode === "orbit" || mode === "pan") {
    centerCameraView();
    return;
  }
  if (state.probeFixed || state.locks[mode]) return;
  state.activeDemo = null;
  if (mode === "slide") {
    state.targetMoves.slideX = 0;
    state.targetMoves.slideY = 0;
  } else if (mode in state.targetMoves) {
    state.targetMoves[mode] = 0;
  }
  state.uiDirty = true;
});
$("pad-freeze").addEventListener("click", () => {
  state.isFrozen = !state.isFrozen;
  syncUiFromState();
});

const cyclePadLayout = () => {
  const order = ["bottom", "left", "right"];
  const idx = order.indexOf(state.touchPadLayout);
  state.touchPadLayout = order[(idx + 1) % order.length];
  saveUserPrefs();
  syncTouchPadUi();
};
$("btn-pad-layout").addEventListener("click", cyclePadLayout);
$("btn-pad-layout-surf").addEventListener("click", cyclePadLayout);

$("btn-touch-pad").addEventListener("click", () => {
  state.touchPadVisible = !state.touchPadVisible;
  saveUserPrefs();
  syncTouchPadUi();
});

// Sidebar collapse & Tablet Slide-Over Drawer management
function setSidebarHidden(hidden) {
  const ws = document.querySelector(".workspace");
  ws.classList.toggle("is-sidebar-hidden", hidden);
  const btn = $("btn-toggle-sidebar");
  btn.classList.toggle("is-active", !hidden && window.innerWidth <= 1080);
  btn.textContent = hidden ? "Panel" : (window.innerWidth <= 1080 ? "Cerrar Panel" : "Panel");
  setTimeout(() => renderOnce(true), 40);
}

$("btn-toggle-sidebar").addEventListener("click", () => {
  const ws = document.querySelector(".workspace");
  const currentlyHidden = ws.classList.contains("is-sidebar-hidden");
  setSidebarHidden(!currentlyHidden);
});
$("btn-sidebar-close").addEventListener("click", () => setSidebarHidden(true));
$("sidebar-backdrop").addEventListener("click", () => setSidebarHidden(true));

// Collapsible panel cards inside sidebar (clear chevron ▾/▸ + localStorage memory + Fold/Unfold All)
const FOLD_STORAGE_KEY = "eco_sidebar_folded_v1";
const DEFAULT_FOLDED_CARDS = new Set(["card-layer-1", "card-layer-2"]);
const sidebarCards = [...document.querySelectorAll(".sidebar .panel-card")];

function loadFoldedCardSet() {
  try {
    const raw = localStorage.getItem(FOLD_STORAGE_KEY);
    if (!raw) return new Set(DEFAULT_FOLDED_CARDS);
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr) : new Set(DEFAULT_FOLDED_CARDS);
  } catch {
    return new Set(DEFAULT_FOLDED_CARDS);
  }
}

function saveFoldedCardSet() {
  try {
    const folded = sidebarCards
      .filter((c) => c.id && c.classList.contains("is-folded"))
      .map((c) => c.id);
    localStorage.setItem(FOLD_STORAGE_KEY, JSON.stringify(folded));
  } catch {
    // ignore storage errors
  }
}

function syncFoldAllButton() {
  const btn = $("btn-fold-all-layers");
  if (!btn) return;
  const visibleCards = sidebarCards.filter((c) => c.style.display !== "none");
  const anyFolded = visibleCards.some((c) => c.classList.contains("is-folded"));
  btn.textContent = anyFolded ? "▾ Abrir todo" : "▸ Plegar todo";
}

function setCardFolded(cardId, folded) {
  const card = $(cardId);
  if (!card) return;
  card.classList.toggle("is-folded", Boolean(folded));
  saveFoldedCardSet();
  syncFoldAllButton();
}

const initialFolded = loadFoldedCardSet();
for (const card of sidebarCards) {
  if (card.id && initialFolded.has(card.id)) {
    card.classList.add("is-folded");
  }
  const headEl = card.querySelector(".panel-head") || card.querySelector(".panel-title");
  if (!headEl) continue;
  headEl.style.cursor = "pointer";
  headEl.title = "Toca para desplegar o plegar esta mecánica";
  headEl.addEventListener("click", (ev) => {
    if (ev.target.closest("button, input, label, select")) return;
    const willUnfold = card.classList.contains("is-folded");
    if (willUnfold) {
      // Single-screen accordion: auto-fold sibling cards so everything stays squared in 1 screen
      for (const other of sidebarCards) {
        if (other !== card && other.style.display !== "none") {
          other.classList.add("is-folded");
        }
      }
      card.classList.remove("is-folded");
    } else {
      card.classList.add("is-folded");
    }
    saveFoldedCardSet();
    syncFoldAllButton();
  });
}

$("btn-fold-all-layers")?.addEventListener("click", () => {
  const visibleCards = sidebarCards.filter((c) => c.style.display !== "none");
  const anyFolded = visibleCards.some((c) => c.classList.contains("is-folded"));
  for (const c of visibleCards) {
    c.classList.toggle("is-folded", !anyFolded);
  }
  saveFoldedCardSet();
  syncFoldAllButton();
});
syncFoldAllButton();

// Keyboard shortcuts (PC):
// - When Surface is unlocked (Blender Edit): G=Move, R=Rotate 360°, S=Scale, C=Center, H=Hand Pan, X/Z=Axis, Y=Orbit, Enter=Fix
// - When Surface is fixed (Probe Mode): Q=Slide, W=Rotate, E=Tilt, R=Rock, T=Compress, H=Hand Pan, Y=Orbit 3D, Space=Freeze
const KEY_TO_GESTURE = {
  q: "slide",
  w: "rotate",
  e: "tilt",
  r: "rock",
  t: "compress",
  h: "pan",
  y: "orbit",
};
window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = (e.target && e.target.tagName) || "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
  const k = e.key.toLowerCase();

  if (!state.surfaceLocked) {
    if (k === "g") { e.preventDefault(); setSurfaceEditTool("grab"); return; }
    if (k === "r") { e.preventDefault(); setSurfaceEditTool("rotate"); return; }
    if (k === "s") { e.preventDefault(); setSurfaceEditTool("scale"); return; }
    if (k === "h") { e.preventDefault(); setSurfaceEditTool("pan"); return; }
    if (k === "y") { e.preventDefault(); setSurfaceEditTool("orbit"); return; }
    if (k === "c") { e.preventDefault(); centerSurface(); return; }
    if (k === "x") { e.preventDefault(); state.surfaceAxis = state.surfaceAxis === "x" ? "free" : "x"; updateGestureHud(); return; }
    if (k === "z") { e.preventDefault(); state.surfaceAxis = state.surfaceAxis === "z" ? "free" : "z"; updateGestureHud(); return; }
    if (e.key === "Enter") { e.preventDefault(); fixSurfaceAndReturn(); return; }
  }

  if (KEY_TO_GESTURE[k]) {
    e.preventDefault();
    setGestureMode(KEY_TO_GESTURE[k]);
  } else if (e.code === "Space") {
    e.preventDefault();
    state.isFrozen = !state.isFrozen;
    syncUiFromState();
  }
});

// Multi-touch + S-Pen aware Pointer Events on 3D canvas
// - 1 finger / S-Pen on Probe or 3D Gizmo ring: DIRECT 3D probe manipulation (no button switching needed!)
// - 1 finger / S-Pen on 3D model: smooth viewport-normalized Orbit with soft release inertia
// - 1 finger / S-Pen on empty background: instant Hand Pan with soft release inertia
// - 2 fingers: STABILIZED Pinch-to-Zoom + 2-Finger Pan with zoom deadzone & anti-jump lift guard!
// - S-Pen barrel button / Shift+Drag / Right-Click: instant Hand Pan!
const activePointers = new Map();
let prevPinchDist = 0;
let startPinchDist = 0;
let pinchZoomUnlocked = false;
let prevPinchMid = null;
let smoothPinchRatio = 1.0;
let smoothPinchMidDx = 0;
let smoothPinchMidDy = 0;
let suppressSingleAfterPinch = false;
let dragButton = 0;

canvas3d.addEventListener("contextmenu", (e) => e.preventDefault());

let pointerDownPos = null;
let pointerDragged = false;
let dragStartedOnBackground = false;
let cachedCanvasRect = null;
let lastPickTs = 0;
let lastDragMoveTs = 0;
let lastDragAction = null; // "orbit" | "pan" | "probe" | "surface" | null
let dragVelYaw = 0;
let dragVelPitch = 0;
let dragVelPanX = 0;
let dragVelPanY = 0;
let smoothDx = 0;
let smoothDy = 0;
let directDragUsedCircular = false;

let hdRefine2dTimer = null;
let pendingHdRefine2d = false;
function scheduleHdRefine2d(delayMs = 95) {
  if (hdRefine2dTimer) clearTimeout(hdRefine2dTimer);
  hdRefine2dTimer = setTimeout(() => {
    hdRefine2dTimer = null;
    if (activePointers.size === 0 && !heldVirtualKey) {
      pendingHdRefine2d = true;
    }
  }, delayMs);
}

canvas3d.addEventListener("pointerdown", (e) => {
  // Real Palm Rejection: ignore resting palm touch events when S-Pen is active or contact area >= 26px!
  if (e.pointerType === "touch" && spenLayer && spenLayer.shouldRejectCanvasTouch(e).reject) {
    return;
  }
  // Pen priority: if a pen touches down while a stray resting palm touch was already in activePointers, evict the palm!
  if (e.pointerType === "pen") {
    for (const [pid, info] of [...activePointers.entries()]) {
      if (info.type === "touch") activePointers.delete(pid);
    }
    suppressSingleAfterPinch = false;
  }

  stopCamInertia();
  if (hdRefine2dTimer) {
    clearTimeout(hdRefine2dTimer);
    hdRefine2dTimer = null;
  }

  dragButton = e.button;
  pointerDownPos = { x: e.clientX, y: e.clientY };
  pointerDragged = false;
  targetCamera = null; // user immediately takes control of camera
  lastDragAction = null;
  lastDragMoveTs = performance.now();
  dragVelYaw = 0;
  dragVelPitch = 0;
  dragVelPanX = 0;
  dragVelPanY = 0;
  smoothDx = 0;
  smoothDy = 0;
  directDragAxis = null;
  directSurfaceAxis = null;
  directDragUsedCircular = false;
  thoraxSlideGrab = null;
  cachedCanvasRect = canvas3d.getBoundingClientRect();

  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
  try { canvas3d.setPointerCapture(e.pointerId); } catch {}
  hideTooltip();

  const localX = e.clientX - cachedCanvasRect.left;
  const localY = e.clientY - cachedCanvasRect.top;
  const isSecondaryPan = e.shiftKey || dragButton === 1 || dragButton === 2;

  // Single-pointer smart target detection (< 0.2 ms):
  // 1) Grabbing any 3D Gizmo ring/arrow or the Transducer itself manipulates that axis directly!
  // 2) In Thorax Slide mode (or direct probe grab): raycast 1:1 onto the sculpted chest surface reliefs!
  // 3) Otherwise in Orbit mode: touching empty background pans freely; touching the 3D model rotates it!
  if (activePointers.size === 1 && state.surfaceLocked && !isSecondaryPan && !heldVirtualKey) {
    const slopPx = e.pointerType === "touch" ? 14 : e.pointerType === "pen" ? 8 : 5;
    if (!state.probeFixed && state.gestureMode !== "pan") {
      const hitInter = viewport3d.pickInteractiveAtCss(localX, localY, slopPx);
      if (hitInter && hitInter.pickId) {
        if (hitInter.pickId.startsWith("gizmo_")) {
          const ax = hitInter.pickId.slice(6);
          if (!state.locks[ax]) {
            directDragAxis = ax;
            directDragUsedCircular = ax === "rotate";
          }
        } else if (state.gestureMode === "orbit" && hitInter.pickId === "probe_notch" && !state.locks.rotate) {
          directDragAxis = "rotate";
          directDragUsedCircular = true;
        } else if (state.gestureMode === "orbit" && hitInter.pickId.startsWith("probe_") && !state.locks.slide) {
          directDragAxis = "slide";
        }
      }
    }

    // Initialize 1:1 direct chest-surface gliding when sliding on Thorax!
    const isThorax = state.anatomyPack === "heart" || state.surfaceType === "thorax";
    const willSlideThorax =
      isThorax &&
      !state.probeFixed &&
      !state.locks.slide &&
      (directDragAxis === "slide" || (!directDragAxis && state.gestureMode === "slide"));
    if (willSlideThorax) {
      const surfHit = raycastThoraxSurfaceAtCss(localX, localY);
      if (surfHit) {
        if (directDragAxis === "slide" && lastThoraxContact) {
          // Grabbed the probe directly: preserve grab offset for zero jump!
          thoraxSlideGrab = {
            dTheta: lastThoraxContact.theta - surfHit.theta,
            dY: lastThoraxContact.y - surfHit.y,
          };
        } else {
          // Touched/clicked directly on a chest landmark in Q Slide mode: glide probe right to that chest spot!
          thoraxSlideGrab = { dTheta: 0, dY: 0 };
          applyProbeDelta("slide", 0, 0, e.pointerType, {
            thoraxDirectHit: { theta: surfHit.theta, y: surfHit.y },
          });
          lastDragAction = "probe";
        }
      }
    }

    if (!directDragAxis && state.gestureMode === "orbit") {
      const hitOnDown = viewport3d.pickAtCss(localX, localY, { fastPointerDown: true });
      dragStartedOnBackground = !hitOnDown;
    } else {
      dragStartedOnBackground = false;
    }
  } else if (
    activePointers.size === 1 &&
    !state.surfaceLocked &&
    !isSecondaryPan &&
    !heldVirtualKey &&
    state.surfaceEditTool !== "pan" &&
    state.surfaceEditTool !== "orbit"
  ) {
    // Blender Arm/Thorax Free Mode: grabbing a specific 3D RGB ring or XYZ arrow locks drag to that exact axis!
    const slopPx = e.pointerType === "touch" ? 16 : e.pointerType === "pen" ? 10 : 7;
    const hitInter = viewport3d.pickInteractiveAtCss(localX, localY, slopPx);
    if (hitInter && hitInter.pickId && (hitInter.pickId.startsWith("surf_ring_") || hitInter.pickId.startsWith("surf_axis_"))) {
      directSurfaceAxis = hitInter.pickId.slice(-1);
    }
    dragStartedOnBackground = false;
  } else {
    dragStartedOnBackground = false;
  }

  if (activePointers.size === 2) {
    const pts = [...activePointers.values()];
    prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
    startPinchDist = prevPinchDist;
    pinchZoomUnlocked = false;
    smoothPinchRatio = 1.0;
    smoothPinchMidDx = 0;
    smoothPinchMidDy = 0;
    prevPinchMid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
    suppressSingleAfterPinch = true;
    dragStartedOnBackground = false;
    directDragAxis = null;
    directSurfaceAxis = null;
    thoraxSlideGrab = null;
  }
});

canvas3d.addEventListener("pointermove", (e) => {
  if (activePointers.has(e.pointerId)) {
    const prev = activePointers.get(e.pointerId);
    const nowTs = performance.now();
    const dtMs = Math.max(4, Math.min(48, nowTs - lastDragMoveTs));

    // Coalesce high-frequency 120–240 Hz Samsung S-Pen / tablet touch sub-samples without dropping precision
    let curClientX = e.clientX;
    let curClientY = e.clientY;
    if (typeof e.getCoalescedEvents === "function") {
      const coalesced = e.getCoalescedEvents();
      if (coalesced && coalesced.length > 0) {
        const lastEv = coalesced[coalesced.length - 1];
        curClientX = lastEv.clientX;
        curClientY = lastEv.clientY;
      }
    }

    const rawDx = curClientX - prev.x;
    const rawDy = curClientY - prev.y;
    if (pointerDownPos && Math.hypot(curClientX - pointerDownPos.x, curClientY - pointerDownPos.y) > 5) {
      pointerDragged = true;
    }
    activePointers.set(e.pointerId, { x: curClientX, y: curClientY, type: e.pointerType });

    // Stabilized Two-Finger Touch: Smooth Pinch-to-Zoom (with deadzone) + 2-Finger Pan!
    if (activePointers.size >= 2) {
      const pts = [...activePointers.values()];
      const curDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const curMid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      if (prevPinchDist > 6 && prevPinchMid) {
        if (!pinchZoomUnlocked && Math.abs(curDist - startPinchDist) > 8) {
          pinchZoomUnlocked = true;
        }
        const targetRatio = pinchZoomUnlocked ? clampNum(prevPinchDist / curDist, 0.86, 1.16) : 1.0;
        smoothPinchRatio = smoothPinchRatio * 0.42 + targetRatio * 0.58;
        if (Math.abs(smoothPinchRatio - 1.0) > 0.0015) {
          state.camera.distance = clampNum(state.camera.distance * smoothPinchRatio, 8.0, 48.0);
        }
        const midDx = curMid.x - prevPinchMid.x;
        const midDy = curMid.y - prevPinchMid.y;
        smoothPinchMidDx = smoothPinchMidDx * 0.35 + midDx * 0.65;
        smoothPinchMidDy = smoothPinchMidDy * 0.35 + midDy * 0.65;
        viewport3d.panCamera(state.camera, smoothPinchMidDx, smoothPinchMidDy);
      }
      prevPinchDist = curDist;
      prevPinchMid = curMid;
      suppressSingleAfterPinch = true;
      lastDragAction = "pinch";
      lastDragMoveTs = nowTs;
      hideScrubPill();
      return;
    }

    // Anti-jump guard: ignore leftover single finger after a 2-finger pinch/pan until all fingers lift
    if (suppressSingleAfterPinch) return;

    // Gentle low-pass anti-jitter smoothing for finger touch (S-Pen stays crisp, mouse stays raw 1:1)
    const lp = e.pointerType === "touch" ? 0.64 : e.pointerType === "pen" ? 0.86 : 1.0;
    smoothDx = lp >= 0.99 ? rawDx : smoothDx * (1 - lp) + rawDx * lp;
    smoothDy = lp >= 0.99 ? rawDy : smoothDy * (1 - lp) + rawDy * lp;
    const dx = smoothDx;
    const dy = smoothDy;

    // Mark multi-touch Keyboard+Mouse hold as used on canvas!
    if (heldVirtualKey && pointerDragged) {
      heldVirtualKey.usedWithCanvas = true;
    }

    // Blender Hand / Pan: H / ✋ button, Shift+drag, Right/Middle click, S-Pen side button, OR empty-background drag in Orbit!
    const isPenBarrelPan = spenLayer ? spenLayer.isBarrelPanActive(e, dragButton) : false;
    const wantsPan =
      !directDragAxis &&
      (e.shiftKey ||
        isPenBarrelPan ||
        dragButton === 1 ||
        dragButton === 2 ||
        (state.surfaceLocked
          ? state.gestureMode === "pan" || (state.gestureMode === "orbit" && dragStartedOnBackground)
          : state.surfaceEditTool === "pan"));

    if (wantsPan) {
      viewport3d.panCamera(state.camera, dx, dy);
      const dtSec = dtMs / 1000;
      dragVelPanX = dragVelPanX * 0.5 + (dx / dtSec) * 0.5;
      dragVelPanY = dragVelPanY * 0.5 + (dy / dtSec) * 0.5;
      lastDragAction = "pan";
      lastDragMoveTs = nowTs;
      hideTooltip();
      return;
    }

    // BLENDER SURFACE EDIT MODE (when Layer 1 Surface is unlocked)
    if (!state.surfaceLocked && state.surfaceEditTool !== "orbit") {
      applySurfaceDelta(state.surfaceEditTool, dx, dy, e.pointerType, directSurfaceAxis);
      lastDragAction = "surface";
      lastDragMoveTs = nowTs;
      const activeAx = (directSurfaceAxis || state.surfaceAxis || "free").toUpperCase();
      const keyCh = state.surfaceEditTool === "grab" ? "G" : state.surfaceEditTool === "scale" ? "S" : "R";
      const lbl =
        state.surfaceEditTool === "grab"
          ? `Mover [${activeAx}]`
          : state.surfaceEditTool === "scale"
            ? "Escala"
            : `Rotar [${activeAx}]`;
      const tf = state.surfaceTransform;
      const valTxt =
        state.surfaceEditTool === "grab"
          ? `${tf.tx.toFixed(1)}, ${tf.ty.toFixed(1)}, ${tf.tz.toFixed(1)} cm`
          : state.surfaceEditTool === "scale"
            ? `${tf.scale.toFixed(2)}×`
            : `${Math.round(tf.rx)}°, ${Math.round(tf.ry)}°, ${Math.round(tf.rz)}°`;
      showScrubPill(keyCh, lbl, valTxt, curClientX, curClientY - 24, state.surfaceEditTool === "scale");
      hideTooltip();
      return;
    }

    // Single-finger / S-Pen / mouse drag applies direct 3D gizmo/probe grab OR active gestureMode
    const activeMode = directDragAxis || state.gestureMode;
    if (activeMode === "orbit" || state.probeFixed || (!state.surfaceLocked && state.surfaceEditTool === "orbit")) {
      const [sdx, sdy] = shapeMotionDelta(dx, dy, e.pointerType);
      const sens = getOrbitSensitivity();
      const dYaw = -sdx * sens;
      const dPitch = sdy * sens;
      state.camera.yaw += dYaw;
      state.camera.pitch = clampNum(state.camera.pitch + dPitch, -1.48, 1.48);
      const dtSec = dtMs / 1000;
      dragVelYaw = dragVelYaw * 0.5 + (dYaw / dtSec) * 0.5;
      dragVelPitch = dragVelPitch * 0.5 + (dPitch / dtSec) * 0.5;
      lastDragAction = "orbit";
      lastDragMoveTs = nowTs;
    } else {
      let probeOpts = null;
      if (directDragUsedCircular && activeMode === "rotate" && lastWorldPose && cachedCanvasRect) {
        const pivotCss = viewport3d.projectToCss(lastWorldPose.origin);
        if (pivotCss) {
          probeOpts = {
            circularPivotCss: pivotCss,
            prevCss: { x: prev.x - cachedCanvasRect.left, y: prev.y - cachedCanvasRect.top },
            curCss: { x: curClientX - cachedCanvasRect.left, y: curClientY - cachedCanvasRect.top },
          };
        }
      } else if (
        activeMode === "slide" &&
        cachedCanvasRect &&
        (state.anatomyPack === "heart" || state.surfaceType === "thorax")
      ) {
        // Direct 1:1 pointer-to-chest raycast gliding across sculpted anatomical reliefs!
        const surfHit = raycastThoraxSurfaceAtCss(
          curClientX - cachedCanvasRect.left,
          curClientY - cachedCanvasRect.top
        );
        if (surfHit) {
          const dTheta = thoraxSlideGrab ? thoraxSlideGrab.dTheta : 0;
          const dY = thoraxSlideGrab ? thoraxSlideGrab.dY : 0;
          probeOpts = {
            thoraxDirectHit: { theta: surfHit.theta + dTheta, y: surfHit.y + dY },
          };
        }
      }
      if (applyProbeDelta(activeMode, dx, dy, e.pointerType, probeOpts)) {
        lastDragAction = "probe";
        lastDragMoveTs = nowTs;
        if (e.pointerType !== "mouse" || heldVirtualKey || directDragAxis) {
          const meta = GESTURE_META[activeMode] || GESTURE_META.orbit;
          const valLabel =
            activeMode === "slide" && lastThoraxContact?.landmark?.shortTag
              ? lastThoraxContact.landmark.shortTag
              : formatModeValue(activeMode);
          showScrubPill(meta.key, meta.label, valLabel, curClientX, curClientY - 24, activeMode === "compress");
        }
      }
    }
    hideTooltip();
    return;
  }

  // Hover 3D ray-picking (Mouse + Samsung S-Pen Air View hover; disabled for finger touch!)
  if (e.pointerType === "touch") return;
  const now = performance.now();
  if (now - lastPickTs < 36) return;
  lastPickTs = now;
  const rect = canvas3d.getBoundingClientRect();
  const hit = viewport3d.pickAtCss(e.clientX - rect.left, e.clientY - rect.top);
  if (hit) {
    state.hoveredId = hit.pickId;
    const tt = hit.tooltipKey ? TOOLTIPS[hit.tooltipKey] : lookupStructureTooltip(hit.pickId);
    if (tt) {
      hoverReadoutEl.textContent = `3D Hover: ${tt.term}`;
      showTooltip(tt, e.clientX, e.clientY, "3d", e.pointerType);
    }
  } else {
    state.hoveredId = null;
    hoverReadoutEl.textContent = "Modelo=Orbit · Sonda/Anillo=Mover · Fondo=✋ Pan · 2 dedos=Zoom+Pan · Teclas Q/W/E/R/T";
    hideTooltip();
  }
});

const releasePointer = (e) => {
  const wasDirectOrProbe = lastDragAction === "probe" || lastDragAction === "surface" || Boolean(directDragAxis);
  const recentMove = performance.now() - lastDragMoveTs < 95;
  thoraxSlideGrab = null;

  // Tap / Click (no drag) on a 3D thoracic window target ring glides the probe directly to that window
  // (skipped during Free Exploration Slide mode so the operator navigates manually by themselves!)
  if (
    !pointerDragged &&
    !suppressSingleAfterPinch &&
    e.type === "pointerup" &&
    state.anatomyPack === "heart" &&
    state.showWindowSpots &&
    !(state.thoraxExploreMode && state.gestureMode === "slide")
  ) {
    const rect = cachedCanvasRect || canvas3d.getBoundingClientRect();
    const slopPx = e.pointerType === "touch" ? 14 : 6;
    const hit = viewport3d.pickInteractiveAtCss(e.clientX - rect.left, e.clientY - rect.top, slopPx);
    if (hit && hit.pickId && hit.pickId.startsWith("winspot_")) {
      const spotId = hit.pickId.replace("winspot_", "");
      const spot = CHEST_WINDOW_SPOTS.find((s) => s.id === spotId);
      if (spot) selectCardiacWindow(spot.defaultWin, true);
    }
  }

  // Inject smooth native-like release inertia when finishing an Orbit or Pan flick!
  if (pointerDragged && !suppressSingleAfterPinch && recentMove && e.type === "pointerup") {
    if (lastDragAction === "orbit") {
      camInertia.yaw = clampNum(dragVelYaw * 0.42, -5.2, 5.2);
      camInertia.pitch = clampNum(dragVelPitch * 0.36, -3.6, 3.6);
    } else if (lastDragAction === "pan") {
      camInertia.panX = clampNum(dragVelPanX * 0.34, -1400, 1400);
      camInertia.panY = clampNum(dragVelPanY * 0.34, -1400, 1400);
    }
  }

  activePointers.delete(e.pointerId);
  if (activePointers.size < 2) {
    prevPinchDist = 0;
    startPinchDist = 0;
    pinchZoomUnlocked = false;
    prevPinchMid = null;
  }
  if (activePointers.size === 0) {
    suppressSingleAfterPinch = false;
    directDragAxis = null;
    directSurfaceAxis = null;
    directDragUsedCircular = false;
    lastDragAction = null;
    if (wasDirectOrProbe) {
      scheduleHdRefine2d(85);
    }
    if (!heldVirtualKey || !heldVirtualKey.scrubbed) hideScrubPill();
  }
};
canvas3d.addEventListener("pointerup", releasePointer);
canvas3d.addEventListener("pointercancel", releasePointer);
canvas3d.addEventListener("pointerleave", () => {
  state.hoveredId = null;
  hideTooltip();
});

canvas3d.addEventListener("wheel", (e) => {
  e.preventDefault();
  stopCamInertia();
  state.camera.distance = clampNum(state.camera.distance + e.deltaY * 0.015, 8.0, 48.0);
}, { passive: false });

// 2D Monitor hover picking (Mouse + S-Pen hover only — hand-safe positioning!)
canvas2d.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch") return;
  const rect = canvas2d.getBoundingClientRect();
  const hitStruct = monitor2d.pickAtCss(e.clientX - rect.left, e.clientY - rect.top);
  if (hitStruct) {
    state.hoveredId = hitStruct.id;
    const tt = lookupStructureTooltip(hitStruct.id);
    if (tt) {
      hoverReadoutEl.textContent = `2D Monitor Hover: ${tt.term}`;
      showTooltip(tt, e.clientX, e.clientY, "ui", e.pointerType);
    }
  } else {
    state.hoveredId = null;
    hideTooltip();
  }
});
canvas2d.addEventListener("pointerleave", () => {
  state.hoveredId = null;
  hideTooltip();
});

// =============================================================================
// UI SYNC & LEVEL 1 TRAINING LABS
// =============================================================================
function setActiveButtons(ids, activeId) {
  for (const id of ids) {
    $(id).classList.toggle("is-active", id === activeId);
  }
}

function setIsolatedLayer(mode) {
  state.isolatedLayer = mode;
  if (mode === "all") {
    state.showSurface = true;
    state.showStructures = true;
    state.showProbe = true;
  } else if (mode === "l1") {
    state.showSurface = true;
    state.showStructures = false;
    state.showProbe = false;
    state.surfaceLocked = false; // Immediately open Blender Surface Edit tools!
  } else if (mode === "l2") {
    state.showSurface = false;
    state.showStructures = true;
    state.showProbe = false;
    state.surfaceLocked = true;
  } else if (mode === "l3") {
    state.showSurface = false;
    state.showStructures = false;
    state.showProbe = true;
    state.showBeam = true;
    state.surfaceLocked = true;
  }
  syncUiFromState();
}

function toggleSoloAxis(axis) {
  const axes = ["slide", "rotate", "tilt", "rock", "compress"];
  if (state.soloAxis === axis) {
    state.soloAxis = null;
    for (const a of axes) state.locks[a] = false;
  } else {
    state.probeFixed = false;
    state.soloAxis = axis;
    for (const a of axes) state.locks[a] = a !== axis;
    setGestureMode(axis);
  }
  syncUiFromState();
}

function syncUiFromState() {
  // Visual Palette, Accent, Density, Thorax 3D Graphics, Ink, Tooltips & Blender Gizmo Personalization Studio
  document.documentElement.dataset.theme = state.visualStyle;
  if (state.accentColor && state.accentColor !== "default") {
    document.documentElement.dataset.accent = state.accentColor;
  } else {
    delete document.documentElement.dataset.accent;
  }
  if (state.uiDensity === "compact") {
    document.documentElement.dataset.density = "compact";
  } else {
    delete document.documentElement.dataset.density;
  }
  for (const btn of document.querySelectorAll(".pal-card")) {
    btn.classList.toggle("is-active", btn.dataset.palette === state.visualStyle);
  }
  for (const btn of document.querySelectorAll(".accent-dot")) {
    btn.classList.toggle("is-active", btn.dataset.accent === state.accentColor);
  }
  setActiveButtons(["dens-normal", "dens-compact"], `dens-${state.uiDensity}`);
  $("cust-ink").checked = state.showInk;
  $("cust-ink").disabled = state.visualStyle === "soft";
  $("sl-ink-width").value = state.inkWidthScale;
  $("sl-ink-width").disabled = !state.showInk || state.visualStyle === "soft";
  $("val-ink-width").textContent = `${state.inkWidthScale.toFixed(2)}×`;

  if ($("sl-detail-strength")) {
    $("sl-detail-strength").value = Math.round(state.detailStrength * 100);
    $("val-detail-strength").textContent = `${Math.round(state.detailStrength * 100)}%`;
  }
  if ($("sl-thorax-opacity")) {
    $("sl-thorax-opacity").value = Math.round(state.thoraxOpacity * 100);
    $("val-thorax-opacity").textContent = `${Math.round(state.thoraxOpacity * 100)}%`;
  }
  if ($("btn-thorax-xray")) {
    $("btn-thorax-xray").classList.toggle("is-active", state.thoraxOpacity <= 0.45);
  }
  setActiveButtons(["light-anatomical", "light-dramatic", "light-soft"], `light-${state.lightPreset}`);
  setActiveButtons(["contour-col-gold", "contour-col-cyan", "contour-col-tissue"], `contour-col-${state.sliceContourColor}`);
  setActiveButtons(["contour-mode-xray", "contour-mode-surface"], `contour-mode-${state.sliceContourMode}`);

  setActiveButtons(["ttmode-autofade", "ttmode-always", "ttmode-off"], `ttmode-${state.tooltipMode}`);
  $("sl-tt-hold").value = state.tooltipHoldSec;
  $("sl-tt-hold").disabled = state.tooltipMode !== "autofade";
  $("val-tt-hold").textContent = `${state.tooltipHoldSec.toFixed(1)} s`;
  $("cust-tt-quiet-probe").checked = state.tooltipQuietDuringProbe;

  setActiveButtons(["gizmode-isolated", "gizmode-free"], `gizmode-${state.gizmoMode}`);
  $("sl-gizmo-scale").value = Math.round(state.gizmoScale * 100);
  $("val-gizmo-scale").textContent = `${Math.round(state.gizmoScale * 100)}%`;
  $("sl-gizmo-opacity").value = Math.round(state.gizmoOpacity * 100);
  $("val-gizmo-opacity").textContent = `${Math.round(state.gizmoOpacity * 100)}%`;
  $("cust-show-gizmo").checked = state.showProbeGizmo;
  $("cust-show-spots").checked = state.showWindowSpots;
  if ($("cust-mech-telemetry")) $("cust-mech-telemetry").checked = state.mechTelemetry;
  if ($("cust-mech-ecg-cine")) $("cust-mech-ecg-cine").checked = state.mechEcgCine;
  if ($("cust-mech-tgc8-filters")) $("cust-mech-tgc8-filters").checked = state.mechTgc8Filters;
  if ($("cust-mech-mmode")) $("cust-mech-mmode").checked = state.mechMMode;
  monitorConsole.setSettings({
    mechTelemetry: state.mechTelemetry,
    mechEcgCine: state.mechEcgCine,
    mechTgc8Filters: state.mechTgc8Filters,
    mechMMode: state.mechMMode,
  }, true);

  // Labs, Right Forearm Levels Card, Cardiac Windows Card & Real-3D Coach Lab 3
  setActiveButtons(["lab-orientation", "lab-thorax", "lab-tte"], `lab-${state.activeLab}`);
  document.body.classList.remove("is-lung-lab", "is-tte-lab");
  if (a5cCoachController && state.activeLab !== "thorax" && state.activeLab !== "tte") {
    a5cCoachController.setOpen(false);
  }
  const hudCoachBtn = $("btn-hud-coach");
  if (hudCoachBtn) {
    hudCoachBtn.style.display = state.anatomyPack === "heart" ? "inline-flex" : "none";
  }
  const hudExploreBtn = $("btn-hud-explore");
  if (hudExploreBtn) {
    hudExploreBtn.style.display = state.anatomyPack === "heart" ? "inline-flex" : "none";
    hudExploreBtn.classList.toggle("is-active", state.thoraxExploreMode);
  }
  const hudReliefBtn = $("btn-hud-relief");
  if (hudReliefBtn) {
    hudReliefBtn.style.display = state.anatomyPack === "heart" ? "inline-flex" : "none";
    hudReliefBtn.classList.toggle("is-active", state.thoraxReliefView);
  }
  const hudGelBtn = $("btn-hud-gel");
  if (hudGelBtn) {
    hudGelBtn.style.display = state.anatomyPack === "heart" ? "inline-flex" : "none";
    hudGelBtn.classList.toggle("is-active", state.useGel);
    hudGelBtn.classList.toggle("is-warning", !state.useGel);
    hudGelBtn.textContent = state.useGel ? "💧 Gel: SÍ" : "⚠ Sin Gel";
  }
  const showWinCard = state.anatomyPack === "heart";
  $("card-forearm-levels").style.display = !showWinCard ? "flex" : "none";
  if (!showWinCard) {
    setActiveButtons(
      ["flevel-arm", "flevel-cubital", "flevel-mid", "flevel-wrist"],
      `flevel-${state.forearmLevel}`
    );
    const fMeta = FOREARM_LEVEL_META[state.forearmLevel] || FOREARM_LEVEL_META.mid;
    $("fg-see").textContent = fMeta.see;
  }
  const [sxMin, sxMax] = getSlideXRange();
  const slSlideX = $("sl-slide-x");
  if (Number(slSlideX.min) !== sxMin || Number(slSlideX.max) !== sxMax) {
    slSlideX.min = String(sxMin);
    slSlideX.max = String(sxMax);
  }
  const [syMin, syMax] = getSlideYRange();
  const slSlideY = $("sl-slide-y");
  if (Number(slSlideY.min) !== syMin || Number(slSlideY.max) !== syMax) {
    slSlideY.min = String(syMin);
    slSlideY.max = String(syMax);
  }
  $("card-windows").style.display = showWinCard ? "flex" : "none";
  if (showWinCard) {
    $("chk-window-spots").checked = state.showWindowSpots;
    if ($("btn-thorax-explore")) {
      $("btn-thorax-explore").classList.toggle("is-active", state.thoraxExploreMode);
    }
    if ($("btn-thorax-relief")) {
      $("btn-thorax-relief").classList.toggle("is-active", state.thoraxReliefView);
    }
    if ($("btn-thorax-gel")) {
      $("btn-thorax-gel").classList.toggle("is-active", state.useGel);
      $("btn-thorax-gel").classList.toggle("is-warning", !state.useGel);
      $("btn-thorax-gel").textContent = state.useGel ? "💧 Gel" : "⚠ Sin Gel";
    }
    const expProgEl = $("explore-progress");
    if (expProgEl) {
      expProgEl.style.display = state.thoraxExploreMode ? "grid" : "none";
      if (state.thoraxExploreMode) {
        const chipMeta = [
          ["parasternal", "Paraesternal"],
          ["apical", "Apical"],
          ["subxiphoid", "Subxifoidea"],
        ];
        for (const [id, lbl] of chipMeta) {
          const chip = $(`exp-chip-${id}`);
          if (!chip) continue;
          const found = Boolean(state.discoveredWindows[id]);
          chip.classList.toggle("is-found", found);
          chip.textContent = `${found ? "✓" : "○"} ${lbl}`;
        }
      }
    }
    const isPsax = !state.thoraxExploreMode && state.activeWindowId.startsWith("psax_");
    $("psax-levels").style.display = isPsax ? "grid" : "none";
    for (const btn of document.querySelectorAll(".win-btn")) {
      const w = btn.dataset.win;
      btn.classList.toggle(
        "is-active",
        !state.thoraxExploreMode && (w === state.activeWindowId || (isPsax && w === "psax_mv"))
      );
    }
    if (isPsax) {
      $("win-psax_ao").classList.toggle("is-active", state.activeWindowId === "psax_ao");
      $("win-psax_mv_sub").classList.toggle("is-active", state.activeWindowId === "psax_mv");
      $("win-psax_pm").classList.toggle("is-active", state.activeWindowId === "psax_pm");
    }
    if (state.thoraxExploreMode) {
      $("wg-place").textContent = "Recorrido libre 1:1 sobre los relieves del tórax (clavículas, esternón/Louis, surcos intercostales, reborde costal y fosa subxifoidea).";
      $("wg-notch").textContent = "Arrastra directo sobre el tórax en Q Slide hasta entrar en una ventana acústica.";
      $("wg-see").textContent = "Sombra oscura sobre costillas/esternón y apertura cardíaca clara en espacios intercostales 3.º–5.º y fosa subxifoidea.";
      $("wg-tip").innerHTML = "<strong>Ejercicio:</strong> Recorre el tórax con <strong>Q Slide</strong> hasta llegar por ti solo a <strong>Paraesternal</strong>, <strong>Apical</strong> y <strong>Subxifoidea</strong>; una vez allí, usa <strong>W Rotate · E Tilt · R Rock · T Compr.</strong>";
    } else {
      const meta = WINDOW_GUIDE_META[state.activeWindowId] || WINDOW_GUIDE_META.plax;
      $("wg-place").textContent = meta.place;
      $("wg-notch").textContent = meta.notch;
      $("wg-see").textContent = meta.see;
      $("wg-tip").innerHTML = meta.tip;
    }
  }

  // 3-Layer Isolation bar & sidebar card highlights
  setActiveButtons(["iso-all", "iso-l1", "iso-l2", "iso-l3"], `iso-${state.isolatedLayer}`);
  $("btn-iso-l1").classList.toggle("is-active", state.isolatedLayer === "l1");
  $("btn-iso-l2").classList.toggle("is-active", state.isolatedLayer === "l2");
  $("btn-iso-l3").classList.toggle("is-active", state.isolatedLayer === "l3");
  $("card-layer-1").classList.toggle("is-isolated", state.isolatedLayer === "l1");
  $("card-layer-2").classList.toggle("is-isolated", state.isolatedLayer === "l2");
  $("card-layer-3").classList.toggle("is-isolated", state.isolatedLayer === "l3");

  // Probe type & Fix Probe / Save Fixed Pose / Blender Gizmo
  setActiveButtons(["probe-linear", "probe-phased", "probe-curvilinear"], `probe-${state.probeType}`);
  $("chk-layer-probe").checked = state.showProbe;
  $("chk-show-beam").checked = state.showBeam;
  if ($("chk-slice-cut-3d")) $("chk-slice-cut-3d").checked = state.sliceCut3D;
  if ($("btn-slice-cut-3d")) {
    $("btn-slice-cut-3d").classList.toggle("is-amber", state.sliceCut3D);
    $("btn-slice-cut-3d").classList.toggle("is-active", state.sliceCut3D);
  }
  if ($("chk-slice-contours-3d")) $("chk-slice-contours-3d").checked = state.showSliceContours3D;
  if ($("btn-slice-contours-3d")) {
    $("btn-slice-contours-3d").classList.toggle("is-amber", state.showSliceContours3D);
    $("btn-slice-contours-3d").classList.toggle("is-active", state.showSliceContours3D);
  }
  $("chk-notch-pin").checked = state.showNotchPin;
  if ($("chk-center-line")) $("chk-center-line").checked = state.showCenterLine;
  $("chk-probe-gizmo").checked = state.showProbeGizmo;
  syncFoldAllButton();
  $("btn-fix-probe").classList.toggle("is-amber", state.probeFixed);
  $("btn-fix-probe").textContent = state.probeFixed ? "Fixed" : "Fix Probe";
  $("btn-restore-pose").disabled = !state.savedProbePose;
  $("btn-save-pose").classList.toggle("is-active", Boolean(state.savedProbePose));

  // Movements, Solo & Fix
  $("sl-slide-x").value = state.moves.slideX;
  $("val-slide-x").textContent = `${state.moves.slideX.toFixed(1)} cm`;
  $("sl-slide-y").value = state.moves.slideY;
  $("val-slide-y").textContent = `${state.moves.slideY.toFixed(1)} cm`;
  $("sl-rotate").value = state.moves.rotate;
  $("val-rotate").textContent = `${state.moves.rotate.toFixed(1)}°`;
  $("sl-tilt").value = state.moves.tilt;
  $("val-tilt").textContent = `${state.moves.tilt.toFixed(1)}°`;
  $("sl-rock").value = state.moves.rock;
  $("val-rock").textContent = `${state.moves.rock.toFixed(1)}°`;
  $("sl-compress").value = state.moves.compress;
  $("val-compress").textContent = `${Math.round(state.moves.compress)}%`;

  for (const key of ["slide", "rotate", "tilt", "rock", "compress"]) {
    const locked = state.probeFixed || state.locks[key];
    const isSolo = state.soloAxis === key && !state.probeFixed;
    $(`row-${key}`).classList.toggle("is-locked", locked);
    $(`row-${key}`).classList.toggle("is-solo", isSolo);
    $(`lock-${key}`).classList.toggle("is-amber", locked);
    $(`lock-${key}`).textContent = locked ? "Fixed" : "Fix";
    $(`solo-${key}`).classList.toggle("is-active", isSolo);
    $(`demo-${key}`).classList.toggle("is-active", state.activeDemo === key);
    $(`demo-${key}`).textContent = state.activeDemo === key ? "■" : "▶";
  }
  $("sl-slide-x").disabled = state.probeFixed || state.locks.slide;
  $("sl-slide-y").disabled = state.probeFixed || state.locks.slide;
  $("sl-rotate").disabled = state.probeFixed || state.locks.rotate;
  $("sl-tilt").disabled = state.probeFixed || state.locks.tilt;
  $("sl-rock").disabled = state.probeFixed || state.locks.rock;
  $("sl-compress").disabled = state.probeFixed || state.locks.compress;

  // Layer 1 Surface & Blender 360° / XYZ / Scale transform
  setActiveButtons(["surf-phantom", "surf-neck", "surf-thorax"], `surf-${state.surfaceType}`);
  $("chk-auto-align").checked = state.autoAlignToSurface;
  $("chk-layer-surface").checked = state.showSurface;
  $("btn-lock-surface").classList.toggle("is-active", state.surfaceLocked);
  $("btn-lock-surface").classList.toggle("is-amber", !state.surfaceLocked);
  $("btn-lock-surface").textContent = state.surfaceLocked ? "Fixed" : "Adjusting";
  const armBlenderBtn = $("btn-arm-blender");
  if (armBlenderBtn) {
    armBlenderBtn.classList.toggle("is-active", !state.surfaceLocked);
    armBlenderBtn.classList.toggle("is-amber", !state.surfaceLocked);
    armBlenderBtn.textContent = state.surfaceLocked ? "↻ Brazo Libre" : "✓ Fijar Brazo";
  }
  $("surface-move-wrap").style.display = state.surfaceLocked ? "none" : "flex";
  $("thorax-toggles").style.display = state.surfaceType === "thorax" ? "flex" : "none";
  $("sl-surf-opacity").value = Math.round(state.surfaceOpacity * 100);
  $("val-surf-opacity").textContent = `${Math.round(state.surfaceOpacity * 100)}%`;
  $("sl-surf-rx").value = Math.round(state.surfaceTransform.rx);
  $("val-surf-rx").textContent = `${Math.round(state.surfaceTransform.rx)}°`;
  $("sl-surf-ry").value = Math.round(state.surfaceTransform.ry);
  $("val-surf-ry").textContent = `${Math.round(state.surfaceTransform.ry)}°`;
  $("sl-surf-rz").value = Math.round(state.surfaceTransform.rz);
  $("val-surf-rz").textContent = `${Math.round(state.surfaceTransform.rz)}°`;
  $("sl-surf-x").value = state.surfaceTransform.tx;
  $("val-surf-x").textContent = `${state.surfaceTransform.tx.toFixed(1)}`;
  $("sl-surf-y").value = state.surfaceTransform.ty;
  $("val-surf-y").textContent = `${state.surfaceTransform.ty.toFixed(1)}`;
  $("sl-surf-z").value = state.surfaceTransform.tz;
  $("val-surf-z").textContent = `${state.surfaceTransform.tz.toFixed(1)}`;
  $("sl-surf-scale").value = state.surfaceTransform.scale;
  $("val-surf-scale").textContent = `${state.surfaceTransform.scale.toFixed(2)}×`;

  // Layer 2 Structures & Degree transform
  setActiveButtons(["anat-vessels", "anat-heart"], `anat-${state.anatomyPack}`);
  $("chk-layer-structures").checked = state.showStructures;
  $("btn-lock-struct").classList.toggle("is-active", state.structLocked);
  $("btn-lock-struct").classList.toggle("is-amber", !state.structLocked);
  $("btn-lock-struct").textContent = state.structLocked ? "Fixed" : "Adjusting";
  $("struct-move-wrap").style.display = state.structLocked ? "none" : "flex";
  $("sl-struct-rx").value = state.structTransform.rx;
  $("val-struct-rx").textContent = `${state.structTransform.rx}°`;
  $("sl-struct-ry").value = state.structTransform.ry;
  $("val-struct-ry").textContent = `${state.structTransform.ry}°`;
  $("sl-struct-rz").value = state.structTransform.rz;
  $("val-struct-rz").textContent = `${state.structTransform.rz}°`;
  $("sl-struct-x").value = state.structTransform.tx;
  $("val-struct-x").textContent = `${state.structTransform.tx.toFixed(1)} cm`;
  $("sl-struct-y").value = state.structTransform.ty;
  $("val-struct-y").textContent = `${state.structTransform.ty.toFixed(1)} cm`;
  $("vessels-toggles").style.display = state.anatomyPack === "vessels" ? "flex" : "none";
  $("heart-toggles").style.display = state.anatomyPack === "heart" ? "flex" : "none";
  $("chk-nerves").checked = state.showNerves;
  if ($("chk-muscles")) $("chk-muscles").checked = state.showMuscles;
  $("chk-netter-extras").checked = state.showNetterExtras;
  $("chk-diaphragm").checked = state.showDiaphragm;
  $("chk-lungs").checked = state.showLungs;
  if ($("chk-resp")) $("chk-resp").checked = state.playResp;
  $("btn-play-pulse").textContent = state.playPulse ? "Pause Pulse" : "Play Pulse";
  $("btn-play-pulse").classList.toggle("is-active", state.playPulse);
  $("val-bpm").textContent = state.bpm;

  // Monitor controls (delegated to portable monitor-ecografia-real/ UltrasoundMonitorConsole + DualScreenMonitorBridge)
  $("monitor-live-dot").classList.toggle("is-frozen", state.isFrozen);
  const spec = PROBE_SPECS[state.probeType];
  const monCfg = {
    markerSide: state.markerSide,
    gain: state.gain,
    depthCm: state.depthCm,
    isFrozen: state.isFrozen,
    showLabels: state.showLabels2D,
    labelMode: state.labelMode2D,
    tgcNear: state.tgcNear,
    tgcMid: state.tgcMid,
    tgcFar: state.tgcFar,
    dynamicRangeDb: state.dynamicRangeDb,
    focusCm: state.focusCm,
    chroma: state.chroma,
    colorDoppler: state.colorDoppler,
    tourniquet: state.tourniquet,
    showCenterLine: state.showCenterLine,
    quality: state.monitorQuality,
  };
  monitorConsole.syncProbeSpec(spec);
  monitorConsole.setSettings(monCfg, true);
  dualScreenBridge?.syncFromMain({
    settings: monCfg,
    probeSpec: spec,
    pinnedIds: monitorConsole.pinnedIds,
  });
  dualScreenBridge?.updateContextLabel(getCurrentMonitorContextLabel());
  tvCastBridge?.syncState({
    settings: monCfg,
    contextLabel: getCurrentMonitorContextLabel(),
  });
  updateGestureHud();
}

function applyLabPreset(labId) {
  state.activeLab = labId;
  state.isolatedLayer = "all";
  state.activeDemo = null;
  state.hoveredId = null;
  hideTooltip(true);
  hoverReadoutEl.textContent = "Keys Q/W/E/R/T · H=✋ Pan · Y=Orbit · Shift+Drag=Pan";
  state.isFrozen = false;
  state.probeFixed = false;
  state.soloAxis = null;
  state.locks = { slide: false, rotate: false, tilt: false, rock: false, compress: false };
  state.surfaceLocked = true;
  state.structLocked = true;
  state.surfaceTransform = { rx: 0, ry: 0, rz: 0, tx: 0, ty: 0, tz: 0, scale: 1.0 };
  state.surfaceEditTool = "grab";
  state.surfaceAxis = "free";
  state.structTransform = { rx: 0, ry: 0, rz: 0, tx: 0, ty: 0 };
  state.showSurface = true;
  state.showStructures = true;
  state.showProbe = true;
  state.showBeam = true;
  state.moves = { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 0 };
  state.targetMoves = { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 0 };
  state.thoraxExploreMode = false;
  state.thoraxReliefView = false;
  targetCamera = null;

  if (labId === "orientation") {
    state.surfaceOpacity = 0.28;
    state.surfaceType = "neck";
    state.anatomyPack = "vessels";
    state.forearmLevel = "mid";
    state.probeType = "linear";
    state.markerSide = "left";
    state.depthCm = 5.5;
    state.focusCm = 2.4;
    state.gain = 1.0;
    state.moves.slideY = -2.0;
    state.targetMoves.slideY = -2.0;
    const isNarrow = window.innerWidth <= 900;
    const dist = isNarrow ? 46.5 : 44.0;
    const yaw = 0.32;
    state.camera = {
      yaw,
      pitch: 0.20,
      distance: dist,
      target: computeSmartFreeTarget([0.0, -4.5, 2.2], dist, yaw),
    };
    $("lab-status").innerHTML =
      "<strong>Lab 1 · Brazo Derecho (Netter Lám. 400–437):</strong> Pulgar = <strong>Lateral/Radial (−X → izq. monitor)</strong>. Recorre <strong>Brazo · Codo · Antebrazo · Muñeca</strong>, usa <strong>[Q] Slide</strong> o prueba <strong>[T] Compress</strong> sobre venas.";
  } else if (labId === "thorax") {
    state.surfaceType = "thorax";
    state.anatomyPack = "heart";
    state.probeType = "phased";
    state.markerSide = "right";
    state.gain = 1.05;
    monitorConsole.setSettings({ te7Preset: "cardiac" }, true);
    selectCardiacWindow("plax", false);
    $("lab-status").innerHTML =
      "<strong>Lab 2 · Corazón y Tórax (Netter):</strong> Toca <strong>PLAX · PSAX · A4C · A5C · Subx</strong>; activa <strong>PW</strong> en ECO 2D para arrastrar el Gate <strong>[=]</strong> en tiempo real.";
    return;
  } else if (labId === "tte") {
    // Lab 3 uses the REAL 3D Thorax + REAL NIH Heart + REAL ECO 2D · LIVE Triplex (B + Color + Movable PW Gate)!
    state.surfaceType = "thorax";
    state.anatomyPack = "heart";
    state.probeType = "phased";
    state.markerSide = "right";
    state.gain = 1.05;
    state.isFrozen = false;
    state.colorDoppler = true;
    selectCardiacWindow("a5c", false);
    const a5cPose = getActiveProbePose();
    monitorConsole._lastPose = a5cPose;
    monitorConsole._lastSectorType = "phased";
    monitorConsole.setSettings(
      {
        te7Preset: "cardiac",
        depthCm: state.depthCm,
        colorDoppler: true,
        mModeActive: false,
        pwActive: true,
        pwMode: "PW",
        pwSvGateMm: 4,
        pwScaleCms: 100,
        pwBaselineShift: 0.28,
      },
      true
    );
    monitorConsole.snapGateToOptimalLvot(true);
    monitorConsole.engine.spectralEngine.reset();
    monitorConsole.syncUi();
    ensureA5cCoachController();
    a5cCoachController.setOpen(true, "a5c");
    $("lab-status").innerHTML =
      "<strong>Lab 3 · Mediciones ETT (A5C · Triplex B + Color + PW/CW):</strong> Arrastra el Gate <strong>[=]</strong> al TSVI (−5 mm de Ao) y sigue el Coach 3D ASE.";
    renderOnce(true);
    return;
  }
  syncUiFromState();
}

// =============================================================================
// WIRE ALL CONTROLS
// =============================================================================
$("lab-orientation").addEventListener("click", () => applyLabPreset("orientation"));
$("lab-thorax").addEventListener("click", () => applyLabPreset("thorax"));
function ensureA5cCoachController() {
  if (a5cCoachController) return a5cCoachController;
  a5cCoachController = initA5cCoach({
    getSnapshot: () => {
      const mc = monitorConsole.getSettings();
      const spec = monitorConsole.getLiveSpectralMetrics();
      return {
        activeLab: state.activeLab,
        activeWindowId: state.activeWindowId,
        probeType: state.probeType,
        markerSide: state.markerSide,
        depthCm: state.depthCm,
        moves: state.moves,
        colorDoppler: state.colorDoppler,
        showLabels2D: state.showLabels2D,
        isFrozen: state.isFrozen,
        cyclePhase: state.cyclePhase,
        heartRateBpm: state.bpm || 72,
        ribClearance01: lastThoraxContact?.ribClearance ?? 1.0,
        contact01: lastThoraxContact?.contact ?? 1.0,
        // Live real 2D/3D Spectral Doppler telemetry!
        pwActive: Boolean(mc.pwActive),
        pwMode: mc.pwMode || "PW",
        pwGateAngleDeg: mc.pwGateAngleDeg ?? 1.5,
        pwGateDepthCm: mc.pwGateDepthCm ?? 16.5,
        pwSvGateMm: mc.pwSvGateMm ?? 4,
        pwScenario: mc.pwScenario || "normal",
        spectralMetrics: spec,
      };
    },
    actions: {
      snapToWindow: (winId) => {
        if (state.anatomyPack !== "heart") {
          state.surfaceType = "thorax";
          state.anatomyPack = "heart";
        }
        state.probeType = "phased";
        state.markerSide = "right";
        state.isFrozen = false;
        selectCardiacWindow(winId || "a5c", true);
        renderOnce(true);
      },
      setColorDoppler: (on) => {
        state.colorDoppler = Boolean(on);
        monitorConsole.setSettings({ colorDoppler: state.colorDoppler }, true);
        syncUiFromState();
        renderOnce(true);
      },
      setPwActive: (on) => {
        const enable = Boolean(on);
        monitorConsole._lastPose = getActiveProbePose();
        monitorConsole._lastSectorType = PROBE_SPECS[state.probeType]?.sectorType || "phased";
        monitorConsole.setSettings({ pwActive: enable, mModeActive: enable ? false : monitorConsole.settings.mModeActive }, true);
        if (enable) {
          monitorConsole.snapGateToOptimalLvot(true);
          monitorConsole.engine.spectralEngine.reset();
        }
        monitorConsole.syncUi();
        renderOnce(true);
      },
      setPwMode: (mode) => {
        const m = mode === "CW" ? "CW" : "PW";
        monitorConsole.setSettings(
          {
            pwActive: true,
            mModeActive: false,
            pwMode: m,
            pwScaleCms: m === "CW" ? Math.max(320, monitorConsole.settings.pwScaleCms) : Math.min(160, monitorConsole.settings.pwScaleCms),
          },
          true
        );
        monitorConsole.engine.spectralEngine.reset();
        monitorConsole.syncUi();
        renderOnce(true);
      },
      snapOptimalLvotGate: () => {
        state.isFrozen = false;
        monitorConsole._lastPose = getActiveProbePose();
        monitorConsole._lastSectorType = "phased";
        monitorConsole.setSettings({ pwActive: true, mModeActive: false, pwMode: "PW", pwSvGateMm: 4, isFrozen: false }, true);
        monitorConsole.snapGateToOptimalLvot(true);
        monitorConsole.engine.spectralEngine.reset();
        monitorConsole.syncUi();
        syncUiFromState();
        renderOnce(true);
      },
      setGateOffsetFromAoMm: (offsetMm) => {
        // Move the REAL 2D movable PW gate along the LVOT axis (-14 mm deep in LV .. +3 mm past Ao valve)!
        const pose = getActiveProbePose();
        monitorConsole._lastPose = pose;
        monitorConsole._lastSectorType = "phased";
        const opt = monitorConsole.engine.spectralEngine.computeOptimalLvotGate(pose, state.depthCm, "phased");
        // opt is at -5.8 mm; shifting depth by (offsetMm - (-5.8)) * 0.1 cm walks the real 2D gate mm-by-mm!
        const nextDepth = Math.max(2.5, Math.min(state.depthCm - 0.5, opt.gateDepthCm + (offsetMm + 5.8) * 0.1));
        monitorConsole.setSettings(
          {
            pwActive: true,
            mModeActive: false,
            pwGateAngleDeg: opt.gateAngleDeg,
            pwGateDepthCm: Number(nextDepth.toFixed(2)),
          },
          true
        );
        monitorConsole.syncUi();
        renderOnce(true);
      },
      setPwSvGateMm: (mm) => {
        monitorConsole.setSettings({ pwSvGateMm: Number(mm) || 4 }, true);
        monitorConsole.syncUi();
        renderOnce(true);
      },
      setPwScenario: (scenId) => {
        monitorConsole.setSettings({ pwScenario: scenId || "normal", pwActive: true, mModeActive: false }, true);
        monitorConsole.engine.spectralEngine.reset();
        monitorConsole.syncUi();
        renderOnce(true);
      },
      toggleLabels2D: () => {
        state.showLabels2D = !state.showLabels2D;
        state.labelMode2D = state.showLabels2D ? "margin" : "off";
        syncUiFromState();
      },
      setFrozen: (on) => {
        state.isFrozen = Boolean(on);
        syncUiFromState();
      },
      toggleFreeze: () => {
        state.isFrozen = !state.isFrozen;
        syncUiFromState();
      },
      misalignForPractice: (winId) => {
        if (state.anatomyPack !== "heart") applyLabPreset("thorax");
        if (state.activeWindowId !== (winId || "a5c")) selectCardiacWindow(winId || "a5c", false);
        state.isFrozen = false;
        state.targetMoves.slideX = 1.65;
        state.targetMoves.tilt = -16;
        state.targetMoves.rock = 19;
        state.moves.slideX = 1.65;
        state.moves.tilt = -16;
        state.moves.rock = 19;
        syncUiFromState();
      },
      onCoachToggle: (open) => {
        $("btn-open-a5c-coach")?.classList.toggle("is-active", open);
        $("btn-hud-coach")?.classList.toggle("is-active", open);
      },
    },
  });
  return a5cCoachController;
}

function toggleRealCoachPanel() {
  ensureA5cCoachController();
  const willOpen = !a5cCoachController.isOpen();
  if (willOpen) {
    if (state.anatomyPack !== "heart") applyLabPreset("thorax");
    if (!["a5c", "plax", "a4c", "subx_ivc"].includes(state.activeWindowId)) {
      selectCardiacWindow("a5c", true);
    }
    a5cCoachController.setOpen(true, state.activeWindowId);
  } else {
    a5cCoachController.setOpen(false);
  }
}

$("lab-tte")?.addEventListener("click", () => applyLabPreset("tte"));
$("btn-open-a5c-coach")?.addEventListener("click", toggleRealCoachPanel);
$("btn-hud-coach")?.addEventListener("click", toggleRealCoachPanel);
$("btn-reset-all").addEventListener("click", () => applyLabPreset(state.activeLab));

// Right Forearm Anatomical Level buttons (Cubital Fossa / Mid-Forearm / Wrist Pulse)
for (const btn of document.querySelectorAll("[data-flevel]")) {
  btn.addEventListener("click", () => {
    selectForearmLevel(btn.dataset.flevel, true);
  });
}

// Interactive 6 Cardiac Windows buttons & 3D chest window pins
for (const btn of document.querySelectorAll("[data-win]")) {
  btn.addEventListener("click", () => {
    selectCardiacWindow(btn.dataset.win, true);
  });
}
$("chk-window-spots").addEventListener("change", (e) => {
  state.showWindowSpots = e.target.checked;
});

// 3-Layer Isolation bar & per-card Isolate buttons
$("iso-all").addEventListener("click", () => setIsolatedLayer("all"));
$("iso-l1").addEventListener("click", () => setIsolatedLayer("l1"));
$("iso-l2").addEventListener("click", () => setIsolatedLayer("l2"));
$("iso-l3").addEventListener("click", () => setIsolatedLayer("l3"));
$("btn-iso-l1").addEventListener("click", () => setIsolatedLayer(state.isolatedLayer === "l1" ? "all" : "l1"));
$("btn-iso-l2").addEventListener("click", () => setIsolatedLayer(state.isolatedLayer === "l2" ? "all" : "l2"));
$("btn-iso-l3").addEventListener("click", () => setIsolatedLayer(state.isolatedLayer === "l3" ? "all" : "l3"));

// Basics modal
$("btn-basics").addEventListener("click", () => $("basics-backdrop").classList.add("is-open"));
$("btn-basics-close").addEventListener("click", () => $("basics-backdrop").classList.remove("is-open"));
$("basics-backdrop").addEventListener("click", (e) => {
  if (e.target === $("basics-backdrop")) $("basics-backdrop").classList.remove("is-open");
});

// Probe type, Fix Probe, Save/Restore Fixed Pose, Blender Gizmo toggle
for (const type of ["linear", "phased", "curvilinear"]) {
  $(`probe-${type}`).addEventListener("click", () => {
    state.probeType = type;
    const spec = PROBE_SPECS[type];
    state.depthCm = spec.defaultDepthCm;
    state.focusCm = Number((spec.defaultDepthCm * (type === "linear" ? 0.44 : 0.52)).toFixed(1));
    state.markerSide = spec.defaultMarkerSide;
    syncUiFromState();
  });
}

$("chk-layer-probe").addEventListener("change", (e) => {
  state.showProbe = e.target.checked;
  state.isolatedLayer = "all";
  syncUiFromState();
});
$("chk-show-beam").addEventListener("change", (e) => { state.showBeam = e.target.checked; });
function setSliceCut3D(enabled) {
  state.sliceCut3D = Boolean(enabled);
  if (state.sliceCut3D) state.showBeam = true;
  syncUiFromState();
}
$("chk-slice-cut-3d")?.addEventListener("change", (e) => setSliceCut3D(e.target.checked));
$("btn-slice-cut-3d")?.addEventListener("click", () => setSliceCut3D(!state.sliceCut3D));
function setSliceContours3D(enabled) {
  state.showSliceContours3D = Boolean(enabled);
  if (state.showSliceContours3D) state.showBeam = true;
  saveUserPrefs();
  syncUiFromState();
}
$("chk-slice-contours-3d")?.addEventListener("change", (e) => setSliceContours3D(e.target.checked));
$("btn-slice-contours-3d")?.addEventListener("click", () => setSliceContours3D(!state.showSliceContours3D));
$("chk-notch-pin").addEventListener("change", (e) => { state.showNotchPin = e.target.checked; });
$("chk-center-line")?.addEventListener("change", (e) => {
  state.showCenterLine = e.target.checked;
  syncUiFromState();
});
$("chk-probe-gizmo").addEventListener("change", (e) => { state.showProbeGizmo = e.target.checked; });

$("btn-fix-probe").addEventListener("click", () => {
  state.probeFixed = !state.probeFixed;
  if (state.probeFixed) state.activeDemo = null;
  syncUiFromState();
});

$("btn-save-pose").addEventListener("click", () => {
  state.savedProbePose = { ...state.moves };
  state.probeFixed = true;
  state.activeDemo = null;
  syncUiFromState();
});

$("btn-restore-pose").addEventListener("click", () => {
  if (!state.savedProbePose) return;
  state.targetMoves = { ...state.savedProbePose };
  state.activeDemo = null;
  syncUiFromState();
});

$("btn-rotate-90").addEventListener("click", () => {
  if (state.probeFixed || state.locks.rotate) return;
  let next = state.targetMoves.rotate + 90;
  if (next > 180) next -= 360;
  state.targetMoves.rotate = next;
  setGestureMode("rotate");
  syncUiFromState();
});

// Fine +/-1° degree stepper buttons (smoothly damped)
for (const btn of document.querySelectorAll(".deg-step-btn")) {
  btn.addEventListener("click", () => {
    const axis = btn.dataset.axis;
    const delta = Number(btn.dataset.delta);
    if (state.probeFixed || state.locks[axis]) return;
    state.activeDemo = null;
    if (axis === "rotate") {
      let next = state.targetMoves.rotate + delta;
      if (next > 180) next -= 360;
      if (next < -180) next += 360;
      state.targetMoves.rotate = next;
    } else if (axis === "tilt") {
      state.targetMoves.tilt = clampNum(state.targetMoves.tilt + delta, -45, 45);
    } else if (axis === "rock") {
      state.targetMoves.rock = clampNum(state.targetMoves.rock + delta, -35, 35);
    }
    setGestureMode(axis);
    state.uiDirty = true;
  });
}

// Movement sliders (smooth continuous updates + instant Blender 3D Gizmo preview on hover/drag!)
const bindSlider = (id, key, axis) => {
  $(id).addEventListener("input", (e) => {
    state.activeDemo = null;
    const val = Number(e.target.value);
    state.targetMoves[key] = val;
    state.moves[key] = val;
    state.hoverAxisGizmo = axis;
    state.uiDirty = true;
  });
};
bindSlider("sl-slide-x", "slideX", "slide");
bindSlider("sl-slide-y", "slideY", "slide");
bindSlider("sl-rotate", "rotate", "rotate");
bindSlider("sl-tilt", "tilt", "tilt");
bindSlider("sl-rock", "rock", "rock");
bindSlider("sl-compress", "compress", "compress");

for (const key of ["slide", "rotate", "tilt", "rock", "compress"]) {
  const row = $(`row-${key}`);
  row.addEventListener("pointerenter", () => { state.hoverAxisGizmo = key; });
  row.addEventListener("pointerleave", () => { if (state.hoverAxisGizmo === key) state.hoverAxisGizmo = null; });
  $(`solo-${key}`).addEventListener("click", () => toggleSoloAxis(key));
  $(`lock-${key}`).addEventListener("click", () => {
    if (state.probeFixed) state.probeFixed = false;
    state.soloAxis = null;
    state.locks[key] = !state.locks[key];
    if (state.locks[key] && state.activeDemo === key) state.activeDemo = null;
    syncUiFromState();
  });
  $(`demo-${key}`).addEventListener("click", () => {
    if (state.probeFixed || state.locks[key]) return;
    state.activeDemo = state.activeDemo === key ? null : key;
    state.demoTime = 0;
    syncUiFromState();
  });
}

// Free Thorax Exploration Exercise & Sculpted Body-Relief View controls
for (const btnId of ["btn-thorax-explore", "btn-hud-explore"]) {
  $(btnId)?.addEventListener("click", () => {
    hideTooltip(true);
    if (state.anatomyPack !== "heart") return;
    startThoraxFreeExplore(true);
  });
}
for (const btnId of ["btn-thorax-relief", "btn-hud-relief"]) {
  $(btnId)?.addEventListener("click", () => {
    hideTooltip(true);
    toggleThoraxReliefView();
  });
}
for (const btnId of ["btn-thorax-gel", "btn-hud-gel"]) {
  $(btnId)?.addEventListener("click", () => {
    hideTooltip(true);
    state.useGel = !state.useGel;
    syncUiFromState();
  });
}

// Layer 1 Surface controls & Blender 360° / Move XYZ / Scale / Center
for (const type of ["phantom", "neck", "thorax"]) {
  $(`surf-${type}`).addEventListener("click", () => {
    state.surfaceType = type;
    syncUiFromState();
  });
}
$("chk-auto-align").addEventListener("change", (e) => {
  state.autoAlignToSurface = e.target.checked;
  syncUiFromState();
});
$("chk-layer-surface").addEventListener("change", (e) => {
  state.showSurface = e.target.checked;
  state.isolatedLayer = "all";
  syncUiFromState();
});
$("btn-lock-surface").addEventListener("click", () => {
  state.surfaceLocked = !state.surfaceLocked;
  if (!state.surfaceLocked) setCardFolded("card-layer-1", false);
  syncUiFromState();
});
$("btn-arm-blender")?.addEventListener("click", () => {
  hideTooltip(true);
  if (state.surfaceLocked) {
    state.surfaceLocked = false;
    state.surfaceEditTool = "rotate";
    state.surfaceAxis = "free";
    state.autoAlignToSurface = true;
    state.touchPadVisible = true;
    syncUiFromState();
  } else {
    fixSurfaceAndReturn();
  }
});
$("btn-fix-surface-done").addEventListener("click", fixSurfaceAndReturn);
$("btn-center-surf").addEventListener("click", centerSurface);
$("btn-reset-surf-tf").addEventListener("click", () => {
  state.surfaceTransform = { rx: 0, ry: 0, rz: 0, tx: 0, ty: 0, tz: 0, scale: 1.0 };
  syncUiFromState();
});
for (const tool of ["grab", "rotate", "scale"]) {
  $(`stool-${tool}`).addEventListener("click", () => setSurfaceEditTool(tool));
}
for (const axis of ["free", "x", "y", "z"]) {
  $(`saxis-${axis}`).addEventListener("click", () => {
    state.surfaceAxis = axis;
    updateGestureHud();
  });
}
const ORTHO_VIEWS = {
  "+z": { yaw: 0, pitch: 0 },
  "-z": { yaw: Math.PI, pitch: 0 },
  "+x": { yaw: Math.PI * 0.5, pitch: 0 },
  "-x": { yaw: -Math.PI * 0.5, pitch: 0 },
  "+y": { yaw: 0, pitch: 1.32 },
  "-y": { yaw: 0, pitch: -1.32 },
};
for (const btn of document.querySelectorAll(".surf-ortho-btn")) {
  btn.addEventListener("click", () => {
    const v = ORTHO_VIEWS[btn.dataset.view];
    if (!v) return;
    state.camera.yaw = v.yaw;
    state.camera.pitch = v.pitch;
  });
}
$("sl-surf-opacity").addEventListener("input", (e) => { state.surfaceOpacity = Number(e.target.value) / 100; syncUiFromState(); });
$("sl-surf-rx").addEventListener("input", (e) => { state.surfaceTransform.rx = Number(e.target.value); syncUiFromState(); });
$("sl-surf-ry").addEventListener("input", (e) => { state.surfaceTransform.ry = Number(e.target.value); syncUiFromState(); });
$("sl-surf-rz").addEventListener("input", (e) => { state.surfaceTransform.rz = Number(e.target.value); syncUiFromState(); });
$("sl-surf-x").addEventListener("input", (e) => { state.surfaceTransform.tx = Number(e.target.value); syncUiFromState(); });
$("sl-surf-y").addEventListener("input", (e) => { state.surfaceTransform.ty = Number(e.target.value); syncUiFromState(); });
$("sl-surf-z").addEventListener("input", (e) => { state.surfaceTransform.tz = Number(e.target.value); syncUiFromState(); });
$("sl-surf-scale").addEventListener("input", (e) => { state.surfaceTransform.scale = Number(e.target.value); syncUiFromState(); });
$("chk-ribs").addEventListener("change", (e) => { state.showRibs = e.target.checked; });
$("chk-cartilage").addEventListener("change", (e) => { state.showCartilage = e.target.checked; });
$("chk-sternum").addEventListener("change", (e) => { state.showSternum = e.target.checked; });
$("chk-skin").addEventListener("change", (e) => { state.showSkin = e.target.checked; });

// Topbar Floating Customization Studio Panel (Palettes, Ink, Tooltips, Blender Gizmos)
const custPanel = $("customize-panel");
const setCustomizeOpen = (open) => {
  custPanel.hidden = !open;
  $("btn-customize").classList.toggle("is-active", open);
  if (open) hideTooltip(true);
};
$("btn-customize").addEventListener("click", (e) => {
  e.stopPropagation();
  setCustomizeOpen(custPanel.hidden);
});
$("btn-customize-close").addEventListener("click", () => setCustomizeOpen(false));
$("btn-customize-done").addEventListener("click", () => setCustomizeOpen(false));
document.addEventListener("pointerdown", (e) => {
  if (!custPanel.hidden && !custPanel.contains(e.target) && !e.target.closest("#btn-customize")) {
    setCustomizeOpen(false);
  }
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !custPanel.hidden) setCustomizeOpen(false);
});

for (const btn of document.querySelectorAll(".pal-card")) {
  btn.addEventListener("click", () => {
    state.visualStyle = btn.dataset.palette;
    saveUserPrefs();
    syncUiFromState();
  });
}
for (const btn of document.querySelectorAll(".accent-dot")) {
  btn.addEventListener("click", () => {
    state.accentColor = btn.dataset.accent;
    saveUserPrefs();
    syncUiFromState();
  });
}
for (const btn of document.querySelectorAll("[data-density]")) {
  btn.addEventListener("click", () => {
    state.uiDensity = btn.dataset.density;
    saveUserPrefs();
    syncUiFromState();
  });
}
$("sl-detail-strength")?.addEventListener("input", (e) => {
  state.detailStrength = Number(e.target.value) / 100;
  saveUserPrefs();
  syncUiFromState();
});
$("sl-thorax-opacity")?.addEventListener("input", (e) => {
  state.thoraxOpacity = Number(e.target.value) / 100;
  saveUserPrefs();
  syncUiFromState();
});
$("btn-thorax-xray")?.addEventListener("click", () => {
  state.thoraxOpacity = state.thoraxOpacity <= 0.45 ? 1.0 : 0.35;
  saveUserPrefs();
  syncUiFromState();
});
for (const btn of document.querySelectorAll("[data-light]")) {
  btn.addEventListener("click", () => {
    state.lightPreset = btn.dataset.light;
    saveUserPrefs();
    syncUiFromState();
  });
}
for (const btn of document.querySelectorAll("[data-contour-col]")) {
  btn.addEventListener("click", () => {
    state.sliceContourColor = btn.dataset.contourCol;
    state.showSliceContours3D = true;
    saveUserPrefs();
    syncUiFromState();
  });
}
for (const btn of document.querySelectorAll("[data-contour-mode]")) {
  btn.addEventListener("click", () => {
    state.sliceContourMode = btn.dataset.contourMode;
    state.showSliceContours3D = true;
    saveUserPrefs();
    syncUiFromState();
  });
}
$("cust-ink").addEventListener("change", (e) => {
  state.showInk = e.target.checked;
  saveUserPrefs();
  syncUiFromState();
});
$("sl-ink-width").addEventListener("input", (e) => {
  state.inkWidthScale = Number(e.target.value);
  saveUserPrefs();
  syncUiFromState();
});

for (const btn of document.querySelectorAll("[data-ttmode]")) {
  btn.addEventListener("click", () => {
    state.tooltipMode = btn.dataset.ttmode;
    hideTooltip(true);
    saveUserPrefs();
    syncUiFromState();
  });
}
$("sl-tt-hold").addEventListener("input", (e) => {
  state.tooltipHoldSec = Number(e.target.value);
  saveUserPrefs();
  syncUiFromState();
});
$("cust-tt-quiet-probe").addEventListener("change", (e) => {
  state.tooltipQuietDuringProbe = e.target.checked;
  hideTooltip(true);
  saveUserPrefs();
  syncUiFromState();
});

for (const btn of document.querySelectorAll("[data-gizmode]")) {
  btn.addEventListener("click", () => {
    state.gizmoMode = btn.dataset.gizmode;
    saveUserPrefs();
    syncUiFromState();
  });
}
$("sl-gizmo-scale").addEventListener("input", (e) => {
  state.gizmoScale = Number(e.target.value) / 100;
  saveUserPrefs();
  syncUiFromState();
});
$("sl-gizmo-opacity").addEventListener("input", (e) => {
  state.gizmoOpacity = Number(e.target.value) / 100;
  saveUserPrefs();
  syncUiFromState();
});
$("cust-show-gizmo").addEventListener("change", (e) => {
  state.showProbeGizmo = e.target.checked;
  saveUserPrefs();
  syncUiFromState();
});
$("cust-show-spots").addEventListener("change", (e) => {
  state.showWindowSpots = e.target.checked;
  saveUserPrefs();
  syncUiFromState();
});
for (const [elId, key] of [
  ["cust-mech-telemetry", "mechTelemetry"],
  ["cust-mech-ecg-cine", "mechEcgCine"],
  ["cust-mech-tgc8-filters", "mechTgc8Filters"],
  ["cust-mech-mmode", "mechMMode"],
]) {
  $(elId)?.addEventListener("change", (e) => {
    state[key] = e.target.checked;
    saveUserPrefs();
    syncUiFromState();
    renderOnce(true);
  });
}
$("btn-customize-reset").addEventListener("click", () => {
  Object.assign(state, DEFAULT_PREFS);
  saveUserPrefs();
  syncUiFromState();
});

// Layer 2 Structure controls & degree transform
$("anat-vessels").addEventListener("click", () => {
  state.anatomyPack = "vessels";
  if (state.surfaceType === "thorax") state.surfaceType = "neck";
  if (state.probeType === "phased") {
    state.probeType = "linear";
    state.depthCm = PROBE_SPECS.linear.defaultDepthCm;
    state.markerSide = "left";
  }
  state.camera = { yaw: 0.34, pitch: 0.32, distance: 19.5, target: [0.2, 0, 2.2] };
  syncUiFromState();
});
$("anat-heart").addEventListener("click", () => {
  state.anatomyPack = "heart";
  state.surfaceType = "thorax";
  state.probeType = "phased";
  state.markerSide = "right";
  selectCardiacWindow(state.activeWindowId || "plax", false);
});
$("chk-layer-structures").addEventListener("change", (e) => {
  state.showStructures = e.target.checked;
  state.isolatedLayer = "all";
  syncUiFromState();
});
$("btn-lock-struct").addEventListener("click", () => {
  state.structLocked = !state.structLocked;
  if (!state.structLocked) setCardFolded("card-layer-2", false);
  syncUiFromState();
});
$("btn-reset-struct-tf").addEventListener("click", () => {
  state.structTransform = { rx: 0, ry: 0, rz: 0, tx: 0, ty: 0 };
  syncUiFromState();
});
$("sl-struct-rx").addEventListener("input", (e) => { state.structTransform.rx = Number(e.target.value); syncUiFromState(); });
$("sl-struct-ry").addEventListener("input", (e) => { state.structTransform.ry = Number(e.target.value); syncUiFromState(); });
$("sl-struct-rz").addEventListener("input", (e) => { state.structTransform.rz = Number(e.target.value); syncUiFromState(); });
$("sl-struct-x").addEventListener("input", (e) => { state.structTransform.tx = Number(e.target.value); syncUiFromState(); });
$("sl-struct-y").addEventListener("input", (e) => { state.structTransform.ty = Number(e.target.value); syncUiFromState(); });
$("chk-ijv").addEventListener("change", (e) => { state.showIjv = e.target.checked; });
$("chk-cca").addEventListener("change", (e) => { state.showCca = e.target.checked; });
$("chk-nerves").addEventListener("change", (e) => { state.showNerves = e.target.checked; });
$("chk-muscles").addEventListener("change", (e) => { state.showMuscles = e.target.checked; });
$("chk-trachea").addEventListener("change", (e) => { state.showTrachea = e.target.checked; });
$("chk-heart-nih").addEventListener("change", (e) => { state.showHeartNih = e.target.checked; });
$("chk-pericardium").addEventListener("change", (e) => { state.showPericardium = e.target.checked; });
$("chk-liver").addEventListener("change", (e) => { state.showLiver = e.target.checked; });
$("chk-netter-extras").addEventListener("change", (e) => { state.showNetterExtras = e.target.checked; });
$("chk-diaphragm").addEventListener("change", (e) => { state.showDiaphragm = e.target.checked; });
$("chk-lungs").addEventListener("change", (e) => { state.showLungs = e.target.checked; });
$("chk-resp")?.addEventListener("change", (e) => {
  state.playResp = e.target.checked;
  renderOnce(true);
});
$("btn-play-pulse").addEventListener("click", () => { state.playPulse = !state.playPulse; syncUiFromState(); });
$("sl-bpm").addEventListener("input", (e) => { state.bpm = Number(e.target.value); syncUiFromState(); });

// Monitor controls are wired by portable monitor-ecografia-real/ UltrasoundMonitorConsole.

// Camera quick buttons
$("cam-front").addEventListener("click", () => {
  stopCamInertia();
  setActiveButtons(["cam-front", "cam-oblique", "cam-side", "cam-slice"], "cam-front");
  state.camera.yaw = 0.08;
  state.camera.pitch = 0.22;
});
$("cam-oblique").addEventListener("click", () => {
  stopCamInertia();
  setActiveButtons(["cam-front", "cam-oblique", "cam-side", "cam-slice"], "cam-oblique");
  state.camera.yaw = 0.62;
  state.camera.pitch = 0.34;
});
$("cam-side").addEventListener("click", () => {
  stopCamInertia();
  setActiveButtons(["cam-front", "cam-oblique", "cam-side", "cam-slice"], "cam-side");
  state.camera.yaw = 1.48;
  state.camera.pitch = 0.14;
});
$("cam-slice").addEventListener("click", () => {
  stopCamInertia();
  setActiveButtons(["cam-front", "cam-oblique", "cam-side", "cam-slice"], "cam-slice");
  const pose = getActiveProbePose();
  const n = pose.planeNormal;
  state.camera.yaw = Math.atan2(n[0], n[2]);
  state.camera.pitch = Math.asin(Math.max(-0.92, Math.min(0.92, n[1])));
});

// =============================================================================
// INDEPENDENT LAYER TRANSFORM (SCALE + 360° ROT X/Y/Z + MOVE X/Y/Z)
// =============================================================================
function hasRigidTransform(tf) {
  const sc = tf.scale ?? 1;
  return (
    Math.abs(tf.rx || 0) > 0.01 ||
    Math.abs(tf.ry || 0) > 0.01 ||
    Math.abs(tf.rz || 0) > 0.01 ||
    Math.abs(tf.tx || 0) > 0.01 ||
    Math.abs(tf.ty || 0) > 0.01 ||
    Math.abs(tf.tz || 0) > 0.01 ||
    Math.abs(sc - 1) > 0.005
  );
}

function applyRigidTransformInPlace(mesh, tf, pivot) {
  if (!hasRigidTransform(tf)) return;
  const rx = ((tf.rx || 0) * Math.PI) / 180;
  const ry = ((tf.ry || 0) * Math.PI) / 180;
  const rz = ((tf.rz || 0) * Math.PI) / 180;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  const [px, py, pz] = pivot;
  const tx = tf.tx || 0;
  const ty = tf.ty || 0;
  const tz = tf.tz || 0;
  const sc = tf.scale ?? 1;
  const pos = mesh.positions;

  for (let i = 0; i < pos.length; i += 3) {
    let x = (pos[i] - px) * sc;
    let y = (pos[i + 1] - py) * sc;
    let z = (pos[i + 2] - pz) * sc;

    // Rotate X
    let y1 = y * cx - z * sx;
    let z1 = y * sx + z * cx;
    y = y1; z = z1;
    // Rotate Y
    let x2 = x * cy + z * sy;
    let z2 = -x * sy + z * cy;
    x = x2; z = z2;
    // Rotate Z
    let x3 = x * cz - y * sz;
    let y3 = x * sz + y * cz;

    pos[i] = x3 + px + tx;
    pos[i + 1] = y3 + py + ty;
    pos[i + 2] = z + pz + tz;
  }
  mesh.normals = computeVertexNormals(pos, mesh.indices);
  mesh.bounds = computeBounds(pos);
  mesh._gpuVersion = (mesh._gpuVersion || 0) + 1;
  mesh._normalsDirty = true;
}

function transformPointByRigid(pt, tf, pivot) {
  const rx = ((tf.rx || 0) * Math.PI) / 180;
  const ry = ((tf.ry || 0) * Math.PI) / 180;
  const rz = ((tf.rz || 0) * Math.PI) / 180;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  const [px, py, pz] = pivot;
  const sc = tf.scale ?? 1;

  let x = (pt[0] - px) * sc;
  let y = (pt[1] - py) * sc;
  let z = (pt[2] - pz) * sc;

  let y1 = y * cx - z * sx;
  let z1 = y * sx + z * cx;
  y = y1; z = z1;
  let x2 = x * cy + z * sy;
  let z2 = -x * sy + z * cy;
  x = x2; z = z2;
  let x3 = x * cz - y * sz;
  let y3 = x * sz + y * cz;

  return [x3 + px + (tf.tx || 0), y3 + py + (tf.ty || 0), z + pz + (tf.tz || 0)];
}

function rotateDirByRigid(dir, tf) {
  const rx = ((tf.rx || 0) * Math.PI) / 180;
  const ry = ((tf.ry || 0) * Math.PI) / 180;
  const rz = ((tf.rz || 0) * Math.PI) / 180;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);

  let [x, y, z] = dir;
  let y1 = y * cx - z * sx;
  let z1 = y * sx + z * cx;
  y = y1; z = z1;
  let x2 = x * cy + z * sy;
  let z2 = -x * sy + z * cy;
  x = x2; z = z2;
  let x3 = x * cz - y * sz;
  let y3 = x * sz + y * cz;

  const len = Math.hypot(x3, y3, z) || 1;
  return [x3 / len, y3 / len, z / len];
}

function transformPoseByRigid(pose, tf, pivot) {
  if (!hasRigidTransform(tf)) return pose;
  return {
    origin: transformPointByRigid(pose.origin, tf, pivot),
    beamDir: rotateDirByRigid(pose.beamDir, tf),
    markDir: rotateDirByRigid(pose.markDir, tf),
    planeNormal: rotateDirByRigid(pose.planeNormal, tf),
  };
}

function restoreRigidRestIfNeeded(s) {
  if (!s._wasRigidTransformed) return;
  s.mesh.positions.set(s.restPositions);
  if (!s.restNormals) {
    s.restNormals = computeVertexNormals(s.restPositions, s.mesh.indices);
    s.restBounds = computeBounds(s.restPositions);
  }
  s.mesh.normals = s.restNormals;
  s.mesh.bounds = s.restBounds;
  s.mesh._gpuVersion = (s.mesh._gpuVersion || 0) + 1;
  s.mesh._normalsDirty = true;
  s._wasRigidTransformed = false;
}

// =============================================================================
// MAIN REAL-TIME SIMULATION LOOP (OPTIMIZED FOR 60 FPS)
// =============================================================================
let lastTs = performance.now();
let last2dRenderTs = 0;
let last2dSig = "";
const ANIMATED_HEART_IDS = new Set([
  "lv", "rv", "septum", "papillary", "coronaries", "cardiac_veins",
  "la", "ra", "aorta", "desc_aorta", "pulmonary", "svc", "ivc", "pulmonary_veins",
  "mitral", "tricuspid", "aortic_valve", "pulmonary_valve",
]);
const SKIP_2D_SLICE_IDS = new Set(["coronaries", "cardiac_veins"]); // <2mm epicardial vessels: saves 52k tris/frame in 2D slice!
const SKIP_3D_HIDDEN_IDS = new Set(["mitral", "tricuspid", "aortic_valve", "pulmonary_valve", "papillary"]); // Enclosed inside opaque chambers in 3D (kept in 2D ultrasound slice!)
const THORAX_BONE_IDS = new Set(["ribs", "sternum", "costal_cartilage"]);
const VALVE_CONTOUR_IDS = new Set(["mitral", "tricuspid", "aortic_valve", "pulmonary_valve"]);
const SKIP_HEART_CONTOUR_IDS = new Set(["coronaries", "cardiac_veins"]);
const SKIP_3D_CONTOUR_IDS = new Set([
  "skin", "phantom", "right_hand", "ribs", "sternum", "costal_cartilage",
  "pericardium", "lungs", "coronaries", "cardiac_veins", "interosseous_mem", "fascia",
]);

function isForearmStructVisible(s) {
  if (s.group === "superficial_veins") return state.showIjv;
  if (s.group === "arteries") return state.showCca;
  if (s.group === "nerves") return state.showNerves;
  if (s.group === "muscles") return state.showMuscles;
  if (s.group === "bones") return state.showTrachea;
  return true;
}

function isExtraHeartStructVisible(s) {
  if (s.id === "pericardium") return state.showPericardium;
  if (s.id === "liver") return state.showLiver;
  if (s.id === "coronary_sinus" || s.id === "moderator_band") return state.showNetterExtras;
  if (s.id === "diaphragm") return state.showDiaphragm;
  if (s.id === "lungs") return state.showLungs;
  return true;
}

function renderOnce(forceMonitor = false, pulseTick = false, skip3D = false) {
  const localPose = getActiveProbePose();
  const probeSpec = PROBE_SPECS[state.probeType];
  const kin = evaluateCardiacCycle(state.cyclePhase, state.bpm);
  const respState = evaluateRespiration(state.respPhase);
  const arterialPulse = Math.max(0, Math.min(1, (kin.pAoMmHg - 80) / 42));
  const comp01 = state.moves.compress / 100;

  const surfPivot = state.surfaceType === "thorax" ? [0, 0, 1.5] : [0, 0, 5.2];
  const hasSurfTf = hasRigidTransform(state.surfaceTransform);
  const hasStructTf = hasRigidTransform(state.structTransform);

  // Layer 1 (Surface): only reset positions if compressible or previously transformed (saves copying 44k AngioTAC verts/frame!)
  const activeSurface = surfaceSets[state.surfaceType] || [];
  for (const s of activeSurface) {
    if (s.id === "skin" || s.id === "phantom") s.opacity3D = state.surfaceOpacity;
    else if (s.id === "right_hand") s.opacity3D = 1.0;
    if (hasSurfTf) {
      s.mesh.positions.set(s.restPositions);
    } else {
      restoreRigidRestIfNeeded(s);
    }
  }

  // Layer 2 vessels: only reset & deform in vessel pack
  if (state.anatomyPack === "vessels") {
    for (const s of vesselStructures) {
      if (hasStructTf || (state.autoAlignToSurface && hasSurfTf)) {
        s.mesh.positions.set(s.restPositions);
      } else {
        restoreRigidRestIfNeeded(s);
      }
    }
  }

  // Physical compression, venous tourniquet engorgement & arterial pulsation in canonical frame
  const deformTargets = [
    ...activeSurface.filter((s) => !s.thoraxPhysicsManaged),
    ...(state.anatomyPack === "vessels" ? vesselStructures : []),
  ];
  applyCompressionAndPulse(deformTargets, localPose, comp01, arterialPulse, { tourniquet: state.tourniquet });

  // Anatomical thoracic wall physics: closed-chain respiratory lift + bone/intercostal-bounded local skin indentation
  if (!skip3D && state.surfaceType === "thorax") {
    const thoraxSkin = activeSurface.find((s) => s.id === "skin" && s.thoraxPhysicsManaged);
    if (thoraxSkin) {
      thoraxSurfaceField.applySkinPhysics(thoraxSkin, lastThoraxContact, state.playResp ? respState.insp01 : 0);
    }
  }

  // Layer 2 (Structures): NIH heart kinematics + independent Layer 2 degree transform
  const structPivot = state.anatomyPack === "heart" ? [0.8, -0.5, 0.5] : [0.2, 0, 2.7];
  if (state.anatomyPack === "heart") {
    if (nihHeartStructures.length > 0) {
      for (const s of nihHeartStructures) {
        if (hasStructTf || (state.autoAlignToSurface && hasSurfTf)) {
          s.workPositions.set(s.restPositions);
          s.mesh.positions = s.workPositions;
        } else if (!ANIMATED_HEART_IDS.has(s.id)) {
          restoreRigidRestIfNeeded(s);
        }
      }
      if (pulseTick || forceMonitor || hasStructTf || (state.autoAlignToSurface && hasSurfTf)) {
        updateNihHeartKinematics(kin, respState, skip3D);
      }
    }
    for (const s of extraHeartStructures) {
      if (hasStructTf || (state.autoAlignToSurface && hasSurfTf)) {
        s.mesh.positions.set(s.restPositions);
      } else {
        restoreRigidRestIfNeeded(s);
      }
    }
    if (hasStructTf) {
      for (const s of nihHeartStructures) {
        applyRigidTransformInPlace(s.mesh, state.structTransform, structPivot);
        s._wasRigidTransformed = true;
      }
      for (const s of extraHeartStructures) {
        applyRigidTransformInPlace(s.mesh, state.structTransform, structPivot);
        s._wasRigidTransformed = true;
      }
    }
  } else if (hasStructTf) {
    for (const s of vesselStructures) {
      applyRigidTransformInPlace(s.mesh, state.structTransform, structPivot);
      s._wasRigidTransformed = true;
    }
  }

  // When Auto-Align is OFF, transform ONLY Layer 1 before slicing
  if (!state.autoAlignToSurface && hasSurfTf) {
    for (const s of activeSurface) {
      applyRigidTransformInPlace(s.mesh, state.surfaceTransform, surfPivot);
      s._wasRigidTransformed = true;
    }
  }

  // Render live 2D ultrasound monitor:
  // - ZERO 2D CPU work while user is purely orbiting, panning, or pinching the 3D camera!
  // - Adaptive interactive LOD (~3x faster) while actively dragging the transducer, followed by instant Full-HD refinement on release!
  const now2d = performance.now();
  const isUserInteracting = activePointers.size > 0 || Boolean(heldVirtualKey);
  const mcSig = monitorConsole?.settings;
  const poseSig =
    `${localPose.origin[0].toFixed(3)},${localPose.origin[1].toFixed(3)},${localPose.origin[2].toFixed(3)}|` +
    `${localPose.beamDir[0].toFixed(3)},${localPose.beamDir[1].toFixed(3)},${localPose.markDir[0].toFixed(3)},${localPose.markDir[1].toFixed(3)}|` +
    `${state.depthCm},${state.gain},${state.markerSide},${state.showLabels2D},${state.labelMode2D},${state.probeType},${state.surfaceType},${state.anatomyPack},${state.showIjv},${state.showCca},${state.showNerves},${state.showMuscles},${state.showTrachea},${state.showRibs},${state.showCartilage},${state.showSternum},${state.showLiver},${state.showPericardium},${state.showNetterExtras},${state.showDiaphragm},${state.showLungs},${state.playResp},${Math.round(comp01 * 100)},${state.useGel ? 1 : 0},${state.hoveredId || ""}|` +
    `${state.tgcNear.toFixed(2)},${state.tgcMid.toFixed(2)},${state.tgcFar.toFixed(2)},${state.dynamicRangeDb},${state.focusCm.toFixed(1)},${state.chroma},${state.colorDoppler},${state.tourniquet ? 1 : 0},${state.showCenterLine ? 1 : 0},${state.monitorQuality},${dualScreenBridge.isOpen ? 1 : 0},${tvCastBridge?.hasConnectedTvs ? 1 : 0}|` +
    `${mcSig?.pwActive ? 1 : 0},${mcSig?.pwMode || "PW"},${(mcSig?.pwGateAngleDeg ?? 0).toFixed(1)},${(mcSig?.pwGateDepthCm ?? 0).toFixed(2)},${mcSig?.pwSvGateMm ?? 4},${mcSig?.pwScaleCms ?? 140},${(mcSig?.pwBaselineShift ?? 0).toFixed(2)},${mcSig?.pwScenario || "normal"},${mcSig?.pwInvert ? 1 : 0}`;
  const controlsChanged = poseSig !== last2dSig;
  const isPureCameraMove = isUserInteracting && !controlsChanged && !pulseTick;
  const min2dInterval = isUserInteracting ? (state.anatomyPack === "heart" ? 40 : 30) : 26;
  const shouldRender2d =
    forceMonitor ||
    pendingHdRefine2d ||
    (!state.isFrozen &&
      !isPureCameraMove &&
      ((controlsChanged && (!isUserInteracting || now2d - last2dRenderTs >= min2dInterval)) ||
        (pulseTick && now2d - last2dRenderTs >= min2dInterval)));

  if (shouldRender2d) {
    // Build 2D sliceable list in true anatomical centimeters BEFORE coupled 3D rig transform
    const sliceList = [];
    for (const s of activeSurface) {
      const subVis =
        s.id === "ribs" ? state.showRibs
        : s.id === "costal_cartilage" ? state.showCartilage
        : s.id === "sternum" ? state.showSternum
        : s.id === "skin" ? state.showSkin
        : true;
      if (!subVis) continue;
      if (state.showSurface || state.isolatedLayer !== "all") sliceList.push({ ...s, visible: true });
    }
    const includeStructInSlice = state.showStructures || state.isolatedLayer !== "all";
    if (includeStructInSlice) {
      if (state.anatomyPack === "vessels") {
        for (const s of vesselStructures) {
          if (isForearmStructVisible(s)) sliceList.push({ ...s, visible: true });
        }
      } else {
        if (state.showHeartNih) {
          for (const s of nihHeartStructures) {
            if (SKIP_2D_SLICE_IDS.has(s.id)) continue;
            sliceList.push({ ...s, visible: true });
          }
        }
        for (const s of extraHeartStructures) {
          if (isExtraHeartStructVisible(s)) sliceList.push({ ...s, visible: true });
        }
      }
    }

    const useInteractive2d = isUserInteracting && !forceMonitor && !pendingHdRefine2d;
    pendingHdRefine2d = false;
    last2dSig = poseSig;
    last2dRenderTs = now2d;
    const monitorFrame = {
      structures: sliceList,
      pose: localPose,
      probeSpec,
      depthCm: state.depthCm,
      gain: state.gain,
      markerSide: state.markerSide,
      showLabels: state.showLabels2D,
      labelMode: state.labelMode2D,
      isFrozen: state.isFrozen,
      compression01: comp01,
      hoveredId: state.hoveredId,
      tgcNear: state.tgcNear,
      tgcMid: state.tgcMid,
      tgcFar: state.tgcFar,
      dynamicRangeDb: state.dynamicRangeDb,
      focusCm: state.focusCm,
      chroma: state.chroma,
      colorDoppler: state.colorDoppler,
      tourniquet: state.tourniquet,
      showCenterLine: state.showCenterLine,
      quality: state.monitorQuality,
      cyclePhase: state.cyclePhase,
      pulse01: arterialPulse,
      tiltDeg: state.moves.tilt,
      rockDeg: state.moves.rock,
      rotateDeg: state.moves.rotate,
      interactive: useInteractive2d,
      mechTelemetry: state.mechTelemetry,
      mechEcgCine: state.mechEcgCine,
      mechTgc8Filters: state.mechTgc8Filters,
      mechMMode: state.mechMMode,
      heartRateBpm: state.bpm || 72,
      thoraxContact: lastThoraxContact,
    };
    if (!floatingMonitor.isCollapsed() || forceMonitor) {
      monitor2d.render(monitorFrame);
    }
    if (dualScreenBridge.isOpen) {
      dualScreenBridge.renderFrame(monitorFrame);
    }
    if (tvCastBridge?.hasConnectedTvs) {
      tvCastBridge.renderFrame(monitorFrame);
    }
  }

  // Fast 2D-only pulse tick (skips heavy 330k-tri 3D WebGL draw when camera & probe are stationary!)
  if (skip3D) return;

  // Coupled Auto-Align Under Surface 3D rig transform
  const localBasePose = getBaseProbePose();
  let worldPose = localPose;
  let worldBasePose = localBasePose;
  let rigScale = 1.0;
  if (state.autoAlignToSurface && hasSurfTf) {
    rigScale = state.surfaceTransform.scale ?? 1.0;
    for (const s of activeSurface) {
      applyRigidTransformInPlace(s.mesh, state.surfaceTransform, surfPivot);
      s._wasRigidTransformed = true;
    }
    if (state.anatomyPack === "vessels") {
      for (const s of vesselStructures) {
        applyRigidTransformInPlace(s.mesh, state.surfaceTransform, surfPivot);
        s._wasRigidTransformed = true;
      }
    } else {
      for (const s of nihHeartStructures) {
        applyRigidTransformInPlace(s.mesh, state.surfaceTransform, surfPivot);
        s._wasRigidTransformed = true;
      }
      for (const s of extraHeartStructures) {
        applyRigidTransformInPlace(s.mesh, state.surfaceTransform, surfPivot);
        s._wasRigidTransformed = true;
      }
    }
    worldPose = transformPoseByRigid(localPose, state.surfaceTransform, surfPivot);
    worldBasePose = transformPoseByRigid(localBasePose, state.surfaceTransform, surfPivot);
  }
  lastWorldPose = worldPose;
  lastWorldBasePose = worldBasePose;

  // Map every anatomical structure to its procedural GPU material shader (bone, cartilage, myocardium, vessel, valve, skin, liver, lung, diaphragm, nerve)
  const resolveMaterialId = (s) => {
    const id = s.id || "";
    const grp = s.group || "";
    if (id === "trachea" || id === "costal_cartilage" || id === "joint_cartilage") return 2;
    if (id === "esophagus") return 3;
    if (id === "pleural_dome" || id === "lungs") return 8;
    if (id === "thyroid_gland" || id === "liver" || id === "gallbladder") return 7;
    if (id === "sternum" || id === "ribs" || grp === "bones" || id === "humerus" || id === "radius" || id === "ulna") return 1;
    if (id === "diaphragm") return 9;
    if (id === "skin" || id === "phantom" || id === "pericardium") return 6;
    if (s.isNerve || grp === "nerves") return 10;
    if (s.isTendon || id === "mitral" || id === "tricuspid" || id === "aortic_valve" || id === "pulmonary_valve") return 5;
    if (
      id === "aorta" || id === "desc_aorta" || id === "pulmonary" || id === "pulmonary_veins" ||
      id === "svc" || id === "ivc" || id === "coronaries" || id === "cardiac_veins" || id === "coronary_sinus" ||
      id === "hepatic_vein_left" || id === "portal_vein" || id === "hepatic_artery" || id === "bile_duct" ||
      grp === "arteries" || grp === "superficial_veins" || grp === "deep_veins"
    ) return 4;
    if (
      id === "lv" || id === "rv" || id === "la" || id === "ra" || id === "septum" ||
      id === "papillary" || id === "moderator_band" || grp === "muscles"
    ) return 3;
    return 0;
  };

  // Build 3D drawList + exact 3D Ultrasound Plane Vector Contour Sources
  const drawList = [];
  const sliceContourSources = [];

  // Layer 1: Surface
  if (state.showSurface) {
    for (const s of activeSurface) {
      const subVis =
        s.id === "ribs" ? state.showRibs
        : s.id === "costal_cartilage" ? state.showCartilage
        : s.id === "sternum" ? state.showSternum
        : s.id === "skin" ? state.showSkin
        : true;
      if (!subVis) continue;
      const isThoraxCage = THORAX_BONE_IDS.has(s.id);
      const isOuterSkin = s.id === "skin" || s.id === "phantom";
      const cullBackFaces = Boolean(s.id === "skin" && s.thoraxPhysicsManaged);
      const effOpacity = isThoraxCage ? s.opacity3D * state.thoraxOpacity : s.opacity3D;
      drawList.push({
        pickId: s.id,
        tooltipKey: `struct_${s.id}`,
        mesh: s.mesh,
        color3D: s.color3D,
        opacity: effOpacity,
        visible: true,
        isAnatomy: true,
        isThoraxCage,
        isOuterSkin,
        cullBackFaces,
        materialId: resolveMaterialId(s),
        shininess: s.shininess ?? (s.id === "costal_cartilage" ? 58 : 30),
        noOutline: Boolean(s.noOutline) || isOuterSkin || (isThoraxCage && effOpacity < 0.80),
        outlineScale: s.outlineScale ?? (isThoraxCage ? 0.56 : 0.90),
        priority: s.acousticShadow ? 0.5 : -0.5,
      });
    }
  }

  // Layer 2: Structures
  if (state.showStructures) {
    if (state.anatomyPack === "vessels") {
      for (const s of vesselStructures) {
        if (!isForearmStructVisible(s)) continue;
        drawList.push({
          pickId: s.id,
          tooltipKey: `struct_${s.id}`,
          mesh: s.mesh,
          color3D: s.color3D,
          opacity: s.opacity3D,
          visible: true,
          isAnatomy: true,
          materialId: resolveMaterialId(s),
          shininess: s.shininess ?? (s.group === "bones" ? 30 : s.isTendon ? 60 : 38),
          noOutline: Boolean(s.noOutline),
          outlineScale: s.outlineScale ?? 0.72,
          priority:
            s.group === "superficial_veins" ? 1.4
            : s.group === "arteries" ? 1.25
            : s.group === "nerves" ? 1.15
            : s.isTendon ? 0.95
            : s.group === "bones" ? 0.85
            : 0.25,
        });
        if (s.id !== "interosseous_mem") {
          const cGrp =
            s.pulsatileArtery ? "artery"
            : s.compressibleVein ? "vein"
            : s.isNerve ? "nerve"
            : s.isTendon ? "valve"
            : s.group === "bones" ? "bone"
            : "heart";
          sliceContourSources.push({ mesh: s.mesh, contourGroup: cGrp });
        }
      }
    } else {
      if (state.showHeartNih) {
        for (const s of nihHeartStructures) {
          // Always include ALL cardiac chambers + internal beating valves/septum in 3D slice contours
          // so golden cross-section loops reveal LV endocardium, LA, Aorta & valves right inside the solid heart!
          if (!SKIP_HEART_CONTOUR_IDS.has(s.id)) {
            const cGrp = VALVE_CONTOUR_IDS.has(s.id)
              ? "valve"
              : s.id === "aorta" || s.id === "desc_aorta" ? "artery"
              : s.id === "ivc" || s.id === "svc" || s.id === "pulmonary" ? "vein"
              : "heart";
            sliceContourSources.push({ mesh: s.mesh, contourGroup: cGrp });
          }
          // When Corte 3D cross-section is ON, reveal the internal beating 3D valves & papillary muscles!
          if (!state.sliceCut3D && SKIP_3D_HIDDEN_IDS.has(s.id)) continue;
          drawList.push({
            pickId: s.id,
            mesh: s.mesh,
            color3D: s.color3D,
            opacity: s.opacity3D,
            visible: true,
            isAnatomy: true,
            materialId: resolveMaterialId(s),
            shininess: s.shininess ?? 42,
            noOutline: Boolean(s.noOutline),
            outlineScale: s.outlineScale ?? 0.68,
            priority: 1,
          });
        }
      }
      for (const s of extraHeartStructures) {
        if (!isExtraHeartStructVisible(s)) continue;
        drawList.push({
          pickId: s.id,
          tooltipKey: `struct_${s.id}`,
          mesh: s.mesh,
          color3D: s.color3D,
          opacity: s.opacity3D,
          visible: true,
          isAnatomy: true,
          materialId: resolveMaterialId(s),
          shininess: s.shininess ?? (s.id === "liver" ? 56 : 44),
          noOutline: Boolean(s.noOutline),
          outlineScale: s.outlineScale ?? 0.68,
          priority: s.id === "pericardium" || s.id === "lungs" ? 0.15 : 0.90,
        });
        if (s.id === "liver" || s.id === "moderator_band" || s.id === "coronary_sinus") {
          sliceContourSources.push({ mesh: s.mesh, contourGroup: "heart" });
        }
      }
    }
  }

  // 3D Acoustic Window Target Rings on the patient's chest (in Heart + Thorax mode)
  const activeSpot = CHEST_WINDOW_SPOTS.find((sp) => sp.windows.includes(state.activeWindowId));
  const showSpotsNow = state.anatomyPack === "heart" && state.showWindowSpots && state.isolatedLayer === "all";
  let worldSpots = null;
  if (showSpotsNow) {
    const spotInsp01 = state.playResp ? respState.insp01 : 0;
    worldSpots = CHEST_WINDOW_SPOTS.map((sp) => {
      const liveSurf =
        spotInsp01 >= 0.002 ? thoraxSurfaceField.projectPoint(sp.position, spotInsp01) : null;
      const basePos = liveSurf
        ? [
            liveSurf.point[0] + liveSurf.normal[0] * 0.06,
            liveSurf.point[1] + liveSurf.normal[1] * 0.06,
            liveSurf.point[2] + liveSurf.normal[2] * 0.06,
          ]
        : sp.position;
      const baseNorm = liveSurf ? liveSurf.normal : sp.normal;
      return {
        ...sp,
        position: state.autoAlignToSurface && hasSurfTf
          ? transformPointByRigid(basePos, state.surfaceTransform, surfPivot)
          : basePos,
        normal: state.autoAlignToSurface && hasSurfTf
          ? rotateDirByRigid(baseNorm, state.surfaceTransform)
          : baseNorm,
      };
    });
    drawList.push(...buildWindowSpotItems(worldSpots, activeSpot ? activeSpot.id : "parasternal"));
  }

  // Layer 3: Probe 3D model + Marigold Notch + Blender 3D Transform Gizmos
  let notchWorldCenter = null;
  if (state.showProbe) {
    const pm = probeModels[state.probeType];
    const bodyW = transformLocalToWorldMesh(pm.body, worldPose, rigScale);
    const lensW = transformLocalToWorldMesh(pm.lens, worldPose, rigScale);
    const notchW = transformLocalToWorldMesh(pm.notch, worldPose, rigScale);
    const centerLineW = state.showCenterLine && pm.centerLine
      ? transformLocalToWorldMesh(pm.centerLine, worldPose, rigScale)
      : null;
    const cableW = transformLocalToWorldMesh(pm.cable, worldPose, rigScale);
    notchWorldCenter = notchW.bounds.center;

    drawList.push(
      {
        pickId: `probe_${state.probeType}`,
        tooltipKey: `probe_${state.probeType}`,
        mesh: bodyW,
        color3D: [0.33, 0.31, 0.39],
        opacity: 1.0,
        visible: true,
        shininess: 44,
        outlineScale: 0.95,
        priority: 2,
      },
      {
        pickId: `probe_${state.probeType}`,
        tooltipKey: `probe_${state.probeType}`,
        mesh: lensW,
        color3D: [0.89, 0.85, 0.77],
        opacity: 1.0,
        visible: true,
        shininess: 56,
        outlineScale: 0.9,
        priority: 2,
      },
      {
        pickId: "probe_notch",
        tooltipKey: "probe_notch",
        mesh: notchW,
        color3D: [0.97, 0.65, 0.14],
        opacity: 1.0,
        emissive: 0.52,
        visible: true,
        shininess: 64,
        outlineScale: 1.05,
        priority: 4,
      },
      {
        pickId: `probe_${state.probeType}`,
        tooltipKey: `probe_${state.probeType}`,
        mesh: cableW,
        color3D: [0.22, 0.20, 0.27],
        opacity: 1.0,
        visible: true,
        outlineScale: 0.85,
        priority: 1.5,
      }
    );
    if (centerLineW) {
      drawList.push({
        pickId: "probe_centerline",
        tooltipKey: "probe_centerline",
        mesh: centerLineW,
        color3D: CENTERLINE_STYLE.probeRidgeColor3D,
        opacity: 1.0,
        emissive: CENTERLINE_STYLE.probeRidgeEmissive,
        visible: true,
        shininess: 76,
        noOutline: true,
        priority: 4.5,
      });
    }

    // Surface-hugging 3D acoustic contact footprint halo on the sculpted thorax skin
    if ((state.anatomyPack === "heart" || state.surfaceType === "thorax") && lastThoraxContact) {
      const haloContact = hasSurfTf
        ? {
            ...lastThoraxContact,
            surfacePoint: transformPointByRigid(lastThoraxContact.surfacePoint, state.surfaceTransform, surfPivot),
            surfaceNormal: rotateDirByRigid(lastThoraxContact.surfaceNormal, state.surfaceTransform),
          }
        : lastThoraxContact;
      const haloItem = buildThoraxContactHaloItem(haloContact, rigScale);
      if (haloItem) drawList.push(haloItem);
    }

    // Blender-style 3D Transform Gizmo (isolated 1 ring per axis by default; 3-axis sphere only in Free mode!)
    if (state.showProbeGizmo && !state.probeFixed && state.surfaceLocked) {
      const gizmoAxis =
        directDragAxis ||
        state.hoverAxisGizmo ||
        state.activeDemo ||
        (state.gestureMode !== "orbit" && state.gestureMode !== "pan" ? state.gestureMode : null);
      if (gizmoAxis) {
        drawList.push(
          ...buildProbeGizmoItems(worldPose, gizmoAxis, state.moves, rigScale, {
            gizmoMode: state.gizmoMode,
            gizmoScale: state.gizmoScale,
            gizmoOpacity: state.gizmoOpacity,
          })
        );
      }
    }
  }

  // Blender 3D RGB Rotation Rings / XYZ Arrows around the Arm/Thorax pivot in Brazo Libre mode!
  if (!state.surfaceLocked && (state.surfaceEditTool === "rotate" || state.surfaceEditTool === "grab" || state.surfaceEditTool === "scale")) {
    const tf = state.surfaceTransform;
    const gizmoCenter = [surfPivot[0] + tf.tx, surfPivot[1] + tf.ty, surfPivot[2] + tf.tz];
    const baseRad = state.anatomyPack === "heart" ? 8.2 : 5.4;
    const gizmoRad = baseRad * clampNum(tf.scale || 1, 0.55, 1.8);
    drawList.push(
      ...buildSurfaceBlenderGizmo(
        gizmoCenter,
        state.surfaceEditTool,
        directSurfaceAxis || state.surfaceAxis,
        gizmoRad
      )
    );
  }

  // Render 3D scene
  const scaledBeamSpec = rigScale !== 1
    ? { ...probeSpec, footprintWidthCm: probeSpec.footprintWidthCm * rigScale }
    : probeSpec;

  // Fast 0.04ms path: reuse the exact 2D cross-section segments already sliced by monitor2d!
  // Guarantees 1:1 correlation between the 2D Ultrasound Monitor and the 3D golden contours with zero redundant triangle scans.
  let sliceContour2D = null;
  const raw2dSlices = monitor2d?.engine?.lastSlices;
  if (state.showSliceContours3D && raw2dSlices && raw2dSlices.length > 0 && !floatingMonitor.isCollapsed()) {
    sliceContour2D = [];
    for (let i = 0; i < raw2dSlices.length; i++) {
      const it = raw2dSlices[i];
      const s = it.structure;
      if (!s || SKIP_3D_CONTOUR_IDS.has(s.id) || !it.segs || !it.segs.length) continue;
      const cGrp =
        VALVE_CONTOUR_IDS.has(s.id) || s.isTendon ? "valve"
        : s.pulsatileArtery || s.id === "aorta" || s.id === "desc_aorta" ? "artery"
        : s.compressibleVein || s.id === "ivc" || s.id === "svc" || s.id === "pulmonary" ? "vein"
        : s.isNerve ? "nerve"
        : s.group === "bones" ? "bone"
        : "heart";
      sliceContour2D.push({ segs: it.segs, contourGroup: cGrp });
    }
  }

  viewport3d.render({
    camera: state.camera,
    drawList,
    beamPose: worldPose,
    probeSpec: scaledBeamSpec,
    depthCm: state.depthCm * rigScale,
    showBeam: state.showProbe && state.showBeam,
    showCenterLine: state.showProbe && state.showCenterLine,
    sliceCut3D: state.showProbe && state.sliceCut3D,
    showSliceContours3D: state.showProbe && state.showSliceContours3D,
    sliceContourColor: state.sliceContourColor,
    sliceContourMode: state.sliceContourMode,
    sliceContourSources: sliceContour2D ? null : sliceContourSources,
    sliceContour2D,
    sliceContourRigScale: rigScale,
    hoveredId: state.hoveredId,
    visualStyle: state.visualStyle,
    showInk: state.showInk,
    inkWidthScale: state.inkWidthScale,
    detailStrength: state.detailStrength,
    lightPreset: state.lightPreset,
    fastOutlineMode: isUserInteracting || emaGpuFrameMs > 55,
  });

  // Render interactive Blender XYZ Axis Gizmo synced to live camera orientation
  axisGizmo.render(viewport3d.lastCamBasis);

  // Update 3D Notch floating badge pin position
  const pinEl = $("notch-pin");
  if (state.showProbe && state.showNotchPin && notchWorldCenter) {
    const p2d = viewport3d.projectToCss(notchWorldCenter);
    if (p2d && p2d.x > 0 && p2d.x < canvas3d.clientWidth && p2d.y > 0 && p2d.y < canvas3d.clientHeight) {
      pinEl.style.display = "block";
      pinEl.style.left = `${Math.round(Math.max(12, Math.min(canvas3d.clientWidth - 130, p2d.x)))}px`;
      pinEl.style.top = `${Math.round(Math.max(48, Math.min(canvas3d.clientHeight - 36, p2d.y)))}px`;
    } else {
      pinEl.style.display = "none";
    }
  } else {
    pinEl.style.display = "none";
  }

  // Update clickable 3D Chest Acoustic Window pins (1. Paraesternal, 2. Apical, 3. Subxifoidea)
  const pinsLayerEl = $("window-pins-layer");
  if (pinsLayerEl) {
    pinsLayerEl.classList.toggle("is-passthrough", Boolean(state.thoraxExploreMode && state.gestureMode === "slide"));
  }
  for (const sp of CHEST_WINDOW_SPOTS) {
    const el = $(`wpin-${sp.id}`);
    if (!el) continue;
    if (!showSpotsNow || !worldSpots) {
      el.style.display = "none";
      continue;
    }
    const wsp = worldSpots.find((w) => w.id === sp.id);
    const p2d = viewport3d.projectToCss(wsp.position);
    const isAct = activeSpot && activeSpot.id === sp.id;
    el.classList.toggle("is-active", Boolean(isAct));
    if (p2d && p2d.x > 24 && p2d.x < canvas3d.clientWidth - 24 && p2d.y > 54 && p2d.y < canvas3d.clientHeight - 54) {
      el.style.display = "block";
      el.style.left = `${Math.round(p2d.x)}px`;
      el.style.top = `${Math.round(p2d.y)}px`;
    } else {
      el.style.display = "none";
    }
  }

  // Update live Thorax Surface Recognition, 2-Step Operator Flow (Paso 1: Apoyar/Recorrer -> Paso 2: Afinar) & Air Drop-out HUD
  const thoraxHudEl = $("thorax-contact-hud");
  if (thoraxHudEl) {
    if ((state.anatomyPack === "heart" || state.surfaceType === "thorax") && lastThoraxContact) {
      const c = lastThoraxContact;
      const pctContact = Math.round(c.contactRatio01 * 100);
      const pctWin = Math.round(c.acousticWindowQuality01 * 100);
      const indentMm = (c.effectiveIndentCm * 10).toFixed(1);
      const airPct = Math.round(c.airDropoutPct || 0);
      const landmarkTag = c.landmark?.shortTag || c.tissueLabel;
      const nw = c.nearbyWindow;

      if (state.thoraxExploreMode && nw && nw.inWindow && !state.discoveredWindows[nw.id]) {
        state.discoveredWindows[nw.id] = true;
        state.uiDirty = true;
      }

      const hasAirAlert = airPct >= 18;
      let statusSuffix;
      if (hasAirAlert) {
        const fixHint = c.useGel ? "T Compr. o centra" : "💧 Gel o T Compr.";
        statusSuffix = `Paso 1 · ⚠ Aire ${airPct}% (${fixHint})`;
      } else if (c.hitBoneStop) {
        statusSuffix = `Paso 1 · Tope óseo (${indentMm} mm) · Desliza Q al espacio intercostal`;
      } else if (c.boneBlocked) {
        statusSuffix = `Paso 1 · ${c.tissueLabel} (Sombra) · Desliza Q al espacio intercostal`;
      } else if (c.phaseStage === "afinar" && nw) {
        statusSuffix = `✓ Paso 2 · Afinar en ${nw.label} (${pctWin}%) · ${nw.hint}`;
      } else {
        const gelTag = c.useGel ? "" : " · Sin Gel";
        statusSuffix = `Paso 1 · Ventana ${pctWin}% · Contacto ${pctContact}%${gelTag}`;
      }

      thoraxHudEl.style.display = "inline-flex";
      thoraxHudEl.dataset.tissue = c.tissueType;
      thoraxHudEl.classList.toggle("is-air-dropout", hasAirAlert);
      thoraxHudEl.classList.toggle("is-in-window", !hasAirAlert && c.phaseStage === "afinar" && Boolean(nw));
      const textEl = $("thorax-contact-text");
      if (textEl) {
        textEl.textContent = `${landmarkTag} · ${statusSuffix}`;
      }
    } else {
      thoraxHudEl.style.display = "none";
      thoraxHudEl.classList.remove("is-in-window", "is-air-dropout");
    }
  }
}

function lerpAngleDeg(cur, tgt, alpha) {
  let diff = tgt - cur;
  while (diff > 180) diff -= 360;
  while (diff < -180) diff += 360;
  let next = cur + diff * alpha;
  if (next > 180) next -= 360;
  if (next < -180) next += 360;
  return next;
}

let lastSceneSig = "";
let lastPulseRenderTs = 0;
let last3dPulseTs = 0;
let lastSpectralFastTs = 0;
let lastPhaseAdvanceTs = 0;
let emaGpuFrameMs = 10;

function computeSceneSignature() {
  const c = state.camera;
  const m = state.moves;
  const st = state.surfaceTransform;
  const lt = state.structTransform;
  const bp = currentHeartBasePose.origin;
  return (
    `${c.yaw.toFixed(4)},${c.pitch.toFixed(4)},${c.distance.toFixed(3)},${c.target[0].toFixed(3)},${c.target[1].toFixed(3)},${c.target[2].toFixed(3)}|` +
    `${m.slideX.toFixed(3)},${m.slideY.toFixed(3)},${m.rotate.toFixed(3)},${m.tilt.toFixed(3)},${m.rock.toFixed(3)},${m.compress.toFixed(2)}|` +
    `${bp[0].toFixed(3)},${bp[1].toFixed(3)},${bp[2].toFixed(3)}|` +
    `${st.rx},${st.ry},${st.rz},${st.tx.toFixed(2)},${st.ty.toFixed(2)},${st.tz.toFixed(2)},${st.scale}|` +
    `${lt.rx},${lt.ry},${lt.rz},${lt.tx.toFixed(2)},${lt.ty.toFixed(2)}|` +
    `${state.visualStyle},${state.accentColor},${state.uiDensity},${state.showInk},${state.inkWidthScale},${state.detailStrength.toFixed(2)},${state.thoraxOpacity.toFixed(2)},${state.lightPreset},${state.gizmoMode},${state.gizmoScale},${state.gizmoOpacity},${state.showProbeGizmo},${state.showWindowSpots}|` +
    `${state.gestureMode},${directDragAxis || ""},${state.hoverAxisGizmo || ""},${state.hoveredId || ""},${state.activeLab},${state.activeWindowId},${state.thoraxExploreMode ? 1 : 0},${state.thoraxReliefView ? 1 : 0},${state.useGel ? 1 : 0},${state.forearmLevel},${state.isolatedLayer}|` +
    `${state.showSurface},${state.surfaceLocked ? 1 : 0},${state.surfaceEditTool},${state.surfaceAxis},${directSurfaceAxis || ""},${state.surfaceType},${state.surfaceOpacity},${state.showRibs},${state.showCartilage},${state.showSternum},${state.showSkin},${state.autoAlignToSurface}|` +
    `${state.showStructures},${state.anatomyPack},${state.showIjv},${state.showCca},${state.showNerves},${state.showMuscles},${state.showTrachea},${state.showHeartNih},${state.showPericardium},${state.showLiver},${state.showNetterExtras},${state.showDiaphragm},${state.showLungs},${state.playResp}|` +
    `${state.showProbe},${state.showBeam},${state.showCenterLine},${state.sliceCut3D},${state.showSliceContours3D},${state.sliceContourColor},${state.sliceContourMode},${state.showNotchPin},${state.probeType},${state.probeFixed},${state.markerSide},${state.gain},${state.depthCm},${state.isFrozen},${state.showLabels2D}|` +
    `${state.tgcNear.toFixed(2)},${state.tgcMid.toFixed(2)},${state.tgcFar.toFixed(2)},${state.dynamicRangeDb},${state.focusCm.toFixed(1)},${state.chroma},${state.colorDoppler},${state.tourniquet ? 1 : 0},${state.monitorQuality},${dualScreenBridge.isOpen ? 1 : 0},${tvCastBridge?.hasConnectedTvs ? 1 : 0}|` +
    `${canvas3d.clientWidth}x${canvas3d.clientHeight}`
  );
}

function tick(now) {
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;

  // Smooth exponential damping on fast GPUs; direct zero-lag snap on slow/software GPUs!
  const isSlowGpu = viewport3d.isSoftwareGpu || emaGpuFrameMs > 45;
  const kMove = isSlowGpu ? 1.0 : 1 - Math.exp(-24 * dt);
  let moved = false;
  for (const key of ["slideX", "slideY", "tilt", "rock", "compress"]) {
    const diff = state.targetMoves[key] - state.moves[key];
    if (Math.abs(diff) > 0.004) {
      state.moves[key] = kMove >= 1 ? state.targetMoves[key] : state.moves[key] + diff * kMove;
      moved = true;
    } else if (diff !== 0) {
      state.moves[key] = state.targetMoves[key];
    }
  }
  let rotDiff = state.targetMoves.rotate - state.moves.rotate;
  while (rotDiff > 180) rotDiff -= 360;
  while (rotDiff < -180) rotDiff += 360;
  if (Math.abs(rotDiff) > 0.01) {
    state.moves.rotate = kMove >= 1 ? state.targetMoves.rotate : lerpAngleDeg(state.moves.rotate, state.targetMoves.rotate, kMove);
    moved = true;
  } else if (rotDiff !== 0) {
    state.moves.rotate = state.targetMoves.rotate;
  }

  // Smooth glide when switching between the Cardiac Windows (PLAX -> PSAX -> A4C -> A5C -> Subx)
  let gliding = false;
  if (currentHeartBasePose !== targetHeartBasePose) {
    const kPose = isSlowGpu ? 0.55 : 1 - Math.exp(-8.5 * dt);
    const dOrig = Math.hypot(
      targetHeartBasePose.origin[0] - currentHeartBasePose.origin[0],
      targetHeartBasePose.origin[1] - currentHeartBasePose.origin[1],
      targetHeartBasePose.origin[2] - currentHeartBasePose.origin[2]
    );
    const dMark = Math.hypot(
      targetHeartBasePose.markDir[0] - currentHeartBasePose.markDir[0],
      targetHeartBasePose.markDir[1] - currentHeartBasePose.markDir[1],
      targetHeartBasePose.markDir[2] - currentHeartBasePose.markDir[2]
    );
    if (dOrig > 0.01 || dMark > 0.004) {
      currentHeartBasePose = lerpPose(currentHeartBasePose, targetHeartBasePose, kPose);
      gliding = true;
    } else {
      currentHeartBasePose = targetHeartBasePose;
    }
  }

  // Smooth camera glide when clicking an Acoustic Window preset
  if (targetCamera) {
    stopCamInertia();
    const kCam = isSlowGpu ? 0.55 : 1 - Math.exp(-7.0 * dt);
    state.camera.yaw += (targetCamera.yaw - state.camera.yaw) * kCam;
    state.camera.pitch += (targetCamera.pitch - state.camera.pitch) * kCam;
    state.camera.distance += (targetCamera.distance - state.camera.distance) * kCam;
    state.camera.target[0] += (targetCamera.target[0] - state.camera.target[0]) * kCam;
    state.camera.target[1] += (targetCamera.target[1] - state.camera.target[1]) * kCam;
    state.camera.target[2] += (targetCamera.target[2] - state.camera.target[2]) * kCam;
    const rem =
      Math.abs(targetCamera.yaw - state.camera.yaw) +
      Math.abs(targetCamera.pitch - state.camera.pitch) +
      Math.abs(targetCamera.distance - state.camera.distance) * 0.05;
    if (rem < 0.005) targetCamera = null;
    else gliding = true;
  }

  // Smooth native-like Orbit / Pan release inertia (exponential friction decay)
  let inertiaActive = false;
  if (activePointers.size === 0 && !heldVirtualKey && !targetCamera) {
    const decay = Math.exp(-9.5 * dt);
    if (Math.abs(camInertia.yaw) > 0.012 || Math.abs(camInertia.pitch) > 0.012) {
      state.camera.yaw += camInertia.yaw * dt;
      state.camera.pitch = clampNum(state.camera.pitch + camInertia.pitch * dt, -1.48, 1.48);
      camInertia.yaw *= decay;
      camInertia.pitch *= decay;
      inertiaActive = true;
      gliding = true;
    } else {
      camInertia.yaw = 0;
      camInertia.pitch = 0;
    }
    if (Math.abs(camInertia.panX) > 4 || Math.abs(camInertia.panY) > 4) {
      viewport3d.panCamera(state.camera, camInertia.panX * dt, camInertia.panY * dt);
      camInertia.panX *= decay;
      camInertia.panY *= decay;
      inertiaActive = true;
      gliding = true;
    } else {
      camInertia.panX = 0;
      camInertia.panY = 0;
    }
  }

  // Live animated movement demos
  if (state.activeDemo) {
    state.demoTime += dt;
    const t = state.demoTime;
    if (state.activeDemo === "slide") {
      state.moves.slideX = state.targetMoves.slideX = Math.sin(t * 1.4) * 2.4;
      state.moves.slideY = state.targetMoves.slideY = Math.cos(t * 0.9) * 1.2;
    } else if (state.activeDemo === "rotate") {
      state.moves.rotate = state.targetMoves.rotate = ((t * 45) % 180) - 90;
    } else if (state.activeDemo === "tilt") {
      state.moves.tilt = state.targetMoves.tilt = Math.sin(t * 1.5) * 28;
    } else if (state.activeDemo === "rock") {
      state.moves.rock = state.targetMoves.rock = Math.sin(t * 1.5) * 24;
    } else if (state.activeDemo === "compress") {
      state.moves.compress = state.targetMoves.compress = (0.5 - 0.5 * Math.cos(t * 1.7)) * 100;
    }
    state.uiDirty = true;
  }

  // Batched DOM UI sync (max once per animation frame instead of thrashing DOM inside pointermove!)
  if (state.uiDirty || moved) {
    state.uiDirty = false;
    syncUiFromState();
  }

  // 3-Tier Decoupled Real-Time Scheduler:
  // - Immediate 60 FPS full 3D+2D whenever the user interacts (drag, orbit, slider, window switch)
  // - Tier A (~50 FPS, <0.4ms CPU): Spectral PW/CW Doppler + ECG fast overlay (razor-smooth continuous waveforms!)
  // - Tier B (~20 FPS hardware / ~10 FPS software): 2D B-mode + Color Doppler heartbeat (skips 330k-tri WebGL redraw!)
  // - Tier C (~12 FPS hardware / ~3 FPS software): Passive 3D WebGL heart & thorax beat (never saturates GPU/tablets!)
  const sig = computeSceneSignature();
  const sceneChanged = sig !== lastSceneSig || moved || gliding || pendingHdRefine2d || Boolean(state.activeDemo);
  const canPulse =
    state.playPulse &&
    !state.isFrozen &&
    activePointers.size === 0 &&
    !inertiaActive;

  const isHeart = state.anatomyPack === "heart";
  const isSoft = viewport3d.isSoftwareGpu;
  const min2dPulseMs = isSoft
    ? (isHeart ? 110 : 80)
    : Math.max(46, Math.min(120, emaGpuFrameMs * 1.4));
  const min3dPulseMs = isSoft
    ? (isHeart ? 340 : 200)
    : Math.max(isHeart ? 85 : 55, Math.min(200, emaGpuFrameMs * 2.2));

  const wants2dPulse = canPulse && (now - lastPulseRenderTs >= min2dPulseMs);
  const wants3dPulse = canPulse && (now - last3dPulseTs >= min3dPulseMs);
  const advancePhase = () => {
    const prevTs = lastPhaseAdvanceTs || lastPulseRenderTs || now;
    const pulseDt = Math.min(0.25, Math.max(0, (now - prevTs) / 1000));
    lastPhaseAdvanceTs = now;
    if (pulseDt > 0) {
      state.cyclePhase = (state.cyclePhase + pulseDt * (state.bpm / 60)) % 1;
      if (state.playResp) {
        state.respPhase = (state.respPhase + pulseDt * (state.respRate / 60)) % 1;
      }
    }
  };

  if (sceneChanged || wants2dPulse || wants3dPulse) {
    const isPulseOnly = !sceneChanged;
    if (wants2dPulse || wants3dPulse) {
      advancePhase();
      if (wants2dPulse) lastPulseRenderTs = now;
      if (wants3dPulse || sceneChanged) last3dPulseTs = now;
      lastSpectralFastTs = now;
    } else if (sceneChanged) {
      last3dPulseTs = now;
    }
    const skip3D = isPulseOnly && !wants3dPulse && !floatingMonitor.isCollapsed();
    lastSceneSig = sig;
    const tRender0 = performance.now();
    renderOnce(false, wants2dPulse || wants3dPulse, skip3D);
    const renderCostMs = Math.min(400, Math.max(1, performance.now() - tRender0));
    emaGpuFrameMs = emaGpuFrameMs * 0.80 + renderCostMs * 0.20;
  } else if (
    canPulse &&
    monitorConsole?.settings?.pwActive &&
    !floatingMonitor.isCollapsed() &&
    now - lastSpectralFastTs >= 20
  ) {
    // Tier A: Ultra-fast 50 FPS Spectral PW/CW + ECG sweep (<0.4ms CPU, zero WebGL, zero B-mode re-slice!)
    advancePhase();
    lastSpectralFastTs = now;
    const kinFast = evaluateCardiacCycle(state.cyclePhase, state.bpm);
    const pulseFast = Math.max(0, Math.min(1, (kinFast.pAoMmHg - 80) / 42));
    monitor2d.engine.stepSpectralOverlayOnly(state.cyclePhase, pulseFast, state.bpm || 72);
  }
  a5cCoachController?.updateLive();

  requestAnimationFrame(tick);
}

// =============================================================================
// BOOT
// =============================================================================
loadUserPrefs();
isBooted = true;
// On tablets / compact viewports (<= 1080px), start with sidebar drawer closed so 3D + Monitor + Virtual Keys have 100% space
let lastWasDrawerMode = window.innerWidth <= 1080;
let lastWasNarrow = window.innerWidth <= 900;
if (lastWasDrawerMode) {
  setSidebarHidden(true);
}
window.addEventListener("resize", () => {
  const isDrawerMode = window.innerWidth <= 1080;
  if (isDrawerMode !== lastWasDrawerMode) {
    lastWasDrawerMode = isDrawerMode;
    setSidebarHidden(isDrawerMode);
  }
  const isNarrow = window.innerWidth <= 900;
  if (isNarrow !== lastWasNarrow) {
    lastWasNarrow = isNarrow;
    requestAnimationFrame(() => centerCameraView());
  }
});

applyLabPreset("orientation");
lastSceneSig = computeSceneSignature();
lastPulseRenderTs = performance.now();
renderOnce(true);
Promise.all([loadAcousticWindows(), loadNihHeartAtlas(), loadRealThoraxAtlas()]).then(() => {
  if (state.anatomyPack === "heart" && cardiacWindowPoses.has(state.activeWindowId)) {
    currentHeartBasePose = cardiacWindowPoses.get(state.activeWindowId);
    targetHeartBasePose = currentHeartBasePose;
  }
  lastSceneSig = "";
  renderOnce(true);
});
requestAnimationFrame(tick);

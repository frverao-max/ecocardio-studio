/**
 * Eco Corazón · Level 1 Ultrasound & Probe Movement Trainer
 * Orchestrates:
 * - 3 Independent Layers (Surface, Structures, Probe & Beam)
 * - English Probe Movements (Slide, Rotate, Tilt, Rock, Compress) + Individual Axis Locks + Live Demos
 * - Real NIH HRA v1.3 18-mesh cardiac atlas + Anatomical Pericardium + Bilobar Liver + Compressible Vessels
 * - Real-time Floating Ultrasound Monitor (Draggable, Collapsible, Resizable, Marker L/R, Gain, Depth, Freeze)
 * - Live Educational Hover Tooltips over UI controls, 3D parts (including Notch), and 2D ultrasound structures
 */

import { decodeAtlasGzip, computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs";
import { evaluateCardiacCycle } from "../lib/cardiac-cycle.mjs";
import { createPose, applyProbeControls } from "../lib/probe-geometry.mjs";
import {
  PROBE_SPECS,
  buildThoraxSurfaceStructures,
  buildNeckSoftSurfaceStructures,
  buildFlatPhantomSurfaceStructures,
  buildSuperficialVesselsStructures,
  buildPericardiumAndLiverStructures,
  buildProbeModel,
  transformLocalToWorldMesh,
  applyCompressionAndPulse,
} from "./mesh-builders.js";
import { Viewport3D } from "./webgl3d.js";
import { UltrasoundMonitor2D } from "./ultrasound2d.js";
import { initFloatingMonitor } from "./monitor-window.js";
import { AxisGizmo } from "./axis-gizmo.js";
import { TOOLTIPS, lookupStructureTooltip } from "./tooltip-catalog.js";

const $ = (id) => document.getElementById(id);

// =============================================================================
// APPLICATION STATE
// =============================================================================
const state = {
  activeLab: "orientation", // orientation | compression | thorax
  isolatedLayer: "all", // all | l1 | l2 | l3

  // Visual Style & Finish (Anime Cel / Atlas Papel / Studio Soft)
  visualStyle: "anime", // anime | paper | soft
  showInk: true,

  // Layer 1: Surface
  showSurface: true,
  surfaceType: "phantom", // phantom | neck | thorax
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
  anatomyPack: "vessels", // vessels | heart
  structLocked: true,
  structTransform: { rx: 0, ry: 0, rz: 0, tx: 0, ty: 0 },
  showIjv: true,
  showCca: true,
  showTrachea: true,
  showHeartNih: true,
  showPericardium: true,
  showLiver: true,
  playPulse: true,
  bpm: 72,
  cyclePhase: 0.18,

  // Layer 3: Probe & Movements (English names)
  showProbe: true,
  showBeam: true,
  showNotchPin: true,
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

  // Ultrasound Monitor
  markerSide: "left", // left | right
  gain: 1.0,
  depthCm: 6.5,
  isFrozen: false,
  showLabels2D: true,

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
  neck: buildNeckSoftSurfaceStructures(),
  thorax: buildThoraxSurfaceStructures(),
};

const vesselStructures = buildSuperficialVesselsStructures();
const extraHeartStructures = buildPericardiumAndLiverStructures();
let nihHeartStructures = [];
let nihKinematicsData = null;

const probeModels = {
  linear: buildProbeModel("linear"),
  phased: buildProbeModel("phased"),
  curvilinear: buildProbeModel("curvilinear"),
};

// Base probe poses anchored cleanly to each anatomy/surface configuration
function getBaseProbePose() {
  if (state.anatomyPack === "heart" || state.surfaceType === "thorax") {
    // Left parasternal 3rd-4th intercostal space calibrated directly to the real AngioTAC ribs/sternum!
    // Origin sits on the anterior thoracic wall right in the 3rd-4th ICS (X ~ +2.8, Y ~ +1.35, Z ~ +8.95 cm)
    return createPose([2.8, 1.35, 8.95], [0.95, -0.55, 0.25], [-0.54, 0.78, -0.26]);
  }
  // Vascular / Phantom top-down transverse short-axis pose:
  // Origin right on top of skin pad (Z = 5.58 cm), beam straight down (-Z),
  // Notch (+markDir) pointing toward patient RIGHT (-X) by default so IJV (+X, lateral) appears on the opposite side of Notch!
  return createPose([0.35, 0.0, 5.58], [0.35, 0.0, 0.0], [-1, 0, 0]);
}

function getActiveProbePose() {
  const base = getBaseProbePose();
  const indentCm = (state.moves.compress / 100) * 1.05;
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

    // Replace parametric sternum & ribs in Layer 1 Thorax with real AngioTAC meshes + add Costal Cartilages
    const skinEntry = surfaceSets.thorax.find((s) => s.id === "skin");
    const nextThorax = [];
    if (skinEntry) nextThorax.push(skinEntry);

    if (byId.has("sternum")) {
      const m = byId.get("sternum");
      nextThorax.push({
        id: "sternum",
        name: "Esternón (AngioTAC real)",
        shortLabel: "Sternum",
        layer: "surface",
        color3D: [0.95, 0.90, 0.79],
        opacity3D: 0.96,
        echogenicity: 0.98,
        acousticImpedance: 0.99,
        acousticShadow: true,
        compressible: false,
        outlineScale: 0.85,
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
        color3D: [0.64, 0.81, 0.84],
        opacity3D: 0.94,
        echogenicity: 0.72,
        acousticImpedance: 0.68,
        acousticShadow: false,
        compressible: false,
        outlineScale: 0.75,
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
        color3D: [0.93, 0.87, 0.75],
        opacity3D: 0.96,
        echogenicity: 0.97,
        acousticImpedance: 0.98,
        acousticShadow: true,
        compressible: false,
        outlineScale: 0.85,
        restPositions: new Float32Array(m.positions),
        mesh: m,
      });
    }
    if (nextThorax.length >= 3) {
      surfaceSets.thorax = nextThorax;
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
          outlineScale: m.id === "coronaries" || m.id === "cardiac_veins" ? 0.45 : 0.85,
          restPositions: new Float32Array(m.positions),
          workPositions: new Float32Array(m.positions),
          mesh: m,
        };
      });

    // Precompute longitudinal axis parameters for realistic cardiac contraction
    const lv = nihHeartStructures.find((s) => s.id === "lv");
    const rv = nihHeartStructures.find((s) => s.id === "rv");
    const la = nihHeartStructures.find((s) => s.id === "la");
    const ra = nihHeartStructures.find((s) => s.id === "ra");
    const mitral = nihHeartStructures.find((s) => s.id === "mitral");
    const aoValve = nihHeartStructures.find((s) => s.id === "aortic_valve");

    const baseCenter = mitral && aoValve
      ? [
          (mitral.mesh.bounds.center[0] + aoValve.mesh.bounds.center[0]) * 0.5,
          (mitral.mesh.bounds.center[1] + aoValve.mesh.bounds.center[1]) * 0.5,
          (mitral.mesh.bounds.center[2] + aoValve.mesh.bounds.center[2]) * 0.5,
        ]
      : [-0.02, 1.21, -1.58];
    const apex = [5.81, -4.24, 4.53];
    const dx = apex[0] - baseCenter[0], dy = apex[1] - baseCenter[1], dz = apex[2] - baseCenter[2];
    const axisLen = Math.max(4, Math.hypot(dx, dy, dz));
    const longAxis = [dx / axisLen, dy / axisLen, dz / axisLen];

    nihKinematicsData = {
      baseCenter,
      longAxis,
      axisLen,
      lvCenter: lv ? [...lv.mesh.bounds.center] : [2.77, -1.17, 0.55],
      rvCenter: rv ? [...rv.mesh.bounds.center] : [0.26, -0.39, 2.15],
      laCenter: la ? [...la.mesh.bounds.center] : [-1.06, 1.63, -2.76],
      raCenter: ra ? [...ra.mesh.bounds.center] : [-3.24, 0.48, -0.17],
    };

    for (const s of nihHeartStructures) {
      const n = s.restPositions.length / 3;
      const tApex = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        const proj =
          (s.restPositions[k] - baseCenter[0]) * longAxis[0] +
          (s.restPositions[k + 1] - baseCenter[1]) * longAxis[1] +
          (s.restPositions[k + 2] - baseCenter[2]) * longAxis[2];
        tApex[i] = Math.max(-0.5, Math.min(1.15, proj / axisLen));
      }
      s.tApex = tApex;
    }
  } catch (err) {
    console.error("Error loading NIH atlas:", err);
  }
}

function updateNihHeartKinematics(kin) {
  if (!nihKinematicsData || !nihHeartStructures.length) return;
  const { longAxis, lvCenter, rvCenter, laCenter, raCenter } = nihKinematicsData;
  const [ax, ay, az] = longAxis;
  const sys = kin.ventSystole;
  const desc = kin.annularDescent;
  const kick = kin.atrialKick;
  const res = kin.atrialReservoir;

  for (const s of nihHeartStructures) {
    const id = s.id;
    const rest = s.restPositions;
    const out = s.workPositions;
    const n = rest.length / 3;

    if (id === "lv" || id === "rv" || id === "septum" || id === "papillary" || id === "coronaries") {
      const isRv = id === "rv";
      const radAmp = (isRv ? 0.14 : 0.17) * sys;
      const descAmp = (isRv ? 1.25 : 0.88) * desc;
      const c = isRv ? rvCenter : lvCenter;
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        const px = rest[k], py = rest[k + 1], pz = rest[k + 2];
        const t = Math.max(0, Math.min(1, s.tApex[i]));
        const e = descAmp * (1 - t);
        const w = Math.sin(Math.min(1, t * 0.92 + 0.06) * Math.PI);
        const proj = (px - c[0]) * ax + (py - c[1]) * ay + (pz - c[2]) * az;
        const bx = c[0] + ax * proj, by = c[1] + ay * proj, bz = c[2] + az * proj;
        const radialScale = 1 - radAmp * w;
        out[k] = bx + (px - bx) * radialScale + ax * e;
        out[k + 1] = by + (py - by) * radialScale + ay * e;
        out[k + 2] = bz + (pz - bz) * radialScale + az * e;
      }
      s.mesh.positions = out;
      s.mesh.bounds = computeBounds(out);
    } else if (id === "la" || id === "ra") {
      const c = id === "ra" ? raCenter : laCenter;
      const scale = 0.94 + 0.12 * res - 0.15 * kick;
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        out[k] = c[0] + (rest[k] - c[0]) * scale;
        out[k + 1] = c[1] + (rest[k + 1] - c[1]) * scale;
        out[k + 2] = c[2] + (rest[k + 2] - c[2]) * scale;
      }
      s.mesh.positions = out;
      s.mesh.bounds = computeBounds(out);
    }
  }
}

// =============================================================================
// EDUCATIONAL HOVER TOOLTIP ENGINE
// =============================================================================
const tooltipEl = $("edu-tooltip");
const ttTermEl = $("tt-term");
const ttBadgeEl = $("tt-badge");
const ttSummaryEl = $("tt-summary");
const ttScreenEl = $("tt-screen");
const hoverReadoutEl = $("hover-readout");

let activeTooltipKey = null;

function showTooltip(keyOrObj, clientX, clientY) {
  const data = typeof keyOrObj === "string" ? TOOLTIPS[keyOrObj] : keyOrObj;
  if (!data) {
    hideTooltip();
    return;
  }
  ttTermEl.textContent = data.term;
  ttBadgeEl.textContent = data.badge || "";
  ttSummaryEl.textContent = data.summary;
  ttScreenEl.textContent = data.screenEffect ? `En el monitor: ${data.screenEffect}` : "";
  ttScreenEl.style.display = data.screenEffect ? "block" : "none";

  tooltipEl.classList.add("is-visible");
  const pad = 14;
  const rect = tooltipEl.getBoundingClientRect();
  let x = clientX + 16;
  let y = clientY + 16;
  if (x + rect.width > window.innerWidth - pad) x = Math.max(pad, clientX - rect.width - 16);
  if (y + rect.height > window.innerHeight - pad) y = Math.max(pad, clientY - rect.height - 16);
  tooltipEl.style.left = `${x}px`;
  tooltipEl.style.top = `${y}px`;
}

function hideTooltip() {
  activeTooltipKey = null;
  tooltipEl.classList.remove("is-visible");
}

// Bind declarative UI hover tooltips
document.addEventListener("pointermove", (e) => {
  const canvas3d = $("canvas-3d");
  const canvas2d = $("canvas-2d");
  if (e.target === canvas3d || e.target === canvas2d) return;

  const target = e.target.closest("[data-tooltip]");
  if (target) {
    const key = target.getAttribute("data-tooltip");
    activeTooltipKey = key;
    showTooltip(key, e.clientX, e.clientY);
  } else if (activeTooltipKey) {
    hideTooltip();
  }
});

// =============================================================================
// RENDERERS & FLOATING MONITOR INIT
// =============================================================================
const canvas3d = $("canvas-3d");
const canvas2d = $("canvas-2d");
const viewport3d = new Viewport3D(canvas3d);
const monitor2d = new UltrasoundMonitor2D(canvas2d);
let isBooted = false;

initFloatingMonitor({
  windowEl: $("monitor-window"),
  headerEl: $("monitor-header"),
  resizeHandleEl: $("monitor-resize"),
  collapseBtn: $("btn-monitor-collapse"),
  sizeBtns: document.querySelectorAll(".monitor-size-btn"),
  onResize: () => { if (isBooted) renderOnce(true); },
});

const axisGizmo = new AxisGizmo($("axis-gizmo"), (axis) => {
  state.camera.yaw = axis.yaw;
  state.camera.pitch = axis.pitch;
});

// =============================================================================
// 3D GESTURE ENGINE (TOUCH + MOUSE + KEYBOARD Q/W/E/R/T/H/Y + BLENDER G/R/S/C)
// =============================================================================
const GESTURE_META = {
  slide: { key: "Q", label: "Slide", hint: "Drag ↔ / ↕ to slide probe on surface" },
  rotate: { key: "W", label: "Rotate", hint: "Drag ↔ to rotate axial angle" },
  tilt: { key: "E", label: "Tilt", hint: "Drag ↕ or ↔ to fan beam out-of-plane" },
  rock: { key: "R", label: "Rock", hint: "Drag ↔ to heel-toe rock in-plane" },
  compress: { key: "T", label: "Compress", hint: "Drag ↓ to apply compression (↑ to release)" },
  pan: { key: "H", label: "✋ Hand / Pan", hint: "Drag ↑ ↓ ← → to move the entire 3D view" },
  orbit: { key: "Y", label: "Orbit 3D", hint: "Drag finger/mouse to rotate 3D camera" },
};

function wrapDeg360(deg) {
  let v = ((deg + 180) % 360 + 360) % 360 - 180;
  return Math.round(v);
}

function updateGestureHud() {
  const hud = $("gesture-hud");
  const keyEl = $("gesture-hud-key");
  const textEl = $("gesture-hud-text");
  const probeDock = $("touch-dock-probe");
  const surfDock = $("touch-dock-surface");

  const isPanActive = state.surfaceLocked
    ? state.gestureMode === "pan"
    : state.surfaceEditTool === "pan";
  const isOrbitActive = state.surfaceLocked
    ? state.gestureMode === "orbit"
    : state.surfaceEditTool === "orbit";

  $("nav-pan").classList.toggle("is-active", isPanActive);
  $("nav-orbit").classList.toggle("is-active", isOrbitActive);
  canvas3d.classList.toggle("is-pan-mode", isPanActive);

  // When Layer 1 Surface is unlocked (Blender Surface Edit Mode), switch dock & HUD seamlessly
  if (!state.surfaceLocked) {
    probeDock.style.display = "none";
    surfDock.style.display = "flex";
    const t = state.surfaceEditTool;
    const ax = state.surfaceAxis.toUpperCase();
    const tf = state.surfaceTransform;
    if (t === "grab") {
      keyEl.textContent = "G";
      textEl.textContent = `Surface MOVE [${ax}] (${tf.tx.toFixed(1)}, ${tf.ty.toFixed(1)}, ${tf.tz.toFixed(1)} cm) · Drag ↔/↕`;
    } else if (t === "rotate") {
      keyEl.textContent = "R";
      textEl.textContent = `Surface ROTATE 360° [${ax}] (${tf.rx}°, ${tf.ry}°, ${tf.rz}°) · Drag to spin`;
    } else if (t === "scale") {
      keyEl.textContent = "S";
      textEl.textContent = `Surface SCALE (${tf.scale.toFixed(2)}×) · Drag →/↑ Enlarge · ←/↓ Shrink`;
    } else if (t === "pan") {
      keyEl.textContent = "H";
      textEl.textContent = `✋ Hand / Pan · Drag ↑ ↓ ← → to move viewport`;
    } else {
      keyEl.textContent = "Y";
      textEl.textContent = `Orbit 3D Camera · Tap G/R/S to edit Surface`;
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
    }
    return;
  }

  probeDock.style.display = "flex";
  surfDock.style.display = "none";

  const mode = state.gestureMode;
  const meta = GESTURE_META[mode] || GESTURE_META.orbit;
  keyEl.textContent = meta.key;

  let valuePart = "";
  if (mode === "slide") valuePart = ` (${state.moves.slideX.toFixed(1)}, ${state.moves.slideY.toFixed(1)} cm)`;
  else if (mode === "rotate") valuePart = ` (${state.moves.rotate.toFixed(1)}°)`;
  else if (mode === "tilt") valuePart = ` (${state.moves.tilt.toFixed(1)}°)`;
  else if (mode === "rock") valuePart = ` (${state.moves.rock.toFixed(1)}°)`;
  else if (mode === "compress") valuePart = ` (${Math.round(state.moves.compress)}%)`;

  const locked = mode !== "orbit" && mode !== "pan" && (state.probeFixed || state.locks[mode]);
  textEl.textContent = state.probeFixed && mode !== "orbit" && mode !== "pan"
    ? `Probe FIXED · Drag orbits 360° safely (click Fixed to unlock)`
    : locked
      ? `${meta.label} is FIXED · click Fixed in sidebar to adjust`
      : `${meta.label}${valuePart} · ${meta.hint}`;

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
  state.surfaceTransform.tx = 0;
  state.surfaceTransform.ty = 0;
  state.surfaceTransform.tz = 0;
  syncUiFromState();
}

function centerCameraView() {
  const tf = state.surfaceTransform;
  if (state.anatomyPack === "heart") {
    state.camera.target = [0.5 + tf.tx, -0.5 + tf.ty, 1.5 + tf.tz];
    state.camera.distance = 28.0;
  } else {
    state.camera.target = [0.2 + tf.tx, 0 + tf.ty, 2.2 + tf.tz];
    state.camera.distance = 20.0;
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
  state.camera.distance = clampNum(state.camera.distance - 2.4, 8.0, 48);
});
$("nav-zoom-out").addEventListener("click", () => {
  state.camera.distance = clampNum(state.camera.distance + 2.4, 8.0, 48);
});
$("nav-center-cam").addEventListener("click", centerCameraView);

// On-screen Probe touch buttons (Q/W/E/R/T/H/Y)
for (const btn of document.querySelectorAll("#touch-dock-probe .touch-key-btn")) {
  btn.addEventListener("click", () => {
    setGestureMode(btn.dataset.gesture);
  });
}

// On-screen Surface Blender touch buttons (G/R/S/C/H/Y/Fix)
for (const btn of document.querySelectorAll("#touch-dock-surface [data-stool]")) {
  btn.addEventListener("click", () => setSurfaceEditTool(btn.dataset.stool));
}
$("sdock-center").addEventListener("click", centerSurface);
$("sdock-fix").addEventListener("click", fixSurfaceAndReturn);

// Sidebar collapse toggle for touchscreens / tablets
$("btn-toggle-sidebar").addEventListener("click", () => {
  const ws = document.querySelector(".workspace");
  const hidden = ws.classList.toggle("is-sidebar-hidden");
  $("btn-toggle-sidebar").classList.toggle("is-active", hidden);
  $("btn-toggle-sidebar").textContent = hidden ? "Show Panel" : "Panel";
  setTimeout(() => renderOnce(true), 20);
});

// Keyboard shortcuts:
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

// Multi-touch aware Pointer Events on 3D canvas (plus Shift+drag / Right-click Hand Pan!)
const activePointers = new Map();
let pinchStartDist = 0;
let pinchStartCamDist = 20;
let dragButton = 0;

const clampNum = (v, min, max) => Math.max(min, Math.min(max, v));

canvas3d.addEventListener("contextmenu", (e) => e.preventDefault());

canvas3d.addEventListener("pointerdown", (e) => {
  dragButton = e.button;
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  canvas3d.setPointerCapture(e.pointerId);
  hideTooltip();

  if (activePointers.size === 2) {
    const pts = [...activePointers.values()];
    pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
    pinchStartCamDist = state.camera.distance;
  }
});

canvas3d.addEventListener("pointermove", (e) => {
  if (activePointers.has(e.pointerId)) {
    const prev = activePointers.get(e.pointerId);
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Two-finger touch pinch-to-zoom + 2-finger pan
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      const curDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const ratio = pinchStartDist / curDist;
      state.camera.distance = clampNum(pinchStartCamDist * ratio, 8.0, 48);
      return;
    }

    // Blender Hand / Pan: active via H / ✋ button, Shift+drag, or Right/Middle mouse button
    const wantsPan =
      e.shiftKey ||
      dragButton === 1 ||
      dragButton === 2 ||
      (state.surfaceLocked ? state.gestureMode === "pan" : state.surfaceEditTool === "pan");

    if (wantsPan) {
      viewport3d.panCamera(state.camera, dx, dy);
      hideTooltip();
      return;
    }

    // BLENDER SURFACE EDIT MODE (when Layer 1 Surface is unlocked)
    if (!state.surfaceLocked && state.surfaceEditTool !== "orbit") {
      const tf = state.surfaceTransform;
      const ax = state.surfaceAxis;
      if (state.surfaceEditTool === "grab") {
        if (ax === "x") tf.tx = clampNum(tf.tx + dx * 0.035, -10, 10);
        else if (ax === "y") tf.ty = clampNum(tf.ty - dy * 0.035, -10, 10);
        else if (ax === "z") tf.tz = clampNum(tf.tz + (dx - dy) * 0.03, -10, 10);
        else {
          tf.tx = clampNum(tf.tx + dx * 0.035, -10, 10);
          tf.ty = clampNum(tf.ty - dy * 0.035, -10, 10);
        }
      } else if (state.surfaceEditTool === "rotate") {
        if (ax === "x") tf.rx = wrapDeg360(tf.rx + (dy + dx) * 0.7);
        else if (ax === "y") tf.ry = wrapDeg360(tf.ry + dx * 0.75);
        else if (ax === "z") tf.rz = wrapDeg360(tf.rz - dx * 0.75);
        else {
          tf.ry = wrapDeg360(tf.ry + dx * 0.7);
          tf.rx = wrapDeg360(tf.rx + dy * 0.7);
        }
      } else if (state.surfaceEditTool === "scale") {
        tf.scale = Number(clampNum(tf.scale + (dx - dy) * 0.005, 0.3, 2.5).toFixed(2));
      }
      syncUiFromState();
      hideTooltip();
      return;
    }

    // Single-finger / mouse drag applies active gestureMode directly (if Probe is Fixed, drag safely orbits 360°)
    const mode = state.gestureMode;
    if (mode === "orbit" || state.probeFixed || (!state.surfaceLocked && state.surfaceEditTool === "orbit")) {
      state.camera.yaw -= dx * 0.008;
      state.camera.pitch = clampNum(state.camera.pitch + dy * 0.008, -1.48, 1.48);
    } else if (!state.locks[mode]) {
      state.activeDemo = null;
      if (mode === "slide") {
        state.moves.slideX = clampNum(state.moves.slideX + dx * 0.022, -4.5, 4.5);
        state.moves.slideY = clampNum(state.moves.slideY - dy * 0.022, -4.5, 4.5);
      } else if (mode === "rotate") {
        let next = state.moves.rotate + dx * 0.55;
        if (next > 180) next -= 360;
        if (next < -180) next += 360;
        state.moves.rotate = Math.round(next * 2) / 2;
      } else if (mode === "tilt") {
        state.moves.tilt = Math.round(clampNum(state.moves.tilt + (dy * 0.3 + dx * 0.12), -45, 45) * 2) / 2;
      } else if (mode === "rock") {
        state.moves.rock = Math.round(clampNum(state.moves.rock + dx * 0.3, -35, 35) * 2) / 2;
      } else if (mode === "compress") {
        state.moves.compress = clampNum(state.moves.compress + dy * 0.55, 0, 100);
      }
      syncUiFromState();
      updateGestureHud();
    }
    hideTooltip();
    return;
  }

  // Hover 3D ray-picking (mouse pointer without button held)
  if (e.pointerType === "touch") return;
  const rect = canvas3d.getBoundingClientRect();
  const hit = viewport3d.pickAtCss(e.clientX - rect.left, e.clientY - rect.top);
  if (hit) {
    state.hoveredId = hit.pickId;
    const tt = hit.tooltipKey ? TOOLTIPS[hit.tooltipKey] : lookupStructureTooltip(hit.pickId);
    if (tt) {
      hoverReadoutEl.textContent = `3D Hover: ${tt.term}`;
      showTooltip(tt, e.clientX, e.clientY);
    }
  } else {
    state.hoveredId = null;
    hoverReadoutEl.textContent = "Keys Q/W/E/R/T/Y or tap buttons · Drag on 3D view";
    hideTooltip();
  }
});

const releasePointer = (e) => {
  activePointers.delete(e.pointerId);
};
canvas3d.addEventListener("pointerup", releasePointer);
canvas3d.addEventListener("pointercancel", releasePointer);
canvas3d.addEventListener("pointerleave", () => {
  state.hoveredId = null;
  hideTooltip();
});

canvas3d.addEventListener("wheel", (e) => {
  e.preventDefault();
  state.camera.distance = clampNum(state.camera.distance + e.deltaY * 0.015, 9.5, 44);
}, { passive: false });

// 2D Monitor hover picking
canvas2d.addEventListener("pointermove", (e) => {
  const rect = canvas2d.getBoundingClientRect();
  const hitStruct = monitor2d.pickAtCss(e.clientX - rect.left, e.clientY - rect.top);
  if (hitStruct) {
    state.hoveredId = hitStruct.id;
    const tt = lookupStructureTooltip(hitStruct.id);
    if (tt) {
      hoverReadoutEl.textContent = `2D Monitor Hover: ${tt.term}`;
      showTooltip(tt, e.clientX, e.clientY);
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
  // Visual Style & Ink Outlines
  document.documentElement.dataset.theme = state.visualStyle;
  setActiveButtons(["style-anime", "style-paper", "style-soft"], `style-${state.visualStyle}`);
  $("btn-toggle-ink").classList.toggle("is-amber", state.showInk && state.visualStyle !== "soft");
  $("btn-toggle-ink").disabled = state.visualStyle === "soft";

  // Labs
  setActiveButtons(["lab-orientation", "lab-compression", "lab-thorax"], `lab-${state.activeLab}`);

  // 3-Layer Isolation bar & sidebar card highlights
  setActiveButtons(["iso-all", "iso-l1", "iso-l2", "iso-l3"], `iso-${state.isolatedLayer}`);
  $("btn-iso-l1").classList.toggle("is-active", state.isolatedLayer === "l1");
  $("btn-iso-l2").classList.toggle("is-active", state.isolatedLayer === "l2");
  $("btn-iso-l3").classList.toggle("is-active", state.isolatedLayer === "l3");
  $("card-layer-1").classList.toggle("is-isolated", state.isolatedLayer === "l1");
  $("card-layer-2").classList.toggle("is-isolated", state.isolatedLayer === "l2");
  $("card-layer-3").classList.toggle("is-isolated", state.isolatedLayer === "l3");

  // Probe type & Fix Probe / Save Fixed Pose
  setActiveButtons(["probe-linear", "probe-phased", "probe-curvilinear"], `probe-${state.probeType}`);
  $("chk-layer-probe").checked = state.showProbe;
  $("chk-show-beam").checked = state.showBeam;
  $("chk-notch-pin").checked = state.showNotchPin;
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
  $("surface-move-wrap").style.display = state.surfaceLocked ? "none" : "flex";
  $("thorax-toggles").style.display = state.surfaceType === "thorax" ? "flex" : "none";
  $("sl-surf-opacity").value = Math.round(state.surfaceOpacity * 100);
  $("val-surf-opacity").textContent = `${Math.round(state.surfaceOpacity * 100)}%`;
  $("sl-surf-rx").value = state.surfaceTransform.rx;
  $("val-surf-rx").textContent = `${state.surfaceTransform.rx}°`;
  $("sl-surf-ry").value = state.surfaceTransform.ry;
  $("val-surf-ry").textContent = `${state.surfaceTransform.ry}°`;
  $("sl-surf-rz").value = state.surfaceTransform.rz;
  $("val-surf-rz").textContent = `${state.surfaceTransform.rz}°`;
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
  $("btn-play-pulse").textContent = state.playPulse ? "Pause Pulse" : "Play Pulse";
  $("btn-play-pulse").classList.toggle("is-active", state.playPulse);
  $("val-bpm").textContent = state.bpm;

  // Monitor controls
  $("btn-marker-left").classList.toggle("is-amber", state.markerSide === "left");
  $("btn-marker-right").classList.toggle("is-amber", state.markerSide === "right");
  $("btn-freeze").classList.toggle("is-active", state.isFrozen);
  $("btn-freeze").textContent = state.isFrozen ? "Unfreeze" : "Freeze";
  $("monitor-live-dot").classList.toggle("is-frozen", state.isFrozen);
  $("sl-gain").value = Math.round(state.gain * 100);
  $("val-gain").textContent = `${Math.round(state.gain * 100)}%`;
  const spec = PROBE_SPECS[state.probeType];
  $("sl-depth").min = spec.minDepthCm;
  $("sl-depth").max = spec.maxDepthCm;
  $("sl-depth").value = state.depthCm;
  $("val-depth").textContent = `${state.depthCm.toFixed(1)} cm`;
  $("chk-labels-2d").checked = state.showLabels2D;
  updateGestureHud();
}

function applyLabPreset(labId) {
  state.activeLab = labId;
  state.isolatedLayer = "all";
  state.activeDemo = null;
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

  if (labId === "orientation") {
    state.surfaceType = "phantom";
    state.anatomyPack = "vessels";
    state.probeType = "linear";
    state.markerSide = "left";
    state.depthCm = 6.5;
    state.gain = 1.0;
    state.camera = { yaw: 0.36, pitch: 0.35, distance: 20.5, target: [0, 0, 2.2] };
    $("lab-status").innerHTML =
      "<strong>Lab 1 · Notch &amp; Orientation:</strong> Aísla cualquiera de las 3 capas arriba, usa <strong>Solo</strong> para afinar un movimiento en grados y pulsa <strong>Fix Probe</strong> al lograr la mejor imagen.";
  } else if (labId === "compression") {
    state.surfaceType = "neck";
    state.anatomyPack = "vessels";
    state.probeType = "linear";
    state.markerSide = "left";
    state.depthCm = 6.0;
    state.gain = 1.05;
    state.camera = { yaw: 0.28, pitch: 0.25, distance: 18.5, target: [0.3, 0, 2.4] };
    $("lab-status").innerHTML =
      "<strong>Lab 2 · Compression Test:</strong> Pulsa <strong>[T] Compress</strong> (o <strong>Solo</strong> en Compress) y arrastra ↓ para colapsar la <strong>IJV</strong> mientras la <strong>Carótida</strong> pulsa.";
  } else if (labId === "thorax") {
    state.surfaceType = "thorax";
    state.anatomyPack = "heart";
    state.probeType = "phased";
    state.markerSide = "right";
    state.depthCm = 17.0;
    state.gain = 1.05;
    state.camera = { yaw: 0.42, pitch: 0.16, distance: 37.0, target: [2.2, -1.5, 0.5] };
    $("lab-status").innerHTML =
      "<strong>Lab 3 · Thorax &amp; Rib Shadow:</strong> Aísla <strong>L1 / L2 / L3</strong> o afina <strong>Tilt / Rock</strong> grado a grado (−1°/+1°) entre costillas reales AngioTAC y fija tu mejor corte con <strong>Fix Probe</strong>.";
  }
  syncUiFromState();
}

// =============================================================================
// WIRE ALL CONTROLS
// =============================================================================
$("lab-orientation").addEventListener("click", () => applyLabPreset("orientation"));
$("lab-compression").addEventListener("click", () => applyLabPreset("compression"));
$("lab-thorax").addEventListener("click", () => applyLabPreset("thorax"));
$("btn-reset-all").addEventListener("click", () => applyLabPreset(state.activeLab));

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

// Probe type, Fix Probe, Save/Restore Fixed Pose
for (const type of ["linear", "phased", "curvilinear"]) {
  $(`probe-${type}`).addEventListener("click", () => {
    state.probeType = type;
    const spec = PROBE_SPECS[type];
    state.depthCm = spec.defaultDepthCm;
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
$("chk-notch-pin").addEventListener("change", (e) => { state.showNotchPin = e.target.checked; });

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
  state.moves = { ...state.savedProbePose };
  state.activeDemo = null;
  syncUiFromState();
});

$("btn-rotate-90").addEventListener("click", () => {
  if (state.probeFixed || state.locks.rotate) return;
  let next = state.moves.rotate + 90;
  if (next > 180) next -= 360;
  state.moves.rotate = next;
  syncUiFromState();
});

// Fine +/-1° degree stepper buttons
for (const btn of document.querySelectorAll(".deg-step-btn")) {
  btn.addEventListener("click", () => {
    const axis = btn.dataset.axis;
    const delta = Number(btn.dataset.delta);
    if (state.probeFixed || state.locks[axis]) return;
    state.activeDemo = null;
    if (axis === "rotate") {
      let next = state.moves.rotate + delta;
      if (next > 180) next -= 360;
      if (next < -180) next += 360;
      state.moves.rotate = Math.round(next * 2) / 2;
    } else if (axis === "tilt") {
      state.moves.tilt = clampNum(state.moves.tilt + delta, -45, 45);
    } else if (axis === "rock") {
      state.moves.rock = clampNum(state.moves.rock + delta, -35, 35);
    }
    syncUiFromState();
  });
}

// Movement sliders
$("sl-slide-x").addEventListener("input", (e) => { state.activeDemo = null; state.moves.slideX = Number(e.target.value); syncUiFromState(); });
$("sl-slide-y").addEventListener("input", (e) => { state.activeDemo = null; state.moves.slideY = Number(e.target.value); syncUiFromState(); });
$("sl-rotate").addEventListener("input", (e) => { state.activeDemo = null; state.moves.rotate = Number(e.target.value); syncUiFromState(); });
$("sl-tilt").addEventListener("input", (e) => { state.activeDemo = null; state.moves.tilt = Number(e.target.value); syncUiFromState(); });
$("sl-rock").addEventListener("input", (e) => { state.activeDemo = null; state.moves.rock = Number(e.target.value); syncUiFromState(); });
$("sl-compress").addEventListener("input", (e) => { state.activeDemo = null; state.moves.compress = Number(e.target.value); syncUiFromState(); });

for (const key of ["slide", "rotate", "tilt", "rock", "compress"]) {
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
  syncUiFromState();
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

// Visual Style Selector (Anime Cel / Atlas Papel / Studio Soft) & Ink Outlines
for (const styleId of ["anime", "paper", "soft"]) {
  $(`style-${styleId}`).addEventListener("click", () => {
    state.visualStyle = styleId;
    syncUiFromState();
  });
}
$("btn-toggle-ink").addEventListener("click", () => {
  state.showInk = !state.showInk;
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
  state.depthCm = 17.0;
  state.markerSide = "right";
  state.camera = { yaw: 0.45, pitch: 0.22, distance: 29.0, target: [0.5, -0.5, 1.5] };
  syncUiFromState();
});
$("chk-layer-structures").addEventListener("change", (e) => {
  state.showStructures = e.target.checked;
  state.isolatedLayer = "all";
  syncUiFromState();
});
$("btn-lock-struct").addEventListener("click", () => { state.structLocked = !state.structLocked; syncUiFromState(); });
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
$("chk-trachea").addEventListener("change", (e) => { state.showTrachea = e.target.checked; });
$("chk-heart-nih").addEventListener("change", (e) => { state.showHeartNih = e.target.checked; });
$("chk-pericardium").addEventListener("change", (e) => { state.showPericardium = e.target.checked; });
$("chk-liver").addEventListener("change", (e) => { state.showLiver = e.target.checked; });
$("btn-play-pulse").addEventListener("click", () => { state.playPulse = !state.playPulse; syncUiFromState(); });
$("sl-bpm").addEventListener("input", (e) => { state.bpm = Number(e.target.value); syncUiFromState(); });

// Monitor controls
$("btn-marker-left").addEventListener("click", () => { state.markerSide = "left"; syncUiFromState(); });
$("btn-marker-right").addEventListener("click", () => { state.markerSide = "right"; syncUiFromState(); });
$("btn-freeze").addEventListener("click", () => { state.isFrozen = !state.isFrozen; syncUiFromState(); });
$("chk-labels-2d").addEventListener("change", (e) => { state.showLabels2D = e.target.checked; });
$("sl-gain").addEventListener("input", (e) => { state.gain = Number(e.target.value) / 100; syncUiFromState(); });
$("sl-depth").addEventListener("input", (e) => { state.depthCm = Number(e.target.value); syncUiFromState(); });

// Camera quick buttons
$("cam-front").addEventListener("click", () => {
  setActiveButtons(["cam-front", "cam-oblique", "cam-side", "cam-slice"], "cam-front");
  state.camera.yaw = 0.08;
  state.camera.pitch = 0.22;
});
$("cam-oblique").addEventListener("click", () => {
  setActiveButtons(["cam-front", "cam-oblique", "cam-side", "cam-slice"], "cam-oblique");
  state.camera.yaw = 0.62;
  state.camera.pitch = 0.34;
});
$("cam-side").addEventListener("click", () => {
  setActiveButtons(["cam-front", "cam-oblique", "cam-side", "cam-slice"], "cam-side");
  state.camera.yaw = 1.48;
  state.camera.pitch = 0.14;
});
$("cam-slice").addEventListener("click", () => {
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

// =============================================================================
// MAIN REAL-TIME SIMULATION LOOP
// =============================================================================
let lastTs = performance.now();

function renderOnce(forceMonitor = false) {
  const localPose = getActiveProbePose();
  const probeSpec = PROBE_SPECS[state.probeType];
  const kin = evaluateCardiacCycle(state.cyclePhase, state.bpm);
  const arterialPulse = Math.max(0, Math.min(1, (kin.pAoMmHg - 80) / 42));
  const comp01 = state.moves.compress / 100;

  // Gather active Layer 1 (Surface) in canonical local frame
  const activeSurface = surfaceSets[state.surfaceType] || [];
  for (const s of activeSurface) {
    s.mesh.positions.set(s.restPositions);
    if (s.id === "skin" || s.id === "phantom") s.opacity3D = state.surfaceOpacity;
  }

  // Reset Layer 2 vessels from restPositions before compression/pulse
  if (state.anatomyPack === "vessels") {
    for (const s of vesselStructures) s.mesh.positions.set(s.restPositions);
  }

  // Apply physical compression & arterial pulsation in canonical frame (invariant under 360° surface transforms!)
  const deformTargets = [...activeSurface, ...(state.anatomyPack === "vessels" ? vesselStructures : [])];
  applyCompressionAndPulse(deformTargets, localPose, comp01, arterialPulse);

  // Update Layer 2 (Structures): NIH heart kinematics + independent Layer 2 degree transform
  const structPivot = state.anatomyPack === "heart" ? [0.8, -0.5, 0.5] : [0.2, 0, 2.7];
  if (state.anatomyPack === "heart") {
    for (const s of nihHeartStructures) {
      s.workPositions.set(s.restPositions);
      s.mesh.positions = s.workPositions;
    }
    if (nihHeartStructures.length > 0) updateNihHeartKinematics(kin);
    for (const s of extraHeartStructures) s.mesh.positions.set(s.restPositions);
    if (hasRigidTransform(state.structTransform)) {
      for (const s of nihHeartStructures) applyRigidTransformInPlace(s.mesh, state.structTransform, structPivot);
      for (const s of extraHeartStructures) applyRigidTransformInPlace(s.mesh, state.structTransform, structPivot);
    } else {
      for (const s of nihHeartStructures) s.mesh.bounds = computeBounds(s.mesh.positions);
      for (const s of extraHeartStructures) {
        s.mesh.normals = computeVertexNormals(s.mesh.positions, s.mesh.indices);
        s.mesh.bounds = computeBounds(s.mesh.positions);
      }
    }
  } else if (hasRigidTransform(state.structTransform)) {
    for (const s of vesselStructures) applyRigidTransformInPlace(s.mesh, state.structTransform, structPivot);
  } else {
    for (const s of vesselStructures) {
      if (s.id === "trachea") {
        s.mesh.normals = computeVertexNormals(s.mesh.positions, s.mesh.indices);
        s.mesh.bounds = computeBounds(s.mesh.positions);
      }
    }
  }

  const surfPivot = state.surfaceType === "thorax" ? [0, 0, 1.5] : [0, 0, 5.2];
  const hasSurfTf = hasRigidTransform(state.surfaceTransform);

  // When Auto-Align is OFF, transform ONLY Layer 1 before slicing so 2D monitor reflects the independent surface shift
  if (!state.autoAlignToSurface) {
    if (hasSurfTf) {
      for (const s of activeSurface) applyRigidTransformInPlace(s.mesh, state.surfaceTransform, surfPivot);
    } else {
      for (const s of activeSurface) {
        if (!s.compressible) {
          s.mesh.normals = computeVertexNormals(s.mesh.positions, s.mesh.indices);
          s.mesh.bounds = computeBounds(s.mesh.positions);
        }
      }
    }
  }

  // Build 2D sliceable list in true anatomical centimeters BEFORE applying coupled 3D rig transform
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
        const subVis = s.id === "ijv" ? state.showIjv : s.id === "cca" ? state.showCca : state.showTrachea;
        if (subVis) sliceList.push({ ...s, visible: true });
      }
    } else {
      if (state.showHeartNih) {
        for (const s of nihHeartStructures) sliceList.push({ ...s, visible: true });
      }
      for (const s of extraHeartStructures) {
        const subVis = s.id === "pericardium" ? state.showPericardium : state.showLiver;
        if (subVis) sliceList.push({ ...s, visible: true });
      }
    }
  }

  // Render live 2D ultrasound monitor cleanly in true anatomical scale (cm)
  if (!state.isFrozen || forceMonitor) {
    monitor2d.render({
      structures: sliceList,
      pose: localPose,
      probeSpec,
      depthCm: state.depthCm,
      gain: state.gain,
      markerSide: state.markerSide,
      showLabels: state.showLabels2D,
      isFrozen: state.isFrozen,
      compression01: comp01,
      hoveredId: state.hoveredId,
    });
  }

  // When Auto-Align Under Surface is ON, transform Layer 1 + Layer 2 + Layer 3 Probe together in 3D!
  // Structures ALWAYS stay neatly underneath the surface and the Probe stays flush on top at any 360° angle or scale!
  let worldPose = localPose;
  let rigScale = 1.0;
  if (state.autoAlignToSurface && hasSurfTf) {
    rigScale = state.surfaceTransform.scale ?? 1.0;
    for (const s of activeSurface) applyRigidTransformInPlace(s.mesh, state.surfaceTransform, surfPivot);
    if (state.anatomyPack === "vessels") {
      for (const s of vesselStructures) applyRigidTransformInPlace(s.mesh, state.surfaceTransform, surfPivot);
    } else {
      for (const s of nihHeartStructures) applyRigidTransformInPlace(s.mesh, state.surfaceTransform, surfPivot);
      for (const s of extraHeartStructures) applyRigidTransformInPlace(s.mesh, state.surfaceTransform, surfPivot);
    }
    worldPose = transformPoseByRigid(localPose, state.surfaceTransform, surfPivot);
  } else if (state.autoAlignToSurface) {
    // Restore cached rest normals/bounds for rigid meshes (avoid recomputing 44k AngioTAC tris every frame!)
    for (const s of activeSurface) {
      if (!s.compressible) {
        if (!s.restNormals) {
          s.restNormals = computeVertexNormals(s.restPositions, s.mesh.indices);
          s.restBounds = computeBounds(s.restPositions);
        }
        s.mesh.normals = s.restNormals;
        s.mesh.bounds = s.restBounds;
      }
    }
  }

  // Build 3D drawList
  const drawList = [];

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
      drawList.push({
        pickId: s.id,
        tooltipKey: `struct_${s.id}`,
        mesh: s.mesh,
        color3D: s.color3D,
        opacity: s.opacity3D,
        visible: true,
        noOutline: Boolean(s.noOutline),
        outlineScale: s.outlineScale ?? 1.0,
        priority: s.acousticShadow ? 0.5 : -0.5,
      });
    }
  }

  // Layer 2: Structures
  if (state.showStructures) {
    if (state.anatomyPack === "vessels") {
      for (const s of vesselStructures) {
        const subVis = s.id === "ijv" ? state.showIjv : s.id === "cca" ? state.showCca : state.showTrachea;
        if (!subVis) continue;
        drawList.push({
          pickId: s.id,
          tooltipKey: `struct_${s.id === "thyroid" ? "trachea" : s.id}`,
          mesh: s.mesh,
          color3D: s.color3D,
          opacity: s.opacity3D,
          visible: true,
          noOutline: Boolean(s.noOutline),
          outlineScale: s.outlineScale ?? 0.95,
          priority: 1,
        });
      }
    } else {
      if (state.showHeartNih) {
        for (const s of nihHeartStructures) {
          drawList.push({
            pickId: s.id,
            mesh: s.mesh,
            color3D: s.color3D,
            opacity: s.opacity3D,
            visible: true,
            outlineScale: s.outlineScale ?? 0.85,
            priority: 1,
          });
        }
      }
      for (const s of extraHeartStructures) {
        const subVis = s.id === "pericardium" ? state.showPericardium : state.showLiver;
        if (!subVis) continue;
        drawList.push({
          pickId: s.id,
          tooltipKey: `struct_${s.id}`,
          mesh: s.mesh,
          color3D: s.color3D,
          opacity: s.opacity3D,
          visible: true,
          noOutline: Boolean(s.noOutline),
          outlineScale: s.outlineScale ?? 0.9,
          priority: s.id === "pericardium" ? 0.2 : 0.8,
        });
      }
    }
  }

  // Layer 3: Probe 3D model + prominent Marigold Notch (Warm editorial casing, non-robotic)
  let notchWorldCenter = null;
  if (state.showProbe) {
    const pm = probeModels[state.probeType];
    const bodyW = transformLocalToWorldMesh(pm.body, worldPose, rigScale);
    const lensW = transformLocalToWorldMesh(pm.lens, worldPose, rigScale);
    const notchW = transformLocalToWorldMesh(pm.notch, worldPose, rigScale);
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
  }

  // Render 3D scene (scale beam footprint proportionally with coupled rigScale)
  const scaledBeamSpec = rigScale !== 1
    ? { ...probeSpec, footprintWidthCm: probeSpec.footprintWidthCm * rigScale }
    : probeSpec;

  viewport3d.render({
    camera: state.camera,
    drawList,
    beamPose: worldPose,
    probeSpec: scaledBeamSpec,
    depthCm: state.depthCm * rigScale,
    showBeam: state.showProbe && state.showBeam,
    hoveredId: state.hoveredId,
    visualStyle: state.visualStyle,
    showInk: state.showInk,
  });

  // Render interactive Blender XYZ Axis Gizmo synced to live camera orientation
  axisGizmo.render(viewport3d.lastCamBasis);

  // Update 3D Notch floating badge pin position
  const pinEl = $("notch-pin");
  if (state.showProbe && state.showNotchPin && notchWorldCenter) {
    const p2d = viewport3d.projectToCss(notchWorldCenter);
    if (p2d && p2d.x > 0 && p2d.x < canvas3d.clientWidth && p2d.y > 0 && p2d.y < canvas3d.clientHeight) {
      pinEl.style.display = "block";
      pinEl.style.left = `${Math.max(12, Math.min(canvas3d.clientWidth - 130, p2d.x))}px`;
      pinEl.style.top = `${Math.max(48, Math.min(canvas3d.clientHeight - 36, p2d.y))}px`;
    } else {
      pinEl.style.display = "none";
    }
  } else {
    pinEl.style.display = "none";
  }
}

function tick(now) {
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;

  if (state.playPulse && !state.isFrozen) {
    const beatsPerSec = state.bpm / 60;
    state.cyclePhase = (state.cyclePhase + dt * beatsPerSec) % 1;
  }

  // Live animated movement demos
  if (state.activeDemo) {
    state.demoTime += dt;
    const t = state.demoTime;
    if (state.activeDemo === "slide") {
      state.moves.slideX = Math.sin(t * 1.4) * 2.4;
      state.moves.slideY = Math.cos(t * 0.9) * 1.2;
    } else if (state.activeDemo === "rotate") {
      state.moves.rotate = Math.round(((t * 45) % 180) - 90);
    } else if (state.activeDemo === "tilt") {
      state.moves.tilt = Math.round(Math.sin(t * 1.5) * 28);
    } else if (state.activeDemo === "rock") {
      state.moves.rock = Math.round(Math.sin(t * 1.5) * 24);
    } else if (state.activeDemo === "compress") {
      state.moves.compress = Math.round((0.5 - 0.5 * Math.cos(t * 1.7)) * 100);
    }
    syncUiFromState();
  }

  renderOnce(false);
  requestAnimationFrame(tick);
}

// =============================================================================
// BOOT
// =============================================================================
isBooted = true;
applyLabPreset("orientation");
renderOnce(true);
Promise.all([loadNihHeartAtlas(), loadRealThoraxAtlas()]).then(() => {
  renderOnce(true);
});
requestAnimationFrame(tick);

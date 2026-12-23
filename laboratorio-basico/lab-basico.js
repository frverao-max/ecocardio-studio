/**
 * Controlador del Laboratorio Básico Aislado (`laboratorio-basico/lab-basico.js`).
 *
 * Conecta de forma 100% aislada (sin tocar `src/main.js` ni `index.html`):
 *   - Superficie Nivel 0: `superficies-base/plano-nivel0.mjs`
 *   - Transductor 150%: `objetos/transductor/cinematica-se3.mjs` + `transductor/transductor-model.mjs`
 *   - Mano 200%: `objetos/mano-biomecanica/` (`cinematica-mano.mjs`, `mano-mesh-builder.mjs`)
 *   - Debug Físico 3D: `fisica/debug-visual/physics-debug-3d.mjs`
 *   - Renderizador 3D: `src/webgl3d.js` (`Viewport3D`)
 */

import { Viewport3D } from "../src/webgl3d.js?v=20261223mpro46";
import { PROBE_SPECS, buildProbeModel, transformLocalToWorldMesh } from "../transductor/transductor-model.mjs?v=20261221f";
import {
  PROCEDURAL_SURFACE_PRESETS,
  isProceduralSurfaceId,
  createLazySurfaceRegistry,
} from "./superficies-registry.mjs?v=20261223mpro46";
import {
  ECO_WINDOW_PRESETS,
  evaluateActiveMusclesForManeuver,
} from "./ventanas-eco-presets.mjs?v=20261223mpro48";
import {
  createTransducerState,
  solveTransducerOnSurface,
  mapSlideDeltaToSurface,
} from "../objetos/transductor/cinematica-se3.mjs?v=20261221f";
import {
  buildCutPlaneDrawItems,
  worldToScan,
} from "../objetos/transductor/plano-corte.mjs?v=20261221f";
import {
  SCREEN_CONVENTIONS,
  notchScreenSide,
  lateralToScreenX,
  buildNotchSurfaceArrowDrawItems,
} from "../objetos/transductor/notch.mjs?v=20261221f";
import { createPoseSmoother } from "../objetos/transductor/suavizado.mjs?v=20261221f";
import {
  createNeutralHandJoints,
  HAND_PRESETS,
} from "../objetos/mano-biomecanica/anatomia-y-rom.mjs?v=20261223mpro46";
import {
  solveIsolatedArmHandFK,
  solveHandCoupledToTransducer,
} from "../objetos/mano-biomecanica/cinematica-mano.mjs?v=20261223mpro46";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs?v=20261223mpro46";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs?v=20261223mpro46";
import {
  applyHandOpenClose,
  applyFingerAbductionAdduction,
  applyAllFingersFlexExt,
} from "../objetos/mano-biomecanica/movimientos-globales-mano.mjs?v=20261223mpro46";
import {
  DEFAULT_VFX_STYLE_ID,
  VFX_HIGHLIGHT_STYLES,
  resolveAnatomyInspectorCard,
  applySelectionVfxToDrawItems,
} from "../objetos/mano-biomecanica/inspector-y-vfx-mano.mjs?v=20261223mpro46";
import {
  ATLAS_CATEGORIES,
  buildAnatomyIndex,
  filterAnatomyIndex,
  createNetterQuizSession,
  getCurrentQuizQuestion,
  evaluateNetterQuizPick,
  nextNetterQuizQuestion,
} from "../objetos/mano-biomecanica/atlas-netter-ui.mjs?v=20261223mpro47";
import {
  PROCEDURAL_PRESETS,
  createDefaultProceduralParams,
  generateProceduralHandVariant,
  evaluateProceduralDynamics,
} from "../objetos/mano-biomecanica/motor-procedural.mjs?v=20261223mpro46";
import { buildPhysicsDebug3DItems } from "../fisica/debug-visual/physics-debug-3d.mjs?v=20261221f";
import {
  DEFAULT_PALETTE_ID,
  HAND_SKIN_TONES,
  LAB_PALETTES,
  CUSTOMIZABLE_STRUCTURES,
  KEYBOARD_SHORTCUTS,
  resolveLabPalette,
  deriveCoupledHandColors,
  computeLogZoomDistance,
  applyKeyboardMechanicStep,
  quatFromYawPitch,
  orbitQuaternion,
} from "./paletas-y-atajos.mjs?v=20261221mpro28";
import { AxisGizmo } from "../src/axis-gizmo.js?v=20261221tab05";
import { buildProbeGizmoItems } from "../src/probe-gizmo.js?v=20261222f1t08";
import {
  computeTwoFingerGesture,
  createDoubleTapDetector,
  applyTactileProbeDrag,
  applyTactileMicroStep,
  formatTactileModeValue,
} from "./tablet-gestures.mjs?v=20261221tab05";

const $ = (id) => document.getElementById(id);

// =============================================================================
// ESTADO AISLADO DEL LABORATORIO (M-PRO-46: superficies perezosas)
// =============================================================================
const surfaceRegistry = createLazySurfaceRegistry();

const probeMeshes = {
  linear: buildProbeModel("linear"),
  phased: buildProbeModel("phased"),
  curvilinear: buildProbeModel("curvilinear"),
};

const PALETTE_STORAGE_KEY = "eco-lab-palette-v2";
function loadSavedPalettePrefs() {
  try {
    const raw = localStorage.getItem(PALETTE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed;
  } catch (_) {}
  return null;
}
let savePalettePrefsTimer = 0;
function flushPalettePrefs() {
  if (savePalettePrefsTimer) {
    clearTimeout(savePalettePrefsTimer);
    savePalettePrefsTimer = 0;
  }
  try {
    localStorage.setItem(
      PALETTE_STORAGE_KEY,
      JSON.stringify({
        paletteId: labState.paletteId,
        colorOverrides: labState.colorOverrides,
        skinOpacityPct: labState.skinOpacityPct,
        skinShininess: labState.skinShininess,
        skinOutline: labState.skinOutline,
        sceneBrightnessPct: labState.sceneBrightnessPct,
        lightPreset: labState.lightPreset,
        renderStyle: labState.renderStyle,
        colorCoupling: labState.colorCoupling,
        procedural: labState.procedural,
      })
    );
  } catch (_) {}
}
function savePalettePrefs() {
  if (savePalettePrefsTimer) clearTimeout(savePalettePrefsTimer);
  savePalettePrefsTimer = setTimeout(flushPalettePrefs, 250);
}
window.addEventListener("pagehide", flushPalettePrefs);

const savedPal = loadSavedPalettePrefs();

const labState = {
  mode: "transducer", // "transducer" | "hand" | "integrated"
  surfaceId: "plano0", // "plano0" | "inclinado" | "ondulada" | "cilindro" | "cupula" | "deformable" | "costillas" | "torax"
  surfaceAngleDeg: 15,
  surfaceRespPct: 0,
  paletteId: savedPal?.paletteId && LAB_PALETTES[savedPal.paletteId] ? savedPal.paletteId : DEFAULT_PALETTE_ID,
  colorOverrides: savedPal?.colorOverrides && typeof savedPal.colorOverrides === "object" ? savedPal.colorOverrides : {},
  skinOpacityPct: Number.isFinite(savedPal?.skinOpacityPct) ? savedPal.skinOpacityPct : 52,
  skinShininess: Number.isFinite(savedPal?.skinShininess) ? savedPal.skinShininess : 20,
  skinOutline: typeof savedPal?.skinOutline === "boolean" ? savedPal.skinOutline : true,
  sceneBrightnessPct: Number.isFinite(savedPal?.sceneBrightnessPct) ? savedPal.sceneBrightnessPct : 94,
  lightPreset: ["dramatic", "anatomical", "soft"].includes(savedPal?.lightPreset) ? savedPal.lightPreset : "dramatic",
  renderStyle: ["hyrule", "anime", "studio", "paper", "atlas"].includes(savedPal?.renderStyle) ? savedPal.renderStyle : "hyrule",
  colorCoupling: typeof savedPal?.colorCoupling === "boolean" ? savedPal.colorCoupling : true,
  procedural: savedPal?.procedural && typeof savedPal.procedural === "object"
    ? { ...createDefaultProceduralParams(), ...savedPal.procedural }
    : createDefaultProceduralParams(),
  theme: "paper", // sincronizado desde palette.visualStyle ("paper" | "atlas")
  showCutPlane: true,
  showPhysicsDebug: true,
  sidebarHidden: false,
  touchDockVisible: true,
  touchMode: "orbit", // "slide" | "rotate" | "tilt" | "rock" | "compress" | "pan" | "orbit"
  rightDragAction: "orbit", // "orbit" | "pan" (M-PRO-13: clic derecho órbita 360° instantánea)
  smoothingEnabled: true,
  screenConvention: SCREEN_CONVENTIONS.CARDIOLOGICA,
  handVisualMode: "hybrid", // "skeleton" | "hybrid" | "organic"
  handLayers: {
    bones: true,
    joints: true,
    ligaments: true,
    tendons: true,
    muscles: true,
    vessels: true,
    nerves: false,
    softTissues: true,
    hypodermis: false,
    dermis: false,
    skin: true,
    skinTranslucent: true,
  },
  useFcoMesh: true,
  showForearmInHand: true,
  showForearmInIntegrated: false,
  operatorProfile: "promedio", // "promedio" | "hombre" | "mujer"
  handedness: "left", // "left" | "right" (M-PRO-45: Mano Izquierda por defecto)
  gripId: "pencil", // "palmar" | "pencil" | "pinch"
  activeFinger: "thumb", // "thumb" | "index" | "middle" | "ring" | "pinky"
  // M-PRO-32 / M-PRO-34 / M-PRO-35: movimientos globales, inspector emergente y VFX gamer
  globalOpenClosePct: 22,
  globalAbdAddPct: 0,
  globalAllFlexPct: 18,
  globalFlexChain: "all", // "all" | "mcp" | "if"
  inspectorPopupEnabled: true,
  vfxStyleId: DEFAULT_VFX_STYLE_ID,
  selectedPickId: null,
  selectedLabel: "",
  selectedBounds: null,
  isolateSelected: false,

  tx: createTransducerState({ probeType: "linear", compressPct: 12 }),
  // Sliders guardan coordenadas en el marco seleccionado para transparencia didáctica
  slideSliderA: 0,
  slideSliderB: 0,

  handJoints: createNeutralHandJoints(),

  camera: {
    yaw: 0.58,
    pitch: 0.44,
    quat: quatFromYawPitch(0.58, 0.44),
    distance: 22.5,
    target: [0, 0, 1.8],
  },
};

const CAMERA_PRESETS = {
  transducer: { yaw: 0.58, pitch: 0.44, distance: 22.0, target: [0, 0, 1.5] },
  hand: { yaw: 0.42, pitch: 0.22, distance: 25.0, target: [0.0, -0.5, 4.5] },
  integrated: { yaw: 0.62, pitch: 0.36, distance: 21.0, target: [-2.0, -0.5, 2.5] },
};

const canvas = $("lab-canvas");
const viewport = new Viewport3D(canvas);
let lastDisplayPacket = null;
let lastLabAxisId = null;
const labAxisGizmoCanvas = $("lab-axis-gizmo");
const labAxisGizmo = labAxisGizmoCanvas
  ? new AxisGizmo(
      labAxisGizmoCanvas,
      (hit, allAxes) => {
        const target =
          lastLabAxisId === hit.id
            ? allAxes.find((a) => a.id === hit.opp) || hit
            : hit;
        lastLabAxisId = target.id;
        labState.camera.yaw = target.yaw;
        labState.camera.pitch = target.pitch;
        labState.camera.quat = quatFromYawPitch(target.yaw, target.pitch);
        scheduleRender({ sceneDirty: false, interactiveDrag: false });
        setStatusHint(`Vista Blender · Eje ${target.label}`);
      },
      {
        onOrbitDrag: (dx, dy) => {
          lastLabAxisId = null;
          labState.camera.quat = orbitQuaternion(
            labState.camera.quat || quatFromYawPitch(labState.camera.yaw, labState.camera.pitch),
            dx,
            dy,
            0.008
          );
          scheduleRender({ sceneDirty: false, interactiveDrag: true });
        },
      }
    )
  : null;

// =============================================================================
// RECONSTRUCCIÓN DE SLIDERS DE DEDOS INDIVIDUALES (MODO MANO 200%)
// =============================================================================
function renderFingerSliders() {
  const wrap = $("finger-sliders-wrap");
  const fk = labState.activeFinger;
  const fState = labState.handJoints[fk];
  const labels = {
    thumb: "Pulgar (D1 · Silla de Montar)",
    index: "Índice (D2)",
    middle: "Medio (D3)",
    ring: "Anular (D4)",
    pinky: "Meñique (D5)",
  };
  $("lbl-active-finger").textContent = labels[fk];

  const defs =
    fk === "thumb"
      ? [
          { key: "cmcFlex", label: "CMC Flex/Ext (Silla)", min: -15, max: 50 },
          { key: "cmcAbd", label: "CMC Abducción Palmar", min: 0, max: 60 },
          {
            key: "cmcPron",
            label: "CMC Pronación (Oposición)",
            min: 0,
            max: 60,
            disabled: labState.handJoints.cmcAutoOpposition,
          },
          { key: "mcpFlex", label: "MCP Flexión", min: -5, max: 55 },
          { key: "ipFlex", label: "IP Flexión Distal", min: -10, max: 80 },
        ]
      : [
          { key: "mcpFlex", label: "MCP Flexión", min: -22, max: 95 },
          { key: "mcpAbd", label: "MCP Abducción / Aducción", min: -18, max: 18 },
          { key: "pipFlex", label: "PIP Flexión (Bisagra)", min: 0, max: 105 },
          {
            key: "dipFlex",
            label: "DIP Flexión (SORL 0.76×PIP)",
            min: 0,
            max: 80,
            disabled: labState.handJoints.sorlCoupling,
          },
        ];

  wrap.innerHTML = "";
  for (const d of defs) {
    const val = fState[d.key] ?? 0;
    const row = document.createElement("div");
    row.className = "slider-row";
    row.innerHTML = `
      <label>${d.label}</label>
      <span class="val mono" id="fval-${d.key}">${Math.round(val)}°</span>
      <input type="range" min="${d.min}" max="${d.max}" step="1" value="${val}" ${d.disabled ? "disabled" : ""} />
    `;
    const input = row.querySelector("input");
    const valEl = row.querySelector(".val");
    input.addEventListener("input", () => {
      const n = Number(input.value);
      labState.handJoints[fk][d.key] = n;
      valEl.textContent = `${n}°`;
      if (fk !== "thumb" && d.key === "pipFlex" && labState.handJoints.sorlCoupling) {
        const coupledDip = Math.min(80, Math.round(n * 0.76));
        labState.handJoints[fk].dipFlex = coupledDip;
        const dipValEl = wrap.querySelector("#fval-dipFlex");
        const dipInput = wrap.querySelectorAll("input")[3];
        if (dipValEl) dipValEl.textContent = `${coupledDip}°`;
        if (dipInput) dipInput.value = String(coupledDip);
      }
      renderFrame();
    });
    wrap.appendChild(row);
  }
}

// =============================================================================
// SINCRONIZACIÓN DE UI DESDE ESTADO
// =============================================================================
function syncPanels() {
  const m = labState.mode;
  $("tab-transducer").classList.toggle("is-active", m === "transducer");
  $("tab-hand").classList.toggle("is-active", m === "hand");
  $("tab-integrated").classList.toggle("is-active", m === "integrated");

  $("panel-surface").hidden = m === "hand";
  $("panel-transducer").hidden = m === "hand";
  $("panel-grip").hidden = m !== "integrated";
  $("panel-hand-isolated").hidden = m !== "hand";
  if ($("panel-hand-global-motions")) $("panel-hand-global-motions").hidden = m !== "hand";
  $("panel-hand-fingers").hidden = m !== "hand";
  if ($("panel-atlas-netter")) $("panel-atlas-netter").hidden = m === "transducer";
  $("panel-ergonomics").hidden = m === "transducer";
  if ($("panel-procedural")) $("panel-procedural").hidden = m === "transducer";
  syncProceduralUi();

  const isInclined = labState.surfaceId === "inclinado";
  const isWavy = labState.surfaceId === "ondulada";
  const isCylinder = labState.surfaceId === "cilindro";
  const isDome = labState.surfaceId === "cupula";
  const isDeformable = labState.surfaceId === "deformable";
  const isRibs = labState.surfaceId === "costillas";
  const isThorax = labState.surfaceId === "torax";
  const isProcSurf = isProceduralSurfaceId(labState.surfaceId);
  document.querySelectorAll("[data-surface]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.surface === labState.surfaceId);
  });
  document.querySelectorAll("[data-handedness]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.handedness === labState.handedness);
  });
  if ($("lbl-grip-side")) {
    $("lbl-grip-side").textContent = labState.handedness === "left" ? "Zurda" : "Diestra";
  }
  $("row-surface-angle").hidden = !isInclined;
  $("row-surface-resp").hidden = !isThorax;
  const rowProc = $("row-surface-procedural");
  if (rowProc) {
    rowProc.hidden = !isProcSurf;
    rowProc.style.display = isProcSurf ? "flex" : "none";
  }
  if (isProcSurf) {
    const pp = surfaceRegistry.getProcedural().surface.getParams();
    const cuPct = Math.round(pp.curvatureU * 100);
    const cvPct = Math.round(pp.curvatureV * 100);
    const bonePct = Math.round(pp.boneRidgeStrength * 100);
    const softPct = Math.round(pp.softness01 * 100);
    if ($("sl-surf-curv-u")) $("sl-surf-curv-u").value = String(cuPct);
    if ($("val-surf-curv-u")) $("val-surf-curv-u").textContent = `${cuPct >= 0 ? "+" : ""}${cuPct}%`;
    if ($("sl-surf-curv-v")) $("sl-surf-curv-v").value = String(cvPct);
    if ($("val-surf-curv-v")) $("val-surf-curv-v").textContent = `${cvPct >= 0 ? "+" : ""}${cvPct}%`;
    if ($("sl-surf-bone")) $("sl-surf-bone").value = String(bonePct);
    if ($("val-surf-bone")) $("val-surf-bone").textContent = `${bonePct}%`;
    if ($("sl-surf-soft")) $("sl-surf-soft").value = String(softPct);
    if ($("val-surf-soft")) $("val-surf-soft").textContent = `${softPct}%`;
  }
  $("sl-surface-angle").value = String(labState.surfaceAngleDeg);
  $("val-surface-angle").textContent = `${labState.surfaceAngleDeg}°`;
  $("sl-surface-resp").value = String(labState.surfaceRespPct);
  $("val-surface-resp").textContent = `${labState.surfaceRespPct}%`;
  const procPreset = PROCEDURAL_SURFACE_PRESETS[labState.surfaceId];
  $("lbl-surface-type").textContent = isInclined
    ? `Inclinado ${labState.surfaceAngleDeg}°`
    : isWavy
      ? "Ondulada (2 Lomas)"
      : isCylinder
        ? "Cilíndrica (R=5.4)"
        : isDome
          ? "Cúpula (R=11.2)"
          : isDeformable
            ? "Piel Deformable"
            : isRibs
              ? "Costillas y EIC"
              : isThorax
                ? `Tórax Real (${labState.surfaceRespPct}%)`
                : isProcSurf && procPreset
                  ? `Procedural · ${procPreset.shortLabel}`
                  : "Plano 0°";
  $("lbl-surface-badge").textContent = isInclined
    ? `Nivel 1 · Inclinado ${labState.surfaceAngleDeg}°`
    : isWavy
      ? "Nivel 2 · Ondulada"
      : isCylinder
        ? "Nivel 3 · Cilindro"
        : isDome
          ? "Nivel 4 · Cúpula"
          : isDeformable
            ? "Nivel 5 · Deformable"
            : isRibs
              ? "Nivel 6 · Costillas"
              : isThorax
                ? `Nivel 7 · Tórax (${labState.surfaceRespPct}%)`
                : isProcSurf && procPreset
                  ? `Nivel 8 · ${procPreset.label}`
                  : "Superficie Nivel 0 · Aislado";

  const btnDebug = $("btn-debug-physics");
  if (btnDebug) btnDebug.classList.toggle("is-active", labState.showPhysicsDebug);
  const btnForearm = $("btn-toggle-forearm");
  if (btnForearm) {
    const hasHand = m === "hand" || m === "integrated";
    const forearmOn = m === "hand" ? Boolean(labState.showForearmInHand) : Boolean(labState.showForearmInIntegrated);
    btnForearm.hidden = !hasHand;
    btnForearm.classList.toggle("is-active", forearmOn);
    btnForearm.textContent = forearmOn ? "Antebrazo: Sí" : "Antebrazo: No";
  }
  if ($("chk-show-forearm-hand")) $("chk-show-forearm-hand").checked = Boolean(labState.showForearmInHand);
  if ($("chk-show-forearm-int")) $("chk-show-forearm-int").checked = Boolean(labState.showForearmInIntegrated);
  $("btn-cut-plane").classList.toggle("is-active", labState.showCutPlane);
  $("chk-smooth").checked = Boolean(labState.smoothingEnabled);
  $("notch-screen-card").hidden = m === "hand";
  $("lbl-zoom-dist").textContent = `${labState.camera.distance.toFixed(1)} cm`;
  const ws = $("lab-workspace");
  if (ws) ws.classList.toggle("sidebar-hidden", Boolean(labState.sidebarHidden));
  $("chk-gel").checked = Boolean(labState.tx.useGel);
  const setTxVal = (id, vId, v, fmt) => {
    const el = $(id); const ve = $(vId);
    if (el) el.value = String(v);
    if (ve) ve.textContent = fmt(v);
  };
  setTxVal("sl-slide-u", "val-slide-u", labState.slideSliderA, (v) => `${v.toFixed(1)} cm`);
  setTxVal("sl-slide-v", "val-slide-v", labState.slideSliderB, (v) => `${v.toFixed(1)} cm`);
  setTxVal("sl-rotate", "val-rotate", labState.tx.rotateDeg, (v) => `${v}°`);
  setTxVal("sl-tilt", "val-tilt", labState.tx.tiltDeg, (v) => `${v}°`);
  setTxVal("sl-rock", "val-rock", labState.tx.rockDeg, (v) => `${v}°`);
  setTxVal("sl-compress", "val-compress", labState.tx.compressPct, (v) => `${v}%`);
  document.querySelectorAll("[data-convention]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.convention === labState.screenConvention);
  });
  $("hud-tx-block").hidden = m === "hand";
  $("hud-hand-block").hidden = m === "transducer";
  $("hud-mode-tag").textContent =
    m === "transducer" ? "TX SE(3)" : m === "hand" ? "MANO + ANTEBRAZO" : "TX + MANO";

  // Sincronizar sliders de antebrazo/muñeca (sin brazo/hombro)
  const j = labState.handJoints;
  const setSlider = (id, vId, val) => {
    const el = $(id);
    const vEl = $(vId);
    if (el) el.value = String(val);
    if (vEl) vEl.textContent = `${Math.round(val)}°`;
  };
  setSlider("sl-prono", "val-prono", j.forearmPronoSup);
  setSlider("sl-wrist-fe", "val-wrist-fe", j.wristFlexExt);
  setSlider("sl-wrist-ru", "val-wrist-ru", j.wristRadUln);
  setSlider("sl-elbow", "val-elbow", j.elbowFlex);
  setSlider("sl-sh-flex", "val-sh-flex", j.shoulderFlexExt);
  setSlider("sl-sh-abd", "val-sh-abd", j.shoulderAbdAdd);
  setSlider("sl-sh-rot", "val-sh-rot", j.shoulderRot);
  setSlider("sl-arch", "val-arch", j.palmarArch);
  $("chk-sorl").checked = Boolean(j.sorlCoupling);
  $("chk-cmc-auto").checked = Boolean(j.cmcAutoOpposition);
  syncLayerCheckboxes();

  renderFingerSliders();
}

function updateHud(contactPacket, handResult) {
  const sumEl = $("hud-summary-line");
  if (sumEl) {
    if (labState.mode === "hand" && handResult) {
      const e = handResult.ergonomics;
      sumEl.textContent = `PS ${e.perJoint.forearmPronoSup.value}° · RULA ${e.rula.wristForearmTotal}/6`;
    } else if (contactPacket) {
      sumEl.textContent = `Contacto ${Math.round(contactPacket.coupling.contactRatio01 * 100)}%`;
    }
  }
  const zoomEl = $("lbl-zoom-dist");
  if (zoomEl) zoomEl.textContent = `${labState.camera.distance.toFixed(1)} cm`;
  if (contactPacket) {
    $("hud-contact").textContent = `${Math.round(contactPacket.coupling.contactRatio01 * 100)}%`;
    $("hud-airgap").textContent = `${contactPacket.coupling.airGapMm.toFixed(1)} mm`;
    $("hud-indent").textContent = `${contactPacket.mechanics.effectiveIndentCm.toFixed(2)} cm`;
    $("hud-polar").textContent = `${contactPacket.mechanics.polarAngleDeg.toFixed(1)}°`;
    $("hud-friction").textContent = `μ=${contactPacket.mechanics.slideFriction01.toFixed(2)}`;

    const strip = $("fp-strip");
    strip.innerHTML = contactPacket.coupling.footprint
      .map((fp, i) => `<div class="fp-cell ${fp.status}" title="Pt ${i + 1}: gap=${fp.airGapMm}mm T=${fp.transmission01}">${i + 1}</div>`)
      .join("");

    const warnEl = $("tx-warnings");
    warnEl.innerHTML = contactPacket.warnings.length
      ? contactPacket.warnings.map((w) => `<li>${w}</li>`).join("")
      : "<li>Acople y rango mecánico óptimos.</li>";
  }

  if (handResult) {
    const erg = handResult.ergonomics;
    $("hud-prono").textContent = `${erg.perJoint.forearmPronoSup.value}°`;
    $("hud-wfe").textContent = `${erg.perJoint.wristFlexExt.value}°`;
    $("hud-wru").textContent = `${erg.perJoint.wristRadUln.value}°`;
    const rcEl = $("hud-rc-dist");
    if (rcEl && handResult.radiocarpalLandmarks) {
      const sf = handResult.radiocarpalLandmarks.scaphoidFossa;
      const sc = handResult.radiocarpalLandmarks.scaphoidCenter;
      const dMm = Math.hypot(sf[0] - sc[0], sf[1] - sc[1], sf[2] - sc[2]) * 10;
      rcEl.textContent = `${dMm.toFixed(1)} mm`;
    }

    const gpEl = $("hud-grip-physics");
    if (gpEl) {
      if (handResult.gripPhysics) {
        const gp = handResult.gripPhysics;
        gpEl.hidden = false;
        $("hud-gp-force").textContent = `${gp.activeProbeFingers}d · ${gp.requiredGripForceN.toFixed(1)} N`;
        $("hud-gp-slip").textContent = `μ=${gp.frictionMu.toFixed(2)} · ${(gp.gripSlipRisk01 * 100).toFixed(0)}%${gp.isSlipping ? "!" : ""}`;
        $("hud-gp-torque").textContent = `${gp.wristTorqueNm.toFixed(2)} N·m`;
        $("hud-gp-anchor").textContent = `${gp.skinAnchorSupportN.toFixed(1)} N (${gp.skinAnchorCount})`;
      } else {
        gpEl.hidden = true;
      }
    }

    const badge = $("ergo-badge");
    badge.className = `ergo-badge ${erg.level}`;
    const labelMap = { safe: "SEGURO", caution: "PRECAUCIÓN", risk: "RIESGO WRMSD" };
    badge.textContent = `${labelMap[erg.level]} · ${erg.scorePct}% · RULA ${erg.rula.wristForearmTotal}/6`;

    const alertsEl = $("ergo-alerts");
    const combinedAlerts = [
      ...(handResult.limitReached && handResult.limitWarnings ? handResult.limitWarnings : []),
      ...erg.alerts,
    ];
    alertsEl.innerHTML = combinedAlerts.length
      ? combinedAlerts.map((a) => `<li>${a}</li>`).join("")
      : "<li>Postura articular dentro de zona ergonómica segura (SDMS/Kapandji).</li>";
  }
}

// Vista 2D esquemática de la pantalla ecográfica mostrando el lado del marcador (F1-T06)
const NOTCH_REF_POINTS = [
  { label: "A", worldPt: [2.0, 0.0, -3.5], color: "#38bdf8" },
  { label: "B", worldPt: [-2.0, 0.0, -3.5], color: "#f472b6" },
];

function renderNotchScreen(contactPacket, probeSpec) {
  const screenCanvas = $("notch-screen-canvas");
  if (!screenCanvas || !contactPacket) return;
  const ctx = screenCanvas.getContext("2d");
  if (!ctx) return;

  const w = screenCanvas.width;
  const h = screenCanvas.height;
  const isPaper = labState.theme === "paper";
  const side = notchScreenSide(probeSpec, labState.screenConvention);
  const markerRight = side === "right";

  $("lbl-marker-side").textContent = markerRight ? "Marcador: DER" : "Marcador: IZQ";

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = isPaper ? "#efe9dc" : "#070c12";
  ctx.fillRect(0, 0, w, h);

  // Contorno esquemático del FOV (rectángulo si linear, abanico si phased/curvilinear)
  const padX = 16;
  const topY = 18;
  const botY = h - 14;
  const innerW = w - padX * 2;
  const cx = w * 0.5;
  const isFan = probeSpec.sectorType !== "linear" && probeSpec.apertureDeg > 0;

  ctx.save();
  ctx.beginPath();
  if (!isFan) {
    const rw = innerW * 0.72;
    ctx.rect(cx - rw * 0.5, topY, rw, botY - topY);
  } else {
    const topHalf = innerW * 0.16;
    const botHalf = innerW * 0.48;
    ctx.moveTo(cx - topHalf, topY);
    ctx.lineTo(cx + topHalf, topY);
    ctx.lineTo(cx + botHalf, botY);
    ctx.quadraticCurveTo(cx, botY + 8, cx - botHalf, botY);
    ctx.closePath();
  }
  ctx.fillStyle = isPaper ? "rgba(20, 128, 108, 0.14)" : "rgba(45, 212, 191, 0.14)";
  ctx.fill();
  ctx.strokeStyle = isPaper ? "rgba(20, 128, 108, 0.65)" : "rgba(45, 212, 191, 0.65)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Eje central vertical punteado
  ctx.save();
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = isPaper ? "rgba(32, 25, 20, 0.25)" : "rgba(238, 244, 250, 0.22)";
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx, botY);
  ctx.stroke();
  ctx.restore();

  // Punto ámbar del marcador en la esquina superior derecha ("right") o izquierda ("left")
  const markerX = markerRight ? w - 22 : 22;
  const markerY = 14;
  ctx.beginPath();
  ctx.arc(markerX, markerY, 6, 0, Math.PI * 2);
  ctx.fillStyle = "#f5b942";
  ctx.fill();
  ctx.strokeStyle = isPaper ? "#78350f" : "#fef3c7";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Etiquetas de orientación en pantalla
  ctx.font = "bold 10px ui-monospace, SFMono-Regular, monospace";
  ctx.fillStyle = isPaper ? "#53483f" : "#a4b7ca";
  ctx.textAlign = "left";
  ctx.fillText(markerRight ? "← OPUESTO" : "← NOTCH", 8, h - 4);
  ctx.textAlign = "right";
  ctx.fillText(markerRight ? "NOTCH →" : "OPUESTO →", w - 8, h - 4);

  // Proyección de 2 puntos fijos de referencia en el mundo (A=+2 cm, B=-2 cm en X)
  const halfSpanCm = Math.max(2.6, probeSpec.footprintWidthCm * 0.85);
  for (const ref of NOTCH_REF_POINTS) {
    const scan = worldToScan(contactPacket.pose, ref.worldPt);
    const rawX = lateralToScreenX(
      scan.lateralCm,
      probeSpec,
      labState.screenConvention,
      innerW,
      { halfSpanCm }
    );
    const px = padX + Math.max(10, Math.min(innerW - 10, rawX));
    const py = topY + 40;

    ctx.beginPath();
    ctx.arc(px, py, 9, 0, Math.PI * 2);
    ctx.fillStyle = ref.color;
    ctx.fill();

    ctx.fillStyle = "#091015";
    ctx.font = "bold 11px ui-monospace, SFMono-Regular, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ref.label, px, py + 0.5);
  }
  ctx.textBaseline = "alphabetic";
}

// =============================================================================
// SUAVIZADO DE POSE SE(3) (F1-T07) + RENDER PRINCIPAL DEL FRAME 3D
// =============================================================================
const poseSmoother = createPoseSmoother({ enabled: labState.smoothingEnabled });
let smoothRafId = 0;
let lastSmoothTs = 0;

function cancelSmoothTick() {
  if (smoothRafId) {
    cancelAnimationFrame(smoothRafId);
    smoothRafId = 0;
  }
  lastSmoothTs = 0;
}

function scheduleSmoothTick() {
  if (smoothRafId) return;
  lastSmoothTs = performance.now();
  smoothRafId = requestAnimationFrame((now) => {
    smoothRafId = 0;
    const dtMs = Math.min(50, Math.max(1, now - lastSmoothTs));
    lastSmoothTs = now;
    renderFrame(dtMs);
  });
}

function getActiveSurfaceAndMesh() {
  return surfaceRegistry.getActive(labState.surfaceId);
}

// M-PRO-24: Caché de escena para órbita/pan/zoom < 2 ms + coalescencia rAF + LOD interactivo suave
let cachedScene = null;
let lastWarmHandJoints = null;
let lastWarmKey = "";
let pendingRafId = 0;
let pendingSceneDirty = false;
let pendingDirectInteract = false;
let pendingInteractiveDrag = false;
let settleTimerId = 0;

function getVfxDrawList(baseList) {
  if (!labState.selectedPickId) return baseList;
  return applySelectionVfxToDrawItems(
    baseList,
    labState.selectedPickId,
    labState.vfxStyleId,
    performance.now() * 0.001,
    { isolateMode: labState.isolateSelected }
  );
}

function renderCameraOnly(maxDprOverride = null) {
  if (!cachedScene) {
    renderFrame(0);
    return;
  }
  viewport.render({
    camera: labState.camera,
    drawList: getVfxDrawList(cachedScene.drawList),
    beamPose: cachedScene.beamPose,
    probeSpec: cachedScene.probeSpec,
    depthCm: cachedScene.probeSpec.defaultDepthCm,
    showBeam: false,
    showCenterLine: Boolean(cachedScene.beamPose),
    sliceCut3D: false,
    showSliceContours3D: false,
    visualStyle: labState.renderStyle || "hyrule",
    showInk: cachedScene.procDyn.inkWidthScale > 0.02,
    inkWidthScale: cachedScene.effInk,
    detailStrength: cachedScene.procDyn.detailStrength,
    lightPreset: labState.lightPreset || "dramatic",
    clearColor: cachedScene.pal.clearColor,
    maxDpr: maxDprOverride ?? 2.0,
    fastOutlineMode: Boolean(maxDprOverride != null && maxDprOverride < 1.9),
  });
  labAxisGizmo?.render(viewport.lastCamBasis);
}

function cancelQualitySettle() {
  if (settleTimerId) {
    clearTimeout(settleTimerId);
    settleTimerId = 0;
  }
}

function scheduleQualitySettle(sceneDirty) {
  cancelQualitySettle();
  settleTimerId = setTimeout(() => {
    settleTimerId = 0;
    scheduleRender({ sceneDirty: Boolean(sceneDirty), directInteract: Boolean(sceneDirty), interactiveDrag: false });
  }, 140);
}

function scheduleRender({ sceneDirty = true, directInteract = false, interactiveDrag = false } = {}) {
  pendingSceneDirty = pendingSceneDirty || sceneDirty;
  pendingDirectInteract = pendingDirectInteract || directInteract;
  pendingInteractiveDrag = interactiveDrag;
  if (!interactiveDrag) cancelQualitySettle();
  if (pendingRafId) return;
  pendingRafId = requestAnimationFrame(() => {
    pendingRafId = 0;
    const dirty = pendingSceneDirty;
    const di = pendingDirectInteract;
    const drag = pendingInteractiveDrag;
    pendingSceneDirty = false;
    pendingDirectInteract = false;
    pendingInteractiveDrag = false;
    if (dirty) {
      renderFrame(0, { directInteract: di, interactiveDrag: drag });
    } else {
      renderCameraOnly(drag ? 1.35 : 2.0);
    }
    if (drag) scheduleQualitySettle(dirty);
  });
}

function renderFrame(dtMs = 0, opts = null) {
  const isInteractiveDrag = Boolean(opts?.interactiveDrag);
  const drawList = [];
  let contactPacket = null;
  let displayPacket = null;
  let handResult = null;
  let beamPose = null;
  const probeSpec = PROBE_SPECS[labState.tx.probeType] || PROBE_SPECS.linear;
  const activeSurfEntry = getActiveSurfaceAndMesh();
  const activeSurface = activeSurfEntry.surface;

  // 2. Transductor 150% SE(3) + Contacto de 9 puntos (resolver antes de la malla para deformación visual en vivo)
  const isDeformable = labState.surfaceId === "deformable";
  const isProcSurf = isProceduralSurfaceId(labState.surfaceId);
  if (labState.mode === "transducer" || labState.mode === "integrated") {
    const { dU, dV } = mapSlideDeltaToSurface(
      labState.slideSliderA,
      labState.slideSliderB,
      labState.tx.rotateDeg,
      labState.tx.slideFrame
    );
    const txInput = { ...labState.tx, slideU: dU, slideV: dV };
    surfaceRegistry.releaseIndentationIfNeeded(labState.surfaceId);
    contactPacket = solveTransducerOnSurface(activeSurface, txInput, probeSpec);
    poseSmoother.setEnabled(labState.smoothingEnabled);
    if (opts?.directInteract) {
      cancelSmoothTick();
      poseSmoother.reset(contactPacket.pose);
      displayPacket = contactPacket;
    } else {
      const smoothedPose = poseSmoother.update(contactPacket.pose, dtMs);
      displayPacket = labState.smoothingEnabled
        ? { ...contactPacket, pose: smoothedPose }
        : contactPacket;
    }
    beamPose = displayPacket.pose;
    surfaceRegistry.updateDeformationIfNeeded(labState.surfaceId, contactPacket);
  }

  // 1. Superficie activa (Plano 0..Nivel 7)
  const pal = resolveLabPalette(labState.paletteId, labState.colorOverrides, {
    brightnessScale: (labState.sceneBrightnessPct ?? 94) / 100,
  });
  const surfCol = pal.rgbByStructure.surface;
  const probeBodyCol = pal.rgbByStructure.probeBody;
  if (labState.mode !== "hand") {
    const isWavy = labState.surfaceId === "ondulada";
    const isCylinder = labState.surfaceId === "cilindro";
    const isDome = labState.surfaceId === "cupula";
    const isRibs = labState.surfaceId === "costillas";
    const isThorax = labState.surfaceId === "torax";
    drawList.push({
      id: activeSurface.id,
      pickId: activeSurface.id,
      label: activeSurface.label,
      mesh: activeSurfEntry.mesh,
      color3D: surfCol,
      opacity: isRibs ? 0.68 : isWavy || isCylinder || isDome || isDeformable || isThorax || isProcSurf ? 0.78 : 0.80,
      isOuterSkin: false,
      transparentOrder: -10,
      visible: true,
      shininess: 18,
      priority: 1.0,
    });
    if (isWavy && activeSurfEntry.ribs) {
      for (const rib of activeSurfEntry.ribs) {
        drawList.push({
          id: rib.id,
          pickId: rib.id,
          label: rib.label,
          mesh: rib.mesh,
          color3D: [0.92, 0.87, 0.76],
          opacity: 0.96,
          visible: true,
          shininess: 28,
          priority: 1.4,
        });
      }
    } else if (isRibs && activeSurfEntry.ribs) {
      for (const rib of activeSurfEntry.ribs) {
        drawList.push({
          id: rib.id,
          pickId: rib.id,
          label: rib.label,
          mesh: rib.mesh,
          color3D: [0.92, 0.87, 0.76],
          opacity: 0.96,
          visible: true,
          shininess: 28,
          priority: 1.4,
        });
      }
    } else if (isCylinder && activeSurfEntry.core) {
      drawList.push({
        id: activeSurfEntry.core.id,
        pickId: activeSurfEntry.core.id,
        label: activeSurfEntry.core.label,
        mesh: activeSurfEntry.core.mesh,
        color3D: [0.91, 0.86, 0.76],
        opacity: 0.95,
        visible: true,
        shininess: 24,
        priority: 1.4,
      });
    } else if (isProcSurf && activeSurfEntry.bones?.length > 0) {
      for (const bone of activeSurfEntry.bones) {
        drawList.push({
          id: bone.id,
          pickId: bone.id,
          label: bone.label,
          mesh: bone.mesh,
          color3D: [0.92, 0.87, 0.76],
          opacity: 0.95,
          visible: true,
          shininess: 26,
          priority: 1.4,
        });
      }
    }
  }

  // Piezas visuales del transductor + plano de corte + debug físico
  if (displayPacket) {

    const pModel = probeMeshes[labState.tx.probeType] || probeMeshes.linear;
    const addProbePart = (id, localMesh, color3D, extra = {}) => {
      drawList.push({
        id,
        pickId: id,
        mesh: transformLocalToWorldMesh(localMesh, displayPacket.pose, 1.0),
        color3D,
        opacity: 1.0,
        visible: true,
        shininess: 36,
        priority: 4.0,
        ...extra,
      });
    };
    const isPaper = labState.theme === "paper";
    addProbePart("probe_body", pModel.body, probeBodyCol, { shininess: 48 });
    addProbePart("probe_lens", pModel.lens, isPaper ? [0.24, 0.28, 0.34] : [0.20, 0.24, 0.30], { shininess: 62 });
    addProbePart("probe_notch", pModel.notch, isPaper ? [0.90, 0.48, 0.04] : [0.98, 0.66, 0.10], { emissive: isPaper ? 0.25 : 0.48, shininess: 54 });
    addProbePart("probe_centerline", pModel.centerLine, isPaper ? [0.04, 0.62, 0.74] : [0.24, 0.96, 1.0], { emissive: isPaper ? 0.32 : 0.65 });
    addProbePart("probe_cable", pModel.cable, [0.16, 0.20, 0.26], { shininess: 20 });

    if (labState.showCutPlane) {
      drawList.push(
        ...buildCutPlaneDrawItems(displayPacket.pose, probeSpec, {
          depthMaxCm: probeSpec.defaultDepthCm,
          theme: labState.theme,
        })
      );
    }

    if (labState.showPhysicsDebug) {
      drawList.push(...buildPhysicsDebug3DItems(displayPacket));
    }

    // Flecha ámbar sobre la superficie indicando la dirección del notch (+markDir) · F1-T06
    drawList.push(...buildNotchSurfaceArrowDrawItems(displayPacket));

    // Guía 3D (Gizmo tipo Blender) sobre el transductor para la maniobra activa · F1-T08
    if (["slide", "rotate", "tilt", "rock", "compress"].includes(labState.touchMode)) {
      drawList.push(
        ...buildProbeGizmoItems(
          displayPacket.pose,
          labState.touchMode,
          {
            slideX: labState.slideSliderA,
            slideY: labState.slideSliderB,
            rotate: labState.tx.rotateDeg,
            tilt: labState.tx.tiltDeg,
            rock: labState.tx.rockDeg,
            compress: labState.tx.compressPct,
          },
          1.0,
          {
            gizmoMode: "isolated",
            gizmoScale: 0.92,
            gizmoOpacity: 0.94,
          }
        )
      );
    }
  }

  // 3. Mano pieza a pieza + Antebrazo (sin brazo/húmero; 4 capas anatómicas aislables + Motor Procedural M-PRO-22/28)
  let procDyn = evaluateProceduralDynamics(null, displayPacket, labState.procedural);
  const customKeys = Object.keys(labState.colorOverrides || {});
  if (labState.mode === "hand") {
    labState.handJoints.handedness = labState.handedness;
    handResult = solveIsolatedArmHandFK(labState.handJoints, {
      anchorAtWrist: true,
      operatorProfile: labState.operatorProfile,
    });
    procDyn = evaluateProceduralDynamics(handResult, null, labState.procedural);
    const coupledColors = deriveCoupledHandColors(pal.rgbByStructure, {
      skinWarmth: procDyn.skinWarmth,
      vascularity: procDyn.vascularity01,
      couplingEnabled: labState.colorCoupling !== false,
      customKeys,
      isLight: pal.isLight,
    });
    drawList.push(
      ...buildHandBiomechanicsDrawItems(handResult, {
        visualMode: labState.handVisualMode,
        layers: labState.handLayers,
        showArm: Boolean(labState.showForearmInHand),
        showUpperArm: false,
        handedness: labState.handedness,
        theme: labState.theme,
        colorOverrides: coupledColors,
        skinOpacity: labState.handLayers.skinTranslucent ? labState.skinOpacityPct / 100 : undefined,
        skinShininess: labState.skinShininess,
        skinOutline: labState.skinOutline,
        fcoHandSkin: labState.useFcoMesh ? fcoHandSkin : null,
        useFcoMesh: labState.useFcoMesh,
        individualAnatomyPicking: true,
        procedural: procDyn,
      })
    );
  } else if (labState.mode === "integrated" && displayPacket) {
    const warmKey = `${labState.mode}|${labState.surfaceId}|${labState.gripId}|${labState.handedness}|${labState.tx.probeType}|${labState.operatorProfile}`;
    if (warmKey !== lastWarmKey) {
      lastWarmHandJoints = null;
      lastWarmKey = warmKey;
    }
    handResult = solveHandCoupledToTransducer(
      displayPacket,
      labState.gripId,
      activeSurface,
      {
        handedness: labState.handedness,
        probeType: labState.tx.probeType,
        operatorProfile: labState.operatorProfile,
        useFcoRig: Boolean(labState.useFcoMesh && fcoHandSkin),
        fastInteractive: isInteractiveDrag && Boolean(lastWarmHandJoints),
        warmStartJoints: lastWarmHandJoints,
        preferInitialContinuity: Boolean(lastWarmHandJoints),
      }
    );
    lastWarmHandJoints = handResult.joints;
    procDyn = evaluateProceduralDynamics(handResult, displayPacket, labState.procedural);
    const coupledColors = deriveCoupledHandColors(pal.rgbByStructure, {
      skinWarmth: procDyn.skinWarmth,
      vascularity: procDyn.vascularity01,
      couplingEnabled: labState.colorCoupling !== false,
      customKeys,
      isLight: pal.isLight,
    });
    const deferSubLayers = false;
    drawList.push(
      ...buildHandBiomechanicsDrawItems(handResult, {
        visualMode: labState.handVisualMode,
        layers: labState.handLayers,
        showArm: Boolean(labState.showForearmInIntegrated),
        showUpperArm: false,
        handedness: labState.handedness,
        theme: labState.theme,
        colorOverrides: coupledColors,
        skinOpacity: labState.handLayers.skinTranslucent ? labState.skinOpacityPct / 100 : undefined,
        skinShininess: labState.skinShininess,
        skinOutline: labState.skinOutline,
        fcoHandSkin: labState.useFcoMesh ? fcoHandSkin : null,
        useFcoMesh: labState.useFcoMesh,
        individualAnatomyPicking: true,
        probePose: displayPacket.pose,
        probeType: labState.tx.probeType,
        surfaceField: activeSurface,
        procedural: procDyn,
        deferSubLayers,
      })
    );
  }
  updateProceduralTelemetry(procDyn);

  lastDisplayPacket = displayPacket;
  const effInk = procDyn.inkWidthScale * (labState.renderStyle === "anime" ? 1.15 : 1.0);
  cachedScene = { drawList, beamPose, probeSpec, procDyn, effInk, pal, displayPacket, handResult };
  viewport.render({
    camera: labState.camera,
    drawList: getVfxDrawList(drawList),
    beamPose,
    probeSpec,
    depthCm: probeSpec.defaultDepthCm,
    showBeam: false,
    showCenterLine: Boolean(beamPose),
    sliceCut3D: false,
    showSliceContours3D: false,
    visualStyle: labState.renderStyle || "hyrule",
    showInk: procDyn.inkWidthScale > 0.02,
    inkWidthScale: effInk,
    detailStrength: procDyn.detailStrength,
    lightPreset: labState.lightPreset || "dramatic",
    clearColor: pal.clearColor,
    maxDpr: isInteractiveDrag ? 1.35 : 2.0,
    fastOutlineMode: isInteractiveDrag,
  });
  labAxisGizmo?.render(viewport.lastCamBasis);

  updateHud(displayPacket, handResult);
  if (!isInteractiveDrag && labState.mode !== "transducer") {
    refreshAtlasNetterIndex(drawList);
    updateActiveMusclesMonitor(handResult, procDyn);
  }
  if (displayPacket && labState.mode !== "hand") {
    renderNotchScreen(displayPacket, probeSpec);
  }

  if (
    !opts?.directInteract &&
    contactPacket &&
    labState.mode !== "hand" &&
    labState.smoothingEnabled &&
    !poseSmoother.isSettled(contactPacket.pose)
  ) {
    scheduleSmoothTick();
  } else {
    cancelSmoothTick();
  }
}

// =============================================================================
// EVENTOS DE INTERFAZ Y CÁMARA 3D
// =============================================================================
function setMode(nextMode) {
  cancelSmoothTick();
  poseSmoother.reset(null);
  labState.mode = nextMode;
  const preset = CAMERA_PRESETS[nextMode];
  labState.camera = {
    yaw: preset.yaw,
    pitch: preset.pitch,
    quat: quatFromYawPitch(preset.yaw, preset.pitch),
    distance: preset.distance,
    target: [...preset.target],
  };
  syncPanels();
  syncTouchDockUi();
  renderFrame();
}

$("tab-transducer").addEventListener("click", () => setMode("transducer"));
$("tab-hand").addEventListener("click", () => setMode("hand"));
$("tab-integrated").addEventListener("click", () => setMode("integrated"));

$("btn-cut-plane").addEventListener("click", () => {
  labState.showCutPlane = !labState.showCutPlane;
  syncPanels();
  renderFrame();
});

$("btn-debug-physics").addEventListener("click", () => {
  labState.showPhysicsDebug = !labState.showPhysicsDebug;
  syncPanels();
  renderFrame();
});

$("btn-toggle-forearm")?.addEventListener("click", () => {
  if (labState.mode === "hand") {
    labState.showForearmInHand = !labState.showForearmInHand;
    setStatusHint(labState.showForearmInHand ? "Antebrazo visible (Modo 2)" : "Antebrazo oculto (Modo 2)");
  } else if (labState.mode === "integrated") {
    labState.showForearmInIntegrated = !labState.showForearmInIntegrated;
    setStatusHint(labState.showForearmInIntegrated ? "Antebrazo visible (Integración)" : "Antebrazo oculto (Integración)");
  }
  syncPanels();
  renderFrame();
});

$("btn-toggle-sidebar")?.addEventListener("click", () => {
  labState.sidebarHidden = !labState.sidebarHidden;
  syncPanels();
  renderFrame();
});

function setStatusHint(msg) {
  const el = $("stage-hint");
  if (el) el.textContent = msg;
}

function applyPaletteToUi() {
  const pal = resolveLabPalette(labState.paletteId, labState.colorOverrides, {
    brightnessScale: (labState.sceneBrightnessPct ?? 94) / 100,
  });
  const root = document.documentElement;
  labState.theme = pal.visualStyle;
  root.setAttribute("data-theme", pal.visualStyle);
  const u = pal.uiTokens;
  root.style.setProperty("--bg-app", u.bgApp);
  root.style.setProperty("--surface-panel", u.surfacePanel);
  root.style.setProperty("--surface-card", u.surfaceCard);
  root.style.setProperty("--surface-elev", u.surfaceElev);
  root.style.setProperty("--border-subtle", u.borderSubtle);
  root.style.setProperty("--border-strong", u.borderStrong);
  root.style.setProperty("--text-primary", u.textPrimary);
  root.style.setProperty("--text-secondary", u.textSecondary);
  root.style.setProperty("--text-muted", u.textMuted);
  root.style.setProperty("--accent", u.accent);
  root.style.setProperty("--accent-soft", u.accentSoft);
  const lbl = $("lbl-palette-name");
  if (lbl) lbl.textContent = pal.label;

  $("btn-comfort-dark")?.classList.toggle("is-active", !pal.isLight);
  $("btn-comfort-light")?.classList.toggle("is-active", Boolean(pal.isLight));
  document.querySelectorAll(".palette-chip").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.palette === pal.id);
  });
  document.querySelectorAll("[data-render-style]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.renderStyle === labState.renderStyle);
  });
  document.querySelectorAll("[data-light-preset]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.lightPreset === labState.lightPreset);
  });
  const curSkinHex = (pal.hexByStructure.skin || "").toLowerCase();
  document.querySelectorAll("[data-skin-tone]").forEach((b) => {
    b.classList.toggle("is-active", (b.dataset.skinHex || "").toLowerCase() === curSkinHex);
  });
  for (const s of CUSTOMIZABLE_STRUCTURES) {
    const inp = $(`col-ov-${s.id}`);
    if (inp) inp.value = pal.hexByStructure[s.id];
  }
  const brEl = $("sl-scene-brightness");
  const brVal = $("val-scene-brightness");
  if (brEl) brEl.value = String(labState.sceneBrightnessPct);
  if (brVal) brVal.textContent = `${labState.sceneBrightnessPct}%`;
  const skEl = $("sl-skin-opacity");
  const skVal = $("val-skin-opacity");
  if (skEl) skEl.value = String(labState.skinOpacityPct);
  if (skVal) skVal.textContent = `${labState.skinOpacityPct}%`;
  const skIntEl = $("sl-hand-skin-layer-int");
  const skIntVal = $("val-hand-skin-layer-int");
  if (skIntEl) skIntEl.value = String(labState.skinOpacityPct);
  if (skIntVal) skIntVal.textContent = `${labState.skinOpacityPct}%`;
  const shEl = $("sl-skin-shininess");
  const shVal = $("val-skin-shininess");
  if (shEl) shEl.value = String(labState.skinShininess);
  if (shVal) shVal.textContent = String(labState.skinShininess);
  const soEl = $("chk-skin-outline");
  if (soEl) soEl.checked = Boolean(labState.skinOutline);
  const ccEl = $("chk-color-coupling");
  if (ccEl) ccEl.checked = labState.colorCoupling !== false;
}

function syncProceduralUi() {
  const p = labState.procedural || createDefaultProceduralParams();
  const lbl = $("lbl-proc-summary");
  if (lbl) lbl.textContent = p.label || (PROCEDURAL_PRESETS[p.id]?.label ?? "Custom");
  document.querySelectorAll("[data-proc-preset]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.procPreset === p.id);
  });
  const setS = (id, vId, v, suffix = "%") => {
    const el = $(id); const ve = $(vId);
    if (el) el.value = String(v);
    if (ve) ve.textContent = `${Math.round(v)}${suffix}`;
  };
  setS("sl-proc-muscle", "val-proc-muscle", Math.round((p.muscleScale ?? 1) * 100));
  setS("sl-proc-bone", "val-proc-bone", Math.round((p.boneCaliber ?? 1) * 100));
  setS("sl-proc-tendon", "val-proc-tendon", Math.round((p.tendonRelief ?? 1) * 100));
  setS("sl-proc-forearm", "val-proc-forearm", Math.round((p.forearmScale ?? 1) * 100));
  setS("sl-proc-skin-pad", "val-proc-skin-pad", Math.round((p.skinPaddingScale ?? 1) * 100));
  setS("sl-proc-skin-relief", "val-proc-skin-relief", Math.round(p.skinRelief ?? 55));
  setS("sl-proc-hypo", "val-proc-hypo", Math.round((p.hypodermisScale ?? 1) * 100));
  setS("sl-proc-dermis", "val-proc-dermis", Math.round((p.dermisScale ?? 1) * 100));
  setS("sl-proc-warmth", "val-proc-warmth", Math.round(p.skinWarmth ?? 0), "");
  setS("sl-proc-vasc", "val-proc-vasc", Math.round(p.vascularity ?? 35));
  setS("sl-proc-detail", "val-proc-detail", Math.round(p.detailPct ?? 85));
  setS("sl-proc-ink", "val-proc-ink", Math.round(p.inkPct ?? 90));
  if ($("chk-proc-auto-align")) $("chk-proc-auto-align").checked = p.autoAlignSkin !== false;
  if ($("chk-proc-contraction")) $("chk-proc-contraction").checked = p.liveContraction !== false;
  if ($("chk-proc-squish")) $("chk-proc-squish").checked = p.padSquish !== false;
}

function updateProceduralTelemetry(dyn) {
  const el = $("lbl-proc-telemetry");
  if (!el || !dyn) return;
  const th = Math.round((dyn.activations?.thenar || 0) * 100);
  const io = Math.round((dyn.activations?.interossei || 0) * 100);
  const lift = Number(dyn.skinCoupling?.dorsumLiftMm ?? 0);
  const liftStr = `${lift >= 0 ? "+" : ""}${lift.toFixed(1)}mm`;
  el.textContent = `Tenar ${th}% · Interós. ${io}% · Piel ${liftStr} · #${dyn.seed || 0}`;
}

function initProceduralControls() {
  document.querySelectorAll("[data-proc-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = PROCEDURAL_PRESETS[btn.dataset.procPreset];
      if (!preset) return;
      labState.procedural = { ...preset };
      savePalettePrefs();
      syncProceduralUi();
      renderFrame();
      setStatusHint(`Perfil procedural: ${preset.label}`);
    });
  });

  $("btn-proc-random")?.addEventListener("click", () => {
    const nextSeed = ((labState.procedural?.seed || 0) * 37 + 137 + (Date.now() % 89)) % 9999 + 1;
    labState.procedural = generateProceduralHandVariant(nextSeed);
    savePalettePrefs();
    syncProceduralUi();
    renderFrame();
    setStatusHint(`Variante procedural: ${labState.procedural.label}`);
  });

  const bindPctSlider = (id, key, isScale = false) => {
    $(id)?.addEventListener("input", (e) => {
      const val = Number(e.target.value);
      labState.procedural = {
        ...labState.procedural,
        id: "custom",
        label: "Personalizado",
        [key]: isScale ? Number((val / 100).toFixed(2)) : val,
      };
      savePalettePrefs();
      syncProceduralUi();
      scheduleRender({ sceneDirty: true, directInteract: true, interactiveDrag: true });
    });
  };
  bindPctSlider("sl-proc-muscle", "muscleScale", true);
  bindPctSlider("sl-proc-bone", "boneCaliber", true);
  bindPctSlider("sl-proc-tendon", "tendonRelief", true);
  bindPctSlider("sl-proc-forearm", "forearmScale", true);
  bindPctSlider("sl-proc-skin-pad", "skinPaddingScale", true);
  bindPctSlider("sl-proc-skin-relief", "skinRelief", false);
  bindPctSlider("sl-proc-hypo", "hypodermisScale", true);
  bindPctSlider("sl-proc-dermis", "dermisScale", true);
  bindPctSlider("sl-proc-warmth", "skinWarmth", false);
  bindPctSlider("sl-proc-vasc", "vascularity", false);
  bindPctSlider("sl-proc-detail", "detailPct", false);
  bindPctSlider("sl-proc-ink", "inkPct", false);

  $("chk-proc-auto-align")?.addEventListener("change", (e) => {
    labState.procedural = { ...labState.procedural, autoAlignSkin: e.target.checked };
    savePalettePrefs();
    renderFrame();
  });
  $("chk-proc-contraction")?.addEventListener("change", (e) => {
    labState.procedural = { ...labState.procedural, liveContraction: e.target.checked };
    savePalettePrefs();
    renderFrame();
  });
  $("chk-proc-squish")?.addEventListener("change", (e) => {
    labState.procedural = { ...labState.procedural, padSquish: e.target.checked };
    savePalettePrefs();
    renderFrame();
  });
  syncProceduralUi();
}

function buildPaletteAndShortcutMenus() {
  // Confort visual rápido: oscuro descansado vs claro editorial
  $("btn-comfort-dark")?.addEventListener("click", () => {
    labState.paletteId = DEFAULT_PALETTE_ID;
    labState.colorOverrides = {};
    labState.sceneBrightnessPct = 94;
    labState.lightPreset = "dramatic";
    savePalettePrefs();
    applyPaletteToUi();
    renderFrame();
    setStatusHint("Modo oscuro descansado: Obsidiana Cel");
  });
  $("btn-comfort-light")?.addEventListener("click", () => {
    labState.paletteId = "netter";
    labState.colorOverrides = {};
    labState.sceneBrightnessPct = 98;
    labState.lightPreset = "anatomical";
    savePalettePrefs();
    applyPaletteToUi();
    renderFrame();
    setStatusHint("Modo claro editorial: Lámina Netter");
  });

  // Nivel 0: selector de los 5 estilos (Cel-Shading / Anime / Estudio Mate / Lámina / Atlas HD)
  document.querySelectorAll("[data-render-style]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.renderStyle;
      if (!["hyrule", "anime", "studio", "paper", "atlas"].includes(next)) return;
      labState.renderStyle = next;
      savePalettePrefs();
      applyPaletteToUi();
      renderFrame();
    });
  });

  // Iluminación 3D
  document.querySelectorAll("[data-light-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.lightPreset;
      if (!["dramatic", "anatomical", "soft"].includes(next)) return;
      labState.lightPreset = next;
      savePalettePrefs();
      applyPaletteToUi();
      renderFrame();
      setStatusHint(`Iluminación 3D: ${btn.textContent}`);
    });
  });

  $("sl-scene-brightness")?.addEventListener("input", (e) => {
    labState.sceneBrightnessPct = Number(e.target.value);
    const v = $("val-scene-brightness");
    if (v) v.textContent = `${labState.sceneBrightnessPct}%`;
    savePalettePrefs();
    scheduleRender({ sceneDirty: true, directInteract: true, interactiveDrag: true });
  });

  // Nivel 1: 12 paletas editoriales (oscuras primero para confort ocular)
  const pGrid = $("palette-grid");
  if (pGrid) {
    pGrid.innerHTML = "";
    const sortedPals = [
      ...Object.values(LAB_PALETTES).filter((p) => !p.isLight),
      ...Object.values(LAB_PALETTES).filter((p) => p.isLight),
    ];
    for (const p of sortedPals) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "palette-chip";
      btn.dataset.palette = p.id;
      btn.title = p.desc;
      btn.innerHTML = `
        <div class="palette-swatches">
          <div style="background:${p.colors.canvasBg}"></div>
          <div style="background:${p.colors.skin}"></div>
          <div style="background:${p.colors.bone}"></div>
          <div style="background:${p.ui.accent}"></div>
        </div>
        <span>${p.label}</span>
      `;
      btn.addEventListener("click", () => {
        labState.paletteId = p.id;
        labState.colorOverrides = {};
        savePalettePrefs();
        applyPaletteToUi();
        renderFrame();
        setStatusHint(`Paleta activa: ${p.label}`);
      });
      pGrid.appendChild(btn);
    }
  }

  // Acabado de piel mano (5 tonos no-pálidos curados para Cel-Shading)
  const toneRow = $("skin-tone-row");
  if (toneRow) {
    toneRow.innerHTML = "";
    for (const tone of HAND_SKIN_TONES) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn";
      b.dataset.skinTone = tone.id;
      b.dataset.skinHex = tone.hex;
      b.style.display = "inline-flex";
      b.style.alignItems = "center";
      b.style.gap = "5px";
      b.style.padding = "3px 7px";
      b.style.fontSize = "10.5px";
      b.innerHTML = `<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${tone.hex};border:1px solid rgba(0,0,0,0.28);"></span>${tone.label}`;
      b.addEventListener("click", () => {
        labState.colorOverrides.skin = tone.hex;
        savePalettePrefs();
        applyPaletteToUi();
        renderFrame();
        setStatusHint(`Tono de piel: ${tone.label}`);
      });
      toneRow.appendChild(b);
    }
  }

  // Nivel 2: 14 selectores libres por estructura
  const list = $("color-override-list");
  if (list) {
    list.innerHTML = "";
    for (const s of CUSTOMIZABLE_STRUCTURES) {
      const row = document.createElement("label");
      row.className = "color-item";
      row.htmlFor = `col-ov-${s.id}`;
      row.innerHTML = `<span>${s.label}</span><input id="col-ov-${s.id}" type="color" />`;
      const inp = row.querySelector("input");
      inp.addEventListener("input", () => {
        labState.colorOverrides[s.id] = inp.value;
        savePalettePrefs();
        scheduleRender({ sceneDirty: true, directInteract: true, interactiveDrag: true });
        setStatusHint(`Color personalizado · ${s.label}: ${inp.value}`);
      });
      list.appendChild(row);
    }
  }

  const syncSkinOpacity = (pct) => {
    labState.skinOpacityPct = Math.max(10, Math.min(100, Number(pct) || 52));
    const skEl = $("sl-skin-opacity");
    const skVal = $("val-skin-opacity");
    if (skEl) skEl.value = String(labState.skinOpacityPct);
    if (skVal) skVal.textContent = `${labState.skinOpacityPct}%`;
    const skIntEl = $("sl-hand-skin-layer-int");
    const skIntVal = $("val-hand-skin-layer-int");
    if (skIntEl) skIntEl.value = String(labState.skinOpacityPct);
    if (skIntVal) skIntVal.textContent = `${labState.skinOpacityPct}%`;
    if (labState.skinOpacityPct >= 95 && labState.handLayers.skin) {
      labState.handLayers.skinTranslucent = false;
    } else if (labState.handLayers.skin && (labState.handLayers.bones || labState.handLayers.joints || labState.handLayers.ligaments || labState.handLayers.tendons || labState.handLayers.muscles)) {
      labState.handLayers.skinTranslucent = true;
    }
    savePalettePrefs();
    scheduleRender({ sceneDirty: true, directInteract: true, interactiveDrag: true });
  };
  $("sl-skin-opacity")?.addEventListener("input", (e) => syncSkinOpacity(e.target.value));
  $("sl-hand-skin-layer-int")?.addEventListener("input", (e) => syncSkinOpacity(e.target.value));

  $("sl-skin-shininess")?.addEventListener("input", (e) => {
    labState.skinShininess = Number(e.target.value);
    const v = $("val-skin-shininess");
    if (v) v.textContent = String(labState.skinShininess);
    savePalettePrefs();
    scheduleRender({ sceneDirty: true, directInteract: true, interactiveDrag: true });
  });

  $("chk-skin-outline")?.addEventListener("change", (e) => {
    labState.skinOutline = Boolean(e.target.checked);
    savePalettePrefs();
    renderFrame();
  });

  $("chk-color-coupling")?.addEventListener("change", (e) => {
    labState.colorCoupling = Boolean(e.target.checked);
    savePalettePrefs();
    renderFrame();
    setStatusHint(labState.colorCoupling ? "Colores asociados acoplados" : "Colores independientes");
  });

  $("btn-reset-colors")?.addEventListener("click", () => {
    labState.paletteId = DEFAULT_PALETTE_ID;
    labState.colorOverrides = {};
    labState.colorCoupling = true;
    labState.skinOpacityPct = 52;
    labState.skinShininess = 20;
    labState.skinOutline = true;
    labState.sceneBrightnessPct = 94;
    labState.lightPreset = "dramatic";
    labState.renderStyle = "hyrule";
    savePalettePrefs();
    applyPaletteToUi();
    renderFrame();
    setStatusHint("Gráfica restaurada a Obsidiana Cel (oscuro)");
  });

initProceduralControls();

  // Tabla de atajos
  const st = $("shortcut-table");
  if (st) {
    st.innerHTML = KEYBOARD_SHORTCUTS.map(
      (s) => `<tr><td>${s.key}</td><td>${s.label}</td><td style="text-align:right;font-size:10.5px;">${s.detail}</td></tr>`
    ).join("");
  }
}

$("btn-reset").addEventListener("click", () => {
  labState.tx = createTransducerState({ probeType: labState.tx.probeType, compressPct: 12 });
  labState.slideSliderA = 0;
  labState.slideSliderB = 0;
  labState.surfaceAngleDeg = surfaceRegistry.setInclinedAngle(15);
  labState.surfaceRespPct = 0;
  labState.touchMode = "orbit";
  labState.showForearmInHand = true;
  if ($("chk-show-forearm-hand")) $("chk-show-forearm-hand").checked = true;
  labState.showForearmInIntegrated = false;
  if ($("chk-show-forearm-int")) $("chk-show-forearm-int").checked = false;
  labState.handedness = "left";
  labState.handJoints = createNeutralHandJoints({ handedness: "left" });
  if (isProceduralSurfaceId(labState.surfaceId)) {
    surfaceRegistry.applyProceduralPreset(labState.surfaceId);
  }
  labState.procedural = createDefaultProceduralParams();
  savePalettePrefs();
  syncProceduralUi();
  labState.handLayers = {
    bones: true,
    joints: true,
    ligaments: true,
    tendons: true,
    muscles: true,
    vessels: true,
    nerves: false,
    softTissues: true,
    hypodermis: false,
    dermis: false,
    skin: true,
    skinTranslucent: true,
  };
  syncTransducerSliders();
  const setSlider = (id, val, txtId, txt) => {
    const el = $(id);
    if (el) el.value = String(val);
    const t = $(txtId);
    if (t) t.textContent = txt;
  };
  setSlider("sl-surface-angle", 15, "val-surface-angle", "15°");
  setSlider("sl-surface-resp", 0, "val-surface-resp", "0%");
  setSlider("sl-prono", 0, "val-prono", "0°");
  setSlider("sl-wrist-fe", 0, "val-wrist-fe", "0°");
  setSlider("sl-wrist-ru", 0, "val-wrist-ru", "0°");
  setSlider("sl-elbow", 90, "val-elbow", "90°");
  setSlider("sl-sh-flex", 15, "val-sh-flex", "15°");
  setSlider("sl-sh-abd", 18, "val-sh-abd", "18°");
  setSlider("sl-sh-rot", 0, "val-sh-rot", "0°");
  setSlider("sl-arch", 10, "val-arch", "10°");
  if ($("sel-hand-preset")) $("sel-hand-preset").value = "neutral";
  setMode(labState.mode);
  setStatusHint("Escena, capas y controles reiniciados");
});

// Selector de superficie base (Plano 0..Nivel 7 + Nivel 8 Procedural) · F1-S01..S08
document.querySelectorAll("[data-surface]").forEach((btn) => {
  btn.addEventListener("click", () => {
    labState.surfaceId = btn.dataset.surface;
    if (isProceduralSurfaceId(labState.surfaceId)) {
      surfaceRegistry.applyProceduralPreset(labState.surfaceId);
    }
    cancelSmoothTick();
    poseSmoother.reset(null);
    syncPanels();
    renderFrame(0);
  });
});

// Controles procedurales en vivo de superficie (F1-S08)
const bindProcSurfSlider = (id, valId, fmt, onChange) => {
  const el = $(id);
  const vEl = $(valId);
  if (!el) return;
  el.addEventListener("input", () => {
    const n = Number(el.value);
    if (vEl) vEl.textContent = fmt(n);
    onChange(n);
    scheduleRender({ sceneDirty: true, directInteract: true, interactiveDrag: true });
  });
};
bindProcSurfSlider("sl-surf-curv-u", "val-surf-curv-u", (v) => `${v >= 0 ? "+" : ""}${v}%`, (v) => {
  surfaceRegistry.setProceduralParams({ curvatureU: v / 100 });
});
bindProcSurfSlider("sl-surf-curv-v", "val-surf-curv-v", (v) => `${v >= 0 ? "+" : ""}${v}%`, (v) => {
  surfaceRegistry.setProceduralParams({ curvatureV: v / 100 });
});
bindProcSurfSlider("sl-surf-bone", "val-surf-bone", (v) => `${v}%`, (v) => {
  surfaceRegistry.setProceduralParams({ boneRidgeStrength: v / 100 });
});
bindProcSurfSlider("sl-surf-soft", "val-surf-soft", (v) => `${v}%`, (v) => {
  surfaceRegistry.setProceduralParams({ softness01: v / 100 });
});

// Selector de lateralidad Mano Derecha / Mano Izquierda (M-PRO-30)
document.querySelectorAll("[data-handedness]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextSide = btn.dataset.handedness === "left" ? "left" : "right";
    if (labState.handedness === nextSide) return;
    labState.handedness = nextSide;
    labState.handJoints.handedness = nextSide;
    lastWarmHandJoints = null;
    syncPanels();
    renderFrame(0, { directInteract: true });
    setStatusHint(nextSide === "left" ? "Mano izquierda tomando el transductor" : "Mano derecha tomando el transductor");
  });
});

$("sl-surface-angle").addEventListener("input", (e) => {
  const angle = Number(e.target.value);
  labState.surfaceAngleDeg = surfaceRegistry.setInclinedAngle(angle);
  $("val-surface-angle").textContent = `${labState.surfaceAngleDeg}°`;
  $("lbl-surface-type").textContent = `Inclinado ${labState.surfaceAngleDeg}°`;
  $("lbl-surface-badge").textContent = `Nivel 1 · Inclinado ${labState.surfaceAngleDeg}°`;
  renderFrame(0);
});

$("sl-surface-resp").addEventListener("input", (e) => {
  const pct = Number(e.target.value);
  labState.surfaceRespPct = pct;
  surfaceRegistry.setThoraxInspiration(pct / 100);
  $("val-surface-resp").textContent = `${pct}%`;
  $("lbl-surface-type").textContent = `Tórax Real (${pct}%)`;
  $("lbl-surface-badge").textContent = `Nivel 7 · Tórax (${pct}%)`;
  renderFrame(0);
});

// Botones de tipo de sonda
document.querySelectorAll("[data-probe]").forEach((btn) => {
  btn.addEventListener("click", () => {
    labState.tx.probeType = btn.dataset.probe;
    document.querySelectorAll("[data-probe]").forEach((b) => b.classList.toggle("is-active", b === btn));
    const sp = PROBE_SPECS[labState.tx.probeType];
    $("lbl-probe-type").textContent = `${sp.name} ${sp.footprintWidthCm}cm`;
    renderFrame();
  });
});

// Selector de convención de pantalla del marcador (F1-T06)
document.querySelectorAll("[data-convention]").forEach((btn) => {
  btn.addEventListener("click", () => {
    labState.screenConvention = btn.dataset.convention;
    document.querySelectorAll("[data-convention]").forEach((b) => {
      b.classList.toggle("is-active", b === btn);
    });
    renderFrame();
  });
});

// Marco Local vs Anatómico
document.querySelectorAll("[data-slide-frame]").forEach((btn) => {
  btn.addEventListener("click", () => {
    labState.tx.slideFrame = btn.dataset.slideFrame;
    document.querySelectorAll("[data-slide-frame]").forEach((b) => b.classList.toggle("is-active", b === btn));
    renderFrame();
  });
});

// Sliders del Transductor (activan también la guía 3D correspondiente sobre la sonda · F1-T08)
const bindTxSlider = (id, valId, fmt, onChange, gizmoMode = null) => {
  const el = $(id);
  const vEl = $(valId);
  el.addEventListener("input", () => {
    const n = Number(el.value);
    vEl.textContent = fmt(n);
    onChange(n);
    if (gizmoMode && labState.touchMode !== gizmoMode) {
      labState.touchMode = gizmoMode;
      syncTouchDockUi();
      const guide = TOUCH_MODE_GUIDES[gizmoMode];
      if (guide) setStatusHint(guide);
    }
    scheduleRender({ sceneDirty: true, directInteract: true, interactiveDrag: true });
  });
};
bindTxSlider("sl-slide-u", "val-slide-u", (v) => `${v.toFixed(1)} cm`, (v) => (labState.slideSliderA = v), "slide");
bindTxSlider("sl-slide-v", "val-slide-v", (v) => `${v.toFixed(1)} cm`, (v) => (labState.slideSliderB = v), "slide");
bindTxSlider("sl-rotate", "val-rotate", (v) => `${v}°`, (v) => (labState.tx.rotateDeg = v), "rotate");
bindTxSlider("sl-tilt", "val-tilt", (v) => `${v}°`, (v) => (labState.tx.tiltDeg = v), "tilt");
bindTxSlider("sl-rock", "val-rock", (v) => `${v}°`, (v) => (labState.tx.rockDeg = v), "rock");
bindTxSlider("sl-compress", "val-compress", (v) => `${v}%`, (v) => (labState.tx.compressPct = v), "compress");

$("chk-gel").addEventListener("change", (e) => {
  labState.tx.useGel = e.target.checked;
  renderFrame();
});
$("chk-snap-rot").addEventListener("change", (e) => {
  labState.tx.snapRotate = e.target.checked;
  renderFrame();
});
$("chk-smooth").addEventListener("change", (e) => {
  labState.smoothingEnabled = e.target.checked;
  poseSmoother.setEnabled(labState.smoothingEnabled);
  if (!labState.smoothingEnabled) cancelSmoothTick();
  renderFrame(0);
});

// Agarre y visualización de mano
document.querySelectorAll("[data-grip]").forEach((btn) => {
  btn.addEventListener("click", () => {
    labState.gripId = btn.dataset.grip;
    document.querySelectorAll("[data-grip]").forEach((b) => b.classList.toggle("is-active", b === btn));
    renderFrame();
  });
});
const syncLayerCheckboxes = () => {
  const L = labState.handLayers;
  for (const [id, key] of [
    ["chk-layer-bones", "bones"], ["chk-layer-bones-int", "bones"],
    ["chk-layer-joints", "joints"], ["chk-layer-joints-int", "joints"],
    ["chk-layer-ligaments", "ligaments"], ["chk-layer-ligaments-int", "ligaments"],
    ["chk-layer-tendons", "tendons"], ["chk-layer-tendons-int", "tendons"],
    ["chk-layer-muscles", "muscles"], ["chk-layer-muscles-int", "muscles"],
    ["chk-layer-vessels", "vessels"], ["chk-layer-vessels-int", "vessels"],
    ["chk-layer-nerves", "nerves"], ["chk-layer-nerves-int", "nerves"],
    ["chk-layer-hypodermis", "hypodermis"], ["chk-layer-hypodermis-int", "hypodermis"],
    ["chk-layer-dermis", "dermis"], ["chk-layer-dermis-int", "dermis"],
    ["chk-layer-skin", "skin"], ["chk-layer-skin-int", "skin"],
  ]) {
    const el = $(id);
    if (el) el.checked = Boolean(L[key]);
  }
};
for (const [id, key] of [
  ["chk-layer-bones", "bones"], ["chk-layer-bones-int", "bones"],
  ["chk-layer-joints", "joints"], ["chk-layer-joints-int", "joints"],
  ["chk-layer-ligaments", "ligaments"], ["chk-layer-ligaments-int", "ligaments"],
  ["chk-layer-tendons", "tendons"], ["chk-layer-tendons-int", "tendons"],
  ["chk-layer-muscles", "muscles"], ["chk-layer-muscles-int", "muscles"],
  ["chk-layer-vessels", "vessels"], ["chk-layer-vessels-int", "vessels"],
  ["chk-layer-nerves", "nerves"], ["chk-layer-nerves-int", "nerves"],
  ["chk-layer-hypodermis", "hypodermis"], ["chk-layer-hypodermis-int", "hypodermis"],
  ["chk-layer-dermis", "dermis"], ["chk-layer-dermis-int", "dermis"],
  ["chk-layer-skin", "skin"], ["chk-layer-skin-int", "skin"],
]) {
  $(id)?.addEventListener("change", (e) => {
    labState.handLayers[key] = e.target.checked;
    labState.handLayers.softTissues = Boolean(labState.handLayers.ligaments || labState.handLayers.tendons);
    const anySkin = Boolean(labState.handLayers.skin || labState.handLayers.dermis || labState.handLayers.hypodermis);
    labState.handLayers.skinTranslucent = anySkin && (
      labState.handLayers.bones || labState.handLayers.joints || labState.handLayers.ligaments || labState.handLayers.tendons || labState.handLayers.muscles || labState.handLayers.vessels || labState.handLayers.nerves
    );
    syncLayerCheckboxes();
    renderFrame();
  });
}

document.querySelectorAll("[data-hand-vis]").forEach((btn) => {
  btn.addEventListener("click", () => {
    labState.handVisualMode = btn.dataset.handVis;
    if (labState.handVisualMode === "skeleton") {
      labState.handLayers = { bones: true, joints: true, ligaments: false, tendons: false, muscles: false, softTissues: false, hypodermis: false, dermis: false, skin: false, skinTranslucent: false };
    } else if (labState.handVisualMode === "netter") {
      labState.handLayers = { bones: true, joints: true, ligaments: true, tendons: true, muscles: true, softTissues: true, hypodermis: false, dermis: false, skin: false, skinTranslucent: false };
    } else if (labState.handVisualMode === "organic") {
      labState.handLayers = { bones: false, joints: false, ligaments: false, tendons: false, muscles: false, softTissues: false, hypodermis: false, dermis: false, skin: true, skinTranslucent: false };
    } else {
      labState.handLayers = { bones: true, joints: true, ligaments: true, tendons: true, muscles: true, softTissues: true, hypodermis: false, dermis: false, skin: true, skinTranslucent: true };
    }
    syncLayerCheckboxes();
    document.querySelectorAll("[data-hand-vis]").forEach((b) => b.classList.toggle("is-active", b.dataset.handVis === labState.handVisualMode));
    renderFrame();
  });
});

// Controles de Mano Aislada (Modo 2)
$("sel-hand-preset").addEventListener("change", (e) => {
  const preset = HAND_PRESETS[e.target.value];
  if (!preset) return;
  labState.handJoints = JSON.parse(JSON.stringify(preset.joints));
  syncPanels();
  renderFrame();
});

$("sel-operator-profile")?.addEventListener("change", (e) => {
  labState.operatorProfile = e.target.value || "promedio";
  renderFrame();
});

// Carga asíncrona de la malla 3D de mano de FCO LAB (29,489 vértices · CC BY 4.0)
let fcoHandSkin = null;
fetch("../objetos/mano-biomecanica/assets/fco-hand.bin?v=20261221fco")
  .then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar fco-hand.bin`);
    return res.arrayBuffer();
  })
  .then((buf) => {
    fcoHandSkin = createFcoHandSkinInstance(parseFcoHandBinary(buf));
    renderFrame();
  })
  .catch((err) => {
    console.warn("No se pudo cargar fco-hand.bin; usando mano procedural:", err);
  });

const syncFcoMeshChecks = (checked) => {
  labState.useFcoMesh = Boolean(checked);
  const c1 = $("chk-fco-hand-mesh");
  const c2 = $("chk-fco-hand-mesh-int");
  if (c1) c1.checked = labState.useFcoMesh;
  if (c2) c2.checked = labState.useFcoMesh;
  renderFrame();
};
$("chk-fco-hand-mesh")?.addEventListener("change", (e) => syncFcoMeshChecks(e.target.checked));
$("chk-fco-hand-mesh-int")?.addEventListener("change", (e) => syncFcoMeshChecks(e.target.checked));
$("chk-show-forearm-hand")?.addEventListener("change", (e) => {
  labState.showForearmInHand = Boolean(e.target.checked);
  syncPanels();
  renderFrame();
});
$("chk-show-forearm-int")?.addEventListener("change", (e) => {
  labState.showForearmInIntegrated = Boolean(e.target.checked);
  syncPanels();
  renderFrame();
});

const bindHandSlider = (id, valId, key) => {
  const el = $(id);
  const vEl = $(valId);
  if (!el || !vEl) return;
  el.addEventListener("input", () => {
    const n = Number(el.value);
    labState.handJoints[key] = n;
    vEl.textContent = `${n}°`;
    renderFrame();
  });
};
bindHandSlider("sl-prono", "val-prono", "forearmPronoSup");
bindHandSlider("sl-wrist-fe", "val-wrist-fe", "wristFlexExt");
bindHandSlider("sl-wrist-ru", "val-wrist-ru", "wristRadUln");
bindHandSlider("sl-elbow", "val-elbow", "elbowFlex");
bindHandSlider("sl-sh-flex", "val-sh-flex", "shoulderFlexExt");
bindHandSlider("sl-sh-abd", "val-sh-abd", "shoulderAbdAdd");
bindHandSlider("sl-sh-rot", "val-sh-rot", "shoulderRot");
bindHandSlider("sl-arch", "val-arch", "palmarArch");

$("chk-sorl").addEventListener("change", (e) => {
  labState.handJoints.sorlCoupling = e.target.checked;
  renderFingerSliders();
  renderFrame();
});
$("chk-cmc-auto").addEventListener("change", (e) => {
  labState.handJoints.cmcAutoOpposition = e.target.checked;
  renderFingerSliders();
  renderFrame();
});

document.querySelectorAll("[data-finger]").forEach((btn) => {
  btn.addEventListener("click", () => {
    labState.activeFinger = btn.dataset.finger;
    document.querySelectorAll("[data-finger]").forEach((b) => b.classList.toggle("is-active", b === btn));
    renderFingerSliders();
  });
});

// =============================================================================
// INTERACCIÓN TÁCTIL / S-PEN Y CÁMARA 3D (TAB-03)
// =============================================================================
function syncTransducerSliders() {
  const setVal = (id, v) => {
    const el = $(id);
    if (el) el.value = String(v);
  };
  const setTxt = (id, t) => {
    const el = $(id);
    if (el) el.textContent = t;
  };
  setVal("sl-slide-u", labState.slideSliderA);
  setVal("sl-slide-v", labState.slideSliderB);
  setVal("sl-rotate", Math.round(labState.tx.rotateDeg));
  setVal("sl-tilt", Math.round(labState.tx.tiltDeg));
  setVal("sl-rock", Math.round(labState.tx.rockDeg));
  setVal("sl-compress", Math.round(labState.tx.compressPct));
  setTxt("val-slide-u", `${labState.slideSliderA.toFixed(1)} cm`);
  setTxt("val-slide-v", `${labState.slideSliderB.toFixed(1)} cm`);
  setTxt("val-rotate", `${Math.round(labState.tx.rotateDeg)}°`);
  setTxt("val-tilt", `${Math.round(labState.tx.tiltDeg)}°`);
  setTxt("val-rock", `${Math.round(labState.tx.rockDeg)}°`);
  setTxt("val-compress", `${Math.round(labState.tx.compressPct)}%`);
}

function syncTouchDockUi() {
  const dock = $("lab-touch-dock");
  const isHandOnly = labState.mode === "hand";
  if (isHandOnly && !["pan", "orbit"].includes(labState.touchMode)) {
    labState.touchMode = "orbit";
  }
  if (dock) {
    dock.hidden = !labState.touchDockVisible;
    dock.classList.toggle("is-probe-disabled", isHandOnly);
  }
  $("btn-toggle-touch-dock")?.classList.toggle("is-active", labState.touchDockVisible);
  $("btn-cam-pan")?.classList.toggle("is-active", labState.touchMode === "pan");
  $("btn-cam-orbit")?.classList.toggle("is-active", labState.touchMode === "orbit");
  document.querySelectorAll("#lab-touch-dock [data-touch-mode]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.touchMode === labState.touchMode);
  });
  const valEl = $("lab-pad-val");
  if (valEl) valEl.textContent = formatTactileModeValue(labState, labState.touchMode);
}

const TOUCH_MODE_GUIDES = {
  slide: "SLIDE (Q) · Flechas roja/verde en la sonda: arrastra sobre el 3D para deslizar sobre la superficie (U/V)",
  rotate: "ROTATE (W) · Aro verde-agua en la sonda: arrastra Izq/Der (o en círculo) para rotar sobre su eje",
  tilt: "TILT / FAN (E) · Aro rojo en la sonda: arrastra Arriba/Abajo para abanicar (fuera del plano)",
  rock: "ROCK / HEEL-TOE (R) · Aro azul en la sonda: arrastra Izq/Der para bascular talón-punta (en el plano)",
  compress: "COMPRESS (T) · Flecha dorada hacia la piel: arrastra Abajo/Arriba para comprimir o soltar",
  pan: "PAN (H) · Arrastra para mover el encuadre de la cámara 3D",
  orbit: "ÓRBITA 360° (Y) · Arrastra para girar la cámara alrededor de la escena",
};

function setTouchMode(nextMode) {
  if (labState.mode === "hand" && !["pan", "orbit"].includes(nextMode)) {
    labState.touchMode = "orbit";
  } else {
    labState.touchMode = nextMode;
  }
  syncTouchDockUi();
  const guide = TOUCH_MODE_GUIDES[labState.touchMode];
  setStatusHint(guide || `Modo táctil activo: ${formatTactileModeValue(labState, labState.touchMode)}`);
  renderFrame(0);
}

$("btn-toggle-touch-dock")?.addEventListener("click", () => {
  labState.touchDockVisible = !labState.touchDockVisible;
  syncTouchDockUi();
});
$("btn-cam-pan")?.addEventListener("click", () => setTouchMode("pan"));
$("btn-cam-orbit")?.addEventListener("click", () => setTouchMode("orbit"));

// Teclas táctiles Q/W/E/R/T/H/Y: toque fija modo · arrastrar desde la tecla hace scrubbing directo
let scrubbingTouchBtn = null;
document.querySelectorAll("#lab-touch-dock [data-touch-mode]").forEach((btn) => {
  const mode = btn.dataset.touchMode;
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    setTouchMode(mode);
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
    scrubbingTouchBtn = {
      pointerId: e.pointerId,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
      pointerType: e.pointerType || "touch",
    };
  });
  btn.addEventListener("pointermove", (e) => {
    if (!scrubbingTouchBtn || scrubbingTouchBtn.pointerId !== e.pointerId) return;
    const dx = e.clientX - scrubbingTouchBtn.lastX;
    const dy = e.clientY - scrubbingTouchBtn.lastY;
    scrubbingTouchBtn.lastX = e.clientX;
    scrubbingTouchBtn.lastY = e.clientY;
    if (!scrubbingTouchBtn.moved && Math.hypot(e.clientX - scrubbingTouchBtn.startX, e.clientY - scrubbingTouchBtn.startY) > 8) {
      scrubbingTouchBtn.moved = true;
    }
    if (!scrubbingTouchBtn.moved) return;
    if (mode === "pan") {
      viewport.panCamera(labState.camera, dx, dy);
      scheduleRender({ sceneDirty: false, interactiveDrag: true });
    } else if (mode === "orbit") {
      lastLabAxisId = null;
      labState.camera.quat = orbitQuaternion(
        labState.camera.quat || quatFromYawPitch(labState.camera.yaw, labState.camera.pitch),
        dx,
        dy,
        0.008
      );
      scheduleRender({ sceneDirty: false, interactiveDrag: true });
    } else if (labState.mode !== "hand") {
      if (
        applyTactileProbeDrag(labState, mode, dx, dy, {
          pointerType: scrubbingTouchBtn.pointerType,
          fromKeycap: true,
          slideFrame: labState.tx.slideFrame,
          rotateDeg: labState.tx.rotateDeg,
        })
      ) {
        syncTransducerSliders();
        syncTouchDockUi();
        scheduleRender({ sceneDirty: true, directInteract: true, interactiveDrag: true });
      }
    }
  });
  const endScrub = (e) => {
    if (scrubbingTouchBtn && scrubbingTouchBtn.pointerId === e.pointerId) {
      const wasProbe = mode !== "pan" && mode !== "orbit" && labState.mode !== "hand";
      scrubbingTouchBtn = null;
      cancelQualitySettle();
      scheduleRender({ sceneDirty: wasProbe, directInteract: wasProbe, interactiveDrag: false });
    }
  };
  btn.addEventListener("pointerup", endScrub);
  btn.addEventListener("pointercancel", endScrub);
});

const bindMicroAction = (id, action) => {
  $(id)?.addEventListener("click", () => {
    if (labState.mode === "hand") return;
    if (applyTactileMicroStep(labState, labState.touchMode, action)) {
      syncTransducerSliders();
      syncTouchDockUi();
      renderFrame();
      setStatusHint(`Ajuste táctil: ${formatTactileModeValue(labState, labState.touchMode)}`);
    }
  });
};
bindMicroAction("lab-pad-minus", "minus");
bindMicroAction("lab-pad-plus", "plus");
bindMicroAction("lab-pad-rot90", "rot90");
bindMicroAction("lab-pad-zero", "zero");

// Cámara 3D orbital + pan 2 dedos + zoom logarítmico (1.5–120 cm) + doble toque enfocar
const activePointers = new Map();
const doubleTapDetector = createDoubleTapDetector({ maxDelayMs: 320, maxDistPx: 28 });
let prevTwoFinger = null;
let hadTwoFingerGesture = false;
let dragging = false;
let dragMovedPx = 0;
let dragStartX = 0;
let dragStartY = 0;
let dragAction = "orbit"; // "orbit" | "pan" | "probe"
let spaceHeld = false;
let altHeld = false;
let lastX = 0;
let lastY = 0;

function zoomByDelta(deltaY) {
  labState.camera.distance = computeLogZoomDistance(labState.camera.distance, deltaY, 1.5, 120);
  const el = $("lbl-zoom-dist");
  if (el) el.textContent = `${labState.camera.distance.toFixed(1)} cm`;
  scheduleRender({ sceneDirty: false, interactiveDrag: true });
}

function focusDefaultView() {
  const p = CAMERA_PRESETS[labState.mode];
  labState.camera = {
    yaw: p.yaw,
    pitch: p.pitch,
    quat: quatFromYawPitch(p.yaw, p.pitch),
    distance: p.distance,
    target: [...p.target],
  };
  scheduleRender({ sceneDirty: false, interactiveDrag: false });
  setStatusHint("Vista reencuadrada (F)");
}

function focusPickedPieceAt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const hit = viewport.pickAtCss(clientX - rect.left, clientY - rect.top);
  if (hit && hit.mesh?.bounds?.center) {
    const c = hit.mesh.bounds.center;
    labState.camera.target = [c[0], c[1], c[2]];
    labState.camera.distance = Math.max(2.5, Math.min(18, (hit.mesh.bounds.radius || 3) * 2.6));
    const el = $("lbl-zoom-dist");
    if (el) el.textContent = `${labState.camera.distance.toFixed(1)} cm`;
    scheduleRender({ sceneDirty: false, interactiveDrag: false });
    setStatusHint(`Enfocado: ${hit.label || hit.pickId || "pieza"}`);
  }
}

$("btn-zoom-in")?.addEventListener("click", () => zoomByDelta(-240));
$("btn-zoom-out")?.addEventListener("click", () => zoomByDelta(240));
$("btn-focus")?.addEventListener("click", focusDefaultView);
const syncRmbBtn = () => {
  const b = $("btn-rmb-mode");
  if (!b) return;
  const isOrbit = labState.rightDragAction === "orbit";
  b.textContent = isOrbit ? "Der: ↻360°" : "Der: ✋Pan";
  b.classList.toggle("is-active", isOrbit);
};
$("btn-rmb-mode")?.addEventListener("click", () => {
  labState.rightDragAction = labState.rightDragAction === "orbit" ? "pan" : "orbit";
  syncRmbBtn();
  setStatusHint(
    labState.rightDragAction === "orbit"
      ? "Clic derecho: Órbita 360° libre (Shift+Der = Pan)"
      : "Clic derecho: Pan (Espacio+Izq = Órbita 360°)"
  );
});
syncRmbBtn();

canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("pointerdown", (e) => {
  if (e.button === 1) e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (activePointers.size === 2) {
    const pts = Array.from(activePointers.values());
    prevTwoFinger = [{ ...pts[0] }, { ...pts[1] }];
    hadTwoFingerGesture = true;
    dragging = false;
    return;
  }
  dragging = true;
  dragMovedPx = 0;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  if (e.button === 2) {
    dragAction = e.shiftKey ? "pan" : labState.rightDragAction;
  } else if (e.button === 1) {
    dragAction = e.shiftKey ? "orbit" : "pan";
  } else if (spaceHeld || altHeld || e.altKey) {
    dragAction = "orbit";
  } else if (e.shiftKey || labState.touchMode === "pan") {
    dragAction = "pan";
  } else if (labState.mode !== "hand" && labState.touchMode !== "orbit") {
    dragAction = "probe";
  } else {
    dragAction = "orbit";
  }
  lastX = e.clientX;
  lastY = e.clientY;
});
canvas.addEventListener("pointermove", (e) => {
  if (activePointers.has(e.pointerId)) {
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  // Pellizco + paneo simultáneo con 2 dedos en tablet (TAB-03)
  if (activePointers.size >= 2) {
    const pts = Array.from(activePointers.values());
    if (prevTwoFinger) {
      const g = computeTwoFingerGesture(
        prevTwoFinger[0],
        prevTwoFinger[1],
        pts[0],
        pts[1],
        labState.camera.distance,
        { minDistCm: 1.5, maxDistCm: 120 }
      );
      labState.camera.distance = g.nextDistCm;
      if (Math.abs(g.panDx) > 0.15 || Math.abs(g.panDy) > 0.15) {
        viewport.panCamera(labState.camera, g.panDx, g.panDy);
      }
      const el = $("lbl-zoom-dist");
      if (el) el.textContent = `${labState.camera.distance.toFixed(1)} cm`;
      scheduleRender({ sceneDirty: false, interactiveDrag: true });
    }
    prevTwoFinger = [{ ...pts[0] }, { ...pts[1] }];
    hadTwoFingerGesture = true;
    return;
  }
  if (!dragging || hadTwoFingerGesture) return;
  const prevX = lastX;
  const prevY = lastY;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
  dragMovedPx = Math.max(dragMovedPx, Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY));

  if (dragAction === "pan") {
    viewport.panCamera(labState.camera, dx, dy);
    scheduleRender({ sceneDirty: false, interactiveDrag: true });
  } else if (dragAction === "probe" && labState.mode !== "hand") {
    const rect = canvas.getBoundingClientRect();
    const pivotCss = lastDisplayPacket?.pose?.origin
      ? viewport.projectToCss(lastDisplayPacket.pose.origin)
      : null;
    const prevCss = { x: prevX - rect.left, y: prevY - rect.top };
    const curCss = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    if (
      applyTactileProbeDrag(labState, labState.touchMode, dx, dy, {
        pointerType: e.pointerType,
        camBasis: viewport.lastCamBasis,
        cameraDistance: labState.camera.distance,
        canvasHeightPx: canvas.clientHeight || 540,
        surfaceSample: lastDisplayPacket?.surfaceSample || null,
        pose: lastDisplayPacket?.pose || null,
        slideFrame: labState.tx.slideFrame,
        rotateDeg: labState.tx.rotateDeg,
        pivotCss,
        prevCss,
        curCss,
      })
    ) {
      syncTransducerSliders();
      syncTouchDockUi();
      scheduleRender({ sceneDirty: true, directInteract: true, interactiveDrag: true });
      return;
    }
    scheduleRender({ sceneDirty: false, interactiveDrag: true });
  } else {
    lastLabAxisId = null;
    labState.camera.quat = orbitQuaternion(
      labState.camera.quat || quatFromYawPitch(labState.camera.yaw, labState.camera.pitch),
      dx,
      dy,
      0.008
    );
    scheduleRender({ sceneDirty: false, interactiveDrag: true });
  }
});
const stopDrag = (e) => {
  const wasQuickTap =
    e &&
    e.type === "pointerup" &&
    !hadTwoFingerGesture &&
    activePointers.size === 1 &&
    dragMovedPx < 10;
  const wasDragging = dragging || hadTwoFingerGesture;
  const wasProbeDrag = dragAction === "probe" && labState.mode !== "hand" && dragMovedPx >= 1;
  if (e && activePointers.has(e.pointerId)) activePointers.delete(e.pointerId);
  if (activePointers.size < 2) prevTwoFinger = null;
  if (activePointers.size === 0) {
    dragging = false;
    hadTwoFingerGesture = false;
    if (wasQuickTap && doubleTapDetector.registerTap(e.clientX, e.clientY, performance.now())) {
      selectAndInspectPieceAt(e.clientX, e.clientY);
      focusPickedPieceAt(e.clientX, e.clientY);
    } else if (wasQuickTap) {
      selectAndInspectPieceAt(e.clientX, e.clientY);
    } else if (wasDragging) {
      cancelQualitySettle();
      scheduleRender({ sceneDirty: wasProbeDrag, directInteract: wasProbeDrag, interactiveDrag: false });
    }
  }
};
canvas.addEventListener("pointerup", stopDrag);
canvas.addEventListener("pointercancel", stopDrag);
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    zoomByDelta(e.deltaY);
  },
  { passive: false }
);

// Atajos de teclado lógicos conectados al dock Q/W/E/R/T/H/Y + flechas (M-PRO-12b)
const DOCK_KEY_TO_MODE = Object.freeze({
  q: "slide",
  w: "rotate",
  e: "tilt",
  r: "rock",
  t: "compress",
  h: "pan",
  y: "orbit",
});
const TOUCH_MODE_TO_MECH_KEY = Object.freeze({
  slide: "s",
  rotate: "r",
  tilt: "t",
  rock: "k",
  compress: "c",
});
let heldMechanicKey = null;
window.addEventListener("keydown", (e) => {
  const tag = (e.target?.tagName || "").toLowerCase();
  if (tag === "input" || tag === "select" || tag === "textarea") return;
  if (e.code === "Space" && tag !== "button") {
    e.preventDefault();
    spaceHeld = true;
    setStatusHint("Órbita 360° temporal [Espacio + Arrastrar] · al soltar vuelves a la sonda");
    return;
  }
  if (e.key === "Alt") {
    altHeld = true;
    return;
  }
  const k = e.key.toLowerCase();

  // Teclas de cámara del dock (H = Pan, Y = Orbit) activas en todos los modos
  if (k === "h" || k === "y") {
    setTouchMode(DOCK_KEY_TO_MODE[k]);
    return;
  }
  // Tecla B para ocultar/mostrar el panel lateral sin chocar con H (Pan)
  if (k === "b") {
    labState.sidebarHidden = !labState.sidebarHidden;
    syncPanels();
    renderFrame();
    setStatusHint(labState.sidebarHidden ? "Panel oculto (B para mostrar)" : "Panel visible");
    return;
  }
  if (k === "f") {
    focusDefaultView();
    return;
  }
  if (e.key === "+" || e.key === "=") {
    zoomByDelta(-240);
    return;
  }
  if (e.key === "-" || e.key === "_") {
    zoomByDelta(240);
    return;
  }
  if (k === "n") {
    labState.screenConvention =
      labState.screenConvention === SCREEN_CONVENTIONS.CARDIOLOGICA
        ? SCREEN_CONVENTIONS.RADIOLOGICA
        : SCREEN_CONVENTIONS.CARDIOLOGICA;
    syncPanels();
    renderFrame();
    setStatusHint(`Convención Notch: ${labState.screenConvention}`);
    return;
  }

  // En modos Transductor e Integración, Q/W/E/R/T activan directamente el dock táctil
  if (labState.mode !== "hand" && ["q", "w", "e", "r", "t"].includes(k)) {
    const dockMode = DOCK_KEY_TO_MODE[k];
    setTouchMode(dockMode);
    setStatusHint(
      `Activo [${k.toUpperCase()} · ${formatTactileModeValue(labState, dockMode)}]: arrastra en el lienzo o usa ← → ↑ ↓ (Shift = fino, 0 = cero)`
    );
    return;
  }

  // En modo Mano pieza a pieza (o teclas heredadas S/K/C/U/A)
  if (["s", "k", "c", "u", "a"].includes(k) || (labState.mode === "hand" && k === "w")) {
    heldMechanicKey = k;
    setStatusHint(`Tecla activa [${k.toUpperCase()}] · Usa flechas ← → ↑ ↓ (Shift = fino, 0 = cero)`);
    return;
  }

  if (k === "0") {
    if (heldMechanicKey) {
      const msg = applyKeyboardMechanicStep(labState, heldMechanicKey, 0, 0, { reset: true });
      if (msg) {
        syncPanels();
        syncTransducerSliders();
        syncTouchDockUi();
        renderFrame();
        setStatusHint(msg);
      }
      return;
    }
    if (labState.mode !== "hand" && TOUCH_MODE_TO_MECH_KEY[labState.touchMode]) {
      if (applyTactileMicroStep(labState, labState.touchMode, "zero")) {
        syncPanels();
        syncTransducerSliders();
        syncTouchDockUi();
        renderFrame();
        setStatusHint(`Ajuste a cero: ${formatTactileModeValue(labState, labState.touchMode)}`);
      }
    }
    return;
  }

  if (["arrowleft", "arrowright", "arrowup", "arrowdown"].includes(k)) {
    const sx = k === "arrowright" ? 1 : k === "arrowleft" ? -1 : 0;
    const sy = k === "arrowup" ? 1 : k === "arrowdown" ? -1 : 0;
    const activeMechKey =
      heldMechanicKey || (labState.mode !== "hand" ? TOUCH_MODE_TO_MECH_KEY[labState.touchMode] : null);
    if (activeMechKey) {
      e.preventDefault();
      const msg = applyKeyboardMechanicStep(labState, activeMechKey, sx, sy, { fine: e.shiftKey });
      if (msg) {
        syncPanels();
        syncTransducerSliders();
        syncTouchDockUi();
        renderFrame();
        setStatusHint(msg);
      }
    }
    return;
  }

  if (["g", "p", "1", "2", "3", "4", "5"].includes(k) || (labState.mode === "hand" && (k === "q" || k === "e"))) {
    const msg = applyKeyboardMechanicStep(labState, k, 0, 0, { fine: e.shiftKey });
    if (msg) {
      syncPanels();
      syncTouchDockUi();
      renderFrame();
      setStatusHint(msg);
    }
  }
});
window.addEventListener("keyup", (e) => {
  if (e.code === "Space") {
    spaceHeld = false;
    return;
  }
  if (e.key === "Alt") {
    altHeld = false;
    return;
  }
  if (e.key.toLowerCase() === heldMechanicKey) {
    heldMechanicKey = null;
  }
});
window.addEventListener("blur", () => {
  spaceHeld = false;
  altHeld = false;
  heldMechanicKey = null;
});
window.addEventListener("resize", () => scheduleRender({ sceneDirty: false, interactiveDrag: false }));

// =============================================================================
// M-PRO-32 · MOVIMIENTOS GLOBALES DE MANO (ABRIR/CERRAR, ABDUCCIÓN, FLEXIÓN)
// =============================================================================
let globalMotionAnimRaf = 0;
let globalMotionAnimType = null; // "open_close" | "abd_add" | "all_flex" | null

function stopGlobalMotionAnim() {
  if (globalMotionAnimRaf) {
    cancelAnimationFrame(globalMotionAnimRaf);
    globalMotionAnimRaf = 0;
  }
  globalMotionAnimType = null;
  $("btn-anim-open-close")?.classList.remove("is-active");
  $("btn-anim-abd-add")?.classList.remove("is-active");
  $("btn-anim-all-flex")?.classList.remove("is-active");
  if ($("btn-anim-open-close")) $("btn-anim-open-close").textContent = "▶ Animar";
  if ($("btn-anim-abd-add")) $("btn-anim-abd-add").textContent = "▶ Animar";
  if ($("btn-anim-all-flex")) $("btn-anim-all-flex").textContent = "▶";
}

function applyGlobalOpenCloseUi(pct) {
  labState.globalOpenClosePct = Math.round(pct);
  if ($("sl-hand-open-close")) $("sl-hand-open-close").value = String(labState.globalOpenClosePct);
  if ($("val-hand-open-close")) $("val-hand-open-close").textContent = `${labState.globalOpenClosePct}%`;
  labState.handJoints = applyHandOpenClose(labState.handJoints, labState.globalOpenClosePct);
  if ($("sl-arch")) $("sl-arch").value = String(Math.round(labState.handJoints.palmarArch));
  if ($("val-arch")) $("val-arch").textContent = `${Math.round(labState.handJoints.palmarArch)}°`;
  renderFingerSliders();
  scheduleRender({ sceneDirty: true, directInteract: true, interactiveDrag: false });
}

function applyGlobalAbdAddUi(pct) {
  labState.globalAbdAddPct = Math.round(pct);
  if ($("sl-hand-abd-add")) $("sl-hand-abd-add").value = String(labState.globalAbdAddPct);
  if ($("val-hand-abd-add")) $("val-hand-abd-add").textContent = `${labState.globalAbdAddPct > 0 ? "+" : ""}${labState.globalAbdAddPct}%`;
  labState.handJoints = applyFingerAbductionAdduction(labState.handJoints, labState.globalAbdAddPct);
  renderFingerSliders();
  scheduleRender({ sceneDirty: true, directInteract: true, interactiveDrag: false });
}

function applyGlobalAllFlexUi(pct) {
  labState.globalAllFlexPct = Math.round(pct);
  if ($("sl-hand-all-flex")) $("sl-hand-all-flex").value = String(labState.globalAllFlexPct);
  if ($("val-hand-all-flex")) $("val-hand-all-flex").textContent = `${labState.globalAllFlexPct > 0 ? "+" : ""}${labState.globalAllFlexPct}%`;
  labState.handJoints = applyAllFingersFlexExt(labState.handJoints, labState.globalAllFlexPct, labState.globalFlexChain);
  renderFingerSliders();
  scheduleRender({ sceneDirty: true, directInteract: true, interactiveDrag: false });
}

function toggleGlobalMotionAnim(type) {
  if (globalMotionAnimType === type) {
    stopGlobalMotionAnim();
    return;
  }
  stopGlobalMotionAnim();
  globalMotionAnimType = type;
  const startMs = performance.now();
  if (type === "open_close" && $("btn-anim-open-close")) {
    $("btn-anim-open-close").classList.add("is-active");
    $("btn-anim-open-close").textContent = "⏹ Detener";
  } else if (type === "abd_add" && $("btn-anim-abd-add")) {
    $("btn-anim-abd-add").classList.add("is-active");
    $("btn-anim-abd-add").textContent = "⏹ Detener";
  } else if (type === "all_flex" && $("btn-anim-all-flex")) {
    $("btn-anim-all-flex").classList.add("is-active");
    $("btn-anim-all-flex").textContent = "⏹";
  }
  const tick = (now) => {
    if (globalMotionAnimType !== type || labState.mode !== "hand") {
      stopGlobalMotionAnim();
      return;
    }
    const sec = (now - startMs) * 0.001;
    const wave01 = 0.5 - 0.5 * Math.cos(sec * 1.9);
    const wave11 = Math.sin(sec * 1.9);
    if (type === "open_close") applyGlobalOpenCloseUi(wave01 * 100);
    else if (type === "abd_add") applyGlobalAbdAddUi(wave11 * 100);
    else if (type === "all_flex") applyGlobalAllFlexUi(wave11 * 100);
    globalMotionAnimRaf = requestAnimationFrame(tick);
  };
  globalMotionAnimRaf = requestAnimationFrame(tick);
}

$("sl-hand-open-close")?.addEventListener("input", (e) => {
  stopGlobalMotionAnim();
  applyGlobalOpenCloseUi(Number(e.target.value));
});
$("btn-hand-open-0")?.addEventListener("click", () => {
  stopGlobalMotionAnim();
  applyGlobalOpenCloseUi(0);
  setStatusHint("Mano abierta completamente (0%)");
});
$("btn-hand-close-100")?.addEventListener("click", () => {
  stopGlobalMotionAnim();
  applyGlobalOpenCloseUi(100);
  setStatusHint("Puño cerrado fisiológico (100%)");
});
$("btn-anim-open-close")?.addEventListener("click", () => toggleGlobalMotionAnim("open_close"));

$("sl-hand-abd-add")?.addEventListener("input", (e) => {
  stopGlobalMotionAnim();
  applyGlobalAbdAddUi(Number(e.target.value));
});
$("btn-hand-adduct")?.addEventListener("click", () => {
  stopGlobalMotionAnim();
  applyGlobalAbdAddUi(-100);
  setStatusHint("Dedos en aducción (juntos)");
});
$("btn-hand-abduct")?.addEventListener("click", () => {
  stopGlobalMotionAnim();
  applyGlobalAbdAddUi(100);
  setStatusHint("Dedos en abducción (separados en abanico)");
});
$("btn-anim-abd-add")?.addEventListener("click", () => toggleGlobalMotionAnim("abd_add"));

$("sl-hand-all-flex")?.addEventListener("input", (e) => {
  stopGlobalMotionAnim();
  applyGlobalAllFlexUi(Number(e.target.value));
});
document.querySelectorAll("[data-flex-chain]").forEach((btn) => {
  btn.addEventListener("click", () => {
    labState.globalFlexChain = btn.dataset.flexChain || "all";
    document.querySelectorAll("[data-flex-chain]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.flexChain === labState.globalFlexChain);
    });
    applyGlobalAllFlexUi(labState.globalAllFlexPct);
  });
});
$("btn-anim-all-flex")?.addEventListener("click", () => toggleGlobalMotionAnim("all_flex"));

// =============================================================================
// M-PRO-34 / M-PRO-35 · VENTANA EMERGENTE ANATÓMICA Y REALCE VFX GAMER
// =============================================================================
let vfxPulseRafId = 0;

function stopVfxPulseLoop() {
  if (vfxPulseRafId) {
    cancelAnimationFrame(vfxPulseRafId);
    vfxPulseRafId = 0;
  }
}

function startVfxPulseLoop() {
  if (vfxPulseRafId) return;
  const step = () => {
    if (!labState.selectedPickId) {
      vfxPulseRafId = 0;
      return;
    }
    if (cachedScene) renderCameraOnly(2.0);
    vfxPulseRafId = requestAnimationFrame(step);
  };
  vfxPulseRafId = requestAnimationFrame(step);
}

function spawnVfxPing(cssX, cssY) {
  const layer = $("vfx-ping-layer");
  if (!layer) return;
  const style = VFX_HIGHLIGHT_STYLES[labState.vfxStyleId] || VFX_HIGHLIGHT_STYLES[DEFAULT_VFX_STYLE_ID];
  const ping = document.createElement("div");
  ping.className = `vfx-ping ${style.cardClass}`;
  ping.style.left = `${cssX}px`;
  ping.style.top = `${cssY}px`;
  layer.appendChild(ping);
  setTimeout(() => ping.remove(), 660);
}

function syncPopupVfxTheme() {
  const popup = $("anatomy-inspector-popup");
  if (!popup) return;
  const style = VFX_HIGHLIGHT_STYLES[labState.vfxStyleId] || VFX_HIGHLIGHT_STYLES[DEFAULT_VFX_STYLE_ID];
  popup.className = `anatomy-popup ${style.cardClass}`;
  document.querySelectorAll("[data-vfx-style]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.vfxStyle === labState.vfxStyleId);
  });
}

function clearSelectionVfx() {
  labState.selectedPickId = null;
  labState.selectedLabel = "";
  labState.selectedBounds = null;
  labState.isolateSelected = false;
  stopVfxPulseLoop();
  if ($("anatomy-inspector-popup")) $("anatomy-inspector-popup").hidden = true;
  if ($("btn-popup-isolate")) $("btn-popup-isolate").classList.remove("is-active");
  if ($("btn-atlas-isolate")) $("btn-atlas-isolate").classList.remove("is-active");
  renderAtlasList();
  if (cachedScene) renderCameraOnly(2.0);
}

function selectAnatomyPieceById(pid, label, bounds, opts = {}) {
  if (!pid) return;
  labState.selectedPickId = pid;
  labState.selectedLabel = label || pid;
  labState.selectedBounds = bounds || null;

  const card = resolveAnatomyInspectorCard(pid, label);
  const style = VFX_HIGHLIGHT_STYLES[labState.vfxStyleId] || VFX_HIGHLIGHT_STYLES[DEFAULT_VFX_STYLE_ID];
  setStatusHint(`✦ ${card.title} (${style.shortLabel})`);

  if (opts.focusCamera && bounds?.center) {
    labState.camera.target = [bounds.center[0], bounds.center[1], bounds.center[2]];
    labState.camera.distance = Math.max(2.6, Math.min(18, (bounds.radius || 2.8) * 2.7));
    if ($("lbl-zoom-dist")) $("lbl-zoom-dist").textContent = `${labState.camera.distance.toFixed(1)} cm`;
  }

  const popup = $("anatomy-inspector-popup");
  if (popup && (labState.inspectorPopupEnabled || opts.forcePopup)) {
    syncPopupVfxTheme();
    if ($("popup-category")) $("popup-category").textContent = card.category;
    if ($("popup-title")) $("popup-title").textContent = card.title;
    if ($("popup-plate")) $("popup-plate").textContent = card.netterPlate;
    if ($("popup-bio")) $("popup-bio").textContent = card.biomechanics;
    if ($("popup-clinical")) $("popup-clinical").textContent = card.clinicalNote;
    popup.hidden = false;
  }
  renderAtlasList();
  startVfxPulseLoop();
}

function selectAndInspectPieceAt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const cssX = clientX - rect.left;
  const cssY = clientY - rect.top;
  const hit = viewport.pickAtCss(cssX, cssY);
  if (!hit) return;

  const pid = hit.pickId || hit.id || "";
  if (!pid) return;
  spawnVfxPing(cssX, cssY);

  // Si el Mini-Quiz Netter está activo, evaluar la respuesta directamente en el 3D
  if (atlasQuizSession?.active) {
    const card = resolveAnatomyInspectorCard(pid, hit.label);
    const res = evaluateNetterQuizPick(atlasQuizSession, pid, card.title);
    renderAtlasQuizUi();
    if (res.correct) {
      selectAnatomyPieceById(pid, hit.label, hit.mesh?.bounds || null, { forcePopup: false });
      setStatusHint(`✅ ${res.message}`);
    } else {
      setStatusHint(`❌ ${res.message}`);
    }
    return;
  }

  selectAnatomyPieceById(pid, hit.label, hit.mesh?.bounds || null);
}

$("chk-inspector-popup")?.addEventListener("change", (e) => {
  labState.inspectorPopupEnabled = e.target.checked;
  if (!labState.inspectorPopupEnabled && $("anatomy-inspector-popup")) {
    $("anatomy-inspector-popup").hidden = true;
  }
});

document.querySelectorAll("[data-vfx-style]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const nextStyle = btn.dataset.vfxStyle;
    if (!VFX_HIGHLIGHT_STYLES[nextStyle]) return;
    labState.vfxStyleId = nextStyle;
    syncPopupVfxTheme();
    if (cachedScene) renderCameraOnly(2.0);
    setStatusHint(`Efecto de realce: ${VFX_HIGHLIGHT_STYLES[nextStyle].label}`);
  });
});

$("btn-popup-close")?.addEventListener("click", clearSelectionVfx);
$("btn-popup-clear")?.addEventListener("click", clearSelectionVfx);
$("btn-popup-focus")?.addEventListener("click", () => {
  const b = labState.selectedBounds;
  if (!b?.center) return;
  labState.camera.target = [b.center[0], b.center[1], b.center[2]];
  labState.camera.distance = Math.max(2.5, Math.min(18, (b.radius || 3) * 2.6));
  if ($("lbl-zoom-dist")) $("lbl-zoom-dist").textContent = `${labState.camera.distance.toFixed(1)} cm`;
  renderCameraOnly(2.0);
});
function toggleIsolateSelected() {
  if (!labState.selectedPickId) {
    setStatusHint("Primero selecciona una estructura en el 3D o en el buscador Netter.");
    return;
  }
  labState.isolateSelected = !labState.isolateSelected;
  $("btn-popup-isolate")?.classList.toggle("is-active", labState.isolateSelected);
  $("btn-atlas-isolate")?.classList.toggle("is-active", labState.isolateSelected);
  if (cachedScene) renderCameraOnly(2.0);
  setStatusHint(labState.isolateSelected ? "Modo Aislar activo · resto atenuado" : "Modo Aislar desactivado");
}

$("btn-popup-isolate")?.addEventListener("click", toggleIsolateSelected);
$("btn-atlas-isolate")?.addEventListener("click", toggleIsolateSelected);

// =============================================================================
// ATLAS NETTER INTERACTIVO · BUSCADOR Y MINI-QUIZ 3D (M-PRO-47)
// =============================================================================
let atlasIndex = [];
let atlasIndexSig = "";
let atlasCategory = "all";
let atlasQuery = "";
let atlasQuizSession = null;

function initAtlasCategoryButtons() {
  const row = $("atlas-cat-row");
  if (!row) return;
  row.innerHTML = "";
  for (const cat of ATLAS_CATEGORIES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `btn${cat.id === atlasCategory ? " is-active" : ""}`;
    btn.dataset.atlasCat = cat.id;
    btn.textContent = cat.label;
    btn.addEventListener("click", () => {
      atlasCategory = cat.id;
      row.querySelectorAll("[data-atlas-cat]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.atlasCat === atlasCategory);
      });
      renderAtlasList();
    });
    row.appendChild(btn);
  }
}

function refreshAtlasNetterIndex(drawList) {
  const nextIndex = buildAnatomyIndex(drawList, resolveAnatomyInspectorCard);
  const sig = `${nextIndex.length}|${nextIndex[0]?.pickId || ""}|${nextIndex[nextIndex.length - 1]?.pickId || ""}`;
  atlasIndex = nextIndex;
  if ($("lbl-atlas-count")) $("lbl-atlas-count").textContent = `${atlasIndex.length} piezas`;
  if (sig !== atlasIndexSig) {
    atlasIndexSig = sig;
    renderAtlasList();
  }
}

function renderAtlasList() {
  const listEl = $("atlas-structure-list");
  if (!listEl) return;
  const filtered = filterAnatomyIndex(atlasIndex, atlasQuery, atlasCategory);
  if ($("lbl-atlas-count")) {
    $("lbl-atlas-count").textContent =
      atlasQuery || atlasCategory !== "all"
        ? `${filtered.length}/${atlasIndex.length}`
        : `${atlasIndex.length} piezas`;
  }
  if (filtered.length === 0) {
    listEl.innerHTML = `<div class="sub-label" style="padding:6px 2px;">Sin coincidencias en las capas visibles. Activa más capas anatómicas arriba.</div>`;
    return;
  }
  const frag = document.createDocumentFragment();
  for (const entry of filtered) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `atlas-item-btn${entry.pickId === labState.selectedPickId ? " is-selected" : ""}`;
    btn.title = `${entry.title} · ${entry.netterPlate}`;
    btn.innerHTML = `<span class="atlas-item-title">${entry.title}</span><span class="atlas-item-tag">${entry.categoryId}</span>`;
    btn.addEventListener("click", () => {
      selectAnatomyPieceById(entry.pickId, entry.title, entry.bounds, {
        focusCamera: true,
        forcePopup: true,
      });
    });
    frag.appendChild(btn);
  }
  listEl.innerHTML = "";
  listEl.appendChild(frag);
}

function renderAtlasQuizUi() {
  const box = $("atlas-quiz-box");
  if (!box) return;
  if (!atlasQuizSession) {
    box.hidden = true;
    $("btn-atlas-quiz")?.classList.remove("is-active");
    return;
  }
  box.hidden = false;
  $("btn-atlas-quiz")?.classList.add("is-active");
  const total = atlasQuizSession.questions.length;
  const q = getCurrentQuizQuestion(atlasQuizSession);
  if ($("atlas-quiz-score")) {
    $("atlas-quiz-score").textContent = `${atlasQuizSession.score}/${total} pts · Racha ${atlasQuizSession.streak}`;
  }
  const fbEl = $("atlas-quiz-feedback");
  const nextBtn = $("btn-quiz-next");

  if (!q || atlasQuizSession.finished) {
    if ($("atlas-quiz-progress")) $("atlas-quiz-progress").textContent = "Quiz completado";
    if ($("atlas-quiz-prompt")) $("atlas-quiz-prompt").textContent = `Resultado final: ${atlasQuizSession.score} de ${total} aciertos.`;
    if ($("atlas-quiz-clue")) $("atlas-quiz-clue").textContent = "Pulsa «🎯 Mini-Quiz» para empezar una ronda nueva.";
    if (fbEl) fbEl.hidden = true;
    if (nextBtn) nextBtn.hidden = true;
    return;
  }

  if ($("atlas-quiz-progress")) $("atlas-quiz-progress").textContent = `Pregunta ${atlasQuizSession.currentIndex + 1}/${total}`;
  if ($("atlas-quiz-prompt")) $("atlas-quiz-prompt").textContent = `Encuentra en el 3D: ${q.title}`;
  if ($("atlas-quiz-clue")) $("atlas-quiz-clue").textContent = `${q.categoryLabel} · ${q.netterPlate}`;

  if (atlasQuizSession.lastFeedback && fbEl) {
    fbEl.hidden = false;
    fbEl.className = `atlas-quiz-feedback ${atlasQuizSession.lastFeedback.correct ? "is-ok" : "is-err"}`;
    fbEl.textContent = atlasQuizSession.lastFeedback.message;
    if (nextBtn) nextBtn.hidden = !atlasQuizSession.lastFeedback.correct;
  } else {
    if (fbEl) fbEl.hidden = true;
    if (nextBtn) nextBtn.hidden = true;
  }
}

$("inp-atlas-search")?.addEventListener("input", (e) => {
  atlasQuery = e.target.value || "";
  renderAtlasList();
});

$("btn-atlas-quiz")?.addEventListener("click", () => {
  if (atlasIndex.length === 0) {
    setStatusHint("Activa al menos una capa anatómica para iniciar el Mini-Quiz.");
    return;
  }
  clearSelectionVfx();
  atlasQuizSession = createNetterQuizSession(atlasIndex, {
    count: 5,
    categoryId: atlasCategory,
    seed: Date.now() % 100000,
  });
  renderAtlasQuizUi();
  const q = getCurrentQuizQuestion(atlasQuizSession);
  if (q) setStatusHint(`🎯 Mini-Quiz Netter: toca «${q.title}» en el visor 3D`);
});

$("btn-quiz-hint")?.addEventListener("click", () => {
  const q = getCurrentQuizQuestion(atlasQuizSession);
  if (!q) return;
  selectAnatomyPieceById(q.pickId, q.title, q.bounds, { focusCamera: true, forcePopup: false });
  setStatusHint(`Pista enfocada: ${q.title} (${q.netterPlate})`);
});

$("btn-quiz-next")?.addEventListener("click", () => {
  if (!atlasQuizSession) return;
  clearSelectionVfx();
  nextNetterQuizQuestion(atlasQuizSession);
  renderAtlasQuizUi();
});

$("btn-quiz-stop")?.addEventListener("click", () => {
  atlasQuizSession = null;
  renderAtlasQuizUi();
  clearSelectionVfx();
  setStatusHint("Mini-Quiz Netter finalizado");
});

initAtlasCategoryButtons();

// =============================================================================
// PRESETS VENTANAS ECO + MONITOR MUSCULAR EN VIVO (M-PRO-48)
// =============================================================================
let activeEcoWindowId = null;

function applyEcoWindowPreset(windowId) {
  const preset = ECO_WINDOW_PRESETS[windowId];
  if (!preset) return;
  activeEcoWindowId = preset.id;
  labState.mode = "integrated";
  labState.surfaceId = preset.surfaceId;
  labState.handedness = preset.handedness;
  labState.handJoints.handedness = preset.handedness;
  labState.gripId = preset.gripId;
  labState.showForearmInIntegrated = true;
  if ($("chk-show-forearm-int")) $("chk-show-forearm-int").checked = true;
  labState.tx = createTransducerState({
    probeType: preset.probeType,
    rotateDeg: preset.rotateDeg,
    tiltDeg: preset.tiltDeg,
    rockDeg: preset.rockDeg,
    compressPct: preset.compressPct,
  });
  labState.slideSliderA = preset.slideU;
  labState.slideSliderB = preset.slideV;
  lastWarmHandJoints = null;
  cancelSmoothTick();
  poseSmoother.reset(null);

  document.querySelectorAll("[data-eco-window]").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.ecoWindow === preset.id);
  });
  const tipEl = $("lbl-eco-window-tip");
  if (tipEl) {
    tipEl.textContent = preset.clinicalTip;
    tipEl.hidden = false;
  }

  syncPanels();
  syncTransducerSliders();
  syncTouchDockUi();
  renderFrame(0, { directInteract: true });
  setStatusHint(`Ventana ${preset.label} · Tórax Real (Mano Izquierda)`);
}

document.querySelectorAll("[data-eco-window]").forEach((btn) => {
  btn.addEventListener("click", () => applyEcoWindowPreset(btn.dataset.ecoWindow));
});

function updateActiveMusclesMonitor(handResult, procDyn) {
  const listEl = $("active-muscles-list");
  if (!listEl) return;
  const activeMuscles = evaluateActiveMusclesForManeuver(labState.tx, handResult, procDyn);
  const frag = document.createDocumentFragment();
  for (const m of activeMuscles) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "muscle-bar-btn";
    btn.title = `${m.label} (${m.pct}%) — Clic para enfocar en 3D`;
    btn.innerHTML = `
      <div class="muscle-bar-head">
        <span>${m.label}</span>
        <span class="mono">${m.pct}%</span>
      </div>
      <div class="muscle-bar-role">${m.role}</div>
      <div class="muscle-bar-track"><div class="muscle-bar-fill" style="width:${m.pct}%"></div></div>
    `;
    btn.addEventListener("click", () => {
      const entry = atlasIndex.find((e) => e.pickId === m.pickId);
      if (entry) {
        selectAnatomyPieceById(entry.pickId, entry.title, entry.bounds, {
          focusCamera: true,
          forcePopup: true,
        });
      } else {
        // Si el antebrazo o los músculos estaban ocultos, activarlos y enfocar
        labState.handLayers.muscles = true;
        if (labState.mode === "integrated") labState.showForearmInIntegrated = true;
        syncPanels();
        renderFrame(0, { directInteract: true });
        const retry = atlasIndex.find((e) => e.pickId === m.pickId);
        if (retry) {
          selectAnatomyPieceById(retry.pickId, retry.title, retry.bounds, {
            focusCamera: true,
            forcePopup: true,
          });
        } else {
          setStatusHint(`Músculo activo: ${m.label} (${m.pct}%)`);
        }
      }
    });
    frag.appendChild(btn);
  }
  listEl.innerHTML = "";
  listEl.appendChild(frag);
}

// Arranque inicial
buildPaletteAndShortcutMenus();
applyPaletteToUi();
syncPanels();
syncTouchDockUi();
renderFrame();

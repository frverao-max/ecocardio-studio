/**
 * Motor Procedural Integral de Eco Corazón (`lib/motor-procedural-ecocorazon.mjs`, EC-04).
 *
 * Módulo PURO (0 DOM, 0 WebGL) que unifica parámetros clínicos, morfológicos,
 * biomecánicos, de superficie y de sombreado GPU en una sola fuente determinista:
 *   - `ECO_PATIENT_PRESETS`: 6 perfiles clínicos completos (`normal`, `atleta`,
 *     `hipertension`, `insuficiencia`, `acceso_dificil`, `epoc_anciano`).
 *   - `createDefaultEcoProceduralParams()`: clon editable basal + bloque GPU/colores.
 *   - `generateProceduralPatient(seed)`: generador LCG 32-bit reproducible (sin `Math.random`).
 *   - `evaluateEcoClinicalSummary(params, bpm, respRate)`: FEVI estimada, acceso venoso,
 *     dificultad de ventana acústica y línea de telemetría.
 *   - `deriveEcoTissueColors(tissueColors, opts)`: acoplamiento cromático derivado entre tejidos.
 *
 * Nota: los rangos morfológicos de cada perfil son aproximaciones educativas
 * para entrenamiento ecográfico (PENDIENTE DE VERIFICAR frente a cohortes RM/TAC).
 */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function hexToRgb01(hex) {
  if (typeof hex !== "string") return [0.75, 0.55, 0.45];
  const clean = hex.trim().replace(/^#/, "");
  if (clean.length !== 6) return [0.75, 0.55, 0.45];
  const n = parseInt(clean, 16);
  if (!Number.isFinite(n)) return [0.75, 0.55, 0.45];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function mixRgb(a, b, t) {
  const k = clamp(t, 0, 1);
  return [
    clamp(a[0] + (b[0] - a[0]) * k, 0, 1),
    clamp(a[1] + (b[1] - a[1]) * k, 0, 1),
    clamp(a[2] + (b[2] - a[2]) * k, 0, 1),
  ];
}

function scaleRgb(rgb, mR, mG = mR, mB = mR) {
  return [
    clamp(rgb[0] * mR, 0, 1),
    clamp(rgb[1] * mG, 0, 1),
    clamp(rgb[2] * mB, 0, 1),
  ];
}

/** 6 perfiles clínicos completos e inmutables (valores basales exactos en `normal`). */
export const ECO_PATIENT_PRESETS = Object.freeze({
  normal: Object.freeze({
    id: "normal",
    label: "Estándar",
    bpm: 72,
    respRate: 14,
    heartSizeScale: 1.0,
    contractilityScale: 1.0,
    lvWallScale: 1.0,
    valveMobilityScale: 1.0,
    pulmExpansionScale: 1.0,
    thoraxVolumeScale: 1.0,
    veinCaliberScale: 1.0,
    arteryCaliberScale: 1.0,
    arteryPulseGain: 1.0,
    veinCompressGain: 1.0,
    nerveCaliberScale: 1.0,
    armAdiposeMm: 0.0,
    surfReliefAmp: 1.0,
    surfCurvatureScale: 1.0,
    surfStiffness: 1.0,
    handPresetId: "estandar",
    seed: 0,
  }),
  atleta: Object.freeze({
    id: "atleta",
    label: "Atleta",
    bpm: 54,
    respRate: 11,
    heartSizeScale: 1.08,
    contractilityScale: 1.18,
    lvWallScale: 1.06,
    valveMobilityScale: 1.08,
    pulmExpansionScale: 1.16,
    thoraxVolumeScale: 1.03,
    veinCaliberScale: 1.28,
    arteryCaliberScale: 1.08,
    arteryPulseGain: 1.15,
    veinCompressGain: 1.0,
    nerveCaliberScale: 1.0,
    armAdiposeMm: -1.8,
    surfReliefAmp: 1.12,
    surfCurvatureScale: 1.0,
    surfStiffness: 1.10,
    handPresetId: "atletica",
    seed: 101,
  }),
  hipertension: Object.freeze({
    id: "hipertension",
    label: "HTA · HVI",
    bpm: 78,
    respRate: 15,
    heartSizeScale: 1.04,
    contractilityScale: 1.08,
    lvWallScale: 1.24,
    valveMobilityScale: 0.82,
    pulmExpansionScale: 0.96,
    thoraxVolumeScale: 1.02,
    veinCaliberScale: 0.94,
    arteryCaliberScale: 1.04,
    arteryPulseGain: 1.32,
    veinCompressGain: 0.92,
    nerveCaliberScale: 1.0,
    armAdiposeMm: 1.5,
    surfReliefAmp: 1.0,
    surfCurvatureScale: 1.0,
    surfStiffness: 1.15,
    handPresetId: "robusta",
    seed: 202,
  }),
  insuficiencia: Object.freeze({
    id: "insuficiencia",
    label: "Insuf. Card.",
    bpm: 96,
    respRate: 20,
    heartSizeScale: 1.18,
    contractilityScale: 0.52,
    lvWallScale: 0.92,
    valveMobilityScale: 0.78,
    pulmExpansionScale: 0.86,
    thoraxVolumeScale: 1.04,
    veinCaliberScale: 1.26,
    arteryCaliberScale: 0.92,
    arteryPulseGain: 0.65,
    veinCompressGain: 0.64,
    nerveCaliberScale: 1.0,
    armAdiposeMm: 2.0,
    surfReliefAmp: 0.92,
    surfCurvatureScale: 0.95,
    surfStiffness: 0.85,
    handPresetId: "edematosa",
    seed: 303,
  }),
  acceso_dificil: Object.freeze({
    id: "acceso_dificil",
    label: "Acceso Difícil",
    bpm: 82,
    respRate: 17,
    heartSizeScale: 1.04,
    contractilityScale: 0.96,
    lvWallScale: 1.08,
    valveMobilityScale: 0.94,
    pulmExpansionScale: 0.88,
    thoraxVolumeScale: 1.14,
    veinCaliberScale: 0.68,
    arteryCaliberScale: 0.94,
    arteryPulseGain: 0.85,
    veinCompressGain: 0.82,
    nerveCaliberScale: 0.96,
    armAdiposeMm: 5.5,
    surfReliefAmp: 0.72,
    surfCurvatureScale: 0.82,
    surfStiffness: 1.28,
    handPresetId: "robusta",
    seed: 404,
  }),
  epoc_anciano: Object.freeze({
    id: "epoc_anciano",
    label: "EPOC · Enfisema",
    bpm: 84,
    respRate: 22,
    heartSizeScale: 0.96,
    contractilityScale: 0.88,
    lvWallScale: 1.06,
    valveMobilityScale: 0.66,
    pulmExpansionScale: 1.38,
    thoraxVolumeScale: 1.12,
    veinCaliberScale: 0.82,
    arteryCaliberScale: 0.98,
    arteryPulseGain: 0.72,
    veinCompressGain: 1.12,
    nerveCaliberScale: 0.94,
    armAdiposeMm: -1.5,
    surfReliefAmp: 1.32,
    surfCurvatureScale: 1.06,
    surfStiffness: 1.18,
    handPresetId: "senil",
    seed: 505,
  }),
});

export const DEFAULT_ECO_TISSUE_COLORS = Object.freeze({
  myocardium: "#9b3135",
  vessels: "#b8363c",
  bones: "#d6c8ad",
  thoraxSkin: "#c69274",
});

/** Crea una copia editable completa de los parámetros procedurales de Eco Corazón. */
export function createDefaultEcoProceduralParams() {
  return {
    ...ECO_PATIENT_PRESETS.normal,
    presetId: "normal",
    colorSaturationPct: 100,
    celSoftnessPct: 28,
    sssBoostPct: 100,
    colorTemp: 0,
    customTissuesEnabled: false,
    tissueColorCoupling: true,
    tissueColors: { ...DEFAULT_ECO_TISSUE_COLORS },
    syncHandWithPatient: false,
  };
}

/** Generador pseudoaleatorio determinista LCG 32-bit (cero `Math.random`). */
export function seededRandomEco(seed = 1) {
  let s = (Math.abs(Math.floor(Number(seed) || 1)) >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Genera un perfil de paciente reproducible por semilla dentro de cotas clínicas seguras. */
export function generateProceduralPatient(seed = 1) {
  const s = (Math.abs(Math.floor(Number(seed) || 1)) % 9999) + 1;
  const rng = seededRandomEco(s * 6151 + 19);
  const pick = (lo, hi, dec = 2) => Number((lo + rng() * (hi - lo)).toFixed(dec));
  const handList = ["estandar", "delgada", "atletica", "edematosa", "senil", "robusta"];
  const handPresetId = handList[Math.floor(rng() * handList.length)] || "estandar";

  const heartSizeScale = pick(0.88, 1.20, 2);
  const contractilityScale = pick(0.50, 1.32, 2);
  const armAdiposeMm = pick(-2.0, 6.2, 1);
  const thoraxVolumeScale = clamp(Number((0.96 + Math.max(0, armAdiposeMm) * 0.022 + (rng() - 0.5) * 0.06).toFixed(2)), 0.90, 1.16);
  const veinCaliberScale = clamp(Number((1.16 - Math.max(0, armAdiposeMm) * 0.06 + (rng() - 0.5) * 0.24).toFixed(2)), 0.62, 1.42);

  return {
    id: "custom",
    presetId: "custom",
    label: `Paciente #${s}`,
    seed: s,
    bpm: Math.round(52 + rng() * 52),
    respRate: Math.round(11 + rng() * 12),
    heartSizeScale,
    contractilityScale,
    lvWallScale: pick(0.88, 1.26, 2),
    valveMobilityScale: pick(0.58, 1.16, 2),
    pulmExpansionScale: pick(0.76, 1.36, 2),
    thoraxVolumeScale,
    veinCaliberScale,
    arteryCaliberScale: pick(0.86, 1.20, 2),
    arteryPulseGain: pick(0.58, 1.42, 2),
    veinCompressGain: pick(0.60, 1.26, 2),
    nerveCaliberScale: pick(0.88, 1.16, 2),
    armAdiposeMm,
    surfReliefAmp: pick(0.65, 1.42, 2),
    surfCurvatureScale: pick(0.74, 1.32, 2),
    surfStiffness: pick(0.72, 1.45, 2),
    handPresetId,
  };
}

/**
 * Calcula indicadores clínicos derivados puros para telemetría en vivo del panel izquierdo.
 */
export function evaluateEcoClinicalSummary(params = null, bpm = 72, respRate = 14) {
  const p = { ...ECO_PATIENT_PRESETS.normal, ...(params || {}) };
  const c = clamp(Number(p.contractilityScale) || 1.0, 0.4, 1.55);
  const v = clamp(Number(p.veinCaliberScale) || 1.0, 0.55, 1.55);
  const ad = clamp(Number(p.armAdiposeMm) || 0.0, -3, 8);
  const tVol = clamp(Number(p.thoraxVolumeScale) || 1.0, 0.88, 1.18);
  const pExp = clamp(Number(p.pulmExpansionScale) || 1.0, 0.65, 1.5);

  const lvefPct = Math.round(clamp(60 * (0.28 + 0.72 * c) - Math.max(0, (p.heartSizeScale || 1) - 1) * 18, 22, 78));

  const venousScore = v - ad * 0.065;
  const venousAccessLabel = venousScore >= 0.96 ? "Fácil" : venousScore >= 0.70 ? "Moderado" : "Difícil";

  const winPenalty = Math.max(0, tVol - 1.02) * 3.0 + Math.max(0, pExp - 1.08) * 1.6;
  const windowDifficultyLabel = winPenalty >= 0.55 ? "Compleja" : winPenalty >= 0.25 ? "Moderada" : "Óptima";

  const effBpm = Math.round(Number.isFinite(bpm) ? bpm : p.bpm || 72);
  const effResp = Math.round(Number.isFinite(respRate) ? respRate : p.respRate || 14);
  const seed = Number(p.seed || 0);

  return {
    lvefPct,
    venousAccessLabel,
    windowDifficultyLabel,
    bpm: effBpm,
    respRate: effResp,
    seed,
    shortSummary: `FEVI ${lvefPct}% · FC ${effBpm} · FR ${effResp} · Venas ${venousAccessLabel} · #${seed}`,
  };
}

/**
 * Deriva una paleta acoplada de tejidos 3D para Eco Corazón (cuando el usuario activa
 * personalización de colores de tejidos). Devuelve `null` si está desactivada para
 * preservar exactamente los colores de fábrica.
 */
export function deriveEcoTissueColors(tissueColors = null, opts = null) {
  const coupling = opts?.coupling !== false;
  const tc = { ...DEFAULT_ECO_TISSUE_COLORS, ...(tissueColors || {}) };
  const myo = hexToRgb01(tc.myocardium);
  const ves = hexToRgb01(tc.vessels);
  const bone = hexToRgb01(tc.bones);
  const skin = hexToRgb01(tc.thoraxSkin);

  if (!coupling) {
    return {
      myocardium: myo,
      artery: ves,
      vein: [0.22, 0.36, 0.68],
      bones: bone,
      cartilage: [0.58, 0.76, 0.80],
      thoraxSkin: skin,
      armSkin: skin,
      pericardium: [0.76, 0.72, 0.66],
      liver: [0.46, 0.20, 0.16],
      lungs: [0.72, 0.56, 0.60],
      diaphragm: [0.68, 0.34, 0.30],
    };
  }

  return {
    myocardium: myo,
    artery: mixRgb(ves, myo, 0.18),
    vein: mixRgb(scaleRgb(ves, 0.38, 0.45, 0.92), [0.18, 0.34, 0.68], 0.58),
    bones: bone,
    cartilage: mixRgb(bone, [0.48, 0.76, 0.82], 0.62),
    thoraxSkin: skin,
    armSkin: mixRgb(skin, [0.78, 0.58, 0.46], 0.18),
    pericardium: mixRgb(bone, skin, 0.28),
    liver: scaleRgb(mixRgb(myo, [0.44, 0.22, 0.14], 0.55), 0.92, 0.84, 0.78),
    lungs: mixRgb(myo, [0.74, 0.66, 0.70], 0.68),
    diaphragm: mixRgb(myo, skin, 0.36),
  };
}

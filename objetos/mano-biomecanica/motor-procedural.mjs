/**
 * Motor Procedural Anatómico y Biomecánico en Tiempo Real
 * (`objetos/mano-biomecanica/motor-procedural.mjs`, M-PRO-22).
 *
 * Funciones puras (CERO dependencias de DOM o WebGL):
 *   - `PROCEDURAL_PRESETS`: perfiles anatómicos (`estandar`, `delgada`, `atletica`, `edematosa`).
 *   - `createDefaultProceduralParams()`: estado inicial editable.
 *   - `seededRandom(seed)`: generador LCG determinista puro.
 *   - `generateProceduralHandVariant(seed)`: genera una variante anatómica reproducible por semilla.
 *   - `evaluateProceduralDynamics(handResult, contactPacket, params)`:
 *       calcula activación muscular viva [0..1] por grupo (tenar, hipotenar, interóseos, antebrazo),
 *       abultamiento por conservación de volumen, tinte hiperémico sutil, espesores histológicos
 *       concéntricos (dermis / hipodermis), elasticidad de pulpejos y parámetros GPU (`detailStrength`, `inkWidthScale`).
 *
 * Nota: los factores de abultamiento isométrico y los espesores histológicos relativos son
 * aproximaciones visuales educativas del simulador (PENDIENTE DE VERIFICAR frente a
 * ultrasonografía cutánea de alta frecuencia / RM morfométrica dinámica).
 */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Perfiles anatómicos procedurales listos para usar en el Estudio 3D. */
export const PROCEDURAL_PRESETS = Object.freeze({
  estandar: Object.freeze({
    id: "estandar",
    label: "Estándar",
    muscleScale: 1.0,
    dermisScale: 1.0,
    hypodermisScale: 1.0,
    detailPct: 85,
    inkPct: 90,
    liveContraction: true,
    padSquish: true,
    seed: 0,
  }),
  delgada: Object.freeze({
    id: "delgada",
    label: "Grácil",
    muscleScale: 0.78,
    dermisScale: 0.80,
    hypodermisScale: 0.68,
    detailPct: 90,
    inkPct: 85,
    liveContraction: true,
    padSquish: true,
    seed: 101,
  }),
  atletica: Object.freeze({
    id: "atletica",
    label: "Atlética",
    muscleScale: 1.32,
    dermisScale: 1.08,
    hypodermisScale: 0.76,
    detailPct: 100,
    inkPct: 102,
    liveContraction: true,
    padSquish: true,
    seed: 202,
  }),
  edematosa: Object.freeze({
    id: "edematosa",
    label: "Edema",
    muscleScale: 1.02,
    dermisScale: 1.38,
    hypodermisScale: 1.62,
    detailPct: 75,
    inkPct: 80,
    liveContraction: true,
    padSquish: true,
    seed: 303,
  }),
});

/** Crea un objeto editable clonado del preset `estandar`. */
export function createDefaultProceduralParams() {
  return { ...PROCEDURAL_PRESETS.estandar };
}

/** Generador pseudoaleatorio determinista (LCG 32-bit, sin `Math.random`). */
export function seededRandom(seed = 1) {
  let state = (Number(seed) >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Genera una variante anatómica reproducible por semilla dentro de cotas clínicas seguras.
 * @param {number} seed
 */
export function generateProceduralHandVariant(seed = 1) {
  const s = (Math.abs(Math.floor(Number(seed) || 1)) % 9999) + 1;
  const rng = seededRandom(s * 7919 + 31);
  const pick = (lo, hi, dec = 2) => {
    const val = lo + rng() * (hi - lo);
    return Number(val.toFixed(dec));
  };
  return {
    id: "custom",
    presetId: "custom",
    label: `Semilla #${s}`,
    seed: s,
    muscleScale: pick(0.74, 1.38, 2),
    dermisScale: pick(0.70, 1.45, 2),
    hypodermisScale: pick(0.65, 1.65, 2),
    detailPct: Math.round(65 + rng() * 35),
    inkPct: Math.round(70 + rng() * 55),
    liveContraction: true,
    padSquish: true,
  };
}

/**
 * Evalúa la dinámica procedural completa del cuadro actual (activación muscular, abultamiento,
 * hiperemia, espesores histológicos concéntricos, elasticidad de pulpejos y estilo GPU).
 */
export function evaluateProceduralDynamics(handResult = null, contactPacket = null, rawParams = null) {
  const p = { ...PROCEDURAL_PRESETS.estandar, ...(rawParams || {}) };
  const muscleScale = clamp(Number(p.muscleScale) || 1.0, 0.65, 1.45);
  const dermisScale = clamp(Number(p.dermisScale) || 1.0, 0.60, 1.60);
  const hypodermisScale = clamp(Number(p.hypodermisScale) || 1.0, 0.50, 1.80);
  const detailStrength = clamp((Number(p.detailPct ?? 85)) / 100, 0, 1);
  const inkWidthScale = clamp((Number(p.inkPct ?? 90)) / 100, 0, 1.6);
  const liveContraction = p.liveContraction !== false;
  const padSquish = p.padSquish !== false;

  const comp01 = clamp(((contactPacket?.maneuvers?.compressPct ?? 0)) / 100, 0, 1);
  const joints = handResult?.joints || {};
  const th = joints.thumb || {};
  const ix = joints.index || {};
  const md = joints.middle || {};
  const rg = joints.ring || {};
  const pk = joints.pinky || {};

  // Activación normalizada [0..1] por grupo muscular según postura real y fuerza axial
  const thumbEffort = clamp(
    (Math.max(0, th.cmcFlex ?? 0) / 50) * 0.40 +
    (Math.max(0, th.cmcAbd ?? 0) / 60) * 0.25 +
    (Math.max(0, th.mcpFlex ?? 0) / 55) * 0.35,
    0,
    1
  );
  const avgFingerFlex = clamp(
    (
      Math.max(0, ix.mcpFlex ?? 0) + Math.max(0, md.mcpFlex ?? 0) +
      Math.max(0, rg.mcpFlex ?? 0) + Math.max(0, pk.mcpFlex ?? 0)
    ) / (4 * 85) * 0.45 +
    (
      Math.max(0, ix.pipFlex ?? 0) + Math.max(0, md.pipFlex ?? 0) +
      Math.max(0, rg.pipFlex ?? 0) + Math.max(0, pk.pipFlex ?? 0)
    ) / (4 * 100) * 0.55,
    0,
    1
  );
  const arch01 = clamp((joints.palmarArch ?? 0) / 25, 0, 1);
  const prono01 = clamp(Math.abs(joints.forearmPronoSup ?? 0) / 85, 0, 1);

  const actThenar = clamp(thumbEffort * 0.60 + comp01 * 0.40, 0, 1);
  const actHypothenar = clamp(arch01 * 0.40 + (Math.max(0, pk.mcpFlex ?? 0) / 85) * 0.28 + comp01 * 0.32, 0, 1);
  const actInterossei = clamp(avgFingerFlex * 0.55 + comp01 * 0.45, 0, 1);
  const actForearm = clamp(prono01 * 0.45 + avgFingerFlex * 0.25 + comp01 * 0.30, 0, 1);

  const bulgeFor = (act) => clamp(muscleScale * (liveContraction ? 1 + 0.24 * act : 1.0), 0.62, 1.65);
  const avgAct = (actThenar + actHypothenar + actInterossei) / 3;
  const effortTint = liveContraction ? clamp(avgAct * 0.16, 0, 0.16) : 0;

  // Espesores histológicos estrictamente concéntricos (dermis < hipodermis)
  // Valores aproximados del simulador (PENDIENTE DE VERIFICAR)
  const dermisThickCm = clamp(0.085 * dermisScale, 0.045, 0.145);
  const hypodermisThickCm = Math.max(
    dermisThickCm + 0.045,
    clamp(0.175 * hypodermisScale, 0.095, 0.340)
  );
  const padSquishAmt = padSquish ? clamp(0.35 + comp01 * 0.65, 0, 1) : 0;

  return {
    active: true,
    seed: Number(p.seed) || 0,
    presetId: p.id || p.presetId || "estandar",
    label: p.label || (PROCEDURAL_PRESETS[p.id]?.label ?? "Estándar"),
    muscleScale,
    thenarBulge: +bulgeFor(actThenar).toFixed(4),
    hypothenarBulge: +bulgeFor(actHypothenar).toFixed(4),
    interosseiBulge: +bulgeFor(actInterossei).toFixed(4),
    forearmBulge: +bulgeFor(actForearm).toFixed(4),
    activations: {
      thenar: +actThenar.toFixed(3),
      hypothenar: +actHypothenar.toFixed(3),
      interossei: +actInterossei.toFixed(3),
      forearm: +actForearm.toFixed(3),
    },
    effortTint: +effortTint.toFixed(4),
    dermisThickCm: +dermisThickCm.toFixed(4),
    hypodermisThickCm: +hypodermisThickCm.toFixed(4),
    padSquishAmt: +padSquishAmt.toFixed(3),
    detailStrength: +detailStrength.toFixed(3),
    inkWidthScale: +inkWidthScale.toFixed(3),
  };
}

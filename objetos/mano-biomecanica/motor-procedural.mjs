/**
 * Motor Procedural Anatómico y Biomecánico en Tiempo Real
 * (`objetos/mano-biomecanica/motor-procedural.mjs`, M-PRO-22 / M-PRO-28).
 *
 * Funciones puras (CERO dependencias de DOM o WebGL):
 *   - `PROCEDURAL_PRESETS`: 6 perfiles anatómicos (`estandar`, `delgada`, `atletica`, `edematosa`, `senil`, `robusta`).
 *   - `createDefaultProceduralParams()`: estado inicial editable acoplado (anatomía + piel procedural).
 *   - `seededRandom(seed)`: generador LCG determinista puro.
 *   - `generateProceduralHandVariant(seed)`: genera una variante anatómica reproducible por semilla.
 *   - `evaluateProceduralDynamics(handResult, contactPacket, params)`:
 *       calcula activación muscular viva [0..1] por grupo (tenar, hipotenar, interóseos, antebrazo),
 *       abultamiento por conservación de volumen, tinte hiperémico sutil, espesores histológicos
 *       concéntricos (dermis / hipodermis), **acoplamiento piel ↔ anatomía (`skinCoupling`)** para
 *       evitar *poke-through* en dorso/nudillos/muñeca/antebrazo, elasticidad de pulpejos y parámetros GPU.
 *
 * Nota: los factores de abultamiento isométrico, acoplamiento cutáneo y espesores histológicos relativos
 * son aproximaciones visuales educativas del simulador (PENDIENTE DE VERIFICAR frente a
 * ultrasonografía cutánea de alta frecuencia / RM morfométrica dinámica).
 */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Perfiles anatómicos procedurales listos para usar en el Estudio 3D. */
export const PROCEDURAL_PRESETS = Object.freeze({
  estandar: Object.freeze({
    id: "estandar",
    label: "Estándar",
    muscleScale: 1.0,
    boneCaliber: 1.0,
    tendonRelief: 1.0,
    forearmScale: 1.0,
    skinPaddingScale: 1.0,
    dermisScale: 1.0,
    hypodermisScale: 1.0,
    skinRelief: 55,
    skinWarmth: 0,
    vascularity: 35,
    detailPct: 85,
    inkPct: 90,
    autoAlignSkin: true,
    liveContraction: true,
    padSquish: true,
    seed: 0,
  }),
  delgada: Object.freeze({
    id: "delgada",
    label: "Grácil",
    muscleScale: 0.78,
    boneCaliber: 0.90,
    tendonRelief: 1.0,
    forearmScale: 0.86,
    skinPaddingScale: 0.92,
    dermisScale: 0.80,
    hypodermisScale: 0.68,
    skinRelief: 65,
    skinWarmth: -2,
    vascularity: 30,
    detailPct: 90,
    inkPct: 85,
    autoAlignSkin: true,
    liveContraction: true,
    padSquish: true,
    seed: 101,
  }),
  atletica: Object.freeze({
    id: "atletica",
    label: "Atlética",
    muscleScale: 1.32,
    boneCaliber: 1.08,
    tendonRelief: 1.18,
    forearmScale: 1.22,
    skinPaddingScale: 1.04,
    dermisScale: 1.08,
    hypodermisScale: 0.76,
    skinRelief: 76,
    skinWarmth: 4,
    vascularity: 52,
    detailPct: 100,
    inkPct: 102,
    autoAlignSkin: true,
    liveContraction: true,
    padSquish: true,
    seed: 202,
  }),
  edematosa: Object.freeze({
    id: "edematosa",
    label: "Edema",
    muscleScale: 1.02,
    boneCaliber: 1.0,
    tendonRelief: 0.82,
    forearmScale: 1.06,
    skinPaddingScale: 1.04,
    dermisScale: 1.38,
    hypodermisScale: 1.62,
    skinRelief: 28,
    skinWarmth: 8,
    vascularity: 62,
    detailPct: 75,
    inkPct: 80,
    autoAlignSkin: true,
    liveContraction: true,
    padSquish: true,
    seed: 303,
  }),
  senil: Object.freeze({
    id: "senil",
    label: "Tendinosa",
    muscleScale: 0.80,
    boneCaliber: 0.94,
    tendonRelief: 1.32,
    forearmScale: 0.84,
    skinPaddingScale: 0.86,
    dermisScale: 0.74,
    hypodermisScale: 0.58,
    skinRelief: 88,
    skinWarmth: -4,
    vascularity: 26,
    detailPct: 95,
    inkPct: 96,
    autoAlignSkin: true,
    liveContraction: true,
    padSquish: true,
    seed: 404,
  }),
  robusta: Object.freeze({
    id: "robusta",
    label: "Robusta",
    muscleScale: 1.30,
    boneCaliber: 1.18,
    tendonRelief: 1.12,
    forearmScale: 1.24,
    skinPaddingScale: 1.16,
    dermisScale: 1.14,
    hypodermisScale: 1.12,
    skinRelief: 62,
    skinWarmth: 6,
    vascularity: 46,
    detailPct: 90,
    inkPct: 96,
    autoAlignSkin: true,
    liveContraction: true,
    padSquish: true,
    seed: 505,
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
  const muscleScale = pick(0.74, 1.38, 2);
  const boneCaliber = pick(0.86, 1.18, 2);
  const tendonRelief = pick(0.75, 1.32, 2);
  const forearmScale = clamp(Number((0.72 + muscleScale * 0.28 + (rng() - 0.5) * 0.14).toFixed(2)), 0.78, 1.32);
  const skinPaddingScale = clamp(Number((0.88 + (muscleScale - 1.0) * 0.24 + (rng() - 0.5) * 0.12).toFixed(2)), 0.80, 1.30);
  return {
    id: "custom",
    presetId: "custom",
    label: `Semilla #${s}`,
    seed: s,
    muscleScale,
    boneCaliber,
    tendonRelief,
    forearmScale,
    skinPaddingScale,
    dermisScale: pick(0.70, 1.45, 2),
    hypodermisScale: pick(0.65, 1.65, 2),
    skinRelief: Math.round(25 + rng() * 68),
    skinWarmth: Math.round(-16 + rng() * 32),
    vascularity: Math.round(20 + rng() * 60),
    detailPct: Math.round(65 + rng() * 35),
    inkPct: Math.round(70 + rng() * 55),
    autoAlignSkin: true,
    liveContraction: true,
    padSquish: true,
  };
}

/**
 * Evalúa la dinámica procedural completa del cuadro actual (activación muscular, abultamiento,
 * hiperemia, espesores histológicos concéntricos, acoplamiento piel ↔ anatomía, elasticidad de pulpejos y estilo GPU).
 */
export function evaluateProceduralDynamics(handResult = null, contactPacket = null, rawParams = null) {
  const p = { ...PROCEDURAL_PRESETS.estandar, ...(rawParams || {}) };
  const muscleScale = clamp(Number(p.muscleScale) || 1.0, 0.65, 1.45);
  const boneCaliber = clamp(Number(p.boneCaliber) || 1.0, 0.78, 1.25);
  const tendonRelief = clamp(Number(p.tendonRelief) || 1.0, 0.65, 1.45);
  const forearmScale = clamp(Number(p.forearmScale) || 1.0, 0.75, 1.35);
  const skinPaddingScale = clamp(Number(p.skinPaddingScale) || 1.0, 0.75, 1.45);
  const dermisScale = clamp(Number(p.dermisScale) || 1.0, 0.60, 1.60);
  const hypodermisScale = clamp(Number(p.hypodermisScale) || 1.0, 0.50, 1.80);
  const skinRelief01 = clamp((Number(p.skinRelief ?? 55)) / 100, 0, 1);
  const skinWarmth = clamp(Number(p.skinWarmth ?? 0), -30, 30);
  const vascularity01 = clamp((Number(p.vascularity ?? 35)) / 100, 0, 1);
  const detailStrength = clamp((Number(p.detailPct ?? 85)) / 100, 0, 1);
  const inkWidthScale = clamp((Number(p.inkPct ?? 90)) / 100, 0, 1.6);
  const autoAlignSkin = p.autoAlignSkin !== false;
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
  const thenarBulge = bulgeFor(actThenar);
  const hypothenarBulge = bulgeFor(actHypothenar);
  const interosseiBulge = bulgeFor(actInterossei);
  const forearmBulge = bulgeFor(actForearm);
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

  // M-PRO-28: Acoplamiento procedural Piel ↔ Anatomía (cero poke-through en dorso, nudillos, muñeca y antebrazo)
  // Mantiene baseOffsetMm suave para respetar el invariante M-PRO-22 d (edematosa vDerm < delgada vDerm)
  const baseOffsetMm = clamp((skinPaddingScale - 1.0) * 1.35, -0.45, 0.72);
  const skinCoupling = autoAlignSkin
    ? {
        baseOffsetMm: +baseOffsetMm.toFixed(3),
        dorsumLiftMm: +clamp(1.35 + (interosseiBulge - 1.0) * 2.1 + (tendonRelief - 1.0) * 0.85 + (boneCaliber - 1.0) * 0.85 + (skinPaddingScale - 1.0) * 0.8, 0.55, 3.8).toFixed(3),
        thenarLiftMm: +clamp(0.75 + (thenarBulge - 1.0) * 2.2 + (skinPaddingScale - 1.0) * 0.9, 0.15, 3.6).toFixed(3),
        hypothenarLiftMm: +clamp(0.65 + (hypothenarBulge - 1.0) * 2.0 + (skinPaddingScale - 1.0) * 0.85, 0.15, 3.4).toFixed(3),
        knuckleLiftMm: +clamp(0.85 + (boneCaliber - 1.0) * 1.45 + (tendonRelief - 1.0) * 0.65 + skinRelief01 * 0.45, 0.35, 3.0).toFixed(3),
        wristLiftMm: +clamp(1.10 + (boneCaliber - 1.0) * 1.35 + (skinPaddingScale - 1.0) * 0.80, 0.45, 3.0).toFixed(3),
        tendonRidgeMm: +clamp(skinRelief01 * tendonRelief * 0.55, 0, 0.95).toFixed(3),
        forearmSkinScale: +clamp(
          Math.max(forearmScale, 0.76 + 0.30 * forearmBulge, 0.86 + (boneCaliber - 1.0) * 0.40) *
          (0.92 + 0.08 * skinPaddingScale),
          0.78,
          1.48
        ).toFixed(3),
      }
    : {
        baseOffsetMm: +baseOffsetMm.toFixed(3),
        dorsumLiftMm: 0,
        thenarLiftMm: 0,
        hypothenarLiftMm: 0,
        knuckleLiftMm: 0,
        wristLiftMm: 0,
        tendonRidgeMm: +(skinRelief01 * 0.45).toFixed(3),
        forearmSkinScale: +clamp(forearmScale, 0.75, 1.35).toFixed(3),
      };

  return {
    active: true,
    seed: Number(p.seed) || 0,
    presetId: p.id || p.presetId || "estandar",
    label: p.label || (PROCEDURAL_PRESETS[p.id]?.label ?? "Estándar"),
    muscleScale,
    boneCaliber,
    tendonRelief,
    forearmScale,
    skinPaddingScale,
    skinRelief01: +skinRelief01.toFixed(3),
    skinWarmth,
    vascularity01: +vascularity01.toFixed(3),
    autoAlignSkin,
    thenarBulge: +thenarBulge.toFixed(4),
    hypothenarBulge: +hypothenarBulge.toFixed(4),
    interosseiBulge: +interosseiBulge.toFixed(4),
    forearmBulge: +forearmBulge.toFixed(4),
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
    skinCoupling,
  };
}

/**
 * Presets clínicos de ventanas ecocardiográficas y monitor vivo de músculos activos (`M-PRO-48`).
 * (`laboratorio-basico/ventanas-eco-presets.mjs`).
 *
 * Módulo puro (CERO dependencias de DOM o WebGL).
 * Diseñado para `3. Integración` sobre `Nivel 7 · Tórax Real` con Mano Izquierda.
 */

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export const ECO_WINDOW_PRESETS = Object.freeze({
  plax: Object.freeze({
    id: "plax",
    shortLabel: "PLAX",
    label: "Paraesternal Eje Largo (PLAX)",
    surfaceId: "torax",
    probeType: "phased",
    handedness: "left",
    gripId: "pencil",
    slideU: 2.2,
    slideV: 1.4,
    rotateDeg: -35,
    tiltDeg: -6,
    rockDeg: 4,
    compressPct: 28,
    clinicalTip: "3.er–4.º EIC izquierdo · marcador hacia hombro derecho (~10–11 h). Mano izquierda estable con apoyo hipotenar.",
  }),
  psax: Object.freeze({
    id: "psax",
    shortLabel: "PSAX",
    label: "Paraesternal Eje Corto (PSAX)",
    surfaceId: "torax",
    probeType: "phased",
    handedness: "left",
    gripId: "pencil",
    slideU: 2.2,
    slideV: 1.4,
    rotateDeg: 55,
    tiltDeg: -10,
    rockDeg: -4,
    compressPct: 30,
    clinicalTip: "Rotación horaria +90° desde PLAX · marcador hacia hombro izquierdo (~2 h). Bascula (Tilt) para barrer base→ápex.",
  }),
  a4c: Object.freeze({
    id: "a4c",
    shortLabel: "Apical 4C",
    label: "Apical 4 Cámaras (A4C)",
    surfaceId: "torax",
    probeType: "phased",
    handedness: "left",
    gripId: "pencil",
    slideU: 5.2,
    slideV: -2.8,
    rotateDeg: 0,
    tiltDeg: -22,
    rockDeg: -10,
    compressPct: 34,
    clinicalTip: "5.º EIC línea medioclavicular izquierda · marcador a las 3 h (axila izquierda), haz dirigido hacia hombro derecho.",
  }),
  subcostal: Object.freeze({
    id: "subcostal",
    shortLabel: "Subcostal",
    label: "Subcostal / Subxifoideo (Subx)",
    surfaceId: "torax",
    probeType: "phased",
    handedness: "left",
    gripId: "pencil",
    slideU: 0.4,
    slideV: -5.4,
    rotateDeg: 0,
    tiltDeg: -36,
    rockDeg: 6,
    compressPct: 45,
    clinicalTip: "Bajo apéndice xifoides · compresión firme controlada e inclinación cefálica pronunciada hacia el tórax izquierdo.",
  }),
});

export const ECO_WINDOW_ORDER = Object.freeze(["plax", "psax", "a4c", "subcostal"]);

/**
 * Evalúa qué músculos reales del antebrazo y la mano están trabajando en la maniobra actual.
 * Devuelve los 5–6 más activos ordenados de mayor a menor, con `pickId` Netter para enfocarlos en 3D.
 *
 * @param {object|null} txState  Estado del transductor (`rotateDeg`, `tiltDeg`, `rockDeg`, `compressPct`, `slideU`, `slideV`)
 * @param {object|null} handResult Resultado cinemático (`joints`)
 * @param {object|null} procDyn  Salida de `evaluateProceduralDynamics`
 */
export function evaluateActiveMusclesForManeuver(txState, handResult, procDyn = null) {
  const tx = txState || {};
  const j = handResult?.joints || {};
  const act = procDyn?.activations || {};

  const rot = Number(tx.rotateDeg) || 0;
  const tilt = Number(tx.tiltDeg) || 0;
  const rock = Number(tx.rockDeg) || 0;
  const comp = clamp((Number(tx.compressPct) || 0) / 100, 0, 1);
  const prono = Number(j.forearmPronoSup) || 0; // - pronación, + supinación
  const wFE = Number(j.wristFlexExt) || 0;      // + extensión, - flexión
  const wRU = Number(j.wristRadUln) || 0;       // + radial, - cubital

  const rotAbs = clamp(Math.abs(rot) / 90, 0, 1);
  const tiltAbs = clamp(Math.abs(tilt) / 40, 0, 1);
  const rockAbs = clamp(Math.abs(rock) / 30, 0, 1);

  const items = [];

  // 1. Pronación / Supinación (Rotate + postura antebrazo)
  const pronScore = clamp(Math.max(0, -prono) / 85 * 0.72 + (rot < 0 ? rotAbs * 0.45 : rotAbs * 0.15) + 0.12, 0.08, 1);
  const supScore = clamp(Math.max(0, prono) / 85 * 0.72 + (rot > 0 ? rotAbs * 0.45 : rotAbs * 0.15) + 0.12, 0.08, 1);
  if (pronScore >= supScore) {
    items.push({
      id: "pronator_teres",
      pickId: "muscle_pronator_teres",
      label: "Pronador redondo",
      role: "Pronación / Rotate",
      pct: Math.round(pronScore * 100),
    });
  } else {
    items.push({
      id: "supinator",
      pickId: "muscle_supinator",
      label: "Supinador",
      role: "Supinación / Rotate",
      pct: Math.round(supScore * 100),
    });
  }

  // 2. Flexo-extensión y desviación de muñeca (Tilt / Rock / Compress)
  const fcrScore = clamp(Math.max(0, -wFE) / 60 * 0.55 + Math.max(0, wRU) / 25 * 0.40 + tiltAbs * 0.35 + comp * 0.25, 0.10, 1);
  const ecrlScore = clamp(Math.max(0, wFE) / 60 * 0.55 + Math.max(0, wRU) / 25 * 0.35 + rockAbs * 0.38 + comp * 0.18, 0.10, 1);
  const fcuScore = clamp(Math.max(0, -wRU) / 35 * 0.60 + Math.max(0, -wFE) / 60 * 0.30 + rockAbs * 0.35 + comp * 0.20, 0.10, 1);

  items.push({
    id: "fcr",
    pickId: "muscle_fcr",
    label: "Flexor radial del carpo",
    role: "Estabiliza Tilt / Compresión",
    pct: Math.round(fcrScore * 100),
  });
  items.push({
    id: "ecrl",
    pickId: "muscle_ecrl",
    label: "Extensor radial largo (ECRL)",
    role: "Controla Rock / Extensión",
    pct: Math.round(ecrlScore * 100),
  });
  items.push({
    id: "fcu",
    pickId: "muscle_fcu",
    label: "Flexor cubital del carpo",
    role: "Anclaje cubital / Rock",
    pct: Math.round(fcuScore * 100),
  });

  // 3. Músculos intrínsecos de agarre de sonda (Tenar, 1.er Interóseo dorsal, Hipotenar)
  const thenarBase = Number.isFinite(act.thenar) ? act.thenar : 0.35;
  const thenarScore = clamp(thenarBase * 0.65 + comp * 0.35 + rotAbs * 0.22 + 0.18, 0.18, 1);
  items.push({
    id: "thenar_op",
    pickId: "muscle_thenar_op",
    label: "Oponente del pulgar (Tenar)",
    role: "Pinza + rodamiento en Rotate",
    pct: Math.round(thenarScore * 100),
  });

  const interBase = Number.isFinite(act.interossei) ? act.interossei : 0.30;
  const interScore = clamp(interBase * 0.65 + comp * 0.30 + rockAbs * 0.20 + 0.16, 0.15, 1);
  items.push({
    id: "dorsal_io1",
    pickId: "muscle_dorsal_interosseous_1",
    label: "1.er Interóseo dorsal",
    role: "Guía índice D2 sobre sonda",
    pct: Math.round(interScore * 100),
  });

  const hypoBase = Number.isFinite(act.hypothenar) ? act.hypothenar : 0.25;
  const hypoScore = clamp(hypoBase * 0.60 + comp * 0.28 + tiltAbs * 0.22 + 0.15, 0.14, 1);
  items.push({
    id: "hypothenar_adm",
    pickId: "muscle_hypothenar_adm",
    label: "Abductor del meñique (Hipotenar)",
    role: "Apoyo cutáneo D5",
    pct: Math.round(hypoScore * 100),
  });

  return items.sort((a, b) => b.pct - a.pct).slice(0, 5);
}

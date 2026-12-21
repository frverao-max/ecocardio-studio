/**
 * Motor puro de mecánica respiratoria (Fase 7 · F7-P05, sin DOM).
 * Modela el acoplamiento respiratorio entre pulmón/pleura, diafragma, hígado y VCI
 * en respiración espontánea vs ventilación mecánica con presión positiva (PPV).
 *
 * NOTA BIBLIOGRÁFICA: las amplitudes numéricas exactas (excursión diafragmática,
 * colapsabilidad/distensibilidad basal de VCI y velocidad de deslizamiento pleural)
 * son parámetros educativos del simulador marcados PENDIENTE DE VERIFICAR en docs/PENDIENTES.md.
 */

export const RESP_MODES = Object.freeze({
  SPONTANEOUS: "spontaneous",
  MECHANICAL_PPV: "mechanical_ppv",
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function evaluateRespirationMechanics({
  respPhase01 = 0,
  mode = RESP_MODES.SPONTANEOUS,
  respRateRpm = 14,
  tidalVolumeMl = 500,
  peepCmH2O = 5,
  baseIvcDiamCm = 1.8,
  colapsabilidadFactor = 0.42, // PENDIENTE DE VERIFICAR
  distensibilidadFactor = 0.24, // PENDIENTE DE VERIFICAR
} = {}) {
  const p = ((respPhase01 % 1) + 1) % 1;
  // Ciclo periódico suave: 0 y 1 coinciden exactamente (espiración basal)
  // Pico inspiratorio alrededor de p = 0.38
  let insp01;
  if (p <= 0.38) {
    insp01 = 0.5 - 0.5 * Math.cos((p / 0.38) * Math.PI);
  } else if (p <= 0.44) {
    insp01 = 1.0;
  } else {
    insp01 = 0.5 + 0.5 * Math.cos(((p - 0.44) / 0.56) * Math.PI);
  }
  // Exact zero at phase endpoints
  if (p < 1e-9 || 1 - p < 1e-9) insp01 = 0;

  const tvScale = clamp(tidalVolumeMl / 500, 0.4, 1.8);
  const diaphragmDisplacementYCm = -1.8 * tvScale * insp01; // caudal (-Y) en inspiración (PENDIENTE)
  const liverOffsetCm = [0, diaphragmDisplacementYCm * 0.85, 0.35 * tvScale * insp01]; // hígado sigue al diafragma
  const lungExpansion01 = clamp(insp01 * tvScale, 0, 1);

  // Derivada aproximada de insp01 para velocidad de deslizamiento pleural
  const periodSec = 60 / Math.max(6, Math.min(40, respRateRpm));
  const dInspDp = p <= 0.38
    ? (0.5 * Math.PI / 0.38) * Math.sin((p / 0.38) * Math.PI)
    : p <= 0.44
      ? 0
      : -(0.5 * Math.PI / 0.56) * Math.sin(((p - 0.44) / 0.56) * Math.PI);
  const pleuralSlideSpeedCmS = (dInspDp / periodSec) * 1.4 * tvScale; // PENDIENTE

  const isPpv = mode === RESP_MODES.MECHANICAL_PPV;
  // Espontánea: presión intratorácica negativa → VCI colapsa en inspiración
  // PPV: presión intratorácica positiva → VCI se distiende en inspiración
  const peepFactor = isPpv ? clamp(1 + (peepCmH2O - 5) * 0.015, 0.9, 1.25) : 1.0;
  const ivcDiameterCm = isPpv
    ? baseIvcDiamCm * peepFactor * (1 + distensibilidadFactor * insp01 * tvScale)
    : baseIvcDiamCm * (1 - colapsabilidadFactor * insp01 * tvScale);

  const intrathoracicPressureCmH2O = isPpv
    ? peepCmH2O + 10 * tvScale * insp01
    : -5 - 6 * tvScale * insp01;

  return {
    respPhase01: p,
    mode: isPpv ? RESP_MODES.MECHANICAL_PPV : RESP_MODES.SPONTANEOUS,
    insp01,
    diaphragmDisplacementYCm,
    liverOffsetCm,
    lungExpansion01,
    pleuralSlideSpeedCmS,
    ivcDiameterCm,
    ivcMinCm: isPpv ? baseIvcDiamCm * peepFactor : baseIvcDiamCm * (1 - colapsabilidadFactor * tvScale),
    ivcMaxCm: isPpv ? baseIvcDiamCm * peepFactor * (1 + distensibilidadFactor * tvScale) : baseIvcDiamCm,
    intrathoracicPressureCmH2O,
  };
}

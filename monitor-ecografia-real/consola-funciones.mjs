/**
 * Fachada pura de consola de ecógrafo (Fase 6 · sin DOM).
 * Envuelve los motores existentes de `monitor-ecografia-real/` y `mediciones-ett/`
 * sin modificarlos.
 */

import {
  getTransducerProfile,
  computePsfAtDepth,
  compressRfLog,
  differentialAttenuationStep,
  evaluateColorDoppler,
  computeAcousticTelemetry,
} from "./acoustic-physics.mjs?v=20261221f6";
import {
  TE7_EXAM_PRESETS,
  getTe7Preset,
  computeTe7BioTelemetry,
} from "./mecanicas/01-telemetria-te7-mi-ti/te7-telemetry-engine.mjs?v=20261221f6";
import {
  evaluateClinicalEcgMv,
  describeCardiacPhaseTag,
} from "./mecanicas/02-ecg-cineloop/ecg-cineloop-module.mjs?v=20261221f6";
import {
  createFlatTgc8,
  evaluateTgc8Spline,
  tgc8To3Band,
  computeITouchBMode,
} from "./mecanicas/03-tgc8-itouch-filtros/tgc8-itouch-filters.mjs?v=20261221f6";
import { CLINICAL_DOPPLER_SCENARIOS } from "./mecanicas/05-doppler-espectral-pw-cw/spectral-doppler-engine.mjs?v=20261221f6";
import { TteMeasurementEngine } from "../mediciones-ett/tte-measurement-engine.mjs?v=20261221f6";

export {
  TE7_EXAM_PRESETS,
  CLINICAL_DOPPLER_SCENARIOS,
  createFlatTgc8,
  evaluateTgc8Spline,
  tgc8To3Band,
  computeITouchBMode,
  evaluateClinicalEcgMv,
  describeCardiacPhaseTag,
  TteMeasurementEngine,
};

export function createConsoleState(overrides = {}) {
  return {
    probeSectorType: "phased",
    presetId: "cardiac",
    depthCm: 16,
    focusCm: 8,
    gain: 1.0,
    dynamicRangeDb: 55,
    tgc8: createFlatTgc8(),
    acousticPowerPct: 90,
    harmonicPSH: false,
    colorDoppler: false,
    frozen: false,
    ...overrides,
  };
}

export function evaluateConsoleSnapshot(state, sampleDepthCm = state.focusCm, rfEnvelope = 0.45) {
  const probeSpec = { sectorType: state.probeSectorType };
  const profile = getTransducerProfile(probeSpec);
  const tgcGain = evaluateTgc8Spline(sampleDepthCm, state.depthCm, state.tgc8);
  const bmodeBrightness = compressRfLog(rfEnvelope, state.dynamicRangeDb, state.gain * tgcGain);
  const psf = computePsfAtDepth(sampleDepthCm, state.focusCm, profile);
  const atten = differentialAttenuationStep(0.98, profile.freqMhz, sampleDepthCm);
  const telemetry = computeAcousticTelemetry(state.depthCm, probeSpec, state.focusCm);
  const bio = computeTe7BioTelemetry({
    depthCm: state.depthCm,
    probeSpec,
    focusCm: state.focusCm,
    presetId: state.presetId,
    acousticPowerPct: state.acousticPowerPct,
    harmonicPSH: state.harmonicPSH,
    colorDoppler: state.colorDoppler,
  });
  const preset = getTe7Preset(state.presetId);
  return {
    profile,
    preset,
    tgcGain,
    bmodeBrightness,
    psf,
    atten,
    telemetry,
    bio,
    dopplerSample: evaluateColorDoppler({
      flowType: "artery",
      rNorm: 0.1,
      cyclePhase: 0.18,
      pulse01: 0.9,
    }),
  };
}

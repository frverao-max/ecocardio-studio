/**
 * Motor puro de flujos vasculares arteriales y venosos (Fase 7 · F7-P06, sin DOM).
 * - Arterias: perfil pulsátil acoplado estrictamente a la sístole de `lib/cardiac-cycle.mjs`.
 * - Venas: perfil fásico acoplado al ciclo cardíaco y modulado por `respiracion-motor.mjs`
 *   (en espontánea el retorno venoso sube en inspiración; en PPV baja en inspiración).
 */

import { evaluateCardiacCycle } from "../lib/cardiac-cycle.mjs?v=20261221f7";
import { evaluateRespirationMechanics, RESP_MODES } from "./respiracion-motor.mjs?v=20261221f7";

export function evaluateVascularFlows({
  cardiacPhase01 = 0,
  respPhase01 = 0,
  bpm = 70,
  respMode = RESP_MODES.SPONTANEOUS,
  lvotScale = 1.0,
  aoJetScale = 1.0,
  mitralScale = 1.0,
  atrialKickScale = 1.0,
} = {}) {
  const c = evaluateCardiacCycle(cardiacPhase01, bpm);
  const r = evaluateRespirationMechanics({ respPhase01, mode: respMode });
  const p = c.phase;
  const b = c.boundaries;

  // 1. Flujos arteriales pulsátiles (pico dentro de la ventana sistólica ivctEnd..endSystoleEnd)
  const lvotMs = c.vLvotMs * lvotScale;
  const aortaMs = c.vLvotMs * aoJetScale;
  const isSystole = p > b.ivctEnd && p < b.endSystoleEnd;
  const systolicNorm = isSystole
    ? Math.sin(((p - b.ivctEnd) / Math.max(0.01, b.endSystoleEnd - b.ivctEnd)) * Math.PI)
    : 0;
  const carotidCmS = (18 + 82 * systolicNorm) * lvotScale; // PENDIENTE amplitud exacta
  const brachialCmS = (6 + 58 * systolicNorm - (p > b.endSystoleEnd && p < b.ivrtEnd ? 10 : 0)) * lvotScale;

  // Flujo mitral (onda E pasiva + onda A auricular escalada para soportar FA = 0)
  const rapidDur = Math.max(0.04, b.rapidFillEnd - b.ivrtEnd);
  const ePeak = b.ivrtEnd + rapidDur * 0.36;
  const eWave = p > b.ivrtEnd ? 0.86 * Math.exp(-Math.pow((p - ePeak) / (rapidDur * 0.34), 2)) : 0;
  const atrialDur = Math.max(0.03, 1 - b.diastasisEnd);
  const aPeak = b.diastasisEnd + atrialDur * 0.48;
  const aWave = p > b.diastasisEnd ? 0.54 * atrialKickScale * Math.exp(-Math.pow((p - aPeak) / (atrialDur * 0.28), 2)) : 0;
  const mitralMs = Math.max(eWave, aWave) * mitralScale;

  // 2. Flujos venosos fásicos (ondas S/D cardíacas moduladas por respiración)
  const isPpv = respMode === RESP_MODES.MECHANICAL_PPV;
  // Espontánea: presión intratorácica negativa en inspiración → AUMENTA retorno venoso hacia AD
  // PPV: presión intratorácica positiva en inspiración → REDUCE retorno venoso hacia AD
  const respMod = isPpv ? 1 - 0.34 * r.insp01 : 1 + 0.36 * r.insp01;
  const cardPhasic = 0.72 + 0.28 * Math.sin(p * Math.PI * 2 + 0.4) - 0.14 * c.atrialKick * atrialKickScale;

  const ivcCmS = 22 * cardPhasic * respMod; // hacia AD
  const hepaticVeinCmS = (28 * Math.sin(Math.min(1, p / Math.max(0.01, b.endSystoleEnd)) * Math.PI) * (p < b.endSystoleEnd ? 1 : 0) +
    16 * (p >= b.ivrtEnd && p < b.diastasisEnd ? 1 : 0) -
    10 * c.atrialKick * atrialKickScale) * respMod;
  const portalVeinCmS = 20 * (0.88 + 0.12 * Math.sin(p * Math.PI * 2)) * (isPpv ? 1 - 0.15 * r.insp01 : 1 + 0.15 * r.insp01);
  const jugularCmS = 18 * cardPhasic * respMod;

  return {
    cardiacPhase01: p,
    respPhase01: r.respPhase01,
    respMode: r.mode,
    isSystole,
    respMod,
    arterial: {
      lvotMs,
      aortaMs,
      carotidCmS,
      brachialCmS,
    },
    mitral: {
      totalMs: mitralMs,
      eWaveMs: eWave * mitralScale,
      aWaveMs: aWave * mitralScale,
    },
    venous: {
      ivcCmS,
      hepaticVeinCmS,
      portalVeinCmS,
      jugularCmS,
    },
  };
}

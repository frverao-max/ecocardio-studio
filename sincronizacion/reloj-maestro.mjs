/**
 * Reloj Maestro Único — Pieza F9-S01 (puro, sin DOM).
 * Entrega el MISMO instante autoritativo `tSec` a:
 *   - ciclo cardíaco (`lib/cardiac-cycle.mjs`)
 *   - respiración (`fisica/respiracion-motor.mjs`)
 *   - flujos arteriales y venosos (`fisica/flujos-vasculares.mjs`)
 *   - vistas 3D, 2D B-Mode, Modo M y Doppler Espectral (`views`).
 */

import { evaluateCardiacCycle } from "../lib/cardiac-cycle.mjs?v=20261221f9";
import { evaluateRespirationMechanics, RESP_MODES } from "../fisica/respiracion-motor.mjs?v=20261221f9";
import { evaluateVascularFlows } from "../fisica/flujos-vasculares.mjs?v=20261221f9";
import { getClinicalScenario, getBeatFactor } from "./escenarios-clinicos.mjs?v=20261221f9";

export class MasterPhysiologyClock {
  constructor({
    bpm = 70,
    respRateRpm = 14,
    respMode = RESP_MODES.SPONTANEOUS,
    scenarioId = "normal",
    tSec = 0,
  } = {}) {
    this.bpm = bpm;
    this.respRateRpm = respRateRpm;
    this.respMode = respMode;
    this.scenarioId = scenarioId;
    this.tSec = tSec;
    this.frozen = false;
  }

  step(dtSec) {
    if (this.frozen) return this.getSnapshot();
    const dt = Number.isFinite(dtSec) && dtSec > 0 ? dtSec : 0;
    this.tSec += dt;
    return this.getSnapshot();
  }

  setTime(tSec) {
    if (Number.isFinite(tSec) && tSec >= 0) this.tSec = tSec;
    return this.getSnapshot();
  }

  freeze() {
    this.frozen = true;
    return this.getSnapshot();
  }

  unfreeze() {
    this.frozen = false;
    return this.getSnapshot();
  }

  setScenario(id) {
    this.scenarioId = getClinicalScenario(id).id;
    return this.getSnapshot();
  }

  setBpm(bpm) {
    this.bpm = Math.max(40, Math.min(140, Number(bpm) || 70));
    return this.getSnapshot();
  }

  setRespMode(mode) {
    this.respMode = mode === RESP_MODES.MECHANICAL_PPV ? RESP_MODES.MECHANICAL_PPV : RESP_MODES.SPONTANEOUS;
    return this.getSnapshot();
  }

  seekToCardiacPhase(phase01, beatIndex = 0) {
    const p = ((phase01 % 1) + 1) % 1;
    const rrSec = 60 / this.bpm;
    this.tSec = (beatIndex + p) * rrSec;
    return this.getSnapshot();
  }

  getSnapshot() {
    const scenario = getClinicalScenario(this.scenarioId);
    const rrSec = 60 / this.bpm;
    const totalBeats = this.tSec / rrSec;
    const beatIndex = Math.floor(totalBeats);
    const cardiacPhase01 = totalBeats - beatIndex;
    const respPhase01 = ((this.tSec * (this.respRateRpm / 60)) % 1 + 1) % 1;
    const beatFactor = getBeatFactor(scenario, beatIndex);

    const cardiac = evaluateCardiacCycle(cardiacPhase01, this.bpm);
    const respiration = evaluateRespirationMechanics({
      respPhase01,
      mode: this.respMode,
      respRateRpm: this.respRateRpm,
      colapsabilidadFactor: scenario.ivcCollapsibility,
    });
    const flows = evaluateVascularFlows({
      cardiacPhase01,
      respPhase01,
      bpm: this.bpm,
      respMode: this.respMode,
      lvotScale: scenario.lvotScale * beatFactor,
      aoJetScale: scenario.aoJetScale * beatFactor,
      mitralScale: scenario.mitralScale * beatFactor,
      atrialKickScale: scenario.atrialKickScale,
    });

    const lvScaleFactor = scenario.lvEdvScale * (1 - 0.14 * cardiac.ventSystole);
    const aorticValveOpen = cardiac.valves.aorticOpen * scenario.aorticValveMaxOpen;
    const mitralValveOpen = cardiac.valves.mitralOpen;
    const ivsThicknessCm = 0.95 * scenario.wallHypertrophyScale * (1 + 0.35 * cardiac.wallThickening);
    const lvpwdThicknessCm = 0.9 * scenario.wallHypertrophyScale * (1 + 0.35 * cardiac.wallThickening);
    const lvDiameterCm = 5.0 * lvScaleFactor;
    const peakGradientMmHg = 4 * flows.arterial.aortaMs * flows.arterial.aortaMs;

    return {
      timestampSec: this.tSec,
      frozen: this.frozen,
      scenarioId: scenario.id,
      scenarioLabel: scenario.label,
      beatIndex,
      beatFactor,
      cardiacPhase01,
      respPhase01,
      cardiac,
      respiration,
      flows,
      views: {
        view3D: {
          cardiacPhase01,
          respPhase01,
          ventSystole: cardiac.ventSystole,
          wallThickening: cardiac.wallThickening,
          wallHypertrophyScale: scenario.wallHypertrophyScale,
          annularDescent: cardiac.annularDescent,
          atrialKick: cardiac.atrialKick * scenario.atrialKickScale,
          lvScaleFactor,
          aorticValveOpen,
          mitralValveOpen,
          diaphragmOffsetYCm: respiration.diaphragmDisplacementYCm,
          liverOffsetCm: respiration.liverOffsetCm,
          ivcDiameterCm: respiration.ivcDiameterCm,
        },
        view2DBMode: {
          cardiacPhase01,
          respPhase01,
          lvEndoScale: lvScaleFactor,
          wallHypertrophyScale: scenario.wallHypertrophyScale,
          wallThickening: cardiac.wallThickening,
          aorticValveOpen,
          mitralValveOpen,
          atrialKick: cardiac.atrialKick * scenario.atrialKickScale,
          ivcDiameterCm: respiration.ivcDiameterCm,
          ecgMv: cardiac.ecgMv,
        },
        viewMMode: {
          cardiacPhase01,
          respPhase01,
          lvDiameterCm,
          ivsThicknessCm,
          lvpwdThicknessCm,
          mvExcursionMm: mitralValveOpen * 22,
          ivcDiameterCm: respiration.ivcDiameterCm,
        },
        viewDoppler: {
          cardiacPhase01,
          respPhase01,
          lvotVelocityMs: flows.arterial.lvotMs,
          aorticVelocityMs: flows.arterial.aortaMs,
          mitralVelocityMs: flows.mitral.totalMs,
          mitralEWaveMs: flows.mitral.eWaveMs,
          mitralAWaveMs: flows.mitral.aWaveMs,
          ivcFlowCmS: flows.venous.ivcCmS,
          peakGradientMmHg,
          aliasingRisk: flows.arterial.aortaMs > 1.8 || scenario.aoTurbulence > 0.5,
        },
      },
    };
  }
}

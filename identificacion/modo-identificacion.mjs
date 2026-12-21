/**
 * Módulo de identificación 3D ↔ 2D y quiz "¿Qué es esto?" — Pieza F8-I02 (puro, sin DOM).
 * Reutiliza `src/tooltip-catalog.js` y `coach-a5c/a5c-coach-engine.mjs`.
 */

import { lookupStructureTooltip } from "../src/tooltip-catalog.js?v=20261221f8";
import { COACH_WINDOWS_META } from "../coach-a5c/a5c-coach-engine.mjs?v=20261221f8";

const FALLBACK_LABELS_ES = Object.freeze({
  lv: { name: "Ventrículo izquierdo (VI)", category: "Cámara cardíaca", summary: "Cámara sistémica principal que eyecta hacia la aorta." },
  rv: { name: "Ventrículo derecho (VD)", category: "Cámara cardíaca", summary: "Cámara anterior que eyecta hacia la arteria pulmonar." },
  la: { name: "Aurícula izquierda (AI)", category: "Cámara cardíaca", summary: "Recibe venas pulmonares y llena el VI vía mitral." },
  ra: { name: "Aurícula derecha (AD)", category: "Cámara cardíaca", summary: "Recibe VCS, VCI y seno coronario." },
  septum: { name: "Septo interventricular", category: "Pared cardíaca", summary: "Separa VI y VD; continuo con la pared anterior aórtica." },
  papillary: { name: "Músculos papilares", category: "Aparato subvalvular", summary: "Sostienen las cuerdas tendinosas mitrales." },
  aorta: { name: "Aorta ascendente / arco", category: "Gran vaso arterial", summary: "Principal arteria sistémica." },
  desc_aorta: { name: "Aorta torácica descendente", category: "Gran vaso arterial", summary: "Referencia posterior al corazón izquierdo en PLAX." },
  pulmonary: { name: "Tronco / arteria pulmonar", category: "Gran vaso arterial", summary: "Conduce sangre del VD hacia los pulmones." },
  pulmonary_veins: { name: "Venas pulmonares", category: "Vaso venoso", summary: "Retorno oxigenado hacia la AI." },
  svc: { name: "Vena cava superior (VCS)", category: "Gran vaso venoso", summary: "Retorno venoso superior hacia la AD." },
  ivc: { name: "Vena cava inferior (VCI)", category: "Gran vaso venoso", summary: "Retorno venoso inferior hacia la AD; clave para precarga." },
  mitral: { name: "Válvula mitral", category: "Válvula cardíaca", summary: "Válvula auriculoventricular izquierda (2 velos)." },
  tricuspid: { name: "Válvula tricúspide", category: "Válvula cardíaca", summary: "Válvula auriculoventricular derecha (3 velos)." },
  aortic_valve: { name: "Válvula aórtica", category: "Válvula cardíaca", summary: "Válvula semilunar tricúspide de salida del VI." },
  pulmonary_valve: { name: "Válvula pulmonar", category: "Válvula cardíaca", summary: "Válvula semilunar de salida del VD." },
  coronaries: { name: "Arterias coronarias", category: "Vasos coronarios", summary: "Irrigación arterial del miocardio." },
  cardiac_veins: { name: "Venas cardíacas / seno coronario", category: "Vasos coronarios", summary: "Drenaje venoso del miocardio hacia AD." },
  sternum: { name: "Esternón", category: "Hueso torácico", summary: "Barrera acústica anterior con sombra cortical." },
  costal_cartilage: { name: "Cartílago costal", category: "Cartílago torácico", summary: "Unión costo-esternal parcialmente permeable al haz." },
  ribs: { name: "Costillas", category: "Hueso torácico", summary: "Producen sombra acústica posterior; se escanea entre EIC." },
  liver: { name: "Hígado", category: "Órgano abdominal", summary: "Ventana acústica parenquimatosa para vistas subcostales y VCI." },
});

export { COACH_WINDOWS_META };

export function resolveStructureIdentity(structureId) {
  const tip = lookupStructureTooltip(structureId);
  const fb = FALLBACK_LABELS_ES[structureId];
  return {
    id: structureId,
    name: tip?.title || fb?.name || structureId,
    category: tip?.category || fb?.category || "Estructura anatómica",
    summary: tip?.body || tip?.summary || fb?.summary || "Estructura presente en el atlas SCC-EC.",
    clinicalPearl: tip?.pearl || tip?.clinicalPearl || "",
    hasTooltip: Boolean(tip),
    hasLabel: Boolean(tip?.title || fb?.name),
  };
}

export function verify3DTo2DIdentityMap(meshIds = [], contourIds = []) {
  const meshSet = new Set(meshIds);
  const missingIn3D = [];
  const unmappedLabels = [];
  let matchedCount = 0;

  for (const id of contourIds) {
    if (!meshSet.has(id)) {
      missingIn3D.push(id);
    } else {
      matchedCount += 1;
    }
    const info = resolveStructureIdentity(id);
    if (!info.hasLabel) unmappedLabels.push(id);
  }

  return {
    valid: missingIn3D.length === 0 && unmappedLabels.length === 0,
    missingIn3D,
    unmappedLabels,
    matchedCount,
  };
}

export class IdentificationQuizSession {
  constructor(structureIds = [], optionCount = 4) {
    this.pool = [...new Set(structureIds)];
    this.optionCount = Math.max(2, Math.min(optionCount, this.pool.length));
    this.index = 0;
    this.correct = 0;
    this.total = 0;
    this.currentQuestion = null;
  }

  nextQuestion() {
    if (this.pool.length === 0) return null;
    const targetId = this.pool[this.index % this.pool.length];
    this.index += 1;
    const distractors = this.pool.filter((id) => id !== targetId).slice(0, this.optionCount - 1);
    const options = [targetId, ...distractors]
      .sort()
      .map((id) => ({ id, label: resolveStructureIdentity(id).name }));
    this.currentQuestion = {
      targetId,
      prompt: "¿Qué estructura está resaltada?",
      options,
    };
    return this.currentQuestion;
  }

  submitAnswer(selectedId) {
    if (!this.currentQuestion) return null;
    const isCorrect = selectedId === this.currentQuestion.targetId;
    this.total += 1;
    if (isCorrect) this.correct += 1;
    const answerInfo = resolveStructureIdentity(this.currentQuestion.targetId);
    const result = {
      isCorrect,
      targetId: this.currentQuestion.targetId,
      selectedId,
      correctName: answerInfo.name,
      summary: answerInfo.summary,
      score: this.getScore(),
    };
    return result;
  }

  getScore() {
    return {
      correct: this.correct,
      total: this.total,
      pct: this.total > 0 ? Math.round((this.correct / this.total) * 100) : 0,
    };
  }

  reset() {
    this.index = 0;
    this.correct = 0;
    this.total = 0;
    this.currentQuestion = null;
  }
}

/**
 * Auto-Calibrador en Lazo Cerrado por Simulaciones (`docs/libro-ingenieria/herramientas/auto-calibrador.mjs`).
 *
 * Optimización inversa determinista (Simulation-Based Parameter Optimization):
 *   - Ejecuta cientos/miles de simulaciones sobre los motores REALES de `ecocardio-studio`
 *     para proponer los parámetros geométricos/heurísticos óptimos que minimizan el error
 *     frente a objetivos anatómicos o clínicos definidos por la autora.
 *   - REGLA CIENTÍFICA: NUNCA modifica constantes verificadas en PubMed (22.8°, 13.5°, 0.76, Keir 2007, RULA).
 *     Solo entrega propuestas auditables (antes → óptimo + código sugerido).
 *   - CERO dependencias de DOM o WebGL: corre igual en Node.js y en el navegador.
 */

import {
  CARPAL_BONES_LOCAL,
  SEGMENT_LENGTHS_CM,
} from "../../../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { solveHandCoupledToTransducer } from "../../../objetos/mano-biomecanica/cinematica-mano.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../../../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../../../transductor/transductor-specs.mjs";
import { FlatPlaneSurfaceLevel0 } from "../../../superficies-base/plano-nivel0.mjs";
import { InclinedPlaneSurfaceLevel1 } from "../../../superficies-base/plano-inclinado.mjs";
import { CylinderSurfaceLevel3 } from "../../../superficies-base/cilindro.mjs";
import { DomeSurfaceLevel4 } from "../../../superficies-base/cupula.mjs";
import { RibsPlaneSurfaceLevel6 } from "../../../superficies-base/costillas.mjs";

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * Optimizador determinista por descenso de coordenadas adaptativo con contracción de paso.
 */
export function runCoordinateSearch({
  initialParams,
  bounds,
  objectiveFn,
  maxIterations = 300,
  initialStepFrac = 0.15,
  minStepFrac = 1e-4,
}) {
  const keys = Object.keys(initialParams);
  const current = { ...initialParams };
  const initialError = objectiveFn(current);
  let bestError = initialError;
  let stepFrac = initialStepFrac;
  let evaluations = 1;
  const history = [{ step: 0, error: +bestError.toFixed(6) }];

  for (let iter = 1; iter <= maxIterations && stepFrac >= minStepFrac; iter++) {
    let improved = false;
    for (const k of keys) {
      const [lo, hi] = bounds[k];
      const delta = (hi - lo) * stepFrac;
      for (const dir of [-1, 1]) {
        const candVal = clamp(current[k] + dir * delta, lo, hi);
        if (candVal === current[k]) continue;
        const cand = { ...current, [k]: candVal };
        const err = objectiveFn(cand);
        evaluations++;
        if (err < bestError - 1e-9) {
          current[k] = candVal;
          bestError = err;
          improved = true;
        }
      }
    }
    if (!improved) {
      stepFrac *= 0.5;
    }
    if (iter % 10 === 0 || !improved) {
      history.push({ step: iter, error: +bestError.toFixed(6), stepFrac: +stepFrac.toFixed(5) });
    }
  }

  const improvementPct =
    initialError > 1e-9 ? +(((initialError - bestError) / initialError) * 100).toFixed(2) : 0;

  return {
    bestParams: current,
    initialError: +initialError.toFixed(6),
    bestError: +bestError.toFixed(6),
    improvementPct,
    evaluations,
    history,
  };
}

/**
 * Barrido sistemático multidimensional sobre un arreglo de ejes `{ name, values }`.
 */
export function runGridSweep({ axes, evalFn }) {
  let totalEvaluations = 0;
  let best = null;
  const samples = [];

  const recurse = (idx, combo) => {
    if (idx === axes.length) {
      const res = evalFn({ ...combo });
      totalEvaluations++;
      const entry = { params: { ...combo }, ...res };
      samples.push(entry);
      if (!best || entry.score < best.score) {
        best = entry;
      }
      return;
    }
    const ax = axes[idx];
    for (const val of ax.values) {
      combo[ax.name] = val;
      recurse(idx + 1, combo);
    }
  };

  recurse(0, {});
  return { totalEvaluations, best, samples };
}

/**
 * Calibrador 1 · Alineación Carpo ↔ 5 Bases Metacarpianas (CMC).
 * Mantiene inmutables todas las longitudes óseas y constantes PubMed.
 * Optimiza los `cmcOffset` para que cada base quede exactamente a `targetDistCm` de su hueso carpiano.
 */
export function calibrateCarpalCmcAlignment({ targetDistCm = 0.36, maxIterations = 300 } = {}) {
  const mapping = [
    { finger: "thumb", carpal: "trapezium" },
    { finger: "index", carpal: "trapezoid" },
    { finger: "middle", carpal: "capitate" },
    { finger: "ring", carpal: "hamate" },
    { finger: "pinky", carpal: "hamate" },
  ];
  const carpalById = Object.fromEntries(CARPAL_BONES_LOCAL.map((c) => [c.id, c]));
  const rows = [];
  let totalEvaluations = 0;

  for (const m of mapping) {
    const seg = SEGMENT_LENGTHS_CM.fingers[m.finger];
    const cb = carpalById[m.carpal];
    const [ix, iy, iz] = seg.cmcOffset;
    const [cx, cy, cz] = cb.pos;

    const initialParams = { dx: ix - cx, dy: iy - cy, dz: iz - cz };
    const bounds = {
      dx: [m.finger === "middle" ? 0 : -0.65, m.finger === "middle" ? 0 : 0.65],
      dy: [0.12, 0.55],
      dz: [-0.25, 0.35],
    };

    const opt = runCoordinateSearch({
      initialParams,
      bounds,
      maxIterations,
      objectiveFn: (p) => {
        const d = Math.hypot(p.dx, p.dy, p.dz);
        const targetErr = Math.abs(d - targetDistCm);
        const lateralPen = m.finger === "ring" ? Math.abs(p.dx - 0.24) * 0.2 : m.finger === "pinky" ? Math.abs(p.dx + 0.36) * 0.2 : 0;
        return targetErr + lateralPen;
      },
    });
    totalEvaluations += opt.evaluations;

    const beforeDist = Math.hypot(initialParams.dx, initialParams.dy, initialParams.dz);
    const afterDist = Math.hypot(opt.bestParams.dx, opt.bestParams.dy, opt.bestParams.dz);
    const optOffset = [
      +(cx + opt.bestParams.dx).toFixed(3),
      +(cy + opt.bestParams.dy).toFixed(3),
      +(cz + opt.bestParams.dz).toFixed(3),
    ];

    rows.push({
      label: `${m.finger} ↔ ${m.carpal}`,
      before: `[${ix.toFixed(2)}, ${iy.toFixed(2)}, ${iz.toFixed(2)}] (${(beforeDist * 10).toFixed(1)} mm)`,
      after: `[${optOffset[0].toFixed(2)}, ${optOffset[1].toFixed(2)}, ${optOffset[2].toFixed(2)}] (${(afterDist * 10).toFixed(1)} mm)`,
      afterDistCm: +afterDist.toFixed(4),
      optOffset,
    });
  }

  const codeSnippet = rows
    .map((r) => `// ${r.label}\ncmcOffset: [${r.optOffset.join(", ")}],`)
    .join("\n");

  return {
    id: "carpal_cmc",
    title: "Alineación Carpo ↔ 5 Bases Metacarpianas",
    totalEvaluations,
    summary: `Objetivo: ${(targetDistCm * 10).toFixed(1)} mm por articulación CMC (longitudes óseas y constantes PubMed intactas).`,
    rows,
    codeSnippet,
  };
}

function makeSurfaceById(surfaceId) {
  if (surfaceId === "inclinado") return new InclinedPlaneSurfaceLevel1({ angleDeg: 20 });
  if (surfaceId === "cilindro") return new CylinderSurfaceLevel3();
  if (surfaceId === "cupula") return new DomeSurfaceLevel4();
  if (surfaceId === "costillas") return new RibsPlaneSurfaceLevel6();
  return new FlatPlaneSurfaceLevel0();
}

/**
 * Calibrador 2 · Estabilidad de Agarre Mano ↔ Transductor (barrido real compresión × agarre).
 * No toca Keir 2007 ni RULA: busca el punto de operación más seguro y estable.
 */
export function calibrateGripStability({
  probeType = "linear",
  useGel = true,
  surfaceId = "plano0",
} = {}) {
  const surface = makeSurfaceById(surfaceId);
  const spec = PROBE_SPECS[probeType] || PROBE_SPECS.linear;
  const compressVals = [];
  for (let c = 0; c <= 100; c += 10) compressVals.push(c);

  const sweep = runGridSweep({
    axes: [
      { name: "gripId", values: ["palmar", "pencil", "pinch"] },
      { name: "compressPct", values: compressVals },
    ],
    evalFn: ({ gripId, compressPct }) => {
      const cp = solveTransducerOnSurface(
        surface,
        createTransducerState({ probeType, compressPct, useGel }),
        spec
      );
      const hand = solveHandCoupledToTransducer(cp, gripId, surface, { probeType });
      const contact = cp.coupling.contactRatio01;
      const gp = hand.gripPhysics;
      const slip = gp ? gp.gripSlipRisk01 : 0.5;
      const torque = gp ? gp.wristTorqueNm : 0.5;
      const rula = hand.ergonomics.rula.wristForearmTotal;
      // Función de costo: minimizar (falta de contacto + deslizamiento + torque + carga RULA)
      const score = (1 - contact) * 4.0 + slip * 2.0 + torque * 1.5 + Math.max(0, rula - 2) * 0.45;
      return { score, contact, slip, torque, rula };
    },
  });

  const b = sweep.best;
  const rows = [
    { label: "Agarre óptimo", before: "pinch (referencia riesgo)", after: `${b.params.gripId}` },
    { label: "Compresión", before: "12%", after: `${b.params.compressPct}%` },
    { label: "Contacto huella", before: "—", after: `${Math.round(b.contact * 100)}%` },
    { label: "Riesgo deslizamiento (slip)", before: "—", after: `${Math.round(b.slip * 100)}%` },
    { label: "Torque muñeca", before: "—", after: `${b.torque.toFixed(2)} N·m` },
    { label: "RULA (Pasos 3–4)", before: "—", after: `${b.rula}/6` },
  ];

  const codeSnippet = `// Punto óptimo (${probeType}, ${surfaceId}, gel=${useGel})
const OPTIMAL_GRIP = { gripId: "${b.params.gripId}", compressPct: ${b.params.compressPct} };
// Contacto=${Math.round(b.contact * 100)}% · Slip=${Math.round(b.slip * 100)}% · Torque=${b.torque.toFixed(2)} N·m · RULA=${b.rula}/6`;

  return {
    id: "grip_stability",
    title: `Estabilidad de Agarre (${probeType} · ${surfaceId})`,
    totalEvaluations: sweep.totalEvaluations,
    summary: `Mejor equilibrio entre contacto, fricción (gel=${useGel ? "sí" : "no"}), torque y ergonomía RULA.`,
    rows,
    best: b,
    codeSnippet,
  };
}

/**
 * Calibrador 3 · Ventana Óptima de Contacto del Transductor (`rockDeg × compressPct`).
 */
export function calibrateTransducerContactWindow({
  surfaceId = "cilindro",
  probeType = "linear",
  useGel = true,
} = {}) {
  const surface = makeSurfaceById(surfaceId);
  const spec = PROBE_SPECS[probeType] || PROBE_SPECS.linear;
  const rockVals = [-30, -20, -10, 0, 10, 20, 30];
  const compVals = [0, 15, 30, 45, 60, 75, 90];

  const sweep = runGridSweep({
    axes: [
      { name: "rockDeg", values: rockVals },
      { name: "compressPct", values: compVals },
    ],
    evalFn: ({ rockDeg, compressPct }) => {
      const cp = solveTransducerOnSurface(
        surface,
        createTransducerState({ probeType, rockDeg, compressPct, useGel }),
        spec
      );
      const contact = cp.coupling.contactRatio01;
      const gapMm = cp.coupling.airGapMm;
      // Maximizar contacto penalizando compresión innecesaria y airGap alto
      const score = (1 - contact) * 6.0 + gapMm * 0.12 + (compressPct / 100) * 0.45;
      return { score, contact, gapMm, indentCm: cp.mechanics.effectiveIndentCm };
    },
  });

  const b = sweep.best;
  const rows = [
    { label: "Rock óptimo", before: "0°", after: `${b.params.rockDeg}°` },
    { label: "Compresión óptima", before: "12%", after: `${b.params.compressPct}%` },
    { label: "Contacto alcanzado", before: "—", after: `${Math.round(b.contact * 100)}%` },
    { label: "Air gap máx.", before: "—", after: `${b.gapMm.toFixed(2)} mm` },
    { label: "Indentación efectiva", before: "—", after: `${b.indentCm.toFixed(2)} cm` },
  ];

  const codeSnippet = `// Ventana óptima en ${surfaceId} (${probeType}, gel=${useGel})
createTransducerState({ probeType: "${probeType}", rockDeg: ${b.params.rockDeg}, compressPct: ${b.params.compressPct}, useGel: ${useGel} });`;

  return {
    id: "tx_contact",
    title: `Ventana de Contacto (${probeType} sobre ${surfaceId})`,
    totalEvaluations: sweep.totalEvaluations,
    summary: `Barrido rockDeg × compressPct buscando máximo contacto con la mínima presión necesaria.`,
    rows,
    best: b,
    codeSnippet,
  };
}

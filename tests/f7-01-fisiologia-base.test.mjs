import test from "node:test";
import assert from "node:assert/strict";
import { computeCycleBoundaries, evaluateCardiacCycle, computeEcgMv } from "../lib/cardiac-cycle.mjs";
import {
  computeLvotCsaCm2,
  integrateDopplerTrace,
  computeHemodynamics,
  evaluatePlrResponse,
  wrapNyquist,
} from "../lib/hemodynamics.mjs";

test("F7-01 a) Ciclo cardíaco a 60, 90 y 120 lpm: sístole/diástole y orden valvular", () => {
  for (const bpm of [60, 90, 120]) {
    const b = computeCycleBoundaries(bpm);
    const rrMs = 60000 / bpm;
    const expectedSysMs = Math.max(235, Math.min(355, 410 - 1.35 * bpm));
    assert.ok(Math.abs(b.endSystoleEnd * rrMs - expectedSysMs) < 1e-6);
    assert.ok(b.ivctEnd < b.protoEnd && b.protoEnd < b.midSystoleEnd && b.midSystoleEnd < b.endSystoleEnd);
    assert.ok(b.endSystoleEnd < b.ivrtEnd && b.ivrtEnd < b.rapidFillEnd && b.rapidFillEnd < b.diastasisEnd && b.diastasisEnd < 1);

    // IVCT: mitral y aórtica cerradas
    const ivct = evaluateCardiacCycle(b.ivctEnd * 0.5, bpm);
    assert.ok(ivct.valves.aorticOpen < 0.05 && ivct.valves.mitralOpen < 0.05);
    // Eyección media: aórtica abierta, mitral cerrada
    const eject = evaluateCardiacCycle((b.ivctEnd + b.endSystoleEnd) * 0.5, bpm);
    assert.ok(eject.valves.aorticOpen > 0.7 && eject.valves.mitralOpen < 0.05);
    // Llenado rápido: mitral abierta, aórtica cerrada
    const fill = evaluateCardiacCycle((b.ivrtEnd + b.rapidFillEnd) * 0.5, bpm);
    assert.ok(fill.valves.mitralOpen > 0.5 && fill.valves.aorticOpen < 0.05);
  }
  assert.ok(computeEcgMv(0.01, computeCycleBoundaries(70)) > 0.8);
});

test("F7-01 b) Hemodinamia calculada a mano: CSA, VS, GC, Bernoulli, PLR y Nyquist", () => {
  const csa = computeLvotCsaCm2(2.0);
  assert.ok(Math.abs(csa - Math.PI) < 1e-5);
  const hemo = computeHemodynamics(2.0, 20, 70);
  assert.ok(Math.abs(hemo.strokeVolumeMl - Math.PI * 20) < 1e-4);
  assert.ok(Math.abs(hemo.cardiacOutputLMin - (Math.PI * 20 * 70) / 1000) < 1e-4);

  // Trazo rectangular: 400 cm/s durante 0.2 s -> VTI = 80 cm, Vmax = 4 m/s, ΔP = 4*4^2 = 64 mmHg
  const trace = integrateDopplerTrace([
    { timeSec: 0, velCms: 400 },
    { timeSec: 0.2, velCms: 400 },
  ]);
  assert.ok(Math.abs(trace.vtiCm - 80) < 1e-4);
  assert.ok(Math.abs(trace.vMaxMs - 4.0) < 1e-4);
  assert.ok(Math.abs(trace.peakGradMmHg - 64.0) < 1e-4);

  assert.equal(evaluatePlrResponse(12, 14.2).responder, "responder");
  assert.equal(evaluatePlrResponse(20, 22.2).responder, "gray_zone");
  assert.equal(evaluatePlrResponse(20, 21.0).responder, "non_responder");

  assert.equal(wrapNyquist(50, -100, 100).aliased, false);
  const al = wrapNyquist(150, -100, 100);
  assert.equal(al.aliased, true);
  assert.ok(al.value >= -100 && al.value <= 100);
});

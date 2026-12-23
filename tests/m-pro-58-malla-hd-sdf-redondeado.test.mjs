/**
 * Pruebas M-PRO-58 · Malla HD (68×60) sin cortes + SDF redondeado + relajación viscoelástica viva
 * (`tests/m-pro-58-malla-hd-sdf-redondeado.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";

import {
  ProceduralSurfaceField,
  evalSolidProbeSignedDistance,
} from "../superficies-base/procedural-superficie.mjs";
import { PROBE_SPECS } from "../transductor/transductor-model.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";

test("M-PRO-58.1: malla HD 68x60 genera >= 4200 vértices superiores y escalón vecino < 0.22 cm", () => {
  const sf = new ProceduralSurfaceField({ presetId: "silla_costillas" });
  const pkt = solveTransducerOnSurface(
    sf,
    createTransducerState({ probeType: "linear", rotateDeg: 45, compressPct: 75, tiltDeg: -15 }),
    PROBE_SPECS.linear
  );
  const mesh = sf.buildDeformedMesh({
    centerU: pkt.surfaceSample.u,
    centerV: pkt.surfaceSample.v,
    depthCm: pkt.mechanics.effectiveIndentCm,
    probePose: pkt.pose,
    probeType: "linear",
  });

  const topVerts = mesh.positions.length / 6;
  assert.ok(topVerts >= 4200, `Se esperaban >= 4200 vértices superiores en malla HD, se obtuvieron ${topVerts}`);

  const { cols, rows, disp } = sf._lastElasticField;
  let maxStep = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const d = Math.abs(disp[j * cols + i + 1] - disp[j * cols + i]);
      if (d > maxStep) maxStep = d;
    }
  }
  assert.ok(maxStep < 0.22, `Escalón vecino en malla HD debe ser < 0.22 cm (fue ${maxStep.toFixed(3)} cm)`);
});

test("M-PRO-58.2: SDF redondeado suaviza esquinas (diagonal > cara recta) y needsViscoSettle converge a false", () => {
  const sdFace = evalSolidProbeSignedDistance("linear", 2.28, 0, -1.0);
  const sdCorner = evalSolidProbeSignedDistance("linear", 2.28, 0.78, -1.0);
  assert.ok(sdCorner > sdFace + 0.05, "La esquina del SDF debe estar redondeada respecto a la cara recta");

  const sf = new ProceduralSurfaceField({ presetId: "blando_profundo" });
  const pkt1 = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", slideU: -2.0, compressPct: 70 }), PROBE_SPECS.linear);
  sf.buildDeformedMesh({ centerU: -2, centerV: 0, depthCm: pkt1.mechanics.effectiveIndentCm, probePose: pkt1.pose, probeType: "linear" });

  sf.releaseIndentation();
  const pkt2 = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", slideU: 2.0, compressPct: 70 }), PROBE_SPECS.linear);
  sf.buildDeformedMesh({ centerU: 2, centerV: 0, depthCm: pkt2.mechanics.effectiveIndentCm, probePose: pkt2.pose, probeType: "linear" });
  assert.equal(sf.needsViscoSettle(), true, "Tras deslizar debe requerir relajación viscoelástica");

  for (let step = 0; step < 18; step++) {
    sf.buildDeformedMesh({ centerU: 2, centerV: 0, depthCm: pkt2.mechanics.effectiveIndentCm, probePose: pkt2.pose, probeType: "linear" });
  }
  assert.equal(sf.needsViscoSettle(), false, "Tras relajarse debe converger a reposo (0% GPU)");
});

/**
 * Pruebas M-PRO-57 · Naturalidad Viscoelástica:
 * - Difusión isotrópica amplia (8 vecinos, 10–16 pasadas) sin escalones duros
 * - Memoria viscoelástica entre frames al deslizar el transductor
 * - Flexión suave de costillas como arco elástico (sin quiebres bruscos)
 */

import test from "node:test";
import assert from "node:assert/strict";

import { ProceduralSurfaceField } from "../superficies-base/procedural-superficie.mjs";
import { PROBE_SPECS } from "../transductor/transductor-model.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";

test("M-PRO-57.1: memoria viscoelástica recupera suavemente el rastro al deslizar la sonda sin saltos bruscos", () => {
  const sf = new ProceduralSurfaceField({ presetId: "blando_profundo" });

  // Frame 1: presionar en u = -2.5
  const pkt1 = solveTransducerOnSurface(
    sf,
    createTransducerState({ probeType: "linear", slideU: -2.5, slideV: 0, compressPct: 80 }),
    PROBE_SPECS.linear
  );
  sf.buildDeformedMesh({
    centerU: pkt1.surfaceSample.u,
    centerV: pkt1.surfaceSample.v,
    depthCm: pkt1.mechanics.effectiveIndentCm,
    probePose: pkt1.pose,
    probeType: "linear",
  });
  const zAtMinus25_F1 = sf._sampleElasticTopZ(-2.5, 0);

  // Frame 2: deslizar a u = +2.5 -> el punto anterior (-2.5, 0) debe recuperar progresivamente (no saltar a 0 instantáneo)
  sf.releaseIndentation();
  const pkt2 = solveTransducerOnSurface(
    sf,
    createTransducerState({ probeType: "linear", slideU: 2.5, slideV: 0, compressPct: 80 }),
    PROBE_SPECS.linear
  );
  sf.buildDeformedMesh({
    centerU: pkt2.surfaceSample.u,
    centerV: pkt2.surfaceSample.v,
    depthCm: pkt2.mechanics.effectiveIndentCm,
    probePose: pkt2.pose,
    probeType: "linear",
  });
  const zRest = sf._evalBaseHeight(-2.5, 0);
  const zAtMinus25_F2 = sf._sampleElasticTopZ(-2.5, 0);

  assert.ok(
    zAtMinus25_F2 > zAtMinus25_F1 && zAtMinus25_F2 < zRest - 0.05,
    `Recuperación viscoelástica esperada entre F1 (${zAtMinus25_F1.toFixed(2)}) y reposo (${zRest.toFixed(2)}), fue ${zAtMinus25_F2.toFixed(2)}`
  );
});

test("M-PRO-57.2: difusión isotrópica mantiene transición continua (sin escalones > 0.45 cm entre celdas vecinas)", () => {
  const sf = new ProceduralSurfaceField({ presetId: "silla_costillas" });
  const pkt = solveTransducerOnSurface(
    sf,
    createTransducerState({ probeType: "linear", compressPct: 75, tiltDeg: -12 }),
    PROBE_SPECS.linear
  );
  sf.buildDeformedMesh({
    centerU: pkt.surfaceSample.u,
    centerV: pkt.surfaceSample.v,
    depthCm: pkt.mechanics.effectiveIndentCm,
    probePose: pkt.pose,
    probeType: "linear",
  });

  const { cols, rows, disp } = sf._lastElasticField;
  let maxStep = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const d = Math.abs(disp[j * cols + i + 1] - disp[j * cols + i]);
      if (d > maxStep) maxStep = d;
    }
  }
  assert.ok(maxStep < 0.45, `Escalón demasiado brusco entre celdas vecinas (${maxStep.toFixed(3)} cm)`);
});

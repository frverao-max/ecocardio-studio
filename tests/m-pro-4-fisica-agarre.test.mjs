import test from "node:test";
import assert from "node:assert/strict";
import { evaluateGripPhysics } from "../objetos/mano-biomecanica/fisica-agarre.mjs";
import { solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { createTransducerState, solveTransducerOnSurface } from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";

test("M-PRO-4 a) Mayor compresión aumenta fuerza axial, fuerza de agarre y torque en muñeca", () => {
  const plane0 = new FlatPlaneSurfaceLevel0();
  const cp0 = solveTransducerOnSurface(plane0, createTransducerState({ probeType: "linear", compressPct: 0, useGel: false }), PROBE_SPECS.linear);
  const cp100 = solveTransducerOnSurface(plane0, createTransducerState({ probeType: "linear", compressPct: 100, useGel: false }), PROBE_SPECS.linear);
  const r0 = solveHandCoupledToTransducer(cp0, "palmar", plane0, { probeType: "linear" });
  const r100 = solveHandCoupledToTransducer(cp100, "palmar", plane0, { probeType: "linear" });
  assert.ok(r100.gripPhysics.axialCompressionForceN > r0.gripPhysics.axialCompressionForceN);
  assert.ok(r100.gripPhysics.requiredGripForceN > r0.gripPhysics.requiredGripForceN);
  assert.ok(r100.gripPhysics.wristTorqueNm > r0.gripPhysics.wristTorqueNm);
});

test("M-PRO-4 b) Gel reduce fricción y aumenta fuerza requerida y riesgo de deslizamiento", () => {
  const plane0 = new FlatPlaneSurfaceLevel0();
  const cpDry = solveTransducerOnSurface(plane0, createTransducerState({ probeType: "linear", compressPct: 70, useGel: false }), PROBE_SPECS.linear);
  const cpGel = solveTransducerOnSurface(plane0, createTransducerState({ probeType: "linear", compressPct: 70, useGel: true }), PROBE_SPECS.linear);
  const rDry = solveHandCoupledToTransducer(cpDry, "pinch", plane0, { probeType: "linear" });
  const rGel = solveHandCoupledToTransducer(cpGel, "pinch", plane0, { probeType: "linear" });
  assert.ok(rGel.gripPhysics.frictionMu < rDry.gripPhysics.frictionMu);
  assert.ok(rGel.gripPhysics.requiredGripForceN > rDry.gripPhysics.requiredGripForceN);
  assert.ok(rGel.gripPhysics.gripSlipRisk01 > rDry.gripPhysics.gripSlipRisk01);
});

test("M-PRO-4 c) Palmar distribuye mejor la fuerza y es más estable que pinza", () => {
  const plane0 = new FlatPlaneSurfaceLevel0();
  const cp = solveTransducerOnSurface(plane0, createTransducerState({ probeType: "linear", compressPct: 60, useGel: true }), PROBE_SPECS.linear);
  const pal = solveHandCoupledToTransducer(cp, "palmar", plane0, { probeType: "linear" });
  const pin = solveHandCoupledToTransducer(cp, "pinch", plane0, { probeType: "linear" });
  assert.ok(pal.gripPhysics.perFingerForceN < pin.gripPhysics.perFingerForceN);
  assert.ok(pal.gripPhysics.stabilityScore01 > pin.gripPhysics.stabilityScore01);
});

test("M-PRO-4 d) Apoyo cutáneo del meñique genera fuerza de soporte > 0 y reduce torque en muñeca", () => {
  const mockCp = { maneuvers: { compressPct: 50 }, mechanics: { useGel: true }, pose: { origin: [0, 0, 0] } };
  const frames = { wrist: { origin: [-5, 2, -3] } };
  const withAnchor = evaluateGripPhysics({
    contactPacket: mockCp,
    gripId: "pencil",
    handFrames: frames,
    gripContacts: [
      { role: "probe", touching: true },
      { role: "probe", touching: true },
      { role: "skin_anchor", touching: true },
    ],
  });
  const noAnchor = evaluateGripPhysics({
    contactPacket: mockCp,
    gripId: "pencil",
    handFrames: frames,
    gripContacts: [
      { role: "probe", touching: true },
      { role: "probe", touching: true },
      { role: "skin_anchor", touching: false },
    ],
  });
  assert.ok(withAnchor.skinAnchorSupportN > 0);
  assert.ok(withAnchor.wristTorqueNm < noAnchor.wristTorqueNm);
});

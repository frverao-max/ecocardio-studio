import test from "node:test";
import assert from "node:assert/strict";
import { getSegmentLengths, GRIP_PROFILES } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { createTransducerState, solveTransducerOnSurface } from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";

const len3 = (b) => Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1], b.b[2] - b.a[2]);

test("M-PRO-2 a) Húmero, cúbito y radio mantienen longitud EXACTA en modo acoplado (3 perfiles × 3 agarres)", () => {
  const plane0 = new FlatPlaneSurfaceLevel0();
  const cp = solveTransducerOnSurface(
    plane0,
    createTransducerState({ probeType: "linear", rotateDeg: 45, tiltDeg: 18, rockDeg: -14, compressPct: 60 }),
    PROBE_SPECS.linear
  );

  for (const profileId of ["promedio", "hombre", "mujer"]) {
    const S = getSegmentLengths(profileId);
    for (const gripId of Object.keys(GRIP_PROFILES)) {
      const res = solveHandCoupledToTransducer(cp, gripId, plane0, { operatorProfile: profileId });
      assert.ok(Math.abs(len3(res.armBones.humerus) - S.humerus) < 1e-2, `${profileId}/${gripId} húmero`);
      assert.ok(Math.abs(len3(res.armBones.ulna) - S.ulna) < 1e-2, `${profileId}/${gripId} cúbito`);
      assert.ok(Math.abs(len3(res.armBones.radius) - S.radius) < 1e-2, `${profileId}/${gripId} radio`);
      const elbowGap = Math.hypot(
        res.frames.elbow.origin[0] - res.armBones.humerus.b[0],
        res.frames.elbow.origin[1] - res.armBones.humerus.b[1],
        res.frames.elbow.origin[2] - res.armBones.humerus.b[2]
      );
      assert.ok(elbowGap < 1e-3, `Continuidad de codo rota: ${elbowGap}`);
    }
  }
});

test("M-PRO-2 b) Reparto muñeca radiocarpiana (60%) + mediocarpiana (40%) suma el ángulo total exacto", () => {
  const plane0 = new FlatPlaneSurfaceLevel0();
  const cp = solveTransducerOnSurface(
    plane0,
    createTransducerState({ probeType: "phased", tiltDeg: 25, rockDeg: 15 }),
    PROBE_SPECS.phased
  );
  const res = solveHandCoupledToTransducer(cp, "pencil", plane0);
  const wk = res.wristKinematics;
  assert.ok(wk, "Falta wristKinematics");
  assert.ok(Math.abs(wk.radiocarpal.flexExtDeg + wk.midcarpal.flexExtDeg - wk.total.flexExtDeg) < 0.05);
  assert.ok(Math.abs(wk.radiocarpal.radUlnDeg + wk.midcarpal.radUlnDeg - wk.total.radUlnDeg) < 0.05);
});

test("M-PRO-2 c) Coherencia antebrazo-muñeca (≤ 45°) y codo/hombro siempre sobre la piel", async () => {
  const { InclinedPlaneSurfaceLevel1 } = await import("../superficies-base/plano-inclinado.mjs");
  const surfaces = [
    new FlatPlaneSurfaceLevel0(),
    new InclinedPlaneSurfaceLevel1({ angleDeg: 20 }),
  ];
  for (const sf of surfaces) {
    const cp = solveTransducerOnSurface(
      sf,
      createTransducerState({ probeType: "linear", compressPct: 12 }),
      PROBE_SPECS.linear
    );
    for (const gripId of ["palmar", "pencil", "pinch"]) {
      const res = solveHandCoupledToTransducer(cp, gripId, sf, { probeType: "linear" });
      const wf = res.frames.wrist;
      const ef = res.frames.elbow;
      const sfrm = res.frames.shoulder;
      const fa = [wf.origin[0] - ef.origin[0], wf.origin[1] - ef.origin[1], wf.origin[2] - ef.origin[2]];
      const faLen = Math.hypot(fa[0], fa[1], fa[2]);
      const dot = (fa[0] * wf.y[0] + fa[1] * wf.y[1] + fa[2] * wf.y[2]) / faLen;
      const wristAngDeg = Math.acos(Math.max(-1, Math.min(1, dot))) * (180 / Math.PI);
      assert.ok(wristAngDeg <= 45, `${sf.id}/${gripId}: ángulo antebrazo-muñeca excesivo (${wristAngDeg.toFixed(1)}°)`);

      const dElbow = sf.projectPoint(ef.origin).signedDistanceCm;
      const dShoulder = sf.projectPoint(sfrm.origin).signedDistanceCm;
      assert.ok(dElbow > 1.0, `${sf.id}/${gripId}: codo bajo piel (${dElbow.toFixed(2)} cm)`);
      assert.ok(dShoulder > 1.0, `${sf.id}/${gripId}: hombro bajo piel (${dShoulder.toFixed(2)} cm)`);
    }
  }
});

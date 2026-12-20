/**
 * F1-T07 · Suavizado del movimiento / inercia en SE(3) (Node `node:test`).
 *
 * Prueba `objetos/transductor/suavizado.mjs` con poses de `solveTransducerOnSurface`
 * sobre `FlatPlaneSurfaceLevel0` y `PROBE_SPECS`.
 *
 * Ejecutar: node --test "tests/*.test.mjs"
 */

import test from "node:test";
import assert from "node:assert/strict";
import { RAD2DEG, clamp, dot3, sub3, cross3, len3 } from "../superficies-base/surface-contract.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";
import { createPoseSmoother } from "../objetos/transductor/suavizado.mjs";

const plane0 = new FlatPlaneSurfaceLevel0();
const linearSpec = PROBE_SPECS.linear;

function zeroState(overrides = {}) {
  return createTransducerState({
    probeType: "linear",
    slideU: 0,
    slideV: 0,
    slideFrame: "local",
    rotateDeg: 0,
    tiltDeg: 0,
    rockDeg: 0,
    compressPct: 0,
    useGel: true,
    snapRotate: false,
    ...overrides,
  });
}

function assertOrthonormalRightHanded(pose, label = "") {
  const { beamDir: b, markDir: m, planeNormal: n } = pose;
  assert.ok(Math.abs(len3(b) - 1) < 1e-6, `${label}: |beamDir| = ${len3(b)}`);
  assert.ok(Math.abs(len3(m) - 1) < 1e-6, `${label}: |markDir| = ${len3(m)}`);
  assert.ok(Math.abs(len3(n) - 1) < 1e-6, `${label}: |planeNormal| = ${len3(n)}`);
  assert.ok(Math.abs(dot3(b, m)) < 1e-6, `${label}: beamDir·markDir = ${dot3(b, m)}`);
  assert.ok(Math.abs(dot3(b, n)) < 1e-6, `${label}: beamDir·planeNormal = ${dot3(b, n)}`);
  assert.ok(Math.abs(dot3(m, n)) < 1e-6, `${label}: markDir·planeNormal = ${dot3(m, n)}`);
  const hand = dot3(cross3(b, m), n);
  assert.ok(Math.abs(hand - 1) < 1e-6, `${label}: base no derecha (${hand})`);
}

function measureT95Ms(fps, startPose, targetPose, metricFn) {
  const dtMs = 1000 / fps;
  const smoother = createPoseSmoother({ enabled: true });
  smoother.update(startPose, 0);
  let elapsed = 0;
  for (let i = 1; i <= Math.ceil(1000 / dtMs); i++) {
    const pose = smoother.update(targetPose, dtMs);
    elapsed += dtMs;
    if (metricFn(pose) >= 0.95) {
      return elapsed;
    }
  }
  return Infinity;
}

test("a) Escalón de slide (0 → 3 cm): llega al 95% en ≤ 300 ms y nunca se pasa del objetivo (sin rebote)", () => {
  const start = solveTransducerOnSurface(plane0, zeroState({ slideU: 0 }), linearSpec).pose;
  const target = solveTransducerOnSurface(plane0, zeroState({ slideU: 3.0 }), linearSpec).pose;

  const smoother = createPoseSmoother({ enabled: true });
  smoother.update(start, 0);

  const dtMs = 1000 / 60;
  let prevX = start.origin[0];
  let t95Ms = null;

  for (let frame = 1; frame <= 60; frame++) {
    const pose = smoother.update(target, dtMs);
    const x = pose.origin[0];
    const tMs = frame * dtMs;

    assert.ok(x >= prevX - 1e-9, `Frame ${frame}: movimiento no monótono (${x} < ${prevX})`);
    assert.ok(
      x <= target.origin[0] + 1e-6,
      `Frame ${frame}: sobrepasó el objetivo (${x} > ${target.origin[0]})`
    );
    if (t95Ms === null && x >= 0.95 * target.origin[0]) {
      t95Ms = tMs;
    }
    prevX = x;
  }

  assert.ok(t95Ms !== null && t95Ms <= 300, `T95 esperado ≤ 300 ms (fue ${t95Ms} ms)`);
});

test("b) Entrada quieta: la pose queda quieta (sin temblor, variación < 0.001 cm)", () => {
  const target = solveTransducerOnSurface(
    plane0,
    zeroState({ slideU: 1.5, slideV: -0.8, rotateDeg: 30, tiltDeg: 10 }),
    linearSpec
  ).pose;

  const smoother = createPoseSmoother({ enabled: true });
  const initial = smoother.update(target, 0);
  const dtMs = 1000 / 60;

  for (let frame = 1; frame <= 60; frame++) {
    const pose = smoother.update(target, dtMs);
    const delta = sub3(pose.origin, initial.origin);
    const distCm = Math.hypot(delta[0], delta[1], delta[2]);
    assert.ok(distCm < 0.001, `Frame ${frame}: temblor de posición (${distCm} cm)`);
    assert.deepEqual(pose.beamDir, initial.beamDir);
    assert.deepEqual(pose.markDir, initial.markDir);
    assert.deepEqual(pose.planeNormal, initial.planeNormal);
  }
});

test("c) Escalón de rotate de 0° a 90°: sin ángulos fuera de rango y base ortonormal en cada cuadro", () => {
  const start = solveTransducerOnSurface(plane0, zeroState({ rotateDeg: 0 }), linearSpec).pose;
  const target = solveTransducerOnSurface(plane0, zeroState({ rotateDeg: 90 }), linearSpec).pose;

  const smoother = createPoseSmoother({ enabled: true });
  smoother.update(start, 0);

  const dtMs = 1000 / 60;
  let prevAngleDeg = 0;
  let t95Ms = null;

  for (let frame = 1; frame <= 60; frame++) {
    const pose = smoother.update(target, dtMs);
    assertOrthonormalRightHanded(pose, `frame ${frame}`);

    const angleDeg = Math.acos(clamp(dot3(start.markDir, pose.markDir), -1, 1)) * RAD2DEG;
    assert.ok(
      angleDeg >= prevAngleDeg - 1e-4,
      `Frame ${frame}: ángulo retrocedió (${angleDeg.toFixed(4)}° < ${prevAngleDeg.toFixed(4)}°)`
    );
    assert.ok(
      angleDeg >= -1e-4 && angleDeg <= 90 + 1e-4,
      `Frame ${frame}: ángulo fuera de [0°, 90°] (${angleDeg.toFixed(4)}°)`
    );
    if (t95Ms === null && angleDeg >= 0.95 * 90) {
      t95Ms = frame * dtMs;
    }
    prevAngleDeg = angleDeg;
  }

  assert.ok(t95Ms !== null && t95Ms <= 300, `T95 rotación esperado ≤ 300 ms (fue ${t95Ms} ms)`);
  assert.ok(Math.abs(prevAngleDeg - 90) < 0.05, `Debe converger a 90° (fue ${prevAngleDeg.toFixed(4)}°)`);
});

test("d) Independencia de FPS: 30, 60 y 120 FPS llegan al 95% en el mismo tiempo (±20 ms)", () => {
  const start = solveTransducerOnSurface(plane0, zeroState({ slideU: 0, rotateDeg: 0 }), linearSpec).pose;
  const target = solveTransducerOnSurface(plane0, zeroState({ slideU: 3.0, rotateDeg: 90 }), linearSpec).pose;

  const slideT95 = [30, 60, 120].map((fps) =>
    measureT95Ms(fps, start, target, (pose) => pose.origin[0] / target.origin[0])
  );
  const rotT95 = [30, 60, 120].map((fps) =>
    measureT95Ms(fps, start, target, (pose) => {
      const ang = Math.acos(clamp(dot3(start.markDir, pose.markDir), -1, 1)) * RAD2DEG;
      return ang / 90;
    })
  );

  for (const t of [...slideT95, ...rotT95]) {
    assert.ok(t <= 300, `T95 debe ser ≤ 300 ms (obtenido ${t.toFixed(1)} ms)`);
  }

  const slideSpread = Math.max(...slideT95) - Math.min(...slideT95);
  const rotSpread = Math.max(...rotT95) - Math.min(...rotT95);
  assert.ok(
    slideSpread <= 20,
    `Slide T95 varía demasiado entre 30/60/120 FPS: ${slideT95.map((v) => v.toFixed(1)).join(" / ")} ms (Δ=${slideSpread.toFixed(1)} ms)`
  );
  assert.ok(
    rotSpread <= 20,
    `Rotate T95 varía demasiado entre 30/60/120 FPS: ${rotT95.map((v) => v.toFixed(1)).join(" / ")} ms (Δ=${rotSpread.toFixed(1)} ms)`
  );
});

test("e) Con suavizado apagado, la pose es idéntica a la de solveTransducerOnSurface", () => {
  const smoother = createPoseSmoother({ enabled: false });
  const testStates = [
    zeroState({ slideU: 0, slideV: 0, rotateDeg: 0 }),
    zeroState({ slideU: 2.5, slideV: -1.4, rotateDeg: 45, tiltDeg: 18, rockDeg: -12, compressPct: 35 }),
    zeroState({ slideU: -3.2, slideV: 2.0, rotateDeg: 135, tiltDeg: -22, rockDeg: 20, compressPct: 60 }),
  ];

  for (const state of testStates) {
    const expectedPose = solveTransducerOnSurface(plane0, state, linearSpec).pose;
    const actualPose = smoother.update(expectedPose, 16.67);
    assert.deepEqual(actualPose, expectedPose, "Con suavizado apagado la pose debe ser idéntica");
  }
});

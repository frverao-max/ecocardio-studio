/**
 * Pruebas F1-M06 · Codo y hombro (cadena proximal del brazo).
 *
 * Verifica sobre `solveIsolatedArmHandFK` (`objetos/mano-biomecanica/cinematica-mano.mjs`):
 *  a) Codo (flexo-extensión): rangos, topes de `JOINT_ROM_SPECS` y longitudes constantes.
 *  b) Hombro (flexión, abducción, rotación): rangos, topes y longitudes constantes.
 *  c) Con la muñeca fija, mover el hombro desplaza la mano de forma coherente sin deformar segmentos.
 *  d) Perfiles de operador ("promedio" y "hombre") conservan longitudes en barrido codo+hombro.
 */

import test from "node:test";
import assert from "node:assert/strict";

import { solveIsolatedArmHandFK } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import {
  createNeutralHandJoints,
  JOINT_ROM_SPECS,
  OPERATOR_BONE_PROFILES,
} from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";

const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function measureBoneLengths(fk) {
  const out = {
    humerus: dist3(fk.armBones.humerus.a, fk.armBones.humerus.b),
    ulna: dist3(fk.armBones.ulna.a, fk.armBones.ulna.b),
    radius: dist3(fk.armBones.radius.a, fk.armBones.radius.b),
  };
  for (const fkName of ["thumb", "index", "middle", "ring", "pinky"]) {
    fk.fingers[fkName].bones.forEach((b, i) => {
      out[`${fkName}_${i}`] = dist3(b.a, b.b);
    });
  }
  return out;
}

function assertBoneLengthsUnchanged(base, next, label, tol = 1e-5) {
  const keys = Object.keys(base);
  assert.equal(keys.length, 22, "Deben medirse los 22 huesos de la cadena brazo-mano");
  for (const k of keys) {
    const diff = Math.abs(base[k] - next[k]);
    assert.ok(
      diff <= tol,
      `${label}: hueso ${k} cambió de ${base[k].toFixed(5)} a ${next[k].toFixed(5)} cm (Δ=${diff.toExponential(2)})`
    );
  }
}

function assertFramesMatch(fA, fB, label, tol = 1e-6) {
  for (const axis of ["x", "y", "z"]) {
    const diff = dist3(fA[axis], fB[axis]);
    assert.ok(diff <= tol, `${label}: eje ${axis} difiere (${diff.toExponential(2)})`);
  }
}

test("a) Codo flexo-extensión: rangos, topes y longitudes constantes", () => {
  const neutral = solveIsolatedArmHandFK(createNeutralHandJoints());
  const baseLens = measureBoneLengths(neutral);
  const { min, max } = JOINT_ROM_SPECS.elbowFlex;

  for (const ang of [0, 45, 90, 130, 145]) {
    const r = solveIsolatedArmHandFK(createNeutralHandJoints({ elbowFlex: ang }));
    assert.equal(r.joints.elbowFlex, ang);
    assertBoneLengthsUnchanged(baseLens, measureBoneLengths(r), `codo ${ang}°`);
  }

  const atMin = solveIsolatedArmHandFK(createNeutralHandJoints({ elbowFlex: min }));
  const underMin = solveIsolatedArmHandFK(createNeutralHandJoints({ elbowFlex: -30 }));
  assert.equal(underMin.joints.elbowFlex, min);
  assertFramesMatch(underMin.frames.elbow, atMin.frames.elbow, "elbowFlex -30→min (elbow)");
  assertFramesMatch(underMin.frames.wrist, atMin.frames.wrist, "elbowFlex -30→min (wrist)");
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(underMin), "codo -30°");

  const atMax = solveIsolatedArmHandFK(createNeutralHandJoints({ elbowFlex: max }));
  const overMax = solveIsolatedArmHandFK(createNeutralHandJoints({ elbowFlex: 190 }));
  assert.equal(overMax.joints.elbowFlex, max);
  assertFramesMatch(overMax.frames.elbow, atMax.frames.elbow, "elbowFlex 190→max (elbow)");
  assertFramesMatch(overMax.frames.wrist, atMax.frames.wrist, "elbowFlex 190→max (wrist)");
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(overMax), "codo 190°");

  // Con hombro fijo (anchorAtWrist: false), flexionar el codo acerca la muñeca al hombro
  const straight = solveIsolatedArmHandFK(createNeutralHandJoints({ elbowFlex: 10 }), { anchorAtWrist: false });
  const bent = solveIsolatedArmHandFK(createNeutralHandJoints({ elbowFlex: 130 }), { anchorAtWrist: false });
  const dStraight = dist3(straight.frames.shoulder.origin, straight.frames.wrist.origin);
  const dBent = dist3(bent.frames.shoulder.origin, bent.frames.wrist.origin);
  assert.ok(dBent < dStraight, `Flexionar codo debe reducir distancia hombro→muñeca (${dBent.toFixed(2)} < ${dStraight.toFixed(2)} cm)`);
});

test("b) Hombro (flexión, abducción, rotación): rangos, topes y longitudes constantes", () => {
  const neutral = solveIsolatedArmHandFK(createNeutralHandJoints());
  const baseLens = measureBoneLengths(neutral);

  // Valores dentro de rango
  for (const ang of [-30, 90, 150]) {
    const r = solveIsolatedArmHandFK(createNeutralHandJoints({ shoulderFlexExt: ang }));
    assert.equal(r.joints.shoulderFlexExt, ang);
    assertBoneLengthsUnchanged(baseLens, measureBoneLengths(r), `shoulderFlexExt ${ang}°`);
  }
  for (const ang of [0, 60, 140]) {
    const r = solveIsolatedArmHandFK(createNeutralHandJoints({ shoulderAbdAdd: ang }));
    assert.equal(r.joints.shoulderAbdAdd, ang);
    assertBoneLengthsUnchanged(baseLens, measureBoneLengths(r), `shoulderAbdAdd ${ang}°`);
  }
  for (const ang of [-60, 0, 50]) {
    const r = solveIsolatedArmHandFK(createNeutralHandJoints({ shoulderRot: ang }));
    assert.equal(r.joints.shoulderRot, ang);
    assertBoneLengthsUnchanged(baseLens, measureBoneLengths(r), `shoulderRot ${ang}°`);
  }

  // Valores fuera de rango recortados a JOINT_ROM_SPECS (incluyendo Gill 2020: abd max 150°, rot max 60°)
  const checks = [
    ["shoulderFlexExt", -90, JOINT_ROM_SPECS.shoulderFlexExt.min],
    ["shoulderFlexExt", 200, JOINT_ROM_SPECS.shoulderFlexExt.max],
    ["shoulderAbdAdd", -40, JOINT_ROM_SPECS.shoulderAbdAdd.min],
    ["shoulderAbdAdd", 200, JOINT_ROM_SPECS.shoulderAbdAdd.max],
    ["shoulderRot", -120, JOINT_ROM_SPECS.shoulderRot.min],
    ["shoulderRot", 110, JOINT_ROM_SPECS.shoulderRot.max],
  ];
  for (const [key, input, expected] of checks) {
    const atLimit = solveIsolatedArmHandFK(createNeutralHandJoints({ [key]: expected }));
    const clamped = solveIsolatedArmHandFK(createNeutralHandJoints({ [key]: input }));
    assert.equal(clamped.joints[key], expected, `${key}=${input} debe limitarse a ${expected}`);
    assertFramesMatch(clamped.frames.shoulder, atLimit.frames.shoulder, `${key} ${input}→${expected} (shoulder)`);
    assertFramesMatch(clamped.frames.wrist, atLimit.frames.wrist, `${key} ${input}→${expected} (wrist)`);
    assertBoneLengthsUnchanged(baseLens, measureBoneLengths(clamped), `${key}=${input}`);
  }
});

test("c) Posición de la mano cambia de forma coherente al mover hombro con muñeca fija", () => {
  const base = solveIsolatedArmHandFK(
    createNeutralHandJoints({
      shoulderFlexExt: 0,
      shoulderAbdAdd: 0,
      shoulderRot: 0,
      elbowFlex: 90,
      wristFlexExt: 0,
      wristRadUln: 0,
    }),
    { anchorAtWrist: false }
  );
  const dShoulderElbow0 = dist3(base.frames.shoulder.origin, base.frames.elbow.origin);
  const dElbowWrist0 = dist3(base.frames.elbow.origin, base.frames.wrist.origin);
  const dWristPalm0 = dist3(base.frames.wrist.origin, base.palmCenter);

  const moves = [
    ["flexión hombro 0°→90°", { shoulderFlexExt: 90, shoulderAbdAdd: 0, shoulderRot: 0 }],
    ["abducción hombro 0°→90°", { shoulderFlexExt: 0, shoulderAbdAdd: 90, shoulderRot: 0 }],
    ["rotación hombro 0°→60°", { shoulderFlexExt: 0, shoulderAbdAdd: 0, shoulderRot: 60 }],
  ];
  for (const [label, ov] of moves) {
    const moved = solveIsolatedArmHandFK(
      createNeutralHandJoints({
        ...ov,
        elbowFlex: 90,
        wristFlexExt: 0,
        wristRadUln: 0,
      }),
      { anchorAtWrist: false }
    );
    const wristShift = dist3(base.frames.wrist.origin, moved.frames.wrist.origin);
    const palmShift = dist3(base.palmCenter, moved.palmCenter);
    assert.ok(wristShift > 5.0, `${label}: la muñeca debe desplazarse > 5 cm (obtenido ${wristShift.toFixed(2)} cm)`);
    assert.ok(palmShift > 5.0, `${label}: la palma debe desplazarse > 5 cm (obtenido ${palmShift.toFixed(2)} cm)`);

    // Distancias rígidas hombro→codo, codo→muñeca, muñeca→palma invariantes
    assert.ok(
      Math.abs(dist3(moved.frames.shoulder.origin, moved.frames.elbow.origin) - dShoulderElbow0) <= 1e-5,
      `${label}: distancia hombro→codo debe ser constante`
    );
    assert.ok(
      Math.abs(dist3(moved.frames.elbow.origin, moved.frames.wrist.origin) - dElbowWrist0) <= 1e-5,
      `${label}: distancia codo→muñeca debe ser constante`
    );
    assert.ok(
      Math.abs(dist3(moved.frames.wrist.origin, moved.palmCenter) - dWristPalm0) <= 1e-5,
      `${label}: distancia muñeca→palma debe ser constante`
    );
  }
});

test("d) Perfiles de operador ('promedio' y 'hombre') conservan longitudes en barrido codo+hombro", () => {
  const poses = [
    { shoulderFlexExt: 0, shoulderAbdAdd: 0, shoulderRot: 0, elbowFlex: 15 },
    { shoulderFlexExt: 45, shoulderAbdAdd: 35, shoulderRot: 25, elbowFlex: 90 },
    { shoulderFlexExt: 120, shoulderAbdAdd: 110, shoulderRot: -50, elbowFlex: 135 },
  ];
  for (const profileId of ["promedio", "hombre"]) {
    const prof = OPERATOR_BONE_PROFILES[profileId];
    const base = solveIsolatedArmHandFK(createNeutralHandJoints(poses[0]), { operatorProfile: profileId });
    const baseLens = measureBoneLengths(base);
    assert.ok(Math.abs(baseLens.humerus - prof.humerus) < 1e-5, `${profileId}: húmero=${prof.humerus}`);
    // Desfase anatómico fijo en eje X/Z entre ulnaProx y ulnaDist (+0.0019 cm / 0.019 mm constante)
    assert.ok(Math.abs(baseLens.ulna - prof.ulna) < 0.005, `${profileId}: cúbito≈${prof.ulna} (actual ${baseLens.ulna.toFixed(5)})`);
    assert.ok(Math.abs(baseLens.radius - prof.radius) < 1e-5, `${profileId}: radio=${prof.radius}`);
    for (const p of poses.slice(1)) {
      const r = solveIsolatedArmHandFK(createNeutralHandJoints(p), { operatorProfile: profileId });
      assertBoneLengthsUnchanged(baseLens, measureBoneLengths(r), `${profileId} ${JSON.stringify(p)}`);
    }
  }
});

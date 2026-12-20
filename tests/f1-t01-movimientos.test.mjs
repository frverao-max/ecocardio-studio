/**
 * F1-T01 · Una prueba por cada movimiento del transductor (Node `node:test`).
 *
 * Prueba `objetos/transductor/cinematica-se3.mjs` sobre `FlatPlaneSurfaceLevel0`,
 * aislando cada movimiento por separado (todos los demás controles en 0).
 *
 * Ejecutar: node --test tests/
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  DEG2RAD,
  RAD2DEG,
  clamp,
  dot3,
  sub3,
  cross3,
  len3,
  rotateAroundAxis,
} from "../superficies-base/surface-contract.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import {
  MANEUVER_LIMITS,
  createTransducerState,
  mapSlideDeltaToSurface,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";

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

function assertOrthonormalRightHanded(pose) {
  const { beamDir: b, markDir: m, planeNormal: n } = pose;
  assert.ok(Math.abs(len3(b) - 1) < 1e-6, `|beamDir| debe ser 1 (fue ${len3(b)})`);
  assert.ok(Math.abs(len3(m) - 1) < 1e-6, `|markDir| debe ser 1 (fue ${len3(m)})`);
  assert.ok(Math.abs(len3(n) - 1) < 1e-6, `|planeNormal| debe ser 1 (fue ${len3(n)})`);
  assert.ok(Math.abs(dot3(b, m)) < 1e-6, `beamDir · markDir debe ser 0 (fue ${dot3(b, m)})`);
  assert.ok(Math.abs(dot3(b, n)) < 1e-6, `beamDir · planeNormal debe ser 0 (fue ${dot3(b, n)})`);
  assert.ok(Math.abs(dot3(m, n)) < 1e-6, `markDir · planeNormal debe ser 0 (fue ${dot3(m, n)})`);
  const hand = dot3(cross3(b, m), n);
  assert.ok(Math.abs(hand - 1) < 1e-6, `Base debe ser derecha: (beam × mark) · normal = ${hand}`);
}

test("a) Slide local: slideU=+2 cm mueve el origen 2 cm (±0.01) y la base sigue ortonormal", () => {
  const base = solveTransducerOnSurface(plane0, zeroState(), linearSpec);
  const moved = solveTransducerOnSurface(plane0, zeroState({ slideU: 2.0 }), linearSpec);

  const delta = sub3(moved.pose.origin, base.pose.origin);
  const distCm = len3(delta);

  assert.ok(
    Math.abs(distCm - 2.0) <= 0.01,
    `Desplazamiento del origen debe ser 2.00 ± 0.01 cm (fue ${distCm.toFixed(4)} cm)`
  );
  assert.ok(Math.abs(delta[0] - 2.0) <= 0.01, `Δx debe ser +2 cm (fue ${delta[0].toFixed(4)})`);
  assert.ok(Math.abs(delta[1]) <= 0.01, `Δy debe ser 0 cm (fue ${delta[1].toFixed(4)})`);
  assert.ok(Math.abs(delta[2]) <= 0.01, `Δz debe ser 0 cm (fue ${delta[2].toFixed(4)})`);
  assertOrthonormalRightHanded(moved.pose);
});

test("b) Slide anatómico vs local con rotate=90°: los ejes se intercambian según mapSlideDeltaToSurface", () => {
  const anatIn = mapSlideDeltaToSurface(2.0, 0.0, 90, "anatomical");
  const anatOut = mapSlideDeltaToSurface(0.0, 2.0, 90, "anatomical");
  const locIn = mapSlideDeltaToSurface(2.0, 0.0, 90, "local");
  const locOut = mapSlideDeltaToSurface(0.0, 2.0, 90, "local");

  // Marco anatómico: ignora rotate=90° (dU=inPlane, dV=outOfPlane)
  assert.ok(Math.abs(anatIn.dU - 2.0) < 1e-6 && Math.abs(anatIn.dV) < 1e-6);
  assert.ok(Math.abs(anatOut.dU) < 1e-6 && Math.abs(anatOut.dV - 2.0) < 1e-6);

  // Marco local con rotate=+90°: in-plane pasa a -V y out-of-plane pasa a -U
  assert.ok(Math.abs(locIn.dU) < 1e-6 && Math.abs(locIn.dV + 2.0) < 1e-6);
  assert.ok(Math.abs(locOut.dU + 2.0) < 1e-6 && Math.abs(locOut.dV) < 1e-6);

  // Verificar desplazamiento resultante sobre la superficie plana
  const cpAnat = solveTransducerOnSurface(
    plane0,
    zeroState({ rotateDeg: 90, slideFrame: "anatomical", slideU: anatIn.dU, slideV: anatIn.dV }),
    linearSpec
  );
  const cpLoc = solveTransducerOnSurface(
    plane0,
    zeroState({ rotateDeg: 90, slideFrame: "local", slideU: locIn.dU, slideV: locIn.dV }),
    linearSpec
  );

  assert.ok(Math.abs(cpAnat.pose.origin[0] - 2.0) < 1e-4 && Math.abs(cpAnat.pose.origin[1]) < 1e-4);
  assert.ok(Math.abs(cpLoc.pose.origin[0]) < 1e-4 && Math.abs(cpLoc.pose.origin[1] + 2.0) < 1e-4);
});

test("c) Rotate: +90° gira markDir 90° alrededor de beamDir; beamDir no cambia; +200° se limita según MANEUVER_LIMITS", () => {
  const base = solveTransducerOnSurface(plane0, zeroState(), linearSpec);
  const rot90 = solveTransducerOnSurface(plane0, zeroState({ rotateDeg: 90 }), linearSpec);

  // beamDir no cambia
  assert.ok(
    len3(sub3(rot90.pose.beamDir, base.pose.beamDir)) < 1e-6,
    `beamDir no debe cambiar al rotar (base=${base.pose.beamDir}, rot90=${rot90.pose.beamDir})`
  );

  // markDir gira exactamente +90° alrededor de beamDir
  const expectedMark = rotateAroundAxis(base.pose.markDir, base.pose.beamDir, 90 * DEG2RAD);
  assert.ok(
    len3(sub3(rot90.pose.markDir, expectedMark)) < 1e-6,
    `markDir esperado ${expectedMark}, obtenido ${rot90.pose.markDir}`
  );
  const angleDeg = Math.acos(clamp(dot3(base.pose.markDir, rot90.pose.markDir), -1, 1)) * RAD2DEG;
  assert.ok(Math.abs(angleDeg - 90) < 1e-4, `Ángulo de giro debe ser 90° (fue ${angleDeg}°)`);
  assertOrthonormalRightHanded(rot90.pose);

  // Fronteras y fuera de rango (±180°, ±200°) conservan el signo con snapRotate false y true
  const boundaryCases = [
    { input: 180, expected: MANEUVER_LIMITS.rotateDeg[1] },
    { input: -180, expected: MANEUVER_LIMITS.rotateDeg[0] },
    { input: 200, expected: MANEUVER_LIMITS.rotateDeg[1] },
    { input: -200, expected: MANEUVER_LIMITS.rotateDeg[0] },
  ];
  for (const { input, expected } of boundaryCases) {
    for (const snapRotate of [false, true]) {
      const res = solveTransducerOnSurface(plane0, zeroState({ rotateDeg: input, snapRotate }), linearSpec);
      assert.equal(
        res.maneuvers.rotateDeg,
        expected,
        `rotateDeg=${input}° (snapRotate=${snapRotate}) debe devolver ${expected}°, fue ${res.maneuvers.rotateDeg}°`
      );
    }
  }
});

test("d) Tilt: +20° inclina beamDir 20° (±0.5°) respecto de -normal; +60° se limita a +45°", () => {
  const tilt20 = solveTransducerOnSurface(plane0, zeroState({ tiltDeg: 20 }), linearSpec);
  const negNormal = [-tilt20.surfaceSample.normal[0], -tilt20.surfaceSample.normal[1], -tilt20.surfaceSample.normal[2]];
  const angle20 = Math.acos(clamp(dot3(tilt20.pose.beamDir, negNormal), -1, 1)) * RAD2DEG;

  assert.ok(
    Math.abs(angle20 - 20) <= 0.5,
    `Tilt +20° debe inclinar beamDir 20° ± 0.5° respecto a -normal (fue ${angle20.toFixed(3)}°)`
  );
  assertOrthonormalRightHanded(tilt20.pose);

  const tilt60 = solveTransducerOnSurface(plane0, zeroState({ tiltDeg: 60 }), linearSpec);
  assert.equal(tilt60.maneuvers.tiltDeg, 45, `Tilt +60° debe limitarse a +45° (fue ${tilt60.maneuvers.tiltDeg}°)`);
  const angle60 = Math.acos(clamp(dot3(tilt60.pose.beamDir, negNormal), -1, 1)) * RAD2DEG;
  assert.ok(
    Math.abs(angle60 - 45) <= 0.5,
    `Tilt limitado a +45° debe inclinar beamDir 45° ± 0.5° (fue ${angle60.toFixed(3)}°)`
  );
});

test("e) Rock: +30° levanta el talón (W/2)·sin(30°) ±0.02 cm según SPEC; +50° se limita a +35°", () => {
  const rock30 = solveTransducerOnSurface(plane0, zeroState({ rockDeg: 30 }), linearSpec);
  const expectedLiftCm = (linearSpec.footprintWidthCm / 2) * Math.sin(30 * DEG2RAD);

  assert.ok(
    Math.abs(rock30.mechanics.rockHeelLiftCm - expectedLiftCm) <= 0.02,
    `Levantamiento de talón esperado ${expectedLiftCm.toFixed(3)} ± 0.02 cm, fue ${rock30.mechanics.rockHeelLiftCm} cm`
  );
  assertOrthonormalRightHanded(rock30.pose);

  const rock50 = solveTransducerOnSurface(plane0, zeroState({ rockDeg: 50 }), linearSpec);
  assert.equal(rock50.maneuvers.rockDeg, 35, `Rock +50° debe limitarse a +35° (fue ${rock50.maneuvers.rockDeg}°)`);
});

test("f) Compress: 0% → indentación 0; 100% → indentación > 0 y nunca supera el tope óseo (periosteumGuardCm)", () => {
  const c0 = solveTransducerOnSurface(plane0, zeroState({ compressPct: 0 }), linearSpec);
  assert.equal(c0.mechanics.effectiveIndentCm, 0, "Con compressPct=0% la indentación debe ser 0");

  const c100 = solveTransducerOnSurface(plane0, zeroState({ compressPct: 100 }), linearSpec);
  assert.ok(c100.mechanics.effectiveIndentCm > 0, "Con compressPct=100% la indentación debe ser > 0");
  assert.ok(
    c100.mechanics.effectiveIndentCm <=
      Math.max(0.12, c100.surfaceSample.boneClearanceCm - MANEUVER_LIMITS.periosteumGuardCm) + 1e-6,
    "La indentación nunca debe superar el tope óseo (boneClearanceCm - periosteumGuardCm)"
  );

  // Caso con hueso superficial sobre FlatPlaneSurfaceLevel0 para ejercitar explícitamente periosteumGuardCm
  const shallowBonePlane = new FlatPlaneSurfaceLevel0({ boneClearanceCm: 0.40 });
  const c100Shallow = solveTransducerOnSurface(shallowBonePlane, zeroState({ compressPct: 100 }), linearSpec);
  const expectedBoneCapCm = 0.40 - MANEUVER_LIMITS.periosteumGuardCm;
  assert.ok(c100Shallow.mechanics.effectiveIndentCm > 0);
  assert.ok(
    c100Shallow.mechanics.effectiveIndentCm <= expectedBoneCapCm + 1e-6,
    `Indentación (${c100Shallow.mechanics.effectiveIndentCm} cm) superó tope óseo (${expectedBoneCapCm} cm)`
  );
});

test("g) Límite combinado: tilt 45° + rock 35° → polarAngleDeg ≤ 72°", () => {
  const combined = solveTransducerOnSurface(
    plane0,
    zeroState({ tiltDeg: 45, rockDeg: 35 }),
    linearSpec
  );
  assert.ok(
    combined.mechanics.polarAngleDeg <= MANEUVER_LIMITS.maxPolarAngleDeg,
    `polarAngleDeg (${combined.mechanics.polarAngleDeg}°) debe ser ≤ ${MANEUVER_LIMITS.maxPolarAngleDeg}°`
  );
  const directPolarDeg =
    Math.acos(clamp(-dot3(combined.pose.beamDir, combined.surfaceSample.normal), -1, 1)) * RAD2DEG;
  assert.ok(
    directPolarDeg <= 72 + 1e-4,
    `Ángulo polar geométrico (${directPolarDeg.toFixed(2)}°) debe ser ≤ 72°`
  );
});

test("h) Gel: rock 30° con gel → airGapMm ≤ 3.5 mm puenteado; sin gel → airDropoutPct > 0", () => {
  const withGel = solveTransducerOnSurface(
    plane0,
    zeroState({ rockDeg: 30, useGel: true }),
    linearSpec
  );
  const withoutGel = solveTransducerOnSurface(
    plane0,
    zeroState({ rockDeg: 30, useGel: false }),
    linearSpec
  );

  // Con gel: todos los puntos de la huella con 0.2 mm < airGapMm <= 3.5 mm deben quedar puenteados por gel
  const bridgeablePts = withGel.coupling.footprint.filter(
    (pt) => pt.airGapCm > 0.02 && pt.airGapMm <= MANEUVER_LIMITS.gelBridgeMaxCm * 10
  );
  assert.ok(
    bridgeablePts.length > 0,
    "Debe existir al menos un punto con 0.2 mm < airGapMm ≤ 3.5 mm bajo rock 30° para verificar puenteo de gel"
  );
  for (const pt of bridgeablePts) {
    assert.equal(
      pt.status,
      "gel",
      `Punto ${pt.index} con airGapMm=${pt.airGapMm} mm ≤ 3.5 mm debe quedar puenteado como 'gel' (fue '${pt.status}')`
    );
    assert.ok(pt.transmission01 > 0, `Punto ${pt.index} puenteado por gel debe transmitir señal`);
  }

  // Sin gel: debe haber dropout aéreo (> 0%) y menor contacto que con gel
  assert.ok(
    withoutGel.coupling.airDropoutPct > 0,
    `Sin gel bajo rock 30° debe haber airDropoutPct > 0 (fue ${withoutGel.coupling.airDropoutPct}%)`
  );
  assert.ok(
    withGel.coupling.contactRatio01 > withoutGel.coupling.contactRatio01,
    `Con gel (${withGel.coupling.contactRatio01}) debe haber mayor contacto que sin gel (${withoutGel.coupling.contactRatio01})`
  );
});

/**
 * F1-S01 · Superficie Nivel 1: Plano Inclinado (Node `node:test`).
 *
 * Prueba `superficies-base/plano-inclinado.mjs` cumpliendo `BaseSurfaceField`,
 * comparando contra `FlatPlaneSurfaceLevel0` a 0° y validando el transductor en reposo
 * y en deslizamiento cuesta abajo mediante `solveTransducerOnSurface`.
 *
 * Ejecutar: node --test "tests/*.test.mjs"
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  DEG2RAD,
  RAD2DEG,
  clamp,
  dot3,
  add3,
  sub3,
  scale3,
  len3,
} from "../superficies-base/surface-contract.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import {
  INCLINED_PLANE_LIMITS,
  InclinedPlaneSurfaceLevel1,
} from "../superficies-base/plano-inclinado.mjs";
import {
  createTransducerState,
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
    slideFrame: "anatomical",
    rotateDeg: 0,
    tiltDeg: 0,
    rockDeg: 0,
    compressPct: 0,
    useGel: true,
    snapRotate: false,
    ...overrides,
  });
}

test("a) Normal unitaria y ángulo respecto de la vertical [0,0,1] (±0.1°) para 0°, 15°, 30° y 45°", () => {
  const vertical = [0, 0, 1];
  for (const angle of [0, 15, 30, 45]) {
    const plane = new InclinedPlaneSurfaceLevel1({ angleDeg: angle });
    const s = plane.sampleAt(2.5, -1.7);
    const nLen = len3(s.normal);
    assert.ok(Math.abs(nLen - 1) < 1e-6, `${angle}°: |normal| debe ser 1 (fue ${nLen})`);

    const measuredDeg = Math.acos(clamp(dot3(s.normal, vertical), -1, 1)) * RAD2DEG;
    assert.ok(
      Math.abs(measuredDeg - angle) <= 0.1,
      `${angle}°: ángulo de normal esperado ${angle} ± 0.1° (fue ${measuredDeg.toFixed(4)}°)`
    );
  }

  // Verificar acotamiento a [0°, 45°]
  const low = new InclinedPlaneSurfaceLevel1({ angleDeg: -10 });
  const high = new InclinedPlaneSurfaceLevel1({ angleDeg: 80 });
  assert.equal(low.angleDeg, INCLINED_PLANE_LIMITS.minAngleDeg);
  assert.equal(high.angleDeg, INCLINED_PLANE_LIMITS.maxAngleDeg);
});

test("b) Con 0° se comporta igual que plano-nivel0 (mismo punto y normal ±0.001 en 20 puntos)", () => {
  const flat1 = new InclinedPlaneSurfaceLevel1({ angleDeg: 0 });
  const uvPairs = [
    [-8, -6], [-6, -3], [-4, 0], [-2, 3], [0, 6],
    [-7, 4], [-5, -5], [-3, 2], [-1, -4], [0, 0],
    [1, 1], [2, -2], [3, 5], [4, -6], [5, 0],
    [6, 3], [7, -4], [8, 2], [2.5, -3.5], [-4.5, 4.5],
  ];
  assert.equal(uvPairs.length, 20);

  for (const [u, v] of uvPairs) {
    const s0 = plane0.sampleAt(u, v);
    const s1 = flat1.sampleAt(u, v);

    for (let k = 0; k < 3; k++) {
      assert.ok(
        Math.abs(s1.point[k] - s0.point[k]) <= 0.001,
        `(${u},${v}) point[${k}]: ${s1.point[k]} vs ${s0.point[k]}`
      );
      assert.ok(
        Math.abs(s1.normal[k] - s0.normal[k]) <= 0.001,
        `(${u},${v}) normal[${k}]: ${s1.normal[k]} vs ${s0.normal[k]}`
      );
    }
  }
});

test("c) projectPoint: distancia firmada exacta (±0.01 cm) para puntos arriba y abajo del plano", () => {
  for (const angle of [15, 30, 45]) {
    const plane = new InclinedPlaneSurfaceLevel1({ angleDeg: angle });
    const base = plane.sampleAt(2.0, -1.5);

    for (const h of [0.0, 2.5, -1.8, 4.2, -0.75]) {
      const worldPt = add3(base.point, scale3(base.normal, h));
      const proj = plane.projectPoint(worldPt);
      assert.ok(
        Math.abs(proj.signedDistanceCm - h) <= 0.01,
        `${angle}° h=${h}: signedDistanceCm esperada ${h} ± 0.01 (fue ${proj.signedDistanceCm.toFixed(4)})`
      );
      assert.ok(Math.abs(proj.u - 2.0) <= 0.01, `${angle}°: u esperado 2.0 (fue ${proj.u})`);
      assert.ok(Math.abs(proj.v + 1.5) <= 0.01, `${angle}°: v esperado -1.5 (fue ${proj.v})`);
    }
  }
});

test("d) raycast exacto (±0.01 cm) y sin intersección cuando el rayo es paralelo al plano", () => {
  for (const angle of [15, 30, 45]) {
    const plane = new InclinedPlaneSurfaceLevel1({ angleDeg: angle });
    const target = plane.sampleAt(3.0, -2.0);
    const origin = add3(target.point, scale3(target.normal, 6.0));
    const dir = scale3(target.normal, -1);

    const hit = plane.raycast(origin, dir);
    assert.ok(hit !== null, `${angle}°: raycast perpendicular debe intersectar`);
    assert.ok(Math.abs(hit.t - 6.0) <= 0.01, `${angle}°: t esperado 6.0 ± 0.01 (fue ${hit.t})`);
    assert.ok(Math.abs(hit.u - 3.0) <= 0.01, `${angle}°: u esperado 3.0 ± 0.01 (fue ${hit.u})`);
    assert.ok(Math.abs(hit.v + 2.0) <= 0.01, `${angle}°: v esperado -2.0 ± 0.01 (fue ${hit.v})`);

    // Rayos paralelos al plano (a lo largo de tangentU y tangentV) → null
    assert.equal(plane.raycast(origin, target.tangentU), null, `${angle}°: paralelo a tangentU debe ser null`);
    assert.equal(plane.raycast(origin, target.tangentV), null, `${angle}°: paralelo a tangentV debe ser null`);
  }
});

test("e) Transductor en reposo sobre plano inclinado: contacto 100%, airGap 0 y beamDir = -normal", () => {
  for (const angle of [15, 30, 45]) {
    const plane = new InclinedPlaneSurfaceLevel1({ angleDeg: angle });
    const cp = solveTransducerOnSurface(plane, zeroState(), linearSpec);

    assert.equal(cp.coupling.contactRatio01, 1, `${angle}°: contactRatio01 debe ser 1`);
    assert.equal(cp.coupling.airGapMm, 0, `${angle}°: airGapMm debe ser 0`);
    assert.equal(cp.coupling.airDropoutPct, 0, `${angle}°: airDropoutPct debe ser 0`);

    const negNormal = scale3(cp.surfaceSample.normal, -1);
    const dirErr = Math.hypot(
      cp.pose.beamDir[0] - negNormal[0],
      cp.pose.beamDir[1] - negNormal[1],
      cp.pose.beamDir[2] - negNormal[2]
    );
    assert.ok(
      dirErr < 1e-6,
      `${angle}°: beamDir (${cp.pose.beamDir}) debe coincidir con -normal (${negNormal}), err=${dirErr}`
    );
  }
});

test("f) Slide de 5 cm cuesta abajo: la sonda sigue pegada a la superficie (|signedDistance| ≤ indentación permitida)", () => {
  for (const angle of [15, 30, 45]) {
    const plane = new InclinedPlaneSurfaceLevel1({ angleDeg: angle });

    // Caso 1: Sin compresión (0%) → pegada a la piel (0.02 cm de holgura nominal)
    const cp0 = solveTransducerOnSurface(plane, zeroState({ slideU: 5.0, compressPct: 0 }), linearSpec);
    const proj0 = plane.projectPoint(cp0.pose.origin);
    const expectedDeltaZ = -5.0 * Math.sin(angle * DEG2RAD);
    assert.ok(
      Math.abs(cp0.pose.origin[2] - expectedDeltaZ) <= 0.05,
      `${angle}°: z esperado ≈ ${expectedDeltaZ.toFixed(3)} cm cuesta abajo (fue ${cp0.pose.origin[2].toFixed(3)} cm)`
    );
    assert.ok(
      Math.abs(proj0.signedDistanceCm) <= 0.03,
      `${angle}° (0%): |signedDistance| esperado ≤ 0.03 cm (fue ${Math.abs(proj0.signedDistanceCm).toFixed(4)} cm)`
    );
    assert.equal(cp0.coupling.contactRatio01, 1, `${angle}° (0%): contacto debe seguir 100%`);

    // Caso 2: Con compresión (40%) → |signedDistance| ≤ indentación permitida
    const cp40 = solveTransducerOnSurface(plane, zeroState({ slideU: 5.0, compressPct: 40 }), linearSpec);
    const proj40 = plane.projectPoint(cp40.pose.origin);
    assert.ok(
      Math.abs(proj40.signedDistanceCm) <= cp40.mechanics.maxAllowedIndentCm + 1e-4,
      `${angle}° (40%): |signedDistance| (${Math.abs(proj40.signedDistanceCm).toFixed(4)}) > maxAllowedIndentCm (${cp40.mechanics.maxAllowedIndentCm})`
    );
    assert.ok(
      cp40.coupling.contactRatio01 >= 0.99,
      `${angle}° (40%): contacto debe mantenerse ≈ 100% (fue ${cp40.coupling.contactRatio01})`
    );
  }
});

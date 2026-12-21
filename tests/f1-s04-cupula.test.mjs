/**
 * F1-S04 · Superficie Nivel 4: Cúpula esférica (migrada de `surface-sandbox.mjs`) (Node `node:test`).
 *
 * Compara `superficies-base/cupula.mjs` contra `ParametricSurfaceField("dome")`
 * y valida normal esférica, simetría rotacional, projectPoint/raycast, contacto de
 * las 3 sondas (vs cilindro) y slide diagonal sin flotar ni penetrar.
 *
 * Ejecutar: node --test "tests/*.test.mjs"
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  RAD2DEG,
  clamp,
  dot3,
  add3,
  sub3,
  scale3,
  len3,
  norm3,
} from "../superficies-base/surface-contract.mjs";
import { ParametricSurfaceField } from "../superficie-torax/surface-sandbox.mjs";
import {
  DOME_DEFAULT_Z_OFFSET_CM,
  DOME_MAX_HORIZ_RADIUS_CM,
  DomeSurfaceLevel4,
} from "../superficies-base/cupula.mjs";
import { CylinderSurfaceLevel3 } from "../superficies-base/cilindro.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";

const legacyDome = new ParametricSurfaceField("dome");
const dome = new DomeSurfaceLevel4();
const cyl = new CylinderSurfaceLevel3();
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

// 20 puntos dentro de r ≤ 7.4 cm (centro, anillos intermedios y borde)
const SAMPLE_POINTS_20 = [
  [0.0, 0.0],
  [2.0, 0.0],
  [-2.0, 0.0],
  [0.0, 2.0],
  [0.0, -2.0],
  [3.0, 3.0],
  [-3.0, 3.0],
  [-3.0, -3.0],
  [3.0, -3.0],
  [4.5, 0.0],
  [-4.5, 0.0],
  [0.0, 4.5],
  [0.0, -4.5],
  [5.0, 5.0],
  [-5.0, 5.0],
  [6.8, 0.0],
  [-6.8, 0.0],
  [0.0, 6.8],
  [0.0, -6.8],
  [6.8, 2.9], // r ≈ 7.39 cm (borde circular exacto)
];

// En esquinas proyectadas con hypot(u,v) > 7.4 cm, surface-sandbox.mjs degenera sus
// diferencias finitas; cupula.mjs usa la normal radial esférica analítica exacta.
const SATURATED_CORNERS = [
  [6.8, 6.8],
  [-6.8, 6.8],
  [-6.8, -6.8],
  [6.8, -6.8],
];

test("a) Igual a ParametricSurfaceField('dome') en 20 puntos (punto, normal ±0.5° y tejido) + esquinas", () => {
  assert.equal(SAMPLE_POINTS_20.length, 20);
  assert.equal(dome.zOffsetCm, DOME_DEFAULT_Z_OFFSET_CM);

  for (const [u, v] of SAMPLE_POINTS_20) {
    const oldS = legacyDome.evaluateAt(u, v);
    const newS = dome.sampleAt(u, v);

    assert.ok(Math.abs(newS.point[0] - oldS.point[0]) <= 0.01);
    assert.ok(Math.abs(newS.point[1] - oldS.point[1]) <= 0.01);
    assert.ok(Math.abs((newS.point[2] - dome.zOffsetCm) - oldS.point[2]) <= 0.01);

    const angDeg = Math.acos(clamp(dot3(newS.normal, oldS.normal), -1, 1)) * RAD2DEG;
    assert.ok(angDeg <= 0.5, `(${u},${v}) ángulo de normal=${angDeg.toFixed(3)}° (> 0.5°)`);

    assert.equal(newS.tissue.type, oldS.tissue.type);
    assert.equal(newS.tissue.boneBlocked, oldS.tissue.boneBlocked);
  }

  for (const [u, v] of SATURATED_CORNERS) {
    const oldS = legacyDome.evaluateAt(u, v);
    const newS = dome.sampleAt(u, v);
    assert.ok(Math.abs(newS.point[0] - oldS.point[0]) <= 0.01);
    assert.ok(Math.abs(newS.point[1] - oldS.point[1]) <= 0.01);
    assert.ok(Math.abs((newS.point[2] - dome.zOffsetCm) - oldS.point[2]) <= 0.01);
    assert.ok(Math.hypot(newS.point[0], newS.point[1]) <= DOME_MAX_HORIZ_RADIUS_CM + 1e-6);
    assert.equal(newS.tissue.type, oldS.tissue.type);
  }
});

test("b) Normal radial esférica unitaria hacia afuera; vertical [0,0,1] en (0,0)", () => {
  const apex = dome.sampleAt(0, 0);
  assert.ok(Math.abs(apex.normal[0]) < 1e-9);
  assert.ok(Math.abs(apex.normal[1]) < 1e-9);
  assert.ok(Math.abs(apex.normal[2] - 1) < 1e-9);

  for (const [u, v] of [...SAMPLE_POINTS_20, ...SATURATED_CORNERS]) {
    const s = dome.sampleAt(u, v);
    assert.ok(Math.abs(len3(s.normal) - 1) < 1e-6);
    const radialOut = norm3(sub3(s.point, [0, 0, dome.centerZCm]));
    assert.ok(dot3(s.normal, radialOut) > 1 - 1e-6);
  }
});

test("c) Simetría rotacional alrededor de Z (±0.001 cm)", () => {
  for (const r of [2.0, 4.0, 6.0]) {
    const zRef = dome.sampleAt(r, 0).point[2];
    for (let k = 1; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const z = dome.sampleAt(r * Math.cos(a), r * Math.sin(a)).point[2];
      assert.ok(Math.abs(z - zRef) <= 0.001, `r=${r} a=${a.toFixed(2)}: z=${z} vs ${zRef}`);
    }
  }
});

test("d) projectPoint y raycast exactos (±0.01 cm) y fallos fuera de la cúpula", () => {
  const pts = [
    [0.0, 0.0],
    [3.0, 0.0],
    [0.0, -3.5],
    [4.0, 3.0],
    [-4.2, -2.1],
  ];

  for (const [u, v] of pts) {
    const base = dome.sampleAt(u, v);
    for (const h of [0.0, 2.2, -1.4]) {
      const worldPt = add3(base.point, scale3(base.normal, h));
      const proj = dome.projectPoint(worldPt);
      assert.ok(
        Math.abs(proj.signedDistanceCm - h) <= 0.01,
        `(${u},${v}) h=${h}: sd=${proj.signedDistanceCm.toFixed(4)}`
      );
      assert.ok(Math.abs(proj.u - u) <= 0.01);
      assert.ok(Math.abs(proj.v - v) <= 0.01);
    }

    const rayOrigin = add3(base.point, scale3(base.normal, 5.0));
    const rayDir = scale3(base.normal, -1);
    const hit = dome.raycast(rayOrigin, rayDir);
    assert.ok(hit !== null);
    assert.ok(Math.abs(hit.t - 5.0) <= 0.01);
    assert.ok(Math.abs(hit.u - u) <= 0.01);
    assert.ok(Math.abs(hit.v - v) <= 0.01);
  }

  assert.equal(dome.raycast([9.5, 0, 6.0], [0, 0, -1]), null, "Rayo lateral en x=9.5 debe ser null");
  assert.equal(dome.raycast([0, 9.5, 6.0], [0, 0, -1]), null, "Rayo en y=9.5 debe ser null");
});

test("e) Comparación de contacto de las 3 sondas (con/sin gel) y doble curvatura vs cilindro", () => {
  // Valores medidos a rotate=0° (compress=0%, R_cupula=11.2 cm vs R_cilindro=5.4 cm, huella 1D):
  //   - linear:      sin gel 0.333 (gap 1.95 mm) · con gel 0.962 (gap 1.95 mm, 0% dropout)
  //   - phased:      sin gel 0.802 (gap 0.32 mm) · con gel 0.996 (gap 0.32 mm, 0% dropout)
  //   - curvilinear: sin gel 0.111 (gap 6.65 mm) · con gel 0.532 (gap 6.65 mm, 44% dropout)
  // Nota: a rotate=0° la cúpula es >2× más plana que el cilindro y la huella del motor es 1D;
  // a rotate=90° el cilindro es recto (eje Y) y la cúpula mantiene su curvatura, dando estrictamente
  // menor contacto en las 3 sondas (con y sin gel).
  const results0 = {};
  for (const probeType of ["linear", "phased", "curvilinear"]) {
    const dry = solveTransducerOnSurface(dome, zeroState({ probeType, useGel: false }), PROBE_SPECS[probeType]);
    const wet = solveTransducerOnSurface(dome, zeroState({ probeType, useGel: true }), PROBE_SPECS[probeType]);
    assert.ok(dry.coupling.contactRatio01 < 1.0);
    assert.ok(wet.coupling.contactRatio01 > dry.coupling.contactRatio01);
    results0[probeType] = { dry: dry.coupling.contactRatio01, wet: wet.coupling.contactRatio01 };
  }
  assert.ok(results0.curvilinear.dry <= results0.linear.dry);
  assert.ok(results0.linear.dry <= results0.phased.dry);

  // Doble curvatura verificada con rotate=90° frente al eje recto del cilindro
  for (const probeType of ["linear", "phased", "curvilinear"]) {
    for (const useGel of [false, true]) {
      const dRes = solveTransducerOnSurface(
        dome,
        zeroState({ probeType, useGel, rotateDeg: 90 }),
        PROBE_SPECS[probeType]
      );
      const cRes = solveTransducerOnSurface(
        cyl,
        zeroState({ probeType, useGel, rotateDeg: 90 }),
        PROBE_SPECS[probeType]
      );
      assert.ok(
        dRes.coupling.contactRatio01 < cRes.coupling.contactRatio01,
        `rotate=90° ${probeType} gel=${useGel}: cúpula (${dRes.coupling.contactRatio01}) debe ser < cilindro (${cRes.coupling.contactRatio01})`
      );
    }
  }
});

test("f) Slide diagonal (u, v) del centro al borde sin flotar ni penetrar", () => {
  for (const compressPct of [0, 30]) {
    for (let i = 0; i <= 10; i++) {
      const t = (i / 10) * 5.0; // (5.0, 5.0) => r ≈ 7.07 cm < 7.4 cm
      const cp = solveTransducerOnSurface(
        dome,
        zeroState({ slideU: t, slideV: t, compressPct }),
        linearSpec
      );
      const negN = scale3(cp.surfaceSample.normal, -1);
      const beamErrDeg = Math.acos(clamp(dot3(cp.pose.beamDir, negN), -1, 1)) * RAD2DEG;
      assert.ok(beamErrDeg <= 0.5, `t=${t.toFixed(2)}: beamErr=${beamErrDeg.toFixed(3)}°`);
      assert.ok(Math.abs(len3(cp.pose.beamDir) - 1) < 1e-6);
      assert.ok(Math.abs(len3(cp.pose.markDir) - 1) < 1e-6);
      assert.ok(Math.abs(dot3(cp.pose.beamDir, cp.pose.markDir)) < 1e-6);

      const proj = dome.projectPoint(cp.pose.origin);
      const maxAllowed = Math.max(0.03, cp.mechanics.maxAllowedIndentCm + 0.03);
      assert.ok(
        Math.abs(proj.signedDistanceCm) <= maxAllowed,
        `compress=${compressPct}% t=${t.toFixed(2)}: |sd|=${Math.abs(proj.signedDistanceCm).toFixed(4)} > ${maxAllowed.toFixed(3)}`
      );
    }
  }
});

/**
 * F1-T05 · Plano de corte y campo de visión del haz (Node `node:test`).
 *
 * Prueba `objetos/transductor/plano-corte.mjs` con poses de `solveTransducerOnSurface`
 * sobre `FlatPlaneSurfaceLevel0` y `PROBE_SPECS`, contrastando también contra `lib/probe-geometry.mjs`.
 *
 * Ejecutar: node --test "tests/*.test.mjs"
 */

import test from "node:test";
import assert from "node:assert/strict";
import { sub3, len3 } from "../superficies-base/surface-contract.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";
import { worldToScanPlane, scanPlaneToWorld } from "../lib/probe-geometry.mjs";
import {
  worldToScan,
  scanToWorld,
  getFieldOfViewHalfWidthCm,
  isInsideFieldOfView,
} from "../objetos/transductor/plano-corte.mjs";

const plane0 = new FlatPlaneSurfaceLevel0();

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

test("a) scanToWorld y worldToScan son inversas (ida y vuelta ±0.001 cm) en 20 puntos", () => {
  const cp = solveTransducerOnSurface(
    plane0,
    zeroState({ slideU: 1.5, slideV: -1.2, rotateDeg: 37, tiltDeg: 14, rockDeg: -11, compressPct: 25 }),
    PROBE_SPECS.phased
  );
  const { pose } = cp;

  const sampleCoords = [
    [-4.0, 0.0],
    [-3.2, 1.5],
    [-2.5, 4.0],
    [-1.8, 7.2],
    [-1.1, 10.5],
    [-0.5, 2.2],
    [-0.2, 15.0],
    [0.0, 0.0],
    [0.0, 3.0],
    [0.0, 8.5],
    [0.0, 14.0],
    [0.4, 1.0],
    [0.9, 5.5],
    [1.4, 9.2],
    [2.0, 3.8],
    [2.7, 12.1],
    [3.5, 6.4],
    [4.2, 11.0],
    [-1.5, 13.7],
    [1.9, 0.5],
  ];
  assert.equal(sampleCoords.length, 20);

  for (const [lat, dep] of sampleCoords) {
    // Ida y vuelta: scan -> world -> scan
    const worldPt = scanToWorld(pose, lat, dep);
    const back = worldToScan(pose, worldPt);

    assert.ok(
      Math.abs(back.lateralCm - lat) <= 0.001,
      `lateralCm ida/vuelta: esperado ${lat}, obtenido ${back.lateralCm}`
    );
    assert.ok(
      Math.abs(back.depthCm - dep) <= 0.001,
      `depthCm ida/vuelta: esperado ${dep}, obtenido ${back.depthCm}`
    );
    assert.ok(
      Math.abs(back.elevationCm) <= 0.001,
      `elevationCm de un punto en el plano debe ser 0 (obtenido ${back.elevationCm})`
    );

    // Vuelta a mundo: world -> scan -> world
    const worldAgain = scanToWorld(pose, back.lateralCm, back.depthCm);
    const errCm = len3(sub3(worldAgain, worldPt));
    assert.ok(errCm <= 0.001, `Error 3D ida/vuelta debe ser ≤ 0.001 cm (fue ${errCm} cm)`);
  }
});

test("b) Coinciden con lib/probe-geometry.mjs (mismo lateral y profundidad ±0.001) para la misma pose", () => {
  const cp = solveTransducerOnSurface(
    plane0,
    zeroState({ slideU: -2.0, slideV: 1.3, rotateDeg: 52, tiltDeg: -18, rockDeg: 15, compressPct: 40 }),
    PROBE_SPECS.curvilinear
  );
  const { pose } = cp;

  const worldPoints = [
    [0, 0, -5],
    [2.3, -1.4, -8.2],
    [-3.1, 2.7, -3.5],
    [1.1, 4.0, -12.0],
    [-0.7, -2.9, -1.0],
  ];

  for (const pt of worldPoints) {
    const legacy = worldToScanPlane(pose, pt);
    const ours = worldToScan(pose, pt);

    assert.ok(
      Math.abs(ours.lateralCm - legacy[0]) <= 0.001,
      `lateralCm difiere de lib/probe-geometry.mjs (${ours.lateralCm} vs ${legacy[0]})`
    );
    assert.ok(
      Math.abs(ours.depthCm - legacy[1]) <= 0.001,
      `depthCm difiere de lib/probe-geometry.mjs (${ours.depthCm} vs ${legacy[1]})`
    );

    const pLegacy = scanPlaneToWorld(pose, legacy[0], legacy[1]);
    const pOurs = scanToWorld(pose, ours.lateralCm, ours.depthCm);
    const dist = len3(sub3(pOurs, pLegacy));
    assert.ok(
      dist <= 0.001,
      `scanToWorld difiere de scanPlaneToWorld en ${dist} cm`
    );
  }
});

test("c) Un punto 5 cm bajo el centro de la sonda: lateral 0, profundidad 5, elevación 0 (±0.01)", () => {
  const cp = solveTransducerOnSurface(plane0, zeroState(), PROBE_SPECS.linear);
  const { pose } = cp;

  const ptBelow = [pose.origin[0], pose.origin[1], pose.origin[2] - 5.0];
  const scan = worldToScan(pose, ptBelow);

  assert.ok(Math.abs(scan.lateralCm) <= 0.01, `lateralCm esperado 0 ± 0.01 (fue ${scan.lateralCm})`);
  assert.ok(Math.abs(scan.depthCm - 5.0) <= 0.01, `depthCm esperado 5 ± 0.01 (fue ${scan.depthCm})`);
  assert.ok(Math.abs(scan.elevationCm) <= 0.01, `elevationCm esperado 0 ± 0.01 (fue ${scan.elevationCm})`);
});

test("d) Con rotate 90°, un punto que estaba en el plano (lateral 2 cm) pasa a quedar fuera (|elevación| = 2 ±0.01)", () => {
  const cp0 = solveTransducerOnSurface(plane0, zeroState({ rotateDeg: 0 }), PROBE_SPECS.linear);
  const cp90 = solveTransducerOnSurface(plane0, zeroState({ rotateDeg: 90 }), PROBE_SPECS.linear);

  // Punto en el plano de corte a rotate=0° (lateral = +2 cm, profundidad = 4 cm)
  const ptInPlane0 = scanToWorld(cp0.pose, 2.0, 4.0);
  const scanAt0 = worldToScan(cp0.pose, ptInPlane0);
  assert.ok(Math.abs(scanAt0.lateralCm - 2.0) <= 0.01);
  assert.ok(Math.abs(scanAt0.elevationCm) <= 0.01);

  // El mismo punto fijo en mundo evaluado tras rotar la sonda 90°
  const scanAt90 = worldToScan(cp90.pose, ptInPlane0);
  assert.ok(
    Math.abs(Math.abs(scanAt90.elevationCm) - 2.0) <= 0.01,
    `|elevationCm| esperado 2.00 ± 0.01 cm tras rotate 90° (fue ${Math.abs(scanAt90.elevationCm).toFixed(4)} cm)`
  );
  assert.ok(
    Math.abs(scanAt90.lateralCm) <= 0.01,
    `lateralCm esperado ~0 cm tras rotate 90° (fue ${scanAt90.lateralCm.toFixed(4)} cm)`
  );
  assert.ok(
    Math.abs(scanAt90.depthCm - 4.0) <= 0.01,
    `depthCm debe mantenerse en 4.00 ± 0.01 cm (fue ${scanAt90.depthCm.toFixed(4)} cm)`
  );
});

test("e) Campo de visión: lineal (2.0 dentro, 2.2 fuera), phased más ancho a 10 cm que en piel, y nada > depthMaxCm", () => {
  // 1. Sonda lineal (footprintWidthCm = 4.2 cm → semi-ancho = 2.1 cm)
  const lin = PROBE_SPECS.linear;
  assert.equal(isInsideFieldOfView(lin, 2.0, 3.0, lin.defaultDepthCm), true, "Lineal: lat=2.0 cm a dep=3 cm debe estar dentro");
  assert.equal(isInsideFieldOfView(lin, -2.0, 3.0, lin.defaultDepthCm), true, "Lineal: lat=-2.0 cm a dep=3 cm debe estar dentro");
  assert.equal(isInsideFieldOfView(lin, 2.2, 3.0, lin.defaultDepthCm), false, "Lineal: lat=2.2 cm a dep=3 cm debe estar fuera");
  assert.equal(isInsideFieldOfView(lin, -2.2, 3.0, lin.defaultDepthCm), false, "Lineal: lat=-2.2 cm a dep=3 cm debe estar fuera");

  // 2. Sonda phased: a 10 cm de profundidad el ancho visible es mayor que en la piel
  const ph = PROBE_SPECS.phased;
  const halfAtSkin = getFieldOfViewHalfWidthCm(ph, 0);
  const halfAt10 = getFieldOfViewHalfWidthCm(ph, 10);
  assert.ok(
    Math.abs(halfAtSkin - ph.footprintWidthCm / 2) <= 0.001,
    `Phased en piel: semi-ancho esperado ${ph.footprintWidthCm / 2} cm, fue ${halfAtSkin} cm`
  );
  assert.ok(
    halfAt10 > halfAtSkin,
    `Phased: semi-ancho a 10 cm (${halfAt10.toFixed(2)} cm) debe ser mayor que en piel (${halfAtSkin.toFixed(2)} cm)`
  );
  // Punto lateral mayor que el semi-ancho en piel (e.g. 3.0 cm > 0.85 cm) está fuera en piel pero dentro a 10 cm
  assert.equal(isInsideFieldOfView(ph, 3.0, 0.0, ph.defaultDepthCm), false, "Phased: lat=3.0 cm en piel debe estar fuera");
  assert.equal(isInsideFieldOfView(ph, 3.0, 10.0, ph.defaultDepthCm), true, "Phased: lat=3.0 cm a dep=10 cm debe estar dentro");

  // 3. Nada más profundo que depthMaxCm (ni negativo) está dentro, en las 3 sondas
  for (const spec of [PROBE_SPECS.linear, PROBE_SPECS.phased, PROBE_SPECS.curvilinear]) {
    const dMax = spec.defaultDepthCm;
    assert.equal(
      isInsideFieldOfView(spec, 0, dMax + 0.05, dMax),
      false,
      `${spec.id}: depth > depthMaxCm debe quedar fuera`
    );
    assert.equal(
      isInsideFieldOfView(spec, 0, dMax + 5.0, dMax),
      false,
      `${spec.id}: depth >> depthMaxCm debe quedar fuera`
    );
    assert.equal(
      isInsideFieldOfView(spec, 0, -0.1, dMax),
      false,
      `${spec.id}: depth < 0 (detrás de piel) debe quedar fuera`
    );
    assert.equal(
      isInsideFieldOfView(spec, 0, dMax, dMax),
      true,
      `${spec.id}: centro exactamente en depthMaxCm debe estar dentro`
    );
  }
});

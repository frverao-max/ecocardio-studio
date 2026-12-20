/**
 * F1-T06 · Marcador de orientación (notch) y convención de pantalla (Node `node:test`).
 *
 * Prueba `objetos/transductor/notch.mjs` junto con `solveTransducerOnSurface`
 * sobre `FlatPlaneSurfaceLevel0` y `PROBE_SPECS`.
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
import { scanToWorld, worldToScan } from "../objetos/transductor/plano-corte.mjs";
import {
  SCREEN_CONVENTIONS,
  notchWorldDir,
  notchScreenSide,
  lateralToScreenX,
} from "../objetos/transductor/notch.mjs";

const plane0 = new FlatPlaneSurfaceLevel0();
const SCREEN_W = 400;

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

test("a) El notch es +markDir en reposo y tras cada uno de los 6 movimientos; a rotate=+90° apunta a +planeNormal de 0°", () => {
  const cases = [
    { label: "reposo", overrides: {} },
    { label: "slideU +2 cm", overrides: { slideU: 2.0 } },
    { label: "slideV -1.5 cm", overrides: { slideV: -1.5 } },
    { label: "rotate +90°", overrides: { rotateDeg: 90 } },
    { label: "tilt +20°", overrides: { tiltDeg: 20 } },
    { label: "rock +25°", overrides: { rockDeg: 25 } },
    { label: "compress 70%", overrides: { compressPct: 70 } },
  ];

  const base = solveTransducerOnSurface(plane0, zeroState(), PROBE_SPECS.linear);
  for (const { label, overrides } of cases) {
    const cp = solveTransducerOnSurface(plane0, zeroState(overrides), PROBE_SPECS.linear);
    const dir = notchWorldDir(cp.pose);
    const diff = len3(sub3(dir, cp.pose.markDir));
    assert.ok(diff < 1e-6, `${label}: notchWorldDir debe coincidir con +markDir (diff=${diff})`);
  }

  // Verificar giro exacto a rotate=+90°:
  // En reposo (0°) beamDir=[0,0,-1], markDir=[1,0,0], planeNormal=[0,-1,0].
  // Con rotación Rodrigues de +90° alrededor de beamDir, markDir pasa a [0,-1,0] = +planeNormal(0°).
  const rot90 = solveTransducerOnSurface(plane0, zeroState({ rotateDeg: 90 }), PROBE_SPECS.linear);
  const notch90 = notchWorldDir(rot90.pose);
  const diffToPosPlaneNormal = len3(sub3(notch90, base.pose.planeNormal));
  assert.ok(
    diffToPosPlaneNormal < 1e-6,
    `A rotate=+90° el notch debe apuntar a +planeNormal de 0° (${base.pose.planeNormal}), fue ${notch90}`
  );
});

test("b) Un punto en el plano con lateral +2 cm (lado del notch) cae del lado del marcador en pantalla en ambas convenciones", () => {
  const half = SCREEN_W * 0.5;
  const specs = [PROBE_SPECS.linear, PROBE_SPECS.phased, PROBE_SPECS.curvilinear];

  for (const spec of specs) {
    // Convención por defecto respeta spec.defaultMarkerSide
    assert.equal(notchScreenSide(spec), spec.defaultMarkerSide);

    // Convención cardiológica → marcador a la derecha
    assert.equal(notchScreenSide(spec, SCREEN_CONVENTIONS.CARDIOLOGICA), "right");
    const xCardio = lateralToScreenX(2.0, spec, SCREEN_CONVENTIONS.CARDIOLOGICA, SCREEN_W);
    assert.ok(
      xCardio > half,
      `${spec.id} (cardiológica): lateral +2 cm debe caer a la derecha (> ${half}), fue ${xCardio}`
    );

    // Convención radiológica → marcador a la izquierda
    assert.equal(notchScreenSide(spec, SCREEN_CONVENTIONS.RADIOLOGICA), "left");
    const xRadio = lateralToScreenX(2.0, spec, SCREEN_CONVENTIONS.RADIOLOGICA, SCREEN_W);
    assert.ok(
      xRadio < half,
      `${spec.id} (radiológica): lateral +2 cm debe caer a la izquierda (< ${half}), fue ${xRadio}`
    );
  }
});

test("c) Cambiar de convención invierte la pantalla izquierda/derecha, pero NO cambia la dirección del notch en 3D", () => {
  const cp = solveTransducerOnSurface(
    plane0,
    zeroState({ rotateDeg: 35, tiltDeg: 10, rockDeg: -8 }),
    PROBE_SPECS.phased
  );
  const spec = PROBE_SPECS.phased;

  const dirBefore = notchWorldDir(cp.pose);
  const xCardio = lateralToScreenX(2.5, spec, SCREEN_CONVENTIONS.CARDIOLOGICA, SCREEN_W);
  const xRadio = lateralToScreenX(2.5, spec, SCREEN_CONVENTIONS.RADIOLOGICA, SCREEN_W);
  const dirAfter = notchWorldDir(cp.pose);

  // Pantalla invertida simétricamente respecto al centro
  assert.ok(xCardio > SCREEN_W * 0.5 && xRadio < SCREEN_W * 0.5);
  assert.ok(
    Math.abs((xCardio + xRadio) - SCREEN_W) < 1e-6,
    `xCardio (${xCardio}) + xRadio (${xRadio}) debe ser exactamente ${SCREEN_W}`
  );

  // Dirección 3D invariante (deepEqual evita el piso 1e-9 de len3 sobre vector nulo)
  assert.deepEqual(dirBefore, dirAfter, "El notch 3D no debe cambiar al cambiar de convención");
});

test("d) Rotate 180° invierte qué estructura fija en el mundo queda del lado del marcador", () => {
  const cp0 = solveTransducerOnSurface(plane0, zeroState({ rotateDeg: 0 }), PROBE_SPECS.linear);
  const cp180 = solveTransducerOnSurface(plane0, zeroState({ rotateDeg: 180 }), PROBE_SPECS.linear);
  const spec = PROBE_SPECS.linear;
  const half = SCREEN_W * 0.5;

  // Dos estructuras fijas en el mundo: A (+2 cm hacia +markDir inicial) y B (-2 cm)
  const ptA = scanToWorld(cp0.pose, 2.0, 4.0);
  const ptB = scanToWorld(cp0.pose, -2.0, 4.0);

  const scanA0 = worldToScan(cp0.pose, ptA);
  const scanB0 = worldToScan(cp0.pose, ptB);
  const scanA180 = worldToScan(cp180.pose, ptA);
  const scanB180 = worldToScan(cp180.pose, ptB);

  for (const conv of [SCREEN_CONVENTIONS.CARDIOLOGICA, SCREEN_CONVENTIONS.RADIOLOGICA]) {
    const markerRight = notchScreenSide(spec, conv) === "right";
    const isOnMarkerSide = (x) => (markerRight ? x > half : x < half);

    const xA0 = lateralToScreenX(scanA0.lateralCm, spec, conv, SCREEN_W);
    const xB0 = lateralToScreenX(scanB0.lateralCm, spec, conv, SCREEN_W);
    const xA180 = lateralToScreenX(scanA180.lateralCm, spec, conv, SCREEN_W);
    const xB180 = lateralToScreenX(scanB180.lateralCm, spec, conv, SCREEN_W);

    // A 0°, A está del lado del marcador y B en el lado opuesto
    assert.equal(isOnMarkerSide(xA0), true, `${conv} 0°: A debe estar del lado del marcador`);
    assert.equal(isOnMarkerSide(xB0), false, `${conv} 0°: B debe estar del lado opuesto`);

    // A 180°, se invierte: B queda del lado del marcador y A del lado opuesto
    assert.equal(isOnMarkerSide(xB180), true, `${conv} 180°: B debe quedar del lado del marcador`);
    assert.equal(isOnMarkerSide(xA180), false, `${conv} 180°: A debe quedar del lado opuesto`);
  }
});

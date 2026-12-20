/**
 * F1-T04 · Sondas lineal, sectorial (phased) y convexa (curvilinear) (Node `node:test`).
 *
 * Prueba `PROBE_SPECS` (`transductor/transductor-specs.mjs`) junto con
 * `objetos/transductor/cinematica-se3.mjs` sobre `FlatPlaneSurfaceLevel0`.
 *
 * Ejecutar: node --test "tests/*.test.mjs"
 */

import test from "node:test";
import assert from "node:assert/strict";
import { DEG2RAD, sub3, len3 } from "../superficies-base/surface-contract.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";

const plane0 = new FlatPlaneSurfaceLevel0();
const PROBE_IDS = ["linear", "phased", "curvilinear"];

function zeroState(probeType, overrides = {}) {
  return createTransducerState({
    probeType,
    slideU: 0,
    slideV: 0,
    slideFrame: "local",
    rotateDeg: 0,
    tiltDeg: 0,
    rockDeg: 0,
    compressPct: 0,
    useGel: false,
    snapRotate: false,
    ...overrides,
  });
}

test("a) sectorType coincide con la forma de cada sonda y apertureDeg es coherente (linear=0; phased y curvilinear>0)", () => {
  assert.equal(PROBE_SPECS.linear.sectorType, "linear", "linear debe ser rectangular ('linear')");
  assert.equal(PROBE_SPECS.phased.sectorType, "phased", "phased debe ser sector desde un punto ('phased')");
  assert.equal(
    PROBE_SPECS.curvilinear.sectorType,
    "curvilinear",
    "curvilinear debe ser abanico desde cara curva ('curvilinear')"
  );

  assert.equal(PROBE_SPECS.linear.apertureDeg, 0, "Sonda lineal debe tener apertureDeg === 0");
  assert.ok(
    PROBE_SPECS.phased.apertureDeg > 0,
    `Sonda phased debe tener apertureDeg > 0 (fue ${PROBE_SPECS.phased.apertureDeg})`
  );
  assert.ok(
    PROBE_SPECS.curvilinear.apertureDeg > 0,
    `Sonda curvilinear debe tener apertureDeg > 0 (fue ${PROBE_SPECS.curvilinear.apertureDeg})`
  );
});

test("b) minDepthCm < defaultDepthCm < maxDepthCm en las 3 sondas", () => {
  for (const id of PROBE_IDS) {
    const spec = PROBE_SPECS[id];
    assert.ok(spec, `Falta especificación para sonda '${id}'`);
    assert.ok(spec.minDepthCm > 0, `${id}: minDepthCm debe ser > 0 (fue ${spec.minDepthCm})`);
    assert.ok(
      spec.minDepthCm < spec.defaultDepthCm,
      `${id}: minDepthCm (${spec.minDepthCm}) debe ser < defaultDepthCm (${spec.defaultDepthCm})`
    );
    assert.ok(
      spec.defaultDepthCm < spec.maxDepthCm,
      `${id}: defaultDepthCm (${spec.defaultDepthCm}) debe ser < maxDepthCm (${spec.maxDepthCm})`
    );
  }
});

test("c) Rock +30° sin gel y compress 0: el talón se levanta (footprintWidthCm/2)·sin(30°) ±0.02 cm con el ancho propio de cada sonda", () => {
  const expectedWidths = { linear: 4.2, phased: 1.7, curvilinear: 4.8 };
  const defaultLiftCm = (4.2 / 2) * Math.sin(30 * DEG2RAD);

  for (const id of PROBE_IDS) {
    const spec = PROBE_SPECS[id];
    assert.equal(
      spec.footprintWidthCm,
      expectedWidths[id],
      `${id}: footprintWidthCm esperado ${expectedWidths[id]} cm, fue ${spec.footprintWidthCm} cm`
    );

    const cp = solveTransducerOnSurface(
      plane0,
      zeroState(id, { rockDeg: 30, compressPct: 0, useGel: false }),
      spec
    );

    const expectedLiftCm = (spec.footprintWidthCm / 2) * Math.sin(30 * DEG2RAD);
    assert.ok(
      Math.abs(cp.mechanics.rockHeelLiftCm - expectedLiftCm) <= 0.02,
      `${id}: rockHeelLiftCm esperado ${expectedLiftCm.toFixed(3)} ± 0.02 cm, fue ${cp.mechanics.rockHeelLiftCm} cm`
    );

    // Confirmar que phased y curvilinear no caen en el ancho por defecto (4.2 cm)
    if (id !== "linear") {
      assert.ok(
        Math.abs(cp.mechanics.rockHeelLiftCm - defaultLiftCm) > 0.05,
        `${id}: rockHeelLiftCm (${cp.mechanics.rockHeelLiftCm}) no debe coincidir con el default de 4.2 cm (${defaultLiftCm})`
      );
    }

    // Confirmar que la huella de 9 puntos abarca exactamente el ancho propio de la sonda
    const fp = cp.coupling.footprint;
    assert.equal(fp.length, 9, `${id}: la huella debe tener 9 puntos`);
    const spanCm = len3(sub3(fp[fp.length - 1].worldPt, fp[0].worldPt));
    assert.ok(
      Math.abs(spanCm - spec.footprintWidthCm) <= 0.01,
      `${id}: ancho geométrico de huella esperado ${spec.footprintWidthCm} ± 0.01 cm, fue ${spanCm.toFixed(4)} cm`
    );
  }
});

test("d) A igual rock, la sonda más ancha pierde más contacto: contactRatio01 convexa ≤ lineal ≤ phased", () => {
  const cpCurv = solveTransducerOnSurface(
    plane0,
    zeroState("curvilinear", { rockDeg: 30, compressPct: 0, useGel: false }),
    PROBE_SPECS.curvilinear
  );
  const cpLin = solveTransducerOnSurface(
    plane0,
    zeroState("linear", { rockDeg: 30, compressPct: 0, useGel: false }),
    PROBE_SPECS.linear
  );
  const cpPhased = solveTransducerOnSurface(
    plane0,
    zeroState("phased", { rockDeg: 30, compressPct: 0, useGel: false }),
    PROBE_SPECS.phased
  );

  assert.ok(
    cpCurv.coupling.contactRatio01 <= cpLin.coupling.contactRatio01,
    `Convexa (${cpCurv.coupling.contactRatio01}) debe tener contactRatio01 ≤ lineal (${cpLin.coupling.contactRatio01})`
  );
  assert.ok(
    cpLin.coupling.contactRatio01 <= cpPhased.coupling.contactRatio01,
    `Lineal (${cpLin.coupling.contactRatio01}) debe tener contactRatio01 ≤ phased (${cpPhased.coupling.contactRatio01})`
  );
});

test("e) Documenta el valor por defecto actual del motor: sin footprintWidthCm en probeSpec usa 4.2 cm", () => {
  const defaultWidthCm = 4.2;
  const expectedLiftCm = (defaultWidthCm / 2) * Math.sin(30 * DEG2RAD);

  const cpEmptySpec = solveTransducerOnSurface(
    plane0,
    zeroState("linear", { rockDeg: 30, compressPct: 0, useGel: false }),
    {}
  );

  assert.ok(
    Math.abs(cpEmptySpec.mechanics.rockHeelLiftCm - expectedLiftCm) <= 0.02,
    `Sin footprintWidthCm el motor debe usar 4.2 cm por defecto (talón esperado ${expectedLiftCm.toFixed(3)} cm, fue ${cpEmptySpec.mechanics.rockHeelLiftCm} cm)`
  );

  const fp = cpEmptySpec.coupling.footprint;
  const spanCm = len3(sub3(fp[fp.length - 1].worldPt, fp[0].worldPt));
  assert.ok(
    Math.abs(spanCm - defaultWidthCm) <= 0.01,
    `Ancho de huella por defecto esperado ${defaultWidthCm} ± 0.01 cm, fue ${spanCm.toFixed(4)} cm`
  );
});

/**
 * F1-S07 · Superficie Nivel 7: Tórax Real con Respiración (adaptador) (Node `node:test`).
 *
 * Ejecutar: node --test "tests/*.test.mjs"
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  add3,
  sub3,
  scale3,
  len3,
  dot3,
  cross3,
} from "../superficies-base/surface-contract.mjs";
import {
  THORAX_ARC_REF_RADIUS_CM,
  RealThoraxSurfaceLevel7,
} from "../superficies-base/torax-real.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";

const thorax = new RealThoraxSurfaceLevel7();
const phasedSpec = PROBE_SPECS.phased;

test("a) Contrato BaseSurfaceField cumplido en 50 puntos del tórax (10×5)", () => {
  assert.equal(THORAX_ARC_REF_RADIUS_CM, 10.0);
  thorax.setRespirationPhase(0);
  let count = 0;

  for (let iu = 0; iu < 10; iu++) {
    const u = -9.0 + (iu / 9) * 18.0;
    for (let iv = 0; iv < 5; iv++) {
      const v = -8.0 + (iv / 4) * 16.0;
      const s = thorax.sampleAt(u, v);
      count++;
      assert.ok(s.point.every(Number.isFinite), `(${u},${v}) punto no finito`);
      assert.ok(Math.abs(len3(s.normal) - 1) < 1e-5, `(${u},${v}) |normal|=${len3(s.normal)}`);
      // Normal saliente respecto del eje torácico desplazado
      const axisPt = [
        thorax.thorax.cx + thorax.worldOffset[0],
        s.point[1],
        thorax.thorax.cz + thorax.worldOffset[2],
      ];
      const radial = sub3(s.point, axisPt);
      assert.ok(dot3(s.normal, radial) > 0, `(${u},${v}) normal no es saliente`);
      assert.ok(s.tissue && typeof s.tissue.type === "string");
      assert.ok(s.boneClearanceCm > 0, `(${u},${v}) boneClearanceCm debe ser > 0`);
    }
  }
  assert.equal(count, 50);
});

test("b) projectPoint y raycast coherentes en zonas anterior, paraesternal y apical (±0.05 cm)", () => {
  thorax.setRespirationPhase(0);
  for (const [u, v] of [[0, 0], [3.5, 1.5], [6.5, -4.5]]) {
    const base = thorax.sampleAt(u, v);
    const ptOut = add3(base.point, scale3(base.normal, 1.5));
    const pr = thorax.projectPoint(ptOut);
    assert.ok(Math.abs(pr.signedDistanceCm - 1.5) <= 0.05, `(${u},${v}) sd=${pr.signedDistanceCm}`);

    const rayOrigin = add3(base.point, scale3(base.normal, 5.0));
    const hit = thorax.raycast(rayOrigin, scale3(base.normal, -1));
    assert.ok(hit !== null, `(${u},${v}) raycast debe intersectar`);
    assert.ok(Math.abs(hit.t - 5.0) <= 0.05, `(${u},${v}) t=${hit.t}`);
  }
});

test("c) Ciclo respiratorio completo: expansión > 0.3 cm en inspiración y retorno exacto", () => {
  thorax.setRespirationPhase(0);
  const p0 = thorax.sampleAt(2.5, -2.0).point;

  thorax.setRespirationPhase(0.5); // pico inspiratorio
  const pPeak = thorax.sampleAt(2.5, -2.0).point;
  const dispPeak = len3(sub3(pPeak, p0));
  assert.ok(dispPeak > 0.3, `Expansión inspiratoria debe ser > 0.3 cm (fue ${dispPeak.toFixed(3)} cm)`);

  thorax.setRespirationPhase(1.0); // retorno exacto al punto de partida
  const pEnd = thorax.sampleAt(2.5, -2.0).point;
  const residual = Math.hypot(pEnd[0] - p0[0], pEnd[1] - p0[1], pEnd[2] - p0[2]);
  assert.ok(residual < 1e-6, `Residuo tras ciclo completo=${residual}`);
});

test("d) Transductor sobre el tórax no queda flotando ni penetra durante el ciclo respiratorio", () => {
  for (const phase of [0, 0.25, 0.5, 0.75, 1.0]) {
    thorax.setRespirationPhase(phase);
    const cp = solveTransducerOnSurface(
      thorax,
      createTransducerState({ probeType: "phased", slideU: 3.0, slideV: -1.5, compressPct: 20 }),
      phasedSpec
    );
    const { beamDir: b, markDir: m, planeNormal: n } = cp.pose;
    assert.ok(Math.abs(len3(b) - 1) < 1e-6);
    assert.ok(Math.abs(dot3(cross3(b, m), n) - 1) < 1e-6);

    const proj = thorax.projectPoint(cp.pose.origin);
    const maxAllowed = Math.max(0.05, cp.mechanics.maxAllowedIndentCm + 0.05);
    assert.ok(
      Math.abs(proj.signedDistanceCm) <= maxAllowed,
      `phase=${phase}: |sd|=${Math.abs(proj.signedDistanceCm).toFixed(4)} > ${maxAllowed.toFixed(3)}`
    );
  }
});

test("e) Diferenciación ósea vs blanda: esternón bloquea y subcostal permite mayor compresión", () => {
  thorax.setRespirationPhase(0);
  const stern = thorax.sampleAt(0, 2.0);
  const subc = thorax.sampleAt(0, -8.0);
  assert.equal(stern.tissue.boneBlocked, true, "Esternón (u=0, v=2) debe tener boneBlocked=true");
  assert.equal(subc.tissue.boneBlocked, false, "Subcostal (u=0, v=-8) debe tener boneBlocked=false");

  const cpStern = solveTransducerOnSurface(
    thorax,
    createTransducerState({ probeType: "phased", slideU: 0, slideV: 2.0, compressPct: 100 }),
    phasedSpec
  );
  const cpSubc = solveTransducerOnSurface(
    thorax,
    createTransducerState({ probeType: "phased", slideU: 0, slideV: -8.0, compressPct: 100 }),
    phasedSpec
  );
  assert.ok(
    cpSubc.mechanics.effectiveIndentCm > cpStern.mechanics.effectiveIndentCm,
    `Subcostal (${cpSubc.mechanics.effectiveIndentCm}) debe hundirse más que esternón (${cpStern.mechanics.effectiveIndentCm})`
  );
});

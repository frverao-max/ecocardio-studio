/**
 * F1-S06 · Superficie Nivel 6: Costillas y Espacios Intercostales (Node `node:test`).
 *
 * Ejecutar: node --test "tests/*.test.mjs"
 */

import test from "node:test";
import assert from "node:assert/strict";
import { len3, dot3, cross3 } from "../superficies-base/surface-contract.mjs";
import {
  RIB_WIDTH_CM,
  INTERCOSTAL_WIDTH_CM,
  RIB_PITCH_CM,
  RibsPlaneSurfaceLevel6,
} from "../superficies-base/costillas.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";

const ribs = new RibsPlaneSurfaceLevel6();

test("a) Contrato BaseSurfaceField (sampleAt, normal unitaria, projectPoint, raycast ±0.01 cm)", () => {
  assert.equal(RIB_WIDTH_CM, 1.45);
  assert.equal(INTERCOSTAL_WIDTH_CM, 1.85);
  assert.equal(RIB_PITCH_CM, 3.30);

  for (const [u, v] of [[0, 0], [1.65, 2.0], [-1.65, -2.0], [4.95, 0], [-6.6, 3.0]]) {
    const s = ribs.sampleAt(u, v);
    assert.deepEqual(s.normal, [0, 0, 1]);
    assert.equal(s.point[2], 0);
    const p = ribs.projectPoint([u, v, 2.5]);
    assert.ok(Math.abs(p.signedDistanceCm - 2.5) <= 0.01);
    const hit = ribs.raycast([u, v, 5.0], [0, 0, -1]);
    assert.ok(hit !== null && Math.abs(hit.t - 5.0) <= 0.01);
  }
  assert.equal(ribs.raycast([0, 0, 5.0], [1, 0, 0]), null);
});

test("b) Clasificación periódica: costillas (boneBlocked=true) y EIC (boneBlocked=false)", () => {
  for (const ribU of [-4.95, -1.65, 1.65, 4.95]) {
    const s = ribs.sampleAt(ribU, 0);
    assert.equal(s.tissue.type, "rib");
    assert.equal(s.tissue.boneBlocked, true);
    assert.ok(s.tissue.boneCoverage >= 0.9, `u=${ribU}: boneCoverage=${s.tissue.boneCoverage}`);
  }
  for (const icsU of [-6.6, -3.3, 0, 3.3, 6.6]) {
    const s = ribs.sampleAt(icsU, 0);
    assert.equal(s.tissue.type, "intercostal");
    assert.equal(s.tissue.boneBlocked, false);
    assert.equal(s.tissue.boneCoverage, 0, `u=${icsU}: boneCoverage debe ser 0`);
  }
});

test("c) Compresión: sobre costilla no se hunde (≤0.14 cm); en espacio intercostal sí (≥0.70 cm)", () => {
  const onRib = solveTransducerOnSurface(
    ribs,
    createTransducerState({ probeType: "phased", slideU: 1.65, compressPct: 100 }),
    PROBE_SPECS.phased
  );
  const inIcs = solveTransducerOnSurface(
    ribs,
    createTransducerState({ probeType: "phased", slideU: 0, compressPct: 100 }),
    PROBE_SPECS.phased
  );

  assert.ok(
    onRib.mechanics.effectiveIndentCm <= 0.14 + 1e-6,
    `Sobre costilla: indent=${onRib.mechanics.effectiveIndentCm} cm > 0.14`
  );
  assert.ok(
    inIcs.mechanics.effectiveIndentCm >= 0.70,
    `En EIC: indent=${inIcs.mechanics.effectiveIndentCm} cm < 0.70`
  );
});

test("d) Sonda sectorial (phased 1.7 cm) cabe limpia entre costillas", () => {
  const cp = solveTransducerOnSurface(
    ribs,
    createTransducerState({ probeType: "phased", slideU: 0, compressPct: 0 }),
    PROBE_SPECS.phased
  );
  assert.equal(cp.coupling.boneShadowPct, 0);
  assert.equal(cp.coupling.contactRatio01, 1.0);
});

test("e) Sonda lineal ancha (4.2 cm) centrada en EIC queda parcialmente bloqueada por costillas", () => {
  const cp = solveTransducerOnSurface(
    ribs,
    createTransducerState({ probeType: "linear", slideU: 0, compressPct: 0 }),
    PROBE_SPECS.linear
  );
  assert.ok(
    cp.coupling.boneShadowPct > 0 && cp.coupling.boneShadowPct < 100,
    `boneShadowPct debe ser parcial (0 < x < 100), fue ${cp.coupling.boneShadowPct}%`
  );
  assert.ok(cp.coupling.contactRatio01 < 1.0, `contactRatio01=${cp.coupling.contactRatio01}`);
});

test("f) Slide cruzando varias costillas y EIC (-5 a +5 cm) sin flotar ni penetrar", () => {
  for (let i = 0; i <= 20; i++) {
    const u = -5.0 + (i / 20) * 10.0;
    const cp = solveTransducerOnSurface(
      ribs,
      createTransducerState({ probeType: "linear", slideU: u, compressPct: 40 }),
      PROBE_SPECS.linear
    );
    const { beamDir: b, markDir: m, planeNormal: n } = cp.pose;
    assert.ok(Math.abs(len3(b) - 1) < 1e-6);
    assert.ok(Math.abs(dot3(cross3(b, m), n) - 1) < 1e-6);
    const proj = ribs.projectPoint(cp.pose.origin);
    const maxAllowed = Math.max(0.03, cp.mechanics.maxAllowedIndentCm + 0.03);
    assert.ok(Math.abs(proj.signedDistanceCm) <= maxAllowed, `u=${u}: |sd|=${Math.abs(proj.signedDistanceCm)}`);
  }
});

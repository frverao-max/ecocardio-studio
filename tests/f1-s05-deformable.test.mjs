/**
 * F1-S05 · Superficie Nivel 5: Piel Deformable (Node `node:test`).
 *
 * Ejecutar: node --test "tests/*.test.mjs"
 */

import test from "node:test";
import assert from "node:assert/strict";
import { add3, scale3, len3, dot3, cross3 } from "../superficies-base/surface-contract.mjs";
import {
  DEFORMABLE_DEFAULTS,
  DeformableSkinSurfaceLevel5,
} from "../superficies-base/deformable.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";

const linearSpec = PROBE_SPECS.linear;

test("a) Hundimiento máximo bajo el centro, decrece con distancia y depende de stiffness01", () => {
  const soft = new DeformableSkinSurfaceLevel5({ stiffness01: 0.20 });
  const stiff = new DeformableSkinSurfaceLevel5({ stiffness01: 0.80 });
  soft.setIndentation({ centerU: 1.0, centerV: -0.5, compressPct: 80 });
  stiff.setIndentation({ centerU: 1.0, centerV: -0.5, compressPct: 80 });

  const d0 = soft.getDeformationCmAt(1.0, -0.5);
  const d1 = soft.getDeformationCmAt(2.0, -0.5);
  const d2 = soft.getDeformationCmAt(3.0, -0.5);

  assert.ok(d0 > 0, `Hundimiento central debe ser > 0 (fue ${d0})`);
  assert.ok(d0 > d1 && d1 > d2, `Debe decrecer estrictamente: ${d0} > ${d1} > ${d2}`);
  assert.ok(
    stiff.getDeformationCmAt(1.0, -0.5) < d0,
    "Mayor rigidez (stiffness01=0.8) debe hundirse menos que piel blanda (0.2)"
  );
});

test("b) Deformación exactamente 0 a más de 3 cm de distancia (soporte compacto)", () => {
  const s = new DeformableSkinSurfaceLevel5();
  assert.equal(DEFORMABLE_DEFAULTS.influenceRadiusCm, 3.0);
  s.setIndentation({ centerU: 0, centerV: 0, compressPct: 100 });

  for (const [u, v] of [[3.01, 0], [3.5, 0], [0, -4.0], [3.0, 3.0], [-5.0, 2.0]]) {
    assert.equal(s.getDeformationCmAt(u, v), 0, `(${u},${v}) debe tener deformación 0`);
    assert.equal(s.sampleAt(u, v).point[2], 0, `(${u},${v}) z debe ser 0`);
  }
});

test("c) Vuelve exactamente a z = 0 y normal [0,0,1] al liberar la compresión", () => {
  const s = new DeformableSkinSurfaceLevel5();
  s.setIndentation({ centerU: 0.5, centerV: 0.5, compressPct: 100 });
  assert.ok(s.sampleAt(0.5, 0.5).point[2] < -0.3);

  s.releaseIndentation();
  for (const [u, v] of [[0, 0], [0.5, 0.5], [1.5, -1.0], [4.0, 4.0]]) {
    const smp = s.sampleAt(u, v);
    assert.equal(smp.point[2], 0);
    assert.deepEqual(smp.normal, [0, 0, 1]);
  }
});

test("d) Nunca supera el tope óseo cortical (boneClearanceCm - periosteumGuardCm)", () => {
  const shallow = new DeformableSkinSurfaceLevel5({
    stiffness01: 0.0,
    maxCompressCm: 2.0,
    boneClearanceCm: 0.45,
    periosteumGuardCm: 0.14,
  });
  const depth = shallow.setIndentation({ centerU: 0, centerV: 0, compressPct: 100 });
  const boneCap = 0.45 - 0.14;
  assert.ok(depth > 0);
  assert.ok(depth <= boneCap + 1e-9, `depth=${depth} superó tope óseo ${boneCap}`);
  assert.ok(shallow.sampleAt(0, 0).point[2] >= -boneCap - 1e-9);
});

test("e) Contrato sampleAt, projectPoint y raycast exactos (±0.01 cm) en reposo y deformado", () => {
  const s = new DeformableSkinSurfaceLevel5();
  for (const compressPct of [0, 90]) {
    s.setIndentation({ centerU: 0.5, centerV: -0.5, compressPct });
    for (const [u, v] of [[0.5, -0.5], [1.5, -0.5], [0.5, 1.0], [4.5, 2.0]]) {
      const base = s.sampleAt(u, v);
      assert.ok(Math.abs(len3(base.normal) - 1) < 1e-6);
      assert.ok(base.normal[2] > 0);

      for (const h of [0.0, 1.5, -0.6]) {
        const pt = add3(base.point, scale3(base.normal, h));
        const proj = s.projectPoint(pt);
        assert.ok(
          Math.abs(proj.signedDistanceCm - h) <= 0.01,
          `compress=${compressPct}% (${u},${v}) h=${h}: sd=${proj.signedDistanceCm.toFixed(4)}`
        );
      }

      const rayOrigin = add3(base.point, scale3(base.normal, 4.0));
      const hit = s.raycast(rayOrigin, scale3(base.normal, -1));
      assert.ok(hit !== null);
      assert.ok(Math.abs(hit.t - 4.0) <= 0.01, `t=${hit.t}`);
    }
  }
});

test("f) Transductor funciona limpio sobre la piel deformable (reposo, compresión y slide)", () => {
  const s = new DeformableSkinSurfaceLevel5();
  for (const [slideU, compressPct] of [[0, 0], [0, 80], [3.5, 60]]) {
    const cp = solveTransducerOnSurface(
      s,
      createTransducerState({ probeType: "linear", slideU, compressPct }),
      linearSpec
    );
    const { beamDir: b, markDir: m, planeNormal: n } = cp.pose;
    assert.ok(Math.abs(len3(b) - 1) < 1e-6);
    assert.ok(Math.abs(len3(m) - 1) < 1e-6);
    assert.ok(Math.abs(len3(n) - 1) < 1e-6);
    assert.ok(Math.abs(dot3(cross3(b, m), n) - 1) < 1e-6);
    assert.ok(cp.coupling.contactRatio01 >= 0 && cp.coupling.contactRatio01 <= 1);
    if (compressPct === 0) {
      assert.equal(cp.mechanics.effectiveIndentCm, 0);
      assert.equal(cp.coupling.contactRatio01, 1);
    } else {
      assert.ok(cp.mechanics.effectiveIndentCm > 0);
    }
  }
});

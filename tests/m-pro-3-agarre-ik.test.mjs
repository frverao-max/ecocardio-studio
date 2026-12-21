import test from "node:test";
import assert from "node:assert/strict";
import { buildProbeModel } from "../transductor/transductor-model.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";
import { probeHousingSignedDistance } from "../objetos/mano-biomecanica/agarre-transductor-ik.mjs";
import { solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { createTransducerState, solveTransducerOnSurface } from "../objetos/transductor/cinematica-se3.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import { InclinedPlaneSurfaceLevel1 } from "../superficies-base/plano-inclinado.mjs";
import { DomeSurfaceLevel4 } from "../superficies-base/cupula.mjs";
import { SEGMENT_LENGTHS_CM } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";

const len3 = (b) => Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1], b.b[2] - b.a[2]);

test("M-PRO-3 a) SDF de carcasa coincide con los vértices 3D reales de las 3 sondas (error medio < 0.08 cm)", () => {
  for (const type of ["linear", "phased", "curvilinear"]) {
    const body = buildProbeModel(type).body;
    const pos = body.positions;
    let sumErr = 0;
    let count = 0;
    for (let i = 0; i < pos.length; i += 3) {
      const z = pos[i + 2];
      if (z < -7.2 || z > -0.45) continue;
      const sd = probeHousingSignedDistance(type, [pos[i], pos[i + 1], z]);
      sumErr += Math.abs(sd);
      count++;
    }
    const meanErr = sumErr / Math.max(1, count);
    assert.ok(meanErr < 0.08, `${type}: error medio SDF=${meanErr.toFixed(4)} cm`);
  }
});

test("M-PRO-3 b) 3 agarres × 3 sondas: pulgar/índice/medio no penetran carcasa y mantienen falanges rígidas", () => {
  const plane0 = new FlatPlaneSurfaceLevel0();
  for (const type of ["linear", "phased", "curvilinear"]) {
    const cp = solveTransducerOnSurface(plane0, createTransducerState({ probeType: type }), PROBE_SPECS[type]);
    for (const gripId of ["palmar", "pencil", "pinch"]) {
      const res = solveHandCoupledToTransducer(cp, gripId, plane0, { probeType: type });
      assert.equal(res.gripContacts.length, 5);
      for (const fk of ["thumb", "index", "middle"]) {
        const c = res.gripContacts.find((x) => x.fingerId === fk);
        assert.ok(c.housingSignedDistCm >= -0.08, `${type}/${gripId}/${fk} penetra carcasa: ${c.housingSignedDistCm}`);
      }
      // Verificar rigidez de falanges
      for (const [fk, f] of Object.entries(res.fingers)) {
        const seg = SEGMENT_LENGTHS_CM.fingers[fk];
        assert.ok(Math.abs(len3(f.bones[0]) - seg.metacarpal) < 1e-3);
        assert.ok(Math.abs(len3(f.bones[1]) - seg.proximal) < 1e-3);
      }
    }
  }
});

test("M-PRO-3 c) Agarre lápiz logra contacto cercano en carcasa y anclaje cutáneo sin penetración en 3 superficies", () => {
  const surfaces = [
    new FlatPlaneSurfaceLevel0(),
    new InclinedPlaneSurfaceLevel1({ angleDeg: 20 }),
    new DomeSurfaceLevel4(),
  ];
  for (const sf of surfaces) {
    const cp = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear" }), PROBE_SPECS.linear);
    const res = solveHandCoupledToTransducer(cp, "pencil", sf, { probeType: "linear" });
    const activeProbe = res.gripContacts.filter((c) => c.role === "probe" && c.touching);
    assert.ok(activeProbe.length >= 2, `${sf.id}: insuficientes dedos tocando carcasa (${activeProbe.length})`);
    for (const c of res.gripContacts) {
      if (c.role === "skin_anchor") {
        assert.ok(c.skinSignedDistCm >= 0.25, `${sf.id}/${c.fingerId} penetra piel: ${c.skinSignedDistCm}`);
      }
    }
  }
});

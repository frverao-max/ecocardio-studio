import test from "node:test";
import assert from "node:assert/strict";
import {
  OPERATOR_BONE_PROFILES,
  CARPAL_BONES_LOCAL,
  getSegmentLengths,
  createNeutralHandJoints,
} from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { solveIsolatedArmHandFK } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";

test("M-PRO-1 a) Perfil antropométrico 'mujer' (Mall 2001, PMID 11230943) y conservación de 'promedio'", () => {
  assert.ok(OPERATOR_BONE_PROFILES.mujer, "Debe existir perfil mujer");
  const m = getSegmentLengths("mujer");
  assert.equal(m.humerus, 30.7);
  assert.equal(m.ulna, 23.8);
  assert.equal(m.radius, 22.0);
  const p = getSegmentLengths();
  assert.equal(p.humerus, 29.5);
  assert.equal(p.ulna, 25.5);
  assert.equal(p.radius, 24.4);
  const h = getSegmentLengths("hombre");
  assert.equal(h.humerus, 32.21);
});

test("M-PRO-1 b) Carpo modelado con los 8 huesos anatómicos en 2 filas (proximal y distal)", () => {
  assert.equal(CARPAL_BONES_LOCAL.length, 8);
  const prox = CARPAL_BONES_LOCAL.filter((b) => b.row === "proximal");
  const dist = CARPAL_BONES_LOCAL.filter((b) => b.row === "distal");
  assert.equal(prox.length, 4);
  assert.equal(dist.length, 4);
  for (const id of ["scaphoid", "lunate", "triquetrum", "pisiform", "trapezium", "trapezoid", "capitate", "hamate"]) {
    assert.ok(CARPAL_BONES_LOCAL.some((b) => b.id === id), `Falta hueso carpiano ${id}`);
  }
});

test("M-PRO-1 c) Mallas orgánicas incluyen uñas dorsales y respetan presupuestos F2", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints(), { operatorProfile: "mujer" });
  const limits = { skeleton: 5200, organic: 4200, hybrid: 8500 };
  for (const mode of ["skeleton", "organic", "hybrid"]) {
    const items = buildHandBiomechanicsDrawItems(fk, { visualMode: mode, showArm: true, theme: "atlas" });
    const tris = items.reduce((acc, it) => acc + it.mesh.indices.length / 3, 0);
    assert.ok(tris <= limits[mode], `${mode}: ${tris} > ${limits[mode]}`);
    if (mode !== "skeleton") {
      assert.ok(items.some((x) => x.id === "hand_organic_nails"), `${mode}: faltan uñas dorsales`);
    }
  }
});

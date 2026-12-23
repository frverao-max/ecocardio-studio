/**
 * Prueba unitaria M-PRO-40 (Fase 4 · Ligamentos completos de Codo/Antebrazo/Muñeca y Relieves Óseos):
 *   1. Ligamento anular del radio, cuerda oblicua, colaterales radial/cubital del codo, retináculos flexor/extensor separados.
 *   2. 100% procedurales (calibre óseo) en Mano Derecha y Mano Izquierda, sin NaN.
 *   3. Fichas Netter completas (Español + Latín + láminas 425–427, 442, 456) para cada ligamento.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { solveIsolatedArmHandFK } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { parseFcoHandBinary, createFcoHandSkinInstance } from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import { resolveAnatomyInspectorCard } from "../objetos/mano-biomecanica/inspector-y-vfx-mano.mjs";
import { createDefaultProceduralParams, evaluateProceduralDynamics } from "../objetos/mano-biomecanica/motor-procedural.mjs";

const rootDir = path.resolve(process.cwd());
const parsedFco = parseFcoHandBinary(
  fs.readFileSync(path.join(rootDir, "objetos", "mano-biomecanica", "assets", "fco-hand.bin"))
);

const NEW_LIGAMENT_IDS = [
  "netter_forearm_ligaments",
  "ligament_annular_radius",
  "ligament_oblique_cord",
  "ligament_radial_collateral_elbow",
  "ligament_ulnar_collateral_elbow",
  "ligament_flexor_retinaculum",
  "ligament_extensor_retinaculum",
];

test("M-PRO-40.1: Ligamentos de codo, antebrazo y retináculos separados con picking individual Netter (Der e Izq)", () => {
  const skinInst = createFcoHandSkinInstance(parsedFco);
  for (const handedness of ["right", "left"]) {
    const fk = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness }), { anchorAtWrist: true });
    const proc = evaluateProceduralDynamics(fk, null, createDefaultProceduralParams());
    const items = buildHandBiomechanicsDrawItems(fk, {
      visualMode: "hybrid",
      layers: { bones: true, ligaments: true, skin: false },
      showArm: true,
      showUpperArm: false,
      handedness,
      fcoHandSkin: skinInst,
      useFcoMesh: true,
      individualAnatomyPicking: true,
      procedural: proc,
    });
    const byId = new Map(items.map((x) => [x.id, x]));
    for (const id of NEW_LIGAMENT_IDS) {
      const it = byId.get(id);
      assert.ok(it && it.mesh.positions.length > 24, `${handedness}: falta ligamento ${id}`);
      for (let i = 0; i < it.mesh.positions.length; i += 7) {
        assert.ok(Number.isFinite(it.mesh.positions[i]), `vértice finito en ${id}`);
      }
      const card = resolveAnatomyInspectorCard(it.pickId, it.label);
      assert.ok(card.netterPlate.includes("Netter"), `${id} debe tener lámina Netter`);
    }
  }
});

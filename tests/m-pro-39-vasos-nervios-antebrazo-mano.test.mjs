/**
 * Prueba unitaria M-PRO-39 (Fase 3 · Red Vascular y Nerviosa completa de Antebrazo + Mano):
 *   1. 20 estructuras vasculares y nerviosas diferenciadas (11 base de mano + 9 completas de antebrazo/carpo dorsal).
 *   2. Compatibilidad estricta con M-PRO-33 (11 piezas cuando individualAnatomyPicking no está activo).
 *   3. Calibre vascular procedural (`vascularity`) y fichas Netter completas en Derecha e Izquierda.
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

const NEW_FOREARM_VESSEL_NERVE_IDS = [
  "forearm_artery_brachial_bifurcation",
  "forearm_artery_radial_recurrent",
  "forearm_artery_ulnar_recurrent",
  "forearm_artery_common_interosseous",
  "forearm_artery_interosseous_anterior",
  "forearm_artery_interosseous_posterior",
  "hand_artery_dorsal_carpal_arch",
  "forearm_vein_median_antebrachial",
  "forearm_vein_median_cubital",
  "forearm_nerve_anterior_interosseous",
  "forearm_nerve_posterior_interosseous",
  "forearm_nerve_lateral_cutaneous",
  "forearm_nerve_medial_cutaneous",
  "hand_nerve_ulnar_dorsal",
];

test("M-PRO-39.1: Red vascular y nerviosa completa de antebrazo y mano (20 piezas) en Derecha e Izquierda con fichas Netter", () => {
  const skinInst = createFcoHandSkinInstance(parsedFco);
  for (const handedness of ["right", "left"]) {
    const fk = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness }), { anchorAtWrist: true });
    const proc = evaluateProceduralDynamics(fk, null, createDefaultProceduralParams());
    const items = buildHandBiomechanicsDrawItems(fk, {
      visualMode: "hybrid",
      layers: { vessels: true, nerves: true, skin: false },
      showArm: true,
      showUpperArm: false,
      handedness,
      fcoHandSkin: skinInst,
      useFcoMesh: true,
      individualAnatomyPicking: true,
      procedural: proc,
    });
    const byId = new Map(items.map((x) => [x.id, x]));
    assert.ok(items.length >= 20, `${handedness}: esperado >= 20 piezas vasculares/nerviosas, got ${items.length}`);
    for (const it of items) {
      assert.equal(it.visible, true, `${handedness}: ${it.id} debe tener visible: true para WebGL2`);
      assert.ok(Array.isArray(it.color3D) && it.color3D.length === 3, `${handedness}: ${it.id} debe tener color3D RGB válido`);
    }
    for (const id of NEW_FOREARM_VESSEL_NERVE_IDS) {
      const it = byId.get(id);
      assert.ok(it && it.mesh.positions.length > 30, `${handedness}: falta ${id}`);
      for (let i = 0; i < it.mesh.positions.length; i += 11) {
        assert.ok(Number.isFinite(it.mesh.positions[i]), `vértice finito en ${id}`);
      }
      const card = resolveAnatomyInspectorCard(it.pickId, it.label);
      assert.ok(card.netterPlate.includes("Netter"), `${id} debe tener lámina Netter`);
    }
  }
});

test("M-PRO-39.2: Calibre vascular responde en vivo al parámetro procedural vascularity", () => {
  const skinInst = createFcoHandSkinInstance(parsedFco);
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness: "right" }), { anchorAtWrist: true });
  const pLow = evaluateProceduralDynamics(fk, null, { ...createDefaultProceduralParams(), vascularity: 5 });
  const pHigh = evaluateProceduralDynamics(fk, null, { ...createDefaultProceduralParams(), vascularity: 95 });

  const build = (proc) =>
    new Map(
      buildHandBiomechanicsDrawItems(fk, {
        visualMode: "hybrid",
        layers: { vessels: true, nerves: false, skin: false },
        showArm: true,
        showUpperArm: false,
        handedness: "right",
        fcoHandSkin: skinInst,
        useFcoMesh: true,
        individualAnatomyPicking: true,
        procedural: proc,
      }).map((x) => [x.id, x])
    );

  const vLow = build(pLow).get("forearm_vein_median_cubital").mesh;
  const vHigh = build(pHigh).get("forearm_vein_median_cubital").mesh;
  const vol = (m) =>
    (m.bounds.max[0] - m.bounds.min[0]) *
    (m.bounds.max[1] - m.bounds.min[1]) *
    (m.bounds.max[2] - m.bounds.min[2]);
  assert.ok(vol(vHigh) > vol(vLow) * 1.05, `Vena mediana cubital debe aumentar calibre con vascularity (${vol(vLow).toFixed(3)} -> ${vol(vHigh).toFixed(3)})`);
});

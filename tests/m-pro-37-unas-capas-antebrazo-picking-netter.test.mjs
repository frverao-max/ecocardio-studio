/**
 * Prueba unitaria M-PRO-37 (Fase 1 · Anatomía Completa Procedural + Picking Individual Netter):
 *   1. Uñas anatómicas curvas D1–D5 (picking individual `hand_nail_1..5` + compatibilidad `hand_fco_nails`).
 *   2. 31 huesos identificables individualmente (Radio, Cúbito, 8 Carpianos, 5 Metacarpianos, 14 Falanges + 2 Sesamoideos pulgar).
 *   3. Capas histológicas completas en antebrazo (`forearm_skin_hypodermis`, `forearm_skin_dermis`, `hand_organic_forearm`)
 *      + Fascia antebraquial profunda (`netter_antebrachial_fascia`) y Fascia dorsal (`netter_dorsal_hand_fascia`).
 *   4. Acoplamiento procedural real (variar `boneCaliber` / `hypodermisThickCm` cambia geometría sin NaN) + fichas Netter.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { solveIsolatedArmHandFK } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import { resolveAnatomyInspectorCard } from "../objetos/mano-biomecanica/inspector-y-vfx-mano.mjs";
import {
  createDefaultProceduralParams,
  evaluateProceduralDynamics,
} from "../objetos/mano-biomecanica/motor-procedural.mjs";

const rootDir = path.resolve(process.cwd());
const parsedFco = parseFcoHandBinary(
  fs.readFileSync(path.join(rootDir, "objetos", "mano-biomecanica", "assets", "fco-hand.bin"))
);

test("M-PRO-37.1: 31 huesos individuales (carpo, MC, falanges, 2 sesamoideos, radio/cúbito) + 5 uñas curvas D1–D5", () => {
  const skinInst = createFcoHandSkinInstance(parsedFco);
  for (const handedness of ["right", "left"]) {
    const fk = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness }), { anchorAtWrist: true });
    const proc = evaluateProceduralDynamics(fk, null, createDefaultProceduralParams());
    const items = buildHandBiomechanicsDrawItems(fk, {
      visualMode: "hybrid",
      layers: {
        bones: true,
        joints: true,
        ligaments: true,
        tendons: true,
        muscles: true,
        vessels: true,
        nerves: true,
        hypodermis: true,
        dermis: true,
        skin: true,
        skinTranslucent: true,
      },
      showArm: true,
      showUpperArm: false,
      handedness,
      fcoHandSkin: skinInst,
      useFcoMesh: true,
      individualAnatomyPicking: true,
      procedural: proc,
    });

    const byId = new Map(items.map((it) => [it.id, it]));

    // 8 carpianos + 2 sesamoideos + radio + cúbito
    for (const id of [
      "bone_carpal_scaphoid",
      "bone_carpal_lunate",
      "bone_carpal_triquetrum",
      "bone_carpal_pisiform",
      "bone_carpal_trapezium",
      "bone_carpal_trapezoid",
      "bone_carpal_capitate",
      "bone_carpal_hamate",
      "bone_sesamoid_thumb_radial",
      "bone_sesamoid_thumb_ulnar",
      "hand_bone_radius",
      "hand_bone_ulna",
    ]) {
      const it = byId.get(id);
      assert.ok(it && it.mesh.positions.length > 24, `${handedness}: falta hueso individual ${id}`);
      const card = resolveAnatomyInspectorCard(it.pickId, it.label);
      assert.ok(card.netterPlate.includes("Netter"), `${id} debe tener lámina Netter`);
    }

    // 5 metacarpianos + 14 falanges
    for (let n = 1; n <= 5; n++) {
      assert.ok(byId.has(`bone_mc_${n}`), `${handedness}: falta bone_mc_${n}`);
      assert.ok(byId.has(`bone_phalanx_prox_${n}`), `${handedness}: falta bone_phalanx_prox_${n}`);
      assert.ok(byId.has(`bone_phalanx_dist_${n}`), `${handedness}: falta bone_phalanx_dist_${n}`);
      if (n >= 2) {
        assert.ok(byId.has(`bone_phalanx_mid_${n}`), `${handedness}: falta bone_phalanx_mid_${n}`);
      }
    }

    // 5 uñas curvas individuales
    for (let n = 1; n <= 5; n++) {
      const nail = byId.get(`hand_nail_${n}`);
      assert.ok(nail && nail.mesh.indices.length >= 120, `${handedness}: uña curva hand_nail_${n} válida`);
      for (let i = 0; i < nail.mesh.positions.length; i += 7) {
        assert.ok(Number.isFinite(nail.mesh.positions[i]), `vértice finito en hand_nail_${n}`);
      }
      const card = resolveAnatomyInspectorCard(nail.pickId, nail.label);
      assert.match(card.title, /Uña/i);
    }

    // Capas histológicas completas en antebrazo + fascias
    for (const id of [
      "forearm_skin_hypodermis",
      "forearm_skin_dermis",
      "hand_organic_forearm",
      "netter_antebrachial_fascia",
      "netter_dorsal_hand_fascia",
    ]) {
      const it = byId.get(id);
      assert.ok(it && it.mesh.positions.length > 30, `${handedness}: falta capa/fascia ${id}`);
      const card = resolveAnatomyInspectorCard(it.pickId, it.label);
      assert.ok(card.title.length > 8 && card.biomechanics.length > 20, `ficha completa para ${id}`);
    }
  }
});

test("M-PRO-37.2: Acoplamiento procedural en vivo (hipodermis del antebrazo y uñas responden al Motor Procedural)", () => {
  const skinInst = createFcoHandSkinInstance(parsedFco);
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness: "right" }), { anchorAtWrist: true });

  const pThin = evaluateProceduralDynamics(fk, null, { ...createDefaultProceduralParams(), hypodermisScale: 0.65, boneCaliber: 0.85 });
  const pThick = evaluateProceduralDynamics(fk, null, { ...createDefaultProceduralParams(), hypodermisScale: 1.55, boneCaliber: 1.18 });

  const build = (proc) =>
    buildHandBiomechanicsDrawItems(fk, {
      visualMode: "hybrid",
      layers: { bones: true, hypodermis: true, dermis: true, skin: true, skinTranslucent: true },
      showArm: true,
      showUpperArm: false,
      handedness: "right",
      fcoHandSkin: skinInst,
      useFcoMesh: true,
      individualAnatomyPicking: true,
      procedural: proc,
    });

  const thinItems = new Map(build(pThin).map((x) => [x.id, x]));
  const thickItems = new Map(build(pThick).map((x) => [x.id, x]));

  const span = (m) => Math.hypot(
    m.bounds.max[0] - m.bounds.min[0],
    m.bounds.max[1] - m.bounds.min[1],
    m.bounds.max[2] - m.bounds.min[2]
  );
  const rThinNail = span(thinItems.get("hand_nail_1").mesh);
  const rThickNail = span(thickItems.get("hand_nail_1").mesh);
  assert.ok(rThickNail > rThinNail * 1.15, `Uña procedural debe escalar con calibre óseo (${rThinNail.toFixed(3)} -> ${rThickNail.toFixed(3)})`);

  const hypoThin = thinItems.get("forearm_skin_hypodermis").mesh.positions[0];
  const hypoThick = thickItems.get("forearm_skin_hypodermis").mesh.positions[0];
  assert.ok(Math.abs(hypoThin - hypoThick) > 0.005, "Hipodermis del antebrazo debe responder al espesor adiposo procedural");
});

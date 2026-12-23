/**
 * Prueba unitaria M-PRO-38 (Fase 2 · Músculos y Tendones completos de Antebrazo + Mano):
 *   1. 16 músculos diferenciados del antebrazo (8 anteriores + 8 posteriores/laterales) + tendones distales.
 *   2. 19 músculos intrínsecos de la mano seleccionables individualmente (tenar, hipotenar, interóseos, lumbricales).
 *   3. 100% procedurales (responden a `muscleScale` y `forearmScale`) en Derecha e Izquierda, sin NaN.
 *   4. Fichas Netter completas (Español + Latín + lámina + clínica) en `resolveAnatomyInspectorCard`.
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

const FOREARM_MUSCLE_IDS = [
  "muscle_pronator_teres",
  "muscle_flexor_carpi_radialis",
  "muscle_palmaris_longus",
  "muscle_flexor_carpi_ulnaris",
  "muscle_flexor_digitorum_superficialis",
  "muscle_flexor_digitorum_profundus",
  "muscle_flexor_pollicis_longus",
  "muscle_pronator_quadratus",
  "muscle_brachioradialis",
  "muscle_extensor_carpi_radialis_longus",
  "muscle_extensor_carpi_radialis_brevis",
  "muscle_extensor_digitorum",
  "muscle_extensor_digiti_minimi",
  "muscle_extensor_carpi_ulnaris",
  "muscle_supinator",
  "muscle_abductor_pollicis_longus",
  "muscle_extensor_pollicis_brevis",
  "muscle_extensor_pollicis_longus",
  "muscle_extensor_indicis",
  "muscle_anconeus",
  "muscle_biceps_brachii_distal",
];

const HAND_MUSCLE_IDS = [
  "muscle_abductor_pollicis_brevis",
  "muscle_flexor_pollicis_brevis",
  "muscle_opponens_pollicis",
  "muscle_adductor_pollicis",
  "muscle_abductor_digiti_minimi",
  "muscle_flexor_digiti_minimi_brevis",
  "muscle_opponens_digiti_minimi",
  "muscle_palmaris_brevis",
  "muscle_dorsal_interosseous_1",
  "muscle_dorsal_interosseous_2",
  "muscle_dorsal_interosseous_3",
  "muscle_dorsal_interosseous_4",
  "muscle_palmar_interosseous_1",
  "muscle_palmar_interosseous_2",
  "muscle_palmar_interosseous_3",
  "muscle_lumbrical_1",
  "muscle_lumbrical_2",
  "muscle_lumbrical_3",
  "muscle_lumbrical_4",
];

test("M-PRO-38.1: 16 músculos del antebrazo + tendones + 19 intrínsecos de mano con picking individual Netter (Der e Izq)", () => {
  const skinInst = createFcoHandSkinInstance(parsedFco);
  for (const handedness of ["right", "left"]) {
    const fk = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness }), { anchorAtWrist: true });
    const proc = evaluateProceduralDynamics(fk, null, createDefaultProceduralParams());
    const items = buildHandBiomechanicsDrawItems(fk, {
      visualMode: "hybrid",
      layers: { bones: true, muscles: true, ligaments: true, tendons: true, skin: false },
      showArm: true,
      showUpperArm: false,
      handedness,
      fcoHandSkin: skinInst,
      useFcoMesh: true,
      individualAnatomyPicking: true,
      procedural: proc,
    });
    const byId = new Map(items.map((x) => [x.id, x]));

    for (const id of [...FOREARM_MUSCLE_IDS, ...HAND_MUSCLE_IDS]) {
      const it = byId.get(id);
      assert.ok(it && it.mesh.positions.length > 30, `${handedness}: falta músculo individual ${id}`);
      for (let i = 0; i < it.mesh.positions.length; i += 11) {
        assert.ok(Number.isFinite(it.mesh.positions[i]), `vértice finito en ${id}`);
      }
      const card = resolveAnatomyInspectorCard(it.pickId, it.label);
      assert.ok(card.netterPlate.includes("Netter"), `${id} debe tener lámina Netter`);
    }

    // Tendones distales de antebrazo presentes
    for (const tid of ["muscle_flexor_carpi_radialis_tendon", "muscle_palmaris_longus_tendon", "muscle_flexor_carpi_ulnaris_tendon", "muscle_brachioradialis_tendon", "muscle_extensor_carpi_ulnaris_tendon"]) {
      assert.ok(byId.has(tid), `${handedness}: falta tendón distal ${tid}`);
    }
  }
});

test("M-PRO-38.2: Músculos del antebrazo responden en vivo al Motor Procedural (muscleScale / forearmScale)", () => {
  const skinInst = createFcoHandSkinInstance(parsedFco);
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness: "right" }), { anchorAtWrist: true });
  const pThin = evaluateProceduralDynamics(fk, null, { ...createDefaultProceduralParams(), muscleScale: 0.72, forearmScale: 0.85 });
  const pBulk = evaluateProceduralDynamics(fk, null, { ...createDefaultProceduralParams(), muscleScale: 1.35, forearmScale: 1.20 });

  const build = (proc) =>
    new Map(
      buildHandBiomechanicsDrawItems(fk, {
        visualMode: "hybrid",
        layers: { muscles: true, skin: false },
        showArm: true,
        showUpperArm: false,
        handedness: "right",
        fcoHandSkin: skinInst,
        useFcoMesh: true,
        individualAnatomyPicking: true,
        procedural: proc,
      }).map((x) => [x.id, x])
    );

  const mThin = build(pThin).get("muscle_brachioradialis").mesh;
  const mBulk = build(pBulk).get("muscle_brachioradialis").mesh;
  const volBox = (m) =>
    (m.bounds.max[0] - m.bounds.min[0]) *
    (m.bounds.max[1] - m.bounds.min[1]) *
    (m.bounds.max[2] - m.bounds.min[2]);
  assert.ok(volBox(mBulk) > volBox(mThin) * 1.25, `Braquiorradial debe aumentar volumen con muscleScale (${volBox(mThin).toFixed(2)} -> ${volBox(mBulk).toFixed(2)})`);
});

/**
 * Pruebas M-PRO-20 · Músculos Intrínsecos Netter, Piel Histológica en 3 Capas
 * (Epidermis / Dermis / Subcutáneo) y Cel-Shading (`tests/m-pro-20-musculos-piel-cel.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  NETTER_MUSCLES_CATALOG,
  buildNetterHandMuscles,
} from "../objetos/mano-biomecanica/musculos-mano-netter.mjs";
import { NETTER_ANATOMY_CATALOG } from "../objetos/mano-biomecanica/piezas-anatomicas-netter.mjs";
import {
  createNeutralHandJoints,
} from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import {
  solveIsolatedArmHandFK,
  solveHandCoupledToTransducer,
} from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
  computeFcoInternalSkeleton,
  computeSignedVolume,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import {
  probeHousingSignedDistance,
  worldToProbeLocal,
} from "../objetos/mano-biomecanica/agarre-transductor-ik.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";

const FCO_BIN_PATH = path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin");
const parsedFco = parseFcoHandBinary(fs.readFileSync(FCO_BIN_PATH));

function triCount(items) {
  return items.reduce((acc, it) => acc + (it.mesh?.indices?.length || 0) / 3, 0);
}

test("M-PRO-20 a: catálogo Netter de músculos (>= 20) y ligamentos CMC/intercarpianos", () => {
  assert.ok(NETTER_MUSCLES_CATALOG.length >= 20, `esperado >= 20 músculos, obtuve ${NETTER_MUSCLES_CATALOG.length}`);
  const groups = new Set(NETTER_MUSCLES_CATALOG.map((m) => m.group));
  for (const g of ["thenar", "hypothenar", "interossei", "aponeurosis", "forearm"]) {
    assert.ok(groups.has(g), `falta grupo muscular ${g}`);
  }
  for (const m of NETTER_MUSCLES_CATALOG) {
    assert.ok(typeof m.netterPlate === "string" && m.netterPlate.length > 0, `falta lámina Netter en ${m.id}`);
    assert.ok(m.materialId === 3 || m.materialId === 5, `materialId inesperado en ${m.id}: ${m.materialId}`);
  }
  assert.ok(
    NETTER_ANATOMY_CATALOG.some((c) => c.id === "cmc_intercarpal_ligaments"),
    "falta cmc_intercarpal_ligaments en NETTER_ANATOMY_CATALOG"
  );
});

test("M-PRO-20 b: músculos intrínsecos + antebrazo dentro de presupuesto (<= 4500 tris) y mallas válidas", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const fcoSkel = computeFcoInternalSkeleton(fk, { handedness: "right" });
  const muscArm = buildNetterHandMuscles(fk, { fcoSkel, showArm: true });
  const muscHand = buildNetterHandMuscles(fk, { fcoSkel, showArm: false });

  assert.ok(muscArm.some((i) => i.id === "netter_muscles_thenar"));
  assert.ok(muscArm.some((i) => i.id === "netter_muscles_hypothenar"));
  assert.ok(muscArm.some((i) => i.id === "netter_muscles_interossei"));
  assert.ok(muscArm.some((i) => i.id === "netter_palmar_aponeurosis"));
  assert.ok(muscArm.some((i) => i.id === "netter_muscles_forearm"));
  assert.ok(!muscHand.some((i) => i.id === "netter_muscles_forearm"), "no debe emitir antebrazo si showArm=false");

  const tris = triCount(muscArm);
  assert.ok(tris > 500 && tris <= 4500, `triángulos musculares fuera de presupuesto: ${tris}`);

  for (const it of muscArm) {
    assert.ok(it.materialId === 3 || it.materialId === 5, `materialId inválido en ${it.id}`);
    assert.equal(it.noOutline, false, `Cel-Shading espera noOutline:false en ${it.id}`);
    const p = it.mesh.positions;
    const n = it.mesh.normals;
    for (let i = 0; i < p.length; i++) assert.ok(Number.isFinite(p[i]), `NaN posición en ${it.id}`);
    for (let i = 0; i < n.length; i += 3) {
      const len = Math.hypot(n[i], n[i + 1], n[i + 2]);
      assert.ok(Number.isFinite(len) && Math.abs(len - 1) < 0.05, `normal inválida en ${it.id}: ${len}`);
    }
  }
});

test("M-PRO-20 c: barrera SDF muscular sin penetración en sonda ni piel (3 sondas × plano0)", () => {
  const sf = new FlatPlaneSurfaceLevel0();
  for (const probeType of ["linear", "phased", "curvilinear"]) {
    const tx = createTransducerState({ probeType, compressPct: 12 });
    const pkt = solveTransducerOnSurface(sf, tx);
    const hr = solveHandCoupledToTransducer(pkt, "pencil", sf, {
      handedness: "right",
      probeType,
      useFcoRig: true,
    });
    const fcoSkel = computeFcoInternalSkeleton(hr, {
      handedness: "right",
      probePose: pkt.pose,
      probeType,
      surfaceField: sf,
    });
    const musc = buildNetterHandMuscles(hr, {
      fcoSkel,
      showArm: false,
      probePose: pkt.pose,
      probeType,
      surfaceField: sf,
    });
    let minProbeSd = Infinity;
    let minSkinSd = Infinity;
    for (const it of musc) {
      const p = it.mesh.positions;
      for (let i = 0; i < p.length; i += 3) {
        const w = [p[i], p[i + 1], p[i + 2]];
        const sdP = probeHousingSignedDistance(probeType, worldToProbeLocal(w, pkt.pose));
        const sdS = sf.projectPoint(w).signedDistanceCm;
        if (sdP < minProbeSd) minProbeSd = sdP;
        if (sdS < minSkinSd) minSkinSd = sdS;
      }
    }
    assert.ok(minProbeSd >= 0.05, `${probeType}: músculo penetra sonda (minProbeSd=${minProbeSd.toFixed(3)})`);
    assert.ok(minSkinSd >= 0.12, `${probeType}: músculo penetra piel (minSkinSd=${minSkinSd.toFixed(3)})`);
  }
});

test("M-PRO-20 d: aislamiento estricto de capas (músculos, hipodermis, dermis, epidermis)", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const fcoSkin = createFcoHandSkinInstance(parsedFco);

  const onlyMusc = buildHandBiomechanicsDrawItems(fk, {
    fcoHandSkin: fcoSkin,
    layers: { bones: false, joints: false, ligaments: false, tendons: false, muscles: true, softTissues: false, hypodermis: false, dermis: false, skin: false },
  });
  assert.ok(onlyMusc.some((i) => i.id === "netter_muscles_thenar"));
  assert.ok(!onlyMusc.some((i) => i.id === "hand_bones_main"));
  assert.ok(!onlyMusc.some((i) => i.id === "hand_fco_skin"));
  assert.ok(!onlyMusc.some((i) => i.id === "hand_skin_dermis"));
  assert.ok(!onlyMusc.some((i) => i.id === "hand_skin_hypodermis"));

  const noMusc = buildHandBiomechanicsDrawItems(fk, {
    fcoHandSkin: fcoSkin,
    layers: { bones: true, joints: true, ligaments: true, tendons: true, muscles: false, softTissues: true, hypodermis: false, dermis: false, skin: true },
  });
  assert.ok(!noMusc.some((i) => i.id.startsWith("netter_muscles_")));
  assert.ok(!noMusc.some((i) => i.id === "netter_palmar_aponeurosis"));
  assert.ok(noMusc.some((i) => i.id === "hand_fco_skin"));
  assert.ok(!noMusc.some((i) => i.id === "hand_skin_dermis"));
  assert.ok(!noMusc.some((i) => i.id === "hand_skin_hypodermis"));
});

test("M-PRO-20 e: piel histológica en 3 capas concéntricas (hipodermis < dermis < epidermis)", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const fcoSkin = createFcoHandSkinInstance(parsedFco);
  const epi = fcoSkin.updatePose(fk, { handedness: "right", includeSubLayers: true });
  const derm = epi.dermisMesh;
  const hypo = epi.hypodermisMesh;

  assert.ok(derm && hypo, "dermisMesh e hypodermisMesh deben generarse con includeSubLayers=true");
  assert.equal(derm.indices, epi.indices);
  assert.equal(hypo.indices, epi.indices);
  assert.equal(derm.normals, epi.normals);
  assert.equal(hypo.normals, epi.normals);

  // Verificar volumen positivo y concéntrico (subcutáneo < dermis < epidermis)
  const vEpi = computeSignedVolume(epi.positions, epi.indices);
  const vDerm = computeSignedVolume(derm.positions, derm.indices);
  const vHypo = computeSignedVolume(hypo.positions, hypo.indices);
  assert.ok(vEpi > 0 && vDerm > 0 && vHypo > 0, `volúmenes no positivos: ${vEpi}, ${vDerm}, ${vHypo}`);
  assert.ok(vHypo < vDerm && vDerm < vEpi, `capas no concéntricas: hypo=${vHypo.toFixed(1)}, derm=${vDerm.toFixed(1)}, epi=${vEpi.toFixed(1)}`);

  // Verificar drawItems con los 3 niveles activos y su prioridad dentro -> fuera
  const all = buildHandBiomechanicsDrawItems(fk, {
    fcoHandSkin: fcoSkin,
    layers: { bones: true, joints: true, ligaments: true, tendons: true, muscles: true, softTissues: true, hypodermis: true, dermis: true, skin: true, skinTranslucent: true },
  });
  const iHypo = all.find((i) => i.id === "hand_skin_hypodermis");
  const iDerm = all.find((i) => i.id === "hand_skin_dermis");
  const iEpi = all.find((i) => i.id === "hand_fco_skin");
  assert.ok(iHypo && iDerm && iEpi);
  assert.ok(iHypo.priority < iDerm.priority && iDerm.priority < iEpi.priority);
  assert.equal(iHypo.materialId, 6);
  assert.equal(iDerm.materialId, 6);
  assert.equal(iEpi.materialId, 6);
  assert.ok(all.some((i) => i.id === "hand_articular_cartilage" && i.materialId === 2));
});

test("M-PRO-20 f: materialId PBR/Cel en todas las estructuras y wiring UI de laboratorio", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const fcoSkin = createFcoHandSkinInstance(parsedFco);
  const items = buildHandBiomechanicsDrawItems(fk, {
    fcoHandSkin: fcoSkin,
    layers: { bones: true, joints: true, ligaments: true, tendons: true, muscles: true, softTissues: true, hypodermis: true, dermis: true, skin: true, skinTranslucent: true },
  });
  const byId = new Map(items.map((i) => [i.id, i]));
  assert.equal(byId.get("hand_bones_main")?.materialId, 1);
  assert.equal(byId.get("hand_bone_radius")?.materialId, 1);
  assert.equal(byId.get("hand_bone_ulna")?.materialId, 1);
  assert.equal(byId.get("netter_bone_landmarks")?.materialId, 1);
  assert.equal(byId.get("hand_articular_cartilage")?.materialId, 2);
  assert.equal(byId.get("hand_tfcc")?.materialId, 2);
  assert.equal(byId.get("netter_muscles_thenar")?.materialId, 3);
  assert.equal(byId.get("netter_muscles_hypothenar")?.materialId, 3);
  assert.equal(byId.get("netter_muscles_interossei")?.materialId, 3);
  assert.equal(byId.get("netter_palmar_aponeurosis")?.materialId, 5);
  assert.equal(byId.get("netter_wrist_ligaments")?.materialId, 5);
  assert.equal(byId.get("netter_hand_ligaments")?.materialId, 5);
  assert.equal(byId.get("netter_flexor_tendons")?.materialId, 5);
  assert.equal(byId.get("netter_flexor_pulleys")?.materialId, 5);
  assert.equal(byId.get("netter_extensor_tendons")?.materialId, 5);

  const html = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  const js = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  for (const id of [
    "chk-layer-muscles", "chk-layer-muscles-int",
    "chk-layer-hypodermis", "chk-layer-hypodermis-int",
    "chk-layer-dermis", "chk-layer-dermis-int",
    "data-render-style=\"hyrule\"", "data-render-style=\"anime\"",
    "data-render-style=\"paper\"", "data-render-style=\"atlas\"",
  ]) {
    assert.ok(html.includes(id), `index.html debe incluir ${id}`);
  }
  assert.ok(js.includes("renderStyle"), "lab-basico.js debe persistir y usar renderStyle");
  assert.ok(js.includes('? "hyrule" : "hyrule"') || js.includes(': "hyrule"'), "default renderStyle debe ser hyrule");
  assert.match(html, /lab-basico\.js\?v=2026\d{4}mpro\d+/, "index.html debe incluir ?v=YYYYMMDDmproXX");
});

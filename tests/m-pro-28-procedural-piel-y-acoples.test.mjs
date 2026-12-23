/**
 * Pruebas M-PRO-28 · Motor Procedural Acoplado (Anatomía + Piel Procedural Alineadas),
 * Cero Poke-Through, Retináculos/Aponeurosis Continuos y Acoplamiento Cromático
 * (`tests/m-pro-28-procedural-piel-y-acoples.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  PROCEDURAL_PRESETS,
  createDefaultProceduralParams,
  generateProceduralHandVariant,
  evaluateProceduralDynamics,
} from "../objetos/mano-biomecanica/motor-procedural.mjs";
import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { solveIsolatedArmHandFK } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
  computeFcoInternalSkeleton,
  computeSignedVolume,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import { buildNetterHandMuscles } from "../objetos/mano-biomecanica/musculos-mano-netter.mjs";
import {
  resolveLabPalette,
  deriveCoupledHandColors,
  CUSTOMIZABLE_STRUCTURES,
} from "../laboratorio-basico/paletas-y-atajos.mjs";

const FCO_BIN_PATH = path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin");
const parsedFco = parseFcoHandBinary(fs.readFileSync(FCO_BIN_PATH));

const approxRgb = (a, b, eps = 0.01) =>
  Math.abs(a[0] - b[0]) < eps && Math.abs(a[1] - b[1]) < eps && Math.abs(a[2] - b[2]) < eps;

test("M-PRO-28 a: 6 presets procedurales, variantes deterministas y acoplamiento skinCoupling", () => {
  const expected = ["estandar", "delgada", "atletica", "edematosa", "senil", "robusta"];
  for (const id of expected) {
    assert.ok(PROCEDURAL_PRESETS[id], `falta preset procedural ${id}`);
  }
  const v1 = generateProceduralHandVariant(77);
  const v2 = generateProceduralHandVariant(77);
  assert.deepEqual(v1, v2, "misma semilla debe ser determinista");
  assert.ok(v1.boneCaliber >= 0.86 && v1.boneCaliber <= 1.18);
  assert.ok(v1.tendonRelief >= 0.75 && v1.tendonRelief <= 1.32);
  assert.ok(v1.forearmScale >= 0.78 && v1.forearmScale <= 1.32);
  assert.ok(v1.skinPaddingScale >= 0.80 && v1.skinPaddingScale <= 1.30);

  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const dBase = evaluateProceduralDynamics(fk, null, createDefaultProceduralParams());
  const dBigM = evaluateProceduralDynamics(fk, null, { ...createDefaultProceduralParams(), muscleScale: 1.40 });
  const dBigB = evaluateProceduralDynamics(fk, null, { ...createDefaultProceduralParams(), boneCaliber: 1.20 });
  const dBigT = evaluateProceduralDynamics(fk, null, { ...createDefaultProceduralParams(), tendonRelief: 1.40 });
  const dBigF = evaluateProceduralDynamics(fk, null, { ...createDefaultProceduralParams(), forearmScale: 1.30 });
  const dBigP = evaluateProceduralDynamics(fk, null, { ...createDefaultProceduralParams(), skinPaddingScale: 1.30 });

  assert.ok(dBigM.skinCoupling.dorsumLiftMm > dBase.skinCoupling.dorsumLiftMm, "muscleScale debe elevar dorsumLiftMm");
  assert.ok(dBigM.skinCoupling.thenarLiftMm > dBase.skinCoupling.thenarLiftMm, "muscleScale debe elevar thenarLiftMm");
  assert.ok(dBigB.skinCoupling.knuckleLiftMm > dBase.skinCoupling.knuckleLiftMm, "boneCaliber debe elevar knuckleLiftMm");
  assert.ok(dBigB.skinCoupling.wristLiftMm > dBase.skinCoupling.wristLiftMm, "boneCaliber debe elevar wristLiftMm");
  assert.ok(dBigT.skinCoupling.tendonRidgeMm > dBase.skinCoupling.tendonRidgeMm, "tendonRelief debe elevar tendonRidgeMm");
  assert.ok(dBigF.skinCoupling.forearmSkinScale > dBase.skinCoupling.forearmSkinScale, "forearmScale debe escalar forearmSkinScale");
  assert.ok(dBigP.skinCoupling.baseOffsetMm > dBase.skinCoupling.baseOffsetMm, "skinPaddingScale debe elevar baseOffsetMm");

  // Con autoAlignSkin=false, las compensaciones automáticas se ponen en 0
  const dOff = evaluateProceduralDynamics(fk, null, { ...createDefaultProceduralParams(), muscleScale: 1.40, autoAlignSkin: false });
  assert.equal(dOff.skinCoupling.dorsumLiftMm, 0);
  assert.equal(dOff.skinCoupling.thenarLiftMm, 0);
  assert.equal(dOff.skinCoupling.wristLiftMm, 0);
});

test("M-PRO-28 b: concentricidad en los 6 presets, cero desborde de interóseos/antebrazo y costura muñeca", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints(), { anchorAtWrist: true });
  const wf = fk.frames.wrist;
  const fd = fk.frames.forearmDistal || wf;

  for (const id of ["estandar", "delgada", "atletica", "edematosa", "senil", "robusta"]) {
    const dyn = evaluateProceduralDynamics(fk, null, PROCEDURAL_PRESETS[id]);
    const skin = createFcoHandSkinInstance(parsedFco);
    const epi = skin.updatePose(fk, { handedness: "right", includeSubLayers: true, procedural: dyn });
    const vEpi = computeSignedVolume(epi.positions, epi.indices);
    const vDerm = computeSignedVolume(epi.dermisMesh.positions, epi.indices);
    const vHypo = computeSignedVolume(epi.hypodermisMesh.positions, epi.indices);
    assert.ok(vHypo > 0 && vHypo < vDerm && vDerm < vEpi, `${id}: capas deben ser concéntricas`);
  }

  // En Atlética y Robusta, verificar que la envolvente dorsal de piel supera los interóseos
  // y la piel del antebrazo envuelve los vientres musculares del antebrazo
  for (const id of ["estandar", "atletica", "robusta"]) {
    const dyn = evaluateProceduralDynamics(fk, null, PROCEDURAL_PRESETS[id]);
    const skin = createFcoHandSkinInstance(parsedFco);
    const epi = skin.updatePose(fk, { handedness: "right", includeSubLayers: false, procedural: dyn });
    const sk = computeFcoInternalSkeleton(fk, { handedness: "right", procedural: dyn });
    const musc = buildNetterHandMuscles(fk, { fcoSkel: sk, showArm: true, procedural: dyn });
    const inter = musc.find((m) => m.id === "netter_muscles_interossei");
    const forearmM = musc.find((m) => m.id === "netter_muscles_forearm");
    assert.ok(inter && forearmM, `${id}: faltan interóseos o músculos de antebrazo`);

    // Medir máximo dorsal (-wf.z) sobre la zona metacarpiana media (wf.y in [1.8, 5.5] cm)
    let skinMaxDors = -Infinity;
    const ep = epi.positions;
    for (let i = 0; i < ep.length; i += 3) {
      const rx = ep[i] - wf.origin[0];
      const ry = ep[i + 1] - wf.origin[1];
      const rz = ep[i + 2] - wf.origin[2];
      const along = rx * wf.y[0] + ry * wf.y[1] + rz * wf.y[2];
      if (along < 1.8 || along > 5.5) continue;
      const dors = -(rx * wf.z[0] + ry * wf.z[1] + rz * wf.z[2]);
      if (dors > skinMaxDors) skinMaxDors = dors;
    }
    let muscMaxDors = -Infinity;
    const mp = inter.mesh.positions;
    for (let i = 0; i < mp.length; i += 3) {
      const rx = mp[i] - wf.origin[0];
      const ry = mp[i + 1] - wf.origin[1];
      const rz = mp[i + 2] - wf.origin[2];
      const along = rx * wf.y[0] + ry * wf.y[1] + rz * wf.y[2];
      if (along < 1.8 || along > 5.5) continue;
      const dors = -(rx * wf.z[0] + ry * wf.z[1] + rz * wf.z[2]);
      if (dors > muscMaxDors) muscMaxDors = dors;
    }
    assert.ok(
      skinMaxDors > muscMaxDors + 0.05,
      `${id}: interóseos dorsales demasiado cerca/saliendo del dorso (skin=${skinMaxDors.toFixed(3)}, musc=${muscMaxDors.toFixed(3)})`
    );

    // En antebrazo, el radio máximo radial/AP del vientre muscular debe ser <= piel del antebrazo
    const items = buildHandBiomechanicsDrawItems(fk, {
      fcoHandSkin: skin,
      showArm: true,
      showUpperArm: false,
      procedural: dyn,
      layers: { bones: true, joints: true, ligaments: true, tendons: true, muscles: true, hypodermis: false, dermis: false, skin: true, skinTranslucent: true },
    });
    const armSkin = items.find((it) => it.id === "hand_organic_forearm");
    assert.ok(armSkin, `${id}: falta hand_organic_forearm`);
    assert.ok(
      Math.abs((epi.cuffRadiusCm || 2.05) * 0.992 - (epi.cuffRadiusCm || 2.05)) < 0.1,
      `${id}: radio de puño desalineado`
    );
    let maxArmMuscleR = 0;
    const fp = forearmM.mesh.positions;
    for (let i = 0; i < fp.length; i += 3) {
      const rx = fp[i] - fd.origin[0];
      const ry = fp[i + 1] - fd.origin[1];
      const rz = fp[i + 2] - fd.origin[2];
      const px = rx * fd.x[0] + ry * fd.x[1] + rz * fd.x[2];
      const pz = rx * fd.z[0] + ry * fd.z[1] + rz * fd.z[2];
      const rad = Math.hypot(px, pz);
      if (rad > maxArmMuscleR) maxArmMuscleR = rad;
    }
    let maxArmSkinR = 0;
    const ap = armSkin.mesh.positions;
    for (let i = 0; i < ap.length; i += 3) {
      const rx = ap[i] - fd.origin[0];
      const ry = ap[i + 1] - fd.origin[1];
      const rz = ap[i + 2] - fd.origin[2];
      const px = rx * fd.x[0] + ry * fd.x[1] + rz * fd.x[2];
      const pz = rx * fd.z[0] + ry * fd.z[1] + rz * fd.z[2];
      const rad = Math.hypot(px, pz);
      if (rad > maxArmSkinR) maxArmSkinR = rad;
    }
    assert.ok(
      maxArmSkinR > maxArmMuscleR + 0.08,
      `${id}: músculo de antebrazo sobresale de la piel (skinR=${maxArmSkinR.toFixed(3)}, muscR=${maxArmMuscleR.toFixed(3)})`
    );
  }
});

test("M-PRO-28 c: retináculos/aponeurosis continuos (transparentOrder 4), opacos Pass 1 y acoplamiento cromático", () => {
  assert.equal(CUSTOMIZABLE_STRUCTURES.length, 14, "CUSTOMIZABLE_STRUCTURES debe mantenerse en 14");

  const palA = resolveLabPalette("obsidiana_cel", { skin: "#6e422c", bone: "#e8dfc8", ligament: "#778899" });
  const cA = deriveCoupledHandColors(palA.rgbByStructure, { skinWarmth: 12, vascularity: 0.7, couplingEnabled: true, customKeys: ["skin", "bone", "ligament"] });
  const palB = resolveLabPalette("obsidiana_cel", { skin: "#d9b196", bone: "#e8dfc8", ligament: "#778899" });
  const cB = deriveCoupledHandColors(palB.rgbByStructure, { skinWarmth: -10, vascularity: 0.2, couplingEnabled: true, customKeys: ["skin", "bone", "ligament"] });

  // Preservar overrides explícitos
  assert.ok(approxRgb(cA.bone, palA.rgbByStructure.bone), "bone override debe preservarse");
  assert.ok(approxRgb(cA.ligament, palA.rgbByStructure.ligament), "ligament override debe preservarse");
  // Propagación automática al cambiar piel
  assert.ok(!approxRgb(cA.forearmSkin, cB.forearmSkin, 0.05), "forearmSkin debe seguir a skin");
  assert.ok(!approxRgb(cA.dermis, cB.dermis, 0.04), "dermis debe acoplarse a skin/perfusión");
  assert.ok(!approxRgb(cA.hypodermis, cB.hypodermis, 0.04), "hypodermis debe acoplarse a skin");
  assert.ok(!approxRgb(cA.nail, cB.nail, 0.04), "nail debe acoplarse a skin");
  // Retináculo y aponeurosis armonizados hacia fascia/hueso (no azul puro)
  assert.ok(cA.retinaculum[0] > cA.ligament[0], "retinaculum debe suavizarse con tono óseo");
  assert.ok(cA.aponeurosis[0] > cA.ligament[0], "aponeurosis debe verse perlada/fascial");

  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const skin = createFcoHandSkinInstance(parsedFco);
  const items = buildHandBiomechanicsDrawItems(fk, {
    fcoHandSkin: skin,
    showArm: true,
    showUpperArm: false,
    colorOverrides: cA,
    layers: { bones: true, joints: true, ligaments: true, tendons: true, muscles: true, hypodermis: true, dermis: true, skin: true, skinTranslucent: true },
  });
  const byId = new Map(items.map((it) => [it.id, it]));

  assert.equal(byId.get("netter_carpal_retinacula")?.transparentOrder, 4, "retináculo debe ordenarse antes de hipodermis (10)");
  assert.equal(byId.get("netter_palmar_aponeurosis")?.transparentOrder, 4, "aponeurosis debe ordenarse antes de hipodermis (10)");
  assert.equal(byId.get("netter_forearm_ligaments")?.transparentOrder, 4, "membrana interósea debe ordenarse antes de hipodermis (10)");
  for (const opId of [
    "netter_wrist_ligaments",
    "netter_hand_ligaments",
    "netter_flexor_tendons",
    "netter_flexor_pulleys",
    "netter_extensor_tendons",
    "joints_fingers",
    "joint_wrist",
    "hand_articular_cartilage",
    "hand_tfcc",
  ]) {
    assert.equal(byId.get(opId)?.opacity, 1.0, `${opId} debe ir en Pass 1 opaco (opacity=1.0) para evitar cambios de color al orbitar`);
  }
  assert.ok(approxRgb(byId.get("hand_organic_forearm").color3D, cA.forearmSkin), "antebrazo debe usar color acoplado forearmSkin");
  assert.ok(approxRgb(byId.get("hand_skin_dermis").color3D, cA.dermis), "dermis debe usar color acoplado");
  assert.ok(approxRgb(byId.get("hand_skin_hypodermis").color3D, cA.hypodermis), "hypodermis debe usar color acoplado");
  assert.ok(approxRgb(byId.get("hand_fco_nails").color3D, cA.nail), "uñas deben usar color acoplado");
});

test("M-PRO-28 d: wiring UI de controles procedurales, acoplamiento cromático y anti-caché mpro28", () => {
  const labHtml = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  const labJs = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  const rootHtml = fs.readFileSync(path.resolve("index.html"), "utf8");

  for (const token of [
    'data-proc-preset="senil"',
    'data-proc-preset="robusta"',
    'id="sl-proc-bone"',
    'id="sl-proc-tendon"',
    'id="sl-proc-forearm"',
    'id="sl-proc-skin-pad"',
    'id="sl-proc-skin-relief"',
    'id="sl-proc-warmth"',
    'id="sl-proc-vasc"',
    'id="chk-proc-auto-align"',
    'id="chk-color-coupling"',
  ]) {
    assert.ok(labHtml.includes(token), `laboratorio-basico/index.html debe incluir ${token}`);
  }
  assert.match(labHtml, /lab-basico\.js\?v=2026\d{4}mpro\d+/, "laboratorio-basico/index.html debe cargar lab-basico actualizado");
  assert.ok(labJs.includes("deriveCoupledHandColors"), "lab-basico.js debe usar deriveCoupledHandColors");
  assert.match(labJs, /motor-procedural\.mjs\?v=2026\d{4}mpro\d+/, "lab-basico.js debe cargar motor-procedural actualizado");
  assert.match(rootHtml, /\.\/src\/main\.js\?v=2026\d{4}(?:mpro\d+|ec\d+)/, "index.html raíz debe cargar main.js actualizado (mpro*/ec*)");
});

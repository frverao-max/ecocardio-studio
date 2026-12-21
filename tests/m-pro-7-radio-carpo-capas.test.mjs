import test from "node:test";
import assert from "node:assert/strict";

import {
  RADIOCARPAL_MORPHOMETRY,
  OPERATOR_BONE_PROFILES,
  createNeutralHandJoints,
} from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import {
  solveIsolatedArmHandFK,
  solveHandCoupledToTransducer,
} from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";

const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test("M-PRO-7 a) Radio distal alineado con escafoides y semilunar en toda la prono-supinación", () => {
  const baseUlna = OPERATOR_BONE_PROFILES.promedio.ulna;
  const baseRad = OPERATOR_BONE_PROFILES.promedio.radius;

  for (const prono of [-85, -45, 0, 45, 85]) {
    const fk = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: prono }));
    const rc = fk.radiocarpalLandmarks;
    assert.ok(rc, "falta radiocarpalLandmarks en FK");
    assert.ok(dist3(rc.scaphoidFossa, rc.scaphoidCenter) < 0.55, `FK prono=${prono}°: radio↔escafoides demasiado lejos`);
    assert.ok(dist3(rc.lunateFossa, rc.lunateCenter) < 0.55, `FK prono=${prono}°: radio↔semilunar demasiado lejos`);
    const uTriq = dist3(rc.ulnarHead, rc.triquetrumCenter);
    assert.ok(uTriq >= 0.30 && uTriq <= 0.90, `FK prono=${prono}°: cúbito↔piramidal fuera de rango (${uTriq.toFixed(2)})`);
    assert.ok(Math.abs(dist3(fk.armBones.ulna.a, fk.armBones.ulna.b) - baseUlna) < 1e-4);
    assert.ok(Math.abs(dist3(fk.armBones.radius.a, fk.armBones.radius.b) - baseRad) < 1e-4);
  }

  // Modo acoplado a sonda
  const p0 = new FlatPlaneSurfaceLevel0();
  const cp = solveTransducerOnSurface(p0, createTransducerState({ probeType: "linear", rotateDeg: 35 }), PROBE_SPECS.linear);
  for (const gripId of ["palmar", "pencil", "pinch"]) {
    const res = solveHandCoupledToTransducer(cp, gripId, p0, { probeType: "linear" });
    const rc = res.radiocarpalLandmarks;
    assert.ok(rc, `falta radiocarpalLandmarks en ${gripId}`);
    assert.ok(dist3(rc.scaphoidFossa, rc.scaphoidCenter) < 0.65, `${gripId}: radio↔escafoides`);
    assert.ok(dist3(rc.lunateFossa, rc.lunateCenter) < 0.60, `${gripId}: radio↔semilunar`);
    assert.ok(Math.abs(dist3(res.armBones.ulna.a, res.armBones.ulna.b) - baseUlna) < 1e-4);
    assert.ok(Math.abs(dist3(res.armBones.radius.a, res.armBones.radius.b) - baseRad) < 1e-4);
  }
});

test("M-PRO-7 b) Morfometría radiocarpiana verificada (PMID 41508619)", () => {
  assert.ok(Math.abs(RADIOCARPAL_MORPHOMETRY.radialInclinationDeg - 22.8) < 0.05);
  assert.ok(Math.abs(RADIOCARPAL_MORPHOMETRY.volarTiltDeg - 13.5) < 0.05);
  assert.ok(Math.abs(RADIOCARPAL_MORPHOMETRY.radialHeightCm - 1.07) < 0.05);
  assert.ok(Math.abs(RADIOCARPAL_MORPHOMETRY.ulnarVarianceCm + 0.02) < 0.02);

  const fk = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: 0 }));
  const fd = fk.frames.forearmDistal;
  const rc = fk.radiocarpalLandmarks;
  // Altura axial de la estiloides radial respecto a la fosa semilunar
  const dx = rc.radialStyloid[0] - rc.lunateFossa[0];
  const dy = rc.radialStyloid[1] - rc.lunateFossa[1];
  const dz = rc.radialStyloid[2] - rc.lunateFossa[2];
  const hAxial = dx * fd.y[0] + dy * fd.y[1] + dz * fd.y[2];
  const wLat = dx * fd.x[0] + dy * fd.x[1] + dz * fd.x[2];
  const inclDeg = Math.atan2(hAxial, Math.abs(wLat)) * (180 / Math.PI);
  assert.ok(hAxial >= 0.55 && hAxial <= 1.25, `altura estiloides fuera de rango: ${hAxial.toFixed(2)} cm`);
  assert.ok(Math.abs(inclDeg - 21.2) < 3.5, `inclinación estiloides inesperada: ${inclDeg.toFixed(1)}°`);
});

test("M-PRO-7 c) Cinemática prono-supinación (King 1986, Galik 2007): cúbito fijo, radio lleva escafoides", () => {
  const sup = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: 85 }), { anchorAtWrist: false });
  const pro = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: -85 }), { anchorAtWrist: false });
  const ulnaShift = dist3(sup.armBones.ulna.b, pro.armBones.ulna.b);
  assert.ok(ulnaShift < 1e-5, `cúbito debe permanecer fijo (${ulnaShift})`);

  // En supinación (+85°) el eje palmar (+Z muñeca) apunta hacia +Z del codo (anterior/arriba)
  const elSupZ = sup.frames.elbow.z;
  const palmSupDot = sup.frames.wrist.z[0] * elSupZ[0] + sup.frames.wrist.z[1] * elSupZ[1] + sup.frames.wrist.z[2] * elSupZ[2];
  assert.ok(palmSupDot > 0.95, `en supinación +85° la palma debe mirar anterior (+Z_elbow), dio ${palmSupDot.toFixed(2)}`);

  // En pronación (-85°) el eje palmar apunta hacia -Z del codo (posterior/abajo) y el escafoides sigue al radio
  const elProZ = pro.frames.elbow.z;
  const palmProDot = pro.frames.wrist.z[0] * elProZ[0] + pro.frames.wrist.z[1] * elProZ[1] + pro.frames.wrist.z[2] * elProZ[2];
  assert.ok(palmProDot < -0.95, `en pronación -85° la palma debe mirar posterior (-Z_elbow), dio ${palmProDot.toFixed(2)}`);
  assert.ok(dist3(pro.radiocarpalLandmarks.scaphoidFossa, pro.radiocarpalLandmarks.scaphoidCenter) < 0.55);
});

test("M-PRO-7 d) Unidad sin brazo (showUpperArm: false) y 4 capas anatómicas aislables", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());

  const bonesOnly = buildHandBiomechanicsDrawItems(fk, {
    showArm: true,
    showUpperArm: false,
    layers: { bones: true, joints: false, softTissues: false, skin: false },
  });
  const idsB = bonesOnly.map((x) => x.id);
  assert.ok(idsB.includes("hand_bones_main") && idsB.includes("hand_bone_radius") && idsB.includes("hand_bone_ulna"));
  assert.ok(!idsB.includes("joint_shoulder") && !idsB.includes("joint_elbow"));
  assert.ok(!idsB.includes("hand_tfcc") && !idsB.includes("hand_organic_skin"));

  const jointsOnly = buildHandBiomechanicsDrawItems(fk, {
    showArm: true,
    showUpperArm: false,
    layers: { bones: false, joints: true, softTissues: false, skin: false },
  });
  const idsJ = jointsOnly.map((x) => x.id);
  assert.ok(idsJ.includes("joint_wrist") && idsJ.includes("joints_fingers") && idsJ.includes("hand_prono_axis"));
  assert.ok(!idsJ.includes("joint_shoulder") && !idsJ.includes("joint_elbow") && !idsJ.includes("hand_bone_radius"));

  const softOnly = buildHandBiomechanicsDrawItems(fk, {
    showArm: true,
    showUpperArm: false,
    layers: { bones: false, joints: false, softTissues: true, skin: false },
  });
  const idsS = softOnly.map((x) => x.id);
  assert.ok(idsS.includes("hand_tfcc") && idsS.includes("hand_soft_tissues"));
  assert.ok(!idsS.includes("hand_bone_radius") && !idsS.includes("hand_organic_skin"));
});

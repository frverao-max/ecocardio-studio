/**
 * Pruebas F1-M01..M05 · Una prueba por articulación / grupo articular de la mano biomecánica.
 *
 * Verifica sobre `solveIsolatedArmHandFK` (`objetos/mano-biomecanica/cinematica-mano.mjs`):
 *  - Dentro de rango se acepta sin alterar.
 *  - Fuera de rango se limita exactamente al tope de `JOINT_ROM_SPECS`.
 *  - Las longitudes de los 22 huesos (húmero, cúbito, radio, 3 pulgar, 4×4 dedos 2–5) no cambian al mover.
 */

import test from "node:test";
import assert from "node:assert/strict";

import { solveIsolatedArmHandFK } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import {
  createNeutralHandJoints,
  JOINT_ROM_SPECS,
  DIP_PIP_COUPLING_RATIO,
  OPERATOR_BONE_PROFILES,
} from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";

const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function measureBoneLengths(fk) {
  const out = {
    humerus: dist3(fk.armBones.humerus.a, fk.armBones.humerus.b),
    ulna: dist3(fk.armBones.ulna.a, fk.armBones.ulna.b),
    radius: dist3(fk.armBones.radius.a, fk.armBones.radius.b),
  };
  for (const fkName of ["thumb", "index", "middle", "ring", "pinky"]) {
    fk.fingers[fkName].bones.forEach((b, i) => {
      out[`${fkName}_${i}`] = dist3(b.a, b.b);
    });
  }
  return out;
}

function assertBoneLengthsUnchanged(base, next, label, tol = 1e-5) {
  const keys = Object.keys(base);
  assert.equal(keys.length, 22, "Deben medirse los 22 huesos de la cadena brazo-mano");
  for (const k of keys) {
    const diff = Math.abs(base[k] - next[k]);
    assert.ok(diff <= tol, `${label}: hueso ${k} cambió de ${base[k].toFixed(5)} a ${next[k].toFixed(5)} cm (Δ=${diff.toExponential(2)})`);
  }
}

function assertFramesMatch(fA, fB, label, tol = 1e-6) {
  for (const axis of ["x", "y", "z"]) {
    const diff = dist3(fA[axis], fB[axis]);
    assert.ok(diff <= tol, `${label}: eje ${axis} difiere (${diff.toExponential(2)})`);
  }
}

function frameRelativePoint(frame, worldPt) {
  const dx = worldPt[0] - frame.origin[0];
  const dy = worldPt[1] - frame.origin[1];
  const dz = worldPt[2] - frame.origin[2];
  return [
    dx * frame.x[0] + dy * frame.x[1] + dz * frame.x[2],
    dx * frame.y[0] + dy * frame.y[1] + dz * frame.y[2],
    dx * frame.z[0] + dy * frame.z[1] + dz * frame.z[2],
  ];
}

test("F1-M01 · Muñeca (flexo-extensión y desviación radial/cubital)", () => {
  const neutral = solveIsolatedArmHandFK(createNeutralHandJoints());
  const baseLens = measureBoneLengths(neutral);

  // Dentro de rango: se acepta y rota el marco de la muñeca
  const inFlex = solveIsolatedArmHandFK(createNeutralHandJoints({ wristFlexExt: 35, wristRadUln: -15 }));
  assert.equal(inFlex.joints.wristFlexExt, 35);
  assert.equal(inFlex.joints.wristRadUln, -15);
  assert.ok(dist3(inFlex.frames.wrist.y, neutral.frames.wrist.y) > 0.4, "Flexión +35° / desv. radial -15° debe rotar muñeca");
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(inFlex), "muñeca inFlex");

  const inExt = solveIsolatedArmHandFK(createNeutralHandJoints({ wristFlexExt: -45, wristRadUln: 25 }));
  assert.equal(inExt.joints.wristFlexExt, -45);
  assert.equal(inExt.joints.wristRadUln, 25);
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(inExt), "muñeca inExt");

  // Fuera de rango: se limita al tope de JOINT_ROM_SPECS y produce el mismo marco que el tope
  const feMax = JOINT_ROM_SPECS.wristFlexExt.max;
  const feMin = JOINT_ROM_SPECS.wristFlexExt.min;
  const ruMax = JOINT_ROM_SPECS.wristRadUln.max;
  const ruMin = JOINT_ROM_SPECS.wristRadUln.min;

  const atFeMax = solveIsolatedArmHandFK(createNeutralHandJoints({ wristFlexExt: feMax }));
  const overFeMax = solveIsolatedArmHandFK(createNeutralHandJoints({ wristFlexExt: 140 }));
  assert.equal(overFeMax.joints.wristFlexExt, feMax);
  assertFramesMatch(overFeMax.frames.wrist, atFeMax.frames.wrist, "wristFlexExt +140→max");
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(overFeMax), "muñeca +140");

  const underFeMin = solveIsolatedArmHandFK(createNeutralHandJoints({ wristFlexExt: -120 }));
  assert.equal(underFeMin.joints.wristFlexExt, feMin);
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(underFeMin), "muñeca -120");

  const overRuMax = solveIsolatedArmHandFK(createNeutralHandJoints({ wristRadUln: 90 }));
  const atRuMax = solveIsolatedArmHandFK(createNeutralHandJoints({ wristRadUln: ruMax }));
  assert.equal(overRuMax.joints.wristRadUln, ruMax);
  assertFramesMatch(overRuMax.frames.wrist, atRuMax.frames.wrist, "wristRadUln +90→max");
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(overRuMax), "muñeca radUln +90");

  const underRuMin = solveIsolatedArmHandFK(createNeutralHandJoints({ wristRadUln: -60 }));
  assert.equal(underRuMin.joints.wristRadUln, ruMin);
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(underRuMin), "muñeca radUln -60");
});

test("F1-M02 · Prono-supinación (radio y cúbito)", () => {
  const neutral = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: 0 }));
  const baseLens = measureBoneLengths(neutral);
  assert.ok(Math.abs(baseLens.radius - OPERATOR_BONE_PROFILES.promedio.radius) < 1e-6, "Radio por defecto debe medir 24.4 cm");

  // Dentro de rango
  const pMin = JOINT_ROM_SPECS.forearmPronoSup.min;
  const pMax = JOINT_ROM_SPECS.forearmPronoSup.max;
  for (const ang of [-60, 0, 60]) {
    const r = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: ang }));
    assert.equal(r.joints.forearmPronoSup, ang);
    assertBoneLengthsUnchanged(baseLens, measureBoneLengths(r), `prono ${ang}°`);
  }

  // Cúbito fijo respecto al codo; radio distal rota > 2 cm entre -85° y +85°
  const pron = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: pMin }));
  const sup = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: pMax }));
  const ulnaRelPron = frameRelativePoint(pron.frames.elbow, pron.armBones.ulna.b);
  const ulnaRelSup = frameRelativePoint(sup.frames.elbow, sup.armBones.ulna.b);
  const radRelPron = frameRelativePoint(pron.frames.elbow, pron.armBones.radius.b);
  const radRelSup = frameRelativePoint(sup.frames.elbow, sup.armBones.radius.b);
  assert.ok(dist3(ulnaRelPron, ulnaRelSup) < 1e-5, "El cúbito debe permanecer fijo respecto al codo");
  assert.ok(dist3(radRelPron, radRelSup) > 2.0, "El radio distal debe orbitar > 2 cm entre pronación y supinación");
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(pron), "prono -85°");
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(sup), "sup +85°");

  // Fuera de rango: +150° → +85°, -150° → -85°
  const overSup = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: 150 }));
  const overPron = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: -150 }));
  assert.equal(overSup.joints.forearmPronoSup, pMax);
  assert.equal(overPron.joints.forearmPronoSup, pMin);
  assertFramesMatch(overSup.frames.wrist, sup.frames.wrist, "forearmPronoSup +150→+85");
  assertFramesMatch(overPron.frames.wrist, pron.frames.wrist, "forearmPronoSup -150→-85");

  // Perfil "hombre" (Quddusi 2026, PMID 42666922): radio rígido = 26.57 cm en ambos extremos
  const hombrePron = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: pMin }), { operatorProfile: "hombre" });
  const hombreSup = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: pMax }), { operatorProfile: "hombre" });
  const rHombrePron = dist3(hombrePron.armBones.radius.a, hombrePron.armBones.radius.b);
  const rHombreSup = dist3(hombreSup.armBones.radius.a, hombreSup.armBones.radius.b);
  assert.ok(Math.abs(rHombrePron - OPERATOR_BONE_PROFILES.hombre.radius) < 1e-5, "Radio perfil hombre (pronado) debe medir 26.57 cm");
  assert.ok(Math.abs(rHombreSup - OPERATOR_BONE_PROFILES.hombre.radius) < 1e-5, "Radio perfil hombre (supinado) debe medir 26.57 cm");
});

test("F1-M03 · Pulgar (CMC silla de montar, MCF, IF)", () => {
  const neutral = solveIsolatedArmHandFK(createNeutralHandJoints());
  const baseLens = measureBoneLengths(neutral);

  // Dentro de rango (oposición automática apagada para probar CMC pronación independiente)
  const inside = solveIsolatedArmHandFK(
    createNeutralHandJoints({
      cmcAutoOpposition: false,
      thumb: { cmcFlex: 30, cmcAbd: 40, cmcPron: 25, mcpFlex: 35, ipFlex: 50 },
    })
  );
  assert.deepEqual(inside.fingers.thumb.angles, {
    cmcFlex: 30,
    cmcAbd: 40,
    cmcPron: 25,
    mcpFlex: 35,
    ipFlex: 50,
  });
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(inside), "pulgar dentro de rango");

  // Fuera de rango (máximos)
  const over = solveIsolatedArmHandFK(
    createNeutralHandJoints({
      cmcAutoOpposition: false,
      thumb: { cmcFlex: 120, cmcAbd: 120, cmcPron: 120, mcpFlex: 120, ipFlex: 140 },
    })
  );
  assert.equal(over.fingers.thumb.angles.cmcFlex, JOINT_ROM_SPECS.thumbCmcFlex.max);
  assert.equal(over.fingers.thumb.angles.cmcAbd, JOINT_ROM_SPECS.thumbCmcAbd.max);
  assert.equal(over.fingers.thumb.angles.cmcPron, 60);
  assert.equal(over.fingers.thumb.angles.mcpFlex, JOINT_ROM_SPECS.thumbMcpFlex.max);
  assert.equal(over.fingers.thumb.angles.ipFlex, JOINT_ROM_SPECS.thumbIpFlex.max);
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(over), "pulgar sobre tope");

  // Fuera de rango (mínimos)
  const under = solveIsolatedArmHandFK(
    createNeutralHandJoints({
      cmcAutoOpposition: false,
      thumb: { cmcFlex: -90, cmcAbd: -30, cmcPron: -20, mcpFlex: -40, ipFlex: -50 },
    })
  );
  assert.equal(under.fingers.thumb.angles.cmcFlex, JOINT_ROM_SPECS.thumbCmcFlex.min);
  assert.equal(under.fingers.thumb.angles.cmcAbd, JOINT_ROM_SPECS.thumbCmcAbd.min);
  assert.equal(under.fingers.thumb.angles.cmcPron, 0);
  assert.equal(under.fingers.thumb.angles.mcpFlex, JOINT_ROM_SPECS.thumbMcpFlex.min);
  assert.equal(under.fingers.thumb.angles.ipFlex, JOINT_ROM_SPECS.thumbIpFlex.min);
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(under), "pulgar bajo tope");
});

test("F1-M04 · Dedos 2–5 (MCF, IFP, IFD)", () => {
  const neutral = solveIsolatedArmHandFK(createNeutralHandJoints());
  const baseLens = measureBoneLengths(neutral);
  const fKeys = ["index", "middle", "ring", "pinky"];

  // Dentro de rango (incluye extensión MCF -20° habilitada por B K 2024, PMID 39345665)
  const extIn = solveIsolatedArmHandFK(
    createNeutralHandJoints({
      sorlCoupling: false,
      index: { mcpFlex: -20, mcpAbd: 12, pipFlex: 80, dipFlex: 60 },
      middle: { mcpFlex: 70, mcpAbd: -12, pipFlex: 80, dipFlex: 60 },
      ring: { mcpFlex: -20, mcpAbd: 12, pipFlex: 80, dipFlex: 60 },
      pinky: { mcpFlex: 70, mcpAbd: -12, pipFlex: 80, dipFlex: 60 },
    })
  );
  assert.equal(extIn.fingers.index.angles.mcpFlex, -20);
  assert.equal(extIn.fingers.index.angles.mcpAbd, 12);
  assert.equal(extIn.fingers.index.angles.pipFlex, 80);
  assert.equal(extIn.fingers.index.angles.dipFlex, 60);
  assert.equal(extIn.fingers.middle.angles.mcpFlex, 70);
  assert.equal(extIn.fingers.middle.angles.mcpAbd, -12);
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(extIn), "dedos dentro de rango");

  // Fuera de rango (máximos y mínimos) en los 4 dedos
  const highCfg = { sorlCoupling: false };
  const lowCfg = { sorlCoupling: false };
  for (const fk of fKeys) {
    highCfg[fk] = { mcpFlex: 160, mcpAbd: 50, pipFlex: 160, dipFlex: 140 };
    lowCfg[fk] = { mcpFlex: -60, mcpAbd: -50, pipFlex: -30, dipFlex: -30 };
  }
  const over = solveIsolatedArmHandFK(createNeutralHandJoints(highCfg));
  const under = solveIsolatedArmHandFK(createNeutralHandJoints(lowCfg));
  for (const fk of fKeys) {
    assert.equal(over.fingers[fk].angles.mcpFlex, JOINT_ROM_SPECS.fingerMcpFlex.max);
    assert.equal(over.fingers[fk].angles.mcpAbd, JOINT_ROM_SPECS.fingerMcpAbd.max);
    assert.equal(over.fingers[fk].angles.pipFlex, JOINT_ROM_SPECS.fingerPipFlex.max);
    assert.equal(over.fingers[fk].angles.dipFlex, JOINT_ROM_SPECS.fingerDipFlex.max);

    assert.equal(under.fingers[fk].angles.mcpFlex, JOINT_ROM_SPECS.fingerMcpFlex.min); // -22°
    assert.equal(under.fingers[fk].angles.mcpAbd, JOINT_ROM_SPECS.fingerMcpAbd.min);
    assert.equal(under.fingers[fk].angles.pipFlex, JOINT_ROM_SPECS.fingerPipFlex.min);
    assert.equal(under.fingers[fk].angles.dipFlex, JOINT_ROM_SPECS.fingerDipFlex.min);
  }
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(over), "dedos sobre tope");
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(under), "dedos bajo tope");
});

test("F1-M05 · Acoples articulares (IFD = 0.76·IFP y oposición conjunta CMC)", () => {
  const neutral = solveIsolatedArmHandFK(createNeutralHandJoints());
  const baseLens = measureBoneLengths(neutral);

  // Acople flexor IFD = 0.76 · IFP (Hahn 1995, PMID 8543884)
  assert.equal(DIP_PIP_COUPLING_RATIO, 0.76);
  const cases = [
    [0, 0],
    [50, 38.0],
    [90, 68.4],
    [105, 79.8],
  ];
  for (const [pip, expectedDip] of cases) {
    const r = solveIsolatedArmHandFK(
      createNeutralHandJoints({
        sorlCoupling: true,
        index: { mcpFlex: 30, mcpAbd: 0, pipFlex: pip, dipFlex: 5 }, // dipFlex manual debe ignorarse
      })
    );
    assert.ok(
      Math.abs(r.fingers.index.angles.dipFlex - expectedDip) < 0.05,
      `PIP=${pip}° debe acoplar DIP=${expectedDip}° (obtenido ${r.fingers.index.angles.dipFlex}°)`
    );
    assertBoneLengthsUnchanged(baseLens, measureBoneLengths(r), `SORL PIP=${pip}`);
  }

  // Con sorlCoupling apagado, dipFlex manual se respeta
  const uncoupled = solveIsolatedArmHandFK(
    createNeutralHandJoints({
      sorlCoupling: false,
      index: { mcpFlex: 30, mcpAbd: 0, pipFlex: 90, dipFlex: 12 },
    })
  );
  assert.equal(uncoupled.fingers.index.angles.dipFlex, 12);

  // Oposición conjunta automática CMC del pulgar: clamp(0.55 * cmcAbd + 0.35 * cmcFlex, 0, 58)
  const autoOpp = solveIsolatedArmHandFK(
    createNeutralHandJoints({
      cmcAutoOpposition: true,
      thumb: { cmcFlex: 40, cmcAbd: 50, cmcPron: 0, mcpFlex: 10, ipFlex: 10 },
    })
  );
  assert.ok(Math.abs(autoOpp.fingers.thumb.angles.cmcPron - 41.5) < 0.1, "0.55*50 + 0.35*40 = 41.5°");
  assertBoneLengthsUnchanged(baseLens, measureBoneLengths(autoOpp), "CMC auto oposición");

  const autoOppSat = solveIsolatedArmHandFK(
    createNeutralHandJoints({
      cmcAutoOpposition: true,
      thumb: { cmcFlex: 50, cmcAbd: 60, cmcPron: 0, mcpFlex: 10, ipFlex: 10 },
    })
  );
  assert.ok(autoOppSat.fingers.thumb.angles.cmcPron <= 58, "Pronación conjunta CMC no debe superar 58°");

  const manualOpp = solveIsolatedArmHandFK(
    createNeutralHandJoints({
      cmcAutoOpposition: false,
      thumb: { cmcFlex: 40, cmcAbd: 50, cmcPron: 75, mcpFlex: 10, ipFlex: 10 },
    })
  );
  assert.equal(manualOpp.fingers.thumb.angles.cmcPron, 60, "Con auto-oposición apagada se respeta cmcPron limitado a 60°");
});

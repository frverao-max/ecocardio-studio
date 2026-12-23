/**
 * Pruebas M-PRO-25 · Naturalidad de dedos/meñique en Slide/Rotate/Tilt/Rock +
 * Acabado Cel-Shading oscuro no-encandilante y personalización gráfica
 * (`tests/m-pro-25-naturalidad-y-grafica.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import { PROBE_SPECS } from "../transductor/transductor-model.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { computeGripTargets } from "../objetos/mano-biomecanica/agarre-transductor-ik.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import {
  DEFAULT_PALETTE_ID,
  HAND_SKIN_TONES,
  LAB_PALETTES,
  CUSTOMIZABLE_STRUCTURES,
  applyToneGain,
  resolveLabPalette,
} from "../laboratorio-basico/paletas-y-atajos.mjs";
import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { solveIsolatedArmHandFK } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { parseFcoHandBinary, createFcoHandSkinInstance } from "../objetos/mano-biomecanica/fco-hand-skin.mjs";

const parsedFco = parseFcoHandBinary(
  fs.readFileSync(path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin"))
);

test("M-PRO-25 a: diferenciación D2/D4 en Rotate/Rock y soporte dinámico del meñique (D5)", () => {
  // Verificar objetivos diferenciados en Rotate y Rock (no rígidamente paralelos)
  const tRotPos = computeGripTargets("linear", "pencil", "right", true, { rotateDeg: 60 }, 0);
  const tRotNeg = computeGripTargets("linear", "pencil", "right", true, { rotateDeg: -60 }, 0);
  const d2RotX = tRotPos.fingers.index.localPoint[0] - tRotNeg.fingers.index.localPoint[0];
  const d4RotX = tRotPos.fingers.ring.localPoint[0] - tRotNeg.fingers.ring.localPoint[0];
  assert.ok(Math.abs(d2RotX - d4RotX) > 0.25, `D2 y D4 deben contra-rodar lateralmente en Rotate (${d2RotX.toFixed(3)} vs ${d4RotX.toFixed(3)})`);

  const tRockPos = computeGripTargets("linear", "pencil", "right", true, { rockDeg: 25 }, 0);
  const tRockNeg = computeGripTargets("linear", "pencil", "right", true, { rockDeg: -25 }, 0);
  const d2RockZ = tRockPos.fingers.index.localPoint[2] - tRockNeg.fingers.index.localPoint[2];
  const d4RockZ = tRockPos.fingers.ring.localPoint[2] - tRockNeg.fingers.ring.localPoint[2];
  assert.ok(d2RockZ > 0.3 && d4RockZ < -0.25, `D2/D4 deben balancearse en sentidos opuestos en Rock (${d2RockZ.toFixed(2)}, ${d4RockZ.toFixed(2)})`);

  // Verificar que pinkyBias adapta wantDipSkin y flexión entre -Tilt/+Tilt y -Rock/+Rock
  const tTiltNeg = computeGripTargets("linear", "pencil", "right", true, { tiltDeg: -35 }, 0);
  const tTiltPos = computeGripTargets("linear", "pencil", "right", true, { tiltDeg: 35 }, 0);
  assert.ok(
    tTiltNeg.fingers.pinky.pinkyBias.wantDipSkin < tTiltPos.fingers.pinky.pinkyBias.wantDipSkin,
    "D5 debe apoyar más plano en -Tilt que en +Tilt"
  );
  assert.ok(
    tTiltPos.fingers.pinky.pinkyBias.prefPipFlex >= tTiltNeg.fingers.pinky.pinkyBias.prefPipFlex + 12,
    "D5 debe articular activamente PIP entre -Tilt y +Tilt"
  );
  assert.ok(
    tRockPos.fingers.pinky.pinkyBias.wantDipSkin < tRockNeg.fingers.pinky.pinkyBias.wantDipSkin,
    "D5 debe adaptar altura DIP entre +Rock y -Rock"
  );

  // Verificar en cinemática completa sobre Plano 0 que D1–D5 articulan y D5 sigue apoyado
  const sf = new FlatPlaneSurfaceLevel0();
  const hrNeg = solveHandCoupledToTransducer(
    solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", tiltDeg: -30, rockDeg: -20, compressPct: 45 }), PROBE_SPECS.linear),
    "pencil",
    sf,
    { probeType: "linear", useFcoRig: true }
  );
  const hrPos = solveHandCoupledToTransducer(
    solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", tiltDeg: 30, rockDeg: 20, compressPct: 45 }), PROBE_SPECS.linear),
    "pencil",
    sf,
    { probeType: "linear", useFcoRig: true }
  );
  const pNeg = hrNeg.gripContacts.find((c) => c.fingerId === "pinky");
  const pPos = hrPos.gripContacts.find((c) => c.fingerId === "pinky");
  assert.ok(pNeg.skinSignedDistCm <= 0.65 && pPos.skinSignedDistCm <= 0.65, "D5 debe mantener soporte en piel en ambos extremos");
  const maxJointDelta = Math.max(
    Math.abs(hrPos.joints.pinky.mcpFlex - hrNeg.joints.pinky.mcpFlex),
    Math.abs(hrPos.joints.pinky.pipFlex - hrNeg.joints.pinky.pipFlex),
    Math.abs(hrPos.joints.pinky.mcpAbd - hrNeg.joints.pinky.mcpAbd)
  );
  assert.ok(maxJointDelta >= 12, `D5 debe articular activamente en Tilt/Rock combinado (maxΔ=${maxJointDelta.toFixed(1)}°)`);

  const hrTNeg = solveHandCoupledToTransducer(
    solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", tiltDeg: -30 }), PROBE_SPECS.linear),
    "pencil",
    sf,
    { probeType: "linear", useFcoRig: true }
  );
  const hrTPos = solveHandCoupledToTransducer(
    solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", tiltDeg: 30 }), PROBE_SPECS.linear),
    "pencil",
    sf,
    { probeType: "linear", useFcoRig: true }
  );
  assert.ok(
    Math.abs(hrTPos.joints.pinky.pipFlex - hrTNeg.joints.pinky.pipFlex) >= 25,
    `D5 debe articular PIP en Tilt puro (${hrTNeg.joints.pinky.pipFlex} -> ${hrTPos.joints.pinky.pipFlex})`
  );
});

test("M-PRO-25 b: paletas oscuras no-encandilantes, tonos de piel Cel y control de contorno", () => {
  assert.equal(DEFAULT_PALETTE_ID, "obsidiana_cel");
  assert.equal(CUSTOMIZABLE_STRUCTURES.length, 14);
  assert.ok(Object.keys(LAB_PALETTES).length >= 12, "Se esperan ≥ 12 paletas");
  assert.equal(HAND_SKIN_TONES.length, 5);

  for (const darkId of ["obsidiana_cel", "tinta_nocturna", "madera_estudio"]) {
    const p = resolveLabPalette(darkId);
    assert.equal(p.isLight, false, `${darkId} debe ser oscuro`);
    assert.ok(p.clearColor[0] < 0.20 && p.clearColor[1] < 0.20 && p.clearColor[2] < 0.22, `${darkId} debe tener fondo oscuro descansado`);
    assert.ok(p.rgbByStructure.skin[0] < 0.80, `${darkId} debe usar piel no-pálida`);
  }

  const dim = applyToneGain([0.8, 0.6, 0.4], 0.8);
  const bri = applyToneGain([0.8, 0.6, 0.4], 1.1);
  assert.ok(dim[0] < bri[0] && bri[0] <= 1 && dim.every(Number.isFinite));

  const palDim = resolveLabPalette("obsidiana_cel", {}, { brightnessScale: 0.8 });
  const palBase = resolveLabPalette("obsidiana_cel");
  assert.ok(palDim.rgbByStructure.bone[0] < palBase.rgbByStructure.bone[0]);

  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const skin = createFcoHandSkinInstance(parsedFco);
  const itemsOn = buildHandBiomechanicsDrawItems(fk, {
    fcoHandSkin: skin,
    useFcoMesh: true,
    skinOutline: true,
    skinShininess: 18,
    layers: { bones: true, joints: true, skin: true, skinTranslucent: true },
  });
  const skinOn = itemsOn.find((i) => i.id === "hand_fco_skin");
  assert.equal(skinOn?.noOutline, false, "skinOutline: true debe activar contorno Cel en piel translúcida");
  assert.equal(skinOn?.shininess, 18);
});

test("M-PRO-25 c: wiring UI de gráfica oscura, estilos, iluminación y anti-caché mpro25", () => {
  const html = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  const js = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  for (const token of [
    'id="btn-comfort-dark"',
    'id="btn-comfort-light"',
    'data-render-style="studio"',
    'data-light-preset="dramatic"',
    'id="sl-scene-brightness"',
    'id="skin-tone-row"',
    'id="sl-skin-shininess"',
    'id="chk-skin-outline"',
  ]) {
    assert.ok(html.includes(token), `index.html debe incluir ${token}`);
  }
  assert.match(html, /lab-basico\.js\?v=2026\d{4}mpro\d+/, "index.html debe cargar lab-basico.js con versión mpro");
  assert.match(js, /eco-lab-palette-v2/, "lab-basico.js debe usar eco-lab-palette-v2");
  assert.match(js, /paletas-y-atajos\.mjs\?v=2026\d{4}mpro\d+/, "lab-basico.js debe importar paletas-y-atajos.mjs con versión mpro");
  assert.match(js, /lightPreset: labState\.lightPreset/, "lab-basico.js debe aplicar lightPreset dinámico");
});

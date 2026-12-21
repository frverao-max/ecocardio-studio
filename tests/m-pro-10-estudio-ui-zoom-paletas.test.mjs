/**
 * Pruebas M-PRO-10 (`tests/m-pro-10-estudio-ui-zoom-paletas.test.mjs`).
 *
 * Verifica:
 *   a) 9 paletas sobrias editoriales y 14 estructuras personalizables.
 *   b) Color personalizado por estructura (Nivel 2) aplicado exactamente en los drawItems 3D.
 *   c) Zoom logarítmico continuo de 1.5 cm (macro) a 120 cm (panorámico).
 *   d) Atajos de teclado lógicos respetando límites fisiológicos/SE(3) y modo fino (Shift).
 */

import test from "node:test";
import assert from "node:assert/strict";

import {
  LAB_PALETTES,
  CUSTOMIZABLE_STRUCTURES,
  KEYBOARD_SHORTCUTS,
  resolveLabPalette,
  computeLogZoomDistance,
  applyKeyboardMechanicStep,
} from "../laboratorio-basico/paletas-y-atajos.mjs";
import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { solveIsolatedArmHandFK } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";

const approxColor = (a, b, eps = 0.01) =>
  Math.abs(a[0] - b[0]) < eps && Math.abs(a[1] - b[1]) < eps && Math.abs(a[2] - b[2]) < eps;

test("M-PRO-10 a) 9 paletas sobrias, 14 estructuras personalizables y catálogo de atajos", () => {
  const palIds = Object.keys(LAB_PALETTES);
  assert.ok(palIds.length >= 9, `Se esperaban ≥ 9 paletas, hay ${palIds.length}`);
  assert.equal(CUSTOMIZABLE_STRUCTURES.length, 14);
  assert.ok(KEYBOARD_SHORTCUTS.length >= 14);

  for (const id of palIds) {
    const resolved = resolveLabPalette(id);
    assert.ok(resolved.clearColor.length === 4);
    for (const s of CUSTOMIZABLE_STRUCTURES) {
      const rgb = resolved.rgbByStructure[s.id];
      assert.ok(Array.isArray(rgb) && rgb.length === 3, `Falta RGB para ${id}.${s.id}`);
      for (const c of rgb) assert.ok(c >= 0 && c <= 1, `Canal fuera de rango en ${id}.${s.id}`);
    }
  }
});

test("M-PRO-10 b) Nivel 2 (color personalizado por estructura) se refleja en los drawItems 3D", () => {
  const custom = {
    bone: "#ff0000",
    radius: "#00ff00",
    ligament: "#0000ff",
    flexorTendon: "#ffcc00",
    tfcc: "#ff00ff",
  };
  const pal = resolveLabPalette("netter", custom);
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const items = buildHandBiomechanicsDrawItems(fk, {
    showArm: true,
    showUpperArm: false,
    theme: "paper",
    colorOverrides: pal.rgbByStructure,
    layers: { bones: true, joints: true, ligaments: true, tendons: true, softTissues: true, skin: false },
  });

  const findColor = (id) => items.find((x) => x.id === id)?.color3D;
  assert.ok(approxColor(findColor("hand_bones_main"), [1, 0, 0]), "bone override no aplicado");
  assert.ok(approxColor(findColor("hand_bone_radius"), [0, 1, 0]), "radius override no aplicado");
  assert.ok(approxColor(findColor("netter_wrist_ligaments"), [0, 0, 1]), "ligament override no aplicado");
  assert.ok(approxColor(findColor("netter_flexor_tendons"), [1, 0.8, 0]), "flexorTendon override no aplicado");
  assert.ok(approxColor(findColor("hand_tfcc"), [1, 0, 1]), "tfcc override no aplicado");
});

test("M-PRO-10 c) Zoom logarítmico continuo entre 1.5 cm (macro) y 120 cm (panorámico)", () => {
  let d = 22.0;
  for (let i = 0; i < 60; i++) d = computeLogZoomDistance(d, -120);
  assert.equal(d, 1.5, "Debe llegar exactamente al macro de 1.5 cm");

  const fineStep = Math.abs(computeLogZoomDistance(2.0, -100) - 2.0);
  const farStep = Math.abs(computeLogZoomDistance(80.0, -100) - 80.0);
  assert.ok(fineStep < 0.3, `Paso macro demasiado brusco: ${fineStep.toFixed(3)} cm`);
  assert.ok(farStep > fineStep * 10, "En panorámico debe avanzar más rápido que en macro");

  d = 22.0;
  for (let i = 0; i < 60; i++) d = computeLogZoomDistance(d, 120);
  assert.equal(d, 120, "Debe llegar exactamente al panorámico de 120 cm");
});

test("M-PRO-10 d) Atajos de teclado lógicos respetan límites y ajuste fino (Shift)", () => {
  const state = {
    slideSliderA: 0,
    slideSliderB: 0,
    showCutPlane: true,
    tx: { rotateDeg: 0, tiltDeg: 0, rockDeg: 0, compressPct: 10, useGel: true },
    handJoints: createNeutralHandJoints(),
    handLayers: { bones: true, joints: true, ligaments: true, tendons: true, softTissues: true, skin: true, skinTranslucent: true },
  };

  applyKeyboardMechanicStep(state, "s", 2, -1);
  assert.ok(state.slideSliderA > 0 && state.slideSliderB < 0);
  applyKeyboardMechanicStep(state, "s", 0, 0, { reset: true });
  assert.equal(state.slideSliderA, 0);

  applyKeyboardMechanicStep(state, "r", 1, 0);
  assert.equal(state.tx.rotateDeg, 5);
  applyKeyboardMechanicStep(state, "r", 1, 0, { fine: true });
  assert.equal(state.tx.rotateDeg, 6);

  applyKeyboardMechanicStep(state, "t", 50, 0);
  assert.equal(state.tx.tiltDeg, 45);
  applyKeyboardMechanicStep(state, "k", -50, 0);
  assert.equal(state.tx.rockDeg, -35);
  applyKeyboardMechanicStep(state, "c", 0, 50);
  assert.equal(state.tx.compressPct, 100);

  applyKeyboardMechanicStep(state, "q");
  assert.equal(state.handJoints.forearmPronoSup, -5);
  applyKeyboardMechanicStep(state, "e");
  assert.equal(state.handJoints.forearmPronoSup, 0);
  applyKeyboardMechanicStep(state, "w", 0, 2);
  assert.equal(state.handJoints.wristFlexExt, 8);
  applyKeyboardMechanicStep(state, "u", -2, 0);
  assert.equal(state.handJoints.wristRadUln, -6);
  applyKeyboardMechanicStep(state, "a", 0, 2);
  assert.equal(state.handJoints.palmarArch, 10);

  applyKeyboardMechanicStep(state, "3");
  assert.equal(state.handLayers.ligaments, false);
  applyKeyboardMechanicStep(state, "g");
  assert.equal(state.tx.useGel, false);
  applyKeyboardMechanicStep(state, "p");
  assert.equal(state.showCutPlane, false);
});

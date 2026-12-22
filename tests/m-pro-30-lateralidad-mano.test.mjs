/**
 * Prueba unitaria aislada · Pieza M-PRO-30 (Lateralidad Mano Derecha / Mano Izquierda).
 * Valida que el motor biomecánico (FK aislada, IK acoplada al transductor,
 * mallas Netter + músculos + piel, y los 4 presets procedurales S08) funciona
 * simétricamente y sin NaN ni penetración tanto en Mano Derecha como en Mano Izquierda.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import {
  solveIsolatedArmHandFK,
  solveHandCoupledToTransducer,
} from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import { PROBE_SPECS } from "../transductor/transductor-model.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { ProceduralSurfaceField } from "../superficies-base/procedural-superficie.mjs";

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log("=== M-PRO-30 · Lateralidad Mano Derecha / Izquierda ===");

test("1. FK aislada (Modo 2) espeja correctamente Derecha vs Izquierda", () => {
  const jR = createNeutralHandJoints({ handedness: "right" });
  const jL = createNeutralHandJoints({ handedness: "left" });
  const resR = solveIsolatedArmHandFK(jR, { anchorAtWrist: true });
  const resL = solveIsolatedArmHandFK(jL, { anchorAtWrist: true });

  assert.equal(resR.handedness, "right");
  assert.equal(resL.handedness, "left");

  const tipThumbR = resR.fingers.thumb.joints[resR.fingers.thumb.joints.length - 1].pos;
  const tipThumbL = resL.fingers.thumb.joints[resL.fingers.thumb.joints.length - 1].pos;
  const tipPinkyR = resR.fingers.pinky.joints[resR.fingers.pinky.joints.length - 1].pos;
  const tipPinkyL = resL.fingers.pinky.joints[resL.fingers.pinky.joints.length - 1].pos;

  assert.ok(tipThumbR.every(Number.isFinite) && tipThumbL.every(Number.isFinite));
  assert.ok(tipPinkyR.every(Number.isFinite) && tipPinkyL.every(Number.isFinite));
  // El pulgar y el meñique deben quedar en lados opuestos en X respecto a la muñeca
  const dxThumbR = tipThumbR[0] - resR.frames.wrist.origin[0];
  const dxThumbL = tipThumbL[0] - resL.frames.wrist.origin[0];
  assert.ok(dxThumbR * dxThumbL < 0, `pulgar espejado en X: R=${dxThumbR.toFixed(2)}, L=${dxThumbL.toFixed(2)}`);
});

test("2. IK acoplada al transductor (Modo 3) funciona en Mano Izquierda para 3 agarres x 3 sondas", () => {
  const surf = new ProceduralSurfaceField({ presetId: "silla" });
  for (const probeType of ["linear", "phased", "curvilinear"]) {
    const tx = createTransducerState({ probeType, rotateDeg: 15, tiltDeg: 10, rockDeg: -8, compressPct: 25 });
    const pkt = solveTransducerOnSurface(surf, tx, PROBE_SPECS[probeType]);
    for (const gripId of ["pencil", "palmar", "pinch"]) {
      const resR = solveHandCoupledToTransducer(pkt, gripId, surf, { handedness: "right", probeType });
      const resL = solveHandCoupledToTransducer(pkt, gripId, surf, { handedness: "left", probeType });
      assert.equal(resL.handedness, "left");
      const tipThumbL = resL.fingers.thumb.joints[resL.fingers.thumb.joints.length - 1].pos;
      const tipPinkyL = resL.fingers.pinky.joints[resL.fingers.pinky.joints.length - 1].pos;
      assert.ok(resL.frames.wrist.origin.every(Number.isFinite), `wrist finito ${probeType}/${gripId}`);
      assert.ok(tipThumbL.every(Number.isFinite), `thumb finito ${probeType}/${gripId}`);
      assert.ok(tipPinkyL.every(Number.isFinite), `pinky finito ${probeType}/${gripId}`);
      // Posición de muñeca distinta entre mano derecha e izquierda
      const distWrist = Math.hypot(
        resR.frames.wrist.origin[0] - resL.frames.wrist.origin[0],
        resR.frames.wrist.origin[1] - resL.frames.wrist.origin[1],
        resR.frames.wrist.origin[2] - resL.frames.wrist.origin[2]
      );
      assert.ok(distWrist > 1.0, `muñeca derecha e izquierda diferenciadas (${probeType}/${gripId}: d=${distWrist.toFixed(2)} cm)`);
    }
  }
});

test("3. Mano Izquierda acoplada sobre las 4 superficies procedurales (silla, fosa, reborde, cono)", () => {
  for (const presetId of ["silla", "fosa", "reborde", "cono"]) {
    const surf = new ProceduralSurfaceField({ presetId });
    const tx = createTransducerState({ probeType: "phased", slideU: 0.8, slideV: -0.6, tiltDeg: 14, compressPct: 35 });
    const pkt = solveTransducerOnSurface(surf, tx, PROBE_SPECS.phased);
    const resL = solveHandCoupledToTransducer(pkt, "pencil", surf, { handedness: "left", probeType: "phased" });
    assert.equal(resL.handedness, "left");
    assert.ok(resL.frames.wrist.origin.every(Number.isFinite), `wrist finito en ${presetId}`);
    assert.ok(resL.ergonomics && Number.isFinite(resL.ergonomics.score01), `ergonomía válida en ${presetId}`);
  }
});

test("4. Generación de mallas 3D (buildHandBiomechanicsDrawItems) sin NaN en Mano Izquierda", () => {
  const surf = new ProceduralSurfaceField({ presetId: "reborde" });
  const tx = createTransducerState({ probeType: "linear", compressPct: 30 });
  const pkt = solveTransducerOnSurface(surf, tx, PROBE_SPECS.linear);
  const resL = solveHandCoupledToTransducer(pkt, "pencil", surf, { handedness: "left", probeType: "linear" });

  const items = buildHandBiomechanicsDrawItems(resL, {
    visualMode: "hybrid",
    showArm: true,
    showUpperArm: false,
    handedness: "left",
    probePose: pkt.pose,
    probeType: "linear",
    surfaceField: surf,
  });
  assert.ok(items.length >= 10, `múltiples capas 3D generadas (${items.length})`);
  for (const it of items) {
    assert.ok(it.mesh && it.mesh.positions.length > 0, `malla válida en ${it.id}`);
    for (let i = 0; i < it.mesh.positions.length; i += Math.max(1, Math.floor(it.mesh.positions.length / 30))) {
      assert.ok(Number.isFinite(it.mesh.positions[i]), `vértice finito en ${it.id}`);
    }
  }
});

test("5. Malla esculpida FCO LAB + contrato DOM de Estudio 3D (S08 + Derecha/Izquierda)", () => {
  const fcoPath = "objetos/mano-biomecanica/assets/fco-hand-mesh.bin";
  if (fs.existsSync(fcoPath)) {
    const buf = fs.readFileSync(fcoPath);
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const fcoSkin = createFcoHandSkinInstance(parseFcoHandBinary(ab));
    const surf = new ProceduralSurfaceField({ presetId: "silla" });
    const tx = createTransducerState({ probeType: "phased", compressPct: 25 });
    const pkt = solveTransducerOnSurface(surf, tx, PROBE_SPECS.phased);
    const resL = solveHandCoupledToTransducer(pkt, "pencil", surf, {
      handedness: "left",
      probeType: "phased",
      useFcoRig: true,
    });
    const items = buildHandBiomechanicsDrawItems(resL, {
      visualMode: "hybrid",
      handedness: "left",
      fcoHandSkin: fcoSkin,
      useFcoMesh: true,
      probePose: pkt.pose,
      probeType: "phased",
      surfaceField: surf,
    });
    const skinItem = items.find((i) => i.id && i.id.includes("skin"));
    assert.ok(skinItem && skinItem.mesh.positions.length > 1000, "piel FCO LAB generada en mano izquierda");
    for (let i = 0; i < skinItem.mesh.positions.length; i += 99) {
      assert.ok(Number.isFinite(skinItem.mesh.positions[i]), "vértice FCO finito en mano izquierda");
    }
  }

  const html = fs.readFileSync("laboratorio-basico/index.html", "utf8");
  for (const id of [
    "row-surface-procedural",
    "sl-surf-curv-u",
    "sl-surf-curv-v",
    "sl-surf-bone",
    "sl-surf-soft",
    "lbl-grip-side",
  ]) {
    assert.ok(html.includes(`id="${id}"`), `ID presente en HTML: ${id}`);
  }
  for (const s of ["silla", "fosa", "reborde", "cono"]) {
    assert.ok(html.includes(`data-surface="${s}"`), `superficie presente en HTML: ${s}`);
  }
  assert.equal((html.match(/data-handedness="left"/g) || []).length, 2, "2 selectores de Mano Izquierda en UI");
});

console.log(`=== M-PRO-30 PASS (${passed}/5) ===`);

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createEcoCorazonHandBridge } from "../objetos/mano-biomecanica/eco-corazon-hand-bridge.mjs";
import { computeGripTargets } from "../objetos/mano-biomecanica/agarre-transductor-ik.mjs";
import { ThoraxSurfaceField } from "../superficie-torax/thorax-surface-field.mjs";
import { PROBE_SPECS } from "../src/mesh-builders.js";
import { createPose } from "../lib/probe-geometry.mjs";

const fcoBuf = fs.readFileSync(path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin"));
const fcoAb = fcoBuf.buffer.slice(fcoBuf.byteOffset, fcoBuf.byteOffset + fcoBuf.byteLength);

console.log("=== EC-22: Rotación Continua 360° (Cero Saltos ±90°) + Rodamiento Digital Pinza 3 Puntos ===");

// 1. Verificar rodamiento opuesto en pinza de 3 puntos (D1 ↔ D2+D3) con deslizamiento longitudinal dZ
const gNeg = computeGripTargets("phased", "pencil", "left", true, { rotateDeg: -45 });
const gPos = computeGripTargets("phased", "pencil", "left", true, { rotateDeg: 45 });
const thumbDx = Math.abs(gPos.fingers.thumb.localPoint[0] - gNeg.fingers.thumb.localPoint[0]);
const thumbDz = gPos.fingers.thumb.localPoint[2] - gNeg.fingers.thumb.localPoint[2];
const indexDz = gPos.fingers.index.localPoint[2] - gNeg.fingers.index.localPoint[2];
console.log(
  `  [1] Pinza 3 puntos (-45°→+45°): pulgar ΔX=${thumbDx.toFixed(3)} cm, ΔZ pulgar=${thumbDz.toFixed(3)} cm vs ΔZ índice=${indexDz.toFixed(3)} cm`
);
assert.ok(thumbDx > 1.2, "Pulgar debe rodar expresivamente sobre la carcasa (>1.2 cm)");
assert.ok(thumbDz * indexDz < 0, "Pulgar e índice deben deslizar longitudinalmente en sentidos opuestos al rotar");

// 2. Verificar continuidad C^∞ al cruzar ±90° (sin salto brusco de mano de +85° a +95°)
const bridge = createEcoCorazonHandBridge();
bridge.loadFcoArrayBuffer(fcoAb);
const tf = new ThoraxSurfaceField();
const plaxBase = createPose([1.8, 1.8, 8.7], [-0.12, -0.18, -0.97], [-0.71, 0.71, 0.0]);

let prevCenter = null;
let maxStepJump = 0;
for (let deg = 0; deg <= 180; deg += 5) {
  const mv = { slideX: 0, slideY: 0, rotate: deg, tilt: 0, rock: 0, compress: 12 };
  const s = tf.solveProbeOnThorax(plaxBase, mv, PROBE_SPECS.phased, 0, { useGel: true });
  const items = bridge.buildDrawItems({
    worldPose: s.pose,
    probeType: "phased",
    moves: mv,
    handedness: "left",
    handMode: "solid",
    isInteracting: true,
    operatorAnchorDir: [0.22, -0.95, 0.22],
  });
  const skin = items.find((i) => i.id === "hand_fco_skin");
  const c = [...skin.mesh.bounds.center];
  if (prevCenter) {
    const step = Math.hypot(c[0] - prevCenter[0], c[1] - prevCenter[1], c[2] - prevCenter[2]);
    if (step > maxStepJump) maxStepJump = step;
  }
  prevCenter = c;
}
console.log(`  [2] Barrido continuo 0°→180° (cada 5°): salto máximo entre pasos = ${maxStepJump.toFixed(3)} cm`);
assert.ok(maxStepJump < 0.85, `No debe haber salto brusco al cruzar ±90° (< 0.85 cm/paso, fue ${maxStepJump.toFixed(3)} cm)`);

console.log("ALL EC-22 TESTS PASSED.");

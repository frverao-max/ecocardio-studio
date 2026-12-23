import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { createEcoCorazonHandBridge } from "../objetos/mano-biomecanica/eco-corazon-hand-bridge.mjs";
import { ThoraxSurfaceField } from "../superficie-torax/thorax-surface-field.mjs";
import { PROBE_SPECS } from "../src/mesh-builders.js";
import { createPose } from "../lib/probe-geometry.mjs";

const fcoBuf = fs.readFileSync(path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin"));
const fcoAb = fcoBuf.buffer.slice(fcoBuf.byteOffset, fcoBuf.byteOffset + fcoBuf.byteLength);

console.log("=== EC-21: Benchmark y Correctitud de Rendimiento (Tórax + Mano SE(3) + Transductor) ===");

const bridge = createEcoCorazonHandBridge();
bridge.loadFcoArrayBuffer(fcoAb);
const tf = new ThoraxSurfaceField();
const plaxBase = createPose([1.8, 1.8, 8.7], [-0.12, -0.18, -0.97], [-0.71, 0.71, 0.0]);

// Warmup JIT: 3 frames HD completos
for (let w = 0; w < 3; w++) {
  const mv = { slideX: w * 0.05, slideY: 0, rotate: w * 2, tilt: 0, rock: 0, compress: 12 };
  const s = tf.solveProbeOnThorax(plaxBase, mv, PROBE_SPECS.phased, 0, { useGel: true });
  bridge.buildDrawItems({
    worldPose: s.pose,
    probeType: "phased",
    moves: mv,
    handedness: "left",
    handMode: "solid",
    isInteracting: false,
    operatorAnchorDir: [0.22, -0.95, 0.22],
  });
}

// 1. Medir 15 frames de arrastre/transición sobre 4. Tórax con ruta rápida SE(3) (isInteracting: true)
const N = 15;
const tFast0 = performance.now();
let lastFastSkin = null;
for (let i = 1; i <= N; i++) {
  const mv = { slideX: i * 0.14, slideY: -i * 0.10, rotate: i * 1.2, tilt: i * 1.0, rock: i * 0.6, compress: 15 };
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
  lastFastSkin = items.find((it) => it.id === "hand_fco_skin");
}
const fastMs = (performance.now() - tFast0) / N;
assert.ok(lastFastSkin && Number.isFinite(lastFastSkin.mesh.bounds.center[0]), "Ruta rápida SE(3) debe mantener bounds válidos");

// 2. Frame de settle al soltar (isInteracting: false) debe ejecutar IK + skinning HD exacto
const mvEnd = { slideX: N * 0.14, slideY: -N * 0.10, rotate: N * 1.2, tilt: N * 1.0, rock: N * 0.6, compress: 15 };
const sEnd = tf.solveProbeOnThorax(plaxBase, mvEnd, PROBE_SPECS.phased, 0, { useGel: true });
const settleItems = bridge.buildDrawItems({
  worldPose: sEnd.pose,
  probeType: "phased",
  moves: mvEnd,
  handedness: "left",
  handMode: "solid",
  isInteracting: false,
  operatorAnchorDir: [0.22, -0.95, 0.22],
});
const skinSettle = settleItems.find((it) => it.id === "hand_fco_skin");
assert.ok(skinSettle && skinSettle.mesh._normalsDirty === true, "Al soltar (settle) debe restaurar normales HD exactas");

// 3. Comparar contra 15 frames HD completos sin ruta rápida
const tFull0 = performance.now();
for (let i = 1; i <= N; i++) {
  const mv = { slideX: i * 0.14, slideY: -i * 0.10, rotate: i * 1.2, tilt: i * 1.0, rock: i * 0.6, compress: 15 };
  const s = tf.solveProbeOnThorax(plaxBase, mv, PROBE_SPECS.phased, 0, { useGel: true });
  bridge.buildDrawItems({
    worldPose: s.pose,
    probeType: "phased",
    moves: mv,
    handedness: "left",
    handMode: "solid",
    isInteracting: false,
    operatorAnchorDir: [0.22, -0.95, 0.22],
  });
}
const fullMs = (performance.now() - tFull0) / N;
const speedupX = (fullMs / Math.max(0.05, fastMs)).toFixed(1);
console.log(`  [1] Mano + Tórax ruta rápida SE(3): ${fastMs.toFixed(2)} ms/frame vs HD completo: ${fullMs.toFixed(2)} ms/frame (${speedupX}× más rápido)`);
assert.ok(fastMs < 20.0, `La ruta rápida SE(3) debe ser < 20.0 ms/frame (fue ${fastMs.toFixed(2)} ms)`);
assert.ok(fastMs < fullMs * 0.35, `Debe acelerar al menos ~3× respecto a HD completo (fue ${speedupX}×)`);

// 4. Verificar wiring EC-21 en src/main.js e index.html
const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");
const html = fs.readFileSync(path.resolve("index.html"), "utf8");
assert.ok(mainJs.includes("isGlidingNow"), "src/main.js debe propagar isGlidingNow a renderOnce");
assert.ok(mainJs.includes("s._materialId"), "src/main.js debe cachear s._materialId por estructura");
assert.ok(mainJs.includes("!(isUserInteracting && state.anatomyPack === \"heart\")"), "src/main.js debe diferir sliceContours3D CPU durante arrastre/glide en Tórax");
assert.match(html, /main\.js\?v=2026122\dec2\d/, "index.html debe tener anti-caché ?v=20261223ec21+");

console.log("ALL EC-21 TESTS PASSED.");

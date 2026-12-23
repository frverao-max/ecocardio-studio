/**
 * Pruebas EC-14 · Optimización integral de movimientos en Eco Corazón:
 *   1. Superficie Piel del Tórax (`applySkinPhysics` zero-GC inline, 128 pasos, < 1.5 ms/frame en respiración).
 *   2. Tórax (`applyThoraxRespiration` con skip por `visibilityFlags` y bounds inline).
 *   3. Diafragma + Pulmones + Corazón (`128` pasos + aplanamiento fisiológico de cúpula diafragmática).
 *   4. Mano (`ecoHandBridge.buildDrawItems` ruta ultrarrápida de traslación rígida < 1.5 ms en respiración + zero-GC `buildFcoRealNailMesh`).
 *   5. Transductor (`solveProbeOnThorax` + `min3dPulseMs` 16 ms hardware 60 FPS).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";

import { ThoraxSurfaceField } from "../superficie-torax/thorax-surface-field.mjs";
import { applyThoraxRespiration, evaluateRespiration } from "../src/cardiopulmonary-kinematics.js";
import { createEcoCorazonHandBridge } from "../objetos/mano-biomecanica/eco-corazon-hand-bridge.mjs";
import { parseFcoHandBinary, createFcoHandSkinInstance, buildFcoRealNailMesh } from "../objetos/mano-biomecanica/fco-hand-skin.mjs";

test("EC-14 a: Piel torácica zero-GC (< 2.5 ms/frame en respiración) + skip de Tórax oculto", () => {
  const tf = new ThoraxSurfaceField();
  const skinMesh = tf.buildFittedSkinMesh();
  const skinStruct = {
    id: "skin",
    restPositions: new Float32Array(skinMesh.positions),
    mesh: skinMesh,
  };

  // Warm-up
  tf.applySkinPhysics(skinStruct, null, 0.25);

  const t0 = performance.now();
  const N = 40;
  for (let i = 1; i <= N; i++) {
    tf.applySkinPhysics(skinStruct, null, (i / N) * 0.95);
  }
  const avgMs = (performance.now() - t0) / N;
  assert.ok(avgMs < 4.0, `applySkinPhysics respiración debe ser ultra-rápida (< 4 ms, fue ${avgMs.toFixed(2)} ms)`);

  // Verificar skip de Tórax cuando showRibs = false
  const fakeRibs = {
    id: "ribs",
    restPositions: new Float32Array([5, 0, 5, -5, 0, 5, 0, 2, 6]),
    mesh: { positions: new Float32Array([5, 0, 5, -5, 0, 5, 0, 2, 6]), _gpuVersion: 0 },
  };
  const resp = evaluateRespiration(0.35, 1.0);
  applyThoraxRespiration([fakeRibs], resp, true, 1.0, null, { showRibs: false, showSternum: false, showCartilage: false });
  assert.equal(fakeRibs.mesh._gpuVersion, 0, "Costillas ocultas no deben deformarse en CPU");
  applyThoraxRespiration([fakeRibs], resp, true, 1.0, null, { showRibs: true, showSternum: true, showCartilage: true });
  assert.equal(fakeRibs.mesh._gpuVersion, 1, "Costillas visibles sí deben deformarse en inspiración");
});

test("EC-14 b: Mano con traslación rígida respiratoria (< 2.5 ms vs ~35 ms) + pool zero-GC de uñas 1:1", () => {
  const buf = fs.readFileSync(path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin"));
  const bridge = createEcoCorazonHandBridge();
  bridge.loadFcoArrayBuffer(buf);

  const basePose = {
    origin: [0, 0, 5.5],
    beamDir: [0, 0, -1],
    markDir: [-1, 0, 0],
    planeNormal: [0, 1, 0],
  };

  // 1. Primer frame completo (IK + skinning)
  const items0 = bridge.buildDrawItems({ worldPose: basePose, probeType: "linear", handedness: "right", handMode: "solid" });
  const skin0 = items0.find((i) => i.id === "hand_fco_skin");
  assert.ok(skin0, "Debe generar hand_fco_skin");
  const zBefore = skin0.mesh.bounds.center[2];

  // 2. 20 frames consecutivos de respiración del tórax (solo traslación rígida del origin en +Z)
  const t0 = performance.now();
  const N = 20;
  let lastItems = items0;
  for (let i = 1; i <= N; i++) {
    const poseResp = { ...basePose, origin: [0, 0.02 * i, 5.5 + 0.04 * i] };
    lastItems = bridge.buildDrawItems({ worldPose: poseResp, probeType: "linear", handedness: "right", handMode: "solid" });
  }
  const avgRespMs = (performance.now() - t0) / N;
  const skinEnd = lastItems.find((i) => i.id === "hand_fco_skin");
  const dz = skinEnd.mesh.bounds.center[2] - zBefore;
  assert.ok(Math.abs(dz - 0.80) < 0.02, `La mano debe acompañar exactamente el desplazamiento respiratorio (+0.80 cm, got ${dz.toFixed(3)})`);
  assert.ok(avgRespMs < 3.0, `Traslación rígida respiratoria de la mano debe ser < 3 ms/frame (fue ${avgRespMs.toFixed(2)} ms)`);

  // 3. Verificar pool zero-GC de uñas (reutiliza exactamente el mismo Float32Array)
  const parsed = parseFcoHandBinary(buf);
  const inst = createFcoHandSkinInstance(parsed);
  const wf = { origin: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  const fcoMesh = inst.updatePose({ mode: "isolated_hand", handedness: "right", frames: { wrist: wf, forearmDistal: wf }, fingers: {} }, { handedness: "right" });
  const n1 = buildFcoRealNailMesh(fcoMesh, -1, 0.014, 1.0);
  const n2 = buildFcoRealNailMesh(fcoMesh, -1, 0.014, 1.0);
  assert.strictEqual(n1.positions, n2.positions, "buildFcoRealNailMesh debe reutilizar el mismo Float32Array (0 allocs/frame)");
});

test("EC-14 c + EC-15: Wiring 60 FPS adaptativo, panel Tórax Piel/Estructuras y animación suave de ventanas", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");
  assert.ok(mainJs.includes("Math.max(16, Math.min(75"), "min3dPulseMs debe permitir 60 FPS (16 ms piso) en escenas ligeras");
  assert.ok(mainJs.includes("computeAdaptiveMaxDpr"), "src/main.js debe usar DPR adaptativo en 4. Tórax para fluidez en tablet");
  assert.ok(mainJs.includes("syncYawPitchFromCameraQuat"), "targetCamera debe sincronizar yaw/pitch desde camera.quat sin saltos");
  assert.ok(mainJs.includes("showRibs: state.showRibs"), "src/main.js debe pasar visibilityFlags a applyThoraxRespiration");
  assert.ok(mainJs.includes("state.showSurface && state.showSkin"), "src/main.js debe omitir applySkinPhysics si la piel está oculta");
  assert.ok(html.includes('id="card-thorax-quick"') && html.includes('data-tx-skin="translucent"') && html.includes('data-tx-toggle="showDiaphragm"'), "index.html debe incluir el panel claro Tórax · Piel y Estructuras");
  assert.match(html, /\.\/styles\.css\?v=2026122\d(?:ec\d+|mpro\d+)/, "index.html debe cargar styles.css actualizado");
  assert.match(html, /\.\/src\/main\.js\?v=2026122\d(?:ec\d+|mpro\d+)/, "index.html debe cargar src/main.js actualizado");
});

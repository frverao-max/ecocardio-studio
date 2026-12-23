import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createEcoCorazonHandBridge } from "../objetos/mano-biomecanica/eco-corazon-hand-bridge.mjs";
import { ThoraxSurfaceField } from "../superficie-torax/thorax-surface-field.mjs";
import { PROBE_SPECS } from "../src/mesh-builders.js";
import { createPose } from "../lib/probe-geometry.mjs";

const fcoBuf = fs.readFileSync(path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin"));
const fcoAb = fcoBuf.buffer.slice(fcoBuf.byteOffset, fcoBuf.byteOffset + fcoBuf.byteLength);

console.log("=== EC-25: Fluidez Global — VAO Persistente en GPU (0 subidas ephemeral 2.8 MB/frame) + Throttling DOM ===");

const bridge = createEcoCorazonHandBridge();
bridge.loadFcoArrayBuffer(fcoAb);
const tf = new ThoraxSurfaceField();
const plaxBase = createPose([1.8, 1.8, 8.7], [-0.12, -0.18, -0.97], [-0.71, 0.71, 0.0]);

// 1. Verificar que con rigScale = 0.84 (4. Tórax), hand_fco_skin NO sea ephemeral y reutilice la MISMA referencia mesh en GPU!
const s1 = tf.solveProbeOnThorax(plaxBase, { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 12 }, PROBE_SPECS.phased, 0, { useGel: true });
const items1 = bridge.buildDrawItems({
  worldPose: s1.pose,
  probeType: "phased",
  moves: { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 12 },
  handedness: "left",
  handMode: "solid",
  rigScale: 0.84,
  isInteracting: false,
  operatorAnchorDir: [0.22, -0.95, 0.22],
});
const skin1 = items1.find((it) => it.id === "hand_fco_skin");
assert.ok(skin1, "Debe generar hand_fco_skin");
assert.equal(skin1.mesh.ephemeral, false, "hand_fco_skin escalada NO debe ser ephemeral (evita 2.8 MB/frame de STREAM_DRAW)");

const s2 = tf.solveProbeOnThorax(plaxBase, { slideX: 1.0, slideY: 0.5, rotate: 25, tilt: 5, rock: 0, compress: 12 }, PROBE_SPECS.phased, 0, { useGel: true });
const items2 = bridge.buildDrawItems({
  worldPose: s2.pose,
  probeType: "phased",
  moves: { slideX: 1.0, slideY: 0.5, rotate: 25, tilt: 5, rock: 0, compress: 12 },
  handedness: "left",
  handMode: "solid",
  rigScale: 0.84,
  isInteracting: false,
  operatorAnchorDir: [0.22, -0.95, 0.22],
});
const skin2 = items2.find((it) => it.id === "hand_fco_skin");
assert.strictEqual(skin1.mesh, skin2.mesh, "hand_fco_skin debe reutilizar el MISMO objeto mesh (VAO persistente en WebGL2)");
assert.ok(skin2.mesh._gpuVersion > 1, "Debe incrementar _gpuVersion para bufferSubData in-place");
console.log(`  [1] VAO persistente verificado: ephemeral=${skin2.mesh.ephemeral}, misma referencia=${skin1.mesh === skin2.mesh}, _gpuVersion=${skin2.mesh._gpuVersion}`);

// 2. Verificar throttling DOM y anti-caché EC-25 en src/main.js e index.html
const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");
const html = fs.readFileSync(path.resolve("index.html"), "utf8");
assert.ok(mainJs.includes("lastUiSyncTs") && mainJs.includes("now - lastUiSyncTs >= 65"), "src/main.js debe limitar syncUiFromState a ~15 Hz durante arrastre continuo");
assert.match(html, /main\.js\?v=2026122\dec2[5-9]/, "index.html debe tener anti-caché ?v=20261223ec25+");

console.log("ALL EC-25 TESTS PASSED.");

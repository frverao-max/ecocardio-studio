import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

console.log("=== EC-23: Q · Slide sin saltos al presionar Mano, Transductor o borde externo ===");

const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");
const webglJs = fs.readFileSync(path.resolve("src/webgl3d.js"), "utf8");
const html = fs.readFileSync(path.resolve("index.html"), "utf8");

// 1. Verificar detección de operator_hand, hand_* y probe/probe_* en pickInteractiveAtCss y pointerdown
assert.ok(webglJs.includes('item.pickId === "operator_hand"') && webglJs.includes('item.pickId.startsWith("hand_")'), "webgl3d.js debe incluir operator_hand y hand_* en pickInteractiveAtCss");
assert.ok(mainJs.includes("let grabbedHandOrProbe = false;"), "src/main.js debe rastrear agarre en mano o transductor");
assert.ok(
  mainJs.includes('hitInter.pickId === "operator_hand"') && mainJs.includes('hitInter.pickId.startsWith("hand_")'),
  "src/main.js debe reconocer clics sobre mano, muñeca y transductor"
);

// 2. Verificar preservación universal de offset (cero teletransporte en pointerdown) y fallback relativo cuando !surfHit
assert.ok(
  mainJs.includes("if (surfHit && lastThoraxContact)") && !mainJs.includes("thoraxSlideGrab = { dTheta: 0, dY: 0 };"),
  "src/main.js debe preservar SIEMPRE el offset de agarre en Q·Slide (cero teletransporte al presionar)"
);
assert.ok(
  mainJs.includes("thoraxSlideGrab = { relativeOnly: true };"),
  "src/main.js debe usar modo relativo sin teletransporte cuando el agarre cae fuera del borde de la superficie"
);
assert.ok(
  mainJs.includes("!thoraxSlideGrab?.relativeOnly"),
  "pointermove debe respetar relativeOnly durante todo el arrastre"
);

// 3. Verificar anti-caché consistente
assert.match(html, /styles\.css\?v=2026122\dec2[3-9]/, "index.html debe tener styles.css ?v=20261223ec23+");
assert.match(html, /main\.js\?v=2026122\dec2[3-9]/, "index.html debe tener main.js ?v=20261223ec23+");

console.log("ALL EC-23 TESTS PASSED.");

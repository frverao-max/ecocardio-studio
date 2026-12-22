/**
 * Pruebas EC-02 · Proporciones Anatómicas (Mano + Transductor ↔ Brazo/Tórax),
 * Mejora Anatómica del Brazo Derecho y Gráfica Cel-Shading en Eco Corazón
 * (`tests/ec-02-proporciones-y-brazo-cel.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { createPose } from "../lib/probe-geometry.mjs";
import { parseFcoHandBinary } from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import { createEcoCorazonHandBridge } from "../objetos/mano-biomecanica/eco-corazon-hand-bridge.mjs";
import {
  buildRightArmSurfaceStructures,
  buildRightArmStructures,
} from "../src/right-arm-anatomy.js";

const parsedFco = parseFcoHandBinary(
  fs.readFileSync(path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin"))
);

function spanX(mesh) {
  return mesh.bounds.max[0] - mesh.bounds.min[0];
}
function spanY(mesh) {
  return mesh.bounds.max[1] - mesh.bounds.min[1];
}

test("EC-02 a: rigScale isotrópico real en eco-corazon-hand-bridge (0.72× Brazo proporcional al antebrazo)", () => {
  const bridge = createEcoCorazonHandBridge({ parsedFco });
  const pose = createPose([0, -2, 5.3], [0, 0, -1], [-1, 0, 0]);

  const items1 = bridge.buildDrawItems({
    worldPose: pose,
    probeType: "linear",
    handedness: "right",
    handMode: "ghost",
    rigScale: 1.0,
  });
  const skin1 = items1.find((i) => i.id === "hand_fco_skin");
  const w1 = spanX(skin1.mesh);
  const h1 = spanY(skin1.mesh);
  // Guardar copia de vértice 0 para comprobar que escalar NO muta fcoSkin
  const sampleBefore = [skin1.mesh.positions[0], skin1.mesh.positions[1], skin1.mesh.positions[2]];

  const items072 = bridge.buildDrawItems({
    worldPose: pose,
    probeType: "linear",
    handedness: "right",
    handMode: "ghost",
    rigScale: 0.72,
  });
  const skin072 = items072.find((i) => i.id === "hand_fco_skin");
  const w072 = spanX(skin072.mesh);
  const h072 = spanY(skin072.mesh);

  assert.ok(
    Math.abs(w072 / w1 - 0.72) < 0.03 && Math.abs(h072 / h1 - 0.72) < 0.03,
    `escala 0.72 esperada: wRatio=${(w072 / w1).toFixed(3)}, hRatio=${(h072 / h1).toFixed(3)}`
  );
  // Normales siguen unitarias y finitas
  for (let i = 0; i < skin072.mesh.normals.length; i += 90) {
    const len = Math.hypot(skin072.mesh.normals[i], skin072.mesh.normals[i + 1], skin072.mesh.normals[i + 2]);
    assert.ok(Number.isFinite(len) && Math.abs(len - 1) < 0.05, `normal inválida tras escalar: ${len}`);
  }
  // Comprobar buffer independiente (cero mutación destructiva de fcoSkin) y escala exacta al volver a 1.0
  assert.notEqual(skin072.mesh.positions, skin1.mesh.positions, "el escalado debe usar un buffer independiente sin mutar fcoSkin");
  const bridgeBack = createEcoCorazonHandBridge({ parsedFco });
  const itemsBack = bridgeBack.buildDrawItems({
    worldPose: pose,
    probeType: "linear",
    handedness: "right",
    handMode: "ghost",
    rigScale: 1.0,
  });
  const skinBack = itemsBack.find((i) => i.id === "hand_fco_skin");
  assert.ok(
    Math.abs(skinBack.mesh.positions[0] - sampleBefore[0]) < 1e-4 &&
    Math.abs(skinBack.mesh.positions[1] - sampleBefore[1]) < 1e-4,
    "rigScale no debe mutar el buffer base de fcoSkin"
  );

  // Comparar proporción con antebrazo paciente (7.64 cm en Y=-2 -> mano operadora escalada <= ancho antebrazo)
  const armSurf = buildRightArmSurfaceStructures();
  const armSkin = armSurf.find((s) => s.id === "skin");
  const armWidth = spanX(armSkin.mesh);
  assert.ok(w072 < armWidth * 0.78, `mano operadora 0.72× (${w072.toFixed(2)} cm) debe ser proporcional al antebrazo (${armWidth.toFixed(2)} cm)`);
});

test("EC-02 b: anatomía mejorada del brazo derecho y gráfica Cel-Shading refinada", () => {
  const surf = buildRightArmSurfaceStructures();
  const structs = buildRightArmStructures();
  const skin = surf.find((s) => s.id === "skin");
  const rHand = surf.find((s) => s.id === "right_hand");

  assert.ok(skin && rHand, "faltan skin y right_hand");
  assert.ok(skin.color3D[0] <= 0.82 && rHand.color3D[0] <= 0.82, "piel brazo/mano debe usar tono cálido Cel (<= 0.82)");
  assert.equal(skin.noOutline, false, "piel del brazo debe llevar contorno Fresnel Cel sutil");
  assert.ok(skin.outlineScale <= 0.50 && rHand.outlineScale <= 0.50);

  for (const s of [...surf, ...structs]) {
    const p = s.mesh.positions;
    for (let i = 0; i < p.length; i += 30) {
      assert.ok(Number.isFinite(p[i]) && Number.isFinite(p[i + 1]) && Number.isFinite(p[i + 2]), `NaN en ${s.id}`);
    }
  }
  for (const vid of ["cephalic_v", "basilic_v", "median_cubital_v", "median_antebrachial_v", "brachial_a", "radial_a", "ulnar_a", "median_n", "ulnar_n", "radial_n"]) {
    const s = structs.find((x) => x.id === vid);
    assert.ok(s, `falta estructura ${vid}`);
    assert.ok(s.outlineScale <= 0.40, `${vid} outlineScale (${s.outlineScale}) demasiado grueso para Cel-Shading`);
  }
  // Comprobar curvatura orgánica de median_cubital_v (no una línea recta rígida)
  const medCub = structs.find((x) => x.id === "median_cubital_v");
  assert.ok(medCub.mesh.ringCenters && medCub.mesh.ringCenters.length > 100, "median_cubital_v debe tener muestreo suave");
});

test("EC-02 c: wiring de proporciones calibradas, material piel right_hand, skin brazo y anti-caché ec02", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");
  const builders = fs.readFileSync(path.resolve("src/mesh-builders.js"), "utf8");

  assert.match(html, /\.\/src\/main\.js\?v=20261221(?:ec\d+|mpro\d+)/, "index.html debe cargar main.js actualizado");
  assert.ok(builders.includes("./right-arm-anatomy.js?v=20261221ec02"), "mesh-builders.js debe cargar right-arm-anatomy.js?v=20261221ec02");
  assert.ok(mainJs.includes("anatomicalProbeHandScale"), "main.js debe definir anatomicalProbeHandScale");
  assert.ok(mainJs.includes('state.activeLab === "orientation" ? 0.72'), "3. Brazo debe escalar sonda/mano a 0.72");
  assert.ok(mainJs.includes('state.activeLab === "thorax" ? 0.84'), "4. Tórax debe escalar sonda/mano a 0.84");
  assert.ok(mainJs.includes('id === "right_hand"'), "right_hand debe usar materialId 6 (piel)");
  assert.ok(mainJs.includes("transparentOrder: isArmSkin ? 25 : undefined"), "piel de brazo debe ordenarse en transparentOrder 25");
  assert.ok(mainJs.includes("isThoraxOuterSkin"), "piel de brazo no debe pasar por el edge-fade de caja torácica");
  assert.ok(mainJs.includes("depthCm: state.depthCm * rigScale"), "profundidad de haz debe seguir a rigScale (TAB-06 b)");
});

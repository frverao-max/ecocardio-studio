/**
 * Pruebas EC-01 · Integración definitiva en Eco Corazón:
 *   - Paletas oscuras Cel-Shading (Obsidiana Cel, Tinta Nocturna, Sepia Nocturno) + menús desplegables
 *   - Mano FCO/Netter con antebrazo opcional (Sí/No), 3 agarres y 5 tonos de piel
 *   - Cinemática cardíaca sistólica/diastólica (4 válvulas desde kin.valves) + respiración torácica suave
 * (`tests/ec-01-ecocorazon-integracion-definitiva.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { createPose } from "../lib/probe-geometry.mjs";
import { evaluateCardiacCycle } from "../lib/cardiac-cycle.mjs";
import { decodeAtlasGzip } from "../lib/decode-atlas.mjs";
import {
  initCardiopulmonaryKinematics,
  updateCardiopulmonaryHeart,
  evaluateRespiration,
  applyThoraxRespiration,
} from "../src/cardiopulmonary-kinematics.js";
import { parseFcoHandBinary } from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import {
  createEcoCorazonHandBridge,
  ECO_HAND_SKIN_TONES,
} from "../objetos/mano-biomecanica/eco-corazon-hand-bridge.mjs";

const parsedFco = parseFcoHandBinary(
  fs.readFileSync(path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin"))
);

test("EC-01 a: paletas oscuras Cel-Shading, menús desplegables y wiring UI ?v=20261221ec01", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const css = fs.readFileSync(path.resolve("styles.css"), "utf8");
  const webgl = fs.readFileSync(path.resolve("src/webgl3d.js"), "utf8");
  const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");

  assert.ok(html.includes('data-theme="obsidiana"'), "index.html debe abrir en modo oscuro obsidiana");
  for (const id of [
    "cust-accordion",
    "btn-ec-comfort-dark",
    "btn-ec-comfort-light",
    "pal-obsidiana",
    "pal-tinta",
    "pal-sepia",
    "sl-ec-brightness",
    "sl-hand-skin-opacity",
    "btn-hud-hand-forearm",
    "chk-hand-forearm",
    "data-ec-grip=\"palmar\"",
    "skin-preset-relief",
    "sl-resp-amp",
    "sl-resp-rate",
    "sl-cardiac-phase",
    "cardiac-phase-hud",
  ]) {
    assert.ok(html.includes(id), `index.html debe incluir ${id}`);
  }
  assert.match(html, /\.\/styles\.css\?v=2026122\d(?:ec\d+|mpro\d+)/, "index.html debe cargar styles.css actualizado");
  assert.match(html, /\.\/src\/main\.js\?v=2026122\d(?:ec\d+|mpro\d+)/, "index.html debe cargar main.js actualizado");
  for (const theme of ["obsidiana", "tinta", "sepia"]) {
    assert.ok(css.includes(`html[data-theme="${theme}"]`), `styles.css debe definir ${theme}`);
    assert.ok(webgl.includes(`${theme}: {`), `webgl3d.js STYLE_CONFIG debe definir ${theme}`);
  }
  assert.ok(mainJs.includes('PREFS_STORAGE_KEY = "ecocorazon_prefs_v2"'));
  assert.ok(mainJs.includes("hideInternalValves:"));
  assert.ok(mainJs.includes("savePrefsTimer"));
  // Contratos TAB-01/04/06 intactos
  assert.ok(css.indexOf('html[data-theme="obsidiana"]') < css.indexOf("FULL-BLEED PROTAGONIST 3D LAYOUT"));
  assert.match(html, /id="sl-tilt"[^>]*min="-75"[^>]*max="75"/);
  assert.match(html, /id="sl-depth"[^>]*min="4"[^>]*max="28"/);
});

test("EC-01 b: mano FCO/Netter con antebrazo opcional, 3 agarres y 5 tonos de piel", () => {
  assert.equal(Object.keys(ECO_HAND_SKIN_TONES).length, 5);
  const bridge = createEcoCorazonHandBridge({ parsedFco });
  const pose = createPose([6.33, -4.23, 5.24], [0.8, -0.5, 0.5], [0.74, 0.27, -0.61]);
  const moves = { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 15 };

  const noArm = bridge.buildDrawItems({
    worldPose: pose,
    probeType: "phased",
    moves,
    handedness: "left",
    handMode: "ghost",
    showForearm: false,
    skinColor: ECO_HAND_SKIN_TONES.canela.rgb,
    skinOpacity: 0.55,
  });
  assert.equal(noArm.some((i) => i.id === "hand_bone_radius"), false, "showForearm=false no debe emitir radio");
  assert.equal(noArm.some((i) => i.id === "hand_bone_ulna"), false, "showForearm=false no debe emitir cúbito");
  assert.equal(noArm.some((i) => i.id === "hand_organic_forearm"), false, "showForearm=false no debe emitir antebrazo");

  const withArm = bridge.buildDrawItems({
    worldPose: pose,
    probeType: "phased",
    moves,
    handedness: "left",
    handMode: "ghost",
    showForearm: true,
    skinColor: ECO_HAND_SKIN_TONES.oliva.rgb,
    skinOpacity: 0.55,
  });
  assert.ok(withArm.some((i) => i.id === "hand_bone_radius"), "showForearm=true debe emitir radio");
  assert.ok(withArm.some((i) => i.id === "hand_bone_ulna"), "showForearm=true debe emitir cúbito");
  assert.ok(withArm.some((i) => i.id === "hand_organic_forearm"), "showForearm=true debe emitir antebrazo");

  for (const gripId of ["pencil", "palmar", "pinch"]) {
    const gItems = bridge.buildDrawItems({
      worldPose: pose,
      probeType: "phased",
      moves,
      handedness: "right",
      handMode: "ghost",
      gripId,
    });
    assert.ok(gItems.some((i) => i.id === "hand_fco_skin"));
    assert.ok(gItems.some((i) => i.id === "hand_fco_nails"));
  }
});

test("EC-01 c: cinemática cardíaca sistólica/diastólica (4 válvulas), hideInternalValves y respAmp", async () => {
  const meshes = await decodeAtlasGzip(
    new Uint8Array(fs.readFileSync(path.resolve("assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz")))
  );
  const nih = meshes.map((m) => ({
    id: m.id,
    restPositions: new Float32Array(m.positions),
    workPositions: new Float32Array(m.positions),
    mesh: m,
  }));
  const kData = initCardiopulmonaryKinematics(nih);

  // Eyección rápida (~phase 0.16): aórtica abierta, mitral cerrada
  const kinSys = evaluateCardiacCycle(0.16, 72);
  updateCardiopulmonaryHeart(nih, [], kData, kinSys, evaluateRespiration(0), true, {});
  assert.equal(kData.lastAudit.isSystole, true);
  assert.ok(kData.lastAudit.valveStates.aortic > 0.6, `Aórtica debe abrir en eyección (${kData.lastAudit.valveStates.aortic})`);
  assert.ok(kData.lastAudit.valveStates.mitral < 0.05, `Mitral debe cerrar en eyección (${kData.lastAudit.valveStates.mitral})`);

  // Llenado rápido Onda E (~phase 0.56): mitral abierta, aórtica cerrada
  const kinDia = evaluateCardiacCycle(0.56, 72);
  updateCardiopulmonaryHeart(nih, [], kData, kinDia, evaluateRespiration(0), true, {});
  assert.equal(kData.lastAudit.isSystole, false);
  assert.ok(kData.lastAudit.valveStates.mitral > 0.5, `Mitral debe abrir en onda E (${kData.lastAudit.valveStates.mitral})`);
  assert.ok(kData.lastAudit.valveStates.aortic < 0.05, `Aórtica debe cerrar en diástole (${kData.lastAudit.valveStates.aortic})`);

  // hideInternalValves omite actualizar el _gpuVersion de la mitral
  const mitralItem = nih.find((s) => s.id === "mitral");
  const verBefore = mitralItem.mesh._gpuVersion || 0;
  updateCardiopulmonaryHeart(nih, [], kData, kinSys, evaluateRespiration(0), true, { hideInternalValves: true });
  assert.equal(mitralItem.mesh._gpuVersion || 0, verBefore, "hideInternalValves debe omitir deformación de válvulas");

  // Respiración escalada por respAmp (sin doble multiplicación)
  const rBase = evaluateRespiration(0.38, 1.0);
  const rHigh = evaluateRespiration(0.38, 1.5);
  assert.ok(rHigh.diaphragmDescentCm > rBase.diaphragmDescentCm * 1.4);

  const mockRibs = [
    {
      id: "ribs",
      restPositions: new Float32Array([8, -2, 8]),
      mesh: { positions: new Float32Array([8, -2, 8]), bounds: { min: [0,0,0], max: [0,0,0], center: [0,0,0] } },
    },
  ];
  applyThoraxRespiration(mockRibs, rBase, true, 1.0);
  const zBase = mockRibs[0].mesh.positions[2];
  mockRibs[0]._lastThoraxResp = -1;
  applyThoraxRespiration(mockRibs, rHigh, true, 1.5);
  const zHigh = mockRibs[0].mesh.positions[2];
  assert.ok(zHigh > zBase + 0.15, `Mayor respAmp debe elevar más la caja torácica (${zBase.toFixed(3)} -> ${zHigh.toFixed(3)})`);
});

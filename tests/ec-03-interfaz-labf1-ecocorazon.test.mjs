/**
 * Pruebas EC-03 · Interfaz Lab F1 y Mecánicas Completas en Panel Izquierdo de Eco Corazón
 * (`tests/ec-03-interfaz-labf1-ecocorazon.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { createPose } from "../lib/probe-geometry.mjs";
import { parseFcoHandBinary } from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import {
  createEcoCorazonHandBridge,
  DEFAULT_ECO_HAND_LAYERS,
  PROCEDURAL_PRESETS,
  generateProceduralHandVariant,
  ECO_HAND_SKIN_TONES,
} from "../objetos/mano-biomecanica/eco-corazon-hand-bridge.mjs";

const parsedFco = parseFcoHandBinary(
  fs.readFileSync(path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin"))
);

test("EC-03 a: bridge expone capas 1–6c, presets procedurales, perfil óseo, colorCoupling y telemetría WRMSD/RULA", () => {
  const bridge = createEcoCorazonHandBridge({ parsedFco });
  const pose = createPose([6.33, -4.23, 5.24], [0.8, -0.5, 0.5], [0.74, 0.27, -0.61]);
  const moves = { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 20 };

  assert.equal(DEFAULT_ECO_HAND_LAYERS.bones, true);
  assert.equal(DEFAULT_ECO_HAND_LAYERS.hypodermis, false);
  assert.equal(Object.keys(PROCEDURAL_PRESETS).length, 6);

  // Activar 6a hipodermis + 6b dermis
  const fullLayers = bridge.buildDrawItems({
    worldPose: pose,
    probeType: "phased",
    moves,
    handedness: "right",
    handMode: "ghost",
    layers: {
      bones: true,
      joints: true,
      ligaments: true,
      tendons: true,
      muscles: true,
      hypodermis: true,
      dermis: true,
      skin: true,
    },
    skinOpacity: 0.45,
    skinShininess: 32,
    skinOutline: true,
    colorCoupling: true,
  });
  assert.ok(fullLayers.some((i) => i.id === "hand_skin_hypodermis"), "debe emitir capa 6a hipodermis");
  assert.ok(fullLayers.some((i) => i.id === "hand_skin_dermis"), "debe emitir capa 6b dermis");
  assert.ok(fullLayers.some((i) => i.id === "hand_fco_skin"), "debe emitir capa 6c epidermis");

  // Modo esqueleto aislado (skin: false, muscles: false)
  const skelItems = bridge.buildDrawItems({
    worldPose: pose,
    probeType: "phased",
    moves,
    handedness: "right",
    handMode: "ghost",
    layers: {
      bones: true,
      joints: true,
      ligaments: true,
      tendons: false,
      muscles: false,
      hypodermis: false,
      dermis: false,
      skin: false,
    },
  });
  assert.equal(skelItems.some((i) => i.id === "hand_fco_skin"), false, "esqueleto aislado no debe emitir epidermis");
  assert.ok(skelItems.some((i) => i.id === "hand_bones_main" || i.id === "hand_bone_radius"), "esqueleto debe emitir huesos");

  // Probar los 6 presets procedurales + variante por semilla + 3 perfiles óseos
  for (const presetId of ["estandar", "delgada", "atletica", "edematosa", "senil", "robusta"]) {
    const items = bridge.buildDrawItems({
      worldPose: pose,
      probeType: "linear",
      moves,
      handedness: "right",
      handMode: "ghost",
      proceduralParams: { ...PROCEDURAL_PRESETS[presetId], presetId },
    });
    assert.ok(items.some((i) => i.id === "hand_fco_skin"), `preset ${presetId} debe generar epidermis`);
    const tel = bridge.getLastTelemetry();
    assert.equal(tel.procDyn.presetId, presetId);
  }

  const variant = generateProceduralHandVariant(42);
  bridge.buildDrawItems({
    worldPose: pose,
    probeType: "linear",
    moves,
    handedness: "left",
    handMode: "ghost",
    proceduralParams: variant,
    operatorProfile: "hombre",
    skinColor: ECO_HAND_SKIN_TONES.canela.rgb,
    colorCoupling: false,
  });
  const tel = bridge.getLastTelemetry();
  assert.ok(tel && tel.ergonomics && tel.ergonomics.rula, "getLastTelemetry debe exponer ergonomics y RULA");
  assert.ok(["safe", "caution", "risk"].includes(tel.ergonomics.level));
  assert.ok(tel.ergonomics.rula.wristForearmTotal >= 2 && tel.ergonomics.rula.wristForearmTotal <= 6);
  assert.equal(tel.operatorProfile, "hombre");
  assert.equal(tel.procDyn.seed, variant.seed);
  assert.ok(Number.isFinite(tel.procDyn.dorsumLiftMm));

  for (const prof of ["promedio", "hombre", "mujer"]) {
    const pItems = bridge.buildDrawItems({
      worldPose: pose,
      probeType: "linear",
      moves,
      operatorProfile: prof,
    });
    assert.ok(pItems.length > 0, `perfil ${prof} debe generar mallas`);
  }
});

test("EC-03 b: interfaz Lab F1 en panel izquierdo (index.html + styles.css) respeta cascada TAB-01 c", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const css = fs.readFileSync(path.resolve("styles.css"), "utf8");

  for (const id of [
    "ec-hand-studio",
    "acc-hand-layers",
    "acc-ec-procedural",
    "acc-ec-ergonomics",
    "acc-ec-graphics",
    "sel-ec-operator-profile",
    "chk-ec-sidebar-forearm",
    "chk-ec-layer-bones",
    "chk-ec-layer-joints",
    "chk-ec-layer-ligaments",
    "chk-ec-layer-tendons",
    "chk-ec-layer-muscles",
    "chk-ec-layer-hypodermis",
    "chk-ec-layer-dermis",
    "chk-ec-layer-skin",
    "sl-ec-sidebar-skin-opacity",
    "sl-ec-skin-shininess",
    "chk-ec-skin-outline",
    "btn-ec-proc-random",
    "sl-ec-proc-muscle",
    "sl-ec-proc-bone",
    "sl-ec-proc-tendon",
    "sl-ec-proc-forearm",
    "sl-ec-proc-skin-pad",
    "sl-ec-proc-skin-relief",
    "sl-ec-proc-hypo",
    "sl-ec-proc-dermis",
    "sl-ec-proc-warmth",
    "sl-ec-proc-vasc",
    "chk-ec-proc-auto-align",
    "chk-ec-proc-contraction",
    "chk-ec-proc-squish",
    "lbl-ec-proc-telemetry",
    "ec-ergo-badge",
    "ec-ergo-alerts",
    "ec-clinical-readout",
    "btn-ec-side-dark",
    "btn-ec-side-light",
    "sl-ec-side-brightness",
    "chk-ec-color-coupling",
    "btn-ec-open-customize",
    'data-rail-target="ec-hand-studio"',
    'data-rail-target="acc-ec-graphics"',
  ]) {
    assert.ok(html.includes(id), `index.html debe incluir ${id}`);
  }

  for (const preset of ["estandar", "delgada", "atletica", "edematosa", "senil", "robusta"]) {
    assert.ok(html.includes(`data-ec-proc-preset="${preset}"`), `falta preset ${preset}`);
  }

  // TAB-01 c: los nuevos estilos .ec-acc y .workspace.is-sidebar-pinned deben ir ANTES de FULL-BLEED PROTAGONIST 3D LAYOUT
  const ecBlockIdx = css.indexOf("LAB F1 ACCORDION & DOCKED SIDEBAR SYSTEM (EC-03)");
  const fullBleedIdx = css.indexOf("FULL-BLEED PROTAGONIST 3D LAYOUT");
  assert.ok(ecBlockIdx > 0 && fullBleedIdx > 0 && ecBlockIdx < fullBleedIdx, "EC-03 CSS debe ir antes de FULL-BLEED PROTAGONIST 3D LAYOUT");
  assert.ok(css.includes(".workspace.is-sidebar-pinned"), "styles.css debe soportar panel izquierdo fijado sin backdrop");
});

test("EC-03 c: wiring src/main.js, persistencia, telemetría dedup y anti-caché ?v=20261221ec03", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");
  const bridge = fs.readFileSync(path.resolve("objetos/mano-biomecanica/eco-corazon-hand-bridge.mjs"), "utf8");
  const kin = fs.readFileSync(path.resolve("objetos/mano-biomecanica/cinematica-mano.mjs"), "utf8");

  assert.match(html, /\.\/styles\.css\?v=2026122\d(?:ec\d+|mpro\d+)/, "index.html debe cargar styles.css actualizado");
  assert.match(html, /\.\/src\/main\.js\?v=2026122\d(?:ec\d+|mpro\d+)/, "index.html debe cargar src/main.js actualizado");
  assert.match(mainJs, /eco-corazon-hand-bridge\.mjs\?v=2026122\d(?:ec\d+|mpro\d+)/, "main.js debe cargar bridge actualizado");
  assert.match(bridge, /\.\/cinematica-mano\.mjs\?v=2026122\d(?:ec\d+|mpro\d+)/, "bridge debe cargar cinematica actualizada");
  assert.match(bridge, /\.\/fco-hand-skin\.mjs\?v=2026122\d(?:ec\d+|mpro\d+)/, "bridge debe cargar fco-hand-skin actualizado");
  assert.match(kin, /\.\/fco-hand-skin\.mjs\?v=2026122\d(?:ec\d+|mpro\d+)/, "cinematica-mano debe cargar fco-hand-skin actualizado");

  for (const sym of [
    "syncHandStudioUi",
    "lastHandStudioTelSig",
    "handLayers:",
    "handOperatorProfile:",
    "handProcedural:",
    "handColorCoupling:",
    "is-sidebar-pinned",
    "getLastTelemetry()",
  ]) {
    assert.ok(mainJs.includes(sym), `main.js debe incluir ${sym}`);
  }
});

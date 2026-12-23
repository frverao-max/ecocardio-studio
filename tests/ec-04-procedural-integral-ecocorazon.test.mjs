/**
 * Pruebas EC-04 · Motor Procedural Integral y Personalización Avanzada en Eco Corazón
 * (`tests/ec-04-procedural-integral-ecocorazon.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  ECO_PATIENT_PRESETS,
  DEFAULT_ECO_TISSUE_COLORS,
  createDefaultEcoProceduralParams,
  generateProceduralPatient,
  evaluateEcoClinicalSummary,
  deriveEcoTissueColors,
} from "../lib/motor-procedural-ecocorazon.mjs";
import { createPose } from "../lib/probe-geometry.mjs";
import { evaluateCardiacCycle } from "../lib/cardiac-cycle.mjs";
import { decodeAtlasGzip } from "../lib/decode-atlas.mjs";
import {
  initCardiopulmonaryKinematics,
  updateCardiopulmonaryHeart,
  evaluateRespiration,
  applyThoraxRespiration,
} from "../src/cardiopulmonary-kinematics.js";
import {
  buildRightArmStructures,
  buildRightArmSurfaceStructures,
  applyCompressionAndPulse,
} from "../src/mesh-builders.js";
import { ParametricSurfaceField } from "../superficie-torax/surface-sandbox.mjs";

test("EC-04 a: motor puro de pacientes procedurales, semilla determinista, resumen clínico y colores acoplados", () => {
  const keys = Object.keys(ECO_PATIENT_PRESETS);
  assert.equal(keys.length, 6);
  for (const k of ["normal", "atleta", "hipertension", "insuficiencia", "acceso_dificil", "epoc_anciano"]) {
    assert.ok(ECO_PATIENT_PRESETS[k], `falta preset ${k}`);
  }
  assert.equal(ECO_PATIENT_PRESETS.normal.heartSizeScale, 1.0);
  assert.equal(ECO_PATIENT_PRESETS.normal.contractilityScale, 1.0);
  assert.equal(ECO_PATIENT_PRESETS.normal.armAdiposeMm, 0.0);

  const def = createDefaultEcoProceduralParams();
  assert.equal(def.presetId, "normal");
  assert.equal(def.colorSaturationPct, 100);
  assert.equal(def.celSoftnessPct, 28);
  assert.equal(def.customTissuesEnabled, false);

  const pA1 = generateProceduralPatient(77);
  const pA2 = generateProceduralPatient(77);
  const pB = generateProceduralPatient(78);
  assert.deepEqual(pA1, pA2, "misma semilla debe generar exactamente el mismo paciente");
  assert.notEqual(pA1.heartSizeScale + pA1.veinCaliberScale, pB.heartSizeScale + pB.veinCaliberScale);

  const sAtleta = evaluateEcoClinicalSummary(ECO_PATIENT_PRESETS.atleta, 54, 11);
  const sHf = evaluateEcoClinicalSummary(ECO_PATIENT_PRESETS.insuficiencia, 96, 20);
  const sDif = evaluateEcoClinicalSummary(ECO_PATIENT_PRESETS.acceso_dificil, 82, 17);
  assert.ok(sHf.lvefPct < sAtleta.lvefPct, `FEVI IC (${sHf.lvefPct}%) debe ser menor que atleta (${sAtleta.lvefPct}%)`);
  assert.equal(sDif.venousAccessLabel, "Difícil");
  assert.ok(sAtleta.shortSummary.includes("FEVI"));

  const palC = deriveEcoTissueColors(DEFAULT_ECO_TISSUE_COLORS, { coupling: true });
  const palU = deriveEcoTissueColors(DEFAULT_ECO_TISSUE_COLORS, { coupling: false });
  for (const pal of [palC, palU]) {
    for (const [k, rgb] of Object.entries(pal)) {
      assert.equal(rgb.length, 3, `color ${k} debe tener 3 canales`);
      for (const ch of rgb) assert.ok(Number.isFinite(ch) && ch >= 0 && ch <= 1, `canal inválido en ${k}: ${ch}`);
    }
  }
});

test("EC-04 b: cinemática cardíaca, tórax, brazo vascular y superficies responden a parámetros procedurales sin NaN", async () => {
  // 1. Corazón NIH procedural
  const meshes = await decodeAtlasGzip(
    new Uint8Array(fs.readFileSync(path.resolve("assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz")))
  );
  const mkHeart = () => meshes.map((m) => ({
    id: m.id,
    restPositions: new Float32Array(m.positions),
    workPositions: new Float32Array(m.positions),
    mesh: { ...m, positions: new Float32Array(m.positions), bounds: { min: [...m.bounds.min], max: [...m.bounds.max], center: [...m.bounds.center] } },
  }));
  const hSmall = mkHeart();
  const hBig = mkHeart();
  const kSmall = initCardiopulmonaryKinematics(hSmall);
  const kBig = initCardiopulmonaryKinematics(hBig);
  const kinSys = evaluateCardiacCycle(0.18, 72);

  updateCardiopulmonaryHeart(hSmall, [], kSmall, kinSys, evaluateRespiration(0), false, {
    cardiacProc: { heartSizeScale: 0.85, contractilityScale: 0.50, lvWallScale: 0.90, valveMobilityScale: 0.55 },
  });
  updateCardiopulmonaryHeart(hBig, [], kBig, kinSys, evaluateRespiration(0), false, {
    cardiacProc: { heartSizeScale: 1.20, contractilityScale: 1.40, lvWallScale: 1.22, valveMobilityScale: 1.10 },
  });
  const lvSmallSpan = hSmall.find((s) => s.id === "lv").mesh.bounds.max[0] - hSmall.find((s) => s.id === "lv").mesh.bounds.min[0];
  const lvBigSpan = hBig.find((s) => s.id === "lv").mesh.bounds.max[0] - hBig.find((s) => s.id === "lv").mesh.bounds.min[0];
  assert.ok(lvBigSpan > lvSmallSpan * 1.18, `heartSizeScale 1.20 debe superar 0.85 (${lvSmallSpan.toFixed(2)} -> ${lvBigSpan.toFixed(2)})`);
  assert.ok(kBig.lastAudit.lvefEstPct > kSmall.lastAudit.lvefEstPct, "FEVI auditada debe crecer con contractilityScale");
  assert.ok(kBig.lastAudit.valveStates.aortic > kSmall.lastAudit.valveStates.aortic, "valveMobilityScale debe modular apertura aórtica");

  // 2. Tórax procedural (expansión de caja incluso en reposo)
  const mockRibs = [
    {
      id: "ribs",
      restPositions: new Float32Array([10, 0, 6]),
      mesh: { positions: new Float32Array([10, 0, 6]), bounds: { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0] } },
    },
  ];
  applyThoraxRespiration(mockRibs, evaluateRespiration(0), false, 1.0, { thoraxVolumeScale: 1.14 });
  assert.ok(mockRibs[0].mesh.positions[0] > 11.2, `thoraxVolumeScale debe expandir costillas lateralmente (${mockRibs[0].mesh.positions[0]})`);

  // 3. Brazo vascular / adiposo procedural
  const pose = createPose([0, -2, 5.2], [0, 0, -1], [-1, 0, 0]);
  const armSmall = [...buildRightArmSurfaceStructures(), ...buildRightArmStructures()];
  const armBig = [...buildRightArmSurfaceStructures(), ...buildRightArmStructures()];
  applyCompressionAndPulse(armSmall, pose, 0.0, 0.8, { armProc: { veinCaliberScale: 0.65, arteryPulseGain: 0.5, armAdiposeCm: -0.2 } });
  applyCompressionAndPulse(armBig, pose, 0.0, 0.8, { armProc: { veinCaliberScale: 1.45, arteryPulseGain: 1.6, armAdiposeCm: 0.5 } });
  const vSmall = armSmall.find((s) => s.id === "cephalic_v");
  const vBig = armBig.find((s) => s.id === "cephalic_v");
  assert.ok(vBig.mesh.bounds.max[0] - vBig.mesh.bounds.min[0] > vSmall.mesh.bounds.max[0] - vSmall.mesh.bounds.min[0], "veinCaliberScale debe escalar calibre venoso");
  const skinSmallZ = armSmall.find((s) => s.id === "skin").mesh.bounds.max[2];
  const skinBigZ = armBig.find((s) => s.id === "skin").mesh.bounds.max[2];
  assert.ok(skinBigZ > skinSmallZ + 0.5, `armAdiposeCm debe elevar piel volar (${skinSmallZ.toFixed(2)} -> ${skinBigZ.toFixed(2)})`);

  // 4. Superficies paramétricas procedurales
  const wavyBase = new ParametricSurfaceField("wavy");
  const wavyTall = new ParametricSurfaceField("wavy");
  assert.equal(wavyTall.setProceduralParams({ reliefAmp: 1.5, curvatureScale: 1.0, stiffness: 1.5 }), true);
  assert.ok(wavyTall.evaluateAt(-2.9, 0).point[2] > wavyBase.evaluateAt(-2.9, 0).point[2] + 0.3);
  assert.ok(wavyTall.classifyTissueAt(0, 0).maxCompressCm < wavyBase.classifyTissueAt(0, 0).maxCompressCm);

  const cylBase = new ParametricSurfaceField("cylinder");
  const cylSharp = new ParametricSurfaceField("cylinder");
  cylSharp.setProceduralParams({ curvatureScale: 1.4 });
  assert.ok(cylSharp.evaluateAt(3.5, 0).point[2] < cylBase.evaluateAt(3.5, 0).point[2], "mayor curvatureScale debe curvar más el cilindro");
});

test("EC-04 c: shaders GPU procedurales (webgl3d.js), UI panel izquierdo (index.html) y cascada TAB-01 c", () => {
  const webgl = fs.readFileSync(path.resolve("src/webgl3d.js"), "utf8");
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const css = fs.readFileSync(path.resolve("styles.css"), "utf8");

  for (const uni of ["uColorSaturation", "uCelSoftness", "uSssBoost", "uColorTemp"]) {
    assert.ok(webgl.includes(uni), `webgl3d.js debe definir uniform ${uni}`);
  }
  for (const id of [
    "ec-patient-procedural",
    "acc-eco-patient",
    "acc-eco-cardiac",
    "acc-eco-arm-surf",
    "btn-eco-patient-random",
    "btn-eco-patient-reset",
    "chk-eco-sync-hand",
    "lbl-eco-patient-telemetry",
    "sl-eco-contractility",
    "sl-eco-heart-size",
    "sl-eco-lv-wall",
    "sl-eco-valve-mob",
    "sl-eco-pulm-exp",
    "sl-eco-thorax-vol",
    "sl-eco-vein-cal",
    "sl-eco-vein-comp",
    "sl-eco-art-cal",
    "sl-eco-art-pulse",
    "sl-eco-arm-adipose",
    "sl-eco-nerve-cal",
    "sl-eco-surf-relief",
    "sl-eco-surf-curv",
    "sl-eco-surf-stiff",
    "sl-eco-gpu-sat",
    "sl-eco-gpu-cel",
    "sl-eco-gpu-sss",
    "sl-eco-gpu-temp",
    "chk-eco-custom-tissues",
    "col-eco-myo",
    "col-eco-ves",
    "col-eco-bone",
    "col-eco-skin",
    "chk-eco-tissue-coupling",
    'data-rail-target="ec-patient-procedural"',
  ]) {
    assert.ok(html.includes(id), `index.html debe incluir ${id}`);
  }
  for (const p of ["normal", "atleta", "hipertension", "insuficiencia", "acceso_dificil", "epoc_anciano"]) {
    assert.ok(html.includes(`data-eco-patient="${p}"`), `falta botón preset ${p}`);
  }
  assert.ok(css.indexOf(".ec-color-grid") < css.indexOf("FULL-BLEED PROTAGONIST 3D LAYOUT"), "estilos EC-04 deben ir antes de FULL-BLEED PROTAGONIST 3D LAYOUT");
});

test("EC-04 d: wiring src/main.js, persistencia y anti-caché ?v=20261221ec04", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");

  assert.match(html, /\.\/styles\.css\?v=2026122\d(?:ec\d+|mpro\d+)/);
  assert.match(html, /\.\/src\/main\.js\?v=2026122\d(?:ec\d+|mpro\d+)/);
  for (const s of [
    "motor-procedural-ecocorazon.mjs?v=20261221ec04",
    "cardiopulmonary-kinematics.js?v=20261223ec24",
    "webgl3d.js?v=20261223ec26",
    "mesh-builders.js?v=20261221ec04",
    "surface-sandbox.mjs?v=20261223ec19",
    "ecoProcedural:",
    "cardiacProc:",
    "armProc:",
    "deriveEcoTissueColors",
    "colorSaturation:",
    "celSoftness:",
    "sssBoost:",
    "colorTemp:",
  ]) {
    assert.ok(mainJs.includes(s), `main.js debe incluir ${s}`);
  }
});

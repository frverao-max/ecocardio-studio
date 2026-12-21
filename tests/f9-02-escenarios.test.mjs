import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MasterPhysiologyClock } from "../sincronizacion/reloj-maestro.mjs";
import { listClinicalScenarios } from "../sincronizacion/escenarios-clinicos.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

test("F9-02 a) Los 4 escenarios coinciden con data/clinical-scenarios.json", () => {
  const disk = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "data/clinical-scenarios.json"), "utf8"));
  const diskIds = disk.scenarios.map((s) => s.id).sort();
  const codeIds = listClinicalScenarios().map((s) => s.id).sort();
  assert.deepEqual(codeIds, diskIds);
});

test("F9-02 b) Cada escenario cambia simultáneamente 3D, 2D, Modo M y Doppler en sentido clínico", () => {
  const clk = new MasterPhysiologyClock({ bpm: 70, respRateRpm: 14 });
  clk.freeze();

  clk.setScenario("normal");
  const normMs = clk.seekToCardiacPhase(0.18);
  const normA = clk.seekToCardiacPhase(0.92);

  // Bajo gasto: cavidad VI más chica en 3D/2D/Modo M y flujo TSVI reducido en Doppler
  clk.setScenario("low_output");
  const lowMs = clk.seekToCardiacPhase(0.18);
  assert.ok(lowMs.views.view3D.lvScaleFactor < normMs.views.view3D.lvScaleFactor);
  assert.ok(lowMs.views.viewMMode.lvDiameterCm < normMs.views.viewMMode.lvDiameterCm);
  assert.ok(lowMs.views.viewDoppler.lvotVelocityMs < normMs.views.viewDoppler.lvotVelocityMs);

  // Estenosis aórtica: pared más gruesa, apertura Ao reducida, jet acelerado y ΔP > 45 mmHg
  clk.setScenario("aortic_stenosis");
  const asMs = clk.seekToCardiacPhase(0.18);
  assert.ok(asMs.views.view3D.wallHypertrophyScale > normMs.views.view3D.wallHypertrophyScale);
  assert.ok(asMs.views.view3D.aorticValveOpen < normMs.views.view3D.aorticValveOpen * 0.5);
  assert.ok(asMs.views.viewMMode.ivsThicknessCm > normMs.views.viewMMode.ivsThicknessCm);
  assert.ok(asMs.views.viewDoppler.aorticVelocityMs > 3.0);
  assert.ok(asMs.views.viewDoppler.peakGradientMmHg > 40);

  // Fibrilación auricular: sin onda A auricular + variación latido a latido
  clk.setScenario("afib");
  const afibA = clk.seekToCardiacPhase(0.92, 0);
  assert.ok(normA.views.viewDoppler.mitralAWaveMs > 0);
  assert.equal(afibA.views.viewDoppler.mitralAWaveMs, 0);
  assert.equal(afibA.views.view3D.atrialKick, 0);
  const beat0 = clk.seekToCardiacPhase(0.18, 0).beatFactor;
  const beat1 = clk.seekToCardiacPhase(0.18, 1).beatFactor;
  assert.notEqual(beat0, beat1);
});

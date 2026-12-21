import test from "node:test";
import assert from "node:assert/strict";
import { LUNG_SCENARIOS, LUS_12_ZONES, LungUltrasoundSimulation } from "../eco-pulmonar/lung-physics-engine.mjs";

test("F7-04 LungUltrasoundSimulation: normal vs edema (líneas B) vs neumotórax (sin deslizamiento)", () => {
  assert.equal(LUS_12_ZONES.length, 12);
  assert.ok(LUNG_SCENARIOS.normal && LUNG_SCENARIOS.edema && LUNG_SCENARIOS.pneumothorax);

  const sim = new LungUltrasoundSimulation();
  sim.setScenario("normal");
  sim.step(0.1);
  const normM = { ...sim.lastMetrics };
  assert.ok(sim.bFrame.length > 0 && sim.mBuffer.length > 0);

  sim.setScenario("edema");
  sim.step(0.1);
  const edemaM = { ...sim.lastMetrics };

  sim.setScenario("pneumothorax");
  sim.step(0.1);
  const ptxM = { ...sim.lastMetrics };

  assert.equal(LUNG_SCENARIOS.normal.sliding, true);
  assert.equal(LUNG_SCENARIOS.normal.bLines.length, 0);
  assert.equal(LUNG_SCENARIOS.pneumothorax.pneumothorax, true);
  assert.equal(LUNG_SCENARIOS.pneumothorax.lungPoint, true);
  assert.ok(LUNG_SCENARIOS.edema.bLines.length >= 3);
  assert.ok(normM && edemaM && ptxM);
});

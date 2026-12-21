import test from "node:test";
import assert from "node:assert/strict";
import { LungUltrasoundSimulation } from "../eco-pulmonar/lung-physics-engine.mjs";
import { TteMeasurementEngine } from "../mediciones-ett/tte-measurement-engine.mjs";
import { A5C_COACH_STEPS, evaluateLiveWindowQuality } from "../coach-a5c/a5c-coach-engine.mjs";

test("F8-02 a) eco-pulmonar: motor aislado inicializa y actualiza cuadros", () => {
  const sim = new LungUltrasoundSimulation();
  sim.setScenario("normal");
  sim.step(0.05);
  assert.ok(sim.bFrame.length > 0);
});

test("F8-02 b) mediciones-ett: motor aislado calcula métricas ETT coherentes", () => {
  const eng = new TteMeasurementEngine();
  eng.setProfile("normal");
  const ev = eng.evaluateAll();
  assert.ok(ev.svMl > 40 && ev.svMl < 110);
});

test("F8-02 c) coach-a5c: pasos cargan y evaluateLiveWindowQuality califica ventana óptima > desalineada", () => {
  assert.ok(Array.isArray(A5C_COACH_STEPS) && A5C_COACH_STEPS.length >= 3);
  const good = evaluateLiveWindowQuality({
    targetWindowId: "a5c",
    activeWindowId: "a5c",
    probeType: "phased",
    markerSide: "right",
    depthCm: 17,
    moves: { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 0 },
    ribClearance01: 1,
    contact01: 1,
  });
  const bad = evaluateLiveWindowQuality({
    targetWindowId: "a5c",
    activeWindowId: "plax",
    probeType: "linear",
    markerSide: "left",
    depthCm: 6,
    moves: { slideX: 4, slideY: 3, rotate: 60, tilt: 30, rock: 25, compress: 0 },
    ribClearance01: 0.2,
    contact01: 0.3,
  });
  assert.ok(good.score > bad.score, `good=${good.score}, bad=${bad.score}`);
});

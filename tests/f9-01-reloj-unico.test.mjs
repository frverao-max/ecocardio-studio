import test from "node:test";
import assert from "node:assert/strict";
import { MasterPhysiologyClock } from "../sincronizacion/reloj-maestro.mjs";

test("F9-01 a) Congelar en telediástole y mesosístole mantiene idéntica fase en 3D, 2D, Modo M y Doppler", () => {
  const clk = new MasterPhysiologyClock({ bpm: 70, respRateRpm: 14, scenarioId: "normal" });
  const ed = clk.seekToCardiacPhase(0.0);
  clk.freeze();
  const afterStep = clk.step(1.5);
  assert.equal(afterStep.timestampSec, ed.timestampSec);
  assert.equal(afterStep.views.view3D.cardiacPhase01, afterStep.cardiacPhase01);
  assert.equal(afterStep.views.view2DBMode.cardiacPhase01, afterStep.cardiacPhase01);
  assert.equal(afterStep.views.viewMMode.cardiacPhase01, afterStep.cardiacPhase01);
  assert.equal(afterStep.views.viewDoppler.cardiacPhase01, afterStep.cardiacPhase01);
  assert.equal(afterStep.views.view3D.aorticValveOpen, 0);
  assert.equal(afterStep.views.viewDoppler.lvotVelocityMs, 0);

  const ms = clk.seekToCardiacPhase(0.18);
  assert.equal(ms.views.view3D.cardiacPhase01, ms.views.view2DBMode.cardiacPhase01);
  assert.equal(ms.views.viewMMode.cardiacPhase01, ms.views.viewDoppler.cardiacPhase01);
  assert.ok(ms.views.view3D.aorticValveOpen > 0.7);
  assert.ok(ms.views.viewDoppler.lvotVelocityMs > 0.5);
});

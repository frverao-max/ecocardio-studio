import test from "node:test";
import assert from "node:assert/strict";
import { evaluateVascularFlows } from "../fisica/flujos-vasculares.mjs";
import { computeCycleBoundaries } from "../lib/cardiac-cycle.mjs";
import { RESP_MODES } from "../fisica/respiracion-motor.mjs";

test("F7-03 a) Pico arterial coincide estrictamente con la sístole cardíaca a 60, 90 y 120 lpm", () => {
  for (const bpm of [60, 90, 120]) {
    const b = computeCycleBoundaries(bpm);
    let maxV = -1, maxP = -1;
    for (let i = 0; i < 100; i++) {
      const p = i / 100;
      const fl = evaluateVascularFlows({ cardiacPhase01: p, respPhase01: 0, bpm });
      if (fl.arterial.lvotMs > maxV) { maxV = fl.arterial.lvotMs; maxP = p; }
    }
    assert.ok(maxP > b.ivctEnd && maxP < b.endSystoleEnd, `bpm=${bpm}, maxP=${maxP}`);
  }
});

test("F7-03 b) Flujo venoso cambia en direcciones opuestas entre espontánea y PPV", () => {
  const sExp = evaluateVascularFlows({ cardiacPhase01: 0.2, respPhase01: 0.0, respMode: RESP_MODES.SPONTANEOUS });
  const sInsp = evaluateVascularFlows({ cardiacPhase01: 0.2, respPhase01: 0.4, respMode: RESP_MODES.SPONTANEOUS });
  assert.ok(sInsp.venous.ivcCmS > sExp.venous.ivcCmS, "Espontánea: retorno VCI aumenta en inspiración");

  const pExp = evaluateVascularFlows({ cardiacPhase01: 0.2, respPhase01: 0.0, respMode: RESP_MODES.MECHANICAL_PPV });
  const pInsp = evaluateVascularFlows({ cardiacPhase01: 0.2, respPhase01: 0.4, respMode: RESP_MODES.MECHANICAL_PPV });
  assert.ok(pInsp.venous.ivcCmS < pExp.venous.ivcCmS, "PPV: retorno VCI disminuye en inspiración");
});

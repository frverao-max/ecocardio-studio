import test from "node:test";
import assert from "node:assert/strict";
import { evaluateRespirationMechanics, RESP_MODES } from "../fisica/respiracion-motor.mjs";

test("F7-02 a) Ciclo respiratorio es exactamente periódico (fase 0 === fase 1)", () => {
  for (const mode of [RESP_MODES.SPONTANEOUS, RESP_MODES.MECHANICAL_PPV]) {
    const a = evaluateRespirationMechanics({ respPhase01: 0, mode });
    const b = evaluateRespirationMechanics({ respPhase01: 1, mode });
    assert.ok(Math.abs(a.diaphragmDisplacementYCm - b.diaphragmDisplacementYCm) < 1e-6);
    assert.ok(Math.abs(a.ivcDiameterCm - b.ivcDiameterCm) < 1e-6);
    assert.ok(Math.abs(a.lungExpansion01 - b.lungExpansion01) < 1e-6);
  }
});

test("F7-02 b) Diafragma desciende y el hígado acompaña en inspiración", () => {
  const exp = evaluateRespirationMechanics({ respPhase01: 0.0 });
  const insp = evaluateRespirationMechanics({ respPhase01: 0.4 });
  assert.ok(insp.diaphragmDisplacementYCm < exp.diaphragmDisplacementYCm);
  assert.ok(insp.liverOffsetCm[1] < exp.liverOffsetCm[1]);
  assert.ok(insp.lungExpansion01 > exp.lungExpansion01);
});

test("F7-02 c) VCI colapsa en inspiración espontánea y se distiende en ventilación mecánica PPV", () => {
  const sExp = evaluateRespirationMechanics({ respPhase01: 0.0, mode: RESP_MODES.SPONTANEOUS });
  const sInsp = evaluateRespirationMechanics({ respPhase01: 0.4, mode: RESP_MODES.SPONTANEOUS });
  assert.ok(sInsp.ivcDiameterCm < sExp.ivcDiameterCm, "Espontánea: VCI debe colapsar en inspiración");

  const pExp = evaluateRespirationMechanics({ respPhase01: 0.0, mode: RESP_MODES.MECHANICAL_PPV });
  const pInsp = evaluateRespirationMechanics({ respPhase01: 0.4, mode: RESP_MODES.MECHANICAL_PPV });
  assert.ok(pInsp.ivcDiameterCm > pExp.ivcDiameterCm, "PPV: VCI debe distenderse en inspiración");
});

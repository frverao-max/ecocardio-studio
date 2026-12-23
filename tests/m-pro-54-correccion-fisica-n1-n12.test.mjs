/**
 * Pruebas M-PRO-54 · Corrección de física de colisión en los 12 escenarios complejos N1–N12:
 * - Guardia de carcasa del transductor (0 penetraciones del cuerpo de la sonda contra paredes/bultos)
 * - 2.ª pasada anti-penetración mano ↔ sonda ↔ piel en fco-hand-skin.mjs
 * - Normal suavizada por parche de lente y projectPoint robusto en procedural-superficie.mjs
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  COMPLEX_SURFACE_SCENARIO_IDS,
  ProceduralSurfaceField,
} from "../superficies-base/procedural-superficie.mjs";
import { PROBE_SPECS } from "../transductor/transductor-model.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import {
  probeLocalToWorld,
  probeHousingSignedDistance,
  worldToProbeLocal,
} from "../objetos/mano-biomecanica/agarre-transductor-ik.mjs";

const parsedFco = parseFcoHandBinary(
  fs.readFileSync(path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin"))
);

test("M-PRO-54.1: 0 penetraciones de la carcasa superior del transductor en N2, N6, N10 y N12 bajo Tilt/Rock extremos", () => {
  const sf = new ProceduralSurfaceField();
  const bodyPts = [
    [-1.6, 0, -2.1], [1.6, 0, -2.1], [0, -0.95, -2.1], [0, 0.95, -2.1],
    [-1.8, 0, -4.5], [1.8, 0, -4.5], [0, -1.0, -4.5], [0, 1.0, -4.5],
  ];

  for (const id of ["subcostal_mixto", "caos_clinico", "pliegue_v", "bulto_focal"]) {
    sf.applyPreset(id);
    for (const mv of [{ tiltDeg: -35, compressPct: 35 }, { tiltDeg: 35, compressPct: 35 }, { rockDeg: 25, compressPct: 35 }]) {
      sf.releaseIndentation();
      const pkt = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", ...mv }), PROBE_SPECS.linear);
      for (const lp of bodyPts) {
        const sd = sf.projectPoint(probeLocalToWorld(lp, pkt.pose)).signedDistanceCm;
        assert.ok(sd >= -0.02, `${id} ${JSON.stringify(mv)}: carcasa penetra piel (${sd.toFixed(3)} cm)`);
      }
    }
  }
});

test("M-PRO-54.2: normal suavizada en N8 Caquéctico reduce latigazos extremos (< 60° en pasos de 0.4 cm)", () => {
  const sf = new ProceduralSurfaceField({ presetId: "torax_caquectico" });
  let prevN = null;
  let maxJump = 0;
  for (let v = -4.0; v <= 4.0; v += 0.4) {
    const s = sf.sampleAt(0.5, v);
    if (prevN) {
      const dot = Math.max(-1, Math.min(1, prevN[0] * s.normal[0] + prevN[1] * s.normal[1] + prevN[2] * s.normal[2]));
      const deg = (Math.acos(dot) * 180) / Math.PI;
      if (deg > maxJump) maxJump = deg;
    }
    prevN = s.normal;
  }
  assert.ok(maxJump < 60, `Salto de normal demasiado brusco en N8 Caquéctico (${maxJump.toFixed(1)}°)`);
});

test("M-PRO-54.3: 2.ª pasada en fco-hand-skin.mjs elimina penetración mano↔sonda en N6 y N12", () => {
  const sf = new ProceduralSurfaceField();
  const skin = createFcoHandSkinInstance(parsedFco);

  for (const id of ["caos_clinico", "bulto_focal"]) {
    sf.applyPreset(id);
    sf.releaseIndentation();
    const pkt = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", tiltDeg: -35, compressPct: 35 }), PROBE_SPECS.linear);
    sf.setIndentation({ centerU: pkt.surfaceSample.u, centerV: pkt.surfaceSample.v, depthCm: pkt.mechanics.effectiveIndentCm });
    const hr = solveHandCoupledToTransducer(pkt, "pencil", sf, { handedness: "left", probeType: "linear", useFcoRig: true });
    const epi = skin.updatePose(hr, { handedness: "left", probePose: pkt.pose, probeType: "linear", surfaceField: sf, includeSubLayers: false });

    let minProbeSd = Infinity;
    for (let i = 0; i < epi.positions.length; i += 24) {
      const w = [epi.positions[i], epi.positions[i + 1], epi.positions[i + 2]];
      const sd = probeHousingSignedDistance("linear", worldToProbeLocal(w, pkt.pose));
      if (sd < minProbeSd) minProbeSd = sd;
    }
    assert.ok(minProbeSd >= -0.02, `${id}: epidermis mano penetra sonda (${minProbeSd.toFixed(3)} cm)`);
  }
});

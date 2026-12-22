/**
 * Pruebas M-PRO-24 · Optimización de Fluidez 60 FPS
 * (`tests/m-pro-24-rendimiento.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";

import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import { DomeSurfaceLevel4 } from "../superficies-base/cupula.mjs";
import { PROBE_SPECS } from "../transductor/transductor-model.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
  computeSignedVolume,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import {
  probeHousingSignedDistance,
  worldToProbeLocal,
} from "../objetos/mano-biomecanica/agarre-transductor-ik.mjs";
import {
  evaluateProceduralDynamics,
  createDefaultProceduralParams,
} from "../objetos/mano-biomecanica/motor-procedural.mjs";

const parsedFco = parseFcoHandBinary(
  fs.readFileSync(path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin"))
);
const procParams = createDefaultProceduralParams();

function checkZeroPenetration(mesh, probeType, probePose, sf, label) {
  let minProbe = Infinity;
  let minSkin = Infinity;
  const p = mesh.positions;
  for (let i = 0; i < p.length; i += 3) {
    const w = [p[i], p[i + 1], p[i + 2]];
    const hSd = probeHousingSignedDistance(probeType, worldToProbeLocal(w, probePose));
    if (hSd < minProbe) minProbe = hSd;
    const sSd = sf.projectPoint(w).signedDistanceCm;
    if (sSd < minSkin) minSkin = sSd;
  }
  assert.ok(minProbe >= 0.035, `${label} penetra sonda: minProbe=${minProbe.toFixed(4)} cm`);
  assert.ok(minSkin >= 0.035, `${label} penetra piel: minSkin=${minSkin.toFixed(4)} cm`);
}

test("M-PRO-24 a: equivalencia geométrica y 0 penetraciones en las 3 capas FCO optimizadas", () => {
  const cases = [
    ["Plano0 neutro", new FlatPlaneSurfaceLevel0(), {}],
    ["Plano0 T-35 R-25 C60", new FlatPlaneSurfaceLevel0(), { tiltDeg: -35, rockDeg: -25, compressPct: 60 }],
    ["Cupula T-30 R+20 C50", new DomeSurfaceLevel4(), { tiltDeg: -30, rockDeg: 20, compressPct: 50 }],
  ];
  for (const [label, sf, mv] of cases) {
    const skin = createFcoHandSkinInstance(parsedFco);
    const pkt = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", ...mv }), PROBE_SPECS.linear);
    const hr = solveHandCoupledToTransducer(pkt, "pencil", sf, { probeType: "linear", useFcoRig: true });
    const dyn = evaluateProceduralDynamics(hr, pkt, procParams);
    const epi = skin.updatePose(hr, {
      handedness: "right",
      probePose: pkt.pose,
      probeType: "linear",
      surfaceField: sf,
      includeSubLayers: true,
      procedural: dyn,
    });
    const vEpi = computeSignedVolume(epi.positions, epi.indices);
    const vDerm = computeSignedVolume(epi.dermisMesh.positions, epi.indices);
    const vHypo = computeSignedVolume(epi.hypodermisMesh.positions, epi.indices);
    assert.ok(vHypo > 0 && vHypo < vDerm && vDerm < vEpi, `${label}: capas deben ser concéntricas`);

    checkZeroPenetration(epi, "linear", pkt.pose, sf, `${label} epidermis`);
    checkZeroPenetration(epi.dermisMesh, "linear", pkt.pose, sf, `${label} dermis`);
    checkZeroPenetration(epi.hypodermisMesh, "linear", pkt.pose, sf, `${label} hipodermis`);
  }
});

test("M-PRO-24 b: presupuestos de rendimiento (skin3L AABB + fastInteractive warm-start IK)", () => {
  const skin = createFcoHandSkinInstance(parsedFco);

  // Calentar JIT de V8 antes de medir (evita falsos negativos bajo ejecución paralela de node --test)
  const warmSf = new FlatPlaneSurfaceLevel0();
  const warmPkt = solveTransducerOnSurface(warmSf, createTransducerState({ probeType: "linear", tiltDeg: -20 }), PROBE_SPECS.linear);
  const warmHr = solveHandCoupledToTransducer(warmPkt, "pencil", warmSf, { probeType: "linear", useFcoRig: true });
  skin.updatePose(warmHr, {
    handedness: "right",
    probePose: warmPkt.pose,
    probeType: "linear",
    surfaceField: warmSf,
    includeSubLayers: true,
    procedural: evaluateProceduralDynamics(warmHr, warmPkt, procParams),
  });

  for (const [name, sf, maxSkinMs] of [
    ["Plano0", new FlatPlaneSurfaceLevel0(), 80],
    ["Cupula", new DomeSurfaceLevel4(), 120],
  ]) {
    let bestSkin = Infinity;
    const N = 4;
    for (let i = 0; i < N; i++) {
      const pkt = solveTransducerOnSurface(
        sf,
        createTransducerState({ probeType: "linear", tiltDeg: -30 + i * 4, rockDeg: -20 + i * 2, compressPct: 50 }),
        PROBE_SPECS.linear
      );
      const hr = solveHandCoupledToTransducer(pkt, "pencil", sf, { probeType: "linear", useFcoRig: true });
      const dyn = evaluateProceduralDynamics(hr, pkt, procParams);
      const t0 = performance.now();
      skin.updatePose(hr, {
        handedness: "right",
        probePose: pkt.pose,
        probeType: "linear",
        surfaceField: sf,
        includeSubLayers: true,
        procedural: dyn,
      });
      const dt = performance.now() - t0;
      if (dt < bestSkin) bestSkin = dt;
    }
    assert.ok(bestSkin < maxSkinMs, `skin3L ${name} excede presupuesto (${bestSkin.toFixed(1)} ms >= ${maxSkinMs} ms)`);
  }

  // Comparar IK frío vs warm-start en paso continuo (Δ = 2° en Tilt)
  const sf = new FlatPlaneSurfaceLevel0();
  const pkt0 = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", tiltDeg: -30, rockDeg: -20, compressPct: 50 }), PROBE_SPECS.linear);
  const hr0 = solveHandCoupledToTransducer(pkt0, "pencil", sf, { probeType: "linear", useFcoRig: true });
  const pkt1 = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", tiltDeg: -28, rockDeg: -20, compressPct: 50 }), PROBE_SPECS.linear);

  const tCold0 = performance.now();
  const hrCold = solveHandCoupledToTransducer(pkt1, "pencil", sf, { probeType: "linear", useFcoRig: true });
  const msCold = performance.now() - tCold0;

  const tWarm0 = performance.now();
  const hrWarm = solveHandCoupledToTransducer(pkt1, "pencil", sf, {
    probeType: "linear",
    useFcoRig: true,
    fastInteractive: true,
    warmStartJoints: hr0.joints,
  });
  const msWarm = performance.now() - tWarm0;

  assert.ok(msWarm < msCold, `warm-start IK debe ser más rápido que frío (${msWarm.toFixed(2)} vs ${msCold.toFixed(2)} ms)`);
  const pinkyWarm = hrWarm.gripContacts.find((c) => c.fingerId === "pinky");
  const thumbWarm = hrWarm.gripContacts.find((c) => c.fingerId === "thumb");
  assert.ok(pinkyWarm && pinkyWarm.skinSignedDistCm <= 0.65, `pinky warm-start fuera de piel: ${pinkyWarm?.skinSignedDistCm}`);
  assert.ok(thumbWarm && thumbWarm.touching, "pulgar warm-start debe mantener contacto");
});

test("M-PRO-24 c: wiring de caché de cámara, rAF, debounce localStorage y anti-caché mpro24", () => {
  const html = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  const js = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  for (const token of [
    "function renderCameraOnly(",
    "function scheduleRender(",
    "requestAnimationFrame(",
    "savePalettePrefsTimer",
    "deferSubLayers",
    "fastInteractive",
    "lab-basico.js?v=20261221mpro24b",
  ]) {
    assert.ok(js.includes(token) || html.includes(token), `falta token M-PRO-24: ${token}`);
  }
  assert.match(html, /lab-basico\.js\?v=20261221mpro24\w*/, "index.html debe cargar mpro24");
  assert.match(js, /fco-hand-skin\.mjs\?v=20261221mpro24/, "lab-basico.js debe importar fco-hand-skin.mjs?v=20261221mpro24");
  assert.match(js, /cinematica-mano\.mjs\?v=20261221mpro24/, "lab-basico.js debe importar cinematica-mano.mjs?v=20261221mpro24");
});

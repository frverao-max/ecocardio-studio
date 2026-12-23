/**
 * Pruebas M-PRO-22 · Motor Procedural Anatómico y Biomecánico en Tiempo Real
 * (`tests/m-pro-22-motor-procedural.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  PROCEDURAL_PRESETS,
  createDefaultProceduralParams,
  generateProceduralHandVariant,
  evaluateProceduralDynamics,
} from "../objetos/mano-biomecanica/motor-procedural.mjs";
import { buildNetterHandMuscles } from "../objetos/mano-biomecanica/musculos-mano-netter.mjs";
import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import {
  solveIsolatedArmHandFK,
  solveHandCoupledToTransducer,
} from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
  computeFcoInternalSkeleton,
  computeSignedVolume,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import {
  probeHousingSignedDistance,
  worldToProbeLocal,
} from "../objetos/mano-biomecanica/agarre-transductor-ik.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";

const FCO_BIN_PATH = path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin");
const parsedFco = parseFcoHandBinary(fs.readFileSync(FCO_BIN_PATH));

function triCount(items) {
  return items.reduce((acc, it) => acc + (it.mesh?.indices?.length || 0) / 3, 0);
}

function bboxRadius(items) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const it of items) {
    if (!it.id.startsWith("netter_muscles_")) continue;
    const b = it.mesh.bounds;
    if (b.min[0] < minX) minX = b.min[0]; if (b.max[0] > maxX) maxX = b.max[0];
    if (b.min[1] < minY) minY = b.min[1]; if (b.max[1] > maxY) maxY = b.max[1];
    if (b.min[2] < minZ) minZ = b.min[2]; if (b.max[2] > maxZ) maxZ = b.max[2];
  }
  return Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) * 0.5;
}

test("M-PRO-22 a: presets procedurales y determinismo por semilla", () => {
  for (const id of ["estandar", "delgada", "atletica", "edematosa"]) {
    assert.ok(PROCEDURAL_PRESETS[id], `falta preset ${id}`);
  }
  const v1a = generateProceduralHandVariant(42);
  const v1b = generateProceduralHandVariant(42);
  const v2 = generateProceduralHandVariant(43);
  assert.deepEqual(v1a, v1b, "misma semilla debe producir variante idéntica");
  assert.notDeepEqual(v1a, v2, "semillas distintas deben variar");
  for (const v of [v1a, v2]) {
    assert.ok(v.muscleScale >= 0.74 && v.muscleScale <= 1.38);
    assert.ok(v.dermisScale >= 0.70 && v.dermisScale <= 1.45);
    assert.ok(v.hypodermisScale >= 0.65 && v.hypodermisScale <= 1.65);
    assert.ok(v.detailPct >= 65 && v.detailPct <= 100);
    assert.ok(v.inkPct >= 70 && v.inkPct <= 125);
  }
});

test("M-PRO-22 b: contracción muscular viva crece con compresión y flexión", () => {
  const sf = new FlatPlaneSurfaceLevel0();
  const baseParams = createDefaultProceduralParams();

  const pk0 = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", compressPct: 0 }));
  const hr0 = solveHandCoupledToTransducer(pk0, "pencil", sf, { probeType: "linear", useFcoRig: true });
  const d0 = evaluateProceduralDynamics(hr0, pk0, baseParams);

  const pk100 = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", compressPct: 100 }));
  const hr100 = solveHandCoupledToTransducer(pk100, "pencil", sf, { probeType: "linear", useFcoRig: true });
  const d100 = evaluateProceduralDynamics(hr100, pk100, baseParams);

  assert.ok(d100.thenarBulge > d0.thenarBulge, `thenarBulge debe crecer bajo compresión (${d0.thenarBulge} -> ${d100.thenarBulge})`);
  assert.ok(d100.interosseiBulge > d0.interosseiBulge, `interosseiBulge debe crecer bajo compresión (${d0.interosseiBulge} -> ${d100.interosseiBulge})`);
  assert.ok(d100.effortTint > d0.effortTint, "effortTint debe aumentar con esfuerzo");
  assert.ok(d100.padSquishAmt > d0.padSquishAmt, "padSquishAmt debe aumentar con compresión");
});

test("M-PRO-22 c: masa muscular procedural escala geometría, mantiene SDF y presupuesto (<= 4800 tris)", () => {
  const sf = new FlatPlaneSurfaceLevel0();
  const pkt = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", compressPct: 50 }));
  const hr = solveHandCoupledToTransducer(pkt, "pencil", sf, { probeType: "linear", useFcoRig: true });
  const sk = computeFcoInternalSkeleton(hr, { handedness: "right", probePose: pkt.pose, probeType: "linear", surfaceField: sf });

  const dThin = evaluateProceduralDynamics(hr, pkt, { ...PROCEDURAL_PRESETS.delgada, liveContraction: false });
  const dBig = evaluateProceduralDynamics(hr, pkt, { ...PROCEDURAL_PRESETS.atletica, liveContraction: false });
  const mThin = buildNetterHandMuscles(hr, { fcoSkel: sk, showArm: true, probePose: pkt.pose, probeType: "linear", surfaceField: sf, procedural: dThin });
  const mBig = buildNetterHandMuscles(hr, { fcoSkel: sk, showArm: true, probePose: pkt.pose, probeType: "linear", surfaceField: sf, procedural: dBig });

  assert.ok(bboxRadius(mBig) > bboxRadius(mThin), "atlética debe tener mayor envolvente muscular que grácil");
  assert.ok(triCount(mBig) <= 4800, `triángulos musculares + aponeurosis exceden 4800: ${triCount(mBig)}`);

  let minP = Infinity, minS = Infinity;
  for (const it of mBig) {
    const p = it.mesh.positions;
    for (let i = 0; i < p.length; i += 3) {
      const w = [p[i], p[i + 1], p[i + 2]];
      minP = Math.min(minP, probeHousingSignedDistance("linear", worldToProbeLocal(w, pkt.pose)));
      minS = Math.min(minS, sf.projectPoint(w).signedDistanceCm);
    }
  }
  assert.ok(minP >= 0.05, `músculo atlético penetra sonda (${minP.toFixed(3)})`);
  assert.ok(minS >= 0.12, `músculo atlético penetra piel (${minS.toFixed(3)})`);
});

test("M-PRO-22 d: espesores histológicos procedurales (edematosa vs grácil) concéntricos", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const dThin = evaluateProceduralDynamics(fk, null, PROCEDURAL_PRESETS.delgada);
  const dEdema = evaluateProceduralDynamics(fk, null, PROCEDURAL_PRESETS.edematosa);

  const skinA = createFcoHandSkinInstance(parsedFco);
  const epiA = skinA.updatePose(fk, { handedness: "right", includeSubLayers: true, procedural: dThin });
  const vEpiA = computeSignedVolume(epiA.positions, epiA.indices);
  const vDermA = computeSignedVolume(epiA.dermisMesh.positions, epiA.indices);
  const vHypoA = computeSignedVolume(epiA.hypodermisMesh.positions, epiA.indices);

  const skinB = createFcoHandSkinInstance(parsedFco);
  const epiB = skinB.updatePose(fk, { handedness: "right", includeSubLayers: true, procedural: dEdema });
  const vEpiB = computeSignedVolume(epiB.positions, epiB.indices);
  const vDermB = computeSignedVolume(epiB.dermisMesh.positions, epiB.indices);
  const vHypoB = computeSignedVolume(epiB.hypodermisMesh.positions, epiB.indices);

  assert.ok(vHypoA > 0 && vHypoA < vDermA && vDermA < vEpiA, "grácil debe ser concéntrica");
  assert.ok(vHypoB > 0 && vHypoB < vDermB && vDermB < vEpiB, "edematosa debe ser concéntrica");
  // En edema la dermis y la hipodermis están más engrosadas hacia adentro -> volumen interno menor
  assert.ok(vDermB < vDermA, `dermis edematosa debe desplazarse más hacia dentro (${vDermB.toFixed(1)} < ${vDermA.toFixed(1)})`);
  assert.ok(vHypoB < vHypoA, `hipodermis edematosa debe desplazarse más hacia dentro (${vHypoB.toFixed(1)} < ${vHypoA.toFixed(1)})`);
});

test("M-PRO-22 e: wiring UI de Motor Procedural y anti-caché mpro22", () => {
  const html = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  const js = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  for (const token of [
    'id="panel-procedural"',
    'id="btn-proc-random"',
    'id="sl-proc-muscle"',
    'id="sl-proc-hypo"',
    'id="sl-proc-dermis"',
    'id="sl-proc-detail"',
    'id="sl-proc-ink"',
    'id="chk-proc-contraction"',
    'id="chk-proc-squish"',
  ]) {
    assert.ok(html.includes(token), `index.html debe incluir ${token}`);
  }
  assert.match(html, /lab-basico\.js\?v=2026\d{4}mpro\d+/, "index.html debe cargar lab-basico.js con anti-caché mpro");
  assert.match(js, /motor-procedural\.mjs\?v=2026\d{4}mpro\d+/, "lab-basico.js debe importar motor-procedural.mjs con anti-caché mpro");
  assert.ok(js.includes("evaluateProceduralDynamics"), "lab-basico.js debe evaluar evaluateProceduralDynamics");
  assert.ok(js.includes("detailStrength: procDyn.detailStrength"), "lab-basico.js debe enlazar detailStrength");
});

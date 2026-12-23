/**
 * Pruebas M-PRO-50 · 6 Escenarios Compuestos de Superficies de Complejidad Progresiva (N1–N6)
 * + Mezcla Aleatoria (`tests/m-pro-50-superficies-compuestas.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  PROCEDURAL_SURFACE_PRESETS,
  COMPLEX_SURFACE_PRESETS,
  COMPLEX_SURFACE_SCENARIO_IDS,
  ProceduralSurfaceField,
  generateRandomSurfaceCombo,
} from "../superficies-base/procedural-superficie.mjs";
import { createLazySurfaceRegistry, isProceduralSurfaceId } from "../laboratorio-basico/superficies-registry.mjs";
import { PROBE_SPECS } from "../transductor/transductor-model.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";

test("M-PRO-50.1: los 6 escenarios compuestos N1..N6 generan mallas válidas, huesos subsuperficiales y normales finitas", () => {
  assert.ok(COMPLEX_SURFACE_SCENARIO_IDS.length >= 6);
  const sf = new ProceduralSurfaceField();

  for (const id of COMPLEX_SURFACE_SCENARIO_IDS) {
    assert.ok(isProceduralSurfaceId(id), `${id} debe reconocerse como superficie procedural`);
    const preset = COMPLEX_SURFACE_PRESETS[id];
    assert.ok(preset && preset.difficulty >= 1 && preset.difficulty <= 12);

    sf.applyPreset(id);
    const mesh = sf.buildMesh();
    assert.ok(mesh.positions.length > 3000, `${id}: malla debe tener suficientes vértices`);
    for (let i = 0; i < mesh.positions.length; i += 23) {
      assert.ok(Number.isFinite(mesh.positions[i]) && Number.isFinite(mesh.normals[i]), `${id}: NaN/Inf detectado`);
    }

    const bones = sf.buildSubsurfaceBoneMeshes();
    if (preset.ribWaveAmpCm > 0.08) {
      assert.ok(bones.length >= 4, `${id}: debe emitir las barras costales subsuperficiales`);
    }
  }
});

test("M-PRO-50.2: transductor SE(3) + Mano Izquierda acoplan y ejecutan maniobras sin NaN en los 6 escenarios N1..N6", () => {
  const sf = new ProceduralSurfaceField();
  for (const id of COMPLEX_SURFACE_SCENARIO_IDS) {
    sf.applyPreset(id);
    const tx = createTransducerState({
      probeType: "phased",
      slideU: 1.2,
      slideV: -0.8,
      rotateDeg: 35,
      tiltDeg: -16,
      rockDeg: 10,
      compressPct: 40,
    });
    const pkt = solveTransducerOnSurface(sf, tx, PROBE_SPECS.phased);
    assert.ok(pkt.pose.origin.every(Number.isFinite), `${id}: pose transductor debe ser finita`);

    const hr = solveHandCoupledToTransducer(pkt, "pencil", sf, {
      handedness: "left",
      probeType: "phased",
      useFcoRig: true,
    });
    assert.ok(hr.frames?.wrist?.origin?.every(Number.isFinite), `${id}: muñeca mano izquierda debe ser finita`);
    assert.ok(hr.gripContacts.length >= 4, `${id}: debe mantener contactos de agarre`);
  }
});

test("M-PRO-50.3: generateRandomSurfaceCombo y createLazySurfaceRegistry.applyRandomProceduralCombo son reproducibles", () => {
  const c1 = generateRandomSurfaceCombo(1234);
  const c2 = generateRandomSurfaceCombo(1234);
  assert.deepEqual(c1, c2, "Misma semilla debe producir la misma combinación");

  const reg = createLazySurfaceRegistry();
  const res = reg.applyRandomProceduralCombo(777);
  assert.ok(res.label.includes("777"));
  const active = reg.getActive("mezcla");
  assert.ok(active.mesh.positions.length > 3000);
});

test("M-PRO-50.4: wiring UI de los 6 escenarios progresivos y botón Mezcla aleatoria", () => {
  const html = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  for (const id of COMPLEX_SURFACE_SCENARIO_IDS) {
    assert.ok(html.includes(`data-surface="${id}"`), `index.html debe incluir botón data-surface="${id}"`);
  }
  assert.ok(html.includes('id="btn-surface-random"'), "index.html debe incluir #btn-surface-random");
  assert.match(html, /\.\/lab-basico\.js\?v=2026\d{4}mpro\d+/);
});

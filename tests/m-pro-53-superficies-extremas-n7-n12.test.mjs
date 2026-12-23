/**
 * Pruebas M-PRO-53 · 6 Escenarios Extremos de Superficie (N7–N12):
 * Blando Profundo, Tórax Caquéctico, Esquina Ósea en L, Pliegue en V, Superficie Viva y Bulto Focal
 * (`tests/m-pro-53-superficies-extremas-n7-n12.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  COMPLEX_SURFACE_PRESETS,
  COMPLEX_SURFACE_SCENARIO_IDS,
  ProceduralSurfaceField,
} from "../superficies-base/procedural-superficie.mjs";

const NEW_N7_N12 = [
  "blando_profundo",
  "torax_caquectico",
  "esquina_osea",
  "pliegue_v",
  "superficie_viva",
  "bulto_focal",
];

test("M-PRO-53.1: los 6 nuevos escenarios N7..N12 existen y generan geometría 3D finita + estructuras óseas/focales", () => {
  assert.equal(COMPLEX_SURFACE_SCENARIO_IDS.length, 12);
  const sf = new ProceduralSurfaceField();

  for (const id of NEW_N7_N12) {
    const p = COMPLEX_SURFACE_PRESETS[id];
    assert.ok(p && p.difficulty >= 7 && p.difficulty <= 12, `${id} debe tener dificultad 7..12`);
    sf.applyPreset(id);
    const mesh = sf.buildMesh();
    assert.ok(mesh.positions.length > 3000);
    for (let i = 0; i < mesh.positions.length; i += 29) {
      assert.ok(Number.isFinite(mesh.positions[i]) && Number.isFinite(mesh.normals[i]));
    }
  }

  // N7 permite hundimiento profundo > 2.0 cm
  sf.applyPreset("blando_profundo");
  assert.ok(sf.classifyTissueAt(0, 0).maxCompressCm >= 2.2, "N7 Blando Profundo debe permitir >= 2.2 cm");

  // N9 genera 2 barras óseas en L
  sf.applyPreset("esquina_osea");
  assert.ok(sf.buildSubsurfaceBoneMeshes().length >= 2, "N9 Esquina L debe generar 2 crestas óseas");

  // N12 genera núcleo firme focal
  sf.applyPreset("bulto_focal");
  assert.ok(sf.buildSubsurfaceBoneMeshes().some((b) => b.id === "proc_focal_bump_core"), "N12 debe generar núcleo firme focal");
});

test("M-PRO-53.2: N11 Superficie Viva cambia altura dinámicamente al avanzar setLivePhase(0 -> 0.5)", () => {
  const sf = new ProceduralSurfaceField({ presetId: "superficie_viva" });
  sf.setLivePhase(0.0);
  const z0 = sf.sampleAt(0, 0).point[2];
  sf.setLivePhase(0.5);
  const z1 = sf.sampleAt(0, 0).point[2];
  assert.ok(Math.abs(z1 - z0) >= 0.45, `N11 Viva debe expandirse cíclicamente (Δz=${(z1 - z0).toFixed(3)} cm)`);
});

test("M-PRO-53.3: wiring UI de los 6 botones N7..N12 en laboratorio-basico/index.html", () => {
  const html = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  for (const id of NEW_N7_N12) {
    assert.ok(html.includes(`data-surface="${id}"`), `index.html debe incluir botón data-surface="${id}"`);
  }
});

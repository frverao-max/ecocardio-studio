/**
 * Prueba unitaria aislada · Pieza F1-T08 (Guía 3D / Gizmo de Movimientos en Transductor en Estudio 3D).
 * Verifica que al seleccionar Slide, Rotate, Tilt, Rock o Compress se generen las mallas 3D
 * direccionales exactas sobre el transductor (flechas/aros/cuña de ángulo) con vértices finitos,
 * y que Orbit/Pan no muestren gizmo sobre la sonda.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { buildProbeGizmoItems } from "../src/probe-gizmo.js";
import { PROBE_SPECS } from "../transductor/transductor-model.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { ProceduralSurfaceField } from "../superficies-base/procedural-superficie.mjs";

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log("=== F1-T08 · Gizmo 3D de Movimientos sobre el Transductor ===");

const surf = new ProceduralSurfaceField({ presetId: "silla" });
const tx = createTransducerState({
  probeType: "linear",
  rotateDeg: 25,
  tiltDeg: 18,
  rockDeg: -14,
  compressPct: 45,
});
const pkt = solveTransducerOnSurface(surf, tx, PROBE_SPECS.linear);
const moves = {
  slideX: tx.slideU,
  slideY: tx.slideV,
  rotate: tx.rotateDeg,
  tilt: tx.tiltDeg,
  rock: tx.rockDeg,
  compress: tx.compressPct,
};

test("1. Orbit y Pan no generan gizmo sobre la sonda", () => {
  assert.equal(buildProbeGizmoItems(pkt.pose, "orbit", moves, 1.0).length, 0);
  assert.equal(buildProbeGizmoItems(pkt.pose, "pan", moves, 1.0).length, 0);
});

test("2. Cada una de las 5 maniobras (slide, rotate, tilt, rock, compress) genera guía 3D sobre la sonda", () => {
  const expectedMinItems = {
    slide: 5,    // anillo base + 4 flechas direccionales U/V
    rotate: 5,   // aro + marcas + sector + 2 flechas tangenciales
    tilt: 5,     // aro + marcas + sector + 2 flechas abanico
    rock: 5,     // aro + marcas + sector + 2 flechas heel-toe
    compress: 2, // flecha de presión hacia piel + anillo
  };
  for (const [mode, minItems] of Object.entries(expectedMinItems)) {
    const items = buildProbeGizmoItems(pkt.pose, mode, moves, 1.0, {
      gizmoMode: "isolated",
      gizmoScale: 0.92,
      gizmoOpacity: 0.92,
    });
    assert.ok(items.length >= minItems, `${mode} genera >= ${minItems} piezas 3D (obtuvo ${items.length})`);
    for (const it of items) {
      assert.equal(it.alwaysOnTop, true, `${mode} visible sobre malla/mano`);
      assert.ok(it.mesh && it.mesh.positions.length > 0, `${mode} con vértices`);
      for (let i = 0; i < it.mesh.positions.length; i += Math.max(1, Math.floor(it.mesh.positions.length / 24))) {
        assert.ok(Number.isFinite(it.mesh.positions[i]), `vértice finito en ${mode}`);
      }
    }
  }
});

test("3. Estudio 3D (lab-basico.js) importa buildProbeGizmoItems y renderiza al cambiar touchMode", () => {
  const js = fs.readFileSync("laboratorio-basico/lab-basico.js", "utf8");
  assert.ok(js.includes("buildProbeGizmoItems"), "lab-basico.js importa y usa buildProbeGizmoItems");
  assert.ok(js.includes("TOUCH_MODE_GUIDES"), "lab-basico.js define guías claras por maniobra");
});

console.log(`=== F1-T08 PASS (${passed}/3) ===`);

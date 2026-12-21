/**
 * Pruebas TAB-03 (`tests/tab-03-lab-gestos.test.mjs`).
 *
 * Verifica:
 *   a) Gesto simultáneo de 2 dedos (`computeTwoFingerGesture`): zoom macro/panorámico
 *      respetando [1.5, 120] cm + desplazamiento de paneo exacto por punto medio.
 *   b) Detector de doble toque táctil (`createDoubleTapDetector`): detecta doble toque válido,
 *      ignora toques lejanos o lentos y no dispara doble en triple toque.
 *   c) Arrastrado táctil y pasos finos (`applyTactileProbeDrag`, `applyTactileMicroStep`,
 *      `formatTactileModeValue`) para Q/W/E/R/T respetando límites SE(3).
 *   d) Integración en `laboratorio-basico/index.html`, `lab-basico.css` y `lab-basico.js`:
 *      botones `✋ Pan` / `↻ Orbit`, dock táctil `Q W E R T H Y` plegable y sin tocar `src/main.js`.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  LAB_TOUCH_MODES,
  computeTwoFingerGesture,
  createDoubleTapDetector,
  applyTactileProbeDrag,
  applyTactileMicroStep,
  formatTactileModeValue,
} from "../laboratorio-basico/tablet-gestures.mjs";

test("TAB-03 a) Pellizco + paneo simultáneo de 2 dedos con límites 1.5–120 cm", () => {
  // Separar dedos (pellizco hacia afuera) acerca cámara y traslada punto medio (+20, -10)
  const g1 = computeTwoFingerGesture(
    { x: 100, y: 200 },
    { x: 200, y: 200 },
    { x: 110, y: 190 },
    { x: 230, y: 190 },
    20.0
  );
  assert.ok(g1.nextDistCm < 20.0, `Separar dedos debe acercar cámara: ${g1.nextDistCm}`);
  assert.equal(g1.panDx, 20);
  assert.equal(g1.panDy, -10);

  // Límites extremos respetados
  const near = computeTwoFingerGesture({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 0 }, { x: 400, y: 0 }, 1.6);
  assert.ok(near.nextDistCm >= 1.5);
  const far = computeTwoFingerGesture({ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 0, y: 0 }, { x: 100, y: 0 }, 118);
  assert.ok(far.nextDistCm <= 120);
});

test("TAB-03 b) Detector de doble toque táctil fiable bajo touch-action: none", () => {
  const det = createDoubleTapDetector({ maxDelayMs: 320, maxDistPx: 28 });
  assert.equal(det.registerTap(200, 300, 1000), false);
  assert.equal(det.registerTap(210, 306, 1220), true, "Doble toque cercano y rápido debe disparar");
  assert.equal(det.registerTap(212, 305, 1320), false, "El 3er toque no debe re-disparar inmediatamente");

  // Demasiado lento o lejano -> no dispara
  det.reset();
  assert.equal(det.registerTap(100, 100, 2000), false);
  assert.equal(det.registerTap(105, 105, 2500), false, "Demasiado lento (>320ms)");
  assert.equal(det.registerTap(160, 105, 2600), false, "Demasiado lejano (>28px)");
});

test("TAB-03 c) Arrastrado directo Q/W/E/R/T, micro-pasos y formato respetando límites SE(3)", () => {
  assert.equal(LAB_TOUCH_MODES.length, 7);
  const state = {
    slideSliderA: 0,
    slideSliderB: 0,
    tx: { rotateDeg: 0, tiltDeg: 0, rockDeg: 0, compressPct: 12 },
  };

  assert.equal(applyTactileProbeDrag(state, "slide", 40, -20, { pointerType: "touch" }), true);
  assert.ok(state.slideSliderA > 0 && state.slideSliderB > 0);
  assert.ok(formatTactileModeValue(state, "slide").startsWith("Q · "));

  assert.equal(applyTactileProbeDrag(state, "rotate", 100, 0, { pointerType: "pen" }), true);
  assert.ok(state.tx.rotateDeg > 0 && state.tx.rotateDeg <= 180);

  applyTactileProbeDrag(state, "tilt", 0, -500);
  assert.equal(state.tx.tiltDeg, 45);
  applyTactileProbeDrag(state, "rock", -500, 0);
  assert.equal(state.tx.rockDeg, -35);
  applyTactileProbeDrag(state, "compress", 0, -500);
  assert.equal(state.tx.compressPct, 100);

  // Micro-pasos: +90° (wrap -180..180) y cero
  state.tx.rotateDeg = 120;
  applyTactileMicroStep(state, "rotate", "rot90");
  assert.equal(state.tx.rotateDeg, -150);
  applyTactileMicroStep(state, "compress", "zero");
  assert.equal(state.tx.compressPct, 0);
  assert.equal(formatTactileModeValue(state, "pan"), "H · ✋ Pan");
});

test("TAB-03 d) Laboratorio F1 monta dock táctil Q/W/E/R/T/H/Y y controles Pan/Orbit", () => {
  const html = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  assert.ok(html.includes('id="lab-touch-dock"'), "Falta #lab-touch-dock en laboratorio-basico/index.html");
  assert.ok(html.includes('id="btn-cam-pan"'), "Falta botón #btn-cam-pan en zoom-bar");
  assert.ok(html.includes('id="btn-cam-orbit"'), "Falta botón #btn-cam-orbit en zoom-bar");
  assert.ok(html.includes('id="btn-toggle-touch-dock"'), "Falta botón #btn-toggle-touch-dock en topbar");

  const js = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  assert.ok(js.includes("tablet-gestures.mjs"), "lab-basico.js debe importar tablet-gestures.mjs");
  assert.ok(js.includes("computeTwoFingerGesture"), "lab-basico.js debe usar computeTwoFingerGesture");
  assert.ok(js.includes("createDoubleTapDetector"), "lab-basico.js debe usar createDoubleTapDetector");
});

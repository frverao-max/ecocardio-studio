/**
 * Pruebas TAB-03 + TAB-05 (`tests/tab-03-lab-gestos.test.mjs`).
 *
 * Verifica:
 *   a) Gesto simultáneo de 2 dedos (`computeTwoFingerGesture`): zoom macro/panorámico
 *      respetando [1.5, 120] cm + desplazamiento de paneo exacto por punto medio.
 *   b) Detector de doble toque táctil (`createDoubleTapDetector`).
 *   c) Dirección EXACTA en pantalla de Slide (`Q`) con S-Pen en marco `local` y `anatomical`,
 *      con sonda rotada `0°` y `90°`, y cámara frontal vs `180°` (corrige el eje Y invertido!).
 *   d) Direcciones exactas alineadas al mango 3D de Rotate (360° continuo + dial circular),
 *      Tilt (`+planeNormal`), Rock (`-markDir`) y Compress (`+beamDir`).
 *   e) Integración en `laboratorio-basico/`, `visor-3d/`, `corte-lab.html` e `identificacion/`:
 *      dock táctil, controles Pan/Orbit y Gizmo Blender `MUNDO · ±X / ±Y / ±Z`.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { mapSlideDeltaToSurface } from "../objetos/transductor/cinematica-se3.mjs";
import {
  LAB_TOUCH_MODES,
  computeTwoFingerGesture,
  createDoubleTapDetector,
  applyTactileProbeDrag,
  applyTactileMicroStep,
  formatTactileModeValue,
  surfaceDeltaToSlideSliders,
} from "../laboratorio-basico/tablet-gestures.mjs";

const FRONT_CAM = {
  right: [1, 0, 0],
  up: [0, 1, 0],
  forward: [0, 0, -1],
  fov: (42 * Math.PI) / 180,
};

const BACK_CAM = {
  right: [-1, 0, 0],
  up: [0, 1, 0],
  forward: [0, 0, 1],
  fov: (42 * Math.PI) / 180,
};

const NEUTRAL_POSE = {
  beamDir: [0, 0, -1],
  markDir: [1, 0, 0],
  planeNormal: [0, -1, 0],
};

const FLAT_SAMPLE = {
  tangentU: [1, 0, 0],
  tangentV: [0, 1, 0],
};

test("TAB-03 a) Pellizco + paneo simultáneo de 2 dedos con límites 1.5–120 cm", () => {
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

  const near = computeTwoFingerGesture({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 0 }, { x: 400, y: 0 }, 1.6);
  assert.ok(near.nextDistCm >= 1.5);
  const far = computeTwoFingerGesture({ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 0, y: 0 }, { x: 100, y: 0 }, 118);
  assert.ok(far.nextDistCm <= 120);
});

test("TAB-03 b) Detector de doble toque táctil fiable bajo touch-action: none", () => {
  const det = createDoubleTapDetector({ maxDelayMs: 320, maxDistPx: 28 });
  assert.equal(det.registerTap(200, 300, 1000), false);
  assert.equal(det.registerTap(210, 306, 1220), true);
  assert.equal(det.registerTap(212, 305, 1320), false);

  det.reset();
  assert.equal(det.registerTap(100, 100, 2000), false);
  assert.equal(det.registerTap(105, 105, 2500), false);
  assert.equal(det.registerTap(160, 105, 2600), false);
});

test("TAB-05 c) Slide con S-Pen sigue EXACTAMENTE la punta del lápiz (0°/90° y cámara frontal/trasera)", () => {
  assert.equal(LAB_TOUCH_MODES.length, 7);

  // Verificar que surfaceDeltaToSlideSliders es la inversa EXACTA de mapSlideDeltaToSurface
  for (const rot of [0, 45, 90, -135, 180]) {
    const { dA, dB } = surfaceDeltaToSlideSliders(1.5, -0.8, rot, "local");
    const back = mapSlideDeltaToSurface(dA, dB, rot, "local");
    assert.ok(Math.abs(back.dU - 1.5) < 1e-9, `Inversa U falló en rot=${rot}`);
    assert.ok(Math.abs(back.dV - -0.8) < 1e-9, `Inversa V falló en rot=${rot}`);
  }

  // Caso 1: Marco local, rot = 0°, cámara frontal -> arrastrar S-Pen DERECHA (+60) y ARRIBA (-60)
  // DEBE producir dU > 0 (derecha) y dV > 0 (arriba) en la superficie!
  const st1 = { slideSliderA: 0, slideSliderB: 0, tx: { rotateDeg: 0, slideFrame: "local" } };
  applyTactileProbeDrag(st1, "slide", 60, -60, {
    pointerType: "pen",
    camBasis: FRONT_CAM,
    surfaceSample: FLAT_SAMPLE,
    cameraDistance: 22,
    canvasHeightPx: 540,
  });
  const uv1 = mapSlideDeltaToSurface(st1.slideSliderA, st1.slideSliderB, 0, "local");
  assert.ok(uv1.dU > 1.0, `Arrastrar derecha debe dar +U en superficie (fue ${uv1.dU})`);
  assert.ok(uv1.dV > 1.0, `Arrastrar arriba debe dar +V en superficie (antes estaba invertido! fue ${uv1.dV})`);

  // Caso 2: Sonda rotada 90°, cámara frontal -> arrastrar DERECHA (+60, 0) sigue moviendo +U (derecha)
  const st2 = { slideSliderA: 0, slideSliderB: 0, tx: { rotateDeg: 90, slideFrame: "local" } };
  applyTactileProbeDrag(st2, "slide", 60, 0, {
    pointerType: "pen",
    camBasis: FRONT_CAM,
    surfaceSample: FLAT_SAMPLE,
    cameraDistance: 22,
    canvasHeightPx: 540,
  });
  const uv2 = mapSlideDeltaToSurface(st2.slideSliderA, st2.slideSliderB, 90, "local");
  assert.ok(uv2.dU > 1.0 && Math.abs(uv2.dV) < 1e-6, `Con sonda a 90° debe deslizar recto a la derecha (+U): ${JSON.stringify(uv2)}`);

  // Caso 3: Cámara orbitada 180° (mirando desde atrás) -> arrastrar DERECHA en pantalla mueve -U (= derecha en pantalla!)
  const st3 = { slideSliderA: 0, slideSliderB: 0, tx: { rotateDeg: 0, slideFrame: "local" } };
  applyTactileProbeDrag(st3, "slide", 60, 0, {
    pointerType: "pen",
    camBasis: BACK_CAM,
    surfaceSample: FLAT_SAMPLE,
    cameraDistance: 22,
    canvasHeightPx: 540,
  });
  const uv3 = mapSlideDeltaToSurface(st3.slideSliderA, st3.slideSliderB, 0, "local");
  assert.ok(uv3.dU < -1.0, `Con cámara a 180°, arrastrar derecha en pantalla debe dar -U: ${uv3.dU}`);
});

test("TAB-05 d) Rotate 360° continuo, Tilt (+planeNormal), Rock (-markDir), Compress (+beamDir) y micro-pasos", () => {
  const st = {
    slideSliderA: 0,
    slideSliderB: 0,
    tx: { rotateDeg: 170, tiltDeg: 0, rockDeg: 0, compressPct: 12 },
  };

  // Rotate continuo envuelve +170° -> negativo sin trabarse en 180°
  applyTactileProbeDrag(st, "rotate", 40, 0, { pointerType: "mouse" });
  assert.ok(st.tx.rotateDeg < -160 && st.tx.rotateDeg >= -180, `Debe envolver 360° continuamente: ${st.tx.rotateDeg}`);

  // Tilt: planeNormal=[0,-1,0] (abajo), arrastrar ABAJO (+dy) debe dar +tiltDeg (inclina mango abajo)
  applyTactileProbeDrag(st, "tilt", 0, 50, {
    pointerType: "pen",
    camBasis: FRONT_CAM,
    pose: NEUTRAL_POSE,
  });
  assert.ok(st.tx.tiltDeg > 5, `Arrastrar abajo hacia +planeNormal debe dar +tiltDeg: ${st.tx.tiltDeg}`);

  // Rock: markDir=[1,0,0] (derecha), arrastrar IZQUIERDA (-dx, hacia -markDir) da +rockDeg
  applyTactileProbeDrag(st, "rock", -50, 0, {
    pointerType: "pen",
    camBasis: FRONT_CAM,
    pose: NEUTRAL_POSE,
  });
  assert.ok(st.tx.rockDeg > 5, `Arrastrar izquierda hacia -markDir debe dar +rockDeg: ${st.tx.rockDeg}`);

  // Compress desde tecla inferior (fromKeycap): arrastrar arriba (-dy) aumenta compresión hasta tope 100
  applyTactileProbeDrag(st, "compress", 0, -400, { fromKeycap: true });
  assert.equal(st.tx.compressPct, 100);

  // Micro-pasos: +90° wrap y reset a 0
  st.tx.rotateDeg = 120;
  applyTactileMicroStep(st, "rotate", "rot90");
  assert.equal(st.tx.rotateDeg, -150);
  applyTactileMicroStep(st, "compress", "zero");
  assert.equal(st.tx.compressPct, 0);
  assert.equal(formatTactileModeValue(st, "pan"), "H · ✋ Pan");
});

test("TAB-05 e) Gizmo Blender (MUNDO · ±X/±Y/±Z) y controles táctiles montados en todos los visores 3D", () => {
  const labHtml = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  assert.ok(labHtml.includes('id="lab-touch-dock"'));
  assert.ok(labHtml.includes('id="btn-cam-pan"'));
  assert.ok(labHtml.includes('id="btn-cam-orbit"'));
  assert.ok(labHtml.includes('id="btn-toggle-touch-dock"'));
  assert.ok(labHtml.includes('id="lab-axis-gizmo"'), "Falta Gizmo Blender #lab-axis-gizmo en Lab F1");

  const labJs = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  assert.ok(labJs.includes("AxisGizmo"), "lab-basico.js debe montar AxisGizmo");
  assert.ok(labJs.includes("tablet-gestures.mjs"));

  for (const file of ["visor-3d/visor-lab.js", "monitor-ecografia-real/corte-lab.js", "identificacion/id-lab.js"]) {
    const content = fs.readFileSync(path.resolve(file), "utf8");
    assert.ok(content.includes("mountBlenderGizmoWidget"), `Falta Gizmo Blender en ${file}`);
  }
});

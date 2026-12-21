import test from "node:test";
import assert from "node:assert/strict";
import { BlenderCameraController } from "../visor-3d/camara-blender.mjs";
import { StructureVisibilityManager } from "../visor-3d/aislar-estructuras.mjs";

test("F4-V01 a) Límites de zoom impiden atravesar o perder el objeto", () => {
  const cam = new BlenderCameraController({ distanceCm: 34, minDistanceCm: 8, maxDistanceCm: 95 });
  cam.zoom(-500);
  assert.equal(cam.distanceCm, 8);
  cam.applyPinchZoom(1000);
  assert.equal(cam.distanceCm, 8);
  cam.zoom(500);
  assert.equal(cam.distanceCm, 95);
  cam.applyPinchZoom(0.001);
  assert.equal(cam.distanceCm, 95);
});

test("F4-V01 b) Vista inicial se recupera exacta tras órbita, paneo, zoom y vistas fijas", () => {
  const cam = new BlenderCameraController({ target: [1, -2, 3], yawRad: 0.4, pitchRad: 0.25, distanceCm: 32 });
  const initialEye = cam.getEyePosition();
  cam.orbit(1.3, -0.4);
  cam.pan(5, -3);
  cam.zoom(12);
  cam.setPresetView("superior");
  cam.resetToInitialView();
  const eye = cam.getEyePosition();
  assert.deepEqual(cam.target, [1, -2, 3]);
  assert.equal(cam.yawRad, 0.4);
  assert.equal(cam.pitchRad, 0.25);
  assert.equal(cam.distanceCm, 32);
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(eye[i] - initialEye[i]) < 1e-9);
});

test("F4-V01 c) Órbita 360° vuelve al punto de partida y mantiene base ortonormal", () => {
  const cam = new BlenderCameraController({ target: [0, 0, 0], yawRad: 0.2, pitchRad: 0.3, distanceCm: 30 });
  const start = cam.getEyePosition();
  const steps = 36;
  for (let i = 0; i < steps; i++) {
    cam.orbit((2 * Math.PI) / steps, 0);
    const b = cam.getCameraBasis();
    const dotFR = b.forward[0] * b.right[0] + b.forward[1] * b.right[1] + b.forward[2] * b.right[2];
    const dotFU = b.forward[0] * b.up[0] + b.forward[1] * b.up[1] + b.forward[2] * b.up[2];
    const dotRU = b.right[0] * b.up[0] + b.right[1] * b.up[1] + b.right[2] * b.up[2];
    assert.ok(Math.abs(dotFR) < 1e-6);
    assert.ok(Math.abs(dotFU) < 1e-6);
    assert.ok(Math.abs(dotRU) < 1e-6);
  }
  const end = cam.getEyePosition();
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(end[i] - start[i]) < 1e-6);
});

test("F4-V01 d) Paneo en 4 direcciones y vistas fijas (frontal, lateral, superior, eje_sonda)", () => {
  const cam = new BlenderCameraController({ target: [0, 0, 0], yawRad: 0, pitchRad: 0, distanceCm: 30 });
  cam.pan(2, 0);
  assert.ok(Math.abs(cam.target[0] - 2) < 1e-6);
  cam.pan(-2, 3);
  assert.ok(Math.abs(cam.target[0]) < 1e-6 && Math.abs(cam.target[1] - 3) < 1e-6);
  cam.setPresetView("frontal");
  assert.ok(cam.getEyePosition()[2] > 0);
  cam.setPresetView("lateral");
  assert.ok(cam.getEyePosition()[0] > 0);
  cam.setPresetView("superior");
  assert.ok(cam.getEyePosition()[1] > 20);
  cam.setPresetView("eje_sonda", { origin: [1, 2, 3], planeNormal: [0, 0, 1] });
  assert.deepEqual(cam.target, [1, 2, 3]);
  assert.ok(Math.abs(cam.getEyePosition()[2] - 27) < 1e-6);
});

test("F4-V02 e) Aislar, ocultar, transparentar y restaurar estado inicial exacto", () => {
  const mgr = new StructureVisibilityManager([
    { id: "lv", label: "VI", group: "heart", visible: true, opacity: 1.0 },
    { id: "rv", label: "VD", group: "heart", visible: true, opacity: 1.0 },
    { id: "liver", label: "Hígado", group: "liver", visible: true, opacity: 0.85 },
    { id: "ivc", label: "VCI", group: "heart", visible: true, opacity: 1.0 },
    { id: "ribs", label: "Costillas", group: "thorax", visible: true, opacity: 0.3 },
  ]);
  assert.equal(mgr.isolate("lv"), true);
  assert.deepEqual(mgr.getVisibleIds(), ["lv"]);
  mgr.hide("lv");
  assert.deepEqual(mgr.getVisibleIds(), []);
  mgr.setTransparency("liver", 0.25);
  assert.equal(mgr.getState("liver").opacity, 0.25);
  assert.equal(mgr.getState("liver").visible, true);
  mgr.restoreAll();
  assert.equal(mgr.getVisibleIds().length, 5);
  assert.equal(mgr.getState("liver").opacity, 0.85);
  assert.equal(mgr.getState("ribs").opacity, 0.3);
});

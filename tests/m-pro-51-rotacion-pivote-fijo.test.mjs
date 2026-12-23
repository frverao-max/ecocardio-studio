/**
 * Pruebas M-PRO-51 · Rotación del transductor con pivote fijo en (u, v) sin orbitar
 * alrededor de (0, 0) + arrastre W Rotate suave sin saltos (`tests/m-pro-51-rotacion-pivote-fijo.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";

import { mapSlideDeltaToSurface } from "../objetos/transductor/cinematica-se3.mjs";
import {
  setRotatePreservingSurfacePivot,
  applyTactileProbeDrag,
  applyTactileMicroStep,
} from "../laboratorio-basico/tablet-gestures.mjs";

test("M-PRO-51.1: setRotatePreservingSurfacePivot mantiene (u, v) 100% fijo al rotar fuera de (0, 0)", () => {
  const st = {
    slideSliderA: 3.2,
    slideSliderB: -2.1,
    tx: { rotateDeg: 0, slideFrame: "local" },
  };
  const uv0 = mapSlideDeltaToSurface(st.slideSliderA, st.slideSliderB, st.tx.rotateDeg, "local");

  for (const nextRot of [35, 90, 145, -120, -45, 0]) {
    setRotatePreservingSurfacePivot(st, nextRot);
    const uv = mapSlideDeltaToSurface(st.slideSliderA, st.slideSliderB, st.tx.rotateDeg, "local");
    assert.ok(Math.abs(uv.dU - uv0.dU) < 1e-6, `dU derivó al rotar a ${nextRot}°: ${uv.dU} vs ${uv0.dU}`);
    assert.ok(Math.abs(uv.dV - uv0.dV) < 1e-6, `dV derivó al rotar a ${nextRot}°: ${uv.dV} vs ${uv0.dV}`);
  }
});

test("M-PRO-51.2: applyTactileProbeDrag('rotate') y +90° mantienen pivote fijo sin desplazamientos", () => {
  const st = {
    slideSliderA: 2.5,
    slideSliderB: 1.8,
    tx: { rotateDeg: -35, slideFrame: "local" },
  };
  const uv0 = mapSlideDeltaToSurface(st.slideSliderA, st.slideSliderB, st.tx.rotateDeg, "local");

  applyTactileProbeDrag(st, "rotate", 42, 0, { pointerType: "mouse" });
  const uv1 = mapSlideDeltaToSurface(st.slideSliderA, st.slideSliderB, st.tx.rotateDeg, "local");
  assert.ok(Math.abs(uv1.dU - uv0.dU) < 1e-6 && Math.abs(uv1.dV - uv0.dV) < 1e-6, "Drag rotate no debe mover (u, v)");

  applyTactileMicroStep(st, "rotate", "rot90");
  const uv2 = mapSlideDeltaToSurface(st.slideSliderA, st.slideSliderB, st.tx.rotateDeg, "local");
  assert.ok(Math.abs(uv2.dU - uv0.dU) < 1e-6 && Math.abs(uv2.dV - uv0.dV) < 1e-6, "+90° no debe mover (u, v)");
});

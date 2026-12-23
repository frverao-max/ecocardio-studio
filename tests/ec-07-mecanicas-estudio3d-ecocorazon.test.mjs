/**
 * Pruebas EC-07 · Transferencia de mecánicas de Estudio 3D a Eco Corazón:
 *   - Botón desplegable `☰ Panel` en el borde superior izquierdo, seguido de logo SVG propio y título `Eco Corazón`.
 *   - En modo `Y` Orbit: 1 dedo orbita libremente 360° en toda la pantalla sin interceptar fondo ni sonda.
 *   - Con 2 dedos: motor `computeTwoFingerGesture` (Pan ↑↓←→ + Zoom simultáneo) + `createDoubleTapDetector`.
 *   - Calidad HD constante (`maxDpr: 2.5` sin degradar DPR a `1.35` al hacer zoom/pan/orbit).
 *   - 10 estructuras de superficie volumétricas HD (Plano 0, Inclinado, Ondulada, Cilíndrica, Cúpula, Costillas, Silla, Fosa, Reborde, Cono).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createSandboxSurfaceFields, SANDBOX_SURFACE_CATALOG } from "../superficie-torax/surface-sandbox.mjs";

test("EC-07 a: topbar con botón ☰ Panel en borde superior izquierdo + logo SVG + título Eco Corazón", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const brandStart = html.indexOf('<div class="brand">');
  const brandEnd = html.indexOf("</div>", brandStart);
  assert.ok(brandStart > 0 && brandEnd > brandStart, "Debe existir .brand en index.html");
  const brandHtml = html.slice(brandStart, brandEnd);

  const btnIdx = brandHtml.indexOf('id="btn-toggle-sidebar"');
  const logoIdx = brandHtml.indexOf('class="brand-logo"');
  const titleIdx = brandHtml.indexOf("<h1>Eco Corazón</h1>");
  assert.ok(btnIdx >= 0, "#btn-toggle-sidebar debe estar dentro de .brand");
  assert.ok(logoIdx > btnIdx, "El logo SVG debe ir después del botón ☰ Panel");
  assert.ok(titleIdx > logoIdx, "El título Eco Corazón debe ir después del logo");
  assert.ok(brandHtml.includes("<svg"), "El logo debe ser un SVG propio");

  // Asegurar que no haya botón duplicado en .topbar-actions
  const actionsStart = html.indexOf('<div class="topbar-actions">');
  const actionsEnd = html.indexOf("</header>", actionsStart);
  const actionsHtml = html.slice(actionsStart, actionsEnd);
  assert.ok(!actionsHtml.includes('id="btn-toggle-sidebar"'), "No debe haber #btn-toggle-sidebar duplicado a la derecha");
});

test("EC-07 b: Y-Orbit libre 360°, 2 dedos computeTwoFingerGesture y calidad HD constante sin bajar DPR", () => {
  const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");
  const webglJs = fs.readFileSync(path.resolve("src/webgl3d.js"), "utf8");

  assert.ok(mainJs.includes("computeTwoFingerGesture"), "src/main.js debe usar computeTwoFingerGesture de Estudio 3D");
  assert.ok(mainJs.includes("createDoubleTapDetector"), "src/main.js debe usar createDoubleTapDetector de Estudio 3D");
  assert.ok(mainJs.includes('state.gestureMode !== "pan" && state.gestureMode !== "orbit"'), "Y Orbit no debe ser interceptado por sonda/gizmo");
  assert.ok(!mainJs.includes("maxDpr: isInteracting ? 1.35"), "No debe bajar maxDpr a 1.35 al hacer zoom o mover la cámara");
  assert.ok(!mainJs.includes("maxDpr: isUserInteracting ? 1.35"), "No debe bajar maxDpr a 1.35 durante interacción");
  assert.ok(mainJs.includes("return 2.5") || mainJs.includes("maxDpr: 2.5"), "Debe mantener calidad HD constante (2.5) en escenas ligeras");
  assert.ok(webglJs.includes("Math.min(3.0, Math.max(1.0, maxDprOverride))"), "webgl3d.js debe permitir DPR HD hasta 3.0");
});

test("EC-07 c: 10 superficies volumétricas HD (Estudio 3D) con bloque cerrado y botones en UI", () => {
  const fields = createSandboxSurfaceFields();
  const expected = ["flat", "inclined", "wavy", "cylinder", "dome", "ribs", "saddle", "fossa", "ridge", "cone"];
  assert.deepEqual(Object.keys(fields), expected, "Deben existir las 10 superficies HD de Estudio 3D");

  for (const kind of expected) {
    assert.ok(SANDBOX_SURFACE_CATALOG[kind], `Falta ${kind} en SANDBOX_SURFACE_CATALOG`);
    const structs = fields[kind].buildSurfaceStructures();
    const skin = structs[0];
    assert.equal(skin.isSandboxSurface, true, `${kind} debe marcarse isSandboxSurface: true`);
    assert.equal(skin.mesh.renderIndexCount, undefined, `${kind} debe renderizar el bloque volumétrico completo (caras + paredes laterales)`);
    assert.ok(skin.mesh.positions.length > 6000 * 3, `${kind} debe tener alta resolución geométrica (64x48 × 2 capas)`);
    assert.ok(skin.mesh.indices.length > 18000, `${kind} debe incluir top + bottom + 4 paredes cerradas`);
  }

  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  for (const kind of expected) {
    assert.ok(html.includes(`data-sandbox-surf="${kind}"`), `index.html debe exponer botón para superficie ${kind}`);
  }
});

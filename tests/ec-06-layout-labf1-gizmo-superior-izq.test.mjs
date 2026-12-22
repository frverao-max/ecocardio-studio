/**
 * Pruebas EC-06 · Interfaz estilo Lab F1 en Eco Corazón:
 *   - Gizmo de movilidad 360° (`#axis-gizmo` / MUNDO · ±X/±Y/±Z) en borde superior izquierdo del 3D.
 *   - Panel de opciones acoplado a la izquierda en PC y Galaxy Tab horizontal (`>= 901px`).
 *   - Barra de cámara compacta abajo a la derecha sin tapar el 3D ni el teclado táctil.
 * (`tests/ec-06-layout-labf1-gizmo-superior-izq.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("EC-06 a: #axis-gizmo (MUNDO ±X/±Y/±Z) vive en .stage-axis-gizmo-wrap en borde superior izquierdo (top:12px, left:12px)", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const css = fs.readFileSync(path.resolve("styles.css"), "utf8");

  const wrapIdx = html.indexOf('class="stage-axis-gizmo-wrap"');
  const gizmoIdx = html.indexOf('id="axis-gizmo"');
  const navIdx = html.indexOf('class="blender-nav-cluster"');
  assert.ok(wrapIdx > 0 && gizmoIdx > wrapIdx && gizmoIdx < navIdx, "#axis-gizmo debe estar dentro de .stage-axis-gizmo-wrap y fuera de .blender-nav-cluster");

  const wrapRule = css.slice(css.indexOf(".stage-axis-gizmo-wrap {"), css.indexOf(".blender-nav-cluster {"));
  assert.ok(/top:\s*12px/.test(wrapRule), ".stage-axis-gizmo-wrap debe anclarse en top: 12px");
  assert.ok(/left:\s*12px/.test(wrapRule), ".stage-axis-gizmo-wrap debe anclarse en left: 12px");
});

test("EC-06 b: panel izquierdo acoplado estilo Lab F1 desde >= 901px (PC y Galaxy Tab horizontal), cascada TAB-01 limpia y anti-caché ec06", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const css = fs.readFileSync(path.resolve("styles.css"), "utf8");
  const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");

  assert.ok(css.includes("@media (min-width: 901px)"), "styles.css debe acoplar el panel izquierdo desde >= 901px");
  assert.ok(css.includes("grid-template-columns: 306px 1fr"), "escritorio debe usar panel izquierdo de 306px");
  assert.ok(css.includes("grid-template-columns: 274px 1fr"), "Galaxy Tab horizontal (901-1179px) debe usar panel izquierdo cómodo de 274px");
  assert.ok(css.includes(".workspace.is-lab-docked .stage-hud-top") && css.includes("left: 136px"), "stage-hud-top debe dejar libre la esquina superior izquierda para #axis-gizmo");
  assert.ok(mainJs.includes("window.innerWidth >= 901"), "src/main.js debe acoplar el panel izquierdo en >= 901px");

  // Anti-caché EC-06+
  assert.match(html, /\.\/styles\.css\?v=2026122\d(?:ec\d+|mpro\d+)/, "index.html debe cargar styles.css actualizado");
  assert.match(html, /\.\/src\/main\.js\?v=2026122\d(?:ec\d+|mpro\d+)/, "index.html debe cargar src/main.js actualizado");
});

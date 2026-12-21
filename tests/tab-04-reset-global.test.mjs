/**
 * Pruebas TAB-04 (`tests/tab-04-reset-global.test.mjs`).
 *
 * Verifica cobertura 100% de botón `↺ Reset` visible a 1 toque en la App Principal,
 * Reset completo en `Lab F1` y botón `↺ Reset` conectado en los 6 laboratorios secundarios.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("TAB-04 a) App principal tiene #btn-reset-all visible en .topbar-actions (fuera del menú ⋯)", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const actionsStart = html.indexOf('<div class="topbar-actions">');
  const popoverStart = html.indexOf('<div id="more-menu-popover"');
  assert.ok(actionsStart > 0 && popoverStart > actionsStart);

  const visibleBar = html.slice(actionsStart, popoverStart);
  assert.ok(visibleBar.includes('id="btn-reset-all"'), "#btn-reset-all debe estar visible directo en .topbar-actions");

  const popoverEnd = html.indexOf("</div>", popoverStart);
  const popover = html.slice(popoverStart, popoverEnd);
  assert.equal(popover.includes('id="btn-reset-all"'), false, "No debe duplicarse #btn-reset-all dentro del popover");
});

test("TAB-04 b) Laboratorio F1 reinicia touchMode, las 5 capas handLayers y superficie", () => {
  const js = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  const idx = js.indexOf('$("btn-reset").addEventListener');
  assert.ok(idx > 0);
  const block = js.slice(idx, idx + 1500);
  assert.ok(block.includes('labState.touchMode = "orbit"'), "Reset Lab F1 debe volver touchMode a orbit");
  assert.ok(block.includes("labState.handLayers ="), "Reset Lab F1 debe restaurar handLayers");
  assert.ok(block.includes("surfaceInclined.setAngleDeg(15)"), "Reset Lab F1 debe restaurar ángulo de superficie");
});

test("TAB-04 c) Los 6 laboratorios secundarios tienen botón #btn-reset-lab conectado", () => {
  const labs = [
    ["monitor-ecografia-real/corte-lab.html", "monitor-ecografia-real/corte-lab.js"],
    ["fisica/index.html", "fisica/fisica-lab.js"],
    ["identificacion/index.html", "identificacion/id-lab.js"],
    ["sincronizacion/index.html", "sincronizacion/sync-lab.js"],
    ["eco-pulmonar/index.html", "eco-pulmonar/index.html"],
    ["coach-a5c/index.html", "coach-a5c/index.html"],
  ];

  for (const [htmlFile, jsFile] of labs) {
    const html = fs.readFileSync(path.resolve(htmlFile), "utf8");
    const js = fs.readFileSync(path.resolve(jsFile), "utf8");
    assert.ok(html.includes('id="btn-reset-lab"'), `Falta #btn-reset-lab en ${htmlFile}`);
    assert.ok(js.includes("btn-reset-lab"), `Falta handler de #btn-reset-lab en ${jsFile}`);
  }
});

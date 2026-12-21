/**
 * Pruebas TAB-01 & TAB-02 (`tests/tab-01-layout-tablet.test.mjs`).
 *
 * Verifica:
 *   a) Geometría anti-colisión en Galaxy Tab Horizontal (1138×640, 1024×600) y Vertical (800×1120)
 *      para los 3 modos del teclado táctil (`bottom`, `left`, `right`) y consola S-Pen.
 *   b) Integridad de cascada CSS en `styles.css`: ningún bloque base posterior anula los `@media`
 *      responsivos de tablet, topbar vertical usa 4 columnas y `@media (pointer: coarse)` sube
 *      objetivos táctiles.
 *   c) Consola S-Pen en `lapiz-spen-simulado/spen-layer.css` anclada a la derecha sin tapar el rail.
 *   d) TAB-02: enlaces entre módulos abren en pestaña nueva (`target="_blank" rel="noopener noreferrer"`),
 *      `100dvh` presente en laboratorios y favicon en `laboratorio-basico/index.html`.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  TABLET_VIEWPORTS,
  computeTabletZones,
  auditTabletRects,
  rectsOverlap,
} from "../lib/tablet-layout-rules.mjs";

const CORE_NON_OVERLAPPING_PAIRS = [
  ["dockRail", "touchDock"],
  ["dockRail", "stageHudTop"],
  ["dockRail", "stageHudBottom"],
  ["touchDock", "blenderNav"],
  ["touchDock", "stageHudBottom"],
  ["stageHudBottom", "blenderNav"],
];

test("TAB-01 a) Cero colisiones en Galaxy Tab horizontal y vertical en los 3 modos de teclado", () => {
  for (const vp of Object.values(TABLET_VIEWPORTS)) {
    for (const padLayout of ["bottom", "left", "right"]) {
      const zones = computeTabletZones(vp, { padLayout, spenOpen: false });
      const res = auditTabletRects(zones, CORE_NON_OVERLAPPING_PAIRS);
      assert.equal(
        res.ok,
        true,
        `Colisión en ${vp.id} (${vp.width}x${vp.height}) layout=${padLayout}: ${JSON.stringify(res.collisions)}`
      );
    }
  }
});

test("TAB-01 b) Consola S-Pen abierta no tapa el rail izquierdo ni el teclado táctil inferior", () => {
  for (const vp of [TABLET_VIEWPORTS.galaxyTabLandscape, TABLET_VIEWPORTS.galaxyTabPortrait]) {
    const zones = computeTabletZones(vp, { padLayout: "bottom", spenOpen: true });
    assert.equal(
      rectsOverlap(zones.spenConsole, zones.dockRail),
      false,
      `S-Pen colisiona con dockRail en ${vp.id}`
    );
    assert.equal(
      rectsOverlap(zones.spenConsole, zones.touchDock),
      false,
      `S-Pen colisiona con touchDock en ${vp.id}`
    );
  }
});

test("TAB-01 c) Cascada CSS limpia en styles.css y consola S-Pen despejada en spen-layer.css", () => {
  const css = fs.readFileSync(path.resolve("styles.css"), "utf8");
  const mediaStart = css.indexOf("RESPONSIVE SAMSUNG GALAXY TAB");
  assert.ok(mediaStart > 0, "Falta sección responsiva de tablet en styles.css");

  const fullBleedIdx = css.indexOf("FULL-BLEED PROTAGONIST 3D LAYOUT");
  assert.ok(fullBleedIdx > 0, "Falta bloque FULL-BLEED PROTAGONIST 3D LAYOUT en styles.css");
  assert.ok(
    fullBleedIdx < mediaStart,
    "El bloque base FULL-BLEED debe aparecer ANTES de los @media de tablet para no pisar los breakpoints"
  );

  const afterMedia = css.slice(mediaStart);
  assert.ok(
    afterMedia.includes("grid-template-columns: repeat(4, 1fr)"),
    "En tablet vertical (<=900px) .lab-bar debe usar 4 columnas (1. Sonda .. 4. Tórax)"
  );
  assert.ok(
    afterMedia.includes(".top-layer-switches"),
    "En tablet vertical (<=900px) .top-layer-switches debe tener orden explícito después de .brand"
  );
  assert.ok(
    afterMedia.includes("@media (pointer: coarse)"),
    "Debe existir bloque @media (pointer: coarse) para ergonomía táctil"
  );

  const spenCss = fs.readFileSync(path.resolve("lapiz-spen-simulado/spen-layer.css"), "utf8");
  const consoleBlock = spenCss.slice(spenCss.indexOf(".spen-console {"));
  assert.ok(
    /right:\s*\d+px/.test(consoleBlock),
    ".spen-console debe anclarse a la derecha (right) para no tapar el rail izquierdo ni Q/W/E"
  );
});

test("TAB-02 d) Enlaces entre módulos abren en ventana nueva, favicon presente y 100dvh en laboratorios", () => {
  const mainHtml = fs.readFileSync(path.resolve("index.html"), "utf8");
  const labLinks = mainHtml.match(/<a[^>]+href="\.\/laboratorio-basico\/"[^>]*>/g) || [];
  assert.ok(labLinks.length >= 2, "Debe haber al menos 2 enlaces a ./laboratorio-basico/ en index.html");
  for (const tag of labLinks) {
    assert.ok(tag.includes('target="_blank"'), `Falta target="_blank" en ${tag}`);
    assert.ok(tag.includes("noopener"), `Falta rel="noopener..." en ${tag}`);
  }

  const labHtml = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  assert.ok(labHtml.includes('rel="icon"'), "Falta favicon en laboratorio-basico/index.html");
  const backLink = labHtml.match(/<a[^>]+href="\.\.\/index\.html"[^>]*>/);
  assert.ok(backLink && backLink[0].includes('target="_blank"'), "El enlace ← Eco Corazón debe abrir en otra pestaña");

  const dvhFiles = [
    "laboratorio-basico/lab-basico.css",
    "visor-3d/index.html",
    "monitor-ecografia-real/corte-lab.html",
    "identificacion/index.html",
    "anatomy-atlas-v2/workbench.css",
  ];
  for (const relPath of dvhFiles) {
    const content = fs.readFileSync(path.resolve(relPath), "utf8");
    assert.ok(content.includes("100dvh"), `Falta soporte 100dvh en ${relPath}`);
  }
});

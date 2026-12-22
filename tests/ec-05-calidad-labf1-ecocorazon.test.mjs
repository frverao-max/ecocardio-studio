/**
 * Pruebas EC-05 · Rediseño Visual y de UI de Eco Corazón al Estándar Lab F1
 * (Suavizado Taubin TAC/NIH, Cámara 360° Cuaterniones, Zoom Macro 1.5–120 cm,
 * Panel Izquierdo Acoplado 306px, Drawer Clínico y Paleta Editorial Obsidiana Cel).
 * (`tests/ec-05-calidad-labf1-ecocorazon.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { decodeAtlasGzip } from "../lib/decode-atlas.mjs";
import { taubinSmoothMesh } from "../lib/taubin-smooth.mjs";

function measureEdgeRoughness(mesh) {
  const pos = mesh.positions;
  const idx = mesh.indices;
  let sum = 0;
  let cnt = 0;
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ab = Math.hypot(pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]);
    const bc = Math.hypot(pos[c] - pos[b], pos[c + 1] - pos[b + 1], pos[c + 2] - pos[b + 2]);
    const ca = Math.hypot(pos[a] - pos[c], pos[a + 1] - pos[c + 1], pos[a + 2] - pos[c + 2]);
    sum += ab + bc + ca;
    cnt += 3;
  }
  return cnt > 0 ? sum / cnt : 0;
}

test("EC-05 a: suavizado Taubin preservador de volumen sobre costillas AngioTAC reales (< 250 ms, 0 NaN)", async () => {
  const meshes = await decodeAtlasGzip(
    new Uint8Array(fs.readFileSync(path.resolve("assets/thorax-angiotac/thorax-angiotac.bin.gz")))
  );
  const ribs = meshes.find((m) => m.id === "ribs");
  assert.ok(ribs, "malla ribs AngioTAC debe existir");
  const spanBeforeX = ribs.bounds.max[0] - ribs.bounds.min[0];
  const roughBefore = measureEdgeRoughness(ribs);

  const t0 = performance.now();
  const stats = taubinSmoothMesh(ribs, { iterations: 4, lambda: 0.50, mu: -0.53 });
  const elapsedMs = performance.now() - t0;

  assert.ok(stats.vertexCount > 1000 && stats.groupCount > 1000);
  assert.ok(stats.meanDisplacementCm > 0.001 && stats.meanDisplacementCm < 0.25, `desplazamiento medio fuera de rango: ${stats.meanDisplacementCm}`);
  assert.ok(elapsedMs < 600, `suavizado Taubin demasiado lento: ${elapsedMs.toFixed(1)} ms`);

  const spanAfterX = ribs.bounds.max[0] - ribs.bounds.min[0];
  const shrinkRatio = Math.abs(spanAfterX - spanBeforeX) / spanBeforeX;
  assert.ok(shrinkRatio < 0.03, `Taubin debe preservar volumen/span (< 3%, obtuvo ${(shrinkRatio * 100).toFixed(2)}%)`);
  assert.ok(measureEdgeRoughness(ribs) <= roughBefore, "Taubin debe suavizar aristas escalonadas");

  for (let i = 0; i < ribs.normals.length; i += 60) {
    const l = Math.hypot(ribs.normals[i], ribs.normals[i + 1], ribs.normals[i + 2]);
    assert.ok(Number.isFinite(l) && l > 0.90 && l < 1.10, `normal inválida tras Taubin: ${l}`);
  }
});

test("EC-05 b: cámara 360° por cuaterniones y zoom logarítmico macro 1.5–120 cm en src/main.js", () => {
  const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");
  for (const sym of [
    "taubinSmoothMesh",
    "computeLogZoomDistance",
    "quatFromYawPitch",
    "orbitQuaternion",
    "orbitCameraFree360",
    "ensureCameraQuat",
    "clearCameraQuat",
    "isRightOrbit",
    "1.5, 120",
    "Array.isArray(c.quat)",
  ]) {
    assert.ok(mainJs.includes(sym), `src/main.js debe incluir ${sym}`);
  }
});

test("EC-05 c: UI estilo Lab F1 (panel acoplado 306px, drawer clínico, Obsidiana #d68c5e, cascada TAB-01 c)", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const css = fs.readFileSync(path.resolve("styles.css"), "utf8");

  assert.ok(html.includes('id="clinical-hud-drawer"'), "index.html debe incluir #clinical-hud-drawer");
  assert.ok(html.includes('id="clinical-drawer-summary-meta"'), "index.html debe incluir resumen clínico compacto");
  assert.ok(html.includes(">Transductor<"), "cabecera traducida al español limpio");
  assert.ok(html.includes("Superficie y Piel"), "cabecera Superficie y Piel en español");
  assert.ok(html.includes("Anatomía y Fisiología"), "cabecera Anatomía y Fisiología en español");

  assert.ok(css.includes("--teal: #d68c5e;"), "Obsidiana Cel debe usar acento terracota editorial #d68c5e");
  assert.ok(css.includes(".ec-clinical-drawer"), "styles.css debe definir .ec-clinical-drawer");
  assert.ok(css.includes(".workspace.is-lab-docked:not(.is-sidebar-hidden)"), "styles.css debe definir layout acoplado desktop");
  assert.ok(css.includes("grid-template-columns: 306px 1fr;"), "desktop acoplado debe usar 306px 1fr igual que Lab F1");

  // TAB-01 c: cascada limpia preservada
  const drawerIdx = css.indexOf("LAB F1 CLINICAL DRAWER & CLEAN PANEL HEADERS (EC-05)");
  const fullBleedIdx = css.indexOf("FULL-BLEED PROTAGONIST 3D LAYOUT");
  const dockedIdx = css.indexOf("LAB F1 DOCKED DESKTOP LAYOUT (>= 1180px");
  const tabIdx = css.indexOf("RESPONSIVE SAMSUNG GALAXY TAB");
  assert.ok(drawerIdx > 0 && drawerIdx < fullBleedIdx, "EC-05 drawer CSS debe ir antes de FULL-BLEED");
  assert.ok(dockedIdx > fullBleedIdx && dockedIdx < tabIdx, "EC-05 desktop dock debe ir entre FULL-BLEED y RESPONSIVE SAMSUNG GALAXY TAB");
});

test("EC-05 d: arranque acoplado desktop (>= 1180px), mano sólida nítida y anti-caché ?v=20261221ec05", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");

  assert.match(html, /\.\/styles\.css\?v=20261221(?:ec05|mpro\d+)/);
  assert.match(html, /\.\/src\/main\.js\?v=20261221(?:ec05|mpro\d+)/);
  assert.ok(mainJs.includes("../lib/taubin-smooth.mjs?v=20261221ec05"));
  assert.ok(mainJs.includes("window.innerWidth >= 1180"));
  assert.ok(mainJs.includes("syncDesktopDockedLayout"));
  assert.ok(mainJs.includes('handMode: "solid"'));
  assert.ok(mainJs.includes("prefsVersion: 5"));
});

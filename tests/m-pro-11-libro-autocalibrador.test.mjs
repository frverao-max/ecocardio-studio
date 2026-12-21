/**
 * Pruebas M-PRO-11 (`tests/m-pro-11-libro-autocalibrador.test.mjs`).
 *
 * Verifica:
 *   a) Estructura completa de `docs/libro-ingenieria/` (10 subcarpetas + LIBRO-MAESTRO + index.html + recuerdo en Escritorio intacto).
 *   b) Motor `runCoordinateSearch` converge reduciendo error > 99% dentro de límites.
 *   c) `calibrateCarpalCmcAlignment` ajusta las 5 bases CMC a < 0.02 cm del objetivo.
 *   d) `calibrateGripStability` y `calibrateTransducerContactWindow` barren motores reales con resultados válidos.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  runCoordinateSearch,
  calibrateCarpalCmcAlignment,
  calibrateGripStability,
  calibrateTransducerContactWindow,
} from "../docs/libro-ingenieria/herramientas/auto-calibrador.mjs";

const EXPECTED_FOLDERS = [
  "01-antebrazo-radio-cubito",
  "02-muneca-y-carpo",
  "03-mano-dedos-y-pulgar",
  "04-piel-y-skinning-fco",
  "05-transductor-se3",
  "06-superficies-s0-s7",
  "07-agarre-ik-y-ergonomia",
  "08-motor-3d-webgl2-y-ui",
  "09-anatomia-torax-y-corazon",
  "10-ecografia-2d-y-fisiologia",
  "11-optimizacion-inversa-y-taller-lapiz",
];

test("M-PRO-11 a) Estructura viva de docs/libro-ingenieria/ completa y libro recuerdo intacto", () => {
  const base = path.resolve("docs/libro-ingenieria");
  const maestro = fs.readFileSync(path.join(base, "LIBRO-MAESTRO.md"), "utf8");
  assert.ok(maestro.includes("https://frverao-max.github.io/ecocardio-studio/"), "Faltan enlaces en vivo en LIBRO-MAESTRO.md");
  assert.ok(fs.existsSync(path.join(base, "index.html")), "Falta index.html del libro vivo");
  assert.ok(fs.existsSync(path.join(base, "herramientas/auto-calibrador.mjs")), "Falta auto-calibrador.mjs");

  for (const folder of EXPECTED_FOLDERS) {
    const fPath = path.join(base, "estructuras", folder, "como-se-crea.md");
    assert.ok(fs.existsSync(fPath), `Falta subcarpeta/archivo ${folder}/como-se-crea.md`);
    const content = fs.readFileSync(fPath, "utf8");
    assert.ok(content.length > 500, `Contenido insuficiente en ${folder}/como-se-crea.md`);
  }

  // Verificar que el primer libro recuerdo permanece intacto
  const legacyBook = "C:\\Users\\frver\\Desktop\\Proyectos_Antigravity_Gemini\\eco-corazon\\Libro-Tecnico-EcoCorazon\\Libro-Tecnico-EcoCorazon.html";
  assert.ok(fs.existsSync(legacyBook), "El primer libro recuerdo debe seguir intacto");

  const ch11 = fs.readFileSync(path.join(base, "estructuras/11-optimizacion-inversa-y-taller-lapiz/como-se-crea.md"), "utf8");
  assert.ok(ch11.includes("FreeLM API"), "Falta sección de Prompt Maestro FreeLM API en capítulo 11");
  assert.ok(ch11.includes(".glb"), "Faltan extensiones 3D (.glb) en capítulo 11");
  assert.ok(ch11.includes("S-Pen") && ch11.includes("0 tokens"), "Falta taller local S-Pen / 0 tokens en capítulo 11");
});

test("M-PRO-11 b) runCoordinateSearch converge reduciendo error > 99% dentro de límites", () => {
  const res = runCoordinateSearch({
    initialParams: { x: 2.0, y: -1.5, z: 3.0 },
    bounds: { x: [-5, 5], y: [-5, 5], z: [-5, 5] },
    objectiveFn: (p) => (p.x - 0.5) ** 2 + (p.y + 1.2) ** 2 + (p.z - 2.1) ** 2,
    maxIterations: 250,
  });
  assert.ok(res.improvementPct > 99, `Mejora insuficiente: ${res.improvementPct}%`);
  assert.ok(res.bestError < 1e-3, `Error final alto: ${res.bestError}`);
  assert.ok(res.bestParams.x >= -5 && res.bestParams.x <= 5);
});

test("M-PRO-11 c) calibrateCarpalCmcAlignment converge a < 0.02 cm de targetDistCm en las 5 bases", () => {
  const res = calibrateCarpalCmcAlignment({ targetDistCm: 0.36, maxIterations: 250 });
  assert.equal(res.rows.length, 5);
  assert.ok(res.totalEvaluations > 50);
  for (const row of res.rows) {
    assert.ok(
      Math.abs(row.afterDistCm - 0.36) < 0.02,
      `${row.label} quedó en ${row.afterDistCm} cm (objetivo 0.36 cm)`
    );
  }
  assert.ok(res.codeSnippet.includes("cmcOffset:"));
});

test("M-PRO-11 d) calibrateGripStability y calibrateTransducerContactWindow barren motores reales", () => {
  const grip = calibrateGripStability({ probeType: "linear", useGel: true, surfaceId: "plano0" });
  assert.ok(grip.totalEvaluations >= 30);
  assert.ok(grip.best.contact >= 0.9, `Contacto óptimo bajo: ${grip.best.contact}`);
  assert.ok(Number.isFinite(grip.best.torque) && Number.isFinite(grip.best.slip));

  const tx = calibrateTransducerContactWindow({ surfaceId: "cilindro", probeType: "linear", useGel: true });
  assert.ok(tx.totalEvaluations >= 40);
  assert.ok(tx.best.contact > 0.6, `Contacto óptimo cilindro bajo: ${tx.best.contact}`);
  assert.ok(tx.codeSnippet.includes("createTransducerState"));
});

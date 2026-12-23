/**
 * Pruebas M-PRO-46 · Auditoría de Estudio 3D:
 * - Superficies perezosas (lazy) en `laboratorio-basico/superficies-registry.mjs`
 * - `fastOutlineMode` activo durante drag interactivo en `lab-basico.js`
 * - Cero versiones `?v=` duplicadas para módulos de `objetos/mano-biomecanica/`
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { createLazySurfaceRegistry } from "../laboratorio-basico/superficies-registry.mjs";

test("M-PRO-46.1: createLazySurfaceRegistry construye superficies solo bajo demanda", () => {
  const reg = createLazySurfaceRegistry();
  assert.deepEqual(reg.getLoadedKeys(), [], "Al crear el registro no debe haberse construido ninguna superficie");

  const s0 = reg.getActive("plano0");
  assert.ok(s0.surface && s0.mesh?.positions?.length > 0, "Plano 0 debe construirse al solicitarlo");
  assert.deepEqual(reg.getLoadedKeys(), ["plano0"], "Solo debe estar cargada la superficie activa");

  const sProc = reg.getActive("silla");
  assert.ok(sProc.surface && sProc.mesh?.positions?.length > 0 && Array.isArray(sProc.bones), "Superficie procedural debe construirse bajo demanda");
  assert.deepEqual(reg.getLoadedKeys(), ["plano0", "procedural"]);
});

test("M-PRO-46.2: lab-basico.js activa fastOutlineMode durante arrastre interactivo y usa registro lazy", () => {
  const js = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  assert.ok(js.includes("createLazySurfaceRegistry"), "lab-basico.js debe usar createLazySurfaceRegistry");
  assert.ok(js.includes("fastOutlineMode: isInteractiveDrag"), "renderFrame debe pasar fastOutlineMode: isInteractiveDrag");
  assert.ok(
    js.includes("fastOutlineMode: Boolean(maxDprOverride != null && maxDprOverride < 1.9)"),
    "renderCameraOnly debe activar fastOutlineMode durante arrastre"
  );
});

test("M-PRO-46.3: cero instancias duplicadas por ?v= distinto en módulos de objetos/mano-biomecanica/", () => {
  const files = [
    "laboratorio-basico/lab-basico.js",
    ...fs
      .readdirSync(path.resolve("objetos/mano-biomecanica"))
      .filter((f) => f.endsWith(".mjs") && f !== "eco-corazon-hand-bridge.mjs")
      .map((f) => `objetos/mano-biomecanica/${f}`),
  ];
  const seenVersions = new Map();
  const re = /from\s+["'](?:\.\.?\/)*(?:objetos\/mano-biomecanica\/)?([a-z0-9-]+\.mjs)\?v=([^"']+)["']/g;

  for (const rel of files) {
    const src = fs.readFileSync(path.resolve(rel), "utf8");
    let m;
    while ((m = re.exec(src)) !== null) {
      const mod = m[1];
      const ver = m[2];
      // Solo validar módulos que viven dentro de objetos/mano-biomecanica/
      if (!fs.existsSync(path.resolve("objetos/mano-biomecanica", mod))) continue;
      if (!seenVersions.has(mod)) seenVersions.set(mod, new Set());
      seenVersions.get(mod).add(ver);
    }
  }

  const conflicts = [];
  for (const [mod, vers] of seenVersions.entries()) {
    if (vers.size > 1) {
      conflicts.push(`${mod}: [${Array.from(vers).join(", ")}]`);
    }
  }
  assert.deepEqual(conflicts, [], `Versiones ?v= desincronizadas detectadas:\n${conflicts.join("\n")}`);
});

import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  COMMON_FRAME,
  armToTrunkCm,
  trunkToArmCm,
  angioTacToCommonCm,
  loadCommonAnatomyCatalog,
  getStructureBoundsCommon,
  centerDistanceCm,
  aabbSeparationCm,
  verifyAnatomicalRelations,
} from "../objetos/anatomia/coordenadas-comunes.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

test("F3-A03 a) Transformaciones SCC-EC brazo↔tronco y AngioTAC son exactas e inversibles", () => {
  const sample = [1.5, -11.4, 5.2];
  const trunk = armToTrunkCm(sample);
  const back = trunkToArmCm(trunk);
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(back[i] - sample[i]) < 1e-6);
  }
  const orig = [10, -2, 4];
  const reg = angioTacToCommonCm(orig);
  assert.ok(Math.abs(reg[0] - (10 * 0.9 - 0.35)) < 1e-6);
  assert.ok(Math.abs(reg[1] - (-2 * 0.9 + 4.45)) < 1e-6);
  assert.ok(Math.abs(reg[2] - (4 * 0.9 - 1.65)) < 1e-6);
  assert.equal(COMMON_FRAME.units, "cm");
});

test("F3-A03 b) Catálogo unificado carga 18 mallas NIH + 4 AngioTAC + 252 estructuras atlas-v2", async () => {
  const cat = await loadCommonAnatomyCatalog(REPO_ROOT);
  assert.equal(cat.nihCount, 18);
  assert.equal(cat.thoraxCount, 4);
  assert.equal(cat.atlasCount, 252);

  for (const id of ["lv", "rv", "la", "ra", "septum", "aorta", "desc_aorta", "ivc", "sternum", "ribs", "costal_cartilage", "liver"]) {
    const b = getStructureBoundsCommon(cat, id);
    assert.ok(b, `Falta estructura ${id}`);
    assert.ok(b.boundsCm.center.every(Number.isFinite), `Centro no finito en ${id}`);
    assert.ok(b.sizeCm.every((s) => s > 0), `Tamaño inválido en ${id}`);
  }
});

test("F3-A03 c) Relaciones anatómicas cardinales y separación brazo↔corazón se cumplen en SCC-EC", async () => {
  const cat = await loadCommonAnatomyCatalog(REPO_ROOT);
  const res = verifyAnatomicalRelations(cat);
  const failed = res.checks.filter((c) => !c.passed);
  assert.equal(res.allPassed, true, `Fallos: ${JSON.stringify(failed)}`);

  const lv = getStructureBoundsCommon(cat, "lv");
  const la = getStructureBoundsCommon(cat, "la");
  const liver = getStructureBoundsCommon(cat, "liver");
  const ivc = getStructureBoundsCommon(cat, "ivc");
  assert.ok(centerDistanceCm(lv, la) > 0);
  assert.equal(aabbSeparationCm(liver, ivc), 0);
});

test("F3-A03 d) Integridad SHA-256 de los binarios reales NIH y AngioTAC coincide con manifest.json", async () => {
  const cat = await loadCommonAnatomyCatalog(REPO_ROOT);
  const sha = (rel) =>
    crypto.createHash("sha256").update(fs.readFileSync(path.join(REPO_ROOT, rel))).digest("hex");

  assert.equal(
    sha("assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz"),
    cat.nihManifest.files.bin_gz.sha256
  );
  assert.equal(
    sha("assets/thorax-angiotac/thorax-angiotac.bin.gz"),
    cat.thoraxManifest.file.sha256
  );
});

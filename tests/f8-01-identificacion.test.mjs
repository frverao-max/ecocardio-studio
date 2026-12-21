import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { decodeAtlasBuffer } from "../lib/decode-atlas.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";
import { evaluateStandardWindows } from "../monitor-ecografia-real/corte-3d-a-2d.mjs";
import {
  resolveStructureIdentity,
  verify3DTo2DIdentityMap,
  IdentificationQuizSession,
} from "../identificacion/modo-identificacion.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

function loadRealMeshes() {
  const load = (rel) => {
    const raw = zlib.gunzipSync(fs.readFileSync(path.join(REPO_ROOT, rel)));
    return decodeAtlasBuffer(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  };
  return [
    ...load("assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz"),
    ...load("assets/thorax-angiotac/thorax-angiotac.bin.gz"),
  ];
}

test("F8-01 a) Toda estructura visible en 2D (PLAX, PSAX, A4C, Subx 4C, VCI) corresponde 1:1 a su malla 3D", () => {
  const meshes = loadRealMeshes();
  const meshIds = meshes.map((m) => m.id);
  const windowsData = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "data/acoustic-windows.json"), "utf8"));
  const results = evaluateStandardWindows({ meshes, windowsData, probeSpec: PROBE_SPECS.phased });

  for (const wId of ["plax", "psax_ao", "a4c", "subx_4c", "subx_ivc"]) {
    const frame = results[wId];
    const check = verify3DTo2DIdentityMap(meshIds, frame.windowStructures);
    assert.equal(check.valid, true, `Ventana ${wId} sin mapa 1:1: ${JSON.stringify(check)}`);
    assert.ok(check.matchedCount > 0);
  }
  assert.ok(resolveStructureIdentity("lv").name.length > 0);
});

test("F8-01 b) IdentificationQuizSession evalúa aciertos, errores, puntaje y reinicio", () => {
  const quiz = new IdentificationQuizSession(["lv", "rv", "la", "ra"], 4);
  const q1 = quiz.nextQuestion();
  assert.equal(q1.options.length, 4);
  const r1 = quiz.submitAnswer(q1.targetId);
  assert.equal(r1.isCorrect, true);
  assert.equal(r1.score.correct, 1);
  assert.equal(r1.score.pct, 100);

  const q2 = quiz.nextQuestion();
  const wrongOpt = q2.options.find((o) => o.id !== q2.targetId).id;
  const r2 = quiz.submitAnswer(wrongOpt);
  assert.equal(r2.isCorrect, false);
  assert.equal(r2.score.correct, 1);
  assert.equal(r2.score.total, 2);
  assert.equal(r2.score.pct, 50);

  quiz.reset();
  assert.deepEqual(quiz.getScore(), { correct: 0, total: 0, pct: 0 });
});

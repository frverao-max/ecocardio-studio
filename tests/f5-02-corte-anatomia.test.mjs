import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { decodeAtlasBuffer } from "../lib/decode-atlas.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";
import { sliceAnatomyToBModeFrame, evaluateStandardWindows } from "../monitor-ecografia-real/corte-3d-a-2d.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

function loadRealMeshes() {
  const load = (rel) => {
    const gz = fs.readFileSync(path.join(REPO_ROOT, rel));
    const raw = zlib.gunzipSync(gz);
    return decodeAtlasBuffer(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  };
  return [
    ...load("assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz"),
    ...load("assets/thorax-angiotac/thorax-angiotac.bin.gz"),
  ];
}

const WINDOWS_DATA = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, "data/acoustic-windows.json"), "utf8")
);

test("F5-02 a) Ventanas estándar PLAX, PSAX, A4C, Subcostal y VCI cortan las estructuras esperadas", () => {
  const meshes = loadRealMeshes();
  const results = evaluateStandardWindows({ meshes, windowsData: WINDOWS_DATA, probeSpec: PROBE_SPECS.phased });

  // PLAX: LV, RV, LA + mitral/aorta
  const plax = new Set(results.plax.windowStructures);
  assert.ok(plax.has("lv") && plax.has("rv") && plax.has("la"), `PLAX faltan cámaras: ${[...plax]}`);

  // PSAX: transversal cardiac structures
  const psax = new Set(results.psax_ao.windowStructures);
  assert.ok(psax.has("aortic_valve") || psax.has("aorta"), `PSAX_ao sin Ao: ${[...psax]}`);
  assert.ok(psax.has("la") || psax.has("ra") || psax.has("rv"), `PSAX_ao incompleto: ${[...psax]}`);

  // A4C: 4 chambers
  const a4c = new Set(results.a4c.windowStructures);
  assert.ok(a4c.has("lv") && a4c.has("rv") && a4c.has("la") && a4c.has("ra"), `A4C faltan cámaras: ${[...a4c]}`);

  // Subcostal 4C: liver + cardiac chambers
  const subx4c = new Set(results.subx_4c.windowStructures);
  assert.ok(subx4c.has("liver") && (subx4c.has("rv") || subx4c.has("ra") || subx4c.has("lv")), `Subx 4C: ${[...subx4c]}`);

  // Subcostal VCI: IVC + liver
  const subxIvc = new Set(results.subx_ivc.windowStructures);
  assert.ok(subxIvc.has("ivc") && subxIvc.has("liver"), `Subx VCI: ${[...subxIvc]}`);
});

test("F5-02 b) Mover la sonda en 3D cambia los contornos 2D coherentemente", () => {
  const meshes = loadRealMeshes();
  const basePose = WINDOWS_DATA.windows.find((w) => w.id === "plax").basePose;
  const movedPose = {
    ...basePose,
    origin: [basePose.origin[0] + 2.5, basePose.origin[1] - 1.5, basePose.origin[2]],
  };
  const f1 = sliceAnatomyToBModeFrame({ meshes, pose: basePose, probeSpec: PROBE_SPECS.phased, depthCm: 17 });
  const f2 = sliceAnatomyToBModeFrame({ meshes, pose: movedPose, probeSpec: PROBE_SPECS.phased, depthCm: 17 });
  assert.notEqual(f1.totalSegments, f2.totalSegments);
});

test("F5-02 c) Convención cardiológica/radiológica ubica notch y screenX en lados opuestos", () => {
  const meshes = loadRealMeshes();
  const pose = WINDOWS_DATA.windows.find((w) => w.id === "a4c").basePose;
  const fc = sliceAnatomyToBModeFrame({ meshes, pose, probeSpec: PROBE_SPECS.phased, depthCm: 18, convention: "cardio", canvasWidthPx: 400 });
  const fr = sliceAnatomyToBModeFrame({ meshes, pose, probeSpec: PROBE_SPECS.phased, depthCm: 18, convention: "radio", canvasWidthPx: 400 });
  assert.equal(fc.notchSide, "right");
  assert.equal(fr.notchSide, "left");

  const ptC = fc.contoursById.lv.loops[0][0];
  const ptR = fr.contoursById.lv.loops[0][0];
  assert.ok(Math.abs(ptC.screenX + ptR.screenX - 400) < 1e-6, "screenX debe espejarse exactamente");
});

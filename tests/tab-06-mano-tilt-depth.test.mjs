import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildOperatorHandDrawItems,
  evaluateOperatorHandChirality,
} from "../transductor/operator-hand-model.mjs";
import { decodeAtlasGzip } from "../lib/decode-atlas.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("TAB-06 a) Quiralidad anatómica exacta de mano izquierda (<0) vs derecha (>0) y anclaje meñique válido", () => {
  for (const probeType of ["phased", "linear", "curvilinear"]) {
    const chiRight = evaluateOperatorHandChirality("right", probeType);
    const chiLeft = evaluateOperatorHandChirality("left", probeType);
    assert.ok(chiRight > 0.5, `${probeType} right chirality must be > 0.5, got ${chiRight}`);
    assert.ok(chiLeft < -0.5, `${probeType} left chirality must be < -0.5, got ${chiLeft}`);
  }

  // Verificar que left hand con proyección de superficie + Tilt ±75° genera mallas finitas y válidas (sin bug lo > hi)
  const pose = {
    origin: [6.33, -4.23, 5.24],
    beamDir: [-0.67, 0.41, -0.62],
    markDir: [0.74, 0.27, -0.61],
    planeNormal: [-0.07, -0.87, -0.49],
  };
  const projectSurfacePoint = (wPt) => ({
    point: [wPt[0], wPt[1], wPt[2] + 0.2],
    normal: [0.67, -0.41, 0.62],
    signedDistanceCm: 0.2,
  });

  for (const handedness of ["left", "right"]) {
    for (const tilt of [-75, 0, 75]) {
      const items = buildOperatorHandDrawItems(pose, "phased", {
        mode: "ghost",
        handedness,
        moves: { tilt, rock: 0, compress: 20 },
        projectSurfacePoint,
      });
      assert.ok(items.length >= 2, `must build hand + cuff for ${handedness} at tilt=${tilt}`);
      for (const it of items) {
        for (let i = 0; i < it.mesh.positions.length; i++) {
          assert.ok(Number.isFinite(it.mesh.positions[i]), `NaN/Inf in ${it.id}`);
        }
      }
    }
  }
});

test("TAB-06 b) Penetración del haz 3D alcanza la aorta y el callado aórtico sin recorte de 14 cm", async () => {
  const webgl = read("src/webgl3d.js");
  assert.ok(
    !webgl.includes("Math.min(depthCm || 6.0, 14.0)"),
    "src/webgl3d.js must NOT hard-cap visualBeamDepthCm at 14.0 cm"
  );
  assert.match(
    webgl,
    /visualBeamDepthCm\s*=\s*Math\.max\(2\.0,\s*Math\.min\(depthCm \|\| 6\.0,\s*30\.0\)\)/,
    "visualBeamDepthCm should allow up to 30 cm"
  );

  // Medir distancia real desde A4C / A5C al techo del callado aórtico en atlas NIH
  const wins = JSON.parse(read("data/acoustic-windows.json")).windows;
  const heart = await decodeAtlasGzip(
    new Uint8Array(fs.readFileSync(path.join(ROOT, "assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz")))
  );
  const aorta = heart.find((m) => m.id === "aorta");
  assert.ok(aorta, "NIH aorta mesh must exist");
  let minY = 1e9, maxY = -1e9, sumX = 0, sumZ = 0, n = 0;
  for (let i = 0; i < aorta.positions.length; i += 3) {
    sumX += aorta.positions[i];
    minY = Math.min(minY, aorta.positions[i + 1]);
    maxY = Math.max(maxY, aorta.positions[i + 1]);
    sumZ += aorta.positions[i + 2];
    n++;
  }
  const archTop = [sumX / n, maxY, sumZ / n];
  const a4c = wins.find((w) => w.id === "a4c");
  const distA4cArch = Math.hypot(
    archTop[0] - a4c.basePose.origin[0],
    archTop[1] - a4c.basePose.origin[1],
    archTop[2] - a4c.basePose.origin[2]
  );

  const mainJs = read("src/main.js");
  const mA4c = mainJs.match(/a4c:\s*\{[\s\S]*?depthCm:\s*([\d.]+)/);
  assert.ok(mA4c, "a4c depthCm must exist in WINDOW_GUIDE_META");
  const a4cDepth = Number(mA4c[1]);
  assert.ok(
    a4cDepth > distA4cArch,
    `a4c default depth (${a4cDepth} cm) must exceed distance to aortic arch (${distA4cArch.toFixed(1)} cm)`
  );
});

test("TAB-06 c) App principal: Tilt ±75°, Depth 4–28 cm y Brazo Izquierdo por defecto en Tórax/Corazón", () => {
  const html = read("index.html");
  const mainJs = read("src/main.js");

  assert.match(html, /id="sl-tilt"[^>]*min="-75"[^>]*max="75"/, "#sl-tilt must span -75..+75");
  assert.match(html, /id="sl-depth"[^>]*min="4"[^>]*max="28"/, "#sl-depth must span 4..28 cm");
  assert.match(html, /id="btn-hud-hand-side"/, "HUD quick Izq/Der toggle must exist");

  assert.ok(!mainJs.includes("clampNum(state.targetMoves.tilt + delta, -45, 45)"), "tilt step must not clamp at ±45");
  assert.ok(!mainJs.includes("clampNum(state.targetMoves.tilt + dir * 1, -45, 45)"), "pad tilt must not clamp at ±45");
  assert.match(mainJs, /labId === "thorax"[\s\S]{0,220}state\.handSide = "left"/, "thorax lab must default to left hand");
});

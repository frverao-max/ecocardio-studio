/**
 * Pruebas M-PRO-49 · Pool WebGL2 Zero-GC por ID (0 fugas VRAM) y modularización
 * de `laboratorio-basico/atlas-y-ventanas-controller.mjs` (`tests/m-pro-49-gpu-pool-modular.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { Viewport3D } from "../src/webgl3d.js";

test("M-PRO-49.1: bindMeshVao reutiliza 1 VAO + 3 VBOs por poolId sin crear buffers nuevos ni re-subir en cámara/contorno", () => {
  let createdVaos = 0;
  let createdBufs = 0;
  let bufferDataCalls = 0;
  let bufferSubDataCalls = 0;
  let boundVaos = 0;

  const mockGl = {
    ARRAY_BUFFER: 1,
    ELEMENT_ARRAY_BUFFER: 2,
    DYNAMIC_DRAW: 3,
    STATIC_DRAW: 4,
    STREAM_DRAW: 5,
    FLOAT: 6,
    createVertexArray: () => ({ id: ++createdVaos }),
    createBuffer: () => ({ id: ++createdBufs }),
    bindVertexArray: () => { boundVaos++; },
    bindBuffer: () => {},
    bufferData: () => { bufferDataCalls++; },
    bufferSubData: () => { bufferSubDataCalls++; },
    enableVertexAttribArray: () => {},
    vertexAttribPointer: () => {},
  };

  const fakeViewport = Object.create(Viewport3D.prototype);
  fakeViewport.gl = mockGl;
  fakeViewport.meshCache = new WeakMap();
  fakeViewport.idBufferPool = new Map();

  const makeMesh = (n = 300) => ({
    positions: new Float32Array(n * 3),
    normals: new Float32Array(n * 3),
    indices: new Uint32Array(n * 3),
  });

  // Frame 1: primera vez -> crea 1 VAO y 3 VBOs
  const m1 = makeMesh(300);
  fakeViewport.bindMeshVao(m1, "muscle_fds");
  assert.equal(createdVaos, 1);
  assert.equal(createdBufs, 3);
  assert.equal(bufferDataCalls, 3);
  assert.equal(bufferSubDataCalls, 0);

  // Pasada de contorno o renderCameraOnly con la misma malla -> 0 uploads
  fakeViewport.bindMeshVao(m1, "muscle_fds");
  assert.equal(createdVaos, 1);
  assert.equal(createdBufs, 3);
  assert.equal(bufferDataCalls, 3);
  assert.equal(bufferSubDataCalls, 0);
  assert.equal(boundVaos, 2);

  // Frame 2..10 de arrastre: 9 objetos mesh nuevos con el mismo poolId -> 0 VAOs/VBOs nuevos, solo bufferSubData
  for (let f = 0; f < 9; f++) {
    fakeViewport.bindMeshVao(makeMesh(300), "muscle_fds");
  }
  assert.equal(createdVaos, 1, "No debe crear VAOs adicionales en arrastre");
  assert.equal(createdBufs, 3, "No debe crear VBOs adicionales en arrastre (0 fugas VRAM)");
  assert.equal(bufferDataCalls, 3, "No debe reasignar VRAM cuando la capacidad alcanza");
  assert.equal(bufferSubDataCalls, 27, "Debe actualizar in-place con bufferSubData (3×9)");
});

test("M-PRO-49.2: lab-basico.js delega Atlas Netter y Ventanas Eco al controlador modular", () => {
  const labJs = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  const ctrlJs = fs.readFileSync(path.resolve("laboratorio-basico/atlas-y-ventanas-controller.mjs"), "utf8");
  assert.match(labJs, /atlas-y-ventanas-controller\.mjs\?v=2026\d{4}mpro\d+/);
  assert.match(labJs, /\.\.\/src\/webgl3d\.js\?v=2026\d{4}mpro\d+/);
  assert.ok(ctrlJs.includes("export function createAtlasAndWindowsController"));
});

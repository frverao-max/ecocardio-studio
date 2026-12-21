/**
 * Pruebas F2-02 · Integridad visual y dimensional de las 3 sondas 3D (`transductor/transductor-model.mjs`).
 *
 * Verifica sin DOM ni WebGL2:
 *  a) Contrato `{ body, lens, notch, centerLine, cable }`, posiciones finitas, índices válidos y normales unitarias.
 *  b) Fidelidad dimensional de lente y ancho de huella respecto a `PROBE_SPECS`.
 *  c) Notch estrictamente en +X (+markDir) y `centerLine` simétrica en x = 0.
 *  d) Continuidad carcasa–cable, presupuesto de polígonos (≤ 2.200 triángulos/sonda) y `transformLocalToWorldMesh`.
 */

import test from "node:test";
import assert from "node:assert/strict";

import {
  PROBE_SPECS,
  buildProbeModel,
  transformLocalToWorldMesh,
} from "../transductor/transductor-model.mjs";

const PROBE_TYPES = ["linear", "phased", "curvilinear"];
const PARTS = ["body", "lens", "notch", "centerLine", "cable"];

function assertValidMesh(mesh, label) {
  assert.ok(mesh && mesh.positions && mesh.normals && mesh.indices && mesh.bounds, `${label}: faltan atributos`);
  const nVerts = mesh.positions.length / 3;
  assert.ok(nVerts > 0 && mesh.positions.length % 3 === 0, `${label}: posiciones vacías o inválidas`);
  assert.equal(mesh.normals.length, mesh.positions.length, `${label}: longitud de normales no coincide`);
  assert.ok(mesh.indices.length > 0 && mesh.indices.length % 3 === 0, `${label}: índices vacíos o no múltiplos de 3`);

  for (let i = 0; i < mesh.positions.length; i++) {
    assert.ok(Number.isFinite(mesh.positions[i]), `${label}: posición no finita en [${i}]`);
  }
  for (let i = 0; i < mesh.indices.length; i++) {
    const idx = mesh.indices[i];
    assert.ok(idx >= 0 && idx < nVerts, `${label}: índice fuera de rango (${idx} ≥ ${nVerts})`);
  }
  for (let i = 0; i < mesh.normals.length; i += 3) {
    const nx = mesh.normals[i];
    const ny = mesh.normals[i + 1];
    const nz = mesh.normals[i + 2];
    const len = Math.hypot(nx, ny, nz);
    // Vértices polares degenerados pueden normalizarse a [0,0,0] o [0,1,0]; verificar finitud y norma ≤ 1+tol
    assert.ok(Number.isFinite(len), `${label}: normal no finita en vértice ${i / 3}`);
    assert.ok(Math.abs(len - 1) < 1e-3, `${label}: normal no unitaria en vértice ${i / 3} (|n|=${len})`);
  }
}

test("a) Contrato e integridad de mallas en las 3 sondas", () => {
  for (const type of PROBE_TYPES) {
    const model = buildProbeModel(type);
    for (const part of PARTS) {
      assertValidMesh(model[part], `${type}.${part}`);
    }
  }
});

test("b) Fidelidad dimensional de lente (z ≈ 0) y ancho de huella respecto a PROBE_SPECS", () => {
  for (const type of PROBE_TYPES) {
    const spec = PROBE_SPECS[type];
    const { lens } = buildProbeModel(type);
    const widthX = lens.bounds.max[0] - lens.bounds.min[0];
    assert.ok(
      Math.abs(lens.bounds.max[2]) <= 0.12,
      `${type}: lente debe contactar piel cerca de z=0 (maxZ=${lens.bounds.max[2].toFixed(3)})`
    );
    assert.ok(
      Math.abs(widthX - spec.footprintWidthCm) <= 0.40,
      `${type}: ancho de lente ${widthX.toFixed(2)} cm debe coincidir con footprintWidthCm=${spec.footprintWidthCm} (±0.40 cm)`
    );
  }
});

test("c) Orientación del notch (+X) y simetría de centerLine (x = 0)", () => {
  for (const type of PROBE_TYPES) {
    const { notch, centerLine } = buildProbeModel(type);
    assert.ok(
      notch.bounds.min[0] > 0,
      `${type}: notch debe ubicarse estrictamente en +X (minX=${notch.bounds.min[0].toFixed(3)})`
    );
    const symErr = Math.abs(centerLine.bounds.min[0] + centerLine.bounds.max[0]);
    assert.ok(
      symErr < 0.02,
      `${type}: centerLine debe ser simétrica en x=0 (|minX+maxX|=${symErr.toFixed(4)})`
    );
  }
});

test("d) Continuidad carcasa–cable, presupuesto de triángulos (≤ 2.200) y transformación a mundo", () => {
  const samplePose = {
    origin: [1.5, -2.0, 0.2],
    markDir: [0, 1, 0],
    planeNormal: [-1, 0, 0],
    beamDir: [0, 0, -1],
  };

  for (const type of PROBE_TYPES) {
    const model = buildProbeModel(type);
    const gapZ = model.body.bounds.min[2] - model.cable.bounds.max[2];
    assert.ok(
      gapZ <= 0.30,
      `${type}: el cable debe unirse a la cola de body (gapZ=${gapZ.toFixed(3)} cm)`
    );
    assert.ok(
      model.cable.bounds.min[2] < model.body.bounds.min[2] - 2.0,
      `${type}: el cable debe extenderse ≥ 2 cm hacia -Z`
    );

    const totalTris = PARTS.reduce((acc, p) => acc + model[p].indices.length / 3, 0);
    assert.ok(
      totalTris <= 2200,
      `${type}: presupuesto superado (${totalTris} > 2200 triángulos)`
    );

    const worldBody = transformLocalToWorldMesh(model.body, samplePose, 1.0);
    assertValidMesh(worldBody, `${type}.worldBody`);
    assert.equal(worldBody.ephemeral, true);
  }
});

/**
 * Pruebas M-PRO-55 · Transductor como Masa Sólida Prioritaria (SDF) + Deformación Elástica
 * de la superficie al paso de la sonda (`tests/m-pro-55-transductor-masa-solida-sdf.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";

import {
  COMPLEX_SURFACE_SCENARIO_IDS,
  ProceduralSurfaceField,
  evalSolidProbeSignedDistance,
} from "../superficies-base/procedural-superficie.mjs";
import { PROBE_SPECS } from "../transductor/transductor-model.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";

test("M-PRO-55.1: 0 vértices de la malla deformada penetran el volumen sólido del transductor en N1–N12", () => {
  const sf = new ProceduralSurfaceField();
  const maneuvers = [
    { compressPct: 40 },
    { rotateDeg: 65, compressPct: 50 },
    { tiltDeg: -30, compressPct: 45 },
    { rockDeg: 22, compressPct: 50 },
  ];

  for (const id of COMPLEX_SURFACE_SCENARIO_IDS) {
    sf.applyPreset(id);
    for (const mv of maneuvers) {
      sf.releaseIndentation();
      const pkt = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", ...mv }), PROBE_SPECS.linear);
      const mesh = sf.buildDeformedMesh({
        centerU: pkt.surfaceSample.u,
        centerV: pkt.surfaceSample.v,
        depthCm: pkt.mechanics.effectiveIndentCm,
        probePose: pkt.pose,
        probeType: "linear",
      });

      const p = pkt.pose;
      const topVerts = mesh.positions.length / 6;
      let minSd = Infinity;
      for (let i = 0; i < topVerts; i++) {
        const x = mesh.positions[i * 3];
        const y = mesh.positions[i * 3 + 1];
        const z = mesh.positions[i * 3 + 2];
        const dx = x - p.origin[0];
        const dy = y - p.origin[1];
        const dz = z - p.origin[2];
        const lx = dx * p.markDir[0] + dy * p.markDir[1] + dz * p.markDir[2];
        const ly = dx * p.planeNormal[0] + dy * p.planeNormal[1] + dz * p.planeNormal[2];
        const lz = dx * p.beamDir[0] + dy * p.beamDir[1] + dz * p.beamDir[2];
        const sd = evalSolidProbeSignedDistance("linear", lx, ly, lz);
        if (sd < minSd) minSd = sd;
      }
      assert.ok(minSd >= 0.01, `${id} ${JSON.stringify(mv)}: la piel penetra el transductor (minSd=${minSd.toFixed(3)} cm)`);
    }
  }
});

test("M-PRO-55.2: la huella deformada en la piel rota 90° junto con la orientación real del transductor lineal", () => {
  const sf = new ProceduralSurfaceField({ presetId: "blando_profundo" });

  const pkt0 = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", rotateDeg: 0, compressPct: 70 }), PROBE_SPECS.linear);
  const m0 = sf.buildDeformedMesh({
    centerU: 0,
    centerV: 0,
    depthCm: pkt0.mechanics.effectiveIndentCm,
    probePose: pkt0.pose,
    probeType: "linear",
  });

  sf.releaseIndentation();
  const pkt90 = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", rotateDeg: 90, compressPct: 70 }), PROBE_SPECS.linear);
  const m90 = sf.buildDeformedMesh({
    centerU: 0,
    centerV: 0,
    depthCm: pkt90.mechanics.effectiveIndentCm,
    probePose: pkt90.pose,
    probeType: "linear",
  });

  // Comparar profundidad en (u=2.0, v=0) vs (u=0, v=2.0) entre rot=0° y rot=90°
  const sampleZ = (mesh, tu, tv) => {
    let best = Infinity;
    let bz = 0;
    const topVerts = mesh.positions.length / 6;
    for (let i = 0; i < topVerts; i++) {
      const d = Math.hypot(mesh.positions[i * 3] - tu, mesh.positions[i * 3 + 1] - tv);
      if (d < best) {
        best = d;
        bz = mesh.positions[i * 3 + 2];
      }
    }
    return bz;
  };

  // A 0°, el lente largo está en eje U -> (2.0, 0) se hunde más que en rot=90°
  const zU_rot0 = sampleZ(m0, 2.0, 0);
  const zU_rot90 = sampleZ(m90, 2.0, 0);
  assert.ok(zU_rot0 < zU_rot90 - 0.15, `Huella lineal debe seguir Rotate 0° vs 90° (zU0=${zU_rot0.toFixed(2)} vs zU90=${zU_rot90.toFixed(2)})`);
});

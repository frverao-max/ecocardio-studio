/**
 * Pruebas M-PRO-56 · Campo Elástico Continuo (tejido adyacente se deforma suavemente
 * sin escalones y las costillas/relieves subsuperficiales se desplazan junto con la pared)
 * (`tests/m-pro-56-campo-elastico-costillas.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";

import { ProceduralSurfaceField } from "../superficies-base/procedural-superficie.mjs";
import { PROBE_SPECS } from "../transductor/transductor-model.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";

test("M-PRO-56.1: difusión elástica propaga deformación suave al tejido adyacente fuera del borde del transductor", () => {
  const sf = new ProceduralSurfaceField({ presetId: "silla_costillas" });
  const pkt = solveTransducerOnSurface(
    sf,
    createTransducerState({ probeType: "linear", compressPct: 80, tiltDeg: -15 }),
    PROBE_SPECS.linear
  );
  sf.buildDeformedMesh({
    centerU: pkt.surfaceSample.u,
    centerV: pkt.surfaceSample.v,
    depthCm: pkt.mechanics.effectiveIndentCm,
    probePose: pkt.pose,
    probeType: "linear",
  });

  const field = sf._lastElasticField;
  assert.ok(field && field.disp, "Debe almacenar el campo elástico _lastElasticField");

  // Contar vértices adyacentes desplazados (debe cubrir un valle amplio, no solo los de contacto directo)
  let movedCount = 0;
  for (let i = 0; i < field.disp.length; i++) {
    if (field.disp[i] < -0.02) movedCount++;
  }
  assert.ok(movedCount >= 35, `La difusión elástica debe involucrar tejido adyacente (movedCount=${movedCount})`);
});

test("M-PRO-56.2: las costillas subsuperficiales se desplazan hacia abajo con el campo elástico y no atraviesan la piel", () => {
  const sf = new ProceduralSurfaceField({ presetId: "silla_costillas" });
  sf.releaseIndentation();
  sf.buildMesh();
  const restBones = sf.buildSubsurfaceBoneMeshes();
  const meanZNearProbe = (bones) => {
    let sum = 0;
    let cnt = 0;
    for (const b of bones) {
      const p = b.mesh.positions;
      for (let i = 0; i < p.length; i += 3) {
        if (Math.abs(p[i]) <= 2.5 && Math.abs(p[i + 1] - 1.5) <= 1.8) {
          sum += p[i + 2];
          cnt++;
        }
      }
    }
    return cnt > 0 ? sum / cnt : 0;
  };
  const zRestNear = meanZNearProbe(restBones);

  const pkt = solveTransducerOnSurface(
    sf,
    createTransducerState({ probeType: "linear", slideU: 0, slideV: 1.5, compressPct: 85 }),
    PROBE_SPECS.linear
  );
  sf.buildDeformedMesh({
    centerU: pkt.surfaceSample.u,
    centerV: pkt.surfaceSample.v,
    depthCm: pkt.mechanics.effectiveIndentCm,
    probePose: pkt.pose,
    probeType: "linear",
  });
  const defBones = sf.buildSubsurfaceBoneMeshes();
  const zDefNear = meanZNearProbe(defBones);

  assert.ok(
    zDefNear < zRestNear - 0.08,
    `Las costillas bajo la sonda deben descender junto con la deformación elástica (zRestNear=${zRestNear.toFixed(2)} -> zDefNear=${zDefNear.toFixed(2)})`
  );

  // Ningún vértice de costilla debe sobresalir por encima de la superficie elástica de piel
  for (const b of defBones) {
    const p = b.mesh.positions;
    for (let i = 0; i < p.length; i += 9) {
      const u = p[i];
      const v = p[i + 1];
      const z = p[i + 2];
      const skinZ = sf._sampleElasticTopZ(u, v);
      assert.ok(z <= skinZ + 0.05, `${b.id} sobresale por encima de la piel deformada (z=${z.toFixed(2)} > skinZ=${skinZ.toFixed(2)})`);
    }
  }
});

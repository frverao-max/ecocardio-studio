/**
 * Prueba unitaria aislada · Pieza F1-S08 (Motor Procedural de Superficies Biomecánicas).
 * Valida las 4 geometrías biomecánicas (`silla`, `fosa`, `reborde`, `cono`),
 * combinaciones paramétricas en vivo, proyección exacta, deformación elástica reversible
 * con respeto óseo, y compatibilidad completa con `solveTransducerOnSurface`.
 */

import assert from "node:assert/strict";
import {
  PROCEDURAL_SURFACE_PRESETS,
  ProceduralSurfaceField,
} from "../superficies-base/procedural-superficie.mjs";
import { PROBE_SPECS } from "../transductor/transductor-model.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log("=== F1-S08 · Motor Procedural de Superficies Biomecánicas ===");

test("1. Presets biomecánicos base (silla, fosa, reborde, cono) definidos y válidos", () => {
  const keys = Object.keys(PROCEDURAL_SURFACE_PRESETS);
  assert.deepEqual(keys.sort(), ["cono", "fosa", "reborde", "silla"]);
  for (const key of keys) {
    const surf = new ProceduralSurfaceField({ presetId: key });
    const s0 = surf.sampleAt(0, 0);
    assert.equal(s0.point.length, 3);
    assert.ok(s0.point.every(Number.isFinite), `point finito en ${key}`);
    assert.ok(s0.normal.every(Number.isFinite), `normal finita en ${key}`);
    assert.ok(s0.normal[2] > 0.5, `normal saliente +Z en centro de ${key}`);
    const mesh = surf.buildMesh();
    assert.ok(mesh.positions.length > 100, `malla con vértices en ${key}`);
    assert.ok(mesh.indices.length > 100, `malla con triángulos en ${key}`);
  }
});

test("2. Silla de montar es convexa en U (z baja) y cóncava en V (z sube)", () => {
  const silla = new ProceduralSurfaceField({ presetId: "silla" });
  const z0 = silla.sampleAt(0, 0).point[2];
  const zU = silla.sampleAt(4.0, 0).point[2];
  const zV = silla.sampleAt(0, 4.0).point[2];
  assert.ok(zU < z0 - 0.3, `silla convexa en U: z(4,0)=${zU.toFixed(3)} < z(0,0)=${z0.toFixed(3)}`);
  assert.ok(zV > z0 + 0.3, `silla cóncava en V: z(0,4)=${zV.toFixed(3)} > z(0,0)=${z0.toFixed(3)}`);
});

test("3. Fosa cóncava sube en ambos ejes U y V (cuenco)", () => {
  const fosa = new ProceduralSurfaceField({ presetId: "fosa" });
  const z0 = fosa.sampleAt(0, 0).point[2];
  const zU = fosa.sampleAt(4.0, 0).point[2];
  const zV = fosa.sampleAt(0, 4.0).point[2];
  assert.ok(zU > z0 + 0.3, `fosa sube en U: ${zU.toFixed(3)} > ${z0.toFixed(3)}`);
  assert.ok(zV > z0 + 0.3, `fosa sube en V: ${zV.toFixed(3)} > ${z0.toFixed(3)}`);
});

test("4. Reborde óseo diferencia zona blanda inferior vs meseta ósea superior bloqueada", () => {
  const reborde = new ProceduralSurfaceField({ presetId: "reborde" });
  const soft = reborde.sampleAt(0, -1.5);
  const bone = reborde.sampleAt(0, 3.0);
  assert.equal(soft.tissue.boneBlocked, false, "zona inferior debe ser blanda");
  assert.equal(bone.tissue.boneBlocked, true, "zona superior debe bloquear por hueso");
  assert.ok(bone.point[2] > soft.point[2] + 0.8, "meseta ósea más alta que zona blanda");
  assert.ok(soft.tissue.maxCompressCm > bone.tissue.maxCompressCm * 5, "compresibilidad blanda >> hueso");
  const bones = reborde.buildSubsurfaceBoneMeshes();
  assert.equal(bones.length, 1, "reborde genera malla de arco óseo subsuperficial");
});

test("5. Cono anatómico estrecha su radio a lo largo de V", () => {
  const cono = new ProceduralSurfaceField({ presetId: "cono" });
  const zLow = cono.sampleAt(2.8, -4.0).point[2];
  const zHigh = cono.sampleAt(2.8, 4.0).point[2];
  assert.ok(zHigh < zLow - 0.15, `cono más estrecho en v=+4: zHigh=${zHigh.toFixed(3)} < zLow=${zLow.toFixed(3)}`);
  const bones = cono.buildSubsurfaceBoneMeshes();
  assert.equal(bones.length, 1, "cono genera eje óseo-vascular subsuperficial");
});

test("6. Proyección projectPoint exacta (signedDistanceCm ≈ 0 en puntos de la superficie y exacto desplazado en normal)", () => {
  for (const key of ["silla", "fosa", "reborde", "cono"]) {
    const surf = new ProceduralSurfaceField({ presetId: key });
    const s = surf.sampleAt(1.8, -1.4);
    const pOn = surf.projectPoint(s.point);
    assert.ok(Math.abs(pOn.signedDistanceCm) < 0.02, `on-surface en ${key}: ${pOn.signedDistanceCm}`);
    const lifted = [
      s.point[0] + s.normal[0] * 1.25,
      s.point[1] + s.normal[1] * 1.25,
      s.point[2] + s.normal[2] * 1.25,
    ];
    const pUp = surf.projectPoint(lifted);
    assert.ok(Math.abs(pUp.signedDistanceCm - 1.25) < 0.05, `lifted +1.25cm en ${key}: ${pUp.signedDistanceCm}`);
  }
});

test("7. Deformación elástica reversible respeta soporte compacto y bloqueo óseo", () => {
  const surf = new ProceduralSurfaceField({ presetId: "reborde" });
  const zBefore = surf.sampleAt(0, -1.5).point[2];
  const zFarBefore = surf.sampleAt(5.0, -1.5).point[2];
  surf.setIndentation({ centerU: 0, centerV: -1.5, depthCm: 0.9 });
  const zAfter = surf.sampleAt(0, -1.5).point[2];
  const zFarAfter = surf.sampleAt(5.0, -1.5).point[2];
  assert.ok(zBefore - zAfter > 0.75, "zona blanda se hunde al comprimir");
  assert.ok(Math.abs(zFarAfter - zFarBefore) < 1e-6, "soporte compacto exacto fuera de R");

  surf.releaseIndentation();
  assert.ok(Math.abs(surf.sampleAt(0, -1.5).point[2] - zBefore) < 1e-6, "retorno elástico exacto al soltar");

  // En zona ósea, el hundimiento queda acotado
  const depthBone = surf.setIndentation({ centerU: 0, centerV: 3.0, depthCm: 1.0 });
  assert.ok(depthBone <= 0.07, `zona ósea limita indentación (${depthBone})`);
});

test("8. Combinaciones procedurales personalizables (setParams) y acople completo con Transductor SE(3)", () => {
  const surf = new ProceduralSurfaceField({ presetId: "silla" });
  const sig1 = surf.getSignature();
  surf.setParams({ curvatureU: -0.4, curvatureV: 0.5, softness01: 0.9, boneRidgeStrength: 0.6 });
  assert.notEqual(surf.getSignature(), sig1, "firma procedural cambia al ajustar parámetros");

  for (const probeType of ["linear", "phased", "curvilinear"]) {
    const tx = createTransducerState({
      probeType,
      slideU: 1.4,
      slideV: -1.0,
      rotateDeg: 35,
      tiltDeg: 18,
      rockDeg: -12,
      compressPct: 45,
    });
    const pkt = solveTransducerOnSurface(surf, tx, PROBE_SPECS[probeType]);
    assert.ok(pkt.pose.origin.every(Number.isFinite), `origin finito (${probeType})`);
    assert.ok(pkt.pose.beamDir.every(Number.isFinite), `beamDir finito (${probeType})`);
    assert.ok(pkt.coupling.footprint.length === 9, `contacto 9 puntos (${probeType})`);
  }
});

console.log(`=== F1-S08 PASS (${passed}/8) ===`);

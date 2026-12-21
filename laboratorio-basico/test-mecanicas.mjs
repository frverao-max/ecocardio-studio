/**
 * Batería de Pruebas Automatizadas (Node ESM) para el Hito Atómico 1:
 *   - Superficie Nivel 0 (Plano Horizontal)
 *   - Transductor 150% SE(3) + Contacto 9 puntos + Restricciones
 *   - Mano Biomecánica 200% (Pieza por pieza + Radio/Cúbito + CMC + SORL + WRMSD + Acople a Tx)
 *
 * Ejecutar: node laboratorio-basico/test-mecanicas.mjs
 */

import assert from "node:assert/strict";
import { dot3, len3 } from "../superficies-base/surface-contract.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
  mapSlideDeltaToSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";
import { createNeutralHandJoints, HAND_PRESETS } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import {
  solveIsolatedArmHandFK,
  solveHandCoupledToTransducer,
} from "../objetos/mano-biomecanica/cinematica-mano.mjs";

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ✅ ${name}`);
}

console.log("\n=== 1. SUPERFICIE NIVEL 0 (PLANO HORIZONTAL) ===");
const plane0 = new FlatPlaneSurfaceLevel0();

test("Normal constante [0,0,1] y distancia signada exacta", () => {
  const s = plane0.sampleAt(3.2, -2.5);
  assert.deepEqual(s.normal, [0, 0, 1]);
  assert.deepEqual(s.point, [3.2, -2.5, 0]);
  const proj = plane0.projectPoint([1.0, 2.0, 1.75]);
  assert.ok(Math.abs(proj.signedDistanceCm - 1.75) < 1e-6);
});

test("Raycast analítico intersecta z=0 con exactitud", () => {
  const hit = plane0.raycast([2, -1, 5], [0, 0, -1]);
  assert.ok(hit && Math.abs(hit.t - 5) < 1e-6);
  assert.ok(Math.abs(hit.u - 2) < 1e-6 && Math.abs(hit.v + 1) < 1e-6);
});

console.log("\n=== 2. TRANSDUCTOR 150% SE(3) + CONTACTO 9 PUNTOS ===");

test("Base ortonormal derecha exacta en pose combinada (Slide+Rotate+Tilt+Rock+Compress)", () => {
  const tx = createTransducerState({
    probeType: "linear",
    slideU: 2.5,
    slideV: -1.8,
    rotateDeg: 63,
    tiltDeg: 22,
    rockDeg: -17,
    compressPct: 45,
  });
  const cp = solveTransducerOnSurface(plane0, tx, PROBE_SPECS.linear);
  const { beamDir: b, markDir: m, planeNormal: n } = cp.pose;
  assert.ok(Math.abs(len3(b) - 1) < 1e-6);
  assert.ok(Math.abs(len3(m) - 1) < 1e-6);
  assert.ok(Math.abs(len3(n) - 1) < 1e-6);
  assert.ok(Math.abs(dot3(b, m)) < 1e-6);
  assert.ok(Math.abs(dot3(b, n)) < 1e-6);
  assert.ok(Math.abs(dot3(m, n)) < 1e-6);
});

test("Reposo (Rock=0, Tilt=0, Compress=0): 100% contacto y 0.0 mm de airGap", () => {
  const tx = createTransducerState({ probeType: "linear", compressPct: 0 });
  const cp = solveTransducerOnSurface(plane0, tx, PROBE_SPECS.linear);
  assert.equal(cp.coupling.airGapMm, 0);
  assert.equal(cp.coupling.contactRatio01, 1);
  assert.equal(cp.coupling.airDropoutPct, 0);
  assert.equal(cp.coupling.footprint.length, 9);
});

test("Sinergia Rock + Gel vs Aire + Compress: Rock=30° levanta talón; Compress recupera contacto", () => {
  const dryRock = solveTransducerOnSurface(
    plane0,
    createTransducerState({ probeType: "linear", rockDeg: 30, compressPct: 0, useGel: false }),
    PROBE_SPECS.linear
  );
  const gelRock = solveTransducerOnSurface(
    plane0,
    createTransducerState({ probeType: "linear", rockDeg: 14, compressPct: 0, useGel: true }),
    PROBE_SPECS.linear
  );
  const compressedRock = solveTransducerOnSurface(
    plane0,
    createTransducerState({ probeType: "linear", rockDeg: 24, compressPct: 85, useGel: true }),
    PROBE_SPECS.linear
  );
  assert.ok(dryRock.coupling.airDropoutPct > 0, "Sin gel bajo Rock 30° debe haber dropout aéreo");
  assert.ok(gelRock.coupling.contactRatio01 > dryRock.coupling.contactRatio01, "Gel puentea huecos pequeños");
  assert.ok(
    compressedRock.coupling.contactRatio01 > dryRock.coupling.contactRatio01,
    "Compress compensa elevación de talón en Rock"
  );
});

test("Marco Local vs Anatómico a Rotate=90° invierte correctamente ejes In-Plane / Out-of-Plane", () => {
  const anat = mapSlideDeltaToSurface(3.0, 0.0, 90, "anatomical");
  const loc = mapSlideDeltaToSurface(3.0, 0.0, 90, "local");
  assert.ok(Math.abs(anat.dU - 3.0) < 1e-6 && Math.abs(anat.dV) < 1e-6);
  assert.ok(Math.abs(loc.dU) < 1e-6 && Math.abs(loc.dV + 3.0) < 1e-6);
});

console.log("\n=== 3. MANO BIOMECÁNICA 200% (KAPANDJI + WRMSD + ACOPLE) ===");

test("Prono-supinación mueve el Radio distal respecto al Cúbito fijo", () => {
  const sup = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: 80 }), { anchorAtWrist: false });
  const pro = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: -80 }), { anchorAtWrist: false });
  // El cúbito permanece en su eje; el radio distal cambia significativamente de posición 3D
  const dUlna = Math.hypot(
    sup.armBones.ulna.b[0] - pro.armBones.ulna.b[0],
    sup.armBones.ulna.b[1] - pro.armBones.ulna.b[1],
    sup.armBones.ulna.b[2] - pro.armBones.ulna.b[2]
  );
  const dRadius = Math.hypot(
    sup.armBones.radius.b[0] - pro.armBones.radius.b[0],
    sup.armBones.radius.b[1] - pro.armBones.radius.b[1],
    sup.armBones.radius.b[2] - pro.armBones.radius.b[2]
  );
  assert.ok(dUlna < 1e-5, `Cúbito debe mantenerse fijo (d=${dUlna})`);
  assert.ok(dRadius > 2.0, `Radio distal debe cruzar alrededor del cúbito (d=${dRadius.toFixed(2)} cm)`);
});

test("Acoplamiento tendinoso SORL (DIP = 0.76 * PIP) y Oposición conjunta CMC Pulgar", () => {
  const fk = solveIsolatedArmHandFK(
    createNeutralHandJoints({
      sorlCoupling: true,
      cmcAutoOpposition: true,
      thumb: { cmcFlex: 40, cmcAbd: 50, cmcPron: 0, mcpFlex: 20, ipFlex: 15 },
      index: { mcpFlex: 45, mcpAbd: 0, pipFlex: 90, dipFlex: 0 },
    })
  );
  assert.ok(Math.abs(fk.fingers.index.angles.dipFlex - 68.4) < 0.2, "DIP debe seguir 0.76 * PIP (Hahn 1995, PMID 8543884)");
  assert.ok(fk.fingers.thumb.angles.cmcPron > 35, "Pulgar CMC debe generar pronación automática de oposición");
});

test("Semáforo WRMSD clasifica Postura Neutra como SAFE y Pinza+Desv.Cubital como RISK", () => {
  const safeRes = solveIsolatedArmHandFK(HAND_PRESETS.neutral.joints);
  const riskRes = solveIsolatedArmHandFK(HAND_PRESETS.grip_pinch_risk.joints);
  assert.equal(safeRes.ergonomics.level, "safe");
  assert.equal(riskRes.ergonomics.level, "risk");
  assert.ok(riskRes.ergonomics.alerts.length >= 2, "Debe reportar alertas clínicas específicas");
});

test("Modo Integrado (Mano + Transductor + Plano Nivel 0): Meñique nunca penetra el plano z=0", () => {
  const cp = solveTransducerOnSurface(
    plane0,
    createTransducerState({ probeType: "linear", rockDeg: -20, compressPct: 60 }),
    PROBE_SPECS.linear
  );
  const hand = solveHandCoupledToTransducer(cp, "pencil", plane0, { handedness: "right" });
  const pinkyTip = hand.fingers.pinky.joints[hand.fingers.pinky.joints.length - 1].pos;
  assert.ok(pinkyTip[2] >= 0.30, `La yema del meñique no debe penetrar el plano z=0 (z=${pinkyTip[2].toFixed(2)})`);
});

console.log(`\n🎉 TODAS LAS PRUEBAS PASARON (${passed}/${passed})\n`);

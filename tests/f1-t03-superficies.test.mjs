/**
 * F1-T03 · Transductor SE(3) sobre TODAS las superficies S0–S07 (Node `node:test`).
 *
 * Repite las 8 pruebas de F1-T01 + slide de 5 cm sobre:
 *   S0 FlatPlaneSurfaceLevel0      (plano horizontal)
 *   S1 InclinedPlaneSurfaceLevel1  (plano inclinado 25°)
 *   S2 WavySurfaceLevel2           (ondulada, 2 crestas costales)
 *   S3 CylinderSurfaceLevel3       (cilíndrica R = 5.4 cm)
 *   S4 DomeSurfaceLevel4           (cúpula esférica R = 11.2 cm)
 *   S5 DeformableSkinSurfaceLevel5 (piel deformable en reposo)
 *   S6 RibsPlaneSurfaceLevel6      (costillas y EIC periódicos)
 *   S7 RealThoraxSurfaceLevel7     (tórax real en espiración, insp = 0)
 *
 * Tolerancias en superficies curvas (justificación):
 *   - En (a) slide +2 cm: en planos (S0, S1, S5, S6) la distancia euclidiana es 2.00 ± 0.01 cm;
 *     en superficies curvas (S2, S3, S4, S7) la cuerda 3D es ligeramente menor que el arco
 *     integrado, por lo que se acepta ±0.35 cm (y en S2 por relieve vertical de las lomas).
 *   - En (h) gel bajo rock 30°: si un punto de la huella cae sobre hueso (S2, S6, S7),
 *     el motor marca `bone_shadow` en lugar de `gel`, pero nunca `air_dropout` si el gap ≤ 3.5 mm.
 *   - En (i) slide de 5 cm: se acepta `|signedDistanceCm| ≤ max(0.05, maxAllowedIndentCm + 0.05)`
 *     para cubrir el pequeño offset basal de asiento (`0.02 cm`) y el redondeo de proyección.
 *
 * NO modifica `cinematica-se3.mjs` ni ninguna superficie.
 * Ejecutar: node --test "tests/*.test.mjs"
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  DEG2RAD,
  RAD2DEG,
  clamp,
  dot3,
  sub3,
  cross3,
  len3,
  rotateAroundAxis,
} from "../superficies-base/surface-contract.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import { InclinedPlaneSurfaceLevel1 } from "../superficies-base/plano-inclinado.mjs";
import { WavySurfaceLevel2 } from "../superficies-base/ondulada.mjs";
import { CylinderSurfaceLevel3 } from "../superficies-base/cilindro.mjs";
import { DomeSurfaceLevel4 } from "../superficies-base/cupula.mjs";
import { DeformableSkinSurfaceLevel5 } from "../superficies-base/deformable.mjs";
import { RibsPlaneSurfaceLevel6 } from "../superficies-base/costillas.mjs";
import { RealThoraxSurfaceLevel7 } from "../superficies-base/torax-real.mjs";
import {
  MANEUVER_LIMITS,
  createTransducerState,
  mapSlideDeltaToSurface,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";

const linearSpec = PROBE_SPECS.linear;

const SURFACES = [
  { id: "S0-plano0", curved: false, build: () => new FlatPlaneSurfaceLevel0() },
  { id: "S1-inclinado25", curved: false, build: () => new InclinedPlaneSurfaceLevel1({ angleDeg: 25 }) },
  { id: "S2-ondulada", curved: true, build: () => new WavySurfaceLevel2() },
  { id: "S3-cilindro", curved: true, build: () => new CylinderSurfaceLevel3() },
  { id: "S4-cupula", curved: true, build: () => new DomeSurfaceLevel4() },
  { id: "S5-deformable", curved: false, build: () => new DeformableSkinSurfaceLevel5() },
  { id: "S6-costillas", curved: false, build: () => new RibsPlaneSurfaceLevel6() },
  { id: "S7-torax-real", curved: true, build: () => new RealThoraxSurfaceLevel7() },
];

function zeroState(overrides = {}) {
  return createTransducerState({
    probeType: "linear",
    slideU: 0,
    slideV: 0,
    slideFrame: "local",
    rotateDeg: 0,
    tiltDeg: 0,
    rockDeg: 0,
    compressPct: 0,
    useGel: true,
    snapRotate: false,
    ...overrides,
  });
}

function assertOrthonormalRightHanded(pose, label) {
  const { beamDir: b, markDir: m, planeNormal: n } = pose;
  assert.ok(Math.abs(len3(b) - 1) < 1e-6, `${label}: |beamDir|=${len3(b)}`);
  assert.ok(Math.abs(len3(m) - 1) < 1e-6, `${label}: |markDir|=${len3(m)}`);
  assert.ok(Math.abs(len3(n) - 1) < 1e-6, `${label}: |planeNormal|=${len3(n)}`);
  assert.ok(Math.abs(dot3(b, m)) < 1e-6, `${label}: b·m=${dot3(b, m)}`);
  assert.ok(Math.abs(dot3(b, n)) < 1e-6, `${label}: b·n=${dot3(b, n)}`);
  assert.ok(Math.abs(dot3(m, n)) < 1e-6, `${label}: m·n=${dot3(m, n)}`);
  const hand = dot3(cross3(b, m), n);
  assert.ok(Math.abs(hand - 1) < 1e-6, `${label}: (b×m)·n=${hand}`);
}

for (const entry of SURFACES) {
  test(`${entry.id}: F1-T01 (8 movimientos) + slide de 5 cm sin flotar ni penetrar`, () => {
    const surface = entry.build();
    const tolSlide = entry.curved ? 0.35 : 0.01;

    // a) Slide local +2 cm y base ortonormal
    const base = solveTransducerOnSurface(surface, zeroState(), linearSpec);
    const slid = solveTransducerOnSurface(surface, zeroState({ slideU: 2.0 }), linearSpec);
    const dist = len3(sub3(slid.pose.origin, base.pose.origin));
    assert.ok(Math.abs(dist - 2.0) <= tolSlide, `${entry.id} a): dist=${dist.toFixed(3)} vs 2.0 ± ${tolSlide}`);
    assertOrthonormalRightHanded(slid.pose, `${entry.id} a)`);

    // b) Slide anatómico vs local con rotate=90°
    const anat = mapSlideDeltaToSurface(2.0, 0.0, 90, "anatomical");
    const loc = mapSlideDeltaToSurface(2.0, 0.0, 90, "local");
    assert.ok(Math.abs(anat.dU - 2.0) < 1e-6 && Math.abs(anat.dV) < 1e-6);
    assert.ok(Math.abs(loc.dU) < 1e-6 && Math.abs(loc.dV + 2.0) < 1e-6);
    const cpAnat = solveTransducerOnSurface(surface, zeroState({ rotateDeg: 90, slideFrame: "anatomical", slideU: anat.dU, slideV: anat.dV }), linearSpec);
    const cpLoc = solveTransducerOnSurface(surface, zeroState({ rotateDeg: 90, slideFrame: "local", slideU: loc.dU, slideV: loc.dV }), linearSpec);
    assert.ok(len3(sub3(cpAnat.pose.origin, cpLoc.pose.origin)) > 1.5, `${entry.id} b): ejes deben intercambiarse`);

    // c) Rotate +90° y preservación de signo en ±180°/±200°
    const rot90 = solveTransducerOnSurface(surface, zeroState({ rotateDeg: 90 }), linearSpec);
    assert.ok(len3(sub3(rot90.pose.beamDir, base.pose.beamDir)) < 1e-6, `${entry.id} c): beamDir no debe cambiar`);
    const expMark = rotateAroundAxis(base.pose.markDir, base.pose.beamDir, 90 * DEG2RAD);
    assert.ok(len3(sub3(rot90.pose.markDir, expMark)) < 1e-6, `${entry.id} c): markDir rotación exacta`);
    assertOrthonormalRightHanded(rot90.pose, `${entry.id} c)`);
    for (const [inp, exp] of [[180, 180], [-180, -180], [200, 180], [-200, -180]]) {
      for (const snapRotate of [false, true]) {
        const r = solveTransducerOnSurface(surface, zeroState({ rotateDeg: inp, snapRotate }), linearSpec);
        assert.equal(r.maneuvers.rotateDeg, exp, `${entry.id} c): ${inp} snap=${snapRotate}`);
      }
    }

    // d) Tilt +20° (±0.5°) y límite +60° → +45°
    const tilt20 = solveTransducerOnSurface(surface, zeroState({ tiltDeg: 20 }), linearSpec);
    const negN = [-tilt20.surfaceSample.normal[0], -tilt20.surfaceSample.normal[1], -tilt20.surfaceSample.normal[2]];
    const ang20 = Math.acos(clamp(dot3(tilt20.pose.beamDir, negN), -1, 1)) * RAD2DEG;
    assert.ok(Math.abs(ang20 - 20) <= 0.5, `${entry.id} d): ang20=${ang20.toFixed(3)}°`);
    const tilt60 = solveTransducerOnSurface(surface, zeroState({ tiltDeg: 60 }), linearSpec);
    assert.equal(tilt60.maneuvers.tiltDeg, 45);
    assertOrthonormalRightHanded(tilt60.pose, `${entry.id} d)`);

    // e) Rock +30° levantamiento talón y límite +50° → +35°
    const rock30 = solveTransducerOnSurface(surface, zeroState({ rockDeg: 30 }), linearSpec);
    const expLift = (linearSpec.footprintWidthCm / 2) * Math.sin(30 * DEG2RAD);
    assert.ok(Math.abs(rock30.mechanics.rockHeelLiftCm - expLift) <= 0.02, `${entry.id} e): lift=${rock30.mechanics.rockHeelLiftCm}`);
    const rock50 = solveTransducerOnSurface(surface, zeroState({ rockDeg: 50 }), linearSpec);
    assert.equal(rock50.maneuvers.rockDeg, 35);
    assertOrthonormalRightHanded(rock50.pose, `${entry.id} e)`);

    // f) Compress 0% → 0; 100% → > 0 y ≤ tope óseo
    const c0 = solveTransducerOnSurface(surface, zeroState({ compressPct: 0 }), linearSpec);
    const c100 = solveTransducerOnSurface(surface, zeroState({ compressPct: 100 }), linearSpec);
    assert.equal(c0.mechanics.effectiveIndentCm, 0, `${entry.id} f): compress 0%`);
    assert.ok(c100.mechanics.effectiveIndentCm > 0, `${entry.id} f): compress 100%`);
    const boneCap = Math.max(0.12, c100.surfaceSample.boneClearanceCm - MANEUVER_LIMITS.periosteumGuardCm);
    assert.ok(c100.mechanics.effectiveIndentCm <= boneCap + 1e-6, `${entry.id} f): tope óseo`);

    // g) Límite combinado tilt 45° + rock 35° → polarAngleDeg ≤ 72°
    const comb = solveTransducerOnSurface(surface, zeroState({ tiltDeg: 45, rockDeg: 35 }), linearSpec);
    assert.ok(comb.mechanics.polarAngleDeg <= MANEUVER_LIMITS.maxPolarAngleDeg, `${entry.id} g): polar=${comb.mechanics.polarAngleDeg}`);

    // h) Gel bajo rock 30°
    const wet = solveTransducerOnSurface(surface, zeroState({ rockDeg: 30, useGel: true }), linearSpec);
    const dry = solveTransducerOnSurface(surface, zeroState({ rockDeg: 30, useGel: false }), linearSpec);
    for (const pt of wet.coupling.footprint) {
      if (pt.airGapCm > 0.02 && pt.airGapMm <= MANEUVER_LIMITS.gelBridgeMaxCm * 10) {
        assert.notEqual(pt.status, "air_dropout", `${entry.id} h): pt ${pt.index} gap=${pt.airGapMm} mm debe puentearse`);
      }
    }
    assert.ok(dry.coupling.airDropoutPct > 0, `${entry.id} h): sin gel dropout debe ser > 0`);
    assert.ok(wet.coupling.contactRatio01 >= dry.coupling.contactRatio01, `${entry.id} h): gel mejora contacto`);

    // i) Slide de 5 cm por la superficie sin flotar ni penetrar
    for (const compressPct of [0, 25]) {
      for (let i = 0; i <= 10; i++) {
        const u = (i / 10) * 5.0;
        const cp = solveTransducerOnSurface(
          surface,
          zeroState({ slideFrame: "anatomical", slideU: u, compressPct }),
          linearSpec
        );
        assertOrthonormalRightHanded(cp.pose, `${entry.id} i) u=${u}`);
        const proj = surface.projectPoint(cp.pose.origin);
        const maxAllowed = Math.max(0.05, cp.mechanics.maxAllowedIndentCm + 0.05);
        assert.ok(
          Math.abs(proj.signedDistanceCm) <= maxAllowed,
          `${entry.id} i) compress=${compressPct}% u=${u.toFixed(1)}: |sd|=${Math.abs(proj.signedDistanceCm).toFixed(4)} > ${maxAllowed.toFixed(3)}`
        );
      }
    }
  });
}

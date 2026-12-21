import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  TRANSDUCER_PROFILES,
  ACOUSTIC_MATERIALS,
  computePsfAtDepth,
  classifyStructureMaterial,
  fresnelReflectionAmp,
  differentialAttenuationStep,
  evaluateTgc3Band,
  compressRfLog,
  buildRayleighSpeckleField,
  evaluateColorDoppler,
  computeAcousticTelemetry,
} from "../monitor-ecografia-real/acoustic-physics.mjs";
import { sliceMeshTo2DSegments, chainSegments } from "../monitor-ecografia-real/bmode-engine.mjs";

function makeTestCube(cx = 0, cy = 0, cz = 4, half = 1.5) {
  const p = [
    cx - half, cy - half, cz - half,
    cx + half, cy - half, cz - half,
    cx + half, cy + half, cz - half,
    cx - half, cy + half, cz - half,
    cx - half, cy - half, cz + half,
    cx + half, cy - half, cz + half,
    cx + half, cy + half, cz + half,
    cx - half, cy + half, cz + half,
  ];
  const idx = [
    0, 1, 2, 0, 2, 3,
    4, 6, 5, 4, 7, 6,
    0, 4, 5, 0, 5, 1,
    1, 5, 6, 1, 6, 2,
    2, 6, 7, 2, 7, 3,
    3, 7, 4, 3, 4, 0,
  ];
  return {
    id: "test_cube",
    positions: new Float32Array(p),
    indices: new Uint32Array(idx),
    bounds: {
      min: [cx - half, cy - half, cz - half],
      max: [cx + half, cy + half, cz + half],
    },
  };
}

function sha256Json(val) {
  return crypto.createHash("sha256").update(JSON.stringify(val)).digest("hex");
}

test("F5-01 a) Determinismo SHA-256 ('foto de referencia') de física acústica y corte 2D", () => {
  const buildSnapshot = () => {
    const speckle = buildRayleighSpeckleField(32);
    const speckleSample = Array.from(speckle.data.slice(0, 64), (v) => Number(v.toFixed(6)));
    const cube = makeTestCube(0, 0, 5, 2.0);
    const pose = {
      origin: [0, 0, 0],
      beamDir: [0, 0, 1],
      markDir: [1, 0, 0],
      planeNormal: [0, 1, 0],
    };
    const segs = sliceMeshTo2DSegments(cube, pose, 14);
    const loops = chainSegments(segs);
    return {
      speckleSample,
      tgc: evaluateTgc3Band(6, 12, { tgcNear: 0.9, tgcMid: 1.0, tgcFar: 1.25 }),
      log: compressRfLog(0.45, 55, 1.0),
      atten: differentialAttenuationStep(ACOUSTIC_MATERIALS.liver.attenDbCmMhz, 3.5, 1.0),
      fresnel: fresnelReflectionAmp(1.56, 7.8),
      psf: computePsfAtDepth(5, 5, TRANSDUCER_PROFILES.phased),
      doppler: evaluateColorDoppler({ flowType: "artery", rNorm: 0.2, cyclePhase: 0.18, pulse01: 0.9 }),
      telemetry: computeAcousticTelemetry(16, { sectorType: "phased" }, 8),
      segsCount: segs.length,
      loopsCount: loops.length,
    };
  };

  const snap1 = buildSnapshot();
  const snap2 = buildSnapshot();
  assert.equal(sha256Json(snap1), sha256Json(snap2));
  assert.ok(snap1.segsCount > 0);
  assert.ok(snap1.loopsCount > 0);
});

test("F5-01 b) Atenuación diferencial sigue dB/cm·MHz y genera refuerzo tras fluido", () => {
  const stepFluid = differentialAttenuationStep(ACOUSTIC_MATERIALS.blood_artery.attenDbCmMhz, 3.5, 1.0);
  const stepMuscle = differentialAttenuationStep(ACOUSTIC_MATERIALS.muscle.attenDbCmMhz, 3.5, 1.0);
  assert.ok(stepFluid > stepMuscle, "Fluido atenúa menos que músculo → refuerzo acústico posterior");
  const stepLowF = differentialAttenuationStep(ACOUSTIC_MATERIALS.muscle.attenDbCmMhz, 2.5, 2.0);
  const stepHighF = differentialAttenuationStep(ACOUSTIC_MATERIALS.muscle.attenDbCmMhz, 11.0, 2.0);
  assert.ok(stepHighF < stepLowF, "Mayor frecuencia sufre mayor atenuación en profundidad");
});

test("F5-01 c) Reflexión de Fresnel y PSF focal cumplen leyes físicas", () => {
  assert.equal(fresnelReflectionAmp(1.6, 1.6), 0);
  const fSoftBone = fresnelReflectionAmp(1.56, 7.8);
  const fSoftSoft = fresnelReflectionAmp(1.56, 1.68);
  assert.ok(fSoftBone > 0.6 && fSoftBone > fSoftSoft * 5);

  const prof = TRANSDUCER_PROFILES.linear;
  const atFocus = computePsfAtDepth(4.0, 4.0, prof);
  const near = computePsfAtDepth(1.0, 4.0, prof);
  const far = computePsfAtDepth(9.0, 4.0, prof);
  assert.ok(atFocus.lateralMm < near.lateralMm && atFocus.lateralMm < far.lateralMm);
  assert.ok(atFocus.focalGain > far.focalGain);
});

test("F5-01 d) Clasificación de materiales acústicos distingue hueso, fluido, miocardio, hígado y aire", () => {
  assert.equal(classifyStructureMaterial({ id: "ribs" }).isBone, true);
  assert.equal(classifyStructureMaterial({ id: "brachial_a", hollowLumen: true, pulsatileArtery: true }).isFluid, true);
  assert.equal(classifyStructureMaterial({ id: "lv" }).id, "cardiac_wall");
  assert.equal(classifyStructureMaterial({ id: "liver" }).id, "liver");
  assert.equal(classifyStructureMaterial({ id: "pleural_dome", isAirArtifact: true }).isAir, true);
});

/**
 * Envolvente SDF exacta de las 3 sondas + IK de los 5 dedos sobre la carcasa y piel
 * (`objetos/mano-biomecanica/agarre-transductor-ik.mjs`, M-PRO-3, puro, sin DOM).
 *
 * Las secciones `PROBE_HOUSING_SECTIONS` reflejan exactamente la geometría de
 * `transductor/transductor-model.mjs` para garantizar 0 penetración y contacto real.
 */

import {
  DEG2RAD,
  clamp,
  add3,
  sub3,
  scale3,
  dot3,
  cross3,
  norm3,
  rotateAroundAxis,
} from "../../superficies-base/surface-contract.mjs?v=20261221mpro";
import { DIP_PIP_COUPLING_RATIO, JOINT_ROM_SPECS } from "./anatomia-y-rom.mjs?v=20261223mpro46";

export const PROBE_HOUSING_SECTIONS = Object.freeze({
  linear: Object.freeze([
    { z: -0.32, rx: 2.26, ry: 0.54, power: 4.6 },
    { z: -0.62, rx: 2.36, ry: 0.65, power: 4.4 },
    { z: -1.18, rx: 2.38, ry: 0.72, power: 4.1 },
    { z: -1.85, rx: 2.12, ry: 0.79, power: 3.6 },
    { z: -2.70, rx: 1.50, ry: 0.84, power: 3.0 },
    { z: -3.75, rx: 1.08, ry: 0.76, power: 2.6 },
    { z: -4.85, rx: 1.04, ry: 0.75, power: 2.4 },
    { z: -6.10, rx: 1.00, ry: 0.74, power: 2.3 },
    { z: -7.45, rx: 0.56, ry: 0.52, power: 2.0 },
  ]),
  curvilinear: Object.freeze([
    { z: -0.40, rx: 2.56, ry: 0.66, power: 3.9 },
    { z: -0.88, rx: 2.58, ry: 0.75, power: 3.6 },
    { z: -1.55, rx: 2.40, ry: 0.84, power: 3.2 },
    { z: -2.40, rx: 1.98, ry: 0.89, power: 2.9 },
    { z: -3.40, rx: 1.48, ry: 0.89, power: 2.7 },
    { z: -4.55, rx: 1.10, ry: 0.80, power: 2.4 },
    { z: -5.75, rx: 1.04, ry: 0.77, power: 2.3 },
    { z: -6.90, rx: 0.90, ry: 0.69, power: 2.1 },
    { z: -7.90, rx: 0.56, ry: 0.52, power: 2.0 },
  ]),
  phased: Object.freeze([
    { z: -0.32, rx: 1.02, ry: 0.76, power: 3.9 },
    { z: -0.75, rx: 1.26, ry: 0.87, power: 3.6 },
    { z: -1.45, rx: 1.40, ry: 0.96, power: 3.3 },
    { z: -2.20, rx: 1.38, ry: 0.95, power: 3.1 },
    { z: -3.15, rx: 1.22, ry: 0.88, power: 2.8 },
    { z: -4.25, rx: 1.08, ry: 0.80, power: 2.5 },
    { z: -5.50, rx: 1.12, ry: 0.82, power: 2.4 },
    { z: -6.80, rx: 0.90, ry: 0.68, power: 2.2 },
    { z: -7.90, rx: 0.54, ry: 0.50, power: 2.0 },
  ]),
});

export function sampleProbeHousingProfile(probeType, zLocal) {
  const secs = PROBE_HOUSING_SECTIONS[probeType] || PROBE_HOUSING_SECTIONS.linear;
  if (zLocal >= secs[0].z) return { rx: secs[0].rx, ry: secs[0].ry, power: secs[0].power };
  const last = secs[secs.length - 1];
  if (zLocal <= last.z) return { rx: last.rx, ry: last.ry, power: last.power };
  for (let i = 0; i < secs.length - 1; i++) {
    const a = secs[i];
    const b = secs[i + 1];
    if (zLocal <= a.z && zLocal >= b.z) {
      const t = (zLocal - a.z) / (b.z - a.z || 1);
      return {
        rx: a.rx + (b.rx - a.rx) * t,
        ry: a.ry + (b.ry - a.ry) * t,
        power: a.power + (b.power - a.power) * t,
      };
    }
  }
  return { rx: secs[0].rx, ry: secs[0].ry, power: secs[0].power };
}

export function worldToProbeLocal(worldPt, pose) {
  const d = sub3(worldPt, pose.origin);
  return [dot3(d, pose.markDir), dot3(d, pose.planeNormal), dot3(d, pose.beamDir)];
}

export function probeLocalToWorld(localPt, pose) {
  return [
    pose.origin[0] + pose.markDir[0] * localPt[0] + pose.planeNormal[0] * localPt[1] + pose.beamDir[0] * localPt[2],
    pose.origin[1] + pose.markDir[1] * localPt[0] + pose.planeNormal[1] * localPt[1] + pose.beamDir[1] * localPt[2],
    pose.origin[2] + pose.markDir[2] * localPt[0] + pose.planeNormal[2] * localPt[1] + pose.beamDir[2] * localPt[2],
  ];
}

function probeLocalDirToWorld(localDir, pose) {
  return norm3([
    pose.markDir[0] * localDir[0] + pose.planeNormal[0] * localDir[1] + pose.beamDir[0] * localDir[2],
    pose.markDir[1] * localDir[0] + pose.planeNormal[1] * localDir[1] + pose.beamDir[1] * localDir[2],
    pose.markDir[2] * localDir[0] + pose.planeNormal[2] * localDir[1] + pose.beamDir[2] * localDir[2],
  ]);
}

/**
 * Distancia firmada aproximada en cm desde un punto local `[x, y, z]` a la carcasa del transductor.
 * `< 0` interior, `0` superficie, `> 0` exterior.
 */
export function probeHousingSignedDistance(probeType, localPt) {
  const secs = PROBE_HOUSING_SECTIONS[probeType] || PROBE_HOUSING_SECTIONS.linear;
  const zTop = secs[0].z;
  const zBot = secs[secs.length - 1].z;
  const zClamped = clamp(localPt[2], zBot, zTop);
  const { rx, ry, power } = sampleProbeHousingProfile(probeType, zClamped);

  const ax = Math.abs(localPt[0]);
  const ay = Math.abs(localPt[1]);
  const k = Math.pow(Math.pow(ax / Math.max(0.05, rx), power) + Math.pow(ay / Math.max(0.05, ry), power), 1 / power);
  const rLen = Math.hypot(localPt[0], localPt[1]);
  const radialSd = rLen > 1e-6 ? rLen * (1 - 1 / Math.max(1e-6, k)) : -Math.min(rx, ry);

  const zSd = Math.max(localPt[2] - zTop, zBot - localPt[2]);
  if (zSd <= 0) return radialSd;
  if (radialSd <= 0) return zSd;
  return Math.hypot(radialSd, zSd);
}

/** Proyecta un punto local sobre la superficie de la superelipse a `z` y devuelve punto y normal saliente. */
export function projectPointToProbeSurface(probeType, localPt) {
  const secs = PROBE_HOUSING_SECTIONS[probeType] || PROBE_HOUSING_SECTIONS.linear;
  const zClamped = clamp(localPt[2], secs[secs.length - 1].z, secs[0].z);
  const { rx, ry, power } = sampleProbeHousingProfile(probeType, zClamped);
  const ax = Math.abs(localPt[0]);
  const ay = Math.abs(localPt[1]);
  const k = Math.pow(Math.pow(ax / Math.max(0.05, rx), power) + Math.pow(ay / Math.max(0.05, ry), power), 1 / power);
  const sx = k > 1e-6 ? localPt[0] / k : rx;
  const sy = k > 1e-6 ? localPt[1] / k : 0;
  const nx = Math.sign(sx) * Math.pow(Math.abs(sx) / Math.max(0.05, rx), power - 1) / Math.max(0.05, rx);
  const ny = Math.sign(sy) * Math.pow(Math.abs(sy) / Math.max(0.05, ry), power - 1) / Math.max(0.05, ry);
  const nLen = Math.hypot(nx, ny) || 1;
  return {
    localPoint: [sx, sy, zClamped],
    localNormal: [nx / nLen, ny / nLen, 0],
    signedDistanceCm: probeHousingSignedDistance(probeType, localPt),
  };
}

function surfaceTargetAtAngle(probeType, zLocal, angRad) {
  const { rx, ry, power } = sampleProbeHousingProfile(probeType, zLocal);
  const ca = Math.cos(angRad);
  const sa = Math.sin(angRad);
  const x = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / power) * rx;
  const y = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / power) * ry;
  const nx = Math.sign(x) * Math.pow(Math.abs(x) / Math.max(0.05, rx), power - 1) / Math.max(0.05, rx);
  const ny = Math.sign(y) * Math.pow(Math.abs(y) / Math.max(0.05, ry), power - 1) / Math.max(0.05, ry);
  const nLen = Math.hypot(nx, ny) || 1;
  return { localPoint: [x, y, zLocal], localNormal: [nx / nLen, ny / nLen, 0] };
}

/**
 * Poses calibradas en lazo cerrado (M-PRO-15) para mano derecha en marco local del transductor
 * (`origin` = huella en piel, `+X` = `markDir`, `+Y` = `planeNormal`, `+Z` = `beamDir`),
 * usando el marco anatómico (`X_w = -beamDir`, `Y_w = +planeNormal`, `Z_w = +markDir`).
 *
 * Oposición real verificada en mapa cenital: la sonda queda APRISIONADA dentro de la mano:
 * - Pulgar (`D1`) estrictamente en cara `-planeNormal` (`y <= -0.60 cm`, IP y TIP).
 * - Dedos `D2–D4` (y `D5` en palmar) abrazando cara `+planeNormal` (`y >= +0.58 cm`).
 * - En `pencil`, meñique (`D5`) entero en el lado `+planeNormal` sobre la piel (`skin ≈ 0.45–0.58 cm`).
 * - 0 penetraciones en palma, metacarpianos y falanges; `rad-scaph ≤ 0.32 cm`.
 */
export const CALIBRATED_WRIST_POSES = Object.freeze({
  linear: Object.freeze({
    pencil: Object.freeze({ wx: -5.20, wy: -8.40, wz: -2.75, rx: 4.0, ry: 9.52, rz: -2.40 }),
    palmar: Object.freeze({ wx: -5.06, wy: -8.25, wz: -2.75, rx: 1.6, ry: 14.56, rz: -1.08 }),
    pinch: Object.freeze({ wx: -5.33, wy: -8.38, wz: -2.10, rx: 0.0, ry: 16.56, rz: -2.70 }),
  }),
  phased: Object.freeze({
    pencil: Object.freeze({ wx: -5.20, wy: -8.40, wz: -3.20, rx: 4.0, ry: 10.0, rz: 0.0 }),
    palmar: Object.freeze({ wx: -4.53, wy: -8.65, wz: -2.44, rx: 0.0, ry: 17.44, rz: 0.0 }),
    pinch: Object.freeze({ wx: -4.88, wy: -8.65, wz: -2.17, rx: -2.16, ry: 21.04, rz: 0.0 }),
  }),
  curvilinear: Object.freeze({
    pencil: Object.freeze({ wx: -5.80, wy: -8.40, wz: -2.96, rx: 4.0, ry: 13.20, rz: 2.40 }),
    palmar: Object.freeze({ wx: -4.90, wy: -8.80, wz: -2.80, rx: 1.0, ry: 14.50, rz: -1.0 }),
    pinch: Object.freeze({ wx: -5.25, wy: -8.20, wz: -2.35, rx: 3.60, ry: 20.72, rz: 2.70 }),
  }),
});

/**
 * Poses calibradas en lazo cerrado DIRECTAMENTE sobre el rig esculpido `fco-hand.bin` (M-PRO-16).
 * Garantizan 0.00 cm de desfase entre IK, pruebas `node:test` y píxeles renderizados en el navegador:
 * - Sonda aprisionada dentro de la mano (`palmH ≈ 2.6–3.2 cm`),
 * - Pulgar (`D1`) en cara `-planeNormal`, `D2–D4` (y `D5` en palmar) en cara `+planeNormal`,
 * - Meñique (`D5`) entero en `+planeNormal` sobre la piel en agarre lápiz (`pencil`).
 */
export const CALIBRATED_FCO_WRIST_POSES = Object.freeze({
  linear: Object.freeze({
    pencil: Object.freeze({ wx: -5.00, wy: -8.60, wz: -3.90, rx: 4.00, ry: -8.00, rz: 0.00 }),
    palmar: Object.freeze({ wx: -5.00, wy: -8.60, wz: -3.90, rx: 4.00, ry: -7.00, rz: 0.50 }),
    pinch: Object.freeze({ wx: -5.00, wy: -8.60, wz: -3.90, rx: 4.00, ry: -7.00, rz: 0.50 }),
  }),
  phased: Object.freeze({
    pencil: Object.freeze({ wx: -5.70, wy: -8.00, wz: -3.90, rx: 4.50, ry: -8.00, rz: 0.50 }),
    palmar: Object.freeze({ wx: -4.65, wy: -8.60, wz: -4.30, rx: 3.00, ry: -11.00, rz: 0.00 }),
    pinch: Object.freeze({ wx: -4.90, wy: -8.60, wz: -3.80, rx: 4.00, ry: -7.00, rz: 0.50 }),
  }),
  curvilinear: Object.freeze({
    pencil: Object.freeze({ wx: -4.70, wy: -8.50, wz: -3.80, rx: 4.00, ry: -8.00, rz: 0.50 }),
    palmar: Object.freeze({ wx: -4.90, wy: -8.60, wz: -3.80, rx: 3.00, ry: -5.00, rz: 0.00 }),
    pinch: Object.freeze({ wx: -4.90, wy: -8.60, wz: -3.80, rx: 4.00, ry: -7.00, rz: 0.50 }),
  }),
});

/**
 * Calcula los 5 objetivos de agarre opuestos (pulgar en cara ancha `-planeNormal`,
 * dedos 2–4/5 en cara ancha opuesta `+planeNormal`) adaptados a la carcasa exacta de cada sonda.
 */
export function computeGripTargets(
  probeType = "linear",
  gripId = "pencil",
  handedness = "right",
  useFcoRig = false,
  maneuvers = null,
  shaftSlideCm = 0
) {
  const s = handedness === "left" ? -1 : 1;
  const specMid = sampleProbeHousingProfile(probeType, gripId === "pencil" ? -2.0 : -3.4);
  const widthAdjust = (specMid.rx - 1.5) * 0.52;
  const table = useFcoRig ? CALIBRATED_FCO_WRIST_POSES : CALIBRATED_WRIST_POSES;
  const probePoses = table[probeType] || table.linear;
  const wristPose = probePoses[gripId] || probePoses.pencil;

  // M-PRO-19 / M-PRO-25: adaptación elástica diferenciada por dedo (D1–D5) en Slide/Rotate/Tilt/Rock/Compress (solo FCO)
  let dThumbZ = 0;
  let dThumbAngRatio = 0;
  let dFingerZ = 0;
  let dFingerAngRatio = 0;
  let slideU = 0;
  let slideV = 0;
  let rotNorm = 0;
  let tiltN = 0;
  let rockN = 0;
  let dynamicPivot = null;
  let pinkyBias = null;
  let isActiveManeuver = false;
  if (useFcoRig && (maneuvers || shaftSlideCm !== 0)) {
    const mv = maneuvers || {};
    slideU = clamp(mv.slideU || 0, -6, 6);
    slideV = clamp(mv.slideV || 0, -6, 6);
    const rotDeg = clamp(mv.rotateDeg || 0, -180, 180);
    rotNorm = Math.sin(rotDeg * DEG2RAD);
    const tilt = clamp(mv.tiltDeg || 0, -45, 45);
    tiltN = tilt / 35;
    const rock = clamp(mv.rockDeg || 0, -35, 35);
    rockN = rock / 25;
    const compDelta = clamp(((mv.compressPct ?? 12) - 12) / 100, -0.15, 0.90);
    const zLift = clamp(shaftSlideCm, 0, 2.6);

    const isNeutral =
      Math.abs(slideU) < 1e-4 &&
      Math.abs(slideV) < 1e-4 &&
      Math.abs(rotNorm) < 1e-4 &&
      Math.abs(tilt) < 1e-4 &&
      Math.abs(rock) < 1e-4 &&
      Math.abs(compDelta) < 1e-4 &&
      Math.abs(zLift) < 1e-4;

    if (!isNeutral) {
      isActiveManeuver = true;
      // EC-22: Rodamiento digital en pinza de 3 puntos (D1 ↔ D2+D3) con deslizamiento longitudinal opuesto (dZ) y D5 pivote estable
      dThumbZ = -rockN * 0.22 - compDelta * 0.28 + s * slideU * 0.12 + s * rotNorm * 0.14 - zLift;
      dThumbAngRatio = s * rotNorm * 0.21 + tiltN * 0.08 - rockN * 0.045 + s * slideU * 0.025 + slideV * 0.032 + compDelta * 0.06;
      dFingerZ = -compDelta * 0.20 - zLift;
      dFingerAngRatio = -(s * rotNorm * 0.13 + tiltN * 0.04);
      dynamicPivot = {
        pivotLocalZ: -3.3,
        compShaftShift: -compDelta * 0.25,
        tiltCompDeg: clamp(s * (-tilt * 0.26 - slideV * 0.9), -13, 13),
        rockCompDeg: clamp((-rock * 0.26) + s * slideU * 0.9, -11, 11),
        rotCompDeg: clamp(s * (rotNorm * 5.0 + slideU * 0.8), -8, 8),
      };
      // M-PRO-23 / M-PRO-25 / M-PRO-45: soporte dinámico simétrico del meñique (D5) en Derecha e Izquierda
      const negTilt = Math.max(0, -tiltN);
      const posTilt = Math.max(0, tiltN);
      const negRock = Math.max(0, -rockN);
      const posRock = Math.max(0, rockN);
      pinkyBias = {
        wantTipSkin: clamp(0.41 - compDelta * 0.05, 0.38, 0.45),
        wantDipSkin: clamp(0.56 - compDelta * 0.08 - negTilt * 0.04 + posTilt * 0.04 - posRock * 0.04 + negRock * 0.12 - Math.max(0, s * slideU) * 0.01, 0.44, 0.72),
        prefMcpFlex: clamp(18 + slideV * 2.2 + s * rotNorm * 3.5 - tiltN * 6.0 + posRock * 5.0 - negRock * 3.0 + compDelta * 8.0, 2, 44),
        prefPipFlex: clamp(24 + s * rotNorm * 12.0 - s * slideU * 2.8 - negTilt * 5.0 + posTilt * 10.0 + posRock * 5.5 - negRock * 4.0 + compDelta * 12.0, 8, 58),
        prefAbd: clamp(4 + s * slideU * 1.6 - s * rotNorm * 5.5 + posRock * 3.5 - negRock * 2.5, -10, 10),
      };
    }
  }

  const thTarget = (baseZ, baseRatio) =>
    surfaceTargetAtAngle(
      probeType,
      useFcoRig ? clamp(baseZ + dThumbZ, -5.8, -1.6) : baseZ,
      -s * Math.PI * (useFcoRig ? clamp(baseRatio + dThumbAngRatio, 0.26, 0.66) : baseRatio)
    );
  const fTargetOf = (baseZ, baseRatio, dzExtra = 0, dAngExtra = 0) =>
    surfaceTargetAtAngle(
      probeType,
      useFcoRig ? clamp(baseZ + dFingerZ + (isActiveManeuver ? dzExtra : 0), -5.8, -1.0) : baseZ,
      s * Math.PI * (useFcoRig ? clamp(baseRatio + dFingerAngRatio + (isActiveManeuver ? dAngExtra : 0), 0.32, 0.60) : baseRatio)
    );

  // Diferenciación biomecánica de roles D2 (guía superior), D3 (pivote central), D4 (contrapeso inferior)
  const d2Dz = s * slideU * 0.08 + rockN * 0.24 - tiltN * 0.16 - s * rotNorm * 0.10;
  const d2Da = -s * rotNorm * 0.105 - tiltN * 0.055 + s * slideU * 0.020;
  const d3Dz = s * slideU * 0.04 - s * rotNorm * 0.04;
  const d3Da = -s * rotNorm * 0.048 - tiltN * 0.035;
  const d4Dz = -rockN * 0.18 - slideV * 0.06 - Math.max(0, tiltN) * 0.12;
  const d4Da = s * rotNorm * 0.045 - tiltN * 0.025 - s * slideU * 0.015;
  const d5Dz = -rockN * 0.14;
  const d5Da = s * (rotNorm * 0.05 - tiltN * 0.03);

  if (gripId === "palmar") {
    return {
      wristAnchorDeltaX: s * (-widthAdjust * 0.4),
      wristPose,
      dynamicPivot,
      fingers: {
        thumb: { role: "probe", ...thTarget(useFcoRig ? -3.5 : -3.9, useFcoRig ? 0.45 : 0.44) },
        index: { role: "probe", ...fTargetOf(useFcoRig ? -4.3 : -4.5, useFcoRig ? 0.44 : 0.42, d2Dz, d2Da) },
        middle: { role: "probe", ...fTargetOf(useFcoRig ? -3.0 : -3.2, useFcoRig ? 0.46 : 0.44, d3Dz, d3Da) },
        ring: { role: "probe", ...fTargetOf(useFcoRig ? -1.9 : -2.0, useFcoRig ? 0.48 : 0.46, d4Dz, d4Da) },
        pinky: { role: "probe", ...fTargetOf(useFcoRig ? -1.0 : -1.1, useFcoRig ? 0.50 : 0.48, d5Dz, d5Da), pinkyBias },
      },
    };
  }

  if (gripId === "pinch") {
    return {
      wristAnchorDeltaX: s * (-widthAdjust * 0.5),
      wristPose,
      dynamicPivot,
      fingers: {
        thumb: { role: "probe", ...thTarget(useFcoRig ? -3.8 : -4.2, useFcoRig ? 0.45 : 0.44) },
        index: { role: "probe", ...fTargetOf(useFcoRig ? -4.2 : -4.5, useFcoRig ? 0.45 : 0.44, d2Dz, d2Da) },
        middle: { role: "probe", ...fTargetOf(useFcoRig ? -3.0 : -3.2, useFcoRig ? 0.47 : 0.46, d3Dz, d3Da) },
        ring: { role: "tucked", localPoint: null, localNormal: null },
        pinky: { role: "tucked", localPoint: null, localNormal: null, pinkyBias },
      },
    };
  }

  // pencil (M-PRO-15/16/17/18/19/25: oposición estricta D1 en -planeNormal, D2–D4 diferenciados en +planeNormal, D5 dinámico en piel)
  return {
    wristAnchorDeltaX: s * (-widthAdjust * 0.45),
    wristPose,
    dynamicPivot,
    fingers: {
      thumb: { role: "probe", ...thTarget(useFcoRig ? -3.3 : -4.0, useFcoRig ? 0.46 : 0.44) },
      index: { role: "probe", ...fTargetOf(useFcoRig ? -4.1 : -4.5, useFcoRig ? 0.45 : 0.42, d2Dz, d2Da) },
      middle: { role: "probe", ...fTargetOf(useFcoRig ? -3.05 : -3.1, useFcoRig ? 0.46 : 0.44, d3Dz, d3Da) },
      ring: { role: "probe", ...fTargetOf(useFcoRig ? -2.05 : -1.8, useFcoRig ? 0.46 : 0.46, d4Dz, d4Da) },
      pinky: { role: "skin_anchor", localPoint: null, localNormal: null, pinkyBias },
    },
  };
}

function makeFrame(origin, x, y, z) {
  const xn = norm3(x);
  const zn = norm3(cross3(xn, y));
  const yn = norm3(cross3(zn, xn));
  return { origin: [...origin], x: xn, y: yn, z: zn };
}

function frameToWorld(frame, localPt) {
  return [
    frame.origin[0] + frame.x[0] * localPt[0] + frame.y[0] * localPt[1] + frame.z[0] * localPt[2],
    frame.origin[1] + frame.x[1] * localPt[0] + frame.y[1] * localPt[1] + frame.z[1] * localPt[2],
    frame.origin[2] + frame.x[2] * localPt[0] + frame.y[2] * localPt[1] + frame.z[2] * localPt[2],
  ];
}

function rotateFrameLocal(frame, axisKey, angleDeg) {
  if (Math.abs(angleDeg) < 1e-6) return frame;
  const rad = angleDeg * DEG2RAD;
  const ax = frame[axisKey];
  return makeFrame(
    frame.origin,
    axisKey === "x" ? frame.x : rotateAroundAxis(frame.x, ax, rad),
    axisKey === "y" ? frame.y : rotateAroundAxis(frame.y, ax, rad),
    axisKey === "z" ? frame.z : rotateAroundAxis(frame.z, ax, rad)
  );
}

function translateFrameLocal(frame, localDelta) {
  return { origin: frameToWorld(frame, localDelta), x: [...frame.x], y: [...frame.y], z: [...frame.z] };
}

function evalFingerChain(fingerId, cmcFrame, seg, sideSign, angles, sorl, autoOpp) {
  const pts = [cmcFrame.origin];
  if (fingerId === "thumb") {
    const cmcFlex = clamp(angles.cmcFlex, JOINT_ROM_SPECS.thumbCmcFlex.min, JOINT_ROM_SPECS.thumbCmcFlex.max);
    const cmcAbd = clamp(angles.cmcAbd, JOINT_ROM_SPECS.thumbCmcAbd.min, JOINT_ROM_SPECS.thumbCmcAbd.max);
    const cmcPron = autoOpp ? clamp(0.55 * cmcAbd + 0.35 * cmcFlex, 0, 58) : clamp(angles.cmcPron ?? 18, 0, 60);
    const mcpFlex = clamp(angles.mcpFlex, JOINT_ROM_SPECS.thumbMcpFlex.min, JOINT_ROM_SPECS.thumbMcpFlex.max);
    const ipFlex = clamp(angles.ipFlex, JOINT_ROM_SPECS.thumbIpFlex.min, JOINT_ROM_SPECS.thumbIpFlex.max);
    let f = rotateFrameLocal(cmcFrame, "z", -sideSign * 34);
    f = rotateFrameLocal(f, "x", 18);
    f = rotateFrameLocal(f, "x", cmcAbd);
    f = rotateFrameLocal(f, "z", sideSign * cmcFlex * 0.85);
    f = rotateFrameLocal(f, "y", sideSign * cmcPron);
    const mcp = rotateFrameLocal(translateFrameLocal(f, [0, seg.metacarpal, 0]), "x", mcpFlex);
    const ip = rotateFrameLocal(translateFrameLocal(mcp, [0, seg.proximal, 0]), "x", ipFlex);
    const tip = frameToWorld(ip, [0, seg.distal, 0]);
    pts.push(mcp.origin, ip.origin, tip);
    return { tip, pts, angles: { cmcFlex, cmcAbd, cmcPron, mcpFlex, ipFlex } };
  }
  const mcpFlex = clamp(angles.mcpFlex, JOINT_ROM_SPECS.fingerMcpFlex.min, JOINT_ROM_SPECS.fingerMcpFlex.max);
  const mcpAbd = clamp(angles.mcpAbd, JOINT_ROM_SPECS.fingerMcpAbd.min, JOINT_ROM_SPECS.fingerMcpAbd.max);
  const pipFlex = clamp(angles.pipFlex, JOINT_ROM_SPECS.fingerPipFlex.min, JOINT_ROM_SPECS.fingerPipFlex.max);
  const dipFlex = sorl
    ? clamp(+(pipFlex * DIP_PIP_COUPLING_RATIO).toFixed(1), 0, 80)
    : clamp(angles.dipFlex ?? 10, JOINT_ROM_SPECS.fingerDipFlex.min, JOINT_ROM_SPECS.fingerDipFlex.max);
  const metaFan = fingerId === "index" ? -7.5 : fingerId === "middle" ? 0 : fingerId === "ring" ? 8.5 : 15.5;
  const meta = rotateFrameLocal(cmcFrame, "z", sideSign * metaFan);
  let mcp = translateFrameLocal(meta, [0, seg.metacarpal, 0]);
  mcp = rotateFrameLocal(mcp, "z", -sideSign * mcpAbd);
  mcp = rotateFrameLocal(mcp, "x", mcpFlex);
  const pip = rotateFrameLocal(translateFrameLocal(mcp, [0, seg.proximal, 0]), "x", pipFlex);
  const dip = rotateFrameLocal(translateFrameLocal(pip, [0, seg.middle, 0]), "x", dipFlex);
  const tip = frameToWorld(dip, [0, seg.distal, 0]);
  pts.push(mcp.origin, pip.origin, dip.origin, tip);
  return { tip, pts, angles: { mcpFlex, mcpAbd, pipFlex, dipFlex } };
}

function minChainHousingSd(pts, probeType, probePose) {
  if (!probePose) return Infinity;
  let minSd = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const sd = probeHousingSignedDistance(probeType, worldToProbeLocal(p, probePose));
    if (sd < minSd) minSd = sd;
    if (i < pts.length - 1) {
      const nxt = pts[i + 1];
      const mid = [(p[0] + nxt[0]) * 0.5, (p[1] + nxt[1]) * 0.5, (p[2] + nxt[2]) * 0.5];
      const mSd = probeHousingSignedDistance(probeType, worldToProbeLocal(mid, probePose));
      if (mSd < minSd) minSd = mSd;
    }
  }
  return minSd;
}

/**
 * Resuelve IK por descenso por coordenadas de un dedo respetando ROM, acoplamiento SORL (0.76)
 * y evitando penetración en carcasa de la sonda y en la piel a lo largo de TODA la cadena.
 */
export function solveFingerIKToTarget({
  fingerId,
  cmcFrame,
  seg,
  sideSign,
  initialAngles,
  role,
  targetLocal = null,
  targetNormalLocal = null,
  sorl = true,
  autoOpp = true,
  probeType = "linear",
  probePose = null,
  surfaceField = null,
  refineOnly = false,
  evalChainOverride = null,
  pinkyBias = null,
  preferInitialContinuity = false,
}) {
  const tipRadius = seg.radii[3];
  const angles = { ...initialAngles };
  const evalChain = evalChainOverride
    ? (candAng) => evalChainOverride(candAng)
    : (candAng) => evalFingerChain(fingerId, cmcFrame, seg, sideSign, candAng, sorl, autoOpp);
  const active = evalChain(angles);

  if (!probePose && !surfaceField) {
    return {
      fingerId,
      role,
      angles: active.angles,
      tipWorld: active.tip,
      surfacePoint: null,
      normalWorld: null,
      housingSignedDistCm: Infinity,
      minChainHousingSdCm: Infinity,
      skinSignedDistCm: Infinity,
      touching: false,
      skinAnchor: null,
    };
  }

  let surfWorld = targetLocal && probePose ? probeLocalToWorld(targetLocal, probePose) : null;
  let normWorld = targetNormalLocal && probePose ? probeLocalDirToWorld(targetNormalLocal, probePose) : null;
  const padOffset = evalChainOverride ? (fingerId === "thumb" ? 0.32 : 0.34) : tipRadius * 0.90;
  const targetWorld = surfWorld && normWorld ? add3(surfWorld, scale3(normWorld, padOffset)) : null;

  const _mid = [0, 0, 0];
  const _loc = [0, 0, 0];
  const _pOx = probePose ? probePose.origin[0] : 0;
  const _pOy = probePose ? probePose.origin[1] : 0;
  const _pOz = probePose ? probePose.origin[2] : 0;
  const _pmX = probePose ? probePose.markDir[0] : 0;
  const _pmY = probePose ? probePose.markDir[1] : 0;
  const _pmZ = probePose ? probePose.markDir[2] : 0;
  const _pnX = probePose ? probePose.planeNormal[0] : 0;
  const _pnY = probePose ? probePose.planeNormal[1] : 0;
  const _pnZ = probePose ? probePose.planeNormal[2] : 0;
  const _pbX = probePose ? probePose.beamDir[0] : 0;
  const _pbY = probePose ? probePose.beamDir[1] : 0;
  const _pbZ = probePose ? probePose.beamDir[2] : 0;
  const _inlineHSd = (pt) => {
    const dx = pt[0] - _pOx;
    const dy = pt[1] - _pOy;
    const dz = pt[2] - _pOz;
    _loc[0] = dx * _pmX + dy * _pmY + dz * _pmZ;
    _loc[1] = dx * _pnX + dy * _pnY + dz * _pnZ;
    _loc[2] = dx * _pbX + dy * _pbY + dz * _pbZ;
    return probeHousingSignedDistance(probeType, _loc);
  };

  const costFn = (candAngles) => {
    const res = evalChain(candAngles);
    const { tip, pts } = res;
    let cost = 0;

    // Penalización de colisión en TODA la cadena (articulaciones + tercios 0.33/0.67 de cada falange)
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const rad = evalChainOverride && fingerId === "thumb"
        ? (i === 0 ? 0.38 : i === 1 ? 0.34 : i === 2 ? 0.32 : 0.28)
        : seg.radii[Math.min(i, seg.radii.length - 1)] * 0.88;
      if (probePose) {
        const hSd = _inlineHSd(pt);
        const minAllow = evalChainOverride
          ? (i === pts.length - 1 ? 0.28 : Math.max(0.32, rad))
          : (i === pts.length - 1 ? 0.16 : Math.max(0.28, rad));
        if (hSd < minAllow) cost += Math.pow(minAllow - hSd, 2) * (evalChainOverride ? 800 : 500);
      }
      if (surfaceField) {
        const sSd = surfaceField.projectPoint(pt).signedDistanceCm;
        if (sSd < 0.36) cost += Math.pow(0.36 - sSd, 2) * (evalChainOverride ? 500 : 400);
      }
      if (i < pts.length - 1) {
        const nxt = pts[i + 1];
        for (const t of [0.33, 0.67]) {
          _mid[0] = pt[0] + (nxt[0] - pt[0]) * t;
          _mid[1] = pt[1] + (nxt[1] - pt[1]) * t;
          _mid[2] = pt[2] + (nxt[2] - pt[2]) * t;
          if (probePose) {
            const mSd = _inlineHSd(_mid);
            const minMid = evalChainOverride ? Math.max(0.30, rad) : Math.max(0.26, rad);
            if (mSd < minMid) cost += Math.pow(minMid - mSd, 2) * (evalChainOverride ? 800 : 500);
          }
          if (surfaceField) {
            const msSd = surfaceField.projectPoint(_mid).signedDistanceCm;
            if (msSd < 0.36) cost += Math.pow(0.36 - msSd, 2) * (evalChainOverride ? 500 : 400);
          }
        }
      }
    }

    if (role === "probe" && targetWorld && probePose) {
      const tipLoc = worldToProbeLocal(tip, probePose);
      const tipY = tipLoc[1] * sideSign;
      const dTarget = Math.hypot(tip[0] - targetWorld[0], tip[1] - targetWorld[1], tip[2] - targetWorld[2]);
      if (fingerId === "thumb" && evalChainOverride) {
        // Adhesión deslizante sobre la carcasa (el pulpejo sigue la sonda en TODAS las maniobras)
        const tipSd = probeHousingSignedDistance(probeType, tipLoc);
        cost += Math.pow(tipSd - padOffset, 2) * 260;
        cost += dTarget * dTarget * 16;
        if (tipLoc[2] < -5.8) cost += Math.pow(-5.8 - tipLoc[2], 2) * 120;
        if (tipLoc[2] > -1.5) cost += Math.pow(tipLoc[2] + 1.5, 2) * 120;
      } else if (fingerId === "pinky" && evalChainOverride) {
        // M-PRO-23: adhesión deslizante del meñique (D5) sobre la carcasa en agarre palmar
        const tipSd = probeHousingSignedDistance(probeType, tipLoc);
        cost += Math.pow(tipSd - padOffset, 2) * 160;
        cost += dTarget * dTarget * 22;
      } else {
        const w = fingerId === "thumb" ? 50 : (evalChainOverride ? 40 : 30);
        cost += dTarget * dTarget * w;
      }
      if (fingerId === "thumb") {
        // Oposición estricta: pulgar (TIP e IP) DEBE quedar en la cara ancha -planeNormal
        const ipLoc = worldToProbeLocal(pts[2], probePose);
        const ipY = ipLoc[1] * sideSign;
        const tipMin = evalChainOverride ? -0.72 : -0.62;
        const ipMin = evalChainOverride ? -0.68 : -0.62;
        if (tipY > tipMin) cost += Math.pow(tipY - tipMin, 2) * 600;
        if (ipY > ipMin) cost += Math.pow(ipY - ipMin, 2) * 300;
        if (evalChainOverride) {
          const ipSd = probeHousingSignedDistance(probeType, ipLoc);
          if (ipSd > 0.78) cost += Math.pow(ipSd - 0.78, 2) * 24;
          if (res.angles.cmcFlex < 10) cost += Math.pow((10 - res.angles.cmcFlex) / 15, 2) * 4;
          if (res.angles.cmcAbd < 10) cost += Math.pow((10 - res.angles.cmcAbd) / 15, 2) * 4;
        }
      } else {
        // Oposición estricta: D2–D4(D5) abrazando la cara ancha opuesta +planeNormal sin hueco
        const pipLoc = worldToProbeLocal(pts[2], probePose);
        const dipLoc = worldToProbeLocal(pts[3], probePose);
        const pipY = pipLoc[1] * sideSign;
        if (tipY < 0.58) cost += Math.pow(0.58 - tipY, 2) * 600;
        if (pipY < 0.65) cost += Math.pow(0.65 - pipY, 2) * 300;
        const pipH = probeHousingSignedDistance(probeType, pipLoc);
        const dipH = probeHousingSignedDistance(probeType, dipLoc);
        if (pipH > 2.2) cost += Math.pow(pipH - 2.2, 2) * 18;
        if (dipH > (evalChainOverride ? 1.35 : 1.1)) cost += Math.pow(dipH - (evalChainOverride ? 1.35 : 1.1), 2) * 20;
        if (evalChainOverride) {
          // Postura ergonómica natural: sin hiperextensión MCP ni abducción extrema tipo +18°
          if (res.angles.mcpFlex < 6) cost += Math.pow((6 - res.angles.mcpFlex) / 12, 2) * 14;
          if (Math.abs(res.angles.mcpAbd) > 9) cost += Math.pow((Math.abs(res.angles.mcpAbd) - 9) / 8, 2) * 16;
          if (fingerId === "pinky" && Math.abs(res.angles.mcpAbd) > 11) {
            cost += Math.pow((Math.abs(res.angles.mcpAbd) - 11) / 4, 2) * 140;
          }
        }
      }
    } else if (role === "skin_anchor" && surfaceField) {
      // Meñique entero del lado +planeNormal apoyado en piel junto a la huella (sin cruzar bajo la sonda)
      const proj = surfaceField.projectPoint(tip);
      const usePinkyDyn = Boolean(evalChainOverride && fingerId === "pinky" && pinkyBias);
      const want = usePinkyDyn ? pinkyBias.wantTipSkin : (tipRadius + 0.12);
      cost += Math.pow(proj.signedDistanceCm - want, 2) * (usePinkyDyn ? 110 : (evalChainOverride ? 60 : 45));
      if (evalChainOverride) {
        const pipSkin = surfaceField.projectPoint(pts[2]).signedDistanceCm;
        const dipSkin = surfaceField.projectPoint(pts[3]).signedDistanceCm;
        if (usePinkyDyn) {
          // M-PRO-23: apoyo dinámico flexible del meñique siguiendo maniobras y curvatura
          cost += Math.pow(dipSkin - pinkyBias.wantDipSkin, 2) * 55;
          if (pipSkin > 1.35) cost += Math.pow(pipSkin - 1.35, 2) * 24;
          cost += Math.pow((res.angles.mcpFlex - pinkyBias.prefMcpFlex) / 14, 2) * 14;
          cost += Math.pow((res.angles.pipFlex - pinkyBias.prefPipFlex) / 14, 2) * 12;
          cost += Math.pow((res.angles.mcpAbd - pinkyBias.prefAbd) / 8, 2) * 12;
          if (Math.abs(res.angles.mcpAbd) > 11) {
            cost += Math.pow((Math.abs(res.angles.mcpAbd) - 11) / 4, 2) * 180;
          }
        } else {
          // Arco natural descendiendo suavemente hacia la piel (evita efecto gancho hacia arriba)
          if (res.angles.mcpFlex < 14) cost += Math.pow((14 - res.angles.mcpFlex) / 12, 2) * 15;
          if (res.angles.mcpFlex > 44) cost += Math.pow((res.angles.mcpFlex - 44) / 12, 2) * 10;
          if (res.angles.pipFlex < 18) cost += Math.pow((18 - res.angles.pipFlex) / 12, 2) * 12;
          if (res.angles.pipFlex > 48) cost += Math.pow((res.angles.pipFlex - 48) / 12, 2) * 10;
          if (Math.abs(res.angles.mcpAbd) > 10) cost += Math.pow((Math.abs(res.angles.mcpAbd) - 10) / 8, 2) * 14;
          // Contacto amplio y natural de falange media + distal del meñique junto a la eminencia hipotenar
          cost += Math.pow(dipSkin - 0.55, 2) * 35;
        }
        if (pipSkin < proj.signedDistanceCm - 0.10) {
          cost += Math.pow(proj.signedDistanceCm - 0.10 - pipSkin, 2) * 120;
        }
      }
      if (probePose) {
        const tipLoc = worldToProbeLocal(tip, probePose);
        const pipLoc = worldToProbeLocal(pts[2], probePose);
        const hSd = probeHousingSignedDistance(probeType, tipLoc);
        const pipH = probeHousingSignedDistance(probeType, pipLoc);
        const tipY = tipLoc[1] * sideSign;
        const pipY = pipLoc[1] * sideSign;
        const minHSd = usePinkyDyn ? 0.95 : 1.2;
        const minPipH = usePinkyDyn ? 0.78 : 0.9;
        const minTipY = usePinkyDyn ? 0.85 : 1.4;
        const minPipY = usePinkyDyn ? 0.75 : 1.1;
        if (hSd < minHSd) cost += Math.pow(minHSd - hSd, 2) * (usePinkyDyn ? 220 : 240);
        if (pipH < minPipH) cost += Math.pow(minPipH - pipH, 2) * (usePinkyDyn ? 220 : 240);
        if (hSd > 2.8) cost += Math.pow(hSd - 2.8, 2) * (usePinkyDyn ? 4 : 20);
        if (tipY < minTipY) cost += Math.pow(minTipY - tipY, 2) * (usePinkyDyn ? 280 : 300);
        if (pipY < minPipY && (!usePinkyDyn || pipH < 1.35)) {
          cost += Math.pow(minPipY - pipY, 2) * (usePinkyDyn ? 280 : 300);
        }
      }
    } else if (role === "tucked" && surfaceField) {
      const proj = surfaceField.projectPoint(tip);
      if (evalChainOverride) {
        // M-PRO-18: prohibir "tijera" en Pinza — anular y meñique permanecen 100% del lado +planeNormal (jamás cruzan hacia -Y)
        const tipLoc = probePose ? worldToProbeLocal(tip, probePose) : null;
        const pipLoc = probePose ? worldToProbeLocal(pts[2], probePose) : null;
        const tipY = tipLoc ? tipLoc[1] * sideSign : 2;
        const pipY = pipLoc ? pipLoc[1] * sideSign : 2;
        const hSd = tipLoc ? probeHousingSignedDistance(probeType, tipLoc) : 2;
        if (fingerId === "ring") {
          if (tipY < 0.85) cost += Math.pow(0.85 - tipY, 2) * 400;
          if (pipY < 0.95) cost += Math.pow(0.95 - pipY, 2) * 400;
          if (hSd < 0.65) cost += Math.pow(0.65 - hSd, 2) * 260;
          if (hSd > 1.9) cost += Math.pow(hSd - 1.9, 2) * 45;
          if (proj.signedDistanceCm < 0.65) cost += Math.pow(0.65 - proj.signedDistanceCm, 2) * 120;
          if (res.angles.mcpFlex < 18) cost += Math.pow((18 - res.angles.mcpFlex) / 12, 2) * 16;
          if (res.angles.mcpFlex > 45) cost += Math.pow((res.angles.mcpFlex - 45) / 12, 2) * 12;
          if (res.angles.pipFlex < 40) cost += Math.pow((40 - res.angles.pipFlex) / 14, 2) * 16;
          if (res.angles.pipFlex > 68) cost += Math.pow((res.angles.pipFlex - 68) / 14, 2) * 12;
          if (Math.abs(res.angles.mcpAbd) > 10) cost += Math.pow((Math.abs(res.angles.mcpAbd) - 10) / 8, 2) * 16;
        } else {
          // Meñique libre y flexible apoyado suavemente sobre la piel junto a la eminencia hipotenar
          const pipSkin = surfaceField.projectPoint(pts[2]).signedDistanceCm;
          const dipSkin = surfaceField.projectPoint(pts[3]).signedDistanceCm;
          const usePinkyDyn = Boolean(fingerId === "pinky" && pinkyBias);
          if (usePinkyDyn) {
            const pipH = pipLoc ? probeHousingSignedDistance(probeType, pipLoc) : 2;
            cost += Math.pow(proj.signedDistanceCm - pinkyBias.wantTipSkin, 2) * 85 + Math.pow(dipSkin - pinkyBias.wantDipSkin, 2) * 45;
            if (pipSkin > 1.35) cost += Math.pow(pipSkin - 1.35, 2) * 24;
            if (tipY < 0.85) cost += Math.pow(0.85 - tipY, 2) * 280;
            if (pipY < 0.75 && pipH < 1.35) cost += Math.pow(0.75 - pipY, 2) * 280;
            if (hSd < 0.95) cost += Math.pow(0.95 - hSd, 2) * 220;
            if (pipH < 0.78) cost += Math.pow(0.78 - pipH, 2) * 220;
            cost += Math.pow((res.angles.mcpFlex - pinkyBias.prefMcpFlex) / 14, 2) * 14;
            cost += Math.pow((res.angles.pipFlex - pinkyBias.prefPipFlex) / 14, 2) * 12;
            cost += Math.pow((res.angles.mcpAbd - pinkyBias.prefAbd) / 8, 2) * 12;
            if (Math.abs(res.angles.mcpAbd) > 11) {
              cost += Math.pow((Math.abs(res.angles.mcpAbd) - 11) / 4, 2) * 180;
            }
          } else {
            cost += Math.pow(proj.signedDistanceCm - 0.45, 2) * 55 + Math.pow(dipSkin - 0.60, 2) * 35;
            if (tipY < 1.2) cost += Math.pow(1.2 - tipY, 2) * 400;
            if (pipY < 0.9) cost += Math.pow(0.9 - pipY, 2) * 400;
            if (hSd < 1.1) cost += Math.pow(1.1 - hSd, 2) * 240;
            if (res.angles.mcpFlex < 14) cost += Math.pow((14 - res.angles.mcpFlex) / 12, 2) * 15;
            if (res.angles.mcpFlex > 42) cost += Math.pow((res.angles.mcpFlex - 42) / 12, 2) * 10;
            if (res.angles.pipFlex < 18) cost += Math.pow((18 - res.angles.pipFlex) / 12, 2) * 12;
            if (res.angles.pipFlex > 48) cost += Math.pow((res.angles.pipFlex - 48) / 12, 2) * 10;
            if (Math.abs(res.angles.mcpAbd) > 10) cost += Math.pow((Math.abs(res.angles.mcpAbd) - 10) / 8, 2) * 14;
          }
        }
      } else {
        if (proj.signedDistanceCm < 0.85) cost += Math.pow(0.85 - proj.signedDistanceCm, 2) * 30;
        if (fingerId !== "thumb" && res.angles.pipFlex < 60) cost += Math.pow((60 - res.angles.pipFlex) / 25, 2) * 6;
      }
    }
    return cost;
  };

  const keys = fingerId === "thumb"
    ? ["cmcFlex", "cmcAbd", "mcpFlex", "ipFlex"]
    : sorl
      ? ["mcpFlex", "mcpAbd", "pipFlex"]
      : ["mcpFlex", "mcpAbd", "pipFlex", "dipFlex"];
  const boundsMap = evalChainOverride
    ? {
        cmcFlex: { min: -15, max: 50 },
        cmcAbd: { min: 0, max: 60 },
        mcpFlex: fingerId === "thumb" ? { min: -10, max: 55 } : { min: -22, max: 85 },
        ipFlex: { min: -10, max: 75 },
        mcpAbd: { min: -18, max: 18 },
        pipFlex: { min: 0, max: 100 },
        dipFlex: { min: 0, max: 78 },
      }
    : {
        cmcFlex: JOINT_ROM_SPECS.thumbCmcFlex,
        cmcAbd: JOINT_ROM_SPECS.thumbCmcAbd,
        mcpFlex: fingerId === "thumb" ? JOINT_ROM_SPECS.thumbMcpFlex : JOINT_ROM_SPECS.fingerMcpFlex,
        ipFlex: JOINT_ROM_SPECS.thumbIpFlex,
        mcpAbd: JOINT_ROM_SPECS.fingerMcpAbd,
        pipFlex: JOINT_ROM_SPECS.fingerPipFlex,
        dipFlex: JOINT_ROM_SPECS.fingerDipFlex,
      };

  if (role === "probe" || (role === "skin_anchor" && surfaceField) || (role === "tucked" && (probePose || surfaceField))) {
    const stepSchedule = refineOnly ? [6, 3, 1] : [16, 8, 4, 2, 1];
    const seeds = !refineOnly && fingerId === "thumb" && role === "probe"
      ? (evalChainOverride
          ? [
              { ...angles },
              { cmcFlex: 22, cmcAbd: 6, mcpFlex: 22, ipFlex: 24 },
              { cmcFlex: 38, cmcAbd: 12, mcpFlex: 26, ipFlex: 16 },
              { cmcFlex: 44, cmcAbd: 0, mcpFlex: 36, ipFlex: -4 },
            ]
          : [{ ...angles }, { cmcFlex: 48, cmcAbd: 10, mcpFlex: 52, ipFlex: 24 }])
      : !refineOnly && evalChainOverride && role === "probe" && fingerId !== "thumb"
        ? (fingerId === "pinky"
            ? [{ ...angles }, { mcpFlex: 22, mcpAbd: 0, pipFlex: 50 }, { mcpFlex: 26, mcpAbd: 6, pipFlex: 34 }, { mcpFlex: -10, mcpAbd: 6, pipFlex: 62 }]
            : [{ ...angles }, { mcpFlex: 22, mcpAbd: 0, pipFlex: 50 }])
        : !refineOnly && fingerId === "pinky" && role === "skin_anchor"
          ? (evalChainOverride && pinkyBias
              ? [
                  { ...angles },
                  { mcpFlex: 16, mcpAbd: 4, pipFlex: 24 },
                  { mcpFlex: 8, mcpAbd: -6, pipFlex: 16 },
                  { mcpFlex: 26, mcpAbd: 8, pipFlex: 38 },
                  { mcpFlex: -10, mcpAbd: 4, pipFlex: 62 },
                ]
              : [{ ...angles }, evalChainOverride ? { mcpFlex: 26, mcpAbd: 4, pipFlex: 32 } : { mcpFlex: 22, mcpAbd: -16, pipFlex: 36 }])
          : !refineOnly && evalChainOverride && role === "tucked"
            ? (fingerId === "ring"
                ? [{ mcpFlex: 28, mcpAbd: 0, pipFlex: 52 }]
                : pinkyBias
                  ? [
                      { ...angles },
                      { mcpFlex: 16, mcpAbd: 4, pipFlex: 24 },
                      { mcpFlex: 8, mcpAbd: -6, pipFlex: 16 },
                      { mcpFlex: 26, mcpAbd: 8, pipFlex: 38 },
                    ]
                  : [{ mcpFlex: 24, mcpAbd: 4, pipFlex: 32 }])
            : [{ ...angles }];
    let globalBestScore = Infinity;
    let globalBestAngles = { ...angles };
    for (let sIdx = 0; sIdx < seeds.length; sIdx++) {
      const cand = { ...seeds[sIdx] };
      let bestCost = costFn(cand);
      for (const stepDeg of stepSchedule) {
        for (let it = 0; it < 2; it++) {
          for (const k of keys) {
            const sp = boundsMap[k];
            for (const dir of [1, -1]) {
              const nextVal = clamp((cand[k] ?? 0) + dir * stepDeg, sp.min, sp.max);
              const prevVal = cand[k];
              if (Math.abs(nextVal - prevVal) < 1e-4) continue;
              cand[k] = nextVal;
              const c = costFn(cand);
              if (c < bestCost) {
                bestCost = c;
              } else {
                cand[k] = prevVal;
              }
            }
          }
        }
      }
      // M-PRO-27: histéresis de continuidad para la semilla inicial (warm-start)
      const cmpScore = preferInitialContinuity && sIdx === 0 && Number.isFinite(bestCost) && bestCost < 120
        ? bestCost - 0.14
        : bestCost;
      if (cmpScore < globalBestScore) {
        globalBestScore = cmpScore;
        globalBestAngles = cand;
      }
    }
    Object.assign(angles, globalBestAngles);
  }

  const finalRes = evalChain(angles);
  let hSd = probePose ? probeHousingSignedDistance(probeType, worldToProbeLocal(finalRes.tip, probePose)) : Infinity;
  const minChainSd = minChainHousingSd(finalRes.pts, probeType, probePose);
  let skinAnchor = null;
  let sSd = Infinity;

  if (surfaceField) {
    const proj = surfaceField.projectPoint(finalRes.tip);
    sSd = proj.signedDistanceCm;
    if (role === "skin_anchor" && sSd <= tipRadius + 1.2) {
      skinAnchor = { point: proj.point, normal: proj.normal, finger: fingerId };
    }
  }

  // Fallback project surface point if finger ended closer to a nearby part of the housing
  if (role === "probe" && probePose) {
    const pProj = projectPointToProbeSurface(probeType, worldToProbeLocal(finalRes.tip, probePose));
    surfWorld = probeLocalToWorld(pProj.localPoint, probePose);
    normWorld = probeLocalDirToWorld(pProj.localNormal, probePose);
    hSd = pProj.signedDistanceCm;
  }

  const touching =
    role === "probe"
      ? hSd >= -0.15 && hSd <= tipRadius + 0.55
      : role === "skin_anchor"
        ? Boolean(skinAnchor)
        : false;

  return {
    fingerId,
    role,
    angles: finalRes.angles,
    tipWorld: finalRes.tip,
    surfacePoint: surfWorld,
    normalWorld: normWorld,
    housingSignedDistCm: +hSd.toFixed(3),
    minChainHousingSdCm: +minChainSd.toFixed(3),
    skinSignedDistCm: Number.isFinite(sSd) ? +sSd.toFixed(3) : Infinity,
    touching,
    skinAnchor,
  };
}

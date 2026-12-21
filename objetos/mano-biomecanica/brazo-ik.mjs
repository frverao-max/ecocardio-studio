/**
 * Cinemática Inversa Analítica de Extremidad Superior (M-PRO-2, puro, sin DOM).
 * Resuelve hombro (anclado con desplazamiento suave de torso si excede alcance) → codo (2 eslabones)
 * → antebrazo (cúbito fijo + radio rígido exacto en prono-supinación) → muñeca radiocarpiana/mediocarpiana.
 *
 * NOTA: reparto radiocarpiano 60% / mediocarpiano 40% marcado PENDIENTE DE VERIFICAR en docs/PENDIENTES.md.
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
import { SEGMENT_LENGTHS_CM } from "./anatomia-y-rom.mjs?v=20261221mpro";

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

/**
 * Resuelve IK analítica de 2 eslabones hombro–codo–muñeca preservando exactamente
 * las longitudes reales de húmero, cúbito y radio.
 */
export function solveUpperLimbIK({
  wristFrame,
  handedness = "right",
  forearmPronoSup = 0,
  wristFlexExt = 0,
  wristRadUln = 0,
  shoulderHint = null,
  segmentLengths = SEGMENT_LENGTHS_CM,
}) {
  const S = segmentLengths;
  const s = handedness === "left" ? -1 : 1;
  const L1 = S.humerus;
  const L2 = S.ulna;

  // 1. Reparto cinemático radiocarpiano (60%) + mediocarpiano (40%) [PENDIENTE DE VERIFICAR]
  const wristKinematics = {
    radiocarpal: {
      flexExtDeg: +(wristFlexExt * 0.6).toFixed(2),
      radUlnDeg: +(wristRadUln * 0.6).toFixed(2),
    },
    midcarpal: {
      flexExtDeg: +(wristFlexExt * 0.4).toFixed(2),
      radUlnDeg: +(wristRadUln * 0.4).toFixed(2),
    },
    total: {
      flexExtDeg: +wristFlexExt.toFixed(2),
      radUlnDeg: +wristRadUln.toFixed(2),
    },
  };

  // Marco distal del antebrazo invirtiendo primero mediocarpiana y luego radiocarpiana
  let forearmFrame = rotateFrameLocal(wristFrame, "z", -s * wristKinematics.midcarpal.radUlnDeg);
  forearmFrame = rotateFrameLocal(forearmFrame, "x", -wristKinematics.midcarpal.flexExtDeg);
  forearmFrame = rotateFrameLocal(forearmFrame, "z", -s * wristKinematics.radiocarpal.radUlnDeg);
  forearmFrame = rotateFrameLocal(forearmFrame, "x", -wristKinematics.radiocarpal.flexExtDeg);

  // 2. Anclaje anatómico del hombro en el tronco del operador
  const rawShoulder = shoulderHint
    ? [...shoulderHint]
    : add3(
        frameToWorld(forearmFrame, [-s * 11.0, -L2 * 0.85, -L1 * 0.78]),
        [0, 0, 0]
      );

  const wristOrigin = [...wristFrame.origin];
  const vecSW = sub3(wristOrigin, rawShoulder);
  const distSW = Math.hypot(vecSW[0], vecSW[1], vecSW[2]);
  const maxReach = L1 + L2 - 0.5;
  const minReach = Math.abs(L1 - L2) + 2.5;

  let shoulderOrigin = rawShoulder;
  let torsoShiftCm = 0;
  let clampedDist = distSW;
  if (distSW > maxReach && distSW > 1e-4) {
    const dir = scale3(vecSW, 1 / distSW);
    shoulderOrigin = sub3(wristOrigin, scale3(dir, maxReach));
    torsoShiftCm = distSW - maxReach;
    clampedDist = maxReach;
  } else if (distSW < minReach && distSW > 1e-4) {
    const dir = scale3(vecSW, 1 / distSW);
    shoulderOrigin = sub3(wristOrigin, scale3(dir, minReach));
    torsoShiftCm = minReach - distSW;
    clampedDist = minReach;
  }

  // 3. IK analítica de 2 eslabones por ley de cosenos
  const uAxis = clampedDist > 1e-4 ? scale3(sub3(wristOrigin, shoulderOrigin), 1 / clampedDist) : [0, -1, 0];
  const cosA = clamp((L1 * L1 + clampedDist * clampedDist - L2 * L2) / (2 * L1 * clampedDist), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  // Pole vector lateral-inferior ergonómico para orientar el codo hacia afuera y abajo
  const poleHint = norm3(
    add3(scale3(forearmFrame.x, -s * 0.65), scale3(forearmFrame.z, -0.75))
  );
  let perp = sub3(poleHint, scale3(uAxis, dot3(poleHint, uAxis)));
  if (Math.hypot(perp[0], perp[1], perp[2]) < 1e-4) {
    const fallback = Math.abs(uAxis[2]) < 0.85 ? [0, 0, -1] : [1, 0, 0];
    perp = sub3(fallback, scale3(uAxis, dot3(fallback, uAxis)));
  }
  perp = norm3(perp);

  const elbowOrigin = add3(
    shoulderOrigin,
    add3(scale3(uAxis, L1 * cosA), scale3(perp, L1 * sinA))
  );

  // Ángulo real de flexión de codo por ley de cosenos
  const cosElbow = clamp((L1 * L1 + L2 * L2 - clampedDist * clampedDist) / (2 * L1 * L2), -1, 1);
  const elbowFlexDeg = clamp(180 - Math.acos(cosElbow) / DEG2RAD, 0, 145);

  // Marco real del antebrazo con eje +Y apuntando estrictamente de codo → muñeca (longitud L2 exacta!)
  const forearmY = norm3(sub3(wristOrigin, elbowOrigin));
  let forearmX = sub3(forearmFrame.x, scale3(forearmY, dot3(forearmFrame.x, forearmY)));
  if (Math.hypot(forearmX[0], forearmX[1], forearmX[2]) < 1e-4) {
    forearmX = cross3([0, 0, 1], forearmY);
  }
  forearmX = norm3(forearmX);
  const forearmZ = norm3(cross3(forearmX, forearmY));
  const elbowFrame = makeFrame(elbowOrigin, forearmX, forearmY, forearmZ);

  // 4. Cúbito (longitud exacta L2) y Radio (longitud exacta S.radius) en prono-supinación
  const gap = S.forearmInterosseousHalfGap;
  const pronoRad = clamp(forearmPronoSup, -85, 85) * DEG2RAD;
  const ulnaLocalX = -s * gap * 0.72;
  const ulnaProx = frameToWorld(elbowFrame, [ulnaLocalX, 0, 0]);
  const ulnaDist = frameToWorld(elbowFrame, [ulnaLocalX, L2, 0]);

  const radProxLocalX = s * gap * 0.95;
  const radProxLocalY = 0.4;
  const radProxLocalZ = 0.1;
  const radiusProx = frameToWorld(elbowFrame, [radProxLocalX, radProxLocalY, radProxLocalZ]);
  const radDistLocalX = ulnaLocalX + s * (gap * 1.85) * Math.cos(pronoRad + Math.PI * 0.28);
  const radDistLocalZ = (gap * 1.85) * Math.sin(pronoRad + Math.PI * 0.28);
  const radDx = radDistLocalX - radProxLocalX;
  const radDz = radDistLocalZ - radProxLocalZ;
  const radDistLocalY = radProxLocalY + Math.sqrt(Math.max(1, S.radius * S.radius - radDx * radDx - radDz * radDz));
  const radiusDist = frameToWorld(elbowFrame, [radDistLocalX, radDistLocalY, radDistLocalZ]);

  // Marco de hombro alineado con el húmero
  const humY = norm3(sub3(elbowOrigin, shoulderOrigin));
  const humX = norm3(cross3(humY, forearmZ));
  const humZ = norm3(cross3(humX, humY));
  const shoulderFrame = makeFrame(shoulderOrigin, humX, humY, humZ);

  return {
    frames: {
      shoulder: shoulderFrame,
      elbow: elbowFrame,
      wrist: wristFrame,
    },
    armBones: {
      humerus: { a: shoulderOrigin, b: elbowOrigin, radius: 1.50 },
      ulna: { a: ulnaProx, b: ulnaDist, radius: 0.70 },
      radius: { a: radiusProx, b: radiusDist, radius: 0.74 },
    },
    ikAngles: {
      elbowFlexDeg: +elbowFlexDeg.toFixed(1),
    },
    wristKinematics,
    torsoShiftCm: +torsoShiftCm.toFixed(2),
  };
}

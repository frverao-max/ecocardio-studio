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
import { SEGMENT_LENGTHS_CM, RADIOCARPAL_MORPHOMETRY } from "./anatomia-y-rom.mjs?v=20261221mpro10";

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
  elbowFlexDeg = 92,
  surfaceUp = [0, 0, 1],
  surfaceField = null,
}) {
  const S = segmentLengths;
  const s = handedness === "left" ? -1 : 1;
  const L1 = S.humerus;
  const L2 = S.ulna;
  const upWorld = norm3(surfaceUp);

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

  // 2. Colocar el codo continuando coherentemente el eje del antebrazo (-forearmFrame.y)
  //    con longitud exacta L2 del cúbito y manteniendo despeje sobre la superficie cutánea.
  const wristOrigin = [...wristFrame.origin];
  let elbowDir = norm3(scale3(forearmFrame.y, -1));
  let elbowOrigin = add3(wristOrigin, scale3(elbowDir, L2));

  if (surfaceField) {
    for (let k = 0; k < 6; k++) {
      const proj = surfaceField.projectPoint(elbowOrigin);
      if (proj.signedDistanceCm >= 2.5) break;
      const liftDir = norm3(proj.normal);
      const blend = clamp((2.6 - proj.signedDistanceCm) / L2 + 0.08, 0.06, 0.45);
      elbowDir = norm3(add3(elbowDir, scale3(liftDir, blend)));
      elbowOrigin = add3(wristOrigin, scale3(elbowDir, L2));
    }
  }

  // Marco real del antebrazo con eje +Y apuntando estrictamente de codo → muñeca (longitud L2 exacta!)
  const forearmY = norm3(sub3(wristOrigin, elbowOrigin));
  let forearmX = sub3(forearmFrame.x, scale3(forearmY, dot3(forearmFrame.x, forearmY)));
  if (Math.hypot(forearmX[0], forearmX[1], forearmX[2]) < 1e-4) {
    forearmX = cross3(upWorld, forearmY);
  }
  forearmX = norm3(forearmX);
  const forearmZ = norm3(cross3(forearmX, forearmY));
  const elbowFrame = makeFrame(elbowOrigin, forearmX, forearmY, forearmZ);

  // 3. Colocar el hombro a distancia exacta L1 del codo según flexión fisiológica del codo
  //    (sin invertir la muñeca ni clavar el húmero bajo la piel).
  let shoulderOrigin;
  let torsoShiftCm = 0;
  let finalElbowFlexDeg = clamp(elbowFlexDeg, 25, 140);

  if (shoulderHint) {
    const vecSE = sub3(elbowOrigin, shoulderHint);
    const dSE = Math.hypot(vecSE[0], vecSE[1], vecSE[2]);
    if (dSE > 1e-4) {
      shoulderOrigin = sub3(elbowOrigin, scale3(vecSE, L1 / dSE));
      torsoShiftCm = Math.abs(dSE - L1);
    } else {
      shoulderOrigin = add3(elbowOrigin, scale3(upWorld, L1));
    }
  } else {
    let bendRef = norm3(
      add3(
        scale3(forearmX, s * 0.85),
        add3(scale3(upWorld, 0.45), scale3(forearmZ, -0.25))
      )
    );
    let bendPerp = sub3(bendRef, scale3(forearmY, dot3(bendRef, forearmY)));
    if (Math.hypot(bendPerp[0], bendPerp[1], bendPerp[2]) < 1e-4) {
      bendPerp = sub3(upWorld, scale3(forearmY, dot3(upWorld, forearmY)));
    }
    bendPerp = norm3(bendPerp);

    const elRad = finalElbowFlexDeg * DEG2RAD;
    let humDirToShoulder = norm3(
      add3(scale3(forearmY, -Math.cos(elRad)), scale3(bendPerp, Math.sin(elRad)))
    );
    shoulderOrigin = add3(elbowOrigin, scale3(humDirToShoulder, L1));

    if (surfaceField) {
      for (let k = 0; k < 6; k++) {
        const proj = surfaceField.projectPoint(shoulderOrigin);
        if (proj.signedDistanceCm >= 4.0) break;
        const liftDir = norm3(proj.normal);
        const blend = clamp((4.2 - proj.signedDistanceCm) / L1 + 0.1, 0.08, 0.5);
        humDirToShoulder = norm3(add3(humDirToShoulder, scale3(liftDir, blend)));
        shoulderOrigin = add3(elbowOrigin, scale3(humDirToShoulder, L1));
      }
    }
  }

  // Ángulo real de flexión de codo resultante entre (codo→hombro) y (codo→muñeca)
  const dirToSh = norm3(sub3(shoulderOrigin, elbowOrigin));
  const cosBend = clamp(dot3(dirToSh, forearmY), -1, 1);
  finalElbowFlexDeg = clamp(180 - Math.acos(cosBend) / DEG2RAD, 0, 145);

  // 4. Cúbito (longitud exacta L2) y Radio (longitud exacta S.radius) alineados al escafoides/semilunar (M-PRO-7)
  const uDistX = RADIOCARPAL_MORPHOMETRY.ulnaDistLocalX;
  const rDistX = RADIOCARPAL_MORPHOMETRY.radiusDistLocalX;
  const rProxX = RADIOCARPAL_MORPHOMETRY.radiusProxLocalX;
  const ulnaVar = RADIOCARPAL_MORPHOMETRY.ulnarVarianceCm;

  const forearmDistalAtWrist = {
    origin: [...wristOrigin],
    x: [...elbowFrame.x],
    y: [...elbowFrame.y],
    z: [...elbowFrame.z],
  };

  // Cabeza cubital fija en -1.15 cm y radio distal SIEMPRE bajo escafoides (+1.22) y semilunar (+0.16)
  const ulnaDist = frameToWorld(forearmDistalAtWrist, [s * uDistX, ulnaVar, 0.0]);
  const ulnaProx = sub3(ulnaDist, scale3(elbowFrame.y, L2));

  const radiusDist = frameToWorld(forearmDistalAtWrist, [s * rDistX, ulnaVar, 0.02]);
  // Retro-rotar la orientación del codo para ubicar la cabeza radial lateral según prono-supinación
  const proxRefFrame = rotateFrameLocal(elbowFrame, "y", -s * clamp(forearmPronoSup, -85, 85));
  const relRadDist = sub3(radiusDist, elbowOrigin);
  const rDistElX = dot3(relRadDist, proxRefFrame.x);
  const rDistElY = dot3(relRadDist, proxRefFrame.y);
  const rDistElZ = dot3(relRadDist, proxRefFrame.z);
  const rProxElX = s * rProxX;
  const rProxElZ = 0.10;
  const radDx = rDistElX - rProxElX;
  const radDz = rDistElZ - rProxElZ;
  const rProxElY = rDistElY - Math.sqrt(Math.max(1, S.radius * S.radius - radDx * radDx - radDz * radDz));
  const radiusProx = frameToWorld(proxRefFrame, [rProxElX, rProxElY, rProxElZ]);

  // Marco de hombro alineado con el húmero
  const humY = norm3(sub3(elbowOrigin, shoulderOrigin));
  const humXRaw = cross3(humY, forearmZ);
  const humX = Math.hypot(humXRaw[0], humXRaw[1], humXRaw[2]) > 1e-4 ? norm3(humXRaw) : norm3(forearmX);
  const humZ = norm3(cross3(humX, humY));
  const shoulderFrame = makeFrame(shoulderOrigin, humX, humY, humZ);

  return {
    frames: {
      shoulder: shoulderFrame,
      elbow: elbowFrame,
      forearmDistal: forearmDistalAtWrist,
      wrist: wristFrame,
    },
    armBones: {
      humerus: { a: shoulderOrigin, b: elbowOrigin, radius: 1.50 },
      ulna: { a: ulnaProx, b: ulnaDist, radius: 0.70 },
      radius: { a: radiusProx, b: radiusDist, radius: 0.74 },
    },
    ikAngles: {
      elbowFlexDeg: +finalElbowFlexDeg.toFixed(1),
    },
    wristKinematics,
    torsoShiftCm: +torsoShiftCm.toFixed(2),
  };
}

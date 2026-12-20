/**
 * Suavizado del Movimiento (Inercia) en SE(3) (`objetos/transductor/suavizado.mjs`).
 *
 * Pieza F1-T07 · CERO dependencias de DOM, Canvas ni WebGL. 100% verificable en Node.
 *
 * Filtra los cambios de pose ({ origin, beamDir, markDir, planeNormal }) entre cuadros:
 *   - Posición (`origin`): filtro exponencial de primer orden independiente de FPS
 *     (α = 1 - exp(-dtMs / timeConstantMs)), monótono y sin sobrepaso/rebote.
 *   - Orientación (`beamDir`, `markDir`, `planeNormal`): interpolación esférica (SLERP)
 *     de arco más corto en SO(3) mediante cuaternión unitario (método de Shepperd) y
 *     re-ortonormalización limpia para preservar exactamente la base derecha.
 */

import {
  clamp,
  dot3,
  add3,
  sub3,
  scale3,
  cross3,
  norm3,
} from "../../superficies-base/surface-contract.mjs?v=20261220q";

export const DEFAULT_SMOOTHING_CONFIG = Object.freeze({
  timeConstantMs: 65, // T95 ≈ 65 * ln(20) ≈ 194.7 ms <= 300 ms
  enabled: true,
  settlePosEpsCm: 1e-4,
  settleAngleEpsRad: 1e-4,
});

function clonePose(pose) {
  return {
    origin: [pose.origin[0], pose.origin[1], pose.origin[2]],
    beamDir: [pose.beamDir[0], pose.beamDir[1], pose.beamDir[2]],
    markDir: [pose.markDir[0], pose.markDir[1], pose.markDir[2]],
    planeNormal: [pose.planeNormal[0], pose.planeNormal[1], pose.planeNormal[2]],
  };
}

/** Convierte una base ortonormal derecha { beamDir, markDir, planeNormal } a cuaternión unitario [w, x, y, z]. */
function basisToQuat(pose) {
  const b = norm3(pose.beamDir);
  const mRaw = sub3(pose.markDir, scale3(b, dot3(pose.markDir, b)));
  const m = norm3(mRaw);
  const n = norm3(cross3(b, m));

  // Matriz R = [b, m, n] por columnas
  const m00 = b[0], m01 = m[0], m02 = n[0];
  const m10 = b[1], m11 = m[1], m12 = n[1];
  const m20 = b[2], m21 = m[2], m22 = n[2];
  const trace = m00 + m11 + m22;

  let w, x, y, z;
  if (trace > 0) {
    const s = Math.sqrt(trace + 1.0) * 2;
    w = 0.25 * s;
    x = (m21 - m12) / s;
    y = (m02 - m20) / s;
    z = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1.0 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1.0 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = Math.sqrt(1.0 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }

  const len = Math.hypot(w, x, y, z) || 1;
  return [w / len, x / len, y / len, z / len];
}

/** Convierte un cuaternión unitario [w, x, y, z] a base ortonormal derecha { beamDir, markDir, planeNormal }. */
function quatToBasis(q) {
  const len = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  const w = q[0] / len;
  const x = q[1] / len;
  const y = q[2] / len;
  const z = q[3] / len;

  const bRaw = [
    1 - 2 * (y * y + z * z),
    2 * (x * y + w * z),
    2 * (x * z - w * y),
  ];
  const mRaw = [
    2 * (x * y - w * z),
    1 - 2 * (x * x + z * z),
    2 * (y * z + w * x),
  ];

  const beamDir = norm3(bRaw);
  const markDir = norm3(sub3(mRaw, scale3(beamDir, dot3(mRaw, beamDir))));
  const planeNormal = norm3(cross3(beamDir, markDir));
  return { beamDir, markDir, planeNormal };
}

/** SLERP de arco más corto entre dos cuaterniones unitarios. */
function slerpQuat(q1, q2, t) {
  let dot = q1[0] * q2[0] + q1[1] * q2[1] + q1[2] * q2[2] + q1[3] * q2[3];
  let b0 = q2[0], b1 = q2[1], b2 = q2[2], b3 = q2[3];
  if (dot < 0) {
    dot = -dot;
    b0 = -b0;
    b1 = -b1;
    b2 = -b2;
    b3 = -b3;
  }
  dot = clamp(dot, -1, 1);

  if (dot > 0.999995) {
    const w = q1[0] + (b0 - q1[0]) * t;
    const x = q1[1] + (b1 - q1[1]) * t;
    const y = q1[2] + (b2 - q1[2]) * t;
    const z = q1[3] + (b3 - q1[3]) * t;
    const len = Math.hypot(w, x, y, z) || 1;
    return [w / len, x / len, y / len, z / len];
  }

  const theta = Math.acos(dot);
  const sinTheta = Math.sin(theta);
  const w1 = Math.sin((1 - t) * theta) / sinTheta;
  const w2 = Math.sin(t * theta) / sinTheta;
  return [
    q1[0] * w1 + b0 * w2,
    q1[1] * w1 + b1 * w2,
    q1[2] * w1 + b2 * w2,
    q1[3] * w1 + b3 * w2,
  ];
}

function poseDelta(poseA, poseB) {
  const d = sub3(poseB.origin, poseA.origin);
  const posDistCm = Math.hypot(d[0], d[1], d[2]);
  const qa = basisToQuat(poseA);
  const qb = basisToQuat(poseB);
  const qDot = clamp(Math.abs(qa[0] * qb[0] + qa[1] * qb[1] + qa[2] * qb[2] + qa[3] * qb[3]), 0, 1);
  const rotAngleRad = 2 * Math.acos(qDot);
  return { posDistCm, rotAngleRad };
}

/**
 * Interpola una pose SE(3) entre `fromPose` y `toPose` para `alpha` ∈ [0, 1].
 * La posición se interpola linealmente y la orientación mediante SLERP en SO(3),
 * preservando la ortonormalidad exacta de la base derecha.
 */
export function interpolatePose(fromPose, toPose, alpha) {
  const t = clamp(alpha, 0, 1);
  if (t <= 0) return clonePose(fromPose);
  if (t >= 1) return clonePose(toPose);

  const origin = add3(fromPose.origin, scale3(sub3(toPose.origin, fromPose.origin), t));
  const q = slerpQuat(basisToQuat(fromPose), basisToQuat(toPose), t);
  const basis = quatToBasis(q);
  return { origin, ...basis };
}

/**
 * Crea un suavizador de pose con estado (filtro exponencial de primer orden + SLERP en SO(3)).
 * @param {object} [options]
 * @param {number} [options.timeConstantMs=65] - Constante de tiempo τ en ms (T95 ≈ 3·τ)
 * @param {boolean} [options.enabled=true]
 * @param {number} [options.settlePosEpsCm=1e-4]
 * @param {number} [options.settleAngleEpsRad=1e-4]
 */
export function createPoseSmoother(options = {}) {
  const timeConstantMs = Math.max(1e-3, options.timeConstantMs ?? DEFAULT_SMOOTHING_CONFIG.timeConstantMs);
  const settlePosEpsCm = options.settlePosEpsCm ?? DEFAULT_SMOOTHING_CONFIG.settlePosEpsCm;
  const settleAngleEpsRad = options.settleAngleEpsRad ?? DEFAULT_SMOOTHING_CONFIG.settleAngleEpsRad;
  let enabled = options.enabled ?? DEFAULT_SMOOTHING_CONFIG.enabled;
  let currentPose = null;

  function isSettled(targetPose) {
    if (!currentPose || !targetPose) return true;
    const { posDistCm, rotAngleRad } = poseDelta(currentPose, targetPose);
    return posDistCm <= settlePosEpsCm && rotAngleRad <= settleAngleEpsRad;
  }

  function update(targetPose, dtMs = 0) {
    if (!enabled) {
      currentPose = clonePose(targetPose);
      return clonePose(currentPose);
    }
    if (!currentPose) {
      currentPose = clonePose(targetPose);
      return clonePose(currentPose);
    }
    if (isSettled(targetPose)) {
      currentPose = clonePose(targetPose);
      return clonePose(currentPose);
    }
    const safeDt = Math.max(0, Number.isFinite(dtMs) ? dtMs : 0);
    if (safeDt === 0) {
      return clonePose(currentPose);
    }
    const alpha = 1 - Math.exp(-safeDt / timeConstantMs);
    const next = interpolatePose(currentPose, targetPose, alpha);
    currentPose = next;
    if (isSettled(targetPose)) {
      currentPose = clonePose(targetPose);
    }
    return clonePose(currentPose);
  }

  function reset(initialPose = null) {
    currentPose = initialPose ? clonePose(initialPose) : null;
  }

  function setEnabled(nextEnabled) {
    enabled = Boolean(nextEnabled);
  }

  function isEnabled() {
    return enabled;
  }

  function getCurrentPose() {
    return currentPose ? clonePose(currentPose) : null;
  }

  return {
    update,
    reset,
    setEnabled,
    isEnabled,
    getCurrentPose,
    isSettled,
  };
}

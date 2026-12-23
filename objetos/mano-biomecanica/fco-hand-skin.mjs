/**
 * Motor de deformación (skinning) biomecánico para la malla 3D de mano de FCO LAB
 * (`objetos/mano-biomecanica/fco-hand-skin.mjs` — M-PRO-5, puro, sin DOM ni Three.js).
 *
 * Fuente de la malla:
 *   Hand Model Base Mesh — 3Dimentional (https://sketchfab.com/insectscorch) · CC BY 4.0
 *   Adaptada en FCO LAB 1.15 (`hand.bin`, 29,489 vértices, 58,880 triángulos, coords en mm).
 *   Regiones, pivotes y pesos del pulgar adaptados de FCO LAB (`pulgar.mjs` y `viewer.js`).
 */

import {
  probeHousingSignedDistance,
  projectPointToProbeSurface,
  worldToProbeLocal,
  probeLocalToWorld,
} from "./agarre-transductor-ik.mjs?v=20261223ec22";

const DEG2RAD = Math.PI / 180;

const smoothstep = (x, a, b) => {
  if (x <= a) return 0;
  if (x >= b) return 1;
  const t = (x - a) / (b - a);
  return t * t * (3 - 2 * t);
};

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// Pivotes exactos de FCO LAB (mm) en espacio local de reposo (mano izquierda)
export const FCO_THUMB_CENTERS = [
  [-32.0, -10.0, 22.0], // CMC (pivote de skinning FCO LAB)
  [-36.5, 5.7, 24.6],   // MCP (pivote de skinning FCO LAB)
  [-38.6, 18.4, 26.7],  // IP
  [-41.5, 32.0, 28.8],  // TIP
];

// M-PRO-21: puntos anatómicos reales del esqueleto interno del pulgar dentro de fco-hand.bin
// (el 1.er metacarpiano nace junto al Trapecio [-16.2, -45.5, -2.5] mm -> brecha 0.57 cm en vez de 5.01 cm)
export const FCO_THUMB_CMC_BASE_MM = Object.freeze([-14.8, -44.8, 2.2]);
export const FCO_THUMB_MCP_REST_MM = Object.freeze([-31.8, -3.5, 21.5]);

const FCO_THUMB_AXES_RAW = [
  [0.47, 0.0, -0.88],
  [0.30, 0.0, -0.95],
  [0.26, 0.0, -0.97],
];

const FCO_THUMB_AXES = FCO_THUMB_AXES_RAW.map(([x, y, z]) => {
  const len = Math.hypot(x, y, z);
  return [x / len, y / len, z / len];
});

export const FCO_FINGER_JOINTS = {
  1: [[-22, 17, -11], [-22, 46, -12], [-22, 68, -4], [-22, 85, 2]], // Índice
  2: [[-4, 18, -16], [-4, 51, -16], [-4, 76, -9], [-4, 98, 2]],     // Medio
  3: [[14, 17, -13], [14, 49, -13], [14, 73, -8], [14, 93, 3]],     // Anular
  4: [[31, 12, -10], [31, 34, -11], [31, 50, -8], [31, 64, -3]],    // Meñique
};

// M-PRO-31: pre-flexión relativa intrínseca de reposo en fco-hand.bin (grados)
// Compensada en modo aislado (!probePose) para que PIP=0°/DIP=0° sea extensión recta real
// y PIP=105°/DIP=80° no sobre-pliegue las falanges media y distal.
export const FCO_REST_PREFLEX_PIP_DEG = Object.freeze([0, 22.0, 15.6, 11.8, 13.2]);
export const FCO_REST_PREFLEX_DIP_DEG = Object.freeze([0, 0.0, 11.0, 17.0, 9.0]);

// Alineación de la base de la muñeca y plano medio palmar de FCO LAB al esqueleto (mm)
// En ry <= -72 mm (puño de muñeca), el centro geométrico real de fco-hand.bin está en (+6.4, +3.2) mm.
// Interpolar suavemente hacia (-3.0, -14.5) mm en ry >= -18 mm deja el antebrazo concéntrico con radio/cúbito
// sin alterar los pivotes ni el agarre de palma y dedos.
const X_CENTER_MM = -3.0;
const Y_WRIST_MM = -61.5;
const Z_CENTER_MM = -14.5;
const CUFF_CENTER_X_MM = 6.4;
const CUFF_CENTER_Z_MM = 3.2;

function fcoCenterX(ry) {
  const t = smoothstep(ry, -72.0, -18.0);
  return CUFF_CENTER_X_MM + (X_CENTER_MM - CUFF_CENTER_X_MM) * t;
}

function fcoCenterZ(ry) {
  const t = smoothstep(ry, -72.0, -18.0);
  return CUFF_CENTER_Z_MM + (Z_CENTER_MM - CUFF_CENTER_Z_MM) * t;
}

/** Segmentación regional exacta de FCO LAB (`viewer.js`). */
export function fcoRegion(x, y, z) {
  if (z > 4 && x < -16 && y > -13 && (x < -26 || z > 17)) return 0; // Pulgar
  if (y < -47) return 6; // Muñeca
  if (y > 13 && z < 14) {
    const id = x < -13.5 ? 1 : x < 5 ? 2 : x < 23.1 ? 3 : 4;
    if (y > (id === 4 ? 13 : 19)) return id;
  }
  return 5; // Palma
}

/**
 * Parsea el archivo binario `fco-hand.bin` (cabecera JSON 1024 B + Float32 XYZ + Uint16 índices).
 * @param {ArrayBuffer|Uint8Array} input
 */
export function parseFcoHandBinary(input) {
  const bytes = input instanceof Uint8Array
    ? input
    : new Uint8Array(input);
  if (bytes.byteLength < 1024) {
    throw new Error("fco-hand.bin inválido: menor a 1024 bytes");
  }
  const decoder = new TextDecoder("utf-8");
  const headerText = decoder.decode(bytes.subarray(0, 1024)).replace(/\0+$/g, "").trim();
  const header = JSON.parse(headerText);
  const points = header.points | 0;
  const faces = header.faces | 0;
  const posByteLen = points * 3 * 4;
  const idxByteLen = faces * 3 * 2;
  if (bytes.byteLength < 1024 + posByteLen + idxByteLen) {
    throw new Error("fco-hand.bin truncado");
  }

  // Copiar a buffers alineados (seguro en Node Buffer con byteOffset arbitrario)
  const restPositions = new Float32Array(points * 3);
  const posView = new DataView(bytes.buffer, bytes.byteOffset + 1024, posByteLen);
  for (let i = 0; i < points * 3; i++) {
    restPositions[i] = posView.getFloat32(i * 4, true);
  }

  const indicesLeft = new Uint32Array(faces * 3);
  const indicesRight = new Uint32Array(faces * 3);
  const idxView = new DataView(bytes.buffer, bytes.byteOffset + 1024 + posByteLen, idxByteLen);
  for (let f = 0; f < faces; f++) {
    const f3 = f * 3;
    const a = idxView.getUint16(f3 * 2, true);
    const b = idxView.getUint16((f3 + 1) * 2, true);
    const c = idxView.getUint16((f3 + 2) * 2, true);
    indicesLeft[f3] = a;
    indicesLeft[f3 + 1] = b;
    indicesLeft[f3 + 2] = c;
    // Mano derecha refleja X -> -X, por lo que se invierte el winding para mantener volumen positivo y normales externas
    indicesRight[f3] = a;
    indicesRight[f3 + 1] = c;
    indicesRight[f3 + 2] = b;
  }

  const regions = new Uint8Array(points);
  const wBase = new Float32Array(points);
  const wJ0 = new Float32Array(points);
  const wJ1 = new Float32Array(points);
  const wJ2 = new Float32Array(points);

  // M-PRO-28: normales de reposo + máscaras regionales precalculadas (0 asignaciones por frame)
  const restNormals = new Float32Array(points * 3);
  for (let i = 0; i < indicesLeft.length; i += 3) {
    const a = indicesLeft[i] * 3;
    const b = indicesLeft[i + 1] * 3;
    const c = indicesLeft[i + 2] * 3;
    const e1x = restPositions[b] - restPositions[a];
    const e1y = restPositions[b + 1] - restPositions[a + 1];
    const e1z = restPositions[b + 2] - restPositions[a + 2];
    const e2x = restPositions[c] - restPositions[a];
    const e2y = restPositions[c + 1] - restPositions[a + 1];
    const e2z = restPositions[c + 2] - restPositions[a + 2];
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    restNormals[a] += nx; restNormals[a + 1] += ny; restNormals[a + 2] += nz;
    restNormals[b] += nx; restNormals[b + 1] += ny; restNormals[b + 2] += nz;
    restNormals[c] += nx; restNormals[c + 1] += ny; restNormals[c + 2] += nz;
  }
  for (let i = 0; i < points * 3; i += 3) {
    const len = Math.hypot(restNormals[i], restNormals[i + 1], restNormals[i + 2]);
    if (len > 1e-8) {
      const inv = 1 / len;
      restNormals[i] *= inv;
      restNormals[i + 1] *= inv;
      restNormals[i + 2] *= inv;
    } else {
      restNormals[i] = 0;
      restNormals[i + 1] = 0;
      restNormals[i + 2] = -1;
    }
  }
  // Verificar orientación externa usando volumen signado en reposo
  if (computeSignedVolume(restPositions, indicesLeft) < 0) {
    for (let i = 0; i < restNormals.length; i++) restNormals[i] = -restNormals[i];
  }

  const wDorsum = new Float32Array(points);
  const wThenar = new Float32Array(points);
  const wHypo = new Float32Array(points);
  const wKnuckle = new Float32Array(points);
  const wWrist = new Float32Array(points);
  const wTendonRay = new Float32Array(points);
  const rayXs = [-22, -4, 14, 31];

  for (let i = 0; i < points; i++) {
    const i3 = i * 3;
    const x = restPositions[i3];
    const y = restPositions[i3 + 1];
    const z = restPositions[i3 + 2];
    const r = fcoRegion(x, y, z);
    regions[i] = r;

    if (r === 0) {
      // Pesos exactos de pulgar.mjs
      const mask = smoothstep(-x, 16, 28) * smoothstep(z, 4, 17);
      wBase[i] = mask;
      wJ0[i] = smoothstep(y, -13, 5) * mask;
      wJ1[i] = smoothstep(y, -2, 13.4) * mask;
      wJ2[i] = smoothstep(y, 12, 24.8) * mask;
    } else if (r >= 1 && r <= 4) {
      const joints = FCO_FINGER_JOINTS[r];
      // Transición suave sin grieta desde el corte exacto de fcoRegion (y=13 meñique, y=19 dedos 1..3)
      const cutY = r === 4 ? 13 : 19;
      wBase[i] = smoothstep(y, cutY, cutY + 7);
      wJ0[i] = 1.0;
      wJ1[i] = smoothstep(y, joints[1][1] - 4, joints[1][1] + 4);
      wJ2[i] = smoothstep(y, joints[2][1] - 4, joints[2][1] + 4);
    }

    // Máscaras suaves de acoplamiento piel procedural ↔ anatomía interna (M-PRO-28)
    if (r === 5) {
      const dBandY = smoothstep(y, -56, -34) * (1 - smoothstep(y, 12, 26));
      const dBack = smoothstep(-z, 4, 16);
      wDorsum[i] = dBandY * dBack;
      // 4 crestas finas sobre los tendones extensores dorsales
      if (z < -10 && y > -46 && y < 18) {
        let best = 0;
        for (let k = 0; k < 4; k++) {
          const dx = x - rayXs[k];
          const g = Math.exp(-(dx * dx) / (2 * 4.2 * 4.2));
          if (g > best) best = g;
        }
        wTendonRay[i] = best * dBandY * smoothstep(-z, 10, 18);
      }
      wHypo[i] = smoothstep(x, 8, 26) * smoothstep(y, -56, -40) * (1 - smoothstep(y, 4, 20));
    }
    if ((r === 5 || r === 0) && x < -2 && y < 16 && y > -56) {
      wThenar[i] = smoothstep(-x, 2, 22) * smoothstep(y, -56, -40) * (1 - smoothstep(y, 2, 18));
    } else if (r === 5 && x < -10 && y > -52 && y < 6) {
      wThenar[i] = Math.max(wThenar[i], smoothstep(-x, 10, 24) * smoothstep(y, -52, -38) * (1 - smoothstep(y, -2, 8)));
    }
    if (r >= 1 && r <= 4 && z < -5) {
      const joints = FCO_FINGER_JOINTS[r];
      const d0 = y - joints[0][1];
      const d1 = y - joints[1][1];
      const g0 = Math.exp(-(d0 * d0) / (2 * 9.0 * 9.0));
      const g1 = Math.exp(-(d1 * d1) / (2 * 7.0 * 7.0));
      wKnuckle[i] = Math.min(1, g0 + g1 * 0.72) * smoothstep(-z, 5, 13);
    }
    if (y > -72 && y < -26) {
      const wY = smoothstep(y, -70, -56) * (1 - smoothstep(y, -40, -28));
      const radialBias = smoothstep(-x, -8, 14);
      const dorsalBias = smoothstep(-z, -4, 10);
      wWrist[i] = wY * clamp(0.45 + 0.55 * Math.max(radialBias, dorsalBias), 0, 1);
    }
  }

  // EC-13: Precomputar parches 1:1 de los 5 lechos ungueales esculpidos reales de fco-hand.bin (D1–D5)
  const nailPatches = [];
  const nailHalfW = [5.6, 4.4, 4.7, 4.4, 3.6];
  for (let r = 0; r < 5; r++) {
    const dip = r === 0 ? FCO_THUMB_CENTERS[2] : FCO_FINGER_JOINTS[r][2];
    const tip = r === 0 ? FCO_THUMB_CENTERS[3] : FCO_FINGER_JOINTS[r][3];
    const dx0 = tip[0] - dip[0], dy0 = tip[1] - dip[1], dz0 = tip[2] - dip[2];
    const len = Math.hypot(dx0, dy0, dz0) || 1;
    const yAx = [dx0 / len, dy0 / len, dz0 / len];
    // Pulgar en fco-hand.bin tiene su lecho ungueal esculpido a 150° ([-0.866, 0, +0.500]); dedos 1..4 hacia -Z
    const rawD = r === 0 ? [-0.866, 0, 0.5] : [0, 0, -1];
    const dDot = rawD[0] * yAx[0] + rawD[1] * yAx[1] + rawD[2] * yAx[2];
    const zx = rawD[0] - yAx[0] * dDot, zy = rawD[1] - yAx[1] * dDot, zz = rawD[2] - yAx[2] * dDot;
    const zLen = Math.hypot(zx, zy, zz) || 1;
    const zAx = [zx / zLen, zy / zLen, zz / zLen];
    const xx = yAx[1] * zAx[2] - yAx[2] * zAx[1];
    const xy = yAx[2] * zAx[0] - yAx[0] * zAx[2];
    const xz = yAx[0] * zAx[1] - yAx[1] * zAx[0];
    const xLen = Math.hypot(xx, xy, xz) || 1;
    const xAx = [xx / xLen, xy / xLen, xz / xLen];

    const mask = new Uint8Array(points);
    for (let i = 0; i < points; i++) {
      if (regions[i] !== r) continue;
      const dpx = restPositions[i * 3] - dip[0];
      const dpy = restPositions[i * 3 + 1] - dip[1];
      const dpz = restPositions[i * 3 + 2] - dip[2];
      const t = (dpx * yAx[0] + dpy * yAx[1] + dpz * yAx[2]) / len;
      if (t < 0.18 || t > 1.02) continue;
      const lat = dpx * xAx[0] + dpy * xAx[1] + dpz * xAx[2];
      const nd = restNormals[i * 3] * zAx[0] + restNormals[i * 3 + 1] * zAx[1] + restNormals[i * 3 + 2] * zAx[2];
      if (nd < 0.58) continue;
      const u = (t - 0.60) / 0.40;
      const v = lat / nailHalfW[r];
      if (u * u + v * v <= 1.0) mask[i] = 1;
    }

    const remap = new Int32Array(points).fill(-1);
    const vertList = [];
    const triL = [];
    const triR = [];
    for (let i = 0; i < indicesLeft.length; i += 3) {
      const a = indicesLeft[i], b = indicesLeft[i + 1], c = indicesLeft[i + 2];
      if (mask[a] && mask[b] && mask[c]) {
        if (remap[a] < 0) { remap[a] = vertList.length; vertList.push(a); }
        if (remap[b] < 0) { remap[b] = vertList.length; vertList.push(b); }
        if (remap[c] < 0) { remap[c] = vertList.length; vertList.push(c); }
        triL.push(remap[a], remap[b], remap[c]);
        // Mano derecha invierte winding (misma convención que indicesRight)
        triR.push(remap[a], remap[c], remap[b]);
      }
    }
    nailPatches.push({
      vertIds: new Uint32Array(vertList),
      indicesLeft: new Uint32Array(triL),
      indicesRight: new Uint32Array(triR),
    });
  }

  return {
    header,
    points,
    faces,
    restPositions,
    restNormals,
    indicesLeft,
    indicesRight,
    regions,
    wBase,
    wJ0,
    wJ1,
    wJ2,
    wDorsum,
    wThenar,
    wHypo,
    wKnuckle,
    wWrist,
    wTendonRay,
    nailPatches,
  };
}

/** Volumen signado (mm³ o cm³ según entrada) para verificar orientación/winding externo (> 0). */
export function computeSignedVolume(positions, indices) {
  let vol = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    const ax = positions[a];
    const ay = positions[a + 1];
    const az = positions[a + 2];
    const bx = positions[b];
    const by = positions[b + 1];
    const bz = positions[b + 2];
    const cx = positions[c];
    const cy = positions[c + 1];
    const cz = positions[c + 2];
    vol +=
      ax * (by * cz - bz * cy) +
      ay * (bz * cx - bx * cz) +
      az * (bx * cy - by * cx);
  }
  return vol / 6;
}

// Rotación de Rodrigues en sitio (devuelve los 3 componentes vía variables externas para 0 asignaciones)
let _rx = 0;
let _ry = 0;
let _rz = 0;
function rotAroundPivot(px, py, pz, cx, cy, cz, ax, ay, az, sinA, cosA) {
  const vx = px - cx;
  const vy = py - cy;
  const vz = pz - cz;
  const kdot = (ax * vx + ay * vy + az * vz) * (1 - cosA);
  _rx = cx + vx * cosA + (ay * vz - az * vy) * sinA + ax * kdot;
  _ry = cy + vy * cosA + (az * vx - ax * vz) * sinA + ay * kdot;
  _rz = cz + vz * cosA + (ax * vy - ay * vx) * sinA + az * kdot;
}

function buildPoseSignature(angles, wf, ef, handedness, profileScale, probePose, probeType, surfaceField, procSig = "") {
  const r1 = (v) => Math.round(v * 10);
  const r3 = (v) => Math.round(v * 1000);
  const parts = [
    handedness,
    r3(profileScale),
    r3(wf.origin[0]), r3(wf.origin[1]), r3(wf.origin[2]),
    r3(wf.x[0]), r3(wf.x[1]), r3(wf.x[2]),
    r3(wf.y[0]), r3(wf.y[1]), r3(wf.y[2]),
    r3(wf.z[0]), r3(wf.z[1]), r3(wf.z[2]),
  ];
  if (ef) {
    parts.push(
      r3(ef.x[0]), r3(ef.x[1]), r3(ef.x[2]),
      r3(ef.y[0]), r3(ef.y[1]), r3(ef.y[2]),
      r3(ef.z[0]), r3(ef.z[1]), r3(ef.z[2])
    );
  }
  if (probePose && probeType) {
    parts.push(
      probeType,
      r3(probePose.origin[0]), r3(probePose.origin[1]), r3(probePose.origin[2]),
      r3(probePose.beamDir[0]), r3(probePose.beamDir[1]), r3(probePose.beamDir[2])
    );
  }
  if (surfaceField) {
    parts.push(surfaceField.id || "sf");
  }
  if (procSig) parts.push(procSig);
  for (let i = 0; i < angles.length; i++) parts.push(r1(angles[i]));
  return parts.join("|");
}

/**
 * Crea una instancia persistente de malla deformable compatible con `Viewport3D`.
 * @param {ReturnType<typeof parseFcoHandBinary>} parsed
 */
export function createFcoHandSkinInstance(parsed) {
  const {
    points, restPositions, restNormals, indicesLeft, indicesRight, regions,
    wBase, wJ0, wJ1, wJ2,
    wDorsum, wThenar, wHypo, wKnuckle, wWrist, wTendonRay,
  } = parsed;
  const positions = new Float32Array(points * 3);
  const normals = new Float32Array(points * 3);
  const dermisPositions = new Float32Array(points * 3);
  const hypoPositions = new Float32Array(points * 3);
  const mesh = {
    positions,
    normals,
    indices: indicesRight,
    bounds: {
      min: [0, 0, 0],
      max: [0, 0, 0],
      center: [0, 0, 0],
      radius: 10,
    },
    _gpuVersion: 0,
    _normalsDirty: true,
    ephemeral: false,
    dermisMesh: null,
    hypodermisMesh: null,
  };
  const dermisMesh = {
    positions: dermisPositions,
    normals,
    indices: indicesRight,
    bounds: {
      min: [0, 0, 0],
      max: [0, 0, 0],
      center: [0, 0, 0],
      radius: 10,
    },
    _gpuVersion: 0,
    _normalsDirty: false,
    ephemeral: false,
  };
  const hypodermisMesh = {
    positions: hypoPositions,
    normals,
    indices: indicesRight,
    bounds: {
      min: [0, 0, 0],
      max: [0, 0, 0],
      center: [0, 0, 0],
      radius: 10,
    },
    _gpuVersion: 0,
    _normalsDirty: false,
    ephemeral: false,
  };

  let lastSig = "";
  let lastSubLayersBuilt = false;
  let hasValidNormals = false;
  let normalsDeferred = false;

  const recomputeSmoothNormals = (triIndices) => {
    normals.fill(0);
    for (let i = 0; i < triIndices.length; i += 3) {
      const a = triIndices[i] * 3;
      const b = triIndices[i + 1] * 3;
      const c = triIndices[i + 2] * 3;
      const e1x = positions[b] - positions[a];
      const e1y = positions[b + 1] - positions[a + 1];
      const e1z = positions[b + 2] - positions[a + 2];
      const e2x = positions[c] - positions[a];
      const e2y = positions[c + 1] - positions[a + 1];
      const e2z = positions[c + 2] - positions[a + 2];
      const nx = e1y * e2z - e1z * e2y;
      const ny = e1z * e2x - e1x * e2z;
      const nz = e1x * e2y - e1y * e2x;
      normals[a] += nx; normals[a + 1] += ny; normals[a + 2] += nz;
      normals[b] += nx; normals[b + 1] += ny; normals[b + 2] += nz;
      normals[c] += nx; normals[c + 1] += ny; normals[c + 2] += nz;
    }
    for (let i = 0; i < points * 3; i += 3) {
      const nx = normals[i];
      const ny = normals[i + 1];
      const nz = normals[i + 2];
      const len = Math.hypot(nx, ny, nz);
      if (len > 1e-8) {
        const inv = 1 / len;
        normals[i] = nx * inv;
        normals[i + 1] = ny * inv;
        normals[i + 2] = nz * inv;
      } else {
        normals[i] = 0;
        normals[i + 1] = 1;
        normals[i + 2] = 0;
      }
    }
    hasValidNormals = true;
    normalsDeferred = false;
  };

  // Índices precalculados del borde proximal del puño (ry < -70 mm) para 0 asignaciones por cuadro
  const cuffIdxArr = [];
  for (let i = 0; i < points; i++) {
    if (restPositions[i * 3 + 1] < -70.0) cuffIdxArr.push(i);
  }
  const cuffIndices = new Uint32Array(cuffIdxArr);

  // Scratch para ejes del pulgar rotados por abducción (0 asignaciones por vértice)
  const thAxX = new Float64Array(3);
  const thAxY = new Float64Array(3);
  const thAxZ = new Float64Array(3);
  // M-PRO-24: distancias SDF cacheadas por vértice para omitir re-proyecciones en dermis/hipodermis
  const epiProbeSd = new Float32Array(points);
  const epiSkinSd = new Float32Array(points);
  const locTmp = [0, 0, 0];

  function updatePose(handResult, opts = {}) {
    const wf = handResult.frames?.wrist;
    if (!wf) throw new Error("handResult.frames.wrist requerido");
    const ef = handResult.frames?.forearmDistal || handResult.frames?.elbow || wf;
    const handedness = (opts.handedness || handResult.handedness || "right") === "left" ? "left" : "right";
    const isRight = handedness === "right";
    const probePose = opts.probePose || null;
    const probeType = opts.probeType || handResult.probeType || null;
    const surfaceField = opts.surfaceField || null;

    // Escala proporcional según longitud del metacarpiano medio del perfil de operador
    let profileScale = opts.profileScale;
    if (profileScale === undefined || !Number.isFinite(profileScale)) {
      const mBones = handResult.fingers?.middle?.bones;
      if (mBones && mBones[0]) {
        const a = mBones[0].a;
        const b = mBones[0].b;
        const mcLen = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        profileScale = clamp(mcLen / 6.5, 0.82, 1.22);
      } else {
        profileScale = 1.0;
      }
    }

    const fT = handResult.fingers?.thumb?.angles || {};
    const fI = handResult.fingers?.index?.angles || {};
    const fM = handResult.fingers?.middle?.angles || {};
    const fR = handResult.fingers?.ring?.angles || {};
    const fP = handResult.fingers?.pinky?.angles || {};

    // Conservadores en agarre de sonda; rango anatómico completo (M-PRO-31) en modo aislado
    const isIsolated = !probePose && handResult.mode !== "coupled_transducer";
    const tCmcFlex = clamp(fT.cmcFlex ?? 0, -15, 50);
    const tCmcAbd = clamp(fT.cmcAbd ?? 20, 0, 60);
    const tMcpFlex = clamp(fT.mcpFlex ?? 0, -10, 55);
    const tIpFlex = clamp(fT.ipFlex ?? 0, -10, isIsolated ? 80 : 75);
    const tSpreadZ = clamp((tCmcAbd - 20) * 0.45, -12, 22);
    const tPalmAbdX = clamp((tCmcAbd - 20) * 0.55, -14, 24);

    const maxMcp = isIsolated ? 95 : 85;
    const maxPip = isIsolated ? 105 : 100;
    const maxDip = isIsolated ? 80 : 78;
    const fingerAngles = [
      [0, 0, 0, 0],
      [clamp(fI.mcpFlex ?? 0, -22, maxMcp), clamp(fI.mcpAbd ?? 0, -18, 18), clamp(fI.pipFlex ?? 0, 0, maxPip), clamp(fI.dipFlex ?? 0, 0, maxDip)],
      [clamp(fM.mcpFlex ?? 0, -22, maxMcp), clamp(fM.mcpAbd ?? 0, -18, 18), clamp(fM.pipFlex ?? 0, 0, maxPip), clamp(fM.dipFlex ?? 0, 0, maxDip)],
      [clamp(fR.mcpFlex ?? 0, -22, maxMcp), clamp(fR.mcpAbd ?? 0, -18, 18), clamp(fR.pipFlex ?? 0, 0, maxPip), clamp(fR.dipFlex ?? 0, 0, maxDip)],
      [clamp(fP.mcpFlex ?? 0, -22, maxMcp), clamp(fP.mcpAbd ?? 0, -18, 18), clamp(fP.pipFlex ?? 0, 0, maxPip), clamp(fP.dipFlex ?? 0, 0, maxDip)],
    ];

    const includeSubLayers = Boolean(opts.includeSubLayers);
    const proc = opts.procedural || null;
    const baseDermCm = proc ? proc.dermisThickCm : 0.085;
    const baseHypoCm = proc ? proc.hypodermisThickCm : 0.175;
    const padSquishAmt = proc ? proc.padSquishAmt || 0 : 0;
    const sc = proc?.skinCoupling || null;
    const baseOffMm = sc ? sc.baseOffsetMm : 0;
    const dorsumLiftMm = sc ? sc.dorsumLiftMm : 1.25;
    const thenarLiftMm = sc ? sc.thenarLiftMm : 0.65;
    const hypoLiftMm = sc ? sc.hypothenarLiftMm : 0.55;
    const knuckleLiftMm = sc ? sc.knuckleLiftMm : 0.75;
    const wristLiftMm = sc ? sc.wristLiftMm : 1.00;
    const tendonRidgeMm = sc ? sc.tendonRidgeMm : 0.25;
    const procSig = proc
      ? `${Math.round(baseDermCm * 1000)}_${Math.round(baseHypoCm * 1000)}_${Math.round(padSquishAmt * 100)}_${Math.round(baseOffMm * 100)}_${Math.round(dorsumLiftMm * 100)}_${Math.round(thenarLiftMm * 100)}_${Math.round(hypoLiftMm * 100)}_${Math.round(knuckleLiftMm * 100)}_${Math.round(wristLiftMm * 100)}_${Math.round(tendonRidgeMm * 100)}`
      : "";
    const sig = buildPoseSignature(
      [
        tCmcFlex, tCmcAbd, tMcpFlex, tIpFlex,
        ...fingerAngles[1], ...fingerAngles[2], ...fingerAngles[3], ...fingerAngles[4],
      ],
      wf,
      ef,
      handedness,
      profileScale,
      probePose,
      probeType,
      surfaceField,
      procSig
    );
    const skipNormals = Boolean(opts.skipNormals) && hasValidNormals;
    if (sig === lastSig && (!includeSubLayers || lastSubLayersBuilt) && (!normalsDeferred || skipNormals)) {
      if (includeSubLayers) {
        mesh.dermisMesh = dermisMesh;
        mesh.hypodermisMesh = hypodermisMesh;
      }
      return mesh;
    }
    const poseChanged = sig !== lastSig;
    lastSig = sig;
    if (!poseChanged && normalsDeferred && !skipNormals) {
      recomputeSmoothNormals(isRight ? indicesRight : indicesLeft);
      mesh._normalsDirty = true;
      mesh._gpuVersion = (mesh._gpuVersion || 0) + 1;
    }

    // Si la pose cambió, actualizamos epidermis y normales; si solo pidieron subcapas, reutilizamos positions/normals
    if (poseChanged) {
      lastSubLayersBuilt = false;
      // Ejes locales del pulgar rotados alrededor de +Z por apertura tSpreadZ (pulgar.mjs)
    const tsRad = tSpreadZ * DEG2RAD;
    const cosTs = Math.cos(tsRad);
    const sinTs = Math.sin(tsRad);
    for (let j = 0; j < 3; j++) {
      const ax = FCO_THUMB_AXES[j];
      thAxX[j] = ax[0] * cosTs - ax[1] * sinTs;
      thAxY[j] = ax[0] * sinTs + ax[1] * cosTs;
      thAxZ[j] = ax[2];
    }

    const thFlexRad = [tCmcFlex * DEG2RAD, tMcpFlex * DEG2RAD, tIpFlex * DEG2RAD];
    const thPalmAbdRad = tPalmAbdX * DEG2RAD;
    const tC0 = FCO_THUMB_CENTERS[0];
    const tC1 = FCO_THUMB_CENTERS[1];
    const tC2 = FCO_THUMB_CENTERS[2];

    // Precomputar radianes de dedos 1..4 (en modo aislado compensamos la pre-flexión de reposo FCO)
    const fMcpFlexRad = [0, fingerAngles[1][0] * DEG2RAD, fingerAngles[2][0] * DEG2RAD, fingerAngles[3][0] * DEG2RAD, fingerAngles[4][0] * DEG2RAD];
    const fMcpAbdRad = [0, fingerAngles[1][1] * DEG2RAD, fingerAngles[2][1] * DEG2RAD, fingerAngles[3][1] * DEG2RAD, fingerAngles[4][1] * DEG2RAD];
    const fPipRad = [
      0,
      (fingerAngles[1][2] - (isIsolated ? FCO_REST_PREFLEX_PIP_DEG[1] : 0)) * DEG2RAD,
      (fingerAngles[2][2] - (isIsolated ? FCO_REST_PREFLEX_PIP_DEG[2] : 0)) * DEG2RAD,
      (fingerAngles[3][2] - (isIsolated ? FCO_REST_PREFLEX_PIP_DEG[3] : 0)) * DEG2RAD,
      (fingerAngles[4][2] - (isIsolated ? FCO_REST_PREFLEX_PIP_DEG[4] : 0)) * DEG2RAD,
    ];
    const fDipRad = [
      0,
      (fingerAngles[1][3] - (isIsolated ? FCO_REST_PREFLEX_DIP_DEG[1] : 0)) * DEG2RAD,
      (fingerAngles[2][3] - (isIsolated ? FCO_REST_PREFLEX_DIP_DEG[2] : 0)) * DEG2RAD,
      (fingerAngles[3][3] - (isIsolated ? FCO_REST_PREFLEX_DIP_DEG[3] : 0)) * DEG2RAD,
      (fingerAngles[4][3] - (isIsolated ? FCO_REST_PREFLEX_DIP_DEG[4] : 0)) * DEG2RAD,
    ];

    const s = 0.1 * profileScale;
    const xSign = isRight ? -1 : 1;
    const activeIndices = isRight ? indicesRight : indicesLeft;
    mesh.indices = activeIndices;

    const ox = wf.origin[0];
    const oy = wf.origin[1];
    const oz = wf.origin[2];
    const wxx = wf.x[0]; const wxy = wf.x[1]; const wxz = wf.x[2];
    const wyx = wf.y[0]; const wyy = wf.y[1]; const wyz = wf.y[2];
    const wzx = wf.z[0]; const wzy = wf.z[1]; const wzz = wf.z[2];

    const exx = ef.x[0]; const exy = ef.x[1]; const exz = ef.x[2];
    const eyx = ef.y[0]; const eyy = ef.y[1]; const eyz = ef.y[2];
    const ezx = ef.z[0]; const ezy = ef.z[1]; const ezz = ef.z[2];
    const useProbePush = Boolean(probePose && probeType);
    const useSkinPush = Boolean(surfaceField);
    const ptTmp = [0, 0, 0];
    // M-PRO-24: escalares del marco de la sonda pre-extraídos (0 asignaciones en bucle de 29,489 vértices)
    const pOx = useProbePush ? probePose.origin[0] : 0;
    const pOy = useProbePush ? probePose.origin[1] : 0;
    const pOz = useProbePush ? probePose.origin[2] : 0;
    const pmX = useProbePush ? probePose.markDir[0] : 0;
    const pmY = useProbePush ? probePose.markDir[1] : 0;
    const pmZ = useProbePush ? probePose.markDir[2] : 0;
    const pnX = useProbePush ? probePose.planeNormal[0] : 0;
    const pnY = useProbePush ? probePose.planeNormal[1] : 0;
    const pnZ = useProbePush ? probePose.planeNormal[2] : 0;
    const pbX = useProbePush ? probePose.beamDir[0] : 0;
    const pbY = useProbePush ? probePose.beamDir[1] : 0;
    const pbZ = useProbePush ? probePose.beamDir[2] : 0;

    let minX = Infinity; let minY = Infinity; let minZ = Infinity;
    let maxX = -Infinity; let maxY = -Infinity; let maxZ = -Infinity;
    let ringBestD = Infinity; let ringBestProj = null;
    let pinkyBestD = Infinity; let pinkyBestProj = null;

    for (let i = 0; i < points; i++) {
      const i3 = i * 3;
      const rx = restPositions[i3];
      const ry = restPositions[i3 + 1];
      const rz = restPositions[i3 + 2];
      // M-PRO-28: inflado/alineación procedural de la piel antes de la rotación articular (0 asignaciones)
      let px = rx;
      let py = ry;
      let pz = rz;
      if (restNormals) {
        const inflateMm = clamp(
          baseOffMm +
          (wDorsum ? wDorsum[i] * dorsumLiftMm : 0) +
          (wThenar ? wThenar[i] * thenarLiftMm : 0) +
          (wHypo ? wHypo[i] * hypoLiftMm : 0) +
          (wKnuckle ? wKnuckle[i] * knuckleLiftMm : 0) +
          (wWrist ? wWrist[i] * wristLiftMm : 0) +
          (wTendonRay ? wTendonRay[i] * tendonRidgeMm : 0),
          -1.4,
          4.4
        );
        if (Math.abs(inflateMm) > 1e-4) {
          px += restNormals[i3] * inflateMm;
          py += restNormals[i3 + 1] * inflateMm;
          pz += restNormals[i3 + 2] * inflateMm;
        }
      }
      const reg = regions[i];

      if (reg === 0) {
        const wb = wBase[i];
        if (wb > 0) {
          // 1. Flexión distal-a-proximal (IP → MCP → CMC)
          const a2 = thFlexRad[2] * wJ2[i];
          if (Math.abs(a2) > 1e-5) {
            rotAroundPivot(px, py, pz, tC2[0], tC2[1], tC2[2], thAxX[2], thAxY[2], thAxZ[2], Math.sin(a2), Math.cos(a2));
            px = _rx; py = _ry; pz = _rz;
          }
          const a1 = thFlexRad[1] * wJ1[i];
          if (Math.abs(a1) > 1e-5) {
            rotAroundPivot(px, py, pz, tC1[0], tC1[1], tC1[2], thAxX[1], thAxY[1], thAxZ[1], Math.sin(a1), Math.cos(a1));
            px = _rx; py = _ry; pz = _rz;
          }
          const a0 = thFlexRad[0] * wJ0[i];
          if (Math.abs(a0) > 1e-5) {
            rotAroundPivot(px, py, pz, tC0[0], tC0[1], tC0[2], thAxX[0], thAxY[0], thAxZ[0], Math.sin(a0), Math.cos(a0));
            px = _rx; py = _ry; pz = _rz;
          }
          // 2. Abducción palmar suave alrededor de +X en CMC
          const abdX = thPalmAbdRad * wJ0[i];
          if (Math.abs(abdX) > 1e-5) {
            rotAroundPivot(px, py, pz, tC0[0], tC0[1], tC0[2], 1, 0, 0, Math.sin(abdX), Math.cos(abdX));
            px = _rx; py = _ry; pz = _rz;
          }
          // 3. Apertura radial en Z en CMC
          const spZ = tsRad * wJ0[i];
          if (Math.abs(spZ) > 1e-5) {
            rotAroundPivot(px, py, pz, tC0[0], tC0[1], tC0[2], 0, 0, 1, Math.sin(spZ), Math.cos(spZ));
            px = _rx; py = _ry; pz = _rz;
          }
        }
      } else if (reg >= 1 && reg <= 4) {
        const wb = wBase[i];
        if (wb > 0) {
          const joints = FCO_FINGER_JOINTS[reg];
          const j0 = joints[0];
          const j1 = joints[1];
          const j2 = joints[2];

          // M-PRO-31: preservación procedural de volumen dorsal/palmar en IF media (PIP) e IF distal (DIP)
          if (isIsolated) {
            const pipPos = fPipRad[reg] > 0 ? fPipRad[reg] : 0;
            const dipPos = fDipRad[reg] > 0 ? fDipRad[reg] : 0;
            if (pipPos > 0.08) {
              const dy1 = ry - j1[1];
              if (dy1 > -7.0 && dy1 < 7.0) {
                const g1 = Math.exp(-(dy1 * dy1) / 18.0) * Math.sin(clamp(pipPos, 0, 1.85) * 0.5);
                if (rz < j1[2]) pz -= 1.25 * g1; // contorno dorsal condilar redondeado (cero pellizco)
                else pz -= 0.45 * g1;            // alivio suave de pliegue palmar
              }
            }
            if (dipPos > 0.08) {
              const dy2 = ry - j2[1];
              if (dy2 > -5.5 && dy2 < 5.5) {
                const g2 = Math.exp(-(dy2 * dy2) / 12.0) * Math.sin(clamp(dipPos, 0, 1.45) * 0.5);
                if (rz < j2[2]) pz -= 0.95 * g2;
                else pz -= 0.35 * g2;
              }
            }
          }

          // DIP (alrededor de +X palmar)
          const dAng = fDipRad[reg] * wJ2[i];
          if (Math.abs(dAng) > 1e-5) {
            const sa = Math.sin(dAng); const ca = Math.cos(dAng);
            const vy = py - j2[1]; const vz = pz - j2[2];
            py = j2[1] + vy * ca - vz * sa;
            pz = j2[2] + vy * sa + vz * ca;
          }
          // PIP (alrededor de +X palmar)
          const pAng = fPipRad[reg] * wJ1[i];
          if (Math.abs(pAng) > 1e-5) {
            const sa = Math.sin(pAng); const ca = Math.cos(pAng);
            const vy = py - j1[1]; const vz = pz - j1[2];
            py = j1[1] + vy * ca - vz * sa;
            pz = j1[2] + vy * sa + vz * ca;
          }
          // MCP flexión (alrededor de +X palmar) y abducción (alrededor de +Z: + = radial/-X, - = cubital/+X)
          // M-PRO-36: mezcla angular por wb (en vez de lerp lineal XYZ) para mantener volumen dorsal sin colapso ni desfase óseo
          const mAng = fMcpFlexRad[reg] * wb;
          if (Math.abs(mAng) > 1e-5) {
            const sa = Math.sin(mAng); const ca = Math.cos(mAng);
            const vy = py - j0[1]; const vz = pz - j0[2];
            py = j0[1] + vy * ca - vz * sa;
            pz = j0[2] + vy * sa + vz * ca;
          }
          const abd = fMcpAbdRad[reg] * wb;
          if (Math.abs(abd) > 1e-5) {
            const sa = Math.sin(abd); const ca = Math.cos(abd);
            const vx = px - j0[0]; const vy = py - j0[1];
            px = j0[0] + vx * ca - vy * sa;
            py = j0[1] + vx * sa + vy * ca;
          }
        }
      }

      // Conversión mm → cm y alineación suave (puño concéntrico con radio/cúbito -> plano palmar medio)
      const cxMm = fcoCenterX(ry);
      const czMm = fcoCenterZ(ry);
      const lx = xSign * (px - cxMm) * s;
      const ly = (py - Y_WRIST_MM) * s;
      const lz = (pz - czMm) * s;

      let wx = ox + wxx * lx + wyx * ly + wzx * lz;
      let wy = oy + wxy * lx + wyy * ly + wzy * lz;
      let wz = oz + wxz * lx + wyz * ly + wzz * lz;

      if (ry < -44.0) {
        const wWrist = smoothstep(ry, -74.0, -44.0);
        const fx = ox + exx * lx + eyx * ly + ezx * lz;
        const fy = oy + exy * lx + eyy * ly + ezy * lz;
        const fz = oz + exz * lx + eyz * ly + ezz * lz;
        wx = fx + (wx - fx) * wWrist;
        wy = fy + (wy - fy) * wWrist;
        wz = fz + (wz - fz) * wWrist;
      }

      // Despeje de superficie: cero penetración contra la carcasa de la sonda y la piel
      if (useProbePush) {
        const dxP = wx - pOx;
        const dyP = wy - pOy;
        const dzP = wz - pOz;
        const lxP = dxP * pmX + dyP * pmY + dzP * pmZ;
        const lyP = dxP * pnX + dyP * pnY + dzP * pnZ;
        const lzP = dxP * pbX + dyP * pbY + dzP * pbZ;
        // M-PRO-24: descarte rápido AABB exacto (max rx=2.58, ry=0.96, z∈[-7.90,-0.32] + margen holgado)
        if (lxP > 3.2 || lxP < -3.2 || lyP > 1.6 || lyP < -1.6 || lzP < -8.5 || lzP > 0.5) {
          epiProbeSd[i] = 99;
        } else {
          locTmp[0] = lxP; locTmp[1] = lyP; locTmp[2] = lzP;
          const sd = probeHousingSignedDistance(probeType, locTmp);
          // EC-12: Margen mínimo 0.008 cm (0.08 mm) para contacto firme al ras en zoom macro con 0 penetraciones
          if (sd < 0.008) {
            const projP = projectPointToProbeSurface(probeType, locTmp);
            const pLx = projP.localPoint[0] + projP.localNormal[0] * 0.008;
            const pLy = projP.localPoint[1] + projP.localNormal[1] * 0.008;
            const pLz = projP.localPoint[2] + projP.localNormal[2] * 0.008;
            wx = pOx + pmX * pLx + pnX * pLy + pbX * pLz;
            wy = pOy + pmY * pLx + pnY * pLy + pbY * pLz;
            wz = pOz + pmZ * pLx + pnZ * pLy + pbZ * pLz;
            epiProbeSd[i] = 0.008;
          } else if (padSquishAmt > 0 && reg >= 0 && reg <= 4 && sd < 0.22) {
            // M-PRO-22 / EC-12: aplanamiento elástico suave de pulpejos al presionar la carcasa (siempre sd >= 0.008 cm)
            const projP = projectPointToProbeSurface(probeType, locTmp);
            const targetSd = 0.008 + (sd - 0.008) * (1 - 0.42 * padSquishAmt);
            const sLx = projP.localPoint[0] + projP.localNormal[0] * targetSd;
            const sLy = projP.localPoint[1] + projP.localNormal[1] * targetSd;
            const sLz = projP.localPoint[2] + projP.localNormal[2] * targetSd;
            wx = pOx + pmX * sLx + pnX * sLy + pbX * sLz;
            wy = pOy + pmY * sLx + pnY * sLy + pbY * sLz;
            wz = pOz + pmZ * sLx + pnZ * sLy + pbZ * sLz;
            epiProbeSd[i] = targetSd;
          } else {
            epiProbeSd[i] = sd;
          }
        }
      }
      if (useSkinPush) {
        ptTmp[0] = wx; ptTmp[1] = wy; ptTmp[2] = wz;
        const projS = surfaceField.projectPoint(ptTmp);
        let sDist = projS.signedDistanceCm;
        if (sDist < 0.04) {
          const push = 0.04 - sDist;
          wx += projS.normal[0] * push;
          wy += projS.normal[1] * push;
          wz += projS.normal[2] * push;
          sDist = 0.04;
          // M-PRO-54: Si empujar fuera de la piel volvió a meter el vértice dentro de la sonda,
          // re-proyectar fuera de la sonda con componente segura hacia arriba de la piel (0 penetraciones en ambos)
          if (useProbePush) {
            const dx2 = wx - pOx; const dy2 = wy - pOy; const dz2 = wz - pOz;
            const lx2 = dx2 * pmX + dy2 * pmY + dz2 * pmZ;
            const ly2 = dx2 * pnX + dy2 * pnY + dz2 * pnZ;
            const lz2 = dx2 * pbX + dy2 * pbY + dz2 * pbZ;
            if (lx2 <= 3.2 && lx2 >= -3.2 && ly2 <= 1.6 && ly2 >= -1.6 && lz2 >= -8.5 && lz2 <= 0.5) {
              locTmp[0] = lx2; locTmp[1] = ly2; locTmp[2] = lz2;
              const sd2 = probeHousingSignedDistance(probeType, locTmp);
              if (sd2 < 0.010) {
                const projP2 = projectPointToProbeSurface(probeType, locTmp);
                const pLx2 = projP2.localPoint[0] + projP2.localNormal[0] * 0.012;
                const pLy2 = projP2.localPoint[1] + projP2.localNormal[1] * 0.012;
                const pLz2 = projP2.localPoint[2] + projP2.localNormal[2] * 0.012;
                wx = pOx + pmX * pLx2 + pnX * pLy2 + pbX * pLz2;
                wy = pOy + pmY * pLx2 + pnY * pLy2 + pbY * pLz2;
                wz = pOz + pmZ * pLx2 + pnZ * pLy2 + pbZ * pLz2;
                // Verificar que no haya quedado bajo la piel; si aún toca piel, elevar y asegurar salida final de la sonda
                ptTmp[0] = wx; ptTmp[1] = wy; ptTmp[2] = wz;
                const projS2 = surfaceField.projectPoint(ptTmp);
                if (projS2.signedDistanceCm < 0.04) {
                  const lift2 = 0.04 - projS2.signedDistanceCm;
                  wx += projS2.normal[0] * lift2;
                  wy += projS2.normal[1] * lift2;
                  wz += projS2.normal[2] * lift2;
                  // Salida final estricta de la carcasa si el empuje cutáneo la volvió a tocar
                  const dx3 = wx - pOx; const dy3 = wy - pOy; const dz3 = wz - pOz;
                  locTmp[0] = dx3 * pmX + dy3 * pmY + dz3 * pmZ;
                  locTmp[1] = dx3 * pnX + dy3 * pnY + dz3 * pnZ;
                  locTmp[2] = dx3 * pbX + dy3 * pbY + dz3 * pbZ;
                  if (probeHousingSignedDistance(probeType, locTmp) < 0.010) {
                    const projP3 = projectPointToProbeSurface(probeType, locTmp);
                    const pLx3 = projP3.localPoint[0] + projP3.localNormal[0] * 0.012;
                    const pLy3 = projP3.localPoint[1] + projP3.localNormal[1] * 0.012;
                    const pLz3 = projP3.localPoint[2] + projP3.localNormal[2] * 0.012;
                    wx = pOx + pmX * pLx3 + pnX * pLy3 + pbX * pLz3;
                    wy = pOy + pmY * pLx3 + pnY * pLy3 + pbY * pLz3;
                    wz = pOz + pmZ * pLx3 + pnZ * pLy3 + pbZ * pLz3;
                  }
                }
                epiProbeSd[i] = 0.012;
              }
            }
          }
        }
        epiSkinSd[i] = sDist;
        // M-PRO-24: reutilizar projS/sDist directamente para anclajes de dedos 4 y 5 (sin 4.ª proyección)
        if (reg === 3 && sDist < ringBestD) {
          ringBestD = sDist;
          ringBestProj = projS;
        } else if (reg === 4 && sDist < pinkyBestD) {
          pinkyBestD = sDist;
          pinkyBestProj = projS;
        }
      }

      positions[i3] = wx;
      positions[i3 + 1] = wy;
      positions[i3 + 2] = wz;

      if (wx < minX) minX = wx; if (wx > maxX) maxX = wx;
      if (wy < minY) minY = wy; if (wy > maxY) maxY = wy;
      if (wz < minZ) minZ = wz; if (wz > maxZ) maxZ = wz;
    }

    // EC-21: Omitir recálculo de 58.880 normales durante arrastre/transición rápida (se restaura en settle)
    if (!skipNormals) {
      recomputeSmoothNormals(activeIndices);
    } else {
      normalsDeferred = true;
    }

    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    mesh.bounds.min[0] = minX; mesh.bounds.min[1] = minY; mesh.bounds.min[2] = minZ;
    mesh.bounds.max[0] = maxX; mesh.bounds.max[1] = maxY; mesh.bounds.max[2] = maxZ;
    mesh.bounds.center[0] = cx; mesh.bounds.center[1] = cy; mesh.bounds.center[2] = cz;
    mesh.bounds.radius = Math.hypot(maxX - cx, maxY - cy, maxZ - cz);
    let cuffX = 0; let cuffY = 0; let cuffZ = 0;
    const cuffN = cuffIndices.length;
    for (let k = 0; k < cuffN; k++) {
      const i3 = cuffIndices[k] * 3;
      cuffX += positions[i3];
      cuffY += positions[i3 + 1];
      cuffZ += positions[i3 + 2];
    }
    const cCenter = cuffN > 0 ? [cuffX / cuffN, cuffY / cuffN, cuffZ / cuffN] : [ox, oy, oz];
    let sumRx2 = 0;
    let sumRz2 = 0;
    for (let k = 0; k < cuffN; k++) {
      const i3 = cuffIndices[k] * 3;
      const dx = positions[i3] - cCenter[0];
      const dy = positions[i3 + 1] - cCenter[1];
      const dz = positions[i3 + 2] - cCenter[2];
      const pxE = dx * exx + dy * exy + dz * exz;
      const pzE = dx * ezx + dy * ezy + dz * ezz;
      sumRx2 += pxE * pxE;
      sumRz2 += pzE * pzE;
    }
    const measRx = cuffN > 0 ? Math.sqrt((2 * sumRx2) / cuffN) : 2.05 * profileScale;
    const measRz = cuffN > 0 ? Math.sqrt((2 * sumRz2) / cuffN) : 1.72 * profileScale;
    const cuffRadiusCm = Math.max(2.05 * profileScale, measRx);
    const cuffFlatRatio = clamp(Math.max(1.62 * profileScale, measRz) / cuffRadiusCm, 0.72, 0.92);

    mesh.cuffCenter = cCenter;
    mesh.cuffRadiusCm = cuffRadiusCm;
    mesh.cuffFlatRatio = cuffFlatRatio;
    const fcoSkinAnchors = [];
    if (ringBestProj && ringBestD <= 0.85) {
      fcoSkinAnchors.push({ finger: "ring", point: ringBestProj.point, normal: ringBestProj.normal, distCm: +ringBestD.toFixed(3) });
    }
    if (pinkyBestProj && pinkyBestD <= 0.85) {
      fcoSkinAnchors.push({ finger: "pinky", point: pinkyBestProj.point, normal: pinkyBestProj.normal, distCm: +pinkyBestD.toFixed(3) });
    }
    mesh.fcoSkinAnchors = fcoSkinAnchors;
    mesh._normalsDirty = !skipNormals;
    mesh._gpuVersion = (mesh._gpuVersion || 0) + 1;
    } // end if (poseChanged)

    // Subcapas histológicas concéntricas: Dermis (-0.085 cm) y Tejido Subcutáneo/Hipodermis (-0.175..-0.22 cm)
    // Valores anatómicos aproximados del simulador (PENDIENTE DE VERIFICAR contra ultrasonografía cutánea de alta frecuencia)
    if (includeSubLayers && !lastSubLayersBuilt) {
      const activeIndicesSub = isRight ? indicesRight : indicesLeft;
      dermisMesh.indices = activeIndicesSub;
      hypodermisMesh.indices = activeIndicesSub;
      const useProbePushSub = Boolean(probePose && probeType);
      const useSkinPushSub = Boolean(surfaceField);
      const ptSub = [0, 0, 0];
      const spOx = useProbePushSub ? probePose.origin[0] : 0;
      const spOy = useProbePushSub ? probePose.origin[1] : 0;
      const spOz = useProbePushSub ? probePose.origin[2] : 0;
      const spmX = useProbePushSub ? probePose.markDir[0] : 0;
      const spmY = useProbePushSub ? probePose.markDir[1] : 0;
      const spmZ = useProbePushSub ? probePose.markDir[2] : 0;
      const spnX = useProbePushSub ? probePose.planeNormal[0] : 0;
      const spnY = useProbePushSub ? probePose.planeNormal[1] : 0;
      const spnZ = useProbePushSub ? probePose.planeNormal[2] : 0;
      const spbX = useProbePushSub ? probePose.beamDir[0] : 0;
      const spbY = useProbePushSub ? probePose.beamDir[1] : 0;
      const spbZ = useProbePushSub ? probePose.beamDir[2] : 0;

      for (let i = 0; i < points; i++) {
        const i3 = i * 3;
        const px = positions[i3];
        const py = positions[i3 + 1];
        const pz = positions[i3 + 2];
        const nx = normals[i3];
        const ny = normals[i3 + 1];
        const nz = normals[i3 + 2];

        const reg = regions[i];
        const rzRest = restPositions[i3 + 2];
        // Acolchado subcutáneo levemente mayor en palma/tenar/hipotenar y pulpejos (cara palmar rzRest > -10 mm)
        const isPalmarPad = (reg === 5 && rzRest > -8) || (reg >= 0 && reg <= 4 && rzRest > 0);
        const dermOff = baseDermCm * profileScale;
        const hypoOff = (isPalmarPad ? baseHypoCm * 1.22 : baseHypoCm) * profileScale;

        let dx = px - nx * dermOff;
        let dy = py - ny * dermOff;
        let dz = pz - nz * dermOff;
        let hx = px - nx * hypoOff;
        let hy = py - ny * hypoOff;
        let hz = pz - nz * hypoOff;

        // M-PRO-24: solo proyectar subcapas si la epidermis estuvo a < 0.35 cm (imposible penetrar más lejos)
        if (useProbePushSub && epiProbeSd[i] < 0.35) {
          let rX = dx - spOx; let rY = dy - spOy; let rZ = dz - spOz;
          locTmp[0] = rX * spmX + rY * spmY + rZ * spmZ;
          locTmp[1] = rX * spnX + rY * spnY + rZ * spnZ;
          locTmp[2] = rX * spbX + rY * spbY + rZ * spbZ;
          if (probeHousingSignedDistance(probeType, locTmp) < 0.04) {
            const pD = projectPointToProbeSurface(probeType, locTmp);
            const pLx = pD.localPoint[0] + pD.localNormal[0] * 0.04;
            const pLy = pD.localPoint[1] + pD.localNormal[1] * 0.04;
            const pLz = pD.localPoint[2] + pD.localNormal[2] * 0.04;
            dx = spOx + spmX * pLx + spnX * pLy + spbX * pLz;
            dy = spOy + spmY * pLx + spnY * pLy + spbY * pLz;
            dz = spOz + spmZ * pLx + spnZ * pLy + spbZ * pLz;
          }
          rX = hx - spOx; rY = hy - spOy; rZ = hz - spOz;
          locTmp[0] = rX * spmX + rY * spmY + rZ * spmZ;
          locTmp[1] = rX * spnX + rY * spnY + rZ * spnZ;
          locTmp[2] = rX * spbX + rY * spbY + rZ * spbZ;
          if (probeHousingSignedDistance(probeType, locTmp) < 0.04) {
            const pH = projectPointToProbeSurface(probeType, locTmp);
            const hLx = pH.localPoint[0] + pH.localNormal[0] * 0.04;
            const hLy = pH.localPoint[1] + pH.localNormal[1] * 0.04;
            const hLz = pH.localPoint[2] + pH.localNormal[2] * 0.04;
            hx = spOx + spmX * hLx + spnX * hLy + spbX * hLz;
            hy = spOy + spmY * hLx + spnY * hLy + spbY * hLz;
            hz = spOz + spmZ * hLx + spnZ * hLy + spbZ * hLz;
          }
        }
        if (useSkinPushSub && epiSkinSd[i] < 0.35) {
          ptSub[0] = dx; ptSub[1] = dy; ptSub[2] = dz;
          const psD = surfaceField.projectPoint(ptSub);
          if (psD.signedDistanceCm < 0.04) {
            const push = 0.04 - psD.signedDistanceCm;
            dx += psD.normal[0] * push; dy += psD.normal[1] * push; dz += psD.normal[2] * push;
          }
          ptSub[0] = hx; ptSub[1] = hy; ptSub[2] = hz;
          const psH = surfaceField.projectPoint(ptSub);
          if (psH.signedDistanceCm < 0.04) {
            const push = 0.04 - psH.signedDistanceCm;
            hx += psH.normal[0] * push; hy += psH.normal[1] * push; hz += psH.normal[2] * push;
          }
        }

        dermisPositions[i3] = dx; dermisPositions[i3 + 1] = dy; dermisPositions[i3 + 2] = dz;
        hypoPositions[i3] = hx; hypoPositions[i3 + 1] = hy; hypoPositions[i3 + 2] = hz;
      }

      dermisMesh.bounds.min = [...mesh.bounds.min];
      dermisMesh.bounds.max = [...mesh.bounds.max];
      dermisMesh.bounds.center = [...mesh.bounds.center];
      dermisMesh.bounds.radius = mesh.bounds.radius;
      dermisMesh._gpuVersion = (dermisMesh._gpuVersion || 0) + 1;

      hypodermisMesh.bounds.min = [...mesh.bounds.min];
      hypodermisMesh.bounds.max = [...mesh.bounds.max];
      hypodermisMesh.bounds.center = [...mesh.bounds.center];
      hypodermisMesh.bounds.radius = mesh.bounds.radius;
      hypodermisMesh._gpuVersion = (hypodermisMesh._gpuVersion || 0) + 1;

      mesh.dermisMesh = dermisMesh;
      mesh.hypodermisMesh = hypodermisMesh;
      lastSubLayersBuilt = true;
    }

    mesh._nailPatches = parsed.nailPatches || null;
    mesh._isRight = isRight;
    return mesh;
  }

  return { mesh, updatePose };
}

/**
 * EC-13: Extrae la malla 1:1 de las uñas esculpidas reales de `fco-hand.bin` usando
 * los propios vértices/normales ya deformados de `fcoMesh` (cero desfase, cero flotación,
 * funciona en mano derecha e izquierda en cualquier pose).
 * @param {object} fcoMesh - Malla devuelta por `updatePose` (o con `positions`, `normals`, `_nailPatches`, `_isRight`)
 * @param {number} [fingerIndex=-1] - `-1` para las 5 uñas combinadas, o `0..4` (pulgar..meñique) individual
 * @param {number} [offsetCm=0.014] - Micro-elevación normal para evitar z-fighting sin flotar
 */
export function buildFcoRealNailMesh(fcoMesh, fingerIndex = -1, offsetCm = 0.014, caliberScale = 1.0) {
  const patches = fcoMesh?._nailPatches;
  if (!patches || !fcoMesh.positions || !fcoMesh.normals) return null;
  const fPos = fcoMesh.positions;
  const fNorm = fcoMesh.normals;
  const isRight = fcoMesh._isRight !== false;
  const range = fingerIndex >= 0 && fingerIndex < patches.length ? [fingerIndex] : [0, 1, 2, 3, 4];
  const scaleK = 1 + (Math.min(1.25, Math.max(0.80, Number.isFinite(caliberScale) ? caliberScale : 1.0)) - 1) * 0.65;
  const doScale = Math.abs(scaleK - 1.0) > 1e-4;

  let totalVerts = 0;
  let totalIdx = 0;
  for (const r of range) {
    const p = patches[r];
    if (!p) continue;
    totalVerts += p.vertIds.length;
    totalIdx += (isRight ? p.indicesRight : p.indicesLeft).length;
  }
  if (totalVerts === 0 || totalIdx === 0) return null;

  // EC-14: Pool de buffers reutilizables por dedo (0 asignaciones Float32Array/Uint32Array por frame)
  const poolKey = `${fingerIndex}_${isRight ? 1 : 0}`;
  if (!fcoMesh._nailBufPool) fcoMesh._nailBufPool = new Map();
  let entry = fcoMesh._nailBufPool.get(poolKey);
  if (!entry || entry.positions.length !== totalVerts * 3 || entry.indices.length !== totalIdx) {
    entry = {
      positions: new Float32Array(totalVerts * 3),
      normals: new Float32Array(totalVerts * 3),
      indices: new Uint32Array(totalIdx),
      indicesFilled: false,
      bounds: { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0], radius: 0 },
      _gpuVersion: 0,
    };
    fcoMesh._nailBufPool.set(poolKey, entry);
  }
  const positions = entry.positions;
  const normals = entry.normals;
  const indices = entry.indices;

  let vOff = 0;
  let iOff = 0;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  for (const r of range) {
    const p = patches[r];
    if (!p || p.vertIds.length === 0) continue;
    const vIds = p.vertIds;
    const srcIdx = isRight ? p.indicesRight : p.indicesLeft;
    let pcx = 0, pcy = 0, pcz = 0;
    if (doScale) {
      for (let k = 0; k < vIds.length; k++) {
        const vi = vIds[k] * 3;
        pcx += fPos[vi]; pcy += fPos[vi + 1]; pcz += fPos[vi + 2];
      }
      pcx /= vIds.length; pcy /= vIds.length; pcz /= vIds.length;
    }
    for (let k = 0; k < vIds.length; k++) {
      const vi = vIds[k] * 3;
      const nx = fNorm[vi], ny = fNorm[vi + 1], nz = fNorm[vi + 2];
      let x = fPos[vi] + nx * offsetCm;
      let y = fPos[vi + 1] + ny * offsetCm;
      let z = fPos[vi + 2] + nz * offsetCm;
      if (doScale) {
        x = pcx + (x - pcx) * scaleK;
        y = pcy + (y - pcy) * scaleK;
        z = pcz + (z - pcz) * scaleK;
      }
      const o = (vOff + k) * 3;
      positions[o] = x; positions[o + 1] = y; positions[o + 2] = z;
      normals[o] = nx; normals[o + 1] = ny; normals[o + 2] = nz;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    if (!entry.indicesFilled) {
      for (let k = 0; k < srcIdx.length; k++) {
        indices[iOff + k] = srcIdx[k] + vOff;
      }
    }
    vOff += vIds.length;
    iOff += srcIdx.length;
  }
  entry.indicesFilled = true;

  const cx = (minX + maxX) * 0.5, cy = (minY + maxY) * 0.5, cz = (minZ + maxZ) * 0.5;
  entry._gpuVersion = ((entry._gpuVersion || 0) + 1) | 0;
  return {
    positions,
    normals,
    indices,
    bounds: {
      min: [minX, minY, minZ],
      max: [maxX, maxY, maxZ],
      center: [cx, cy, cz],
      radius: Math.hypot(maxX - cx, maxY - cy, maxZ - cz),
    },
    _gpuVersion: entry._gpuVersion,
  };
}

const FCO_META_BASES = [
  [-18, -39, -2], // Pulgar (referencia)
  [-9, -39, -7],  // Índice
  [0, -40, -8],   // Medio
  [10, -40, -7],  // Anular
  [18, -41, -5],  // Meñique
];

/**
 * Evalúa la cadena articular exacta (mm→cm en mundo) de UN dedo del rig esculpido `fco-hand.bin`
 * (idénticos pivotes, ejes y deformación que `computeFcoInternalSkeleton` y `updatePose`, sin push).
 * Permite al IK resolver **directamente sobre el mismo esqueleto que dibuja el navegador** (0 mm desfase).
 */
export function evalFcoFingerChainWorld(fingerId, wf, angles, isRight = true, profileScale = 1.0, sorl = true) {
  const s = 0.1 * profileScale;
  const xSign = isRight ? -1 : 1;
  const toW = (px, py, pz, ryOrig = py) => {
    const cxMm = fcoCenterX(ryOrig);
    const czMm = fcoCenterZ(ryOrig);
    const lx = xSign * (px - cxMm) * s;
    const ly = (py - Y_WRIST_MM) * s;
    const lz = (pz - czMm) * s;
    return [
      wf.origin[0] + wf.x[0] * lx + wf.y[0] * ly + wf.z[0] * lz,
      wf.origin[1] + wf.x[1] * lx + wf.y[1] * ly + wf.z[1] * lz,
      wf.origin[2] + wf.x[2] * lx + wf.y[2] * ly + wf.z[2] * lz,
    ];
  };

  if (fingerId === "thumb") {
    const cmcFlex = clamp(angles.cmcFlex ?? 0, -15, 50);
    const cmcAbd = clamp(angles.cmcAbd ?? 20, 0, 60);
    const cmcPron = clamp(0.55 * cmcAbd + 0.35 * cmcFlex, 0, 58);
    const mcpFlex = clamp(angles.mcpFlex ?? 0, -10, 55);
    const ipFlex = clamp(angles.ipFlex ?? 0, -10, 75);
    const tSpreadZ = clamp((cmcAbd - 20) * 0.45, -12, 22);
    const tPalmAbdX = clamp((cmcAbd - 20) * 0.55, -14, 24);
    const tsRad = tSpreadZ * DEG2RAD;
    const cosTs = Math.cos(tsRad);
    const sinTs = Math.sin(tsRad);
    const thAx = FCO_THUMB_AXES.map((ax) => [
      ax[0] * cosTs - ax[1] * sinTs,
      ax[0] * sinTs + ax[1] * cosTs,
      ax[2],
    ]);
    const thFlexRad = [cmcFlex * DEG2RAD, mcpFlex * DEG2RAD, ipFlex * DEG2RAD];
    const thPalmAbdRad = tPalmAbdX * DEG2RAD;
    const pts = [];
    // j0: base real del 1.er metacarpiano articulada sobre el Trapecio (M-PRO-21)
    pts.push(toW(FCO_THUMB_CMC_BASE_MM[0], FCO_THUMB_CMC_BASE_MM[1], FCO_THUMB_CMC_BASE_MM[2], FCO_THUMB_CMC_BASE_MM[1]));
    const thumbBoneRests = [FCO_THUMB_MCP_REST_MM, FCO_THUMB_CENTERS[2], FCO_THUMB_CENTERS[3]];
    for (let k = 0; k < thumbBoneRests.length; k++) {
      const rest = thumbBoneRests[k];
      let px = rest[0]; let py = rest[1]; let pz = rest[2];
      const mask = smoothstep(-px, 16, 28) * smoothstep(pz, 4, 17);
      const w0 = smoothstep(py, -13, 5) * mask;
      const w1 = smoothstep(py, -2, 13.4) * mask;
      const w2 = smoothstep(py, 12, 24.8) * mask;
      const a2 = thFlexRad[2] * w2;
      if (Math.abs(a2) > 1e-5) {
        rotAroundPivot(px, py, pz, FCO_THUMB_CENTERS[2][0], FCO_THUMB_CENTERS[2][1], FCO_THUMB_CENTERS[2][2], thAx[2][0], thAx[2][1], thAx[2][2], Math.sin(a2), Math.cos(a2));
        px = _rx; py = _ry; pz = _rz;
      }
      const a1 = thFlexRad[1] * w1;
      if (Math.abs(a1) > 1e-5) {
        rotAroundPivot(px, py, pz, FCO_THUMB_CENTERS[1][0], FCO_THUMB_CENTERS[1][1], FCO_THUMB_CENTERS[1][2], thAx[1][0], thAx[1][1], thAx[1][2], Math.sin(a1), Math.cos(a1));
        px = _rx; py = _ry; pz = _rz;
      }
      const a0 = thFlexRad[0] * w0;
      if (Math.abs(a0) > 1e-5) {
        rotAroundPivot(px, py, pz, FCO_THUMB_CENTERS[0][0], FCO_THUMB_CENTERS[0][1], FCO_THUMB_CENTERS[0][2], thAx[0][0], thAx[0][1], thAx[0][2], Math.sin(a0), Math.cos(a0));
        px = _rx; py = _ry; pz = _rz;
      }
      const abdX = thPalmAbdRad * w0;
      if (Math.abs(abdX) > 1e-5) {
        rotAroundPivot(px, py, pz, FCO_THUMB_CENTERS[0][0], FCO_THUMB_CENTERS[0][1], FCO_THUMB_CENTERS[0][2], 1, 0, 0, Math.sin(abdX), Math.cos(abdX));
        px = _rx; py = _ry; pz = _rz;
      }
      const spZ = tsRad * w0;
      if (Math.abs(spZ) > 1e-5) {
        rotAroundPivot(px, py, pz, FCO_THUMB_CENTERS[0][0], FCO_THUMB_CENTERS[0][1], FCO_THUMB_CENTERS[0][2], 0, 0, 1, Math.sin(spZ), Math.cos(spZ));
        px = _rx; py = _ry; pz = _rz;
      }
      pts.push(toW(px, py, pz, rest[1]));
    }
    return { pts, tip: pts[pts.length - 1], angles: { cmcFlex, cmcAbd, cmcPron, mcpFlex, ipFlex } };
  }

  const reg = fingerId === "index" ? 1 : fingerId === "middle" ? 2 : fingerId === "ring" ? 3 : 4;
  const mcpDeg = clamp(angles.mcpFlex ?? 0, -22, 85);
  const abdDeg = clamp(angles.mcpAbd ?? 0, -18, 18);
  const pipDeg = clamp(angles.pipFlex ?? 0, 0, 100);
  const dipDeg = sorl
    ? clamp(+(pipDeg * 0.76).toFixed(1), 0, 78)
    : clamp(angles.dipFlex ?? +(pipDeg * 0.76).toFixed(1), 0, 78);
  const jList = FCO_FINGER_JOINTS[reg];
  const j0 = jList[0]; const j1 = jList[1]; const j2 = jList[2];
  const pts = [toW(FCO_META_BASES[reg][0], FCO_META_BASES[reg][1], FCO_META_BASES[reg][2], FCO_META_BASES[reg][1])];
  for (let k = 0; k < jList.length; k++) {
    const rest = jList[k];
    let px = rest[0]; let py = rest[1]; let pz = rest[2];
    const w1 = smoothstep(rest[1], j1[1] - 4, j1[1] + 4);
    const w2 = smoothstep(rest[1], j2[1] - 4, j2[1] + 4);
    const dAng = dipDeg * DEG2RAD * w2;
    if (Math.abs(dAng) > 1e-5) {
      const sa = Math.sin(dAng); const ca = Math.cos(dAng);
      const vy = py - j2[1]; const vz = pz - j2[2];
      py = j2[1] + vy * ca - vz * sa; pz = j2[2] + vy * sa + vz * ca;
    }
    const pAng = pipDeg * DEG2RAD * w1;
    if (Math.abs(pAng) > 1e-5) {
      const sa = Math.sin(pAng); const ca = Math.cos(pAng);
      const vy = py - j1[1]; const vz = pz - j1[2];
      py = j1[1] + vy * ca - vz * sa; pz = j1[2] + vy * sa + vz * ca;
    }
    const mAng = mcpDeg * DEG2RAD;
    if (Math.abs(mAng) > 1e-5) {
      const sa = Math.sin(mAng); const ca = Math.cos(mAng);
      const vy = py - j0[1]; const vz = pz - j0[2];
      py = j0[1] + vy * ca - vz * sa; pz = j0[2] + vy * sa + vz * ca;
    }
    const abd = abdDeg * DEG2RAD;
    if (Math.abs(abd) > 1e-5) {
      const sa = Math.sin(abd); const ca = Math.cos(abd);
      const vx = px - j0[0]; const vy = py - j0[1];
      px = j0[0] + vx * ca - vy * sa; py = j0[1] + vx * sa + vy * ca;
    }
    pts.push(toW(px, py, pz, rest[1]));
  }
  return { pts, tip: pts[pts.length - 1], angles: { mcpFlex: mcpDeg, mcpAbd: abdDeg, pipFlex: pipDeg, dipFlex: dipDeg } };
}

/**
 * Calcula el esqueleto interno alineado 1:1 con los pivotes y deformación de la malla FCO LAB,
 * para que en modo Híbrido ningún hueso sobresalga fuera de la mano translúcida.
 */
export function computeFcoInternalSkeleton(handResult, opts = {}) {
  const wf = handResult.frames?.wrist;
  if (!wf) throw new Error("handResult.frames.wrist requerido");
  const ef = handResult.frames?.forearmDistal || handResult.frames?.elbow || wf;
  const handedness = (opts.handedness || handResult.handedness || "right") === "left" ? "left" : "right";
  const isRight = handedness === "right";
  const probePose = opts.probePose || null;
  const probeType = opts.probeType || handResult.probeType || null;
  const surfaceField = opts.surfaceField || null;

  let profileScale = opts.profileScale;
  if (profileScale === undefined || !Number.isFinite(profileScale)) {
    const mBones = handResult.fingers?.middle?.bones;
    if (mBones && mBones[0]) {
      const a = mBones[0].a;
      const b = mBones[0].b;
      const mcLen = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      profileScale = clamp(mcLen / 6.5, 0.82, 1.22);
    } else {
      profileScale = 1.0;
    }
  }

  const fT = handResult.fingers?.thumb?.angles || {};
  const fI = handResult.fingers?.index?.angles || {};
  const fM = handResult.fingers?.middle?.angles || {};
  const fR = handResult.fingers?.ring?.angles || {};
  const fP = handResult.fingers?.pinky?.angles || {};

  const tCmcFlex = clamp(fT.cmcFlex ?? 0, -15, 50);
  const tCmcAbd = clamp(fT.cmcAbd ?? 20, 0, 60);
  const tMcpFlex = clamp(fT.mcpFlex ?? 0, -10, 55);
  const isIsolatedThumb = !probePose && handResult.mode !== "coupled_transducer";
  const tIpFlex = clamp(fT.ipFlex ?? 0, -10, isIsolatedThumb ? 80 : 75);
  const tSpreadZ = clamp((tCmcAbd - 20) * 0.45, -12, 22);
  const tPalmAbdX = clamp((tCmcAbd - 20) * 0.55, -14, 24);
  const tsRad = tSpreadZ * DEG2RAD;
  const cosTs = Math.cos(tsRad);
  const sinTs = Math.sin(tsRad);
  const thAx = FCO_THUMB_AXES.map((ax) => [
    ax[0] * cosTs - ax[1] * sinTs,
    ax[0] * sinTs + ax[1] * cosTs,
    ax[2],
  ]);
  const thFlexRad = [tCmcFlex * DEG2RAD, tMcpFlex * DEG2RAD, tIpFlex * DEG2RAD];
  const thPalmAbdRad = tPalmAbdX * DEG2RAD;

  const isIsolated = !probePose && handResult.mode !== "coupled_transducer";
  const maxMcp = isIsolated ? 95 : 85;
  const maxPip = isIsolated ? 105 : 100;
  const maxDip = isIsolated ? 80 : 78;
  const fingerAngles = [
    [0, 0, 0, 0],
    [clamp(fI.mcpFlex ?? 0, -22, maxMcp), clamp(fI.mcpAbd ?? 0, -18, 18), clamp(fI.pipFlex ?? 0, 0, maxPip), clamp(fI.dipFlex ?? 0, 0, maxDip)],
    [clamp(fM.mcpFlex ?? 0, -22, maxMcp), clamp(fM.mcpAbd ?? 0, -18, 18), clamp(fM.pipFlex ?? 0, 0, maxPip), clamp(fM.dipFlex ?? 0, 0, maxDip)],
    [clamp(fR.mcpFlex ?? 0, -22, maxMcp), clamp(fR.mcpAbd ?? 0, -18, 18), clamp(fR.pipFlex ?? 0, 0, maxPip), clamp(fR.dipFlex ?? 0, 0, maxDip)],
    [clamp(fP.mcpFlex ?? 0, -22, maxMcp), clamp(fP.mcpAbd ?? 0, -18, 18), clamp(fP.pipFlex ?? 0, 0, maxPip), clamp(fP.dipFlex ?? 0, 0, maxDip)],
  ];

  const s = 0.1 * profileScale;
  const xSign = isRight ? -1 : 1;
  const toWorld = (px, py, pz, ryOrig = py) => {
    const cxMm = fcoCenterX(ryOrig);
    const czMm = fcoCenterZ(ryOrig);
    const lx = xSign * (px - cxMm) * s;
    const ly = (py - Y_WRIST_MM) * s;
    const lz = (pz - czMm) * s;
    let wx = wf.origin[0] + wf.x[0] * lx + wf.y[0] * ly + wf.z[0] * lz;
    let wy = wf.origin[1] + wf.x[1] * lx + wf.y[1] * ly + wf.z[1] * lz;
    let wz = wf.origin[2] + wf.x[2] * lx + wf.y[2] * ly + wf.z[2] * lz;
    if (ryOrig < -44.0) {
      const wWrist = smoothstep(ryOrig, -74.0, -44.0);
      const fx = wf.origin[0] + ef.x[0] * lx + ef.y[0] * ly + ef.z[0] * lz;
      const fy = wf.origin[1] + ef.x[1] * lx + ef.y[1] * ly + ef.z[1] * lz;
      const fz = wf.origin[2] + ef.x[2] * lx + ef.y[2] * ly + ef.z[2] * lz;
      wx = fx + (wx - fx) * wWrist;
      wy = fy + (wy - fy) * wWrist;
      wz = fz + (wz - fz) * wWrist;
    }
    if (probePose && probeType) {
      const loc = worldToProbeLocal([wx, wy, wz], probePose);
      if (probeHousingSignedDistance(probeType, loc) < 0.08) {
        const projP = projectPointToProbeSurface(probeType, loc);
        const wp = probeLocalToWorld([
          projP.localPoint[0] + projP.localNormal[0] * 0.08,
          projP.localPoint[1] + projP.localNormal[1] * 0.08,
          projP.localPoint[2] + projP.localNormal[2] * 0.08,
        ], probePose);
        wx = wp[0]; wy = wp[1]; wz = wp[2];
      }
    }
    if (surfaceField) {
      const projS = surfaceField.projectPoint([wx, wy, wz]);
      if (projS.signedDistanceCm < 0.14) {
        const push = 0.14 - projS.signedDistanceCm;
        wx += projS.normal[0] * push;
        wy += projS.normal[1] * push;
        wz += projS.normal[2] * push;
      }
    }
    return [wx, wy, wz];
  };

  // 8 huesos carpianos en 2 filas arqueadas alineadas con FCO_META_BASES y FCO_THUMB_CENTERS[0]
  // (espacio mm FCO izquierda: -X radial/pulgar, +X cubital/meñique, +Y distal, +Z palmar)
  const FCO_CARPALS_MM = [
    // Fila proximal (M-PRO-28: escafoides/pisiforme ajustados dentro de la envoltura cutánea radial/palmar)
    { pos: [-10.8, -54.0, -4.2], radii: [0.44, 0.36, 0.30] }, // Escafoides
    { pos: [-1.5, -56.0, -5.8], radii: [0.45, 0.36, 0.34] },  // Semilunar
    { pos: [9.5, -55.0, -5.8], radii: [0.42, 0.34, 0.32] },   // Piramidal
    { pos: [11.8, -54.0, -1.2], radii: [0.24, 0.22, 0.20] },  // Pisiforme (palmar)
    // Fila distal
    { pos: [-14.6, -45.5, 0.2], radii: [0.38, 0.34, 0.29] }, // Trapecio
    { pos: [-8.8, -45.0, -6.0], radii: [0.38, 0.34, 0.32] },  // Trapezoide
    { pos: [0.2, -45.5, -6.5], radii: [0.46, 0.50, 0.36] },   // Grande
    { pos: [11.8, -46.0, -5.5], radii: [0.56, 0.42, 0.36] },  // Ganchoso
  ];
  const boneCaliber = clamp(opts.procedural?.boneCaliber ?? 1.0, 0.78, 1.25);
  const carpals = [];
  const carpalRadii = [];
  for (const cb of FCO_CARPALS_MM) {
    carpals.push(toWorld(cb.pos[0], cb.pos[1], cb.pos[2], cb.pos[1]));
    carpalRadii.push(cb.radii.map((r) => r * profileScale * boneCaliber));
  }

  // Dedos 0..4 (pulgar + índice..meñique) con los pivotes exactos de FCO LAB
  const fingers = [];
  // Pulgar (M-PRO-21: 1.er metacarpiano nace sobre el Trapecio)
  {
    const pts = [];
    pts.push(toWorld(FCO_THUMB_CMC_BASE_MM[0], FCO_THUMB_CMC_BASE_MM[1], FCO_THUMB_CMC_BASE_MM[2], FCO_THUMB_CMC_BASE_MM[1]));
    const thumbBoneRests = [FCO_THUMB_MCP_REST_MM, FCO_THUMB_CENTERS[2], FCO_THUMB_CENTERS[3]];
    for (let k = 0; k < thumbBoneRests.length; k++) {
      const rest = thumbBoneRests[k];
      let px = rest[0]; let py = rest[1]; let pz = rest[2];
      const mask = smoothstep(-px, 16, 28) * smoothstep(pz, 4, 17);
      const w0 = smoothstep(py, -13, 5) * mask;
      const w1 = smoothstep(py, -2, 13.4) * mask;
      const w2 = smoothstep(py, 12, 24.8) * mask;
      const a2 = thFlexRad[2] * w2;
      if (Math.abs(a2) > 1e-5) {
        rotAroundPivot(px, py, pz, FCO_THUMB_CENTERS[2][0], FCO_THUMB_CENTERS[2][1], FCO_THUMB_CENTERS[2][2], thAx[2][0], thAx[2][1], thAx[2][2], Math.sin(a2), Math.cos(a2));
        px = _rx; py = _ry; pz = _rz;
      }
      const a1 = thFlexRad[1] * w1;
      if (Math.abs(a1) > 1e-5) {
        rotAroundPivot(px, py, pz, FCO_THUMB_CENTERS[1][0], FCO_THUMB_CENTERS[1][1], FCO_THUMB_CENTERS[1][2], thAx[1][0], thAx[1][1], thAx[1][2], Math.sin(a1), Math.cos(a1));
        px = _rx; py = _ry; pz = _rz;
      }
      const a0 = thFlexRad[0] * w0;
      if (Math.abs(a0) > 1e-5) {
        rotAroundPivot(px, py, pz, FCO_THUMB_CENTERS[0][0], FCO_THUMB_CENTERS[0][1], FCO_THUMB_CENTERS[0][2], thAx[0][0], thAx[0][1], thAx[0][2], Math.sin(a0), Math.cos(a0));
        px = _rx; py = _ry; pz = _rz;
      }
      const abdX = thPalmAbdRad * w0;
      if (Math.abs(abdX) > 1e-5) {
        rotAroundPivot(px, py, pz, FCO_THUMB_CENTERS[0][0], FCO_THUMB_CENTERS[0][1], FCO_THUMB_CENTERS[0][2], 1, 0, 0, Math.sin(abdX), Math.cos(abdX));
        px = _rx; py = _ry; pz = _rz;
      }
      const spZ = tsRad * w0;
      if (Math.abs(spZ) > 1e-5) {
        rotAroundPivot(px, py, pz, FCO_THUMB_CENTERS[0][0], FCO_THUMB_CENTERS[0][1], FCO_THUMB_CENTERS[0][2], 0, 0, 1, Math.sin(spZ), Math.cos(spZ));
        px = _rx; py = _ry; pz = _rz;
      }
      pts.push(toWorld(px, py, pz, rest[1]));
    }
    fingers.push({ id: "thumb", joints: pts, radii: [0.36, 0.34, 0.30].map((r) => r * boneCaliber) });
  }
  // Dedos 1..4
  const names = ["", "index", "middle", "ring", "pinky"];
  for (let reg = 1; reg <= 4; reg++) {
    const jList = FCO_FINGER_JOINTS[reg];
    const [mcpDeg, abdDeg, pipDeg, dipDeg] = fingerAngles[reg];
    const j0 = jList[0]; const j1 = jList[1]; const j2 = jList[2];
    const pts = [toWorld(FCO_META_BASES[reg][0], FCO_META_BASES[reg][1], FCO_META_BASES[reg][2], FCO_META_BASES[reg][1])];
    for (let k = 0; k < jList.length; k++) {
      const rest = jList[k];
      let px = rest[0]; let py = rest[1]; let pz = rest[2];
      const w1 = smoothstep(rest[1], j1[1] - 4, j1[1] + 4);
      const w2 = smoothstep(rest[1], j2[1] - 4, j2[1] + 4);
      const effPipDeg = pipDeg - (isIsolated ? FCO_REST_PREFLEX_PIP_DEG[reg] : 0);
      const effDipDeg = dipDeg - (isIsolated ? FCO_REST_PREFLEX_DIP_DEG[reg] : 0);
      const dAng = effDipDeg * DEG2RAD * w2;
      if (Math.abs(dAng) > 1e-5) {
        const sa = Math.sin(dAng); const ca = Math.cos(dAng);
        const vy = py - j2[1]; const vz = pz - j2[2];
        py = j2[1] + vy * ca - vz * sa; pz = j2[2] + vy * sa + vz * ca;
      }
      const pAng = effPipDeg * DEG2RAD * w1;
      if (Math.abs(pAng) > 1e-5) {
        const sa = Math.sin(pAng); const ca = Math.cos(pAng);
        const vy = py - j1[1]; const vz = pz - j1[2];
        py = j1[1] + vy * ca - vz * sa; pz = j1[2] + vy * sa + vz * ca;
      }
      const mAng = mcpDeg * DEG2RAD;
      if (Math.abs(mAng) > 1e-5) {
        const sa = Math.sin(mAng); const ca = Math.cos(mAng);
        const vy = py - j0[1]; const vz = pz - j0[2];
        py = j0[1] + vy * ca - vz * sa; pz = j0[2] + vy * sa + vz * ca;
      }
      const abd = abdDeg * DEG2RAD;
      if (Math.abs(abd) > 1e-5) {
        const sa = Math.sin(abd); const ca = Math.cos(abd);
        const vx = px - j0[0]; const vy = py - j0[1];
        px = j0[0] + vx * ca - vy * sa; py = j0[1] + vx * sa + vy * ca;
      }
      pts.push(toWorld(px, py, pz, rest[1]));
    }
    const rScale = (reg === 4 ? 0.8 : 1.0) * boneCaliber;
    fingers.push({ id: names[reg], joints: pts, radii: [0.38 * rScale, 0.34 * rScale, 0.28 * rScale, 0.24 * rScale] });
  }

  return { carpals, carpalRadii, fingers, profileScale };
}

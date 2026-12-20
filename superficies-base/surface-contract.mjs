/**
 * Contrato estándar y primitivas matemáticas para superficies físicas progresivas
 * (`superficies-base/surface-contract.mjs`).
 *
 * Unidades: centímetros (cm).
 * Sistema de coordenadas 3D:
 *   +X = lateral izquierdo del paciente (u)
 *   +Y = superior / cefálico (v)
 *   +Z = anterior / normal saliente hacia el operador
 *
 * Toda superficie —desde el Plano Nivel 0 hasta el Tórax AngioTAC real— implementa:
 *   - sampleAt(u, v)          -> SurfaceSample
 *   - projectPoint(worldPt)   -> SurfaceProjection (incluye signedDistanceCm)
 *   - raycast(origin, dir)    -> { t, u, v, sample } | null
 *   - buildMesh()             -> { positions, normals, indices, bounds }
 */

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const cross3 = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const len3 = (a) => Math.hypot(a[0], a[1], a[2]) || 1e-9;
export const norm3 = (a) => {
  const l = len3(a);
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Rotación exacta de Rodrigues del vector `v` alrededor del eje unitario `axis` por `angleRad`. */
export function rotateAroundAxis(v, axis, angleRad) {
  const k = norm3(axis);
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const kdv = dot3(k, v);
  const kxv = cross3(k, v);
  return [
    v[0] * c + kxv[0] * s + k[0] * kdv * (1 - c),
    v[1] * c + kxv[1] * s + k[1] * kdv * (1 - c),
    v[2] * c + kxv[2] * s + k[2] * kdv * (1 - c),
  ];
}

/**
 * Transporte paralelo mínimo de un vector `vec` al rotar la normal superficial de `fromN` a `toN`.
 * Evita torsión espuria al deslizar el transductor sobre superficies curvas.
 */
export function parallelTransport(vec, fromN, toN) {
  const f = norm3(fromN);
  const t = norm3(toN);
  const d = clamp(dot3(f, t), -1, 1);
  if (d > 0.99999) return [...vec];
  const ax = cross3(f, t);
  const axLen = Math.hypot(ax[0], ax[1], ax[2]);
  if (axLen < 1e-7) return [...vec];
  return rotateAroundAxis(vec, [ax[0] / axLen, ax[1] / axLen, ax[2] / axLen], Math.acos(d));
}

/**
 * Clase base abstracta de una superficie física parametrizada en (u, v) cm.
 * Permite que Transductor 150% y Mano 200% funcionen idénticos en Nivel 0..5.
 */
export class BaseSurfaceField {
  constructor(meta) {
    this.id = meta.id;
    this.level = meta.level ?? 0;
    this.label = meta.label || meta.id;
    this.description = meta.description || "";
    this.uMin = meta.uMin ?? -8;
    this.uMax = meta.uMax ?? 8;
    this.vMin = meta.vMin ?? -7;
    this.vMax = meta.vMax ?? 7;
  }

  /** @returns {{ u: number, v: number, point: number[], normal: number[], tangentU: number[], tangentV: number[], tissue: { type: string, label: string, stiffness01: number, maxCompressCm: number, boneCoverage: number, boneBlocked: boolean, acousticQuality: number }, boneClearanceCm: number }} */
  // eslint-disable-next-line no-unused-vars
  sampleAt(u, v) {
    throw new Error(`sampleAt() no implementado en ${this.id}`);
  }

  /** @returns {{ u: number, v: number, point: number[], normal: number[], signedDistanceCm: number, tissue: object, boneClearanceCm: number }} */
  // eslint-disable-next-line no-unused-vars
  projectPoint(worldPt) {
    throw new Error(`projectPoint() no implementado en ${this.id}`);
  }

  /** Raycast genérico por marcha adaptativa si la subclase no provee fórmula cerrada. */
  raycast(rayOrigin, rayDir, { tMin = 0.1, tMax = 60, stepCm = 0.25 } = {}) {
    const dir = norm3(rayDir);
    let prevT = tMin;
    let prevProj = this.projectPoint(add3(rayOrigin, scale3(dir, prevT)));
    let prevD = prevProj.signedDistanceCm;

    for (let t = tMin + stepCm; t <= tMax; t += stepCm) {
      const pt = add3(rayOrigin, scale3(dir, t));
      const proj = this.projectPoint(pt);
      const d = proj.signedDistanceCm;
      if ((prevD >= 0 && d <= 0) || Math.abs(d) < 0.02) {
        // Bisección rápida de 6 pasos (<0.004 cm precisión)
        let lo = prevT;
        let hi = t;
        for (let k = 0; k < 6; k++) {
          const mid = 0.5 * (lo + hi);
          const mProj = this.projectPoint(add3(rayOrigin, scale3(dir, mid)));
          if (mProj.signedDistanceCm > 0) lo = mid;
          else hi = mid;
        }
        const hitT = 0.5 * (lo + hi);
        const hitPt = add3(rayOrigin, scale3(dir, hitT));
        const hitProj = this.projectPoint(hitPt);
        if (
          hitProj.u >= this.uMin - 0.15 &&
          hitProj.u <= this.uMax + 0.15 &&
          hitProj.v >= this.vMin - 0.15 &&
          hitProj.v <= this.vMax + 0.15
        ) {
          return { t: hitT, u: hitProj.u, v: hitProj.v, sample: hitProj };
        }
      }
      prevT = t;
      prevD = d;
    }
    return null;
  }

  /** Pose neutra inicial del transductor sobre el centro de la superficie (u=0, v=0). */
  getNeutralBasePose(u = 0, v = 0) {
    const s = this.sampleAt(u, v);
    const beamDir = norm3([-s.normal[0], -s.normal[1], -s.normal[2]]);
    // Por convención ecográfica base: +markDir apunta hacia +tangentU (izquierda paciente)
    const rawMark = sub3(s.tangentU, scale3(beamDir, dot3(s.tangentU, beamDir)));
    const markDir = norm3(rawMark);
    const planeNormal = norm3(cross3(beamDir, markDir));
    return {
      origin: [...s.point],
      beamDir,
      markDir,
      planeNormal,
      surfaceNormal: [...s.normal],
      u: s.u,
      v: s.v,
    };
  }
}

/**
 * Superficie Nivel 1 — Plano Inclinado (`superficies-base/plano-inclinado.mjs`).
 *
 * Pieza F1-S01 · Extiende `BaseSurfaceField` (mismo contrato que `plano-nivel0.mjs`).
 * CERO dependencias de DOM, Canvas ni WebGL. 100% verificable en Node.
 *
 * Geometría:
 *   Plano rotado un ángulo configurable `angleDeg` ∈ [0°, 45°] alrededor del eje
 *   horizontal +Y (pasa por `(0, 0, zLevel)`):
 *     - `tangentU = [cos(θ), 0, -sin(θ)]`  (+u avanza cuesta abajo)
 *     - `tangentV = [0, 1, 0]`              (eje horizontal de inclinación)
 *     - `normal   = [sin(θ), 0, cos(θ)]`   (normal unitaria saliente, ángulo θ respecto a +Z)
 *   Con `angleDeg = 0°` coincide exactamente con `FlatPlaneSurfaceLevel0`.
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261220r";
import {
  BaseSurfaceField,
  DEG2RAD,
  clamp,
  dot3,
  add3,
  sub3,
  scale3,
  norm3,
} from "./surface-contract.mjs?v=20261220r";

export const INCLINED_PLANE_LIMITS = Object.freeze({
  minAngleDeg: 0,
  maxAngleDeg: 45,
});

export class InclinedPlaneSurfaceLevel1 extends BaseSurfaceField {
  constructor(opts = {}) {
    super({
      id: "nivel1_plano_inclinado",
      level: 1,
      label: "Nivel 1 · Plano Inclinado",
      description:
        "Plano acústico inclinado configurable (0°–45° alrededor de +Y). Permite validar el contacto y deslizamiento del transductor sobre una normal no vertical.",
      uMin: opts.uMin ?? -9.0,
      uMax: opts.uMax ?? 9.0,
      vMin: opts.vMin ?? -7.5,
      vMax: opts.vMax ?? 7.5,
    });
    this.zLevel = opts.zLevel ?? 0.0;
    this.thicknessCm = opts.thicknessCm ?? 2.4;
    this.stiffness01 = opts.stiffness01 ?? 0.24;
    this.maxCompressCm = opts.maxCompressCm ?? 0.75;
    this.boneClearanceCm = opts.boneClearanceCm ?? 4.0;
    this.setAngleDeg(opts.angleDeg ?? 15);
  }

  /** Ajusta el ángulo de inclinación en grados (acotado a [0°, 45°]) y actualiza la base ortonormal. */
  setAngleDeg(deg) {
    const a = clamp(
      Number.isFinite(deg) ? deg : 0,
      INCLINED_PLANE_LIMITS.minAngleDeg,
      INCLINED_PLANE_LIMITS.maxAngleDeg
    );
    this.angleDeg = a;
    const rad = a * DEG2RAD;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    this._cosA = cosA;
    this._sinA = sinA;
    this._tangentU = [cosA, 0, -sinA];
    this._tangentV = [0, 1, 0];
    this._normal = [sinA, 0, cosA];
    this.label = `Nivel 1 · Plano Inclinado (${a}°)`;
    return a;
  }

  sampleAt(uRaw, vRaw) {
    const u = clamp(uRaw, this.uMin, this.uMax);
    const v = clamp(vRaw, this.vMin, this.vMax);
    const point = [
      u * this._cosA,
      v,
      this.zLevel - u * this._sinA,
    ];
    return {
      u,
      v,
      point,
      normal: [...this._normal],
      tangentU: [...this._tangentU],
      tangentV: [...this._tangentV],
      tissue: {
        type: "soft_phantom",
        label: `Fantoma Blando Inclinado (${this.angleDeg}°)`,
        stiffness01: this.stiffness01,
        maxCompressCm: this.maxCompressCm,
        boneCoverage: 0.0,
        boneBlocked: false,
        acousticQuality: 1.0,
      },
      boneClearanceCm: this.boneClearanceCm,
    };
  }

  projectPoint(worldPt) {
    const d = [worldPt[0], worldPt[1], worldPt[2] - this.zLevel];
    const uRaw = dot3(d, this._tangentU);
    const vRaw = dot3(d, this._tangentV);
    const signedDistanceCm = dot3(d, this._normal);
    const s = this.sampleAt(uRaw, vRaw);
    return {
      ...s,
      signedDistanceCm,
    };
  }

  /** Intersección analítica exacta rayo-plano inclinado. Devuelve `null` si es paralelo o fuera de límites. */
  raycast(rayOrigin, rayDir) {
    const d = norm3(rayDir);
    const denom = dot3(d, this._normal);
    if (Math.abs(denom) < 1e-6) return null;

    const planeOrigin = [0, 0, this.zLevel];
    const t = dot3(sub3(planeOrigin, rayOrigin), this._normal) / denom;
    if (t <= 0) return null;

    const hitPt = add3(rayOrigin, scale3(d, t));
    const rel = sub3(hitPt, planeOrigin);
    const u = dot3(rel, this._tangentU);
    const v = dot3(rel, this._tangentV);
    if (u < this.uMin || u > this.uMax || v < this.vMin || v > this.vMax) return null;

    return { t, u, v, sample: this.sampleAt(u, v) };
  }

  /** Construye la malla 3D del bloque fantoma inclinado (cara superior, 4 paredes y base). */
  buildMesh({ segU = 36, segV = 30 } = {}) {
    const pos = [];
    const idx = [];
    const n = this._normal;
    const thickVec = scale3(n, -this.thicknessCm);

    const ptTop = (u, v) => [u * this._cosA, v, this.zLevel - u * this._sinA];
    const ptBot = (u, v) => add3(ptTop(u, v), thickVec);

    // Cara superior (superficie de contacto acústico)
    for (let j = 0; j <= segV; j++) {
      const v = this.vMin + (j / segV) * (this.vMax - this.vMin);
      for (let i = 0; i <= segU; i++) {
        const u = this.uMin + (i / segU) * (this.uMax - this.uMin);
        pos.push(...ptTop(u, v));
      }
    }
    const stride = segU + 1;
    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = j * stride + i;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }

    // Paredes laterales y base del bloque
    const corners = [
      ptTop(this.uMin, this.vMin),
      ptTop(this.uMax, this.vMin),
      ptTop(this.uMax, this.vMax),
      ptTop(this.uMin, this.vMax),
      ptBot(this.uMin, this.vMin),
      ptBot(this.uMax, this.vMin),
      ptBot(this.uMax, this.vMax),
      ptBot(this.uMin, this.vMax),
    ];
    const baseV = pos.length / 3;
    for (const c of corners) pos.push(...c);
    idx.push(
      baseV + 0, baseV + 4, baseV + 5, baseV + 0, baseV + 5, baseV + 1,
      baseV + 1, baseV + 5, baseV + 6, baseV + 1, baseV + 6, baseV + 2,
      baseV + 2, baseV + 6, baseV + 7, baseV + 2, baseV + 7, baseV + 3,
      baseV + 3, baseV + 7, baseV + 4, baseV + 3, baseV + 4, baseV + 0,
      baseV + 4, baseV + 7, baseV + 6, baseV + 4, baseV + 6, baseV + 5
    );

    const positions = new Float32Array(pos);
    const indices = new Uint32Array(idx);
    return {
      positions,
      indices,
      normals: computeVertexNormals(positions, indices),
      bounds: computeBounds(positions),
    };
  }
}

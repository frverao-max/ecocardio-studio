/**
 * Superficie Nivel 5 — Piel Deformable (`superficies-base/deformable.mjs`).
 *
 * Pieza F1-S05 · Extiende `BaseSurfaceField` con indentación local reversible de
 * soporte compacto (`w(r) = (1 - (r/R)²)²` para `r < R`, y `0` exacto para `r ≥ R`).
 * CERO dependencias de DOM, Canvas ni WebGL. 100% verificable en Node.
 *
 * Parámetros físicos del simulador:
 *   - `stiffness01 = 0.28`        → PENDIENTE DE VERIFICAR (valor heurístico de pared blanda)
 *   - `maxCompressCm = 0.90`      → PENDIENTE DE VERIFICAR
 *   - `boneClearanceCm = 1.20`    → PENDIENTE DE VERIFICAR
 *   - `periosteumGuardCm = 0.14`  → PENDIENTE DE VERIFICAR (coherente con cinematica-se3.mjs)
 *   - `influenceRadiusCm = 3.00`  → soporte compacto exacto exigido por F1-S05 (0 a > 3 cm)
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261220v";
import {
  BaseSurfaceField,
  clamp,
  dot3,
  add3,
  sub3,
  scale3,
  norm3,
} from "./surface-contract.mjs?v=20261220v";

export const DEFORMABLE_DEFAULTS = Object.freeze({
  stiffness01: 0.28,       // PENDIENTE DE VERIFICAR
  maxCompressCm: 0.90,     // PENDIENTE DE VERIFICAR
  boneClearanceCm: 1.20,   // PENDIENTE DE VERIFICAR
  periosteumGuardCm: 0.14, // PENDIENTE DE VERIFICAR
  influenceRadiusCm: 3.0,  // Soporte compacto F1-S05
});

function evalKernelAndDerivs(u, v, centerU, centerV, R) {
  const du = u - centerU;
  const dv = v - centerV;
  const r2 = du * du + dv * dv;
  const R2 = R * R;
  if (r2 >= R2) {
    return { w: 0, dwdu: 0, dwdv: 0, d2wdu2: 0, d2wdv2: 0 };
  }
  const invR2 = 1 / R2;
  const t = 1 - r2 * invR2;
  const w = t * t;
  const dwdu = -4 * t * du * invR2;
  const dwdv = -4 * t * dv * invR2;
  const d2wdu2 = (-4 * t + 8 * du * du * invR2) * invR2;
  const d2wdv2 = (-4 * t + 8 * dv * dv * invR2) * invR2;
  return { w, dwdu, dwdv, d2wdu2, d2wdv2 };
}

export class DeformableSkinSurfaceLevel5 extends BaseSurfaceField {
  constructor(opts = {}) {
    super({
      id: "nivel5_deformable",
      level: 5,
      label: "Nivel 5 · Piel Deformable",
      description:
        "Superficie blanda de soporte compacto (R = 3 cm) que se hunde según la rigidez tisular (stiffness01) respetando el tope óseo y vuelve a z = 0 al soltar.",
      uMin: opts.uMin ?? -9.0,
      uMax: opts.uMax ?? 9.0,
      vMin: opts.vMin ?? -7.5,
      vMax: opts.vMax ?? 7.5,
    });
    this.zLevel = opts.zLevel ?? 0.0;
    this.thicknessCm = opts.thicknessCm ?? 2.4;
    this.stiffness01 = clamp(opts.stiffness01 ?? DEFORMABLE_DEFAULTS.stiffness01, 0, 1);
    this.maxCompressCm = opts.maxCompressCm ?? DEFORMABLE_DEFAULTS.maxCompressCm;
    this.boneClearanceCm = opts.boneClearanceCm ?? DEFORMABLE_DEFAULTS.boneClearanceCm;
    this.periosteumGuardCm = opts.periosteumGuardCm ?? DEFORMABLE_DEFAULTS.periosteumGuardCm;
    this.influenceRadiusCm = opts.influenceRadiusCm ?? DEFORMABLE_DEFAULTS.influenceRadiusCm;

    this.centerU = 0;
    this.centerV = 0;
    this.compressPct = 0;
    this.depthCm = 0;
  }

  /** Profundidad máxima permitida por el tope óseo cortical. */
  getBoneCapCm() {
    return Math.max(0.12, this.boneClearanceCm - this.periosteumGuardCm);
  }

  /** Aplica una compresión localizada en (centerU, centerV), acotada por rigidez y tope óseo. */
  setIndentation({ centerU = 0, centerV = 0, compressPct = 0 } = {}) {
    this.centerU = clamp(centerU, this.uMin, this.uMax);
    this.centerV = clamp(centerV, this.vMin, this.vMax);
    this.compressPct = clamp(compressPct, 0, 100);
    const rawDepth = (this.compressPct / 100) * this.maxCompressCm * (1 - this.stiffness01);
    this.depthCm = Math.min(rawDepth, this.getBoneCapCm());
    return this.depthCm;
  }

  /** Libera completamente la compresión; la piel vuelve exactamente a su forma de reposo. */
  releaseIndentation() {
    this.compressPct = 0;
    this.depthCm = 0;
    return 0;
  }

  /** Hundimiento local positivo (cm) en (u, v); exactamente 0 a distancia ≥ influenceRadiusCm. */
  getDeformationCmAt(u, v) {
    if (this.depthCm <= 0) return 0;
    const { w } = evalKernelAndDerivs(u, v, this.centerU, this.centerV, this.influenceRadiusCm);
    return this.depthCm * w;
  }

  _evalHeightAndDerivs(u, v, centerU = this.centerU, centerV = this.centerV, depthCm = this.depthCm) {
    if (depthCm <= 0) {
      return { z: this.zLevel, dzdu: 0, dzdv: 0, d2zdu2: 0, d2zdv2: 0 };
    }
    const { w, dwdu, dwdv, d2wdu2, d2wdv2 } = evalKernelAndDerivs(
      u,
      v,
      centerU,
      centerV,
      this.influenceRadiusCm
    );
    return {
      z: this.zLevel - depthCm * w,
      dzdu: -depthCm * dwdu,
      dzdv: -depthCm * dwdv,
      d2zdu2: -depthCm * d2wdu2,
      d2zdv2: -depthCm * d2wdv2,
    };
  }

  sampleAt(uRaw, vRaw) {
    const u = clamp(uRaw, this.uMin, this.uMax);
    const v = clamp(vRaw, this.vMin, this.vMax);
    const { z, dzdu, dzdv } = this._evalHeightAndDerivs(u, v);
    const tangentU = norm3([1, 0, dzdu]);
    const tangentV = norm3([0, 1, dzdv]);
    const normal = norm3([-dzdu || 0, -dzdv || 0, 1]);
    return {
      u,
      v,
      point: [u, v, z],
      normal,
      tangentU,
      tangentV,
      tissue: {
        type: "deformable_soft",
        label: "Piel Deformable (Nivel 5)",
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
    if (this.depthCm <= 0) {
      const u = clamp(worldPt[0], this.uMin, this.uMax);
      const v = clamp(worldPt[1], this.vMin, this.vMax);
      const s = this.sampleAt(u, v);
      return { ...s, signedDistanceCm: worldPt[2] - this.zLevel };
    }

    let u = clamp(worldPt[0], this.uMin, this.uMax);
    let v = clamp(worldPt[1], this.vMin, this.vMax);
    const distSq = (uu, vv) => {
      const { z } = this._evalHeightAndDerivs(uu, vv);
      const dx = uu - worldPt[0];
      const dy = vv - worldPt[1];
      const dz = z - worldPt[2];
      return dx * dx + dy * dy + dz * dz;
    };

    for (let iter = 0; iter < 12; iter++) {
      const { z, dzdu, dzdv, d2zdu2, d2zdv2 } = this._evalHeightAndDerivs(u, v);
      const errU = u - worldPt[0];
      const errV = v - worldPt[1];
      const errZ = z - worldPt[2];
      const gu = errU + errZ * dzdu;
      const gv = errV + errZ * dzdv;
      const huu = Math.max(0.25, 1 + dzdu * dzdu + errZ * d2zdu2);
      const hvv = Math.max(0.25, 1 + dzdv * dzdv + errZ * d2zdv2);
      const rawDu = -gu / huu;
      const rawDv = -gv / hvv;
      if (Math.abs(rawDu) < 1e-7 && Math.abs(rawDv) < 1e-7) break;

      const curD2 = errU * errU + errV * errV + errZ * errZ;
      let step = 1.0;
      let accepted = false;
      for (let ls = 0; ls < 6; ls++) {
        const nu = clamp(u + rawDu * step, this.uMin, this.uMax);
        const nv = clamp(v + rawDv * step, this.vMin, this.vMax);
        if (distSq(nu, nv) <= curD2 + 1e-12) {
          u = nu;
          v = nv;
          accepted = true;
          break;
        }
        step *= 0.5;
      }
      if (!accepted) break;
    }

    const s = this.sampleAt(u, v);
    const signedDistanceCm = dot3(sub3(worldPt, s.point), s.normal);
    return { ...s, signedDistanceCm };
  }

  raycast(rayOrigin, rayDir, { tMin = 0.05, tMax = 72, stepCm = 0.12 } = {}) {
    const d = norm3(rayDir);
    if (this.depthCm <= 0) {
      if (Math.abs(d[2]) < 1e-6) return null;
      const t = (this.zLevel - rayOrigin[2]) / d[2];
      if (t <= 0) return null;
      const u = rayOrigin[0] + d[0] * t;
      const v = rayOrigin[1] + d[1] * t;
      if (u < this.uMin || u > this.uMax || v < this.vMin || v > this.vMax) return null;
      return { t, u, v, sample: this.sampleAt(u, v) };
    }

    let prevT = tMin;
    let prevD = this.projectPoint(add3(rayOrigin, scale3(d, prevT))).signedDistanceCm;
    for (let t = tMin + stepCm; t <= tMax; t += stepCm) {
      const pt = add3(rayOrigin, scale3(d, t));
      const dist = this.projectPoint(pt).signedDistanceCm;
      if ((prevD >= 0 && dist <= 0) || Math.abs(dist) < 1e-3) {
        let lo = prevT;
        let hi = t;
        for (let k = 0; k < 16; k++) {
          const mid = 0.5 * (lo + hi);
          const mD = this.projectPoint(add3(rayOrigin, scale3(d, mid))).signedDistanceCm;
          if (mD > 0) lo = mid;
          else hi = mid;
        }
        const hitT = 0.5 * (lo + hi);
        const hitPt = add3(rayOrigin, scale3(d, hitT));
        const proj = this.projectPoint(hitPt);
        const residual = Math.hypot(
          hitPt[0] - proj.point[0],
          hitPt[1] - proj.point[1],
          hitPt[2] - proj.point[2]
        );
        if (residual < 0.05) {
          return { t: hitT, u: proj.u, v: proj.v, sample: proj };
        }
      }
      prevT = t;
      prevD = dist;
    }
    return null;
  }

  /** Construye malla sólida con una deformación arbitraria (útil para el dimple visual en vivo sin afectar al solver). */
  buildDeformedMesh({
    centerU = this.centerU,
    centerV = this.centerV,
    depthCm = this.depthCm,
    segU = 48,
    segV = 40,
  } = {}) {
    const pos = [];
    const idx = [];
    const stride = segU + 1;
    const layerVerts = (segU + 1) * (segV + 1);
    const zBot = this.zLevel - this.thicknessCm;

    for (let layer = 0; layer < 2; layer++) {
      for (let j = 0; j <= segV; j++) {
        const v = this.vMin + (j / segV) * (this.vMax - this.vMin);
        for (let i = 0; i <= segU; i++) {
          const u = this.uMin + (i / segU) * (this.uMax - this.uMin);
          if (layer === 0) {
            const { z } = this._evalHeightAndDerivs(u, v, centerU, centerV, depthCm);
            pos.push(u, v, z);
          } else {
            pos.push(u, v, zBot);
          }
        }
      }
    }

    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = j * stride + i;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }
    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = layerVerts + j * stride + i;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        idx.push(a, d, b, a, c, d);
      }
    }
    for (let i = 0; i < segU; i++) {
      const a0 = i, b0 = i + 1, a1 = layerVerts + i, b1 = layerVerts + i + 1;
      idx.push(a0, a1, b1, a0, b1, b0);
      const off = segV * stride;
      const c0 = off + i, d0 = off + i + 1, c1 = layerVerts + off + i, d1 = layerVerts + off + i + 1;
      idx.push(c0, d0, d1, c0, d1, c1);
    }
    for (let j = 0; j < segV; j++) {
      const a0 = j * stride, c0 = (j + 1) * stride;
      const a1 = layerVerts + a0, c1 = layerVerts + c0;
      idx.push(a0, c0, c1, a0, c1, a1);
      const b0 = j * stride + segU, d0 = (j + 1) * stride + segU;
      const b1 = layerVerts + b0, d1 = layerVerts + d0;
      idx.push(b0, b1, d1, b0, d1, d0);
    }

    const positions = new Float32Array(pos);
    const indices = new Uint32Array(idx);
    return {
      positions,
      indices,
      normals: computeVertexNormals(positions, indices),
      bounds: computeBounds(positions),
    };
  }

  buildMesh(opts = {}) {
    return this.buildDeformedMesh({
      centerU: this.centerU,
      centerV: this.centerV,
      depthCm: this.depthCm,
      segU: opts.segU ?? 48,
      segV: opts.segV ?? 40,
    });
  }
}

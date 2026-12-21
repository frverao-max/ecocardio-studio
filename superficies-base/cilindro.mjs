/**
 * Superficie Nivel 3 — Cilíndrica / 1 Eje (`superficies-base/cilindro.mjs`).
 *
 * Pieza F1-S03 · Migración fiel de `ParametricSurfaceField("cylinder")`
 * (`superficie-torax/surface-sandbox.mjs`) al contrato `BaseSurfaceField`.
 * CERO dependencias de DOM, Canvas ni WebGL. 100% verificable en Node.
 *
 * Desplazamiento vertical respecto de la versión antigua (`surface-sandbox.mjs`):
 *   - Fórmula original: `R = 5.4 cm`, centro en `z = 0.2 cm`, `u = longitud de arco`,
 *     `θ = clamp(u / R, -1.34, 1.34)`, `punto = [R·sin(θ), v, 0.2 + R·cos(θ)]`.
 *   - Desplazamiento por defecto en este módulo: `CYLINDER_DEFAULT_Z_OFFSET_CM = -5.6`
 *     (configurable mediante `opts.zOffsetCm`), para situar el ápice anterior
 *     `(u = 0, v = 0)` exactamente en `z = 0.0 cm` del laboratorio (`centerZCm = -5.4 cm`),
 *     siguiendo el mismo criterio de `superficies-base/ondulada.mjs` sin alterar la
 *     curvatura, longitud de arco, normales ni clasificación tisular.
 *   - Para recuperar las coordenadas exactas de la versión antigua basta evaluar con
 *     `{ zOffsetCm: 0 }` o restar `surface.zOffsetCm` a `point[2]`.
 *
 * Nota sobre la normal en los bordes `|u| = 7.0`:
 *   - Este módulo calcula la normal radial analítica exacta `[sin(θ), 0, cos(θ)]`.
 *   - En la versión antigua (`surface-sandbox.mjs`), `evaluateAt` usa diferencias finitas
 *     con `du = 0.14` truncadas en el borde, lo que introduce un sesgo de cuerda de ~0.74°
 *     exactamente en `|u| = 7.0`.
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261220t";
import {
  BaseSurfaceField,
  clamp,
  dot3,
  add3,
  sub3,
  scale3,
  norm3,
} from "./surface-contract.mjs?v=20261220t";

export const CYLINDER_RADIUS_CM = 5.4;
export const CYLINDER_LEGACY_CENTER_Z_CM = 0.2;
export const CYLINDER_MAX_THETA_RAD = 1.34;
export const CYLINDER_DEFAULT_Z_OFFSET_CM = -5.6;

function buildCoreCylinderMesh(xCenter, yHalf, zCenter, rx, rz, segs = 22) {
  const pos = [];
  const idx = [];
  for (let iy = 0; iy <= 1; iy++) {
    const y = iy === 0 ? -yHalf : yHalf;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pos.push(xCenter + Math.cos(a) * rx, y, zCenter + Math.sin(a) * rz);
    }
  }
  const stride = segs + 1;
  for (let i = 0; i < segs; i++) {
    const a = i;
    const b = i + 1;
    const c = stride + i;
    const d = stride + i + 1;
    idx.push(a, c, b, b, c, d);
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

export class CylinderSurfaceLevel3 extends BaseSurfaceField {
  constructor(opts = {}) {
    super({
      id: "nivel3_cilindro",
      level: 3,
      label: "Nivel 3 · Cilíndrica (1 Eje)",
      description:
        "Curvatura circular constante tipo antebrazo/cuello (R = 5.4 cm). Migrada de surface-sandbox.mjs al contrato BaseSurfaceField.",
      uMin: opts.uMin ?? -7.0,
      uMax: opts.uMax ?? 7.0,
      vMin: opts.vMin ?? -8.6,
      vMax: opts.vMax ?? 8.6,
    });
    this.radiusCm = opts.radiusCm ?? CYLINDER_RADIUS_CM;
    this.maxThetaRad = opts.maxThetaRad ?? CYLINDER_MAX_THETA_RAD;
    this.zOffsetCm = opts.zOffsetCm ?? CYLINDER_DEFAULT_Z_OFFSET_CM;
    this.centerZCm = (opts.legacyCenterZCm ?? CYLINDER_LEGACY_CENTER_Z_CM) + this.zOffsetCm;
    this.thicknessCm = opts.thicknessCm ?? 0.85;
  }

  classifyTissueAt(u) {
    const absU = Math.abs(u);
    return {
      type: "intercostal",
      label: absU < 2.2 ? "Cara anterior cilíndrica" : "Curvatura lateral cilíndrica",
      boneCoverage: 0,
      boneBlocked: false,
      boneClearanceCm: 2.2,
      maxCompressCm: 0.72,
      stiffness01: 0.26,
      acousticQuality: 0.92,
      acousticWindowQuality01: 0.92,
      shortTag: `Cilindro (arco ${u >= 0 ? "+" : ""}${u.toFixed(1)} cm)`,
    };
  }

  sampleAt(uRaw, vRaw) {
    const u = clamp(uRaw, this.uMin, this.uMax);
    const v = clamp(vRaw, this.vMin, this.vMax);
    const theta = clamp(u / this.radiusCm, -this.maxThetaRad, this.maxThetaRad);
    const s = Math.sin(theta);
    const c = Math.cos(theta);

    const point = [this.radiusCm * s, v, this.centerZCm + this.radiusCm * c];
    const normal = [s, 0, c];
    const tangentU = [c, 0, -s];
    const tangentV = [0, 1, 0];
    const tissue = this.classifyTissueAt(u);

    return {
      u,
      v,
      point,
      normal,
      tangentU,
      tangentV,
      tissue,
      boneClearanceCm: tissue.boneClearanceCm,
    };
  }

  projectPoint(worldPt) {
    const thetaRaw = Math.atan2(worldPt[0], worldPt[2] - this.centerZCm);
    const thetaMin = Math.max(-this.maxThetaRad, this.uMin / this.radiusCm);
    const thetaMax = Math.min(this.maxThetaRad, this.uMax / this.radiusCm);
    const theta = clamp(thetaRaw, thetaMin, thetaMax);
    const u = clamp(theta * this.radiusCm, this.uMin, this.uMax);
    const v = clamp(worldPt[1], this.vMin, this.vMax);

    const sample = this.sampleAt(u, v);
    const signedDistanceCm = dot3(sub3(worldPt, sample.point), sample.normal);
    return {
      ...sample,
      signedDistanceCm,
    };
  }

  raycast(rayOrigin, rayDir, { tMin = 0.05, tMax = 72 } = {}) {
    const d = norm3(rayDir);
    const ox = rayOrigin[0];
    const ozc = rayOrigin[2] - this.centerZCm;
    const R = this.radiusCm;

    const A = d[0] * d[0] + d[2] * d[2];
    if (A < 1e-12) return null;

    const B = 2 * (ox * d[0] + ozc * d[2]);
    const C = ox * ox + ozc * ozc - R * R;
    const disc = B * B - 4 * A * C;
    if (disc < 0) return null;

    const sqrtDisc = Math.sqrt(disc);
    const roots = [(-B - sqrtDisc) / (2 * A), (-B + sqrtDisc) / (2 * A)];
    const eps = 1e-6;

    for (const t of roots) {
      if (t < tMin || t > tMax) continue;
      const hitPt = add3(rayOrigin, scale3(d, t));
      if (hitPt[1] < this.vMin - eps || hitPt[1] > this.vMax + eps) continue;

      const theta = Math.atan2(hitPt[0], hitPt[2] - this.centerZCm);
      if (theta < -this.maxThetaRad - eps || theta > this.maxThetaRad + eps) continue;

      const u = theta * R;
      if (u < this.uMin - eps || u > this.uMax + eps) continue;

      const sample = this.sampleAt(u, hitPt[1]);
      return {
        t,
        u: sample.u,
        v: sample.v,
        sample: {
          ...sample,
          signedDistanceCm: dot3(sub3(hitPt, sample.point), sample.normal),
        },
      };
    }

    return null;
  }

  /** Construye el bloque sólido curvo (cara exterior, interior y 4 paredes laterales). */
  buildMesh({ segU = 48, segV = 34 } = {}) {
    const pos = [];
    const idx = [];
    const stride = segU + 1;
    const layerVerts = (segU + 1) * (segV + 1);

    for (let layer = 0; layer < 2; layer++) {
      for (let j = 0; j <= segV; j++) {
        const v = this.vMin + (j / segV) * (this.vMax - this.vMin);
        for (let i = 0; i <= segU; i++) {
          const u = this.uMin + (i / segU) * (this.uMax - this.uMin);
          const s = this.sampleAt(u, v);
          const p = layer === 0 ? s.point : sub3(s.point, scale3(s.normal, this.thicknessCm));
          pos.push(p[0], p[1], p[2]);
        }
      }
    }

    // Cara exterior
    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = j * stride + i;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }
    // Cara interior (invertida)
    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = layerVerts + j * stride + i;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        idx.push(a, d, b, a, c, d);
      }
    }
    // Paredes laterales
    for (let i = 0; i < segU; i++) {
      // Borde vMin
      const a0 = i, b0 = i + 1, a1 = layerVerts + i, b1 = layerVerts + i + 1;
      idx.push(a0, a1, b1, a0, b1, b0);
      // Borde vMax
      const off = segV * stride;
      const c0 = off + i, d0 = off + i + 1, c1 = layerVerts + off + i, d1 = layerVerts + off + i + 1;
      idx.push(c0, d0, d1, c0, d1, c1);
    }
    for (let j = 0; j < segV; j++) {
      // Borde uMin
      const a0 = j * stride, c0 = (j + 1) * stride;
      const a1 = layerVerts + a0, c1 = layerVerts + c0;
      idx.push(a0, c0, c1, a0, c1, a1);
      // Borde uMax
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

  /** Construye el eje óseo central cilíndrico (referencia anatómica interna). */
  buildSubsurfaceCoreMesh() {
    return {
      id: "cylinder_core",
      label: "Eje Óseo Central (Cilindro)",
      mesh: buildCoreCylinderMesh(0, 8.0, this.centerZCm, 1.35, 1.35, 22),
    };
  }
}

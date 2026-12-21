/**
 * Superficie Nivel 4 — Cúpula / Casquete Esférico (`superficies-base/cupula.mjs`).
 *
 * Pieza F1-S04 · Migración fiel de `ParametricSurfaceField("dome")`
 * (`superficie-torax/surface-sandbox.mjs`) al contrato `BaseSurfaceField`.
 * CERO dependencias de DOM, Canvas ni WebGL. 100% verificable en Node.
 *
 * Desplazamiento vertical respecto de la versión antigua (`surface-sandbox.mjs`):
 *   - Fórmula original: `R = 11.2 cm`, centro en `z = -5.4 cm`, `u = x`, `v = y`,
 *     radio horizontal limitado a `7.4 cm` (`scale = r > 7.4 ? 7.4 / r : 1`),
 *     `z = -5.4 + sqrt(max(4, R² - x² - y²))`.
 *   - Desplazamiento por defecto en este módulo: `DOME_DEFAULT_Z_OFFSET_CM = -5.8`
 *     (configurable mediante `opts.zOffsetCm`), para situar el ápice `(0, 0)`
 *     exactamente en `z = 0.0 cm` del laboratorio (`centerZCm = -11.2 cm`),
 *     siguiendo el mismo criterio de `ondulada.mjs` y `cilindro.mjs` sin alterar la
 *     curvatura, simetría, normales ni clasificación tisular.
 *   - Para recuperar las coordenadas exactas de la versión antigua basta evaluar con
 *     `{ zOffsetCm: 0 }` o restar `surface.zOffsetCm` a `point[2]`.
 *
 * Nota sobre la normal en esquinas proyectadas (`hypot(u, v) > 7.4 cm`):
 *   - Este módulo calcula la normal radial esférica analítica exacta `[x, y, dz] / R`.
 *   - En la versión antigua (`surface-sandbox.mjs`), `evaluateAt` usa diferencias
 *     finitas `du = dv = 0.14` que degeneran al proyectar ambas muestras sobre el mismo
 *     borde circular (`r > 7.4 cm`).
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261220u";
import {
  BaseSurfaceField,
  clamp,
  dot3,
  add3,
  sub3,
  scale3,
  cross3,
  norm3,
} from "./surface-contract.mjs?v=20261220u";

export const DOME_RADIUS_CM = 11.2;
export const DOME_LEGACY_CENTER_Z_CM = -5.4;
export const DOME_MAX_HORIZ_RADIUS_CM = 7.4;
export const DOME_DEFAULT_Z_OFFSET_CM = -5.8;

export class DomeSurfaceLevel4 extends BaseSurfaceField {
  constructor(opts = {}) {
    super({
      id: "nivel4_cupula",
      level: 4,
      label: "Nivel 4 · Cúpula (Doble Curva)",
      description:
        "Superficie esférica curva simultáneamente en X e Y (R = 11.2 cm). Migrada de surface-sandbox.mjs al contrato BaseSurfaceField.",
      uMin: opts.uMin ?? -6.8,
      uMax: opts.uMax ?? 6.8,
      vMin: opts.vMin ?? -6.8,
      vMax: opts.vMax ?? 6.8,
    });
    this.radiusCm = opts.radiusCm ?? DOME_RADIUS_CM;
    this.maxHorizRadiusCm = opts.maxHorizRadiusCm ?? DOME_MAX_HORIZ_RADIUS_CM;
    this.zOffsetCm = opts.zOffsetCm ?? DOME_DEFAULT_Z_OFFSET_CM;
    this.centerZCm = (opts.legacyCenterZCm ?? DOME_LEGACY_CENTER_Z_CM) + this.zOffsetCm;
    this.thicknessCm = opts.thicknessCm ?? 0.85;
  }

  classifyTissueAt(u, v) {
    const r = Math.hypot(u, v);
    return {
      type: "intercostal",
      label: r < 2.2 ? "Ápice de cúpula" : "Pendiente esférica (2 ejes)",
      boneCoverage: 0,
      boneBlocked: false,
      boneClearanceCm: 2.2,
      maxCompressCm: 0.74,
      stiffness01: 0.26,
      acousticQuality: 0.92,
      acousticWindowQuality01: 0.92,
      shortTag: `Cúpula (r = ${r.toFixed(1)} cm)`,
    };
  }

  sampleAt(uRaw, vRaw) {
    const u = clamp(uRaw, this.uMin, this.uMax);
    const v = clamp(vRaw, this.vMin, this.vMax);
    const r2 = u * u + v * v;
    const maxR = this.maxHorizRadiusCm;
    const sc = r2 > maxR * maxR ? maxR / Math.sqrt(r2) : 1;
    const x = u * sc;
    const y = v * sc;
    const dz = Math.sqrt(Math.max(4.0, this.radiusCm * this.radiusCm - x * x - y * y));
    const z = this.centerZCm + dz;

    const normal = norm3([x, y, dz]);
    const tangentU = norm3(sub3([1, 0, 0], scale3(normal, normal[0])));
    const tangentV = norm3(cross3(normal, tangentU));
    const tissue = this.classifyTissueAt(u, v);

    return {
      u,
      v,
      point: [x, y, z],
      normal,
      tangentU,
      tangentV,
      tissue,
      boneClearanceCm: tissue.boneClearanceCm,
    };
  }

  projectPoint(worldPt) {
    const dx = worldPt[0];
    const dy = worldPt[1];
    const dz = worldPt[2] - this.centerZCm;
    const dist = Math.hypot(dx, dy, dz) || 1e-9;

    const sx = (dx / dist) * this.radiusCm;
    const sy = (dy / dist) * this.radiusCm;
    const rXY = Math.hypot(sx, sy);
    const sc = rXY > this.maxHorizRadiusCm ? this.maxHorizRadiusCm / rXY : 1;
    const u = clamp(sx * sc, this.uMin, this.uMax);
    const v = clamp(sy * sc, this.vMin, this.vMax);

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
    const oy = rayOrigin[1];
    const ozc = rayOrigin[2] - this.centerZCm;
    const R = this.radiusCm;

    const A = dot3(d, d);
    const B = 2 * (ox * d[0] + oy * d[1] + ozc * d[2]);
    const C = ox * ox + oy * oy + ozc * ozc - R * R;
    const disc = B * B - 4 * A * C;
    if (disc < 0) return null;

    const sqrtDisc = Math.sqrt(disc);
    const roots = [(-B - sqrtDisc) / (2 * A), (-B + sqrtDisc) / (2 * A)];
    const eps = 1e-6;

    for (const t of roots) {
      if (t < tMin || t > tMax) continue;
      const hitPt = add3(rayOrigin, scale3(d, t));
      if (hitPt[2] < this.centerZCm + 2.0 - eps) continue;
      if (Math.hypot(hitPt[0], hitPt[1]) > this.maxHorizRadiusCm + eps) continue;
      if (hitPt[0] < this.uMin - eps || hitPt[0] > this.uMax + eps) continue;
      if (hitPt[1] < this.vMin - eps || hitPt[1] > this.vMax + eps) continue;

      const sample = this.sampleAt(hitPt[0], hitPt[1]);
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

  /** Construye el casquete esférico sólido (cara exterior, interior y 4 bordes). */
  buildMesh({ segU = 44, segV = 44 } = {}) {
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
}

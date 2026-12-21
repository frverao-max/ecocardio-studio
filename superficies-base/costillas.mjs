/**
 * Superficie Nivel 6 — Costillas y Espacios Intercostales (`superficies-base/costillas.mjs`).
 *
 * Pieza F1-S06 · Extiende `BaseSurfaceField`: plano z = 0 con bandas periódicas de hueso
 * (costillas) y ventanas blandas (espacios intercostales, EIC).
 * CERO dependencias de DOM, Canvas ni WebGL. 100% verificable en Node.
 *
 * Fuentes anatómicas (verificadas en PubMed):
 *   - Kim YS, Park MJ, Rhim H, Lee MW, Lim HK. "Sonographic analysis of the intercostal
 *     spaces for the application of high-intensity focused ultrasound therapy to the liver."
 *     AJR Am J Roentgenol. 2014;203(1):201-8. doi:10.2214/AJR.13.11744 (PMID: 24951216).
 *     (n = 466 adultos, línea axilar anterior derecha inferior: EIC = 18.3 ± 3.4 mm a
 *     19.7 ± 3.7 mm; ancho costal adyacente = 14.5 ± 2.3 mm a 15.2 ± 2.3 mm).
 *   - Valores usados en este modelo:
 *     * `RIB_WIDTH_CM = 1.45` (14.5 mm, dentro del rango Kim 2014)
 *     * `INTERCOSTAL_WIDTH_CM = 1.85` (18.5 mm, dentro del rango Kim 2014)
 *     * `RIB_PITCH_CM = 3.30` (1.45 + 1.85 cm)
 *   - Nota: las medidas precordiales específicas de 3.º–5.º EIC y los parámetros mecánicos
 *     (`stiffness01`, `boneClearanceCm`, `maxCompressCm`, `acousticQuality`) quedan
 *     PENDIENTE DE VERIFICAR.
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261220w";
import { BaseSurfaceField, clamp, norm3 } from "./surface-contract.mjs?v=20261220w";

export const RIB_WIDTH_CM = 1.45;         // Kim 2014 (PMID 24951216) — EIC inf. ant.
export const INTERCOSTAL_WIDTH_CM = 1.85; // Kim 2014 (PMID 24951216) — EIC inf. ant.
export const RIB_PITCH_CM = RIB_WIDTH_CM + INTERCOSTAL_WIDTH_CM; // 3.30 cm

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

function buildRibBarMesh(xCenter, yHalf, zCenter, rx, rz, segs = 20) {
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

export class RibsPlaneSurfaceLevel6 extends BaseSurfaceField {
  constructor(opts = {}) {
    super({
      id: "nivel6_costillas",
      level: 6,
      label: "Nivel 6 · Costillas y EIC",
      description:
        "Plano acústico con bandas periódicas de costillas (1.45 cm) y espacios intercostales (1.85 cm) para probar ventanas óseas y bloqueo de sondas anchas.",
      uMin: opts.uMin ?? -9.0,
      uMax: opts.uMax ?? 9.0,
      vMin: opts.vMin ?? -7.5,
      vMax: opts.vMax ?? 7.5,
    });
    this.zLevel = opts.zLevel ?? 0.0;
    this.thicknessCm = opts.thicknessCm ?? 2.2;
    this.ribWidthCm = opts.ribWidthCm ?? RIB_WIDTH_CM;
    this.intercostalWidthCm = opts.intercostalWidthCm ?? INTERCOSTAL_WIDTH_CM;
    this.pitchCm = this.ribWidthCm + this.intercostalWidthCm;
    this.transitionCm = opts.transitionCm ?? 0.04;
  }

  /** Distancia horizontal absoluta al centro de la costilla más cercana (costillas en ±0.5·P, ±1.5·P, ...). */
  distanceToNearestRibCenter(u) {
    const shifted = u - 0.5 * this.pitchCm;
    const nearestK = Math.round(shifted / this.pitchCm);
    const ribCenter = (nearestK + 0.5) * this.pitchCm;
    return Math.abs(u - ribCenter);
  }

  classifyTissueAt(u) {
    const halfRib = this.ribWidthCm * 0.5;
    const dist = this.distanceToNearestRibCenter(u);
    const boneCoverage = 1 - smoothstep(halfRib - this.transitionCm, halfRib + this.transitionCm, dist);
    const isRib = boneCoverage >= 0.5;

    if (isRib) {
      return {
        type: "rib",
        label: "Costilla (tope óseo)",
        boneCoverage,
        boneBlocked: true,
        boneClearanceCm: 0.28,  // PENDIENTE DE VERIFICAR
        maxCompressCm: 0.14,    // PENDIENTE DE VERIFICAR
        stiffness01: 0.95,      // PENDIENTE DE VERIFICAR
        acousticQuality: 0.10,  // PENDIENTE DE VERIFICAR
        acousticWindowQuality01: 0.10,
      };
    }

    return {
      type: "intercostal",
      label: "Espacio intercostal (ventana blanda)",
      boneCoverage,
      boneBlocked: false,
      boneClearanceCm: 2.40,  // PENDIENTE DE VERIFICAR
      maxCompressCm: 0.80,    // PENDIENTE DE VERIFICAR
      stiffness01: 0.22,      // PENDIENTE DE VERIFICAR
      acousticQuality: 0.96,  // PENDIENTE DE VERIFICAR
      acousticWindowQuality01: 0.96,
    };
  }

  sampleAt(uRaw, vRaw) {
    const u = clamp(uRaw, this.uMin, this.uMax);
    const v = clamp(vRaw, this.vMin, this.vMax);
    const tissue = this.classifyTissueAt(u);
    return {
      u,
      v,
      point: [u, v, this.zLevel],
      normal: [0, 0, 1],
      tangentU: [1, 0, 0],
      tangentV: [0, 1, 0],
      tissue,
      boneClearanceCm: tissue.boneClearanceCm,
    };
  }

  projectPoint(worldPt) {
    const u = clamp(worldPt[0], this.uMin, this.uMax);
    const v = clamp(worldPt[1], this.vMin, this.vMax);
    const s = this.sampleAt(u, v);
    return { ...s, signedDistanceCm: worldPt[2] - this.zLevel };
  }

  raycast(rayOrigin, rayDir) {
    const d = norm3(rayDir);
    if (Math.abs(d[2]) < 1e-6) return null;
    const t = (this.zLevel - rayOrigin[2]) / d[2];
    if (t <= 0) return null;
    const u = rayOrigin[0] + d[0] * t;
    const v = rayOrigin[1] + d[1] * t;
    if (u < this.uMin || u > this.uMax || v < this.vMin || v > this.vMax) return null;
    return { t, u, v, sample: this.sampleAt(u, v) };
  }

  buildMesh({ segU = 40, segV = 28 } = {}) {
    const pos = [];
    const idx = [];
    const zTop = this.zLevel;
    const zBot = this.zLevel - this.thicknessCm;
    const stride = segU + 1;

    for (let j = 0; j <= segV; j++) {
      const v = this.vMin + (j / segV) * (this.vMax - this.vMin);
      for (let i = 0; i <= segU; i++) {
        const u = this.uMin + (i / segU) * (this.uMax - this.uMin);
        pos.push(u, v, zTop);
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

    const corners = [
      [this.uMin, this.vMin, zTop],
      [this.uMax, this.vMin, zTop],
      [this.uMax, this.vMax, zTop],
      [this.uMin, this.vMax, zTop],
      [this.uMin, this.vMin, zBot],
      [this.uMax, this.vMin, zBot],
      [this.uMax, this.vMax, zBot],
      [this.uMin, this.vMax, zBot],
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

  /** Construye barras costales subsuperficiales visibles bajo la piel translúcida. */
  buildSubsurfaceRibMeshes() {
    const out = [];
    const halfRib = this.ribWidthCm * 0.5;
    const zRib = this.zLevel - 0.55;
    const yHalf = Math.min(Math.abs(this.vMin), Math.abs(this.vMax)) - 0.3;

    for (let k = -4; k <= 4; k++) {
      const x = (k + 0.5) * this.pitchCm;
      if (x < this.uMin + 0.2 || x > this.uMax - 0.2) continue;
      out.push({
        id: `rib_bar_${k + 4}`,
        label: `Costilla (x=${x.toFixed(2)} cm)`,
        mesh: buildRibBarMesh(x, yHalf, zRib, halfRib, 0.34, 20),
      });
    }
    return out;
  }
}

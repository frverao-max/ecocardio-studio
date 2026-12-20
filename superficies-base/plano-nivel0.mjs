/**
 * Superficie Nivel 0 — Plano Horizontal Perfecto (`superficies-base/plano-nivel0.mjs`).
 *
 * Propósito:
 *   Es el banco de pruebas más básico posible (z = 0, normal constante [0, 0, 1]).
 *   Elimina cualquier curvatura o relieve óseo para aislar, estudiar y validar al 100%:
 *     1. Las 5 maniobras del transductor (Slide, Rotate, Tilt, Rock, Compress) y sus combinaciones.
 *     2. El pivote exacto en piel, el levantamiento geométrico de bordes en Rock y el puenteo de gel.
 *     3. La biomecánica de la mano (pieza por pieza y acoplada al transductor) con apoyo hipotenar/meñique en z = 0.
 *
 * Siguientes niveles (se añadirán solo tras validar y guardar este Nivel 0):
 *   Nivel 1: Plano inclinado (rampa) -> normal no vertical
 *   Nivel 2: Cilindro (1 curvatura)  -> transporte paralelo + antebrazo
 *   Nivel 3: 2 lomas costales        -> tope óseo rígido + gel vs aire
 *   Nivel 4: Cúpula (2 curvaturas)   -> transporte paralelo completo
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261220m";
import { BaseSurfaceField, clamp, norm3 } from "./surface-contract.mjs?v=20261220m";

export class FlatPlaneSurfaceLevel0 extends BaseSurfaceField {
  constructor(opts = {}) {
    super({
      id: "nivel0_plano",
      level: 0,
      label: "Nivel 0 · Plano Horizontal Perfecto",
      description:
        "Superficie acústica plana uniforme (z = 0, normal [0,0,1]). Tejido blando homogéneo para aislar cinemática del transductor y biomecánica de la mano sin distracciones geométricas.",
      uMin: opts.uMin ?? -9.0,
      uMax: opts.uMax ?? 9.0,
      vMin: opts.vMin ?? -7.5,
      vMax: opts.vMax ?? 7.5,
    });
    this.zLevel = opts.zLevel ?? 0.0;
    this.thicknessCm = opts.thicknessCm ?? 2.4;
    this.stiffness01 = opts.stiffness01 ?? 0.24;
    this.maxCompressCm = opts.maxCompressCm ?? 0.75;
    this.boneClearanceCm = opts.boneClearanceCm ?? 4.0; // Sin hueso superficial en Nivel 0
  }

  sampleAt(uRaw, vRaw) {
    const u = clamp(uRaw, this.uMin, this.uMax);
    const v = clamp(vRaw, this.vMin, this.vMax);
    return {
      u,
      v,
      point: [u, v, this.zLevel],
      normal: [0, 0, 1],
      tangentU: [1, 0, 0],
      tangentV: [0, 1, 0],
      tissue: {
        type: "soft_phantom",
        label: "Fantoma Blando Homogéneo (Nivel 0)",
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
    const u = clamp(worldPt[0], this.uMin, this.uMax);
    const v = clamp(worldPt[1], this.vMin, this.vMax);
    const s = this.sampleAt(u, v);
    const signedDistanceCm = worldPt[2] - this.zLevel;
    return {
      ...s,
      signedDistanceCm,
    };
  }

  /** Intersección analítica exacta rayo-plano (z = zLevel). */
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

  /** Construye malla 3D del bloque fantoma plano + rejilla fina de referencia (cada 2 cm). */
  buildMesh({ segU = 36, segV = 30 } = {}) {
    const pos = [];
    const idx = [];
    const zTop = this.zLevel;
    const zBot = this.zLevel - this.thicknessCm;

    // Cara superior (piel/fantoma en z = zTop)
    for (let j = 0; j <= segV; j++) {
      const v = this.vMin + (j / segV) * (this.vMax - this.vMin);
      for (let i = 0; i <= segU; i++) {
        const u = this.uMin + (i / segU) * (this.uMax - this.uMin);
        pos.push(u, v, zTop);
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

    // Paredes laterales y base del bloque para dar lectura clara de volumen y profundidad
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
    // 4 paredes laterales + fondo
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

  /** Construye líneas de cuadrícula de 1 cm sobre z = zLevel + 0.015 para medir Slide exacto. */
  buildGridLines(stepCm = 2.0) {
    const verts = [];
    const z = this.zLevel + 0.015;
    for (let u = Math.ceil(this.uMin / stepCm) * stepCm; u <= this.uMax + 1e-4; u += stepCm) {
      verts.push(u, this.vMin, z, u, this.vMax, z);
    }
    for (let v = Math.ceil(this.vMin / stepCm) * stepCm; v <= this.vMax + 1e-4; v += stepCm) {
      verts.push(this.uMin, v, z, this.uMax, v, z);
    }
    return new Float32Array(verts);
  }
}

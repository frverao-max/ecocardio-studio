/**
 * Superficie Nivel 2 — Ondulada / 2 Lomas Costales (`superficies-base/ondulada.mjs`).
 *
 * Pieza F1-S02 · Migración fiel de `ParametricSurfaceField("wavy")`
 * (`superficie-torax/surface-sandbox.mjs`) al contrato `BaseSurfaceField`.
 * CERO dependencias de DOM, Canvas ni WebGL. 100% verificable en Node.
 *
 * Desplazamiento vertical respecto de la versión antigua (`surface-sandbox.mjs`):
 *   - Fórmula original: `z = 5.45 - 0.011·u² - 0.005·v² + 0.88·(gL + gR)`
 *     con `gL = exp(-((u + 2.9) / 1.38)²)`, `gR = exp(-((u - 2.9) / 1.38)²)`.
 *   - Desplazamiento por defecto en este módulo: `WAVY_DEFAULT_Z_OFFSET_CM = -5.45`
 *     (configurable mediante `opts.zOffsetCm`), para situar el surco central a la altura
 *     `z ≈ 0` del laboratorio sin alterar la curvatura, pendientes ni clasificación tisular.
 *   - Para recuperar las coordenadas exactas de la versión antigua basta evaluar con
 *     `{ zOffsetCm: 0 }` o restar `surface.zOffsetCm` a `point[2]`.
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261220s";
import {
  BaseSurfaceField,
  clamp,
  dot3,
  add3,
  sub3,
  scale3,
  norm3,
} from "./surface-contract.mjs?v=20261220s";

export const WAVY_DEFAULT_Z_OFFSET_CM = -5.45;

function buildRibCylinderMesh(xCenter, yHalf, zCenter, rx, rz, segs = 22) {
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

export class WavySurfaceLevel2 extends BaseSurfaceField {
  constructor(opts = {}) {
    super({
      id: "nivel2_ondulada",
      level: 2,
      label: "Nivel 2 · Ondulada (2 Lomas)",
      description:
        "Relieve continuo con 2 crestas rígidas tipo costilla (u = ±2.9 cm) y surco blando central. Migrada de surface-sandbox.mjs al contrato BaseSurfaceField.",
      uMin: opts.uMin ?? -8.4,
      uMax: opts.uMax ?? 8.4,
      vMin: opts.vMin ?? -7.4,
      vMax: opts.vMax ?? 7.4,
    });
    this.zOffsetCm = opts.zOffsetCm ?? WAVY_DEFAULT_Z_OFFSET_CM;
    this.thicknessCm = opts.thicknessCm ?? 1.8;
  }

  _evalHeightAndSlopes(u, v) {
    const gL = Math.exp(-Math.pow((u + 2.9) / 1.38, 2));
    const gR = Math.exp(-Math.pow((u - 2.9) / 1.38, 2));
    const z = 5.45 + this.zOffsetCm - 0.011 * u * u - 0.005 * v * v + 0.88 * (gL + gR);

    const invW2 = 1 / (1.38 * 1.38);
    const dL = u + 2.9;
    const dR = u - 2.9;
    const dzdu =
      -0.022 * u +
      0.88 * (gL * (-2 * dL * invW2) + gR * (-2 * dR * invW2));
    const dzdv = -0.010 * v;

    // Segundas derivadas analíticas para convergencia Newton exacta en crestas pronunciadas
    const d2L = (-2 * invW2 + 4 * dL * dL * invW2 * invW2) * gL;
    const d2R = (-2 * invW2 + 4 * dR * dR * invW2 * invW2) * gR;
    const d2zdu2 = -0.022 + 0.88 * (d2L + d2R);
    const d2zdv2 = -0.010;
    return { z, dzdu, dzdv, d2zdu2, d2zdv2 };
  }

  classifyTissueAt(u) {
    const dRidge = Math.min(Math.abs(u + 2.9), Math.abs(u - 2.9));
    const boneCov = Math.exp(-Math.pow(dRidge / 0.82, 2));
    if (boneCov > 0.56) {
      return {
        type: "rib",
        label: "Cresta rígida (tipo costilla)",
        boneCoverage: boneCov,
        boneBlocked: true,
        boneClearanceCm: 0.36,
        maxCompressCm: 0.20,
        stiffness01: 0.90,
        acousticQuality: 0.22,
        acousticWindowQuality01: 0.22,
        shortTag: u < 0 ? "Cresta Izq. (Rígida)" : "Cresta Der. (Rígida)",
      };
    }
    const inValley = Math.abs(u) < 1.8;
    return {
      type: "intercostal",
      label: inValley ? "Surco central blando" : "Tejido blando lateral",
      boneCoverage: boneCov * 0.4,
      boneBlocked: false,
      boneClearanceCm: 1.6,
      maxCompressCm: 0.85,
      stiffness01: inValley ? 0.22 : 0.30,
      acousticQuality: inValley ? 0.96 : 0.84,
      acousticWindowQuality01: inValley ? 0.96 : 0.84,
      shortTag: inValley ? "Surco Central (Ventana)" : "Flanco Blando",
    };
  }

  sampleAt(uRaw, vRaw) {
    const u = clamp(uRaw, this.uMin, this.uMax);
    const v = clamp(vRaw, this.vMin, this.vMax);
    const { z, dzdu, dzdv } = this._evalHeightAndSlopes(u, v);
    const tangentU = norm3([1, 0, dzdu]);
    const tangentV = norm3([0, 1, dzdv]);
    const normal = norm3([-dzdu, -dzdv, 1]);
    const tissue = this.classifyTissueAt(u, v);

    return {
      u,
      v,
      point: [u, v, z],
      normal,
      tangentU,
      tangentV,
      tissue,
      boneClearanceCm: tissue.boneClearanceCm,
    };
  }

  projectPoint(worldPt) {
    let u = clamp(worldPt[0], this.uMin, this.uMax);
    let v = clamp(worldPt[1], this.vMin, this.vMax);

    const distSq = (uu, vv) => {
      const { z } = this._evalHeightAndSlopes(uu, vv);
      const dx = uu - worldPt[0];
      const dy = vv - worldPt[1];
      const dz = z - worldPt[2];
      return dx * dx + dy * dy + dz * dz;
    };

    // Newton exacto con segunda derivada + búsqueda lineal de retroceso (evita oscilación en crestas)
    for (let iter = 0; iter < 12; iter++) {
      const { z, dzdu, dzdv, d2zdu2, d2zdv2 } = this._evalHeightAndSlopes(u, v);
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

    const sample = this.sampleAt(u, v);
    const signedDistanceCm = dot3(sub3(worldPt, sample.point), sample.normal);
    return {
      ...sample,
      signedDistanceCm,
    };
  }

  raycast(rayOrigin, rayDir, { tMin = 0.05, tMax = 72, stepCm = 0.15 } = {}) {
    const dir = norm3(rayDir);
    let prevT = tMin;
    let prevD = this.projectPoint(add3(rayOrigin, scale3(dir, prevT))).signedDistanceCm;

    for (let t = tMin + stepCm; t <= tMax; t += stepCm) {
      const pt = add3(rayOrigin, scale3(dir, t));
      const d = this.projectPoint(pt).signedDistanceCm;
      if ((prevD >= 0 && d <= 0) || Math.abs(d) < 1e-3) {
        let lo = prevT;
        let hi = t;
        for (let k = 0; k < 16; k++) {
          const mid = 0.5 * (lo + hi);
          const mD = this.projectPoint(add3(rayOrigin, scale3(dir, mid))).signedDistanceCm;
          if (mD > 0) lo = mid;
          else hi = mid;
        }
        const hitT = 0.5 * (lo + hi);
        const hitPt = add3(rayOrigin, scale3(dir, hitT));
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
      prevD = d;
    }
    return null;
  }

  /** Construye el bloque sólido ondulado (cara superior, base desplazada y 4 paredes). */
  buildMesh({ segU = 52, segV = 36 } = {}) {
    const pos = [];
    const idx = [];
    const stride = segU + 1;
    const layerVerts = (segU + 1) * (segV + 1);

    // Capa superior (piel) y capa inferior (base)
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

    // Cara superior
    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = j * stride + i;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }
    // Cara inferior (invertida)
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

  /** Construye las 2 crestas óseas cilíndricas subsuperficiales bajo u = ±2.9 cm. */
  buildSubsurfaceRibMeshes() {
    const zRib = 4.65 + this.zOffsetCm;
    return [
      {
        id: "wavy_rib_left",
        label: "Cresta Ósea Simulada (Izq.)",
        mesh: buildRibCylinderMesh(-2.9, 6.8, zRib, 0.72, 0.42, 22),
      },
      {
        id: "wavy_rib_right",
        label: "Cresta Ósea Simulada (Der.)",
        mesh: buildRibCylinderMesh(2.9, 6.8, zRib, 0.72, 0.42, 22),
      },
    ];
  }
}

/**
 * Superficie Nivel 7 — Tórax Real con Respiración (`superficies-base/torax-real.mjs`).
 *
 * Pieza F1-S07 · Adaptador fiel que expone `ThoraxSurfaceField`
 * (`superficie-torax/thorax-surface-field.mjs`, usado por la app principal y NO modificado)
 * bajo el contrato estándar `BaseSurfaceField`.
 * CERO dependencias de DOM, Canvas ni WebGL. 100% verificable en Node.
 *
 * Desplazamiento de coordenadas respecto de `ThoraxSurfaceField`:
 *   - `restAnchor = thorax.evaluateAt(0, 0, 0).point`
 *   - Por defecto `worldOffset = -restAnchor` para situar `(u = 0, v = 0)` en reposo
 *     en el origen `[0, 0, 0]` del laboratorio. Pasar `{ worldOffset: [0, 0, 0] }`
 *     para conservar las coordenadas brutas AngioTAC.
 *   - Mapeo horizontal: `theta = clamp(u / arcRefRadiusCm, thorax.thetaMin, thorax.thetaMax)`
 *     con `THORAX_ARC_REF_RADIUS_CM = 10.0 cm`.
 *   - Parámetros anatómicos y de rigidez heredados de `thorax-surface-field.mjs`:
 *     PENDIENTE DE VERIFICAR.
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261220x";
import {
  ThoraxSurfaceField,
  computeThoraxRespDelta,
} from "../superficie-torax/thorax-surface-field.mjs?v=20261220x";
import {
  BaseSurfaceField,
  clamp,
  add3,
  sub3,
} from "./surface-contract.mjs?v=20261220x";

export const THORAX_ARC_REF_RADIUS_CM = 10.0;

export class RealThoraxSurfaceLevel7 extends BaseSurfaceField {
  constructor(opts = {}) {
    super({
      id: "nivel7_torax_real",
      level: 7,
      label: "Nivel 7 · Tórax Real (Respiración)",
      description:
        "Adaptador del modelo torácico anatómico `ThoraxSurfaceField` (costillas, esternón, espacios intercostales, subxifoideo y expansión respiratoria) al contrato BaseSurfaceField.",
      uMin: opts.uMin ?? -12.0,
      uMax: opts.uMax ?? 12.0,
      vMin: opts.vMin ?? -11.5,
      vMax: opts.vMax ?? 11.5,
    });
    this.thorax = opts.thoraxField || new ThoraxSurfaceField();
    this.arcRefRadiusCm = opts.arcRefRadiusCm ?? THORAX_ARC_REF_RADIUS_CM;
    const restAnchor = this.thorax.evaluateAt(0, 0, 0).point;
    this.worldOffset = opts.worldOffset
      ? [...opts.worldOffset]
      : [-restAnchor[0], -restAnchor[1], -restAnchor[2]];
    this.respPhase01 = 0;
    this.insp01 = 0;
  }

  /** Fija la fase respiratoria en [0, 1] con curva coseno periódica (0 = espiración, 0.5 = pico inspiratorio, 1 = retorno). */
  setRespirationPhase(phase01) {
    this.respPhase01 = ((phase01 % 1) + 1) % 1;
    this.insp01 = 0.5 * (1 - Math.cos(2 * Math.PI * this.respPhase01));
    return this.insp01;
  }

  /** Fija directamente la fracción de inspiración en [0, 1]. */
  setInspiration(insp01) {
    this.insp01 = clamp(insp01, 0, 1);
    return this.insp01;
  }

  _adaptSample(ev, uOverride = null, vOverride = null) {
    const u = uOverride !== null ? uOverride : clamp(ev.theta * this.arcRefRadiusCm, this.uMin, this.uMax);
    const v = vOverride !== null ? vOverride : clamp(ev.y, this.vMin, this.vMax);
    return {
      u,
      v,
      point: add3(ev.point, this.worldOffset),
      normal: [...ev.normal],
      tangentU: [...ev.tangentTheta],
      tangentV: [...ev.tangentY],
      tissue: {
        ...ev.tissue,
        acousticQuality: ev.tissue.acousticWindowQuality01,
      },
      boneClearanceCm: ev.boneClearanceCm,
    };
  }

  sampleAt(uRaw, vRaw) {
    const u = clamp(uRaw, this.uMin, this.uMax);
    const v = clamp(vRaw, this.vMin, this.vMax);
    const theta = clamp(u / this.arcRefRadiusCm, this.thorax.thetaMin, this.thorax.thetaMax);
    const ev = this.thorax.evaluateAt(theta, v, this.insp01);
    return this._adaptSample(ev, u, v);
  }

  projectPoint(worldPt) {
    const rawPt = sub3(worldPt, this.worldOffset);
    const pr = this.thorax.projectPoint(rawPt, this.insp01);
    const adapted = this._adaptSample(pr);
    return {
      ...adapted,
      signedDistanceCm: pr.signedDistanceCm,
    };
  }

  raycast(rayOrigin, rayDir, { tMin = 0.05, tMax = 72, stepCm = 0.35 } = {}) {
    const rawOrigin = sub3(rayOrigin, this.worldOffset);
    const hit = this.thorax.raycastSurface(rawOrigin, rayDir, this.insp01, {
      tMin,
      tMax,
      stepCm,
    });
    if (!hit) return null;
    const adapted = this._adaptSample(hit);
    return {
      t: hit.t,
      u: adapted.u,
      v: adapted.v,
      sample: {
        ...adapted,
        signedDistanceCm: hit.signedDistanceCm,
      },
    };
  }

  /** Construye la malla cutánea desplazada por `worldOffset` y la inspiración actual `insp01`. */
  buildMesh() {
    const baseMesh = this.thorax.buildFittedSkinMesh();
    const src = baseMesh.positions;
    const pos = new Float32Array(src.length);
    const [ox, oy, oz] = this.worldOffset;

    for (let i = 0; i < src.length; i += 3) {
      const rx = src[i];
      const ry = src[i + 1];
      const rz = src[i + 2];
      const [dx, dy, dz] = computeThoraxRespDelta(rx, ry, rz, this.insp01);
      pos[i] = rx + dx + ox;
      pos[i + 1] = ry + dy + oy;
      pos[i + 2] = rz + dz + oz;
    }

    const indices = new Uint32Array(baseMesh.indices);
    return {
      positions: pos,
      indices,
      renderIndexCount: baseMesh.renderIndexCount,
      normals: computeVertexNormals(pos, indices),
      bounds: computeBounds(pos),
    };
  }
}

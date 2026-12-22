/**
 * Superficie Nivel 8 — Motor Procedural de Superficies Biomecánicas (`superficies-base/procedural-superficie.mjs`).
 *
 * Pieza F1-S08 · Extiende `BaseSurfaceField` con un motor procedural paramétrico que combina:
 *   - 4 geometrías biomecánicas base:
 *       1. `silla`   — Silla de montar (paraboloide hiperbólico: convexa en U, cóncava en V)
 *       2. `fosa`    — Fosa cóncava / cuenco en 2 ejes (supraesternal / axilar)
 *       3. `reborde` — Escalón / Reborde óseo (transición meseta ósea rígida -> pared blanda)
 *       4. `cono`    — Cono anatómico (cilindro de radio variable: cuello / extremidad)
 *   - Parámetros procedurales combinables en vivo:
 *       - `curvatureU` (-1..+1), `curvatureV` (-1..+1)
 *       - `boneRidgeStrength` (0..1)
 *       - `softness01` (0..1) -> rigidez/elasticidad y deformación local reversible
 *   - Deformación elástica reversible de soporte compacto (respetando zonas óseas rígidas).
 *
 * CERO dependencias de DOM, Canvas ni WebGL. 100% verificable en Node.
 * Parámetros heurísticos biomecánicos marcados como PENDIENTE DE VERIFICAR en su ficha.
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261222f1s08";
import {
  BaseSurfaceField,
  clamp,
  dot3,
  sub3,
  scale3,
  cross3,
  norm3,
} from "./surface-contract.mjs?v=20261222f1s08";

export const PROCEDURAL_SURFACE_PRESETS = Object.freeze({
  silla: Object.freeze({
    id: "silla",
    label: "Silla de montar",
    shortLabel: "Silla",
    description:
      "Superficie hiperbólica (convexa en U, cóncava en V). Entrena Rock (heel-toe), Tilt y apoyo del meñique.",
    baseShape: "silla",
    curvatureU: 0.65,
    curvatureV: -0.55,
    boneRidgeStrength: 0.0,
    softness01: 0.45,
    taper01: 0.0,
    stepHeightCm: 0.0,
  }),
  fosa: Object.freeze({
    id: "fosa",
    label: "Fosa cóncava",
    shortLabel: "Fosa",
    description:
      "Cavidad cóncava en 2 ejes (cuenco supraesternal/axilar). Entrena angulación, colisión lateral y uso de gel.",
    baseShape: "fosa",
    curvatureU: -0.68,
    curvatureV: -0.62,
    boneRidgeStrength: 0.35,
    softness01: 0.50,
    taper01: 0.0,
    stepHeightCm: 0.0,
  }),
  reborde: Object.freeze({
    id: "reborde",
    label: "Reborde óseo",
    shortLabel: "Reborde",
    description:
      "Escalón de arco óseo rígido superior hacia pared abdominal blanda. Entrena Compress + Tilt cefálico.",
    baseShape: "reborde",
    curvatureU: 0.22,
    curvatureV: 0.0,
    boneRidgeStrength: 0.85,
    softness01: 0.78,
    taper01: 0.0,
    stepHeightCm: 1.55,
  }),
  cono: Object.freeze({
    id: "cono",
    label: "Cono anatómico",
    shortLabel: "Cono",
    description:
      "Cilindro de radio variable (cuello/extremidad). Entrena Slide longitudinal y Rotate 90° sin resbalar.",
    baseShape: "cono",
    curvatureU: 0.72,
    curvatureV: 0.0,
    boneRidgeStrength: 0.20,
    softness01: 0.55,
    taper01: 0.55,
    stepHeightCm: 0.0,
  }),
});

export const PROCEDURAL_SURFACE_DEFAULTS = Object.freeze({
  presetId: "silla",
  baseShape: "silla",
  curvatureU: 0.65,
  curvatureV: -0.55,
  boneRidgeStrength: 0.0,
  softness01: 0.45,
  taper01: 0.0,
  stepHeightCm: 0.0,
  influenceRadiusCm: 3.2, // PENDIENTE DE VERIFICAR
});

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-9), 0, 1);
  return t * t * (3 - 2 * t);
}

function evalCompactKernel(u, v, cu, cv, R) {
  const du = u - cu;
  const dv = v - cv;
  const r2 = du * du + dv * dv;
  const R2 = R * R;
  if (r2 >= R2) return 0;
  const t = 1 - r2 / R2;
  return t * t;
}

export class ProceduralSurfaceField extends BaseSurfaceField {
  constructor(opts = {}) {
    const presetKey = opts.presetId && PROCEDURAL_SURFACE_PRESETS[opts.presetId]
      ? opts.presetId
      : "silla";
    const preset = PROCEDURAL_SURFACE_PRESETS[presetKey];
    super({
      id: opts.id || `nivel8_procedural_${preset.id}`,
      level: 8,
      label: opts.label || `Nivel 8 · Procedural (${preset.label})`,
      description: preset.description,
      uMin: opts.uMin ?? -7.2,
      uMax: opts.uMax ?? 7.2,
      vMin: opts.vMin ?? -6.2,
      vMax: opts.vMax ?? 6.2,
    });
    this.thicknessCm = opts.thicknessCm ?? 1.45;
    this.influenceRadiusCm = opts.influenceRadiusCm ?? PROCEDURAL_SURFACE_DEFAULTS.influenceRadiusCm;
    this.centerU = 0;
    this.centerV = 0;
    this.depthCm = 0;

    this.params = {
      presetId: preset.id,
      baseShape: preset.baseShape,
      curvatureU: preset.curvatureU,
      curvatureV: preset.curvatureV,
      boneRidgeStrength: preset.boneRidgeStrength,
      softness01: preset.softness01,
      taper01: preset.taper01,
      stepHeightCm: preset.stepHeightCm,
    };
    this.setParams(opts);
  }

  applyPreset(presetId) {
    const preset = PROCEDURAL_SURFACE_PRESETS[presetId] || PROCEDURAL_SURFACE_PRESETS.silla;
    this.params = {
      presetId: preset.id,
      baseShape: preset.baseShape,
      curvatureU: preset.curvatureU,
      curvatureV: preset.curvatureV,
      boneRidgeStrength: preset.boneRidgeStrength,
      softness01: preset.softness01,
      taper01: preset.taper01,
      stepHeightCm: preset.stepHeightCm,
    };
    this.id = `nivel8_procedural_${preset.id}`;
    this.label = `Nivel 8 · Procedural (${preset.label})`;
    this.description = preset.description;
    return this.getParams();
  }

  setParams(next = {}) {
    if (next.presetId && PROCEDURAL_SURFACE_PRESETS[next.presetId] && next.applyPresetDefaults) {
      this.applyPreset(next.presetId);
    }
    if (next.baseShape && ["silla", "fosa", "reborde", "cono"].includes(next.baseShape)) {
      this.params.baseShape = next.baseShape;
    }
    if (Number.isFinite(next.curvatureU)) {
      this.params.curvatureU = clamp(next.curvatureU, -1.0, 1.0);
    }
    if (Number.isFinite(next.curvatureV)) {
      this.params.curvatureV = clamp(next.curvatureV, -1.0, 1.0);
    }
    if (Number.isFinite(next.boneRidgeStrength)) {
      this.params.boneRidgeStrength = clamp(next.boneRidgeStrength, 0.0, 1.0);
    }
    if (Number.isFinite(next.softness01)) {
      this.params.softness01 = clamp(next.softness01, 0.0, 1.0);
    }
    if (Number.isFinite(next.taper01)) {
      this.params.taper01 = clamp(next.taper01, 0.0, 1.0);
    }
    if (Number.isFinite(next.stepHeightCm)) {
      this.params.stepHeightCm = clamp(next.stepHeightCm, 0.0, 2.6);
    }
    return this.getParams();
  }

  getParams() {
    return { ...this.params };
  }

  getSignature() {
    const p = this.params;
    return [
      p.baseShape,
      p.curvatureU.toFixed(2),
      p.curvatureV.toFixed(2),
      p.boneRidgeStrength.toFixed(2),
      p.softness01.toFixed(2),
      p.taper01.toFixed(2),
      p.stepHeightCm.toFixed(2),
    ].join("|");
  }

  /** Curva anatómica del reborde óseo en v(u) para la geometría `reborde`. */
  _rebordeArchV(u) {
    return 1.35 - 0.032 * u * u;
  }

  /** Radio efectivo del cono en función de v (cm). */
  _coneRadiusAtV(v) {
    const baseR = lerp(7.4, 4.6, clamp(Math.abs(this.params.curvatureU), 0, 1));
    const taper = clamp(this.params.taper01 || 0.55, 0, 1);
    return clamp(baseR * (1 - 0.36 * taper * (v / 6.2)), 2.5, 9.5);
  }

  /** Cobertura ósea [0..1] según geometría y `boneRidgeStrength`. */
  _boneCoverageAt(u, v) {
    const strength = this.params.boneRidgeStrength;
    if (strength <= 0.02) return 0;

    if (this.params.baseShape === "reborde") {
      const archV = this._rebordeArchV(u);
      return clamp(smoothstep(archV - 0.25, archV + 0.55, v) * strength, 0, 1);
    }
    if (this.params.baseShape === "fosa") {
      const r = Math.hypot(u * 0.92, v * 1.05);
      return clamp(smoothstep(3.2, 4.9, r) * strength, 0, 1);
    }
    if (this.params.baseShape === "cono") {
      // Relieve óseo lateral/posterior cuando se rota hacia bordes extremos
      const r = this._coneRadiusAtV(v);
      const frac = Math.abs(u) / Math.max(2.0, r);
      return clamp(smoothstep(0.68, 0.92, frac) * strength, 0, 1);
    }
    // silla: crestas laterales opcionales
    return clamp(smoothstep(3.4, 5.2, Math.abs(u)) * strength, 0, 1);
  }

  /** Altura de reposo z0(u, v) en cm (exactamente 0 en (0, 0) para fosa/silla/cono y ~0 en zona blanda de reborde). */
  _evalBaseHeight(u, v) {
    const p = this.params;
    const ku = p.curvatureU * 0.052;
    const kv = p.curvatureV * 0.052;

    if (p.baseShape === "cono") {
      const rV = this._coneRadiusAtV(v);
      const uClamped = clamp(u, -0.88 * rV, 0.88 * rV);
      const dz = Math.sqrt(Math.max(1.4, rV * rV - uClamped * uClamped)) - rV;
      const ridge = p.boneRidgeStrength * 0.25 * smoothstep(0.65, 0.95, Math.abs(u) / Math.max(2.0, rV));
      return dz - kv * v * v + ridge;
    }

    if (p.baseShape === "reborde") {
      const archV = this._rebordeArchV(u);
      const archV0 = this._rebordeArchV(0);
      const sig = 0.5 * (1 + Math.tanh((v - archV) / 0.95));
      const sig0 = 0.5 * (1 + Math.tanh((0 - archV0) / 0.95));
      const stepH = p.stepHeightCm > 0 ? p.stepHeightCm : 1.45;
      const ridgeLift = p.boneRidgeStrength * 0.35 * smoothstep(archV - 0.1, archV + 0.8, v);
      return stepH * (sig - sig0) + ridgeLift - ku * u * u - kv * v * v;
    }

    // silla / fosa (y cualquier combinación libre de curvatureU / curvatureV)
    let z = -ku * u * u - kv * v * v;
    if (p.baseShape === "fosa" && p.boneRidgeStrength > 0.02) {
      const r = Math.hypot(u * 0.92, v * 1.05);
      z += p.boneRidgeStrength * 0.45 * smoothstep(3.0, 5.4, r);
    } else if (p.baseShape === "silla" && p.boneRidgeStrength > 0.02) {
      z += p.boneRidgeStrength * 0.40 * smoothstep(3.2, 5.2, Math.abs(u));
    }
    return clamp(z, -4.5, 4.5);
  }

  /** Altura efectiva incluyendo deformación elástica local reversible (respetando hueso). */
  _evalHeight(u, v, centerU = this.centerU, centerV = this.centerV, depthCm = this.depthCm) {
    const z0 = this._evalBaseHeight(u, v);
    if (depthCm <= 1e-6) return z0;
    const boneCov = this._boneCoverageAt(u, v);
    const softFactor = clamp(1 - boneCov * 0.92, 0.05, 1);
    const w = evalCompactKernel(u, v, centerU, centerV, this.influenceRadiusCm);
    return z0 - depthCm * w * softFactor;
  }

  setIndentation({ centerU = 0, centerV = 0, depthCm = 0 } = {}) {
    this.centerU = clamp(centerU, this.uMin, this.uMax);
    this.centerV = clamp(centerV, this.vMin, this.vMax);
    const tissue = this.classifyTissueAt(this.centerU, this.centerV);
    const cap = tissue.boneBlocked ? 0.06 : tissue.maxCompressCm;
    this.depthCm = clamp(depthCm, 0, cap);
    return this.depthCm;
  }

  releaseIndentation() {
    this.depthCm = 0;
    return 0;
  }

  classifyTissueAt(u, v) {
    const boneCoverage = this._boneCoverageAt(u, v);
    const boneBlocked = boneCoverage >= 0.55;
    const soft = this.params.softness01;

    if (boneBlocked) {
      return {
        type: "rib",
        label: this.params.baseShape === "reborde" ? "Reborde óseo rígido" : "Cresta / borde óseo",
        boneCoverage,
        boneBlocked: true,
        boneClearanceCm: 0.16,
        maxCompressCm: 0.08,
        stiffness01: 0.95,
        acousticQuality: 0.14,
        acousticWindowQuality01: 0.14,
        shortTag: "Hueso (bloqueo)",
      };
    }

    const stiffness01 = clamp(lerp(0.48, 0.12, soft) + boneCoverage * 0.42, 0.08, 0.92);
    const maxCompressCm = clamp(lerp(0.58, 1.75, soft) * (1 - boneCoverage * 0.72), 0.15, 1.85);
    const boneClearanceCm = clamp(lerp(1.3, 2.8, soft) * (1 - boneCoverage * 0.65), 0.25, 3.0);
    const acousticQuality = clamp(0.94 - boneCoverage * 0.55, 0.25, 0.96);

    let label = "Tejido blando procedural";
    if (this.params.baseShape === "silla") label = "Silla hiperbólica (doble curvatura)";
    else if (this.params.baseShape === "fosa") label = "Fosa cóncava (ventana profunda)";
    else if (this.params.baseShape === "reborde") label = "Pared abdominal blanda (subcostal)";
    else if (this.params.baseShape === "cono") label = "Pared cónica blanda (vascular)";

    return {
      type: "intercostal",
      label,
      boneCoverage,
      boneBlocked: false,
      boneClearanceCm,
      maxCompressCm,
      stiffness01,
      acousticQuality,
      acousticWindowQuality01: acousticQuality,
      shortTag: `${this.params.baseShape} (blando ${Math.round(soft * 100)}%)`,
    };
  }

  sampleAt(uRaw, vRaw) {
    const u = clamp(uRaw, this.uMin, this.uMax);
    const v = clamp(vRaw, this.vMin, this.vMax);
    const eps = 0.04;
    const z = this._evalHeight(u, v);
    const uLo = clamp(u - eps, this.uMin, this.uMax);
    const uHi = clamp(u + eps, this.uMin, this.uMax);
    const vLo = clamp(v - eps, this.vMin, this.vMax);
    const vHi = clamp(v + eps, this.vMin, this.vMax);
    const dzdu = (this._evalHeight(uHi, v) - this._evalHeight(uLo, v)) / Math.max(1e-5, uHi - uLo);
    const dzdv = (this._evalHeight(u, vHi) - this._evalHeight(u, vLo)) / Math.max(1e-5, vHi - vLo);

    const normal = norm3([-dzdu, -dzdv, 1]);
    const tangentU = norm3(sub3([1, 0, dzdu], scale3(normal, dot3([1, 0, dzdu], normal))));
    const tangentV = norm3(cross3(normal, tangentU));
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
    const eps = 0.035;

    // Descenso de gradiente amortiguado (convergencia suave en sillas, fosas, conos y rebordes)
    const dist2At = (uu, vv) => {
      const zz = this._evalHeight(uu, vv);
      const dx = uu - worldPt[0];
      const dy = vv - worldPt[1];
      const dz = zz - worldPt[2];
      return dx * dx + dy * dy + dz * dz;
    };

    let bestD2 = dist2At(u, v);
    for (let iter = 0; iter < 12; iter++) {
      const z = this._evalHeight(u, v);
      const uLo = clamp(u - eps, this.uMin, this.uMax);
      const uHi = clamp(u + eps, this.uMin, this.uMax);
      const vLo = clamp(v - eps, this.vMin, this.vMax);
      const vHi = clamp(v + eps, this.vMin, this.vMax);
      const dzdu = (this._evalHeight(uHi, v) - this._evalHeight(uLo, v)) / Math.max(1e-5, uHi - uLo);
      const dzdv = (this._evalHeight(u, vHi) - this._evalHeight(u, vLo)) / Math.max(1e-5, vHi - vLo);

      const dx = u - worldPt[0];
      const dy = v - worldPt[1];
      const dz = z - worldPt[2];

      const gu = dx + dz * dzdu;
      const gv = dy + dz * dzdv;
      if (Math.hypot(gu, gv) < 1e-5) break;

      const huu = 1 + dzdu * dzdu;
      const hvv = 1 + dzdv * dzdv;
      const stepU = -gu / huu;
      const stepV = -gv / hvv;

      let alpha = 1.0;
      let improved = false;
      for (let bt = 0; bt < 5; bt++) {
        const nu = clamp(u + alpha * stepU, this.uMin, this.uMax);
        const nv = clamp(v + alpha * stepV, this.vMin, this.vMax);
        const nd2 = dist2At(nu, nv);
        if (nd2 < bestD2) {
          u = nu;
          v = nv;
          bestD2 = nd2;
          improved = true;
          break;
        }
        alpha *= 0.5;
      }
      if (!improved) break;
    }

    const sample = this.sampleAt(u, v);
    const diff = sub3(worldPt, sample.point);
    const signedDistanceCm = dot3(diff, sample.normal);
    return {
      u: sample.u,
      v: sample.v,
      point: sample.point,
      normal: sample.normal,
      tangentU: sample.tangentU,
      tangentV: sample.tangentV,
      signedDistanceCm,
      tissue: sample.tissue,
      boneClearanceCm: sample.boneClearanceCm,
    };
  }

  buildMesh({ segU = 40, segV = 36, deform = null } = {}) {
    const cu = deform ? deform.centerU : this.centerU;
    const cv = deform ? deform.centerV : this.centerV;
    const depth = deform ? deform.depthCm : this.depthCm;

    const cols = segU + 1;
    const rows = segV + 1;
    const topCount = cols * rows;
    const positions = new Float32Array(topCount * 2 * 3);
    const indices = [];

    for (let j = 0; j < rows; j++) {
      const tv = j / segV;
      const v = this.vMin + (this.vMax - this.vMin) * tv;
      for (let i = 0; i < cols; i++) {
        const tu = i / segU;
        const u = this.uMin + (this.uMax - this.uMin) * tu;
        const zTop = this._evalHeight(u, v, cu, cv, depth);
        const idxTop = (j * cols + i) * 3;
        positions[idxTop] = u;
        positions[idxTop + 1] = v;
        positions[idxTop + 2] = zTop;

        const idxBot = (topCount + j * cols + i) * 3;
        positions[idxBot] = u;
        positions[idxBot + 1] = v;
        positions[idxBot + 2] = zTop - this.thicknessCm;
      }
    }

    // Cara superior
    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = j * cols + i;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }
    // Cara inferior
    for (let j = 0; j < segV; j++) {
      for (let i = 0; i < segU; i++) {
        const a = topCount + j * cols + i;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;
        indices.push(a, d, b, a, c, d);
      }
    }
    // Bordes laterales
    for (let i = 0; i < segU; i++) {
      const t0 = i;
      const t1 = i + 1;
      const b0 = topCount + t0;
      const b1 = topCount + t1;
      indices.push(t0, b1, t1, t0, b0, b1);

      const t2 = segV * cols + i;
      const t3 = t2 + 1;
      const b2 = topCount + t2;
      const b3 = topCount + t3;
      indices.push(t2, t3, b3, t2, b3, b2);
    }
    for (let j = 0; j < segV; j++) {
      const t0 = j * cols;
      const t1 = (j + 1) * cols;
      const b0 = topCount + t0;
      const b1 = topCount + t1;
      indices.push(t0, t1, b1, t0, b1, b0);

      const t2 = j * cols + segU;
      const t3 = (j + 1) * cols + segU;
      const b2 = topCount + t2;
      const b3 = topCount + t3;
      indices.push(t2, b3, t3, t2, b2, b3);
    }

    const idxArr = new Uint32Array(indices);
    const normals = computeVertexNormals(positions, idxArr);
    const bounds = computeBounds(positions);
    return { positions, normals, indices: idxArr, bounds };
  }

  buildDeformedMesh({ centerU = 0, centerV = 0, depthCm = 0, segU = 40, segV = 36 } = {}) {
    this.setIndentation({ centerU, centerV, depthCm });
    return this.buildMesh({ segU, segV, deform: { centerU: this.centerU, centerV: this.centerV, depthCm: this.depthCm } });
  }

  /**
   * Construye barras/estructuras óseas subsuperficiales visibles cuando la geometría
   * tiene reborde óseo o eje óseo (para referencia visual inmediata en el Estudio 3D).
   */
  buildSubsurfaceBoneMeshes() {
    const out = [];
    const p = this.params;
    if (p.baseShape === "reborde" && p.boneRidgeStrength > 0.15) {
      // Arco costal subsuperficial curvo a lo largo de u
      const segU = 28;
      const segTheta = 12;
      const radius = 0.55;
      const positions = [];
      const indices = [];
      for (let i = 0; i <= segU; i++) {
        const u = this.uMin + (this.uMax - this.uMin) * (i / segU);
        const vCenter = this._rebordeArchV(u) + 0.65;
        const zCenter = this._evalBaseHeight(u, vCenter) - 0.55;
        for (let k = 0; k <= segTheta; k++) {
          const th = (k / segTheta) * Math.PI * 2;
          positions.push(u, vCenter + Math.cos(th) * radius * 1.15, zCenter + Math.sin(th) * radius * 0.72);
        }
      }
      const stride = segTheta + 1;
      for (let i = 0; i < segU; i++) {
        for (let k = 0; k < segTheta; k++) {
          const a = i * stride + k;
          const b = (i + 1) * stride + k;
          const c = a + 1;
          const d = b + 1;
          indices.push(a, b, d, a, d, c);
        }
      }
      const posArr = new Float32Array(positions);
      const idxArr = new Uint32Array(indices);
      out.push({
        id: "proc_reborde_bone_arch",
        label: "Reborde óseo costal",
        mesh: {
          positions: posArr,
          normals: computeVertexNormals(posArr, idxArr),
          indices: idxArr,
          bounds: computeBounds(posArr),
        },
      });
    } else if (p.baseShape === "cono") {
      // Eje óseo/vascular profundo a lo largo de V
      const segV = 22;
      const segTheta = 12;
      const positions = [];
      const indices = [];
      for (let j = 0; j <= segV; j++) {
        const v = this.vMin + (this.vMax - this.vMin) * (j / segV);
        const rBone = clamp(this._coneRadiusAtV(v) * 0.24, 0.55, 1.35);
        const zCenter = this._evalBaseHeight(0, v) - rBone * 1.55;
        for (let k = 0; k <= segTheta; k++) {
          const th = (k / segTheta) * Math.PI * 2;
          positions.push(Math.cos(th) * rBone, v, zCenter + Math.sin(th) * rBone);
        }
      }
      const stride = segTheta + 1;
      for (let j = 0; j < segV; j++) {
        for (let k = 0; k < segTheta; k++) {
          const a = j * stride + k;
          const b = (j + 1) * stride + k;
          const c = a + 1;
          const d = b + 1;
          indices.push(a, b, d, a, d, c);
        }
      }
      const posArr = new Float32Array(positions);
      const idxArr = new Uint32Array(indices);
      out.push({
        id: "proc_cono_axis_core",
        label: "Eje óseo-vascular cónico",
        mesh: {
          positions: posArr,
          normals: computeVertexNormals(posArr, idxArr),
          indices: idxArr,
          bounds: computeBounds(posArr),
        },
      });
    }
    return out;
  }
}

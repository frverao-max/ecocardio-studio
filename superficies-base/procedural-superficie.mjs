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

/** M-PRO-50: 6 escenarios compuestos de complejidad progresiva (N1 -> N6), separados de los 4 base F1-S08. */
export const COMPLEX_SURFACE_PRESETS = Object.freeze({
  eic_curvo: Object.freeze({
    id: "eic_curvo",
    label: "N1 · EIC Curvo (★★☆☆☆)",
    shortLabel: "N1 EIC",
    difficulty: 1,
    description:
      "Cúpula convexa + surcos intercostales rígidos. Entrena Slide entre costillas y Rock (heel-toe) evitando sombra ósea.",
    baseShape: "silla",
    curvatureU: 0.55,
    curvatureV: 0.35,
    boneRidgeStrength: 0.72,
    softness01: 0.55,
    taper01: 0.0,
    stepHeightCm: 0.0,
    ribWaveAmpCm: 0.42,
    ribTiltDeg: 0,
    ribSpacingCm: 3.1,
    fossaDepthCm: 0.0,
  }),
  subcostal_mixto: Object.freeze({
    id: "subcostal_mixto",
    label: "N2 · Reborde + Blando (★★★☆☆)",
    shortLabel: "N2 Reborde",
    difficulty: 2,
    description:
      "Escalón costal rígido superior con fosa abdominal blanda depresible. Entrena Compress firme + Tilt cefálico.",
    baseShape: "reborde",
    curvatureU: 0.30,
    curvatureV: -0.15,
    boneRidgeStrength: 0.90,
    softness01: 0.85,
    taper01: 0.0,
    stepHeightCm: 1.70,
    ribWaveAmpCm: 0.0,
    ribTiltDeg: 0,
    ribSpacingCm: 3.2,
    fossaDepthCm: 0.55,
  }),
  supraesternal_profundo: Object.freeze({
    id: "supraesternal_profundo",
    label: "N3 · Fosa Estrecha (★★★★☆)",
    shortLabel: "N3 Fosa",
    difficulty: 3,
    description:
      "Cavidad cóncava profunda rodeada de reborde óseo rígido (horquilla esternal). Entrena Tilt/Rock sin chocar bordes.",
    baseShape: "fosa",
    curvatureU: -0.82,
    curvatureV: -0.78,
    boneRidgeStrength: 0.85,
    softness01: 0.50,
    taper01: 0.0,
    stepHeightCm: 0.0,
    ribWaveAmpCm: 0.0,
    ribTiltDeg: 0,
    ribSpacingCm: 3.2,
    fossaDepthCm: 0.65,
  }),
  cuello_vascular: Object.freeze({
    id: "cuello_vascular",
    label: "N4 · Cono + Relieve (★★★★☆)",
    shortLabel: "N4 Cono",
    difficulty: 4,
    description:
      "Cono asimétrico con relieve óseo/cartilaginoso oblicuo y tejido blando. Entrena Slide longitudinal + Rotate 90°.",
    baseShape: "cono",
    curvatureU: 0.78,
    curvatureV: -0.10,
    boneRidgeStrength: 0.58,
    softness01: 0.68,
    taper01: 0.65,
    stepHeightCm: 0.0,
    ribWaveAmpCm: 0.28,
    ribTiltDeg: 18,
    ribSpacingCm: 3.0,
    fossaDepthCm: 0.0,
  }),
  silla_costillas: Object.freeze({
    id: "silla_costillas",
    label: "N5 · Silla + Costillas (★★★★★)",
    shortLabel: "N5 Silla+EIC",
    difficulty: 5,
    description:
      "Silla hiperbólica (convexa en U, cóncava en V) atravesada por costillas oblicuas rígidas. Desafío integral 6 maniobras + D5.",
    baseShape: "silla",
    curvatureU: 0.72,
    curvatureV: -0.62,
    boneRidgeStrength: 0.82,
    softness01: 0.65,
    taper01: 0.0,
    stepHeightCm: 0.0,
    ribWaveAmpCm: 0.48,
    ribTiltDeg: -22,
    ribSpacingCm: 3.0,
    fossaDepthCm: 0.0,
  }),
  caos_clinico: Object.freeze({
    id: "caos_clinico",
    label: "N6 · Extremo (★★★★★+)",
    shortLabel: "N6 Extremo",
    difficulty: 6,
    description:
      "Combinación máxima: reborde óseo + fosa cóncava + costillas oblicuas + tejido altamente deformable.",
    baseShape: "reborde",
    curvatureU: 0.58,
    curvatureV: -0.42,
    boneRidgeStrength: 0.88,
    softness01: 0.82,
    taper01: 0.0,
    stepHeightCm: 1.55,
    ribWaveAmpCm: 0.44,
    ribTiltDeg: 24,
    ribSpacingCm: 2.9,
    fossaDepthCm: 0.62,
  }),
  // M-PRO-53: 6 escenarios extremos adicionales (N7 -> N12) para auditoría profunda de física y mano
  blando_profundo: Object.freeze({
    id: "blando_profundo",
    label: "N7 · Blando Profundo (Obeso)",
    shortLabel: "N7 Blando",
    difficulty: 7,
    description:
      "Capa subcutánea muy gruesa y compresible (hasta 2.8 cm) + caída lateral en declive. Destapa hundimiento y bordes en aire.",
    baseShape: "silla",
    curvatureU: 0.48,
    curvatureV: 0.28,
    boneRidgeStrength: 0.0,
    softness01: 1.0,
    taper01: 0.0,
    stepHeightCm: 0.0,
    slopeUDeg: -14,
    slopeVDeg: 0,
    maxIndentBoostCm: 1.05,
  }),
  torax_caquectico: Object.freeze({
    id: "torax_caquectico",
    label: "N8 · Tórax Caquéctico (EIC estrecho)",
    shortLabel: "N8 Caquéctico",
    difficulty: 8,
    description:
      "Costillas muy salientes y afiladas (EIC 2.2 cm). Destapa puenteo de la sonda lineal, saltos de normal y choques del meñique D5.",
    baseShape: "silla",
    curvatureU: 0.42,
    curvatureV: 0.18,
    boneRidgeStrength: 1.0,
    softness01: 0.30,
    taper01: 0.0,
    stepHeightCm: 0.0,
    ribWaveAmpCm: 0.66,
    ribTiltDeg: -10,
    ribSpacingCm: 2.25,
    fossaDepthCm: 0.0,
  }),
  esquina_osea: Object.freeze({
    id: "esquina_osea",
    label: "N9 · Esquina Ósea en L (Rampa 30°)",
    shortLabel: "N9 Esquina L",
    difficulty: 9,
    description:
      "Dos crestas óseas perpendiculares (clavícula + esternón) sobre pendiente 30°. Destapa giros de marco y colisiones de muñeca.",
    baseShape: "silla",
    curvatureU: 0.20,
    curvatureV: 0.12,
    boneRidgeStrength: 0.95,
    softness01: 0.55,
    taper01: 0.0,
    stepHeightCm: 0.0,
    slopeUDeg: 16,
    slopeVDeg: 24,
    lCornerRidge: 0.85,
  }),
  pliegue_v: Object.freeze({
    id: "pliegue_v",
    label: "N10 · Pliegue en V Cerrado",
    shortLabel: "N10 Pliegue V",
    difficulty: 10,
    description:
      "Dos paredes enfrentadas formando un canal en V (pliegue submamario/cuello). Prueba extrema de colisión carcasa/mano contra pared opuesta.",
    baseShape: "silla",
    curvatureU: 0.10,
    curvatureV: 0.0,
    boneRidgeStrength: 0.35,
    softness01: 0.62,
    taper01: 0.0,
    stepHeightCm: 0.0,
    vGrooveAmpCm: 0.62,
  }),
  superficie_viva: Object.freeze({
    id: "superficie_viva",
    label: "N11 · Superficie Viva (Resp. + Pulso)",
    shortLabel: "N11 Viva",
    difficulty: 11,
    description:
      "Relieve costal compuesto con expansión respiratoria cíclica + pulso arterial focal en vivo. Destapa desfases sonda↔piel↔mano.",
    baseShape: "silla",
    curvatureU: 0.52,
    curvatureV: 0.22,
    boneRidgeStrength: 0.78,
    softness01: 0.68,
    taper01: 0.0,
    stepHeightCm: 0.0,
    ribWaveAmpCm: 0.42,
    ribTiltDeg: -14,
    ribSpacingCm: 3.0,
    liveAmpCm: 0.65,
  }),
  bulto_focal: Object.freeze({
    id: "bulto_focal",
    label: "N12 · Bulto Focal + Depresión",
    shortLabel: "N12 Bulto",
    difficulty: 12,
    description:
      "Masa/apófisis firme asimétrica junto a una depresión blanda adyacente. Destapa desequilibrio de los 9 puntos y Rock irregular.",
    baseShape: "silla",
    curvatureU: 0.25,
    curvatureV: -0.15,
    boneRidgeStrength: 0.86,
    softness01: 0.72,
    taper01: 0.0,
    stepHeightCm: 0.0,
    focalBumpCm: 1.35,
    focalDipCm: 0.95,
  }),
});

export const COMPLEX_SURFACE_SCENARIO_IDS = Object.freeze([
  "eic_curvo",
  "subcostal_mixto",
  "supraesternal_profundo",
  "cuello_vascular",
  "silla_costillas",
  "caos_clinico",
  "blando_profundo",
  "torax_caquectico",
  "esquina_osea",
  "pliegue_v",
  "superficie_viva",
  "bulto_focal",
]);

/** Genera una combinación procedural reproducible (semilla) para entrenar en terreno desconocido. */
export function generateRandomSurfaceCombo(seed = 50) {
  let s = (Math.abs(Math.floor(seed)) || 1) % 2147483647;
  const rnd = () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const shapes = ["silla", "fosa", "reborde", "cono"];
  const baseShape = shapes[Math.floor(rnd() * shapes.length)];
  const curvatureU = Number(((rnd() * 1.7) - 0.85).toFixed(2));
  const curvatureV = Number(((rnd() * 1.6) - 0.80).toFixed(2));
  const boneRidgeStrength = Number((0.35 + rnd() * 0.60).toFixed(2));
  const softness01 = Number((0.40 + rnd() * 0.50).toFixed(2));
  const ribWaveAmpCm = rnd() > 0.25 ? Number((0.22 + rnd() * 0.34).toFixed(2)) : 0;
  const ribTiltDeg = Math.round((rnd() * 56) - 28);
  const ribSpacingCm = Number((2.6 + rnd() * 1.1).toFixed(2));
  const fossaDepthCm = rnd() > 0.4 ? Number((0.25 + rnd() * 0.55).toFixed(2)) : 0;
  const stepHeightCm = baseShape === "reborde" ? Number((1.1 + rnd() * 0.8).toFixed(2)) : 0;
  const taper01 = baseShape === "cono" ? Number((0.35 + rnd() * 0.45).toFixed(2)) : 0;

  return {
    presetId: "mezcla",
    label: `Mezcla #${Math.abs(Math.floor(seed)) % 9999}`,
    shortLabel: `Mezcla #${Math.abs(Math.floor(seed)) % 9999}`,
    description: `Combinación procedural aleatoria (${baseShape}, costillas=${ribWaveAmpCm > 0 ? "sí" : "no"}, fosa=${fossaDepthCm > 0 ? "sí" : "no"}).`,
    baseShape,
    curvatureU,
    curvatureV,
    boneRidgeStrength,
    softness01,
    taper01,
    stepHeightCm,
    ribWaveAmpCm,
    ribTiltDeg,
    ribSpacingCm,
    fossaDepthCm,
  };
}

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

/**
 * M-PRO-55: SDF sólido exacto del volumen 3D del transductor (lente + carcasa + reborde notch)
 * en coordenadas locales de la sonda: lx (+markDir), ly (+planeNormal), lz (+beamDir, 0 = lente, <0 = mango).
 * Negativo = dentro del volumen rígido del transductor; positivo = fuera (cm).
 */
export function evalSolidProbeSignedDistance(probeType, lx, ly, lz) {
  const isPhased = probeType === "phased";
  const isCurv = probeType === "curvilinear";
  const baseRx = isPhased ? 1.25 : isCurv ? 2.75 : 2.28;
  const baseRy = isPhased ? 0.84 : isCurv ? 0.88 : 0.78;
  const curveZ = isCurv ? 0.42 : 0.0;

  // Perfil de ancho a lo largo del cuerpo (lz = 0 en lente -> lz = -6.8 en mango)
  const zUp = clamp(-lz, 0, 6.8);
  const bodyT = smoothstep(0.6, 4.8, zUp);
  const rx = lerp(baseRx, isPhased ? 1.05 : 1.38, bodyT);
  const ry = lerp(baseRy, 0.72, bodyT);

  // M-PRO-58: Redondeo de esquinas (cornerR = 0.36 cm) para eliminar aristas vivas de 90° y cortes en la piel
  const cornerR = isPhased ? 0.30 : 0.36;
  const uNorm = clamp(Math.abs(lx) / Math.max(0.5, baseRx), 0, 1.2);
  const lensFrontZ = 0.08 - curveZ * uNorm * uNorm;

  const dx = Math.abs(lx) - Math.max(0.15, rx - cornerR);
  const dy = Math.abs(ly) - Math.max(0.15, ry - cornerR);
  const dzFront = lz - (lensFrontZ - cornerR * 0.45);
  const dzBack = -6.8 - lz;
  const dz = Math.max(dzFront, dzBack);

  const ox = Math.max(dx, 0);
  const oy = Math.max(dy, 0);
  const oz = Math.max(dz, 0);
  const outDist = Math.hypot(ox, oy, oz);
  const inDist = Math.min(Math.max(dx, dy, dz), 0);
  return outDist + inDist - cornerR * 0.85;
}

export class ProceduralSurfaceField extends BaseSurfaceField {
  constructor(opts = {}) {
    const preset =
      (opts.presetId && (PROCEDURAL_SURFACE_PRESETS[opts.presetId] || COMPLEX_SURFACE_PRESETS[opts.presetId])) ||
      PROCEDURAL_SURFACE_PRESETS.silla;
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
    this._lastElasticField = null;
    this._prevDisp = null;
    this._viscoResidual = 0;

    this.params = {
      presetId: preset.id,
      baseShape: preset.baseShape,
      curvatureU: preset.curvatureU,
      curvatureV: preset.curvatureV,
      boneRidgeStrength: preset.boneRidgeStrength,
      softness01: preset.softness01,
      taper01: preset.taper01,
      stepHeightCm: preset.stepHeightCm,
      ribWaveAmpCm: preset.ribWaveAmpCm ?? 0,
      ribTiltDeg: preset.ribTiltDeg ?? 0,
      ribSpacingCm: preset.ribSpacingCm ?? 3.2,
      fossaDepthCm: preset.fossaDepthCm ?? 0,
      slopeUDeg: preset.slopeUDeg ?? 0,
      slopeVDeg: preset.slopeVDeg ?? 0,
      lCornerRidge: preset.lCornerRidge ?? 0,
      vGrooveAmpCm: preset.vGrooveAmpCm ?? 0,
      focalBumpCm: preset.focalBumpCm ?? 0,
      focalDipCm: preset.focalDipCm ?? 0,
      liveAmpCm: preset.liveAmpCm ?? 0,
      livePhase01: 0,
      maxIndentBoostCm: preset.maxIndentBoostCm ?? 0,
    };
    this.setParams(opts);
  }

  applyPreset(presetId) {
    const preset = PROCEDURAL_SURFACE_PRESETS[presetId] || COMPLEX_SURFACE_PRESETS[presetId] || PROCEDURAL_SURFACE_PRESETS.silla;
    this.params = {
      presetId: preset.id,
      baseShape: preset.baseShape,
      curvatureU: preset.curvatureU,
      curvatureV: preset.curvatureV,
      boneRidgeStrength: preset.boneRidgeStrength,
      softness01: preset.softness01,
      taper01: preset.taper01,
      stepHeightCm: preset.stepHeightCm,
      ribWaveAmpCm: preset.ribWaveAmpCm ?? 0,
      ribTiltDeg: preset.ribTiltDeg ?? 0,
      ribSpacingCm: preset.ribSpacingCm ?? 3.2,
      fossaDepthCm: preset.fossaDepthCm ?? 0,
      slopeUDeg: preset.slopeUDeg ?? 0,
      slopeVDeg: preset.slopeVDeg ?? 0,
      lCornerRidge: preset.lCornerRidge ?? 0,
      vGrooveAmpCm: preset.vGrooveAmpCm ?? 0,
      focalBumpCm: preset.focalBumpCm ?? 0,
      focalDipCm: preset.focalDipCm ?? 0,
      liveAmpCm: preset.liveAmpCm ?? 0,
      livePhase01: 0,
      maxIndentBoostCm: preset.maxIndentBoostCm ?? 0,
    };
    this.id = `nivel8_procedural_${preset.id}`;
    this.label = `Nivel 8 · Procedural (${preset.label})`;
    this.description = preset.description;
    this._prevDisp = null;
    this._lastElasticField = null;
    return this.getParams();
  }

  setLivePhase(phase01) {
    this.params.livePhase01 = ((Number(phase01) || 0) % 1 + 1) % 1;
    return this.params.livePhase01;
  }

  applyRandomCombo(seed = Date.now()) {
    const combo = generateRandomSurfaceCombo(seed);
    this.params = {
      presetId: combo.presetId,
      baseShape: combo.baseShape,
      curvatureU: combo.curvatureU,
      curvatureV: combo.curvatureV,
      boneRidgeStrength: combo.boneRidgeStrength,
      softness01: combo.softness01,
      taper01: combo.taper01,
      stepHeightCm: combo.stepHeightCm,
      ribWaveAmpCm: combo.ribWaveAmpCm,
      ribTiltDeg: combo.ribTiltDeg,
      ribSpacingCm: combo.ribSpacingCm,
      fossaDepthCm: combo.fossaDepthCm,
      slopeUDeg: 0,
      slopeVDeg: 0,
      lCornerRidge: 0,
      vGrooveAmpCm: 0,
      focalBumpCm: 0,
      focalDipCm: 0,
      liveAmpCm: 0,
      livePhase01: 0,
      maxIndentBoostCm: 0,
    };
    this.id = "nivel8_procedural_mezcla";
    this.label = `Nivel 8 · ${combo.label}`;
    this.description = combo.description;
    this._prevDisp = null;
    this._lastElasticField = null;
    return this.getParams();
  }

  setParams(next = {}) {
    if (next.presetId && (PROCEDURAL_SURFACE_PRESETS[next.presetId] || COMPLEX_SURFACE_PRESETS[next.presetId]) && next.applyPresetDefaults) {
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
    if (Number.isFinite(next.ribWaveAmpCm)) {
      this.params.ribWaveAmpCm = clamp(next.ribWaveAmpCm, 0.0, 0.75);
    }
    if (Number.isFinite(next.ribTiltDeg)) {
      this.params.ribTiltDeg = clamp(next.ribTiltDeg, -45, 45);
    }
    if (Number.isFinite(next.ribSpacingCm)) {
      this.params.ribSpacingCm = clamp(next.ribSpacingCm, 2.0, 4.5);
    }
    if (Number.isFinite(next.fossaDepthCm)) {
      this.params.fossaDepthCm = clamp(next.fossaDepthCm, 0.0, 1.4);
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
      (p.ribWaveAmpCm || 0).toFixed(2),
      (p.ribTiltDeg || 0).toFixed(1),
      (p.ribSpacingCm || 3.2).toFixed(2),
      (p.fossaDepthCm || 0).toFixed(2),
      (p.slopeUDeg || 0).toFixed(1),
      (p.slopeVDeg || 0).toFixed(1),
      (p.lCornerRidge || 0).toFixed(2),
      (p.vGrooveAmpCm || 0).toFixed(2),
      (p.focalBumpCm || 0).toFixed(2),
      (p.liveAmpCm || 0).toFixed(2),
      (p.livePhase01 || 0).toFixed(2),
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

  /** Coordenada transversal de costillas oblicuas (cm). */
  _ribCoord(u, v) {
    const rad = ((this.params.ribTiltDeg || 0) * Math.PI) / 180;
    return v * Math.cos(rad) - u * Math.sin(rad);
  }

  /** Cobertura ósea [0..1] según geometría, `boneRidgeStrength` y costillas compuestas. */
  _boneCoverageAt(u, v) {
    const strength = this.params.boneRidgeStrength;
    if (strength <= 0.02) return 0;

    let cov = 0;
    if (this.params.baseShape === "reborde") {
      const archV = this._rebordeArchV(u);
      cov = clamp(smoothstep(archV - 0.25, archV + 0.55, v) * strength, 0, 1);
    } else if (this.params.baseShape === "fosa") {
      const r = Math.hypot(u * 0.92, v * 1.05);
      cov = clamp(smoothstep(3.2, 4.9, r) * strength, 0, 1);
    } else if (this.params.baseShape === "cono") {
      const r = this._coneRadiusAtV(v);
      const frac = Math.abs(u) / Math.max(2.0, r);
      cov = clamp(smoothstep(0.68, 0.92, frac) * strength, 0, 1);
    } else {
      cov = clamp(smoothstep(3.4, 5.2, Math.abs(u)) * strength, 0, 1);
    }

    // Crestas costales compuestas (M-PRO-50): crestas del coseno = hueso rígido, valles = EIC blando
    const ribAmp = this.params.ribWaveAmpCm || 0;
    if (ribAmp > 0.04) {
      const spacing = Math.max(2.0, this.params.ribSpacingCm || 3.2);
      const s = this._ribCoord(u, v);
      const wave = 0.5 + 0.5 * Math.cos((2 * Math.PI * (s - spacing * 0.5)) / spacing);
      const ribCov = smoothstep(0.62, 0.90, wave) * strength;
      cov = Math.max(cov, clamp(ribCov, 0, 1));
    }

    // M-PRO-53: Esquina ósea en L (N9: clavícula en v=1.6 + esternón en u=-1.6)
    if ((this.params.lCornerRidge || 0) > 0.05) {
      const dClav = Math.abs(v - 1.6);
      const dStern = Math.abs(u + 1.6);
      const c1 = u >= -2.1 ? smoothstep(1.05, 0.25, dClav) : 0;
      const c2 = v <= 2.1 ? smoothstep(1.05, 0.25, dStern) : 0;
      cov = Math.max(cov, clamp(Math.max(c1, c2) * this.params.lCornerRidge * strength, 0, 1));
    }

    // M-PRO-53: Masa/bulto firme focal asimétrico (N12)
    if ((this.params.focalBumpCm || 0) > 0.05) {
      const rB = Math.hypot(u - 1.6, v - 0.6);
      cov = Math.max(cov, clamp(smoothstep(1.9, 0.7, rB) * strength, 0, 1));
    }
    return cov;
  }

  /** Altura de reposo z0(u, v) en cm (compone forma base + costillas oblicuas + fosa aditiva). */
  _evalBaseHeight(u, v) {
    const p = this.params;
    const ku = p.curvatureU * 0.052;
    const kv = p.curvatureV * 0.052;

    let z = 0;
    if (p.baseShape === "cono") {
      const rV = this._coneRadiusAtV(v);
      const uClamped = clamp(u, -0.88 * rV, 0.88 * rV);
      const dz = Math.sqrt(Math.max(1.4, rV * rV - uClamped * uClamped)) - rV;
      const ridge = p.boneRidgeStrength * 0.25 * smoothstep(0.65, 0.95, Math.abs(u) / Math.max(2.0, rV));
      z = dz - kv * v * v + ridge;
    } else if (p.baseShape === "reborde") {
      const archV = this._rebordeArchV(u);
      const archV0 = this._rebordeArchV(0);
      const sig = 0.5 * (1 + Math.tanh((v - archV) / 0.95));
      const sig0 = 0.5 * (1 + Math.tanh((0 - archV0) / 0.95));
      const stepH = p.stepHeightCm > 0 ? p.stepHeightCm : 1.45;
      const ridgeLift = p.boneRidgeStrength * 0.35 * smoothstep(archV - 0.1, archV + 0.8, v);
      z = stepH * (sig - sig0) + ridgeLift - ku * u * u - kv * v * v;
    } else {
      z = -ku * u * u - kv * v * v;
      if (p.baseShape === "fosa" && p.boneRidgeStrength > 0.02) {
        const r = Math.hypot(u * 0.92, v * 1.05);
        z += p.boneRidgeStrength * 0.45 * smoothstep(3.0, 5.4, r);
      } else if (p.baseShape === "silla" && p.boneRidgeStrength > 0.02) {
        z += p.boneRidgeStrength * 0.40 * smoothstep(3.2, 5.2, Math.abs(u));
      }
    }

    // Aditivo M-PRO-50: costillas paralelas u oblicuas (valle centrado en 0 para ventana inicial limpia)
    const ribAmp = p.ribWaveAmpCm || 0;
    if (ribAmp > 0.01) {
      const spacing = Math.max(2.0, p.ribSpacingCm || 3.2);
      const s = this._ribCoord(u, v);
      z += ribAmp * (0.5 - 0.5 * Math.cos((2 * Math.PI * s) / spacing));
    }

    // Aditivo M-PRO-50: fosa cóncava elíptica local (ej. subcostal o supraesternal profunda)
    const fossaD = p.fossaDepthCm || 0;
    if (fossaD > 0.01) {
      const cv = p.baseShape === "reborde" ? -1.4 : 0.0;
      const r2 = (u * u) / 9.5 + ((v - cv) * (v - cv)) / 7.5;
      z -= fossaD * Math.exp(-r2);
    }

    // Aditivo M-PRO-53: rampa inclinada en U / V (N7, N9)
    if (p.slopeUDeg) z += u * Math.tan((clamp(p.slopeUDeg, -35, 35) * Math.PI) / 180);
    if (p.slopeVDeg) z += v * Math.tan((clamp(p.slopeVDeg, -35, 35) * Math.PI) / 180);

    // Aditivo M-PRO-53: esquina ósea en L (N9)
    if ((p.lCornerRidge || 0) > 0.02) {
      const dClav = Math.abs(v - 1.6);
      const dStern = Math.abs(u + 1.6);
      const c1 = u >= -2.1 ? Math.exp(-(dClav * dClav) / 0.55) : 0;
      const c2 = v <= 2.1 ? Math.exp(-(dStern * dStern) / 0.55) : 0;
      z += p.lCornerRidge * 0.95 * Math.max(c1, c2);
    }

    // Aditivo M-PRO-53: pliegue/canal en V cerrado (N10)
    if ((p.vGrooveAmpCm || 0) > 0.01) {
      z += p.vGrooveAmpCm * (Math.sqrt(v * v + 0.45) - Math.sqrt(0.45));
    }

    // Aditivo M-PRO-53: bulto firme asimétrico + depresión blanda adyacente (N12)
    if ((p.focalBumpCm || 0) > 0.01) {
      const rb2 = (u - 1.6) * (u - 1.6) + (v - 0.6) * (v - 0.6);
      z += p.focalBumpCm * Math.exp(-rb2 / 2.2);
    }
    if ((p.focalDipCm || 0) > 0.01) {
      const rd2 = (u + 1.6) * (u + 1.6) + (v + 0.6) * (v + 0.6);
      z -= p.focalDipCm * Math.exp(-rd2 / 2.6);
    }

    // Aditivo M-PRO-53: respiración + pulso arterial en vivo (N11)
    if ((p.liveAmpCm || 0) > 0.01) {
      const resp = 0.5 * (1 - Math.cos(2 * Math.PI * (p.livePhase01 || 0)));
      const pulse = Math.pow(Math.max(0, Math.sin(4 * Math.PI * (p.livePhase01 || 0))), 4);
      const env = Math.exp(-((u * u) / 48 + (v * v) / 36));
      const pulseEnv = Math.exp(-(((u - 0.8) * (u - 0.8) + (v + 0.5) * (v + 0.5)) / 3.2));
      z += p.liveAmpCm * resp * env + 0.24 * pulse * pulseEnv;
    }

    return clamp(z, -4.8, 4.8);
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
    this._lastElasticField = null;
    return 0;
  }

  /** M-PRO-58: Indica si el campo viscoelástico aún se está asentando/recuperando entre frames. */
  needsViscoSettle() {
    return (this._viscoResidual || 0) > 0.012;
  }

  /** M-PRO-56: Interpolación bilineal de la altura elástica actual (piel deformada) para acoplar costillas/relieves. */
  _sampleElasticTopZ(u, v) {
    const f = this._lastElasticField;
    if (!f) return this._evalBaseHeight(u, v);
    const tu = clamp((u - this.uMin) / (this.uMax - this.uMin || 1), 0, 1) * f.segU;
    const tv = clamp((v - this.vMin) / (this.vMax - this.vMin || 1), 0, 1) * f.segV;
    const i0 = Math.min(f.segU - 1, Math.floor(tu));
    const j0 = Math.min(f.segV - 1, Math.floor(tv));
    const fx = tu - i0;
    const fy = tv - j0;
    const c = f.cols;
    const k00 = j0 * c + i0;
    const k10 = k00 + 1;
    const k01 = k00 + c;
    const k11 = k01 + 1;
    const z00 = f.topZ[k00];
    const z10 = f.topZ[k10];
    const z01 = f.topZ[k01];
    const z11 = f.topZ[k11];
    const z0 = z00 + (z10 - z00) * fx;
    const z1 = z01 + (z11 - z01) * fx;
    return z0 + (z1 - z0) * fy;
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
    const maxCompressCm = clamp(
      (lerp(0.58, 1.75, soft) + (this.params.maxIndentBoostCm || 0)) * (1 - boneCoverage * 0.72),
      0.15,
      2.85
    );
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
    const p = this.params;
    const hasHighFreqRelief =
      (p.ribWaveAmpCm || 0) > 0.05 ||
      (p.lCornerRidge || 0) > 0.05 ||
      (p.vGrooveAmpCm || 0) > 0.05 ||
      (p.focalBumpCm || 0) > 0.05;
    // M-PRO-54: En relieves compuestos con crestas afiladas, promediar el gradiente sobre un parche
    // del tamaño real de apoyo del lente (~0.75 cm) para eliminar latigazos de normal (>60°).
    const eps = hasHighFreqRelief ? 0.58 : 0.04;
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
    // M-PRO-54: Sondeo local de 4 vecinos para evitar mínimos locales en crestas afiladas o bultos
    const u0 = u;
    const v0 = v;
    for (const [du, dv] of [[-0.55, 0], [0.55, 0], [0, -0.55], [0, 0.55]]) {
      const cu = clamp(u0 + du, this.uMin, this.uMax);
      const cv = clamp(v0 + dv, this.vMin, this.vMax);
      const cd2 = dist2At(cu, cv);
      if (cd2 < bestD2) {
        bestD2 = cd2;
        u = cu;
        v = cv;
      }
    }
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

  buildMesh({ segU = 40, segV = 36, deform = null, probePose = null, probeType = "linear" } = {}) {
    const cu = deform ? deform.centerU : this.centerU;
    const cv = deform ? deform.centerV : this.centerV;
    const depth = deform ? deform.depthCm : this.depthCm;

    const cols = segU + 1;
    const rows = segV + 1;
    const topCount = cols * rows;
    const positions = new Float32Array(topCount * 2 * 3);
    const indices = [];

    // M-PRO-56: Campo elástico continuo sobre la grilla 2D (piel + tejido adyacente + costillas acopladas)
    const useSolidProbe = Boolean(probePose?.origin && probePose?.markDir && probePose?.planeNormal && probePose?.beamDir);
    const pO = useSolidProbe ? probePose.origin : null;
    const pM = useSolidProbe ? probePose.markDir : null;
    const pN = useSolidProbe ? probePose.planeNormal : null;
    const pB = useSolidProbe ? probePose.beamDir : null;
    const soft01 = clamp(this.params.softness01 ?? 0.5, 0.1, 1.0);

    const baseZ = new Float32Array(topCount);
    const reqDisp = new Float32Array(topCount);
    const uCoords = new Float32Array(cols);
    const vCoords = new Float32Array(rows);
    for (let i = 0; i < cols; i++) uCoords[i] = this.uMin + (this.uMax - this.uMin) * (i / segU);
    for (let j = 0; j < rows; j++) vCoords[j] = this.vMin + (this.vMax - this.vMin) * (j / segV);

    let hasContactDisp = false;
    for (let j = 0; j < rows; j++) {
      const v = vCoords[j];
      for (let i = 0; i < cols; i++) {
        const u = uCoords[i];
        const k = j * cols + i;
        const z0 = this._evalHeight(u, v, cu, cv, depth);
        baseZ[k] = z0;

        if (useSolidProbe) {
          const wx0 = u - pO[0];
          const wy0 = v - pO[1];
          if (wx0 * wx0 + wy0 * wy0 < 40.0) {
            let wz = z0;
            for (let it = 0; it < 24; it++) {
              const dx = u - pO[0];
              const dy = v - pO[1];
              const dz = wz - pO[2];
              const lx = dx * pM[0] + dy * pM[1] + dz * pM[2];
              const ly = dx * pN[0] + dy * pN[1] + dz * pN[2];
              const lz = dx * pB[0] + dy * pB[1] + dz * pB[2];
              const sd = evalSolidProbeSignedDistance(probeType, lx, ly, lz);
              if (sd >= 0.048) break;
              // M-PRO-57: Paso submilimétrico exacto (elimina escalones duros en el borde del lente)
              wz -= Math.max(0.015, (0.055 - sd) * 1.08);
            }
            if (wz < z0 - 1e-4) {
              reqDisp[k] = wz - z0;
              hasContactDisp = true;
            }
          }
        }
      }
    }

    // M-PRO-57: Difusión elástica isotrópica (8 vecinos, 10–16 pasadas) -> transición orgánica amplia sin artefactos de cruz
    const disp = new Float32Array(reqDisp);
    if (useSolidProbe && hasContactDisp) {
      const tmp = new Float32Array(topCount);
      const passes = Math.round(lerp(10, 16, soft01));
      for (let pass = 0; pass < passes; pass++) {
        for (let j = 0; j < rows; j++) {
          const jUp = j > 0 ? j - 1 : 0;
          const jDn = j < rows - 1 ? j + 1 : rows - 1;
          const rowC = j * cols;
          const rowU = jUp * cols;
          const rowD = jDn * cols;
          for (let i = 0; i < cols; i++) {
            const iLt = i > 0 ? i - 1 : 0;
            const iRt = i < cols - 1 ? i + 1 : cols - 1;
            const k = rowC + i;
            const avg =
              0.32 * disp[k] +
              0.12 * (disp[rowC + iLt] + disp[rowC + iRt] + disp[rowU + i] + disp[rowD + i]) +
              0.05 * (disp[rowU + iLt] + disp[rowU + iRt] + disp[rowD + iLt] + disp[rowD + iRt]);
            tmp[k] = avg < reqDisp[k] ? avg : reqDisp[k];
          }
        }
        disp.set(tmp);
      }

      // M-PRO-58: Convergencia acoplada del estado objetivo (tensión de membrana + verificación SDF)
      const maxCellSlope = segU >= 56 ? 0.16 : 0.28;
      const runSdfGuard = () => {
        for (let j = 0; j < rows; j++) {
          const v = vCoords[j];
          for (let i = 0; i < cols; i++) {
            const u = uCoords[i];
            const k = j * cols + i;
            const wx0 = u - pO[0];
            const wy0 = v - pO[1];
            if (wx0 * wx0 + wy0 * wy0 >= 40.0) continue;
            let wz = baseZ[k] + disp[k];
            for (let it = 0; it < 20; it++) {
              const dx = u - pO[0];
              const dy = v - pO[1];
              const dz = wz - pO[2];
              const lx = dx * pM[0] + dy * pM[1] + dz * pM[2];
              const ly = dx * pN[0] + dy * pN[1] + dz * pN[2];
              const lz = dx * pB[0] + dy * pB[1] + dz * pB[2];
              const sd = evalSolidProbeSignedDistance(probeType, lx, ly, lz);
              if (sd >= 0.045) break;
              wz -= Math.max(0.015, (0.055 - sd) * 1.15);
            }
            disp[k] = wz - baseZ[k];
          }
        }
      };
      for (let outer = 0; outer < 2; outer++) {
        runSdfGuard();
        for (let mp = 0; mp < 10; mp++) {
          let changed = false;
          for (let j = 0; j < rows; j++) {
            const rowC = j * cols;
            for (let i = 0; i < cols; i++) {
              const k = rowC + i;
              const d = disp[k];
              if (d >= -0.025) continue;
              const lim = d + maxCellSlope;
              if (i > 0 && disp[k - 1] > lim) { disp[k - 1] = lim; changed = true; }
              if (i < cols - 1 && disp[k + 1] > lim) { disp[k + 1] = lim; changed = true; }
              if (j > 0 && disp[k - cols] > lim) { disp[k - cols] = lim; changed = true; }
              if (j < rows - 1 && disp[k + cols] > lim) { disp[k + cols] = lim; changed = true; }
            }
          }
          if (!changed) break;
        }
      }
      runSdfGuard();

      // Memoria viscoelástica monótona hacia el estado objetivo ya convergido (0 oscilación, 0% GPU al asentarse)
      const prevSnapshot = this._prevDisp && this._prevDisp.length === topCount ? this._prevDisp : null;
      let maxViscoDelta = 0;
      if (prevSnapshot) {
        for (let k = 0; k < topCount; k++) {
          const target = disp[k];
          const pVal = prevSnapshot[k];
          const alpha = target < pVal ? 0.58 : 0.34;
          const blended = pVal + (target - pVal) * alpha;
          const nextV = blended < reqDisp[k] ? blended : reqDisp[k];
          const dAbs = Math.abs(nextV - target);
          if (dAbs > maxViscoDelta) maxViscoDelta = dAbs;
          disp[k] = nextV;
        }
        runSdfGuard();
      }
      this._viscoResidual = maxViscoDelta;
      this._prevDisp = new Float32Array(disp);
    } else if (this._prevDisp && this._prevDisp.length === topCount) {
      // Recuperación viscoelástica suave cuando se retira el contacto
      let maxViscoDelta = 0;
      for (let k = 0; k < topCount; k++) {
        disp[k] = this._prevDisp[k] * 0.72;
        if (Math.abs(disp[k]) < 1e-4) disp[k] = 0;
        if (Math.abs(disp[k]) > maxViscoDelta) maxViscoDelta = Math.abs(disp[k]);
      }
      this._viscoResidual = maxViscoDelta;
      this._prevDisp = new Float32Array(disp);
    } else {
      this._viscoResidual = 0;
    }

    const topZ = new Float32Array(topCount);
    for (let j = 0; j < rows; j++) {
      const v = vCoords[j];
      for (let i = 0; i < cols; i++) {
        const u = uCoords[i];
        const k = j * cols + i;
        const zTop = baseZ[k] + disp[k];
        topZ[k] = zTop;

        const idxTop = k * 3;
        positions[idxTop] = u;
        positions[idxTop + 1] = v;
        positions[idxTop + 2] = zTop;

        const idxBot = (topCount + k) * 3;
        positions[idxBot] = u;
        positions[idxBot + 1] = v;
        positions[idxBot + 2] = zTop - this.thicknessCm;
      }
    }
    this._lastElasticField = { segU, segV, cols, rows, topZ, disp };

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
    // M-PRO-58: 1 pasada de suavizado de normales en la cara superior para sombreado Cel sedoso sin facetas
    if (useSolidProbe) {
      const nCopy = new Float32Array(normals.subarray(0, topCount * 3));
      for (let j = 1; j < rows - 1; j++) {
        const rowC = j * cols;
        const rowU = (j - 1) * cols;
        const rowD = (j + 1) * cols;
        for (let i = 1; i < cols - 1; i++) {
          const k = rowC + i;
          const k3 = k * 3;
          const nx = 0.44 * nCopy[k3] + 0.14 * (nCopy[(k - 1) * 3] + nCopy[(k + 1) * 3] + nCopy[(rowU + i) * 3] + nCopy[(rowD + i) * 3]);
          const ny = 0.44 * nCopy[k3 + 1] + 0.14 * (nCopy[(k - 1) * 3 + 1] + nCopy[(k + 1) * 3 + 1] + nCopy[(rowU + i) * 3 + 1] + nCopy[(rowD + i) * 3 + 1]);
          const nz = 0.44 * nCopy[k3 + 2] + 0.14 * (nCopy[(k - 1) * 3 + 2] + nCopy[(k + 1) * 3 + 2] + nCopy[(rowU + i) * 3 + 2] + nCopy[(rowD + i) * 3 + 2]);
          const nl = Math.hypot(nx, ny, nz) || 1;
          normals[k3] = nx / nl;
          normals[k3 + 1] = ny / nl;
          normals[k3 + 2] = nz / nl;
        }
      }
    }
    const bounds = computeBounds(positions);
    return { positions, normals, indices: idxArr, bounds };
  }

  buildDeformedMesh({ centerU = 0, centerV = 0, depthCm = 0, segU = 68, segV = 60, probePose = null, probeType = "linear" } = {}) {
    this.setIndentation({ centerU, centerV, depthCm });
    return this.buildMesh({
      segU,
      segV,
      deform: { centerU: this.centerU, centerV: this.centerV, depthCm: this.depthCm },
      probePose,
      probeType,
    });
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
        const zCenter = this._sampleElasticTopZ(u, vCenter) - 0.62;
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
        const zCenter = this._sampleElasticTopZ(0, v) - rBone * 1.55;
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

    // M-PRO-50: barras costales subsuperficiales cuando el escenario compuesto tiene costillas
    if ((p.ribWaveAmpCm || 0) > 0.08 && p.boneRidgeStrength > 0.15) {
      const spacing = Math.max(2.0, p.ribSpacingCm || 3.2);
      const rad = ((p.ribTiltDeg || 0) * Math.PI) / 180;
      const cosA = Math.cos(rad);
      const sinA = Math.sin(rad);
      const ribOffsets = [-1.5 * spacing, -0.5 * spacing, 0.5 * spacing, 1.5 * spacing];
      for (let rIdx = 0; rIdx < ribOffsets.length; rIdx++) {
        const sTarget = ribOffsets[rIdx];
        const segU = 22;
        const segTheta = 10;
        const radius = 0.36;
        const positions = [];
        const indices = [];
        // M-PRO-57: Flexión de costilla como arco elástico suavizado (4 pasadas 1D, nunca sube sobre la piel)
        const uPts = new Float32Array(segU + 1);
        const vPts = new Float32Array(segU + 1);
        const zRaw = new Float32Array(segU + 1);
        const zSmooth = new Float32Array(segU + 1);
        for (let i = 0; i <= segU; i++) {
          const u = this.uMin + (this.uMax - this.uMin) * (i / segU);
          const vCenter = clamp((sTarget + u * sinA) / (cosA || 1e-6), this.vMin + 0.4, this.vMax - 0.4);
          uPts[i] = u;
          vPts[i] = vCenter;
          zRaw[i] = this._sampleElasticTopZ(u, vCenter) - 0.58;
          zSmooth[i] = zRaw[i];
        }
        for (let sp = 0; sp < 4; sp++) {
          const prevZ = new Float32Array(zSmooth);
          for (let i = 1; i < segU; i++) {
            const avg = 0.25 * prevZ[i - 1] + 0.5 * prevZ[i] + 0.25 * prevZ[i + 1];
            zSmooth[i] = Math.min(zRaw[i], avg);
          }
        }
        for (let i = 0; i <= segU; i++) {
          const u = uPts[i];
          const vCenter = vPts[i];
          const zCenter = zSmooth[i];
          for (let k = 0; k <= segTheta; k++) {
            const th = (k / segTheta) * Math.PI * 2;
            positions.push(u, vCenter + Math.cos(th) * radius * 1.1, zCenter + Math.sin(th) * radius * 0.65);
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
          id: `proc_comp_rib_${rIdx + 1}`,
          label: `Costilla compuesta ${rIdx + 1}`,
          mesh: {
            positions: posArr,
            normals: computeVertexNormals(posArr, idxArr),
            indices: idxArr,
            bounds: computeBounds(posArr),
          },
        });
      }
    }

    // M-PRO-53: barras óseas en L para N9 (clavícula + esternón)
    if ((p.lCornerRidge || 0) > 0.15) {
      const addBar = (id, label, samplePt) => {
        const segs = 18;
        const segTheta = 10;
        const r = 0.42;
        const pos = [];
        const idx = [];
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const [u, v] = samplePt(t);
          const zc = this._sampleElasticTopZ(u, v) - 0.60;
          for (let k = 0; k <= segTheta; k++) {
            const th = (k / segTheta) * Math.PI * 2;
            pos.push(u + Math.cos(th) * r * 0.85, v + Math.cos(th) * r * 0.85, zc + Math.sin(th) * r * 0.65);
          }
        }
        const st = segTheta + 1;
        for (let i = 0; i < segs; i++) {
          for (let k = 0; k < segTheta; k++) {
            const a = i * st + k;
            const b = (i + 1) * st + k;
            idx.push(a, b, b + 1, a, b + 1, a + 1);
          }
        }
        const pa = new Float32Array(pos);
        const ia = new Uint32Array(idx);
        out.push({
          id,
          label,
          mesh: { positions: pa, normals: computeVertexNormals(pa, ia), indices: ia, bounds: computeBounds(pa) },
        });
      };
      addBar("proc_lcorner_clavicle", "Cresta clavicular (L)", (t) => [-1.8 + t * (this.uMax + 1.4), 1.6]);
      addBar("proc_lcorner_sternum", "Cresta esternal (L)", (t) => [-1.6, this.vMin + 0.5 + t * (1.8 - this.vMin)]);
    }

    // M-PRO-53: núcleo firme subsuperficial para N12 (Bulto Focal)
    if ((p.focalBumpCm || 0) > 0.25) {
      const segLat = 8;
      const segLon = 12;
      const r = 0.85;
      const cx = 1.6;
      const cy = 0.6;
      const cz = this._sampleElasticTopZ(cx, cy) - 0.95;
      const pos = [];
      const idx = [];
      for (let i = 0; i <= segLat; i++) {
        const phi = (i / segLat) * Math.PI;
        for (let j = 0; j <= segLon; j++) {
          const th = (j / segLon) * Math.PI * 2;
          pos.push(
            cx + Math.sin(phi) * Math.cos(th) * r * 1.15,
            cy + Math.sin(phi) * Math.sin(th) * r,
            cz + Math.cos(phi) * r * 0.62
          );
        }
      }
      const st = segLon + 1;
      for (let i = 0; i < segLat; i++) {
        for (let j = 0; j < segLon; j++) {
          const a = i * st + j;
          const b = (i + 1) * st + j;
          idx.push(a, b, b + 1, a, b + 1, a + 1);
        }
      }
      const pa = new Float32Array(pos);
      const ia = new Uint32Array(idx);
      out.push({
        id: "proc_focal_bump_core",
        label: "Núcleo firme focal",
        mesh: { positions: pa, normals: computeVertexNormals(pa, ia), indices: ia, bounds: computeBounds(pa) },
      });
    }
    return out;
  }
}

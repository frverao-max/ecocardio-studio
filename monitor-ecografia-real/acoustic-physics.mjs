/**
 * Pure Ultrasound Acoustic Physics Engine (Zero DOM, Zero External Dependencies).
 *
 * Implements the authentic medical ultrasound signal chain:
 *   Transducer -> Pulse & PSF (Focus) -> Tissue Acoustic Impedance & Attenuation
 *   -> Fresnel Specular & Artifacts (Bone Shadow, Edge Shadow, Posterior Enhancement, Pleural A-Lines, Tilt Anisotropy)
 *   -> Coherent Rayleigh Speckle -> 3-Band TGC & Gain -> Logarithmic Compression (Dynamic Range dB)
 *   -> Clinical Chroma/Tint LUTs & Color Doppler BART (with Arterial Systolic Aliasing & Venous Compression Cutoff)
 */

export const SPEED_OF_SOUND_MS = 1540;
export const SPEED_OF_SOUND_CM_PER_US = 0.154;

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// =============================================================================
// 1. REAL TRANSDUCER PROFILES (FREQUENCY, WAVELENGTH, AXIAL/LATERAL PSF)
// =============================================================================
export const TRANSDUCER_PROFILES = {
  linear: {
    id: "linear",
    name: "Linear",
    freqMhz: 11.0, // 10–12 MHz vascular/MSK probe
    freqRangeLabel: "10–12 MHz",
    freqLabel: "11.0 MHz",
    wavelengthMm: 1.54 / 11.0, // 0.14 mm
    pulseCycles: 2.5,
    axialResMm: (2.5 * (1.54 / 11.0)) * 0.5, // ~0.18 mm
    focalLateralMm: 0.48,
    rayleighRangeCm: 2.0,
    defaultFocusRatio: 0.44,
    speckleScaleLat: 1.45,
    speckleScaleAx: 1.65,
    numRays: 340,
    numSamples: 256,
    mechanicalIndex: 0.72,
    thermalIndex: 0.3,
  },
  curvilinear: {
    id: "curvilinear",
    name: "Curvilinear",
    freqMhz: 3.5,
    freqRangeLabel: "2–5 MHz",
    freqLabel: "3.5 MHz",
    wavelengthMm: 1.54 / 3.5, // 0.44 mm
    pulseCycles: 3.0,
    axialResMm: (3.0 * (1.54 / 3.5)) * 0.5, // ~0.66 mm
    focalLateralMm: 1.55,
    rayleighRangeCm: 4.8,
    defaultFocusRatio: 0.50,
    speckleScaleLat: 1.12,
    speckleScaleAx: 1.28,
    numRays: 240,
    numSamples: 232,
    mechanicalIndex: 0.94,
    thermalIndex: 0.5,
  },
  phased: {
    id: "phased",
    name: "Phased Array",
    freqMhz: 2.5,
    freqRangeLabel: "1–4 MHz",
    freqLabel: "2.5 MHz",
    wavelengthMm: 1.54 / 2.5, // 0.616 mm
    pulseCycles: 3.2,
    axialResMm: (3.2 * (1.54 / 2.5)) * 0.5, // ~0.99 mm
    focalLateralMm: 2.05,
    rayleighRangeCm: 5.5,
    defaultFocusRatio: 0.52,
    speckleScaleLat: 0.96,
    speckleScaleAx: 1.12,
    numRays: 232,
    numSamples: 232,
    mechanicalIndex: 1.08,
    thermalIndex: 0.6,
  },
};

export function getTransducerProfile(probeSpec) {
  const key = probeSpec?.sectorType || probeSpec?.id || "linear";
  return TRANSDUCER_PROFILES[key] || TRANSDUCER_PROFILES.linear;
}

/**
 * Compute authentic Point Spread Function (PSF) width and focal energy boost at depthCm.
 * Lateral PSF is sharpest at focusCm and diverges symmetrically with |depth - focus| / zR.
 */
export function computePsfAtDepth(depthCm, focusCm, profile) {
  const zR = Math.max(0.8, profile.rayleighRangeCm);
  const dz = depthCm - focusCm;
  const u = dz / zR;
  const divergence = Math.sqrt(1 + u * u);
  // Far field diverges slightly more than near field
  const asym = dz > 0 ? 1 + 0.14 * Math.min(3, dz / zR) : 1;
  const lateralMm = profile.focalLateralMm * divergence * asym;
  const axialMm = profile.axialResMm * (1 + 0.04 * Math.min(4, depthCm / Math.max(1.5, zR)));
  // Subtle acoustic intensity concentration inside focal zone (~+16% at exact focus)
  const focalGain = 0.88 + 0.24 / Math.sqrt(1 + 0.65 * u * u);
  // Lateral blur strength (0 = razor sharp at focus, up to 1.0 in far field)
  const blurAmount = clamp((divergence * asym - 1.0) * 0.42, 0, 1.0);
  return { axialMm, lateralMm, focalGain, blurAmount };
}

// =============================================================================
// 2. REAL ACOUSTIC TISSUE MATERIALS (MRayl, dB/cm·MHz, ANISOTROPY, ECHOTEXTURE)
// =============================================================================
export const ACOUSTIC_MATERIALS = {
  background_soft: {
    id: "background_soft",
    Z: 1.56,            // MRayl
    attenDbCmMhz: 0.62, // dB / (cm · MHz)
    backscatter: 0.14,
    wallSpecular: 0.28,
    anisotropy: 0.06,
    texture: "soft",
    isFluid: false,
    isBone: false,
    isAir: false,
  },
  subcutaneous_fat: {
    id: "subcutaneous_fat",
    Z: 1.38,
    attenDbCmMhz: 0.63,
    backscatter: 0.26,
    wallSpecular: 0.56,
    anisotropy: 0.08,
    texture: "fat",
    isFluid: false,
    isBone: false,
    isAir: false,
  },
  fascia: {
    id: "fascia",
    Z: 1.82,
    attenDbCmMhz: 1.15,
    backscatter: 0.88,
    wallSpecular: 0.94,
    anisotropy: 0.34,
    texture: "fibrous",
    isFluid: false,
    isBone: false,
    isAir: false,
  },
  muscle: {
    id: "muscle",
    Z: 1.70,
    attenDbCmMhz: 0.98,
    backscatter: 0.29,
    wallSpecular: 0.66,
    anisotropy: 0.52,
    texture: "muscle",
    isFluid: false,
    isBone: false,
    isAir: false,
  },
  tendon: {
    id: "tendon",
    Z: 1.78,
    attenDbCmMhz: 1.35,
    backscatter: 0.86,
    wallSpecular: 0.92,
    anisotropy: 0.92, // Classic dramatic MSK tilt anisotropy!
    texture: "tendon",
    isFluid: false,
    isBone: false,
    isAir: false,
  },
  nerve: {
    id: "nerve",
    Z: 1.66,
    attenDbCmMhz: 0.88,
    backscatter: 0.74,
    wallSpecular: 0.86,
    anisotropy: 0.44, // Moderate anisotropy (less than tendon)
    texture: "nerve",
    isFluid: false,
    isBone: false,
    isAir: false,
  },
  blood_artery: {
    id: "blood_artery",
    Z: 1.61,
    attenDbCmMhz: 0.16, // Low attenuation -> genuine Posterior Acoustic Enhancement!
    backscatter: 0.015, // Anechoic lumen
    wallSpecular: 0.94, // Crisp double-line intima-media arterial wall
    anisotropy: 0.14,
    texture: "lumen",
    isFluid: true,
    isBone: false,
    isAir: false,
    flowType: "artery",
  },
  blood_vein: {
    id: "blood_vein",
    Z: 1.61,
    attenDbCmMhz: 0.16,
    backscatter: 0.020,
    wallSpecular: 0.76, // Thinner venous wall
    anisotropy: 0.12,
    texture: "lumen",
    isFluid: true,
    isBone: false,
    isAir: false,
    flowType: "vein",
  },
  myocardium: {
    id: "myocardium",
    Z: 1.68,
    attenDbCmMhz: 0.82,
    backscatter: 0.52,
    wallSpecular: 0.82,
    anisotropy: 0.24,
    texture: "myocardium",
    isFluid: false,
    isBone: false,
    isAir: false,
  },
  cardiac_wall: {
    id: "cardiac_wall",
    Z: 1.68,
    attenDbCmMhz: 0.78,
    backscatter: 0.50,
    wallSpecular: 0.88,
    anisotropy: 0.22,
    texture: "myocardium",
    isFluid: false,
    isBone: false,
    isAir: false,
    flowType: "cardiac_cavity",
  },
  valve: {
    id: "valve",
    Z: 1.76,
    attenDbCmMhz: 0.95,
    backscatter: 0.88,
    wallSpecular: 0.95,
    anisotropy: 0.22,
    texture: "fibrous",
    isFluid: false,
    isBone: false,
    isAir: false,
  },
  liver: {
    id: "liver",
    Z: 1.65,
    attenDbCmMhz: 0.68,
    backscatter: 0.48,
    wallSpecular: 0.68,
    anisotropy: 0.05,
    texture: "parenchyma",
    isFluid: false,
    isBone: false,
    isAir: false,
  },
  cartilage: {
    id: "cartilage",
    Z: 1.66,
    attenDbCmMhz: 0.75,
    backscatter: 0.36,
    wallSpecular: 0.72,
    anisotropy: 0.12,
    texture: "parenchyma",
    isFluid: false,
    isBone: false,
    isAir: false,
  },
  bone: {
    id: "bone",
    Z: 7.80,            // Massive impedance jump -> Fresnel R ~ 0.42 + total absorption
    attenDbCmMhz: 15.0,
    backscatter: 0.99,
    wallSpecular: 1.00,
    anisotropy: 0.08,
    texture: "bone",
    isFluid: false,
    isBone: true,
    isAir: false,
  },
  lung_air: {
    id: "lung_air",
    Z: 0.0004,          // Tissue-air interface R ~ 0.999 -> Pleural line + A-lines!
    attenDbCmMhz: 40.0,
    backscatter: 0.99,
    wallSpecular: 1.00,
    anisotropy: 0.05,
    texture: "air",
    isFluid: false,
    isBone: false,
    isAir: true,
  },
};

const VALVE_IDS = new Set(["mitral", "tricuspid", "aortic_valve", "pulmonary_valve"]);
const CARDIAC_CHAMBER_IDS = new Set(["lv", "rv", "la", "ra", "aorta", "desc_aorta", "ivc", "svc", "pulmonary", "pulmonary_veins"]);
const MYO_IDS = new Set(["septum", "papillary", "moderator_band", "coronaries", "cardiac_veins"]);

/** Map any anatomical structure object into its true physical acoustic material. */
export function classifyStructureMaterial(s) {
  if (!s) return ACOUSTIC_MATERIALS.background_soft;
  if (s.acousticMaterial && ACOUSTIC_MATERIALS[s.acousticMaterial]) {
    return ACOUSTIC_MATERIALS[s.acousticMaterial];
  }
  const id = s.id || "";
  if (s.isAirArtifact || id === "lungs") return ACOUSTIC_MATERIALS.lung_air;
  if (s.acousticShadow || id === "humerus" || id === "radius" || id === "ulna" || id === "ribs" || id === "sternum") {
    return ACOUSTIC_MATERIALS.bone;
  }
  if (s.isTendon) return ACOUSTIC_MATERIALS.tendon;
  if (s.isNerve) return ACOUSTIC_MATERIALS.nerve;
  if (s.hollowLumen) {
    if (s.pulsatileArtery) return ACOUSTIC_MATERIALS.blood_artery;
    return ACOUSTIC_MATERIALS.blood_vein;
  }
  if (VALVE_IDS.has(id)) return ACOUSTIC_MATERIALS.valve;
  if (id === "pericardium" || id === "diaphragm" || id === "fascia" || id === "interosseous_mem") {
    return ACOUSTIC_MATERIALS.fascia;
  }
  if (s.isMuscle) return ACOUSTIC_MATERIALS.muscle;
  if (id === "liver") return ACOUSTIC_MATERIALS.liver;
  if (id === "costal_cartilage") return ACOUSTIC_MATERIALS.cartilage;
  if (id === "skin" || id === "right_hand" || id === "phantom") return ACOUSTIC_MATERIALS.subcutaneous_fat;
  if (MYO_IDS.has(id)) return ACOUSTIC_MATERIALS.myocardium;
  if (CARDIAC_CHAMBER_IDS.has(id)) return ACOUSTIC_MATERIALS.cardiac_wall;
  return ACOUSTIC_MATERIALS.myocardium;
}

// =============================================================================
// 3. FRESNEL REFLECTION, ATTENUATION, ANISOTROPY, TGC & LOG COMPRESSION
// =============================================================================

/**
 * Acoustic amplitude reflection coefficient |r| = |(Z2 - Z1) / (Z2 + Z1)|
 * boosted slightly for clinically detectable subtle soft-tissue interfaces.
 */
export function fresnelReflectionAmp(z1, z2) {
  const denom = Math.max(1e-5, z1 + z2);
  const r = Math.abs(z2 - z1) / denom;
  return clamp(r, 0, 1);
}

/**
 * Two-way acoustic attenuation multiplier across deltaDepthCm at freqMhz.
 * Physically: A_dB = 2 * alpha * f * dz ; linear = 10^(-A_dB / 20).
 */
export function twoWayAttenuationFactor(attenDbCmMhz, freqMhz, deltaDepthCm) {
  const effFreq = freqMhz > 6 ? 4.0 + (freqMhz - 6) * 0.30 : freqMhz * 0.92;
  const db = 2 * attenDbCmMhz * effFreq * Math.max(0, deltaDepthCm);
  return Math.pow(10, -db / 20);
}

/**
 * Scanner-preamp-compensated differential attenuation step along a ray:
 * Modern ultrasound receivers apply an internal analog baseline TGC ramp (~0.76 dB/cm·MHz)
 * so healthy muscle stays readable down to full depth while:
 *  - Low-attenuation fluid/blood (0.16 dB/cm·MHz) gains relative energy -> genuine Posterior Acoustic Enhancement!
 *  - High-attenuation tendon/fibrous tissue loses slightly more energy -> subtle posterior shadowing!
 */
export function differentialAttenuationStep(attenDbCmMhz, freqMhz, deltaDepthCm, baselineAlpha = 0.78) {
  const effFreq = freqMhz > 6 ? 2.6 : freqMhz * 0.72;
  // Mild residual depth roll-off (~0.65 dB/cm) in normal tissue so Far TGC remains meaningful
  const residualDbPerCm = 0.65;
  const diffDb = (2 * (attenDbCmMhz - baselineAlpha) * effFreq + residualDbPerCm) * Math.max(0, deltaDepthCm);
  return Math.pow(10, -diffDb / 20);
}

/**
 * Compute real probe-angle anisotropy attenuation (Tilt & oblique beam incidence).
 * Tendons lose up to ~78% brightness at |tilt| >= 15°; nerves ~38%; muscle ~32%.
 */
export function computeAnisotropyFactor(material, tiltDeg = 0, rockDeg = 0) {
  const aniso = material.anisotropy || 0;
  if (aniso <= 0.05) return 1.0;
  const absTilt = Math.abs(tiltDeg) + Math.abs(rockDeg) * 0.35;
  if (absTilt < 0.5) return 1.0;
  // Narrower angular acceptance cone for tendons (~9.5°), wider for nerves (~22°) and muscles (~26°)
  const coneDeg =
    material.id === "tendon" ? 9.5
    : material.id === "nerve" ? 22.0
    : material.id === "muscle" ? 25.0
    : 30.0;
  const drop = Math.exp(-Math.pow(absTilt / coneDeg, 2));
  const floor = 1.0 - aniso * 0.84;
  return floor + (1.0 - floor) * drop;
}

/**
 * Smooth 3-band Time Gain Compensation (Near 0%, Mid 50%, Far 100%).
 * Each slider value is in [0.45 .. 1.65] where 1.0 = neutral 0 dB flat curve.
 */
export function evaluateTgc3Band(depthCm, maxDepthCm, { tgcNear = 1.0, tgcMid = 1.0, tgcFar = 1.0 } = {}) {
  const u = clamp(depthCm / Math.max(0.5, maxDepthCm), 0, 1);
  if (u <= 0.5) {
    const t = smoothstep(0, 0.5, u);
    return tgcNear + (tgcMid - tgcNear) * t;
  }
  const t = smoothstep(0.5, 1.0, u);
  return tgcMid + (tgcFar - tgcMid) * t;
}

/**
 * True RF Envelope Logarithmic Compression controlled by Dynamic Range (35–80 dB).
 * Calibrated to clinical B-mode contrast:
 *   - Pure air / cortical bone shadow (rf <= 0.0005) -> 0.0 (velvety diagnostic black)
 *   - Anechoic blood lumen (rf ~ 0.0025) -> near-black unless Gain > 130%
 *   - Hypoechoic muscle (rf ~ 0.06..0.11) -> rich dark-mid clinical gray
 *   - Specular fascia / intima-media / bone cortex (rf ~ 0.70..1.35) -> crisp luminous white
 */
export function compressRfLog(rfEnvelope, dynamicRangeDb = 55, gain = 1.0) {
  if (rfEnvelope <= 0.0004) return 0;
  const dr = clamp(dynamicRangeDb, 35, 80);
  const g = clamp(gain, 0.25, 1.85);
  // Gain maps logarithmically (~+/- 12 dB over slider range)
  const amp = Math.max(1e-6, rfEnvelope * Math.pow(g, 1.85));
  const db = 20 * Math.log10(amp / 1.25);
  const norm = (db + dr) / dr;
  if (norm <= 0) return 0;
  if (norm >= 1) return 1;
  // Clinical contrast gamma: deepens darks for velvety black lumens/shadows while keeping crisp mid-bright detail
  return Math.pow(norm, 1.24);
}

// =============================================================================
// 4. COHERENT RAYLEIGH SPECKLE FIELD (PRECOMPUTED ZERO-GC HD TEXTURE)
// =============================================================================

function hashU32(x, y, seed = 1337) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * Build a tileable 2D coherent Rayleigh speckle field:
 * Generates complex Gaussian scatterers (Re + i*Im), filters them with a fine
 * anisotropic PSF kernel, and takes magnitude sqrt(Re^2 + Im^2) -> TRUE Rayleigh statistics!
 */
export function buildRayleighSpeckleField(size = 256) {
  const n = size * size;
  const re0 = new Float32Array(n);
  const im0 = new Float32Array(n);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u1 = Math.max(1e-6, hashU32(x, y, 17));
      const u2 = hashU32(x, y, 53);
      const r = Math.sqrt(-2 * Math.log(u1));
      const ang = 2 * Math.PI * u2;
      const idx = y * size + x;
      re0[idx] = r * Math.cos(ang);
      im0[idx] = r * Math.sin(ang);
    }
  }

  // Tighter clinical 3-tap lateral x 3-tap axial PSF correlation for silky high-frequency grain
  const tmpRe = new Float32Array(n);
  const tmpIm = new Float32Array(n);
  const kx = [0.24, 0.52, 0.24];
  const ky = [0.18, 0.64, 0.18];
  const mask = size - 1;

  for (let y = 0; y < size; y++) {
    const row = y * size;
    for (let x = 0; x < size; x++) {
      let sr = 0, si = 0;
      for (let k = -1; k <= 1; k++) {
        const j = row + ((x + k) & mask);
        const w = kx[k + 1];
        sr += re0[j] * w;
        si += im0[j] * w;
      }
      tmpRe[row + x] = sr;
      tmpIm[row + x] = si;
    }
  }

  const out = new Float32Array(n);
  let mean = 0;
  for (let y = 0; y < size; y++) {
    const row = y * size;
    for (let x = 0; x < size; x++) {
      let sr = 0, si = 0;
      for (let k = -1; k <= 1; k++) {
        const j = ((y + k) & mask) * size + x;
        const w = ky[k + 1];
        sr += tmpRe[j] * w;
        si += tmpIm[j] * w;
      }
      const mag = Math.sqrt(sr * sr + si * si);
      out[row + x] = mag;
      mean += mag;
    }
  }
  mean /= Math.max(1, n);
  const invMean = 1 / Math.max(1e-4, mean);
  for (let i = 0; i < n; i++) {
    out[i] = clamp(out[i] * invMean, 0.24, 2.05);
  }
  return { size, mask, data: out };
}

// =============================================================================
// 5. CLINICAL CHROMA / TINT 256-ENTRY COLOR MAPS
// =============================================================================
export const CHROMA_PRESETS = [
  { id: "gray", label: "Gray", shortLabel: "Gray", desc: "Escala de grises B-Mode clásica" },
  { id: "amber", label: "Ámbar / Sepia", shortLabel: "Ámbar", desc: "Tint sepia cálido (realce de nervios y miocardio)" },
  { id: "ice", label: "Ice Blue", shortLabel: "Ice", desc: "Tint azul clínico (contraste vascular y endocardio)" },
  { id: "gold", label: "Vascular Gold", shortLabel: "Gold", desc: "Tint dorado vascular de alto contraste" },
];

function lerpRgb(c0, c1, t) {
  return [
    Math.round(c0[0] + (c1[0] - c0[0]) * t),
    Math.round(c0[1] + (c1[1] - c0[1]) * t),
    Math.round(c0[2] + (c1[2] - c0[2]) * t),
  ];
}

function buildPaletteLut(stops) {
  const lut = new Uint8Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    const u = i / 255;
    let sIdx = 0;
    while (sIdx < stops.length - 2 && u > stops[sIdx + 1][0]) sIdx++;
    const a = stops[sIdx];
    const b = stops[sIdx + 1];
    const t = clamp((u - a[0]) / Math.max(1e-5, b[0] - a[0]), 0, 1);
    const [r, g, bl] = lerpRgb(a[1], b[1], t);
    lut[i * 3] = r;
    lut[i * 3 + 1] = g;
    lut[i * 3 + 2] = bl;
  }
  return lut;
}

export const CHROMA_LUTS = {
  gray: buildPaletteLut([
    [0.00, [4, 6, 9]],
    [0.25, [54, 58, 63]],
    [0.55, [136, 141, 147]],
    [0.82, [212, 217, 223]],
    [1.00, [252, 254, 255]],
  ]),
  amber: buildPaletteLut([
    [0.00, [6, 5, 4]],
    [0.24, [58, 38, 22]],
    [0.52, [152, 102, 54]],
    [0.80, [228, 178, 108]],
    [1.00, [255, 244, 214]],
  ]),
  ice: buildPaletteLut([
    [0.00, [4, 7, 13]],
    [0.26, [24, 56, 96]],
    [0.56, [76, 144, 198]],
    [0.82, [176, 222, 244]],
    [1.00, [244, 252, 255]],
  ]),
  gold: buildPaletteLut([
    [0.00, [6, 5, 3]],
    [0.22, [52, 42, 16]],
    [0.52, [158, 126, 36]],
    [0.80, [238, 200, 84]],
    [1.00, [255, 249, 218]],
  ]),
};

export function getChromaLut(chromaId) {
  return CHROMA_LUTS[chromaId] || CHROMA_LUTS.gray;
}

// =============================================================================
// 6. COLOR DOPPLER BART PHYSICS (RED TOWARD / BLUE AWAY + SYSTOLIC ALIASING)
// =============================================================================

/**
 * Evaluate BART Color Doppler RGBA for a blood-filled structure at normalized radial
 * position rNorm (0 = vessel center, 1 = wall -> parabolic laminar Poiseuille profile!).
 *
 * - Arteries: high-velocity pulsatile red/orange with peak systolic yellow -> cyan/blue aliasing!
 * - Veins: continuous low-velocity blue flow that weakens and shuts off under Compress!
 */
export function evaluateColorDoppler({
  flowType,
  rNorm = 0,
  cyclePhase = 0.2,
  pulse01 = 0.3,
  compression01 = 0,
  tiltDeg = 0,
  nyquistCms = 38,
  structureId = "",
  isSuperficialVein = false,
  tourniquet = false,
}) {
  // Parabolic Poiseuille laminar velocity profile: peak at lumen center, zero at wall
  const profile = Math.max(0, 1 - rNorm * rNorm);
  if (profile < 0.08) return null;

  // Mild Doppler steering sensitivity: real probes steer Color Box ~15-20°, plus user Tilt modulates cos(theta)
  const steerAngleRad = ((20 + clamp(tiltDeg, -35, 35) * 0.75) * Math.PI) / 180;
  const dopplerCos = Math.max(0.28, Math.abs(Math.sin(steerAngleRad)));
  const dirFlip = tiltDeg < -22 ? -1 : 1;

  let velCms = 0;

  if (flowType === "artery") {
    // Authentic triphasic/biphasic arterial waveform: sharp systolic upstroke + slight dicrotic notch + low diastolic flow
    const p = ((cyclePhase % 1) + 1) % 1;
    const systolePeak = Math.exp(-Math.pow((p - 0.18) / 0.085, 2));
    const earlyDiastoleRev = -0.14 * Math.exp(-Math.pow((p - 0.37) / 0.055, 2));
    const lateForward = 0.22 * Math.exp(-Math.pow((p - 0.56) / 0.16, 2));
    const wave = clamp(0.18 + 0.85 * systolePeak + 0.32 * pulse01 + earlyDiastoleRev + lateForward, -0.22, 1.38);
    // Peak arterial velocity ~58 cm/s (exceeds 38 cm/s Nyquist at center during peak systole -> realistic aliasing!)
    velCms = 56 * wave * profile * (0.65 + 0.55 * dopplerCos) * dirFlip;
  } else if (flowType === "vein") {
    // Differential venous compression cutoff:
    // - Superficial veins without tourniquet collapse & lose flow under light-moderate pressure (~0.54)
    // - With tourniquet: venous engorgement slows passive flow slightly (~14 cm/s) but keeps lumen patent up to ~0.82!
    const cutoff = isSuperficialVein
      ? (tourniquet ? 0.82 : 0.54)
      : (tourniquet ? 0.88 : 0.76);
    const patency = clamp(1 - Math.pow(compression01 / cutoff, 1.55), 0, 1);
    if (patency <= 0.04) return null;
    // Steady low-velocity continuous venous return with subtle respiratory/cardiac phasicity
    const phasic = 0.82 + 0.18 * Math.sin(cyclePhase * Math.PI * 2);
    const baseVenousVel = tourniquet ? -14.5 : -22.0;
    // Negative sign = Blue Away (opposite to arterial red on BART scale)
    velCms = baseVenousVel * phasic * patency * profile * (0.65 + 0.55 * dopplerCos) * dirFlip;
  } else if (flowType === "cardiac") {
    const p = ((cyclePhase % 1) + 1) % 1;
    const isSystole = p < 0.38;
    const isLeftSide = structureId === "lv" || structureId === "la";
    if (isSystole) {
      const sys = Math.sin((p / 0.38) * Math.PI);
      velCms = (isLeftSide ? -44 : -32) * sys * profile;
    } else {
      const dia = Math.sin(((p - 0.38) / 0.62) * Math.PI);
      velCms = (isLeftSide ? 36 : 26) * dia * profile;
    }
  } else {
    return null;
  }

  const speed = Math.abs(velCms);
  if (speed < 2.2) return null;

  // BART Nyquist wrap (Aliasing!)
  const nyq = Math.max(15, nyquistCms);
  let vWrapped = velCms;
  let aliased = false;
  if (vWrapped > nyq) {
    vWrapped = vWrapped - 2 * nyq;
    aliased = true;
  } else if (vWrapped < -nyq) {
    vWrapped = vWrapped + 2 * nyq;
    aliased = true;
  }

  const u = clamp(vWrapped / nyq, -1, 1);
  let r, g, b;
  if (u >= 0) {
    // Red (low positive) -> Bright Orange -> Yellow (approaching +Nyquist)
    r = Math.round(135 + 120 * Math.pow(u, 0.55));
    g = Math.round(16 + 228 * Math.pow(u, 1.45));
    b = Math.round(12 + 46 * Math.pow(u, 2.2));
  } else {
    // Dark Blue (low negative) -> Royal Blue -> Bright Cyan (approaching -Nyquist / aliased core)
    const a = -u;
    r = Math.round(10 + 48 * Math.pow(a, 1.9));
    g = Math.round(45 + 195 * Math.pow(a, 1.15));
    b = Math.round(150 + 105 * Math.pow(a, 0.55));
  }
  const alpha = clamp(0.46 + 0.44 * Math.min(1, speed / (nyq * 0.72)) + (aliased ? 0.08 : 0), 0.32, 0.92);
  return { r, g, b, alpha, aliased, velCms };
}

// =============================================================================
// 7. REAL ACOUSTIC TIMING & CLINICAL TELEMETRY
// =============================================================================
export function computeAcousticTelemetry(depthCm, probeSpec, focusCm) {
  const profile = getTransducerProfile(probeSpec);
  const depthM = Math.max(0.035, depthCm / 100);
  const prfHz = SPEED_OF_SOUND_MS / (2 * depthM);
  const scanlines = profile.numRays;
  const rawFps = prfHz / scanlines;
  const fps = clamp(Math.round(rawFps * 0.86), 18, 95);
  const psf = computePsfAtDepth(focusCm, focusCm, profile);
  return {
    freqMhz: profile.freqMhz,
    freqLabel: profile.freqLabel,
    prfKhz: Number((prfHz / 1000).toFixed(1)),
    fps,
    axialResMm: Number(psf.axialMm.toFixed(2)),
    lateralResMm: Number(psf.lateralMm.toFixed(2)),
    mi: profile.mechanicalIndex,
    ti: profile.thermalIndex,
  };
}

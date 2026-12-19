/**
 * Mecánica Modular 05 — Doppler Espectral en Tiempo Real (PW, HPRF, CW) + Gate Móvil 2D/3D + Audio WebAudio.
 * Subcarpeta aislada: `monitor-ecografia-real/mecanicas/05-doppler-espectral-pw-cw/`
 *
 * Física clínica auténtica (ASE/EACVI + Mindray TE7):
 *   - Volumen de muestra (SV Gate) 100% móvil en tiempo real sobre el monitor ECO 2D (arrastre libre en ángulo y profundidad).
 *   - Proyección exacta 3D -> 2D: calcula la coordenada 3D real del Gate (`gateWorld = origin + beamUnit * depth`)
 *     y evalúa el campo hemodinámico anatómico real (TSVI óptimo a -5 mm, Válvula Aórtica, Raíz Aórtica,
 *     Cavidad VI proximal, Zona TRIV, Válvula Mitral E/A, Válvula Tricúspide, Miocardio/Septo sin flujo, y vasos periféricos).
 *   - Ecuación Doppler física real: `v_meas = -(flowDir · beamUnit) * v_true` con ángulo verdadero `theta = acos(|flowDir · beamUnit|)`.
 *   - Envolvente espectral con grano Rayleigh multi-lámina: ventana sistólica hueca en TSVI con Gate 3–5 mm,
 *     ensanchamiento espectral al abrir el Gate (8–12 mm) o en turbulencia, clic único de cierre aórtico en TSVI óptimo,
 *     doble clic + aceleración en válvula aórtica, y aliasing circular real por límite de Nyquist (`wrapNyquist`).
 *   - Conmutación automática a HPRF con puertas fantasma si la escala supera `PRF_max = 77000 / depth_cm`.
 *   - Modo CW sin aliasing muestreando toda la línea del haz (32 puntos) con espectro relleno (ideal Estenosis Aórtica).
 *   - Auto-Trace en vivo (`Vmax`, `VTI`, `PGmax`, `PGmean`, `VS`, `GC`, `θ`) + `iTouch PW` + Audio Estéreo WebAudio opcional.
 */

import { evaluateCardiacCycle, computeCycleBoundaries } from "../../../lib/cardiac-cycle.mjs?v=20261220e";
import { wrapNyquist, computeHemodynamics } from "../../../lib/hemodynamics.mjs?v=20261220e";

const SPEED_OF_SOUND_CMS = 154000; // 1540 m/s = 154,000 cm/s

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function dist3(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function hashFast(a, b) {
  let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// Anatomical cardiac landmarks & flow vectors calibrated directly to NIH HRA v1.3 (`data/landmarks-and-flows.json`)
export const CARDIAC_FLOW_LANDMARKS = {
  lvApex: [5.81, -4.24, 4.53],
  lvCenter: [2.77, -1.17, 0.55],
  rvCenter: [0.26, -0.39, 2.15],
  laCenter: [-1.06, 1.63, -2.76],
  raCenter: [-3.24, 0.48, -0.17],
  mitral: [0.77, 0.11, -2.42],
  mitralTips: [1.30255, -0.34503, -1.8549],
  tricuspid: [-2.04, -1.61, 0.98],
  aorticValve: [-0.82, 2.32, -0.74],
  lvotCenter: [0.3288, 1.2032, -0.3272],
  aorticDownstream: [-1.75737, 3.23126, -1.07683],
  lvotFlowDir: [-0.69435, 0.67501, -0.2495],
  mitralFlowDir: [0.59172, -0.50559, 0.62789],
  tricuspidFlowDir: [0.81618, -0.20288, 0.54101],
};

export const CLINICAL_DOPPLER_SCENARIOS = {
  normal: {
    id: "normal",
    label: "Normal",
    shortDesc: "TSVI laminar ~1.12 m/s (VTI ~20 cm), válvula aórtica normal.",
    lvotScale: 1.0,
    aoJetScale: 1.24,
    mitralScale: 1.0,
    aoTurbulence: 0.08,
    hasAfib: false,
    arPeakCms: 0,
  },
  low_output: {
    id: "low_output",
    label: "Hipovolemia",
    shortDesc: "Bajo gasto / hipovolemia (VTI ~12.5 cm, Vmax ~0.72 m/s).",
    lvotScale: 0.64,
    aoJetScale: 0.80,
    mitralScale: 0.72,
    aoTurbulence: 0.05,
    hasAfib: false,
    arPeakCms: 0,
  },
  aortic_stenosis: {
    id: "aortic_stenosis",
    label: "Estenosis Ao",
    shortDesc: "TSVI laminar ~1.02 m/s; jet aórtico ~3.7 m/s (aliasing en PW -> resolver en CW).",
    lvotScale: 0.92,
    aoJetScale: 3.18,
    mitralScale: 0.95,
    aoTurbulence: 0.86,
    hasAfib: false,
    arPeakCms: 0,
  },
  afib: {
    id: "afib",
    label: "Fibril. Auric.",
    shortDesc: "Sin onda A mitral y variabilidad latido a latido (promediar 5–10 latidos).",
    lvotScale: 0.92,
    aoJetScale: 1.14,
    mitralScale: 0.85,
    aoTurbulence: 0.12,
    hasAfib: true,
    arPeakCms: 0,
  },
  aortic_regurg: {
    id: "aortic_regurg",
    label: "Insuf. Aórtica",
    shortDesc: "Jet diastólico positivo hacia el ápex en TSVI/válvula + hiperflujo anterógrado.",
    lvotScale: 1.18,
    aoJetScale: 1.48,
    mitralScale: 0.95,
    aoTurbulence: 0.32,
    hasAfib: false,
    arPeakCms: 310,
  },
};

export const DOPPLER_SCENARIO_LIST = Object.values(CLINICAL_DOPPLER_SCENARIOS);

/**
 * Deterministic beat-to-beat multiplier for Atrial Fibrillation.
 */
function afibBeatFactor(beatIndex) {
  const r = hashFast(beatIndex * 17 + 3, 91);
  return 0.78 + r * 0.40; // [0.78 .. 1.18]
}

/**
 * Compute exact 2D and 3D geometry of the movable PW/CW cursor line & sample volume gate.
 */
export function computeDopplerCursorGeometry({
  pose,
  sectorType = "phased",
  depthCm = 21.0,
  apertureDeg = 84,
  halfSpanCm = 8.0,
  halfFootprintCm = 1.0,
  gateAngleDeg = 2.0,
  gateDepthCm = 15.8,
  gateLatNorm = 0.0, // for linear probe (-0.85..0.85)
  scaleCms = 140,
  freqMhz = 2.5,
  mode = "PW",
}) {
  const halfAp = Math.max(10, (apertureDeg || 84) * 0.5 - 3);
  const clampedAngleDeg = sectorType === "linear" ? clamp(gateAngleDeg, -22, 22) : clamp(gateAngleDeg, -halfAp, halfAp);
  const angRad = (clampedAngleDeg * Math.PI) / 180;
  const minD = sectorType === "linear" ? 0.5 : 2.2;
  const maxD = Math.max(minD + 0.5, depthCm - 0.5);
  const clampedDepthCm = clamp(gateDepthCm, minD, maxD);

  let startLatCm = 0;
  let startDepCm = 0;
  let dirLat = Math.sin(angRad);
  let dirDep = Math.cos(angRad);

  if (sectorType === "linear") {
    startLatCm = clamp(gateLatNorm, -0.86, 0.86) * halfSpanCm;
    startDepCm = 0;
    dirLat = Math.sin(angRad);
    dirDep = Math.cos(angRad);
  } else if (sectorType === "curvilinear") {
    const halfRad = ((apertureDeg * 0.5) * Math.PI) / 180;
    const virtualR = halfFootprintCm / Math.max(0.15, Math.sin(halfRad));
    const virtualTop = virtualR * Math.cos(halfRad);
    startLatCm = virtualR * dirLat;
    startDepCm = virtualR * dirDep - virtualTop;
  }

  // Radial distance from start point along beam ray
  const gateLatCm = startLatCm + dirLat * clampedDepthCm;
  const gateDepCm = startDepCm + dirDep * clampedDepthCm;
  const endDistCm = sectorType === "linear"
    ? Math.max(0.5, (depthCm - startDepCm) / Math.max(0.4, dirDep))
    : depthCm;
  const endLatCm = startLatCm + dirLat * endDistCm;
  const endDepCm = startDepCm + dirDep * endDistCm;

  // Exact 3D beam unit vector and 3D sample volume world point!
  let beamUnit = [0, 0, -1];
  let gateWorld = [0, 0, 0];
  if (pose && pose.origin && pose.beamDir && pose.markDir) {
    beamUnit = norm3([
      pose.beamDir[0] * dirDep + pose.markDir[0] * dirLat,
      pose.beamDir[1] * dirDep + pose.markDir[1] * dirLat,
      pose.beamDir[2] * dirDep + pose.markDir[2] * dirLat,
    ]);
    const origin3D = [
      pose.origin[0] + pose.markDir[0] * startLatCm + pose.beamDir[0] * startDepCm,
      pose.origin[1] + pose.markDir[1] * startLatCm + pose.beamDir[1] * startDepCm,
      pose.origin[2] + pose.markDir[2] * startLatCm + pose.beamDir[2] * startDepCm,
    ];
    gateWorld = [
      origin3D[0] + beamUnit[0] * clampedDepthCm,
      origin3D[1] + beamUnit[1] * clampedDepthCm,
      origin3D[2] + beamUnit[2] * clampedDepthCm,
    ];
  }

  // Physical PRF / Nyquist & HPRF ghost gates calculation
  // PRF_max(single gate) = c / (2 * z) = 77000 / z_cm (Hz)
  // Real cardiac phased arrays (e.g., Mindray SP5-1s) transmit PW/CW at ~1.8 MHz carrier (vs 2.5 MHz B-mode) to maximize Nyquist!
  const dopplerFreqMhz = sectorType === "phased" ? clamp(freqMhz * 0.72, 1.6, 2.0) : Math.max(2.0, freqMhz);
  const f0Hz = dopplerFreqMhz * 1e6;
  const prfMaxSingleHz = 77000 / Math.max(1.5, clampedDepthCm);
  const vNyqMaxSingleCms = (prfMaxSingleHz * 0.5 * SPEED_OF_SOUND_CMS) / (2 * f0Hz);
  // Required PRF for user-chosen scaleCms (half-span Nyquist)
  const prfReqHz = (4 * f0Hz * Math.max(20, scaleCms)) / SPEED_OF_SOUND_CMS;
  const isHprf = mode === "PW" && prfReqHz > prfMaxSingleHz * 1.04;
  const hprfMult = isHprf ? clamp(Math.ceil(prfReqHz / prfMaxSingleHz), 2, 4) : 1;
  const ghostDepthsCm = [];
  if (isHprf) {
    for (let m = 1; m < hprfMult; m++) {
      const gz = (clampedDepthCm * m) / hprfMult;
      if (gz >= minD) ghostDepthsCm.push(gz);
    }
  }

  return {
    sectorType,
    angleDeg: clampedAngleDeg,
    depthCm: clampedDepthCm,
    gateLatNorm,
    startLatCm,
    startDepCm,
    gateLatCm,
    gateDepCm,
    endLatCm,
    endDepCm,
    dirLat,
    dirDep,
    beamUnit,
    gateWorld,
    prfKhz: Number(((mode === "CW" ? 36000 : prfReqHz) / 1000).toFixed(1)),
    prfMaxSingleKhz: Number((prfMaxSingleHz / 1000).toFixed(1)),
    vNyqMaxSingleCms,
    isHprf,
    hprfMult,
    ghostDepthsCm,
  };
}

/**
 * Evaluate instantaneous blood / tissue velocity at a single 3D world point inside the heart.
 */
function sampleCardiacPoint3D({
  pointWorld,
  beamUnit,
  kin,
  scenario,
  svGateMm = 4.0,
  beatMult = 1.0,
}) {
  const lm = CARDIAC_FLOW_LANDMARKS;
  const aoV = lm.aorticValve;
  const lvotDir = lm.lvotFlowDir; // unit vector LV -> Aortic Valve -> Ascending Aorta

  // Signed axial coordinate along LVOT -> Aortic Valve axis (0 = aortic valve plane; negative = proximal inside LVOT/LV!)
  const relAo = sub3(pointWorld, aoV);
  const alongAoCm = dot3(relAo, lvotDir);
  const perpAoVec = [
    relAo[0] - alongAoCm * lvotDir[0],
    relAo[1] - alongAoCm * lvotDir[1],
    relAo[2] - alongAoCm * lvotDir[2],
  ];
  const perpAoCm = Math.hypot(perpAoVec[0], perpAoVec[1], perpAoVec[2]);

  const dMitral = Math.min(dist3(pointWorld, lm.mitral), dist3(pointWorld, lm.mitralTips));
  const dTricuspid = dist3(pointWorld, lm.tricuspid);
  const dLvCenter = dist3(pointWorld, lm.lvCenter);
  const dRvCenter = dist3(pointWorld, lm.rvCenter);
  const dAoValve = dist3(pointWorld, aoV);

  const b = kin.boundaries;
  const phi = kin.phase;
  const vLvotBaseCms = kin.vLvotMs * 100 * scenario.lvotScale * beatMult;

  // Mitral E / A waveform (drops A wave in AFib!)
  let vMitralBaseCms = 0;
  if (phi > b.ivrtEnd) {
    const rapidDur = Math.max(0.04, b.rapidFillEnd - b.ivrtEnd);
    const ePeak = b.ivrtEnd + rapidDur * 0.36;
    const eVel = 86 * Math.exp(-Math.pow((phi - ePeak) / (rapidDur * 0.34), 2));
    let aVel = 0;
    if (!scenario.hasAfib) {
      const atrialDur = Math.max(0.03, 1 - b.diastasisEnd);
      const aPeak = b.diastasisEnd + atrialDur * 0.48;
      aVel = 54 * Math.exp(-Math.pow((phi - aPeak) / (atrialDur * 0.28), 2));
    }
    vMitralBaseCms = Math.max(eVel, aVel) * scenario.mitralScale * beatMult;
  }

  // Aortic regurgitation holodiastolic decelerating jet (only in AR scenario)
  let vArCms = 0;
  if (scenario.arPeakCms > 0 && phi > b.endSystoleEnd && phi < 0.99) {
    const dFrac = (phi - b.endSystoleEnd) / Math.max(0.1, 1 - b.endSystoleEnd);
    vArCms = scenario.arPeakCms * Math.exp(-1.15 * dFrac);
  }

  // Valve click timing windows (exact Wiggers opening & closing instants!)
  const isAoOpenTick = Math.abs(phi - b.ivctEnd) < 0.011;
  const isAoCloseTick = Math.abs(phi - b.endSystoleEnd) < 0.012;
  const isMvOpenTick = Math.abs(phi - b.ivrtEnd) < 0.011;

  // Gate-width spectral broadening (ASE: 3-4 mm -> narrow laminar window; 10-12 mm -> filled!)
  const gateBroad = clamp((svGateMm - 3.0) * 0.055, -0.04, 0.55);

  // 1. AORTIC VALVE / SUPRAVALVULAR ACCELERATION ZONE (-0.25 to +0.60 cm along Ao axis, radius < 1.35 cm)
  if (alongAoCm >= -0.25 && alongAoCm <= 0.65 && perpAoCm < 1.35) {
    const radialAtten = perpAoCm <= 0.85 ? 1.0 : clamp(1 - Math.pow((perpAoCm - 0.85) / 0.65, 1.8), 0.30, 1.0);
    const proj = -dot3(lvotDir, beamUnit);
    const cosT = Math.abs(proj);
    const angleDeg = (Math.acos(clamp(cosT, 0, 1)) * 180) / Math.PI;
    const sign = proj >= 0 ? 1 : -1;
    const accelRatio = scenario.aoJetScale / Math.max(0.2, scenario.lvotScale);
    const sysVel = sign * vLvotBaseCms * accelRatio * radialAtten * cosT;
    const diaVel = vArCms > 1 ? -sign * vArCms * radialAtten * cosT : 0;
    const velCms = Math.abs(sysVel) >= Math.abs(diaVel) ? sysVel : diaVel;
    return {
      regionId: "aortic_valve",
      regionLabel: "Válv. Aórtica (Aceleración)",
      velCms,
      truePeakCms: Math.abs(vLvotBaseCms * accelRatio),
      broadening: clamp(0.42 + scenario.aoTurbulence * 0.45 + gateBroad, 0.25, 0.96),
      angleDeg,
      distToAoMm: alongAoCm * 10,
      hasOpenClick: isAoOpenTick,
      hasCloseClick: isAoCloseTick,
      isOptimalLvot: false,
      signalStrength: 0.98 * radialAtten,
    };
  }

  // 2. OPTIMAL / PROXIMAL LVOT ZONE (-1.45 to -0.25 cm proximal to aortic valve, radius < 1.55 cm)
  if (alongAoCm >= -1.45 && alongAoCm < -0.25 && perpAoCm < 1.55) {
    const radialAtten = perpAoCm <= 0.88 ? 1.0 : clamp(1 - Math.pow((perpAoCm - 0.88) / 0.82, 1.8), 0.32, 1.0);
    const proj = -dot3(lvotDir, beamUnit);
    const cosT = Math.abs(proj);
    const angleDeg = (Math.acos(clamp(cosT, 0, 1)) * 180) / Math.PI;
    const sign = proj >= 0 ? 1 : -1;

    // Gentle physiological acceleration approaching the valve (-1.4 cm -> 0.90x; -0.5 cm -> 1.00x; -0.25 cm -> 1.08x)
    const axialGain = clamp(1.0 + (alongAoCm + 0.55) * 0.14, 0.85, 1.12);
    const sysVel = sign * vLvotBaseCms * axialGain * radialAtten * cosT;
    const diaVel = vArCms > 1 ? -sign * vArCms * 0.88 * radialAtten * cosT : 0;

    // Check IVRT hybrid zone (between LVOT and anterior mitral leaflet)
    let mixMitralVel = 0;
    if (dMitral < 2.15 && vMitralBaseCms > 10) {
      const mProj = -dot3(lm.mitralFlowDir, beamUnit);
      mixMitralVel = Math.sign(mProj || 1) * vMitralBaseCms * Math.abs(mProj) * clamp(1 - dMitral / 2.2, 0, 0.65);
    }

    let velCms = sysVel;
    if (Math.abs(diaVel) > Math.abs(velCms)) velCms = diaVel;
    else if (Math.abs(mixMitralVel) > Math.abs(velCms)) velCms = mixMitralVel;

    const distMm = alongAoCm * 10; // e.g., -5.0 mm
    const isOptimal = distMm >= -10.5 && distMm <= -3.0 && perpAoCm < 1.05;
    const isTooClose = distMm > -3.0;
    const isIvrtZone = dMitral < 1.95 && distMm < -6.0;

    // Laminar plug flow in optimal LVOT -> narrow broadening (~0.13) -> iconic hollow systolic window!
    const baseBroad = isOptimal ? 0.13 : isTooClose ? 0.34 : 0.22;
    const arBroad = Math.abs(diaVel) > 15 ? 0.68 : 0;
    return {
      regionId: isIvrtZone ? "ivrt_zone" : "lvot",
      regionLabel: isIvrtZone
        ? "Zona TRIV (TSVI + Mitral)"
        : isOptimal
        ? "TSVI Óptimo (Laminar)"
        : isTooClose
        ? "TSVI Muy Cercano a Ao"
        : "TSVI Lateral / Proximal",
      velCms,
      truePeakCms: Math.abs(vLvotBaseCms * axialGain),
      broadening: clamp(Math.max(baseBroad + gateBroad, arBroad), 0.08, 0.94),
      angleDeg,
      distToAoMm: distMm,
      hasOpenClick: isTooClose && isAoOpenTick,
      hasCloseClick: distMm >= -11.5 && isAoCloseTick,
      isOptimalLvot: isOptimal,
      signalStrength: 0.96 * radialAtten,
    };
  }

  // 3. PROXIMAL ASCENDING AORTA (+0.65 to +2.8 cm distal to aortic valve, radius < 1.5 cm)
  if (alongAoCm > 0.65 && alongAoCm <= 2.85 && perpAoCm < 1.55) {
    const radialAtten = clamp(1 - Math.pow(perpAoCm / 1.65, 2.0), 0.2, 1.0);
    const proj = -dot3(lvotDir, beamUnit);
    const cosT = Math.abs(proj);
    const angleDeg = (Math.acos(clamp(cosT, 0, 1)) * 180) / Math.PI;
    const sign = proj >= 0 ? 1 : -1;
    const jetRatio = (scenario.aoJetScale / Math.max(0.2, scenario.lvotScale)) * clamp(1.0 - (alongAoCm - 0.65) * 0.12, 0.65, 1.0);
    return {
      regionId: "aorta_root",
      regionLabel: "Raíz Aórtica (Post-valv.)",
      velCms: sign * vLvotBaseCms * jetRatio * radialAtten * cosT,
      truePeakCms: Math.abs(vLvotBaseCms * jetRatio),
      broadening: clamp(0.32 + scenario.aoTurbulence * 0.55 + gateBroad, 0.22, 0.96),
      angleDeg,
      distToAoMm: alongAoCm * 10,
      hasOpenClick: false,
      hasCloseClick: false,
      isOptimalLvot: false,
      signalStrength: 0.85 * radialAtten,
    };
  }

  // 4. MITRAL INFLOW (radius < 2.25 cm from mitral valve / tips)
  if (dMitral < 2.25) {
    const atten = clamp(1 - Math.pow(dMitral / 2.35, 2.0), 0.25, 1.0);
    const proj = -dot3(lm.mitralFlowDir, beamUnit);
    const cosT = Math.abs(proj);
    const angleDeg = (Math.acos(clamp(cosT, 0, 1)) * 180) / Math.PI;
    const sign = proj >= 0 ? 1 : -1;
    return {
      regionId: "mitral",
      regionLabel: "Válvula Mitral (E / A)",
      velCms: sign * vMitralBaseCms * atten * cosT,
      truePeakCms: Math.abs(vMitralBaseCms),
      broadening: clamp(0.18 + gateBroad, 0.10, 0.80),
      angleDeg,
      distToAoMm: alongAoCm * 10,
      hasOpenClick: isMvOpenTick,
      hasCloseClick: false,
      isOptimalLvot: false,
      signalStrength: 0.90 * atten,
    };
  }

  // 5. TRICUSPID INFLOW (radius < 2.55 cm from tricuspid valve)
  if (dTricuspid < 2.55) {
    const atten = clamp(1 - Math.pow(dTricuspid / 2.65, 2.0), 0.22, 1.0);
    const proj = -dot3(lm.tricuspidFlowDir, beamUnit);
    const cosT = Math.abs(proj);
    const angleDeg = (Math.acos(clamp(cosT, 0, 1)) * 180) / Math.PI;
    const sign = proj >= 0 ? 1 : -1;
    const vTri = vMitralBaseCms * 0.72;
    return {
      regionId: "tricuspid",
      regionLabel: "Válvula Tricúspide (E/A)",
      velCms: sign * vTri * atten * cosT,
      truePeakCms: Math.abs(vTri),
      broadening: clamp(0.22 + gateBroad, 0.12, 0.82),
      angleDeg,
      distToAoMm: alongAoCm * 10,
      hasOpenClick: false,
      hasCloseClick: false,
      isOptimalLvot: false,
      signalStrength: 0.84 * atten,
    };
  }

  // 6. MID-LV CAVITY (proximal to LVOT -> attenuated systolic outflow, NO closing click!)
  if ((alongAoCm >= -5.2 && alongAoCm < -1.45 && perpAoCm < 2.25) || dLvCenter < 2.6) {
    const distFromOpt = Math.max(0, -1.45 - alongAoCm);
    const atten = clamp(0.76 - distFromOpt * 0.10, 0.34, 0.76) * clamp(1 - Math.pow(perpAoCm / 2.5, 2), 0.25, 1.0);
    const proj = -dot3(lvotDir, beamUnit);
    const cosT = Math.abs(proj);
    const angleDeg = (Math.acos(clamp(cosT, 0, 1)) * 180) / Math.PI;
    const sign = proj >= 0 ? 1 : -1;
    // Slight diastolic inflow eddy in mid-LV
    const mProj = -dot3(lm.mitralFlowDir, beamUnit);
    const diaSwirl = Math.sign(mProj || 1) * vMitralBaseCms * 0.36 * Math.abs(mProj);
    const sysVel = sign * vLvotBaseCms * atten * cosT;
    return {
      regionId: "lv_cavity",
      regionLabel: "Cavidad VI (Muy proximal)",
      velCms: Math.abs(sysVel) >= Math.abs(diaSwirl) ? sysVel : diaSwirl,
      truePeakCms: Math.abs(vLvotBaseCms * atten),
      broadening: clamp(0.28 + gateBroad, 0.16, 0.85),
      angleDeg,
      distToAoMm: alongAoCm * 10,
      hasOpenClick: false,
      hasCloseClick: false,
      isOptimalLvot: false,
      signalStrength: 0.72 * atten,
    };
  }

  // 7. RV CAVITY (low-velocity right-sided flow)
  if (dRvCenter < 2.4) {
    const atten = clamp(1 - dRvCenter / 2.6, 0.2, 0.7);
    const proj = -dot3(lm.tricuspidFlowDir, beamUnit);
    const cosT = Math.abs(proj);
    const angleDeg = (Math.acos(clamp(cosT, 0, 1)) * 180) / Math.PI;
    const velCms = (Math.sign(proj || 1) * vMitralBaseCms * 0.42 - vLvotBaseCms * 0.28) * atten * cosT;
    return {
      regionId: "rv_cavity",
      regionLabel: "Cavidad VD",
      velCms,
      truePeakCms: Math.abs(velCms),
      broadening: 0.42,
      angleDeg,
      distToAoMm: alongAoCm * 10,
      hasOpenClick: false,
      hasCloseClick: false,
      isOptimalLvot: false,
      signalStrength: 0.58 * atten,
    };
  }

  // 8. MYOCARDIUM / SEPTUM / PERICARDIUM / OUTSIDE BLOOD FLOW -> Tissue clutter only (blocked by Wall Filter!)
  const tdiS = 9.5 * Math.exp(-Math.pow((phi - 0.19) / 0.075, 2));
  const tdiE = -11.0 * Math.exp(-Math.pow((phi - 0.54) / 0.06, 2));
  const nearHeart = dAoValve < 8.5 || dLvCenter < 6.5 || dRvCenter < 6.0;
  return {
    regionId: nearHeart ? "myocardium" : "outside",
    regionLabel: nearHeart ? "Miocardio / Septo (Sin flujo)" : "Fuera de flujo sanguíneo",
    velCms: nearHeart ? (tdiS + tdiE) * 0.65 : 0,
    truePeakCms: 0,
    broadening: 0.16,
    angleDeg: 0,
    distToAoMm: alongAoCm * 10,
    hasOpenClick: false,
    hasCloseClick: false,
    isOptimalLvot: false,
    signalStrength: nearHeart ? 0.26 : 0.02,
    isWallClutter: true,
  };
}

/**
 * Evaluate peripheral vascular flow when PW is used on Linear / Curvilinear probes (Lab 1 / Lab 2 / Lab 4).
 */
function sampleVascularPoint2D({ sliced, gateLatCm, gateDepCm, cyclePhase, pulse01, compression01, tourniquet, tiltDeg }) {
  if (!sliced || !sliced.length) {
    return {
      regionId: "outside",
      regionLabel: "Tejido (Sin vaso)",
      velCms: 0,
      truePeakCms: 0,
      broadening: 0.2,
      angleDeg: 60,
      distToAoMm: 0,
      hasOpenClick: false,
      hasCloseClick: false,
      isOptimalLvot: false,
      signalStrength: 0.04,
      isWallClutter: true,
    };
  }

  let bestVessel = null;
  let bestDist = Infinity;
  for (const item of sliced) {
    const s = item.structure;
    if (!s.hollowLumen && s.id !== "ivc" && s.id !== "portal_vein" && s.id !== "hepatic_vein_left") continue;
    const dx = (gateLatCm - item.centroid[0]) / Math.max(0.18, item.radLat);
    const dy = (gateDepCm - item.centroid[1]) / Math.max(0.18, item.radDep);
    const rn = Math.hypot(dx, dy);
    if (rn < 1.15 && rn < bestDist) {
      bestDist = rn;
      bestVessel = { item, rn };
    }
  }

  if (!bestVessel) {
    return {
      regionId: "tissue",
      regionLabel: "Tejido blando (Sin vaso)",
      velCms: 0,
      truePeakCms: 0,
      broadening: 0.2,
      angleDeg: 60,
      distToAoMm: 0,
      hasOpenClick: false,
      hasCloseClick: false,
      isOptimalLvot: false,
      signalStrength: 0.05,
      isWallClutter: true,
    };
  }

  const { item, rn } = bestVessel;
  const s = item.structure;
  const profile = clamp(1 - rn * rn * 0.72, 0.22, 1.0);
  const p = ((cyclePhase % 1) + 1) % 1;
  const angleDeg = clamp(58 - Math.abs(tiltDeg) * 0.7, 25, 78);
  const cosT = Math.cos((angleDeg * Math.PI) / 180);

  if (s.pulsatileArtery) {
    const sys = Math.exp(-Math.pow((p - 0.17) / 0.068, 2));
    const rev = -0.22 * Math.exp(-Math.pow((p - 0.36) / 0.048, 2));
    const dia = 0.20 * Math.exp(-Math.pow((p - 0.56) / 0.15, 2));
    const vTrue = 92 * clamp(0.12 + 0.92 * sys + 0.20 * pulse01 + rev + dia, -0.28, 1.32) * profile;
    return {
      regionId: "artery",
      regionLabel: `${s.shortLabel || "Arteria"} (Pulsátil)`,
      velCms: vTrue * cosT * 1.45, // angle-corrected display
      truePeakCms: Math.abs(vTrue),
      broadening: 0.24,
      angleDeg,
      distToAoMm: 0,
      hasOpenClick: false,
      hasCloseClick: false,
      isOptimalLvot: false,
      signalStrength: 0.92 * profile,
    };
  }

  // Compressible vein / IVC
  const isSup = s.group === "superficial_veins";
  const cutoff = isSup ? (tourniquet ? 0.82 : 0.54) : (tourniquet ? 0.88 : 0.76);
  const patency = clamp(1 - Math.pow(compression01 / cutoff, 1.55), 0, 1);
  if (patency <= 0.05) {
    return {
      regionId: "vein_collapsed",
      regionLabel: `${s.shortLabel || "Vena"} (Colapsada)`,
      velCms: 0,
      truePeakCms: 0,
      broadening: 0.3,
      angleDeg,
      distToAoMm: 0,
      hasOpenClick: false,
      hasCloseClick: false,
      isOptimalLvot: false,
      signalStrength: 0.06,
      isWallClutter: true,
    };
  }
  const phasic = 0.78 + 0.22 * Math.sin(p * Math.PI * 2);
  const vVein = -(tourniquet ? 16 : 24) * phasic * patency * profile;
  return {
    regionId: "vein",
    regionLabel: `${s.shortLabel || "Vena"} (Flujo venoso)`,
    velCms: vVein,
    truePeakCms: Math.abs(vVein),
    broadening: 0.38,
    angleDeg,
    distToAoMm: 0,
    hasOpenClick: false,
    hasCloseClick: false,
    isOptimalLvot: false,
    signalStrength: 0.78 * patency,
  };
}

/**
 * Lightweight Real-Time Stereo WebAudio Doppler Sound Synthesizer.
 * Generates organic multi-lamina pitch-tracked blood "whoosh" + crisp valve click impulse.
 */
export class DopplerAudioSynth {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.masterGain = null;
    this.fwdOsc = null;
    this.revOsc = null;
    this.noiseGain = null;
    this.noiseFilter = null;
    this.pannerL = null;
    this.pannerR = null;
    this._lastClickMs = 0;
  }

  setEnabled(on) {
    this.enabled = Boolean(on);
    if (!this.enabled) {
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
      }
      return;
    }
    this._ensureContext();
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.22, this.ctx.currentTime, 0.04);
    }
  }

  _ensureContext() {
    if (this.ctx || typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      // Filtered white noise buffer -> authentic grainy erythrocyte "whoosh" (never a cheesy pure sine wave!)
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = buf;
      noiseSrc.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 600;
      filter.Q.value = 3.2;

      const nGain = ctx.createGain();
      nGain.gain.value = 0;

      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      noiseSrc.connect(filter);
      filter.connect(nGain);
      if (panner) {
        nGain.connect(panner);
        panner.connect(master);
      } else {
        nGain.connect(master);
      }
      noiseSrc.start();

      this.ctx = ctx;
      this.masterGain = master;
      this.noiseFilter = filter;
      this.noiseGain = nGain;
      this.panner = panner;
    } catch {
      // Ignore browser audio restrictions
    }
  }

  update({ velCms = 0, broadening = 0.2, freqMhz = 2.5, signalStrength = 0, wallFilterHz = 120, hasClick = false, isFrozen = false }) {
    if (!this.enabled || !this.ctx || !this.noiseFilter || !this.noiseGain) return;
    const t = this.ctx.currentTime;
    if (isFrozen || signalStrength < 0.08) {
      this.noiseGain.gain.setTargetAtTime(0, t, 0.025);
      return;
    }
    // True Doppler audio frequency: fd = 2 * f0 * |v| / c
    const fdHz = (2 * freqMhz * 1e6 * Math.abs(velCms)) / SPEED_OF_SOUND_CMS;
    if (fdHz < wallFilterHz) {
      this.noiseGain.gain.setTargetAtTime(0.015, t, 0.025);
    } else {
      const targetFreq = clamp(fdHz, 140, 4800);
      // Narrower Q for turbulent / broad spectrum, sharper Q for laminar hollow window
      const qVal = clamp(5.8 - broadening * 4.6, 0.9, 6.2);
      const amp = clamp(signalStrength * Math.min(1, Math.abs(velCms) / 65) * 0.85, 0.02, 0.95);
      this.noiseFilter.frequency.setTargetAtTime(targetFreq, t, 0.015);
      this.noiseFilter.Q.setTargetAtTime(qVal, t, 0.02);
      this.noiseGain.gain.setTargetAtTime(amp, t, 0.018);
      if (this.panner) {
        // Stereo separation: Forward (+) slightly right, Reverse (-) slightly left
        this.panner.pan.setTargetAtTime(velCms >= 0 ? 0.35 : -0.35, t, 0.03);
      }
    }

    // Crisp low-frequency valve closure/opening click ("tup")
    if (hasClick && performance.now() - this._lastClickMs > 180) {
      this._lastClickMs = performance.now();
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.028);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.035);
    }
  }
}

// =============================================================================
// REAL-TIME SPECTRAL DOPPLER RING-BUFFER ENGINE (PW / HPRF / CW)
// =============================================================================
export class SpectralDopplerEngine {
  constructor(cols = 340, rows = 144) {
    this.cols = cols;
    this.rows = rows;

    // Support both browser canvas and headless Node testing
    if (typeof document !== "undefined") {
      this.ringCanvas = document.createElement("canvas");
      this.ringCanvas.width = cols;
      this.ringCanvas.height = rows;
      this.ringCtx = this.ringCanvas.getContext("2d", { alpha: false });
      this.ringImg = this.ringCtx.createImageData(cols, rows);
      this.colImg = { data: new Uint8ClampedArray(rows * 4) };
    } else {
      this.ringCanvas = null;
      this.ringCtx = null;
      this.ringImg = null;
      this.colImg = { data: new Uint8ClampedArray(rows * 4) };
    }

    this.traceVelCms = new Float32Array(cols);
    this.traceValid = new Uint8Array(cols);
    this.writeCol = 0;
    this._lastSampleMs = 0;
    this._fracCols = 0;
    this._lastPhase = 0;
    this._beatIndex = 0;

    // Live beat-by-beat hemodynamic integration accumulator (real trapezoid VTI!)
    this._curBeatVtiCm = 0;
    this._curBeatVmaxCms = 0;
    this._curBeatGradSum = 0;
    this._curBeatActiveSec = 0;
    this._recentVtis = [];

    this.liveMetrics = {
      regionId: "lvot",
      regionLabel: "TSVI Óptimo (Laminar)",
      velCms: 0,
      vMaxMs: 0,
      vtiCm: 0,
      vtiAvgCm: 0,
      pgMaxMmHg: 0,
      pgMeanMmHg: 0,
      svMl: 0,
      coLMin: 0,
      angleDeg: 15,
      distToAoMm: -5.0,
      isOptimalLvot: true,
      hasOpenClick: false,
      hasCloseClick: false,
      aliased: false,
      isHprf: false,
      hprfMult: 1,
      prfKhz: 4.5,
      signalStrength: 0,
      recentMaxPosCms: 20,
      recentMinNegCms: -115,
    };

    this.lastCursor2D = null;
    this.lastPanelRect = null;
    this.audio = new DopplerAudioSynth();
    this.reset();
  }

  reset() {
    this.writeCol = 0;
    this._fracCols = 0;
    this._lastSampleMs = 0;
    this.traceVelCms.fill(0);
    this.traceValid.fill(0);
    this._curBeatVtiCm = 0;
    this._curBeatVmaxCms = 0;
    this._curBeatGradSum = 0;
    this._curBeatActiveSec = 0;
    this._recentVtis = [];
    if (this.ringImg) {
      const d = this.ringImg.data;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = 4;
        d[i + 1] = 7;
        d[i + 2] = 12;
        d[i + 3] = 255;
      }
    }
    if (this.ringCtx) {
      this.ringCtx.fillStyle = "#04070c";
      this.ringCtx.fillRect(0, 0, this.cols, this.rows);
    }
  }

  /**
   * Find optimal LVOT (-5 mm proximal to Aortic Valve) cursor angle & depth for the active 3D probe pose!
   */
  computeOptimalLvotGate(pose, depthCm = 21.0, sectorType = "phased") {
    if (!pose || !pose.origin || !pose.beamDir || !pose.markDir || sectorType === "linear") {
      return { gateAngleDeg: 0, gateDepthCm: clamp(depthCm * 0.55, 2.0, depthCm - 0.6) };
    }
    const lm = CARDIAC_FLOW_LANDMARKS;
    // Exact ASE spot: 5.5 mm proximal to aorticValve along -lvotFlowDir!
    const target3D = [
      lm.aorticValve[0] - lm.lvotFlowDir[0] * 0.58,
      lm.aorticValve[1] - lm.lvotFlowDir[1] * 0.58,
      lm.aorticValve[2] - lm.lvotFlowDir[2] * 0.58,
    ];
    const rel = sub3(target3D, pose.origin);
    const lat = dot3(rel, pose.markDir);
    const dep = dot3(rel, pose.beamDir);
    if (dep <= 1.5) {
      return { gateAngleDeg: 0, gateDepthCm: clamp(depthCm * 0.65, 2.5, depthCm - 0.6) };
    }
    const rDist = Math.hypot(lat, dep);
    const angleDeg = clamp((Math.atan2(lat, dep) * 180) / Math.PI, -34, 34);
    const gateDepthCm = clamp(rDist, 2.5, Math.max(3.0, depthCm - 0.6));
    return {
      gateAngleDeg: Number(angleDeg.toFixed(1)),
      gateDepthCm: Number(gateDepthCm.toFixed(2)),
    };
  }

  /**
   * Evaluate the live Doppler sample (PW, HPRF, or CW) at the current cursor geometry.
   */
  evaluateSample({
    pose,
    sliced,
    sectorType = "phased",
    depthCm = 21.0,
    apertureDeg = 84,
    halfSpanCm = 8.0,
    halfFootprintCm = 1.0,
    gateAngleDeg = 2.0,
    gateDepthCm = 15.8,
    gateLatNorm = 0.0,
    svGateMm = 4.0,
    mode = "PW", // "PW" | "CW"
    scaleCms = 140,
    baselineShift = 0.25, // -0.42 .. +0.42 (positive moves 0-line UP so negative LVOT fills panel!)
    wallFilterHz = 120,
    invert = false,
    freqMhz = 2.5,
    cyclePhase = 0.18,
    heartRateBpm = 72,
    pulse01 = 0.25,
    compression01 = 0,
    tourniquet = false,
    tiltDeg = 0,
    scenarioId = "normal",
    lvotDiamCm = 2.04,
  }) {
    const geom = computeDopplerCursorGeometry({
      pose,
      sectorType,
      depthCm,
      apertureDeg,
      halfSpanCm,
      halfFootprintCm,
      gateAngleDeg,
      gateDepthCm,
      gateLatNorm,
      scaleCms,
      freqMhz,
      mode,
    });

    const isCardiac = sectorType === "phased" || (sliced && sliced.some((it) => it.structure?.id === "lv" || it.structure?.id === "aortic_valve"));
    const scenario = CLINICAL_DOPPLER_SCENARIOS[scenarioId] || CLINICAL_DOPPLER_SCENARIOS.normal;
    const kin = evaluateCardiacCycle(cyclePhase, heartRateBpm);
    const beatMult = scenario.hasAfib ? afibBeatFactor(this._beatIndex) : 1.0;

    let sample;
    if (isCardiac && pose) {
      if (mode === "CW") {
        // CW Doppler samples ENTIRE line from 2.5 cm to depthCm -> highest velocity along beam, full spectral fill, NO aliasing!
        let best = null;
        let bestAo = null;
        let maxAbs = -1;
        const steps = 30;
        const origin3D = pose.origin;
        for (let i = 0; i <= steps; i++) {
          const d = 2.5 + ((depthCm - 3.0) * i) / steps;
          const pt = [
            origin3D[0] + geom.beamUnit[0] * d,
            origin3D[1] + geom.beamUnit[1] * d,
            origin3D[2] + geom.beamUnit[2] * d,
          ];
          const s = sampleCardiacPoint3D({
            pointWorld: pt,
            beamUnit: geom.beamUnit,
            kin,
            scenario,
            svGateMm: 12.0,
            beatMult,
          });
          if (s.regionId === "aortic_valve" || (s.regionId === "lvot" && !bestAo)) {
            bestAo = s;
          }
          if (!s.isWallClutter && Math.abs(s.velCms) > maxAbs) {
            maxAbs = Math.abs(s.velCms);
            best = s;
          }
        }
        sample = (maxAbs < 12 && bestAo) ? bestAo : (best || sampleCardiacPoint3D({
          pointWorld: geom.gateWorld,
          beamUnit: geom.beamUnit,
          kin,
          scenario,
          svGateMm: 12.0,
          beatMult,
        }));
        sample.broadening = 0.94; // CW always has filled spectral envelope!
      } else {
        // PW Doppler (with HPRF ghost-gate summation when PRF exceeds single-gate physical limit!)
        sample = sampleCardiacPoint3D({
          pointWorld: geom.gateWorld,
          beamUnit: geom.beamUnit,
          kin,
          scenario,
          svGateMm,
          beatMult,
        });
        if (geom.isHprf && geom.ghostDepthsCm.length > 0) {
          for (const gz of geom.ghostDepthsCm) {
            const gPt = [
              pose.origin[0] + geom.beamUnit[0] * gz,
              pose.origin[1] + geom.beamUnit[1] * gz,
              pose.origin[2] + geom.beamUnit[2] * gz,
            ];
            const gs = sampleCardiacPoint3D({
              pointWorld: gPt,
              beamUnit: geom.beamUnit,
              kin,
              scenario,
              svGateMm,
              beatMult,
            });
            if (!gs.isWallClutter && Math.abs(gs.velCms) > Math.abs(sample.velCms) * 0.95) {
              sample.velCms = gs.velCms;
              sample.broadening = Math.max(sample.broadening, 0.45);
            }
          }
        }
      }
    } else {
      sample = sampleVascularPoint2D({
        sliced,
        gateLatCm: geom.gateLatCm,
        gateDepCm: geom.gateDepCm,
        cyclePhase,
        pulse01,
        compression01,
        tourniquet,
        tiltDeg,
      });
    }

    // Invert sign if user pressed Invert
    const rawVel = invert ? -sample.velCms : sample.velCms;

    // Velocity range with Baseline Shift: total span = 2 * effScale
    const effScale = mode === "CW" ? Math.max(240, scaleCms) : clamp(scaleCms, 40, 260);
    const shift = clamp(baselineShift, -0.42, 0.42);
    // baselineYNorm: 0.5 - shift (shift > 0 moves 0-line UP toward top -> more negative space below!)
    const maxVelCms = effScale * (1 - shift * 2);
    const minVelCms = -effScale * (1 + shift * 2);

    // Physical wall filter cutoff in cm/s
    const wallCutoffCms = (wallFilterHz * SPEED_OF_SOUND_CMS) / (2 * Math.max(1.5, freqMhz) * 1e6);

    // Nyquist wrapping in PW (CW never aliases!)
    let aliased = false;
    let displayVel = rawVel;
    if (mode === "PW") {
      const wrapped = wrapNyquist(rawVel, minVelCms, maxVelCms);
      displayVel = wrapped.value;
      aliased = wrapped.aliased;
    }

    // Track exact cardiac phase delta so VTI / PGmean integration is 100% frame-rate independent!
    const wrappedBeat = cyclePhase < this._lastPhase - 0.5;
    const rawDPhase = cyclePhase >= this._lastPhase
      ? cyclePhase - this._lastPhase
      : (1 - this._lastPhase) + cyclePhase;
    this._lastPhase = cyclePhase;
    const rrSec = 60 / Math.max(40, heartRateBpm);
    const cardiacDtSec = clamp(rawDPhase, 0, 0.25) * rrSec;

    // Accumulate exact phase-based beat integral while inside blood stream
    const absV = Math.abs(rawVel);
    if (!sample.isWallClutter && sample.signalStrength > 0.18 && absV > Math.max(12, wallCutoffCms) && cardiacDtSec > 0) {
      this._curBeatVtiCm += absV * cardiacDtSec;
      if (absV > this._curBeatVmaxCms) this._curBeatVmaxCms = absV;
      const vMs = absV / 100;
      this._curBeatGradSum += 4 * vMs * vMs * cardiacDtSec;
      this._curBeatActiveSec += cardiacDtSec;
    }

    if (wrappedBeat) {
      this._beatIndex++;
      if (this._curBeatVtiCm > 1.5 && this._curBeatActiveSec > 0.04) {
        const vMaxMs = this._curBeatVmaxCms / 100;
        const pgMax = 4 * vMaxMs * vMaxMs;
        const pgMean = this._curBeatGradSum / this._curBeatActiveSec;
        this._recentVtis.push(this._curBeatVtiCm);
        if (this._recentVtis.length > 5) this._recentVtis.shift();
        const avgVti = this._recentVtis.reduce((a, b) => a + b, 0) / this._recentVtis.length;
        const hemo = computeHemodynamics(lvotDiamCm, avgVti, heartRateBpm);
        this.liveMetrics.vMaxMs = vMaxMs;
        this.liveMetrics.vtiCm = this._curBeatVtiCm;
        this.liveMetrics.vtiAvgCm = avgVti;
        this.liveMetrics.pgMaxMmHg = pgMax;
        this.liveMetrics.pgMeanMmHg = pgMean;
        this.liveMetrics.svMl = hemo.strokeVolumeMl;
        this.liveMetrics.coLMin = hemo.cardiacOutputLMin;
      }
      this._curBeatVtiCm = 0;
      this._curBeatVmaxCms = 0;
      this._curBeatGradSum = 0;
      this._curBeatActiveSec = 0;
    }

    // Drop readouts immediately to 0 when gate is dragged onto septum/myocardium/outside blood;
    // otherwise before the first full beat wraps, compute exact analytical peak estimate so readouts never flicker!
    if (sample.isWallClutter || sample.signalStrength < 0.15) {
      this._recentVtis = [];
      this.liveMetrics.vMaxMs = 0;
      this.liveMetrics.vtiCm = 0;
      this.liveMetrics.vtiAvgCm = 0;
      this.liveMetrics.pgMaxMmHg = 0;
      this.liveMetrics.pgMeanMmHg = 0;
      this.liveMetrics.svMl = 0;
      this.liveMetrics.coLMin = 0;
    } else if (this._recentVtis.length === 0) {
      // Peak analytical beat estimate for this exact 3D gate location & scenario (before first full R-R completes)
      const b = computeCycleBoundaries(heartRateBpm);
      const ejectSec = (b.endSystoleEnd - b.ivctEnd) * rrSec;
      const cosT = Math.cos((sample.angleDeg * Math.PI) / 180);
      let refPeakMs = 1.18 * scenario.lvotScale * cosT;
      if (sample.regionId === "aortic_valve" || sample.regionId === "aorta_root" || mode === "CW") {
        refPeakMs = 1.18 * scenario.aoJetScale * cosT;
      } else if (sample.regionId === "mitral") {
        refPeakMs = 0.86 * scenario.mitralScale * cosT;
      } else if (sample.regionId === "tricuspid") {
        refPeakMs = 0.62 * scenario.mitralScale * cosT;
      } else if (sample.regionId === "lv_cavity") {
        refPeakMs = 0.72 * scenario.lvotScale * cosT;
      }
      refPeakMs *= clamp(sample.signalStrength, 0.35, 1.0);
      const estVti = refPeakMs * 100 * ejectSec * 0.655;
      const hemo = computeHemodynamics(lvotDiamCm, estVti, heartRateBpm);
      this.liveMetrics.vMaxMs = refPeakMs;
      this.liveMetrics.vtiCm = estVti;
      this.liveMetrics.vtiAvgCm = estVti;
      this.liveMetrics.pgMaxMmHg = 4 * refPeakMs * refPeakMs;
      this.liveMetrics.pgMeanMmHg = 2.2 * refPeakMs * refPeakMs;
      this.liveMetrics.svMl = hemo.strokeVolumeMl;
      this.liveMetrics.coLMin = hemo.cardiacOutputLMin;
    }

    Object.assign(this.liveMetrics, {
      regionId: sample.regionId,
      regionLabel: sample.regionLabel,
      velCms: rawVel,
      displayVelCms: displayVel,
      angleDeg: Math.round(sample.angleDeg),
      distToAoMm: mode === "CW" ? 0 : Number((sample.distToAoMm || 0).toFixed(1)),
      isOptimalLvot: Boolean(sample.isOptimalLvot),
      hasOpenClick: Boolean(sample.hasOpenClick),
      hasCloseClick: Boolean(sample.hasCloseClick),
      aliased,
      isHprf: geom.isHprf,
      hprfMult: geom.hprfMult,
      prfKhz: geom.prfKhz,
      signalStrength: sample.signalStrength,
    });

    // Track recent velocity excursion for iTouch PW auto-scale/baseline
    if (!sample.isWallClutter) {
      this.liveMetrics.recentMaxPosCms = Math.max(this.liveMetrics.recentMaxPosCms * 0.992, Math.max(0, rawVel));
      this.liveMetrics.recentMinNegCms = Math.min(this.liveMetrics.recentMinNegCms * 0.992, Math.min(0, rawVel));
    }

    return {
      geom,
      sample,
      rawVel,
      displayVel,
      minVelCms,
      maxVelCms,
      effScale,
      wallCutoffCms,
      aliased,
      isCardiac,
      cardiacDtSec,
    };
  }

  /**
   * Write one or more real-time scrolling columns into the spectral ring buffer (fast single-pass synthesis).
   */
  stepSpectrogram(evalOut, {
    sweepSpeedMmS = 100,
    pwGain = 1.0,
    isFrozen = false,
    chroma = "gray",
    freqMhz = 2.5,
    wallFilterHz = 120,
    nowMs = typeof performance !== "undefined" ? performance.now() : 0,
  } = {}) {
    if (!evalOut) return;
    const { sample, rawVel, minVelCms, maxVelCms, wallCutoffCms, aliased } = evalOut;

    // Update optional real-time WebAudio sound
    this.audio.update({
      velCms: rawVel,
      broadening: sample.broadening,
      freqMhz,
      signalStrength: sample.isWallClutter ? 0 : sample.signalStrength,
      wallFilterHz,
      hasClick: sample.hasCloseClick || sample.hasOpenClick,
      isFrozen,
    });

    if (isFrozen) return;

    const dtSec = this._lastSampleMs > 0 ? clamp((nowMs - this._lastSampleMs) / 1000, 0.004, 0.16) : 0.016;
    this._lastSampleMs = nowMs;

    // Sweep speed mapping: 25 mm/s (~6.4s screen), 50 mm/s (~3.2s), 100 mm/s (~1.6s — ASE VTI standard!)
    const screenSec = clamp(160 / Math.max(20, sweepSpeedMmS), 1.0, 7.5);
    const colsPerSec = this.cols / screenSec;
    this._fracCols += colsPerSec * dtSec;
    const colsToWrite = Math.min(10, Math.floor(this._fracCols));
    if (colsToWrite <= 0) return;
    this._fracCols -= colsToWrite;

    const rows = this.rows;
    const span = Math.max(20, maxVelCms - minVelCms);
    const invRowsM1 = 1 / Math.max(1, rows - 1);
    const gainMul = clamp(pwGain, 0.45, 1.75);
    const isAmber = chroma === "amber" || chroma === "gold";
    const isIce = chroma === "ice";

    const broad = clamp(sample.broadening, 0.08, 0.96);
    const strength = clamp(sample.signalStrength, 0, 1);
    const prevRawVel = Number.isFinite(this._prevSpecRawVel) ? this._prevSpecRawVel : rawVel;
    this._prevSpecRawVel = rawVel;
    const edgeSigma = Math.max(3.5, 4.5 + broad * 4);
    const invEdgeSigmaSq = 1 / (edgeSigma * edgeSigma);
    const isPwWrap = Boolean(evalOut.geom && evalOut.effScale < 239);
    const hasClick = Boolean(sample.hasCloseClick || sample.hasOpenClick);
    const clickAmp = sample.hasCloseClick ? 0.95 : 0.88;

    const startCol = this.writeCol;
    const cols = this.cols;
    const ringData = this.ringImg ? this.ringImg.data : null;
    const rowStride = cols << 2;
    const baseSeed = ((nowMs * 0.1) | 0);

    // Smoothly interpolate velocity across sub-columns directly into ringImg (eliminates stair-stepping!)
    for (let c = 0; c < colsToWrite; c++) {
      const colIdx = this.writeCol;
      const frac = colsToWrite === 1 ? 1 : (c + 1) / colsToWrite;
      const colVel = prevRawVel + (rawVel - prevRawVel) * frac;
      const absV = Math.abs(colVel);
      const hasBlood = !sample.isWallClutter && strength > 0.08 && absV > 3.5;
      const vInner = colVel * (1 - broad);
      const vOuter = colVel;
      const vMinBand = vInner < vOuter ? vInner : vOuter;
      const vMaxBand = vInner > vOuter ? vInner : vOuter;
      const invBand = 1 / (vOuter - vInner || 1);
      const bandWidth = Math.max(6.5, vMaxBand - vMinBand);
      const colHasClick = hasClick && c === colsToWrite - 1;
      const colSeed = colIdx * 31 + baseSeed;

      const traceOk = !sample.isWallClutter && strength > 0.22 && absV > Math.max(10, wallCutoffCms);
      let traceV = colVel;
      let colAliased = aliased;
      if (isPwWrap && (colVel > maxVelCms || colVel < minVelCms)) {
        const w = wrapNyquist(colVel, minVelCms, maxVelCms);
        traceV = w.value;
        colAliased = w.aliased;
      }
      this.traceVelCms[colIdx] = traceOk ? traceV : 0;
      this.traceValid[colIdx] = traceOk ? (colAliased ? 2 : 1) : 0;

      if (ringData) {
        const colByte = colIdx << 2;
        for (let py = 0, dOff = colByte; py < rows; py++, dOff += rowStride) {
          const vBin = maxVelCms - py * invRowsM1 * span;
          const absBin = vBin < 0 ? -vBin : vBin;
          const n1 = hashFast(colSeed, py);
          const n2 = hashFast(colSeed + 19, py + 7);
          const rayleigh = 0.28 + 1.25 * (n1 + n2) * 0.5;
          let energy = 0.028 * rayleigh * gainMul;

          const wfAtten = absBin < wallCutoffCms ? (absBin / Math.max(1, wallCutoffCms)) * 0.22 : 1.0;

          if (hasBlood) {
            let flowEnergy = 0;
            const maxShift = isPwWrap ? 3 : 1;
            for (let sh = 0; sh < maxShift; sh++) {
              const vTest = sh === 0 ? vBin : sh === 1 ? vBin + span : vBin - span;
              if (vTest >= vMinBand - 10 && vTest <= vMaxBand + 10) {
                const u = (vTest - vInner) * invBand;
                let env = 0;
                if (u >= 0 && u <= 1) {
                  env = 0.46 + 0.54 * u * u;
                } else {
                  const edgeDist = u < 0 ? -u * bandWidth : (u - 1) * bandWidth;
                  env = Math.exp(-(edgeDist * edgeDist) * invEdgeSigmaSq) * 0.65;
                }
                if (env > flowEnergy) flowEnergy = env;
              }
            }
            if (flowEnergy > 0.01) {
              energy += flowEnergy * strength * (0.48 + 0.68 * rayleigh) * gainMul * wfAtten * 0.94;
            }
          } else if (sample.isWallClutter && strength > 0.12) {
            const distClut = Math.abs(vBin - colVel);
            if (distClut < 14) {
              energy += Math.exp(-(distClut * distClut) / 30.25) * 0.44 * wfAtten * rayleigh * gainMul;
            }
          }

          if (colHasClick && absBin < 70 && absBin > 3) {
            const clickEnv = Math.exp(-(absBin * absBin) / 1024);
            const cVal = clickEnv * clickAmp * (0.78 + 0.22 * n2);
            if (cVal > energy) energy = cVal;
          }

          const clampedE = energy < 0 ? 0 : energy > 1.25 ? 1.25 : energy;
          const luma = Math.sqrt(clampedE);
          const v255 = luma >= 1 ? 255 : (luma * 255) | 0;
          if (isAmber) {
            ringData[dOff] = Math.min(255, (v255 * 1.08) | 0);
            ringData[dOff + 1] = (v255 * 0.80) | 0;
            ringData[dOff + 2] = (v255 * 0.40) | 0;
          } else if (isIce) {
            ringData[dOff] = (v255 * 0.66) | 0;
            ringData[dOff + 1] = (v255 * 0.88) | 0;
            ringData[dOff + 2] = Math.min(255, (v255 * 1.06) | 0);
          } else {
            ringData[dOff] = v255;
            ringData[dOff + 1] = v255;
            ringData[dOff + 2] = Math.min(255, (v255 * 1.03) | 0);
          }
          ringData[dOff + 3] = 255;
        }
      }
      this.writeCol = (colIdx + 1) % cols;
    }

    // Single dirty-rect putImageData flush (eliminates up to 6 CPU->GPU stalls per frame!)
    if (this.ringCtx && this.ringImg) {
      if (startCol + colsToWrite <= cols) {
        this.ringCtx.putImageData(this.ringImg, 0, 0, startCol, 0, colsToWrite, rows);
      } else {
        const firstSpan = cols - startCol;
        const wrapSpan = colsToWrite - firstSpan;
        this.ringCtx.putImageData(this.ringImg, 0, 0, startCol, 0, firstSpan, rows);
        if (wrapSpan > 0) {
          this.ringCtx.putImageData(this.ringImg, 0, 0, 0, 0, wrapSpan, rows);
        }
      }
    }
  }

  /**
   * Mindray iTouch PW: auto-optimizes Velocity Scale & Baseline from recent excursion to fill ~75% without aliasing.
   */
  computeITouchPW(mode = "PW") {
    const pos = Math.max(15, this.liveMetrics.recentMaxPosCms || 20);
    const neg = Math.min(-25, this.liveMetrics.recentMinNegCms || -115);
    const span = (pos - neg) * 1.35;
    const scaleCms = mode === "CW"
      ? clamp(Math.ceil((span * 0.5) / 20) * 20, 240, 480)
      : clamp(Math.ceil((span * 0.5) / 10) * 10, 60, 220);
    const mid = (pos + neg) * 0.5;
    // Shift baseline to center the flow excursion cleanly
    const baselineShift = clamp(-mid / Math.max(40, scaleCms * 2), -0.36, 0.36);
    return {
      pwScaleCms: scaleCms,
      pwBaselineShift: Number(baselineShift.toFixed(2)),
    };
  }

  /**
   * Draw the movable PW/CW Doppler beam line, SV Gate (`=`), HPRF ghost gates, and interactive drag handle on the 2D B-mode image!
   */
  drawCursorOn2D(ctx, toPx, geom, {
    svGateMm = 4.0,
    mode = "PW",
    scaleY = 18,
    isDragging = false,
    isHovered = false,
  } = {}) {
    if (!geom || !toPx) return;
    const [x0, y0] = toPx(geom.startLatCm, geom.startDepCm);
    const [x1, y1] = toPx(geom.endLatCm, geom.endDepCm);
    const [gx, gy] = toPx(geom.gateLatCm, geom.gateDepCm);

    // Save exact screen coordinates for real-time pointer/touch/S-Pen hit-testing!
    this.lastCursor2D = {
      x0, y0, x1, y1, gx, gy,
      gateLatCm: geom.gateLatCm,
      gateDepCm: geom.gateDepCm,
      angleDeg: geom.angleDeg,
      depthCm: geom.depthCm,
    };

    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;

    ctx.save();

    // 1. Dashed steerable Doppler beam line
    const lineColor = mode === "CW"
      ? "rgba(56, 189, 248, 0.92)"
      : isDragging
      ? "rgba(253, 224, 71, 0.98)"
      : "rgba(250, 204, 21, 0.86)";

    ctx.strokeStyle = "rgba(2, 6, 12, 0.65)";
    ctx.lineWidth = 2.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = isDragging || isHovered ? 1.55 : 1.15;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. HPRF ghost sample volume gates (dashed dim brackets at shallower depth multiples)
    if (mode === "PW" && geom.isHprf && geom.ghostDepthsCm.length) {
      ctx.strokeStyle = "rgba(251, 146, 60, 0.72)";
      ctx.lineWidth = 1.25;
      for (const gz of geom.ghostDepthsCm) {
        const [hx, hy] = toPx(geom.startLatCm + geom.dirLat * gz, geom.startDepCm + geom.dirDep * gz);
        const hBar = 6;
        const hGap = 3.5;
        ctx.beginPath();
        ctx.moveTo(hx - ux * hGap - px * hBar, hy - uy * hGap - py * hBar);
        ctx.lineTo(hx - ux * hGap + px * hBar, hy - uy * hGap + py * hBar);
        ctx.moveTo(hx + ux * hGap - px * hBar, hy + uy * hGap - py * hBar);
        ctx.lineTo(hx + ux * hGap + px * hBar, hy + uy * hGap + py * hBar);
        ctx.stroke();
      }
    }

    // 3. Interactive drag halo around the movable Gate (subtle when idle, glowing when hovered/dragged)
    const haloR = isDragging ? 17 : isHovered ? 15 : 12;
    ctx.fillStyle = mode === "CW"
      ? (isDragging ? "rgba(56, 189, 248, 0.26)" : "rgba(56, 189, 248, 0.11)")
      : (isDragging ? "rgba(250, 204, 21, 0.28)" : "rgba(250, 204, 21, 0.12)");
    ctx.beginPath();
    ctx.arc(gx, gy, haloR, 0, Math.PI * 2);
    ctx.fill();

    if (mode === "CW") {
      // CW Focus Diamond Marker (clinical Mindray/GE CW focus indicator along continuous line)
      const r = 6.5;
      ctx.fillStyle = "rgba(4, 12, 22, 0.85)";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(gx + ux * r, gy + uy * r);
      ctx.lineTo(gx + px * r, gy + py * r);
      ctx.lineTo(gx - ux * r, gy - uy * r);
      ctx.lineTo(gx - px * r, gy - py * r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Authentic PW Sample Volume Gate (= parallel twin bars separated by physical SV size in mm!)
      const halfGapPx = clamp((svGateMm * 0.1 * scaleY) * 0.5, 3.0, 14.0);
      const halfBarW = isDragging ? 10.5 : 8.5;

      // Dark backing stroke for crisp visibility over bright valve echoes
      ctx.strokeStyle = "rgba(2, 6, 12, 0.85)";
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(gx - ux * halfGapPx - px * halfBarW, gy - uy * halfGapPx - py * halfBarW);
      ctx.lineTo(gx - ux * halfGapPx + px * halfBarW, gy - uy * halfGapPx + py * halfBarW);
      ctx.moveTo(gx + ux * halfGapPx - px * halfBarW, gy + uy * halfGapPx - py * halfBarW);
      ctx.lineTo(gx + ux * halfGapPx + px * halfBarW, gy + uy * halfGapPx + py * halfBarW);
      ctx.stroke();

      // Bright clinical gold/teal gate bars (teal glow when in optimal LVOT!)
      const gateColor = this.liveMetrics.isOptimalLvot
        ? "#2dd4bf"
        : this.liveMetrics.aliased
        ? "#fb7185"
        : "#facc15";
      ctx.strokeStyle = gateColor;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(gx - ux * halfGapPx - px * halfBarW, gy - uy * halfGapPx - py * halfBarW);
      ctx.lineTo(gx - ux * halfGapPx + px * halfBarW, gy - uy * halfGapPx + py * halfBarW);
      ctx.moveTo(gx + ux * halfGapPx - px * halfBarW, gy + uy * halfGapPx - py * halfBarW);
      ctx.lineTo(gx + ux * halfGapPx + px * halfBarW, gy + uy * halfGapPx + py * halfBarW);
      ctx.stroke();

      // Tiny central dot inside gate
      ctx.fillStyle = gateColor;
      ctx.beginPath();
      ctx.arc(gx, gy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Compact non-occluding live tag right next to the Gate (SV depth + HPRF badge)
    const tag = mode === "CW"
      ? `CW · θ ${this.liveMetrics.angleDeg}°`
      : geom.isHprf
      ? `HPRF ${svGateMm.toFixed(0)}mm · ${geom.depthCm.toFixed(1)}cm`
      : `PW ${svGateMm.toFixed(0)}mm · ${geom.depthCm.toFixed(1)}cm`;
    ctx.font = '700 8.5px ui-monospace, "JetBrains Mono", monospace';
    const tw = ctx.measureText(tag).width + 8;
    const tx = gx + 14;
    const ty = gy - 14;
    ctx.fillStyle = "rgba(4, 8, 14, 0.84)";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(tx, ty - 7, tw, 13, 3);
    else ctx.rect(tx, ty - 7, tw, 13);
    ctx.fill();
    ctx.strokeStyle = mode === "CW" ? "rgba(56, 189, 248, 0.72)" : "rgba(250, 204, 21, 0.72)";
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = mode === "CW" ? "#7dd3fc" : "#fef08a";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(tag, tx + 4, ty - 0.3);

    ctx.restore();
  }

  /**
   * Draw the full real-time scrolling Spectral Doppler panel (bottom split of ECO 2D · LIVE).
   */
  drawSpectralPanel(ctx, {
    x,
    y,
    w,
    h,
    minVelCms = -175,
    maxVelCms = 105,
    sweepSpeedMmS = 100,
    mode = "PW",
    svGateMm = 4.0,
    autoTrace = true,
    isFrozen = false,
  }) {
    if (w < 80 || h < 50) return;
    const rulerW = 36;
    const plotX = x + 4;
    const plotW = Math.max(48, w - rulerW - 6);
    const plotY = y + 15;
    const plotH = Math.max(32, h - 18);

    this.lastPanelRect = { x, y, w, h, plotX, plotY, plotW, plotH, minVelCms, maxVelCms };

    ctx.save();

    // Panel background & crisp divider
    ctx.fillStyle = "#04070c";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = mode === "CW" ? "rgba(56, 189, 248, 0.55)" : "rgba(250, 204, 21, 0.50)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y + 0.5);
    ctx.lineTo(x + w, y + 0.5);
    ctx.stroke();

    // Draw spectrogram ring buffer
    if (this.ringCanvas) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.ringCanvas, plotX, plotY, plotW, plotH);
    }

    const span = Math.max(20, maxVelCms - minVelCms);
    const velToY = (vCms) => plotY + ((maxVelCms - vCms) / span) * plotH;

    // Zero baseline (yellow/white horizontal reference line)
    const baseY = clamp(velToY(0), plotY + 2, plotY + plotH - 2);
    ctx.strokeStyle = "rgba(250, 204, 21, 0.72)";
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(plotX, Math.round(baseY) + 0.5);
    ctx.lineTo(plotX + plotW, Math.round(baseY) + 0.5);
    ctx.stroke();

    // Auto-Trace cyan envelope overlay
    if (autoTrace) {
      ctx.strokeStyle = "rgba(45, 212, 191, 0.88)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      let penDown = false;
      for (let i = 0; i < this.cols; i++) {
        // Leave gap around erase bar
        const distErase = (i - this.writeCol + this.cols) % this.cols;
        if (distErase < 6 || !this.traceValid[i]) {
          penDown = false;
          continue;
        }
        const px = plotX + (i / this.cols) * plotW;
        const py = clamp(velToY(this.traceVelCms[i]), plotY + 1, plotY + plotH - 1);
        if (!penDown) {
          ctx.moveTo(px, py);
          penDown = true;
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.stroke();
    }

    // Moving Mindray TE7 sweep erase bar
    const eraseX = plotX + (this.writeCol / this.cols) * plotW;
    ctx.fillStyle = "#04070c";
    ctx.fillRect(eraseX, plotY, 5, plotH);
    ctx.strokeStyle = mode === "CW" ? "rgba(56, 189, 248, 0.85)" : "rgba(250, 204, 21, 0.85)";
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(eraseX, plotY);
    ctx.lineTo(eraseX, plotY + plotH);
    ctx.stroke();

    // Right calibrated velocity ruler (cm/s or m/s for high CW scales)
    const useMs = Math.max(Math.abs(minVelCms), Math.abs(maxVelCms)) >= 200;
    const tickStepCms = span > 450 ? 100 : span > 260 ? 60 : span > 150 ? 40 : 25;
    const rx = plotX + plotW + 2;
    ctx.font = '600 7.8px ui-monospace, "JetBrains Mono", monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
    ctx.fillStyle = "rgba(203, 213, 225, 0.88)";
    ctx.lineWidth = 0.85;

    const firstTick = Math.ceil(minVelCms / tickStepCms) * tickStepCms;
    for (let v = firstTick; v <= maxVelCms + 0.1; v += tickStepCms) {
      const py = velToY(v);
      if (py < plotY + 4 || py > plotY + plotH - 4) continue;
      ctx.beginPath();
      ctx.moveTo(rx, py);
      ctx.lineTo(rx + 4, py);
      ctx.stroke();
      const lbl = Math.abs(v) < 1
        ? "0"
        : useMs
        ? `${(v / 100).toFixed(1)}`
        : `${Math.round(v)}`;
      ctx.fillStyle = Math.abs(v) < 1 ? "#facc15" : "rgba(203, 213, 225, 0.86)";
      ctx.fillText(lbl, rx + 5.5, py);
    }

    // Units label at top-right of ruler
    ctx.fillStyle = "#94a3b8";
    ctx.font = '600 7px ui-monospace, "JetBrains Mono", monospace';
    ctx.fillText(useMs ? "m/s" : "cm/s", rx + 2, y + 8);

    // Top telemetry strip inside Spectral panel
    const m = this.liveMetrics;
    const modeTag = mode === "CW" ? "CW" : m.isHprf ? `HPRF×${m.hprfMult}` : `PW ${svGateMm.toFixed(0)}mm`;
    ctx.font = '700 8.5px ui-monospace, "JetBrains Mono", monospace';
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = mode === "CW" ? "#38bdf8" : m.aliased ? "#fb7185" : m.isOptimalLvot ? "#2dd4bf" : "#facc15";
    const leftTitle = `${modeTag} · ${m.regionLabel}`;
    ctx.fillText(leftTitle, plotX + 2, y + 8);

    // Live quantitative readouts on the right of the spectral header (Vmax · VTI · PG · θ)
    const hemoTxt = m.vMaxMs > 0.05
      ? `Vmax ${m.vMaxMs.toFixed(2)}m/s · VTI ${m.vtiAvgCm.toFixed(1)}cm · θ ${m.angleDeg}°`
      : `Sin flujo · θ ${m.angleDeg}° · ${sweepSpeedMmS}mm/s`;
    ctx.textAlign = "right";
    ctx.fillStyle = m.aliased ? "#fb7185" : m.angleDeg > 20 ? "#fbbf24" : "#e2e8f0";
    ctx.fillText(hemoTxt, plotX + plotW - 2, y + 8);

    // Aliasing / Freeze banner
    if (m.aliased && mode === "PW") {
      ctx.fillStyle = "rgba(225, 29, 72, 0.84)";
      ctx.fillRect(plotX + 4, plotY + 3, 122, 12);
      ctx.fillStyle = "#fff1f2";
      ctx.textAlign = "left";
      ctx.font = '700 7.8px ui-monospace, "JetBrains Mono", monospace';
      ctx.fillText("⚠ ALIASING · SUBIR PRF O CW", plotX + 7, plotY + 9.5);
    } else if (isFrozen) {
      ctx.fillStyle = "rgba(245, 158, 11, 0.86)";
      ctx.fillRect(plotX + 4, plotY + 3, 136, 12);
      ctx.fillStyle = "#090c10";
      ctx.textAlign = "left";
      ctx.font = '700 7.8px ui-monospace, "JetBrains Mono", monospace';
      ctx.fillText(`❄ FROZEN · VS ${Math.round(m.svMl)}mL · GC ${m.coLMin.toFixed(1)}L/m`, plotX + 7, plotY + 9.5);
    }

    ctx.restore();
  }

  /**
   * Hit-test whether pointer (cssX, cssY) is grabbing the movable PW/CW sample volume gate or Doppler line on 2D canvas.
   */
  hitTestGate(cssX, cssY) {
    const c = this.lastCursor2D;
    if (!c) return null;
    // Direct hit on the Gate handle (generous 22px touch/S-Pen radius!)
    if (Math.hypot(cssX - c.gx, cssY - c.gy) <= 22) {
      return "gate";
    }
    // Hit along the radial Doppler beam line (12px tolerance)
    const dx = c.x1 - c.x0;
    const dy = c.y1 - c.y0;
    const lenSq = dx * dx + dy * dy;
    if (lenSq > 25) {
      const t = clamp(((cssX - c.x0) * dx + (cssY - c.y0) * dy) / lenSq, 0.08, 0.98);
      const px = c.x0 + dx * t;
      const py = c.y0 + dy * t;
      if (Math.hypot(cssX - px, cssY - py) <= 13) {
        return "line";
      }
    }
    return null;
  }

  /**
   * Convert a pointer drag position (cssX, cssY) on the 2D canvas into new movable (gateAngleDeg, gateDepthCm, gateLatNorm).
   */
  pointerToGateParams(cssX, cssY, transform, { sectorType = "phased", apertureDeg = 84, halfSpanCm = 8.0, depthCm = 21.0 } = {}) {
    if (!transform) return null;
    const latCm = ((cssX - transform.cx) / Math.max(1, transform.scaleX)) * transform.lateralSign;
    const depCm = (cssY - transform.topY) / Math.max(1, transform.scaleY);

    if (sectorType === "linear") {
      return {
        gateLatNorm: Number(clamp(latCm / Math.max(1, halfSpanCm), -0.86, 0.86).toFixed(3)),
        gateDepthCm: Number(clamp(depCm, 0.5, Math.max(1.0, depthCm - 0.4)).toFixed(2)),
      };
    }

    const halfAp = Math.max(10, (apertureDeg || 84) * 0.5 - 3);
    const safeDep = Math.max(0.4, depCm);
    const rDist = Math.hypot(latCm, safeDep);
    const angDeg = clamp((Math.atan2(latCm, safeDep) * 180) / Math.PI, -halfAp, halfAp);
    return {
      gateAngleDeg: Number(angDeg.toFixed(1)),
      gateDepthCm: Number(clamp(rDist, 2.2, Math.max(2.8, depthCm - 0.5)).toFixed(2)),
    };
  }
}

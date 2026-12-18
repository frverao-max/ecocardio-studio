/**
 * Pure Wiggers cardiac cycle physiology, ECG lead II, and 4-valve timing model.
 * Extracted and cleaned from EcoCardio Studio v1.8.1 for reuse across simulators.
 */

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const smoothstep = (edge0, edge1, x) => {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

export const LV_EDV_ML = 120;
export const LV_ESV_ML = 45;
export const LV_SV_ML = LV_EDV_ML - LV_ESV_ML;

/**
 * Compute normalized [0..1] phase boundaries as a function of heart rate (40–140 bpm).
 */
export function computeCycleBoundaries(bpm = 70) {
  const hr = clamp(bpm, 40, 140);
  const rrMs = 60000 / hr;
  const sysMs = clamp(410 - 1.35 * hr, 235, 355);
  const ivctMs = clamp(sysMs * 0.175, 42, 62);
  const ejectMs = sysMs - ivctMs;
  const diasMs = Math.max(180, rrMs - sysMs);
  const ivrtMs = clamp(84 - 0.14 * hr, 58, 86);
  const atrialMs = clamp(108 - 0.15 * hr, 78, 112);
  const passiveDiasMs = Math.max(40, diasMs - ivrtMs - atrialMs);
  const rapidFillMs = Math.min(passiveDiasMs * 0.85, clamp(155 - 0.25 * hr, 95, 165));

  return {
    ivctEnd: ivctMs / rrMs,
    protoEnd: (ivctMs + ejectMs * 0.34) / rrMs,
    midSystoleEnd: (ivctMs + ejectMs * 0.68) / rrMs,
    endSystoleEnd: sysMs / rrMs,
    ivrtEnd: (sysMs + ivrtMs) / rrMs,
    rapidFillEnd: (sysMs + ivrtMs + rapidFillMs) / rrMs,
    diastasisEnd: (rrMs - atrialMs) / rrMs,
  };
}

export function valveStatusLabel(current, previous) {
  if (current < 0.06) return "Cerrada";
  if (current > 0.72) return "Abierta";
  return current >= previous ? "Abriendo" : "Cerrando";
}

export function computeValveOpenings(phase, b) {
  const semilunar = (t, start, end) => {
    if (t < start || t > end) return 0;
    const dur = Math.max(0.05, end - start);
    return clamp(smoothstep(start, start + dur * 0.18, t) * (1 - smoothstep(end - dur * 0.22, end, t)), 0, 1);
  };
  const av = (t, start, end) => {
    if (t < start || t > end) return 0;
    const rapidDur = Math.max(0.05, b.rapidFillEnd - start);
    const ePeak = start + rapidDur * 0.36;
    const openEnv = smoothstep(start, start + rapidDur * 0.16, t);
    const eWave = 0.98 * Math.exp(-Math.pow((t - ePeak) / (rapidDur * 0.55), 2));
    const diastasisFloat = 0.34 * smoothstep(start + rapidDur * 0.5, b.rapidFillEnd, t) * (1 - smoothstep(b.diastasisEnd, 0.99, t));
    const atrialDur = Math.max(0.04, end - b.diastasisEnd);
    const aPeak = b.diastasisEnd + atrialDur * 0.48;
    const aWave = 0.82 * Math.exp(-Math.pow((t - aPeak) / (atrialDur * 0.36), 2));
    const closeEnv = 1 - smoothstep(end - 0.028, end, t);
    return clamp(openEnv * closeEnv * Math.max(eWave, diastasisFloat, aWave), 0, 1);
  };

  return {
    aortic: semilunar(phase, b.ivctEnd, b.endSystoleEnd),
    pulmonary: semilunar(phase, Math.max(0.01, b.ivctEnd - 0.009), Math.min(b.ivrtEnd - 0.005, b.endSystoleEnd + 0.009)),
    mitral: av(phase, b.ivrtEnd, 0.996),
    tricuspid: av(phase, Math.max(b.endSystoleEnd + 0.01, b.ivrtEnd - 0.0045), 0.999),
  };
}

export function computeEcgMv(phase, boundaries = computeCycleBoundaries(70)) {
  const t = ((phase % 1) + 1) % 1;
  const wrapDelta = (a, center) => {
    let d = a - center;
    if (d > 0.5) d -= 1;
    if (d < -0.5) d += 1;
    return d;
  };
  const gauss = (center, width, amp) => amp * Math.exp(-Math.pow(wrapDelta(t, center) / width, 2));
  const pCenter = boundaries.diastasisEnd + (1 - boundaries.diastasisEnd) * 0.14;
  const tCenter = boundaries.midSystoleEnd + (boundaries.endSystoleEnd - boundaries.midSystoleEnd) * 0.42;
  const tWidth = Math.max(0.034, (boundaries.endSystoleEnd - boundaries.midSystoleEnd) * 0.52);

  return (
    gauss(pCenter, 0.028, 0.19) +
    gauss(0.986, 0.008, -0.14) +
    gauss(0.01, 0.01, 1.18) +
    gauss(0.032, 0.011, -0.26) +
    gauss(tCenter, tWidth, 0.31)
  );
}

/**
 * Evaluate full instantaneous cardiac physiology at normalized phase [0..1) and heart rate (bpm).
 */
export function evaluateCardiacCycle(phase, bpm = 70) {
  const t = ((phase % 1) + 1) % 1;
  const hr = clamp(bpm, 40, 140);
  const rrMs = 60000 / hr;
  const timeMs = t * rrMs;
  const b = computeCycleBoundaries(hr);

  let vLvMl = LV_EDV_ML;
  if (t <= b.ivctEnd) {
    vLvMl = LV_EDV_ML;
  } else if (t <= b.endSystoleEnd) {
    const w = (t - b.ivctEnd) / Math.max(0.01, b.endSystoleEnd - b.ivctEnd);
    vLvMl = LV_EDV_ML - LV_SV_ML * Math.pow(Math.sin(w * Math.PI * 0.5), 1.35);
  } else if (t <= b.ivrtEnd) {
    vLvMl = LV_ESV_ML;
  } else if (t <= b.rapidFillEnd) {
    const w = (t - b.ivrtEnd) / Math.max(0.01, b.rapidFillEnd - b.ivrtEnd);
    vLvMl = LV_ESV_ML + LV_SV_ML * (0.74 * Math.sin(w * Math.PI * 0.5));
  } else if (t <= b.diastasisEnd) {
    const w = (t - b.rapidFillEnd) / Math.max(0.01, b.diastasisEnd - b.rapidFillEnd);
    vLvMl = LV_ESV_ML + LV_SV_ML * (0.74 + 0.06 * w);
  } else {
    const w = (t - b.diastasisEnd) / Math.max(0.01, 1 - b.diastasisEnd);
    vLvMl = LV_ESV_ML + LV_SV_ML * (0.8 + 0.2 * smoothstep(0, 0.92, w));
  }

  const ventSystole = clamp((LV_EDV_ML - vLvMl) / LV_SV_ML, 0, 1);
  const annularDescent = t <= b.ivctEnd ? 0.08 * (t / Math.max(0.01, b.ivctEnd)) : ventSystole;
  const wallThickening = clamp(
    t <= b.ivctEnd ? 0.12 * smoothstep(0, b.ivctEnd, t) : 0.12 + 0.88 * ventSystole,
    0,
    1
  );
  const atrialKick = t >= b.diastasisEnd
    ? Math.sin(((t - b.diastasisEnd) / Math.max(0.02, 1 - b.diastasisEnd)) * Math.PI)
    : 0;

  let vLaMl = 38;
  if (t <= b.endSystoleEnd) {
    vLaMl = 32 + 22 * Math.pow(t / Math.max(0.01, b.endSystoleEnd), 0.88);
  } else if (t <= b.ivrtEnd) {
    vLaMl = 54;
  } else if (t <= b.rapidFillEnd) {
    vLaMl = 54 - 16 * smoothstep(0, 1, (t - b.ivrtEnd) / Math.max(0.01, b.rapidFillEnd - b.ivrtEnd));
  } else if (t <= b.diastasisEnd) {
    vLaMl = 38 + 3 * ((t - b.rapidFillEnd) / Math.max(0.01, b.diastasisEnd - b.rapidFillEnd));
  } else {
    vLaMl = 41 - 9 * smoothstep(0, 0.85, (t - b.diastasisEnd) / Math.max(0.01, 1 - b.diastasisEnd));
  }
  const atrialReservoir = clamp((vLaMl - 32) / 22, 0, 1);

  let pLvMmHg = 9;
  let pAoMmHg = 82;
  let pLaMmHg = 8;
  if (t <= b.ivctEnd) {
    const w = t / Math.max(0.01, b.ivctEnd);
    pLvMmHg = 10 + 70 * Math.pow(w, 1.35);
    pAoMmHg = 80;
    pLaMmHg = 8 + 4.5 * Math.sin(w * Math.PI);
  } else if (t <= b.endSystoleEnd) {
    const w = (t - b.ivctEnd) / Math.max(0.01, b.endSystoleEnd - b.ivctEnd);
    const s = Math.sin(w * Math.PI * 0.92);
    pLvMmHg = 80 + 42 * s + 16 * w * (1 - w);
    pAoMmHg = 80 + 39 * s + 17 * w * (1 - w) + (w > 0.72 ? (w - 0.72) * 14 : 0);
    pLaMmHg = 6.5 - 1.8 * Math.sin(Math.min(1, w * 2) * Math.PI) + 7.2 * smoothstep(0.35, 1, w);
  } else if (t <= b.ivrtEnd) {
    const w = (t - b.endSystoleEnd) / Math.max(0.01, b.ivrtEnd - b.endSystoleEnd);
    pLvMmHg = 96 * Math.pow(1 - w, 2.2) + 7 * w;
    const dicroticNotch = -5.5 * Math.exp(-Math.pow((w - 0.16) / 0.12, 2)) + 3.2 * Math.exp(-Math.pow((w - 0.42) / 0.18, 2));
    pAoMmHg = 98 - 5 * w + dicroticNotch;
    pLaMmHg = 13.5 - 1.5 * w;
  } else if (t <= b.rapidFillEnd) {
    const w = (t - b.ivrtEnd) / Math.max(0.01, b.rapidFillEnd - b.ivrtEnd);
    pLvMmHg = 6.5 - 1.5 * Math.sin(w * Math.PI) + 2 * w;
    pLaMmHg = 12 - 5.5 * smoothstep(0, 0.75, w) + w;
    pAoMmHg = 93 - 6 * w;
  } else if (t <= b.diastasisEnd) {
    const w = (t - b.rapidFillEnd) / Math.max(0.01, b.diastasisEnd - b.rapidFillEnd);
    pLvMmHg = 7.5 + 1.5 * w;
    pLaMmHg = 7.8 + 1.2 * w;
    pAoMmHg = 87 - 5 * w;
  } else {
    const w = (t - b.diastasisEnd) / Math.max(0.01, 1 - b.diastasisEnd);
    const s = Math.sin(w * Math.PI);
    pLaMmHg = 9 + 5.2 * s;
    pLvMmHg = 9 + 3 * Math.pow(s, 1.2);
    pAoMmHg = 82 - 2 * w;
  }
  const pRvMmHg = 4 + ((pLvMmHg - 6) / 116) * 21;

  let vLvotMs = 0;
  if (t > b.ivctEnd && t < b.endSystoleEnd) {
    const w = (t - b.ivctEnd) / Math.max(0.01, b.endSystoleEnd - b.ivctEnd);
    vLvotMs = 1.18 * Math.sin(Math.pow(w, 0.76) * Math.PI);
  }

  let vMitralMs = 0;
  if (t > b.ivrtEnd) {
    const rapidDur = Math.max(0.04, b.rapidFillEnd - b.ivrtEnd);
    const ePeak = b.ivrtEnd + rapidDur * 0.36;
    const eVel = 0.86 * Math.exp(-Math.pow((t - ePeak) / (rapidDur * 0.34), 2));
    const atrialDur = Math.max(0.03, 1 - b.diastasisEnd);
    const aPeak = b.diastasisEnd + atrialDur * 0.48;
    const aVel = 0.54 * Math.exp(-Math.pow((t - aPeak) / (atrialDur * 0.28), 2));
    vMitralMs = Math.max(eVel, aVel);
  }

  const vNow = computeValveOpenings(t, b);
  const vPrev = computeValveOpenings((t - 0.008 + 1) % 1, b);
  const valves = {
    mitralOpen: vNow.mitral,
    tricuspidOpen: vNow.tricuspid,
    aorticOpen: vNow.aortic,
    pulmonaryOpen: vNow.pulmonary,
    mitralStatus: valveStatusLabel(vNow.mitral, vPrev.mitral),
    tricuspidStatus: valveStatusLabel(vNow.tricuspid, vPrev.tricuspid),
    aorticStatus: valveStatusLabel(vNow.aortic, vPrev.aortic),
    pulmonaryStatus: valveStatusLabel(vNow.pulmonary, vPrev.pulmonary),
  };

  return {
    phase: t,
    bpm: hr,
    rrMs,
    timeMs,
    boundaries: b,
    ventSystole,
    annularDescent,
    wallThickening,
    atrialKick,
    atrialReservoir,
    valves,
    pLvMmHg,
    pAoMmHg,
    pLaMmHg,
    pRvMmHg,
    vLvMl,
    vLaMl,
    vLvotMs,
    vMitralMs,
    ecgMv: computeEcgMv(t, b),
  };
}

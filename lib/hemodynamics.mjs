/**
 * Pure ultrasound physics, Doppler aliasing, and hemodynamic calculations (VTI -> SV -> CO, PLR, Bernoulli).
 */

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const SPEED_OF_SOUND_MS = 1540;
export const SPEED_OF_SOUND_CM_PER_US = 0.154;

/** Round-trip pulse-echo travel time in microseconds for a depth in cm. */
export function roundTripTimeUs(depthCm) {
  return (2 * Math.max(0, depthCm)) / SPEED_OF_SOUND_CM_PER_US;
}

/** Estimate B-mode frame rate, PRF (kHz), scanlines, and axial resolution. */
export function computeAcousticTiming(depthCm, apertureDeg, thiEnabled = true) {
  const depthM = Math.max(0.06, depthCm / 100);
  const prfHz = SPEED_OF_SOUND_MS / (2 * depthM);
  const scanlines = Math.max(48, Math.round(apertureDeg * 1.45));
  const rawFps = prfHz / scanlines;
  return {
    fps: clamp(Math.round(rawFps * (thiEnabled ? 0.92 : 1)), 18, 120),
    prfKhz: Number((prfHz / 1000).toFixed(2)),
    scanlines,
    axialResMm: thiEnabled ? 0.45 : 0.62,
  };
}

/** Piecewise-linear 3-zone Time Gain Compensation (near / mid / far). */
export function evaluateTgc(depthCm, maxDepthCm, { tgcNear = 1, tgcMid = 1.05, tgcFar = 1.15 }) {
  const u = clamp(depthCm / Math.max(1, maxDepthCm), 0, 1);
  if (u <= 0.5) {
    return tgcNear + (tgcMid - tgcNear) * (u * 2);
  }
  return tgcMid + (tgcFar - tgcMid) * ((u - 0.5) * 2);
}

/** Dynamic range compression curve (40–75 dB). */
export function applyDynamicRange(normalizedIntensity, dynamicRangeDb = 55) {
  const v = clamp(normalizedIntensity, 0, 1);
  const gamma = clamp(1.55 - ((dynamicRangeDb - 40) / 35) * 0.85, 0.7, 1.55);
  return clamp(Math.pow(v, gamma), 0, 1);
}

/** Wrap a Doppler velocity (cm/s) into [minCms, maxCms] simulating PW Nyquist aliasing. */
export function wrapNyquist(velocityCms, minCms, maxCms) {
  const span = Math.max(20, maxCms - minCms);
  if (velocityCms <= maxCms && velocityCms >= minCms) {
    return { value: velocityCms, aliased: false };
  }
  let v = velocityCms;
  while (v > maxCms) v -= span;
  while (v < minCms) v += span;
  return { value: v, aliased: true };
}

/** Cross-sectional area of circular LVOT in cm^2 from diameter in cm. */
export function computeLvotCsaCm2(lvotDiamCm) {
  const r = Math.max(0, lvotDiamCm) * 0.5;
  return Math.PI * r * r;
}

/** Integrate traced Doppler envelope points [{ timeSec, velCms }] into VTI, Vmax, Vmean, and Bernoulli gradients. */
export function integrateDopplerTrace(points) {
  if (!points || points.length < 2) {
    return { vtiCm: 0, vMaxMs: 0, vMeanMs: 0, peakGradMmHg: 0, meanGradMmHg: 0 };
  }
  const sorted = [...points].sort((a, b) => a.timeSec - b.timeSec);
  let vtiCm = 0;
  let vMaxCms = 0;
  let activeTime = 0;
  let gradIntegral = 0;

  for (let i = 0; i < sorted.length; i++) {
    const absV = Math.abs(sorted[i].velCms);
    if (absV > vMaxCms) vMaxCms = absV;
    if (i > 0) {
      const dt = Math.max(0, sorted[i].timeSec - sorted[i - 1].timeSec);
      const vMid = (Math.abs(sorted[i].velCms) + Math.abs(sorted[i - 1].velCms)) * 0.5;
      vtiCm += vMid * dt;
      if (dt > 0 && vMid > 3) {
        activeTime += dt;
        const vMs = vMid / 100;
        gradIntegral += 4 * vMs * vMs * dt;
      }
    }
  }
  const vMaxMs = vMaxCms / 100;
  const vMeanMs = activeTime > 0.02 ? (vtiCm / 100) / activeTime : 0;
  return {
    vtiCm,
    vMaxMs,
    vMeanMs,
    peakGradMmHg: 4 * vMaxMs * vMaxMs,
    meanGradMmHg: activeTime > 0.02 ? gradIntegral / activeTime : 0,
  };
}

/** Compute Stroke Volume (mL), Cardiac Output (L/min), and Minute Distance (m/min). */
export function computeHemodynamics(lvotDiamCm, lvotVtiCm, bpm) {
  const lvotCsaCm2 = computeLvotCsaCm2(lvotDiamCm);
  const vti = Math.max(0, lvotVtiCm);
  const hr = Math.max(30, bpm);
  const strokeVolumeMl = lvotCsaCm2 * vti;
  const cardiacOutputLMin = (strokeVolumeMl * hr) / 1000;
  const minuteDistanceMMin = (vti * hr) / 100;

  let statusLabel = "Rango normal adulto";
  if (vti < 14 || strokeVolumeMl < 50) {
    statusLabel = "Bajo flujo / Bajo gasto (evaluar PLR o ángulo θ)";
  } else if (vti < 18 || strokeVolumeMl < 60) {
    statusLabel = "Límite inferior / Flujo reducido (considerar PLR)";
  } else if (vti > 23 || strokeVolumeMl > 105) {
    statusLabel = "Estado hiperdinámico / Alto flujo";
  }

  return {
    lvotDiamCm,
    lvotCsaCm2,
    lvotVtiCm: vti,
    strokeVolumeMl,
    cardiacOutputLMin,
    minuteDistanceMMin,
    statusLabel,
  };
}

/** Evaluate Passive Leg Raising (PLR) fluid responsiveness from baseline vs. post-PLR VTI. */
export function evaluatePlrResponse(baselineVtiCm, currentVtiCm) {
  if (baselineVtiCm <= 0.5) {
    return {
      deltaPct: 0,
      responder: "non_responder",
      label: "Registra primero un VTI basal válido",
    };
  }
  const deltaPct = ((currentVtiCm - baselineVtiCm) / baselineVtiCm) * 100;
  if (deltaPct >= 12) {
    return {
      deltaPct,
      responder: "responder",
      label: `ΔVTI +${deltaPct.toFixed(1)}% (> 12%): RESPONDEDOR a fluidos`,
    };
  }
  if (deltaPct >= 10) {
    return {
      deltaPct,
      responder: "gray_zone",
      label: `ΔVTI +${deltaPct.toFixed(1)}% (10–12%): Zona gris · reevaluar con clínica`,
    };
  }
  return {
    deltaPct,
    responder: "non_responder",
    label: `ΔVTI ${deltaPct >= 0 ? "+" : ""}${deltaPct.toFixed(1)}% (< 10%): NO respondedor (evitar sobrecarga)`,
  };
}

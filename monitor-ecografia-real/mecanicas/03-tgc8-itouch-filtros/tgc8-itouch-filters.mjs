/**
 * Mecánica Modular 03 — TGC de 8 Bandas (Spline), iTouch Automático, Armónicos PSH, iBeam, iClear y Persistencia.
 * Subcarpeta aislada: `monitor-ecografia-real/mecanicas/03-tgc8-itouch-filtros/`
 * Basada en: `docs/01-ESPECIFICACION-MINDRAY-TE7-COMPLETA.md` (Bloques 4.2 y 5.1) y `docs/02-MOTOR-GPU-CORAZON-3D-SHADERS-TE7.md` (Bloque 3.5).
 */

export function createFlatTgc8() {
  return [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0];
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Interpolacion suave Catmull-Rom sobre las 8 bandas de TGC Mindray TE7.
 */
export function evaluateTgc8Spline(depthCm, maxDepthCm, tgc8Bands) {
  if (!Array.isArray(tgc8Bands) || tgc8Bands.length !== 8) return 1.0;
  const u = clamp(depthCm / Math.max(0.5, maxDepthCm), 0, 1) * 7;
  const i1 = Math.min(6, Math.floor(u));
  const t = u - i1;
  const i0 = Math.max(0, i1 - 1);
  const i2 = Math.min(7, i1 + 1);
  const i3 = Math.min(7, i1 + 2);

  const p0 = tgc8Bands[i0];
  const p1 = tgc8Bands[i1];
  const p2 = tgc8Bands[i2];
  const p3 = tgc8Bands[i3];

  const t2 = t * t;
  const t3 = t2 * t;
  const val =
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  return clamp(val, 0.35, 1.85);
}

/**
 * Sincroniza 3 bandas clasicas a partir de 8 bandas (para compatibilidad bidireccional).
 */
export function tgc8To3Band(tgc8) {
  if (!Array.isArray(tgc8) || tgc8.length !== 8) return { tgcNear: 1, tgcMid: 1, tgcFar: 1 };
  const tgcNear = (tgc8[0] + tgc8[1] + tgc8[2]) / 3;
  const tgcMid = (tgc8[3] + tgc8[4]) / 2;
  const tgcFar = (tgc8[5] + tgc8[6] + tgc8[7]) / 3;
  return {
    tgcNear: Number(tgcNear.toFixed(2)),
    tgcMid: Number(tgcMid.toFixed(2)),
    tgcFar: Number(tgcFar.toFixed(2)),
  };
}

/**
 * Aplica cadena de posprocesamiento Mindray TE7 en el dominio polar (lumaBuf [0..1]):
 *   1. Armonicos PSH (limpia neblina campo cercano y contrasta cavidades)
 *   2. iBeam (0..3): composicion espacial multiangulo lateral
 *   3. iClear (0..7): filtro bilateral adaptativo preservador de bordes endocardicos/vasculares
 *   4. Persistence (0..7): promediado temporal IIR entre cuadros consecutivos
 */
export function applyTe7ImageFilters(
  lumaBuf,
  scratchBuf,
  prevLumaBuf,
  numRays,
  numSamples,
  {
    harmonicPSH = false,
    iBeamLevel = 0,
    iClearLevel = 0,
    persistenceLevel = 0,
    isFrozen = false,
  } = {}
) {
  const total = numRays * numSamples;
  if (!lumaBuf || lumaBuf.length < total) return;

  // 1. Armonicos de Inversion de Fase (PSH): limpieza de campo cercano + contraste limpio
  if (harmonicPSH) {
    const nearSamples = Math.max(4, Math.floor(numSamples * 0.12));
    for (let r = 0; r < numRays; r++) {
      const base = r * numSamples;
      for (let s = 0; s < numSamples; s++) {
        let v = lumaBuf[base + s];
        if (s < nearSamples) {
          const nearFade = 0.74 + 0.26 * (s / nearSamples);
          v *= nearFade;
        }
        // Contraste PSH: oscurece cavidades anecoicas, preserva bordes fuertes
        lumaBuf[base + s] = v > 0.001 ? Math.pow(v, 1.13) * 1.05 : 0;
        if (lumaBuf[base + s] > 1) lumaBuf[base + s] = 1;
      }
    }
  }

  // 2. iBeam (0..3) + iClear (0..7) + Persistencia temporal (0..7) fusionados en un solo paso sin Math.exp()!
  const beamW = clamp(Number(iBeamLevel) || 0, 0, 3) * 0.14;
  const clearLvl = clamp(Number(iClearLevel) || 0, 0, 7);
  const pLvl = clamp(Number(persistenceLevel) || 0, 0, 7);
  const doSpatial = (beamW > 0.01 || clearLvl > 0) && scratchBuf && scratchBuf.length >= total;
  const doPersist = pLvl > 0 && !isFrozen && prevLumaBuf && prevLumaBuf.length >= total;

  if (doSpatial) {
    const edgeSigma = 0.08 + clearLvl * 0.022;
    const invTwoSig2 = 1 / (2 * edgeSigma * edgeSigma);
    const clearMix = clearLvl > 0 ? Math.min(0.82, 0.14 + clearLvl * 0.095) : 0;
    const invClearMix = 1 - clearMix;
    const keepCenter = 1 - 2 * beamW;
    const pWeight = doPersist ? Math.min(0.74, pLvl * 0.105) : 0;
    const keepNew = 1 - pWeight;

    for (let r = 0; r < numRays; r++) {
      const base = r * numSamples;
      const rPrev = r > 0 ? base - numSamples : base;
      const rNext = r < numRays - 1 ? base + numSamples : base;
      for (let s = 0; s < numSamples; s++) {
        const idx = base + s;
        const c = lumaBuf[idx];
        const vL = lumaBuf[rPrev + s];
        const vR = lumaBuf[rNext + s];

        let out = beamW > 0.01 ? c * keepCenter + (vL + vR) * beamW : c;

        // iClear bilateral 4-vecinos con kernel racional 1/(1 + z + 0.5*z^2) (~5x más rápido que Math.exp)
        if (clearMix > 0) {
          const vU = lumaBuf[s > 0 ? idx - 1 : idx];
          const vD = lumaBuf[s < numSamples - 1 ? idx + 1 : idx];
          const zL = (vL - c) * (vL - c) * invTwoSig2;
          const zR = (vR - c) * (vR - c) * invTwoSig2;
          const zU = (vU - c) * (vU - c) * invTwoSig2;
          const zD = (vD - c) * (vD - c) * invTwoSig2;
          const wL = 1 / (1 + zL + 0.5 * zL * zL);
          const wR = 1 / (1 + zR + 0.5 * zR * zR);
          const wU = 1 / (1 + zU + 0.5 * zU * zU);
          const wD = 1 / (1 + zD + 0.5 * zD * zD);
          const bilat = (c + wL * vL + wR * vR + wU * vU + wD * vD) / (1 + wL + wR + wU + wD);
          out = out * invClearMix + bilat * clearMix;
        }
        if (doPersist) {
          const blended = out * keepNew + prevLumaBuf[idx] * pWeight;
          scratchBuf[idx] = blended;
          prevLumaBuf[idx] = blended;
        } else {
          scratchBuf[idx] = out;
        }
      }
    }
    lumaBuf.set(scratchBuf.subarray(0, total));
    if (!doPersist && prevLumaBuf && prevLumaBuf.length >= total) {
      prevLumaBuf.set(lumaBuf.subarray(0, total));
    }
  } else if (doPersist) {
    const pWeight = Math.min(0.74, pLvl * 0.105);
    const keepNew = 1 - pWeight;
    for (let i = 0; i < total; i++) {
      const blended = lumaBuf[i] * keepNew + prevLumaBuf[i] * pWeight;
      lumaBuf[i] = blended;
      prevLumaBuf[i] = blended;
    }
  } else if (prevLumaBuf && prevLumaBuf.length >= total) {
    prevLumaBuf.set(lumaBuf.subarray(0, total));
  }
}

/**
 * Mindray iTouch (Modo B): analiza el brillo medio en las 8 franjas de profundidad
 * del ultimo cuadro y calcula Ganancia + Curva TGC de 8 bandas optima en un solo toque.
 */
export function computeITouchBMode(lumaBuf, numRays, numSamples, currentGain = 1.0, currentTgc8 = createFlatTgc8()) {
  if (!lumaBuf || !numRays || !numSamples) {
    return { gain: 1.0, tgc8: createFlatTgc8(), ...tgc8To3Band(createFlatTgc8()) };
  }
  const targetMean = 0.34; // brillo diagnostico medio equilibrado
  const bandMeans = new Array(8).fill(0);
  const bandCounts = new Array(8).fill(0);

  for (let r = 0; r < numRays; r++) {
    const base = r * numSamples;
    for (let s = 0; s < numSamples; s++) {
      const v = lumaBuf[base + s];
      if (v <= 0.025) continue; // ignorar fondo negro fuera de sector y cavidades anecoicas puras
      const b = Math.min(7, Math.floor((s / numSamples) * 8));
      bandMeans[b] += v;
      bandCounts[b] += 1;
    }
  }

  let globalSum = 0;
  let globalCnt = 0;
  for (let b = 0; b < 8; b++) {
    globalSum += bandMeans[b];
    globalCnt += bandCounts[b];
  }
  const globalMean = globalCnt > 20 ? globalSum / globalCnt : targetMean;
  const gainDelta = clamp(targetMean / Math.max(0.10, globalMean), 0.72, 1.38);
  const nextGain = clamp(Number((currentGain * (0.45 + 0.55 * gainDelta)).toFixed(2)), 0.55, 1.45);

  const nextTgc8 = new Array(8);
  for (let b = 0; b < 8; b++) {
    const mean = bandCounts[b] > 10 ? bandMeans[b] / bandCounts[b] : globalMean;
    const ratio = clamp(globalMean / Math.max(0.08, mean), 0.74, 1.36);
    const prev = Array.isArray(currentTgc8) ? (currentTgc8[b] ?? 1.0) : 1.0;
    nextTgc8[b] = clamp(Number((prev * (0.5 + 0.5 * ratio)).toFixed(2)), 0.55, 1.55);
  }
  // Suavizado ligero de la curva resultante
  const smoothTgc8 = nextTgc8.map((v, i) => {
    const l = nextTgc8[Math.max(0, i - 1)];
    const r = nextTgc8[Math.min(7, i + 1)];
    return Number((l * 0.2 + v * 0.6 + r * 0.2).toFixed(2));
  });

  return {
    gain: nextGain,
    tgc8: smoothTgc8,
    ...tgc8To3Band(smoothTgc8),
  };
}

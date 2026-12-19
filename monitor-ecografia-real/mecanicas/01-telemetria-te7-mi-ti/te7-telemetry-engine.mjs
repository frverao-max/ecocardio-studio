/**
 * Mecánica Modular 01 — Telemetría Biofísica Mindray TE7 (MI / TIS / TIB / TIC, TOF/PRF/FPS y Presets Clínicos).
 * Subcarpeta aislada: `monitor-ecografia-real/mecanicas/01-telemetria-te7-mi-ti/`
 * Basada en: `docs/01-ESPECIFICACION-MINDRAY-TE7-COMPLETA.md` (Bloques 2.4, 3.5, 4.3, 7.2).
 */

export const TE7_EXAM_PRESETS = {
  vascular: {
    id: "vascular",
    label: "Vascular",
    shortLabel: "Vasc",
    tiType: "TIS",
    markerSide: "left",
    dynamicRangeDb: 68,
    harmonicPSH: true,
    iBeamLevel: 2,
    iClearLevel: 3,
    persistence: 2,
    acousticPowerPct: 90,
    maxMI: 1.9,
    maxTI: 3.0,
    note: "Alta resolución íntima-media, iBeam/iClear activos",
  },
  cardiac: {
    id: "cardiac",
    label: "Cardíaco",
    shortLabel: "Card",
    tiType: "TIB",
    markerSide: "right",
    dynamicRangeDb: 56,
    harmonicPSH: true,
    iBeamLevel: 0,
    iClearLevel: 2,
    persistence: 1,
    acousticPowerPct: 95,
    maxMI: 1.9,
    maxTI: 3.0,
    note: "Marcador derecho, alto contraste endocárdico y máx. FPS",
  },
  lung: {
    id: "lung",
    label: "Pulmonar",
    shortLabel: "Lung",
    tiType: "TIS",
    markerSide: "left",
    dynamicRangeDb: 58,
    harmonicPSH: false,
    iBeamLevel: 0,
    iClearLevel: 0,
    persistence: 0,
    acousticPowerPct: 80,
    maxMI: 0.7,
    maxTI: 1.5,
    note: "iBeam=0 e iClear=0 para preservar Líneas A y Líneas B",
  },
  abdomen: {
    id: "abdomen",
    label: "Abdomen",
    shortLabel: "Abd",
    tiType: "TIS",
    markerSide: "left",
    dynamicRangeDb: 78,
    harmonicPSH: true,
    iBeamLevel: 2,
    iClearLevel: 4,
    persistence: 3,
    acousticPowerPct: 95,
    maxMI: 1.9,
    maxTI: 3.0,
    note: "Rango dinámico amplio para contraste parenquimatoso",
  },
  ophthalmic: {
    id: "ophthalmic",
    label: "Oftálmico (DVNO)",
    shortLabel: "Ocular",
    tiType: "TIS",
    markerSide: "left",
    dynamicRangeDb: 64,
    harmonicPSH: false,
    iBeamLevel: 1,
    iClearLevel: 2,
    persistence: 1,
    acousticPowerPct: 14,
    maxMI: 0.23,
    maxTI: 1.0,
    note: "Restricción FDA automática: MI <= 0.23 y TI <= 1.0",
  },
  tcd: {
    id: "tcd",
    label: "Transcraneal",
    shortLabel: "TCD",
    tiType: "TIC",
    markerSide: "left",
    dynamicRangeDb: 60,
    harmonicPSH: false,
    iBeamLevel: 0,
    iClearLevel: 1,
    persistence: 1,
    acousticPowerPct: 100,
    maxMI: 1.9,
    maxTI: 4.0,
    note: "Índice Térmico Craneal (TIC) activo para ventana temporal",
  },
};

export const TE7_PRESET_LIST = Object.values(TE7_EXAM_PRESETS);

export function getTe7Preset(presetId) {
  return TE7_EXAM_PRESETS[presetId] || TE7_EXAM_PRESETS.vascular;
}

/**
 * Calcula telemetría acústica y biofísica real en vivo (MI, TIS/TIB/TIC, TOF, PRF y FPS acoplados).
 * Nota ALARA: Gain / TGC / DR / iClear NO modifican MI ni TI (solo recepción/posprocesado).
 */
export function computeTe7BioTelemetry({
  depthCm = 6.0,
  probeSpec = null,
  focusCm = 3.0,
  presetId = "vascular",
  acousticPowerPct = 90,
  harmonicPSH = false,
  colorDoppler = false,
  colorRoiRatio = 0.36,
  packetSizeLevel = 1,
  focusCount = 1,
  mModeActive = false,
  compression01 = 0,
}) {
  const preset = getTe7Preset(presetId);
  const sectorType = probeSpec?.sectorType || "linear";
  const baseFreqMhz =
    sectorType === "phased" ? 2.5 : sectorType === "curvilinear" ? 3.5 : 11.0;
  const effFreqMhz = harmonicPSH ? Number((baseFreqMhz * 1.45).toFixed(1)) : baseFreqMhz;

  const safeDepthCm = Math.max(1.5, Number(depthCm) || 6.0);
  const tofUs = 13.0 * safeDepthCm;
  const prfMaxHz = 77000 / safeDepthCm;

  // Multi-beam Mindray TE7 (hasta 4x-8x haces paralelos)
  const lines2d = sectorType === "phased" ? 104 : sectorType === "curvilinear" ? 128 : 144;
  const multiBeam = sectorType === "phased" ? 4.0 : 2.5;
  const t2dUs = (lines2d * Math.max(1, focusCount) * tofUs) / multiBeam;

  const packetN = 6 + Math.max(0, Math.min(3, packetSizeLevel)) * 3;
  const roiLines = colorDoppler ? lines2d * Math.max(0.15, Math.min(0.85, colorRoiRatio)) : 0;
  const tColorUs = colorDoppler ? roiLines * packetN * tofUs : 0;
  const tMModeUs = mModeActive ? 2200 : 0;
  const frameTimeSec = Math.max(0.008, (t2dUs + tColorUs + tMModeUs) * 1e-6);
  const fps = Math.max(6, Math.min(115, Math.round(1 / frameTimeSec)));

  // Potencia acústica efectiva (con bloqueo automático en preset Oftálmico)
  const rawPower = Math.max(3, Math.min(100, Number(acousticPowerPct) || 90));
  const powerLimit = preset.id === "ophthalmic" ? 15 : 100;
  const effPowerPct = Math.min(rawPower, powerLimit);
  const powerNorm = effPowerPct / 100;

  // MI = Pr.3 / sqrt(fc) — decrece levemente con mayor atenuación hasta foco
  const basePr3Mpa = sectorType === "phased" ? 2.15 : sectorType === "curvilinear" ? 2.05 : 2.65;
  const attenToFocus = Math.pow(10, -(0.3 * effFreqMhz * Math.min(focusCm, safeDepthCm)) / 20);
  const rawMi = (basePr3Mpa * powerNorm * Math.max(0.42, attenToFocus)) / Math.sqrt(Math.max(1.2, effFreqMhz));
  const mi = Number(Math.min(preset.maxMI, Math.max(0.04, rawMi)).toFixed(2));

  // TI (TIS / TIB / TIC) — escala con potencia^2, PRF y modos Doppler activos
  const baseTi = preset.tiType === "TIC" ? 1.45 : preset.tiType === "TIB" ? 0.95 : 0.62;
  const dopplerHeat = colorDoppler ? 1.38 : 1.0;
  const mModeHeat = mModeActive ? 1.12 : 1.0;
  const prfHeat = Math.min(1.35, 0.72 + (prfMaxHz / 15000) * 0.45);
  const rawTi = baseTi * (powerNorm * powerNorm) * dopplerHeat * mModeHeat * prfHeat;
  const ti = Number(Math.min(preset.maxTI, Math.max(0.05, rawTi)).toFixed(2));

  const warnings = [];
  if (preset.id === "ophthalmic") {
    if (rawPower > powerLimit) {
      warnings.push("MI limitado <= 0.23 (FDA Ocular)");
    }
    if (compression01 > 0.25) {
      warnings.push("⚠ Presión ocular excesiva");
    }
  }
  if (preset.id === "lung" && (harmonicPSH)) {
    warnings.push("Pulmón: fundamental preserva Líneas A/B");
  }

  return {
    presetId: preset.id,
    presetLabel: preset.shortLabel,
    tiType: preset.tiType,
    mi,
    ti,
    effPowerPct,
    tofUs: Number(tofUs.toFixed(0)),
    prfKhz: Number((prfMaxHz / 1000).toFixed(1)),
    fps,
    freqLabel: harmonicPSH ? `FH ${effFreqMhz.toFixed(1)}` : `F ${effFreqMhz.toFixed(1)}`,
    ophthalmicLocked: preset.id === "ophthalmic",
    warnings,
  };
}

/**
 * Dibuja la banda compacta de bioseguridad Mindray TE7 (MI / TIS-TIB-TIC / Preset / FR) en el monitor.
 */
export function drawTe7BioOverlay(ctx, { cssW, topY }, bio) {
  if (!bio) return;
  ctx.save();
  const isCompact = cssW < 360;
  ctx.font = isCompact
    ? '600 8.5px ui-monospace, "JetBrains Mono", monospace'
    : '600 9.5px ui-monospace, "JetBrains Mono", monospace';
  ctx.textBaseline = "top";

  // Badge izquierda bajo el encabezado: Preset + Frecuencia + FR
  const leftText = `${bio.presetLabel.toUpperCase()} · ${bio.freqLabel}MHz · FR ${bio.fps}`;
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(127, 161, 195, 0.92)";
  ctx.fillText(leftText, 8, topY + 2);

  // Badge derecha: MI + TIS/TIB/TIC (+ aviso oftálmico verde/ámbar)
  const miWarn = bio.ophthalmicLocked ? bio.mi >= 0.22 : bio.mi >= 1.5;
  const tiWarn = bio.ti >= 1.5;
  const rightText = `MI ${bio.mi.toFixed(2)} · ${bio.tiType} ${bio.ti.toFixed(2)} · Pwr ${bio.effPowerPct}%`;
  ctx.textAlign = "right";
  ctx.fillStyle = bio.ophthalmicLocked
    ? "#34d399"
    : miWarn || tiWarn
      ? "#fbbf24"
      : "rgba(214, 228, 240, 0.92)";
  ctx.fillText(rightText, cssW - 34, topY + 2);

  if (bio.warnings && bio.warnings.length > 0) {
    const warnMsg = bio.warnings[0];
    const wPad = 6;
    const tw = ctx.measureText(warnMsg).width + wPad * 2;
    const bx = Math.max(8, (cssW - tw) * 0.5);
    const by = topY + 15;
    ctx.fillStyle = "rgba(245, 158, 11, 0.22)";
    ctx.strokeStyle = "rgba(251, 191, 36, 0.78)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fde68a";
    ctx.textAlign = "center";
    ctx.fillText(warnMsg, bx + tw * 0.5, by + 3);
  }
  ctx.restore();
}

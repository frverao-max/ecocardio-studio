/**
 * Mediciones ETT — Pure Hemodynamic, Doppler & Caliper Quality Physics Engine (ES Module, Zero DOM).
 *
 * Implements real ASE/EACVI measurement mechanics across 4 interactive windows:
 *   1. A5C: PW LVOT ("walking the sample volume", cosine angle error, spectral blooming,
 *      VTI, SV, CO, CI, PLR fluid responsiveness, CW Aortic Stenosis Vmax/Gmean/AVA/DVI)
 *   2. PLAX: HD Zoom LVOT Diameter (inner-to-inner calipers, quadratic area error propagation,
 *      mid-systole vs diastole frame check, aortic root)
 *   3. A4C / RV-Focused: PW Mitral (tips vs annulus pitfall, E/A, DT), PW-TDI (e' sept/lat, E/e'),
 *      Modo M TAPSE & CW TR -> PSAP coupled to Subcostal IVC RAP
 *   4. Subcostal IVC: Spontaneous collapse (ASE RAP 3/8/15 mmHg) vs Mechanical Vent distensibility
 *      (DI / IVCV) + live Cylinder Tangent Effect pitfall demonstration
 */

export const TTE_PROFILES = {
  normal: {
    id: "normal",
    label: "1. Paciente Sano (Normodinámico)",
    short: "1. Sano",
    bsa: 1.85,
    hr: 72,
    rr: 14,
    lvotDiamCm: 2.05,
    vtiLvotTrue: 20.0,
    vmaxLvotTrue: 1.05,
    vmaxAoTrue: 1.32,
    vtiAoTrue: 25.5,
    aorticStenosis: false,
    deltaVtiPct: 6.0,
    plrGainPct: 4.0,
    eWaveTrue: 0.84,
    aWaveTrue: 0.56,
    dtMs: 188,
    ePrimeSept: 10.6,
    ePrimeLat: 13.8,
    tapseMm: 22.0,
    vmaxTrTrue: 2.25,
    ivcMaxMm: 16.5,
    ivcCollapsePct: 56,
    ivcDistendPct: 8,
    efPct: 62,
    summary: "Hemodinamia normal: VTI 20 cm, IC 2.6 L/min/m2, E/e' normal (< 8), TAPSE 22 mm y VCI colapsable (PAD 3 mmHg).",
  },
  hypovolemia: {
    id: "hypovolemia",
    label: "2. Shock Hipovolémico (Respondedor PLR)",
    short: "2. Hipovolemia",
    bsa: 1.82,
    hr: 114,
    rr: 22,
    lvotDiamCm: 1.98,
    vtiLvotTrue: 12.6,
    vmaxLvotTrue: 0.88,
    vmaxAoTrue: 1.18,
    vtiAoTrue: 17.5,
    aorticStenosis: false,
    deltaVtiPct: 19.5,
    plrGainPct: 24.0,
    eWaveTrue: 0.54,
    aWaveTrue: 0.62,
    dtMs: 225,
    ePrimeSept: 9.8,
    ePrimeLat: 12.4,
    tapseMm: 23.5,
    vmaxTrTrue: 1.95,
    ivcMaxMm: 10.8,
    ivcCollapsePct: 74,
    ivcDistendPct: 24,
    efPct: 71,
    summary: "Bajo volumen sistólico (VTI 12.6 cm) con taquicardia compensadora y VCI colapsada. Prueba PLR eleva VTI +24% (respondedor claro a fluidos).",
  },
  aortic_stenosis: {
    id: "aortic_stenosis",
    label: "3. Estenosis Aórtica Severa + HVI",
    short: "3. Estenosis Ao",
    bsa: 1.86,
    hr: 76,
    rr: 16,
    lvotDiamCm: 2.00,
    vtiLvotTrue: 18.2,
    vmaxLvotTrue: 1.02,
    vmaxAoTrue: 4.48,
    vtiAoTrue: 94.0,
    aorticStenosis: true,
    deltaVtiPct: 7.0,
    plrGainPct: 5.0,
    eWaveTrue: 1.08,
    aWaveTrue: 0.72,
    dtMs: 148,
    ePrimeSept: 5.2,
    ePrimeLat: 6.8,
    tapseMm: 19.0,
    vmaxTrTrue: 3.05,
    ivcMaxMm: 20.5,
    ivcCollapsePct: 40,
    ivcDistendPct: 9,
    efPct: 58,
    summary: "EAo severa clásica: Vmax Ao 4.48 m/s, Gradiente medio ~49 mmHg, DVI 0.19 y AVA 0.61 cm2 (< 1.0 cm2) con disfunción diastólica (E/e' 18).",
  },
  cardiogenic_rv: {
    id: "cardiogenic_rv",
    label: "4. Shock Cardiogénico / Falla VD + HTP",
    short: "4. Falla VD/Card.",
    bsa: 1.90,
    hr: 108,
    rr: 24,
    lvotDiamCm: 2.04,
    vtiLvotTrue: 11.4,
    vmaxLvotTrue: 0.74,
    vmaxAoTrue: 0.98,
    vtiAoTrue: 15.6,
    aorticStenosis: false,
    deltaVtiPct: 5.0,
    plrGainPct: 2.0,
    eWaveTrue: 1.16,
    aWaveTrue: 0.42,
    dtMs: 128,
    ePrimeSept: 4.8,
    ePrimeLat: 6.2,
    tapseMm: 11.5,
    vmaxTrTrue: 3.85,
    ivcMaxMm: 24.5,
    ivcCollapsePct: 10,
    ivcDistendPct: 4,
    efPct: 28,
    summary: "Bajo gasto (VTI 11.4 cm, IC 2.1), patrón restrictivo (E/e' 21, DT 128 ms), falla VD (TAPSE 11.5 mm), VCI pletórica (PAD 15 mmHg) y PSAP 74 mmHg. NO responde a fluidos.",
  },
};

export const TTE_WINDOWS = {
  a5c: { id: "a5c", label: "A5C · VTI / GC / EAo", short: "A5C (VTI/GC)" },
  plax: { id: "plax", label: "PLAX · D_TSVI (HD Zoom)", short: "PLAX (D_TSVI)" },
  a4c: { id: "a4c", label: "A4C · Diástole E/e' & TAPSE", short: "A4C (E/e'/VD)" },
  subcostal: { id: "subcostal", label: "Subcostal · VCI & PAD", short: "Subcostal (VCI)" },
};

export class TteMeasurementEngine {
  constructor() {
    this.profileId = "normal";
    this.windowId = "a5c";

    // Live simulation clocks
    this.time = 0;
    this.cardiacPhase = 0; // 0..1 (0 = QRS/End-Diastole, ~0.18 = Mid-Systole, ~0.36 = End-Systole)
    this.respPhase = 0; // 0..1

    // Interactive A5C controls
    this.a5cDopplerMode = "PW"; // "PW" | "CW"
    this.a5cGateMm = -5.0; // mm proximal to aortic valve (-5 mm ideal; -14 too deep; 0..+4 across valve)
    this.beamAngleDeg = 8; // 0..42 deg
    this.sweepSpeed = 100; // 100 mm/s or 25 mm/s
    this.spectralGain = 82; // 40..150% (>115% produces spectral blooming)
    this.plrActive = false;
    this.plrProgress = 0; // 0..1 smooth preload ramp

    // Interactive PLAX controls
    this.plaxZoom = true;
    this.plaxFrozen = false;
    this.plaxFramePhase = 0.18; // mesosystole by default
    this.plaxCaliperMeasuredCm = TTE_PROFILES.normal.lvotDiamCm;
    this.plaxCaliperTopNorm = 0.38; // normalized Y inside zoom region
    this.plaxCaliperBotNorm = 0.62;

    // Interactive A4C controls
    this.a4cSubMode = "mitral_pw"; // "mitral_pw" | "tdi" | "tapse_tr"
    this.mitralGateAtAnnulus = false; // pitfall toggle: annulus vs leaflet tips
    this.a4cForeshortened = false; // pitfall toggle: apical foreshortening

    // Interactive Subcostal VCI controls
    this.ivcVentMode = "SPONTANEOUS"; // "SPONTANEOUS" | "MECHANICAL_VENT"
    this.ivcTangentTrap = false; // Cylinder Tangent Effect pitfall
  }

  getProfile() {
    return TTE_PROFILES[this.profileId];
  }

  setProfile(id) {
    if (!TTE_PROFILES[id]) return;
    this.profileId = id;
    this.plaxCaliperMeasuredCm = TTE_PROFILES[id].lvotDiamCm;
    this.plrActive = false;
    this.plrProgress = 0;
    this._syncCalipersFromCm(this.plaxCaliperMeasuredCm);
  }

  _syncCalipersFromCm(cm) {
    // 1.0 cm maps to 0.115 normalized height in HD Zoom view (and 0.065 without zoom)
    const scale = this.plaxZoom ? 0.125 : 0.068;
    const half = Math.max(0.05, Math.min(0.32, (cm * scale) * 0.5));
    this.plaxCaliperTopNorm = 0.50 - half;
    this.plaxCaliperBotNorm = 0.50 + half;
  }

  setPlaxZoom(isOn) {
    this.plaxZoom = Boolean(isOn);
    this._syncCalipersFromCm(this.plaxCaliperMeasuredCm);
  }

  setPlaxCalipersNorm(topNorm, botNorm) {
    const t = Math.max(0.14, Math.min(0.84, Math.min(topNorm, botNorm)));
    const b = Math.max(t + 0.04, Math.min(0.88, Math.max(topNorm, botNorm)));
    this.plaxCaliperTopNorm = t;
    this.plaxCaliperBotNorm = b;
    const scale = this.plaxZoom ? 0.125 : 0.068;
    const rawCm = (b - t) / scale;
    this.plaxCaliperMeasuredCm = Math.max(1.2, Math.min(3.2, Number(rawCm.toFixed(2))));
  }

  step(dt) {
    const p = this.getProfile();
    this.time += dt;
    if (!this.plaxFrozen) {
      this.cardiacPhase = (this.cardiacPhase + dt * (p.hr / 60.0)) % 1.0;
    }
    this.respPhase = (this.respPhase + dt * (p.rr / 60.0)) % 1.0;

    // Smooth PLR ramp
    const targetPlr = this.plrActive ? 1.0 : 0.0;
    this.plrProgress += (targetPlr - this.plrProgress) * Math.min(1.0, dt * 2.4);
  }

  /** Instantaneous respiration factor [0..1] (1 = peak inspiration). */
  getInsp01() {
    const r = this.respPhase;
    if (r < 0.36) return 0.5 - 0.5 * Math.cos(Math.PI * (r / 0.36));
    if (r < 0.42) return 1.0;
    if (r < 0.90) return 0.5 + 0.5 * Math.cos(Math.PI * ((r - 0.42) / 0.48));
    return 0.0;
  }

  /** Compute all live derived hemodynamics, pitfalls, and ASE quality alerts. */
  evaluateAll() {
    const p = this.getProfile();
    const cosAng = Math.cos((this.beamAngleDeg * Math.PI) / 180);
    const bloomFactor = this.spectralGain > 112 ? 1.0 + ((this.spectralGain - 112) / 38.0) * 0.16 : 1.0;

    // 1. PLAX D_TSVI & Area (with diastolic phase effect if frozen outside mid-systole)
    const activePhase = this.plaxFrozen ? this.plaxFramePhase : this.cardiacPhase;
    const isMidSystole = activePhase >= 0.10 && activePhase <= 0.28;
    const dTrue = p.lvotDiamCm;
    const dMeas = this.plaxCaliperMeasuredCm;
    const areaTrue = 0.7854 * dTrue * dTrue;
    const areaMeas = 0.7854 * dMeas * dMeas;
    const areaErrorPct = ((areaMeas - areaTrue) / areaTrue) * 100.0;

    // 2. A5C PW LVOT ("walking the sample volume") + PLR + Respiratory modulation
    let gateFactor = 1.0;
    let gateZone = "OPTIMAL";
    let hasOpeningClick = false;
    let hasClosingClick = true;
    let hasHollowWindow = true;
    let hasPwAliasing = false;

    if (this.a5cGateMm < -8.0) {
      // Too deep inside LV cavity
      gateZone = "TOO_DEEP";
      gateFactor = Math.max(0.68, 1.0 + (this.a5cGateMm + 8.0) * 0.036);
      hasClosingClick = false;
      hasOpeningClick = false;
      hasHollowWindow = true;
    } else if (this.a5cGateMm > -2.5) {
      // Too close / across aortic valve
      gateZone = "TOO_CLOSE";
      gateFactor = 1.0 + (this.a5cGateMm + 2.5) * 0.075;
      if (p.aorticStenosis && this.a5cGateMm > -0.5) gateFactor *= 1.55;
      hasOpeningClick = true;
      hasClosingClick = true;
      hasHollowWindow = false;
      hasPwAliasing = this.a5cGateMm >= 0.0 || p.aorticStenosis;
    }

    const plrMult = 1.0 + (p.plrGainPct / 100.0) * this.plrProgress;
    const respMod = 1.0 + ((p.deltaVtiPct / 200.0) * (this.getInsp01() * 2.0 - 1.0));

    const vtiLvotMeasured = p.vtiLvotTrue * plrMult * gateFactor * cosAng * bloomFactor * respMod;
    const vmaxLvotMeasured = p.vmaxLvotTrue * plrMult * gateFactor * cosAng * bloomFactor * respMod;

    // A5C CW Aortic Valve
    const vmaxAoMeasured = p.vmaxAoTrue * cosAng * bloomFactor;
    const vtiAoMeasured = p.vtiAoTrue * cosAng * bloomFactor;
    const gradPeakAo = 4.0 * vmaxAoMeasured * vmaxAoMeasured;
    const gradMeanAo = gradPeakAo * 0.62;
    const dvi = vtiLvotMeasured / Math.max(1.0, vtiAoMeasured);
    const avaCm2 = (areaMeas * vtiLvotMeasured) / Math.max(1.0, vtiAoMeasured);

    // Stroke Volume, Cardiac Output, Cardiac Index
    const svMl = areaMeas * vtiLvotMeasured;
    const sviMlM2 = svMl / p.bsa;
    const coLmin = (svMl * p.hr) / 1000.0;
    const ciLminM2 = coLmin / p.bsa;

    // 3. Subcostal IVC -> RAP estimation
    const insp = this.getInsp01();
    let ivcTrueDiamMm;
    let ivcDisplayedMm;
    let rapMmHg = 3;
    let ivcIndexLabel = "";
    let ivcIndexVal = 0;

    if (this.ivcVentMode === "SPONTANEOUS") {
      const dMinTrue = p.ivcMaxMm * (1.0 - p.ivcCollapsePct / 100.0);
      ivcTrueDiamMm = p.ivcMaxMm - (p.ivcMaxMm - dMinTrue) * insp;
      const shownCollapse = this.ivcTangentTrap ? Math.min(82, p.ivcCollapsePct + 42) : p.ivcCollapsePct;
      const dMinShown = p.ivcMaxMm * (1.0 - shownCollapse / 100.0);
      ivcDisplayedMm = p.ivcMaxMm - (p.ivcMaxMm - dMinShown) * insp;
      ivcIndexLabel = "CI (Colapsabilidad)";
      ivcIndexVal = shownCollapse;

      if (p.ivcMaxMm <= 21.0 && shownCollapse > 50) rapMmHg = 3;
      else if (p.ivcMaxMm > 21.0 && shownCollapse < 50) rapMmHg = 15;
      else rapMmHg = 8;
    } else {
      // Mechanical ventilation: distends on inspiration
      const dMinBase = Math.max(9.0, p.ivcMaxMm * 0.88);
      const dMaxInsp = dMinBase * (1.0 + p.ivcDistendPct / 100.0);
      ivcTrueDiamMm = dMinBase + (dMaxInsp - dMinBase) * insp;
      ivcDisplayedMm = this.ivcTangentTrap ? ivcTrueDiamMm * (1.0 - 0.35 * insp) : ivcTrueDiamMm;
      ivcIndexLabel = "DI (Distensibilidad VM)";
      ivcIndexVal = p.ivcDistendPct;
      rapMmHg = p.ivcMaxMm > 21.0 ? 15 : 8;
    }

    // 4. A4C Diastole (PW Mitral + PW-TDI) & RV (TAPSE + TR -> PSAP)
    const eMeasured = (this.mitralGateAtAnnulus ? p.eWaveTrue * 0.74 : p.eWaveTrue) * cosAng * bloomFactor;
    const aMeasured = (this.mitralGateAtAnnulus ? p.aWaveTrue * 0.96 : p.aWaveTrue) * cosAng * bloomFactor;
    const eaRatio = eMeasured / Math.max(0.1, aMeasured);
    const ePrimeAvg = ((p.ePrimeSept + p.ePrimeLat) * 0.5) * cosAng * (this.spectralGain > 115 ? 1.12 : 1.0);
    const eePrime = (eMeasured * 100.0) / Math.max(1.0, ePrimeAvg);

    const tapseMeasured = p.tapseMm * cosAng;
    const vmaxTrMeasured = p.vmaxTrTrue * cosAng;
    const gradTr = 4.0 * vmaxTrMeasured * vmaxTrMeasured;
    const psapMmHg = gradTr + rapMmHg;
    const efDisplayed = this.a4cForeshortened ? Math.min(78, p.efPct + 9) : p.efPct;

    // 5. Build Live ASE Quality Alerts for the Active Window
    const alerts = [];
    if (this.windowId === "a5c") {
      if (this.beamAngleDeg > 20) {
        alerts.push({
          level: "danger",
          msg: `Ángulo Doppler ${this.beamAngleDeg}° (> 20°): coseno subestima velocidad en ${Math.round((1 - cosAng) * 100)}% y gradiente en ${Math.round((1 - cosAng * cosAng) * 100)}%. Alinea físicamente sin usar Angle Correct.`,
        });
      }
      if (this.a5cDopplerMode === "PW" && gateZone === "TOO_CLOSE") {
        alerts.push({
          level: "danger",
          msg: `Gate muy pegado a la válvula (${this.a5cGateMm.toFixed(1)} mm): doble clic apertura/cierre y aceleración/aliasing sobreestiman VTI y GC. Retrocede a -5 mm.`,
        });
      } else if (this.a5cDopplerMode === "PW" && gateZone === "TOO_DEEP") {
        alerts.push({
          level: "warn",
          msg: `Gate muy profundo en VI (${this.a5cGateMm.toFixed(1)} mm): sin clic de cierre aórtico; subestima VTI y puede simular falsa EAo severa.`,
        });
      }
      if (this.spectralGain > 112) {
        alerts.push({
          level: "warn",
          msg: `Ganancia espectral alta (${this.spectralGain}%): produce "Spectral Blooming" ("pelos") inflando VTI y Vmax.`,
        });
      }
      if (this.sweepSpeed < 50 && !this.plrActive) {
        alerts.push({
          level: "info",
          msg: `Barrido a 25 mm/s: ideal para variación respiratoria (Delta VTI ${p.deltaVtiPct.toFixed(0)}%), pero usa 100 mm/s para trazar VTI o PHT con precisión.`,
        });
      }
      if (p.aorticStenosis && this.a5cDopplerMode === "PW") {
        alerts.push({
          level: "info",
          msg: `Estenosis Aórtica detectada: cambia a CW Aórtico para medir Vmax (${p.vmaxAoTrue.toFixed(2)} m/s), G. Medio y AVA por continuidad.`,
        });
      }
    } else if (this.windowId === "plax") {
      if (!this.plaxZoom) {
        alerts.push({
          level: "warn",
          msg: "HD Zoom APAGADO: medir D_TSVI sin Zoom aumenta el error de píxel (1 mm = ~10% a 12% de error al cuadrado en Gasto Cardíaco).",
        });
      }
      if (this.plaxFrozen && !isMidSystole) {
        alerts.push({
          level: "danger",
          msg: "Cuadro fuera de Mesosístole: el TSVI debe medirse en máxima apertura de cúspides aórticas (12%–26% R-R), no en diástole.",
        });
      }
      if (dMeas < 1.7 || dMeas > 2.5) {
        alerts.push({
          level: "danger",
          msg: `Bandera roja ASE: D_TSVI = ${dMeas.toFixed(2)} cm fuera de rango usual adulto (1.8–2.3 cm). Verifica corte oblicuo y calipers borde interno a interno.`,
        });
      } else if (Math.abs(areaErrorPct) >= 8) {
        alerts.push({
          level: "warn",
          msg: `Desviación de ${(dMeas - dTrue >= 0 ? "+" : "")}${((dMeas - dTrue) * 10).toFixed(1)} mm en D_TSVI genera ${areaErrorPct >= 0 ? "+" : ""}${areaErrorPct.toFixed(1)}% de error cuadrático en Área y Gasto Cardíaco.`,
        });
      }
    } else if (this.windowId === "a4c") {
      if (this.mitralGateAtAnnulus && this.a4cSubMode === "mitral_pw") {
        alerts.push({
          level: "danger",
          msg: "Error clásico de Gate Mitral: colocarlo en el ANILLO en vez de las PUNTAS valvares subestima la onda E (~25%) y falsea la relación E/A.",
        });
      }
      if (this.a4cForeshortened) {
        alerts.push({
          level: "danger",
          msg: "Escorzamiento Apical (Foreshortening): el ápex se ve redondeado/móvil y sobreestima falsamente la FEVI (+9%). Baja 1 EIC y lateraliza.",
        });
      }
      if (this.beamAngleDeg > 20) {
        alerts.push({
          level: "warn",
          msg: `Ángulo > 20° en A4C: subestima TAPSE (${tapseMeasured.toFixed(1)} mm), onda e' y Vmax IT (PSAP).`,
        });
      }
    } else if (this.windowId === "subcostal") {
      if (this.ivcTangentTrap) {
        alerts.push({
          level: "danger",
          msg: "TRAMPA ACTIVA — Cylinder Tangent Effect: el descenso diafragmático desplaza la VCI lateralmente fuera del plano longitudinal simulando colapso falso. Verifica el círculo real en eje corto.",
        });
      }
    }

    if (alerts.length === 0) {
      alerts.push({
        level: "ok",
        msg: "Calidad ASE ÓPTIMA: alineación, ventana/fase del ciclo y colocación de Gate/Calipers dentro de estándar.",
      });
    }

    return {
      dTrue,
      dMeas,
      areaTrue,
      areaMeas,
      areaErrorPct,
      isMidSystole,
      gateZone,
      hasOpeningClick,
      hasClosingClick,
      hasHollowWindow,
      hasPwAliasing,
      vtiLvotMeasured,
      vmaxLvotMeasured,
      vmaxAoMeasured,
      vtiAoMeasured,
      gradPeakAo,
      gradMeanAo,
      dvi,
      avaCm2,
      svMl,
      sviMlM2,
      coLmin,
      ciLminM2,
      plrDeltaPct: p.plrGainPct * this.plrProgress,
      eMeasured,
      aMeasured,
      eaRatio,
      ePrimeAvg,
      eePrime,
      tapseMeasured,
      vmaxTrMeasured,
      psapMmHg,
      efDisplayed,
      ivcTrueDiamMm,
      ivcDisplayedMm,
      ivcIndexLabel,
      ivcIndexVal,
      rapMmHg,
      alerts,
    };
  }
}

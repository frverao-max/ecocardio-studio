/**
 * Eco Pulmonar — Pure Physical & Physiological Simulation Engine (ES Module, Zero DOM).
 *
 * Ports the validated 4-module lung ultrasound physics & negative-pressure biomechanics
 * directly to real-time 60 FPS JavaScript TypedArrays:
 *   1. Otis-Rohrer respiratory mechanics (P_mus, P_vent, P_pl, P_alv, P_tp, Flow, Volume, IVC, TFdi)
 *   2. 2D Intercostal Anatomy (Bat Sign ribs + acoustic shadows + coherent Rayleigh speckle strip)
 *   3. Acoustic B-Mode Synthesizer (A-lines, mobile B-lines erasing A-lines, Pleural Effusion + Sinusoid,
 *      Consolidation + Shred Sign + Dynamic/Static Air Bronchogram, Pneumothorax + Lung Point, Lung Pulse,
 *      educational iBeam artifact toggle, TGC & log dB compression)
 *   4. Continuous M-Mode Ring Buffer emerging purely from sampling cursorCol frame-by-frame
 */

export const VENT_MODES = {
  SPONTANEOUS_NORMAL: {
    id: "SPONTANEOUS_NORMAL",
    label: "Espontánea Normal",
    short: "Espontánea",
    desc: "P_pl negativa (-5 a -9 cmH2O): la VCI colapsa en inspiración y el diafragma se engrosa (TFdi >= 30%).",
  },
  NEGATIVE_PRESSURE_DISTRESS: {
    id: "NEGATIVE_PRESSURE_DISTRESS",
    label: "Distrés (P_pl muy negativa)",
    short: "Distrés P-",
    desc: "Esfuerzo intenso (P_pl cae a -20 / -25 cmH2O): succión masiva de VCI y riesgo de edema por presión negativa (P-SILI).",
  },
  MECHANICAL_VENT: {
    id: "MECHANICAL_VENT",
    label: "Ventilación Mecánica (P+)",
    short: "VM (P+)",
    desc: "Presión positiva pasiva (P_mus = 0, PEEP 8): P_pl se vuelve positiva en inspiración y la VCI se distiende.",
  },
};

export const LUNG_SCENARIOS = {
  normal: {
    id: "normal",
    num: 1,
    title: "Pulmón Normal (Perfil A)",
    shortTitle: "1. Normal (Perfil A)",
    blueProfile: "Perfil A · LUS 0",
    mModeSign: "Signo de la Orilla de Playa (Seashore)",
    ventDefault: "SPONTANEOUS_NORMAL",
    rr: 16,
    hr: 76,
    cl: 0.18,
    pmus: 8.5,
    peep: 0,
    pinsp: 0,
    pleuralDepth: 2.2,
    sliding: true,
    lungPulse: true,
    pneumothorax: false,
    lungPoint: false,
    bLines: [],
    coalescent: 0.0,
    effusion: 0.0,
    consolidation: false,
    dynBronch: false,
    lusDefault: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    guideB: "Signo del Murciélago (2 costillas con sombra negra + línea pleural fina 0.5 cm más profunda), Lung Sliding vivo y Líneas A equidistantes (4.4, 6.6, 8.8 cm).",
    guideM: "Arriba de la pleura: líneas horizontales quietas (olas). Debajo de la pleura: textura granular fina (arena) por descorrelación del speckle en movimiento.",
    pitfall: "Inclinación > 15 grados borra las Líneas A. En el ápex el sliding es más suave (G_zona ~ 0.3) que en las bases (G_zona ~ 1.7).",
  },
  edema: {
    id: "edema",
    num: 2,
    title: "Edema / Distrés (Perfil B)",
    shortTitle: "2. Edema / Líneas B",
    blueProfile: "Perfil B · LUS 20/36",
    mModeSign: "Orilla de Playa + Rayos B Móviles",
    ventDefault: "NEGATIVE_PRESSURE_DISTRESS",
    rr: 26,
    hr: 104,
    cl: 0.10,
    pmus: 22.0,
    peep: 0,
    pinsp: 0,
    pleuralDepth: 2.2,
    sliding: true,
    lungPulse: true,
    pneumothorax: false,
    lungPoint: false,
    bLines: [1.55, 2.05, 2.55, 3.05, 3.55],
    coalescent: 0.28,
    effusion: 0.0,
    consolidation: false,
    dynBronch: false,
    lusDefault: [1, 2, 1, 2, 2, 2, 1, 2, 1, 2, 2, 2],
    guideB: "5 Líneas B láser hiperecogénicas que nacen exactamente en la pleura, llegan al fondo (12-16 cm), borran las Líneas A y oscilan con la respiración.",
    guideM: "En esfuerzo inspiratorio severo, P_pl cae por debajo de -20 cmH2O y colapsa la VCI; las Líneas B cruzan el cursor M como destellos blancos móviles.",
    pitfall: "Prueba activar 'iBeam ON (trampa)' abajo: verás cómo el compounding duplica falsamente las Líneas B. En preset Lung siempre debe ir OFF.",
  },
  pneumothorax: {
    id: "pneumothorax",
    num: 3,
    title: "Neumotórax Parcial (Lung Point)",
    shortTitle: "3. Neumotórax + Lung Point",
    blueProfile: "Perfil A' · Lung Point (+)",
    mModeSign: "Código de Barras <-> Orilla de Playa",
    ventDefault: "SPONTANEOUS_NORMAL",
    rr: 17,
    hr: 96,
    cl: 0.18,
    pmus: 11.5,
    peep: 0,
    pinsp: 0,
    pleuralDepth: 2.2,
    sliding: true,
    lungPulse: true,
    pneumothorax: true,
    lungPoint: true,
    bLines: [2.05],
    coalescent: 0.0,
    effusion: 0.0,
    consolidation: false,
    dynBronch: false,
    lusDefault: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    guideB: "Sin deslizamiento ni Líneas B en la cámara de aire (derecha). En cada inspiración el pulmón entra desde la izquierda cruzando el cursor verde (Lung Point).",
    guideM: "Alternancia rítmica ciclo a ciclo entre Signo de la Estratósfera / Código de Barras (aire en espiración) y Orilla de Playa (pulmón en inspiración). Arrastra el cursor verde a la derecha para ver Código de Barras puro.",
    pitfall: "Un neumotórax masivo/a tensión colapsa 100% el pulmón y NO tiene Lung Point; nunca demores el drenaje esperando hallarlo en shock obstructivo.",
  },
  effusion: {
    id: "effusion",
    num: 4,
    title: "Derrame Pleural en VM (Sinusoide)",
    shortTitle: "4. Derrame + Sinusoide",
    blueProfile: "PLAPS (+) · Cuadrilátero",
    mModeSign: "Signo del Sinusoide Inspiratorio",
    ventDefault: "MECHANICAL_VENT",
    rr: 16,
    hr: 84,
    cl: 0.14,
    pmus: 0.0,
    peep: 8.0,
    pinsp: 14.0,
    pleuralDepth: 2.2,
    sliding: true,
    lungPulse: true,
    pneumothorax: false,
    lungPoint: false,
    bLines: [],
    coalescent: 0.0,
    effusion: 1.85,
    consolidation: false,
    dynBronch: false,
    lusDefault: [0, 0, 0, 1, 1, 2, 0, 0, 0, 0, 0, 1],
    guideB: "Banda negra anecoica (Signo del Cuadrilátero) entre pleura parietal (2.2 cm) y pleura visceral profunda (~3.1 a 4.0 cm) con refuerzo posterior y fórmula Balik.",
    guideM: "La línea pulmonar visceral sube hacia la pared torácica en cada inspiración (Signo del Sinusoide), confirmando líquido libre de baja viscosidad. P_pl es positiva en VM y la VCI se distiende.",
    pitfall: "Para toracocentesis segura exige >= 15 mm de separación mantenida incluso en inspiración máxima y confirma siempre el diafragma para no puncionar hígado/bazo.",
  },
  pneumonia: {
    id: "pneumonia",
    num: 5,
    title: "Neumonía (Shred + Broncograma)",
    shortTitle: "5. Neumonía / Consolidación",
    blueProfile: "Perfil C / PLAPS · LUS 11/36",
    mModeSign: "Hepatización + Broncograma Dinámico",
    ventDefault: "SPONTANEOUS_NORMAL",
    rr: 22,
    hr: 98,
    cl: 0.09,
    pmus: 13.5,
    peep: 0,
    pinsp: 0,
    pleuralDepth: 2.2,
    sliding: true,
    lungPulse: true,
    pneumothorax: false,
    lungPoint: false,
    bLines: [],
    coalescent: 0.0,
    effusion: 0.0,
    consolidation: true,
    dynBronch: true,
    lusDefault: [0, 1, 0, 2, 2, 3, 0, 0, 0, 1, 1, 1],
    guideB: "Desaparece el espejo pleural: parénquima gris hepatizado (Z ~ 1.62 MRayls), borde profundo irregular brillante (Shred Sign) y puntos blancos de broncograma aéreo dinámico descendiendo > 1 mm en inspiración.",
    guideM: "Textura tisular sólida sin Líneas A y desplazamiento inspiratorio visible de las burbujas aéreas intrabronquiales (94% específico de neumonía frente a atelectasia obstructiva).",
    pitfall: "Si los puntos blancos del broncograma están completamente inmóviles (estáticos) con pérdida de volumen y Lung Pulse, sospecha atelectasia obstructiva por tapón mucoso.",
  },
  atelectasis: {
    id: "atelectasis",
    num: 6,
    title: "Atelectasia Obstructiva (Lung Pulse)",
    shortTitle: "6. Atelectasia + Lung Pulse",
    blueProfile: "Perfil A' con Lung Pulse (+)",
    mModeSign: "Código de Barras + Bandas Cardíacas (96 lpm)",
    ventDefault: "SPONTANEOUS_NORMAL",
    rr: 14,
    hr: 96,
    cl: 0.16,
    pmus: 8.0,
    peep: 0,
    pinsp: 0,
    pleuralDepth: 2.2,
    sliding: false,
    lungPulse: true,
    pneumothorax: false,
    lungPoint: false,
    bLines: [],
    coalescent: 0.0,
    effusion: 0.0,
    consolidation: false,
    dynBronch: false,
    lusDefault: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 3],
    guideB: "Sin deslizamiento respiratorio (bronquio obstruido o intubación selectiva derecha), pero con micro-sacudidas rítmicas de la pleura sincronizadas con cada latido cardíaco (96 lpm).",
    guideM: "El Código de Barras es interrumpido cada 0.62 s por finas columnas verticales de arena (Lung Pulse). Ver Lung Pulse DESCARTA neumotórax al 100%.",
    pitfall: "Error clásico tras intubar: ver ausencia de sliding izquierdo y drenar un falso neumotórax cuando el tubo entró al bronquio derecho. Busca siempre el Lung Pulse.",
  },
};

export const LUS_12_ZONES = [
  { id: "R1", side: "Der", name: "R1 Anterosup.", lobe: "LSD (1er-3er EIC)", zoneGain: 0.4 },
  { id: "R2", side: "Der", name: "R2 Anteroinf.", lobe: "LMD (4to-6to EIC)", zoneGain: 0.9 },
  { id: "R3", side: "Der", name: "R3 Laterosup.", lobe: "LSD / cisura oblicua", zoneGain: 0.8 },
  { id: "R4", side: "Der", name: "R4 Lateroinf.", lobe: "LMD ant. / LID post.", zoneGain: 1.35 },
  { id: "R5", side: "Der", name: "R5 Posterosup.", lobe: "LSD / S6 LID", zoneGain: 0.7 },
  { id: "R6", side: "Der", name: "R6 Posteroinf.", lobe: "LID basal (PLAPS)", zoneGain: 1.7 },
  { id: "L1", side: "Izq", name: "L1 Anterosup.", lobe: "LSI (1er-3er EIC)", zoneGain: 0.4 },
  { id: "L2", side: "Izq", name: "L2 Anteroinf.", lobe: "Língula + Escotadura", zoneGain: 0.9 },
  { id: "L3", side: "Izq", name: "L3 Laterosup.", lobe: "LSI / cisura oblicua", zoneGain: 0.8 },
  { id: "L4", side: "Izq", name: "L4 Lateroinf.", lobe: "Língula ant. / LII post.", zoneGain: 1.35 },
  { id: "L5", side: "Izq", name: "L5 Posterosup.", lobe: "LSI / S6 LII", zoneGain: 0.7 },
  { id: "L6", side: "Izq", name: "L6 Posteroinf.", lobe: "LII basal (PLAPS)", zoneGain: 1.7 },
];

function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function boxBlurH(src, w, h, radius) {
  const dst = new Float32Array(w * h);
  const inv = 1 / (2 * radius + 1);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let k = -radius; k <= radius; k++) {
        const xx = x + k < 0 ? 0 : x + k >= w ? w - 1 : x + k;
        s += src[row + xx];
      }
      dst[row + x] = s * inv;
    }
  }
  return dst;
}

function boxBlurV(src, w, h, radius) {
  const dst = new Float32Array(w * h);
  const inv = 1 / (2 * radius + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let s = 0;
      for (let k = -radius; k <= radius; k++) {
        const yy = y + k < 0 ? 0 : y + k >= h ? h - 1 : y + k;
        s += src[yy * w + x];
      }
      dst[y * w + x] = s * inv;
    }
  }
  return dst;
}

function buildRayleighTexture(w, h, radX, radZ, seed) {
  const rng = makeRng(seed);
  const n = w * h;
  let ri = new Float32Array(n);
  let rq = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u1 = Math.max(1e-6, rng());
    const u2 = rng();
    const mag = Math.sqrt(-2.0 * Math.log(u1));
    const ang = 2.0 * Math.PI * u2;
    ri[i] = mag * Math.cos(ang);
    rq[i] = mag * Math.sin(ang);
  }
  ri = boxBlurV(boxBlurH(ri, w, h, radX), w, h, radZ);
  rq = boxBlurV(boxBlurH(rq, w, h, radX), w, h, radZ);
  const out = new Float32Array(n);
  let mean = 0;
  for (let i = 0; i < n; i++) {
    const v = Math.sqrt(ri[i] * ri[i] + rq[i] * rq[i]);
    out[i] = v;
    mean += v;
  }
  mean /= n;
  for (let i = 0; i < n; i++) out[i] /= mean;
  return out;
}

export class LungUltrasoundSimulation {
  constructor() {
    this.nx = 200;
    this.nz = 240;
    this.widthCm = 5.2;
    this.depthCm = 12.0;
    this.dx = this.widthCm / this.nx;
    this.stripNx = Math.floor(15.0 / this.dx);
    this.mCols = 320;
    this.physLen = 280;

    this.xAxis = new Float32Array(this.nx);
    this.zAxis = new Float32Array(this.nz);
    for (let i = 0; i < this.nx; i++) this.xAxis[i] = (i / (this.nx - 1)) * this.widthCm;
    this._rebuildZAxis();

    this.visceralStrip = buildRayleighTexture(this.stripNx, this.nz, 1, 1, 42);
    this.wallSpeckle = buildRayleighTexture(this.nx, this.nz, 3, 1, 1337);

    this.imgLinear = new Float32Array(this.nz * this.nx);
    this.bFrame = new Uint8Array(this.nz * this.nx);
    this.mBuffer = new Uint8Array(this.nz * this.mCols);
    this.windowMask = new Float32Array(this.nx);
    this.contactMask = new Float32Array(this.nx);
    this.bProfile = new Float32Array(this.nx);

    this.histPpl = new Float32Array(this.physLen).fill(-5.0);
    this.histVol = new Float32Array(this.physLen).fill(0.0);
    this.histIvc = new Float32Array(this.physLen).fill(18.5);
    this.histHead = 0;

    this.scenarioId = "normal";
    this.ventMode = LUNG_SCENARIOS.normal.ventDefault;
    this.rrOverride = null;
    this.gain = 1.0;
    this.iBeamTrap = false; // Educational trap: iBeam ON splits B-lines
    this.zoneGain = 1.0;
    this.cursorCol = Math.floor(this.nx / 2);

    this.simTime = 0;
    this.volumeL = 0;
    this.lastResp = null;
    this.lastMetrics = {
      bCount: 0,
      bAreaPct: 0,
      zViscCm: 2.2,
      balikMl: 0,
      xFrontCm: 2.6,
    };

    this.prefill(this.mCols);
  }

  _rebuildZAxis() {
    this.dz = this.depthCm / this.nz;
    for (let j = 0; j < this.nz; j++) this.zAxis[j] = (j / (this.nz - 1)) * this.depthCm;
  }

  setDepthCm(depthCm) {
    this.depthCm = Math.max(6.0, Math.min(16.0, depthCm));
    this._rebuildZAxis();
  }

  setScenario(id) {
    if (!LUNG_SCENARIOS[id]) return;
    this.scenarioId = id;
    this.ventMode = LUNG_SCENARIOS[id].ventDefault;
    this.rrOverride = null;
    this.volumeL = 0;
    this.mBuffer.fill(0);
    this.prefill(this.mCols);
  }

  setVentMode(mode) {
    if (!VENT_MODES[mode]) return;
    this.ventMode = mode;
    this.volumeL = 0;
  }

  prefill(stepsCount = 320) {
    const dt = 0.016;
    const steps = Math.max(1, Math.round(stepsCount));
    for (let k = 0; k < steps; k++) {
      this.step(dt);
    }
  }

  step(dt) {
    this.simTime += dt;
    const sc = LUNG_SCENARIOS[this.scenarioId];
    const mode = this.ventMode;
    const rrBase = mode === "NEGATIVE_PRESSURE_DISTRESS" ? Math.max(sc.rr, 25) : sc.rr;
    const rr = this.rrOverride ?? rrBase;
    const tCycle = 60.0 / Math.max(6, rr);
    const phase = (this.simTime % tCycle) / tCycle;
    const ieFrac = 0.35;

    const cL = sc.cl;
    const cCw = 0.20;
    const cRs = 1.0 / (1.0 / cL + 1.0 / cCw);
    const rAw = 3.5;

    let inspWave = 0;
    if (phase < ieFrac) {
      const s = phase / ieFrac;
      inspWave = Math.pow(Math.sin(Math.PI * Math.pow(s, 0.85)), 1.15);
    }

    let pMus = 0;
    let pVent = 0;
    let peep = 0;
    if (mode === "MECHANICAL_VENT") {
      peep = 8.0;
      const pInsp = 14.0;
      pVent = phase < ieFrac ? peep + pInsp * (1.0 - Math.exp(-5.0 * (phase / ieFrac))) : peep;
    } else {
      const peak = mode === "NEGATIVE_PRESSURE_DISTRESS" ? Math.max(sc.pmus, 22.0) : Math.min(sc.pmus, 13.5);
      pMus = peak * inspWave;
      pVent = 0.0;
    }

    const pElastic = this.volumeL / cRs;
    const driving = (pVent - peep) + pMus;
    const flow = (driving - pElastic) / rAw;
    this.volumeL = Math.max(0.0, Math.min(1.6, this.volumeL + flow * dt));

    const pPlBase = -5.0;
    const pPl = pPlBase + 0.45 * peep + (this.volumeL / cCw) - pMus;
    const pAlv = pVent - rAw * flow;
    const pTp = pAlv - pPl;
    const uRespCm = this.zoneGain * 1.15 * (this.volumeL / 0.50);

    const cPhase = (this.simTime * (sc.hr / 60.0)) % 1.0;
    const cKick = Math.exp(-Math.pow((cPhase - 0.15) / 0.045, 2));

    const tfdiPct = mode === "MECHANICAL_VENT" ? 5.0 : Math.min(62, 42.0 * (pMus / 10.0));
    const diaphragmMm = 2.0 * (1.0 + tfdiPct / 100.0);

    let ivcCm;
    if (mode !== "MECHANICAL_VENT") {
      ivcCm = Math.max(0.38, Math.min(2.45, 1.85 + 0.048 * (pPl - pPlBase)));
    } else {
      ivcCm = Math.max(0.60, Math.min(2.55, 1.60 + 0.085 * (pPl - pPlBase)));
    }

    const resp = {
      t: this.simTime,
      phase,
      rr,
      pMus,
      pVent,
      pPl,
      pAlv,
      pTp,
      flow,
      volumeMl: this.volumeL * 1000.0,
      uRespCm,
      cardiacKick: cKick,
      diaphragmMm,
      tfdiPct,
      ivcMm: ivcCm * 10.0,
    };
    this.lastResp = resp;

    this._renderFrame(resp, sc);
    this._pushMModeColumn();

    this.histPpl[this.histHead] = resp.pPl;
    this.histVol[this.histHead] = resp.volumeMl;
    this.histIvc[this.histHead] = resp.ivcMm;
    this.histHead = (this.histHead + 1) % this.physLen;

    return { resp, metrics: this.lastMetrics };
  }

  _renderFrame(resp, sc) {
    const nx = this.nx;
    const nz = this.nz;
    const zp = sc.pleuralDepth;

    const bucketShift = 0.09 * Math.min(resp.volumeMl / 500.0, 1.4);
    const ribC1 = 0.85 - bucketShift;
    const ribC2 = this.widthCm - 0.85 + bucketShift;
    const ribRad = 0.65;
    const zRibApex = zp - 0.52;

    const xFront = 1.55 + 0.25 * (resp.pTp - 5.0);
    for (let i = 0; i < nx; i++) {
      const x = this.xAxis[i];
      const r1 = Math.abs((x - ribC1) / ribRad);
      const r2 = Math.abs((x - ribC2) / ribRad);
      const e1 = Math.max(0, Math.min(1, (1.05 - r1) * 5.0));
      const e2 = Math.max(0, Math.min(1, (1.05 - r2) * 5.0));
      this.windowMask[i] = Math.max(0, Math.min(1, (1.0 - e1) * (1.0 - e2)));

      if (sc.pneumothorax) {
        this.contactMask[i] = sc.lungPoint
          ? 1.0 - 1.0 / (1.0 + Math.exp(-(x - xFront) / 0.07))
          : 0.0;
      } else {
        this.contactMask[i] = 1.0;
      }
    }

    const uSlide = sc.sliding ? resp.uRespCm : 0.0;
    const uPulse = sc.lungPulse ? 0.085 * resp.cardiacKick : 0.0;
    const totalShiftCm = uSlide + uPulse;

    const baseOffset = Math.floor(this.stripNx / 2) - Math.floor(nx / 2);
    const exactIdx = baseOffset - totalShiftCm / this.dx;
    const i0 = Math.max(0, Math.min(this.stripNx - nx - 2, Math.floor(exactIdx)));
    const frac = exactIdx - Math.floor(exactIdx);

    let zVisc = zp;
    let sepMm = 0;
    if (sc.effusion > 0.05) {
      const sinDelta = 0.48 * Math.min(sc.effusion * 0.48, 0.85) * Math.min(resp.volumeMl / 500.0, 1.35);
      const thicknessCm = Math.max(0.22, sc.effusion - sinDelta);
      zVisc = zp + thicknessCm;
      sepMm = sc.effusion * 10.0; // end-expiratory Balik separation in mm
    }

    const pleuraRow = Math.min(nz - 1, Math.floor(zp / this.dz));
    this.bProfile.fill(0);
    if (!sc.consolidation) {
      for (let b = 0; b < sc.bLines.length; b++) {
        const xbNow = sc.bLines[b] + (totalShiftCm % 2.2) * 0.72;
        for (let i = 0; i < nx; i++) {
          const d = (this.xAxis[i] - xbNow) / 0.11;
          this.bProfile[i] += Math.exp(-(d * d));
          if (this.iBeamTrap) {
            // Educational demonstration: iBeam spatial compounding fans B-lines into phantom twins
            const dL = (this.xAxis[i] - (xbNow - 0.24)) / 0.12;
            const dR = (this.xAxis[i] - (xbNow + 0.24)) / 0.12;
            this.bProfile[i] += 0.62 * Math.exp(-(dL * dL)) + 0.62 * Math.exp(-(dR * dR));
          }
        }
      }
      if (sc.coalescent > 0.01) {
        for (let i = 0; i < nx; i++) {
          const sp =
            (1 - frac) * this.visceralStrip[pleuraRow * this.stripNx + i0 + i] +
            frac * this.visceralStrip[pleuraRow * this.stripNx + i0 + i + 1];
          this.bProfile[i] += sc.coalescent * (0.65 + 0.35 * sp);
        }
      }
      for (let i = 0; i < nx; i++) {
        this.bProfile[i] *= this.contactMask[i] * this.windowMask[i];
      }
    }

    const bronchShiftZ = sc.dynBronch ? 0.36 * Math.min(resp.volumeMl / 500.0, 1.3) : 0.0;
    const bronchs = [
      [2.02, zp + 1.05],
      [2.46, zp + 1.75],
      [2.82, zp + 1.35],
      [3.12, zp + 2.38],
      [2.26, zp + 2.70],
    ];

    for (let j = 0; j < nz; j++) {
      const z = this.zAxis[j];
      const rowOff = j * nx;
      const stripOff = j * this.stripNx;

      const fascia =
        z < zp
          ? 0.75 * Math.exp(-Math.pow((z - 0.15) / 0.045, 2)) +
            0.42 * Math.exp(-Math.pow((z - 0.85) / 0.055, 2)) +
            0.38 * Math.exp(-Math.pow((z - (zp - 0.55)) / 0.055, 2))
          : 0;
      const wallSin = 0.65 + 0.35 * Math.pow(Math.sin(z * 14.0), 2);
      const parietalEnv = 2.35 * Math.exp(-Math.pow((z - zp) / 0.06, 2));
      const visceralEnv = zVisc > zp + 0.08 ? 2.15 * Math.exp(-Math.pow((z - zVisc) / 0.065, 2)) : 0;

      let aSumZ = 0;
      if (!sc.consolidation && z > zVisc + 0.4) {
        const aDamp = this.iBeamTrap ? 0.55 : 1.0;
        for (let nb = 2; nb <= 6; nb++) {
          const zan = nb * zVisc;
          if (zan < this.depthCm) {
            const amp = 1.55 * aDamp * Math.pow(0.48, nb - 1);
            const sig = 0.068 * Math.pow(nb, 0.38);
            aSumZ += amp * Math.exp(-Math.pow((z - zan) / sig, 2));
          }
        }
      }

      const belowVisc = z >= zVisc ? 1.0 : 0.0;
      const hazeDecay = belowVisc ? Math.exp(-(z - zVisc) / 5.5) * (sc.effusion > 0.05 ? 1.65 : 1.0) : 0;
      const ringSin = belowVisc ? 0.75 + 0.25 * Math.sin((z - zVisc) * 34.0) : 0;

      for (let i = 0; i < nx; i++) {
        const x = this.xAxis[i];
        const wm = this.windowMask[i];

        let ribEcho = 0;
        let shadowT = 1.0;
        const r1 = (x - ribC1) / ribRad;
        const e1 = Math.max(0, Math.min(1, (1.05 - Math.abs(r1)) * 5.0));
        if (e1 > 0.001) {
          const rc = Math.max(-1.2, Math.min(1.2, r1));
          const zc = zRibApex + 0.38 * rc * rc;
          ribEcho += 2.6 * Math.exp(-Math.pow((z - zc) / 0.06, 2)) * e1;
          const behind = 1.0 / (1.0 + Math.exp(-(z - (zc + 0.05)) / 0.04));
          shadowT *= 1.0 - 0.975 * behind * e1;
        }
        const r2 = (x - ribC2) / ribRad;
        const e2 = Math.max(0, Math.min(1, (1.05 - Math.abs(r2)) * 5.0));
        if (e2 > 0.001) {
          const rc = Math.max(-1.2, Math.min(1.2, r2));
          const zc = zRibApex + 0.38 * rc * rc;
          ribEcho += 2.6 * Math.exp(-Math.pow((z - zc) / 0.06, 2)) * e2;
          const behind = 1.0 / (1.0 + Math.exp(-(z - (zc + 0.05)) / 0.04));
          shadowT *= 1.0 - 0.975 * behind * e2;
        }

        let val = ribEcho;
        if (z < zp) {
          val += 0.24 * this.wallSpeckle[rowOff + i] * wallSin + fascia;
        }
        val += (parietalEnv + visceralEnv) * wm;

        const spShift =
          (1 - frac) * this.visceralStrip[stripOff + i0 + i] +
          frac * this.visceralStrip[stripOff + i0 + i + 1];
        const spStat = this.visceralStrip[stripOff + baseOffset + i];
        const cm = this.contactMask[i];
        const sp = cm * spShift + (1.0 - cm) * spStat;

        if (!sc.consolidation) {
          const bp = this.bProfile[i];
          const bErase = bp > 1.0 ? 1.0 : bp;
          if (belowVisc) {
            const bVal = 1.48 * bp * (0.72 + 0.28 * sp * ringSin);
            const aVal = aSumZ * (0.65 + 0.35 * sp) * (1.0 - 0.92 * bErase) * wm;
            const haze = 0.17 * sp * hazeDecay * wm;
            val += bVal + aVal + haze;
          }
        } else {
          const zShred = zVisc + 3.55 + 0.34 * Math.sin(x * 5.5) + 0.19 * Math.cos(x * 13.0);
          if (z >= zVisc && z <= zShred) {
            val += 0.42 * sp * wm;
            for (let b = 0; b < bronchs.length; b++) {
              const dxB = (x - (bronchs[b][0] + 0.28 * totalShiftCm)) / 0.08;
              const dzB = (z - (bronchs[b][1] + bronchShiftZ)) / 0.07;
              val += 2.2 * Math.exp(-(dxB * dxB + dzB * dzB));
            }
          }
          val += 1.95 * Math.exp(-Math.pow((z - zShred) / 0.095, 2)) * wm;
          if (z > zShred) {
            val += 0.36 * Math.exp(-(z - zShred) / 1.8) * sp * wm;
          }
        }

        this.imgLinear[rowOff + i] = val * shadowT;
      }
    }

    const dr = 58.0;
    const refWhite = 2.45;
    for (let j = 0; j < nz; j++) {
      const rowOff = j * nx;
      const tgc = (0.85 + 0.78 * Math.pow(this.zAxis[j] / this.depthCm, 1.1)) * this.gain;
      for (let i = 0; i < nx; i++) {
        const il = i > 0 ? i - 1 : 0;
        const ir = i < nx - 1 ? i + 1 : nx - 1;
        const psf =
          0.22 * this.imgLinear[rowOff + il] +
          0.56 * this.imgLinear[rowOff + i] +
          0.22 * this.imgLinear[rowOff + ir];
        const amp = Math.max(psf * tgc, 1e-5);
        const db = 20.0 * Math.log10(amp / refWhite);
        const px = ((db + dr) / dr) * 255.0;
        this.bFrame[rowOff + i] = px < 0 ? 0 : px > 255 ? 255 : px | 0;
      }
    }

    let validCols = 0;
    let activeBCols = 0;
    let bCount = 0;
    for (let i = 1; i < nx - 1; i++) {
      if (this.windowMask[i] > 0.65) {
        validCols++;
        if (this.bProfile[i] > 0.42) activeBCols++;
      }
      if (this.bProfile[i] > 0.45 && this.bProfile[i] >= this.bProfile[i - 1] && this.bProfile[i] > this.bProfile[i + 1]) {
        bCount++;
      }
    }

    this.lastMetrics = {
      bCount,
      bAreaPct: (100.0 * activeBCols) / Math.max(1, validCols),
      zViscCm: zVisc,
      balikMl: Math.round(20.0 * sepMm),
      xFrontCm: xFront,
    };
  }

  _pushMModeColumn() {
    const nx = this.nx;
    const nz = this.nz;
    const mCols = this.mCols;
    const col = this.cursorCol;
    for (let j = 0; j < nz; j++) {
      const mRow = j * mCols;
      this.mBuffer.copyWithin(mRow, mRow + 1, mRow + mCols);
      this.mBuffer[mRow + mCols - 1] = this.bFrame[j * nx + col];
    }
  }
}

/**
 * Coach Clínico ETT (3D Real) — Pure Real-3D Probe-to-Image Quality & Guidance Engine.
 *
 * Works directly with the REAL 3D NIH Heart + REAL Thorax + REAL ECO 2D · LIVE B-Mode Monitor
 * (ZERO cartoon drawings) across A5C, PLAX, A4C, and Subx VCI.
 */

export const COACH_WINDOWS_META = {
  a5c: {
    id: "a5c",
    short: "A5C",
    title: "Apical 5 Cámaras (VTI / GC / Ao)",
    probePlace: "4to–5to EIC izquierdo, LMC/LAA · Notch a las 3 h · Tilt anterior 10–20° desde A4C.",
    structures: [
      "Ápex del VI (arriba, fino y fijo)",
      "Cavidad del VI y Septo Interventricular",
      "TSVI (túnel central vertical)",
      "Válvula Aórtica y Raíz Aórtica (5ta cámara)",
      "Valva Mitral Anterior (continuidad mitro-aórtica)",
      "VD y AD a la izquierda del sector",
    ],
    idealFreeze: "Doppler Color y PW SIEMPRE en vivo; arrastra el Gate [=] sobre ECO 2D hasta -5 mm del plano aórtico y haz FREEZE al final sobre el espectro PW para trazar VTI.",
    idealDepth: [16, 23],
    idealMarker: "right",
  },
  plax: {
    id: "plax",
    short: "PLAX",
    title: "Paraesternal Eje Largo (D_TSVI / VI / Ao)",
    probePlace: "3er–4to EIC paraesternal izquierdo · Notch hacia el hombro derecho (10–11 h).",
    structures: [
      "TSVD proximal arriba (anterior)",
      "Septo Interventricular horizontal (90° al haz)",
      "TSVI y Válvula Aórtica (medir D_TSVI en Mesosístole)",
      "Válvula Mitral (valva anterior y posterior)",
      "Aurícula Izquierda y Seno Coronario",
      "Aorta Descendente (separa derrame pericárdico de pleural)",
    ],
    idealFreeze: "SÍ hacer FREEZE en 2D y buscar Mesosístole (máxima apertura aórtica) para D_TSVI, o Fin de Diástole para DDVI/SIVd.",
    idealDepth: [12, 19],
    idealMarker: "right",
  },
  a4c: {
    id: "a4c",
    short: "A4C",
    title: "Apical 4 Cámaras (FEVI / E/e' / TAPSE)",
    probePlace: "4to–5to EIC apical (punto de impulso máximo) · Notch a las 3 h · Sin escorzar ápex.",
    structures: [
      "Ápex verdadero del VI arriba (sin redondearse)",
      "VI (derecha) y VD (izquierda) lado a lado",
      "Septo Interventricular vertical al centro",
      "Válvula Mitral (puntas para PW E/A; anillo para TDI e')",
      "Válvula Tricúspide (anillo lateral para TAPSE y CW IT)",
      "AI y AD abajo (medir LAVI en Fin de Sístole)",
    ],
    idealFreeze: "FREEZE en 2D para Simpson (FD/FS) y LAVI; Doppler PW Mitral, TDI y CW IT en vivo y luego FREEZE sobre el espectro.",
    idealDepth: [16, 22],
    idealMarker: "right",
  },
  subx_ivc: {
    id: "subx_ivc",
    short: "Subx VCI",
    title: "Subcostal Vena Cava Inferior (PAD / Fluidos)",
    probePlace: "Bajo apófisis xifoides, sonda acostada 15–30°, Notch a las 12 h (cabeza) usando el hígado como ventana.",
    structures: [
      "Parénquima Hepático arriba (ventana acústica)",
      "Vena Cava Inferior (VCI) tubular longitudinal",
      "Desembocadura de VCI en Aurícula Derecha (AD)",
      "Vena Suprahepática entrando justo antes del diafragma",
      "Punto de medición: 1.5–2.0 cm caudal a la unión VCI-AD",
    ],
    idealFreeze: "Observar 1–2 ciclos respiratorios en vivo (colapso espontáneo vs distensión en VM) y congelar en D_max y D_min.",
    idealDepth: [12, 20],
    idealMarker: "right",
  },
};

export const A5C_COACH_STEPS = [
  {
    id: 1,
    short: "1. Posición 2D",
    title: "Paso 1 · Apoyar sonda en el tórax 3D y ver estructuras reales en ECO 2D",
    freezeRule: "SIN FREEZE (2D en vivo)",
    actionText:
      "Coloca la sonda Phased Array en el tórax 3D y verifica en el monitor ECO 2D · LIVE (a tu derecha) que las cámaras, válvulas y paredes reales estén centradas y libres de sombra costal.",
    why:
      "Si el corte 2D real está escorzado u oblicuo (> 20°), cualquier medición de diámetro o Doppler saldrá distorsionada.",
    actionBtnLabel: "Centrar ventana óptima",
    actionKey: "snap_window",
  },
  {
    id: 2,
    short: "2. Color (En vivo)",
    title: "Paso 2 · Activar Doppler Color REAL en ECO 2D · LIVE (SIN FREEZE)",
    freezeRule: "SIN FREEZE (Color en vivo)",
    actionText:
      "NO hagas Freeze todavía. Enciende el Doppler Color real del monitor para confirmar dirección del flujo (azul alejándose en TSVI en A5C; rojo entrando en mitral) y descartar regurgitación o aliasing.",
    why:
      "El Color te confirma hacia dónde viaja la sangre en 3D para alinear tu haz Doppler a < 15–20° antes de medir.",
    actionBtnLabel: "Activar Doppler Color real",
    actionKey: "enable_color",
  },
  {
    id: 3,
    short: "3. PW / Gate",
    title: "Paso 3 · Colocar señal Doppler Pulsado (PW) a -5 mm en TSVI (SIN FREEZE)",
    freezeRule: "SIN FREEZE (PW en vivo)",
    actionText:
      "Usa PW (Gate 3–5 mm) 5 mm proximal a la válvula aórtica ('walking the sample volume' hasta ver ventana oscura hueca + clic de cierre). Usa CW solo si Vmax > 1.5 m/s o Estenosis Aórtica.",
    why:
      "Gate muy pegado a la válvula (-1 a +2 mm) = doble clic y aliasing (sobreestima VTI). Gate muy profundo (-12 mm) = sin clic de cierre (subestima).",
    actionBtnLabel: "Gate óptimo (-5 mm)",
    actionKey: "optimal_gate",
  },
  {
    id: 4,
    short: "4. Freeze + Medir",
    title: "Paso 4 · AHORA SÍ: Freeze en el momento exacto del ciclo cardíaco",
    freezeRule: "CON FREEZE",
    actionText:
      "Pulsa FREEZE real sobre el espectro PW limpio a 100 mm/s (para trazar VTI -> VS -> GC) o sobre el 2D en Mesosístole (PLAX D_TSVI) / Fin de Diástole (DDVI). Promedia 3 latidos en sinusal (5–10 en FA).",
    why:
      "El Freeze se hace DESPUÉS de lograr una imagen y espectro limpios en vivo, nunca antes de encender el Doppler.",
    actionBtnLabel: "Hacer Freeze real ahora",
    actionKey: "toggle_freeze",
  },
  {
    id: 5,
    short: "5. Practicar",
    title: "Paso 5 · Prueba real: desalinear la sonda 3D y corregirla tú mismo",
    freezeRule: "AUDITORÍA ASE",
    actionText:
      "Pulsa 'Desalinear sonda' (y opcionalmente oculta las etiquetas en ECO 2D). Luego usa Q (Slide), W (Rotate), E (Tilt) y R (Rock) hasta recuperar >= 85% y reconocer las estructuras reales en la ecografía.",
    why:
      "Así entrenas el ojo real sobre la ecografía B-mode y sabes exactamente cómo se ve una imagen excelente frente a un mal corte.",
    actionBtnLabel: "Desalinear sonda (practicar)",
    actionKey: "misalign_practice",
  },
];

export const A5C_INFO_POPUPS = {
  perfect_image: {
    title: "¿Por qué esta es la Imagen Perfecta para Medir en A5C?",
    badge: "Pre-requisitos y Requisitos ASE",
    sections: [
      {
        heading: "1. Pre-requisitos antes de apoyar la sonda",
        items: [
          "Transductor Phased Array (1–4 MHz): huella pequeña que entra entre costillas sin sombra ósea sobre el TSVI.",
          "Marker en pantalla a la DERECHA (Marker: R, cardiología) y Notch físico a las 3 horas.",
          "Profundidad (Depth) 14–18 cm con foco en la válvula aórtica (~9–11 cm).",
          "Trazado ECG II activo para saber exactamente si estás en Fin de Diástole, Mesosístole o Fin de Sístole.",
        ],
      },
      {
        heading: "2. Los 5 Requisitos de una Excelente Imagen A5C en ECO 2D · LIVE",
        items: [
          "Ápex del VI fino y puntiagudo arriba (sin escorzamiento).",
          "Espacio intercostal despejado sin sombra costal bloqueando las cavidades.",
          "TSVI y raíz aórtica verticales en el centro (ángulo con el haz < 15–20 grados).",
          "Válvula aórtica abriendo y cerrando nítidamente en el centro (la 5ta cámara).",
          "Continuidad septo-aórtica y valva mitral anterior claras.",
        ],
      },
      {
        heading: "3. Por qué es tan estricto (Física del coseno)",
        items: [
          "V_medida = V_real x cos(angulo). A 30° pierdes 13.4% de velocidad y 25% del gradiente de Bernoulli.",
          "No uses corrección electrónica de 60° en cardiología: corrige la sonda físicamente en el tórax 3D.",
        ],
      },
    ],
  },
  freeze_cycle: {
    title: "¿Cuándo Hacer Freeze y en Qué Momento del Ciclo Cardíaco?",
    badge: "ECG + Cine Loop",
    sections: [
      {
        heading: "¿Freeze antes o después del Doppler?",
        items: [
          "NUNCA hagas Freeze en 2D antes de encender Doppler: Color, PW y CW se adquieren SIEMPRE con el corazón latiendo en vivo.",
          "Haces FREEZE solo al final: (a) en 2D para medir diámetros/áreas (D_TSVI en PLAX, Simpson en A4C, VCI), o (b) sobre el espectro PW/CW ya grabado para trazar el VTI.",
        ],
      },
      {
        heading: "Cuadro exacto del ciclo cardíaco",
        items: [
          "Mesosístole (12–28% R-R, máxima apertura aórtica): obligatorio para D_TSVI en PLAX con HD Zoom (inner-to-inner).",
          "Fin de Diástole (cierre mitral / QRS): DDVI, SIVd, PPd, RVD1, VFD Simpson y raíz aórtica.",
          "Fin de Sístole (antes de abrir mitral): DSVI, VFS Simpson y LAVI.",
          "Espectro PW A5C: envolvente sistólica completa hasta el clic de cierre aórtico a 100 mm/s.",
        ],
      },
    ],
  },
  doppler_choice: {
    title: "¿Qué Doppler Usar y Dónde Poner la Señal?",
    badge: "Color -> PW -> CW",
    sections: [
      {
        heading: "1. Doppler Color (primero, en vivo)",
        items: [
          "Enciéndelo sobre el TSVI en ECO 2D · LIVE (escala 50–65 cm/s) para ver flujo azul laminar en sístole y descartar IAo roja o aliasing pre-valvular.",
        ],
      },
      {
        heading: "2. Doppler Pulsado — PW (reina para VTI y Gasto Cardíaco)",
        items: [
          "Dónde poner la señal (Gate 3–5 mm): centro del TSVI, 5 mm proximal a la válvula aórtica.",
          "Firma de buena colocación: ventana oscura hueca en el centro + clic fino de cierre aórtico (sin clic fuerte de apertura).",
          "Valores normales: VTI 18–22 cm | Vmax 0.8–1.2 m/s | VS = Area_TSVI x VTI (60–100 mL).",
        ],
      },
      {
        heading: "3. Doppler Continuo — CW",
        items: [
          "Obligatorio si Vmax > 1.5 m/s, hay aliasing en PW o sospechas Estenosis Aórtica / Insuficiencia Aórtica / IT (PSAP).",
        ],
      },
    ],
  },
  how_to_know: {
    title: "¿Cómo Sé que Obtuve una Excelente Imagen para Medir?",
    badge: "Checklist de 6 Puntos",
    sections: [
      {
        heading: "Verificación antes de confiar en la medición",
        items: [
          "1. Sonda Phased Array + Marker R + profundidad adecuada (14–18 cm).",
          "2. Espacio intercostal libre (>= 70%) y contacto limpio con la piel.",
          "3. Ápex puntiagudo y quieto arriba (sin escorzamiento).",
          "4. Estructuras objetivo nítidas en el monitor ECO 2D · LIVE.",
          "5. Eje del flujo alineado a < 20° del haz ultrasónico.",
          "6. Espectro PW con ventana hueca + clic de cierre aórtico (3 latidos en sinusal o 5–10 en FA).",
        ],
      },
    ],
  },
};

export function describeCardiacPhase(phase01) {
  const t = ((phase01 % 1) + 1) % 1;
  if (t < 0.07) return { code: "FD", label: "Fin de Diástole (QRS)", idealFor: "DDVI / VFD / Raíz Ao" };
  if (t < 0.28) return { code: "MS", label: "Mesosístole · Apertura Ao", idealFor: "D_TSVI (PLAX) y flujo PW A5C" };
  if (t < 0.40) return { code: "FS", label: "Fin de Sístole (Cierre Ao)", idealFor: "DSVI / VFS / LAVI" };
  if (t < 0.48) return { code: "RIV", label: "Relajación Isovolumétrica", idealFor: "TRIV (70–90 ms)" };
  if (t < 0.72) return { code: "E", label: "Diástole · Onda E", idealFor: "PW Mitral / e'" };
  return { code: "A", label: "Telediástole · Onda A", idealFor: "Sístole Auricular" };
}

export function evaluateLiveWindowQuality(snap) {
  const {
    targetWindowId = "a5c",
    activeWindowId = "a5c",
    probeType = "phased",
    markerSide = "right",
    depthCm = 21,
    moves = { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 0 },
    colorDoppler = false,
    isFrozen = false,
    cyclePhase = 0.18,
    ribClearance01 = 1.0,
    contact01 = 1.0,
    pwActive = false,
    pwMode = "PW",
    pwSvGateMm = 4,
    spectralMetrics = null,
    stepId = 1,
  } = snap;

  const meta = COACH_WINDOWS_META[targetWindowId] || COACH_WINDOWS_META.a5c;
  const okProbe =
    probeType === "phased" &&
    markerSide === meta.idealMarker &&
    depthCm >= meta.idealDepth[0] - 1 &&
    depthCm <= meta.idealDepth[1] + 2;

  const isTargetDirect = activeWindowId === targetWindowId;
  const isA4cOpenedToA5c = targetWindowId === "a5c" && activeWindowId === "a4c" && moves.tilt >= 8 && moves.tilt <= 26;
  const inRightWindow = isTargetDirect || isA4cOpenedToA5c;

  const slideDist = Math.hypot(moves.slideX || 0, moves.slideY || 0);
  const okPosition = inRightWindow && slideDist <= 1.35;
  const okIntercostal = ribClearance01 >= 0.68 && contact01 >= 0.75;

  const targetTilt = isA4cOpenedToA5c ? 15 : 0;
  const tiltErr = Math.abs((moves.tilt || 0) - targetTilt);
  const rockErr = Math.abs(moves.rock || 0);
  const rotErr = Math.abs(moves.rotate || 0);

  const hasLiveSpec = Boolean(pwActive && spectralMetrics);
  const effAngleDeg = hasLiveSpec && spectralMetrics.signalStrength > 0.15
    ? Math.round(spectralMetrics.angleDeg)
    : Math.min(
        55,
        Math.round(
          (inRightWindow ? 15 : 38) +
            rockErr * 0.85 +
            tiltErr * 0.55 +
            rotErr * 0.35 +
            slideDist * 4.5
        )
      );
  const okAngle = inRightWindow && effAngleDeg <= 20;
  const okStructuresOpen = inRightWindow && tiltErr <= 11 && rotErr <= 22;

  const gateMm = hasLiveSpec ? Number(spectralMetrics.distToAoMm ?? -5.0) : -5.0;
  const regionLabel = hasLiveSpec ? spectralMetrics.regionLabel : "PW desactivado";
  const okGate =
    !pwActive
      ? false
      : pwMode === "CW"
      ? Boolean(spectralMetrics && spectralMetrics.signalStrength > 0.25)
      : Boolean(spectralMetrics?.isOptimalLvot && pwSvGateMm >= 2 && pwSvGateMm <= 6);

  let gateStatus = "Activa PW en ECO 2D y arrastra el Gate [=] al TSVI (-5 mm)";
  if (pwActive && spectralMetrics) {
    if (pwMode === "CW") {
      gateStatus = spectralMetrics.signalStrength > 0.25
        ? `CW sin límite de Nyquist · ${regionLabel}`
        : "CW fuera de flujo: alinea la línea azul sobre la válvula";
    } else if (spectralMetrics.regionId === "myocardium" || spectralMetrics.regionId === "outside") {
      gateStatus = `⚠ ${regionLabel}: mueve el Gate [=] dentro del TSVI`;
    } else if (spectralMetrics.aliased) {
      gateStatus = `⚠ ALIASING en ${regionLabel}: sube PRF, retrocede Gate o cambia a CW`;
    } else if (spectralMetrics.isOptimalLvot) {
      gateStatus = pwSvGateMm <= 5
        ? `✓ ${regionLabel} (${gateMm.toFixed(1)} mm) · Ventana hueca + clic cierre`
        : `⚠ Gate ancho (${pwSvGateMm} mm): reduce a 3–5 mm para ventana hueca`;
    } else if (gateMm > -3.0) {
      gateStatus = `⚠ ${regionLabel} (${gateMm.toFixed(1)} mm): muy pegado a válvula -> retrocede`;
    } else {
      gateStatus = `⚠ ${regionLabel} (${gateMm.toFixed(1)} mm): arrastra Gate [=] hacia TSVI`;
    }
  }

  const checks = [
    {
      id: "prereq",
      ok: okProbe,
      label: `Pre-requisito: Phased Array + Marker R + Depth ${meta.idealDepth[0]}–${meta.idealDepth[1]} cm`,
      fix:
        probeType !== "phased"
          ? "Cambia a sonda Phased Array."
          : markerSide !== "right"
          ? "Pon Marker: R (convención cardiológica)."
          : `Ajusta Depth entre ${meta.idealDepth[0]} y ${meta.idealDepth[1]} cm.`,
    },
    {
      id: "pos",
      ok: okPosition,
      label: `Posición en el cuerpo: ${meta.short} centrada (sin escorzamiento)`,
      fix: !inRightWindow
        ? `Pulsa ${meta.short} arriba para apoyar la sonda en la zona anatómica correcta.`
        : `Corrige con [Q] Slide (desvío ${slideDist.toFixed(1)} cm) hacia el centro.`,
    },
    {
      id: "rib",
      ok: okIntercostal,
      label: `Ventana acústica despejada (${Math.round(ribClearance01 * 100)}% libre de costilla)`,
      fix: "Desliza suavemente [Q] Slide 0.5 cm para salir de la sombra costal.",
    },
    {
      id: "struct",
      ok: okStructuresOpen,
      label: `Estructuras clave de ${meta.short} visibles en ECO 2D · LIVE`,
      fix: `Ajusta [E] Tilt (${(moves.tilt || 0).toFixed(0)}°) y [W] Rotate (${(moves.rotate || 0).toFixed(0)}°) al plano óptimo.`,
    },
    {
      id: "angle",
      ok: okAngle,
      label: `Alineación coaxial 3D real: θ = ${effAngleDeg}° (meta < 20°)`,
      fix: `Ángulo alto (${effAngleDeg}°): endereza el haz con [R] Rock o arrastra el Gate [=] coaxial al TSVI.`,
    },
    {
      id: "gate",
      ok: okGate,
      label: !pwActive
        ? "Doppler Pulsado (PW) en ECO 2D: Inactivo"
        : pwMode === "PW"
        ? `Gate PW móvil 2D: ${regionLabel} (${gateMm.toFixed(1)} mm · SV ${pwSvGateMm}mm)`
        : `Haz CW continuo: ${regionLabel}`,
      fix: !pwActive
        ? "Pulsa PW en el monitor ECO 2D · LIVE para activar el Gate móvil en tiempo real."
        : gateStatus,
    },
  ];

  const weights = [15, 20, 15, 18, 17, 15];
  let score = 0;
  checks.forEach((c, idx) => {
    if (c.ok) score += weights[idx];
  });

  const cosA = Math.cos((effAngleDeg * Math.PI) / 180);
  const vtiLive = hasLiveSpec ? Number(spectralMetrics.vtiAvgCm || 0) : 0;
  const vMaxLive = hasLiveSpec ? Number(spectralMetrics.vMaxMs || 0) : 0;
  const pgMaxLive = hasLiveSpec ? Number(spectralMetrics.pgMaxMmHg || 0) : 0;
  const svLive = hasLiveSpec ? Number(spectralMetrics.svMl || 0) : 0;
  const coLive = hasLiveSpec ? Number(spectralMetrics.coLMin || 0) : 0;

  let verdict = `SUBÓPTIMA (${meta.short}) · Corrige sonda 3D o Gate PW en 2D`;
  let verdictLevel = "danger";
  if (score >= 85) {
    verdict = `EXCELENTE IMAGEN ${meta.short} · Lista para medir`;
    verdictLevel = "ok";
  } else if (score >= 60) {
    verdict = `IMAGEN MEJORABLE (${meta.short}) · Ajusta puntos en rojo`;
    verdictLevel = "warn";
  }

  const nextFix =
    checks.find((c) => !c.ok)?.fix ||
    `Imagen ${meta.short} óptima en ECO 2D · LIVE: arrastra el Gate [=] para caminar el TSVI y pulsa FREEZE.`;

  let freezeAdvice = "";
  if (stepId <= 3 && isFrozen) {
    freezeAdvice = "⚠️ Tienes FREEZE activado: quítalo para ver 2D / Color / PW en vivo.";
  } else if (stepId === 4 && !isFrozen) {
    freezeAdvice = "▶ Pulsa FREEZE ahora para congelar el espectro/cuadro y medir.";
  } else if (stepId === 4 && isFrozen) {
    freezeAdvice = "✓ FREEZE activo: listo para tomar la medición en pantalla.";
  }

  return {
    meta,
    score,
    verdict,
    verdictLevel,
    nextFix,
    freezeAdvice,
    effAngleDeg,
    cosA,
    gateMm,
    regionLabel,
    gateStatus,
    vtiLive,
    vMaxLive,
    pgMaxLive,
    svLive,
    coLive,
    colorDoppler,
    pwActive,
    pwMode,
    isFrozen,
    phaseInfo: describeCardiacPhase(cyclePhase),
    checks,
  };
}

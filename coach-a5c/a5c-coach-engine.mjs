/**
 * Coach A5C — Pure Real-3D Probe-to-Image Quality & Clinical Guidance Engine (ES Module, Zero DOM).
 *
 * Evaluates in real time whether the 3D transducer on the real Netter/NIH Thorax & Heart
 * achieves an ASE/EACVI "Excellent A5C Image" for LVOT VTI & Cardiac Output measurement.
 * Strictly isolated so it can be reused for PLAX, PSAX, A4C, and Subcostal coaches later.
 */

export const A5C_COACH_STEPS = [
  {
    id: 1,
    short: "1. Posición 2D",
    title: "Paso 1 · Apoyar sonda en el tórax 3D y lograr A5C perfecta (EN VIVO)",
    freezeRule: "SIN FREEZE (2D en vivo)",
    actionText:
      "Apoya el transductor Phased Array en el 4to–5to EIC izquierdo (línea medioclavicular/axilar anterior), Notch hacia las 3 h (izquierda del paciente). Desde A4C, baja la cola 10–20° (Tilt anterior) hasta ver abrir la válvula aórtica en el centro.",
    why:
      "Si el ápex queda cortado en diagonal (escorzado) o el TSVI sale inclinado (> 20°), todo cálculo posterior de VTI y Gasto Cardíaco saldrá subestimado.",
    actionBtnLabel: "Ir a A5C óptima",
    actionKey: "snap_a5c",
  },
  {
    id: 2,
    short: "2. Color (En vivo)",
    title: "Paso 2 · Encender Doppler Color en el monitor ECO 2D · LIVE (SIN FREEZE)",
    freezeRule: "SIN FREEZE (Color en vivo)",
    actionText:
      "NO hagas Freeze todavía. Activa Doppler Color sobre el TSVI y la válvula aórtica: debes ver una columna azul laminar alejándose del ápex en sístole, sin aliasing pre-valvular ni jet diastólico rojo de insuficiencia aórtica.",
    why:
      "El Doppler Color revela la dirección real del flujo sanguíneo en 3D para alinear tu haz coaxialmente (< 15–20°) y avisa si hay obstrucción dinámica del TSVI o insuficiencia aórtica.",
    actionBtnLabel: "Activar Doppler Color real",
    actionKey: "enable_color",
  },
  {
    id: 3,
    short: "3. PW / Gate",
    title: "Paso 3 · Colocar señal Doppler Pulsado (PW) a -5 mm en TSVI (SIN FREEZE)",
    freezeRule: "SIN FREEZE (PW en vivo)",
    actionText:
      "Usa Doppler Pulsado (PW) con Gate de 3–5 mm en el centro del TSVI, exactamente 5 mm proximal a la válvula aórtica (mismo nivel donde se mide D_TSVI en PLAX). Ajusta con 'walking the sample volume' hasta ver ventana oscura hueca + clic de cierre aórtico.",
    why:
      "Si acercas demasiado el Gate (-1 a +2 mm) aparecen doble clic y aliasing que sobreestiman el VTI (+25%). Si lo metes muy profundo (-12 mm) desaparece el clic de cierre y subestimas el gasto. Cambia a CW solo si Vmax > 1.5 m/s o sospechas Estenosis Aórtica.",
    actionBtnLabel: "Colocar Gate óptimo (-5 mm)",
    actionKey: "optimal_gate",
  },
  {
    id: 4,
    short: "4. Freeze + VTI",
    title: "Paso 4 · AHORA SÍ: Freeze en el espectro PW y medir VTI -> VS -> GC",
    freezeRule: "CON FREEZE (sobre trazado PW)",
    actionText:
      "Con el trazado PW limpio a 100 mm/s, presiona FREEZE. Traza el borde denso brillante de la envolvente sistólica (excluyendo 'pelos' por exceso de ganancia). Promedia 3 latidos en ritmo sinusal (5–10 en FA).",
    why:
      "El Freeze se hace DESPUÉS de adquirir un espectro PW limpio (para medir VTI), o en 2D en PLAX en el cuadro de Mesosístole (máxima apertura de cúspides aórticas) para medir D_TSVI.",
    actionBtnLabel: "Hacer Freeze real ahora",
    actionKey: "toggle_freeze",
  },
  {
    id: 5,
    short: "5. Validar 100%",
    title: "Paso 5 · Auditoría final: ¿Cómo sé que obtuve una excelente imagen?",
    freezeRule: "VERIFICACIÓN ASE",
    actionText:
      "Revisa el semáforo de 6 requisitos en vivo (debe estar >= 85% en verde). Prueba pulsar 'Desalinear sonda' y luego corrígela tú mismo usando las teclas Q (Slide), W (Rotate), E (Tilt) y R (Rock) hasta volver a verde.",
    why:
      "Un buen ecografista nunca confía en un número aislado sin auditar primero ventana intercostal, ángulo < 20°, ventana espectral hueca y fase correcta del ciclo.",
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
          "Transductor Phased Array (1–4 MHz): huella cuadrada pequeña que entra entre las costillas sin crear sombra ósea sobre el TSVI.",
          "Marcador en pantalla a la DERECHA (Marker: R, convención cardiológica) y Notch físico apuntando a las 3 horas (izquierda del paciente).",
          "Profundidad (Depth) entre 14 y 18 cm con el foco ubicado a la altura de la válvula aórtica (~9–11 cm).",
          "Paciente en decúbito lateral izquierdo (si es posible) y trazado de ECG II activo para ubicar Fin de Diástole y Mesosístole.",
        ],
      },
      {
        heading: "2. Los 5 Requisitos de una Excelente Imagen A5C en pantalla",
        items: [
          "Ápex del VI fino y puntiagudo arriba en el vértice (sin escorzamiento ni movimiento brusco hacia abajo).",
          "Espacio intercostal despejado sin costilla cruzando el tracto de salida.",
          "TSVI y raíz aórtica verticales y paralelos a la línea central del haz (ángulo menor a 15–20 grados).",
          "Cúspides de la válvula aórtica visibles abriendo y cerrando nítidamente en el centro (la '5ta cámara').",
          "Continuidad septal-aórtica y valva mitral anterior claras, sin cortar tangencialmente el septum basal.",
        ],
      },
      {
        heading: "3. ¿Por qué importa tanto? (Física real)",
        items: [
          "El Doppler mide V_medida = V_real x cos(angulo). A 30 grados ya pierdes 13.4% de velocidad y 25% del gradiente de Bernoulli.",
          "Nunca uses corrección electrónica de ángulo (60 grados) en cardiología: alinea físicamente la sonda en el tórax 3D.",
        ],
      },
    ],
  },
  freeze_cycle: {
    title: "¿Cuándo Hacer Freeze y en Qué Momento del Ciclo Cardíaco?",
    badge: "Sincronización ECG + Cine Loop",
    sections: [
      {
        heading: "Regla de Oro: ¿Freeze antes o después del Doppler?",
        items: [
          "NO congelas el 2D para encender Doppler: el Doppler Color y el Doppler Pulsado (PW) SIEMPRE se adquieren CON EL CORAZÓN EN VIVO.",
          "Solo presionas FREEZE en dos momentos exactos: (1) sobre el 2D cuando vas a medir un diámetro/área (como D_TSVI en PLAX o Simpson en A4C), o (2) sobre el espectro PW/CW ya grabado cuando vas a trazar el VTI o Vmax.",
        ],
      },
      {
        heading: "En qué cuadro exacto del ciclo cardíaco medir",
        items: [
          "Mesosístole (12%–28% del R-R, máxima apertura de cúspides aórticas): obligatorio para Diámetro del TSVI (D_TSVI) en PLAX con HD Zoom, borde interno a borde interno.",
          "Fin de Diástole (cierre mitral / inicio-pico QRS): diámetros DDVI, SIVd, PPd, RVD1, VFD Simpson y raíz aórtica.",
          "Fin de Sístole (cuadro previo a apertura mitral / cavidad mínima): DSVI, VFS Simpson y Volumen Auricular (LAVI).",
          "Espectro PW del TSVI en A5C: se mide la envolvente sistólica completa (entre el inicio eyectivo post-QRS y el clic de cierre aórtico) a barrido de 100 mm/s.",
        ],
      },
    ],
  },
  doppler_choice: {
    title: "¿Qué Doppler Usar en A5C y Dónde Poner la Señal?",
    badge: "Color -> PW -> CW",
    sections: [
      {
        heading: "1. Doppler Color (primero, en vivo)",
        items: [
          "Caja estrecha cubriendo VI medio, TSVI y raíz aórtica (escala 50–65 cm/s).",
          "Sirve para ver la dirección exacta del flujo azul laminar en sístole y descartar aceleración pre-valvular (SAM) o jet rojo diastólico de Insuficiencia Aórtica.",
        ],
      },
      {
        heading: "2. Doppler Pulsado — PW (el estándar para VTI y Gasto Cardíaco)",
        items: [
          "Dónde poner la señal (Gate de 3 a 5 mm): en el centro del TSVI, exactamente 5 mm proximal al plano de inserción de las cúspides aórticas.",
          "Técnica 'Walking the Sample Volume': avanza hacia la válvula hasta ver aliasing/doble clic y retrocede 2–4 mm hasta lograr ventana oscura hueca + clic fino de cierre aórtico (sin clic fuerte de apertura).",
          "Valores normales: VTI_TSVI = 18 a 22 cm | Vmax_TSVI = 0.8 a 1.2 m/s | VS = Area_TSVI x VTI_TSVI (60–100 mL).",
        ],
      },
      {
        heading: "3. Doppler Continuo — CW (cuándo cambiar obligatoriamente)",
        items: [
          "Úsalo siempre que Vmax supere 1.5 m/s, haya aliasing en PW o sospeches Estenosis Aórtica / obstrucción dinámica del TSVI / Insuficiencia Aórtica (PHT).",
          "Mide velocidad máxima sin límite de Nyquist (EAo severa: Vmax >= 4.0 m/s, G_medio >= 40 mmHg, AVA < 1.0 cm2, DVI < 0.25).",
        ],
      },
    ],
  },
  how_to_know: {
    title: "¿Cómo Sé que Obtuve una Excelente Imagen para Medir?",
    badge: "Checklist de 6 Puntos",
    sections: [
      {
        heading: "Confirmación objetiva antes de aceptar el VTI y Gasto Cardíaco",
        items: [
          "1. Sonda y pantalla: Phased Array + Marker R + Depth 14–18 cm.",
          "2. Sin sombra costal: espacio intercostal libre (>= 70%) y buen contacto con piel.",
          "3. Sin escorzamiento: ápex puntiagudo fijo arriba (no redondeado ni descendiendo).",
          "4. Aorta desplegada y vertical: TSVI y cúspides aórticas alineadas a < 20° del haz.",
          "5. Espectro PW de libro: envolvente triangular limpia, centro negro hueco ('Mentón de Feigenbaum') y clic fino de cierre aórtico sin clic de apertura ni 'pelos' por exceso de ganancia.",
          "6. Reproducibilidad: 3 latidos consistentes en ritmo sinusal (5–10 en FA), y D_TSVI validado en PLAX con HD Zoom (1.8–2.3 cm).",
        ],
      },
    ],
  },
};

export function describeCardiacPhase(phase01) {
  const t = ((phase01 % 1) + 1) % 1;
  if (t < 0.07) return { code: "FD", label: "Fin de Diástole / CIV (QRS)", idealFor: "DDVI / VFD / Raíz Ao" };
  if (t < 0.28) return { code: "MS", label: "Mesosístole · Eyección Ao", idealFor: "D_TSVI (PLAX) y flujo PW A5C" };
  if (t < 0.40) return { code: "FS", label: "Fin de Sístole (Cierre Ao)", idealFor: "DSVI / VFS / LAVI" };
  if (t < 0.48) return { code: "RIV", label: "Relajación Isovolumétrica", idealFor: "TRIV (70–90 ms)" };
  if (t < 0.72) return { code: "E", label: "Diástole · Llenado Rápido (E)", idealFor: "PW Mitral (Onda E) / e'" };
  return { code: "A", label: "Telediástole · Sístole Auricular (A)", idealFor: "Onda A mitral" };
}

/**
 * Evaluate live 3D probe & monitor snapshot against strict ASE A5C quality criteria.
 */
export function evaluateA5cLiveQuality(snap) {
  const {
    activeWindowId = "plax",
    probeType = "phased",
    markerSide = "right",
    depthCm = 16,
    moves = { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 0 },
    colorDoppler = false,
    isFrozen = false,
    cyclePhase = 0.18,
    ribClearance01 = 1.0,
    contact01 = 1.0,
    gateMm = -5.0,
    dopplerMode = "PW",
    stepId = 1,
  } = snap;

  // 1. Pre-requisites: Phased Array + Marker R + Depth 13..19 cm
  const okProbe = probeType === "phased" && markerSide === "right" && depthCm >= 12.5 && depthCm <= 20;

  // 2. Anatomical window position (A5C direct OR A4C tilted anteriorly +8..+24 deg!)
  const isA5cDirect = activeWindowId === "a5c";
  const isA4cOpenedToA5c = activeWindowId === "a4c" && moves.tilt >= 8 && moves.tilt <= 26;
  const inApicalZone = isA5cDirect || isA4cOpenedToA5c;

  const slideDist = Math.hypot(moves.slideX || 0, moves.slideY || 0);
  const okApexNoForeshort = inApicalZone && slideDist <= 1.35;

  // 3. Intercostal acoustic window clear of rib shadow
  const okIntercostal = ribClearance01 >= 0.68 && contact01 >= 0.75;

  // 4. Effective coaxial angle with LVOT (deg)
  const targetTilt = activeWindowId === "a4c" ? 15 : 0;
  const tiltErr = Math.abs((moves.tilt || 0) - targetTilt);
  const rockErr = Math.abs(moves.rock || 0);
  const rotErr = Math.abs(moves.rotate || 0);
  const effAngleDeg = Math.min(
    55,
    Math.round(
      (inApicalZone ? 5 : 34) +
        rockErr * 0.85 +
        tiltErr * 0.55 +
        rotErr * 0.35 +
        slideDist * 4.5
    )
  );
  const okAngle = inApicalZone && effAngleDeg <= 20;

  // 5. 5th Chamber (Aortic Valve + LVOT) clearly deployed
  const okAorticDeployed = (isA5cDirect && tiltErr <= 11 && rotErr <= 22) || (isA4cOpenedToA5c && rotErr <= 22);

  // 6. Doppler Gate positioning (for PW)
  const okGate = dopplerMode === "CW" || (gateMm >= -8.0 && gateMm <= -2.5);

  const checks = [
    {
      id: "prereq",
      ok: okProbe,
      label: "Pre-requisito: Phased Array + Marker R + Depth 14–18 cm",
      fix:
        probeType !== "phased"
          ? "Cambia a sonda Phased Array."
          : markerSide !== "right"
          ? "Pon Marker: R (convención cardiológica)."
          : "Ajusta Depth entre 14 y 18 cm.",
    },
    {
      id: "apex",
      ok: okApexNoForeshort,
      label: "Posición en el cuerpo: Ápex verdadero (sin escorzamiento)",
      fix: !inApicalZone
        ? "Selecciona A5C (o A4C + Tilt anterior) en 4to–5to EIC apical."
        : `Corrige con [Q] Slide (desvío actual ${slideDist.toFixed(1)} cm) hacia el ápex verdadero.`,
    },
    {
      id: "rib",
      ok: okIntercostal,
      label: `Espacio intercostal despejado (${Math.round(ribClearance01 * 100)}% libre de costilla)`,
      fix: "Mueve suavemente [Q] Slide 0.5 cm para salir de la sombra costal.",
    },
    {
      id: "valve",
      ok: okAorticDeployed,
      label: "5ta Cámara abierta: Válvula Aórtica y TSVI visibles en el centro",
      fix:
        activeWindowId === "a4c"
          ? "Inclina con [E] Tilt anterior (+12° a +18°) para desplegar la aorta."
          : `Ajusta [E] Tilt (${(moves.tilt || 0).toFixed(0)}°) y [W] Rotate (${(moves.rotate || 0).toFixed(0)}°) al centro.`,
    },
    {
      id: "angle",
      ok: okAngle,
      label: `Alineación coaxial del haz con TSVI: ${effAngleDeg}° (meta < 20°)`,
      fix: `Ángulo alto (${effAngleDeg}°): endereza con [R] Rock (${(moves.rock || 0).toFixed(0)}°) y [E] Tilt para acercarte a 0°.`,
    },
    {
      id: "gate",
      ok: okGate,
      label:
        dopplerMode === "PW"
          ? `Señal PW Gate en TSVI: ${gateMm.toFixed(1)} mm (meta -3 a -7 mm)`
          : "Señal CW transaórtica centrada en válvula",
      fix:
        gateMm > -2.5
          ? "Gate muy pegado a válvula (aliasing/doble clic): retrocede a -5 mm."
          : "Gate muy profundo en VI (sin clic de cierre): avanza a -5 mm.",
    },
  ];

  const weights = [15, 20, 15, 20, 20, 10];
  let score = 0;
  checks.forEach((c, idx) => {
    if (c.ok) score += weights[idx];
  });

  // Live cosine-coupled VTI & CO readout from the real 3D probe alignment
  const cosA = Math.cos((effAngleDeg * Math.PI) / 180);
  let gateMult = 1.0;
  let gateStatus = "Ventana hueca + clic cierre (Óptimo)";
  if (dopplerMode === "PW") {
    if (gateMm > -2.5) {
      gateMult = 1.0 + (gateMm + 2.5) * 0.08;
      gateStatus = "Muy pegado: 2 clics + aliasing (Sobreestima)";
    } else if (gateMm < -8.0) {
      gateMult = Math.max(0.68, 1.0 + (gateMm + 8.0) * 0.035);
      gateStatus = "Muy profundo: sin clic cierre (Subestima)";
    }
  } else {
    gateStatus = "CW sin límite de Nyquist (Vmax válvula)";
  }

  const dTsviCm = 2.04;
  const areaTsvi = 0.7854 * dTsviCm * dTsviCm; // 3.27 cm2
  const vtiTrue = 20.2;
  const vtiLive = okAorticDeployed ? vtiTrue * cosA * gateMult : vtiTrue * cosA * 0.55;
  const svLive = areaTsvi * vtiLive;
  const coLive = (svLive * 72) / 1000;

  let verdict = "SUBÓPTIMA · Corrige la sonda antes de medir";
  let verdictLevel = "danger";
  if (score >= 85) {
    verdict = "EXCELENTE IMAGEN A5C · Lista para medir VTI / GC";
    verdictLevel = "ok";
  } else if (score >= 60) {
    verdict = "IMAGEN MEJORABLE · Ajusta el punto en ámbar/rojo";
    verdictLevel = "warn";
  }

  const nextFix = checks.find((c) => !c.ok)?.fix || "Alineación perfecta: activa Color -> PW (-5 mm) -> Freeze y traza VTI.";

  // Freeze contextual reminder
  let freezeAdvice = "";
  if (stepId <= 3 && isFrozen) {
    freezeAdvice = "⚠️ Tienes FREEZE activado: quítalo para ajustar 2D / Color / PW en vivo.";
  } else if (stepId === 4 && !isFrozen) {
    freezeAdvice = "▶ Pulsa FREEZE ahora para congelar el espectro PW y medir el VTI.";
  } else if (stepId === 4 && isFrozen) {
    freezeAdvice = "✓ FREEZE activo sobre espectro PW: listo para trazar VTI -> VS -> GC.";
  }

  return {
    score,
    verdict,
    verdictLevel,
    nextFix,
    freezeAdvice,
    effAngleDeg,
    cosA,
    gateStatus,
    vtiLive,
    svLive,
    coLive,
    areaTsvi,
    dTsviCm,
    colorDoppler,
    isFrozen,
    phaseInfo: describeCardiacPhase(cyclePhase),
    checks,
  };
}

/**
 * Catálogo Antropométrico, Límites Fisiológicos (ROM Kapandji) y Umbrales Ergonómicos WRMSD
 * (`objetos/mano-biomecanica/anatomia-y-rom.mjs`).
 *
 * Unidades: centímetros (cm) y grados (°).
 * Basado en antropometría media de mano adulta (longitud total mano ≈ 18.5 cm, palma ≈ 8.5 cm).
 * CERO dependencias de DOM o WebGL.
 */

// Acople flexor interfalángico proximal–distal (Hahn et al. 1995, PMID 8543884)
export const DIP_PIP_COUPLING_RATIO = 0.76;

export const SEGMENT_LENGTHS_CM = Object.freeze({
  humerus: 29.5,
  ulna: 25.5,
  radius: 24.4,
  forearmInterosseousHalfGap: 1.45, // Separación lateral radio-cúbito en posición neutra
  wristCarpiLen: 2.6,
  palmWidth: 8.2,
  palmThickness: 2.2,

  // 5 dedos: metacarpiano + falange proximal + falange media (0 en pulgar) + falange distal
  // Bases CMC asentadas directamente sobre la fila carpiana distal (eje central Grande -> 3er MC en X=0)
  // Geometría articular CMC pulgar ref. Burke et al. 2013 (PMID 23357698); coordenadas locales: PENDIENTE DE VERIFICAR
  fingers: {
    thumb: {
      label: "Pulgar (D1)",
      cmcOffset: [1.82, 1.38, 0.48], // Sobre Trapecio (+X radial, +Y distal, +Z palmar)
      metacarpal: 4.5,
      proximal: 3.1,
      middle: 0.0, // Pulgar tiene 2 falanges (proximal + distal)
      distal: 2.3,
      radii: [0.68, 0.58, 0.50, 0.42],
    },
    index: {
      label: "Índice (D2)",
      cmcOffset: [0.92, 1.56, 0.02], // Sobre Trapezoide
      metacarpal: 6.7,
      proximal: 4.0,
      middle: 2.4,
      distal: 1.8,
      radii: [0.54, 0.48, 0.42, 0.34],
    },
    middle: {
      label: "Medio (D3)",
      cmcOffset: [0.00, 1.66, -0.04], // Sobre Grande (eje longitudinal central)
      metacarpal: 6.5,
      proximal: 4.4,
      middle: 2.7,
      distal: 1.9,
      radii: [0.55, 0.49, 0.43, 0.35],
    },
    ring: {
      label: "Anular (D4)",
      cmcOffset: [-0.78, 1.56, 0.04], // Carilla radial del Ganchoso
      metacarpal: 5.9,
      proximal: 4.1,
      middle: 2.5,
      distal: 1.8,
      radii: [0.52, 0.46, 0.40, 0.33],
    },
    pinky: {
      label: "Meñique (D5)",
      cmcOffset: [-1.38, 1.44, 0.14], // Carilla cubital del Ganchoso
      metacarpal: 5.3,
      proximal: 3.3,
      middle: 1.9,
      distal: 1.6,
      radii: [0.47, 0.42, 0.36, 0.30],
    },
  },
});

/**
 * Perfiles antropométricos de operador configurables (F1-M-CORRECCIONES).
 * - "promedio" (por defecto): conserva exactamente los valores base de `SEGMENT_LENGTHS_CM`.
 * - "hombre": longitudes de húmero, cúbito y radio según Quddusi et al. 2026
 *   (PMID 42666922, DOI 10.7759/cureus.113588; n=500 varones adultos del sur de India,
 *   20–35 años, estatura media 173.5 cm, medición percutánea con cinta métrica lado derecho).
 */
export const OPERATOR_BONE_PROFILES = Object.freeze({
  promedio: Object.freeze({
    id: "promedio",
    label: "Promedio adulto (por defecto)",
    source: "Valores base del simulador (ver FUENTES.md)",
    humerus: 29.5,
    ulna: 25.5,
    radius: 24.4,
  }),
  hombre: Object.freeze({
    id: "hombre",
    label: "Hombre adulto (Quddusi 2026, lado derecho)",
    source:
      "Quddusi et al. 2026, Cureus, PMID 42666922, DOI 10.7759/cureus.113588 (n=500 varones 20–35 años, estatura media 173.5 cm, medición percutánea con cinta métrica)",
    humerus: 32.21,
    ulna: 27.78,
    radius: 26.57,
  }),
  mujer: Object.freeze({
    id: "mujer",
    label: "Mujer adulta (Mall 2001, osteometría directa)",
    source:
      "Mall et al. 2001, Forensic Sci Int, PMID 11230943, DOI 10.1016/s0379-0738(00)00445-x (n=79 mujeres adultas, edad media 79 años [46–108], osteometría directa Munich/Colonia)",
    humerus: 30.7,
    ulna: 23.8,
    radius: 22.0,
  }),
});

/**
 * Morfometría radiocarpiana verificada en PubMed (M-PRO-7):
 * - Chaitantipongse et al. 2026, J Hand Surg Asian Pac Vol, PMID 41508619, DOI 10.1142/S2424835526500037 (n=200):
 *   inclinación radial 22.8° ± 2.4°, tilt volar 13.5°, altura radial 10.7 ± 1.3 mm, varianza cubital -0.2 ± 1.2 mm.
 * - Bilgin et al. 2023, North Clin Istanb, PMID 37719260, DOI 10.14744/nci.2022.56514 (n=981):
 *   tilt volar 15.4° ± 4.3°, altura radial 13.6 ± 2.1 mm, varianza cubital 0.8 ± 1.9 mm.
 * - Cinemática DRUJ / prono-supinación: King et al. 1986, PMID 3794232; Galik et al. 2007, PMID 17923306.
 * - `tfccThicknessCm` y `drujCenterToCenterCm` son aproximaciones geométricas del simulador (PENDIENTE DE VERIFICAR).
 */
export const RADIOCARPAL_MORPHOMETRY = Object.freeze({
  radialInclinationDeg: 22.8, // PMID 41508619
  volarTiltDeg: 13.5,         // PMID 41508619
  radialHeightCm: 1.07,       // PMID 41508619 (10.7 mm)
  ulnarVarianceCm: -0.02,     // PMID 41508619 (-0.2 mm)
  tfccThicknessCm: 0.28,      // PENDIENTE DE VERIFICAR
  drujCenterToCenterCm: 1.93, // ulnaDist=-1.15 cm, radiusDist=+0.78 cm (+X radial) [PENDIENTE DE VERIFICAR]
  ulnaDistLocalX: -1.15,
  radiusDistLocalX: 0.78,
  ulnaProxLocalX: -1.15,
  radiusProxLocalX: 1.20,
});

/**
 * 8 huesos carpianos en 2 filas en marco local del carpo (+X radial, +Y distal, +Z palmar).
 * Fila proximal asentada sobre fosas escafoidea/semilunar del radio distal y TFCC sobre el cúbito.
 * Coordenadas geométricas locales y semiejes: PENDIENTE DE VERIFICAR contra atlas morfométrico.
 */
export const CARPAL_BONES_LOCAL = Object.freeze([
  // Fila proximal (de radial a cubital)
  Object.freeze({ id: "scaphoid", label: "Escafoides", row: "proximal", pos: [1.18, 0.44, 0.08], radii: [0.56, 0.44, 0.42] }),
  Object.freeze({ id: "lunate", label: "Semilunar", row: "proximal", pos: [0.16, 0.36, -0.02], radii: [0.48, 0.40, 0.42] }),
  Object.freeze({ id: "triquetrum", label: "Piramidal", row: "proximal", pos: [-0.92, 0.40, -0.05], radii: [0.46, 0.38, 0.38] }),
  Object.freeze({ id: "pisiform", label: "Pisiforme", row: "proximal", pos: [-1.24, 0.44, 0.48], radii: [0.30, 0.28, 0.26] }),
  // Fila distal (de radial a cubital)
  Object.freeze({ id: "trapezium", label: "Trapecio", row: "distal", pos: [1.66, 1.14, 0.28], radii: [0.48, 0.42, 0.42] }),
  Object.freeze({ id: "trapezoid", label: "Trapezoide", row: "distal", pos: [0.88, 1.22, -0.02], radii: [0.42, 0.38, 0.38] }),
  Object.freeze({ id: "capitate", label: "Grande", row: "distal", pos: [0.00, 1.28, -0.04], radii: [0.50, 0.56, 0.44] }),
  Object.freeze({ id: "hamate", label: "Ganchoso", row: "distal", pos: [-1.02, 1.18, 0.08], radii: [0.62, 0.48, 0.44] }),
]);

/** Devuelve `SEGMENT_LENGTHS_CM` ajustado al perfil de operador (`"promedio"` por defecto). */
export function getSegmentLengths(profileId = "promedio") {
  const profile = OPERATOR_BONE_PROFILES[profileId] || OPERATOR_BONE_PROFILES.promedio;
  if (profile.id === "promedio") return SEGMENT_LENGTHS_CM;
  return {
    ...SEGMENT_LENGTHS_CM,
    humerus: profile.humerus,
    ulna: profile.ulna,
    radius: profile.radius,
  };
}

/**
 * Límites fisiológicos (ROM Kapandji) + zonas ergonómicas seguras WRMSD para ecografistas.
 * - min / max: límites anatómicos reales de la articulación.
 * - safeMin / safeMax: zona verde segura ergonómicamente.
 * - cautionMin / cautionMax: zona amarilla de precaución; fuera de ella = rojo WRMSD.
 */
export const JOINT_ROM_SPECS = Object.freeze({
  shoulderFlexExt: {
    label: "Hombro Flex/Ext",
    min: -45,
    max: 165,
    safeMin: -10,
    safeMax: 35,
    cautionMin: -20,
    cautionMax: 55,
    riskNote: "Flexión sostenida de hombro > 45° sobrecarga deltoides y manguito rotador",
  },
  shoulderAbdAdd: {
    label: "Hombro Abducción",
    min: -10,
    max: 150, // Gill et al. 2020 (PMID 33046038): media activa adulta ~147.7°–151.5°
    safeMin: 0,
    safeMax: 30, // Coffin 2012 (PMID 22523026): ≤30° reduce carga muscular en ecografistas
    cautionMin: -5,
    cautionMax: 45,
    riskNote: "Abducción de hombro > 30° es el principal factor WRMSD en ecografistas",
  },
  shoulderRot: {
    label: "Hombro Rotación Int/Ext",
    min: -80,
    max: 60, // Gill et al. 2020 (PMID 33046038): rotación externa media activa ~55.0°–60.9°
    safeMin: -35,
    safeMax: 35,
    cautionMin: -55,
    cautionMax: 55,
    riskNote: "Rotación extrema sostenida irrita el tendón del supraespinoso",
  },
  elbowFlex: {
    label: "Codo Flexión",
    min: 0,
    max: 145,
    safeMin: 65,
    safeMax: 115,
    cautionMin: 40,
    cautionMax: 130,
    riskNote: "Mantener el codo cerca de 90° minimiza tensión en bíceps y epicóndilo",
  },
  forearmPronoSup: {
    label: "Prono-Supinación (Radio/Cúbito)",
    min: -85, // -85° pronación máxima (palma abajo)
    max: 85,  // +85° supinación máxima (palma arriba)
    safeMin: -55,
    safeMax: 45,
    cautionMin: -72,
    cautionMax: 65,
    riskNote: "Pronación máxima > 70° sostenida favorece epicondilitis lateral y fatiga pronadora",
  },
  wristFlexExt: {
    label: "Muñeca Flex/Ext",
    min: -70, // extensión (dorsiflexión)
    max: 80,  // flexión (palmarflexión)
    // Keir et al. 2007 (PMID 17315846): percentil 25 de protección frente a presión carpiana
    // safe = umbral 25 mmHg (-26.6° ext / +37.7° flex); caution = umbral 30 mmHg (-32.7° ext / +48.6° flex)
    safeMin: -26.6,
    safeMax: 37.7,
    cautionMin: -32.7,
    cautionMax: 48.6,
    riskNote: "Exceder 26.6° ext / 37.7° flex (25 mmHg) o 32.7° / 48.6° (30 mmHg) eleva presión del túnel carpiano",
  },
  wristRadUln: {
    label: "Muñeca Desv. Radial/Cubital",
    min: -20, // desviación radial (hacia pulgar)
    max: 40,  // desviación cubital (hacia meñique)
    // Keir et al. 2007 (PMID 17315846): percentil 25 de protección frente a presión carpiana
    // safe = umbral 25 mmHg (-17.8° rad / +12.1° cub); caution = umbral 30 mmHg (-21.8° rad / +14.5° cub)
    safeMin: -17.8,
    safeMax: 12.1,
    cautionMin: -21.8,
    cautionMax: 14.5,
    riskNote: "Desviación cubital > 12.1° (25 mmHg) / > 14.5° (30 mmHg) eleva presión del túnel carpiano",
  },
  palmarArch: {
    label: "Arco Palmar (CMC 4º-5º)",
    min: 0,
    max: 25,
    safeMin: 0,
    safeMax: 22,
    cautionMin: 0,
    cautionMax: 25,
    riskNote: "Ahuecamiento palmar fisiológico para abrazar el cabezal",
  },
  thumbCmcFlex: { label: "Pulgar CMC Flex/Ext", min: -15, max: 50 },
  thumbCmcAbd: { label: "Pulgar CMC Abducción", min: 0, max: 60 },
  thumbMcpFlex: { label: "Pulgar MCP Flexión", min: -5, max: 55 },
  thumbIpFlex: { label: "Pulgar IP Flexión", min: -10, max: 80 },
  fingerMcpFlex: { label: "MCP Flexión", min: -22, max: 95 }, // min: B K MI et al. 2024 (PMID 39345665) ext. activa media 22.3°–25.7°
  fingerMcpAbd: { label: "MCP Abducción/Aducción", min: -18, max: 18 },
  fingerPipFlex: { label: "PIP Flexión", min: 0, max: 105 },
  fingerDipFlex: { label: "DIP Flexión", min: 0, max: 80 },
});

/** Crea un estado articular completo en postura neutra anatómica (mano abierta relajada). */
export function createNeutralHandJoints(overrides = {}) {
  const base = {
    handedness: overrides.handedness || "right", // right | left
    sorlCoupling: overrides.sorlCoupling ?? true, // Acoplamiento tendinoso natural DIP = 0.76 * PIP (Hahn 1995, PMID 8543884)
    cmcAutoOpposition: overrides.cmcAutoOpposition ?? true, // Rotación axial conjunta automática del pulgar

    // Cadena proximal (brazo -> codo -> antebrazo -> muñeca)
    shoulderFlexExt: 15,
    shoulderAbdAdd: 12,
    shoulderRot: 0,
    elbowFlex: 90,
    forearmPronoSup: 0, // 0° = neutro (pulgar arriba), -85° = pronación, +85° = supinación
    wristFlexExt: 0,
    wristRadUln: 0,
    palmarArch: 6,

    // 5 dedos individuales
    thumb: { cmcFlex: 12, cmcAbd: 24, cmcPron: 18, mcpFlex: 10, ipFlex: 8 },
    index: { mcpFlex: 12, mcpAbd: 4, pipFlex: 14, dipFlex: 9 },
    middle: { mcpFlex: 14, mcpAbd: 0, pipFlex: 16, dipFlex: 11 },
    ring: { mcpFlex: 16, mcpAbd: -3, pipFlex: 18, dipFlex: 12 },
    pinky: { mcpFlex: 18, mcpAbd: -6, pipFlex: 20, dipFlex: 13 },
  };
  return { ...base, ...overrides };
}

/** Presets biomecánicos puros y de agarre clínico para probar y comparar en el laboratorio. */
export const HAND_PRESETS = Object.freeze({
  neutral: {
    id: "neutral",
    label: "Postura Neutra Anatómica",
    desc: "Muñeca alineada (0°), antebrazo neutro (0°), dedos en cascada fisiológica de reposo.",
    joints: createNeutralHandJoints(),
  },
  pronation_check: {
    id: "pronation_check",
    label: "Pronación (-75° · Cruce Radio/Cúbito)",
    desc: "Demuestra cómo el radio cruza helicoidalmente sobre el cúbito fijo al girar el transductor.",
    joints: createNeutralHandJoints({
      forearmPronoSup: -75,
      wristFlexExt: -5,
      index: { mcpFlex: 22, mcpAbd: 3, pipFlex: 26, dipFlex: 17 },
      middle: { mcpFlex: 24, mcpAbd: 0, pipFlex: 28, dipFlex: 19 },
    }),
  },
  kapandji_opposition: {
    id: "kapandji_opposition",
    label: "Oposición Pulgar (Kapandji 6)",
    desc: "Silla de montar CMC en abducción + flexión + pronación axial automática enfrentando la yema al meñique.",
    joints: createNeutralHandJoints({
      palmarArch: 18,
      thumb: { cmcFlex: 42, cmcAbd: 48, cmcPron: 44, mcpFlex: 28, ipFlex: 22 },
      pinky: { mcpFlex: 42, mcpAbd: 4, pipFlex: 48, dipFlex: 32 },
    }),
  },
  grip_palmar: {
    id: "grip_palmar",
    label: "Agarre Palmar Modificado (Ergonómico)",
    desc: "Recomendado SDMS/SoR: cabezal anidado en palma, muñeca neutra, mínima carga en túnel carpiano.",
    joints: createNeutralHandJoints({
      forearmPronoSup: -22,
      wristFlexExt: -4,
      wristRadUln: 5,
      palmarArch: 16,
      thumb: { cmcFlex: 28, cmcAbd: 38, cmcPron: 32, mcpFlex: 22, ipFlex: 18 },
      index: { mcpFlex: 38, mcpAbd: 6, pipFlex: 46, dipFlex: 31 },
      middle: { mcpFlex: 42, mcpAbd: 1, pipFlex: 52, dipFlex: 35 },
      ring: { mcpFlex: 46, mcpAbd: -2, pipFlex: 54, dipFlex: 36 },
      pinky: { mcpFlex: 48, mcpAbd: -5, pipFlex: 50, dipFlex: 34 },
    }),
  },
  grip_pencil: {
    id: "grip_pencil",
    label: "Agarre Lápiz Bajo (Anclaje Meñique)",
    desc: "Pulgar + Índice + Medio sujetan cuello bajo; Anular + Meñique descansan sobre la piel como pivote estabilizador.",
    joints: createNeutralHandJoints({
      forearmPronoSup: -42,
      wristFlexExt: -8,
      wristRadUln: 14,
      palmarArch: 14,
      thumb: { cmcFlex: 34, cmcAbd: 42, cmcPron: 36, mcpFlex: 26, ipFlex: 22 },
      index: { mcpFlex: 46, mcpAbd: 8, pipFlex: 56, dipFlex: 38 },
      middle: { mcpFlex: 48, mcpAbd: 2, pipFlex: 54, dipFlex: 36 },
      ring: { mcpFlex: 28, mcpAbd: -6, pipFlex: 34, dipFlex: 22 },
      pinky: { mcpFlex: 18, mcpAbd: -12, pipFlex: 22, dipFlex: 14 },
    }),
  },
  grip_pinch_risk: {
    id: "grip_pinch_risk",
    label: "Pinza Alta + Desv. Cubital (Riesgo WRMSD)",
    desc: "Ejemplo didáctico de mala postura: desviación cubital > 25° + pronación extrema + pinza tenar.",
    joints: createNeutralHandJoints({
      shoulderAbdAdd: 42,
      forearmPronoSup: -78,
      wristFlexExt: -26,
      wristRadUln: 32,
      palmarArch: 8,
      thumb: { cmcFlex: 44, cmcAbd: 22, cmcPron: 28, mcpFlex: 42, ipFlex: 48 },
      index: { mcpFlex: 58, mcpAbd: 10, pipFlex: 72, dipFlex: 48 },
      middle: { mcpFlex: 54, mcpAbd: 2, pipFlex: 66, dipFlex: 44 },
      ring: { mcpFlex: 62, mcpAbd: -4, pipFlex: 74, dipFlex: 50 },
      pinky: { mcpFlex: 66, mcpAbd: -8, pipFlex: 76, dipFlex: 51 },
    }),
  },
});

export const GRIP_PROFILES = Object.freeze({
  palmar: {
    id: "palmar",
    label: "Palmar Modificado (Recomendado)",
    wristBiasRadUln: 4,
    wristBiasFlexExt: -3,
    pronoBias: -22,
    usesPinkyAnchor: false,
    pinchStressBase: 12,
    palmOffsetLocal: [-2.8, -1.2, -3.6], // relativo al transductor (x=markDir, y=planeNormal, z=beamDir)
  },
  pencil: {
    id: "pencil",
    label: "Lápiz Bajo + Anclaje Meñique",
    wristBiasRadUln: 12,
    wristBiasFlexExt: -8,
    pronoBias: -42,
    usesPinkyAnchor: true,
    pinchStressBase: 28,
    palmOffsetLocal: [-3.5, -1.8, -2.9],
  },
  pinch: {
    id: "pinch",
    label: "Pinza Alta (Estrés Tenar / WRMSD)",
    wristBiasRadUln: 22,
    wristBiasFlexExt: -18,
    pronoBias: -64,
    usesPinkyAnchor: false,
    pinchStressBase: 58,
    palmOffsetLocal: [-3.9, -2.1, -4.4],
  },
});

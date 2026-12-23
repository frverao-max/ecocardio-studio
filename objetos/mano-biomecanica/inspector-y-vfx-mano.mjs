/**
 * Inspector Anatómico Emergente y Motor de Efectos Visuales de Selección (`M-PRO-34` / `M-PRO-35`).
 * (`objetos/mano-biomecanica/inspector-y-vfx-mano.mjs`).
 *
 * Módulo puro: CERO dependencias de DOM o WebGL.
 * Provee:
 *   1. `VFX_HIGHLIGHT_STYLES`: 4 perfiles de realce visual al tocar/clic (Ragnarök, Persona, Cyber-HIT, Clínico).
 *   2. `resolveAnatomyInspectorCard(pickId, fallbackLabel)`: ficha anatómica completa (título,
 *      categoría, lámina Netter, función biomecánica y relevancia clínica).
 *   3. `applySelectionVfxToDrawItems(items, selectedId, styleId, timeSec, opts)`: aplica el realce
 *      en tiempo real sobre los `drawItems` del motor WebGL2 (sin mutar mallas originales).
 */

export const DEFAULT_VFX_STYLE_ID = "ragnarok";

export const VFX_HIGHLIGHT_STYLES = Object.freeze({
  ragnarok: Object.freeze({
    id: "ragnarok",
    label: "Ragnarök (Rúnico)",
    shortLabel: "Ragnarök",
    accentHex: "#f5b841",
    secondaryHex: "#49d2ff",
    outlineRgb: [0.98, 0.76, 0.28],
    glowTint: [1.0, 0.80, 0.34],
    baseEmissive: 0.34,
    pulseAmp: 0.16,
    pulseHz: 1.6,
    highlightBoost: 0.72,
    outlineScale: 2.25,
    dimOthersOpacity: 0.88,
    cardClass: "vfx-ragnarok",
  }),
  persona: Object.freeze({
    id: "persona",
    label: "Persona (Tinta Pop)",
    shortLabel: "Persona",
    accentHex: "#ff2a3c",
    secondaryHex: "#ffffff",
    outlineRgb: [1.0, 0.14, 0.22],
    glowTint: [1.0, 0.24, 0.32],
    baseEmissive: 0.38,
    pulseAmp: 0.22,
    pulseHz: 2.6,
    highlightBoost: 0.82,
    outlineScale: 2.6,
    dimOthersOpacity: 0.84,
    cardClass: "vfx-persona",
  }),
  cyber_hit: Object.freeze({
    id: "cyber_hit",
    label: "HIT (Cyber-Táctico)",
    shortLabel: "Cyber-HIT",
    accentHex: "#24f0ff",
    secondaryHex: "#8d5cff",
    outlineRgb: [0.14, 0.94, 1.0],
    glowTint: [0.22, 0.96, 1.0],
    baseEmissive: 0.40,
    pulseAmp: 0.20,
    pulseHz: 2.2,
    highlightBoost: 0.85,
    outlineScale: 2.35,
    dimOthersOpacity: 0.78,
    cardClass: "vfx-cyber",
  }),
  clinico: Object.freeze({
    id: "clinico",
    label: "Clínico Sutil",
    shortLabel: "Clínico",
    accentHex: "#38c6a6",
    secondaryHex: "#e6f4f1",
    outlineRgb: [0.22, 0.78, 0.65],
    glowTint: [0.35, 0.88, 0.76],
    baseEmissive: 0.20,
    pulseAmp: 0.08,
    pulseHz: 1.1,
    highlightBoost: 0.45,
    outlineScale: 1.6,
    dimOthersOpacity: 0.95,
    cardClass: "vfx-clinico",
  }),
});

/** Diccionario anatómico detallado por `pickId` o prefijo. */
const ANATOMY_CARDS_EXACT = Object.freeze({
  hand_artery_radial: {
    title: "Arteria radial y rama principal del pulgar",
    category: "Vascular · Arterial",
    netterPlate: "Netter Lám. 449, 450, 454",
    biomechanics: "Recorre el canal del pulso radial, cruza la tabaquera anatómica y forma el arco palmar profundo.",
    clinicalNote: "Referencia primaria para palpación de pulso, punción arterial y prueba de Allen.",
  },
  hand_artery_ulnar: {
    title: "Arteria cubital (canal de Guyon)",
    category: "Vascular · Arterial",
    netterPlate: "Netter Lám. 449, 450",
    biomechanics: "Ingresa a la mano por el canal de Guyon junto al pisiforme y origina el arco palmar superficial.",
    clinicalNote: "Aporte dominante de la irrigación palmar superficial; evaluar permeabilidad con Doppler.",
  },
  hand_artery_palmar_arch_superficial: {
    title: "Arco palmar arterial superficial",
    category: "Vascular · Arterial",
    netterPlate: "Netter Lám. 449",
    biomechanics: "Anastomosis sobre los tendones flexores que origina las arterias digitales palmares comunes.",
    clinicalNote: "Asegura flujo colateral a los dedos durante la compresión palmar al sujetar instrumentos.",
  },
  hand_artery_palmar_arch_deep: {
    title: "Arco palmar arterial profundo",
    category: "Vascular · Arterial",
    netterPlate: "Netter Lám. 450",
    biomechanics: "Anastomosis profunda sobre las bases metacarpianas alimentada principalmente por la arteria radial.",
    clinicalNote: "Irriga musculatura intrínseca y mantiene perfusión distal si el arco superficial se comprime.",
  },
  hand_artery_digital_palmar: {
    title: "Arterias digitales palmares comunes y propias",
    category: "Vascular · Arterial",
    netterPlate: "Netter Lám. 449, 450",
    biomechanics: "Acompañan ambos bordes palmares de cada dedo flexionando en continuidad con MCP, PIP y DIP.",
    clinicalNote: "Riesgo de isquemia digital en compresión sostenida por pinza alta o lesiones punzantes.",
  },
  hand_vein_dorsal_arch: {
    title: "Arco y red venosa dorsal de la mano",
    category: "Vascular · Venoso",
    netterPlate: "Netter Lám. 453, 455",
    biomechanics: "Drena la sangre venosa de dedos y dorso palmar hacia las venas cefálica y basílica.",
    clinicalNote: "Zona clásica de acceso venoso periférico; las venas dorsales se tensan al flexionar los nudillos.",
  },
  hand_vein_cephalic: {
    title: "Vena cefálica (segmento distal radial)",
    category: "Vascular · Venoso",
    netterPlate: "Netter Lám. 453, 455",
    biomechanics: "Nace en el borde radial del arco venoso dorsal y asciende por la cara lateral del antebrazo.",
    clinicalNote: "Referencia superficial clave en ecografía vascular de miembro superior.",
  },
  hand_vein_basilic: {
    title: "Vena basílica (segmento distal cubital)",
    category: "Vascular · Venoso",
    netterPlate: "Netter Lám. 453, 455",
    biomechanics: "Nace en el borde cubital del arco venoso dorsal y asciende medialmente hacia el codo.",
    clinicalNote: "Importante en drenaje medial del antebrazo y mapeo pre-cateterismo.",
  },
  hand_nerve_median: {
    title: "Nervio mediano (túnel carpiano)",
    category: "Sistema Nervioso",
    netterPlate: "Netter Lám. 449, 450",
    biomechanics: "Atraviesa el túnel carpiano bajo el retináculo flexor; inerva la eminencia tenar y sensibilidad palmar D1–D3 y mitad radial D4.",
    clinicalNote: "Comprimido cuando la flexo-extensión o desviación cubital eleva la presión carpiana > 25–30 mmHg (Keir 2007).",
  },
  hand_nerve_ulnar: {
    title: "Nervio cubital (canal de Guyon)",
    category: "Sistema Nervioso",
    netterPlate: "Netter Lám. 449, 450",
    biomechanics: "Controla los músculos interóseos (abducción/aducción), aductor del pulgar, hipotenar y sensibilidad de D5 y mitad cubital D4.",
    clinicalNote: "Vulnerable al apoyo prolongado del borde hipotenar con alta presión.",
  },
  hand_nerve_radial_superficial: {
    title: "Nervio radial (ramo superficial dorsal)",
    category: "Sistema Nervioso",
    netterPlate: "Netter Lám. 454, 455",
    biomechanics: "Aporta inervación sensitiva cutánea al dorso radial de la mano, pulgar, índice y parte del dedo medio.",
    clinicalNote: "Discurre superficial junto a la estiloides radial y la tabaquera anatómica.",
  },
  netter_flexor_tendons: {
    title: "Tendones flexores (FDS / FDP / FPL)",
    category: "Tendones y Poleas",
    netterPlate: "Netter Lám. 446, 448",
    biomechanics: "FDS flexiona la articulación IF media (PIP); FDP flexiona la IF distal (DIP) y FPL flexiona la IF del pulgar.",
    clinicalNote: "Deslizan bajo las poleas A1–A4 manteniendo brazo de palanca sin efecto cuerda de arco.",
  },
  netter_flexor_pulleys: {
    title: "Poleas anulares fibrosas (A1–A4)",
    category: "Tendones y Poleas",
    netterPlate: "Netter Lám. 448",
    biomechanics: "Sujetan los tendones flexores pegados a las falanges durante la flexión profunda de PIP y DIP.",
    clinicalNote: "A2 y A4 son biomecánicamente críticas; A1 es el sitio típico de dedo en resorte.",
  },
  netter_extensor_tendons: {
    title: "Tendones extensores y capuchón dorsal",
    category: "Tendones y Poleas",
    netterPlate: "Netter Lám. 452, 457",
    biomechanics: "Extienden MCP y coordinan con lumbricales/interóseos la extensión fina de IF media (PIP) e IF distal (DIP).",
    clinicalNote: "Las bandas sagitales centran el tendón extensor sobre cada cabeza metacarpiana.",
  },
  netter_wrist_ligaments: {
    title: "Retináculos y ligamentos del carpo",
    category: "Ligamentos y Cápsula",
    netterPlate: "Netter Lám. 442, 443, 456",
    biomechanics: "Estabilizan las dos filas del carpo y forman el techo del túnel carpiano y los 6 compartimentos extensores.",
    clinicalNote: "El retináculo flexor protege y delimita el paso del nervio mediano y los 9 tendones flexores.",
  },
  netter_hand_ligaments: {
    title: "Placas palmares y ligamentos colaterales",
    category: "Ligamentos y Cápsula",
    netterPlate: "Netter Lám. 446",
    biomechanics: "Evitan la hiperextensión de MCP/PIP/DIP y dan estabilidad lateral en abducción y pinza.",
    clinicalNote: "Los colaterales MCP se tensan en flexión y se relajan en extensión (permitiendo abducción en abanico).",
  },
  hand_fco_skin: {
    title: "Epidermis y relieve cutáneo (Malla FCO LAB)",
    category: "Piel · Capa 6c",
    netterPlate: "Anatomía de superficie",
    biomechanics: "Envoltura cutánea deformada proceduralmente con preservación de volumen dorsal en PIP/DIP y pulpejos elásticos.",
    clinicalNote: "Reduce su opacidad en modo Híbrido para inspeccionar estructuras internas.",
  },
  hand_fco_nails: {
    title: "Láminas ungueales (D1–D5)",
    category: "Piel · Anexos",
    netterPlate: "Netter Lám. 444, 448",
    biomechanics: "Refuerzan rígidamente el dorso de la falange distal mejorando la discriminación táctil del pulpejo.",
    clinicalNote: "Acompañan fielmente la flexión IF distal (DIP).",
  },
  hand_nail_1: {
    title: "Uña del pulgar · Lámina ungueal (Unguis pollicis, D1)",
    category: "Piel · Anexos",
    netterPlate: "Netter Lám. 444, 452",
    biomechanics: "Contrapresión dorsal rígida sobre la falange distal del pulgar clave para la pinza de precisión.",
    clinicalNote: "Evaluar llenado capilar subungueal y curvatura (acropaquia).",
  },
  hand_nail_2: {
    title: "Uña del índice · Lámina ungueal (Unguis indicis, D2)",
    category: "Piel · Anexos",
    netterPlate: "Netter Lám. 444, 452",
    biomechanics: "Estabiliza el pulpejo del índice durante la manipulación fina y agarre del transductor.",
    clinicalNote: "Lámina queratinizada curva apoyada sobre el lecho ungueal dorsal.",
  },
  hand_nail_3: {
    title: "Uña del dedo medio · Lámina ungueal (Unguis medii, D3)",
    category: "Piel · Anexos",
    netterPlate: "Netter Lám. 444, 452",
    biomechanics: "Protege la tuberosidad ungueal del 3.er dedo (eje longitudinal de la mano).",
    clinicalNote: "Acompaña la flexión DIP y el acople SORL 0.76·PIP.",
  },
  hand_nail_4: {
    title: "Uña del anular · Lámina ungueal (Unguis anularis, D4)",
    category: "Piel · Anexos",
    netterPlate: "Netter Lám. 444, 452",
    biomechanics: "Refuerza la cara dorsal de la falange distal del 4.º dedo.",
    clinicalNote: "Lámina ungueal procedural sincronizada con el calibre óseo.",
  },
  hand_nail_5: {
    title: "Uña del meñique · Lámina ungueal (Unguis digiti minimi, D5)",
    category: "Piel · Anexos",
    netterPlate: "Netter Lám. 444, 452",
    biomechanics: "Protege la falange distal del 5.º dedo durante el apoyo cutáneo estabilizador.",
    clinicalNote: "Menor ancho transversal adaptada al calibre de D5.",
  },
  forearm_skin_hypodermis: {
    title: "Tejido subcutáneo / Hipodermis del antebrazo (Tela subcutanea)",
    category: "Piel · Capa 6a",
    netterPlate: "Netter Lám. 432, 453",
    biomechanics: "Panículo adiposo y tejido conectivo laxo donde discurren venas superficiales (cefálica/basílica) y nervios cutáneos.",
    clinicalNote: "Espesor controlado en vivo por el Motor Procedural (parámetro hipodermis).",
  },
  forearm_skin_dermis: {
    title: "Dermis del antebrazo (Corium / Dermis)",
    category: "Piel · Capa 6b",
    netterPlate: "Histología cutánea",
    biomechanics: "Capa fibrosa rica en colágeno y elastina que resiste el cizallamiento durante la prono-supinación.",
    clinicalNote: "Alberga el plexo vascular dérmico y receptores táctiles.",
  },
  hand_organic_forearm: {
    title: "Epidermis · Piel del antebrazo (Cutis antebrachii)",
    category: "Piel · Capa 6c",
    netterPlate: "Anatomía de superficie · Netter Lám. 432",
    biomechanics: "Barrera cutánea externa continua con el puño carpiano de la mano FCO LAB.",
    clinicalNote: "En modo Híbrido permite inspeccionar músculos, vasos y nervios subyacentes.",
  },
  netter_antebrachial_fascia: {
    title: "Fascia antebraquial profunda (Fascia antebrachii)",
    category: "Fascia y Aponeurosis",
    netterPlate: "Netter Lám. 432, 437",
    biomechanics: "Vaina fibrosa densa que envuelve los compartimentos flexor y extensor y se continúa distalmente con los retináculos.",
    clinicalNote: "Su rigidez limita la expansión compartimental (relevante en síndrome compartimental).",
  },
  netter_dorsal_hand_fascia: {
    title: "Fascia dorsal de la mano (Fascia dorsalis manus)",
    category: "Fascia y Aponeurosis",
    netterPlate: "Netter Lám. 452, 455",
    biomechanics: "Lámina fibrosa delgada que recubre los tendones extensores y los espacios intermetacarpianos dorsales.",
    clinicalNote: "Separa el plano venoso subcutáneo dorsal del plano tendinoso extensor.",
  },
  bone_carpal_scaphoid: {
    title: "Hueso escafoides (Os scaphoideum)",
    category: "Esqueleto · Carpo (fila proximal)",
    netterPlate: "Netter Lám. 440, 441",
    biomechanics: "Puente mecánico entre fila proximal y distal; articula con la fosa escafoidea del radio.",
    clinicalNote: "Hueso carpiano más frecuentemente fracturado; irrigación retrógrada vulnerable a necrosis.",
  },
  bone_carpal_lunate: {
    title: "Hueso semilunar (Os lunatum)",
    category: "Esqueleto · Carpo (fila proximal)",
    netterPlate: "Netter Lám. 440, 441",
    biomechanics: "Clave central de la fila proximal; articula con la fosa semilunar del radio y el hueso grande.",
    clinicalNote: "Sitio de luxación perilunar y enfermedad de Kienböck.",
  },
  bone_carpal_triquetrum: {
    title: "Hueso piramidal (Os triquetrum)",
    category: "Esqueleto · Carpo (fila proximal)",
    netterPlate: "Netter Lám. 440, 441",
    biomechanics: "Recibe carga cubital a través del TFCC y articula palmarmente con el pisiforme.",
    clinicalNote: "Estabiliza la columna cubital durante la desviación ulnar.",
  },
  bone_carpal_pisiform: {
    title: "Hueso pisiforme (Os pisiforme)",
    category: "Esqueleto · Carpo (sesamoideo)",
    netterPlate: "Netter Lám. 440, 441",
    biomechanics: "Hueso sesamoideo dentro del tendón del FCU; forma el borde cubital del canal de Guyon.",
    clinicalNote: "Referencia palpable para localizar el nervio y arteria cubitales.",
  },
  bone_carpal_trapezium: {
    title: "Hueso trapecio (Os trapezium)",
    category: "Esqueleto · Carpo (fila distal)",
    netterPlate: "Netter Lám. 440, 441",
    biomechanics: "Superficie articular en silla de montar (CMC D1) que permite abducción, flexión y oposición del pulgar.",
    clinicalNote: "Sitio clásico de rizartrosis (artrosis trapeciometacarpiana).",
  },
  bone_carpal_trapezoid: {
    title: "Hueso trapezoide (Os trapezoideum)",
    category: "Esqueleto · Carpo (fila distal)",
    netterPlate: "Netter Lám. 440, 441",
    biomechanics: "Cuña rígida que encaja la base del 2.º metacarpiano dando estabilidad axial al índice.",
    clinicalNote: "Articulación CMC 2 prácticamente inmóvil (pilar central fijo junto al 3.er MC).",
  },
  bone_carpal_capitate: {
    title: "Hueso grande (Os capitatum)",
    category: "Esqueleto · Carpo (fila distal)",
    netterPlate: "Netter Lám. 440, 441",
    biomechanics: "Hueso más grande del carpo; eje central de rotación de la muñeca alineado con el 3.er metacarpiano.",
    clinicalNote: "Centro geométrico del túnel carpiano y eje de flexo-extensión.",
  },
  bone_carpal_hamate: {
    title: "Hueso ganchoso (Os hamatum)",
    category: "Esqueleto · Carpo (fila distal)",
    netterPlate: "Netter Lám. 440, 441",
    biomechanics: "Soporta el 4.º y 5.º metacarpiano (arco palmar móvil); su gancho delimita el túnel carpiano y canal de Guyon.",
    clinicalNote: "El gancho del ganchoso es vulnerable en compresión hipotenar sostenida.",
  },
  bone_sesamoid_thumb_radial: {
    title: "Hueso sesamoideo radial del pulgar (Os sesamoideum radiale)",
    category: "Esqueleto · Sesamoideos",
    netterPlate: "Netter Lám. 444, 445",
    biomechanics: "Incluido en la placa palmar MCP D1 y tendón del flexor corto del pulgar; aumenta el brazo de palanca.",
    clinicalNote: "Protege al tendón flexor largo del pulgar (FPL) en el surco intersesamoideo.",
  },
  bone_sesamoid_thumb_ulnar: {
    title: "Hueso sesamoideo cubital del pulgar (Os sesamoideum ulnare)",
    category: "Esqueleto · Sesamoideos",
    netterPlate: "Netter Lám. 444, 445",
    biomechanics: "Incluido en la inserción del aductor del pulgar sobre la placa palmar MCP D1.",
    clinicalNote: "Estabiliza la pinza lateral y protege el canal del FPL.",
  },
  hand_bone_radius: {
    title: "Radio (Radius)",
    category: "Esqueleto · Antebrazo",
    netterPlate: "Netter Lám. 427, 440",
    biomechanics: "Rota helicoidalmente sobre el cúbito fijo en prono-supinación (±85°); soporta ~80% de la carga axial carpiana.",
    clinicalNote: "Inclinación radial 22.8°, tilt volar 13.5° (Chaitantipongse 2026, PMID 41508619).",
  },
  hand_bone_ulna: {
    title: "Cúbito (Ulna)",
    category: "Esqueleto · Antebrazo",
    netterPlate: "Netter Lám. 427, 440",
    biomechanics: "Eje medial estacionario del antebrazo; su cabeza distal articula con la escotadura sigmoidea radial (DRUJ) y el TFCC.",
    clinicalNote: "Varianza cubital calibrada en -0.2 mm (PMID 41508619).",
  },
  // M-PRO-38: 16 músculos diferenciados del antebrazo (Netter Lám. 432–438)
  muscle_pronator_teres: {
    title: "Pronador redondo (M. pronator teres)",
    category: "Músculos · Antebrazo Anterior",
    netterPlate: "Netter Lám. 432, 434",
    biomechanics: "Prona el antebrazo rotando el radio sobre el cúbito y asiste la flexión de codo; inervado por el nervio mediano.",
    clinicalNote: "El nervio mediano pasa entre sus dos cabezas (sitio de síndrome del pronador).",
  },
  muscle_flexor_carpi_radialis: {
    title: "Flexor radial del carpo · FCR (M. flexor carpi radialis)",
    category: "Músculos · Antebrazo Anterior",
    netterPlate: "Netter Lám. 432, 434",
    biomechanics: "Flexiona y abduce radialmente la muñeca insertándose en la base del 2.º metacarpiano (n. mediano).",
    clinicalNote: "Su tendón es la referencia medial del canal del pulso de la arteria radial.",
  },
  muscle_palmaris_longus: {
    title: "Palmar largo · PL (M. palmaris longus)",
    category: "Músculos · Antebrazo Anterior",
    netterPlate: "Netter Lám. 432",
    biomechanics: "Tensa la aponeurosis palmar y asiste la flexión de muñeca cruzando superficialmente el retináculo flexor.",
    clinicalNote: "Ausente bilateral o unilateralmente en ~14% de la población; referencia superficial del nervio mediano.",
  },
  muscle_flexor_carpi_ulnaris: {
    title: "Flexor cubital del carpo · FCU (M. flexor carpi ulnaris)",
    category: "Músculos · Antebrazo Anterior",
    netterPlate: "Netter Lám. 432, 435",
    biomechanics: "Flexiona y realiza desviación cubital de muñeca insertándose en el pisiforme y gancho del ganchoso (n. cubital).",
    clinicalNote: "El nervio cubital discurre profundo a su tendón distal antes de entrar al canal de Guyon.",
  },
  muscle_flexor_digitorum_superficialis: {
    title: "Flexor superficial de los dedos · FDS (M. flexor digitorum superficialis)",
    category: "Músculos · Antebrazo Anterior",
    netterPlate: "Netter Lám. 433, 448",
    biomechanics: "Flexiona principalmente la articulación interfalángica proximal (PIP) de D2–D5 y asiste MCP/muñeca (n. mediano).",
    clinicalNote: "Sus 4 tendones cruzan el túnel carpiano y se bifurcan (quiasma de Camper) para dejar pasar al FDP.",
  },
  muscle_flexor_digitorum_profundus: {
    title: "Flexor profundo de los dedos · FDP (M. flexor digitorum profundus)",
    category: "Músculos · Antebrazo Anterior",
    netterPlate: "Netter Lám. 434, 448",
    biomechanics: "Único flexor activo de la articulación interfalángica distal (DIP) de D2–D5; doble inervación (mediano D2–D3, cubital D4–D5).",
    clinicalNote: "Su fuerza se transmite con acople tendinoso SORL 0.76·PIP (Hahn 1995).",
  },
  muscle_flexor_pollicis_longus: {
    title: "Flexor largo del pulgar · FPL (M. flexor pollicis longus)",
    category: "Músculos · Antebrazo Anterior",
    netterPlate: "Netter Lám. 434, 449",
    biomechanics: "Flexiona la falange distal del pulgar (articulación IP) pasando por el lado radial del túnel carpiano.",
    clinicalNote: "Inervado por el nervio interóseo anterior (ramo del mediano); clave en el agarre de pinza.",
  },
  muscle_pronator_quadratus: {
    title: "Pronador cuadrado (M. pronator quadratus)",
    category: "Músculos · Antebrazo Anterior (Profundo)",
    netterPlate: "Netter Lám. 434, 435",
    biomechanics: "Iniciador primario de la pronación del antebrazo y estabilizador dinámico de la articulación radiocubital distal (DRUJ).",
    clinicalNote: "Plano muscular más profundo de la muñeca distal; inervado por el nervio interóseo anterior.",
  },
  muscle_brachioradialis: {
    title: "Braquiorradial (M. brachioradialis)",
    category: "Músculos · Antebrazo Lateral",
    netterPlate: "Netter Lám. 432, 436",
    biomechanics: "Potente flexor del codo en posición neutra (pulgar arriba) insertado en la estiloides radial (n. radial).",
    clinicalNote: "Techo muscular lateral de la fosa cubital; protege al ramo superficial del nervio radial.",
  },
  muscle_extensor_carpi_radialis_longus: {
    title: "Extensor radial largo del carpo · ECRL (M. extensor carpi radialis longus)",
    category: "Músculos · Antebrazo Posterior",
    netterPlate: "Netter Lám. 436, 437",
    biomechanics: "Extiende y abduce radialmente la muñeca insertándose en la base dorsal del 2.º metacarpiano (n. radial).",
    clinicalNote: "Sinergista esencial al cerrar el puño (estabiliza la muñeca en ligera extensión).",
  },
  muscle_extensor_carpi_radialis_brevis: {
    title: "Extensor radial corto del carpo · ECRB (M. extensor carpi radialis brevis)",
    category: "Músculos · Antebrazo Posterior",
    netterPlate: "Netter Lám. 436, 437",
    biomechanics: "Extensor central de muñeca insertado en la base dorsal del 3.er metacarpiano (n. radial profundo).",
    clinicalNote: "Principal tendón implicado en la epicondilitis lateral (codo de tenista) por sobrecarga repetitiva.",
  },
  muscle_extensor_digitorum: {
    title: "Extensor de los dedos · EDC (M. extensor digitorum)",
    category: "Músculos · Antebrazo Posterior",
    netterPlate: "Netter Lám. 436, 452",
    biomechanics: "Extiende las articulaciones MCP de D2–D5 y asiste la extensión IF a través del capuchón extensor (n. interóseo posterior).",
    clinicalNote: "Sus tendones se unen por conexiones intertendinosas en el dorso de la mano.",
  },
  muscle_extensor_digiti_minimi: {
    title: "Extensor del meñique · EDM (M. extensor digiti minimi)",
    category: "Músculos · Antebrazo Posterior",
    netterPlate: "Netter Lám. 436, 452",
    biomechanics: "Permite la extensión independiente del 5.º dedo cruzando el 5.º compartimento extensor.",
    clinicalNote: "Inervado por el nervio interóseo posterior (ramo profundo del radial).",
  },
  muscle_extensor_carpi_ulnaris: {
    title: "Extensor cubital del carpo · ECU (M. extensor carpi ulnaris)",
    category: "Músculos · Antebrazo Posterior",
    netterPlate: "Netter Lám. 436, 437",
    biomechanics: "Extiende y desvía cubitalmente la muñeca insertándose en la base del 5.º metacarpiano (6.º compartimento).",
    clinicalNote: "Estabilizador dinámico cubital; su subvainas estabiliza la cabeza cubital en supinación.",
  },
  muscle_supinator: {
    title: "Músculo supinador (M. supinator)",
    category: "Músculos · Antebrazo Posterior (Profundo)",
    netterPlate: "Netter Lám. 437, 438",
    biomechanics: "Rodea el tercio proximal del radio ejecutando la supinación pura a baja carga sin flexionar el codo.",
    clinicalNote: "El nervio interóseo posterior atraviesa su arcada fibrosa (arcada de Frohse).",
  },
  muscle_apl_epb_epl: {
    title: "Abductor largo y extensores del pulgar (APL / EPB / EPL)",
    category: "Músculos · Antebrazo Posterior (Profundo)",
    netterPlate: "Netter Lám. 437, 452",
    biomechanics: "Abducen y extienden CMC, MCP e IP del pulgar delimitando la tabaquera anatómica (1.er y 3.er compartimentos).",
    clinicalNote: "APL y EPB en el 1.er compartimento dorsal son el sitio de la tenosinovitis de De Quervain.",
  },
  // M-PRO-39: Red vascular y nerviosa completa del antebrazo (Netter Lám. 434–437, 453–463)
  forearm_artery_brachial_bifurcation: {
    title: "Arteria braquial distal y bifurcación (A. brachialis)",
    category: "Vascular · Arterial Antebrazo",
    netterPlate: "Netter Lám. 434, 435",
    biomechanics: "Se divide en la fosa cubital (cuello del radio) en las arterias radial y cubital que irrigan todo el antebrazo y la mano.",
    clinicalNote: "Referencia ecográfica Doppler principal en la fosa cubital medial al tendón del bíceps.",
  },
  forearm_artery_interosseous_anterior: {
    title: "Arteria interósea anterior (A. interossea anterior)",
    category: "Vascular · Arterial Antebrazo",
    netterPlate: "Netter Lám. 434, 435",
    biomechanics: "Desciende sobre la cara anterior de la membrana interósea nutriendo FDP, FPL, pronador cuadrado y ambos huesos.",
    clinicalNote: "Acompaña estrechamente al nervio interóseo anterior en el plano profundo.",
  },
  forearm_artery_interosseous_posterior: {
    title: "Arteria interósea posterior (A. interossea posterior)",
    category: "Vascular · Arterial Antebrazo",
    netterPlate: "Netter Lám. 437",
    biomechanics: "Cruza sobre la membrana interósea hacia el dorso irrigando los músculos extensores y el arco dorsal del carpo.",
    clinicalNote: "Base vascular del colgajo interóseo posterior en cirugía reconstructiva de mano.",
  },
  hand_artery_dorsal_carpal_arch: {
    title: "Arco arterial dorsal del carpo (Arcus carpalis dorsalis)",
    category: "Vascular · Arterial Mano",
    netterPlate: "Netter Lám. 454, 455",
    biomechanics: "Anastomosis dorsal entre ramas carpianas radial, cubital e interósea anterior que origina las arterias metacarpianas dorsales.",
    clinicalNote: "Irriga el dorso del carpo y contribuye a la vascularización del escafoides y semilunar.",
  },
  forearm_vein_median_antebrachial: {
    title: "Vena mediana antebraquial (V. mediana antebrachii)",
    category: "Vascular · Venoso Antebrazo",
    netterPlate: "Netter Lám. 453, 455",
    biomechanics: "Drena el plexo venoso palmar superficial ascendiendo por el tejido subcutáneo volar hacia la fosa cubital.",
    clinicalNote: "Visible en ecografía superficial con mínima compresión del transductor.",
  },
  forearm_vein_median_cubital: {
    title: "Vena mediana cubital (V. mediana cubiti)",
    category: "Vascular · Venoso Antebrazo",
    netterPlate: "Netter Lám. 453",
    biomechanics: "Puente venoso oblicuo en la fosa cubital que comunica la vena cefálica con la basílica superficial a la aponeurosis bicipital.",
    clinicalNote: "Sitio de elección para venopunción; separada de la arteria braquial por la aponeurosis bicipital.",
  },
  forearm_nerve_anterior_interosseous: {
    title: "Nervio interóseo anterior (N. interosseus antebrachii anterior)",
    category: "Sistema Nervioso · Antebrazo",
    netterPlate: "Netter Lám. 434, 461",
    biomechanics: "Ramo motor puro del nervio mediano que inerva FPL, mitad radial del FDP y pronador cuadrado.",
    clinicalNote: "Su neuropatía (síndrome de Kiloh-Nevin) impide formar el signo del 'OK' con pulgar e índice.",
  },
  forearm_nerve_posterior_interosseous: {
    title: "Nervio interóseo posterior · ramo profundo radial (N. interosseus posterior)",
    category: "Sistema Nervioso · Antebrazo",
    netterPlate: "Netter Lám. 437, 463",
    biomechanics: "Atraviesa el músculo supinador e inerva todos los músculos extensores de los dedos, pulgar y ECU.",
    clinicalNote: "Atrapamiento en la arcada de Frohse causa debilidad extensora sin pérdida sensitiva cutánea.",
  },
  forearm_nerve_lateral_cutaneous: {
    title: "Nervio cutáneo antebraquial lateral (N. cutaneus antebrachii lateralis)",
    category: "Sistema Nervioso · Antebrazo",
    netterPlate: "Netter Lám. 453, 461",
    biomechanics: "Ramo sensitivo terminal del nervio musculocutáneo que inerva la piel anterolateral del antebrazo.",
    clinicalNote: "Discurre junto a la vena cefálica en el plano subcutáneo radial.",
  },
  // M-PRO-40: Ligamentos de codo, antebrazo y retináculos separados (Netter Lám. 425–427, 442, 456)
  netter_forearm_ligaments: {
    title: "Membrana interósea del antebrazo (Membrana interossea antebrachii)",
    category: "Ligamentos · Antebrazo",
    netterPlate: "Netter Lám. 427",
    biomechanics: "Lámina fibrosa oblicua que transfiere cargas axiales del radio al cúbito y divide compartimentos flexor y extensor.",
    clinicalNote: "Su banda central mantiene la estabilidad longitudinal radiocubital (lesión de Essex-Lopresti).",
  },
  ligament_annular_radius: {
    title: "Ligamento anular del radio (Lig. anulare radii)",
    category: "Ligamentos · Codo / PRUJ",
    netterPlate: "Netter Lám. 425, 427",
    biomechanics: "Collar osteofibroso que sujeta la cabeza radial contra la escotadura radial del cúbito permitiendo la prono-supinación pura.",
    clinicalNote: "Implicado en la subluxación de la cabeza radial ('codo de niñera') por tracción axial.",
  },
  ligament_oblique_cord: {
    title: "Cuerda oblicua del antebrazo (Chorda obliqua)",
    category: "Ligamentos · Antebrazo",
    netterPlate: "Netter Lám. 427",
    biomechanics: "Banda fibrosa oblicua desde la tuberosidad del cúbito hasta el radio bajo la tuberosidad bicipital que limita la supinación extrema.",
    clinicalNote: "Refuerza la articulación radiocubital proximal por encima de la membrana interósea.",
  },
  ligament_radial_collateral_elbow: {
    title: "Ligamento colateral radial del codo (Lig. collaterale radiale)",
    category: "Ligamentos · Codo",
    netterPlate: "Netter Lám. 425",
    biomechanics: "Se extiende del epicóndilo lateral al ligamento anular del radio resistiendo el estrés en varo del codo.",
    clinicalNote: "Trabaja junto al ligamento colateral cubital lateral para la estabilidad posterolateral.",
  },
  ligament_ulnar_collateral_elbow: {
    title: "Ligamento colateral cubital del codo (Lig. collaterale ulnare)",
    category: "Ligamentos · Codo",
    netterPlate: "Netter Lám. 425",
    biomechanics: "Fascículos anterior y posterior desde el epicóndilo medial hasta la coronoides y olécranon; principal estabilizador contra valgo.",
    clinicalNote: "Evaluado dinámicamente con ecografía musculoesquelética en valgo forzado.",
  },
  ligament_flexor_retinaculum: {
    title: "Retináculo flexor · Lig. transverso del carpo (Retinaculum flexorum)",
    category: "Ligamentos · Túnel Carpiano",
    netterPlate: "Netter Lám. 442, 448",
    biomechanics: "Techo fibroso del túnel carpiano entre escafoides/trapecio y pisiforme/ganchoso que contiene 9 tendones flexores y el nervio mediano.",
    clinicalNote: "Su tensión combinada con flexo-extensión extrema eleva la presión carpiana > 25–30 mmHg (Keir 2007).",
  },
  ligament_extensor_retinaculum: {
    title: "Retináculo extensor dorsal (Retinaculum extensorum)",
    category: "Ligamentos · Dorso Muñeca",
    netterPlate: "Netter Lám. 456",
    biomechanics: "Banda dorsal que forma los 6 compartimentos osteofibrosos extensores evitando el efecto cuerda de arco al extender muñeca y dedos.",
    clinicalNote: "El 1.er compartimento (APL/EPB) es el asiento anatómico de la tenosinovitis de De Quervain.",
  },
  // M-PRO-42: Estructuras Netter completas de antebrazo/codo (20 músculos, húmero distal, recurrentes, M venosa, cutáneo medial, ramo dorsal cubital)
  bone_humerus_distal: {
    title: "Extremo distal del húmero · Tróclea, cóndilo y epicóndilos (Humerus distalis)",
    category: "Esqueleto · Codo",
    netterPlate: "Netter Lám. 422, 425",
    biomechanics: "La tróclea articula con el cúbito (bisagra flexo-extensión) y el cóndilo/capítulo con la cabeza radial; los epicóndilos anclan los compartimentos flexor y extensor.",
    clinicalNote: "El epicóndilo lateral es el origen común extensor (epicondilitis) y el medial el origen flexor-pronador (epitrocleítis).",
  },
  muscle_abductor_pollicis_longus: {
    title: "Abductor largo del pulgar · APL (M. abductor pollicis longus)",
    category: "Músculos · Antebrazo Posterior (Profundo)",
    netterPlate: "Netter Lám. 437, 452",
    biomechanics: "Abduce y extiende la articulación CMC del pulgar insertándose en la base del 1.er metacarpiano (1.er compartimento dorsal).",
    clinicalNote: "Forma el borde radial de la tabaquera anatómica junto al EPB (tenosinovitis de De Quervain).",
  },
  muscle_extensor_pollicis_brevis: {
    title: "Extensor corto del pulgar · EPB (M. extensor pollicis brevis)",
    category: "Músculos · Antebrazo Posterior (Profundo)",
    netterPlate: "Netter Lám. 437, 452",
    biomechanics: "Extiende la falange proximal (MCP) del pulgar compartiendo el 1.er compartimento extensor con el APL.",
    clinicalNote: "Borde radial de la tabaquera anatómica; maniobra de Finkelstein positiva en De Quervain.",
  },
  muscle_extensor_pollicis_longus: {
    title: "Extensor largo del pulgar · EPL (M. extensor pollicis longus)",
    category: "Músculos · Antebrazo Posterior (Profundo)",
    netterPlate: "Netter Lám. 437, 452",
    biomechanics: "Rodea el tubérculo dorsal de Lister (3.er compartimento) para extender la articulación IP del pulgar.",
    clinicalNote: "Forma el borde cubital de la tabaquera anatómica; vulnerable a rotura tras fractura distal de radio.",
  },
  muscle_extensor_indicis: {
    title: "Extensor propio del índice · EI (M. extensor indicis)",
    category: "Músculos · Antebrazo Posterior (Profundo)",
    netterPlate: "Netter Lám. 437, 452",
    biomechanics: "Permite extender el índice de forma independiente entrando al capuchón extensor D2 por el 4.º compartimento.",
    clinicalNote: "Inervado por el nervio interóseo posterior; tendón de elección en transferencias tendinosas.",
  },
  muscle_anconeus: {
    title: "Músculo ancóneo (M. anconeus)",
    category: "Músculos · Codo / Antebrazo Posterior",
    netterPlate: "Netter Lám. 436",
    biomechanics: "Asiste la extensión del codo y estabiliza dinámicamente el cúbito proximal y la cápsula articular durante la pronación.",
    clinicalNote: "Inervado por un ramo del nervio radial.",
  },
  muscle_biceps_brachii_distal: {
    title: "Tendón distal del bíceps braquial y aponeurosis bicipital (Lacertus fibrosus)",
    category: "Tendones · Fosa Cubital",
    netterPlate: "Netter Lám. 432, 434",
    biomechanics: "Potente supinador del antebrazo al traccionar la tuberosidad bicipital del radio y flexor principal del codo.",
    clinicalNote: "La aponeurosis bicipital protege la arteria braquial y el nervio mediano justo debajo de la vena mediana cubital.",
  },
  forearm_artery_radial_recurrent: {
    title: "Arteria recurrente radial (A. recurrens radialis)",
    category: "Vascular · Arterial Antebrazo",
    netterPlate: "Netter Lám. 434, 435",
    biomechanics: "Nace de la arteria radial proximal y asciende lateralmente anastomosándose con la arteria colateral radial en el codo.",
    clinicalNote: "Asegura circulación colateral periarticular del codo.",
  },
  forearm_artery_ulnar_recurrent: {
    title: "Arteria recurrente cubital (A. recurrens ulnaris)",
    category: "Vascular · Arterial Antebrazo",
    netterPlate: "Netter Lám. 434, 435",
    biomechanics: "Asciende medialmente hacia el epicóndilo medial anastomosándose con las colaterales cubitales alrededor del codo.",
    clinicalNote: "Acompaña al nervio cubital cerca del surco epitrocleo-olecraniano.",
  },
  forearm_artery_common_interosseous: {
    title: "Arteria interósea común (A. interossea communis)",
    category: "Vascular · Arterial Antebrazo",
    netterPlate: "Netter Lám. 434, 435",
    biomechanics: "Tronco corto nacido de la arteria cubital proximal que se divide en arterias interóseas anterior y posterior.",
    clinicalNote: "Eje vascular profundo central de la membrana interósea.",
  },
  forearm_nerve_medial_cutaneous: {
    title: "Nervio cutáneo antebraquial medial (N. cutaneus antebrachii medialis)",
    category: "Sistema Nervioso · Antebrazo",
    netterPlate: "Netter Lám. 453, 461",
    biomechanics: "Inervación sensitiva cutánea de toda la cara anteromedial del antebrazo.",
    clinicalNote: "Acompaña a la vena basílica en el plano subcutáneo medial.",
  },
  hand_nerve_ulnar_dorsal: {
    title: "Ramo dorsal del nervio cubital (Ramus dorsalis n. ulnaris)",
    category: "Sistema Nervioso · Mano",
    netterPlate: "Netter Lám. 454, 455, 462",
    biomechanics: "Nace ~5 cm proximal a la muñeca y cruza al dorso cubital inervando la sensibilidad dorsal de D5 y mitad cubital de D4.",
    clinicalNote: "Se conserva en el síndrome del canal de Guyon (a diferencia de lesiones proximales del nervio cubital en codo).",
  },
});

/**
 * Resuelve la ficha estructurada de cualquier pieza tocada en el visor 3D.
 */
export function resolveAnatomyInspectorCard(pickId = "", fallbackLabel = "") {
  const id = String(pickId || "").trim();
  const exact = ANATOMY_CARDS_EXACT[id];
  if (exact) {
    return { id, ...exact };
  }

  const low = id.toLowerCase();
  const label = fallbackLabel || id || "Estructura anatómica";

  if (low.includes("muscle") || low.includes("thenar") || low.includes("hypothenar") || low.includes("inteross") || low.includes("lumbrical") || low.includes("aponeurosis")) {
    return {
      id,
      title: label,
      category: "Músculos Intrínsecos",
      netterPlate: "Netter Lám. 447–451",
      biomechanics: "Genera oposición del pulgar, abducción/aducción digital (interóseos) y flexión MCP + extensión IF (lumbricales).",
      clinicalNote: "El motor procedural abulta el vientre muscular según la activación articular en tiempo real.",
    };
  }
  if (low.includes("radius") || low.includes("ulna") || low.includes("forearm") || low.includes("humerus")) {
    return {
      id,
      title: label,
      category: "Esqueleto · Antebrazo",
      netterPlate: "Netter Lám. 427",
      biomechanics: "El radio rota helicoidalmente alrededor del cúbito fijo durante la prono-supinación (±85°).",
      clinicalNote: "Morfometría distal calibrada: inclinación radial 22.8°, tilt volar 13.5° (PMID 41508619).",
    };
  }
  if (low.includes("carpal") || low.includes("scaphoid") || low.includes("lunate") || low.includes("trapez") || low.includes("hamate") || low.includes("capitate") || low.includes("pisiform") || low.includes("triquetrum")) {
    return {
      id,
      title: label,
      category: "Esqueleto · Carpo",
      netterPlate: "Netter Lám. 440–441",
      biomechanics: "Puente osteoarticular de 8 huesos en 2 filas que transmite carga axial entre los 5 metacarpianos y el radio/TFCC.",
      clinicalNote: "El hueso grande se alinea en X = 0 con el eje longitudinal del 3.er metacarpiano.",
    };
  }
  if (low.includes("joint") || low.includes("cartilage") || low.includes("tfcc")) {
    return {
      id,
      title: label,
      category: "Articulación / Cartílago",
      netterPlate: "Netter Lám. 442, 446",
      biomechanics: "Superficie articular de baja fricción que guía los ejes de bisagra (PIP/DIP), condiloide (MCP) y silla de montar (CMC pulgar).",
      clinicalNote: "Las articulaciones IFP (PIP) e IFD (DIP) operan con acople SORL 0.76·PIP (Hahn 1995).",
    };
  }
  if (low.includes("bone") || low.includes("finger") || low.includes("phalan") || low.includes("meta") || low.includes("hand_skeleton") || low.includes("sesamoid")) {
    return {
      id,
      title: label,
      category: "Esqueleto · Mano y Dedos",
      netterPlate: "Netter Lám. 444–445",
      biomechanics: "Palancas óseas articuladas (metacarpianos + falanges proximal, media y distal) con epífisis bicondilares.",
      clinicalNote: "Soporta flexo-extensión global, abducción/aducción lateral y oposición del pulgar.",
    };
  }
  if (low.includes("probe") || low.includes("transducer")) {
    return {
      id,
      title: label,
      category: "Transductor Ecográfico",
      netterPlate: "Instrumento SE(3)",
      biomechanics: "Cuerpo rígido con 6 grados de libertad (Slide U/V, Rotate, Tilt, Rock, Compress) acoplado a la superficie.",
      clinicalNote: "Usa las teclas Q/W/E/R/T o el dock táctil para manipular la sonda.",
    };
  }
  return {
    id,
    title: label,
    category: "Estructura 3D",
    netterPlate: "Estudio 3D EcoCorazón",
    biomechanics: "Elemento geométrico interactivo del visor 3D.",
    clinicalNote: "Puedes aislarlo, enfocarlo con la cámara o cambiar el estilo visual de realce.",
  };
}

/**
 * Aplica el efecto visual de realce sobre el arreglo de `drawItems` sin mutar las mallas originales.
 * @param {Array<object>} items
 * @param {string|null} selectedId
 * @param {string} styleId
 * @param {number} timeSec
 * @param {{ isolateMode?: boolean }} opts
 */
export function applySelectionVfxToDrawItems(items, selectedId, styleId = DEFAULT_VFX_STYLE_ID, timeSec = 0, opts = {}) {
  if (!selectedId || !Array.isArray(items) || items.length === 0) return items;
  const style = VFX_HIGHLIGHT_STYLES[styleId] || VFX_HIGHLIGHT_STYLES[DEFAULT_VFX_STYLE_ID];
  const wave = 0.5 + 0.5 * Math.sin(timeSec * Math.PI * 2 * style.pulseHz);
  const emissiveVal = style.baseEmissive + style.pulseAmp * wave;
  const hiVal = Math.min(1.0, style.highlightBoost + 0.14 * wave);
  const isolateMode = Boolean(opts.isolateMode);

  return items.map((it) => {
    const pid = it.pickId || it.id || "";
    const isMatch = pid === selectedId || it.id === selectedId;
    if (isMatch) {
      const baseCol = it.color3D || it.color || [0.85, 0.85, 0.85];
      const mixT = 0.24 + 0.14 * wave;
      const boostedColor = [
        Math.min(1, baseCol[0] * (1 - mixT) + style.glowTint[0] * mixT),
        Math.min(1, baseCol[1] * (1 - mixT) + style.glowTint[1] * mixT),
        Math.min(1, baseCol[2] * (1 - mixT) + style.glowTint[2] * mixT),
      ];
      return {
        ...it,
        color3D: boostedColor,
        color: boostedColor,
        highlight: hiVal,
        emissive: emissiveVal,
        outlineColor: style.outlineRgb,
        outlineWidthScale: style.outlineScale,
        noOutline: false,
      };
    }

    // Atenuación elegante del resto en modo aislar o en estilos de alto enfoque
    if (isolateMode && (it.opacity ?? 1) > 0.25 && !it.alwaysOnTop) {
      return {
        ...it,
        opacity: Math.min(it.opacity ?? 1, 0.20),
        noOutline: true,
      };
    }
    return it;
  });
}

/**
 * Educational hover-tooltip catalog for Level 1 Ultrasound Training.
 * Every ultrasound control, probe movement (English terms), anatomical structure,
 * and layer has a concise clinical explanation shown on mouse hover.
 */

export const TOOLTIPS = {
  // === PROBE MOVEMENTS (ENGLISH NAMES) ===
  move_slide: {
    term: "Slide",
    badge: "Movement · Translation",
    summary: "Deslizar la huella del transductor sobre la superficie de la piel manteniendo el ángulo constante.",
    screenEffect: "Desplaza toda la ventana anatómica lateralmente o longitudinalmente para centrar la estructura o saltar al siguiente espacio intercostal.",
  },
  move_rotate: {
    term: "Rotate",
    badge: "Movement · Axial Spin",
    summary: "Girar el transductor sobre su propio eje central (en sentido horario o antihorario) sin mover el punto de apoyo.",
    screenEffect: "Cambia el plano de corte: una rotación de 90° transforma un eje corto (transversal, vasos redondos) en eje largo (longitudinal, vasos tubulares) o PLAX en PSAX.",
  },
  move_tilt: {
    term: "Tilt (Fan / Sweep)",
    badge: "Movement · Out-of-Plane",
    summary: "Inclinar el cuerpo del transductor perpendicularmente al plano de imagen manteniendo la huella fija en la piel.",
    screenEffect: "Barre la anatomía «en rebanadas» sucesivas (por ejemplo, de válvula aórtica → mitral → músculos papilares en PSAX, o siguiendo un vaso a lo largo).",
  },
  move_rock: {
    term: "Rock (Heel-Toe)",
    badge: "Movement · In-Plane",
    summary: "Balancear el transductor dentro del mismo plano de la imagen, angulando hacia el lado del Notch o hacia el lado opuesto.",
    screenEffect: "Desplaza la estructura hacia la izquierda o derecha de la pantalla y mejora el ángulo de incidencia del haz sin perder el plano.",
  },
  move_compress: {
    term: "Compress (Pressure)",
    badge: "Movement · Force / Indentation",
    summary: "Aplicar presión dirigida hacia abajo con el transductor sobre la piel y los tejidos subyacentes.",
    screenEffect: "Colapsa estructuras de baja presión (venas como la yugular interna) mientras las arterias (carótida) resisten y pulsan. Clave para distinguir vena vs. arteria y descartar trombosis.",
  },
  axis_lock: {
    term: "Fix / Lock Axis",
    badge: "Training Constraint",
    summary: "Fija (bloquea) este movimiento en el ángulo o posición exacta que lograste para que no se desajuste.",
    screenEffect: "Impide cambios accidentales en este eje mientras ajustas otros movimientos u orbitas la cámara.",
  },
  solo_movement: {
    term: "Solo (Isolate Movement)",
    badge: "Isolated Training",
    summary: "Aísla exclusivamente este movimiento del transductor: bloquea automáticamente los otros 4 ejes y activa su control por teclado/dedo.",
    screenEffect: "Te permite afinar en grados un único movimiento sin alterar accidentalmente la posición ni otros ángulos.",
  },
  fix_probe: {
    term: "Fix Probe (Fijar Transductor)",
    badge: "Layer 3 · Lock",
    summary: "Fija por completo el transductor en la mejor imagen que lograste y libera la cámara para orbitar 360° alrededor sin mover la sonda.",
    screenEffect: "Mantiene congelada la postura exacta de la sonda mientras inspeccionas el 3D o cambias capas.",
  },
  save_fixed_pose: {
    term: "Save / Restore Fixed Pose",
    badge: "Reference Snapshot",
    summary: "Guarda el ángulo y posición óptimos actuales del transductor como punto de referencia fijo para volver a ellos en 1 clic.",
    screenEffect: "Ideal para guardar tu mejor imagen, practicar desviaciones (Tilt/Rock/Rotate) y regresar al corte óptimo.",
  },
  isolate_layers: {
    term: "Isolate Layer (1 / 2 / 3)",
    badge: "3-Layer Separation",
    summary: "Aísla visualmente una sola capa (Layer 1 Superficie, Layer 2 Estructuras o Layer 3 Transductor) para analizarla y ajustarla en grados por separado.",
    screenEffect: "Te permite preparar y fijar cada capa de forma independiente antes de volver a ver las 3 juntas.",
  },
  layer_transform_deg: {
    term: "Adjust Layer (° / cm) & Fix",
    badge: "Independent Layer Transform",
    summary: "Desbloquea esta capa para rotarla 360° (Rot X / Y / Z), moverla (X / Y / Z) o escalarla, y luego pulsa Fix Surface para dejarla anclada.",
    screenEffect: "Con Auto-Align activo, las estructuras se mantienen automáticamente debajo de la superficie y el transductor apoyado encima.",
  },
  auto_align_surface: {
    term: "Auto-Align Under Surface",
    badge: "Layer Coupling · Recommended",
    summary: "Mantiene automáticamente las estructuras anatómicas (Layer 2) por debajo de la superficie y el transductor (Layer 3) apoyado encima cuando giras 360°, mueves o escalas la superficie.",
    screenEffect: "Evita que la superficie atraviese los vasos o el corazón; desactívalo solo si quieres desfasar la piel de forma independiente.",
  },
  blender_hand: {
    term: "Hand / Pan (Tecla H · Shift+Arrastrar)",
    badge: "Blender Viewport Move",
    summary: "Herramienta Mano estilo Blender: mueve libremente toda la vista 3D arriba, abajo, izquierda y derecha para centrar tu encuadre.",
    screenEffect: "Solo mueve tu encuadre visual 3D sin alterar el corte del ecógrafo ni la posición del transductor.",
  },
  blender_gizmo: {
    term: "3D Axis Gizmo (±X · ±Y · ±Z)",
    badge: "Blender World Axes",
    summary: "Muestra los 3 ejes del espacio 3D en tiempo real (X rojo, Y verde, Z azul). Haz clic o toca cualquier eje para alinear la cámara al instante.",
    screenEffect: "Facilita comprobar desde frente, perfil o arriba que tu superficie y estructuras estén perfectamente centradas.",
  },
  probe_gizmo: {
    term: "Blender 3D Probe Gizmo (Círculos y Flechas)",
    badge: "Layer 3 · Visual Guide",
    summary: "Muestra los 3 círculos de rotación estilo Blender alrededor del transductor al activar Rotate (W), Tilt (E) o Rock (R), y flechas 3D al activar Slide (Q) o Compress (T).",
    screenEffect: "El aro grueso iluminado indica tu eje activo y el sector relleno muestra el ángulo exacto girado en grados.",
  },
  win_plax: {
    term: "PLAX · Paraesternal Eje Largo",
    badge: "Ventana 1 · 3.º–4.º EIC Izq.",
    summary: "Borde esternal izquierdo, 3.º–4.º espacio intercostal. Apunta el Notch hacia el hombro derecho (10–11 h).",
    screenEffect: "VD arriba (campo cercano), septo continuo con pared anterior de la aorta, válvula aórtica, válvula mitral, VI, AI y aorta descendente posterior.",
  },
  win_psax: {
    term: "PSAX · Paraesternal Eje Corto",
    badge: "Ventana 1 · Rotate +90° desde PLAX",
    summary: "Mismo punto paraesternal izquierdo rotando +90° horario desde PLAX. Notch hacia el hombro izquierdo (1–2 h).",
    screenEffect: "Corte transversal circular: con Tilt puedes barrer desde Válvula Aórtica («Mercedes-Benz») → Válvula Mitral («boca de pez») → Músculos Papilares («dona» del VI).",
  },
  win_a4c: {
    term: "A4C · Apical 4 Cámaras",
    badge: "Ventana 2 · 5.º EIC LMC Izq.",
    summary: "En el ápex cardíaco (5.º espacio intercostal línea medioclavicular izquierda). Notch hacia la izquierda del paciente (3 h).",
    screenEffect: "Muestra las 4 cámaras a la vez (VI, VD arriba; AI, AD abajo), septo vertical y ambas válvulas AV (mitral y tricúspide).",
  },
  win_a5c: {
    term: "A5C · Apical 5 Cámaras",
    badge: "Ventana 2 · Tilt anterior desde A4C",
    summary: "Desde A4C, inclina la cola del transductor hacia abajo (Tilt anterior) sin mover la huella del ápex.",
    screenEffect: "Abre el tracto de salida del VI (TSVI) y la válvula/raíz aórtica en el centro («quinta cámara»), ideal para evaluar flujo aórtico.",
  },
  win_subx: {
    term: "Subxifoidea / Subcostal (4C y VCI)",
    badge: "Ventana 3 · Epigastrio / Hígado",
    summary: "Bajo la apófisis xifoides apuntando hacia el hombro izquierdo usando el hígado real como ventana acústica (Notch a 3 h para 4C; Rotate −90° a 12 h para VCI).",
    screenEffect: "El parénquima hepático aparece arriba conduciendo el haz hacia VD/AD (4C) o siguiendo la Vena Cava Inferior entrando a la AD.",
  },

  // === PROBE ANATOMY & TYPES ===
  probe_notch: {
    term: "Notch (Orientation Marker)",
    badge: "Probe Reference · Critical",
    summary: "Marca física (muesca, relieve o LED) en un costado del transductor. Indica SIEMPRE hacia qué lado del paciente apunta el lado marcado del monitor.",
    screenEffect: "Todo lo que esté del lado del Notch en el paciente aparecerá en el lado donde esté colocado el Screen Marker (Left o Right) en el monitor del ecógrafo.",
  },
  probe_linear: {
    term: "Linear Probe (7–12 MHz)",
    badge: "Transducer Type",
    summary: "Huella recta y alta frecuencia: máxima resolución superficial pero poca penetración (4–8 cm).",
    screenEffect: "Genera una imagen rectangular sin distorsión geométrica. Ideal para vasos superficiales (yugular/carótida), pleura, nervios y maniobra de compresión.",
  },
  probe_phased: {
    term: "Phased Array Probe (1–5 MHz)",
    badge: "Transducer Type",
    summary: "Huella cuadrada pequeña y baja frecuencia diseñada para mirar entre dos costillas (espacios intercostales).",
    screenEffect: "Genera un sector triangular en abanico con gran profundidad (14–22 cm). Es el estándar en ecocardiografía transtorácica.",
  },
  probe_curvilinear: {
    term: "Curvilinear Probe (2–5 MHz)",
    badge: "Transducer Type",
    summary: "Huella curva de baja frecuencia con amplio campo de visión en profundidad (12–24 cm).",
    screenEffect: "Genera un sector trapezoidal ancho. Ideal para abdomen, hígado, VCI, ventana subcostal y evaluación FAST.",
  },

  // === ULTRASOUND MONITOR CONTROLS ===
  ctrl_marker_side: {
    term: "Screen Marker (LEFT / RIGHT)",
    badge: "Orientation Convention",
    summary: "Punto de orientación en la esquina superior de la pantalla que corresponde directamente al Notch del transductor.",
    screenEffect: "LEFT = convención Radiología/Vascular/Abdomen (Notch a la derecha del paciente → izquierda de la pantalla). RIGHT = convención Cardiología (Notch hacia la derecha de la pantalla).",
  },
  ctrl_gain: {
    term: "Gain (Overall Amplification)",
    badge: "Knobology",
    summary: "Amplifica la intensidad de todos los ecos recibidos de forma uniforme (como el volumen del ecógrafo).",
    screenEffect: "Demasiada Gain vuelve gris la sangre anecoica y oculta detalles; muy poca oscurece el miocardio y las paredes vasculares.",
  },
  ctrl_depth: {
    term: "Depth (Penetration cm)",
    badge: "Knobology",
    summary: "Define hasta cuántos centímetros de profundidad escucha el ecógrafo antes de emitir el siguiente pulso.",
    screenEffect: "Más Depth permite ver estructuras profundas pero reduce el tamaño en pantalla y disminuye los FPS (más tiempo de viaje del sonido a 1540 m/s).",
  },
  ctrl_freeze: {
    term: "Freeze",
    badge: "Knobology",
    summary: "Congela el instante actual del ciclo cardíaco y del plano de corte en el monitor.",
    screenEffect: "Detiene la adquisición en vivo para inspeccionar un corte exacto o realizar mediciones con calma.",
  },
  ctrl_monitor_drag: {
    term: "Ultrasound Monitor Window",
    badge: "Live 2D Viewport",
    summary: "Monitor desplegable, movible y redimensionable. Muestra en tiempo real el corte 2D exacto que está intersectando el haz.",
    screenEffect: "Arrastra la barra superior para moverlo, la esquina inferior derecha para cambiar tamaño, o usa S / M / L / Minimizar.",
  },

  // === 3 INDEPENDENT LAYERS ===
  layer_surface: {
    term: "Layer 1 · Surface (Skin & Ribcage)",
    badge: "Independent Layer",
    summary: "Capa externa de apoyo del transductor: personalizable entre Tórax con parrilla costal/esternón, cuello vascular blando o phantom plano.",
    screenEffect: "Las costillas y el esternón bloquean el ultrasonido y proyectan una sombra acústica negra posterior real en el monitor.",
  },
  layer_structures: {
    term: "Layer 2 · Structures (Internal Anatomy)",
    badge: "Independent Layer",
    summary: "Capa anatómica interna modular: bloque vascular compresible (IJV + carótida) o corazón NIH real (18 piezas) + pericardio + hígado anatómico.",
    screenEffect: "Cada tejido responde según su impedancia acústica (sangre negra, tejido gris, pericardio/hueso blanco brillante) y su elasticidad ante la compresión.",
  },
  layer_probe: {
    term: "Layer 3 · Probe & Beam",
    badge: "Independent Layer",
    summary: "Capa del transductor aislado: cuerpo, huella, Notch físico y abanico del plano de corte ultrasónico.",
    screenEffect: "Permite aislar solo el instrumento y su haz para entender exactamente cómo se orienta el plano de imagen en el espacio 3D.",
  },
  layer_lock_surface: {
    term: "Fix / Lock Surface",
    badge: "Layer 1 Control",
    summary: "Fija la superficie corporal en su posición para que el transductor se apoye y deslice sobre ella sin desplazar el paciente.",
    screenEffect: "Al desbloquearla puedes rotar/reposicionar el bloque superficial de entrenamiento.",
  },

  // === 3D & 2D ANATOMICAL STRUCTURES ===
  struct_skin: {
    term: "Skin & Subcutaneous Tissue",
    badge: "Layer 1 · Surface",
    summary: "Piel y tejido celular subcutáneo que transmite el ultrasonido mediante gel acoplador y se deforma localmente al aplicar Compress.",
    screenEffect: "Aparece en el campo más cercano (0–1.5 cm) como capas lineales ecogénicas que se comprimen al presionar.",
  },
  struct_ribs: {
    term: "Ribcage (Costillas)",
    badge: "Layer 1 · Acoustic Barrier",
    summary: "Arcos costales óseos que rodean el tórax. El hueso refleja casi el 100% del ultrasonido.",
    screenEffect: "Produce un arco anterior blanco muy brillante seguido de una SOMBRA ACÚSTICA NEGRA detrás. Debes usar Slide/Tilt/Rock para mirar por el espacio intercostal.",
  },
  struct_sternum: {
    term: "Sternum (Esternón · AngioTAC)",
    badge: "Layer 1 · Acoustic Barrier",
    summary: "Esternón anatómico real reconstruido de AngioTAC (atlas-svm). Límite medial de la ventana paraesternal izquierda.",
    screenEffect: "Bloquea por completo el haz de ultrasonido generando sombra acústica posterior. Desliza hacia el borde paraesternal izquierdo.",
  },
  struct_costal_cartilage: {
    term: "Costal Cartilages (Cartílagos Costales · AngioTAC)",
    badge: "Layer 1 · Thoracic Arch",
    summary: "Cartílagos costales reales (AngioTAC) que unen las costillas anteriores con el esternón y delimitan los espacios intercostales.",
    screenEffect: "Atenúan parcialmente el haz (menos opacos que el hueso calcificado); sirven de referencia anatómica para encontrar la ventana paraesternal.",
  },
  visual_style: {
    term: "✦ Personalizar (Paletas Zelda · Tooltips · Gizmos)",
    badge: "Panel de Personalización",
    summary: "Abre el panel superior para cambiar la paleta de colores (Hyrule Día estilo Zelda BotW/TotK, Zonai Noche, Atlas Papel, Anime Cel, Soft), ajustar el grosor de tinta, el auto-desvanecimiento de tooltips y el tamaño/aislamiento de los gizmos 3D.",
    screenEffect: "Guarda tus preferencias automáticamente sin alterar la física del ecógrafo.",
  },
  struct_phantom: {
    term: "Acoustic Gel Phantom",
    badge: "Layer 1 · Training Pad",
    summary: "Superficie didáctica plana y homogénea sin costillas para dominar Slide, Rotate, Tilt, Rock y Compress sin obstrucciones.",
    screenEffect: "Fondo ecogénico uniforme que permite observar con total claridad la orientación del corte y el colapso venoso.",
  },
  struct_ijv: {
    term: "Internal Jugular Vein (IJV)",
    badge: "Layer 2 · Compressible Vein",
    summary: "Vena superficial de pared delgada y baja presión interna (~5–8 mmHg), lateral y ligeramente anterior a la carótida.",
    screenEffect: "Anecoica (negra). Al aumentar Compress se aplana y COLAPSA por completo, diferenciándose de la arteria carótida.",
  },
  struct_cca: {
    term: "Common Carotid Artery (CCA)",
    badge: "Layer 2 · Pulsatile Artery",
    summary: "Arteria de pared muscular gruesa y alta presión (~120/80 mmHg), medial a la vena yugular.",
    screenEffect: "Circular, anecoica (negra), PULSÁTIL con cada latido cardíaco y resistente a la compresión habitual del transductor.",
  },
  struct_trachea: {
    term: "Trachea & Thyroid Lobe",
    badge: "Layer 2 · Neck Landmark",
    summary: "Referencia medial del cuello: el parénquima tiroideo es homogéneo gris y el aire traqueal produce sombra sucia / reverberación.",
    screenEffect: "Te orienta respecto al lado medial vs. lateral al probar Marker LEFT vs. RIGHT y al rotar el transductor.",
  },
  struct_pericardium: {
    term: "Pericardium (Saco Pericárdico)",
    badge: "Layer 2 · Fibrous Sac",
    summary: "Membrana fibrosa densa que envuelve al corazón real. Su alta impedancia acústica la hace el referente hiperecogénico posterior clásico.",
    screenEffect: "Se visualiza como una línea blanca brillante rodeando el miocardio (especialmente visible detrás del VI).",
  },
  struct_liver: {
    term: "Anatomical Liver (Hígado Bilobular)",
    badge: "Layer 2 · Acoustic Window",
    summary: "Parénquima hepático anatómico (lóbulo izquierdo y derecho) bajo el diafragma. Actúa como ventana acústica natural en planos subcostales.",
    screenEffect: "Ecoestructura gris homogénea de grano fino que transmite excelente señal hacia el corazón derecho y la VCI.",
  },
  struct_lv: {
    term: "Left Ventricle (VI)",
    badge: "Layer 2 · NIH HRA v1.3",
    summary: "Cámara principal de bombeo sistémico (malla real NIH). Pared muscular gruesa con contracción radial y torsión sistólica.",
    screenEffect: "Cavidad anecoica rodeada por miocardio gris que se engruesa y reduce su diámetro en sístole.",
  },
  struct_rv: {
    term: "Right Ventricle (VD)",
    badge: "Layer 2 · NIH HRA v1.3",
    summary: "Cámara anterior semilunar (malla real NIH), la más cercana al transductor en ventana paraesternal.",
    screenEffect: "Aparece en el campo cercano (parte superior del sector en PLAX) por delante del septo interventricular.",
  },
  struct_septum: {
    term: "Interventricular Septum (Septo)",
    badge: "Layer 2 · NIH HRA v1.3",
    summary: "Tabique muscular entre VI y VD en continuidad con la pared anterior de la aorta.",
    screenEffect: "Muy brillante cuando el haz incide perpendicularmente (PLAX) y más tenue cuando queda paralelo al haz (A4C).",
  },
  struct_la: {
    term: "Left Atrium (AI)",
    badge: "Layer 2 · NIH HRA v1.3",
    summary: "Cámara receptora posterior detrás de la raíz aórtica.",
    screenEffect: "Cavidad negra en campo profundo posterior a la válvula aórtica y mitral.",
  },
  struct_ra: {
    term: "Right Atrium (AD)",
    badge: "Layer 2 · NIH HRA v1.3",
    summary: "Cámara receptora de VCS y VCI; se llena en sístole ventricular.",
    screenEffect: "Visible en A4C y ventana subcostal recibiendo el drenaje de la VCI.",
  },
  struct_valves: {
    term: "Cardiac Valves (Mitral / Aortic / Tricuspid / Pulm)",
    badge: "Layer 2 · NIH HRA v1.3",
    summary: "Velos fibrosos reales con máxima impedancia acústica; abren y cierran coordinados con el ciclo de Wiggers.",
    screenEffect: "Estructuras lineales blancas muy brillantes en movimiento rápido dentro de las cavidades anecoicas.",
  },
  struct_aorta: {
    term: "Aorta & Great Vessels",
    badge: "Layer 2 · NIH HRA v1.3",
    summary: "Aorta ascendente, cayado, aorta descendente, arteria pulmonar y venas cavas del atlas NIH real.",
    screenEffect: "Paredes ecogénicas definidas con luz anecoica; la aorta descendente posterior a AI es un hito clave en PLAX.",
  },
  struct_beam: {
    term: "Ultrasound Scan Plane (Haz)",
    badge: "Layer 3 · Active Slice",
    summary: "Abanico delgado de ondas ultrasónicas emitidas por los cristales piezoeléctricos. Solo las estructuras cortadas por este plano aparecen en el monitor.",
    screenEffect: "El borde ámbar indica el lado del Notch; el borde cian el lado opuesto. Todo corte se proyecta en vivo en el monitor 2D.",
  },
};

export function lookupStructureTooltip(structureId) {
  if (!structureId) return null;
  if (TOOLTIPS[`struct_${structureId}`]) return TOOLTIPS[`struct_${structureId}`];
  if (["mitral", "tricuspid", "aortic_valve", "pulmonary_valve"].includes(structureId)) {
    return TOOLTIPS.struct_valves;
  }
  if (["aorta", "desc_aorta", "pulmonary", "pulmonary_veins", "svc", "ivc", "coronaries", "cardiac_veins"].includes(structureId)) {
    return TOOLTIPS.struct_aorta;
  }
  if (structureId === "papillary") return TOOLTIPS.struct_lv;
  return null;
}

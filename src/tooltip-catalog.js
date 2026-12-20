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
  probe_centerline: {
    term: "Línea Central de Orientación (Eje Medio · lat = 0)",
    badge: "Centrado 3D ↔ 2D · Punción y Alineación",
    summary: "Marca central física en el medio exacto del transductor sincronizada 1:1 con el eje central del haz 3D y la línea vertical punteada del monitor 2D.",
    screenEffect: "Al alinear un vaso, nervio o cavidad sobre la línea central punteada de la pantalla, sabes exactamente qué punto bajo el centro del transductor corresponde a esa estructura.",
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
  ctrl_labels_mode: {
    term: "Etiquetas Inteligentes (Márgenes · Puntero · Off)",
    badge: "Monitor 2D · Sin Tapar Imagen",
    summary: "Alterna entre 3 modos no invasivos: Márgenes (coloca todos los nombres fuera del abanico ecográfico en los bordes negros con líneas finas que no se cruzan), Puntero (imagen 100 % limpia; solo resalta el contorno y nombre de la estructura que señalas o tocas) y Sin Etiquetas.",
    screenEffect: "Toca/haz clic en cualquier estructura o etiqueta del monitor 2D para fijarla (pin) y atenuar el resto.",
  },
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
  ctrl_tgc: {
    term: "TGC · Time Gain Compensation (3 Bandas)",
    badge: "Física Real",
    summary: "Compensa la atenuación exponencial del sonido con la profundidad ajustando por separado campo cercano (Near), medio (Mid) y profundo (Far).",
    screenEffect: "Permite igualar el brillo de tejidos profundos (dB/cm·MHz) sin saturar la piel ni el tejido subcutáneo superficial.",
  },
  ctrl_dr: {
    term: "Dynamic Range (Compresión Logarítmica dB)",
    badge: "Procesado RF",
    summary: "Controla el rango en decibelios de la compresión logarítmica sobre la envolvente RF (35–80 dB).",
    screenEffect: "Menor dB (35–45) = imagen de alto contraste (blancos y negros más duros, ideal para bordes endocardio/vasos). Mayor dB (65–80) = gama de grises más suave para parénquima y músculo.",
  },
  ctrl_focus: {
    term: "Focus (Zona Focal del Haz ◁)",
    badge: "Resolución Lateral PSF",
    summary: "Posiciona el estrechamiento electrónico del haz ultrasónico en la profundidad objetivo (puedes arrastrar el triángulo ◁ directo en la regla).",
    screenEffect: "Aumenta la nitidez lateral (PSF más estrecho) exactamente a esa profundidad; fuera de foco el haz diverge gradualmente.",
  },
  ctrl_chroma: {
    term: "Chroma / Tint (Mapas de Color Clínicos)",
    badge: "Post-procesado LUT",
    summary: "Aplica tablas de color clínicas (Gray clásico, Ámbar/Sepia, Ice Blue, Vascular Gold) sobre la escala logarítmica B-Mode.",
    screenEffect: "El ojo humano distingue más tonos en sepia/ámbar o azul hielo que en gris puro, facilitando ver nervios, tendones y bordes endocárdicos.",
  },
  ctrl_doppler: {
    term: "Color Doppler · Escala BART",
    badge: "Hemodinámica en Vivo",
    summary: "Mapa de flujo en tiempo real (Blue Away, Red Toward). Las arterias pulsan en rojo/amarillo con aliasing sistólico; las venas muestran flujo azul continuo.",
    screenEffect: "Al presionar con [T] Compress, las venas colapsan y apagan por completo su señal Doppler azul mientras la arteria continúa pulsando en rojo.",
  },
  ctrl_dual_screen: {
    term: "Monitor en 2.ª Pantalla (Pop-out)",
    badge: "Doble Pantalla · En Vivo",
    summary: "Abre el monitor ecográfico en una ventana independiente que puedes arrastrar a un monitor externo o a tu Samsung Galaxy Tab usada como 2.ª pantalla y poner en Pantalla Completa (F).",
    screenEffect: "Sincronización bidireccional a resolución nativa (con modos Abajo / Lateral / Cine, calidad Std/HD/Ultra y opción de ocultar el monitor en Pantalla 1).",
  },
  ctrl_tv_cast: {
    term: "Transmitir a Smart TV (Samsung · Universal)",
    badge: "TV en Vivo · Código + QR + Cast",
    summary: "Envía el monitor ecográfico en tiempo real a cualquier Smart TV (Samsung Tizen, LG webOS, Android/Google TV, Chromecast, otra tablet o PC) por Wi-Fi con código de 4 dígitos + QR, Cast directo o Modo Cine para Smart View / HDMI.",
    screenEffect: "Renderiza en resolución TV dedicada (720p / 1080p / Ultra) incluso si ocultas el monitor en Pantalla 1, con control remoto desde la TV (Freeze, Color, Torniquete).",
  },
  ctrl_quality: {
    term: "Calidad de Escaneo B-Mode (Std · HD · Ultra)",
    badge: "Personalización",
    summary: "Permite elegir entre máxima fluidez en tablets (Estándar), alta definición equilibrada (HD) o máxima nitidez para pantallas XL y 2.ª pantalla (Ultra HD).",
    screenEffect: "Ultra HD amplía el buffer de conversión de escaneo hasta 640×480 para máxima definición en monitores grandes.",
  },
  ctrl_tourniquet: {
    term: "Torniquete Venoso (Acceso IV Eco-Guiado)",
    badge: "Fisiología Vascular Real",
    summary: "Simula un torniquete venoso proximal (~45 mmHg): eleva la presión intraluminal venosa sin ocluir las arterias.",
    screenEffect: "Sin torniquete: las venas superficiales (V. Cefálica, Basílica, Mediana Cubital) se aplanan y colapsan con presión suave (20–55%). Con torniquete Activo: se dilatan +25–35%, se ven más redondas y resisten mayor presión antes de colapsar (~80%).",
  },
  slice_contours_3d: {
    term: "Contornos de Corte 3D (Rayos-X en el Haz)",
    badge: "Correlación 3D ↔ Eco 2D",
    summary: "Proyecta en tiempo real las siluetas vectoriales exactas (líneas doradas) de cada cámara cardíaca, válvula o vaso intersectado por el plano ultrasónico, visibles a través del órgano sólido y por detrás de las costillas anteriores.",
    screenEffect: "Te permite ver exactamente qué cavidades internas (VI, VD, AI, Aorta, válvulas Mitral/Aórtica o vasos del brazo) está cortando el haz sin necesidad de abrir el corazón. Personalizable en Dorado, Cian o Por Tejido desde Personalizar.",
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
  operator_hand: {
    term: "Mano del Operador",
    badge: "Agarre Bajo de Lápiz · Anclaje en Piel",
    summary: "Pulgar, índice y medio controlan la base del transductor; el meñique y borde ulnar se apoyan en la piel para evitar deriva y dar precisión en Tilt/Rock.",
    screenEffect: "Arrastra directamente sobre la mano o la sonda para deslizarla; alterna Guía / Sólida / OFF con ✋ Mano.",
  },
  basics_guide: {
    term: "Ultrasound Basics (Guía Rápida)",
    badge: "Fundamentos Nivel 1",
    summary: "Abre la guía visual de tipos de transductor (Linear, Phased Array, Curvilinear), Gain, Depth, los 5 movimientos y la regla del Notch.",
    screenEffect: "Referencia rápida para interpretar sombras acústicas, orientación del marcador y colapso venoso.",
  },
  touch_keypad: {
    term: "Teclado Táctil & S-Pen (Tablet)",
    badge: "Touch / Lápiz / Dedos",
    summary: "Muestra u oculta el pad de teclas virtuales (Q/W/E/R/T/H/Y). Puedes tocar para fijar, mantener con un dedo mientras arrastras con otro/S-Pen, o deslizar directo desde cada letra.",
    screenEffect: "Reemplaza teclado y mouse en tablets Samsung: 2 dedos hacen Zoom + Pan simultáneo y el botón del S-Pen activa Pan.",
  },
  spen_layer: {
    term: "✎ Capa Lápiz S-Pen (Simulado y Físico)",
    badge: "Capa Opcional · Reutilizable",
    summary: "Enciende o apaga la capa modular de física S-Pen: silueta de mano diestra/zurda, ventanas emergentes arriba-izquierda (sin taparse con tu mano), rechazo de palma y presión → Compress.",
    screenEffect: "Te permite ver y mover el S-Pen simulado en vivo o usar tu S-Pen real de Samsung Galaxy Tab con máxima precisión.",
  },
  capture_studio: {
    term: "📸 Captura, Recorte y Dibujo S-Pen",
    badge: "Módulo Portable · Portapapeles",
    summary: "Toma una captura instantánea del 3D + Monitor 2D en tiempo real, te deja recortar la zona exacta, dibujar con colores encima (Rojo=Error, Verde=OK, Ámbar=Duda, flechas) y copiar directo al portapapeles de tu Samsung Galaxy Tab o enviarlo a Notas.",
    screenEffect: "Lo que copias entra al portapapeles del sistema (barra lateral Samsung) y también puedes pegarlo o adjuntarlo en 1 toque a tus notas.",
  },
  notes_window: {
    term: "📝 Notas de Estudio Emergentes (Privadas)",
    badge: "Teclado + S-Pen · IndexedDB",
    summary: "Abre tu cuaderno flotante donde puedes escribir con teclado, dibujar apuntes a mano con S-Pen (palma protegida) y pegar capturas anotadas.",
    screenEffect: "Todo queda guardado en privado dentro de tu tablet (IndexedDB) y puedes exportar en .MD (legible por IA), .PNG o respaldo .JSON.",
  },
  slice_cut_3d: {
    term: "✂ Corte 3D (Sección en Vivo por el Haz)",
    badge: "Plano de Corte Real",
    summary: "Rebana en tiempo real la anatomía 3D (brazo o corazón) exactamente por el plano luminoso del haz de ultrasonido, pelando el lado orientado hacia tu cámara.",
    screenEffect: "Te permite mirar el corte transversal abierto en 3D (arterias, venas, nervios, huesos o válvulas) en espejo exacto con la imagen 2D del monitor.",
  },
  blender_arm_free: {
    term: "↻ Brazo Libre 360° (Modo Blender)",
    badge: "G · Mover / R · Rotar / S · Escalar",
    summary: "Activa el manipulador 3D estilo Blender directamente sobre el brazo o tórax: gira 360° en cualquier eje (X rojo, Y verde, Z azul o Libre), desplaza y escala el bloque anatómico completo con la sonda siguiendo la piel.",
    screenEffect: "Arrastra cualquier aro RGB o la pantalla para rotar/mover el brazo con libertad total, y toca ✓ Fix o ↻ Brazo Libre para fijarlo y seguir escaneando.",
  },

  // === 3D & 2D ANATOMICAL STRUCTURES ===
  resp_coupling: {
    term: "Respiración Acoplada (Tórax · Diafragma · Pulmón · VCI)",
    badge: "Ciclo Respiratorio · 4 Fases",
    summary: "Activa el acoplamiento cardiopulmonar real: expansión costal en bomba de agua/asa de balde con cartílagos costales, descenso del diafragma e hígado, desplazamiento caudal cardíaco, avance de língula pulmonar y colapso inspiratorio del 38 % de la VCI.",
    screenEffect: "En Subx VCI verás el colapso inspiratorio real de la Vena Cava Inferior y el descenso hepático/diafragmático sincronizados con el latido cero-vacíos.",
  },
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
    summary: "Superficie didáctica plana y homogénea sin curvas ni costillas para dominar Slide, Rotate, Tilt, Rock y Compress sin obstrucciones.",
    screenEffect: "Fondo ecogénico uniforme que permite observar con total claridad la orientación del corte y el colapso venoso del antebrazo.",
  },
  struct_right_hand: {
    term: "Right Hand in Supination (Mano Derecha)",
    badge: "Orientation Landmark · Netter Lám. 400",
    summary: "Referencia anatómica distal en supinación con la palma hacia arriba: el pulgar marca el borde LATERAL/RADIAL (−X) y el meñique el borde MEDIAL/ULNAR (+X).",
    screenEffect: "Con Marker LEFT y Notch apuntando hacia el pulgar (lateral), el borde radial queda siempre a la izquierda del monitor.",
  },
  struct_fascia: {
    term: "Deep Fascia, Bicipital Aponeurosis & Flexor Retinaculum",
    badge: "Layer 1 · Netter Lám. 421, 434",
    summary: "Fascia braquial/antebraquial que separa venas superficiales de compartimentos profundos, aponeurosis bicipital (protege A. Braquial bajo V. Mediana Cubital) y retináculo flexor del túnel carpiano.",
    screenEffect: "Línea hiperecogénica delgada bajo el tejido subcutáneo que separa el plano venoso superficial del plano muscular y neurovascular profundo.",
  },
  forearm_levels: {
    term: "Niveles Anatómicos · Brazo Derecho → Hombro → Cuello (Netter)",
    badge: "8 Niveles · Lám. 29–34, 400–437",
    summary: "Recorre continuamente los 8 niveles calibrados desde la Muñeca hasta el Cuello Derecho: Cuello (VJI/Carótida/Vago/Tiroides), Interescalénico (raíces C5–C7), Supraclavicular (Subclavia + 1.ª Costilla + Pleura), Axila/Hombro, Brazo (PICC), Codo (TAN), Antebrazo Medio y Muñeca.",
    screenEffect: "Al deslizar Slide X/Y entre la muñeca y el cuello derecho, el transductor lineal acompaña la curvatura real de la piel mostrando la ecoestructura muscular, nerviosa, vascular y ósea en tiempo real.",
  },
  struct_humerus: {
    term: "Distal Humerus (Húmero Distal · Epicóndilos y Tróclea)",
    badge: "Right Arm · Acoustic Shadow · Lám. 423–425",
    summary: "Diáfisis humeral distal con epicóndilo medial (epitróclea, detrás del cual pasa el N. Cubital), epicóndilo lateral, cóndilo y tróclea articular del codo.",
    screenEffect: "Arco cortical anterior intensamente hiperecogénico seguido de SOMBRA ACÚSTICA NEGRA posterior total.",
  },
  struct_biceps_m: {
    term: "Biceps Brachii Muscle (Músculo Bíceps Braquial)",
    badge: "Right Arm · Anterior Compartment · Lám. 419, 423",
    summary: "Músculo flexor anterior superficial del brazo; su borde medial forma el surco bicipital donde descienden la arteria braquial, venas braquiales y nervio mediano.",
    screenEffect: "Vientre muscular hipoecoico con moteado fibroadiposo brillante en «cielo estrellado» y epimisio ecogénico.",
  },
  struct_biceps_tendon: {
    term: "Distal Biceps Tendon (Tendón del Bíceps · «T» de TAN)",
    badge: "Cubital Fossa Landmark · Lám. 421, 434",
    summary: "Tendón distal robusto que se inserta en la tuberosidad del radio. En la fosa cubital marca el lado lateral de la regla TAN (de lateral a medial: Tendón – Arteria braquial – Nervio mediano).",
    screenEffect: "Óvalo/banda fibrilar muy hiperecogénico e incompresible inmediatamente lateral a la arteria braquial.",
  },
  struct_brachialis_m: {
    term: "Brachialis Muscle (Músculo Braquial Anterior)",
    badge: "Right Arm · Deep Anterior · Lám. 419, 423",
    summary: "Músculo profundo apoyado directamente sobre la cara anterior del húmero distal; forma el suelo muscular de la fosa cubital.",
    screenEffect: "Capa muscular hipoecoica en «cielo estrellado» situada entre el bíceps/paquete braquial y la cortical brillante del húmero.",
  },
  struct_triceps_m: {
    term: "Triceps Brachii Muscle (Músculo Tríceps Braquial)",
    badge: "Right Arm · Posterior Compartment · Lám. 420, 423",
    summary: "Compartimento extensor posterior del brazo detrás del húmero y de los tabiques intermusculares, insertándose en el olécranon.",
    screenEffect: "Ubicado dorsal al húmero (oculto en la sombra acústica ósea desde el abordaje anterior volar).",
  },
  struct_brachioradialis_m: {
    term: "Brachioradialis Muscle (Músculo Braquiorradial)",
    badge: "Forearm · Lateral Border · Lám. 434, 437",
    summary: "Forma el límite lateral de la fosa cubital y cubre como un techo muscular a la arteria radial y al ramo superficial del nervio radial.",
    screenEffect: "Masa muscular en el borde izquierdo (radial) del monitor inmediatamente superficial a la arteria radial.",
  },
  struct_pronator_teres_m: {
    term: "Pronator Teres (Músculo Pronador Redondo)",
    badge: "Cubital Fossa · Medial Border · Lám. 434, 437",
    summary: "Cruza oblicuamente desde el epicóndilo medial hacia el radio medio formando el límite medial de la fosa cubital; el nervio mediano pasa entre sus dos cabezas.",
    screenEffect: "Vientre muscular medial a la bifurcación braquial en el antebrazo proximal.",
  },
  struct_flexor_sup_m: {
    term: "Superficial Flexors (FDS / FCR / Palmar Largo)",
    badge: "Forearm · Superficial Flexor Plane · Lám. 435, 437",
    summary: "Plano flexor superficial anterior (flexor superficial de los dedos, flexor radial del carpo y palmar largo); forma el techo muscular sobre el nervio mediano.",
    screenEffect: "Capa muscular anterior central en «cielo estrellado»; en su fascia profunda brilla el nervio mediano.",
  },
  struct_fcu_m: {
    term: "Flexor Carpi Ulnaris (FCU · Flexor Cubital del Carpo)",
    badge: "Forearm · Medial Border · Lám. 434, 437",
    summary: "Músculo más medial del compartimento flexor anterior; cubre y protege directamente a la arteria y al nervio cubitales (ulnares).",
    screenEffect: "Referencia muscular clave en el borde derecho (ulnar) del monitor justo sobre el paquete neurovascular cubital.",
  },
  struct_flexor_deep_m: {
    term: "Deep Flexors (FDP / FPL) & Pronator Quadratus",
    badge: "Forearm & Wrist · Deep Plane · Lám. 436, 437",
    summary: "Flexor profundo de los dedos y flexor largo del pulgar apoyados sobre radio, cúbito y membrana interósea; en la muñeca se continúa con el pronador cuadrado bajo la arteria radial.",
    screenEffect: "Suelo muscular profundo bajo el nervio mediano (antebrazo) y banda transversa hipoecoica sobre el radio distal (muñeca).",
  },
  struct_flexor_tendons: {
    term: "Distal Flexor Tendons (Tendones Flexores · Túnel Carpiano)",
    badge: "Wrist · Fibrillar Echo · Lám. 434, 437",
    summary: "Tendones del FCR, FDS y FDP convergiendo hacia el túnel carpiano junto al nervio mediano bajo el retináculo flexor.",
    screenEffect: "Óvalos fibrilares hiperecogénicos compactos junto al nervio mediano en panal de abeja.",
  },
  struct_extensor_comp_m: {
    term: "Posterior Extensor Compartment (Extensores Dorsales)",
    badge: "Forearm · Dorsal Plane · Lám. 437",
    summary: "Masa muscular extensora dorsal situada detrás del radio, el cúbito y la membrana interósea.",
    screenEffect: "Visible en la ventana entre radio y cúbito detrás de la membrana interósea hiperecogénica.",
  },
  struct_cephalic_v: {
    term: "Cephalic Vein (Vena Cefálica)",
    badge: "Right Forearm · Superficial Lateral",
    summary: "Vena superficial subcutánea que asciende por el borde lateral (radial, lado del pulgar) del antebrazo derecho.",
    screenEffect: "Anecoica (negra), pared fina a ~0.7 cm de profundidad. Al aplicar Compress T se aplasta y colapsa por completo.",
  },
  struct_basilic_v: {
    term: "Basilic Vein (Vena Basílica)",
    badge: "Right Forearm · Superficial Medial",
    summary: "Vena superficial del borde medial (ulnar, lado del meñique) del antebrazo derecho; en el tercio proximal perfora la fascia braquial.",
    screenEffect: "Anecoica en el costado ulnar de la pantalla y totalmente compresible bajo presión suave del transductor.",
  },
  struct_median_cubital_v: {
    term: "Median Cubital & Median Antebrachial Vein",
    badge: "Cubital Fossa · Venipuncture",
    summary: "Puente venoso oblicuo clásico de Netter en la fosa cubital que comunica la vena cefálica con la basílica por delante de la aponeurosis bicipital.",
    screenEffect: "Vena grande, muy superficial y fácilmente compresible; ideal para diferenciar eje corto (círculo) vs eje largo (tubo al girar Rotate 90°).",
  },
  struct_median_antebrachial_v: {
    term: "Median Antebrachial Vein (Vena Mediana del Antebrazo)",
    badge: "Right Forearm · Superficial Midline · Lám. 404",
    summary: "Vena superficial subcutánea que asciende por la línea media anterior del antebrazo derecho hasta drenar en la vena mediana cubital o basílica.",
    screenEffect: "Anecoica, muy superficial y totalmente colapsable al aplicar Compress T.",
  },
  struct_deep_veins: {
    term: "Venae Comitantes (Venas Satélite Pareadas)",
    badge: "Right Forearm · Deep Paired Veins",
    summary: "Pares de venas profundas que flanquean a cada lado a la arteria braquial, radial y ulnar (patrón clásico en «ojos» a ambos lados de la arteria).",
    screenEffect: "Al presionar con Compress T, las 2 venas satélite se colapsan a los lados mientras la arteria central permanece redonda y pulsátil.",
  },
  struct_brachial_a: {
    term: "Brachial Artery (Arteria Braquial)",
    badge: "Cubital Fossa · Pulsatile Artery",
    summary: "Arteria principal del brazo en la fosa cubital (medial al tendón del bíceps y lateral al nervio mediano), justo antes de bifurcarse en radial y ulnar.",
    screenEffect: "Redonda, anecoica, de pared brillante, claramente pulsátil y resistente a la compresión.",
  },
  struct_radial_a: {
    term: "Radial Artery (Arteria Radial)",
    badge: "Right Forearm · Lateral Pulsatile",
    summary: "Rama lateral de la arteria braquial; desciende por el borde radial y se hace muy superficial en la muñeca sobre la epífisis distal del radio (pulso radial).",
    screenEffect: "Pulsátil y resistente a Compress T; acompañada por 2 venas comitantes compresibles y lateralmente por la rama superficial del nervio radial.",
  },
  struct_ulnar_a: {
    term: "Ulnar Artery (Arteria Ulnar / Cubital)",
    badge: "Right Forearm · Medial Pulsatile",
    summary: "Rama medial de la bifurcación braquial; discurre más profunda bajo los flexores y emerge medialmente junto al nervio ulnar hacia el canal de Guyon.",
    screenEffect: "Círculo anecoico pulsátil en el lado medial (ulnar) con venas comitantes colapsables a sus flancos.",
  },
  struct_median_n: {
    term: "Median Nerve (Nervio Mediano)",
    badge: "Right Forearm · Honeycomb Nerve",
    summary: "Nace medial a la arteria braquial en la fosa cubital y desciende exactamente por el eje central del antebrazo hacia el túnel carpiano.",
    screenEffect: "Óvalo hiperecogénico con punteado interno en «panal de abeja» (fascículos); NO pulsa y NO colapsa con Compress.",
  },
  struct_ulnar_n: {
    term: "Ulnar Nerve (Nervio Ulnar)",
    badge: "Right Forearm · Medial Nerve",
    summary: "Desciende por el borde medial del antebrazo acompañando a la arteria ulnar hasta el canal de Guyon.",
    screenEffect: "Estructura fascicular brillante en panal de abeja medial a la arteria ulnar; no compresible.",
  },
  struct_radial_n: {
    term: "Superficial Radial Nerve (Nervio Radial)",
    badge: "Right Forearm · Lateral Nerve",
    summary: "Rama sensitiva superficial que acompaña lateralmente a la arteria radial bajo el músculo braquiorradial.",
    screenEffect: "Pequeño óvalo hiperecogénico fascicular inmediatamente lateral a la arteria radial.",
  },
  struct_radius: {
    term: "Radius (Radio · Hueso Lateral)",
    badge: "Right Forearm · Acoustic Shadow",
    summary: "Hueso lateral (lado del pulgar) del antebrazo derecho: cuello proximal angosto y epífisis distal ancha en la muñeca (bajo la arteria radial).",
    screenEffect: "Cortical anterior blanca muy brillante seguida de SOMBRA ACÚSTICA NEGRA posterior total.",
  },
  struct_ulna: {
    term: "Ulna (Cúbito · Hueso Medial)",
    badge: "Right Forearm · Acoustic Shadow",
    summary: "Hueso medial (lado del meñique) del antebrazo derecho: voluminoso en el codo y delgado hacia la muñeca.",
    screenEffect: "Proyecta un arco cortical hiperecogénico intenso y sombra acústica negra en el lado ulnar del monitor.",
  },
  struct_interosseous_mem: {
    term: "Interosseous Membrane (Membrana Interósea)",
    badge: "Right Forearm · Deep Plane",
    summary: "Lámina fibrosa que une los bordes interóseos del radio y del cúbito separando el compartimento flexor anterior del extensor posterior.",
    screenEffect: "Línea ecogénica profunda tensada entre las sombras acústicas del radio y del cúbito.",
  },
  struct_ijv: {
    term: "Superficial Veins · Right Forearm (Netter)",
    badge: "Layer 2 · Compressible Veins",
    summary: "Red venosa superficial del antebrazo derecho (cefálica, basílica y mediana cubital) + venas comitantes profundas.",
    screenEffect: "Anecoicas (negras) y altamente compresibles: con Compress T colapsan por completo diferenciándose de las arterias.",
  },
  struct_cca: {
    term: "Brachial, Radial & Ulnar Arteries (Netter)",
    badge: "Layer 2 · Pulsatile Arteries",
    summary: "Árbol arterial real del antebrazo derecho con bifurcación braquial en fosa cubital y pulso radial distal.",
    screenEffect: "Redondas, pulsátiles con cada latido y resistentes a la compresión del transductor.",
  },
  struct_trachea: {
    term: "Tráquea Cervical (Anillos Cartilaginosos y Aire · Netter Lám. 34)",
    badge: "Neck Midline · Air Artifact",
    summary: "Conducto aéreo en la línea media cervical medial al lóbulo tiroideo derecho y a la arteria carótida común.",
    screenEffect: "Arco hiperecogénico brillante anterior con artefactos de reverberación aérea y sombra sucia posterior.",
  },
  struct_clavicle: {
    term: "Clavícula Derecha (Netter Lám. 405)",
    badge: "Shoulder / Subclavian · Bone Shadow",
    summary: "Hueso en forma de S que cruza por delante de los vasos subclavios y separa la fosa supraclavicular del espacio infraclavicular.",
    screenEffect: "Cortical anterior blanca intensa con sombra acústica negra completa detrás.",
  },
  struct_scapula: {
    term: "Escápula Derecha (Glena, Coracoides y Acromion · Netter Lám. 405–406)",
    badge: "Shoulder · Bone Landmark",
    summary: "Cintura escapular posterior con cavidad glenoidea, acromion superior y apófisis coracoides anterior (inserción de pectoral menor y coracobraquial).",
    screenEffect: "Referencia ósea profunda posterior en hombro y axila.",
  },
  struct_first_rib: {
    term: "Primera Costilla Derecha (Netter Lám. 32)",
    badge: "Supraclavicular · Protective Floor",
    summary: "Arco óseo directamente inferior a la arteria subclavia y al plexo braquial en la fosa supraclavicular, protegiendo la cúpula pleural.",
    screenEffect: "Línea cortical blanca brillante con sombra acústica negra exactamente debajo de la arteria subclavia y el plexo.",
  },
  struct_cervical_vertebrae: {
    term: "Columna Cervical C4–C7 (Tubérculo de Chassaignac C6 · Netter Lám. 18)",
    badge: "Neck Deep · Bone Shadow",
    summary: "Cuerpos vertebrales y apófisis transversas cervicales profundas a la carótida y a los músculos escalenos.",
    screenEffect: "Arcos corticales profundos con sombra acústica posterior en cuello e interescalénico.",
  },
  struct_pleural_dome: {
    term: "Cúpula Pleural Derecha (Vértice Pulmonar · Netter Lám. 32)",
    badge: "Supraclavicular · Pleural Line + A-Lines",
    summary: "Ápice pulmonar derecho inmediatamente profundo a la primera costilla y medial/inferior a la arteria subclavia.",
    screenEffect: "Línea pleural hiperecogénica brillante seguida de reverberaciones horizontales (líneas A); límite crítico de seguridad en bloqueos supraclaviculares.",
  },
  struct_thyroid_gland: {
    term: "Lóbulo Tiroideo Derecho (Netter Lám. 34, 74)",
    badge: "Right Neck · Glandular Parenchyma",
    summary: "Parénquima glandular homogéneo situado medial a la arteria carótida común y lateral a la tráquea.",
    screenEffect: "Ecoestructura parenquimatosa homogénea gris-clara inconfundible en el lado medial del cuello.",
  },
  struct_deltoid_m: {
    term: "Músculo Deltoides (Netter Lám. 409)",
    badge: "Shoulder · Lateral Cap",
    summary: "Músculo voluminoso que envuelve la cabeza y tercio proximal del húmero, bordeando lateralmente el surco deltopectoral.",
    screenEffect: "Vientre muscular hipoecoico con moteado fascicular cubriendo el borde lateral del hombro.",
  },
  struct_coracobrachialis_m: {
    term: "Músculo Coracobraquial (Netter Lám. 419)",
    badge: "Axilla · MCN Landmark",
    summary: "Músculo medial del brazo proximal originado en la coracoides y atravesado directamente por el nervio musculocutáneo.",
    screenEffect: "Vientre muscular adyacente lateralmente a la arteria axilar con el nervio musculocutáneo brillante en su interior.",
  },
  struct_pectoralis_m: {
    term: "Pectoral Mayor y Menor (Netter Lám. 409, 412)",
    badge: "Axilla / Infraclavicular · Anterior Roof",
    summary: "Forman la pared anterior de la axila y el techo muscular sobre la arteria y vena axilares y los fascículos del plexo.",
    screenEffect: "Dos capas musculares superficiales con plano fascial brillante entre pectoral mayor y menor.",
  },
  struct_scm_m: {
    term: "Esternocleidomastoideo (ECM · Netter Lám. 29, 34)",
    badge: "Right Neck · Jugular Roof",
    summary: "Músculo superficial del cuello con cabezas esternal y clavicular que forma el techo triangular clásico sobre la vena yugular interna.",
    screenEffect: "Banda muscular triangular hipoecoica inmediatamente superficial a la V. Yugular Interna y a los escalenos.",
  },
  struct_scalene_ant_m: {
    term: "Músculo Escaleno Anterior (Netter Lám. 31)",
    badge: "Interscalene · Medial Wall",
    summary: "Forma la pared medial del surco interescalénico; el nervio frénico desciende sobre su cara anterior y la vena subclavia pasa por delante.",
    screenEffect: "Óvalo muscular profundo al ECM medial a las raíces del plexo braquial.",
  },
  struct_scalene_mid_m: {
    term: "Músculo Escaleno Medio (Netter Lám. 31, 32)",
    badge: "Interscalene · Lateral Wall",
    summary: "Forma el borde lateral del surco interescalénico conteniendo las raíces C5–C7 del plexo braquial.",
    screenEffect: "Vientre muscular hipoecoico lateral al «semáforo» del plexo braquial.",
  },
  struct_ijv_v: {
    term: "Vena Yugular Interna Derecha (VJI · Netter Lám. 34)",
    badge: "Right Neck · Central Access Vein",
    summary: "Gran vena ovalada situada anterolateral a la arteria carótida común bajo el músculo ECM; acceso venoso central clásico.",
    screenEffect: "Lumen anecoico ovalado de pared fina que COLAPSA completamente con compresión suave [T] Compress.",
  },
  struct_ejv_v: {
    term: "Vena Yugular Externa Derecha (Netter Lám. 29)",
    badge: "Right Neck · Superficial Vein",
    summary: "Vena superficial subcutánea que cruza sobre el ECM para drenar en la vena subclavia.",
    screenEffect: "Pequeña vena superficial muy compresible justo bajo la piel cervical.",
  },
  struct_axillary_subclavian_v: {
    term: "Vena Axilar y Subclavia Derecha (Netter Lám. 412)",
    badge: "Axilla / Subclavian · Compressible Vein",
    summary: "Colector venoso profundo medial y anterior a la arteria axilar/subclavia; recibe a la basílica, cefálica y braquiales.",
    screenEffect: "Vaso anecoico ovalado compresible con flujo venoso azul continuo en Doppler Color.",
  },
  struct_cca_a: {
    term: "Arteria Carótida Común Derecha (Netter Lám. 34)",
    badge: "Right Neck · Pulsatile Artery",
    summary: "Arteria redonda de pared gruesa situada medial y ligeramente profunda a la V. Yugular Interna, lateral al tiroides.",
    screenEffect: "Círculo anecoico pulsátil, resistente a la compresión, con flujo Doppler rojo de alta velocidad.",
  },
  struct_axillary_subclavian_a: {
    term: "Arteria Subclavia y Axilar Derecha (Netter Lám. 32, 412)",
    badge: "Supraclavicular / Axilla · Pulsatile Artery",
    summary: "Continúa desde el tronco braquiocefálico sobre la 1.ª costilla, bajo la clavícula y por la axila hasta la arteria braquial.",
    screenEffect: "Vaso redondo pulsátil no compresible rodeado por los troncos (supraclavicular) y fascículos (axila) del plexo braquial.",
  },
  struct_brachial_plexus_n: {
    term: "Plexo Braquial Derecho (C5–T1 → Troncos → Fascículos · Netter Lám. 32, 416)",
    badge: "Neck → Axilla · Honeycomb Nerves",
    summary: "Raíces C5–C7 en «semáforo» interescalénico, troncos en «racimo de uvas» supraclavicular y fascículos rodeando la arteria axilar hasta los nervios del brazo.",
    screenEffect: "Nódulos fasciculares brillantes en panal de abeja, no compresibles y sin flujo Doppler Color.",
  },
  struct_vagus_n: {
    term: "Nervio Vago Derecho (X · Vaina Carotídea · Netter Lám. 34)",
    badge: "Right Neck · Carotid Sheath",
    summary: "Desciende dentro de la vaina carotídea exactamente en el ángulo posterior entre la V. Yugular Interna y la A. Carótida Común.",
    screenEffect: "Pequeño óvalo ecogénico posterior entre carótida y yugular.",
  },
  struct_phrenic_n: {
    term: "Nervio Frénico Derecho (Netter Lám. 31, 32)",
    badge: "Interscalene · Anterior Scalene Face",
    summary: "Nervio fino que cruza oblicuamente sobre la superficie anterior del músculo escaleno anterior hacia el diafragma.",
    screenEffect: "Pequeña estructura hiperecogénica superficial sobre la fascia anterior del escaleno anterior.",
  },
  struct_esophagus: {
    term: "Esófago Cervical (Netter Lám. 34, 65)",
    badge: "Right Neck · Posterior Visceral",
    summary: "Conducto muscular colapsable situado detrás de la tráquea y medial al lóbulo tiroideo.",
    screenEffect: "Estructura ovalada estratificada («en diana») profunda a la tráquea.",
  },
  struct_carpus_bones: {
    term: "Carpo y Metacarpianos (Mano Derecha · Netter Lám. 440)",
    badge: "Wrist / Hand · Bone Shadow",
    summary: "Arco óseo carpiano y metacarpianos que forman el suelo rígido del túnel carpiano y esqueleto de la palma.",
    screenEffect: "Cortical brillante profunda con sombra acústica negra bajo los tendones flexores.",
  },
  struct_joint_cartilage: {
    term: "Labrum Glenoideo, Cartílago del Codo y TFCC (Netter Lám. 408, 425)",
    badge: "Joints · Hyaline & Fibrocartilage",
    summary: "Superficies cartilaginosas del hombro (labrum glenoideo), codo (tróclea/cóndilo) y muñeca (fibrocartílago triangular).",
    screenEffect: "Banda fina anecoica/hipoecoica homogénea pegada a la cortical ósea articular.",
  },
  struct_scalene_post_m: {
    term: "Músculo Escaleno Posterior (Netter Lám. 31)",
    badge: "Neck Deep · Scalene Group",
    summary: "Escaleno más posterior y profundo, insertándose en la 2.ª costilla detrás del escaleno medio.",
    screenEffect: "Vientre muscular hipoecoico profundo y posterolateral al escaleno medio.",
  },
  struct_omohyoid_m: {
    term: "Músculo Omohioideo (Netter Lám. 29)",
    badge: "Neck / Supraclavicular · Landmark",
    summary: "Músculo infrahioideo digástrico que cruza oblicuamente sobre la V. Yugular Interna y la fosa supraclavicular.",
    screenEffect: "Pequeña banda muscular ovalada superficial a la VJI y al plexo supraclavicular.",
  },
  struct_infrahyoid_m: {
    term: "Músculos Infrahioideos (Esternohioideo / Esternotiroideo · Netter Lám. 34)",
    badge: "Right Neck · Anterior Thyroid Strap",
    summary: "Músculos acintados delgados que cubren directamente la cara anterior del lóbulo tiroideo.",
    screenEffect: "Cinta muscular hipoecoica delgada justo delante del parénquima tiroideo homogéneo.",
  },
  struct_rotator_cuff_m: {
    term: "Manguito Rotador y Pared Axilar Posterior (Netter Lám. 410–411)",
    badge: "Shoulder · Rotator Cuff",
    summary: "Supraespinoso, infraespinoso, subescapular, redondo menor, redondo mayor y dorsal ancho rodeando la articulación glenohumeral.",
    screenEffect: "Capas musculares profundas que forman la pared posterior del hombro y la axila.",
  },
  struct_supinator_m: {
    term: "Músculo Supinador (Netter Lám. 432)",
    badge: "Proximal Forearm · PIN Tunnel",
    summary: "Envuelve el tercio proximal del radio; el ramo interóseo posterior del nervio radial lo atraviesa por la arcada de Frohse.",
    screenEffect: "Vientre muscular profundo rodeando el cuello del radio en el antebrazo proximal.",
  },
  struct_hand_muscles_m: {
    term: "Eminencias Tenar e Hipotenar (Mano Derecha · Netter Lám. 446)",
    badge: "Right Hand · Intrinsic Muscles",
    summary: "Masas musculares intrínsecas del pulgar (tenar, lateral −X) y del meñique (hipotenar, medial +X).",
    screenEffect: "Vientres musculares superficiales en la palma a ambos lados del túnel carpiano.",
  },
  struct_vertebral_a: {
    term: "Arteria Vertebral y Tronco Tirocervical (Netter Lám. 32)",
    badge: "Neck Deep · Pulsatile Artery",
    summary: "Primera rama de la subclavia; asciende por los forámenes transversos de C6 a C1.",
    screenEffect: "Pequeña arteria pulsátil profunda junto a las apófisis transversas cervicales (C6).",
  },
  struct_palmar_arches_a: {
    term: "Arcos Palmares Superficial y Profundo (Netter Lám. 445)",
    badge: "Right Hand · Arterial Anastomosis",
    summary: "Anastomosis vasculares en la palma derecha que conectan las arterias radial y cubital (fundamento de la prueba de Allen).",
    screenEffect: "Pequeños vasos arteriales pulsátiles en la palma distal al túnel carpiano.",
  },
  struct_pericardium: {
    term: "Pericardium (Saco Pericárdico · Netter Lám. 4)",
    badge: "Layer 2 · Fibrous Sac",
    summary: "Membrana fibrosa densa que envuelve al corazón real y se fusiona inferiormente con el diafragma.",
    screenEffect: "Línea blanca brillante rodeando el miocardio (referencia posterior clásica en PLAX).",
  },
  struct_coronary_sinus: {
    term: "Coronary Sinus (Seno Coronario · Netter Lám. 3, 5, 6)",
    badge: "Layer 2 · PLAX Landmark",
    summary: "Colector venoso cardíaco en el surco auriculoventricular posterior izquierdo que drena en la aurícula derecha.",
    screenEffect: "Pequeño círculo anecoico en el surco AV posterior justo delante de la aorta descendente; clave en PLAX para distinguir derrame pericárdico vs pleural.",
  },
  struct_moderator_band: {
    term: "Moderator Band (Trabécula Septomarginal · Netter Lám. 9, 13)",
    badge: "Layer 2 · RV Identifier",
    summary: "Banda muscular que cruza la cavidad del ventrículo derecho desde el septo hacia el músculo papilar anterior (conduce la rama derecha del haz de His).",
    screenEffect: "Banda ecogénica característica en el tercio apical del VD que permite identificar morfológicamente al VD en A4C.",
  },
  struct_diaphragm: {
    term: "Diaphragm Dome (Cúpula Diafragmática · Netter Lám. 2, 4)",
    badge: "Layer 2 · Subcostal Landmark",
    summary: "Lámina musculotendinosa que separa el saco pericárdico superior del parénquima hepático inferior (hemidiafragma derecho más alto).",
    screenEffect: "Arco lineal hiperecogénico muy brillante entre el hígado y el corazón en ventana subxifoidea y posterior en PLAX.",
  },
  struct_lungs: {
    term: "Pleural Lung Margins (Pulmones y Escotadura Cardíaca · Netter Lám. 1, 5)",
    badge: "Layer 2 · Air Artifact",
    summary: "Bordes pulmonares derecho e izquierdo que rodean el mediastino dejando una estrecha ventana libre de aire en el 3.º–5.º EIC izquierdo.",
    screenEffect: "El aire pulmonar refleja el haz y crea una cortina gris de artefacto si desplazas el transductor fuera de la ventana acústica.",
  },
  struct_liver: {
    term: "Anatomical Liver (Hígado Completo · 8 Segmentos Couinaud)",
    badge: "Layer 2 · AngioTAC Real",
    summary: "Parénquima hepático anatómico bajo el diafragma (ventana acústica subcostal). Con «Venas Hígado» activo se vuelve semitransparente en 3D para revelar su árbol vascular completo.",
    screenEffect: "Ecoestructura gris homogénea atravesada por venas suprahepáticas (pared fina) y sistema porta (pared brillante de Glisson).",
  },
  struct_hepatic_vein_left: {
    term: "Vena Hepática Izquierda (Suprahepática · Seg. II–III)",
    badge: "Layer 2 · Drenaje a VCI",
    summary: "Completa la confluencia de las 3 venas suprahepáticas (Derecha, Media e Izquierda) soldada a la VCI retrohepática. Separa los segmentos II/III de IVa/IVb.",
    screenEffect: "Tubo anecoico de pared muy fina (sin halo blanco) que converge hacia la VCI en cortes subcostales; flujo Doppler trifásico (VExUS).",
  },
  struct_portal_vein: {
    term: "Sistema Venoso Portal (Vena Porta + Ramas D/I)",
    badge: "Layer 2 · Vaina de Glisson",
    summary: "Tronco portal principal entrando por el hilio hepático y bifurcándose hacia los 8 segmentos de Couinaud (ramas derechas anterior/posterior y rama izquierda con receso de Rex).",
    screenEffect: "Luz anecoica rodeada por una PARED HIPERECOICA BRILLANTE (vaina fibrosa de Glisson), signo clave para diferenciarla de las venas suprahepáticas.",
  },
  struct_hepatic_artery: {
    term: "Arteria Hepática Propia (Tríada Portal)",
    badge: "Layer 2 · Signo Mickey Mouse",
    summary: "Asciende anterior y medial a la vena porta formando junto al colédoco la tríada portal clásica.",
    screenEffect: "Pequeño vaso redondeado pulsátil pegado al borde anterior de la vena porta en cortes subcostales.",
  },
  struct_bile_duct: {
    term: "Colédoco / Conducto Hepático Común",
    badge: "Layer 2 · Tríada Portal",
    summary: "Vía biliar extrahepática situada anterior y lateral a la vena porta formando la «oreja» derecha del signo de Mickey Mouse.",
    screenEffect: "Pequeño tubo anecoico (< 6 mm normal) de paredes finas ecogénicas anterior a la vena porta, sin señal Doppler color.",
  },
  struct_gallbladder: {
    term: "Vesícula Biliar (Fosa Vesicular · Seg. IVb–V)",
    badge: "Layer 2 · Vía Biliar",
    summary: "Saco piriforme alojado en la cara visceral inferior del hígado sobre la línea de Cantlie (entre segmentos IVb y V).",
    screenEffect: "Estructura piriforme intensamente anecoica (negra) con pared lisa delgada y refuerzo acústico posterior.",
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
    term: "Cardiac Valves (Mitral / Aortic / Tricuspid / Pulm · Netter Lám. 216)",
    badge: "Layer 2 · Diastole / Systole",
    summary: "Velos fibrosos reales animados en contrafase fisiológica: en sístole cierran mitral/tricúspide y abren aórtica/pulmonar; en diástole abren AV («boca de pez») y cierran sigmoideas.",
    screenEffect: "Estructuras lineales blancas muy brillantes abriendo y cerrando en vivo dentro de las cavidades anecoicas.",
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

  // === MINDRAY TE7 CONSOLE MECHANICS (01–05) ===
  te7_presets: {
    term: "Presets Clínicos Mindray TE7 (MI / TI)",
    badge: "Mecánica 01 · Seguridad ALARA",
    summary: "Aplica configuraciones calibradas por órgano (Vascular, Cardíaco, Pulmón, Abdomen, Ocular) respetando límites de seguridad acústica FDA (Ocular MI ≤ 0.23).",
    screenEffect: "Ajusta potencia acústica, rango dinámico, frecuencia, filtros e índices térmicos/mecánicos (MI, TIS, TIB, TIC) en un solo clic.",
  },
  te7_power: {
    term: "Acoustic Power (% · Potencia de Salida)",
    badge: "Mecánica 01 · ALARA",
    summary: "Regula la amplitud real del pulso eléctrico enviado a los cristales (principio ALARA: mínimo necesario para una imagen diagnóstica).",
    screenEffect: "Bajar Power reduce el Índice Mecánico (MI) y Térmico (TI) y el brillo global; en Ocular se limita automáticamente.",
  },
  te7_tgc_mode: {
    term: "TGC 8 Bandas TE7 ↔ 3 Bandas Clásico",
    badge: "Mecánica 03 · Compensación por Profundidad",
    summary: "Alterna entre la curva fina de 8 bandas táctiles del Mindray TE7 (Z1 superficial a Z8 profundo) y el ajuste rápido de 3 zonas (Near / Mid / Far).",
    screenEffect: "Desliza verticalmente sobre las 8 bandas para dibujar una curva suave que equilibre el brillo a cada centímetro.",
  },
  te7_itouch: {
    term: "iTouch (Auto-Optimización Instantánea)",
    badge: "Mecánica 03 · 1 Toque",
    summary: "Analiza la distribución real de ecos y calcula automáticamente Ganancia B, curva TGC de 8 bandas y Escala/Base óptima en Doppler PW.",
    screenEffect: "Homogeneiza el brillo desde la superficie hasta el campo lejano y centra el espectro Doppler sin aliasing en 1 clic.",
  },
  te7_filters: {
    term: "Filtros TE7 (PSH · iClear · iBeam · Persist)",
    badge: "Mecánica 03 · Procesado de Imagen",
    summary: "Suite de post-procesado clínico para limpiar reverberaciones, suavizar speckle y mejorar bordes tisulares.",
    screenEffect: "Útil en vascular/cardíaco; recuerda APAGAR iBeam en Eco Pulmonar para no alterar artefactos diagnósticos (Líneas A/B).",
  },
  te7_psh: {
    term: "PSH · Armónicos de Inversión de Fase",
    badge: "Filtro TE7 · Contraste",
    summary: "Envía dos pulsos en fase opuesta para cancelar la frecuencia fundamental y conservar los armónicos generados por el tejido.",
    screenEffect: "Limpia reverberaciones del campo cercano, oscurece la sangre dentro de cavidades/vasos y perfila mejor paredes y válvulas.",
  },
  te7_iclear: {
    term: "iClear (Reducción Adaptativa de Speckle 0–7)",
    badge: "Filtro TE7 · Suavizado",
    summary: "Detecta bordes anatómicos reales mientras suaviza el granulado (speckle) dentro de zonas homogéneas.",
    screenEffect: "Valores altos (4–7) dan una imagen más cremosa y continua; valores bajos (0–2) preservan la textura granular cruda.",
  },
  te7_ibeam: {
    term: "iBeam (Compound Espacial 0–3)",
    badge: "Filtro TE7 · Multi-ángulo",
    summary: "Combina barridos desde múltiples ángulos para reforzar bordes curvos y atenuar sombras laterales.",
    screenEffect: "Mejora la nitidez de paredes vasculares y nervios, pero borra/duplica artefactos pulmonares (en pulmón debe ir en 0).",
  },
  te7_persist: {
    term: "Persistence (Promedio Temporal 0–7)",
    badge: "Filtro TE7 · Temporal",
    summary: "Promedia cuadros consecutivos en el tiempo para reducir el ruido aleatorio cuadro a cuadro.",
    screenEffect: "En tejidos lentos suaviza la imagen; en válvulas cardíacas rápidas usa valores bajos (0–2) para evitar estelas borrosas.",
  },
  te7_lock10: {
    term: "Bloqueo Táctil 10 s (Desinfección TE7)",
    badge: "Seguridad Clínica",
    summary: "Bloquea todos los controles táctiles del monitor durante 10 segundos para limpiar la pantalla con toallita desinfectante sin alterar parámetros.",
    screenEffect: "Muestra cuenta regresiva en el monitor mientras el escaneo continúa intacto.",
  },
  te7_cine: {
    term: "ECG Sincronizado + Cine Loop (Freeze)",
    badge: "Mecánica 02 · Revisión Cuadro a Cuadro",
    summary: "Al pulsar Freeze congela la imagen y te permite retroceder o avanzar cuadro a cuadro sobre los últimos latidos sincronizados con la onda ECG verde.",
    screenEffect: "Clave para elegir exactamente fin de diástole (onda R) o mesosístole antes de medir cavidades o TSVI.",
  },
  te7_mmode: {
    term: "Modo M Real & Free Xros M (Anatómico)",
    badge: "Mecánica 04 · Alta Resolución Temporal",
    summary: "Muestra en split B + M el desplazamiento milimétrico en función del tiempo a lo largo de la línea verde del cursor M.",
    screenEffect: "Ideal para medir TAPSE, MAPSE, apertura valvular, colapso de VCI y signo de la orilla de playa pulmonar.",
  },
  te7_freexros: {
    term: "Free Xros M (Modo M Anatómico 0–360°)",
    badge: "Mecánica 04 · Rotación Libre",
    summary: "Desbloquea la rotación libre del cursor M (0–360°) para alinearlo perpendicularmente a un tabique o anillo oblicuo sin mover la sonda.",
    screenEffect: "Corrige el error angular cuando el corazón o el vaso no quedan verticales bajo el transductor.",
  },
  te7_msweep: {
    term: "Velocidad de Barrido Modo M (25–150 mm/s)",
    badge: "Mecánica 04 · Escala Temporal",
    summary: "Controla qué tan rápido corre horizontalmente el trazo M.",
    screenEffect: "25–50 mm/s muestra varios ciclos respiratorios (ideal VCI/pulmón); 100–150 mm/s estira cada latido para medir pendientes finas.",
  },
  te7_msplit: {
    term: "Proporción Split B + M (2:1 · 1:1 · 1:2)",
    badge: "Mecánica 04 · Encuadre",
    summary: "Reparte el espacio del monitor entre la imagen 2D superior (Modo B) y el barrido inferior (Modo M).",
    screenEffect: "Usa 1:2 para priorizar el trazo M al medir o 2:1 para mantener amplia referencia anatómica 2D.",
  },
  te7_pw: {
    term: "Doppler Espectral PW / HPRF / CW + Gate Móvil [=]",
    badge: "Mecánica 05 · Velocidad, VTI y Gasto Cardíaco",
    summary: "Activa el espectro Doppler real en split B + PW/CW. Puedes arrastrar directamente el Gate [=] sobre el monitor 2D para medir velocidad exacta en TSVI, aorta o vasos.",
    screenEffect: "PW selecciona profundidad exacta (ventana espectral limpia, puede hacer aliasing); CW mide velocidades muy altas sin límite de Nyquist.",
  },
  te7_pw_snap: {
    term: "🎯 Centrar Gate en TSVI (−5 mm de Válvula Aórtica)",
    badge: "Mecánica 05 · Óptimo ASE",
    summary: "Coloca automáticamente el volumen muestra [=] a 5 mm proximal a las valvas aórticas en el centro del TSVI.",
    screenEffect: "Obtiene envolvente laminar hueca con clic de cierre aórtico sin aceleración pre-valvular.",
  },
  te7_pw_sv: {
    term: "Ancho de Volumen Muestra (Gate SV · 2–12 mm)",
    badge: "Mecánica 05 · Resolución Espacial",
    summary: "Define el tamaño axial de la cajita [=] que escucha los glóbulos rojos (estándar ASE TSVI: 3–5 mm).",
    screenEffect: "Gate pequeño (3–4 mm) da espectro limpio con ventana negra interna; Gate grande (8–12 mm) ensancha y rellena el espectro.",
  },
  te7_pw_scale: {
    term: "Escala de Velocidad / PRF (cm/s) & Aliasing",
    badge: "Mecánica 05 · Límite de Nyquist",
    summary: "Ajusta la Frecuencia de Repetición de Pulsos (PRF) que fija la velocidad máxima medible antes de que la onda se corte y aparezca al revés (aliasing).",
    screenEffect: "Sube PRF+ si la punta del espectro se corta por aliasing; bájala con PRF− para ampliar flujos lentos.",
  },
  te7_pw_base: {
    term: "Línea de Base Espectral (Baseline Shift)",
    badge: "Mecánica 05 · Encuadre Doppler",
    summary: "Desplaza verticalmente la línea del 0 cm/s hacia arriba o abajo para dar más recorrido al flujo predominante.",
    screenEffect: "En A5C (flujo que se aleja, negativo) sube la línea de base para aprovechar casi toda la altura sin aliasing.",
  },
  te7_pw_wf: {
    term: "Filtro de Pared (Wall Filter · Hz)",
    badge: "Mecánica 05 · Limpieza de Baja Frecuencia",
    summary: "Elimina las señales muy lentas e intensas producidas por el movimiento de la pared miocárdica o valvular.",
    screenEffect: "Demasiado alto borra el inicio/fin real del VTI; demasiado bajo deja ruido brillante pegado a la línea de base.",
  },
  te7_pw_audio: {
    term: "Audio Doppler Estéreo en Tiempo Real",
    badge: "Mecánica 05 · Acústica Clínica",
    summary: "Sintetiza el sonido audible proporcional al desplazamiento Doppler (tono agudo = alta velocidad; tono grave = flujo laminar lento).",
    screenEffect: "El oído experto detecta turbulencias, chasquidos valvulares y máxima alineación antes incluso de mirar los números.",
  },
  te7_pw_scenarios: {
    term: "Escenarios Hemodinámicos Doppler Reales",
    badge: "Mecánica 05 · Casos Clínicos",
    summary: "Cambia la fisiología real del flujo cardíaco (Normal, Bajo Gasto, Estenosis Aórtica, Fibrilación Auricular, Insuficiencia Aórtica).",
    screenEffect: "Transforma en vivo Vmax, VTI, gradiente (4v²), aliasing en PW y forma del chorro en Color Doppler.",
  },
  te7_telemetry: {
    term: "Telemetría Acústica en Vivo (MHz · PSF · PRF · MI)",
    badge: "Física Real",
    summary: "Resume la frecuencia activa, resolución puntual (PSF axial × lateral), frecuencia de repetición de pulsos (PRF) e Índice Mecánico (MI).",
    screenEffect: "Se actualiza en tiempo real al cambiar transductor, profundidad, potencia o preset clínico.",
  },

  // === LAB 4 · ATLAS 252 (CUELLO, PLEXO, AXILA, HÍGADO) ===
  atlas_cut_supraclav: {
    term: "Corte Supraclavicular Oblicuo (Plexo Braquial)",
    badge: "Lab 4 · Atlas 252",
    summary: "Fosa supraclavicular sobre la clavícula mirando en dirección caudal hacia la 1.ª costilla y cúpula pleural.",
    screenEffect: "Arteria subclavia anecoica pulsátil sobre la 1.ª costilla con los troncos del plexo superolaterales («racimo de uvas») y pleura profunda.",
  },
  atlas_cut_interscalene: {
    term: "Corte Interescalénico C6 («Semáforo»)",
    badge: "Lab 4 · Atlas 252",
    summary: "Cara lateral del cuello a nivel C6 entre los músculos escaleno anterior y escaleno medio.",
    screenEffect: "Raíces C5, C6 y C7 alineadas verticalmente como 3 círculos hipoecoicos («semáforo») entre ambos escalenos bajo el ECM.",
  },
  atlas_cut_jugular: {
    term: "Corte Yugular Interna y Carótida Común",
    badge: "Lab 4 · Acceso Venoso Central",
    summary: "Triángulo cervical anterior (nivel medio del cuello) visualizando la vaina carotídea bajo el ECM.",
    screenEffect: "Vena Yugular Interna anterolateral (grande y colapsable con Compress) junto a la Arteria Carótida Común medial (redonda y pulsátil).",
  },
  atlas_cut_infraclav: {
    term: "Corte Infraclavicular (Fascículos del Plexo)",
    badge: "Lab 4 · Atlas 252",
    summary: "Bajo el tercio lateral de la clavícula, profundo a los músculos pectoral mayor y pectoral menor.",
    screenEffect: "Arteria y vena axilares rodeadas por los 3 fascículos (lateral a las 9 h, posterior a las 6 h, medial a las 3 h) con pleura profunda.",
  },
  atlas_cut_axilla: {
    term: "Corte Axilar (Ramas Terminales + Vasos)",
    badge: "Lab 4 · Bloqueo Axilar",
    summary: "Pliegue axilar alto con brazo en abducción, evaluando la arteria axilar y los 4 nervios terminales.",
    screenEffect: "Mediano, cubital y radial alrededor de la arteria axilar; musculocutáneo separado dentro del músculo coracobraquial.",
  },
  atlas_cut_hepatic: {
    term: "Corte Subcostal · Venas Suprahepáticas",
    badge: "Lab 4 · Hígado & VExUS",
    summary: "Corte subcostal oblicuo apuntando hacia el diafragma para ver la confluencia de las 3 venas hepáticas (D, M, I) en la VCI.",
    screenEffect: "Patrón clásico en «conejo Playboy» convergiendo a la VCI retrohepática, con paredes finas (sin vaina brillante de Glisson).",
  },
  atlas_cut_portal: {
    term: "Corte Hilio Hepático · Vena Porta y Tríada",
    badge: "Lab 4 · Signo Mickey Mouse",
    summary: "Plano oblicuo sobre el hilio hepático mostrando la vena porta principal y su bifurcación con arteria hepática y colédoco.",
    screenEffect: "Vena porta de pared hiperecoica brillante (Glisson) con arteria hepática (medial) y colédoco (lateral) formando las «orejas».",
  },
  atlas_cut_ruq: {
    term: "Cuadrante Superior Derecho · Espacio de Morison",
    badge: "Lab 4 · Protocolo eFAST",
    summary: "Línea axilar media/posterior derecha mostrando la interfase entre el lóbulo hepático derecho y el riñón derecho.",
    screenEffect: "El receso hepatorrenal (Morison) es el sitio más declive en supino para detectar líquido libre anecoico; encima se ve diafragma y pleura.",
  },
  atlas_reg_neck: {
    term: "Región Cuello y Plexo Braquial (43 estructuras)",
    badge: "Capa Atlas 252",
    summary: "Muestra u oculta vértebras C4–C7, 1.ª costilla, ECM, escalenos, tiroides, tráquea, esófago, cúpula pleural, vago, frénico y plexo braquial completo.",
    screenEffect: "Filtra las mallas cervicales tanto en el visor 3D como en el corte 2D en vivo.",
  },
  atlas_reg_arm: {
    term: "Región Brazo y Hombro (54 estructuras)",
    badge: "Capa Atlas 252",
    summary: "Muestra u oculta huesos, músculos del hombro/manguito rotador, brazo, antebrazo, mano, tendones y fascias derechas.",
    screenEffect: "Permite aislar solo vasos y nervios o evaluar su relación exacta con músculos y huesos.",
  },
  atlas_reg_liver: {
    term: "Región Hígado, Portal y Biliar (68 estructuras)",
    badge: "Capa Atlas 252",
    summary: "Incluye lóbulos hepáticos, 9 volúmenes de Couinaud (I–VIII), VCI retrohepática, venas suprahepáticas, árbol portal completo, vía biliar, vesícula, riñón y Morison.",
    screenEffect: "Ideal para practicar cortes subcostales, tríada portal y anatomía segmentaria.",
  },
  atlas_reg_vasc: {
    term: "Árbol Arterial y Venoso Sistémico (42 vasos)",
    badge: "Capa Atlas 252",
    summary: "Conecta arco aórtico, troncos supraaórticos, ejes subclavio-axilar-braquial-radial/ulnar, aorta abdominal/celíaco/renales y retorno venoso hacia VCS.",
    screenEffect: "Cada vaso responde con flujo Color Doppler BART fisiológico según su dirección real.",
  },
  atlas_reg_heart: {
    term: "Corazón NIH Real + Grandes Vasos (45 estructuras)",
    badge: "Capa Atlas 252 · Mallas A + B",
    summary: "Combina las 18 mallas auditadas del corazón NIH HRA v1.3 con pericardio, diafragma, coronarias, cuerdas tendinosas y grandes vasos.",
    screenEffect: "Mantiene continuidad anatómica directa entre corazón, cuello e hígado.",
  },
  atlas_reg_thorax: {
    term: "Parrilla Costal y Esternón AngioTAC (4 mallas A-ext)",
    badge: "Capa Atlas 252",
    summary: "Activa o desactiva la caja torácica real de AngioTAC (costillas, cartílagos, esternón y referencia hepática).",
    screenEffect: "Apagarla despeja el 3D; encenderla reproduce las ventanas acústicas y sombras costales reales.",
  },
  atlas_reg_couinaud: {
    term: "Segmentos de Couinaud (I–VIII)",
    badge: "Anatomía Segmentaria Hepática",
    summary: "Muestra u oculta los territorios segmentarios I, II, III, IVa, IVb, V, VI, VII y VIII con sus pedículos portales, arteriales y biliares.",
    screenEffect: "Permite ubicar exactamente en qué segmento hepático cae el plano de corte 2D.",
  },

  // === LAB 5 · ECO PULMONAR EN TIEMPO REAL ===
  lung_scenario_normal: {
    term: "Pulmón Normal (Perfil A · LUS 0)",
    badge: "Lab 5 · Protocolo BLUE",
    summary: "Pleura visceral y parietal deslizan libremente (Lung Sliding) reflejando el 99% del haz y generando reverberaciones horizontales equidistantes.",
    screenEffect: "Modo B: Líneas A horizontales + Bat Sign. Modo M: Signo de la Orilla de Playa (olas arriba, arena granulada abajo).",
  },
  lung_scenario_edema: {
    term: "Edema Pulmonar Cardiogénico (Perfil B · LUS 24)",
    badge: "Lab 5 · Protocolo BLUE / FALLS",
    summary: "Septos interlobulillares engrosados por líquido producen artefactos verticales hiperecoicos en cola de cometa que nacen en la pleura.",
    screenEffect: "Modo B: ≥3 Líneas B láser por espacio que se mueven con el sliding y borran las Líneas A hasta el fondo.",
  },
  lung_scenario_pneumothorax: {
    term: "Neumotórax (Perfil A' + Lung Point)",
    badge: "Lab 5 · Emergencia UCI",
    summary: "Aire en el espacio pleural separa ambas pleuras: abole el deslizamiento pleural y elimina toda Línea B.",
    screenEffect: "Modo B: pleura inmóvil + Lung Point móvil. Modo M: Signo del Código de Barras (Estratósfera) alternando con playa al mover el cursor verde.",
  },
  lung_scenario_effusion: {
    term: "Derrame Pleural (Signo del Cuadrado y Sinusoide)",
    badge: "Lab 5 · Fórmula de Balik",
    summary: "Líquido libre anecoico acumula entre pleura parietal y visceral, permitiendo estimar volumen (Vol mL ≈ 20 × distancia mm).",
    screenEffect: "Modo B: espacio negro cuadrangular entre costillas y pulmón flotante. Modo M: Signo del Sinusoide respiratorio.",
  },
  lung_scenario_pneumonia: {
    term: "Neumonía / Consolidación (Perfil C · Shred Sign)",
    badge: "Lab 5 · Consolidación Alveolar",
    summary: "Alvéolos ocupados por exudado reemplazan el aire por tejido sólido de ecogenicidad similar al hígado (hepatización).",
    screenEffect: "Modo B: parénquima tisular con broncograma aéreo dinámico brillante y límite profundo irregular (Shred Sign).",
  },
  lung_scenario_atelectasis: {
    term: "Atelectasia / Intubación Selectiva (Lung Pulse)",
    badge: "Lab 5 · Diagnóstico Diferencial",
    summary: "El pulmón no ventila (sin Lung Sliding), pero las dos pleuras siguen en contacto y transmiten el latido cardíaco.",
    screenEffect: "Modo M: franjas verticales rítmicas sincronizadas al pulso cardíaco (Lung Pulse) que DESCARTAN neumotórax.",
  },
  lung_vent_mode: {
    term: "Modo Ventilatorio (Espontánea · Distrés · VMI P+)",
    badge: "Fisiología Cardiopulmonar",
    summary: "Invierte la mecánica de presión pleural (negativa en respiración espontánea vs. positiva en ventilación mecánica invasiva).",
    screenEffect: "Cambia en vivo la dirección de la curva P_pl y el comportamiento inspiratorio de la VCI (colapso en espontánea vs. distensión en VMI).",
  },
  lung_rr: {
    term: "Frecuencia Respiratoria (rpm)",
    badge: "Mecánica Ventilatoria",
    summary: "Regula el ritmo del ciclo respiratorio (10–34 rpm), modificando la frecuencia del deslizamiento pleural y la oscilación de la VCI.",
    screenEffect: "Acelera o desacelera el sliding, el desplazamiento del Lung Point y las ondas fisiológicas en vivo.",
  },
  lung_depth: {
    term: "Profundidad Pulmonar (Depth 6–16 cm)",
    badge: "Knobology Pulmonar",
    summary: "Ajusta la profundidad de penetración del haz pulmonar.",
    screenEffect: "6–8 cm amplía la línea pleural para ver deslizamiento/neumotórax; 12–16 cm es obligatorio para ver Líneas B, derrames y consolidaciones.",
  },
  lung_gain: {
    term: "Ganancia Pulmonar (Gain %)",
    badge: "Knobology Pulmonar",
    summary: "Amplifica los ecos del campo pulmonar.",
    screenEffect: "Demasiada ganancia borra la diferencia entre Líneas A/B y ruido; muy poca apaga la línea pleural brillante.",
  },
  lung_labels: {
    term: "Etiquetas Anatómicas en Modo B y M",
    badge: "Aprendizaje / Autoevaluación",
    summary: "Muestra u oculta las etiquetas sobreimpresas en el monitor pulmonar.",
    screenEffect: "Desactívalas para entrenarte reconociendo el Bat Sign, Líneas A/B y Modo M sin pistas.",
  },
  lung_ibeam_trap: {
    term: "Trampa Clínica: iBeam ON en Pulmón",
    badge: "Error Frecuente en UCI",
    summary: "El compound espacial (iBeam) dispara desde varios ángulos; al activarlo por error en pulmón duplica o ensancha artificialmente las Líneas B.",
    screenEffect: "Pruébalo en Edema o Normal para ver cómo un filtro útil en vascular distorsiona los artefactos pulmonares reales.",
  },
  lung_lus_map: {
    term: "Mapa 12 Zonas · Puntaje LUS (0–36)",
    badge: "Score de Aireación Pulmonar",
    summary: "Divide cada hemitórax en 6 zonas (R1–R6, L1–L6). Cada zona puntúa de 0 (Líneas A) a 3 (consolidación). Haz clic para seleccionar zona y vuelve a pulsar para cambiar su puntaje.",
    screenEffect: "Total >17 indica alto riesgo de fracaso en destete ventilatorio; además cada zona ajusta la ganancia de deslizamiento basal vs apical.",
  },
  lung_metric_ppl: {
    term: "Presión Pleural (P_pl · cmH2O)",
    badge: "Fisiología en Vivo",
    summary: "Presión en el espacio pleural durante el ciclo respiratorio (negativa al inspirar en espontánea, positiva con PEEP/VMI).",
    screenEffect: "Gobierna el gradiente de retorno venoso hacia la VCI y la energía del deslizamiento pleural.",
  },
  lung_metric_ptp: {
    term: "Presión Transpulmonar (P_tp = P_alv − P_pl)",
    badge: "Mecánica Alveolar",
    summary: "Presión real que distiende el alvéolo y recluta parénquima pulmonar.",
    screenEffect: "Aumenta en inspiración proporcionalmente al volumen corriente ingresado.",
  },
  lung_metric_vol: {
    term: "Volumen Corriente Instantáneo (mL)",
    badge: "Espirometría Acoplada",
    summary: "Volumen de aire que entra y sale en cada respiración en tiempo real.",
    screenEffect: "Sincroniza el movimiento de las Líneas B, el Lung Point y el sinusoide del derrame.",
  },
  lung_metric_ivc: {
    term: "Diámetro VCI Acoplado (mm)",
    badge: "Interacción Corazón-Pulmón",
    summary: "Muestra en vivo cómo la presión intratorácica colapsa (espontánea) o distiende (VMI) la Vena Cava Inferior.",
    screenEffect: "Observa la curva amarilla en la banda inferior en sincronía exacta con P_pl.",
  },
  lung_metric_tfdi: {
    term: "Fracción de Engrosamiento Diafragmático (TFdi %)",
    badge: "Destete Ventilatorio",
    summary: "Porcentaje de engrosamiento muscular del diafragma en inspiración (normal ≥30%; <20% sugiere disfunción diafragmática).",
    screenEffect: "Aumenta en distrés inspiratorio y cae en ventilación controlada pasiva.",
  },
  lung_metric_blines: {
    term: "Conteo de Líneas B y % de Área Pleural",
    badge: "Síndrome Intersticial",
    summary: "Cuantifica en vivo el número de artefactos verticales y el porcentaje de pantalla ocupado (≥3 por espacio = perfil B patológico).",
    screenEffect: "Sube drásticamente en Edema Pulmonar y se distorsiona falsamente si activas iBeam ON.",
  },
  lung_bmode_canvas: {
    term: "Modo B Pulmonar Interactivo",
    badge: "Arrastra la Línea Verde · Hover Anatómico",
    summary: "Muestra el corte intercostal en tiempo real (costillas laterales + sombra acústica + línea pleural + artefactos). Arrastra horizontalmente para mover la línea de muestreo Modo M.",
    screenEffect: "Pasa el mouse sobre costillas, pleura o campo profundo para identificar cada signo ecográfico en vivo.",
  },
  lung_mmode_canvas: {
    term: "Modo M Emergente (Muestreo de la Línea Verde)",
    badge: "Orilla de Playa · Código de Barras · Sinusoide",
    summary: "Registra en el tiempo la columna exacta marcada por la línea verde en Modo B.",
    screenEffect: "Mueve la línea verde en Neumotórax a través del Lung Point para ver cambiar el trazo de Orilla de Playa a Código de Barras en vivo.",
  },
  lung_phys_canvas: {
    term: "Curvas Fisiológicas Sincronizadas",
    badge: "P_pl · Volumen · VCI",
    summary: "Grafica en tiempo real la interacción cardiopulmonar: cian = Presión pleural, verde = Volumen corriente, ámbar = diámetro de VCI.",
    screenEffect: "Cambia entre Espontánea y VMI (P+) para ver cómo la curva de VCI se invierte respecto al volumen.",
  },

  // === LAB 6 · COACH CLÍNICO 3D & MEDICIONES ETT ===
  coach_win_a5c: {
    term: "Ventana A5C · Apical 5 Cámaras (TSVI / VTI)",
    badge: "Coach 3D · Gasto Cardíaco",
    summary: "Coloca la sonda real en el ápex con inclinación anterior para abrir el Tracto de Salida del VI (TSVI) y la válvula aórtica en el centro.",
    screenEffect: "Ideal para alinear el Doppler Pulsado (PW) <20° y medir VTI, Volumen Sistólico y Gasto Cardíaco.",
  },
  coach_win_plax: {
    term: "Ventana PLAX · Diámetro TSVI y Cavidades",
    badge: "Coach 3D · Medición Anatómica",
    summary: "Posiciona la sonda en el 3.º–4.º EIC izquierdo para ver el TSVI perpendicular al haz.",
    screenEffect: "Clave para medir el diámetro del TSVI en mesosístole (borde interno a borde interno) con mínimo error cuadrático.",
  },
  coach_win_a4c: {
    term: "Ventana A4C · 4 Cámaras, Diástole y VD",
    badge: "Coach 3D · Mitral / TAPSE",
    summary: "Coloca la sonda en el 5.º EIC línea medioclavicular izquierda viendo las 4 cámaras balanceadas y el septo vertical.",
    screenEffect: "Base para medir flujo transmitral (E/A), Doppler tisular (e') y excursión tricuspídea (TAPSE).",
  },
  coach_win_subx_ivc: {
    term: "Ventana Subxifoidea · Vena Cava Inferior (VCI)",
    badge: "Coach 3D · Presión Auricular Derecha",
    summary: "Usa el hígado como ventana acústica para seguir la VCI desembocando en la aurícula derecha.",
    screenEffect: "Permite evaluar diámetro basal (a 1–2 cm de la unión cavoatrial) e índice de colapsabilidad inspiratoria.",
  },
  coach_verdict: {
    term: "Veredicto de Calidad ASE en Tiempo Real (0–100%)",
    badge: "Auditoría Live del Plano 3D",
    summary: "Evalúa instantáneamente tu alineación real de la sonda 3D (posición, rotación, ángulo Doppler y visibilidad de cámaras).",
    screenEffect: "Te indica en texto exacto qué tecla (Q/W/E/R) o ajuste hacer para subir tu plano hasta 100%.",
  },
  coach_exam_labels: {
    term: "Modo Examen (Ocultar / Mostrar Etiquetas 2D)",
    badge: "Autoevaluación Clínica",
    summary: "Apaga temporalmente las etiquetas del monitor ECO 2D · LIVE para comprobar si reconoces cada cámara y válvula por tu cuenta.",
    screenEffect: "El monitor muestra solo la imagen ecográfica pura; vuelve a pulsar para verificar tu respuesta.",
  },
  coach_popups: {
    term: "Guías Clínicas Rápidas ASE / EACVI",
    badge: "Referencia Emergente",
    summary: "Abre fichas breves con criterios de imagen perfecta, cuándo pulsar Freeze en el ciclo cardíaco, diferencia PW vs CW y errores frecuentes.",
    screenEffect: "No altera tu posición actual de la sonda ni tu medición en curso.",
  },
  coach_steps: {
    term: "Flujo Guiado en 5 Pasos (Adquirir → Medir)",
    badge: "Entrenamiento Secuencial",
    summary: "Te guía paso a paso desde obtener la ventana 3D, activar Color Doppler, ubicar el Gate PW en el TSVI, congelar en el cuadro correcto y practicar corrección de desalineación.",
    screenEffect: "El botón de acción de cada paso ejecuta o prepara la maniobra directamente sobre el corazón 3D real.",
  },
  coach_pw: {
    term: "Doppler Pulsado (PW · TSVI)",
    badge: "Selectivo en Profundidad",
    summary: "Mide la velocidad exacta solo dentro del volumen muestra (Gate) colocado 5 mm proximal a la válvula aórtica.",
    screenEffect: "Trazo limpio con envolvente hueca y clic de cierre aórtico; sirve para calcular VTI y Gasto Cardíaco, pero hace aliasing a velocidades altas.",
  },
  coach_cw: {
    term: "Doppler Continuo (CW · Válvula Aórtica)",
    badge: "Sin Límite de Velocidad",
    summary: "Mide todas las velocidades a lo largo de toda la línea del haz sin sufrir aliasing.",
    screenEffect: "Espectro relleno (sólido) obligatorio para cuantificar velocidades altas como estenosis aórtica o insuficiencia tricuspídea.",
  },
  coach_gate: {
    term: "Posición del Gate [=] Real en el TSVI (mm)",
    badge: "Técnica Walking del Gate",
    summary: "Desplaza el volumen muestra desde la cavidad del VI (−14 mm) hacia el plano valvular aórtico (+3 mm). El punto óptimo ASE es −5 mm.",
    screenEffect: "Muy cerca de la válvula (0 a +3 mm) acelera el flujo y produce aliasing; también puedes arrastrar el Gate [=] directo en el monitor ECO 2D.",
  },
  coach_hemo: {
    term: "Hemodinámica Calculada en Vivo (Vmax · VTI · PG · VS · GC · θ)",
    badge: "Física Doppler cos(θ) y Bernoulli",
    summary: "Calcula en tiempo real velocidad pico (Vmax), VTI, gradiente pico (4v²), Volumen Sistólico, Gasto Cardíaco y ángulo 3D real.",
    screenEffect: "Observa cómo al desalinear la sonda 3D (θ >20°) o mover el Gate, cambian al instante VTI, gradiente y Gasto Cardíaco.",
  },
  coach_checklist: {
    term: "Checklist ASE de 6 Puntos en Vivo",
    badge: "Control de Calidad",
    summary: "Verifica en tiempo real cada requisito técnico de tu ventana actual mientras mueves la sonda con Q/W/E/R.",
    screenEffect: "Cada ítem se pone en verde al instante cuando corriges ese parámetro en el 3D.",
  },

  // === GLOBAL UI HELPERS ===
  sidebar_accordion: {
    term: "Menús Desplegables (Modo 1 Pantalla)",
    badge: "Organización Limpia",
    summary: "Toca el título de cualquier sección para desplegar solo la mecánica que necesitas en este momento, manteniendo todo cuadrado sin scroll.",
    screenEffect: "Puedes usar «Abrir todo / Plegar todo» cuando quieras ver todas las capas simultáneamente.",
  },
  hud_coach: {
    term: "🎯 Coach 3D & Mediciones ETT",
    badge: "Asistente en Tiempo Real",
    summary: "Abre o cierra el panel guiado de ventanas cardíacas, auditoría ASE y Doppler PW/CW acoplado al corazón 3D real.",
    screenEffect: "Trabaja en vivo sobre el monitor ECO 2D mientras practicas maniobras con Q/W/E/R.",
  },
  cam_presets: {
    term: "Vistas Rápidas de Cámara 3D",
    badge: "Encuadre 3D",
    summary: "Orienta la cámara 3D de frente, oblicua, lateral o alineada directamente con el plano del haz ultrasónico.",
    screenEffect: "Solo cambia tu punto de vista 3D sin mover la sonda ni modificar el corte 2D.",
  },
};

export function lookupStructureTooltip(structureId) {
  if (!structureId) return null;
  const id = String(structureId);
  if (TOOLTIPS[`struct_${id}`]) return TOOLTIPS[`struct_${id}`];
  const clean = id.replace(/^hra_/, "");
  if (TOOLTIPS[`struct_${clean}`]) return TOOLTIPS[`struct_${clean}`];
  if (["mitral", "tricuspid", "aortic_valve", "pulmonary_valve"].includes(clean)) {
    return TOOLTIPS.struct_valves;
  }
  if (["aorta", "desc_aorta", "ascending_aorta", "aortic_arch", "descending", "arch_out", "pulmonary", "pulmonary_trunk", "rpa", "lpa", "pulmonary_veins", "right_sup_pv", "right_inf_pv", "left_sup_pv", "left_inf_pv", "svc", "svc_intrathoracic", "svc_out", "ivc", "ivc_intrathoracic", "retro_ivc", "coronaries", "left_main", "lad", "circumflex", "rca", "cardiac_veins", "bct", "lcca", "lsubclavian", "celiac", "sma", "renal_right_a", "renal_left_a", "splenic_a", "left_gastric", "gastroduodenal"].includes(clean)) {
    return TOOLTIPS.struct_aorta;
  }
  if (clean === "papillary" || clean.startsWith("papillary_") || clean === "rv_inf") return TOOLTIPS.struct_lv;
  if (clean.startsWith("chordae_")) return TOOLTIPS.struct_valves;
  if (clean === "moderator") return TOOLTIPS.struct_moderator_band;
  if (clean === "coronary_sinus") return TOOLTIPS.struct_coronary_sinus;
  if (clean === "serous_pericardium" || clean === "pericardium") return TOOLTIPS.struct_pericardium;
  if (clean === "central_tendon" || clean === "diaphragm") return TOOLTIPS.struct_diaphragm;
  if (clean.startsWith("seg_") || ["right_lobe", "left_lobe", "caudate", "quadrate"].includes(clean)) {
    return TOOLTIPS.struct_liver;
  }
  if (["rhv", "mhv", "lhv", "accessory_hv", "caudate_hv"].includes(clean)) {
    return TOOLTIPS.struct_hepatic_vein_left;
  }
  if (clean.startsWith("pv_") || ["portal", "rpv", "lpv", "rpv_ant", "rpv_post", "splenic", "smv"].includes(clean)) {
    return TOOLTIPS.struct_portal_vein;
  }
  if (clean.startsWith("ha_") || ["hepatic_common", "hepatic_proper"].includes(clean)) {
    return TOOLTIPS.struct_hepatic_artery;
  }
  if (clean.startsWith("bd_") || ["common_hepatic_duct", "cbd", "cystic", "right_hepatic_duct", "left_hepatic_duct"].includes(clean)) {
    return TOOLTIPS.struct_bile_duct;
  }
  if (clean.startsWith("gallbladder")) return TOOLTIPS.struct_gallbladder;
  if (clean === "right_kidney" || clean === "morison") {
    return {
      term: clean === "morison" ? "Espacio de Morison (Receso Hepatorrenal)" : "Riñón Derecho (eFAST RUQ)",
      badge: "Atlas 252 · Cuadrante Sup. Der.",
      summary: clean === "morison"
        ? "Espacio virtual entre la cara posterior del lóbulo hepático derecho y el riñón derecho; sitio clave para detectar líquido libre en trauma/eFAST."
        : "Parénquima renal derecho adyacente al hígado en el cuadrante superior derecho; referencia anatómica posterior al espacio de Morison.",
      screenEffect: clean === "morison"
        ? "Línea hiperecoica fina en condiciones normales; se abre como franja negra anecoica ante hemoperitoneo o ascitis."
        : "Corteza ligeramente hipoecoica respecto al hígado con seno renal central brillante.",
    };
  }
  if (clean.startsWith("root_") || ["upper", "middle", "lower", "lat_cord", "med_cord", "post_cord"].includes(clean) || clean.endsWith("_ant") || clean.endsWith("_post")) {
    return TOOLTIPS.struct_brachial_plexus || {
      term: `Plexo Braquial (${clean})`,
      badge: "Atlas 252 · Cuello / Axila",
      summary: "Componente del plexo braquial (raíces C5–T1 → troncos → divisiones → fascículos) en su trayecto desde los escalenos hasta la axila.",
      screenEffect: "Nódulos hipoecoicos redondeados con halo epineural brillante («semáforo» en C6 y «racimo de uvas» en supraclavicular).",
    };
  }
  if (["median", "ulnar", "radial", "axillary_n", "musculocut", "vagus", "phrenic"].includes(clean)) {
    return TOOLTIPS[`struct_${clean}_n`] || TOOLTIPS.struct_median_n || {
      term: `Nervio (${clean})`,
      badge: "Atlas 252 · Estructura Neural",
      summary: "Trayecto nervioso periférico con arquitectura fascicular en panal de abeja.",
      screenEffect: "Estructura ovalada hiperecoica/en panal no compresible y sin señal Doppler color.",
    };
  }
  if (["ijv", "ejv", "bcv", "subclavian_v", "axillary_v", "brachial_v_a", "brachial_v_b", "radial_v_a", "radial_v_b", "ulnar_v_a", "ulnar_v_b", "basilic", "cephalic", "median_cubital"].includes(clean)) {
    return TOOLTIPS.struct_ijv || TOOLTIPS.struct_cephalic_v;
  }
  if (["cca", "ica", "eca", "subclavian_a", "vertebral", "thyrocervical", "axillary_a", "brachial", "profunda", "radial_a", "ulnar_a", "palmar_superficial", "palmar_deep"].includes(clean)) {
    return TOOLTIPS.struct_cca || TOOLTIPS.struct_brachial_a;
  }
  if (["trachea", "esophagus", "pleural_dome", "thyroid", "first_rib", "c4", "c5", "c6", "c7", "clavicle", "scapula", "humerus", "radius", "ulna", "carpus"].includes(clean)) {
    return TOOLTIPS[`struct_${clean}`] || TOOLTIPS.struct_humerus;
  }
  return null;
}

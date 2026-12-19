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
    term: "Niveles Anatómicos · Brazo Derecho Completo (Netter Lám. 400–437)",
    badge: "Right Upper Limb · Supination",
    summary: "Recorre 4 niveles calibrados del brazo derecho real: Brazo (V. Basílica/PICC y Húmero), Codo/Fosa Cubital (regla TAN), Antebrazo Medio (N. Mediano entre FDS y FDP) y Muñeca (A. Radial sobre Pronador Cuadrado + Túnel Carpiano).",
    screenEffect: "Al deslizar Slide Y entre −12.5 y +14.5 cm, el transductor lineal acompaña la curvatura real de la piel volar mostrando la ecoestructura muscular, nerviosa, vascular y ósea en tiempo real.",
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
    term: "Radius & Ulna Bones (Radio y Cúbito)",
    badge: "Layer 2 · Acoustic Shadow",
    summary: "Referencias óseas reales del antebrazo derecho (radio lateral y cúbito medial) con membrana interósea.",
    screenEffect: "Cortical blanca brillante + sombra acústica negra posterior que orienta el lado radial vs ulnar.",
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

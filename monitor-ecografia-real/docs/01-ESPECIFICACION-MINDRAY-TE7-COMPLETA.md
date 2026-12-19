# ESPECIFICACIÓN MAESTRA DE INGENIERÍA INVERSA FÍSICA, CLÍNICA Y DE SOFTWARE DE UN ECÓGRAFO CLÍNICO (MODELO DE REFERENCIA: MINDRAY TE7 / TE7 CRYSTAL / TE7 ACE / TE7 MAX)

**Propósito del documento:** Especificación técnica integral para diseñar y programar un simulador interactivo de ecografía y ecocardiografía de fidelidad física y clínica real, tomando como arquitectura objetivo la familia táctil vertical POCUS **Mindray TE7** (incluyendo sus evoluciones **TE7 Crystal**, **TE7 ACE** y **TE7 Max**) y contrastándola frente a equipos portátiles clásicos de botonera física (**Fujifilm Sonosite M-Turbo** y **GE Logiq e**).

**Fuentes documentales oficiales de referencia cruzada:**
- Mindray Medical: *TE7 / TE5 / TE7 Max / TE5 Max / TE9 Diagnostic Ultrasound System — Instructions for Use, Basic Volume (FDA Rev. 7.0, 04/2025, P/N H-046-019812-00)*.
- Mindray Medical: *TE7 ACE Diagnostic Ultrasound System — Operator's Manual, Basic Volume*.
- Mindray Medical: *TE7 ACE Diagnostic Ultrasound System — Operator's Manual, Advanced Volume (Fórmulas, Mediciones y Paquetes de Cálculo Clínico)*.
- Mindray Medical: *Mindray TE7 Touch Enabled Ultrasound System — Technical Specifications (Datasheet Oficial)*.
- Normativas internacionales de biofísica y seguridad acústica: IEC 60601-1, IEC 60601-2-37 (Declaración de Salida Acústica MI/TI), estándar AIUM/NEMA UD 2 y UD 3 (Output Display Standard - ODS), FDA Track 3 (límites de Ispta.3, MI y restricciones oftálmicas) e ISO 17664 (reprocesamiento y desinfección).

**Convención tipográfica:** Todas las ecuaciones, rangos y variables se redactan en texto plano estándar directamente copiable a Microsoft Word (sin comandos matemáticos especiales ni símbolos reservados). Todas las cifras económicas se expresan en dólares estadounidenses (USD). Siempre que un parámetro dependa de la versión de firmware, de la variante de hardware (TE7 original, TE7 Crystal, TE7 ACE o TE7 Max), del preset clínico o de la sonda conectada, se declara explícitamente.

---

# BLOQUE 1: ESTUDIO DE MERCADO CLÍNICO Y COMPARATIVA DE ARQUITECTURAS

## 1.1 Segmentación del mercado global y hospitalario de ultrasonido diagnóstico

El mercado hospitalario y ambulatorio de ultrasonido se divide en cuatro segmentos arquitectónicos bien diferenciados según su potencia de cómputo, número de canales acústicos, ergonomía, costo total de propiedad (TCO) y entorno asistencial objetivo:

### A. Consolas estacionarias de alta gama (Cart-Based Premium / Shared Service)
- **Entorno clínico:** Departamentos centrales de Radiología, Laboratorios de Ecocardiografía Avanzada, Medicina Materno-Fetal y Oncología intervencional.
- **Arquitectura física:** Chasis de 65 a 140 kg sobre carro motorizado o de ruedas pesadas, monitor principal articulado de 21.5 a 27 pulgadas OLED/LED, consola física con trackball/trackpad, teclado retráctil, pantalla táctil secundaria de 10 a 15 pulgadas, 4 a 5 puertos activos de transductores (más puerto dedicado para sonda lápiz CW), calentador de gel integrado y fuentes de alimentación de alta potencia.
- **Capacidades clave:** Ecocardiografía 3D/4D transesofágica y transtorácica en tiempo real, strain miocárdico (speckle tracking 2D/3D), elastografía de onda de corte (Shear Wave Elastography - SWE), fusión multimodal con TC/RM y contraste con microburbujas (CEUS) de ultra alta sensibilidad.
- **Ejemplos representativos:** GE HealthCare Vivid E95 / LOGIQ E10s, Philips EPIQ CVx / EPIQ Elite, Mindray Resona I9 / Resona A20 / TEX20, Canon Aplio i900, Siemens Healthineers ACUSON Sequoia / SC2000.

### B. Portátiles clásicos tipo laptop rugerizados con botonera física (Hand-Carried Clamshell)
- **Entorno clínico:** Unidades de Paciente Crítico (UCI/UPC), Urgencias, Pabellón/Anestesia regional, medicina militar/táctica, traslados intrahospitalarios y consultas privadas.
- **Arquitectura física:** Formato clamshell (tapa abatible con pantalla de 10.4 a 15.6 pulgadas), peso entre 3.0 y 5.5 kg, chasis de aleación de magnesio o polímero reforzado (pruebas de caída desde 91 cm / 3 pies en modelos rugerizados), 1 puerto directo en consola expandible a 3 puertos mediante carro con multiplexor electrónico (por ejemplo, Triple Transducer Connect).
- **Interfaz de control:** Botonera física dedicada con perillas rotatorias de ganancia y profundidad, teclado QWERTY de silicona sellada o teclas mecánicas, trackball o touchpad capacitivo y deslizadores físicos de TGC o botones dedicados Near/Far/Auto-Gain.
- **Ejemplos representativos:** Fujifilm Sonosite M-Turbo y Sonosite Edge II, GE HealthCare LOGIQ e y Vivid iq, Mindray M7 / M9 / MX7 / MX8 CV, Philips CX50 / Compact 5500.

### C. Sistemas Touchscreen verticales en carro para Punto de Atención (POCUS Cart-Mounted Touchscreen)
- **Entorno clínico:** Estándar dominante actual en UCI/UPC modernas, Urgencias de alto flujo, Pabellón de Anestesia Regional, Trauma y Accesos Vasculares guiados por ecografía.
- **Arquitectura física:** Unidad sellada tipo tableta industrial de gran formato (15 a 21.5 pulgadas en orientación vertical o panorámica), peso de unidad central de 5.5 a 7.5 kg montada habitualmente sobre carro ergonómico de huella reducida (con altura regulable, cesta de insumos, soporte de toallas desinfectantes y cable retráctil), 3 puertos activos de transductor integrados y sin teclado mecánico ni trackball expuestos.
- **Interfaz de control:** Pantalla táctil capacitiva de vidrio sellado operable con guantes húmedos, gel y fundas estériles; control mediante gestos multitáctiles, TGC virtual de 8 bandas trazable con un dedo, comandos de voz (iVocal) y botones programables en el cuerpo de la sonda.
- **Ejemplos representativos:** Mindray TE7 / TE7 Crystal / TE7 ACE / TE7 Max / TE9, GE HealthCare Venue / Venue Go / Venue Fit, Fujifilm Sonosite PX / LX / ST / X-Porte, Philips Sparq / Flash 5100 POC.

### D. Ultraportátiles de bolsillo / Handheld conectados a smartphone o tablet
- **Entorno clínico:** Evaluación rápida de tamizaje a pie de cama (rondas médicas, medicina interna, atención primaria, ambulancias, medicina remota y docencia).
- **Arquitectura física:** Electrónica de transmisión, recepción y beamformer miniaturizada en el propio mango de la sonda (peso de 120 a 310 g), utilizando transductores piezoeléctricos tradicionales miniaturizados o chips MEMS capacitivos (CMUT, tecnología "ultrasound-on-a-chip"). Conexión por cable USB-C/Lightning o enlace inalámbrico Wi-Fi directo a tablet/teléfono iOS o Android.
- **Limitaciones físicas:** Menor potencia acústica y disipación térmica restringida (autonomía de 40 a 90 minutos continuos con calentamiento del cabezal en Doppler Color/PW), menor número de canales físicos, menor penetración en pacientes obesos o con enfisema y ausencia habitual de CW Doppler de alta velocidad (aunque algunos modelos cardiacos avanzados incorporan PW y TDI).
- **Ejemplos representativos:** GE Vscan Air CL/SL, Philips Lumify (S4-1, C5-2, L12-4), Butterfly iQ3 (CMUT), Clarius HD3, Mindray TE Air i3P y TE Air e5M, Kosmos (EchoNous).

---

## 1.2 Análisis comercial, operativo y de costos totales de propiedad (TCO)

### Posicionamiento de marcas líderes en mercado hospitalario
- **GE HealthCare:** Líder histórico en volumen global en cardiología (línea Vivid), radiología (LOGIQ) y fuerte penetración en POCUS táctil (familia Venue) y handheld (Vscan Air).
- **Philips Healthcare:** Referencia dominante en ecocardiografía avanzada 3D/TEE (EPIQ CVx) y sólida presencia en portátiles/handheld (Lumify, Compact 5500).
- **Mindray:** Crecimiento más acelerado a nivel mundial en POCUS y cuidados críticos (familias TE7/TE9 y MX/M9) gracias a una relación rendimiento-precio agresiva, plataforma de formación de haces por zonas (ZST+ en generaciones recientes) y herramientas automatizadas específicas de UCI (Smart VTI, Smart IVC, Smart B-line).
- **Fujifilm Sonosite:** Referencia histórica de durabilidad extrema ("tanque militar") en urgencias, anestesia y UCI, con garantía de fábrica estándar de 5 años en sistemas y sondas contra caídas y líquidos.
- **Canon Medical Systems y Siemens Healthineers:** Posicionamiento muy fuerte en radiología intervencional de alta gama, hepatología/elastografía y cardiología estacionaria, con menor cuota en POCUS vertical puro comparado con Mindray, Sonosite y GE.

### Rangos estimados de precios de mercado, mantenimiento e insumos (en USD, referencia 2024–2026)

| Categoría / Concepto | Rango estimado nuevo (USD) | Rango reacondicionado / usado (USD) | Notas técnicas y comerciales |
|---|---|---|---|
| Consola estacionaria alta gama (ej. EPIQ, Vivid E95, Resona A20) | 110.000 a 250.000+ USD | 35.000 a 85.000 USD | Incluye 3 a 4 sondas básicas; opciones 4D/TEE/SWE elevan el precio significativamente. |
| Portátil laptop POCUS (ej. Sonosite Edge II/M-Turbo, GE Logiq e, Mindray MX7) | 28.000 a 65.000 USD | 9.000 a 26.000 USD | M-Turbo ya descontinuado nuevo en varios mercados (reemplazado por Edge II/ST/PX); fuerte mercado reacondicionado. |
| POCUS táctil vertical en carro (ej. Mindray TE7 / TE7 ACE / TE7 Max, GE Venue, Sonosite PX) | 38.000 a 85.000 USD | 18.000 a 42.000 USD | Mindray TE7/TE7 ACE suele cotizarse con 2 a 3 sondas + carro entre 42.000 y 68.000 USD según paquetes Smart Tools y garantía. |
| Ultraportátil Handheld (ej. Vscan Air, Butterfly iQ3, Mindray TE Air, Philips Lumify) | 2.700 a 10.000 USD | 1.800 a 5.500 USD | Varios modelos requieren suscripción anual de software/nube (300 a 1.200 USD/año) o alquiler mensual por sonda (Lumify). |
| Sonda Lineal o Convexa estándar (ej. L12-4s, C5-2s) | 4.500 a 9.500 USD | 1.800 a 4.500 USD | Sensibles a impactos en la lente acústica y rotura de cables en el cuello de alivio de tensión. |
| Sonda Sectorial Phased Array (ej. P4-2s / SP5-1s Single Crystal) | 6.000 a 13.000 USD | 2.500 a 6.000 USD | Las sondas Single Crystal (SP5-1s) son 20 a 35 por ciento más costosas que las PZT convencionales. |
| Sonda Transesofágica Multiplanar TEE (ej. P7-3Ts / P8-3Ts) | 22.000 a 45.000 USD | 8.000 a 20.000 USD | Alto costo de reparación (3.500 a 12.000 USD por fuga eléctrica, mordedura de tubo o daño de articulación). |
| Contrato de mantenimiento anual (PM + cobertura de partes/sondas) | 8 a 14 por ciento del valor del equipo por año | 3.000 a 12.000 USD/año | Las fallas de sondas representan más del 50 por ciento de los costos de servicio durante la vida útil. |
| Vida útil clínica promedio | 7 a 10 años (consola), 3 a 6 años (sondas en UCI intensiva) | N/A | Baterías de iones de litio requieren reemplazo cada 2 a 3 años (300 a 800 USD por paquete). |

### Insumos críticos y periféricos obligatorios en UCI y Pabellón
- **Gel conductor acústico:**
  - *No estéril* en botellas de 250 mL o bidones de 5 L (costo aproximado 2 a 5 USD por botella de 250 mL). Debe ser base acuosa sin aceites minerales ni alcohol para no hinchar ni delaminar la lente de silicona del transductor.
  - *Estéril* en sobres monodosis de 20 g (0.80 a 2.50 USD por sobre), obligatorio en accesos venosos centrales, líneas arteriales, drenajes pleurales y bloqueos regionales.
- **Fundas estériles telescópicas para sondas:** Kits con funda de poliuretano/polietileno de 120 a 240 cm, bandas elásticas y gel estéril (4 a 15 USD por kit).
- **Guías de aguja (Biopsy/Needle Guides):** Soportes metálicos reutilizables esterilizables en autoclave (ej. Mindray NGB-007, NGB-011, NGB-043) con insertos plásticos estériles desechables (5 a 18 USD por kit desechable). Para **eSpacial Navi** se requieren agujas magnetizadas/ferromagnéticas compatibles.
- **Desinfectantes compatibles con membranas acústicas:** Toallitas de desinfección de nivel intermedio aprobadas por el fabricante (peróxido de hidrógeno acelerado como Oxivir, compuestos de amonio cuaternario sin alcohol alto, o soluciones tipo Sani-Cloth/CaviWipes validadas en el manual). Para sondas semicríticas (TEE, endocavitarias) se exige desinfección de alto nivel (DAN) automatizada (por ejemplo, Trophon con niebla de peróxido de hidrógeno o inmersión en ortoftalaldehído OPA / glutaraldehído, respetando sellado IPX7 y sin sumergir el conector eléctrico).
- **Impresoras térmicas y conectividad hospitalaria:** Impresora térmica B/N de grado médico (ej. Sony UP-D897 / UP-D898MD, ~1.200 a 1.800 USD; rollos de papel térmico de alta densidad 15 a 25 USD) o color (Sony UP-D25MD). Integración informática obligatoria mediante **DICOM 3.0** (Storage, Modality Worklist para importar datos demográficos desde el HIS/RIS sin tipeo manual, MPPS, Structured Reporting SR) y **HL7** mediante pasarelas como eGateway o gestores de flujo POCUS como **Q-Path**.

### Criterios decisivos de compra en UCI/UPC y Urgencias
1. **Tiempo de arranque (Cold Boot y Standby):** En un paro cardiorrespiratorio, trauma inestable o shock indiferenciado, el equipo debe arrancar en frío en menos de 25 segundos y despertar desde reposo en 2 a 5 segundos.
2. **Control de infecciones (PCI) y limpieza rápida:** Las unidades de cuidados intensivos concentran bacterias multirresistentes (KPC, MRSA, *Acinetobacter*, *C. difficile*). Un teclado con teclas mecánicas y un trackball con hendiduras acumulan gel seco, sangre y biopelículas; las superficies de vidrio sellado continuo con bloqueo de pantalla de 10 segundos (como Mindray TE7) reducen drásticamente el tiempo de desinfección entre pacientes.
3. **Resistencia mecánica a golpes, tirones de cable y derrames:** Protección contra derrames de fluidos (sellado de pantalla, sondas IPX7), cables retráctiles para no ser pisados por ruedas del carro y carcasas capaces de tolerar impactos contra barandas de camas hospitalarias.
4. **Autonomía real de batería:** Mínimo 90 a 120 minutos de escaneo continuo sin enchufar para completar rondas de 6 a 12 camas críticas sin competir por tomas eléctricas ocupadas por ventiladores mecánicos, monitores multiparámetro, bombas de infusión y máquinas de terapia de reemplazo renal.
5. **Ergonomía en cubículos estrechos:** Base de carro de huella compacta (menor a 55 x 65 cm), ruedas silenciosas con freno total en las 4 ruedas, pantalla regulable en altura e inclinación para escanear tanto de pie como sentado durante una canalización central estéril, y cambio electrónico inmediato entre 3 sondas conectadas permanentemente (lineal + sectorial + convexa) sin agacharse a desconectar cables.

---

## 1.3 Comparación técnica cara a cara: Arquitectura Clásica de Botonera Física vs. Arquitectura Táctil Vertical POCUS

| Dimensión Técnica / Operativa | Modelo A1: Fujifilm Sonosite M-Turbo (Clásico Botonera) | Modelo A2: GE HealthCare LOGIQ e (Clásico Laptop Botonera) | Modelo B: Mindray TE7 / TE7 ACE / TE7 Max (Táctil Vertical POCUS) |
|---|---|---|---|
| **Factor de forma y peso (consola)** | Clamshell ultrarrugerizado, 3.04 a 3.4 kg con batería; carro opcional H-Universal Stand. | Clamshell laptop profesional, 4.6 a 5.2 kg con batería; carro opcional con multiplexor. | Tableta vertical sellada industrial: 6.1 kg (TE7/TE7 ACE) sobre carro de 50 kg con altura regulable y cable retráctil. |
| **Pantalla y orientación** | LCD 10.4 pulgadas (horizontal), resolución 800 x 600 px, no táctil. | LCD LED 15 pulgadas (horizontal), 1024 x 768 o 1366 x 768 px (según revisión R6/R7/NextGen), no táctil. | Vidrio táctil capacitivo vertical antirreflejo: 15 pulgadas (TE7/ACE: 768x1024 o 800x1200) y 21.5 pulgadas Full HD (TE7 Max: 1080x1920), ángulo 85 grados. |
| **Interfaz de control principal** | Teclado sellado elastomérico, perillas físicas dedicadas de Ganancia (Near, Far, Overall), botones duros de Depth y Mode, touchpad físico. | Consola completa tipo ecógrafo de radiología en miniatura: teclado QWERTY físico, trackball mecánico, 6 a 8 deslizadores físicos de TGC, perillas rotatorias multifunción. | 100 por ciento táctil capacitiva (operable con guantes húmedos de látex/nitrilo y fundas estériles), sin teclado ni trackball mecánicos; TGC virtual de 8 bandas; comandos por voz iVocal y botones programables en sonda. |
| **Puertos de transductores activos** | 1 en consola (expandible a 3 con módulo TTC en el carro). | 1 en consola (expandible a 3 mediante carro con selector electrónico). | 3 puertos activos embebidos en el carro/módulo base con conmutación electrónica instantánea en pantalla + 4 soportes de sondas. |
| **Tiempo de arranque en frío** | Menos de 20 segundos (arquitectura embebida ASIC dedicada). | 35 a 60 segundos (OS basado en PC embebido, más lento en frío; rápido desde standby). | Menos de 25 segundos en frío; menos de 15 segundos apagado; aprox. 3 segundos desde reposo (Standby). |
| **Autonomía de batería** | Hasta 2 horas en uso continuo. | 45 a 60 minutos (batería interna estándar; hasta 2 h con batería extendida en versiones recientes). | Mayor a 2 horas (120 min) de escaneo continuo con batería Li-Ion 14.8 V / 5800 mAh; más de 22 horas en standby; carga completa menor a 4 h. |
| **Control de infecciones y limpieza** | Muy bueno (teclado de membrana sellado resistente a derrames), pero conserva relieves entre botones y bisagra. | Punto débil crítico en UCI: el trackball, ranuras de deslizadores TGC y teclado mecánico acumulan gel y patógenos. | Óptimo para UCI/Pabellón: vidrio frontal continuo sin costuras ni hendiduras + botón de bloqueo de pantalla de 10 segundos para limpieza sin apagar. |
| **Ergonomía para procedimientos estériles** | Requiere asistente o cubrir teclado completo con funda estéril; memoria muscular excelente para operar sin mirar botones. | Excelente precisión fina de calipers con trackball en mano seca; difícil de envolver y operar estéril sin contaminar. | El operador puede tocar controles principales a través de cubierta estéril o usar botones programables en el mango de la sonda (ej. L12-3VNs) y comandos de voz iVocal sin manos. |
| **Automatización IA / Herramientas UCI** | Mínima (mediciones manuales básicas, SonoMB, SonoADAPT, auto-gain). | Media (Auto Optimization, B-Steer+, LogiqView, herramientas vasculares y MSK avanzadas, menos herramientas automáticas hemodinámicas que Venue/TE7). | Muy alta (en TE7 ACE / TE7 Max / firmware reciente): Smart VTI, Smart IVC, Smart B-line, Auto EF, Smart Bladder, iNeedle+, Smart Track y navegación magnética 4D eSpacial Navi. |
| **Memoria Cine Loop y almacenamiento** | Memoria flash interna limitada (8 GB en Edge/M-Turbo), cine corto (200–255 cuadros). | Disco SSD 128–500 GB, cine amplio de varios segundos. | SSD 120–128 GB (más de 74 GB para pacientes), Cine Loop hasta 32.346 cuadros en 2D o 427 s en M/PW; guardado prospectivo hasta 480 s y retrospectivo hasta 120 s. |

---

# BLOQUE 2: CONSTRUCCIÓN FÍSICA, HARDWARE INTERNO Y CATÁLOGO DE SONDAS

## 2.1 Anatomía física y electromecánica de los transductores ultrasónicos

El transductor (sonda) es el convertidor bidireccional de energía eléctrica en energía acústica mecánica y viceversa. Su diseño determina la frecuencia central, el ancho de banda, la sensibilidad y la resolución espacial fundamental de todo el ecógrafo.

### Efecto piezoeléctrico inverso y directo
- **Emisión (Efecto piezoeléctrico inverso):** Cuando el transmisor aplica un pulso eléctrico bipolar de alto voltaje (típicamente 30 a 180 V pico a pico, duración de fracciones de microsegundo) sobre las caras metalizadas del cristal piezoeléctrico, los dipolos eléctricos internos se reorientan y el cristal se expande y contrae mecánicamente a su frecuencia de resonancia natural (determinada por el espesor del cristal: espesor óptimo = mitad de la longitud de onda del sonido dentro del material piezoeléctrico). Esta vibración mecánica genera una onda longitudinal de compresión y rarefacción que se transmite al tejido.
- **Recepción (Efecto piezoeléctrico directo):** Durante más del 99 por ciento del ciclo temporal (factor de trabajo o Duty Factor menor a 0.001 a 0.01 en Modo B), el cristal permanece en reposo escuchando ecos de retorno. Cuando una onda de presión reflejada por el tejido golpea el cristal, lo deforma mecánicamente en escala subnanométrica y genera un voltaje eléctrico minúsculo (del orden de microvoltios a milivoltios) proporcional a la amplitud de presión acústica recibida.

### Materiales piezoeléctricos: PZT convencional vs. Compuestos vs. Monocristal (Single Crystal)
1. **Cerámicas policristalinas PZT (Titanato Zirconato de Plomo):**
   - Estándar industrial durante décadas (presentes en las sondas originales TE7 como P4-2s, C5-2s, L12-4s).
   - Impedancia acústica muy alta (aprox. 30 a 33 MRayl), coeficiente de acoplamiento electromecánico k_t de 0.45 a 0.52, ancho de banda fraccional de 60 a 75 por ciento. Temperatura de Curie alrededor de 300 a 350 grados Celsius (por encima se despolariza permanentemente, por lo que jamás pueden esterilizarse en autoclave).
2. **Piezo-compuestos 1-3 (PZT cortado en micropilares rellenos con polímero epóxico):**
   - Reducen la impedancia acústica del cristal de ~32 MRayl a ~15–20 MRayl, mejorando la transferencia de energía hacia la piel (1.54 MRayl), suprimiendo modos vibratorios laterales indeseados y elevando el coeficiente de acoplamiento k_t a ~0.65–0.70.
3. **Monocristales piezoeléctricos (Single Crystal: PMN-PT / PIN-PMN-PT):**
   - Incorporados en las sondas **Mindray TE7 Crystal, TE7 ACE y TE7 Max** (identificadas con el prefijo **S**, como `SP5-1s` y `SC5-1s`).
   - Al crecer como un cristal único continuo sin fronteras de grano aleatorias, presentan una alineación dipolar casi perfecta: alcanzan coeficientes de acoplamiento electromecánico k_t superiores a 0.85–0.90, aumentan la eficiencia de conversión electromecánica hasta en un 80 a 100 por ciento, generan menos calor por pérdidas dieléctricas y ofrecen un ancho de banda ultraamplio (mayor al 100 por ciento). En la práctica clínica esto permite emitir una fundamental baja de gran penetración (1.5 MHz) y recibir armónicos limpios de alta frecuencia (3.5 a 5.0 MHz) con una sola sonda en pacientes obesos o con mala ventana acústica.

### Anatomía en capas del cabezal del transductor (de atrás hacia adelante)
1. **Carcasa ergonómica con blindaje electromagnético (EMI Shield):** Recubrimiento metálico interno conectado a tierra que impide que interferencias de bombas de infusión, monitores ECG, electrobisturíes o teléfonos móviles contaminen los ecos de microvoltios recibidos por los cristales.
2. **Material de respaldo amortiguador (Backing / Damping Block):** Bloque compuesto de resina epóxica cargada con polvo metálico denso (tungsteno) y partículas amortiguadoras pegado detrás del cristal. Cumple dos funciones críticas:
   - Absorbe la energía acústica irradiada hacia atrás para que no rebote dentro del mango y genere artefactos.
   - Frena rápidamente la oscilación del cristal tras el pulso eléctrico (bajo factor de calidad Q), acortando el número de ciclos por pulso (de 2 a 3 ciclos en Modo B), lo cual reduce la Longitud Espacial del Pulso (SPL) y mejora directamente la **resolución axial**. Como contrapartida física, el amortiguamiento reduce levemente la sensibilidad absoluta; por ello, las sondas dedicadas exclusivamente a Doppler Continuo (CW) tienen muy poco backing para maximizar sensibilidad a una sola frecuencia estrecha.
3. **Electrodos y circuito flexible (Flex Circuit / Interconnect):** Contactos metálicos individuales para cada elemento piezoeléctrico (64, 128, 192 o 256 elementos individuales aislados por microcortes llamados kerfs), unidos a cables coaxiales microscópicos dentro de la manguera de la sonda.
4. **Elemento piezoeléctrico segmentado (Array de cristales):** Matriz de cristales sub-milimétricos separados por ranuras llenas de material aislante acústico para minimizar el acoplamiento cruzado (cross-talk) entre elementos vecinos.
5. **Capas de adaptación de impedancia acústica (Matching Layers):** Dado que la impedancia del PZT (~30 MRayl) y la piel humana (~1.54 MRayl) difieren en un factor de 20, sin adaptación se reflejaría más del 80 por ciento de la energía dentro de la propia sonda. Se colocan de 1 a 3 capas intermedias de espesor exacto igual a un cuarto de longitud de onda (lambda / 4) con impedancias progresivamente decrecientes (por ejemplo, ~7 MRayl y luego ~2.5 MRayl) para cancelar reflexiones internas por interferencia destructiva y maximizar la transmisión hacia el gel y la piel.
6. **Lente acústica de enfoque elevacional (Acoustic Lens):** Capa frontal externa de caucho de silicona RTV con velocidad del sonido menor a la del tejido (~1000 m/s), moldeada con curvatura convexa fija para enfocar el haz en el eje perpendicular al plano de la imagen (eje elevacional o espesor de corte Z). También actúa como barrera impermeable (IPX7) y de aislamiento eléctrico del paciente (Tipo BF).

---

## 2.2 Catálogo y física específica de las sondas de la familia Mindray TE7

La disponibilidad exacta de algunas sondas depende de la generación de hardware y versión de firmware (`TE7 clásico`, `TE7 Crystal`, `TE7 ACE` o `TE7 Max`):

| Familia / Tipo | Modelos Mindray TE7 | Ancho de banda típico (MHz) | Arquitectura física y disparo de cristales | Geometría de haz y aplicaciones clínicas clave |
|---|---|---|---|---|
| **Sectorial / Phased Array Cardíaca** | `P4-2s` (PZT clásico), `SP5-1s` / `SP5-1Ns` (Monocristal en Crystal/ACE/Max), `P7-3s` (pediátrica), `P10-4s` (neonatal) | `P4-2s`: 1.7 a 4.1 MHz; `SP5-1s`: 1.0 a 5.0 MHz; `P7-3s`: 3.0 a 7.0 MHz; `P10-4s`: 4.0 a 10.0 MHz | Huella cuadrada/compacta (~16 a 22 mm), 64 a 96 elementos densamente empaquetados (paso menor a media longitud de onda para evitar lóbulos de rejilla). **Todos los cristales disparan en cada línea** con retardos electrónicos en nanosegundos (steering + foco electrónico). | Campo triangular/sectorial estrecho en piel (entra entre costillas) que se abre en abanico hasta 90 grados. Soporta CW Doppler, TDI, contraste LVO, Smart VTI, Auto EF, Smart IVC y modo Transcraneal (DTC). |
| **Lineal Vascular / Superficial / Nervios** | `L12-4s` (estándar), `L14-6Ns` / `L14-6s`, `L7-3s`, `L12-3RCs`, `L12-3VNs` / `L11-3VNs` (con botones + eSpacial Navi), `L20-5s` (ultra alta freq en Max), `7LT4s` / `L14-5sp` (palo de hockey intraop) | `L12-4s`: 4.2 a 11.8 MHz; `L14-6Ns`: 5.1 a 12.5 MHz (hasta 14 MHz); `L12-3VNs`: 3.0 a 12.0 MHz; `L20-5s`: 5.0 a 20.0 MHz | Matriz plana de 128 a 192 elementos (huella 25 a 50 mm). Activación secuencial por subgrupos deslizantes (ej. 32 a 64 cristales activos simultáneamente formando una subapertura que camina a lo largo del array). | Campo rectangular paralelo de alta resolución axial y lateral (0.2 a 0.5 mm). Soporta **B-Steer** y **Color/PW Steer** (inclinación electrónica del haz), **ExFOV** (trapezoidal), **iNeedle / iNeedle+** y **Smart Track** (`L12-4s`, `L12-3VNs`). Ideal para accesos vasculares, plexos nerviosos, MSK, partes blandas, ocular (DVNO) y pleura superficial. |
| **Convexa / Curvilínea Abdominal y Pulmonar** | `C5-2s` (PZT estándar), `SC5-1s` (Monocristal en Crystal/Max) | `C5-2s`: 2.1 a 5.1 MHz; `SC5-1s`: 1.0 a 5.0 MHz | 128 a 192 elementos dispuestos sobre un arco convexo de radio ~50 a 60 mm. Activación secuencial por subaperturas deslizantes como una lineal, pero siguiendo la curvatura física. | Campo sectorial ancho de vértice redondeado (gran ancho de campo profundo hasta 30–35 cm). Como las líneas divergen radialmente con la profundidad, la densidad de líneas y resolución lateral disminuyen en campo lejano. Ideal para abdomen, FAST/eFAST, VCI, pulmón profundo (derrame/consolidación), vejiga (Smart Bladder) y obstetricia. |
| **Transesofágica Multiplanar (TEE)** | `P7-3Ts` (estándar TE7/ACE), `P8-3Ts` (TE7 Max / Crystal) | `P7-3Ts`: 3.1 a 7.2 MHz; `P8-3Ts`: 3.0 a 8.0 MHz | Mini-phased array de 64 elementos montado en la punta de un gastroscopio flexible con motor/transmisión mecánica para rotar el plano acústico de **0 a 180 grados** en pasos de 1 grado, y dos perillas mecánicas de anteflexión/retroflexión y flexión lateral izquierda/derecha. | Ventana cardíaca sin interferencia pulmonar ni costal (evaluación de válvulas protésicas, orejuela izquierda, disección aórtica, shock refractario en UCI/pabellón). Incorpora **termistor de temperatura esofágica** en tiempo real en pantalla con alarma visual/sonora a ~41 grados Celsius y **bloqueo automático (Auto-Freeze / Shut-off)** cerca de 42.5–43.0 grados Celsius para prevenir quemadura térmica esofágica. |
| **Microconvexa y Endocavitaria** | `C11-3s` (microconvexa pediátrica/neonatal/vascular difícil), `V11-3Ws` / `V11-3Hs` (endocavitaria transvaginal/transrectal) | `C11-3s`: 4.0 a 10.0 MHz; `V11-3Ws`: 4.0 a 10.0 MHz (banda amplia hasta 11 MHz) | Radio de curvatura muy pequeño (10 a 15 mm) con 128 elementos muy próximos. | Huella mínima con ángulo de apertura extremo (hasta 150–190 grados mediante **ExFOV** en `V11-3Ws`). Permite explorar fontanelas neonatales, espacios intercostales pediátricos o pelvis ginecológica/obstétrica temprana. |

---

## 2.3 Arquitectura de la cadena electrónica de transmisión y recepción (Front-End y Back-End)

Cada cuadro de imagen en el monitor es el resultado de una tubería (pipeline) electrónica determinista que se ejecuta decenas de miles de veces por segundo:

1. **Reloj Maestro y Sincronizador (Master Synchronizer / PRF Generator):**
   - Genera la base de tiempo ultrarprecisa (cristal de referencia en decenas o cientos de MHz) que coordina el disparo de cada pulso (Frecuencia de Repetición de Pulsos, PRF), el inicio de la ventana de recepción, la rampa analógica de TGC y el sincronismo con la señal ECG.
2. **Transmisor / Pulser de Alto Voltaje (TX Pulser):**
   - Conjunto de circuitos MOSFET de conmutación rápida por canal que genera pulsos eléctricos bipolares o formas de onda arbitrarias codificadas (por ejemplo, pulso directo y pulso invertido de 180 grados para armónicos PSH).
   - Controla directamente la amplitud del voltaje de transmisión (**Acoustic Power %** en el menú del equipo, típicamente configurable de 3 a 100 por ciento), lo que regula la presión acústica emitida y, por ende, el Índice Mecánico (MI) y el Índice Térmico (TI).
3. **Conmutador de Transmisión/Recepción (T/R Switch):**
   - Circuito de protección de ultra alta velocidad (diodos limitadores / interruptores CMOS de alto voltaje) situado entre cada canal y el preamplificador. Durante el microsegundo del pulso de transmisión de 100 V, aísla el receptor sensible para evitar su destrucción instantánea; microsegundos después se cierra con mínima resistencia para dejar pasar ecos de apenas 5 a 50 microvoltios.
4. **Preamplificador de Bajo Ruido (LNA) y Amplificador de Ganancia Variable (VGA / TGC):**
   - El **LNA** amplifica los ecos débiles introduciendo el mínimo ruido térmico electrónico posible (figura de ruido menor a 2–3 dB), definiendo el techo de sensibilidad del sistema en campo lejano.
   - A continuación, el bloque **TGC (Time Gain Compensation)** aplica una curva de amplificación que crece dinámicamente con el tiempo de vuelo del eco (compensando la atenuación exponencial del tejido en dB/cm) controlada por los 8 segmentos de ganancia por profundidad del usuario.
5. **Convertidor Analógico-Digital (ADC) por canal:**
   - Digitaliza la señal de radiofrecuencia (RF) amplificada de cada canal físico en paralelo. En sistemas POCUS modernos de gama media-alta como Mindray TE7, operan ADCs de **12 a 14 bits** (rango dinámico instantáneo superior a 72–84 dB por canal, que combinado con TGC supera los 140–180 dB de rango dinámico total del sistema) muestreando típicamente a **40 a 60 MHz** (más de 3 a 4 veces la frecuencia máxima de las sondas lineales, cumpliendo holgadamente el teorema de muestreo de Nyquist).
6. **Conformador de Haces Digital (Digital Beamformer):**
   - **Retardos dinámicos en transmisión (TX Focusing):** Aplica retardos en pasos de nanosegundos a los pulsos enviados a cada cristal para que los frentes de onda esféricos individuales interfieran constructivamente en la profundidad focal elegida (`Focus`).
   - **Retardos dinámicos continuos en recepción (Dynamic Receive Focusing):** A medida que transcurre el tiempo tras el disparo, el beamformer ajusta muestra a muestra los retardos digitales de todos los canales para mantener el foco de recepción alineado de forma continua a cada milímetro de profundidad.
   - **Apertura dinámica (Dynamic Aperture):** Mantiene constante el número f (f-number = Profundidad / Ancho de apertura) activando pocos cristales cerca de la piel y abriendo progresivamente más cristales en profundidad para preservar una resolución lateral uniforme.
   - **Apodización (Apodization):** Pondera la amplitud de los canales (ventana tipo Hanning, Hamming o Gaussiana, dando mayor peso a los cristales centrales y menor a los extremos de la apertura) para suprimir los **lóbulos laterales (side lobes)** que contaminan cavidades anecoicas, a costa de un ligerísimo ensanchamiento del lóbulo principal.
   - **Canales físicos vs. Canales de procesamiento y Multi-Beamforming:** Mientras una tarjeta física portátil posee típicamente 64 a 128 canales físicos de TX/RX multiplexados sobre 192 elementos, el beamformer digital de la familia **Mindray TE7** declara **hasta 55.296 canales de procesamiento** combinando multiplexado, memoria de retardo de alta precisión y **formación simultánea de hasta 8 haces paralelos (8-beamforming)** por cada pulso transmitido (o formación de haces retrospectiva basada en datos de canal de zonas completas en las variantes con plataforma **ZST+** como TE7 Crystal/ACE/Max/TE9). Esto multiplica el Frame Rate (FPS) sin sacrificar densidad de líneas.
7. **Procesamiento de Señal Back-End (Cadena de Modo B):**
   - **Demodulación en cuadratura (I/Q Demodulation):** Multiplica la señal RF conformada por seno y coseno de la frecuencia central de referencia y aplica un filtro pasa-bajos para bajar la señal a banda base compleja (componente en fase I y en cuadratura Q).
   - **Filtrado de banda pasante y Armónicos (THI / PSH):** En modo **PSH (Phase Shift Harmonic Imaging)** el sistema emite dos pulsos consecutivos con fase invertida (0 y 180 grados) por la misma línea y suma sus ecos: la componente lineal fundamental se cancela casi por completo, mientras que el segundo armónico (2 x f0, generado de forma no lineal por la propagación en el tejido y proporcional al cuadrado de la presión) se suma constructivamente, eliminando reverberaciones superficiales y lóbulos laterales.
   - **Detección de envolvente:** Calcula la magnitud instantánea de la señal compleja: `Amplitud = raiz cuadrada de (I al cuadrado + Q al cuadrado)`.
   - **Compresión logarítmica (Log Compression / Dynamic Range):** Los ecos reales abarcan más de 100 a 140 dB (relación de amplitud de 100.000:1 a 10.000.000:1), mientras que el ojo humano y un monitor de 8 bits (256 niveles de gris) solo distinguen unos 30 a 70 dB útiles. La compresión logarítmica convierte la amplitud en decibelios y la mapea a la ventana seleccionada por el control **Dynamic Range** (por ejemplo, 30 a 180 dB en TE7 según preset).
   - **Posprocesamiento espacial y temporal:** Aplicación de **iBeam** (composición espacial multiángulo), **iClear** (filtro anisotrópico adaptativo de supresión de speckle y realce de bordes), **Persistencia** (filtro IIR temporal entre cuadros consecutivos), **Mapa de Grises (Gray Map)** y **Mapa de Tinte (Tint Map)**.
8. **Convertidor de Escaneo (Scan Converter):**
   - Transforma las líneas acústicas adquiridas en coordenadas polares (radio r, ángulo theta en sondas sectoriales y convexas) o inclinadas (en B-Steer lineal) hacia la matriz cartesiana de píxeles X-Y de la pantalla mediante **interpolación bilineal o bicúbica** en tiempo real, evitando artefactos de Moiré y huecos entre líneas divergentes.

---

## 2.4 Biofísica de seguridad acústica en tiempo real (MI y TI)

Bajo el estándar IEC 60601-2-37 y la normativa FDA Track 3, el Mindray TE7 calcula y muestra continuamente en la barra superior de la pantalla dos índices biofísicos de seguridad bajo el principio **ALARA** (As Low As Reasonably Achievable):

### 1. Índice Mecánico (MI - Mechanical Index)
- **Ecuación física:** `MI = P_r.3 / raiz cuadrada de (f_c)`
  - Donde `P_r.3` es la presión negativa pico de rarefacción (en megapascales, MPa) atenuada por un factor estándar de tejido blando de 0.3 dB / cm / MHz en la profundidad de máxima intensidad de pulso, y `f_c` es la frecuencia central del pulso ultrasónico (en MHz).
- **Significado biofísico:** Estima la probabilidad de **cavitación inercial** (crecimiento explosivo y colapso violento de microburbujas gaseosas preexistentes que genera ondas de choque locales y radicales libres).
- **Límites clínicos críticos:**
  - Límite general diagnóstico FDA: **MI menor o igual a 1.9**.
  - **Examen Oftálmico (Ocular / Vaina del Nervio Óptico - DVNO):** Límite estricto obligatorio **MI menor o igual a 0.23** (el Mindray TE7 bloquea automáticamente la potencia acústica en el preset Ocular/Ophthalmic para no superar 0.23).
  - **Pulmón y Contraste con Microburbujas (CEUS / LVO):** En pulmón aireado existe riesgo teórico de hemorragia capilar subpleural si MI supera 0.4–0.7 en exposiciones prolongadas; en contraste con microburbujas se utiliza MI muy bajo (0.05 a 0.20) para oscilar burbujas sin destruirlas, reservando pulsos "Flash" de alto MI (mayor a 0.8) solo para destrucción controlada en estudios de reperfusión.

### 2. Índice Térmico (TI - Thermal Index)
- **Ecuación física general:** `TI = W_0 / W_deg`
  - Donde `W_0` es la potencia acústica promedio temporal emitida por el transductor (en mW) y `W_deg` es la potencia acústica necesaria para elevar la temperatura del tejido en exactamente **1 grado Celsius** en estado estacionario bajo un modelo tisular estandarizado.
- **Tres modelos según anatomía insonada:**
  - **TIS (Soft Tissue Thermal Index):** Asume propagación exclusiva en tejido blando homogéneo (usado en abdomen, partes blandas, vascular, primer trimestre embrionario).
  - **TIB (Bone Thermal Index):** Asume hueso situado en la zona focal del haz (donde la absorción térmica es máxima; estándar en obstetricia de 2.o y 3.er trimestre y ecocardiografía con costillas/hueso cercano).
  - **TIC (Cranial Bone Thermal Index):** Asume hueso cortical directamente adyacente a la superficie del transductor (estándar en **Doppler Transcraneal - DTC**).
- **Límite oftálmico obligatorio:** **TI menor o igual a 1.0** (en el cristalino y la retina la disipación de calor por perfusión es mínima). En exámenes generales, el operador debe limitar el tiempo de exposición cuando TI supera 1.5–2.0 (y especialmente en obstetricia evitar TI mayor a 0.7 por periodos prolongados).

### Controles del operador que modifican MI y TI en tiempo real (esencial para el simulador)

| Control modificado por el usuario | Efecto sobre MI | Efecto sobre TI | Explicación física directa |
|---|---|---|---|
| **Subir Potencia Acústica (Acoustic Power %)** | Sube proporcionalmente | Sube proporcionalmente al cuadrado de la presión | Aumenta el voltaje del pulser TX, elevando tanto la presión pico P_r.3 como la potencia promedio W_0. |
| **Bajar Frecuencia de emisión (f_c)** | Sube (inverso a raiz cuadrada de f_c) | Puede bajar o variar según enfoque | A igual presión pico, ondas de menor frecuencia tienen semiciclos de rarefacción más largos, facilitando cavitación. |
| **Activar Doppler Pulsado (PW) o Color (CDI)** | Generalmente estable o leve aumento | **Sube drásticamente (especialmente en PW)** | En Modo B el haz barre toda la pantalla repartiendo el calor; en **PW** el haz se estaciona sobre una sola línea fija disparando pulsos largos a altísima PRF, concentrando energía térmica en un punto focal. |
| **Subir Escala / PRF en PW o Color** | Sin cambio significativo | **Sube significativamente** | Más pulsos por segundo incrementan el Duty Factor y la potencia temporal promedio (W_0). |
| **Acercar la zona focal (Focus) a superficie o reducir Profundidad** | Cambia según atenuación hasta el foco | Sube si aumenta la PRF máxima y concentración en campo cercano | Menor profundidad habilita mayor PRF (mayor depósito térmico por segundo) y menor atenuación antes del foco. |
| **Aumentar Ganancia B, TGC, Dynamic Range o iClear** | **NINGÚN CAMBIO (0 por ciento)** | **NINGÚN CAMBIO (0 por ciento)** | Son controles exclusivamente de **recepción y posprocesamiento digital**; no alteran la energía acústica emitida al paciente. (Regla de oro ALARA: subir siempre Ganancia antes que Potencia Acústica). |

---

# BLOQUE 3: FUNDAMENTOS FÍSICO-MATEMÁTICOS PROFUNDOS PARA SIMULACIÓN REALISTA

## 3.1 Propagación de ondas e interacción con tejidos humanos

### Velocidad del sonido y error de registro de profundidad (Speed Displacement Artifact)
Todo ecógrafo clínico asume una velocidad constante de propagación en el cuerpo humano de **c_asumida = 1540 m/s** (equivalente a 1.54 mm/microsegundo) para convertir el tiempo de vuelo `t` del eco en profundidad `d`:

`d_mostrada = (c_asumida x t) / 2 = (1540 m/s x t) / 2`

Sin embargo, los tejidos humanos poseen velocidades reales distintas:

| Medio / Tejido humano | Densidad rho (kg/m3) | Velocidad real c (m/s) | Impedancia acústica Z (MRayl) | Coeficiente de atenuación alfa (dB / cm / MHz) |
|---|---|---|---|---|
| Aire (pulmón aireado / gas intestinal) | 1.2 | 330 | 0.0004 | aprox. 12.0 a 40.0 (extrema) |
| Grasa subcutánea / visceral | 950 | 1450 | 1.38 | 0.48 a 0.63 |
| Agua pura / Orina / Derrame seroso simple | 1000 | 1480 | 1.48 | 0.002 a 0.05 (casi nula) |
| Hígado / Riñón / Bazo (parénquima promedio) | 1060 | 1550 a 1560 | 1.65 | 0.50 a 0.70 |
| Sangre entera | 1055 | 1570 | 1.66 | 0.15 a 0.20 |
| Músculo esquelético / Miocardio | 1070 | 1580 a 1585 | 1.69 a 1.70 | 1.0 a 1.5 (a lo largo de fibras) hasta 3.0 (transversal) |
| Tendón / Fascia fibrosa | 1120 | 1750 | 1.96 | 4.0 a 5.0 |
| Hueso cortical (costilla, cráneo, húmero) | 1900 | 3500 a 4080 | 6.65 a 7.80 | 10.0 a 20.0 |

**Consecuencia geométrica para el simulador:** Cuando un pulso atraviesa una capa de tejido de espesor real `L` y velocidad `c_real`, el tiempo real de ida y vuelta es `t = (2 x L) / c_real`, por lo que el ecógrafo la dibuja en una profundidad aparente:
`L_aparente = L x (1540 / c_real)`
- Si atraviesa un lipoma o una gruesa capa de grasa (`c = 1450 m/s`), los ecos tardan un 6.2 por ciento más en volver y el diafragma o vaso situado detrás aparece **desplazado hacia mayor profundidad** (escalón aparente hacia abajo).
- Si atraviesa una prótesis de silicona (`c = 980 a 1050 m/s`), las estructuras posteriores aparecen desplazadas profundamente hacia abajo casi un 50 por ciento.
- Si atraviesa hueso o calcificación delgada (`c = 3500 m/s`), los ecos volverían antes, desplazando la interfaz hacia arriba.

### Impedancia acústica, reflexión perpendicular y Ley de Snell
- **Impedancia acústica específica:** `Z = rho x c` (en Rayls = kg / (m2 x s); en ultrasonido clínico se usa el MegaRayl, `1 MRayl = 10^6 Rayls`).
- **Coeficiente de reflexión de intensidad (incidencia normal a 90 grados):**
  `R = ((Z2 - Z1) / (Z2 + Z1)) al cuadrado`
  Y el **coeficiente de reflexión de amplitud (presión):**
  `r_amp = (Z2 - Z1) / (Z2 + Z1)` (si Z2 < Z1, r_amp es negativo, produciendo inversión de fase de 180 grados).
- **Coeficiente de transmisión de intensidad:**
  `T = 1 - R`
- **Valores clínicos fundamentales:**
  - Interfase Tejido Blando / Tejido Blando (ej. Grasa 1.38 vs. Músculo 1.70 MRayl): `R = ((1.70 - 1.38) / (1.70 + 1.38)) al cuadrado = 0.0108` (aprox. 1 por ciento reflejado, 99 por ciento transmitido; permite ver estructuras profundas).
  - Interfase Tejido Blando / Hueso Cortical (1.65 vs. 7.80 MRayl): `R = 0.42` a `0.45` (más del 40 por ciento se refleja de golpe generando un borde cortical blanco brillante y el resto se absorbe rápidamente en milímetros de hueso -> **sombra acústica limpia**).
  - Interfase Tejido Blando / Aire (1.65 vs. 0.0004 MRayl): `R = 0.9990` (99.9 por ciento reflejado -> barrera infranqueable que explica por qué el gel es obligatorio y por qué la pleura normal refleja todo creando líneas A).
- **Incidencia oblicua y Ley de Snell (refracción):**
  `sen(theta_i) / c1 = sen(theta_t) / c2`
  Donde `theta_i` es el ángulo de incidencia (medido respecto a la normal a la superficie) y `theta_t` es el ángulo de transmisión. El ángulo de reflexión especular es siempre igual al ángulo de incidencia (`theta_r = theta_i`). Si `c2` es distinto de `c1` y el haz incide oblicuamente (ej. al cruzar el músculo recto abdominal o los bordes curvos de un vaso o quiste), el haz se desvía lateralmente y el Scan Converter, que asume propagación en línea recta, proyecta ecos en una posición lateral errónea (artefacto de duplicación o refracción).

### Ley de atenuación exponencial y límite de penetración
La amplitud e intensidad de la onda decaen exponencialmente con la profundidad `z` y la frecuencia `f`:
- **Atenuación en decibelios (ida y vuelta, trayecto total 2 x z):**
  `Atenuacion_dB(z, f) = 2 x alfa_tejido x f_MHz x z_cm`
  Para tejido blando promedio (`alfa = 0.5 dB / cm / MHz` por trayecto de ida), la pérdida ida y vuelta es aproximadamente **`1.0 dB por cada cm de profundidad y por cada MHz de frecuencia`**.
- **Factor multiplicativo lineal de amplitud:**
  `Factor_amplitud(z, f) = 10 elevado a (-Atenuacion_dB / 20)`
- **Ejemplo numérico verificable:**
  - Con sonda cardíaca `P4-2s` a `2.5 MHz` a `16 cm` de profundidad: pérdida ida y vuelta = `2 x 0.5 x 2.5 x 16 = 40 dB` (fácilmente compensable por TGC y LNA; excelente SNR).
  - Con sonda lineal `L12-4s` a `10 MHz` a `16 cm` de profundidad: pérdida ida y vuelta = `2 x 0.5 x 10 x 16 = 160 dB` (supera el rango útil del LNA/ADC -> señal sepultada por el piso de ruido térmico; la profundidad útil real de 10 MHz cae a 4–6 cm).
- **Mecanismos:** Aproximadamente el 80 al 85 por ciento de la atenuación en tejido blando se debe a **absorción viscosa-térmica** (conversión de energía mecánica en calor) y el 15 al 20 por ciento a **dispersión (scattering)** y reflexión fuera del eje de recepción.

### Regímenes de reflexión y dispersión (Especular vs. Difusa vs. Rayleigh)
1. **Reflexión especular (`tamaño_estructura >> longitud_de_onda lambda`):** Ocurre en interfases lisas extensas (pleura, pericardio, diafragma, cápsula renal, pared íntima-media vascular, aguja metálica). Se comporta como un espejo: devuelve un eco brillantísimo únicamente si el haz incide cerca de 90 grados (normal a la interfaz). Si el ángulo se desvía más de 10 a 20 grados, el eco rebota fuera de la apertura del transductor y la pared parece "desaparecer" (dropout especular).
2. **Dispersión difusa o no especular (`tamaño_estructura aprox. igual a lambda`):** Ocurre en superficies rugosas y en la microarquitectura parenquimatosa (hígado, riñón, bazo, miocardio, lóbulos tiroideos). Dispersa energía en todas direcciones, por lo que su visibilidad depende mucho menos del ángulo de incidencia.
3. **Dispersión de Rayleigh (`tamaño_estructura << lambda`, ej. eritrocitos de 7 a 8 micrómetros frente a lambda de 150 a 600 micrómetros):** Dispersión omnidireccional cuya potencia dispersada obedece a la ley:
   `Potencia_Rayleigh proporcional a (diametro a la sexta potencia) x (frecuencia a la cuarta potencia, f^4)`
   Esto explica físicamente dos fenómenos clínicos: (a) la sangre en Modo B a 2.5 MHz se ve anecoica (negra), pero a 15–20 MHz con ganancia alta puede mostrar un fino "humo" ecogénico o contraste espontáneo; y (b) el Doppler Color/PW a frecuencias ligeramente más altas obtiene mayor señal de retrodispersión sanguínea siempre que no la mate la atenuación de profundidad.

---

## 3.2 Resolución espacial 3D, PSF y estadística del Speckle

La calidad de imagen de un motor ecográfico realista está gobernada por la convolución del mapa de reflectividad tisular con la **Función de Dispersión de Punto (PSF - Point Spread Function)** tridimensional, que varía dinámicamente con la profundidad `z`:

1. **Resolución Axial (a lo largo del eje del haz, eje Z_profundidad):**
   - Ecuación exacta: `Resolucion_Axial = SPL / 2 = (N_ciclos x lambda) / 2 = (N_ciclos x c) / (2 x f)`
   - Como `lambda = 1540 m/s / f`, a `2.5 MHz` (`lambda = 0.62 mm`) con 2.5 ciclos la resolución axial es `0.77 mm`; a `10 MHz` (`lambda = 0.154 mm`) con 2.5 ciclos es `0.19 mm`.
   - **Propiedad clave:** La resolución axial es prácticamente constante con la profundidad (aunque empeora levemente en campo lejano porque la atenuación filtra las altas frecuencias del pulso, bajando la frecuencia central efectiva) y **siempre es mejor (más fina)** que la resolución lateral.
2. **Resolución Lateral (perpendicular al haz dentro del plano 2D, eje X):**
   - Igual al ancho efectivo del haz (`Beam_Width(z)`), gobernado por la difracción y la geometría de enfoque:
     - **Zona cercana (Fresnel):** El haz converge desde el ancho de la apertura activa `D` hasta la cintura focal.
     - **Zona focal (Focal Zone):** Anchura mínima teórica aproximadamente `W_foco = 1.02 a 1.22 x lambda x (F / D) = k x lambda x f_number`, donde `F` es la distancia focal y `D` la apertura activa.
     - **Zona lejana (Fraunhofer):** Más allá del foco el haz diverge angularmente (`sen(theta_div) proporcional a lambda / D`), degradando la resolución lateral: un reflector puntual fuera de foco se estira en forma de arco o guion horizontal en el monitor.
3. **Resolución Elevacional (espesor del plano de corte, eje Y perpendicular a la pantalla):**
   - Fijada mecánicamente por la lente acústica del transductor (en arrays 1D convencionales no puede cambiarse desde la consola; el foco elevacional suele situarse a 1.5–3 cm en sondas lineales y a 6–8 cm en sondas sectoriales/convexas).
   - **Artefacto de volumen parcial (Slice-Thickness Artifact):** Cuando una estructura anecoica pequeña (quiste renal, vesícula, luz arterial o aurícula) tiene un diámetro comparable al espesor elevacional del haz (3 a 7 mm fuera del foco elevacional), el haz integra simultáneamente líquido anecoico y pared tisular adyacente, generando un falso "barro" o ecos grises difusos en el interior de la cavidad.

### Génesis físico-matemática del Speckle (grano ecográfico)
El speckle **NO es ruido electrónico aleatorio**; es un patrón determinista de interferencia coherente. Cuando existen numerosos dispersores sub-resolución (más de 10 dispersores aleatorios por celda de resolución PSF) dentro del volumen de muestreo, la señal RF recibida es la suma fasorial (vectorial compleja) de todos los ecos individuales:
- Si las fases coinciden -> **interferencia constructiva** (punto brillante).
- Si las fases se oponen -> **interferencia destructiva** (punto oscuro).
- En tejido completamente desarrollado (fully developed speckle), las componentes `I` y `Q` siguen distribuciones Gaussianas independientes de media cero y varianza `sigma al cuadrado`, por lo que la envolvente de amplitud `A = raiz cuadrada de (I al cuadrado + Q al cuadrado)` sigue exactamente una **Distribución de Rayleigh**:
  `PDF(A) = (A / sigma^2) x exp(-A^2 / (2 x sigma^2))`
  Con una relación media/desviación estándar fija teórica (SNR de speckle puro) de **`1.91`** (independiente de la amplitud media del tejido).
- **Modulación realista del tamaño y contraste del speckle en el simulador:**
  - *A mayor frecuencia:* La celda PSF se achica -> grano de speckle más fino y denso.
  - *Lejos de la zona focal:* La PSF se ensancha lateralmente -> el grano se estira horizontalmente (textura "rayada" o gruesa en campo lejano).
  - *Armónicos (THI/PSH):* Haz más estrecho y menos lóbulos laterales -> grano más fino y cavidades más negras.
  - *iBeam (Spatial Compounding):* Promedia imágenes adquiridas desde 3 a 9 ángulos distintos; como el patrón de fase cambia con el ángulo, el speckle se descorrelaciona y su varianza se reduce en factor `1 / raiz cuadrada de N_angulos`, suavizando el grano y definiendo bordes curvos (pero atenúa sombras acústicas y borra líneas B/A en pulmón).
  - *iClear (Reducción adaptativa de speckle):* Analiza la estructura local (tensor de estructura / coherencia de gradiente): suaviza intensamente a lo largo de regiones homogéneas y a lo largo de bordes, preservando el contraste perpendicular a las paredes anatómicas.

---

## 3.3 Física matemática de los artefactos ecográficos críticos (esenciales en UCI)

1. **Líneas A pulmonares (Reverberación periódica):**
   - Entre la piel/transductor (`z = 0`) y la línea pleural (`z = d_pleura`, coeficiente de reflexión `R = 0.999` frente al aire alveolar), el pulso rebota repetidamente hacia adelante y atrás. Cada viaje adicional tarda `Delta t = (2 x d_pleura) / c`, por lo que el ecógrafo dibuja líneas horizontales hiperecogénicas equidistantes en `z = 2 x d_pleura`, `3 x d_pleura`, `4 x d_pleura`, con intensidad decreciente exponencialmente con el número de rebotes. Indican aireación pulmonar normal (o neumotórax si carecen de deslizamiento pleural).
2. **Líneas B pulmonares (Cola de cometa / Ring-Down hidro-aéreo):**
   - Ocurren cuando tabiques interlobulillares subpleurales engrosados por líquido (edema pulmonar, SDRA, neumonía intersticial) rodeados de alvéolos aireados actúan como microcavidades resonantes acústicas atrapadas. Al excitarse con el pulso incidente, la microtrampa vibra de forma continua emitiendo una estela de energía hacia el transductor durante cientos de microsegundos.
   - El Scan Converter interpreta esa emisión retardada continua como un **rayo vertical hiperecogénico (láser)** que: (a) nace exactamente en la línea pleural, (b) se extiende hasta el fondo del sector sin atenuarse, (c) borra/oculta las líneas A al cruzarlas, y (d) se mueve solidariamente de lado a lado con el **deslizamiento pleural (lung sliding)**.
3. **Sombra acústica limpia vs. Sombra acústica sucia:**
   - *Sombra limpia (Clean Shadow):* Tras costillas, cálculos biliares/renales calcificados o válvulas protésicas metálicas. Al combinar reflexión especular intensa (~42 por ciento) con absorción térmica brutal en el interior del hueso/cálculo, detrás queda una banda **anecoica negra uniforme** con bordes nítidos.
   - *Sombra sucia (Dirty Shadow):* Tras gas intestinal o enfisema subcutáneo. El aire refleja el 99.9 por ciento de la energía con múltiples reverberaciones irregulares y dispersión caótica multifásica, llenando la región posterior con una cortina **gris sucia, turbia y ruidosa** (artefactos de reverberación superpuestos) en lugar de negro puro.
4. **Refuerzo acústico posterior (Posterior Acoustic Enhancement):**
   - La curva TGC del ecógrafo asume que todo el tejido atenúa ~0.5 dB/cm/MHz. Cuando el haz atraviesa una estructura líquida de atenuación casi nula (vejiga urinaria, quiste simple, vesícula biliar, derrame pleural o luz de gran vaso), los ecos llegan al borde posterior con una ganancia neta extra de `Delta_dB = 2 x (alfa_tejido - alfa_liquido) x f_MHz x espesor_liquido_cm`, creando una banda hiperecogénica brillante detrás de la estructura.
5. **Imagen en espejo (Mirror Image Artifact):**
   - Frente a un reflector especular curvo muy fuerte (diafragma sobre el hígado o pericardio posterior), el pulso se refleja hacia una estructura real, vuelve al espejo y retorna al transductor con un retardo adicional `2 x d_estructura_espejo / c`. El ecógrafo proyecta una copia fantasma simétrica al otro lado del espejo (por ejemplo, falso parénquima hepático por encima del diafragma en un pulmón normal, o falsa arteria subclavia duplicada debajo de la pleura).
6. **Refracción lateral de bordes (Edge Shadowing):**
   - Cuando el haz incide tangencialmente en las paredes curvas laterales de un vaso (carótida, femoral, cefálica) o un quiste, la diferencia de velocidad de propagación (`c_pared` vs `c_sangre/grasa`) desvía los rayos hacia afuera por Ley de Snell y produce reflexión crítica, dejando **dos finas sombras oscuras verticales** que caen desde los bordes laterales del círculo vascular.
7. **Anisotropía (Dependencia angular extrema en tendones, nervios y músculo):**
   - Los haces de colágeno en tendones (ej. tendón del bíceps) y los fascículos nerviosos son reflectores cilíndricos altamente ordenados. A incidencia estrictamente perpendicular (90 grados respecto al eje longitudinal del tendón) se ven hiperecogénicos brillantes; basta inclinar la sonda (Tilt) solo **2 a 5 grados** para que los ecos especulares se desvíen fuera de la apertura y el tendón se torne **hipoecoico o casi negro**, simulando falsamente un desgarro o tendinopatía. En el simulador se modela multiplicando la reflectividad especular fibrilar por `exp(-((angulo_tilt / angulo_critico) al cuadrado))` con `angulo_critico = 3 a 6 grados` para tendones y `8 a 12 grados` para nervios periféricos.
8. **Lóbulos laterales y de rejilla (Side Lobes / Grating Lobes):**
   - Energía acústica secundaria emitida fuera del eje central del haz principal. Si un lóbulo lateral golpea un reflector muy brillante fuera del eje (ej. pared calcificada o gas adyacente a la vejiga o aurícula), el sistema coloca ese eco sobre la línea principal en medio de la cavidad anecoica, creando pseudobarro o falsas membranas. Se suprimen con apodización y armónicos THI/PSH.
9. **Artefacto de centelleo (Twinkling Artifact) en Doppler Color:**
   - Detrás de superficies fuertemente reflectoras y microscópicamente rugosas (litiasis renal, calcificaciones arteriales, clips quirúrgicos), el jitter de fase del reloj del equipo interactúa con microreflexiones incoherentes generando una cola alternante rápida de píxeles rojos y azules en Doppler Color que imita flujo turbulento donde no hay sangre.

---

## 3.4 Procesamiento matemático profundo del Doppler (FFT y Autocorrelación)

### Ecuación Doppler y tabla de sensibilidad al error angular
El desplazamiento de frecuencia `Delta f` (en Hz) recibido de eritrocitos moviéndose a velocidad `V` (en m/s) respecto a un haz de frecuencia central `f0` (en Hz) bajo un ángulo de insonación `theta` entre el haz acústico y el vector de flujo es:

`Delta f = (2 x f0 x V x cos(theta)) / c`

Despejando la velocidad estimada por el ecógrafo:

`V_estimada = (c x Delta f) / (2 x f0 x cos(theta_corregido))`

El error porcentual de velocidad introducido por un error de estimación angular `Delta_theta` (en radianes) crece de manera no lineal según la derivada `tan(theta) x Delta_theta`:

| Ángulo real de insonación `theta` (grados) | `cos(theta)` | Error de velocidad si operador falla por +5 grados (%) | Error de velocidad si operador falla por -5 grados (%) | Evaluación clínica en Mindray TE7 / Guías vasculares |
|---|---|---|---|---|
| **0 grados** (paralelo al flujo, ideal en cardiología) | 1.000 | +0.4 % | +0.4 % | Óptimo absoluto (error despreciable; en cardiología normalmente no se aplica corrección angular). |
| **20 grados** | 0.940 | +3.7 % | -2.9 % | Excelente precisión clínica. |
| **30 grados** | 0.866 | +5.7 % | -4.5 % | Muy buena precisión. |
| **45 grados** | 0.707 | +9.9 % | -7.7 % | Aceptable en vascular periférico. |
| **60 grados** (límite clínico máximo en vascular) | 0.500 | **+18.3 %** | **-12.8 %** | Límite superior aceptado (por ello existe el botón `Quick Angle` de 60 grados en TE7). |
| **70 grados** | 0.342 | **+32.1 %** | **-19.1 %** | **Inaceptable clínicamente** (el error se dispara exponencialmente). |
| **80 grados** | 0.174 | **+99.2 %** (casi el doble) | **-32.9 %** | Catastrófico: un error de apenas 5 grados duplica la velocidad reportada (falso diagnóstico de estenosis severa). |
| **90 grados** (perpendicular al vaso) | 0.000 | Infinito (sin señal Doppler) | Infinito (sin señal Doppler) | `Delta f = 0 Hz`; el Doppler direccional no detecta flujo (solo Power Doppler percibe mínima dispersión por apertura finita). |

### Cadena matemática del Doppler Espectral (PW y CW)
1. **Muestreo en puerta de rango (Range Gate en PW) vs. Recepción continua (CW):**
   - En **PW**, el equipo dispara pulsos cortos a frecuencia `PRF` y únicamente abre la compuerta de muestreo en el instante `t_gate = (2 x profundidad_SV) / c` durante una ventana temporal proporcional al tamaño del volumen de muestra (`SV Gate Size`). Cada pulso aporta **una muestra compleja I/Q** de la fase de los eritrocitos en esa celda.
   - En **CW**, la mitad de los cristales de la sonda sectorial (o uno de los dos cristales de una sonda lápiz ciega) transmite continuamente mientras la otra mitad recibe continuamente. No existe muestreo discreto por pulsos -> **no existe límite de Nyquist**, pero se pierde por completo la resolución en profundidad (ambigüedad de rango total: registra simultáneamente todos los flujos que atraviesan la línea).
2. **Filtro de Pared pasa-altos (Wall Filter / Clutter Rejection):**
   - Las paredes arteriales, las válvulas cardíacas y el miocardio producen ecos **40 a 60 dB más intensos** que los eritrocitos, pero se mueven lentamente (baja frecuencia Doppler, usualmente 20 a 300 Hz). Un filtro digital pasa-altos (IIR o FIR de regresión polinómica) elimina las frecuencias cercanas a 0 Hz alrededor de la línea base. Si el operador sube demasiado el Wall Filter, borra el flujo diastólico lento (falseando el cálculo de VFD e Índice de Resistencia).
3. **Ventaneo temporal y Transformada Rápida de Fourier (FFT):**
   - Las muestras I/Q filtradas se agrupan en bloques deslizantes de `N = 64, 128 o 256` muestras (típicamente 5 a 15 ms de datos, con solapamiento de 50 a 75 por ciento), multiplicados por una ventana suave (Hanning o Hamming) para evitar fugas espectrales.
   - Se aplica una **FFT compleja de N puntos**, descomponiendo las frecuencias positivas (flujo hacia la sonda, arriba de la línea base) y negativas (flujo que se aleja, debajo de la línea base). El cuadrado de la magnitud de cada bin de frecuencia se comprime logarítmicamente y se pinta como intensidad de brillo en la columna vertical de velocidad del sonograma.
4. **Ventana sistólica limpia vs. Ensanchamiento espectral (Spectral Broadening):**
   - **Flujo laminar (plug flow en TSVI/aorta o parabólico en carótida normal):** Dentro de una puerta PW pequeña (1 a 2 mm) colocada en el centro del vaso, casi todos los eritrocitos viajan a la misma velocidad pico -> la energía FFT se concentra en una fina envoltura superior brillante dejando un espacio negro debajo (**ventana sistólica limpia**).
   - **Ensanchamiento espectral REAL (Turbulencia):** Tras una estenosis arterial o valvular, aparecen vórtices y remolinos con eritrocitos viajando simultáneamente a múltiples velocidades y ángulos -> la ventana sistólica se rellena completamente de gris brillante hasta la línea base.
   - **Ensanchamiento espectral ARTEFACTUAL (errores de operador a simular):** (a) Puerta `SV` demasiado grande que abarca desde el centro rápido hasta la capa límite lenta junto a la pared del vaso; (b) **Ganancia PW excesiva** que satura el piso de ruido rellenando la ventana; (c) Sonda muy cercana a un vaso superficial donde la gran apertura introduce múltiples ángulos de insonación simultáneos (ensanchamiento geométrico por ancho de banda de apertura).

### Cadena matemática del Doppler Color (CDI) y Power Doppler (PDI): Autocorrelación de Kasai
Calcular una FFT de 128 muestras para cada uno de los miles de píxeles dentro de una caja 2D requeriría cientos de pulsos por línea, reduciendo la velocidad de imagen a menos de 1 cuadro por segundo. Por ello, todos los ecógrafos clínicos emplean el **estimador de autocorrelación de fase de Kasai**:
- Para cada línea dentro de la caja ROI de color, el sistema dispara una ráfaga rápida de **`N_packet` pulsos consecutivos** (**Packet Size / Ensemble Length**, típicamente 6 a 16 pulsos).
- Tras aplicar un filtro de pared por línea, calcula la autocorrelación compleja de retardo 1 (`R(1)` entre pulsos sucesivos `k` y `k+1`) y de retardo 0 (`R(0)`, potencia total):
  - `R(0) = Suma de [ I(k)^2 + Q(k)^2 ]`
  - `R(1) = Suma de [ (I(k) x I(k+1) + Q(k) x Q(k+1)) + j x (I(k) x Q(k+1) - Q(k) x I(k+1)) ]`
- A partir de estos dos números complejos, el ecógrafo extrae instantáneamente los **tres momentos espectrales** por píxel:
  1. **Velocidad media y dirección (Modo Color CDI):** `Delta_fase = atan2(Im(R(1)), Re(R(1)))`, proporcional a la velocidad media con signo (`BART`: Blue Away = azul se aleja, Red Towards = rojo se acerca; invertible con `Invert`). Sufre aliasing cuando `|Delta_fase| > pi` (velocidad supera límite de Nyquist, saltando abruptamente de rojo brillante a azul brillante por el extremo superior de la barra de color).
  2. **Varianza de fase (Turbulencia / Mapas con varianza):** `Varianza = 1 - (|R(1)| / R(0))`. Cuando el flujo es turbulento, las fases entre pulsos varían erráticamente y `|R(1)|` cae respecto a `R(0)`; el mapa de color añade tinte **verde o mosaico multicolor** (típico en chorros de insuficiencia mitral o estenosis aórtica).
  3. **Potencia Doppler integrada (Power Doppler PDI):** Grafica directamente `log(R(0))`. Como solo mide la energía total de los eritrocitos en movimiento sin depender del signo de fase: (a) **no sufre aliasing**, (b) es **mucho más sensible a flujos lentos y profundos**, (c) es **casi insensible al ángulo de insonación** (hasta cerca de 85–88 grados), pero (d) pierde información de velocidad y es muy vulnerable al artefacto de movimiento tisular ("flash artifact"). En **DirPDI (Power Doppler Direccional)** se conserva la amplitud de potencia `R(0)` pero se tiñe en dos gamas (por ejemplo, rojo/naranja vs. azul/cian) usando únicamente el signo de `Im(R(1))`.

---

## 3.5 Ecuación maestra de sincronización temporal, Nyquist y Frame Rate (FPS)

La física del tiempo de vuelo impone restricciones estrictas de velocidad temporal que el simulador debe calcular en vivo:

1. **Tiempo de vuelo ida y vuelta por línea acústica (TOF):**
   `TOF = (2 x Profundidad_cm) / 154.000 cm/s`
   Equivalente exacto en microsegundos: **`TOF_us = 13.0 x Profundidad_cm`** (ejemplo: a 10 cm, `TOF = 130 microsegundos`; a 20 cm, `TOF = 260 microsegundos`).
2. **PRF máximo físico sin ambigüedad de rango:**
   `PRF_max_Hz = 1 / TOF = 77.000 / Profundidad_cm`
   (Ejemplo: a 5 cm -> `PRF_max = 15.4 kHz`; a 15 cm -> `PRF_max = 5.13 kHz`; a 20 cm -> `PRF_max = 3.85 kHz`).
3. **Límite de Nyquist y velocidad máxima sin aliasing:**
   - `f_Nyquist = PRF / 2`
   - Sustituyendo en la ecuación Doppler:
     `V_max_sin_aliasing = (c x PRF) / (4 x f0 x cos(theta))`
   - Si la velocidad real del flujo supera `V_max_sin_aliasing` (con línea base centrada en 0), ocurre **Aliasing** (el pico se corta por arriba y reaparece plegado por abajo). Desplazar la **Línea Base** hacia un extremo duplica el rango unidireccional hasta casi `PRF` completo (`2 x V_max_sin_aliasing`), pero sin eliminar el límite físico si el flujo excede ese doble rango.
4. **Ecuación exacta del Frame Rate (FPS) en Modo B puro:**
   `Tiempo_cuadro_B = (Lineas_2D x N_focos_TX x TOF) / Factor_MultiBeam`
   `FPS_B = 1 / Tiempo_cuadro_B`
   - **Impacto de múltiples focos:** Pasar de 1 foco transmisor a 2 focos divide el FPS prácticamente a la mitad (salvo en modo ZST+ retrospectivo donde no hay focos transmisores discretos por línea).
   - **Impacto de Densidad de Línea y Ancho de Sector:** Reducir el ancho del sector cardíaco (FOV) al 50 por ciento duplica los FPS (crucial en ecocardiografía para ver válvulas rápidas o frecuencias cardíacas de 140 lpm).
5. **Ecuación exacta del Frame Rate (FPS) en Modo Color (B + CDI):**
   `Tiempo_cuadro_Color = (Lineas_2D x N_focos_TX x TOF / Factor_MultiBeam) + (Lineas_Color_ROI x Packet_Size x TOF_color)`
   `FPS_Color = 1 / Tiempo_cuadro_Color`
   - Como cada línea de color requiere entre 8 y 16 disparos (`Packet_Size`), ensanchar la caja ROI de color o profundizar su borde inferior desploma los FPS de 50 Hz a 8–15 Hz.
6. **Reparto temporal en Modos Duplex y Triplex (Time-Sharing / Interleaving):**
   - **Modo No Simultáneo (Update congelado):** El 100 por ciento de los pulsos se dedica al haz PW -> máxima `PRF` disponible (máxima escala sin aliasing) y máxima nitidez del sonograma, mientras la imagen 2D queda congelada como mapa de referencia.
   - **Modo Duplex Simultáneo (B + PW vivo) o Triplex (B + Color + PW vivo):** El sincronizador intercala ráfagas de pulsos PW con barridos parciales de líneas 2D y Color. Como resultado inevitable: (a) la `PRF` máxima efectiva del PW cae típicamente a la mitad o menos (reduciendo el límite de Nyquist y precipitando aliasing en flujos rápidos), y (b) el FPS de la imagen 2D/Color cae drásticamente (a 5–12 FPS).

---

## 3.6 Cinemática espacial 3D del transductor (6 grados de libertad) y convenciones de orientación

Para transformar un volumen anatómico 3D en un corte planar 2D realista, el motor de simulación debe parametrizar los **6 grados de libertad (6-DOF)** más la fuerza axial de compresión (7.a variable mecánica):

1. **Deslizamiento (Sliding / Translación en X e Y sobre la piel):** Mueve el punto de apoyo sobre la superficie cutánea cambiando la ventana anatómica (ej. deslizar de espacio intercostal paraesternal a ventana apical o seguir una vena cefálica a lo largo del antebrazo).
2. **Inclinación fuera del plano (Tilting / Fanning — Pitch perpendicular al plano de corte):** Mantiene la huella fija en la piel y abanica la cola de la sonda de lado a lado perpendicularmente al eje largo de la huella, barriendo cortes paralelos en abanico (ej. en eje corto paraesternal, inclinar desde la base aórtica hacia válvula mitral, músculos papilares y ápex; o inducir anisotropía sobre un tendón).
3. **Balanceo dentro del plano (Rocking / Heel-Toe — Roll dentro del plano de corte):** Inclina la sonda hacia el marcador o hacia el extremo opuesto manteniendo el mismo plano anatómico; desplaza la estructura hacia la izquierda o derecha de la pantalla y mejora el ángulo de incidencia especular (clave para hacer brillar una aguja o alinear el flujo con el haz Doppler).
4. **Rotación axial (Rotation / Yaw de 0 a 360 grados):** Gira la sonda sobre su eje longitudinal sin mover el punto de contacto. Un giro de 90 grados en sentido horario transforma un corte de **eje corto (transversal)** en un **eje largo (longitudinal)** (por ejemplo, de vasos redondos y músculo en "cielo estrellado" a vasos tubulares y músculo fibrilar estriado; o de PLAX a PSAX en corazón).
5. **Compresión axial (Z-force / Presión sobre la piel):** Deforma elásticamente el campo anatómico según la rigidez tisular (módulo de Young) y la presión intraluminal:
   - Tejido subcutáneo y músculo: compresión moderada progresiva.
   - **Venas periféricas y yugular (baja presión ~5 a 12 mmHg):** Se aplanan elípticamente y colapsan por completo (luz cero, flujo Doppler apagado) bajo presión leve a moderada (prueba de compresibilidad venosa para descartar TVP).
   - **Arterias (alta presión ~80 a 120 mmHg):** Mantienen sección circular y pulsatilidad sistólica bajo presiones moderadas; solo se deforman ligeramente bajo presión intensa.
   - **Globo ocular (DVNO):** Exceso de presión deforma la cámara anterior y eleva artificialmente la presión intraocular (contraindicado; el simulador debe alertar presión excesiva).

### Convenciones internacionales de orientación de la marca (Probe Marker vs. Screen Marker)
- **Convención General / Abdominal / Vascular / Urgencias / Pulmonar / Anestesia:** El indicador de pantalla (punto o logo Mindray `M`) se ubica a la **IZQUIERDA** de la pantalla.
  - En cortes transversales: marcador físico hacia la **derecha del paciente** -> el lado derecho del paciente aparece a la izquierda de la pantalla (igual que una TC axial).
  - En cortes longitudinales/sagitales: marcador físico hacia **cefálico (cabeza del paciente)** -> cefálico aparece a la izquierda de la pantalla y caudal a la derecha.
- **Convención Cardiológica (Ecocardiografía):** El indicador de pantalla se ubica a la **DERECHA** de la pantalla (al activar cualquier preset `Cardiac`, el Mindray TE7 invierte automáticamente la ubicación del marcador hacia la derecha).
  - En Paraesternal Eje Largo (PLAX): marcador dirigido hacia el hombro derecho del paciente -> aorta y base cardíaca a la derecha de la pantalla, ápex hacia la izquierda.
  - En Apical 4 Cámaras (A4C): marcador hacia la axila izquierda del paciente (aprox. hora 3) -> cavidades izquierdas (VI y AI) a la derecha de la pantalla y cavidades derechas (VD y AD) a la izquierda.


---

# BLOQUE 4: ANÁLISIS FORENSE DEL MINDRAY TE7, INTERFAZ TÁCTIL Y PRESETS

## 4.1 Especificaciones de hardware y arquitectura del sistema (TE7 / TE7 Crystal / TE7 ACE / TE7 Max)

Con base en la ficha oficial *Mindray TE7 Technical Specifications* y los manuales de operador *TE7 ACE Basic Volume* y *FDA Rev. 7.0 (TE5 / TE7 / TE7 Max / TE9)*:

### Pantalla vertical sellada y resistencia ambiental
- **TE7 / TE7 Crystal / TE7 ACE:** Pantalla LED vertical antirreflejo de **15 pulgadas**, ángulo de visión de **85 grados** en los cuatro ejes (izquierda, derecha, arriba y abajo), frecuencia de refresco de **60 Hz**, resolución **768 x 1024 píxeles** en unidades TE7 iniciales y **800 x 1200 píxeles** en revisiones TE7 ACE / Crystal (orientación vertical retrato).
- **TE7 Max (evolución de pantalla ampliada):** Pantalla LED vertical antirreflejo de **21.5 pulgadas Full HD (1080 x 1920 píxeles)** con marco ultradelgado, orientada verticalmente para mostrar simultáneamente imagen 2D grande, trazos espectrales, paneles de Smart Tools y controles táctiles sin comprimir el área diagnóstica.
- **Tecnología táctil clínica:** Panel táctil capacitivo proyectado de vidrio continuo sellado sin bordes ni hendiduras, calibrado para responder con precisión utilizando **guantes de látex o nitrilo húmedos, gel conductor sobre la pantalla y fundas plásticas estériles**.
- **Función de bloqueo de desinfección (Screen Lock):** Botón dedicado en pantalla que bloquea la entrada táctil durante **10 segundos** (o hasta desbloqueo intencional en revisiones recientes) para pasar toallas desinfectantes sobre el vidrio sin cerrar el examen ni alterar parámetros.
- **Grados de protección IEC y aislamiento eléctrico:** Equipo Clase I con alimentación interna, partes aplicadas Tipo BF (sondas y módulo ECG). Sellado contra ingreso de líquidos: Unidad principal `IPX0`, Transductores `IPX7` (inmersión temporal del cabezal y cable distal hasta línea de inmersión), Pedal inalámbrico `IPX8`, Adaptador de corriente `IPX1`.

### Dimensiones, peso, puertos, batería, almacenamiento y Cine Loop
- **Dimensiones y peso de la unidad principal (TE7 / TE7 ACE):** `295 mm (ancho) x 380 mm (alto) x 97 mm (profundidad)`; peso aproximado **6.0 a 6.1 kg** (sin batería; aprox. 7.0 kg con paquete de batería instalado). En **TE7 Max**, la consola con pantalla de 21.5 pulgadas se integra sobre un carro dedicado de ergonomía vertical con cable de poder retráctil automático.
- **Carro rodante oficial (TE7 Cart):** Altura regulable de `1266 a 1556 mm`, ancho `535 mm`, profundidad `620 mm`, peso aprox. `50 kg`, 4 ruedas médicas de `125 mm` con freno total independiente, basculación independiente de la pantalla (**50 grados hacia arriba / 5 grados hacia abajo**), cesta de almacenamiento, soporte de desinfectante y soporte de mesa opcional (~2.5 kg).
- **Conectores de transductores:** **3 puertos activos embebidos** con conmutación electrónica directa desde la pantalla (sin desconectar cables) y **4 soportes desmontables** de fácil limpieza. Puerto dedicado para módulo ECG de 3 derivaciones (opcional/reservado) y soporte de sonda lápiz CW en configuraciones habilitadas.
- **Batería y tiempos de arranque:**
  - Batería recargable de iones de litio **`14.8 V / 5800 mAh`**.
  - Autonomía: **mayor a 2 horas (120 minutos)** de escaneo continuo real; **mayor a 22 horas** en modo espera (Standby); recarga completa en **menos de 4 horas** (en TE7 Max la autonomía de batería integrada extendida alcanza aprox. 2 horas continuas y se recarga automáticamente al enchufar su cable retráctil).
  - Tiempos de operación: Arranque en frío desde apagado total **menor a 25 segundos**; apagado completo **menor a 15 segundos**; reactivación desde Standby en **aproximadamente 3 segundos**.
- **Memoria de bucle de cine (Cine Loop) y almacenamiento SSD:**
  - Unidad de estado sólido interna (**SSD de 120 GB o 128 GB** según revisión), con **más de 74 GB** libres reservados para base de datos de pacientes (capacidad aproximada de **354.313 cuadros individuales**).
  - Capacidad de **Cine Loop**: hasta **32.346 cuadros en Modo 2D** o hasta **427 segundos continuos en Modo M / PW / CW** (dependiendo del modo, tamaño de imagen y versión de firmware).
  - Guardado de clips configurable: **Prospectivo** (desde que se pulsa guardar hacia adelante, preajustable hasta **480 segundos**) y **Retrospectivo** (guardando lo recién escaneado antes de pulsar guardar o Freeze, preajustable hasta **120 segundos** o por número de ciclos cardíacos si hay ECG conectado).
- **Puertos de conectividad y periféricos:**
  - `4 puertos USB 3.0`, `1 salida HDMI`, `1 puerto Ethernet RJ45`, `Wi-Fi integrado 802.11 b/g/n` (hasta 300 Mbps, seguridad WEP / WPA-PSK / WPA2-PSK; dual-band en revisiones recientes).
  - Protocolos clínicos: **DICOM 3.0** completo (Verify SCU/SCP, Store, Print, Storage Commitment, Media Exchange, Worklist con soporte HL7, Query/Retrieve, MPPS, Structured Reports para Cardiología, Vascular, OB/GYN y Mama), `iStorage`, `eGateway`, integración nativa con `Q-Path` y app `MedTouch` (iOS/Android).
  - Periféricos compatibles: Pedal inalámbrico (`WFREC-1` + `WFSW-2/WFSW-3`), lectores de códigos de barras (`Symbol LS2208`, `DS6067`), impresoras térmicas médicas (`SONY UP-D897` B/N, `SONY UP-D25MD` Color).
- **Control manos libres (iVocal y botones en sonda):**
  - **iVocal:** Control por comandos de voz mediante micrófono Bluetooth/inalámbrico que permite ejecutar acciones críticas sin tocar la pantalla durante procedimientos estériles (ej. "Freeze", "Unfreeze", "Save Image", "Save Clip", "Color", "Depth increase/decrease", "Gain increase/decrease").
  - **Botones programables en el mango de la sonda:** Sondas especializadas como `L12-3VNs` (y `L11-3VNs` / `L12-3RCs` según configuración) integran **3 botones físicos sellados directamente en el transductor**, programables por el usuario (por defecto: Freeze, Save Image/Clip, activar iNeedle+ / Color o cambiar profundidad/ganancia) operando a través de la funda estéril.

---

## 4.2 Mapa completo de la Interfaz Gráfica de Usuario (GUI) y Diccionario de Gestos Multi-Touch

La pantalla vertical del Mindray TE7 divide el espacio de arriba hacia abajo siguiendo un flujo visual ergonómico diseñado para lectura rápida a distancia de un brazo:

### Distribución espacial exacta de arriba hacia abajo
1. **Barra Superior de Estado e Información del Paciente (Header Bar):**
   - Extremo izquierdo: Logo/estado de red, nombre del hospital/institución, **ID, Apellido, Nombre, Sexo y Edad del paciente**, botón rápido de acceso a nuevo paciente (`Patient`) y `iStation` (archivo de estudios).
   - Centro: **Sonda activa** (ej. `P4-2s` o `L12-4s`), **Examen / Preset activo** (ej. `Cardiac`, `Lung`, `Vascular`), indicador de **MI** (ej. `MI 1.1`), indicador de **TI** (`TIS`, `TIB` o `TIC`, ej. `TIS 0.4`), y **Temperatura esofágica** en grados Celsius cuando está conectada la sonda TEE (`P7-3Ts` / `P8-3Ts`).
   - Extremo derecho: Fecha y hora, icono de batería con porcentaje/tiempo restante, estado Wi-Fi/DICOM, botón de **Bloqueo de pantalla de 10 s** (icono de candado/limpieza) y menú de configuración (`Setup`).
2. **Área Principal de Imagen Ecográfica (Image Display Area):**
   - Ocupa el centro-superior (alrededor del 60 al 65 por ciento de la altura total en 2D puro, expandible al ~90 por ciento en `iZoom`).
   - **Marcador de orientación (Screen Marker):** Punto o logo `M` en la esquina superior izquierda (General/Vascular/Pulmón/Abdomen) o esquina superior derecha (Cardiología).
   - **Columna derecha del área de imagen:**
     - **Regla milimetrada de profundidad** con marcas mayores cada 1 cm y menores cada 0.5 cm.
     - **Indicadores triangulares de Zona Focal (`Focus`)** desplazables verticalmente sobre la regla.
     - **Barra de escala de grises (Grayscale Bar)** y, cuando Color/Power está activo, **Barra de escala de velocidades Color (Color Bar)** con valores numéricos en cm/s (ej. `+60` arriba, `0` línea base y `-60` abajo) y botón rápido de desplazamiento de línea base.
   - **Bloque de telemetría de parámetros acústicos (esquina superior izquierda o derecha de la imagen):** Muestra en tiempo real `F` (Frecuencia fundamental o `FH` armónica en MHz), `D` (Profundidad en cm), `G` (Ganancia), `FR` (Frame Rate en Hz/FPS), `DR` (Dynamic Range en dB), `iClear` nivel, `iBeam` nivel, y en Color/PW muestra `PRF` (kHz), `WF` (Hz), `SV` (mm) y `Angle` (grados).
   - **Widget Lateral Deslizable de 8 Bandas de TGC (Slide-Out TGC Drawer):**
     - En estado normal permanece replegado como una pestaña discreta en el borde derecho/lateral de la imagen para no obstruir la anatomía.
     - Al tocar la pestaña o deslizar hacia adentro, se despliega una superposición translúcida con **8 controles deslizantes horizontales alineados exactamente con las 8 franjas de profundidad** de la imagen.
     - El operador puede ajustar una banda individual o **dibujar toda la curva de compensación en un solo trazo continuo vertical con el dedo**, observando la variación de brillo en vivo; tras unos segundos de inactividad o al tocar fuera, el panel TGC se oculta automáticamente.
   - **Miniaturas en columna lateral izquierda/derecha (Thumbnail Clipboard):** Muestra capturas fijas y clips guardados del examen en curso para revisión instantánea.
3. **Área Inferior Dividida para Modos Temporales (M / PW / CW / TDI):**
   - Al activar Modo M, PW, CW o TDI, el área de imagen se divide verticalmente (arriba: 2D con línea de cursor y puerta SV; abajo: sonograma espectral o trazado M con regla de velocidad en cm/s o m/s y eje temporal horizontal). Las proporciones son ajustables (`V2:3`, `V3:2`, `V3:1`, `V1:1`, `FULL`).
4. **Panel Inferior de Control Táctil Contextual (Touch Control Panel):**
   - **Fila de pestañas de modo:** Botones grandes e inequívocos para `B`, `C` (Color), `P` (Power), `M`, `PW`, `CW`, `TDI`, más acceso directo a `Exam/Probe` (selector instantáneo de las 3 sondas conectadas y presets) y `Smart Tools` (`Smart VTI`, `Smart IVC`, `Smart B-line`, `Auto EF`, `Smart Bladder`, `iNeedle+`).
   - **Zona central de botones contextuales y barras deslizadoras:** Muestra únicamente los parámetros pertinentes al modo activo (en página 1 los controles primarios: `Gain`, `Depth`, `Freq`, `Focus`, `Scale/PRF`, `Steer`, `Angle`, `Baseline`, `iTouch`; y deslizando a página 2 los controles avanzados: `DR`, `iClear`, `iBeam`, `Persist`, `Line Density`, `Gray/Tint Map`, `Priority`, `Packet Size`, `Wall Filter`).
   - **Fila fija inferior de acciones rápidas (Action Bar):** Botones de gran tamaño siempre en la misma posición física para memoria muscular: `Freeze` (congelar/descongelar), `Save Image` (guardar captura), `Save Clip` (guardar cine), `Caliper` (medición genérica), `Calc` (paquetes de cálculo clínico), `Comment / Body Mark` (anotaciones y 144 pictogramas anatómicos), `Review / Report` y `End Exam`.

### Diccionario completo de gestos Multi-Touch del Mindray TE7

| Gesto táctil | Contexto activo | Acción ejecutada en el equipo |
|---|---|---|
| **Toque simple (Single Tap)** | Sobre botones, pestañas o parámetros | Selecciona modo, activa función o incrementa/decrementa un paso fino en barras de control. |
| **Doble toque (Double Tap)** | Sobre el área de imagen ecográfica | Activa o desactiva **`iZoom` (pantalla completa)** ampliando la imagen ecográfica al máximo de la pantalla vertical, ocultando barras secundarias. |
| **Pellizco con dos dedos (Pinch In / Pinch Out)** | Sobre la imagen 2D (en vivo o congelada) | Activa y escala **Zoom** (en modo vivo permite **Write Zoom / Spot Zoom** de alta resolución reasignando líneas a la región ampliada; en modo congelado ejecuta **Read Zoom** con paneo mediante arrastre). |
| **Arrastre con un dedo dentro de la imagen** | En Modo Color/Power/PW | Mueve en tiempo real la **caja ROI de Color** (arrastrando el centro), redimensiona su ancho/alto (arrastrando bordes/esquinas), o mueve la **puerta del Volumen de Muestra (SV)** y la línea cursora M/PW/CW. |
| **Deslizamiento horizontal o vertical sobre barra/zona dedicada** | En modo vivo (controles rápidos) | Ajusta suavemente **Ganancia** (deslizando en barra de ganancia), **Profundidad** (subir/bajar rango), o desplaza la **Línea Base** arriba/abajo arrastrándola directamente en la barra de color o en el espectro PW. |
| **Rotación con dos dedos (Two-Finger Twist) o slider dedicado** | En PW (corrección angular) o Free Xros M | Rota el **cursor de corrección de ángulo Doppler** (`-80` a `+80` grados) para alinearlo exactamente paralelo a las paredes del vaso, o rota la línea de **Modo M Anatómico** en 360 grados. |
| **Arrastre horizontal sobre la barra de Cine Loop** | En estado **`Freeze` (Congelado)** | Desplaza cuadro a cuadro hacia adelante y hacia atrás por el búfer de Cine Loop (hasta 32.346 cuadros) para localizar exactamente el fin de diástole (mayor cavidad VI) o fin de sístole (menor cavidad VI). |
| **Trazo continuo vertical sobre panel TGC** | Con el cajón **TGC de 8 bandas** abierto | Redibuja simultáneamente las 8 ganancias por profundidad siguiendo exactamente la curva trazada por el dedo. |
| **Arrastre de nodos circulares con lupa de precisión** | En **`Caliper` / `Calc`** (congelado) | Coloca y ajusta con precisión submilimétrica los cursores de medición sin que el dedo tape el punto exacto (el sistema desplaza el cursor unos milímetros por encima del dedo o muestra retícula de enfoque). |

---

## 4.3 Tabla comparativa interna de los Presets Clínicos (Exam Modes) del Mindray TE7

El Mindray TE7 incluye **29 modos de examen de fábrica** (más presets ilimitados definidos por el usuario). Al seleccionar un preset, el equipo no solo cambia la etiqueta superior: reconfigura profundamente la frecuencia, armónicos, mapa de grises, compresión dinámica, filtros espaciales, convención de marcador y límites biofísicos de potencia acústica:

| Preset Clínico (Exam Mode) | Sonda habitual | Profundidad inicial típica | Frecuencia / Armónico (THI/PSH) | Dynamic Range (dB) | iBeam (Compounding) | iClear (Speckle) | Persistencia | Marcador de pantalla | Particularidades críticas de fábrica |
|---|---|---|---|---|---|---|---|---|---|
| **Adult Cardiac (Cardíaco Adulto)** | `P4-2s` / `SP5-1s` | 14 a 16 cm | Armónico `FH` (ej. 1.7/3.4 o 2.0/4.0 MHz) | Bajo-Medio (50–65 dB, alto contraste endocárdico) | **Off** (requiere máximo FPS) | Bajo (1 a 2) | Muy baja (0 a 1, para no emborronar válvulas rápidas) | **DERECHA** | Prioriza FPS altos (45–70+ Hz), alto contraste sangre negra vs. miocardio brillante, ECG listo, paquete Cardiac Calc, Smart VTI y Auto EF habilitados. |
| **Cardiac Difficult (Cardíaco Difícil / Pen)** | `P4-2s` / `SP5-1s` | 16 a 20 cm | Fundamental baja o Armónico Pen (1.5–3.0 MHz) | Medio (55–70 dB) | Off | Medio (2 a 3) | Baja (1 a 2) | **DERECHA** | Baja la frecuencia central para maximizar penetración en pacientes obesos o con EPOC/enfisema; activa `Echo Boost` en versiones compatibles. |
| **Lung / Critical Care (Pulmonar)** | `C5-2s`, `P4-2s`, `L12-4s` | 10 a 14 cm (convexa/sectorial) o 4 a 6 cm (lineal) | Fundamental (o Armónico suave según sonda) | Bajo-Medio (50–65 dB) | **APAGADO (Off) OBLIGATORIO** | **APAGADO (Off) o mínimo (0–1)** | **Baja / Off (0)** | **IZQUIERDA** | **Regla crítica pulmonar:** Se apagan `iBeam`, `iClear` y `THI` excesivo porque esos algoritmos están diseñados para borrar artefactos, y en pulmón el diagnóstico depende de **preservar intactas las Líneas A y Líneas B**. El foco se ubica exactamente en la **línea pleural** (2 a 4 cm). Habilita `Smart B-line`. |
| **Abdomen (Abdominal General)** | `C5-2s` / `SC5-1s` | 14 a 18 cm | Armónico `FH` / `PSH` (3.0–4.5 MHz) | Alto (70–90+ dB, grises suaves parenquimatosos) | **Alto (2 a 3)** | **Alto (3 a 5)** | Media (2 a 3) | **IZQUIERDA** | Prioriza resolución de contraste en parénquima hepático, renal y esplénico para diferenciar lesiones sutiles hipo/isoecogénicas; activa `TSI: General`. |
| **EM FAST / Urgencias (eFAST)** | `C5-2s` / `P4-2s` | 14 a 16 cm | Armónico / Fundamental equilibrado | Medio (60–75 dB) | Medio (1 a 2) | Medio (2 a 3) | Baja (1) | **IZQUIERDA** | Equilibrio entre rapidez (FPS medio-alto) y contraste para detectar rápidamente franjas anecoicas de líquido libre en Morrison, esplenorrenal, pelvis y pericardio. |
| **Vascular Carotid / Arterial / Venous** | `L12-4s` / `L12-3RCs` | 3.5 a 5.0 cm | Alta freq Fundamental/Armónico (7–11 MHz) | Medio-Alto (65–80 dB) | **Alto (2 a 3)** | **Alto (3 a 5)** | Media (2 a 3) | **IZQUIERDA** | Define nítidamente la doble línea íntima-media (IMT) y placas ateromatosas; habilita `Smart Track` (`L12-4s`), `B/Color Steer` y escala Doppler adaptada (alta en Carótida ~40–60 cm/s, muy baja en Venoso ~8–18 cm/s). |
| **Vascular Access (Acceso Vascular)** | `L12-4s` / `L12-3VNs` / `L14-6Ns` | 2.5 a 4.0 cm | Alta freq (9–12 MHz) | Medio (60–75 dB) | Medio-Alto (2) | Medio (2 a 3) | Baja (1) | **IZQUIERDA** | Optimizado para seguimiento en tiempo real de punta de aguja y colapso venoso; acceso directo de un toque a `iNeedle+` y `eSpacial Navi` (si sonda compatible). |
| **TCD (Transcraneal / DTC)** | `P4-2s` / `SP5-1s` | 14 a 16 cm | Baja frecuencia fundamental (~2.0 MHz) | Medio (60 dB) | Off | Bajo (1) | Baja | **IZQUIERDA** | Alta potencia acústica permitida para atravesar la escama temporal del cráneo; muestra **`TIC`** (Índice Térmico Craneal) en pantalla; PRF/escala de color y PW ajustada para arteria cerebral media (50–150 cm/s). |
| **Nerve / MSK (Nervio y Musculoesquelético)** | `L14-6Ns` / `L12-4s` / `L12-3VNs` | 2.5 a 4.5 cm | Muy alta frecuencia (10–14 MHz) | Medio-Alto (65–85 dB) | **Alto (2 a 3)** | **Alto (3 a 5)** | Baja-Media | **IZQUIERDA** | Realza la ecotextura en "panal de abeja" de fascículos nerviosos y patrón fibrilar tendinoso; acceso rápido a `iNeedle+` para bloqueos regionales. |
| **Ophthalmic / Ocular (Vaina Nervio Óptico - DVNO)** | `L12-4s` / `L14-6Ns` | 4.0 a 5.0 cm | Alta frecuencia (8–12 MHz) | Medio (60–70 dB) | Medio (1 a 2) | Medio (2 a 3) | Baja | **IZQUIERDA** | **RESTRICCIÓN DE SEGURIDAD AUTOMÁTICA ESTRICTA (FDA):** El firmware bloquea automáticamente la potencia acústica para garantizar **`MI menor o igual a 0.23`** y **`TI (TIS/TIB) menor o igual a 1.0`** (protección contra cataratas y daño retiniano). Jamás debe medirse DVNO usando un preset Vascular o Partes Blandas sin bajar MI. |

---

# BLOQUE 5: MECÁNICA EXACTA DE TODOS LOS MODOS DE IMAGEN Y COMBINACIONES

En esta sección se detalla para cada modo del Mindray TE7: **(a)** procesamiento interno, **(b)** controles táctiles y rangos numéricos reales (especificando variaciones por sonda/firmware), y **(c)** cambio exacto visible en pantalla y audible en altavoces.

## 5.1 Modo B (2D Escala de Grises)

- **(a) Funcionamiento interno:** Emite pulsos cortos en abanico o paralelo, conforma el haz con enfoque dinámico en recepción, demodula envolvente I/Q, aplica TGC, compresión logarítmica y Scan Conversion a 256 niveles de gris (8 bits).
- **(b) Controles táctiles y rangos reales (Mindray TE7 / TE7 ACE / TE7 Max):**
  - **Frequency (Frecuencia):** Conmuta entre 3 a 5 niveles por sonda combinando **Fundamental (`F`)** y **Armónico de inversión de fase (`FH` / `THI` / `PSH`)** — habitualmente etiquetados como `Pen` (Penetración), `Gen` (General) y `Res` (Resolución) o valores exactos en MHz según sonda (ej. `L12-4s`: fundamental 6.0 / 8.0 / 11.0 MHz, armónico FH 9.0 / 11.0 MHz; `P4-2s`: fundamental 2.0 / 2.5 / 3.5 MHz, armónico FH 3.4 / 4.0 MHz).
  - **Gain (Ganancia B):** Rango **`0 a 100`** (pasos de 1 unidad; en algunos menús equivale a ajuste aproximado de -30 a +30 dB respecto al nivel nominal del preset).
  - **TGC (8 segmentos):** 8 deslizadores horizontales independientes distribuidos uniformemente a lo largo de la profundidad actual; cada segmento ajusta la ganancia local en aprox. +/- 15 a 20 dB. (En algunas versiones/presets cardíacos avanzados de la serie TE se añade **LGC** de ganancia lateral para compensar sombras costales laterales).
  - **Depth (Profundidad):** Dependiente estrictamente de la sonda: `L12-4s` / `L14-6Ns`: aprox. **1.5 a 12 cm** (pasos de 0.5 a 1 cm); `P4-2s` / `SP5-1s`: **4 a 30–35 cm**; `C5-2s` / `SC5-1s`: **4 a 35–40 cm**.
  - **Focus Position y Focus Number:** Posición deslizable a lo largo de la regla de profundidad; número de focos seleccionable de **1 a 4 focos** (en arquitectura convencional TE7; en variantes con plataforma ZST+ como TE7 Crystal/Max el enfoque dinámico es continuo en toda la profundidad sin penalización por foco múltiple).
  - **Dynamic Range (Rango Dinámico - DR):** Rango típico **`30 a 180 dB`** (hasta 240 dB en algunas revisiones de software, en pasos de 5 dB; rango clínico habitual 45 a 95 dB).
  - **Gray Map (Mapa de Grises):** Múltiples curvas de transferencia gamma/sigmoidea (típicamente **1 a 8** mapas predefinidos).
  - **Tint Map (Mapa de Colorización / Chroma):** **`Off` (escala de grises clásica) y niveles 1 a 8** (tonos Sepia/Ámbar, Azul Hielo, Oro Vascular, Púrpura, etc.).
  - **Persistence (Persistencia temporal):** **`0 a 7`** (8 niveles; 0 = sin promediado temporal).
  - **Line Density (Densidad de Líneas):** **`L` (Low), `M` (Medium), `H` (High), `UH` (Ultra High)** según modo/sonda.
  - **FOV (Ancho de Sector) y ExFOV:** Reduce el ancho del sector en 3 a 4 pasos (ej. 100%, 75%, 50%) para subir FPS; **ExFOV** en sondas lineales abre los extremos laterales formando un **trapecio** (~15 a 20 grados extra por lado) y en convexas/endocavitarias expande el ángulo de apertura.
  - **B-Steer (Inclinación 2D):** Solo en sondas lineales (ej. `-12, -6, 0, +6, +12 grados` o pasos similares según sonda) para orientar el haz perpendicular a una aguja o tendón oblicuo.
  - **iBeam (Spatial Compounding):** **`Off` y niveles 1 a 3** (o hasta 4 según sonda/preset; disponible principalmente en sondas lineales y convexas, desactivado en cardíaco y pulmonar).
  - **iClear (Reducción de Speckle):** **`Off` y niveles 1 a 7** (7 niveles progresivos de suavizado adaptativo y realce de bordes).
  - **TSI (Tissue Specific Imaging):** `General`, `Muscle`, `Fluid`, `Fat` (ajusta internamente la velocidad del sonido asumida ligeramente alrededor de 1540 m/s para optimizar el enfoque de recepción en pacientes obesos o colecciones líquidas).
  - **FCI (Frequency Compounding Imaging) y Echo Boost:** Disponibles según sonda y versión de firmware (FCI promedia sub-bandas de frecuencia para bajar speckle; Echo Boost optimiza ganancia adaptativa de señal débil en cardíaco difícil).
  - **Orientación (L/R Flip, U/D Flip, Rotation):** Inversión izquierda-derecha (mueve el marcador de pantalla), inversión arriba-abajo y rotación en pasos de 90 grados (`0, 90, 180, 270 grados`).
  - **Acoustic Power (Potencia Acústica):** **`3% a 100%`** (pasos de 3–5%, bloqueada automáticamente a tope bajo en Ocular).
  - **iTouch (en Modo B):** Optimización automática en un toque que analiza el histograma de brillo por profundidad y reajusta instantáneamente **Ganancia B global y la curva TGC de 8 bandas** para uniformar la imagen.
- **(c) Efecto visual exacto en pantalla:**
  - *Subir DR* vuelve la imagen más suave, "aterciopelada" y rica en matices de gris (ideal para parénquima hepático); *bajar DR* hace la imagen más dura, contrastada en blanco y negro puro (ideal para bordes endocárdicos y vasos).
  - *Subir Persistencia* aplasta el ruido electrónico y el parpadeo, pero crea un rastro fantasmal ("efecto estela") en válvulas cardíacas rápidas.
  - *Subir iClear* limpia el grano de speckle y afila contornos, pero en niveles extremos (6–7) produce un aspecto "plástico/pintura al óleo" que puede ocultar microcalcificaciones o ecotexturas sutiles.

---

## 5.2 Modo M (Movimiento), Modo M Anatómico (Free Xros M) y Color M (Free Xros CM)

- **(a) Funcionamiento interno:** En **Modo M clásico**, el sistema muestrea una sola línea acústica fija a altísima frecuencia temporal (típicamente 1000 a 2000 líneas por segundo) y grafica la intensidad de brillo (profundidad en eje vertical) desplazándose en función del tiempo (eje horizontal). En **Free Xros M (Modo M Anatómico)** el procesador reconstruye la línea M interpolando píxeles en tiempo real desde la matriz 2D a lo largo de cualquier segmento rotado libremente en 360 grados (hasta 3 líneas simultáneas según licencia/firmware). En **Free Xros CM (Color M)** superpone los datos de velocidad Doppler Color sobre el trazado espacio-temporal M (útil para medir la velocidad de propagación del flujo mitral `Vp` en función diastólica).
- **(b) Controles táctiles y rangos reales:**
  - **Previsualización B+M vs. Barrido activo:** Al tocar `M`, aparece primero la línea punteada sobre 2D para posicionarla; al tocar `Update` (o segundo toque en `M`) arranca el barrido temporal inferior.
  - **Sweep Speed (Velocidad de Barrido):** **`0 a 5`** (6 niveles, equivalentes aprox. a 25 mm/s hasta 200 mm/s).
  - **M Gain:** `0 a 100` (independiente o acoplada a Ganancia B).
  - **M Dynamic Range:** `30 a 180 dB`.
  - **M Soften (Suavizado M):** `0 a 4` (suaviza el grano del trazado M).
  - **Edge Enhance (Realce de bordes):** `0 a 3` (afila el contorno endocárdico y del anillo tricuspídeo).
  - **Display Format:** `V2:3`, `V3:2`, `V3:1`, `FULL` (pantalla completa solo M).
  - **Free Xros M Angle:** Rotación libre de **`0 a 360 grados`** (pasos de 1 grado mediante gesto de dos dedos o barra táctil).
  - **Gray Map / Tint Map:** Igual que Modo B.
- **(c) Efecto visual exacto:**
  - En pulmón normal produce el **"Signo de la Orilla del Mar" (Seashore Sign)**: líneas paralelas rectas arriba de la pleura (pared torácica inmóvil) y patrón arenoso granulado abajo (deslizamiento pulmonar); en neumotórax produce el **"Signo del Código de Barras / Estratosfera"** (líneas rectas paralelas tanto arriba como abajo).
  - En TAPSE (anillo lateral tricuspídeo) o medición de diámetro VI, subir la velocidad de barrido estira horizontalmente las ondas facilitando la medición temporal precisa (ms), mientras que bajarla permite ver más ciclos respiratorios juntos (ideal para VCI).

---

## 5.3 Modo Doppler Color (CDI - Color Flow Imaging)

- **(a) Funcionamiento interno:** Ejecuta autocorrelación de fase de Kasai dentro de una caja delimitada (ROI) superpuesta al 2D, codificando velocidad media y dirección (`BART`: rojo hacia el transductor, azul alejándose).
- **(b) Controles táctiles y rangos reales:**
  - **ROI Position & Size:** Arrastrable y redimensionable directamente en pantalla.
  - **Steer (Inclinación angular de la caja en sondas lineales):** Valores típicos **`-20, -15, -10, 0, +10, +15, +20 grados`** (dependiente de la sonda lineal; no aplica en sectorial/convexa). Crucial para lograr ángulo menor a 60 grados en vasos paralelos a la piel como carótida o cefálica.
  - **Color Gain:** **`0 a 100`** (pasos de 1–2).
  - **Scale / PRF:** Rango amplio dependiente de sonda y profundidad, típicamente **`0.3 kHz a 15+ kHz`** (mostrado en barra de color en cm/s, ej. desde `+/- 5 cm/s` en venoso hasta `+/- 80 a 120 cm/s` en cardíaco/arterial).
  - **Baseline (Línea Base):** Desplazable en pasos discretos (típicamente **-8 a +8** o 17 posiciones en la barra) para desplazar el cero hacia arriba o abajo.
  - **Wall Filter (WF - Filtro de Pared):** **`0 a 7`** (8 niveles verificados directamente en el manual oficial del TE7; ajustan el corte pasa-altos proporcionalmente a la PRF).
  - **Packet Size (Tamaño de Paquete / Ensemble):** **`0 a 3`** (4 niveles: Bajo a Alto, equivalente a 6–16 pulsos por línea).
  - **Flow State (Estado de Flujo):** **`L` (Low), `M` (Medium), `H` (High)** (preset rápido que ajusta coordinadamente PRF, WF y persistencia para flujo lento, medio o rápido).
  - **Priority (Prioridad de Color / Tissue Priority):** **`0% a 100%`** (define el umbral de brillo en escala de grises por encima del cual el píxel 2D tiene prioridad y oculta al píxel de color).
  - **Persistence / Smooth (Persistencia y Suavizado espacial):** Persistencia `0 a 6`; Smooth `0 a 6`.
  - **Color Map (Mapa de Color):** Múltiples mapas de velocidad pura (`V0 a V10`) y **mapas de velocidad + varianza (`VV0 a VV9`)** que añaden color verde/amarillo en presencia de turbulencia.
  - **Invert:** Invierte la polaridad rojo/azul (útil en vascular cuando se prefiere ver arterias en rojo y venas en azul independientemente de la dirección de la sonda).
  - **B/C Align y Dual Live:** `B/C Align` alinea el ángulo de B-Steer con Color Steer; `Dual Live` muestra lado a lado Modo B puro (izquierda) y B + Color (derecha) en tiempo real.
  - **iTouch (en Modo Color):** Optimiza automáticamente **Color Gain** (y en `L12-4s` vascular, junto con `Smart Track`, reorienta automáticamente la caja ROI y el Steer siguiendo el vaso).
- **(c) Efecto visual exacto:**
  - *Subir Ganancia de Color en exceso* provoca **"Color Bleed" / confetti de ruido**: píxeles rojos y azules aleatorios invaden el parénquima sólido fuera de los vasos.
  - *Bajar Escala/PRF* aumenta la sensibilidad a flujos lentos (venas, perfusión tiroidea), pero provoca **Aliasing en mosaico** dentro de arterias rápidas; *subir Escala/PRF* limpia el aliasing arterial pero hace desaparecer el flujo venoso lento.
  - *Bajar Priority* permite que el tejido gris tape el color cerca de las paredes (bueno para evitar sangrado sobre paredes calcificadas); *subir Priority* permite que el color pinte hasta el borde mismo de la íntima (útil en vasos pequeños).
  - *Subir Packet Size* mejora drásticamente la sensibilidad y suavidad del color, pero **desploma los FPS**.

---

## 5.4 Modo Power Doppler (PDI) y Power Doppler Direccional (DirPDI)

- **(a) Funcionamiento interno:** Estima únicamente la energía integrada `R(0)` de la señal Doppler de los eritrocitos en movimiento (PDI clásico monocromático naranja/oro) o añade el signo de dirección (`DirPDI` bicolor rojo/azul basado en potencia).
- **(b) Controles táctiles y rangos reales:** Comparte con CDI `Gain (0–100)`, `Scale/PRF`, `Wall Filter (0–7)`, `Packet Size (0–3)`, `Priority (0–100%)`, `Smooth`, `Persistence`, `Steer` (lineal), `Flow State`, `Invert` (en DirPDI), más **Dynamic Range de Power** (`10 a 70 dB`) y selección de **Power Map (`P0–P3` monocromático y `dP0–dP3` direccional)**. No tiene control de Baseline en PDI puro porque no representa velocidad con signo.
- **(c) Efecto visual exacto:**
  - **Ausencia total de aliasing** independientemente de cuán baja sea la escala.
  - Detecta perfusión parenquimatosa lenta (riñón, testículo, sinovitis MSK) y venas profundas casi perpendiculares al haz (ángulos de 75 a 85 grados donde CDI muestra negro).
  - Muy susceptible al **"Flash Artifact"**: cualquier movimiento respiratorio, latido transmitido o temblor de la mano tiñe súbitamente toda la caja de naranja brillante durante medio segundo.

---

## 5.5 Modo Doppler Pulsado (PW) y Alto PRF (HPRF)

- **(a) Funcionamiento interno:** Muestrea con precisión de profundidad mediante una puerta de rango (`SV Gate`) y ejecuta FFT continua en tiempo real para dibujar velocidad vs. tiempo y sintetizar audio Doppler estéreo (los desplazamientos Doppler de 100 Hz a 12 kHz caen exactamente en el rango audible humano). Cuando el operador sube la escala por encima del `PRF_max` físico permitido por la profundidad de la puerta, el equipo activa **HPRF (High Pulse Repetition Frequency)**: dispara el siguiente pulso antes de que vuelva el eco del anterior, duplicando o triplicando el límite de Nyquist a cambio de introducir **1 o más puertas fantasma adicionales** más superficiales a lo largo de la línea Doppler (ambigüedad de rango: si una puerta fantasma cae sobre otro vaso o válvula, ambos espectros se superponen).
- **(b) Controles táctiles y rangos reales:**
  - **SV (Sample Volume Gate Size):** **`0.5 mm a 20 mm`** (pasos de 0.5–1 mm; uso clínico: **1 a 2 mm** en arterias/carótida/TSVI para mantener flujo laminar con ventana sistólica limpia; **3 a 5 mm** en válvulas/llenado mitral/venas).
  - **Angle Correction (Corrección de Ángulo):** **`-80 a +80 grados`** (pasos de 1 grado) + botón **`Quick Angle`** que salta instantáneamente entre **`-60, 0 y +60 grados`**. (Nota clínica: el sistema advierte o colorea en rojo/amarillo si el ángulo supera 60 grados por error trigonométrico excesivo).
  - **Scale / PRF:** Dependiente de sonda y profundidad (ej. `0.7 kHz a 24+ kHz` en HPRF; velocidades de +/- 15 cm/s hasta +/- 400+ cm/s según frecuencia y ángulo).
  - **HPRF:** Activación automática al exceder el límite de PRF convencional o conmutador **`On / Off`**.
  - **Baseline (Línea Base):** **9 posiciones** discretas (desplaza el cero desde el centro hacia el extremo inferior o superior para evitar aliasing unidireccional).
  - **PW Gain:** `0 a 100`.
  - **Dynamic Range espectral:** `24 a 72 dB` (pasos de 4 dB).
  - **Wall Filter (WF):** `0 a 7` niveles (o valores directos en Hz, aprox. **25 Hz a 1000+ Hz** escalados con PRF).
  - **Sweep Speed:** `0 a 5` (6 velocidades de barrido).
  - **Audio Volume:** `0 a 100%` (salida estéreo separando flujo anterógrado en un canal y retrógrado en el otro).
  - **PW Steer:** Inclinación del haz Doppler en sondas lineales (ej. `-20 a +20 grados`).
  - **Invert y Auto Invert:** Invierte el espectro arriba/abajo; `Auto Invert` voltea automáticamente el espectro si el ángulo corregido supera 90 grados.
  - **T/F Res (Time / Frequency Resolution):** `0 a 3` (intercambia longitud de ventana FFT: mayor resolución temporal para picos agudos vs. mayor resolución frecuencial para curvas suaves).
  - **Auto Calc / Auto Trace (Trazo automático en vivo):** `On / Off`, selección de **1 a 5 ciclos cardíacos**, dirección (`Above`, `Below`, `Both`), tipo de envoltura (`Peak` / `Mean`), **`Trace Sensitivity`** (`0 a 5`) y **`Trace Smooth`** (`0 a 5`). Calcula en vivo VPS, VFD, TAMAX, TAMEAN, VTI, IR, IP y FC.
  - **Duplex / Simultaneous:** `On / Off` (y botón `Update` para alternar entre actualización 2D y espectro PW puro).
  - **iTouch (en Modo PW):** Un toque optimiza automáticamente **Baseline, Scale/PRF y Wall Filter** para centrar y desplegar el espectro sin aliasing ni recorte.
- **(c) Efecto visual y auditivo exacto:**
  - *Audio Doppler real:* Un flujo laminar arterial suena como un **"whoosh" tonal limpio y nítido** de tono proporcional a la velocidad; un flujo turbulento suena **áspero, ronco y ruidoso**; un flujo venoso suena como un **viento grave continuo modulado por la respiración**.
  - *Aliasing en PW:* El pico sistólico toca el techo del sonograma, se corta en seco y su punta reaparece invertida desde el fondo inferior del trazado.

---

## 5.6 Modo Doppler Continuo (CW)

- **(a) Funcionamiento interno:** Disponible exclusivamente en sondas **Phased Array** (`P4-2s`, `SP5-1s`, `P7-3s`, TEE `P7-3Ts`) o sonda lápiz dedicada (si el equipo cuenta con el puerto). Emite y recibe de forma continua sin puerta de profundidad, registrando la suma espectral de todas las velocidades a lo largo de la línea cursora.
- **(b) Controles táctiles y rangos reales:** Línea cursora con marcador de **foco CW** (marca donde el haz es más estrecho, NO es una puerta de profundidad), **Scale** hasta **6 a 10+ m/s** (sin aliasing práctico), `Baseline` (9 niveles), `Gain (0–100)`, `Wall Filter`, `Dynamic Range`, `Sweep Speed`, `Invert`, `Audio Volume`, `Gray/Tint Map`, `Auto Calc`. No tiene `SV Gate Size` ni `HPRF`, y en cardiología habitualmente se mantiene `Angle = 0 grados` (se busca alineación física paralela al jet).
- **(c) Efecto visual exacto:**
  - Como captura todas las velocidades desde 0 m/s hasta la velocidad pico máxima del orificio estenótico/regurgitante a lo largo del haz, el espectro CW **siempre aparece relleno por completo** (nunca tiene ventana sistólica limpia como el PW laminar), pero permite medir con total fidelidad jets de estenosis aórtica de 4.5 m/s o insuficiencia tricuspídea de 3.8 m/s sin ningún aliasing.

---

## 5.7 Modo Doppler Tisular (TDI: TVI, TEI, TVD / PW-TDI y TVM)

- **(a) Funcionamiento interno:** Invierte radicalmente los filtros y ganancias del Doppler convencional:
  - En Doppler sanguíneo se usa **Filtro de Pared ALTO** (rechaza pared lenta y brillante) y **Ganancia ALTA** (amplifica sangre débil y rápida).
  - En **TDI** se **baja drásticamente la ganancia y el filtro de pared (filtro pasa-bajos de velocidad)** y se aplica un umbral de amplitud alta para **descartar por completo la sangre rápida/débil y conservar exclusivamente la señal intensa y lenta del miocardio** (velocidades fisiológicas de **5 a 25 cm/s**).
- **(b) Modalidades TDI soportadas en Mindray TE7 (con sondas cardíacas `P4-2s` / `SP5-1s` / TEE):**
  - **TVI (Tissue Velocity Imaging):** Mapa 2D codificado en color de la velocidad miocárdica (escala típica `+/- 15 a 25 cm/s`).
  - **TEI (Tissue Energy Imaging):** Equivalente a Power Doppler pero para energía de movimiento tisular.
  - **TVM (Tissue Velocity M-Mode):** Superposición del color de velocidad miocárdica sobre el trazado de Modo M.
  - **TVD / PW-TDI (Tissue Velocity Doppler Espectral):** Doppler pulsado tisular colocando una puerta `SV` de **3 a 5 mm** sobre el **anillo mitral septal o lateral** (o anillo tricuspídeo para el VD) en vista Apical 4 Cámaras, con escala típica de **+/- 20 a 30 cm/s**, ganancia baja y filtro de pared mínimo.
- **(c) Efecto visual exacto:**
  - En **PW-TDI del anillo mitral** se observan tres ondas nítidas bien definidas respecto a la línea base: una onda positiva sistólica (**`s'`** hacia el ápex, normal mayor a 7–8 cm/s) y dos ondas negativas diastólicas (**`e'`** de relajación protodiastólica temprana, normal > 7 cm/s septal y > 10 cm/s lateral; y **`a'`** por contracción auricular). En el anillo tricuspídeo la onda sistólica **`S'`** normal es mayor a 9.5 cm/s.

---

## 5.8 Modos Combinados Simultáneos (Duplex y Triplex) y lógica de `Update` vs. `Simultaneous`

| Modo combinado | ¿Qué corre en vivo? | Impacto en FPS 2D/Color y PRF espectral | Uso clínico óptimo en Mindray TE7 |
|---|---|---|---|
| **B + M** | 2D vivo + trazo M vivo (intercalado) | Caída leve-moderada de FPS 2D; M conserva alta resolución temporal. | TAPSE, diámetros VI, VCI respiratoria, deslizamiento pleural. |
| **B + Color (CDI) o B + Power (PDI)** | 2D vivo + caja Color/Power viva | Caída severa de FPS (de ~55 Hz a 12–28 Hz) proporcional al ancho/profundidad de ROI y Packet Size. | Búsqueda de jets valvulares, permeabilidad vascular, confirmación de arteria vs. nervio. |
| **B + PW (Duplex NO simultáneo — modo `Update`)** | **2D congelado** + espectro PW vivo al 100% | **Sin penalización de PRF:** máxima velocidad medible sin aliasing y espectro más nítido. Al pulsar `Update`, congela el PW y reactiva el 2D para recolocar la puerta SV. | **Estándar obligatorio en Cardiología (TSVI, llenado mitral)** y arterias rápidas profundas donde se necesita máxima PRF. |
| **B + PW (Duplex Simultáneo)** | 2D vivo + espectro PW vivo simultáneamente | El sistema comparte pulsos (`Time-Sharing`): la **PRF máxima del PW cae a la mitad** (precipita aliasing precoz) y el FPS 2D baja a 10–18 Hz. | Vasos superficiales lentos o pacientes con movimiento respiratorio donde es vital vigilar que la puerta SV no se salga del vaso. |
| **B + CW** | 2D congelado + espectro CW vivo (alternable con `Update`) | CW requiere el 100% de la apertura del transductor (emisión/recepción continua), por lo que **no puede correr estrictamente simultáneo con 2D en el mismo milisegundo** (el equipo congela 2D mientras mide CW, con actualización periódica opcional). | Estenosis aórtica, insuficiencia tricuspídea (PSAP), gradientes altos > 2 m/s. |
| **B + Color + M (`Free Xros CM`)** | 2D + Color + M-Color vivos | FPS moderado-bajo. | Velocidad de propagación mitral (`Vp`), timing de regurgitación valvular. |
| **B + Color + PW (Triplex Simultáneo) o B + Power + PW** | Los 3 modos corren vivos al mismo tiempo | **Penalización temporal máxima:** FPS de 2D/Color cae a **5–12 Hz** y la PRF máxima disponible en PW se reduce drásticamente (alto riesgo de aliasing en arterias rápidas). | Útil brevemente en vascular periférico (ej. carótida o acceso vascular) para confirmar que la puerta PW sigue en el centro del chorro de color; al medir velocidades picos reales se recomienda pulsar `Update` o pasar a Duplex congelado para recuperar PRF completa. |


---

# BLOQUE 6: PAQUETES DE MEDICIONES CLÍNICAS, FÓRMULAS Y SMART TOOLS

Todas las ecuaciones presentadas a continuación corresponden a las implementadas en el *Operator's Manual — Advanced Volume* de la serie Mindray TE7 / TE7 ACE / TE7 Max y a las guías ASE/EACVI de cuantificación, redactadas en texto plano verificable y directamente programable.

## 6.1 Mediciones Genéricas Básicas (2D, Modo M y Doppler)

### En Modo B (2D)
- **Distancia (Distance):** Distancia euclidiana entre 2 cursores `(x1, y1)` y `(x2, y2)` en cm o mm: `D = raiz cuadrada de ((x2 - x1) al cuadrado + (y2 - y1) al cuadrado)`.
- **Profundidad (Depth):** Distancia vertical desde la superficie del transductor (y = 0) hasta un punto marcado (cm).
- **Ángulo (Angle):** Ángulo en grados entre dos segmentos definidos por 4 puntos (útil en ortopedia, cadera pediátrica y MSK).
- **Área y Perímetro (Area / Circumference):**
  - *Elipse (Ellipse):* El operador fija eje mayor `a` y ajusta eje menor `b`: `Area = (pi / 4) x a x b = 0.7854 x a x b`; Perímetro aproximado por Ramanujan `P = pi x [ 3 x (a/2 + b/2) - raiz cuadrada de ((3 x a/2 + b/2) x (a/2 + 3 x b/2)) ]`.
  - *Trazo Libre (Trace) y Spline:* Integración poligonal (fórmula del cordón / Shoelace) sobre los vértices trazados con el dedo.
  - *Cruz (Cross):* Dos ejes ortogonales `D1` y `D2` que calculan área elíptica `Area = (pi / 4) x D1 x D2`.
- **Volumen (Volume):**
  - *Método de 3 Distancias Ortogonales (Elipsoide — ej. vejiga, tiroides, próstata, riñón):* Se miden largo `D1`, anteroposterior `D2` en longitudinal y transverso `D3` en corte axial:
    `Volumen (mL) = (pi / 6) x D1 x D2 x D3 = 0.5236 x D1 x D2 x D3` (con diámetros en cm; en algunas fórmulas vesicales configurables por usuario se permite factor `0.52`, `0.625` o `0.70` según geometría).
  - *Método de 1 Distancia (Esfera):* `Volumen = (pi / 6) x (D al cubo) = 0.5236 x (D al cubo)`.
  - *Método Área-Longitud (Area-Length):* `Volumen = (8 x (Area al cuadrado)) / (3 x pi x Longitud) = 0.8488 x (Area al cuadrado) / Longitud`.
- **Relación (Ratio):** `Ratio = D1 / D2` o `Area1 / Area2`.
- **Porcentaje de Estenosis (% Stenosis):**
  - *Por Diámetro:* `% Estenosis_D = ((D_total - D_residual) / D_total) x 100`
  - *Por Área:* `% Estenosis_A = ((Area_total - Area_residual) / Area_total) x 100`

### En Modo M
- **Distancia (mm o cm):** Separación vertical entre dos interfaces en el mismo instante de tiempo `t` (ej. DDVI, DSVI, TAPSE, grosor septal).
- **Tiempo (ms o s):** Separación horizontal `Delta t = t2 - t1` entre dos eventos mecánicos.
- **Pendiente (Slope en cm/s):** Velocidad de desplazamiento de una estructura entre dos puntos: `Slope = |y2 - y1| / |t2 - t1|`.
- **Frecuencia Cardíaca (FC en lpm):** El usuario coloca dos cursores abarcando `N_ciclos` (configurable de 1 a 5 latidos; por defecto 2 ciclos para promediar variabilidad):
  `FC (lpm) = (60 x N_ciclos) / Delta_t_segundos`

### En Modo Doppler Espectral (PW / CW)
- **Velocidad puntual (`V` en cm/s o m/s):** Lectura directa en el eje vertical con gradiente instantáneo `PG = 4 x (V_m_s al cuadrado)`.
- **Aceleración / Desaceleración (`Acc / Dec` en cm/s2 o m/s2):** `Acc = (V2 - V1) / (t2 - t1)`.
- **Tiempo de Aceleración (`AT` en ms):** Tiempo desde el inicio del flujo hasta la velocidad pico.
- **Tiempo de Eyección (`ET` en ms):** Duración total desde apertura hasta cierre valvular en el espectro.
- **Trazo Manual o Automático de un ciclo cardíaco:** Al trazar la envoltura superior de un espectro desde el inicio (`t0`) hasta el fin (`t1`) del ciclo, el sistema entrega simultáneamente:
  - `VPS` (Velocidad Pico Sistólica, cm/s o m/s) y `VFD` (Velocidad de Fin de Diástole).
  - `TAMAX` (Time-Averaged Maximum Velocity = integral temporal de la curva de velocidad pico dividida por la duración del ciclo).
  - `TAMEAN` (Time-Averaged Mean Velocity = integral temporal de la velocidad media ponderada por potencia espectral dividida por la duración del ciclo; esencial para flujo volumétrico vascular).
  - `VTI` (Integral Velocidad-Tiempo en cm): `VTI = Integral desde t_inicio hasta t_fin de V_max(t) dt` (equivale a la distancia en cm que recorre una columna de sangre en un solo latido).
  - `Gradiente Pico (PG_max en mmHg)`: `PG_max = 4 x (V_max_m_s al cuadrado)`.
  - `Gradiente Medio (PG_mean en mmHg)`: Promedio temporal de `4 x (V(t) al cuadrado)` a lo largo de todo el periodo de eyección (NO es `4 x (V_media al cuadrado)`, detalle matemático crucial para el simulador!).

---

## 6.2 Paquete Completo de Cardiología y Hemodinamia Crítica (UCI)

### A. Hemodinamia del Tracto de Salida del Ventrículo Izquierdo (TSVI / LVOT)
1. **Superficie Corporal (ASC / BSA en m2):**
   - *Fórmula de DuBois (estándar Mindray):* `ASC = 0.007184 x (Peso_kg elevado a 0.425) x (Talla_cm elevado a 0.725)`
   - *Fórmula de Mosteller (alternativa seleccionable en Setup):* `ASC = raiz cuadrada de ((Peso_kg x Talla_cm) / 3600)`
2. **Diámetro del TSVI (`D_TSVI` en cm):** Medido en vista Paraesternal Eje Largo (PLAX) en mesosístole, de borde interno a borde interno inmediatamente proximal a la inserción de las valvas aórticas (valor adulto normal: 1.8 a 2.4 cm). *Nota crítica:* Al elevarse al cuadrado, un error de 10 por ciento en `D_TSVI` produce un error de 21 por ciento en el Gasto Cardíaco.
3. **Área del TSVI (`Area_TSVI` en cm2):**
   `Area_TSVI = pi x ((D_TSVI / 2) al cuadrado) = 0.7854 x (D_TSVI al cuadrado)`
4. **VTI del TSVI (`VTI_TSVI` en cm):** Medido con Doppler Pulsado (PW) en vista Apical 5 Cámaras o Apical 3 Cámaras con puerta SV de 2–3 mm colocada justo proximal a la válvula aórtica (click de cierre visible, sin click de apertura; valor normal adulto: 18 a 22 cm).
5. **Volumen Sistólico (`VS` / SV en mL):**
   `VS = Area_TSVI x VTI_TSVI` (normal adulto: 60 a 100 mL).
6. **Índice de Volumen Sistólico (`IVS` / SVI en mL/m2):**
   `IVS = VS / ASC` (normal: 33 a 47 mL/m2).
7. **Gasto Cardíaco (`GC` / CO en L/min):**
   `GC = (VS x FC) / 1000` (normal: 4.0 a 8.0 L/min).
8. **Índice Cardíaco (`IC` / CI en L/min/m2):**
   `IC = GC / ASC` (normal: 2.5 a 4.0 L/min/m2; shock cardiogénico habitualmente menor a 2.2 L/min/m2).

### B. Función Sistólica Ventricular Izquierda
1. **Método de Simpson Biplano Modificado (Método de Suma de 20 Discos Elípticos — Estándar de Oro):**
   - El operador congela y selecciona en el Cine Loop el cuadro de **Fin de Diástole** (mayor cavidad, onda R del ECG / cierre mitral) y el cuadro de **Fin de Sístole** (menor cavidad, justo antes de apertura mitral) en vistas **Apical 4 Cámaras (A4C)** y **Apical 2 Cámaras (A2C)**, trazando el borde endocárdico desde el anillo mitral hasta el ápex y fijando el eje longitudinal `L`.
   - El software divide el eje largo `L` (tomando el mayor entre `L_A4C` y `L_A2C`) en **20 discos iguales** de altura `L / 20`, mide el diámetro transversal `a_i` en A4C y `b_i` en A2C para cada disco `i = 1..20`, y suma sus volúmenes:
     `Volumen_Simpson = (pi / 4) x Suma desde i=1 hasta 20 de (a_i x b_i x (L / 20))`
   - Si solo se traza una vista (Simpson Monoplano A4C), asume discos circulares (`b_i = a_i`): `Volumen_Monoplano = (pi / 4) x Suma de ((a_i al cuadrado) x (L / 20))`.
   - Obtenidos el Volumen de Fin de Diástole (`VFD` / EDV) y el Volumen de Fin de Sístole (`VFS` / ESV):
     `VS = VFD - VFS`
     `Fraccion de Eyeccion (FE %) = ((VFD - VFS) / VFD) x 100`
2. **Método Área-Longitud (Monoplano / Biplano):**
   - Monoplano: `V = (0.85 x (Area al cuadrado)) / Longitud`
   - Biplano: `V = (0.85 x Area_A4C x Area_A2C) / Longitud_minima`
3. **Métodos Lineales en Modo M / 2D (Teichholz y Cubo) — Con advertencia clínica obligatoria:**
   - Se mide Diámetro Diastólico del VI (`DDVI` / LVIDd) y Diámetro Sistólico del VI (`DSVI` / LVIDs) en eje largo paraesternal perpendicular al eje del VI a nivel de la punta de las valvas mitrales.
   - *Fórmula de Teichholz:* `Volumen (mL) = (7.0 / (2.4 + D_cm)) x (D_cm al cubo)`
   - *Fórmula del Cubo (Cube):* `Volumen (mL) = D_cm al cubo`
   - *Fracción de Acortamiento (`FA` / FS %):* `FA = ((DDVI - DSVI) / DDVI) x 100` (normal: 25 a 43 por ciento).
   - **Advertencia obligatoria:** Teichholz y Cubo asumen una geometría elipsoidal simétrica uniforme; **resultan inválidos e inexactos** ante trastornos segmentarios de la motilidad (infarto miocárdico), aneurismas apicales, ventrículos esféricos dilatados o asincronía por bloqueo de rama izquierda.
4. **Función Longitudinal del VI:**
   - **MAPSE (Excursión Sistólica del Plano del Anillo Mitral):** Medida en Modo M en A4C sobre el anillo mitral lateral (normal > 12–15 mm; < 8 mm predice FE severamente reducida).
   - **Onda `s'` tisular (PW-TDI):** Velocidad sistólica pico del anillo mitral septal y lateral (normal promedio > 7.5–8.0 cm/s).

### C. Función Diastólica del Ventrículo Izquierdo
- **Flujo Transmitral (PW con puerta SV de 2–3 mm en las puntas de las valvas mitrales en A4C):**
  - `Onda E` (llenado protodiastólico rápido, cm/s), `Onda A` (patada auricular telediastólica, cm/s), `Relación E/A = E / A`.
  - `Tiempo de Desaceleración (TD / DT en ms)`: Tiempo desde el pico de la onda E siguiendo su pendiente descendente hasta intersectar la línea base (normal: 160 a 220 ms; < 140 ms indica patrón restrictivo con presiones de llenado elevadas).
  - `TRIV / IVRT (ms)`: Tiempo de relajación isovolumétrica (desde click de cierre aórtico hasta inicio de onda E mitral en vista intermedia A5C).
- **Doppler Tisular Anular (PW-TDI en anillo mitral septal y lateral):**
  - `e' septal` (normal >= 7 cm/s), `e' lateral` (normal >= 10 cm/s), `e' promedio = (e' septal + e' lateral) / 2`.
  - **Relación `E / e' promedio`** (subrogado directo de presión de llenado / presión capilar pulmonar): `< 8` presiones normales; `> 14` presiones de llenado elevadas (en UCI guía destete de ventilación mecánica y balance hídrico).
- **Volumen Indexado de Aurícula Izquierda (`LAVI` en mL/m2):** Calculado por Simpson Biplano o Área-Longitud en A4C y A2C al final de la sístole ventricular, dividido por `ASC`: `LAVI = Vol_AI / ASC` (anormal si > 34 mL/m2).

### D. Ventrículo Derecho (VD) e Hipertensión Pulmonar (HTP)
- **TAPSE (Excursión Sistólica del Plano del Anillo Tricuspídeo):** Modo M alineado sobre el anillo tricuspídeo lateral en A4C (desplazamiento pico a valle en mm; normal >= 17 mm; < 16 mm disfunción sistólica del VD).
- **Onda `S'` del VD (PW-TDI):** En el segmento basal de la pared libre del VD / anillo tricuspídeo lateral (normal >= 9.5 cm/s).
- **Cambio de Área Fraccional del VD (`FAC` %):** Trazo del área endocárdica del VD en fin de diástole (`Area_FD_VD`) y fin de sístole (`Area_FS_VD`) en A4C enfocada en VD:
  `FAC (%) = ((Area_FD_VD - Area_FS_VD) / Area_FD_VD) x 100` (normal >= 35 por ciento).
- **Relación Basal VD/VI:** `Ratio_VD_VI = Diametro_basal_VD / Diametro_basal_VI` en fin de diástole en A4C (normal < 0.6; dilatación moderada 0.6–1.0; dilatación severa / sobrecarga aguda como TEP masivo >= 1.0).
- **Presión Sistólica de Arteria Pulmonar (`PSAP` / RVSP en mmHg):**
  - Se mide la velocidad máxima del jet de insuficiencia tricuspídea (`V_IT` en m/s) mediante **CW Doppler** alineado al jet en A4C, PSAX o subcostal:
    `PSAP = (4 x (V_IT al cuadrado)) + PAD_estimada`
  - Estimación estándar de Presión de Aurícula Derecha (`PAD`) por Vena Cava Inferior (VCI) en ventilación espontánea:
    - VCI <= 2.1 cm y colapso inspiratorio > 50% -> `PAD = 3 mmHg` (rango 0–5).
    - VCI > 2.1 cm y colapso < 50% -> `PAD = 15 mmHg` (rango 10–20).
    - Escenario intermedio -> `PAD = 8 mmHg` (rango 5–10).
- **Tiempo de Aceleración Pulmonar (`PAT` / AcT en ms):** Medido con PW en el tracto de salida del VD (PSAX basal): normal > 130 ms; `< 105 ms` (y especialmente `< 80 ms` con muesca mesosistólica "flying W") indica hipertensión pulmonar precapilar / sobrecarga aguda de poscarga del VD.

### E. Valvulopatías
- **Ecuación de Bernoulli Simplificada (gradiente de presión transvalvular):**
  `Delta_P (mmHg) = 4 x (V2_m_s al cuadrado)` (válida cuando la velocidad proximal `V1` es menor a 1.0–1.5 m/s).
- **Ecuación de Bernoulli Completa (obligatoria cuando `V1` en TSVI supera 1.5 m/s, ej. hiperdinamia, fiebre, insuficiencia aórtica asociada o prótesis):**
  `Delta_P (mmHg) = 4 x ((V2 al cuadrado) - (V1 al cuadrado))`
- **Ecuación de Continuidad para Área Valvular Aórtica (`AVA` en cm2):**
  `AVA = (Area_TSVI x VTI_TSVI) / VTI_Ao_CW`
  (También en versión simplificada por velocidades pico: `AVA_Vmax = (Area_TSVI x Vmax_TSVI) / Vmax_Ao`; estenosis aórtica severa: `AVA < 1.0 cm2` o indexada `< 0.6 cm2/m2`).
- **Tiempo de Hemipresión (`PHT` en ms) y Área Valvular Mitral (Estenosis Mitral):**
  - `PHT` = tiempo en que el gradiente pico transmitral cae a la mitad (equivalente al tiempo en que la velocidad pico cae a `V_max / raiz cuadrada de 2 = 0.707 x V_max`; relación directa con Tiempo de Desaceleración: `PHT = 0.29 x TD`).
  - `Area_Mitral_PHT (cm2) = 220 / PHT_ms` (estenosis mitral severa <= 1.5 cm2).
- **Método PISA (Área de Superficie de Isovelocidad Proximal — Insuficiencia Mitral/Tricuspídea):**
  - Se activa Color Doppler en zoom sobre la zona de convergencia proximal del jet y se **desplaza la Línea Base del Color en la dirección del jet** hasta obtener una velocidad de aliasing `V_aliasing` de **30 a 40 cm/s** formando un hemisferio claro de radio `r` (en cm) desde el borde del aliasing hasta el orificio regurgitante.
  - `Flujo_Regurgitante_Pico (mL/s) = 2 x pi x (r_cm al cuadrado) x V_aliasing_cm_s`
  - Con la velocidad pico regurgitante medida por CW (`V_max_reg_cm_s`) y su integral (`VTI_reg_cm`):
    `EROA (Area Orificio Regurgitante Efectivo en cm2) = Flujo_Regurgitante_Pico / V_max_reg_cm_s`
    `Volumen_Regurgitante (mL) = EROA x VTI_reg_cm`
    (En insuficiencia mitral primaria severa: `EROA >= 0.40 cm2`, `Volumen_Regurgitante >= 60 mL`).

---

## 6.3 Paquete Vascular, Abdominal, Pulmonar y Neurocrítico

### Vascular Arterial y Venoso
- **Índice de Resistencia de Pourcelot (`IR` / RI):**
  `IR = (VPS - VFD) / VPS` (adimensional; arterias de baja resistencia como carótida interna o renal: 0.55–0.70; arterias de alta resistencia de extremidades en reposo: > 0.85–1.0).
- **Índice de Pulsatilidad de Gosling (`IP` / PI):**
  `IP = (VPS - VFD) / TAMAX` (sensible a flujos trifásicos con componente diastólico inverso donde VFD es negativo).
- **Flujo Volumétrico Vascular (`VF` en mL/min):**
  Se mide diámetro luminal `D_cm` y `TAMEAN` (en cm/s) con ángulo <= 60 grados y puerta SV cubriendo todo el diámetro del vaso:
  `Area_vaso = 0.7854 x (D_cm al cuadrado)`
  `VF (mL/min) = Area_vaso x TAMEAN_cm_s x 60`
- **Grosor Íntima-Media Carotídeo (`IMT` en mm):** Manual o automático (Auto IMT en paquete vascular): mide en pared posterior de carótida común distal (1 cm proximal al bulbo) sobre un segmento de 10 mm la distancia entre interfase luz-íntima y media-adventicia (normal adulto < 0.9 mm).
- **Compresibilidad Venosa (Descarte TVP):** Registro dual lado a lado (Sin Compresión vs. Con Compresión) en vena femoral común, femoral profunda, poplítea y venas de miembro superior; colapso completo del 100 por ciento descarta trombo oclusivo en ese segmento.

### Neurocrítico (UCI Neurológica)
- **Doppler Transcraneal (`DTC` / TCD con sonda `P4-2s` / `SP5-1s` a ~2 MHz):**
  - *Ventanas acústicas:* **Transtemporal** (Arteria Cerebral Media ACM a 45–60 mm flujo hacia sonda, Arteria Cerebral Anterior ACA a 60–75 mm flujo alejándose, Arteria Cerebral Posterior ACP a 60–75 mm), **Suboccipital / Transforaminal** (Arterias Vertebrales a 60–75 mm y Arteria Basilar a 80–110 mm flujo alejándose) y **Transorbitaria** (Arteria Oftálmica y Sifón Carotídeo, bajando potencia estrictamente).
  - *Cálculo de `IP` cerebral (estimación no invasiva de resistencia cerebrovascular / PIC alta):* `IP = (VPS - VFD) / VMedia` (normal 0.6 a 1.1; > 1.2–1.4 sugiere aumento de presión intracraneana o resistencia distal).
  - **Índice de Lindegaard (Hemorrágia Subaracnoidea - HSA):**
    `Indice_Lindegaard = VMedia_ACM / VMedia_ACI_extracraneal` (medida esta última por ventana submandibular).
    - `< 3.0` con `VMedia_ACM > 120 cm/s` -> **Hiperemia** (no vasoespasmo).
    - `3.0 a 6.0` -> **Vasoespasmo leve a moderado**.
    - `> 6.0` (y `VMedia_ACM > 200 cm/s`) -> **Vasoespasmo severo**.
- **Diámetro de la Vaina del Nervio Óptico (`DVNO` / ONSD):**
  - Sonda lineal en preset **Ophthalmic (`MI <= 0.23`, `TI <= 1.0`)**, sin presionar el globo ocular.
  - Se coloca un primer cursor de profundidad exactamente **`3.0 mm` por detrás de la papila / retina posterior** a lo largo del eje del nervio óptico, y exactamente en ese punto se traza el diámetro transversal perpendicular entre bordes externos hiperecoicos de la vaina (punto de corte típico de hipertensión intracraneana en adultos: **>= 5.0 a 5.8 mm** según protocolo institucional).

### Abdominal, Urológico y FAST / eFAST
- **Volumen Vesical:** 3 diámetros ortogonales `0.5236 x L x AP x T` (o factor `0.70` / automático `Smart Bladder`).
- **Volumen Prostático:** `0.5236 x L x AP x T` (mL o gramos aprox.).
- **Medidas Renales:** Longitud bipolar (normal 9–12 cm), grosor cortical y grado de hidronefrosis.
- **Colédoco (CBD):** Diámetro interno-interno a nivel del hilio hepático (normal < 6 mm; hasta 8–10 mm en colecistectomizados o adultos mayores).
- **Aorta Abdominal:** Diámetro externo-externo anteroposterior y transversal en eje corto (normal < 3.0 cm; aneurisma >= 3.0 cm; riesgo alto de ruptura > 5.5 cm).
- **Bolsillos FAST / eFAST:** Cuantificación de espesor de franja anecoica de líquido libre en fosa hepatorrenal (Morrison), espacio esplenorrenal, fondo de saco de Douglas / rectovesical, espacio pericárdico y fondo de saco pleural (estimación de volumen de derrame pleural por fórmula de Balik en decúbito supino: `Volumen_pleural_mL = 20 x Distancia_interpleural_mm` medida en espiración).

---

## 6.4 Ingeniería algorítmica de las Herramientas Inteligentes (`Smart Tools`) exclusivas del Mindray TE7

Disponibles según licencia y variante de hardware (`TE7 ACE`, `TE7 Max`, `TE7 Crystal` y actualizaciones de firmware TE7):

1. **`Smart VTI` (Gasto Cardíaco y Respuesta a Fluidos Automáticos):**
   - *Qué toca el médico:* En vista **Apical 5 Cámaras** (o Apical 3 Cámaras) con sonda sectorial, toca el botón `[Smart VTI]` en el panel táctil.
   - *Qué detecta el algoritmo:* Un modelo de visión computacional / aprendizaje profundo reconoce en tiempo real el anillo aórtico y el TSVI, coloca automáticamente la línea Doppler y la puerta `SV` en el TSVI (permitiendo ajuste manual del usuario), entra en PW y traza automáticamente latido a latido la envolvente espectral de cada eyección.
   - *Qué dibuja y qué entrega:* Superpone el contorno trazado en vivo sobre cada onda PW, muestra un panel numérico en tiempo real con **`VTI` (cm), `VS` (mL), `GC` (L/min), `FC` (lpm) y `Variación de VTI / SV` (%)** (cuando se miden varios ciclos durante el ciclo respiratorio para predecir respuesta a volumen, corte > 12–15%). Al pulsar `[Save VTI]` registra el punto en un **gráfico de tendencias hemodinámicas** (por ejemplo, Basal vs. Post Elevación Pasiva de Piernas `PLR` vs. Post Bolo de Fluidos, mostrando el cambio porcentual de VTI/GC).
2. **`Smart IVC` (Evaluación Automática de Vena Cava Inferior):**
   - *Qué toca el médico:* En corte subxifoideo longitudinal mostrando la entrada de la VCI en la aurícula derecha (a 2–3 cm de la unión cavoatrial), toca `[Smart IVC]` (funciona tanto en vivo como congelado en Cine Loop).
   - *Qué detecta el algoritmo:* Rastrea continuamente las paredes anterior y posterior de la VCI (compensando el desplazamiento respiratorio del diafragma que engaña al Modo M clásico) y dibuja una línea transversal perpendicular dinámica siguiendo el vaso en cada cuadro.
   - *Qué dibuja y qué entrega:* Grafica la curva de diámetro VCI vs. tiempo con barras marcando **`D_max`** y **`D_min`** y solicita elegir el modo ventilatorio del paciente:
     - **Modo Ventilación Espontánea (`Spontaneous`):** Calcula el **Índice de Colapsabilidad (`CI`)**:
       `CI (%) = ((D_max - D_min) / D_max) x 100`
     - **Modo Ventilación Mecánica a Presión Positiva (`Mechanical`):** Calcula el **Índice de Distensibilidad (`DI`)**:
       `DI (%) = ((D_max - D_min) / D_min) x 100` (y/o Índice de Variabilidad de Feissel `((D_max - D_min) / ((D_max + D_min)/2)) x 100` según configuración de protocolo del equipo).
3. **`Smart B-line` (Cuantificación Pulmonar Automática de Congestión):**
   - *Qué toca el médico:* En preset Pulmonar selecciona `[Smart B-line]` y elige el protocolo de escaneo torácico (**6 zonas, 8 zonas o 12 zonas** bilaterales).
   - *Qué detecta el algoritmo:* Identifica automáticamente la línea pleural horizontal hiperecogénica, rastrea el espacio subpleural y segmenta los haces verticales hiperecogénicos que cumplen los criterios físicos de líneas B (origen pleural, extensión profunda sin atenuación, borrado de líneas A).
   - *Qué dibuja y qué entrega:* Resalta cada línea B detectada con marcadores/franjas de color sobre la imagen en vivo, entrega el **conteo automático de líneas B**, el **porcentaje de área subpleural ocupada por líneas B (%)** (clave cuando las líneas B se vuelven confluentes "pulmón blanco" donde contarlas una a una es imposible), la **distancia media entre líneas B (mm)** y construye un **mapa topográfico torácico tipo semáforo** (Verde: normal / < 3 líneas B; Amarillo: intersticial moderado; Rojo: congestión severa / confluente) con puntaje global de agua pulmonar extravascular (EVLW) para seguir la respuesta a diuréticos o ultrafiltración.
4. **`Auto EF` (Fracción de Eyección Automática por Speckle Tracking / Contorno Activo):**
   - *Qué toca el médico:* Adquiere un clip de Apical 4 Cámaras (y opcionalmente Apical 2 Cámaras), congela y toca `[Auto EF]`.
   - *Qué detecta el algoritmo:* Identifica automáticamente el cuadro de fin de diástole (ED) y fin de sístole (ES) mediante análisis de área o señal ECG, segmenta el borde endocárdico del VI con seguimiento de patrones de speckle (speckle tracking) y permite al clínico arrastrar cualquier punto de control del contorno con el dedo si desea afinarlo.
   - *Qué entrega:* Calcula instantáneamente **`VFD` (EDV), `VFS` (ESV), `VS` (SV) y `FE` (EF %)** mediante método de Simpson, más curva de volumen ventricular vs. tiempo.
5. **`Smart Bladder` (Volumen Vesical Automático):**
   - *Qué toca el médico:* Escanea la vejiga en plano transversal y sagital y pulsa `[Smart Bladder]`.
   - *Qué detecta y entrega:* Segmenta automáticamente el contorno anecoico vesical en ambos planos, coloca los 3 diámetros ortogonales (editables táctilmente) y entrega el **volumen urinario en mL** (ideal para descartar retención urinaria aguda y monitorizar volumen residual posmiccional sin sondaje innecesario).
6. **`iNeedle` / `iNeedle+` (Visualización Avanzada de Agujas de Segunda Generación):**
   - *Física del problema:* Una aguja metálica insertada a 30–45 grados respecto a la piel es un reflector especular perfecto; un haz vertical convencional rebota la onda lejos del transductor haciendo invisible el cuerpo de la aguja.
   - *Qué hace `iNeedle+`:* En sondas lineales (y convexas compatibles en `iNeedle+` de 2.a generación), intercala cuadros con **haces ultrasónicos fuertemente inclinados electrónicamente** en ángulos específicos (`-50, -40, -30, -20, +20, +30, +40, +50 grados`, con ajuste fino en pasos de `2 grados` o detección automática del ángulo de inserción de la aguja entre 20 y 50 grados en `iNeedle+`). De este modo, el haz impacta la aguja cerca de 90 grados devolviendo un eco especular intensísimo, que el procesador fusiona en tiempo real con el cuadro B-mode normal para resaltar **el eje completo y la punta brillante de la aguja** sin degradar el tejido de fondo ni los vasos/nervios adyacentes.
7. **`Smart Track` (Seguimiento Automático Vascular Doppler):**
   - *Disponible en:* Sonda lineal `L12-4s` / `L12-3VNs` en presets Vasculares / Carotídeos.
   - *Qué hace:* Detecta continuamente la orientación y posición del vaso sanguíneo en el plano 2D; si el vaso se inclina o el operador mueve ligeramente la mano, **reorienta automáticamente el ángulo Steer de la caja de Color**, reposiciona el **Volumen de Muestra PW en el centro de la luz** y ajusta la **corrección del ángulo Doppler** siguiendo la trayectoria del vaso sin que el médico suelte la sonda.
8. **`eSpacial Navi` (Navegación Magnética 4D de Aguja — TE7 ACE / TE7 Max con sondas `L12-3VNs` / `L11-3VNs`):**
   - *Física y flujo:* Integra sensores electromagnéticos de alta sensibilidad dentro del cabezal de la sonda que miden en tiempo real el campo magnético de una aguja ferromagnética magnetizada antes y durante la punción (tanto en abordaje **en plano** como **fuera de plano**).
   - *Qué dibuja en pantalla:* Muestra una **línea punteada de trayectoria proyectada**, un **indicador de alineación angular**, un **cuadro verde/rojo de intersección del plano de corte** y la **profundidad exacta proyectada (en mm)** donde la punta cruzará el vaso o plexo nervioso, permitiendo corregir el ángulo incluso antes de perforar la piel.

---

# BLOQUE 7: MODELO DE DATOS Y ARQUITECTURA DE ESTADOS PARA EL SIMULADOR

## 7.1 Diccionario completo de Variables de Estado del Simulador (`SimulatorState`)

Para implementar un simulador modular desacoplado de la vista, el estado completo del sistema se estructura en tres sub-árboles sincronizados a 60 Hz:

### Sub-árbol 1: `patientState` (Fisiología y Patología del Paciente Virtual)
```text
patientState: {
  demographics: {
    id, fullName, ageYears, sex, weightKg, heightCm,
    bsaDuBoisM2, bsaMostellerM2
  },
  hemodynamics: {
    heartRateBpm: 75,                // 30 a 220 lpm
    rhythm: "sinus",                 // "sinus" | "afib" | "vfib" | "asystole" | "vtach"
    cardiacPhase01: 0.0,             // fase normalizada del ciclo cardíaco [0..1)
    systolicBpMmHg: 120,
    diastolicBpMmHg: 75,
    mapMmHg: 90,
    cvpMmHg: 6,                      // presión venosa central (PAD estimada)
    lvotDiameterCm: 2.1,
    trueLvotVtiCm: 20.5,
    trueStrokeVolumeMl: 71.0,
    trueCardiacOutputLMin: 5.3,
    lvefPercent: 60,                 // 10% a 75%
    regionalWallMotion: {            // 1.0 normal, 0.5 hipocinesia, 0.0 acinesia, -0.3 discinesia
      septal: 1.0, anterior: 1.0, lateral: 1.0, inferior: 1.0, apical: 1.0
    },
    rvTapseMm: 22,
    rvBasalRatio: 0.55,
    diastolicPattern: "normal",      // "normal" | "grade1_impaired" | "grade2_pseudo" | "grade3_restrictive"
    mitralE_cmS: 85, mitralA_cmS: 60, ePrimeSeptal_cmS: 9.5, ePrimeLateral_cmS: 12.5
  },
  respirationAndLung: {
    ventilationMode: "spontaneous",  // "spontaneous" | "mechanical_positive_pressure"
    respRateBpm: 14,
    respPhase01: 0.0,                // [0..1) controla deslizamiento pleural y diámetro VCI
    peepCmH2O: 5,
    ivcMaxDiameterCm: 1.8,
    ivcMinDiameterCm: 0.8,
    lungSlidingLeft: true,           // false = neumotórax / intubación selectiva
    lungSlidingRight: true,
    bLineSeverityByZone: [0,0,0,0,0,0,0,0], // 0 normal (Líneas A), 1 leve, 2 moderado, 3 confluente
    pleuralEffusionMm: { left: 0, right: 0 }
  },
  valvularAndVascularPathology: {
    aorticStenosisSeverity: "none",  // "none" | "mild" | "moderate" | "severe" (Vmax hasta 5.0 m/s)
    mitralRegurgSeverity: "none",    // controla radio PISA y mosaico Color
    tricuspidRegurgVmaxMS: 2.2,      // define PSAP = 4*V^2 + PAD
    pericardialEffusionMm: 0,        // > 20 mm con colapso AD/VD = taponamiento
    dvtSegments: { femoralRight: false, jugularRight: false, cephalicRight: false },
    arterialStenosisPercent: 0,      // activa turbulencia y ensanchamiento espectral
    icpMmHg: 10,                     // > 20 mmHg expande DVNO > 5.5 mm y sube IP cerebral
    mcaVasospasmRatio: 1.8           // > 3.0 activa Lindegaard positivo
  }
}
```

### Sub-árbol 2: `probeState` (Sonda Activa y Cinemática 6-DOF + Compresión)
```text
probeState: {
  connectedPorts: ["P4-2s", "L12-4s", "C5-2s"], // 3 puertos activos TE7
  activePortIndex: 0,
  probeModel: "P4-2s",               // "P4-2s" | "SP5-1s" | "L12-4s" | "L14-6Ns" | "L12-3VNs" | "C5-2s" | "P7-3Ts"
  probeGeometry: "phased",           // "phased" | "linear" | "convex" | "microconvex" | "tee"
  bandwidthMHz: [1.7, 4.1],
  apertureMm: 18,
  elevationalFocusCm: 7.0,
  teeOmniplaneDeg: 0,                // 0 a 180 deg (solo TEE)
  teeTemperatureC: 37.2,             // > 41 alerta, >= 42.5 auto-freeze
  acousticCouplingGel: 1.0,          // 0.0 (sin gel = pantalla negra/reverberación) a 1.0
  acousticWindow: "PLAX",            // "PLAX" | "PSAX" | "A4C" | "A5C" | "SUBCOSTAL_IVC" | "LUNG_ANT" | "CAROTID" | "ARM_CEPHALIC" | "OCULAR_ONSD" | "TCD_TEMP"
  pose6DOF: {
    posX_mm: 0, posY_mm: 0, posZ_mm: 0,
    tiltPitchDeg: 0,                 // inclinación fuera de plano (controla anisotropía y barrido)
    rockRollDeg: 0,                  // balanceo en plano (controla ángulo especular/Doppler)
    rotationYawDeg: 0                // 0 a 360 deg (eje corto vs eje largo)
  },
  compressionForce01: 0.0            // 0.0 (toque suave) a 1.0 (presión intensa: colapsa venas, alerta ocular)
}
```

### Sub-árbol 3: `consoleState` (Estado Completo de la Consola Mindray TE7)
```text
consoleState: {
  activePreset: "Adult_Cardiac",
  screenMarkerSide: "right",         // "right" en Cardiac, "left" en General/Vascular/Lung/Abdomen
  activeModes: {
    B: true, M: false, freeXrosM: false, color: false, power: false, dirPower: false,
    pw: false, hprf: false, cw: false, tdiColor: false, tdiPw: false,
    simultaneousDuplexTriplex: false,
    updateTarget: "spectrum"         // "2d" | "spectrum" cuando NO es simultáneo
  },
  bMode: {
    depthCm: 16.0,
    frequencyMHz: 3.4,
    harmonicMode: "PSH",             // "Fundamental" | "THI" | "PSH"
    gain: 55,                        // 0 a 100
    tgcBands8: [50,50,50,50,50,50,50,50], // 8 bandas 0..100
    tgcDrawerOpen: false,
    dynamicRangeDb: 60,              // 30 a 180 dB
    focusDepthsCm: [8.0],            // 1 a 4 focos
    sectorWidthPct: 100,             // 50, 75, 100%
    exFov: false,
    bSteerDeg: 0,                    // -12 a +12 (solo lineal)
    iBeamLevel: 0,                   // 0 (Off) a 3
    iClearLevel: 2,                  // 0 (Off) a 7
    persistence: 1,                  // 0 a 7
    lineDensity: "M",                // "L" | "M" | "H" | "UH"
    tsiMode: "General",              // "General" | "Muscle" | "Fluid" | "Fat"
    grayMap: 3, tintMap: 0,          // tintMap 0 = Off, 1..8 = Chroma
    flipLR: false, flipUD: false,
    acousticPowerPct: 95,            // bloqueado <= 15% en Ophthalmic para MI <= 0.23
    iZoomFullscreen: false,
    iNeedleEnabled: false, iNeedleAngleDeg: 30
  },
  colorMode: {
    roiBoxNorm: { x: 0.35, y: 0.25, w: 0.30, h: 0.35 },
    steerDeg: 0,                     // -20 a +20 (lineal)
    gain: 50,                        // 0 a 100
    prfHz: 4500,
    scaleCmS: 60,                    // calculado desde prfHz y f0
    baselineIndex: 0,                // -8 a +8
    wallFilterLevel: 2,              // 0 a 7
    packetSizeLevel: 1,              // 0 a 3 (6 a 16 pulsos)
    priorityPct: 70,                 // 0 a 100%
    persistence: 2, smooth: 2,
    mapType: "velocity_variance",    // "velocity" | "velocity_variance" | "power" | "dir_power"
    invert: false,
    smartTrackActive: false
  },
  spectralMode: {                    // PW / CW / TDI-PW / M
    cursorAngleDeg: 0,               // Free Xros M (0..360) o línea PW/CW
    svDepthCm: 7.5,
    svGateSizeMm: 2.0,               // 0.5 a 20 mm
    angleCorrectionDeg: 0,           // -80 a +80 deg
    prfHz: 6000,
    baselineIndex: 0,                // 9 posiciones (-4 a +4)
    gain: 50,                        // 0 a 100
    dynamicRangeDb: 48,              // 24 a 72 dB
    wallFilterLevel: 2,              // 0 a 7
    sweepSpeed: 3,                   // 0 a 5
    invert: false,
    audioVolumePct: 50,
    autoTraceEnabled: false,
    displayLayout: "V2:3"            // "V2:3" | "V3:2" | "V3:1" | "FULL"
  },
  smartTools: {
    activeTool: "none",              // "none" | "SmartVTI" | "SmartIVC" | "SmartBLine" | "AutoEF" | "SmartBladder" | "eSpacialNavi"
    ivcVentMode: "spontaneous",
    bLineProtocolZones: 8,
    savedVtiTrendHistory: []
  },
  runtimeOutputs: {
    computedFps: 54,
    computedMI: 1.08,
    computedTI: 0.62,
    tiType: "TIS",                   // "TIS" | "TIB" | "TIC"
    isFrozen: false,
    screenLockCountdownSec: 0,
    cineBufferFrames: 1200,
    cineCurrentIndex: 0,
    activeCalipers: [],
    measurementReport: {}
  }
}
```

---

## 7.2 Matriz Maestra de Reglas Causa-Efecto Acopladas (28 Reglas Verificables)

Cada regla especifica el encadenamiento estricto **Acción del Operador -> Física Interna -> Resultado Exacto en Pantalla y Audio**:

1. **Profundidad vs. TOF, PRF máxima y FPS:**
   SI el usuario aumenta `Depth` de `6 cm` hacia `20 cm` -> ENTONCES internamente `TOF = 13 x Depth_cm` sube de `78 us` a `260 us`, `PRF_max = 77.000 / Depth_cm` cae de `12.8 kHz` a `3.85 kHz` y `FPS_B = 1 / (Lineas x Focos x TOF / MultiBeam)` cae en un factor de `3.3x` -> Y EN PANTALLA se observa la imagen encogerse hacia el tercio superior (menor tamaño de píxel por cm de tejido), la regla derecha reescalarse a 20 cm, el contador `FR` caer drásticamente (ej. de 65 Hz a 20 Hz) y el límite de Nyquist en Color/PW reducirse provocando aliasing más precoz.

2. **Frecuencia del transductor vs. Resolución Axial y Penetración:**
   SI el usuario sube la `Frecuencia` en `L12-4s` de `6 MHz` hacia `12 MHz` -> ENTONCES internamente la longitud de onda `lambda = c / f` se divide a la mitad (mejorando `Res_Axial = N_ciclos x lambda / 2` de `0.32 mm` a `0.16 mm`), pero la atenuación ida y vuelta `2 x alfa x f x z` se duplica (de `6 dB/cm` a `12 dB/cm`) -> Y EN PANTALLA se observan los tejidos superficiales (0 a 3 cm) con grano de speckle mucho más fino y doble pared íntima-media ultra nítida, mientras el campo profundo (> 4.5 cm) se oscurece rápidamente hasta quedar dominado por ruido térmico.

3. **Ganancia B global vs. Saturación y Pérdida de Bordes (sin alterar MI/TI):**
   SI el usuario sube `B Gain` de `50` hacia `92` -> ENTONCES internamente se aplica una amplificación uniforme en recepción sobre toda la señal antes de la compresión logarítmica, sin cambiar el voltaje del transmisor (`MI` y `TI` permanecen idénticos en 0% de cambio) -> Y EN PANTALLA la sangre dentro del ventrículo o vasos se llena de ecos grises falsos ("humo artificial"), el miocardio se satura en blanco plano (clipping en nivel 255) y se pierde la definición del borde endocárdico.

4. **TGC de 8 bandas mal compensado vs. Bandas horizontales:**
   SI el usuario desplaza las bandas `TGC 1-2` (superficiales) a `95` y las bandas `TGC 6-8` (profundas) a `15` -> ENTONCES internamente la curva de amplificación por tiempo de vuelo sobre-amplifica ecos cercanos y sub-amplifica ecos atenuados lejanos -> Y EN PANTALLA el tercio superior brilla quemado en blanco saturado y la mitad inferior desaparece en negro oscuro impidiendo ver la pared posterior del VI o del vaso.

5. **Posición de Zona Focal (`Focus`) vs. Resolución Lateral (PSF):**
   SI el usuario mueve `Focus` desde `3 cm` hasta `12 cm` mientras observa un vaso superficial a `2.5 cm` -> ENTONCES internamente el ancho lateral del haz `W(z)` se ensancha en `2.5 cm` (zona fuera de foco) y se estrecha en `12 cm` -> Y EN PANTALLA el vaso superficial y los fascículos nerviosos pierden nitidez lateral, sus bordes laterales se ven borrosos y los puntos brillantes se estiran en guiones horizontales.

6. **Número de Focos Transmisores vs. FPS (arquitectura multi-foco convencional):**
   SI el usuario sube `Focus Number` de `1` a `3` focos -> ENTONCES internamente el beamformer dispara 3 pulsos por cada línea acústica (`Tiempo_cuadro x 3`) -> Y EN PANTALLA la resolución lateral mejora a lo largo de toda la profundidad, pero `FR` se divide aproximadamente entre 3 (movimiento cardiaco visiblemente entrecortado a saltos).

7. **Rango Dinámico (`Dynamic Range`) vs. Contraste Visual:**
   SI el usuario reduce `DR` de `85 dB` hacia `45 dB` -> ENTONCES internamente se estrecha la ventana de compresión logarítmica mapeando menos decibelios de eco en los mismos 256 niveles de gris -> Y EN PANTALLA los tonos grises intermedios desaparecen dando una imagen de alto contraste ("blanco y negro duro"), cavidades mucho más negras y bordes endocárdicos muy marcados, pero perdiendo sutilezas de lesiones parenquimatosas hepáticas.

8. **Armónicos de Inversión de Fase (`THI / PSH`) vs. Artefactos de Campo Cercano:**
   SI el usuario cambia de `Fundamental` a `PSH (Armónico)` -> ENTONCES internamente la suma de dos pulsos en contrafase (0 y 180 grados) cancela la fundamental y extrae `2 x f0` generado no linealmente a partir de ~1–2 cm de profundidad con lóbulos laterales reducidos al cuadrado -> Y EN PANTALLA desaparece la neblina de reverberaciones dentro del ventrículo derecho y ápex, las cavidades se vuelven nítidamente negras y los bordes valvulares ganan definición (con ligera pérdida de penetración extrema en obesos mórbidos).

9. **Activación indebida de `iBeam` e `iClear` en Preset Pulmonar:**
   SI el usuario activa `iBeam = 3` e `iClear = 6` mientras escanea un pulmón con edema intersticial -> ENTONCES internamente el promediado multiángulo y el filtro de reducción de artefactos promedian rayos desde ángulos distintos donde los artefactos resonantes no coinciden espacialmente -> Y EN PANTALLA las **Líneas A se difuminan** y las **Líneas B se abren en abanico borroso o se borran parcialmente**, induciendo un falso negativo en la cuantificación de congestión pulmonar.

10. **Persistencia alta en Ecocardiografía:**
    SI el usuario sube `Persistence` de `0` a `6` en una vista PLAX con FC de `120 lpm` -> ENTONCES internamente el filtro temporal promedia pesadamente los últimos 6 a 8 cuadros -> Y EN PANTALLA el grano de speckle se ve silencioso y suave, pero las valvas mitral y aórtica dejan una **estela borrosa doble** que impide ver vegetaciones o el cierre preciso valvular.

11. **Ancho de Sector (`FOV`) en Cardiología vs. FPS:**
    SI el usuario reduce `Sector Width (FOV)` de `100%` a `55%` -> ENTONCES internamente se reduce proporcionalmente `Lineas_2D` por cuadro manteniendo la densidad lateral -> Y EN PANTALLA el abanico se estrecha enfocándose solo en el corazón mientras `FR` casi se duplica (ej. de 48 Hz a 85 Hz), logrando capturar la cinética valvular con máxima suavidad.

12. **Tamaño de Caja ROI de Color y `Packet Size` vs. Desplome de FPS:**
    SI el usuario agranda la caja `Color ROI` hasta cubrir el 80% de la pantalla y sube `Packet Size` de `0` a `3` -> ENTONCES internamente `Tiempo_cuadro = T_2D + (Lineas_Color x 16 x TOF)` crece exponencialmente -> Y EN PANTALLA la fluidez del corazón se desploma de `50 FPS` a `6–9 FPS` (imagen a cámara lenta entrecortada), aunque la detección de flujos lentos dentro de la caja se vuelve más sensible.

13. **Ganancia de Color excesiva vs. Color Bleed:**
    SI el usuario sube `Color Gain` de `50` hacia `88` -> ENTONCES internamente el ruido térmico electrónico supera el umbral de potencia `R(0)` del estimador de Kasai -> Y EN PANTALLA aparece un patrón de confetti multicolor parpadeante (rojo/azul) que "sangra" por fuera de las arterias y tiñe el tejido muscular inmóvil.

14. **Escala / PRF de Color baja vs. Aliasing y Sensibilidad Venosa:**
    SI el usuario baja `Color Scale` de `60 cm/s` hacia `12 cm/s` sobre una arteria y vena adyacentes -> ENTONCES internamente `PRF` cae y `V_Nyquist` se reduce a `12 cm/s` -> Y EN PANTALLA la vena de flujo lento (`10 cm/s`) que antes estaba negra ahora se ilumina completamente de azul uniforme, mientras la arteria (`90 cm/s`) estalla en un mosaico caótico de aliasing rojo-azul-verde.

15. **Prioridad de Color (`Priority`) vs. Paredes Vasculares:**
    SI el usuario baja `Color Priority` de `80%` a `20%` -> ENTONCES internamente cualquier píxel 2D con brillo moderado sobrescribe la capa de color -> Y EN PANTALLA el color desaparece cerca de las paredes del vaso y sobre placas calcificadas, dejando un margen negro/gris falso entre el flujo y la pared que puede simular un trombo mural.

16. **Desplazamiento de Línea Base de Color para PISA:**
    SI el usuario desplaza la `Color Baseline` hacia la dirección de un jet de insuficiencia mitral reduciendo el límite de aliasing a `35 cm/s` -> ENTONCES internamente el umbral de envoltura de fase `pi` se alcanza a menor velocidad proximal al orificio -> Y EN PANTALLA el hemisferio proximal de convergencia (PISA) se agranda drásticamente y presenta una frontera rojo-azul semicircular limpia que permite medir el radio `r` con precisión.

17. **Corrección Angular Doppler (`Angle`) > 60 grados vs. Error de Velocidad:**
    SI el usuario intenta medir flujo en una arteria carótida paralela a la piel sin usar `Steer` y coloca `Angle = 78 grados` -> ENTONCES internamente la fórmula `V = (c x Delta f) / (2 x f0 x cos(78 deg))` divide por `0.208`, amplificando cualquier desviación de 3 grados en más del 35–50% de error -> Y EN PANTALLA el número de ángulo se resalta en advertencia y la VPS calculada salta artificialmente de `85 cm/s` a `165 cm/s` (falso positivo de estenosis carotídea).

18. **Inclinación `Steer` en Sonda Lineal vs. Ángulo Doppler:**
    SI el usuario aplica `Color/PW Steer = +20 grados` en `L12-4s` sobre el mismo vaso horizontal -> ENTONCES internamente el ángulo real entre haz y vaso baja de `80 grados` a `60 grados` (`cos(60) = 0.50`) -> Y EN PANTALLA el color llena intensamente la luz vascular (antes casi negra por incidencia perpendicular) y el espectro PW aumenta su señal SNR entregando una velocidad confiable y repetible.

19. **Tamaño de Puerta `SV Gate` en PW vs. Ensanchamiento Espectral:**
    SI el usuario agranda `SV Gate Size` de `1.5 mm` a `8.0 mm` dentro de una arteria normal de 6 mm -> ENTONCES internamente la puerta muestrea simultáneamente el centro laminar rápido y las capas lentas junto a las paredes anterior y posterior -> Y EN PANTALLA desaparece la ventana sistólica negra limpia y el espectro se rellena completamente de gris (falso ensanchamiento espectral que imita turbulencia estenótica) Y EN AUDIO el sonido pasa de un "whoosh" tonal limpio a un soplo áspero.

20. **Superación del Límite de Nyquist en PW (Aliasing) y sus 5 soluciones acopladas:**
    SI un jet arterial alcanza `180 cm/s` mientras `V_Nyquist` actual es `100 cm/s` -> ENTONCES internamente `Delta f > PRF / 2` provoca plegamiento espectral en la FFT -> Y EN PANTALLA el pico sistólico se corta arriba y reaparece invertido por el borde inferior del sonograma. Si el operador **(a)** baja la `Baseline`, **(b)** sube `Scale/PRF`, **(c)** activa `HPRF` (apareciendo 1 o 2 puertas fantasma superficiales en 2D), **(d)** baja la frecuencia Doppler `f0`, o **(e)** cambia a `CW Doppler` -> ENTONCES el espectro se despliega completo sin recorte permitiendo medir el pico real de `180 cm/s`.

21. **Filtro de Pared (`Wall Filter`) excesivo vs. Pérdida de Flujo Diastólico:**
    SI el usuario sube `Wall Filter` en PW de nivel `1` (`50 Hz`) a nivel `7` (`450 Hz`) en una arteria renal o carótida interna -> ENTONCES internamente el filtro pasa-altos recorta todas las velocidades lentas cercanas a la línea base -> Y EN PANTALLA aparece una banda negra vacía justo encima y debajo de la línea base amputando la velocidad de fin de diástole (`VFD` cae falsamente a `0 cm/s` y el `IR` sube artificialmente hacia `1.0`).

22. **Conmutación de `Update` (Duplex congelado) a `Simultaneous / Triplex`:**
    SI el usuario activa `Simultaneous Triplex` (B + Color + PW vivos) midiendo el TSVI o una estenosis -> ENTONCES internamente el reparto temporal reduce la PRF efectiva de PW a la mitad y baja el FPS 2D/Color -> Y EN PANTALLA la imagen 2D/Color se vuelve lenta (`8 FPS`) y el espectro PW sufre aliasing súbito por la caída de la escala máxima disponible.

23. **Activación de `PW` o aumento de `Acoustic Power %` vs. Índices `MI` y `TI`:**
    SI el usuario activa `PW Doppler` sobre el feto o el ojo con `Power = 100%` -> ENTONCES internamente el haz estacionario con alta PRF concentra potencia temporal en un solo foco -> Y EN PANTALLA `TI` (`TIS/TIB`) salta bruscamente hacia arriba (ej. de `0.3` a `1.4`). Si el usuario selecciona el preset `Ophthalmic`, el sistema recorta automáticamente `Acoustic Power` forzando **`MI <= 0.23` y `TI <= 1.0`** en la barra superior.

24. **Compresión Axial de la Sonda (`compressionForce01`) vs. Vena vs. Arteria:**
    SI el usuario incrementa `compressionForce01` de `0.0` a `0.65` en eje corto del cuello o brazo -> ENTONCES internamente el modelo mecánico colapsa las venas sin trombo (presión intraluminal baja ~8 mmHg) mientras las arterias resisten (100 mmHg) -> Y EN PANTALLA la vena yugular o cefálica se aplana hasta cerrar completamente su luz y su flujo Color/PW se apaga a cero, mientras la arteria contigua permanece circular y pulsátil. (Si `dvtSegments = true`, la vena **NO colapsa** y muestra material ecogénico intraluminal).

25. **Compresión Axial excesiva en Ocular (DVNO):**
    SI el usuario aplica `compressionForce01 > 0.25` en la ventana `OCULAR_ONSD` -> ENTONCES internamente se deforma la cámara anterior del globo ocular -> Y EN PANTALLA el contorno corneal anterior se aplana visiblemente y el simulador emite alerta didáctica de presión intraocular excesiva.

26. **Inclinación fuera de plano (`tiltPitchDeg`) vs. Anisotropía de Tendón/Nervio:**
    SI el usuario inclina `tiltPitchDeg` solo `5 grados` desde la perpendicular sobre el tendón del bíceps o nervio mediano -> ENTONCES internamente el factor especular fibrilar `exp(-(tilt / 4 deg)^2)` cae en más del 75% -> Y EN PANTALLA el tendón blanco brillante se torna súbitamente oscuro/hipoecoico (simulando una rotura falsa), recuperando instantáneamente su brillo fibrilar al retornar a `0 grados`.

27. **Pérdida de Gel Acústico (`acousticCouplingGel -> 0`):**
    SI `acousticCouplingGel` desciende de `1.0` a `0.05` (aire atrapado entre lente y piel) -> ENTONCES internamente `R = ((1.54 - 0.0004)/(1.54 + 0.0004))^2 = 0.999` bloquea la transmisión acústica -> Y EN PANTALLA toda la imagen se vuelve negra con una sola línea blanca reverberante superficial de aire en `z = 0 cm` (o sombra negra en un lado de la huella si falta gel en un borde).

28. **Sobrecalentamiento de Sonda Transesofágica (`P7-3Ts` / `P8-3Ts`):**
    SI el usuario escanea prolongadamente en Doppler Color/PW con sonda TEE y `teeTemperatureC` alcanza `41.0 grados Celsius` -> ENTONCES la telemetría térmica dispara aviso preventivo en barra superior; si alcanza `42.5 grados Celsius` -> ENTONCES el firmware dispara **`Auto-Freeze` de seguridad obligatoria** deteniendo la emisión acústica hasta que la punta esofágica se enfríe por debajo del umbral seguro.

---

# BLOQUE 8: PLAN DE VERIFICACIÓN DE FIDELIDAD CLÍNICA DEL SIMULADOR (15 CASOS DE PRUEBA)

El simulador finalizado deberá superar de forma determinista y cuantitativa las siguientes **15 pruebas de validación clínica** frente a un médico intensivista o ecocardiografista experto para certificar comportamiento indistinguible de un Mindray TE7 real:

### Prueba 1: Validación Biofísica de Seguridad Oftálmica (DVNO)
- **Escenario:** Paciente neurocrítico con sospecha de hipertensión intracraneana (`ICP = 26 mmHg`). Sonda lineal `L12-4s`.
- **Acción del examinador:** Seleccionar preset `Ophthalmic`, colocar la sonda sin compresión y medir el DVNO a 3.0 mm por detrás de la retina.
- **Criterio de aprobación:** Al entrar en `Ophthalmic`, el sistema restringe automáticamente la salida acústica a **`MI <= 0.23` y `TI <= 1.0`**; subir `B Gain` NO altera MI ni TI; el DVNO medido coincide con el valor patológico simulado (`>= 5.8 mm`, margen +/- 0.2 mm); aplicar compresión excesiva deforma la cámara anterior y dispara advertencia.

### Prueba 2: Conservación vs. Supresión de Artefactos Pulmonares (Líneas A y B)
- **Escenario:** Paciente en UCI con edema agudo de pulmón bilateral (zona anterior con 5 líneas B coalescentes; pulmón sano control con líneas A).
- **Acción del examinador:** Seleccionar preset `Lung`, verificar `iBeam = Off`, `iClear = Off`, foco en línea pleural; luego activar deliberadamente `iBeam = 3` e `iClear = 6` y activar `Smart B-line`.
- **Criterio de aprobación:** En preset `Lung` puro se visualizan líneas A equidistantes en múltiplos exactos (`2x, 3x`) en pulmón sano y líneas B láser verticales móviles que borran líneas A en el pulmón congestivo; al encender `iBeam`/`iClear` se demuestra la degradación de dichos artefactos; `Smart B-line` cuantifica correctamente el conteo, % de área y mapa semáforo.

### Prueba 3: Descarte de Neumotórax en Modo B y Modo M
- **Escenario:** Paciente politraumatizado con neumotórax derecho (sin deslizamiento pleural) y pulmón izquierdo normal.
- **Acción del examinador:** Escanear hemitórax izquierdo y derecho en 2D y activar Modo M a través de la línea pleural.
- **Criterio de aprobación:** Hemitórax izquierdo muestra deslizamiento pleural sincronizado con la respiración en 2D y **"Signo de la Orilla del Mar" (Seashore)** en Modo M; hemitórax derecho muestra ausencia total de deslizamiento, líneas A estáticas y **"Signo del Código de Barras / Estratosfera"** en Modo M.

### Prueba 4: Cálculo Hemodinámico Completo de Gasto Cardíaco y `Smart VTI`
- **Escenario:** Paciente en shock séptico hiperdinámico (`FC = 110 lpm`, `D_TSVI = 2.0 cm`, `VTI_TSVI = 24.0 cm`, `ASC = 1.90 m2`).
- **Acción del examinador:** Medir `D_TSVI` en PLAX, pasar a A5C, colocar puerta PW de 2 mm en TSVI (o activar `Smart VTI`) y verificar cálculos.
- **Criterio de aprobación:** El marcador de pantalla está automáticamente a la **derecha** (`Cardiac`), el espectro PW muestra ventana sistólica limpia con click de cierre aórtico, `Area_TSVI = 3.14 cm2`, `VS = 75.4 mL`, `GC = 8.29 L/min`, `IC = 4.36 L/min/m2` (error < 2%) y `[Save VTI]` registra el punto en la curva de tendencia hemodinámica.

### Prueba 5: `Smart IVC` — Diferenciación Espontánea vs. Ventilación Mecánica
- **Escenario:** Mismo paciente evaluado primero en ventilación espontánea (colapso inspiratorio: `D_max = 2.0 cm`, `D_min = 0.8 cm`) y luego bajo ventilación mecánica controlada (distensión inspiratoria: `D_max = 2.1 cm`, `D_min = 1.6 cm`).
- **Acción del examinador:** Obtener corte subxifoideo longitudinal de VCI y activar `Smart IVC` alternando el modo ventilatorio.
- **Criterio de aprobación:** En modo `Spontaneous` la VCI colapsa durante la inspiración y reporta **Índice de Colapsabilidad `CI = 60%`**; en modo `Mechanical` la VCI se expande durante la inspiración a presión positiva y reporta **Índice de Distensibilidad `DI = 31.25%`**, con seguimiento perpendicular dinámico sin deriva diafragmática.

### Prueba 6: Resolución del Aliasing en Estenosis Aórtica Severa (PW -> HPRF -> CW)
- **Escenario:** Estenosis aórtica severa con `Vmax_TSVI = 1.1 m/s` y `Vmax_Ao = 4.5 m/s` (`VTI_TSVI = 20 cm`, `VTI_Ao = 105 cm`, `D_TSVI = 2.0 cm`).
- **Acción del examinador:** Insonar la válvula aórtica primero en PW, observar aliasing severo, intentar subir escala (activando HPRF con puertas fantasma), y finalmente cambiar a **CW Doppler** y aplicar Ecuación de Continuidad + Bernoulli.
- **Criterio de aprobación:** PW presenta plegamiento (aliasing) al superar Nyquist; HPRF dibuja puertas fantasma sobre la línea 2D; CW mide sin aliasing el espectro relleno hasta `4.5 m/s`, calcula **`Delta P pico = 81 mmHg`** (`4 x 4.5^2`) y **`AVA = (3.14 x 20) / 105 = 0.60 cm2`** (y al elevar `Vmax_TSVI` a `1.8 m/s` en caso de prueba variante, aplica Bernoulli completo `4 x (4.5^2 - 1.8^2) = 68.0 mmHg`).

### Prueba 7: Cuantificación de Fracción de Eyección (Simpson Biplano / `Auto EF` vs. Error de Teichholz)
- **Escenario:** Infarto anterior extenso con acinesia apical y septal distal (`FE real = 32%`), pero base ventricular hipercontráctil.
- **Acción del examinador:** Medir FE por Modo M Teichholz en PLAX basal y compararla contra Simpson Biplano (A4C + A2C) / `Auto EF`.
- **Criterio de aprobación:** Teichholz basal sobrestima falsamente la FE (ej. ~52% por la hipercontractilidad basal), mientras Simpson Biplano de 20 discos y `Auto EF` reflejan fielmente el volumen telesistólico aumentado del ápex acinético reportando **`FE = 32% (+/- 3%)`**.

### Prueba 8: Función Diastólica y Doppler Tisular (`PW-TDI`)
- **Escenario:** Disfunción diastólica Grado III restrictiva (`E = 120 cm/s`, `A = 40 cm/s`, `TD = 125 ms`, `e' septal = 5 cm/s`, `e' lateral = 7 cm/s`).
- **Acción del examinador:** Medir llenado mitral PW y cambiar a modo `TDI` (TVD/PW-TDI) sobre anillos septal y lateral con puerta de 4 mm.
- **Criterio de aprobación:** Al activar TDI la escala baja automáticamente a `+/- 25 cm/s`, la señal sanguínea desaparece mostrando únicamente ondas miocárdicas `s'`, `e'` y `a'`; el cálculo reporta **`E/A = 3.0`**, **`TD = 125 ms`**, **`e' promedio = 6 cm/s`** y **`E/e' = 20.0`** (presiones de llenado severamente elevadas).

### Prueba 9: Evaluación de Ventrículo Derecho y PSAP en TEP Agudo
- **Escenario:** Embolia pulmonar aguda (`TAPSE = 12 mm`, `S' VD = 7.5 cm/s`, `Ratio basal VD/VI = 1.15`, `V_IT = 3.4 m/s`, VCI dilatada `2.4 cm` sin colapso -> `PAD = 15 mmHg`).
- **Acción del examinador:** Medir TAPSE con Modo M / `Free Xros M` rotado sobre el anillo tricuspídeo, S' con PW-TDI y `V_IT` con CW.
- **Criterio de aprobación:** `Free Xros M` permite rotar el cursor libremente para alinear el desplazamiento real del anillo tricuspídeo (`12 mm`); CW mide `3.4 m/s` y calcula **`PSAP = (4 x 3.4^2) + 15 = 61.2 mmHg`**.

### Prueba 10: Acoplamiento Estricto de Ángulo Doppler y `Steer` en Carótida
- **Escenario:** Arteria carótida interna normal paralela a la piel (`velocidad real pico = 80 cm/s`, `VFD = 28 cm/s`). Sonda `L12-4s`.
- **Acción del examinador:** Insonar primero sin `Steer` con `Angle = 78 grados` (verificando error masivo); luego aplicar `Steer = +20 grados` y `Quick Angle = 60 grados` (y activar `Smart Track`).
- **Criterio de aprobación:** Sin `Steer` (> 60 deg) el sistema advierte error angular y produce inestabilidad extrema; con `Steer` a <= 60 grados el espectro es limpio, entrega `VPS = 80 cm/s (+/- 4%)`, `VFD = 28 cm/s`, **`IR = (80 - 28)/80 = 0.65`**, y `Smart Track` mantiene la caja alineada al mover la sonda.

### Prueba 11: Prueba de Compresibilidad Venosa (Normal vs. TVP)
- **Escenario:** Miembro superior/inferior con vena femoral derecha con trombo oclusivo (TVP) y vena izquierda sana contigua a arteria femoral.
- **Acción del examinador:** Aplicar compresión progresiva en eje corto en ambos lados con Color Doppler activo.
- **Criterio de aprobación:** En lado sano la vena colapsa al 100% apagando su flujo Color mientras la arteria sigue redonda y pulsátil; en lado con TVP la vena **permanece incompresible** con material ecogénico intraluminal y ausencia de señal Color/Power en la luz ocluida.

### Prueba 12: Visualización de Aguja con `iNeedle+` y Anisotropía de Tendón/Nervio
- **Escenario:** Acceso vascular guiado en plano (aguja a 38 grados) y exploración de nervio mediano + tendón flexor en antebrazo con sonda `L14-6Ns` / `L12-4s`.
- **Acción del examinador:** Inclinar la sonda `6 grados` (verificar anisotropía); luego insertar aguja en plano primero con `iNeedle+ Off` y después con `iNeedle+ On`.
- **Criterio de aprobación:** El tendón se oscurece abruptamente al inclinar 5–6 grados y brilla al volver a 0 grados; la aguja oblicua se ve tenue en Modo B estándar pero al activar `iNeedle+` su eje y punta se iluminan con alta ecogenicidad especular sin degradar los vasos ni el patrón en panal de abeja del nervio.

### Prueba 13: Penalización Real de FPS y PRF en Modos Combinados (Duplex vs. Triplex)
- **Escenario:** Exploración arterial profunda a `12 cm` de profundidad.
- **Acción del examinador:** Registrar `FR` y `PRF máxima` en: (1) B puro, (2) B + Color con caja pequeña vs. caja gigante y `Packet Size` alto, (3) B + PW con `Update` (2D congelado) vs. `Simultaneous Triplex`.
- **Criterio de aprobación:** El simulador reproduce fielmente la física temporal: agrandar ROI Color y `Packet Size` reduce `FR` en > 50%; activar `Simultaneous Triplex` reduce la `PRF` máxima disponible del PW precipitando aliasing que se resuelve inmediatamente al desactivar simultáneo (`Update` congelado).

### Prueba 14: Neurocrítico — Doppler Transcraneal (DTC) e Índice de Lindegaard
- **Escenario:** Paciente en día 6 post hemorragia subaracnoidea con vasoespasmo severo de ACM derecha (`VMedia_ACM = 210 cm/s`, `VMedia_ACI_extracraneal = 30 cm/s`).
- **Acción del examinador:** Seleccionar preset `TCD`, sonda `P4-2s`, insonar ACM a 52 mm por ventana transtemporal y ACI submandibular.
- **Criterio de aprobación:** La barra superior muestra **`TIC`** (Índice Térmico Craneal), la ACM muestra flujo hacia la sonda con velocidad media de `210 cm/s` y el cálculo entrega **`Indice de Lindegaard = 210 / 30 = 7.0`** (compatible con vasoespasmo severo, diferenciándolo de hiperemia).

### Prueba 15: Flujo Operativo Táctil Completo Mindray TE7 (Ergonomía y Gestión)
- **Escenario:** Simulación de una ronda real de UCI de 5 minutos con cambio entre 3 sondas.
- **Acción del examinador:** Conmutar electrónicamente entre los 3 puertos (`P4-2s` -> `L12-4s` -> `C5-2s`), usar `iTouch` en B y PW, desplegar el cajón **TGC de 8 bandas** trazando una curva con el dedo, usar doble toque para `iZoom`, activar `Freeze` para recorrer el Cine Loop cuadro a cuadro, guardar captura/clip y pulsar el **Bloqueo de pantalla de 10 segundos** para desinfección.
- **Criterio de aprobación:** Cada cambio de sonda carga instantáneamente su geometría, rango de profundidad y preset por defecto sin errores; `iTouch` uniforma el brillo en B y elimina aliasing en PW en un toque; el bloqueo de 10 segundos ignora toques accidentales durante la cuenta regresiva y restaura el control exacto al llegar a cero.

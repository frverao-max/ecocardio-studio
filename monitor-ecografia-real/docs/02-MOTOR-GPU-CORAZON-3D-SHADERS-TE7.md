# DOCUMENTO FUNDACIONAL Y ESPECIFICACIÓN MATEMÁTICA: MOTOR DE CORAZÓN 3D CONTINUO, VENTANAS ECOCARDIOGRÁFICAS Y SHADERS GPU ESTILO MINDRAY TE7

**Propósito del documento:** Base de conocimiento fundacional (Knowledge Base & Mathematical Specification) para diseñar, modelar matemáticamente y renderizar en tiempo real a 60 FPS en navegador (WebGL2 / Three.js / WebGPU) un corazón humano 3D continuo y deformable dentro de la caja torácica completa, explorable por planos arbitrarios continuos sin saltos entre vistas pregrabadas, acoplado a un motor de shaders acústicos en GPU que replica el monitor vertical del **Mindray TE7** en **Modo B**, **Modo M (convencional, anatómico Free Xros M y Color M)** y **Doppler Color (CDI con BART, aliasing circular, PISA y mosaico de varianza)**.

**Convención de formato:** Todas las ecuaciones, matrices, vectores, funciones de campo y pseudocódigo GLSL están escritos en texto plano estándar directamente copiable a Microsoft Word o Markdown (sin LaTeX ni símbolos de dólar). Todas las unidades anatómicas espaciales se expresan en centímetros (`cm`), las velocidades en `cm/s` o `m/s`, las presiones en `mmHg`, los tiempos en milisegundos (`ms`) o segundos (`s`) y los ángulos en grados (`deg`) o radianes (`rad`).

---

# BLOQUE 1: REPRESENTACIÓN MATEMÁTICA DEL CORAZÓN 3D CONTINUO Y CAJA TORÁCICA

## 1.1 Comparativa de arquitecturas geométricas para corte planar arbitrario a 60 FPS

Cortar un órgano hueco multicámara que se contrae, rota, se engruesa y se desplaza con la respiración en un plano 2D arbitrario controlado por el usuario exige garantizar dos propiedades simultáneas: **(1) estanqueidad topológica total** (ninguna cámara abierta con huecos ni costuras rotas al cortar en cualquier ángulo) y **(2) acceso en tiempo constante O(1) desde shaders de GPU** para ejecutar raymarching acústico y speckle 3D a 60 FPS.

| Arquitectura Geométrica | Mecánica de corte planar 2D | Ventajas para ecocardiografía GPU | Limitaciones críticas | Veredicto técnico |
|---|---|---|---|---|
| **A. SDF 3D Analíticos + Grillas Voxelizadas 3D (Float16 / Float32)** | Para cada píxel polar `(theta_i, r_j)` del plano de la sonda, el Fragment Shader transforma el punto al espacio anatómico 3D `P_world`, aplica la deformación inversa `P_rest = InvDeform(P_world, t_card, t_resp)` y evalúa `d = SDF(P_rest)` y el ID de material en O(1). | Estanqueidad matemática absoluta (sin polígonos rotos ni huecos), gradiente normal exacto `N = normalize(grad(SDF))` para reflexión especular Fresnel, coordenadas materiales `UVW` continuas para speckle 3D Lagrangiano y costo independiente de la complejidad triangular. | Modelar valvas finas (1–2 mm) o trabéculas puramente con primitivas analíticas requiere composición cuidadosa; una grilla voxelizada 3D sola consume VRAM (ej. `256^3 x RGBA16F` = 128 MB) y pierde nitidez en valvas delgadas si no se complementa analíticamente. | **Excelente para el motor acústico GPU** si combina textura 3D SDF base + primitivas analíticas finas para valvas y vasos. |
| **B. Mallas Poligonales Deformables (Skinned Meshes / Morph Targets) + Stencil Buffer / Intersección Plano-Triángulo** | Se intersectan miles de triángulos con el plano de corte en CPU o se renderiza en GPU con clipping plane + Stencil Buffer para rellenar interiores sólidos. | Excelente fidelidad visual para el **visor anatómico 3D externo** (reutiliza directamente las 18 mallas reales NIH HuBMAP de `assets/atlas-nih-v1.3/`). | En CPU (intersección plano-triángulo) el costo escala con `O(N_triangulos)` (273.918 triángulos en NIH) y cuesta sostener raymarching polar + speckle 3D Lagrangiano + Modo M 500 Hz a 60 FPS; el Stencil Buffer falla si una malla tiene auto-intersecciones o bordes abiertos y no provee directamente coordenadas materiales UVW ni normales volumétricas suaves en el interior del miocardio. | **Excelente para visor 3D didáctico**, insuficiente por sí sola como motor acústico GPU de máxima fidelidad. |
| **C. Arquitectura Híbrida Recomendada (Malla 3D Externa + Volumen SDF Multimaterial Analítico-Voxelizado en GPU)** | El visor 3D didáctico renderiza las mallas reales NIH / Atlas V2 deformadas con el mismo campo cinemático `Deform(P, t_card, t_resp)`, mientras el motor ecográfico GPU evalúa un **Campo SDF Multimaterial 3D en reposo (`Texture3D 192x192x192 RGBA16F` precalculada a partir de las mallas NIH + SDF analíticos exactos para las 4 válvulas, cuerdas, costillas, pleura y VCI)** usando la transformación inversa del ciclo cardíaco y respiratorio. | Une lo mejor de ambos mundos: (1) coherencia geométrica exacta entre el visor 3D y el corte 2D Mindray TE7; (2) valvas finas de 1.5 mm nítidas sin pixelación voxel; (3) raymarching acústico polar, speckle 3D Lagrangiano y Modo M a 60+ FPS incluso en tablets; (4) memoria VRAM muy compacta (~28 a 56 MB en RGBA16F). | Requiere sincronizar exactamente los mismos parámetros biomecánicos (`phaseRR`, `respPhase`, `lvef`, `tapse`, `ivcDia`) entre el Vertex Shader de la malla 3D y el Fragment Shader del volumen SDF. | **ARQUITECTURA RECOMENDADA DEFINITIVA** para `ecocardio-studio` v2 GPU. |

### Empaquetado recomendado de Texturas 3D en GPU (WebGL2 `sampler3D`)
Para minimizar ancho de banda de memoria y lograr 60 FPS en escritorio y tablets:
- **Textura 3D A (`uHeartSdfTex`, `192 x 192 x 192`, formato `RGBA16F`, ~54 MB; o `128^3`, ~16 MB en perfil móvil/tablet):**
  - `R`: Distancia con signo al miocardio/paredes sólidas `d_wall` (negativa dentro del músculo/pared, positiva en sangre/exterior, en cm).
  - `G`: Distancia con signo a las cavidades sanguíneas combinadas `d_blood` (identifica interior luminal continuo sin fugas).
  - `B`: Identificador codificado de región anatómica (`materialId / 255.0`: VI, VD, AI, AD, Septum, Aorta, Pulmonar, Pericardio, Hígado, VCI, etc.).
  - `A`: Coordenada de espesor transmural normalizada `s_transmural` (`0.0` en endocardio a `1.0` en epicardio) y peso de anclaje al esqueleto fibroso `w_fibrous` (empaquetable en canal auxiliar o segunda textura `RG8`).
- **Primitivas SDF Analíticas en Tiempo Real dentro del Shader (resolución matemática infinita):**
  - Las **4 válvulas cardíacas** (hojas mitral anterior/posterior, 3 cúspides aórticas, 3 valvas tricuspídeas, 3 cúspides pulmonares), los **músculos papilares y cuerdas tendinosas**, los **arcos costales**, la **superficie pleural**, la **VCI deformable** y el **pericardio parietal/visceral** (para modelar derrames pericárdicos de 0 a 40 mm sin re-voxelizar nada) se evalúan analíticamente en el mismo sistema de coordenadas del corazón en reposo y se fusionan con `smoothMin(d_a, d_b, k)` para garantizar continuidad orgánica sin aristas artificiales ni brechas.

---

## 1.2 Parametrización biomecánica del corazón sin brechas anatómicas (0 a 100% del ciclo R-R)

### Principio maestro anti-brechas: El Esqueleto Fibroso como Ancla Espacial y Deformación por Campo Continuo Difemórfico
El error más grave en simuladores 3D ingenuos es mover cada cámara (VI, VD, AI, AD, aorta) como objetos rígidos independientes escalados sobre su propio centro: al contraerse el VI, se despega de la raíz aórtica y de la aurícula izquierda creando hendiduras negras irreales.

Para garantizar **cero desconexiones en todo el intervalo R-R (0.0 a 1.0)**, toda la anatomía cardíaca se deforma mediante un **único campo vectorial de desplazamiento continuo `U_card(P_rest, t_RR)`** anclado al **Esqueleto Fibroso Cardíaco** (trígonos fibrosos derecho e izquierdo, cuerpo fibroso central y continuidad mitro-aórtica):
- Se define un marco local cardíaco ortonormal centrado en el **Centroide del Plano Valvular Fibroso (`O_fibrous`)**, con ejes:
  - `E_long`: Eje longitudinal desde el centro del anillo mitral hacia el **Ápex del VI (`P_apex`, fijo casi inmóvil en el saco pericárdico)**; longitud telediastólica `L_ED` (aprox. `8.5 cm`).
  - `E_sept`: Eje perpendicular desde el centro del VI hacia el centro del VD a través del septum interventricular.
  - `E_ant`: Eje ortogonal anterior (`cross(E_long, E_sept)`).
- **Anclaje de la continuidad mitro-aórtica:** La zona donde el anillo aórtico (cúspide no coronaria y coronaria izquierda) se continúa directamente con la valva mitral anterior tiene peso de continuidad `w_continuity = 1.0`, obligando a que el desplazamiento de la raíz aórtica siga exactamente el descenso sistólico del plano mitral (`MAPSE(t)`) sin abrirse jamás ninguna brecha entre TSVI, válvula aórtica y valva mitral anterior.

### Curvas temporales normalizadas acopladas al ECG (fase `tau` en `[0.0, 1.0)`)
Acopladas directamente a la fisiología de Wiggers (`lib/cardiac-cycle.mjs`) y escaladas con la frecuencia cardíaca `FC` (donde la sístole dura `T_sys = 0.38 x raiz_cuadrada(60 / FC)` segundos y el resto es diástole, acortándose principalmente la diástasis a FC altas):

| Fase del ciclo cardíaco | Ventana `tau` típica (a 75 lpm) | Evento ECG | Estado mecánico normalizado `s_vent(tau)` (0 = ED, 1 = ES) | Estado auricular `s_atr(tau)` | Estado valvular |
|---|---|---|---|---|---|
| **1. Contracción Isovolumétrica (CIV)** | `0.00 - 0.06` | Pico R -> final QRS | Sube rápido de `0.00` a `0.05` (tensión pared, volumen aún constante) | Relajada (`0.1 -> 0.0`) | Mitral y Tricúspide **cierran** en `tau = 0.00`; Aórtica y Pulmonar aún cerradas. |
| **2. Eyección Rápida y Reducida** | `0.06 - 0.36` | Segmento ST y onda T | Sube suavemente de `0.05` a **`1.00`** (máxima contracción en ES, `tau = 0.36`) | Llenado pasivo (AI y AD **se expanden** al descender los anillos AV) | Aórtica y Pulmonar **abren** rápido en `0.06` y cierran en `0.36` (click de cierre). |
| **3. Relajación Isovolumétrica (TRIV)** | `0.36 - 0.44` | Fin onda T | Baja levemente de `1.00` a `0.96` (destorsión elástica, volumen constante) | Máximo volumen auricular (`V_AI_max` en ES) | **Todas las 4 válvulas cerradas** (ventana clave para medir TRIV = 70–90 ms). |
| **4. Llenado Ventricular Rápido (Onda E)** | `0.44 - 0.66` | Línea isoeléctrica TP | Cae rápido de `0.96` a `0.25` (retroceso elástico + succión diastólica VI) | Vaciamiento rápido hacia ventrículos | Mitral y Tricúspide **abren ampliamente** (`pico E` en `tau = 0.52`). |
| **5. Diástasis** | `0.66 - 0.85` | Línea TP (se acorta si FC > 100) | Baja lentamente de `0.25` a `0.15` | Equilibrio de presiones | Valvas AV flotan parcialmente cerradas (`punto F` en Modo M). |
| **6. Sístole Auricular (Onda A)** | `0.85 - 1.00` | Onda P -> intervalo PR | Baja de `0.15` a **`0.00`** (fin de diástole, mayor cavidad VI) | Contracción activa (`0.0 -> 1.0`, **ausente en Fibrilación Auricular**) | Reapertura secundaria de valvas AV (`pico A` en `tau = 0.92`, luego cierre `C`). |

### Cinemática matemática exacta de cada estructura

#### a) Ventrículo Izquierdo (VI) con conservación estricta de masa miocárdica
Se parametriza en coordenadas cilíndricas-prolatas locales `(u, rho, phi)` donde `u` en `[0, 1]` va del anillo mitral (`u = 0`) al ápex (`u = 1`), `rho` es el radio desde el eje longitudinal y `phi` el azimut circunferencial:
1. **Geometría en reposo (Fin de Diástole):** Semielipsoide truncado ("bala"):
   `R_endo_ED(u) = R_base_ED x raiz_cuadrada(max(0.0, 1.0 - (u^1.85)))`
   (con `R_base_ED = 2.4 cm`, espesor parietal diastólico `h_ED = 0.95 cm`, `R_epi_ED(u) = R_endo_ED(u) + h_ED`).
2. **Descenso longitudinal del anillo hacia el ápex fijo (MAPSE):**
   El ápex (`u = 1`) permanece prácticamente fijo (`delta_L_apex = 0`), mientras la base (`u = 0`) desciende hacia el ápex en magnitud `MAPSE_cm x s_vent(tau)` (normal `1.4 cm`):
   `z_actual(u, tau) = z_apex + (z_rest(u) - z_apex) x (1.0 - (MAPSE_cm / L_ED) x s_vent(tau))`
   Denotando el factor de acortamiento longitudinal `lambda_L(tau) = 1.0 - (MAPSE_cm / L_ED) x s_vent(tau)`.
3. **Contracción radial regional y Conservación de Masa Miocárdica (Engrosamiento Sistólico 30 a 50%):**
   Sea `c_reg(u, phi)` el factor de motilidad regional del segmento (1.0 normal, 0.5 hipocinesia, 0.0 acinesia, -0.2 discinesia) y `epsilon_r` el acortamiento radial endocárdico (ej. `0.33` para FE 60%). El radio endocárdico en el instante `tau` es:
   `R_endo(u, phi, tau) = R_endo_ED(u) x (1.0 - epsilon_r x c_reg(u, phi) x s_vent(tau))`
   Como el tejido miocárdico es **incompresible** (`Volumen_miocardio_actual = Volumen_miocardio_ED`), el área anular transversal multiplicada por la longitud longitudinal debe conservarse constante:
   `((R_epi(u, phi, tau)^2) - (R_endo(u, phi, tau)^2)) x lambda_L(tau) = (R_epi_ED(u)^2) - (R_endo_ED(u)^2)`
   Despejando exactamente el radio epicárdico `R_epi`:
   `R_epi(u, phi, tau) = raiz_cuadrada( (R_endo(u, phi, tau)^2) + ((R_epi_ED(u)^2 - R_endo_ED(u)^2) / lambda_L(tau)) )`
   *Verificación numérica:* Con `R_endo_ED = 2.4 cm`, `h_ED = 0.95 cm` (`R_epi_ED = 3.35 cm`), `R_endo_ES = 1.60 cm` y `lambda_L = 0.84`, la ecuación entrega automáticamente `R_epi_ES = 3.01 cm`, es decir un espesor parietal sistólico `h_ES = 3.01 - 1.60 = 1.41 cm` (**+48% de engrosamiento radial** emergiendo puramente de la ley física de incompresibilidad, sin ningún truco artificial!).
4. **Torsión helicoidal basal-apical ("escurrido de toalla"):**
   La base rota en sentido horario (`-4 deg`) y el ápex en sentido antihorario (`+10 deg`), produciendo una torsión neta de `14 deg` en sístole:
   `delta_phi(u, tau) = (-4.0 + 14.0 x u) x (pi / 180.0) x s_vent(tau)`

#### b) Ventrículo Derecho (VD) semilunar e Interdependencia Ventricular (Signo de la D)
1. **Geometría semilunar (crescentic):** Modelado como un caparazón elipsoidal desplazado lateral-anteriormente a lo largo de `E_sept` del que se sustrae el epicardio del VI (`d_VD = max(d_capa_VD, -d_epi_VI)`), envolviendo el septum sin solapamientos ni brechas.
2. **Contracción longitudinal tipo fuelle (TAPSE):** El VD aporta el 70–80% de su eyección por acortamiento longitudinal desde el anillo tricuspídeo hacia el ápex (`TAPSE` normal `1.7 a 2.5 cm`; en TEP o fallo del VD cae a `0.8 a 1.3 cm`) combinado con aproximación radial moderada de la pared libre (`3 a 4 mm`) hacia el septum.
3. **Aplanamiento septal dependiente de gradiente transseptal (Signo de la D):**
   Sea `P_transseptal(tau) = P_VD(tau) - P_VI(tau)`.
   - En fisiología normal (`P_VI >> P_VD`), el septum se abomba hacia el VD manteniendo el VI perfectamente circular en PSAX.
   - En **sobrecarga de volumen del VD** (ej. CIA, insuficiencia tricuspídea severa): `P_VD` supera o iguala a `P_VI` en **diástole** -> desplazamiento septal hacia el VI (`Signo de la D diastólica`) que se corrige en sístole.
   - En **sobrecarga de presión del VD** (ej. TEP masivo, HTP severa): el desplazamiento septal persiste o se acentúa en **sístole** (`Signo de la D sistólica`), formulado como:
     `desplazamiento_septal(tau) = k_sept x clamp((P_VD(tau) - P_VI_ref(tau)) / 60.0, 0.0, 1.0) x perfil_gaussiano_septum(phi)`

#### c) Aurículas (AI y AD), Orejuelas y Grandes Venas (Relación de volumen inverso)
- Como los techos auriculares (donde desembocan las 4 venas pulmonares en AI y las venas cavas en AD) están anclados al mediastino posterior, cuando los anillos mitral y tricuspídeo descienden hacia el ápex durante la sístole ventricular (`s_vent -> 1`), las aurículas **se estiran longitudinalmente y expanden radialmente de forma pasiva** (fase reservorio: volumen máximo en fin de sístole ventricular).
- Durante la diástole temprana (`tau = 0.44 a 0.66`) se vacían pasivamente y durante la contracción auricular (`tau = 0.85 a 1.00`, si `rhythm == "sinus"`) su radio se contrae un 15–22% (fase bomba; en `afib` esta contracción desaparece por completo y solo se añade micro-fibrilación de 0.3 mm a 6 Hz).
- **Continuidad garantizada:** El límite inferior de AI y AD comparte exactamente la misma función de traslación `z_anillo(tau)` que la base de VI y VD -> **cero brechas AV en cualquier fase**.

#### d) Cinemática exacta en milisegundos de los 4 Aparatos Valvulares
Cada hoja valvular se modela como una superficie paramétrica curva (cápsula bicúspide/tricúspide SDF con espesor `1.4 a 2.0 mm`, aumentable a `3.5–5.0 mm` con alta ecogenicidad en valvulopatías calcificadas) articulada sobre su anillo fibroso móvil `z_anillo(tau)`:
1. **Válvula Mitral (Valva Anterior larga ~2.2 cm + Valva Posterior corta ~1.2 cm + Cuerdas + 2 Músculos Papilares):**
   - Angulo de apertura `alpha_MV(tau)` gobernado directamente por la curva bicúspide E-A:
     - `tau = 0.00 a 0.44` (Sístole + TRIV): `alpha_MV = 0 deg` (coaptación hermética; en prolapso o IM severa se introduce desplazamiento hacia AI o hueco de coaptación `EROA`).
     - `tau = 0.44 -> 0.52` (Apertura rápida E, ~60 ms): `alpha_MV` sube bruscamente a **`65–75 deg`**, llevando la punta de la valva anterior a escasos `3–6 mm` del septum interventricular (`EPSS` normal < 7 mm; si FE cae al 25%, `alpha_MV` se reduce y `EPSS` sube a 15–22 mm).
     - `tau = 0.52 -> 0.85` (Cierre mesodiastólico F): `alpha_MV` desciende a `25–35 deg`.
     - `tau = 0.85 -> 0.93` (Onda A): segundo pico a `50–55 deg` (nulo en FA), seguido de cierre brusco en `tau = 1.00` (punto C).
   - **Cuerdas tendinosas y músculos papilares (anterolateral a las 4 del reloj y posteromedial a las 8 del reloj en PSAX):** Sus bases están soldadas a la pared endocárdica media del VI y sus puntas se conectan dinámicamente por segmentos SDF al borde libre de ambas valvas mitrales, manteniendo tensión continua en todo el ciclo.
2. **Válvula Aórtica (3 cúspides semilunares: coronaria derecha, coronaria izquierda, no coronaria + 3 Senos de Valsalva):**
   - Permanece cerrada en "Y / Mercedes-Benz" durante toda la diástole (`tau = 0.36 a 1.00` y `0.00 a 0.06`).
   - En `tau = 0.06` abre en menos de **20–25 ms** formando una apertura triangular-circular paralela a las paredes aórticas (trazando la clásica **"caja sistólica"** en Modo M). En **estenosis aórtica severa**, la excursión máxima de las cúspides se restringe de `18–22 mm` a `5–8 mm` con engrosamiento calcificado hiperecoico y sombra posterior.
3. **Válvula Tricúspide (valvas anterior, septal y posterior) y Válvula Pulmonar (3 cúspides):**
   - Siguen cinemática homóloga a mitral y aórtica respectivamente, con un retardo fisiológico de cierre pulmonar (`P2` después de `A2`) de **15 a 40 ms** que aumenta fisiológicamente durante la inspiración espontánea (desdoblamiento fisiológico).
   - La inserción de la valva septal tricuspídea se posiciona estrictamente **`6 a 10 mm` más apical** que la valva mitral anterior (criterio anatómico indispensable para reconocer el VD en A4C).

---

## 1.3 Estructuras torácicas circundantes y acoplamiento respiratorio continuo

Alrededor del volumen cardíaco, el sistema define las estructuras torácicas analíticas en coordenadas del tórax (`X`: izquierda-derecha del paciente, `+X` hacia izquierda; `Y`: caudo-cefálico, `+Y` hacia cabeza; `Z`: postero-anterior, `+Z` hacia esternón):
- **Caja ósea anterior y lateral:** Esternón (`X = 0`, plano anterior `Z = +10.5 cm`) y arcos costales 2.o a 7.o (tubos elípticos curvos de radio vertical `0.65 cm` y espesor `0.45 cm`, espaciados cada `2.4 a 2.8 cm` dejando espacios intercostales permeables de `1.4 a 1.8 cm` por donde entra la huella de la sonda sectorial `P4-2s`).
- **Pleura parietal/visceral y Pulmones con Escotadura Cardíaca (Cardiac Notch):** Dos volúmenes pulmonares izquierdo y derecho; el borde medial del pulmón izquierdo se retrae dejando la ventana acústica paraesternal izquierda (`X = +1.5 a +4.5 cm`, 3.o–5.o espacio intercostal) descubierta en espiración.
- **Diafragma, Hígado y Vena Cava Inferior (VCI):** Cúpula diafragmática inmediatamente inferior al corazón (`Y = -6.5 cm`), lóbulo izquierdo hepático debajo del apéndice xifoides actuando como ventana acústica homogénea (`Z = 1.65 MRayl`), y **VCI** ascendiendo verticalmente desde retroperitoneo a través del hígado hasta desembocar en la cara posterior de la AD, recibiendo la **vena suprahepática media** a **`1.5 cm`** por debajo de la unión cavoatrial.

### Modulación respiratoria continua (`phi_resp` en `[0.0, 1.0)`, inspiración de `0.0` a `0.4`, espiración de `0.4` a `1.0`)
Sea `r_insp(phi_resp) = 0.5 - 0.5 x cos(pi x clamp(phi_resp / 0.4, 0, 1))` en inspiración y decaimiento exponencial suave en espiración (`0.0` en reposo espiratorio, `1.0` en pico inspiratorio):
1. **Desplazamiento diafragmático y cardíaco:** El diafragma y el corazón descienden caudalmente **`1.2 a 2.2 cm`** en `-Y` y rotan levemente hacia verticalización en inspiración.
2. **Cortina pulmonar aérea sobre el corazón:** El borde medial de la lengüeta pulmonar izquierda avanza **`1.0 a 1.8 cm`** medialmente hacia el esternón en inspiración profunda, invadiendo parcialmente la ventana paraesternal (generando exactamente el fenómeno clínico real donde el ecocardiografista pide al paciente *"bote el aire y sostenga"* para despejar la ventana).
3. **Diámetro de la VCI acoplado al modo ventilatorio:**
   - **Ventilación Espontánea (`ventilationMode == "spontaneous"`):** La presión intratorácica negativa inspiratoria succiona sangre hacia la AD y **colapsa la VCI**:
     `D_VCI(phi_resp) = D_VCI_max - (D_VCI_max - D_VCI_min) x r_insp(phi_resp)`
   - **Ventilación Mecánica a Presión Positiva (`ventilationMode == "mechanical_positive_pressure"`):** La presión positiva en vía aérea frena el retorno venoso durante la insuflación y **distiende la VCI**:
     `D_VCI(phi_resp) = D_VCI_min + (D_VCI_max - D_VCI_min) x r_insp(phi_resp)`

---

# BLOQUE 2: GEOMETRÍA ESPACIAL DE LAS VENTANAS ECOCARDIOGRÁFICAS Y CORTES CONTINUOS

## 2.1 Sistema de coordenadas torácicas 3D y base ortonormal del transductor

Todas las ventanas se expresan en el mismo sistema de coordenadas del tórax (en `cm`, origen `(0, 0, 0)` en el centroide del plano valvular fibroso cardíaco):
- `+X`: hacia la **izquierda del paciente** (`-X` derecha del paciente).
- `+Y`: hacia **cefálico / cabeza** (`-Y` caudal / pies).
- `+Z`: hacia **anterior / esternón** (`-Z` posterior / columna vertebral).

La pose continua del transductor está definida por 4 vectores/parámetros que se interpolan suavemente mediante **SLERP de cuaterniones** cuando el usuario arrastra, inclina o rota la sonda libremente (sin jamás saltar a imágenes pregrabadas):
- `P_probe` = posición 3D `(x, y, z)` de la huella sobre la piel torácica.
- `Dir_beam` = vector unitario de apuntamiento del rayo central del abanico desde `P_probe` hacia el interior del tórax.
- `Dir_mark` = vector unitario tangente a la piel en la dirección de la **marca física de la sonda (probe marker)**, perpendicular a `Dir_beam` (define la dirección horizontal positiva hacia el marcador `M` a la **derecha** de la pantalla en convención cardiológica).
- `Normal_plane = normalize(cross(Dir_beam, Dir_mark))` = vector normal al plano de corte 2D.

Cualquier punto polar `(theta, r)` del sector ecográfico (donde `theta` varía de `-HalfFOV` a `+HalfFOV`, ej. `-42 deg` a `+42 deg`, y `r` de `0` a `Depth_cm`) se mapea exactamente al espacio 3D mediante:

`P_world(theta, r) = P_probe + r x (cos(theta) x Dir_beam + sin(theta) x Dir_mark)`

(Con `sin(theta) > 0` apuntando hacia el lado del marcador `M` a la derecha de la pantalla cardiológica).

---

## 2.2 Catálogo geométrico exacto de las 4 Ventanas Ecocardiográficas y sus transiciones continuas

### 1. Ventana Paraesternal Izquierda (3.er a 4.o espacio intercostal, borde esternal izquierdo)
- **Posición de huella `P_probe`:** `(+2.2, +1.8, +10.2) cm` (entre 3.a y 4.a costilla izquierda, justo lateral al esternón).
- **A. Eje Largo Paraesternal (PLAX):**
  - `Dir_beam` = `normalize(-0.18, -0.15, -0.97)` (apunta posteriormente, levemente hacia derecha/caudal).
  - `Dir_mark` = hacia el **hombro derecho** del paciente (~hora 10–11 del reloj): `normalize(-0.68, +0.72, -0.12)`.
  - **Estructuras atravesadas de superficial (`r = 0`) a profundo (`r = 16 cm`):**
    1. Pared torácica anterior y grasa subcutánea (`0 a 2.0 cm`).
    2. Pared libre anterior del VD y cavidad del **Tracto de Salida del VD (TSVD)** (`2.0 a 4.5 cm`).
    3. **Septum interventricular anteroseptal** (`4.5 a 5.5 cm`) en continuidad directa con la pared anterior de la raíz aórtica.
    4. **Cavidad del VI** a la izquierda de la pantalla y **TSVI + Válvula Aórtica (cúspide coronaria derecha anterior y no coronaria posterior) + Raíz Aórtica / Senos de Valsalva** hacia la derecha de la pantalla (lado del marcador).
    5. **Válvula Mitral** (valva anterior larga en continuidad directa con pared posterior aórtica, valva posterior corta), cuerdas tendinosas y músculo papilar posteromedial.
    6. **Pared inferolateral (posterior) del VI** y **Aurícula Izquierda (AI)** debajo de la raíz aórtica.
    7. **Seno coronario** (pequeño círculo anecoico de `0.6–0.9 cm` exactamente en el surco auriculoventricular anterior al pericardio).
    8. **Pericardio posterior brillante** (reflector especular perpendicular al haz) y **Aorta torácica descendente** en corte circular inmediatamente posterior a la AI (`r = 11 a 13 cm`). *Regla clínica automática que emerge del corte:* el derrame pericárdico se interpone **anterior** a la aorta descendente; el derrame pleural izquierdo se acumula **posterior** a la aorta descendente.
- **B. Transición continua por rotación horaria (+90 deg) hacia Eje Corto Paraesternal (PSAX):**
  - El usuario mantiene `P_probe` fijo y gira `rotationYawDeg` **+90 grados en sentido horario** llevando `Dir_mark` hacia el **hombro izquierdo** (~hora 1–2 del reloj: `normalize(+0.72, +0.68, -0.10)`).
  - A continuación, el usuario realiza un **barrido continuo por inclinación (`tiltPitchDeg` desde cefálico-derecho hacia infero-izquierdo apical)** atravesando 4 niveles clásicos sin saltos:
    1. **PSAX Nivel Grandes Vasos / Válvula Aórtica (`tilt = +18 deg` hacia hombro derecho):** Válvula aórtica central con sus 3 cúspides formando el signo de **"Mercedes-Benz invertido"** en diástole; posterior a ella la AI y el septum interauricular; a la izquierda de pantalla la AD y válvula tricúspide; envolviendo arriba y a la derecha el TSVD, la **válvula pulmonar** y el tronco de la arteria pulmonar bifurcándose.
    2. **PSAX Nivel Válvula Mitral (`tilt = 0 deg`):** VI circular con la válvula mitral abriendo y cerrando en **"boca de pez"** (valva anterior arriba, valva posterior abajo) y el VD semilunar arriba-izquierda.
    3. **PSAX Nivel Músculos Papilares (`tilt = -14 deg`):** VI perfectamente circular con pared uniforme y los dos músculos papilares protruyendo a las **4 del reloj (anterolateral)** y **8 del reloj (posteromedial)**; vista de referencia para detectar **Signo de la D** y motilidad regional en los 6 segmentos medios.
    4. **PSAX Nivel Apical (`tilt = -28 deg`):** Cavidad pequeña circular distal del ápex del VI sin papilares.
- **C. Variantes por inclinación desde PLAX (sin rotar):**
  - *Tracto de Entrada del VD (`RV Inflow`):* Desde PLAX, inclinar la cola de la sonda hacia el hombro izquierdo (el haz apunta inferomedialmente hacia la cadera derecha, `tilt = -22 deg`) -> aparecen AD, válvula tricúspide (valvas anterior y posterior) y cuerpo del VD.
  - *Tracto de Salida del VD (`RV Outflow`):* Desde PLAX, inclinar hacia el hombro izquierdo/superior (`tilt = +20 deg`) -> se abre el infundíbulo del VD, válvula pulmonar y arteria pulmonar principal.

### 2. Ventana Apical (5.o espacio intercostal izquierdo, línea medioclavicular / choque de la punta)
- **Posición de huella `P_probe`:** `(+6.8, -4.6, +8.4) cm`.
- **A. Apical 4 Cámaras (`A4C`):**
  - `Dir_beam` = vector coaxial al eje largo cardíaco apuntando desde el ápex hacia el hombro derecho/escapular (`normalize(-0.62, +0.64, -0.45)`).
  - `Dir_mark` = hacia la **axila izquierda / hora 3 del reloj** (`normalize(+0.58, +0.18, -0.79)`), quedando a la **derecha** de la pantalla en convención cardiológica.
  - **Anatomía visible:** Ápex del VI en la cima del sector (`r = 2.0 cm`), **VI y AI a la derecha de la pantalla**, **VD y AD a la izquierda de la pantalla**, septum interventricular vertical en el centro, inserción de la válvula tricúspide `8 mm` más apical que la mitral, venas pulmonares entrando al techo de la AI y aorta descendente circular detrás de la AI.
- **B. Transición continua a Apical 5 Cámaras (`A5C`):**
  - Manteniendo `P_probe` y `Dir_mark`, el usuario **inclina anteriormente el haz** (`tiltPitchDeg = +14 a +18 deg`, bajando la cola de la sonda hacia la camilla). El plano corta la cruz fibrosa abriendo la **5.a cámara: TSVI + Válvula Aórtica + Aorta ascendente proximal** exactamente en el centro con ángulo casi paralelo (`theta < 15 deg`) al flujo eyectivo para medir **VTI del TSVI** y gradiente aórtico sin error coseno.
- **C. Rotación antihoraria continua hacia Apical 2 Cámaras (`A2C`) y Apical 3 Cámaras (`A3C`):**
  - Girando **`-60 deg` en sentido antihorario** desde A4C (marcador hacia hora 1 del reloj): desaparecen VD y AD y emergen **pared inferior del VI (izquierda de pantalla), pared anterior del VI (derecha), válvula mitral, AI y orejuela izquierda (`A2C`)** — indispensable para completar **Simpson Biplano**.
  - Girando **`-120 deg` acumulados en sentido antihorario** desde A4C (marcador hacia hora 11 del reloj): emerge el **Eje Largo Apical (`A3C`)** mostrando pared anteroseptal, pared inferolateral, válvula mitral, TSVI, válvula aórtica y aorta ascendente (equivalente rotado a PLAX con el flujo alineado al haz Doppler).

### 3. Ventana Subcostal / Subxifoidea (inmediatamente caudal al apéndice xifoides)
- **Posición de huella `P_probe`:** `(+0.4, -8.8, +9.8) cm` (bajo el reborde costal, comprimiendo suavemente abdomen superior).
- **A. Subcostal 4 Cámaras (`Subx 4C`):**
  - `Dir_beam` = apunta cefálico, ligeramente posterior e izquierdo hacia el hombro izquierdo (`normalize(+0.22, +0.82, -0.53)`).
  - `Dir_mark` = hacia la izquierda del paciente (hora 3 del reloj).
  - **Anatomía visible:** En el campo cercano (`r = 1.5 a 5.5 cm`) aparece el parénquima homogéneo del **lóbulo izquierdo del hígado** sirviendo de ventana acústica (esquiva el aire pulmonar en pacientes con EPOC o ventilación mecánica); inmediatamente detrás aparece el **pericardio anterior perpendicular y brillante**, seguido de VD (más superficial), AD, septum interauricular **perpendicular al haz** (óptimo para detectar CIA / FOP sin drop-out lateral), VI y AI.
- **B. Rotación a Eje Corto Subcostal y Corte Longitudinal de VCI (`Subx IVC`):**
  - Rotando **`-90 deg` antihorario** (marcador hacia cefálico, hora 12 del reloj) y apuntando ligeramente hacia la derecha de la columna (`normalize(-0.18, +0.62, -0.76)`), aparece el **corte longitudinal tubular de la VCI** atravesando el hígado y desembocando en la AD (a la derecha de la pantalla), junto con la **vena suprahepática** confluyendo a `1.5 cm` de la unión cavoatrial, fijando el punto anatómico exacto (`2.0 cm` caudal a la unión) donde mide `Smart IVC` y Modo M.

### 4. Ventana Supraesternal (hueco supraesternal / horquilla esternal)
- **Posición de huella `P_probe`:** `(0.0, +10.2, +7.2) cm`.
- **Pose:** `Dir_beam` apunta caudalmente hacia el mediastino superior (`normalize(+0.08, -0.94, -0.33)`), `Dir_mark` hacia el hombro izquierdo / hora 1–2 del reloj (`normalize(+0.65, +0.10, -0.75)`).
- **Anatomía visible:** **Cayado aórtico en arco longitudinal completo** (aorta ascendente a la izquierda, 3 troncos supraaórticos saliendo hacia arriba: tronco braquiocefálico, carótida común izquierda y subclavia izquierda; aorta torácica descendente bajando a la derecha de la pantalla — ideal para evaluar coartación aórtica e insuficiencia aórtica holodiastólica reversa) y **arteria pulmonar derecha** en corte circular inmediatamente debajo del arco.

---

## 2.3 Comportamiento físico real al salirse de la ventana acústica óptima

El simulador jamás debe "ocultar" obstáculos ni mantener una vista limpia si el usuario mueve mal la sonda:
1. **Intersección con Costillas (Sombra Acústica Limpia Automática):** Si el usuario desliza `P_probe` 1.2 cm arriba o abajo y un arco costal entra en el abanico polar en el rango angular `[theta_rib_min, theta_rib_max]`, el raymarching acústico impacta el hueso cortical (`Z = 7.8 MRayl`, `alpha = 15 dB/cm/MHz`), pinta un arco blanco brillante en la cortical anterior a `1.5–2.2 cm` y desploma la energía transmitida a `< 0.01`, generando automáticamente una **banda negra anecoica radial hasta el fondo de la pantalla** que secciona el corazón exactamente como en un paciente real.
2. **Invasión de Lengüeta Pulmonar Aireada (Cortina Aérea + Líneas A):** Si el usuario se desliza lateralmente en paraesternal o el paciente hace una inspiración profunda, los rayos del lado izquierdo del sector impactan la pleura aireada (`Z = 0.0004 MRayl`, `R = 0.999`): aparece una línea pleural hiperecogénica brillante con **reverberaciones de Líneas A** que borran por completo la mitad correspondiente del corazón detrás de ella.


---

# BLOQUE 3: ARQUITECTURA DEL MOTOR ACÚSTICO EN GPU (MODO B Y SHADERS GLSL)

En lugar de renderizar en espacio de pantalla cartesiano `(x, y)` (donde los artefactos radiales, la atenuación por rayo y el estiramiento lateral de PSF se vuelven complejos e imprecisos), todo el motor acústico opera primero en una **Textura Polar Acústica `(N_lineas x N_muestras_r)`** — típicamente `256 x 512` o `320 x 512` en formato `RGBA16F`, donde cada columna `i` corresponde a un ángulo de rayo `theta_i` y cada fila `j` a una profundidad radial `r_j` — y solo en el último pase ejecuta el **Scan Converter** de coordenadas polares `(theta, r)` a píxeles cartesianos `(X, Y)` de la pantalla Mindray TE7.

## 3.1 Tabla de Propiedades Acústicas por Material para el Shader GPU

Esta tabla se carga en GPU como una pequeña textura LUT `16 x 1` (`RGBA32F`) o arreglo de `uniform vec4 uMatProps[16]`:

| ID | Material / Tejido | Impedancia `Z` (MRayl) | Atenuación `alpha` (dB/cm/MHz) | Retrodispersión Difusa `beta` (0.0 a 1.0) | Rugosidad / Especularidad `spec` (0.0 a 1.0) | Comportamiento visual resultante |
|---|---|---|---|---|---|---|
| `0` | Sangre en cavidades / vasos | `1.66` | `0.15` | `0.015` | `0.00` | Anecoico negro (permite refuerzo posterior; leve humo solo a ganancia extrema o contraste espontáneo). |
| `1` | Líquido pericárdico / pleural | `1.48` | `0.03` | `0.004` | `0.00` | Negro absoluto con fuerte **refuerzo acústico posterior** automático. |
| `2` | Endocardio (interfase sangre-músculo) | `1.69` | `0.90` | `0.58` | `0.62` | Línea gris clara definida que depende moderadamente del ángulo de insonación. |
| `3` | Miocardio compacto (VI / VD / Septum) | `1.70` | `1.05` | `0.42` | `0.20` | Parénquima gris medio heterogéneo con speckle 3D Lagrangiano que viaja con la contracción. |
| `4` | Tejido valvular sano / Cuerdas tendinosas | `1.88` | `1.80` | `0.78` | `0.85` | Estructuras finas muy ecogénicas y móviles; fuerte reflejo especular perpendicular. |
| `5` | Calcio valvular / Placa calcificada | `4.80` | `8.50` | `0.98` | `0.95` | Blanco saturado con **sombra acústica limpia** proyectada hacia atrás. |
| `6` | Pericardio fibroso | `2.05` | `2.50` | `0.92` | `0.96` | Interfase **hiperecogénica brillantísima** cuando es perpendicular al haz (PLAX/Subcostal). |
| `7` | Grasa epicárdica / subcutánea | `1.38` | `0.58` | `0.30` | `0.18` | Hipoecoica a isoecoica con finos septos fibrosos internos; velocidad `1450 m/s`. |
| `8` | Parénquima hepático (ventana subcostal) | `1.65` | `0.55` | `0.48` | `0.12` | Grano homogéneo uniforme de brillo medio-gris ideal como ventana acústica sin sombras. |
| `9` | Pared vascular (Aorta / VCI / Arterias) | `1.78` | `1.40` | `0.74` | `0.80` | Doble línea íntima-media/adventicia brillante en incidencia normal; drop-out en bordes laterales. |
| `10` | Hueso cortical (Costillas / Esternón) | `7.80` | `15.00` | `0.99` | `0.92` | Cortical anterior blanco puro (`R = 0.42`) seguido de **sombra negra anecoica limpia** total. |
| `11` | Aire alveolar / Pleura normal | `0.0004` | `25.00` | `1.00` | `0.99` | Reflexión `99.9%`: línea pleural blanca + **Líneas A** equidistantes (`2x, 3x, 4x`). |
| `12` | Tabique subpleural edematoso (Línea B) | `1.55 / 0.0004` | `0.10` (resonador) | `0.95` | `0.90` | Genera **rayo vertical hiperecogénico sin atenuación** desde pleura hasta el fondo que borra Líneas A. |

---

## 3.2 Algoritmo de Trazado de Rayos Acústicos 1D Polar (Acoustic Raymarching)

Para cada columna angular `theta_i`, el shader recorre radialmente los pasos `j = 0 .. N_steps - 1` (con paso `dr = Depth_cm / N_steps`, aprox. `0.03 cm` por paso) manteniendo un estado energético propagado a lo largo del rayo:
- `E_ray`: energía acústica remanente transmitida (inicialmente `1.0` en `r = 0`, multiplicada por `acousticCouplingGel` en piel).
- `Z_prev`: impedancia del paso anterior para detectar interfases de cambio de impedancia.
- `d_pleura_hit`: distancia donde el rayo chocó por primera vez con pleura aireada (`-1.0` si no chocó).
- `bLineResonance`: intensidad resonante acumulada si el rayo impactó un tabique subpleural edematoso (`0.0` a `1.0`).

En cada paso `j` a profundidad `r_j`:
1. **Reflexión de interfase (Fresnel) y pérdida por transmisión:**
   - `R_int = ((Z_curr - Z_prev) / (Z_curr + Z_prev))^2`
   - `T_int = 1.0 - R_int`
   - El eco de frontera es proporcional a `E_ray x raiz_cuadrada(R_int) x Factor_Especular(Dir_Rayo, Normal_SDF)`.
2. **Atenuación exponencial por trayecto de ida y vuelta:**
   - En cada paso `dr`, el rayo pierde `dB_step = 2.0 x alpha_curr x f_eff_MHz x dr`.
   - `E_ray = E_ray x T_int x pow(10.0, -dB_step / 20.0)`
   - **Emergencia automática de los 4 artefactos fundamentales sin escribir excepciones manuales:**
     - **a) Sombra acústica costal / cálcica:** Al cruzar costilla (`Z = 7.8`, `alpha = 15`), `T_int` cae a `0.58` en la entrada y en apenas `0.4 cm` de hueso `pow(10, -2*15*3*0.4/20)` cae a `0.015`: todos los pasos posteriores del rayo reciben `E_ray aprox. 0` -> **sombra negra limpia automática**.
     - **b) Refuerzo acústico posterior:** Mientras el rayo cruza sangre o derrame (`alpha = 0.03` vs tejido `0.60`), `E_ray` casi no cae. Cuando la etapa posterior multiplica la señal por la compensación TGC estándar del ecógrafo (`TGC_base(r) = pow(10, +2 * 0.55 * f * r / 20)`), la zona detrás del líquido queda sobre-compensada en `+8 a +15 dB` -> **refuerzo posterior brillante automático**.
     - **c) Líneas A pleurales (Reverberación):** Si `matId == 11` (aire) y `d_pleura_hit < 0`, se guarda `d_pleura_hit = r_j` y `E_ray` cae a `0.001`. Para todo paso posterior donde `r_j` esté cerca de un múltiplo entero `k x d_pleura_hit` (`k = 2, 3, 4`), se inyecta un eco reverberante `exp(-((r_j - k * d_pleura_hit) / sigma_A)^2) x (0.62^k)`.
     - **d) Líneas B pulmonares (Ring-down):** Si el rayo impacta pleura en una zona con `bLineSeverity > 0`, se enciende `bLineResonance` modulada por el desplazamiento respiratorio (`lungSliding`), emitiendo una estela brillante continua hasta `r = Depth_cm` con decaimiento mínimo (`exp(-0.02 * r)`) que sobrescribe y borra las Líneas A en ese rayo.

---

## 3.3 Generación de Speckle 3D Coherente Adherido al Tejido (Lagrangian 3D Speckle + PSF Polar)

### Por qué el ruido 2D en pantalla falla visualmente
Si se multiplica la imagen 2D por un ruido estático en coordenadas `(x, y)` de pantalla, el miocardio se contrae y se mueve "detrás de un vidrio esmerilado fijo", rompiendo instantáneamente la ilusión ecográfica. Y si se regenera ruido aleatorio cada cuadro, parece "estática de televisor analógico" sin coherencia temporal (haciendo imposible distinguir movimiento miocárdico real o speckle tracking).

### Formulación matemática del Speckle 3D Lagrangiano
Cada punto del corte polar `P_world(theta, r)` se transforma mediante la **deformación inversa exacta** del ciclo cardíaco y respiratorio hacia su **coordenada material de reposo `UVW = InvDeform(P_world, tau, phi_resp)`** (en centímetros en el corazón telediastólico en reposo).
- En ese espacio material `UVW`, se evalúa una suma coherente de fasores complejos `(Re, Im)` usando una textura de ruido 3D tileable precalculada (`uSpeckle3DTex`, `64^3` en formato `RG16F` con componentes Gaussianas `N(0, 1)` independientes en `R` y `G`, filtrada trilinealmente):
  - `fasor_I = sample3D(uSpeckle3DTex, UVW * freq_scale_axial_lat).r`
  - `fasor_Q = sample3D(uSpeckle3DTex, UVW * freq_scale_axial_lat).g`
  - `amplitud_Rayleigh = raiz_cuadrada(fasor_I^2 + fasor_Q^2)` (sigue exactamente una **distribución estadística de Rayleigh** en amplitud!).
- **Resultado visual inmediato:** Al contraerse, engrosarse y torcerse el VI, las coordenadas `UVW` se mueven solidariamente con cada fibra muscular -> **cada grano de speckle viaja, converge y rota pegado al miocardio exactamente como en un ecógrafo real**.
- Para la **sangre en movimiento** (`matId == 0`), en lugar de `UVW` rígido, se advecta la coordenada de muestreo por el campo vectorial de flujo (`UVW_blood = P_world - V_3D * t_mod`) creando sutiles volutas móviles solo perceptibles si el usuario sube excesivamente la ganancia o en bajo flujo (contraste espontáneo "humo" en AI dilatada en FA).

### Convolución con la Función de Dispersión de Punto (PSF) en Coordenadas Polares
La señal polar cruda `(I_polar, Q_polar)` se convoluciona de forma separable en GPU (horizontal en `theta` y vertical en `r`) con un kernel Gaussiano-Sinc cuyo tamaño físico varía con la profundidad `r` y la posición del foco `r_focus`:
- **Ancho Axial (`sigma_r`, casi constante con `r`):**
  `sigma_r_cm = (N_ciclos x 0.154) / (2.0 x f_eff_MHz)` (más fino al activar Armónicos PSH o mayor frecuencia).
- **Ancho Lateral (`sigma_theta`, mínimo en el Foco y divergente en campo lejano):**
  `W_lat_cm(r) = W_min_foco x raiz_cuadrada(1.0 + ((r - r_focus) / z_Rayleigh)^2)`
  Convertido a muestras angulares de la textura polar: `sigma_theta_samples = (W_lat_cm(r) / max(r, 1.5)) / delta_theta`.
- **Efecto característico del Mindray TE7 con `P4-2s`:** Al aplicar este blur separable en la textura polar y luego hacer el Scan Conversion polar-a-cartesiano, **el grano de speckle se estira automáticamente formando pequeños arcos curvos concéntricos al vértice del transductor en el campo lejano**, reproduciendo de forma indistinguible el aspecto real de una sonda sectorial Phased Array.

---

## 3.4 Reflexión Especular Dependiente del Ángulo de Insonación (Drop-out Lateral)

En cada interfase SDF donde `|d_wall| < epsilon_border`, se calcula la normal volumétrica mediante diferencias finitas centrales en 3D:
`N_surf = normalize(vec3(SDF(P + ex) - SDF(P - ex), SDF(P + ey) - SDF(P - ey), SDF(P + ez) - SDF(P - ez)))`

Sea `Dir_Rayo` el vector unitario del rayo acústico en el punto `(theta, r)`. El brillo de la interfase obedece a la ley de reflexión especular acústica:

`cos_incidencia = abs(dot(Dir_Rayo, N_surf))`
`Brillo_Interfase = Base_Difusa + Especular_mat x pow(cos_incidencia, exponente_spec)`

(Con `exponente_spec` entre `2.5` para endocardio y `6.0` para pericardio y valvas lisas).
- **Consecuencia clínica automática:**
  - En **PLAX** y **Subcostal 4C**, el haz incide casi a `90 deg` sobre el septum y el pericardio posterior (`cos_incidencia aprox. 1.0`) -> el pericardio brilla intensamente en blanco.
  - En **A4C**, el septum interventricular y la pared lateral corren casi paralelos al haz (`cos_incidencia aprox. 0.15 a 0.30`) -> aparece el **drop-out lateral fisiológico** (paredes laterales más tenues que el ápex o el pericardio), exactamente el desafío clásico de la ecocardiografía real que el operador mejora activando armónicos o `iBeam`.

---

## 3.5 Cadena Final de Post-Procesado de Consola Mindray TE7 en el Fragment Shader

Sobre la envolvente polar convolucionada `Env(theta, r)` se aplica la cadena exacta de consola:
1. **Compensación de Ganancia B y Spline de las 8 Bandas de TGC:**
   Se evalúa una interpolación Catmull-Rom suave sobre el arreglo `uniform float uTgc8[8]` indexado por `r_norm = r / Depth_cm` (donde `uTgc8[k] = 0.5` es `0 dB`, `0.0` es `-18 dB` y `1.0` es `+18 dB`):
   `G_total_dB = (uGainB - 50.0) x 0.6 + TgcSpline_dB(r_norm) + TGC_AutoComp_dB(r, f_eff)`
2. **Simulación de Armónicos (`PSH` / `THI`):**
   Cuando `uHarmonicMode == PSH`: (a) se atenúa la neblina de reverberación de campo cercano (`r < 2.5 cm`) multiplicándola por un perfil suave `smoothstep(0.4, 2.2, r)`, (b) se eleva el contraste de señal contra piso de ruido (`env_psh = pow(env, 1.15)`), dejando cavidades significativamente más negras y válvulas más finas.
3. **Compresión Logarítmica por Rango Dinámico (`DR` de 30 a 140+ dB):**
   `S_dB = 20.0 x log10(max(Env_ganada, 1e-6)) + G_total_dB`
   `Gray_norm = clamp((S_dB - S_floor_dB) / uDynamicRangeDb, 0.0, 1.0)`
4. **Simulación de `iBeam` (Composición Espacial Multiángulo, niveles 0 a 3):**
   En niveles 1 a 3, el shader muestrea y promedia la energía especular con `Dir_Rayo` rotado `+/- 8 deg` y `+/- 16 deg` (reduciendo el drop-out lateral y suavizando el contraste del speckle en `1 / raiz_cuadrada(1 + 2 * iBeamLevel)`), y suaviza parcialmente sombras estrechas y líneas A/B (reproduciendo por qué se apaga en preset Pulmonar).
5. **Simulación de `iClear` (Filtro Bilateral / Anisotrópico de Bordes, niveles 0 a 7):**
   Filtro bilateral espacial en el pase de post-proceso donde el peso de cada vecino depende de la distancia espacial y de la diferencia de intensidad `exp(-((I_vecino - I_centro)^2) / (2 * sigma_r^2))`: aplana el speckle homogéneo dentro del miocardio mientras mantiene intactos y nítidos los saltos bruscos del borde endocárdico.
6. **Persistencia Temporal (Ping-Pong Framebuffer):**
   `Frame_actual = mix(Nuevo_cuadro, Frame_anterior, uPersistenceWeight)`
   (con `uPersistenceWeight` desde `0.0` en nivel 0 hasta `0.78` en nivel 7; en preset Cardiaco = `0.08` para evitar estelas valvulares).
7. **Scan Conversion Polar-a-Cartesiano y Mapas de Tinte Clínico Mindray (`Gray Map` + `Tint Map`):**
   Para cada píxel `(x, y)` del monitor:
   `r = length(vec2(x - apexX, y - apexY)) / pxPerCm`
   `theta = atan(x - apexX, y - apexY)` (signo ajustado según marcador derecha/izquierda)
   Si `r <= Depth_cm` y `abs(theta) <= HalfFOV`: se muestrea bilinealmente la textura polar en `(u_theta, v_r)` y se aplica la curva gamma de `Gray Map` y la textura 1D de `Tint Map` (Gray Clásico `#000000->#FFFFFF`, Sepia/Ámbar, Ice Blue, Vascular Gold).

---

# BLOQUE 4: ARQUITECTURA EXACTA DEL MODO M, MODO M ANATÓMICO Y COLOR M

## 4.1 Muestreo de Alta Frecuencia Desacoplado y Ring Buffer en GPU

En un Mindray TE7 real, el Modo B corre a `30–60 FPS`, pero la línea de Modo M se muestrea entre **`250 y 1000 líneas por segundo`** para capturar con nitidez eventos de 15–20 ms como el click de cierre aórtico o la apertura mitral rápida.
- **Desacoplamiento temporal:** Aunque la pantalla se dibuje a 60 Hz (`dt = 16.67 ms` por cuadro), el simulador ejecuta **`K_substeps` sub-pasos fisiológicos** por cada frame de pantalla (ej. `K = 4 a 8` sub-pasos -> `240 a 480 líneas/s` exactas). En cada sub-paso `s`, avanza `tau` en `dt / (K * T_RR)`, evalúa **una única columna 1D** a lo largo de la línea de cursor M sobre el campo SDF/acústico (costo GPU prácticamente cero: solo `1 x 512` píxeles en lugar de `320 x 512`!) y escribe esa columna vertical en el **Ring Buffer de Modo M** (`uMModeTex`, textura 2D de `1024 x 512`, formato `RGBA8`).
- **Modos de escritura según Velocidad de Barrido (`Sweep Speed` 0 a 5, de `25 mm/s` a `200 mm/s` -> 8 s a 1.5 s por pantalla completa):**
  - El puntero circular de escritura `writeCol` avanza a velocidad `colsPerSec = Width_px / SecondsPerScreen`.
  - **Modo Mindray Estándar (Barra de borrado móvil — Moving Erase Bar):** Las columnas nuevas sobrescriben de izquierda a derecha envolviendo en `writeCol % Width_px`, dejando una estrecha franja negra vertical de `6–8 px` justo delante del puntero actual para separar el trazo vivo del barrido previo (igual que un monitor UCI y el TE7).
  - **Modo Scrolling continuo (alternativa seleccionable):** Desplaza el UV horizontal en el Fragment Shader (`u_sample = fract(uv.x + writeColNorm)`) para que el trazado fluya continuamente de derecha a izquierda.

## 4.2 Modo M Anatómico Libre (`Free Xros M`)

Cuando el operador activa `Free Xros M` (rotando el cursor a cualquier ángulo `alpha` de `0 a 360 deg` y origen libre `(x0, y0)` en cm dentro del sector 2D, indispensable cuando el corazón está horizontalizado y el Modo M radial queda oblicuo al septum o al anillo tricuspídeo):
1. El segmento de muestreo de longitud `L_M` (en cm) tiene dirección unitaria `Dir_M = vec2(cos(alpha), sin(alpha))` en el plano 2D del corte actual (y su proyección 3D correspondiente `P_3D(s) = P_origen_3D + s x Dir_M_3D`).
2. Para cada muestra vertical `j` en `[0 .. 511]` (`s = (j / 511.0) x L_M`):
   - **Opción de máxima nitidez (evaluación directa 3D):** Evalúa directamente el shader acústico 1D a lo largo de `P_3D(s)` en el sub-paso de alta frecuencia (sin degradación por la resolución angular del 2D).
   - **Opción desde textura polar (interpolación bilineal):** Convierte `P_2D(s)` a `(theta_s, r_s)` y muestrea bilinealmente la textura polar del Modo B.
3. **Reescalado obligatorio de la regla vertical de distancia:** Porque la línea `Free Xros M` es oblicua al abanico radial, la distancia a lo largo de ella NO equivale a la profundidad `r` del borde derecho del Modo B. La regla lateral del panel M se recalibra estrictamente a la longitud física euclidiana `L_M` (en cm reales) para que los diámetros `DDVI`, `DSVI` y `TAPSE` medidos con calipers sean exactos al milímetro.

## 4.3 Validación Geométrica de Patrones Clínicos Emergentes (Sin Curvas Falsas Preprogramadas)

Si la geometría 3D del Bloque 1 y el muestreador de alta frecuencia están correctamente acoplados, los 5 patrones clásicos de ecocardiografía **emergen automáticamente** al colocar la línea M sobre cada anatomía:
1. **Patrón en "M" de la Valva Mitral Anterior (PLAX):** Al pasar la línea M por las puntas de las valvas mitrales, la valva anterior traza espontáneamente: punto **`D`** (inicio apertura tras TRIV), pico **`E`** (máxima apertura temprana acercándose al septum -> mide **`EPSS`** real en mm), valle **`F`** (cierre mesodiastólico), segundo pico **`A`** (contracción auricular; **desaparece en Fibrilación Auricular**) y cierre **`C`** al inicio del QRS; simultáneamente la valva posterior traza una imagen especular en **"W"** invertida.
2. **Caja Sistólica de la Válvula Aórtica (PLAX):** Al cruzar la raíz aórtica, ambas paredes aórticas se mueven paralelamente hacia arriba en sístole y abajo en diástole, mientras las cúspides coronaria derecha y no coronaria se separan bruscamente formando un **paralelogramo / caja limpia** durante toda la eyección (que se estrecha a una fina rendija con ecos múltiples brillantes en estenosis aórtica severa).
3. **Engrosamiento Sistólico Septal y Posterior del VI (PLAX / PSAX):** El septum desciende hacia el centro y aumenta su espesor `+35 a +48%` en sístole mientras la pared inferolateral asciende y se engruesa en espejo -> permite medir `SIVd`, `DDVI`, `PPd`, `DSVI`, `FA` y `Teichholz` directamente del trazo vivo.
4. **Excursión Longitudinal de `TAPSE` y `MAPSE` (A4C):** Colocando la línea M (o `Free Xros M`) sobre el anillo tricuspídeo lateral o mitral lateral, el descenso sistólico hacia el ápex dibuja una rampa ascendente en pantalla cuya altura pico-valle mide exactamente `17–25 mm` (normal) o `< 14 mm` (disfunción del VD).
5. **Colapso / Distensión Respiratoria de VCI (Subcostal Longitudinal):** Con `Sweep Speed` lento (`25 mm/s`, 6–8 segundos en pantalla), el trazo M a 2 cm de la AD dibuja las dos paredes de la VCI acercándose en inspiración espontánea (`CI > 50%` en hipovolemia) o separándose en inspiración bajo ventilación mecánica (`DI > 18%`).

## 4.4 Modo Color M (`Free Xros CM` / CDI + M)

En cada columna escrita en el Ring Buffer de Modo M, el canal `R` almacena el brillo en escala de grises `Gray_M`, el canal `G` almacena la velocidad radial codificada `V_norm` (en `[0, 1]` con `0.5` = cero) y el canal `B` almacena la varianza turbulenta `Var_M`. En el pase de visualización, donde `abs(V_radial) > WallFilter` y `Gray_M < ColorPriority`, el shader pinta el color BART/varianza encima del trazado M -> haciendo visible al milisegundo si un chorro de insuficiencia mitral es holosistólico o telesistólico, o midiendo la pendiente de propagación diastólica mitral (`Vp` en cm/s) sincronizada exactamente con el ECG inferior.

---

# BLOQUE 5: CAMPO VECTORIAL DE FLUIDOS 3D Y SHADER DE DOPPLER COLOR (CDI)

## 5.1 Campo Vectorial Analítico-Paramétrico de Velocidad 3D `V(x, y, z, t)`

Resolver ecuaciones de Navier-Stokes en 3D en malla fina dentro del navegador consumiría más de 200 ms por frame (inviable a 60 FPS en tablet). En su lugar, la arquitectura óptima en tiempo real construye el campo de velocidad 3D `V_3D(P, tau)` como la **superposición analítica libre de divergencia local de 4 componentes hemodinámicas** acopladas a las curvas de presión/flujo de Wiggers (`lib/cardiac-cycle.mjs`):

1. **Tubos de Corriente Laminares por Cámara y Gran Vaso (Streamtubes con Perfil Parabólico / Plug):**
   - Cada trayecto fisiológico (Venas pulmonares -> AI -> Mitral -> VI -> TSVI -> Aorta ascendente -> Cayado -> Aorta descendente; y VCI/VCS -> AD -> Tricúspide -> VD -> TSVD -> Arteria Pulmonar) se define mediante una curva spline 3D central `C(s)` con vector tangente unitario `T(s)` y radio local `R(s)`.
   - Dado un punto `P` dentro de la luz a distancia radial `d_axis` del eje central (`r_norm = clamp(d_axis / R(s), 0.0, 1.0)`):
     - En el **TSVI y raíz aórtica** (perfil tipo tapón / plug plano): `Perfil(r_norm) = 1.0 - pow(r_norm, 6.0)` (casi uniforme hasta cerca de la pared -> genera ventana sistólica limpia en PW).
     - En **arterias periféricas / carótida / venas / VCI** (perfil laminar de Poiseuille parabólico): `Perfil(r_norm) = 1.0 - (r_norm^2)`.
   - Velocidad vectorial resultante: `V_laminar(P, tau) = V_pico_fase(s, tau) x Perfil(r_norm) x T(s)`.
2. **Vórtices Diastólicos Intraventriculares (Asimetría Fisiológica del VI):**
   - Durante el llenado rápido (`Onda E`), el chorro mitral se dirige hacia el ápex a lo largo de la pared inferolateral y gira en un vórtice horario suave hacia el TSVI, modelado mediante un campo toroidal analítico (`V_vortex`) proporcional a `V_mitral(tau)` que aporta el característico giro bicolor rojo-azul fisiológico dentro del VI en A4C/A3C.
3. **Jets Turbulentos Estenóticos y Regurgitantes (Modelo de Jet Libre Sumergido de Schlichting / Glauert):**
   - Para estenosis aórtica, insuficiencia mitral (IM), insuficiencia aórtica (IAo) e insuficiencia tricuspídea (IT), el jet parte de un orificio efectivo de radio `r_0 = raiz_cuadrada(EROA / pi)` en posición `P_orif` con dirección `Dir_jet`:
   - **Acoplamiento instantáneo a Bernoulli:** La velocidad en el núcleo potencial del orificio se calcula directamente del gradiente de presión instantáneo entre cámaras:
     `Delta_P(tau) = max(0.0, P_camara_origen(tau) - P_camara_destino(tau))`
     `V_jet_0(tau) = raiz_cuadrada(Delta_P(tau) / 4.0)` (en m/s; ej. `Delta_P = 64 mmHg` -> `V_jet_0 = 4.0 m/s`).
   - **Zona de Convergencia Proximal (PISA aguas arriba del orificio, `z_axial < 0`):**
     Por conservación de masa en un sumidero hemisférico de radio `r_pisa = length(P - P_orif)`:
     `Q_inst(tau) = EROA x V_jet_0(tau)`
     `V_convergencia(P, tau) = (Q_inst(tau) / (2.0 x pi x max(r_pisa^2, r_0^2))) x normalize(P_orif - P)`
     *Belleza matemática clave:* Esta ecuación exacta de conservación de flujo hace que al evaluar el shader de aliasing con línea base desplazada **emerja sola la cúpula hemisférica exacta de PISA con radio físico `r = raiz_cuadrada(Q / (2 * pi * V_aliasing))`!**
   - **Núcleo Potencial y Expansión del Jet aguas abajo (`z_axial > 0`):**
     - Longitud del núcleo potencial: `z_core = 6.0 x r_0`.
     - Semiancho del jet en expansión: `b_jet(z) = r_0 + 0.14 x z` (ángulo de apertura ~16 grados; desviado hacia la pared en jets excéntricos por efecto Coanda).
     - Decaimiento axial de velocidad central: `V_center(z) = V_jet_0` si `z <= z_core`, y `V_center(z) = V_jet_0 x (z_core / z)` si `z > z_core`.
     - Perfil radial gaussiano de Schlichting: `V_jet(z, r_perp) = V_center(z) x exp(-((r_perp / b_jet(z))^2)) x Dir_jet`.
     - Escalar de turbulencia / varianza local: proporcional al cizallamiento espacial y número de Reynolds del jet:
       `Var_turb(z, r_perp) = clamp((V_center(z) / 1.2) x (r_perp / b_jet(z)) x exp(-0.5 * (r_perp / b_jet(z))^2) + 0.35 * step(1.8, V_center(z)), 0.0, 1.0)`.

---

## 5.2 Algoritmo Exacto del Shader de Doppler Color dentro de la Caja ROI Polar

El pase de Doppler Color se ejecuta exclusivamente para los píxeles polares `(theta, r)` que caen dentro de la caja ROI delimitada por `[theta_roi_min, theta_roi_max]` y `[r_roi_min, r_roi_max]` (inclinada por `uColorSteerDeg` en sondas lineales):

1. **Proyección Radial Exacta hacia el Transductor (Convención BART):**
   - `Dir_hacia_sonda = -Dir_Rayo` (vector unitario que apunta desde el punto `P_world` hacia la cara del transductor).
   - `V_radial = dot(V_3D(P_world, tau), Dir_hacia_sonda)`
   - Si `V_radial > 0` -> flujo **acercándose a la sonda** (**Rojo -> Naranja -> Amarillo**).
   - Si `V_radial < 0` -> flujo **alejándose de la sonda** (**Azul -> Celeste -> Cian**).
   - Si `uColorInvert == 1`: se multiplica `V_radial` por `-1.0`.
2. **Filtro de Pared (Wall Filter) y Flash Artifact Miocárdico:**
   - Se calcula también la velocidad radial de la pared miocárdica `V_wall_radial = dot(V_miocardio_3D, Dir_hacia_sonda)`.
   - `V_wf_umbral = uWallFilterFactor x uVNyquist` (niveles 0 a 7, típicamente `5%` a `30%` de `V_Nyquist`).
   - En sangre: si `abs(V_radial) < V_wf_umbral`, el flujo se descarta (queda gris 2D puro).
   - En tejido miocárdico: si el usuario baja `Wall Filter` a nivel `0` y sube `Color Gain`, y `abs(V_wall_radial) > V_wf_umbral`, el miocardio en movimiento rápido pinta brevemente un destello rojo/azul (**Flash Artifact** realista).
3. **Matemática Exacta del Aliasing Circular (Fase de Kasai en `[-pi, +pi]`) y Desplazamiento de Línea Base:**
   - Sea `V_nyq` la velocidad límite de Nyquist calculada en tiempo real desde la PRF y la frecuencia Doppler:
     `V_nyq = (154000.0 x uColorPrfHz) / (4.0 x uColorFreqHz)` (en cm/s).
   - Sea `V_base = uBaselineShiftNorm x V_nyq` (con `uBaselineShiftNorm` en `[-0.8, +0.8]` controlado por el deslizador de Baseline del monitor; cuando `uBaselineShiftNorm = 0`, la escala es simétrica `[-V_nyq, +V_nyq]`; cuando se baja a `-0.5`, la escala pasa a `[-0.5*V_nyq, +1.5*V_nyq]`).
   - La fase relativa desplazada por la línea base se envuelve circularmente en `[-pi, +pi]` en **una sola fórmula exacta**:
     `fase_raw = pi x ((V_radial - V_base) / V_nyq)`
     `fase_envuelta = atan(sin(fase_raw), cos(fase_raw))` (en GLSL: `atan(y, x)` devuelve exactamente `[-pi, +pi]`)
     `valor_barra_norm = fase_envuelta / pi` (rango `[-1.0, +1.0]` sobre la barra de color desplazada!).
   - **Demostración de fidelidad física:**
     - En una arteria o TSVI donde `V_radial` alcanza `+1.3 x V_nyq` con `V_base = 0`: `fase_raw = +1.3 pi`, por lo que `fase_envuelta = -0.7 pi` -> el núcleo central salta instantáneamente de **amarillo brillante (`+1.0`) a celeste brillante (`-0.7`)**, reproduciendo el aliasing clásico sin ningún `if` artificial.
     - En una insuficiencia mitral alejándose (`V_radial < 0`), cuando el usuario **baja la línea base** hasta que el límite negativo sea `-35 cm/s`, exactamente sobre el hemisferio proximal donde `V_convergencia = -35 cm/s` ocurre el salto neto de azul-celeste a rojo-amarillo -> **cúpula PISA perfecta medible con calipers!**
4. **Mezcla del Mapa de Varianza (Mosaico Verde/Amarillo de Turbulencia):**
   - Cuando está seleccionado un mapa cardiológico `Velocity + Variance` (`VV`):
     - `color_base = LookupBART(valor_barra_norm)` (negro en cero, rojo->amarillo arriba, azul->cian abajo).
     - `color_final = mix(color_base, vec3(0.15, 0.98, 0.35), clamp(Var_turb * 0.85, 0.0, 0.85))` (tiñe el chorro turbulento en **mosaico verde-amarillo-cian** exactamente igual que los mapas `VV` de Mindray).
5. **Artefactos de Consola y Penalización Matemática de FPS en Vivo:**
   - **Ganancia de Color excesiva (`uColorGain > 65`):** Inyecta un ruido espacial-temporal aleatorio de fase en píxeles de baja señal 2D con probabilidad proporcional a `((uColorGain - 65.0) / 35.0)^2` -> reproduce el **"color bleed / confetti"** en tejido inmóvil.
   - **Prioridad de Tejido (`uColorPriority` 0 a 100%):** Solo se dibuja el píxel de color sobre el 2D si `Gray_2D_norm < (uColorPriority / 100.0)` (si una valva calcificada tiene brillo `0.92` y prioridad está en `70%`, la valva blanca tapa correctamente al color).
   - **Persistencia de Color:** Promediado temporal IIR entre el cuadro de color actual y el previo (`uColorPersistence`).
   - **Cálculo en vivo de la caída de FPS por Caja ROI y `Packet Size`:**
     `TOF_us = 13.0 x Depth_cm`
     `TOF_roi_us = 13.0 x r_roi_max_cm`
     `Lineas_ROI = N_lineas_2D x (ancho_angular_ROI / ancho_angular_sector)`
     `Packet_N = 6 + 3 x uPacketSizeLevel` (6, 9, 12 o 15 pulsos por línea)
     `T_frame_s = ((N_lineas_2D x N_focos x TOF_us / MultiBeam) + (Lineas_ROI x Packet_N x TOF_roi_us)) x 1e-6`
     `FPS_live = clamp(1.0 / T_frame_s, 4.0, 120.0)`
     El contador `FR` de la esquina del monitor y el ritmo real de actualización de la textura polar obedecen exactamente a `FPS_live`.


---

# BLOQUE 6: ESPECIFICACIÓN VISUAL PÍXEL A PÍXEL DEL MONITOR MINDRAY TE7

## 6.1 Proporciones del Layout Vertical, Paleta Hexadecimal y Tipografía Clínica

La pantalla vertical del Mindray TE7 (`800 x 1200` en TE7/ACE 15", escalable limpiamente a `1080 x 1920` en TE7 Max 21.5" o ventanas flexibles con relación de aspecto `2:3` / `9:16`) se organiza en **4 bandas verticales estrictas** montadas con Canvas WebGL2 debajo y un DOM/Canvas Overlay vectorial nítido (DPR nativo 2x) encima:

| Banda Vertical | Proporción altura (Modo 2D puro) | Proporción altura (Split B + M / PW) | Contenido exacto |
|---|---|---|---|
| **1. Barra Superior de Telemetría (Header)** | `6.5%` (~78 px en 1200h) | `6.5%` | Izquierda: Hospital + `Paciente (ID, Nombre, Edad/Sexo)`; Centro: **Sonda (`P4-2s`) + Preset (`Cardiac`) + `MI 1.1` / `TIS 0.4`**; Derecha: Reloj, Batería, Wi-Fi/DICOM, botón candado **Bloqueo 10 s**. |
| **2. Área Ecográfica Principal (Viewport 2D)** | `63.5%` (~762 px) | `34.0%` (en `V1:1`) o `24.0%` (`V1:2`) o `44.0%` (`V2:1`) | Sector ecográfico sobre negro puro `#000000`, telemetría de parámetros a izquierda, regla derecha mm + foco + barras Gray/Color, trazo ECG inferior, cajón deslizable TGC 8 bandas. |
| **3. Área Temporal Inferior (Modo M / PW / CW)** | `0%` (oculta) | `31.5%` (en `V1:1`) o `41.5%` (`V1:2`) o `21.5%` (`V2:1`) | Trazado deslizante o con barra de borrado móvil, regla vertical en `cm` (Modo M) o `cm/s` (PW/CW), línea base móvil y trazo ECG sincronizado al milisegundo. |
| **4. Panel Táctil Contextual Mindray TE7** | `30.0%` (~360 px) | `28.0%` | Fila A: pestañas de modo (`B`, `C`, `P`, `M`, `PW`, `CW`, `TDI`, `Exam`, `Smart`); Fila B: cuadrícula táctil contextual de 2 páginas (`Gain`, `Depth`, `Freq`, `DR`, `Focus`, `Scale`, `Steer`, `iTouch`, `iClear`, `iBeam`, `Persist`); Fila C fija: `Freeze`, `Save Img`, `Save Clip`, `Caliper`, `Calc`, `Comment`, `End Exam`. |

### Paleta Hexadecimal Exacta del Tema Oscuro Clínico Mindray TE7
Diseñada para salas UCI/ecocardiografía con luz tenue (evita deslumbramiento y preserva la percepción de 256 grises en el sector):
- **Fondo absoluto del área de imagen ecográfica:** `#000000` (negro puro OLED/LED para máximo contraste).
- **Fondo de barra superior y consola táctil:** `#0D1117` (grafito carbón clínico) y `#151B24` (superficie de panel).
- **Botón táctil inactivo:** `#1E2736` con borde `#2E3B4E` y texto `#E6EDF5`.
- **Botón de modo/función activo (Azul Clínico Mindray):** `#0088E8` a `#00A8FF` con brillo sutil y texto `#FFFFFF` en negrita.
- **Botón `Freeze` congelado (Ámbar / Naranja de alerta operativa):** `#F59E0B` con texto `#0B0F14`.
- **Botón `iTouch` / Smart Tools activas (Cian Tecnológico):** `#00D4C8`.
- **Telemetría acústica superpuesta en imagen (`F`, `D`, `G`, `FR`, `DR`, `MI`, `TIS`):** `#D6E4F0` al 90% de opacidad (títulos en `#7FA1C3`, valores numéricos en `#F8FBFF`).
- **Advertencia de seguridad (`MI > 0.23` en Ocular, `Angle > 60 deg`, `TEE > 41 C`):** `#FF4D4F` (rojo clínico) / `#FACC15` (amarillo precaución).
- **Trazo ECG fisiológico:** `#22E58B` (verde fósforo médico clásico) con pulso `FC` en lpm.
- **Cursores de medición (`Caliper`) activos:** `#FFE033` (amarillo alta visibilidad) para caliper 1, `#38BDF8` (celeste) para caliper 2 y `#4ADE80` (verde) para caliper 3.

### Tipografía Técnica de Lectura Rápida
- **Interfaz y menús táctiles:** `Inter` / `Roboto` / `Segoe UI` (sans-serif geométrica de alta legibilidad, pesos 500–600, tamaño mínimo táctil `13–15 px` en botones de al menos `48 x 48 px` físicos para dedos con guantes).
- **Telemetría numérica, reglas de profundidad, FPS, MI/TI y tabla de mediciones:** `JetBrains Mono` / `Roboto Mono` con **`font-variant-numeric: tabular-nums`** obligatorio (evita el molesto "baile horizontal" de los dígitos cuando cambian `FPS`, `FC` o `VTI` en tiempo real).

---

## 6.2 Elementos Superpuestos dentro del Área Ecográfica

1. **Bloque de Telemetría Superior Izquierda (sobre `#000000`):**
   ```text
   P4-2s / Cardiac
   B   FH 3.4   D 16.0   G 55
       FR 54    DR 60    iClear 2
   C   F 2.5    G 50     PRF 4.5k
       WF 2     PS 2     Prio 70%
   ```
2. **Barra de Escala de Grises (borde izquierdo o derecho superior):** Barra vertical de `10 x 140 px` mostrando el gradiente actual de la LUT (`Gray Map` + `Tint Map` activo).
3. **Barra de Doppler Color (solo cuando Color/Power está activo):** Barra vertical de `14 x 160 px` en el borde superior derecho con etiquetas numéricas exactas en `cm/s` en los extremos superior e inferior (ej. `+62` arriba, `-62` abajo; actualizados dinámicamente al mover la **Línea Base** — ej. `+95` arriba y `-29` abajo — con una línea horizontal blanca gruesa marcando el `0 cm/s` arrastrable directamente con el dedo).
4. **Regla Milimetrada Derecha y Triángulos de Foco:**
   - Línea vertical fina a la derecha del sector con tics cortos (`4 px`) cada `0.5 cm`, tics largos (`8 px`) cada `1.0 cm` y número entero cada `2 cm` (o cada `1 cm` si `Depth <= 6 cm`).
   - **Triángulos de Foco (`Focus`):** Pequeños punteros `◀` en color `#38BDF8` pegados a la regla derecha; el usuario puede arrastrarlos verticalmente hacia arriba o abajo para mover el foco físico de la PSF en tiempo real.
5. **Marca de Orientación `"M"` (Screen Marker):**
   - Círculo o logo estilizado `M` en cian `#38BDF8` en el hombro superior **derecho** del abanico en presets `Cardiac` y en el hombro **izquierdo** en `General / Vascular / Lung / Abdomen` (conmuta de lado instantáneamente al pulsar `Flip L/R`).
6. **Trazo Continuo de ECG Sincronizado con Retardo Electromecánico Real:**
   - Dibujado en los últimos `44 px` inferiores del área de imagen (o acoplado al trazado M/PW) con la forma de onda Derivación II (`P`, complejo `QRS`, segmento `ST`, onda `T`).
   - **Retardo electromecánico real (EMD):** El pico de la onda **`R`** precede en **`35 a 50 ms`** al inicio de la elevación de presión sistólica del VI y cierre mitral completo, y el cierre aórtico ocurre justo al final de la onda **`T`** — idéntico a un paciente vivo para entrenar en qué punto exacto del ECG congelar Fin de Diástole (inicio QRS) y Fin de Sístole (fin de onda T).
7. **Superposición Translúcida Deslizable de 8 Bandas de TGC:**
   - Pestaña vertical discreta `TGC` en el borde derecho; al tocar o deslizar hacia la izquierda se abre un cajón semitransparente (`rgba(15, 23, 36, 0.78)` con `backdrop-filter: blur(6px)`) alineado exactamente con los 8 octavos de la altura del sector ecográfico.
   - Permite mover cada deslizador individualmente o **trazar una curva continua vertical con un solo gesto del dedo** sobre los 8 carriles, repliegándose automáticamente tras 3.5 segundos de inactividad (con botón rápido `Reset TGC` a plano `50%`).

---

## 6.3 Interacción Táctil de Precisión (Cine Loop, Lupa en Calipers y División de Pantalla)

1. **Cine Loop Circular Real al Pulsar `Freeze`:**
   - Mientras el simulador corre en vivo (`isFrozen == false`), mantiene un **búfer circular ligero** de los últimos `N = 300 a 600` estados completos (`{ polarTextureIndex o stateSnapshot, tau, respPhase, ecgSample, timestampMs }`). En GPU o WebGL2 puede guardarse un anillo de `180` cuadros comprimidos (o, incluso más eficiente en memoria y a resolución infinita, guardar los últimos `600` snapshots de `SimulatorState + pose6DOF + tau + respPhase` de apenas 256 bytes cada uno — 150 KB en total! — y re-renderizar al instante el cuadro exacto congelado al mover la barra de Cine Loop!).
   - Al tocar **`Freeze`**, aparece en la base del viewport una barra deslizadora horizontal de Cine Loop con botones `|<` (cuadro anterior), `>|` (cuadro siguiente), `Play/Pause` y marcador vertical sincronizado sobre el ECG mostrando en qué milisegundo del ciclo R-R está el cuadro congelado.
2. **Lupa Circular Flotante de Precisión al Arrastrar Calipers (`Caliper` / `Calc`):**
   - Al tocar y arrastrar un cursor de medición `+` con el dedo (o ratón/S-Pen), el dedo humano cubre ~12 mm de pantalla tapando el borde endocárdico o la íntima vascular.
   - El sistema despliega automáticamente una **lupa circular flotante de `110 px` de diámetro con aumento `2.5x`** posicionada `75 px` por encima y desplazada lateralmente del punto de contacto, mostrando el tejido ampliado con una **retícula central submilimétrica** que permite clavar el caliper exactamente en el borde interno del TSVI o de la vaina del nervio óptico.
3. **División Dinámica de Pantalla (Layouts):**
   - **Modo 2D Completo (`Single B`):** Sector a ancho y alto completo (más `iZoom` doble toque al 90% de pantalla).
   - **Modo Dual (`Dual B + B`):** Dos paneles 2D lado a lado (`Izquierda` congelado y `Derecha` vivo, o alternables), esencial para comparar **Sin Compresión vs. Con Compresión** en descarte de TVP, o **A4C Fin de Diástole vs. Fin de Sístole**, o **Eje Corto vs. Eje Largo** de vejiga/nódulos.
   - **Modo Split (`B + M` o `B + PW`):** División vertical Mindray seleccionable en **`1:1`**, **`1:2`** (prioriza M/PW grande), **`2:1`** (prioriza 2D grande) y **`FULL`** (trazo M/PW a pantalla completa).

---

# BLOQUE 7: PIPELINE DE INGENIERÍA DE SOFTWARE Y ESTRUCTURA DE SHADERS (60 FPS)

## 7.1 Stack Tecnológico Óptimo y Separación de Hilos

- **Lenguaje y Motor de Renderizado:** **TypeScript** (o ES Modules `.mjs` puros compatibles con el despliegue directo sin build de `ecocardio-studio` en GitHub Pages) + **WebGL2 nativo** (soporte universal del 98%+ en Chrome, Safari iPadOS/iOS, Samsung Internet en Galaxy Tab y Firefox, con `Texture3D`, `RGBA16F` y múltiples RenderTargets) o **Three.js `RawShaderMaterial`**, con interfaz de abstracción preparada para migración futura a **WebGPU Compute Shaders**.
- **Separación de Arquitectura:**
  1. **`PhysiologyAndKinematicsEngine` (CPU / Web Worker ligero, < 0.4 ms/frame):** Actualiza `tau` (Wiggers + ECG II), `phi_resp`, curvas de presión `P_VI/P_VD/P_AI/P_AD/P_Ao`, poses de los 4 aparatos valvulares, cálculos de seguridad `MI / TI / TOF / PRF / FPS_live` y empaqueta un único bloque `UniformBufferObject (UBO)` por cuadro.
  2. **`GpuUltrasoundPipeline` (WebGL2 Multipaso FBO, ~2.5 a 4.5 ms/frame en GPU integrada / tablet -> 60 FPS holgados):** Ejecuta los 5 pases consecutivos sobre Framebuffer Objects (FBOs) sin leer píxeles de vuelta a CPU (`zero readPixels stall`).
  3. **`MindrayTE7OverlayController` (DOM + Canvas 2D DPR nativo):** Dibuja telemetría, reglas, ECG, calipers con lupa, cajón TGC 8 bandas y sincroniza opcionalmente hacia `dual-screen-bridge.mjs` y `tv-cast-bridge.mjs`.

---

## 7.2 Diagrama Lógico del Pipeline Multipaso de Renderizado (5 Pases GPU)

```text
+-------------------------------------------------------------------------+
| CPU / WORKER (0.4 ms): Wiggers + ECG + Respiracion + Pose 6-DOF + UBO   |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
| PASS 1: Corte 3D y Mapa Acustico Polar                                  |
| FBO_PolarGeo (256 x 512, RGBA16F) + FBO_PolarUVW (256 x 512, RGBA16F)   |
| - Evalua P_world(theta, r) -> InvDeform -> Textura 3D SDF + Valvas SDF  |
| - Salida Geo: R=materialId, G=distInterfase, B=cosIncidencia, A=mask    |
| - Salida UVW: R,G,B=coord material reposo UVW, A=velocidadParedRadial   |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
| PASS 2: Raymarching Polar 1D + Speckle 3D Lagrangiano + PSF Separable   |
| FBO_PolarEnv (256 x 512, RG16F -> Blur PSF -> R16F)                     |
| - Barrido radial j=0..511 por columna: Fresnel, atenuacion, sombras     |
|   costales/calcicas, refuerzo posterior, Lineas A y Lineas B resonantes |
| - Evalua fasores Rayleigh 3D en uSpeckle3DTex(UVW)                      |
| - Blur separable PSF (axial constante, lateral divergente segun Focus)  |
+------------------------------------+------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
| PASS 3: Campo Vectorial 3D y Shader de Doppler Color (CDI)              |
| FBO_PolarColor (256 x 512, RGBA8)  [solo si Color/Power/ColorM activo]  |
| - Solo dentro de ROI polar: evalua V_3D(P_world, tau) (laminares +      |
|   vortices + jets Schlichting/Bernoulli + convergencia PISA)            |
| - Proyeccion radial dot(V_3D, -Dir_Rayo), Wall Filter, Flash Artifact,  |
|   Aliasing circular Kasai con Baseline Shift y Varianza turbulenta      |
+------------------------------------+------------------------------------+
                                     |
          +--------------------------+--------------------------+
          |                                                     |
          v                                                     v
+--------------------------------------+   +--------------------------------------+
| PASS 4: Muestreador Modo M / Color M |   | PASS 5: Scan Conversion & Post-Proc  |
| FBO_MModeRing (1024 x 512, RGBA8)    |   | Canvas Principal Mindray TE7         |
| - K=4..8 sub-pasos por frame         |   | - TGC 8 bandas spline + Gain + LogDR |
|   (240 a 480 lineas/s reales)        |   | - PSH Armonicos + iBeam + iClear     |
| - Soporta cursor radial o Free Xros  |   | - Persistencia Ping-Pong FBO         |
|   M (0..360 deg) + superposicion CM  |   | - Polar -> Cartesiano + Chroma LUT   |
| - Escritura circular + Erase Bar     |   | - Mezcla Color ROI segun Priority    |
+--------------------------------------+   +--------------------------------------+
                                                                |
                                                                v
                                           +--------------------------------------+
                                           | OVERLAY UI MINDRAY TE7 (Canvas/DOM)  |
                                           | Telemetria, Regla mm, ECG, TGC, Lupa |
                                           +--------------------------------------+
```

---

## 7.3 Pseudocódigo Estructurado en GLSL de los 3 Fragmentos Críticos

### (a) Fragment Shader: Speckle 3D Coherente Adherido al Tejido (Lagrangiano) con PSF Focal

```glsl
#version 300 es
precision highp float;

uniform sampler2D uPolarGeoTex;     // R: matId, G: edgeFactor, B: cosIncidence
uniform sampler2D uPolarUvwTex;     // RGB: material UVW en reposo (cm)
uniform sampler3D uSpeckle3DTex;    // 64^3 RG16F ruido gaussiano complejo I/Q
uniform sampler2D uPolarEnergyTex;  // R: energia transmitida E_ray, G: artefacto A/B
uniform float uFreqMHz;             // Frecuencia efectiva (ej. 3.4 MHz en PSH)
uniform float uFocusDepthCm;        // Profundidad focal seleccionada (cm)
uniform float uDepthCm;             // Profundidad maxima actual (cm)
uniform float uHarmonicPSH;         // 0.0 Fundamental, 1.0 PSH Armonico

in vec2 vUv; // vUv.x = indice angular normalizado, vUv.y = profundidad normalizada r/Depth
out vec2 outComplexSignal; // R: envolvente con speckle, G: brillo de interfase

// Funcion de ancho lateral PSF (en texels angulares) segun distancia al foco
float computeLateralSigmaTexels(float rCm, float focusCm, float freqMHz) {
    float lambdaCm = 0.154 / max(freqMHz, 1.0);
    float wMinCm = 2.4 * lambdaCm * mix(1.0, 0.72, uHarmonicPSH);
    float zRayleigh = 3.2; // zona focal efectiva en cm
    float distFoco = (rCm - focusCm) / zRayleigh;
    float wLatCm = wMinCm * sqrt(1.0 + distFoco * distFoco);
    float arcSpanCm = max(rCm, 1.8) * 1.46; // ancho angular sector ~84 deg (1.46 rad)
    return clamp((wLatCm / arcSpanCm) * 256.0, 0.45, 7.5);
}

void main() {
    float rCm = vUv.y * uDepthCm;
    vec4 geo = texture(uPolarGeoTex, vUv);
    vec3 uvwRest = texture(uPolarUvwTex, vUv).rgb;
    vec2 rayData = texture(uPolarEnergyTex, vUv);

    float matBackscatter = geo.a;      // retrodispersion difusa del material
    float edgeFactor = geo.g;          // 1.0 justo en borde SDF, 0.0 interior
    float cosInc = geo.b;              // abs(dot(Dir_Rayo, Normal_SDF))
    float eRay = rayData.r;            // energia remanente tras atenuacion/sombras
    float artifactEcho = rayData.g;    // eco inyectado de Lineas A / Lineas B

    // 1) Evaluacion Lagrangiana 3D en coordenadas materiales UVW (viaja con el miocardio)
    float scaleAxial = 0.45 * uFreqMHz;
    vec3 sampleCoord = uvwRest * scaleAxial;
    vec2 fasor = texture(uSpeckle3DTex, fract(sampleCoord * 0.12)).rg;
    // Suma coherente multifrecuencia para textura parenquimatosa realista
    vec2 fasorFine = texture(uSpeckle3DTex, fract(sampleCoord * 0.27 + vec3(0.31))).rg;
    vec2 iq = 0.70 * fasor + 0.30 * fasorFine;
    float rayleighAmp = length(iq); // Distribucion de Rayleigh natural

    // 2) Reflexion especular dependiente del angulo de insonacion (drop-out lateral)
    float specBoost = edgeFactor * (0.22 + 0.78 * pow(cosInc, 3.8));

    // 3) Envolvente fisica local modulada por energia de rayo + artefactos A/B
    float tissueEcho = eRay * (matBackscatter * rayleighAmp + specBoost);
    float nearFieldClutter = (1.0 - uHarmonicPSH) * 0.08 * exp(-rCm * 0.9);
    float finalEnv = tissueEcho + artifactEcho + nearFieldClutter;

    // El pase separable siguiente convoluciona finalEnv usando computeLateralSigmaTexels()
    outComplexSignal = vec2(finalEnv, computeLateralSigmaTexels(rCm, uFocusDepthCm, uFreqMHz));
}
```

### (b) Fragment Shader: Raymarching Acústico Polar 1D (Sombra Costal, Refuerzo Posterior, Líneas A y B)

```glsl
#version 300 es
precision highp float;

// Este shader recorre una columna angular completa (o usa prefijo radial) para propagar
// la energia acustica E_ray desde r = 0 hasta vUv.y * uDepthCm.
uniform sampler2D uPolarGeoTex;     // R: Z_impedancia, G: alpha_dB_cm_MHz, B: matIdNorm
uniform float uDepthCm;
uniform float uFreqMHz;
uniform float uCouplingGel;         // 0.0 sin gel -> 1.0 gel completo
uniform float uLungSlidingOffset;   // desplazamiento respiratorio pleural
uniform float uBLineSeverity;       // 0.0 normal (Lineas A) a 1.0 edema severo (Lineas B)
uniform float uIBeamLevel;          // 0..3 (suaviza parcialmente artefactos pulmonares)

in vec2 vUv;
out vec2 outRayResult; // R: E_ray transmitida, G: eco de artefactos (Lineas A / B)

void main() {
    const int MAX_STEPS = 192;
    float targetV = vUv.y;
    float drCm = uDepthCm / float(MAX_STEPS);

    float eRay = clamp(uCouplingGel, 0.02, 1.0);
    float zPrev = 1.54; // Impedancia inicial gel/piel (MRayl)
    float pleuraDepthCm = -1.0;
    float bLineEnergy = 0.0;
    float artifactEcho = 0.0;

    int stopStep = int(clamp(targetV * float(MAX_STEPS), 1.0, float(MAX_STEPS)));

    for (int j = 0; j < MAX_STEPS; j++) {
        if (j > stopStep) break;

        float vStep = (float(j) + 0.5) / float(MAX_STEPS);
        float rStepCm = vStep * uDepthCm;
        vec4 props = texture(uPolarGeoTex, vec2(vUv.x, vStep));

        float zCurr = max(props.r, 0.0004);
        float alphaCurr = props.g;
        int matId = int(floor(props.b * 255.0 + 0.5));

        // 1) Coeficiente de reflexion Fresnel en la interfase
        float reflRatio = (zCurr - zPrev) / (zCurr + zPrev);
        float R_int = reflRatio * reflRatio;
        float T_int = 1.0 - R_int;

        // 2) Atenuacion exponencial ida y vuelta en este paso drCm
        //    - Hueso (alpha=15): E_ray se desploma -> sombra negra limpia automatica
        //    - Liquido/Sangre (alpha=0.03): E_ray casi intacta -> refuerzo posterior automatico
        float attenDb = 2.0 * alphaCurr * uFreqMHz * drCm;
        float attenLinear = pow(10.0, -attenDb / 20.0);

        // 3) Deteccion de choque contra pleura aireada (matId == 11 o 12)
        if ((matId == 11 || matId == 12) && pleuraDepthCm < 0.0) {
            pleuraDepthCm = rStepCm;
            // Evaluar si este rayo impacta un tabique edematoso movil (Linea B)
            float wave = sin((vUv.x * 28.0 + uLungSlidingOffset * 6.0));
            if (uBLineSeverity > 0.05 && wave > (1.0 - 1.6 * uBLineSeverity)) {
                bLineEnergy = clamp(0.65 + 0.35 * uBLineSeverity, 0.0, 1.0);
            }
        }

        eRay *= T_int * attenLinear;
        zPrev = zCurr;
    }

    // 4) Inyeccion de Lineas A (multiplos 2x, 3x, 4x) o Lineas B (rayo continuo)
    float rTargetCm = targetV * uDepthCm;
    float iBeamSuppression = 1.0 - 0.22 * uIBeamLevel; // iBeam degrada artefactos pulmonares

    if (pleuraDepthCm > 0.4 && rTargetCm > pleuraDepthCm + 0.15) {
        if (bLineEnergy > 0.01) {
            // Linea B: haz vertical hiperecogenico que llega al fondo y borra Lineas A
            artifactEcho = bLineEnergy * exp(-0.025 * (rTargetCm - pleuraDepthCm)) * iBeamSuppression;
        } else {
            // Lineas A: reverberaciones equidistantes en 2x, 3x, 4x de la distancia pleura
            float ratio = rTargetCm / pleuraDepthCm;
            float nearestMult = round(ratio);
            if (nearestMult >= 2.0 && nearestMult <= 5.0) {
                float distToLine = abs(rTargetCm - nearestMult * pleuraDepthCm);
                float lineProfile = exp(-(distToLine * distToLine) / (0.045));
                artifactEcho = lineProfile * pow(0.60, nearestMult - 1.0) * iBeamSuppression;
            }
        }
    }

    // Compensacion TGC base promedio del tejido (0.52 dB/cm/MHz) que hace emerger el refuerzo posterior
    float tgcBaseComp = pow(10.0, (2.0 * 0.52 * uFreqMHz * rTargetCm) / 20.0);
    outRayResult = vec2(clamp(eRay * tgcBaseComp, 0.0, 4.0), artifactEcho);
}
```

### (c) Fragment Shader: Doppler Color (CDI) con Producto Punto Radial, Aliasing de Kasai por Línea Base (PISA) y Varianza Turbulenta

```glsl
#version 300 es
precision highp float;

uniform sampler2D uPolarVel3DTex;   // RGB: vector velocidad V_3D (cm/s), A: varianza turbulenta [0..1]
uniform sampler2D uPolarRayDirTex;  // RGB: vector unitario Dir_Rayo en mundo 3D
uniform sampler2D uPolarGrayTex;    // R: brillo 2D comprimido [0..1], G: vel radial pared miocardica
uniform vec4 uRoiBounds;            // (uMin, vMin, uMax, vMax) de la caja ROI polar
uniform float uVNyquistCmS;         // Velocidad limite de Nyquist actual (cm/s)
uniform float uBaselineShiftNorm;   // Desplazamiento Linea Base en [-0.8, +0.8]
uniform float uWallFilterRatio;     // 0.05 a 0.30 de V_Nyquist
uniform float uColorGain;           // 0 a 100
uniform float uColorPriority;       // 0.0 a 1.0 (Prioridad de tejido 2D sobre color)
uniform float uVarianceMapEnabled;  // 1.0 mapa VV (con verde), 0.0 mapa V puro
uniform float uColorInvert;         // +1.0 normal BART, -1.0 invertido
uniform float uTimeSec;

in vec2 vUv;
out vec4 outColorDoppler; // RGB: color BART+Varianza, A: mascara de mezcla [0..1]

// Paleta clinica Mindray BART (negro en 0, rojo->amarillo arriba, azul->cian abajo)
vec3 mapMindrayBART(float vNorm) {
    float a = abs(vNorm);
    if (vNorm >= 0.0) {
        vec3 red = vec3(0.85, 0.06, 0.04);
        vec3 orange = vec3(1.00, 0.48, 0.04);
        vec3 yellow = vec3(1.00, 0.96, 0.52);
        return (a < 0.55) ? mix(vec3(0.08, 0.0, 0.0), red, a / 0.55)
                          : mix(orange, yellow, (a - 0.55) / 0.45);
    } else {
        vec3 blue = vec3(0.04, 0.24, 0.92);
        vec3 cyan = vec3(0.18, 0.88, 1.00);
        return (a < 0.55) ? mix(vec3(0.0, 0.02, 0.08), blue, a / 0.55)
                          : mix(blue, cyan, (a - 0.55) / 0.45);
    }
}

float hashNoise(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
    // 1) Descartar fuera de la caja ROI polar
    if (vUv.x < uRoiBounds.x || vUv.x > uRoiBounds.z ||
        vUv.y < uRoiBounds.y || vUv.y > uRoiBounds.w) {
        outColorDoppler = vec4(0.0);
        return;
    }

    vec4 velData = texture(uPolarVel3DTex, vUv);
    vec3 dirRayo = normalize(texture(uPolarRayDirTex, vUv).rgb);
    vec2 grayAndWall = texture(uPolarGrayTex, vUv).rg;
    float gray2D = grayAndWall.r;
    float wallVelRadial = grayAndWall.g;

    // 2) Prioridad de tejido: paredes/valvas brillantes tapan el color
    if (gray2D > uColorPriority) {
        outColorDoppler = vec4(0.0);
        return;
    }

    // 3) Proyeccion radial hacia la sonda (BART: positivo acercandose = rojo)
    float vRadial = dot(velData.rgb, -dirRayo) * uColorInvert;
    float varTurb = velData.a;

    // 4) Filtro de pared (Wall Filter) + Flash Artifact si WF es demasiado bajo
    float wfThreshold = uWallFilterRatio * uVNyquistCmS;
    if (abs(vRadial) < wfThreshold) {
        // Si el usuario subio demasiado Color Gain, aparece ruido confetti "color bleed"
        float excessGain = clamp((uColorGain - 65.0) / 35.0, 0.0, 1.0);
        float n = hashNoise(floor(vUv * vec2(140.0, 220.0)) + vec2(floor(uTimeSec * 18.0)));
        if (excessGain > 0.05 && n < excessGain * excessGain * 0.22) {
            float fakeSign = (hashNoise(vUv * 91.0 + uTimeSec) > 0.5) ? 0.65 : -0.65;
            outColorDoppler = vec4(mapMindrayBART(fakeSign), 0.72);
            return;
        }
        // Flash Artifact por movimiento rapido del miocardio con WF minimo
        if (uWallFilterRatio < 0.08 && abs(wallVelRadial) > wfThreshold * 1.4) {
            vRadial = wallVelRadial * 0.6;
        } else {
            outColorDoppler = vec4(0.0);
            return;
        }
    }

    // 5) Matematica exacta de Aliasing Circular de Kasai con desplazamiento de Linea Base
    //    Produce automaticamente tanto el aliasing central como la cupula hemisferica PISA
    float vBase = uBaselineShiftNorm * uVNyquistCmS;
    float faseRaw = 3.14159265 * ((vRadial - vBase) / max(uVNyquistCmS, 1.0));
    float faseEnvuelta = atan(sin(faseRaw), cos(faseRaw)); // Envuelta exacta en [-pi, +pi]
    float barraNorm = faseEnvuelta / 3.14159265;           // [-1.0, +1.0]

    // 6) Paleta BART + Mezcla de Varianza (Mosaico Verde/Amarillo de Turbulencia)
    vec3 rgb = mapMindrayBART(barraNorm);
    if (uVarianceMapEnabled > 0.5 && varTurb > 0.08) {
        vec3 greenMosaic = vec3(0.12, 0.98, 0.36);
        rgb = mix(rgb, greenMosaic, clamp(varTurb * 0.85, 0.0, 0.82));
    }

    float alphaMask = smoothstep(wfThreshold, wfThreshold * 1.6, abs(vRadial));
    outColorDoppler = vec4(rgb, clamp(alphaMask * 0.90, 0.0, 0.92));
}
```

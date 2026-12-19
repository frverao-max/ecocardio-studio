# MANUAL MAESTRO DE MEDICIONES EN ECOCARDIOGRAFÍA TRANSTORÁCICA (ETT) POR VENTANA: CALIDAD DE ADQUISICIÓN, DOPPLER, CALIPERS, VALORES ASE/EACVI E INTERPRETACIÓN CLÍNICA

**Estándares de referencia:** Guías conjuntas ASE (American Society of Echocardiography) / EACVI (European Association of Cardiovascular Imaging) de cuantificación de cavidades, función diastólica, estenosis e insuficiencias valvulares, y ecocardiografía crítica hemodinámica (plataforma de referencia: Mindray TE7 / TE7 Max).

**Regla estricta de formato:** Todas las ecuaciones, índices, unidades y rangos están redactados en texto plano estándar sin código LaTeX ni caracteres especiales, directamente copiables a Word o Markdown.

---

======================================================================
BLOQUE 1: ESTÁNDARES GENERALES DE CALIDAD TÉCNICA EN ECOCARDIOGRAFÍA
======================================================================

## 1.1 Sincronización con ECG y Selección Exacta del Cuadro Temporal (Cine Loop)

Toda medición cuantitativa reproducible exige idealmente trazado de ECG simultáneo (derivación II) en la parte inferior del monitor y revisión cuadro a cuadro mediante el Cine Loop tras congelar (`Freeze`):

1. **Fin de Diástole (FD / End-Diastole):**
   - *Definición operativa ASE:* el **primer cuadro posterior al cierre completo de la válvula mitral**, o el cuadro inmediatamente previo al cierre en el cual el **diámetro o volumen del VI es máximo**.
   - *Referencia en ECG:* coincide en la mayoría de los pacientes con el **inicio o el pico de la onda R del complejo QRS** (sin embargo, en bloqueos de rama izquierda o preexcitación existe disincronía eléctrica-mecánica, por lo que **la mecánica valvular mitral y el volumen máximo prevalecen siempre sobre el QRS**).
   - *Qué se mide aquí:* DDVI, SIVd, PPd, VFD (Simpson), diámetros del VD (RVD1, RVD2), FAC diastólica, raíz aórtica en senos de Valsalva / unión sinotubular / aorta ascendente tubular, espesor de pared libre del VD.

2. **Mesosístole (Mid-Systole):**
   - *Definición operativa ASE:* el cuadro de **máxima apertura y separación paralela de las cúspides sigmoideas aórticas** (aproximadamente en el tercio medio entre el pico R y el final de la onda T).
   - *Qué se mide aquí:* **Diámetro del Tracto de Salida del VI (D_TSVI)**, anillo aórtico, anillo pulmonar y radio `r` de la hemiesfera PISA en insuficiencia mitral (coincidiendo con el pico de velocidad del Doppler Continuo).

3. **Fin de Sístole (FS / End-Systole):**
   - *Definición operativa ASE:* el **último cuadro inmediatamente previo a la apertura de la válvula mitral**, o el cuadro en el cual la **cavidad ventricular izquierda alcanza su menor área/volumen** (y, de forma recíproca, el cuadro donde **las aurículas AI y AD alcanzan su mayor volumen** justo antes de vaciarse).
   - *Referencia en ECG:* suele coincidir con el **final de la onda T** (aunque en insuficiencia mitral severa el menor volumen del VI puede ocurrir ligeramente después).
   - *Qué se mide aquí:* DSVI, VFS (Simpson), diámetro y volumen indexado de Aurícula Izquierda (LAVI), área/volumen de Aurícula Derecha, FAC sistólica del VD.

4. **Fase Respiratoria y Número de Ciclos a Promediar:**
   - *Fase respiratoria estándar:* adquirir al **final de la espiración tranquila** (cuando la presión pleural es estable y el pulmón no interpone cortina aérea). En estudios de taponamiento cardíaco, pericarditis constrictiva o variación respiratoria de VTI/VCI se graba obligatoriamente un bucle largo continuo que abarque **al menos 1 a 2 ciclos respiratorios completos** a barrido lento.
   - *Ritmo sinusal regular:* promediar **3 latidos consecutivos** (especialmente en VTI, flujo mitral y TDI).
   - *Fibrilación auricular (FA) o arritmias frecuentes:* promediar **5 a 10 latidos consecutivos** (mínimo 5 en UCI), o seleccionar un ciclo "índice" cuyo intervalo R-R actual y el intervalo R-R inmediatamente precedente sean aproximadamente equivalentes (~60-80 lpm equivalentes). Evitar medir inmediatamente después de una extrasístole ventricular (la pausa compensatoria produce potenciación post-extrasistólica que sobreestima falsamente la FEVI y el VTI).

---

## 1.2 Reglas Universales de Colocación de Calipers en 2D y Modo M

1. **"Borde Interno a Borde Interno" (`Inner-edge to inner-edge`, I-I):**
   - *Definición:* el cursor se apoya exactamente en la **interfase sangre-endocardio o sangre-íntima** a ambos lados de la luz (excluyendo el grosor de las dos paredes reflectantes).
   - *Estándar actual ASE/EACVI en 2D armónico:* obligatorio para **Diámetro del TSVI**, anillo aórtico, cavidades ventriculares 2D (DDVI, DSVI, RVD1, RVD2), trazado endocárdico de Simpson (VFD/VFS), volúmenes auriculares (AI/AD), planimetría mitral y Vena Cava Inferior.
   - *Por qué cambió desde el pasado:* la imagen armónica tisular moderna (THI) engrosa artificialmente los ecos de interfaz; medir borde interno a interno evita incluir el artefacto de reverberación de la pared anterior.

2. **"Borde Anterior a Borde Anterior" (`Leading-edge to leading-edge`, L-L):**
   - *Definición:* el cursor se apoya en el **borde más cercano al transductor (borde superior/anterior)** de la primera estructura y en el **borde más cercano al transductor** de la segunda estructura.
   - *Dónde sigue siendo el estándar ASE:* **Modo M clásico** (SIVd, DDVI, PPd) y **raíz aórtica en adultos (Senos de Valsalva, Unión Sinotubular y Aorta Ascendente Tubular proximal en fin de diástole)** para mantener consistencia con las tablas normativas históricas de Roman/Devereux y los puntos de corte quirúrgicos de aneurisma aórtico.

3. **Uso Obligatorio de Zoom de Alta Resolución (`Write Zoom / HD Zoom`) y Propagación Cuadrática del Error:**
   - **Nunca** debe usarse *Read Zoom* (ampliación digital post-congelado que solo agranda píxeles borrosos); se debe activar **Write Zoom / HD Zoom en vivo** antes de congelar para concentrar todas las líneas acústicas y la densidad de píxeles en la región crítica (ej. TSVI en PLAX o anillo aórtico).
   - **Demostración matemática de por qué 1 mm arruina el Gasto Cardíaco:**
     `Area_TSVI = 0.7854 x (D_TSVI al cuadrado)`
     - Si el diámetro real es `2.0 cm`: `Area_TSVI = 0.7854 x 4.00 = 3.14 cm2`.
     - Si por falta de Zoom o mala colocación mides `1.9 cm` (solo 1 mm menos): `Area_TSVI = 0.7854 x 3.61 = 2.84 cm2` (**error de -9.7%**).
     - Si mides `2.1 cm` (solo 1 mm más): `Area_TSVI = 0.7854 x 4.41 = 3.46 cm2` (**error de +10.3%**).
     - En un TSVI más pequeño (`1.8 cm`), un error de `1 mm` produce un error de **`~11.4%` a `12.5%`**, que al combinarse con un leve error angular en VTI genera fácilmente **15% a 20% de error en el Gasto Cardíaco** (suficiente para confundir respuesta a fluidos).

---

## 1.3 Reglas Universales de Calidad en Doppler (Color, PW, CW y TDI)

1. **Alineación Coaxial y Regla de Oro del Ángulo en Cardiología:**
   - La velocidad medida obedece `V_medida = V_real x cos(angulo)`.
   - Con ángulo <= 15 grados, `cos(15) = 0.966` (error < 3.4%, aceptable). Con ángulo = 20 grados, `cos(20) = 0.940` (error 6%, límite máximo tolerable). Con ángulo = 30 grados, `cos(30) = 0.866` (error -13.4% en velocidad y **-25% en gradiente de Bernoulli** porque la velocidad se eleva al cuadrado!).
   - **Por qué en ecocardiografía generalmente NO se usa corrección electrónica de ángulo (Angle Correct 45-60 grados) como en vascular periférico:** a diferencia de una arteria carótida recta y tubular donde el flujo es paralelo a la pared, los chorros intracardíacos (estenosis aórtica, insuficiencia tricuspídea, IM excéntrica) son tridimensionales y su trayectoria real fuera del plano 2D es desconocida. Aplicar corrección electrónica sobre un jet cuyo ángulo real no es el dibujado **amplifica drásticamente el error hacia arriba** (ej. dividir por `cos(60) = 0.5` duplica falsamente la velocidad y cuadruplica el gradiente!). La norma ASE exige **alinear físicamente el haz lo más cerca posible de 0 grados** probando múltiples ventanas (A5C, A3C, paraesternal derecha, supraesternal).

2. **Velocidad de Barrido (`Sweep Speed`):**
   - **50 a 100 mm/s (ideal 100 mm/s):** obligatorio para trazar **VTI**, medir tiempos sistólicos (PEP, LVET, AcT), tiempos diastólicos (**DT**, **TRIV**), **PHT** de insuficiencia aórtica o estenosis mitral y **TAPSE**. Estira horizontalmente la curva reduciendo el error de pendiente y área.
   - **25 mm/s (barrido lento):** obligatorio para evaluar **variación respiratoria** (taponamiento cardíaco en PW mitral/tricuspídeo, `Delta VTI` / `Delta Vpeak` en ventilación mecánica, y variación de VCI) porque permite visualizar **2 a 3 ciclos respiratorios enteros** en una sola pantalla.

3. **Ajuste Fino del Espectro (Ganancia, Filtro de Pared, Línea de Base, Escala y Gate):**
   - **Ganancia espectral:** subir solo hasta ver un contorno denso brillante uniforme y luego bajar suavemente para eliminar la "nieve" de fondo y las espículas difusas periféricas ("barba" o **spectral blooming**). El exceso de ganancia ensancha artificialmente la envolvente y sobreestima Vmax y VTI en 10-20%.
   - **Filtro de Pared (`Wall Filter`):**
     - *PW mitral, venas pulmonares, suprahepáticas y TDI:* filtro **BAJO** (50 a 100 Hz; en TDI lo más bajo posible) para no amputar el inicio y el final exactos de la onda E, onda A o e'.
     - *CW valvular (estenosis aórtica, IT):* filtro **MEDIO-ALTO** (200 a 400 Hz) para limpiar el ruido de baja velocidad de las paredes miocárdicas y dejar limpia la envolvente de alta velocidad.
   - **Línea de Base (`Baseline`) y Escala (`Scale / PRF`):** ajustar para que el espectro ocupe **70% a 80% de la altura útil del eje vertical** sin aliasing (salvo en PISA donde se baja deliberadamente la línea de base del Doppler Color).
   - **Tamaño del Volumen de Muestra (`Gate / Sample Volume`):**
     - PW llenado mitral: **1 a 3 mm**.
     - PW TSVI (VTI): **3 a 5 mm** (ideal 3-4 mm).
     - PW venas pulmonares / suprahepáticas: **3 a 5 mm**.
     - PW-TDI anillo mitral / tricuspídeo: **5 a 10 mm** (para mantener el anillo dentro de la caja pese al desplazamiento longitudinal).
   - **Ventana espectral oscura ("Mentón de Feigenbaum" / *Chin and Beard* en TSVI):** en un espectro PW laminar bien colocado en el centro del TSVI, el centro bajo la curva es **negro/hueco** porque todos los eritrocitos viajan casi a la misma velocidad formando una banda delgada brillante en el borde (velocidad modal). Si el espectro está completamente "relleno" de gris desde la línea base hasta el pico, indica flujo turbulento, exceso de ganancia o que el Gate está tocando una pared/valva.

---

======================================================================
BLOQUE 2: ANÁLISIS EXHAUSTIVO DE LA VENTANA APICAL 5 CÁMARAS (A5C AL DETALLE)
======================================================================

La vista **Apical 5 Cámaras (A5C)** es la ventana hemodinámica más importante de la Medicina Intensiva moderna porque permite cuantificar en tiempo real el **Volumen Sistólico, el Gasto Cardíaco, la respuesta a fluidos y la severidad de la patología aórtica y subaórtica**.

## 2.1 Estructuras Anatómicas Exactas a Buscar e Identificar en Pantalla

Con convención cardiológica estándar (marcador a la derecha de la pantalla, ápex arriba):
1. **Ápex del VI:** en el vértice superior central del sector (debe verse delgado, en punta y prácticamente inmóvil en traslación longitudinal).
2. **Cavidad del VI:** a la derecha de la pantalla, delimitada medialmente por el **septum interventricular anterior y membranoso** y lateralmente por la **pared anterolateral del VI**.
3. **Valva Mitral Anterior y Continuidad Mitro-Aórtica:** la valva anterior mitral se continúa fibrosamente hacia arriba con la pared posterior del tracto de salida y la cúspide no coronariana/izquierda aórtica.
4. **Tracto de Salida del Ventrículo Izquierdo (TSVI / LVOT):** túnel cilíndrico-elíptico que emerge centralmente entre el septum basal y la valva mitral anterior, orientado verticalmente hacia abajo en el monitor.
5. **Anillo Aórtico y Válvula Aórtica (la "5ta cámara"):** aparecen en el centro entre el VI y la AD; se ven dos cúspides sigmoideas abriéndose hacia las paredes de la raíz aórtica en sístole y cerrándose en una línea central de coaptación en diástole.
6. **Raíz Aórtica Proximal (Senos de Valsalva):** descendiendo verticalmente en el eje medio hacia la base inferior del sector.
7. **Ventrículo Derecho (VD), Válvula Tricúspide y Aurícula Derecha (AD):** a la izquierda de la pantalla (la AD queda adyacente a la raíz aórtica).
8. **Aurícula Izquierda (AI) parcial:** visible en la zona inferior derecha (parcialmente cortada al angular hacia adelante para abrir la aorta).

## 2.2 Criterios de Ventana Adecuada, Maniobra Exacta y Troubleshooting Técnico

- **Maniobra exacta desde Apical 4 Cámaras (A4C):** partiendo de una A4C óptima sin escorzamiento (4to-5to EIC en línea axilar anterior/medioclavicular, marcador apuntando a las 3 horas hacia la camilla izquierda), **bajar la cola del transductor hacia el colchón** (inclinación/tilting anterior-superficial de **10 a 20 grados** apuntando el haz hacia el hombro derecho/esternón superior), combinando si es necesario una **leve rotación horaria de 5 a 15 grados** (hacia las 4 horas) hasta que la válvula aórtica y la raíz proximal se desplieguen en el centro.
- **Criterios estrictos de imagen 2D adecuada:**
  1. El eje mayor del TSVI y la aorta proximal corre **prácticamente vertical y paralelo a la línea central del sector** (ángulo con el haz < 15 a 20 grados).
  2. Visualización nítida del plano valvular aórtico y sus cúspides sin sombra costal atravesando el TSVI.
  3. Ausencia de corte tangencial oblicuo sobre el septum basal (especial cuidado en ancianos hipertensos con **septum sigmoideo basal prominente**, donde un corte oblicuo crea falsa aceleración o hace que el Gate toque tejido septal).
- **Qué se puede mejorar / Troubleshooting técnico en A5C:**
  - *Problema 1 — Eje del TSVI sale muy inclinado/oblicuo (> 25 grados respecto al haz):* deslizar la sonda **medio a un espacio intercostal más lateral o más inferior** hacia el verdadero ápex anatómico y aplicar **rocking medial** (inclinar el marcador ligeramente hacia la derecha) para enderezar la aorta verticalmente. Si la aorta sigue muy angulada, cambiar a **Apical 3 Cámaras (A3C / APLAX)**, que con frecuencia ofrece mejor alineación coaxial.
  - *Problema 2 — Reverberaciones blancas en el ápex (campo cercano) oscureciendo el sector superior:* bajar las **2 primeras bandas superiores de TGC** y colocar el foco a la profundidad de la válvula aórtica (8 a 11 cm).
  - *Problema 3 — Frame rate (FPS) bajo al activar Doppler Color:* estrechar el ancho del sector 2D y hacer la **caja de Doppler Color lo más estrecha posible** cubriendo estrictamente VI distal -> TSVI -> raíz aórtica.
  - *Problema 4 — Pulmón/língula tapa la imagen en inspiración:* pedir espiración sostenida (si el paciente colabora), rotar al paciente en decúbito lateral izquierdo 30-45 grados, o en ventilación mecánica adquirir durante la pausa teleespiratoria.

## 2.3 Estrategia Doppler Paso a Paso en A5C (Color -> PW -> CW)

### Paso 1 — Doppler Color (CDI) en A5C
- *Ajustes:* caja ROI estrecha desde VI medio hasta aorta proximal; escala Nyquist **50 a 65 cm/s**; ganancia de color justo por debajo del punto de ruido tisular.
- *Qué buscar:*
  1. **Flujo sistólico normal en TSVI:** columna **azul laminar homogénea** alejándose del transductor (hacia abajo en la pantalla).
  2. **Aliasing pre-valvular dentro del TSVI (mosaico antes de la válvula):** alerta de **obstrucción dinámica del TSVI / SAM** (miocardiopatía hipertrófica, hipovolemia severa hiperdinámica con catecolaminas o post-infarto anterior con hipercontractilidad basal).
  3. **Jet diastólico rojo/mosaico entrando hacia el ápex del VI:** **Insuficiencia Aórtica (IAo)**; sirve de guía exacta para alinear el Doppler Continuo.

### Paso 2 — Doppler Pulsado (PW) en el TSVI (La Medición Reina en UCI)
- *Tamaño del Gate (SV):* **3 a 5 mm** (ideal 3-4 mm).
- *Velocidad de barrido:* **100 mm/s** para medir VTI (o **25 mm/s** para variación respiratoria `Delta VTI`).
- *Ubicación anatómica exacta:* en el centro del flujo laminar del TSVI, **5 mm (0.5 a 1.0 cm) proximal al plano de inserción de las valvas aórticas**, buscando reproducir exactamente el mismo nivel anatómico donde se midió `D_TSVI` en PLAX.
- *Técnica fina de "caminar el volumen de muestra" (`Walking the Sample Volume`):*
  1. Colocar el Gate en la válvula aórtica (donde se verá aliasing, aceleración y ambos clics valvulares muy intensos).
  2. **Retroceder el Gate milímetro a milímetro hacia el ápex del VI** (2 a 5 mm) hasta lograr las **4 firmas visuales de calidad perfecta**:
     - **Envolvente triangular limpia y afilada** sin aliasing (negativa, por debajo de la línea base).
     - **Ventana espectral oscura/hueca en el centro** (flujo laminar: banda blanca delgada en el contorno).
     - **Presencia nítida del clic vertical de cierre aórtico** al final de la sístole.
     - **Ausencia de clic intenso de apertura aórtica** al inicio.
  - *Diagnóstico de mal posicionamiento del Gate:*
    - Si ves **clic fuerte de apertura + clic de cierre** y pico alto sin ventana oscura -> el Gate está **demasiado cerca de la válvula** (zona de aceleración de flujo -> **sobreestima el VTI**).
    - Si **desaparece el clic de cierre** y el espectro es muy pequeño/redondeado -> el Gate quedó **demasiado adentro del VI** -> **subestima el VTI**.

### Paso 3 — Doppler Continuo (CW) Transaórtico en A5C
- *Cuándo es obligatorio:* siempre que exista velocidad elevada (> 1.5 m/s) o aliasing en PW, sospecha de **Estenosis Aórtica**, sospecha de **obstrucción dinámica subaórtica**, cuantificación de **Insuficiencia Aórtica (PHT)** o cálculo del **Índice Adimensional (DVI)** y **Ecuación de Continuidad (AVA)**.
- *Diferenciación morfológica crítica en el espectro CW:*
  - **Estenosis Aórtica valvular fija:** curva **simétrica redondeada/parabólica** con pico en mesosístole.
  - **Obstrucción dinámica del TSVI (SAM / MCH / hipovolemia hiperdinámica):** curva asimétrica cóncava hacia arriba con pico tardío telesistólico en forma de **"daga o sable" (*late-peaking dagger-shaped*)**.

## 2.4 Cómo Medir en A5C, Valores Normales e Interpretación Clínica Completa

### A. Trazado del Espectro PW del TSVI
- **Regla de trazado:** trazar el **borde externo denso brillante** de la envolvente (velocidad modal), **excluyendo los "pelos" o halo tenue gris periférico** causado por exceso de ganancia.
- **Parámetros, fórmulas en texto plano y rangos:**
  1. **VTI del TSVI (`VTI_TSVI`, en cm):**
     - *Normal:* **18 a 22 cm** (rango operativo amplio 17 a 23 cm).
     - *Bajo (`< 16 a 18 cm`; crítico `< 12-14 cm`):* bajo volumen sistólico (hipovolemia, falla sistólica VI, taponamiento, TEP masivo, estenosis mitral/aórtica severa o taquicardia extrema con llenado corto).
     - *Alto (`> 22 a 24 cm`):* estado hiperdinámico (sepsis precoz, anemia, tirotoxicosis, fístula AV) o **Insuficiencia Aórtica moderada-severa** (el volumen regurgitante vuelve a salir por el TSVI inflando el VTI anterógrado).
  2. **Velocidad Pico del TSVI (`Vmax_TSVI`, en m/s):**
     - *Normal:* **0.8 a 1.2 m/s**.
     - *Alerta (`> 1.5 m/s`):* indica hiperflujo o aceleración subvalvular; obliga a emplear la **ecuación de Bernoulli expandida** (`Gradiente = 4 x ((V2 al cuadrado) - (V1 al cuadrado))`) al evaluar la válvula aórtica.
  3. **Volumen Sistólico (`VS`) e Índice de Volumen Sistólico (`IVS`):**
     - `Area_TSVI (cm2) = 0.7854 x (D_TSVI_cm al cuadrado)` (medido en PLAX).
     - `VS (mL) = Area_TSVI x VTI_TSVI` -> *Normal:* **60 a 100 mL/latido**.
     - `IVS (mL/m2) = VS / ASC` -> *Normal:* **33 a 47 mL/m2** (bajo flujo en estenosis aórtica si **IVS < 35 mL/m2**).
  4. **Gasto Cardíaco (`GC`) e Índice Cardíaco (`IC`):**
     - `GC (L/min) = (VS x FC) / 1000` -> *Normal:* **4.0 a 8.0 L/min**.
     - `IC (L/min/m2) = GC / ASC` -> *Normal:* **2.5 a 4.0 L/min/m2** (**< 2.2 L/min/m2** define bajo gasto / perfil de shock cardiogénico).
  5. **Pruebas Dinámicas de Respuesta a Fluidos (`Delta VTI`, `Delta Vpeak` y `PLR`):**
     - *Elevación Pasiva de Piernas (PLR) o mini-carga de 100 mL:* mantener el Gate fijo en TSVI (como `D_TSVI` no cambia en 60 segundos, basta comparar `VTI_post` vs `VTI_pre`):
       `Cambio_VTI (%) = ((VTI_post - VTI_pre) / VTI_pre) x 100`
       - **Umbral positivo de respuesta a volumen:** aumento de **>= 10% a 12%** (clásico >= 12-15% en PLR; >= 10% en mini-fluid challenge de 100 mL).
     - *Variación Respiratoria (`Delta VTI` o `Delta Vpeak`, barrido 25 mm/s):*
       `Delta_Vpeak (%) = ((Vmax_insp - Vmin_esp) / ((Vmax_insp + Vmin_esp) / 2)) x 100`
       - **Umbral positivo:** **> 12% a 13%** (válido **SOLO** si el paciente está en ventilación mecánica controlada sin esfuerzo espontáneo, ritmo sinusal, `Vt >= 8 mL/kg`, sin falla severa del VD y tórax cerrado).
  6. **Tiempos Sistólicos y Diastólicos en A5C (con ECG a 100 mm/s):**
     - **PEP (Periodo Pre-Eyectivo):** desde el inicio del QRS hasta el inicio del flujo TSVI (normal ~80-110 ms; prolongado en disfunción sistólica VI o BRI).
     - **LVET (Tiempo de Eyección del VI):** desde el inicio hasta el fin del flujo TSVI (normal ~280-320 ms; acortado en bajo volumen sistólico; prolongado en estenosis aórtica severa). Relación `PEP / LVET` normal ~0.30-0.35 (> 0.45 sugiere disfunción sistólica).
     - **TRIV (Tiempo de Relajación Isovolumétrica):** colocando el Gate PW (4-5 mm) en una posición intermedia entre el TSVI y el extremo de la valva mitral anterior para capturar **simultáneamente el clic de cierre aórtico y el inicio de la onda E mitral**:
       - *Normal:* **70 a 90 ms**.
       - *Prolongado (`> 100 ms`):* alteración de la relajación ventricular (disfunción diastólica Grado I con presiones de AI normales).
       - *Acortado (`< 60 ms`):* **presiones elevadas de Aurícula Izquierda** (la válvula mitral se abre precozmente empujada por una AI a alta presión -> patrón restrictivo).

### B. Mediciones en CW sobre Válvula Aórtica en A5C
*(Siempre comparar A5C contra A3C, paraesternal derecha y supraesternal, quedándose con la **mayor velocidad obtenida**).*
1. **Velocidad Pico Aórtica (`Vmax_Ao`) y Gradientes:**
   - `Gradiente_Pico (mmHg) = 4 x (Vmax_Ao al cuadrado)` (usar `4 x (Vmax_Ao^2 - Vmax_TSVI^2)` si `Vmax_TSVI > 1.5 m/s`).
   - `Gradiente_Medio (mmHg)`: promedio automático de todos los gradientes instantáneos a lo largo del contorno CW trazado.
   - *Clasificación ASE/EACVI de Estenosis Aórtica (con flujo normal):*
     - Normal: `Vmax < 1.7-2.0 m/s`.
     - Esclerosis aórtica: `2.0 a 2.5 m/s`.
     - **Leve:** `Vmax 2.6 a 2.9 m/s` | `G_medio < 20 mmHg` | `AVA > 1.5 cm2`.
     - **Moderada:** `Vmax 3.0 a 3.9 m/s` | `G_medio 20 a 39 mmHg` | `AVA 1.0 a 1.5 cm2`.
     - **Severa:** `Vmax >= 4.0 m/s` | `G_medio >= 40 mmHg` | `AVA < 1.0 cm2` (`AVA indexada < 0.6 cm2/m2`).
2. **Índice Adimensional de Velocidades (`DVI`):**
   - `DVI = VTI_TSVI / VTI_Ao` (o `Vmax_TSVI / Vmax_Ao`).
   - *Normal:* **> 0.50**. *Estenosis Aórtica Severa:* **< 0.25**. Es imprescindible cuando el TSVI está calcificado o mal visualizado porque elimina `D_TSVI` de la fórmula.
3. **Área Valvular Aórtica por Ecuación de Continuidad (`AVA`):**
   - `AVA (cm2) = (Area_TSVI x VTI_TSVI) / VTI_Ao`
   - *Normal:* **3.0 a 4.0 cm2**. *Severa:* **< 1.0 cm2** (`< 0.6 cm2/m2`).
   - *Estenosis Aórtica de Bajo Flujo y Bajo Gradiente:* cuando `AVA < 1.0 cm2`, `IVS < 35 mL/m2` y `G_medio < 40 mmHg` (clásica con `FEVI < 50%` -> requiere eco-dobutamina para distinguir EAo severa verdadera de pseudoestenosis; paradójica con `FEVI >= 50%` en VI pequeño hipertrófico -> confirmar con Score de Calcio valvular por TC).
4. **Insuficiencia Aórtica en CW (Tiempo de Hemipresión `PHT` y Densidad):**
   - El jet diastólico es positivo (por encima de la línea base). Se mide la pendiente de caída desde el pico protodiastólico hasta el final de la diástole:
   - **PHT > 500 ms:** IAo leve.
   - **PHT 200 a 500 ms:** IAo moderada.
   - **PHT < 200 ms** (caída empinada + señal igual de densa que el flujo anterógrado): **IAo severa** (rápida igualación de presiones aorta-VI; ojo: la disfunción diastólica severa del VI también acorta el PHT por subida rápida de la PTDVI).

---

======================================================================
BLOQUE 3: PARAESTERNAL EJE LARGO (PLAX) Y VARIANTES DE TRACTO VD
======================================================================

## 3.1 Paraesternal Eje Largo (PLAX) Estándar

### A. Estructuras Anatómicas y Criterios de Imagen Óptima
- *Posición de sonda:* 3er o 4to EIC paraesternal izquierdo, marcador apuntando hacia el **hombro derecho (10 a 11 horas)**.
- *Estructuras (de arriba/anterior hacia abajo/posterior):* pared libre y tracto de salida del VD (TSVD proximal), septum interventricular anteroseptal, cavidad del VI y pared inferolateral (posterior), válvula aórtica + raíz aórtica + aorta ascendente proximal a la derecha, válvula mitral (valvas anterior y posterior + aparato subvalvular), Aurícula Izquierda, **Seno Coronario** en el surco auriculoventricular posterior y **Aorta Torácica Descendente** en corte circular detrás de la AI.
- *Criterios de alineación perfecta:*
  1. **El septum interventricular y la raíz aórtica deben verse horizontales (perpendiculares al haz a ~90 grados)**.
  2. **NO debe verse el ápex verdadero del VI** a la izquierda (si aparece el ápex, la sonda está demasiado baja -> subir un espacio intercostal).
  3. Las cúspides aórticas (coronariana derecha arriba, no coronariana abajo) se abren simétricamente en caja y la válvula mitral aparece centrada sin cortar músculos papilares oblicuamente.
- *Qué se puede mejorar / Troubleshooting:* si el septum sale inclinado hacia arriba/abajo, subir o bajar un EIC (casi siempre subir 1 EIC si el corazón está verticalizado); para evitar sombra pulmonar rotar al paciente en decúbito lateral izquierdo; activar **HD Zoom** antes de congelar para medir TSVI y raíz aórtica.

### B. Mediciones Exactas en PLAX, Calipers y Valores Normales ASE por Sexo

1. **Diámetro del Tracto de Salida del VI (`D_TSVI`):**
   - *Técnica:* **Zoom 2D (HD Zoom)**, cuadro de **mesosístole** (máxima apertura de cúspides aórticas), **borde interno a borde interno (`inner-edge to inner-edge`)**, perpendicular al eje mayor de la aorta, ubicado en la inserción de las valvas aórticas o **3 a 10 mm debajo del anillo** (manteniendo coherencia estricta con el nivel del Gate PW en A5C).
   - *Rango normal típico:* **1.8 a 2.3 cm** (promedio ~2.0 cm en mujeres, ~2.1-2.2 cm en hombres).
   - *Bandera roja de control de calidad:* si obtienes `< 1.7 cm` o `> 2.5 cm` en un adulto de talla normal, sospecha corte oblicuo, mala alineación o calcificación del anillo y repite el Zoom antes de calcular el Gasto Cardíaco.

2. **Dimensiones Lineales del VI, Masa y Espesor Relativo de Pared (`RWT`):**
   - *Modalidad preferida ASE:* **2D guiado perpendicular al eje largo del VI** justo en el nivel de las puntas de las valvas mitrales (por qué: el Modo M clásico sin ángulo corta oblicuamente si el septum no está a 90 grados exactos, **sobreestimando el DDVI y el grosor septal en 15-25%**; si se usa Modo M en un corazón oblicuo, activar **Modo M Anatómico / Free Xros M**).
   - *Caliper:* `inner-edge to inner-edge` en 2D (`leading-edge` en Modo M histórico), en **Fin de Diástole** (SIVd, DDVI, PPd) y **Fin de Sístole** (DSVI).
   - *Valores normales ASE por sexo:*
     - **SIVd (Septum) y PPd (Pared Posterior):** Hombres **6 a 10 mm** | Mujeres **6 a 9 mm**.
     - **DDVI (Diámetro Telediastólico VI):** Hombres **42 a 58 mm** (indexado 22-30 mm/m2) | Mujeres **38 a 52 mm** (indexado 23-31 mm/m2).
     - **DSVI (Diámetro Telesistólico VI):** Hombres **25 a 40 mm** | Mujeres **22 a 35 mm**.
   - **Fórmulas ASE en texto plano:**
     - `Masa_VI (g) = 0.8 x (1.04 x (((DDVI + SIVd + PPd) al cubo) - (DDVI al cubo))) + 0.6` (con medidas en cm).
     - `Indice_Masa_VI (g/m2) = Masa_VI / ASC` -> Normal: Hombres **49 a 115 g/m2** | Mujeres **43 a 95 g/m2**.
     - `RWT = (2 x PPd) / DDVI` -> Punto de corte **0.42**:
       - Masa normal + `RWT <= 0.42`: geometría normal.
       - Masa normal + `RWT > 0.42`: remodelado concéntrico.
       - Masa alta + `RWT > 0.42`: **hipertrofia concéntrica** (HTA, estenosis aórtica).
       - Masa alta + `RWT <= 0.42`: **hipertrofia excéntrica** (sobrecarga de volumen, miocardiopatía dilatada).
   - **EPSS (Separación Septal del Punto E Mitral) en Modo M:** distancia mínima entre la punta de la valva anterior mitral (pico E) y el septum en diástole temprana -> Normal **< 7 mm** (`> 10 mm` sugiere fuertemente FEVI reducida; falso positivo en estenosis mitral o insuficiencia aórtica cuyo jet empuja la valva anterior hacia atrás).

3. **Raíz Aórtica y Aorta Ascendente Proximal (Zoom 2D):**
   - *Anillo aórtico:* mesosístole, `inner-edge to inner-edge` (normal ~1.9-2.5 cm).
   - *Senos de Valsalva, Unión Sinotubular (UST) y Aorta Ascendente Tubular proximal:* **Fin de Diástole**, **`leading-edge to leading-edge`** perpendicular al eje vascular:
     - Senos de Valsalva: Hombres **31 a 37 mm** (<= 40 mm; indexado <= 21 mm/m2) | Mujeres **27 a 33 mm** (<= 36 mm).
     - Unión Sinotubular: Hombres **26 a 32 mm** | Mujeres **23 a 29 mm**.
     - Aorta Ascendente Tubular proximal: Hombres **26 a 34 mm** | Mujeres **23 a 31 mm** (`>= 40 mm` dilatación; `>= 50-55 mm` rango quirúrgico según etiología).

4. **Aurícula Izquierda (diámetro AP), TSVD Proximal, Seno Coronario y Derrame Pericárdico vs. Pleural:**
   - *Diámetro AP de AI (Fin de Sístole, `inner-to-inner`):* Hombres **30 a 40 mm** | Mujeres **27 a 38 mm**. *(Limitación: la AI se dilata asimétricamente en sentido superoinferior/mediolateral por quedar comprimida entre columna y aorta; por ello el estándar ASE actual es el **Volumen Indexado Biplano LAVI en A4C/A2C**).*
   - *TSVD proximal (Fin de Diástole):* normal **20 a 30 mm** (`> 30 mm` dilatado).
   - *Seno Coronario (surco AV posterior):* normal **< 10 mm** (`> 10-12 mm` obliga a descartar **Vena Cava Superior Izquierda Persistente** con prueba de burbujas en brazo izquierdo, o hipertensión pulmonar / PAD muy elevada).
   - *Diferenciación obligatoria de Derrame Pericárdico vs. Derrame Pleural Izquierdo usando la Aorta Descendente:*
     - **Derrame Pericárdico:** el espacio anecoico discurre **ANTERIOR a la aorta descendente** (entre la pared posterior del VI/AI y la aorta). Cuantificación telediastólica: trivial (solo sistólico), leve `< 10 mm`, moderado `10 a 20 mm`, severo `> 20 mm`.
     - **Derrame Pleural Izquierdo:** el espacio anecoico se ubica **POSTERIOR y lateral a la aorta descendente**.

5. **Doppler Color en PLAX:**
   - Escala Nyquist 50-65 cm/s sobre válvulas aórtica, mitral y septum.
   - **Insuficiencia Aórtica (IAo):** medir en Zoom en diástole temprana la **relación ancho del jet / ancho del TSVI** (< 25% leve, >= 65% severa) y la **Vena Contracta (VC)** en el cuello más estrecho del jet justo debajo de las valvas (**< 3 mm leve, 3-6 mm moderada, > 6 mm severa**).
   - **Insuficiencia Mitral (IM):** identificar dirección de jets excéntricos pegados a la pared auricular (**efecto Coanda**, que subestima visualmente el área del jet en Color) y medir **Vena Contracta** en PLAX (`< 3 mm` leve, `>= 7 mm` severa).
   - **CIV perimembranosa o muscular:** flujo mosaico de alta velocidad cruzando el septum de izquierda a derecha.

---

## 3.2 Variantes de Tracto de Entrada y Salida del VD desde PLAX

1. **Tracto de Entrada del VD (`RV Inflow`):**
   - *Maniobra desde PLAX:* inclinar la cola del transductor hacia el hombro izquierdo (tilting medial/inferior apuntando el haz hacia la cadera derecha del paciente) hasta que desaparece el VI y se despliegan **AD, válvula tricúspide (valvas anterior y posterior), VD y desembocadura del seno coronario / VCI**.
   - *Utilidad Doppler clave:* es una ventana fundamental para alinear **Doppler Color y CW sobre jets excéntricos de Insuficiencia Tricuspídea** dirigidos anteriormente que quedarían mal alineados en A4C, evitando subestimar la PSAP.
2. **Tracto de Salida del VD (`RV Outflow`):**
   - *Maniobra desde PLAX:* inclinar la cola del transductor hacia la cadera derecha (tilting superior/lateral apuntando hacia el hombro izquierdo) para desplegar **TSVD, válvula pulmonar y tronco de la arteria pulmonar**.
   - *Utilidad Doppler clave:* alineación coaxial para **Doppler Color de Insuficiencia Pulmonar** y **PW/CW transpulmonar** (especialmente útil si el eje corto PSAX tiene ventana difícil).


---

======================================================================
BLOQUE 4: PARAESTERNAL EJE CORTO (PSAX) EN SUS 4 NIVELES
======================================================================

**Regla universal de optimización en PSAX:** desde PLAX se rota el transductor **90 grados en sentido horario** (marcador hacia el **hombro izquierdo, 1 a 2 horas**). El criterio estricto de calidad es que el **Ventrículo Izquierdo (o la válvula aórtica) aparezca perfectamente CIRCULAR ("en dona")**; si se ve ovalado o en huevo, estás cortando oblicuamente -> corregir inclinando (tilting) o rotando ligeramente 5 a 15 grados hasta restaurar la simetría circular antes de medir cualquier parámetro.

## 4.1 Nivel 1 — Grandes Vasos / Válvula Aórtica (Base Cardíaca)

- **Estructuras exactas:** válvula aórtica central ("signo de Mercedes-Benz" en diástole: cúspide coronariana derecha arriba, no coronariana abajo-izquierda, coronariana izquierda abajo-derecha); rodeándola en arco de izquierda a derecha: **AD -> válvula tricúspide -> TSVD -> válvula pulmonar -> tronco de la arteria pulmonar** bifurcándose en ramas derecha e izquierda; detrás de la aorta: **AI y septum interauricular**.
- **Troubleshooting técnico:** si no ves las 3 cúspides abriéndose en triángulo equilátero (sino en boca de pez ovalada), sospecha **válvula aórtica bicúspide** (confirmar siempre en **sístole**, porque un rafe fibroso puede simular 3 cúspides en diástole!). Si el tronco pulmonar se corta corto, rotar 10 grados antihorario e inclinar levemente hacia el hombro izquierdo.
- **Mediciones 2D y Doppler:**
  1. **TSVD distal y Arteria Pulmonar (Fin de Diástole, `inner-to-inner`):**
     - TSVD distal (justo proximal a la válvula pulmonar): normal **17 a 27 mm** (`> 27 mm` dilatado).
     - Tronco de la Arteria Pulmonar (AP): normal **15 a 21 mm** (`> 25 mm` sugiere hipertensión pulmonar).
  2. **PW en TSVD justo proximal a la válvula pulmonar (Gate 3-4 mm, barrido 100 mm/s):**
     - **VTI Pulmonar (`VTI_TSVD`):** normal **14 a 18 cm**. Permite calcular gasto derecho y relación de shunts **`Qp / Qs = (Area_TSVD x VTI_TSVD) / (Area_TSVI x VTI_TSVI)`** (`> 1.5` indica shunt izquierda-derecha hemodinámicamente significativo en CIA/CIV).
     - **Tiempo de Aceleración Pulmonar (`AcT`):** intervalo desde el inicio del flujo eyectivo pulmonar hasta su pico máximo:
       - Normal: **> 130 ms**.
       - Zona limítrofe: **105 a 130 ms**.
       - **Hipertensión Pulmonar probable:** **< 100 a 105 ms** (severa `< 60-80 ms`).
       - **Signo de la muesca mesosistólica ("Flying W" / *Mid-systolic notching*):** desaceleración brusca a mitad de sístole seguida de un segundo pico -> indica **resistencia vascular pulmonar (RVP) muy elevada** (TEP agudo, HTP precapilar severa), causada por el retorno precoz de la onda refleja pulmonar.
  3. **CW en Insuficiencia Pulmonar (IP):**
     - Permite estimar presiones pulmonares directamente cuando no hay señal de IT:
       - `PMAP (Presión Media AP) = (4 x (V_pico_protodiastolica_IP al cuadrado)) + PAD`
       - `PDAP (Presión Diastólica AP) = (4 x (V_telediastolica_IP al cuadrado)) + PAD` (normal < 10-12 mmHg).
  4. **Doppler Color y CW Tricuspídeo:** ventana alternativa excelente para capturar el pico máximo de IT si en A4C el jet es excéntrico.

## 4.2 Nivel 2 — Válvula Mitral ("Boca de Pez")

- **Maniobra:** desde Grandes Vasos inclinar suavemente el haz hacia el ápex (caudal-izquierdo).
- **Estructuras:** valva anterior mitral (más larga, arriba) y valva posterior mitral (abajo) abriéndose como "boca de pez" en diástole dentro del VI circular, con el VD en media luna a la izquierda.
- **Medición reina — Planimetría Directa 2D del Área Valvular Mitral (AVM):**
  - *Técnica estricta:* en **Estenosis Mitral**, activar **HD Zoom**, congelar y avanzar el Cine Loop cuadro a cuadro hasta el instante de **máxima apertura protodiastólica**.
  - *Regla anti-error crítica:* asegurarse de que el plano de corte pase exactamente por las **PUNTAS de las valvas (nivel comisural más estrecho)** y NO por la base en embudo (cortar demasiado hacia el anillo sobreestima falsamente el área mitral!). Reducir ganancia 2D para evitar que el engrosamiento calcificado cierre falsamente la luz, y trazar el **borde interno (`inner-edge`)** incluyendo las comisuras abiertas.
  - *Valores:* Normal **4.0 a 6.0 cm2** | Estenosis mitral leve `> 1.5 cm2` | **Severa <= 1.5 cm2** (muy severa `< 1.0 cm2`).

## 4.3 Nivel 3 — Músculos Papilares (El Nivel Clave de Motilidad y Signo de la D)

- **Maniobra:** inclinar un paso más hacia el ápex hasta ver simétricamente el músculo papilar **anterolateral** (a las 3-4 horas) y el **posteromedial** (a las 7-8 horas).
- **Evaluación segmentaria por territorio coronario (6 segmentos medios):**
  - Anterior y Anteroseptal -> **Arteria Descendente Anterior (DA)**.
  - Anterolateral e Inferolateral -> **Arteria Circunfleja (CX)**.
  - Inferior e Inferoseptal -> **Arteria Coronaria Derecha (CD)** (en dominancia derecha).
  - *Regla de oro visual:* evaluar **engrosamiento sistólico miocárdico real (> 30-50%)**, no solo movimiento hacia adentro (una pared acinética puede ser arrastrada pasivamente por segmentos sanos vecinos).
- **Índice de Excentricidad del VI (`EI` — Cuantificación del "Signo de la D"):**
  - *Caliper (`inner-to-inner`):* medir `D2` (diámetro del VI **paralelo** al septum interventricular) y `D1` (diámetro del VI **perpendicular** al septum, anteroseptal a inferolateral):
    `EI = D2 / D1`
  - *Interpretación clínica:*
    - **Normal:** `EI = 1.0` (círculo perfecto en sístole y diástole).
    - **`EI > 1.1` en Fin de Sístole** (aplanamiento septal sistólico): **Sobrecarga de PRESIÓN del VD** (TEP agudo, HTP severa, SDRA con PEEP excesiva).
    - **`EI > 1.1` en Fin de Diástole** (aplanamiento septal diastólico que se redondea en sístole): **Sobrecarga de VOLUMEN del VD** (CIA grande, insuficiencia tricuspídea o pulmonar severa).
    - **`EI > 1.1` en ambos (sístole y diástole):** sobrecarga mixta presión + volumen (cor pulmonale severo).

## 4.4 Nivel 4 — Apical

- **Maniobra:** inclinar aún más hacia el ápex hasta desaparecer los músculos papilares (4 segmentos apicales: anterior, septal, inferior y lateral).
- **Qué buscar y mejorar:** evaluar acinesia/discinesia apical (síndrome de Takotsubo, IAM anterior), obliteración sistólica hiperdinámica ("kissing walls" en hipovolemia severa) y **trombos murales apicales** (usar sonda de mayor frecuencia, bajar foco a 3-5 cm y reducir ganancia cercana para diferenciar un trombo verdadero de artefactos de reverberación o trabéculas falsas).

---

======================================================================
BLOQUE 5: APICAL 4 CÁMARAS (A4C), VD ENFOCADO, 2 CÁMARAS (A2C) Y 3 CÁMARAS (A3C)
======================================================================

## 5.1 Optimización Crítica Anti-Escorzamiento (*Foreshortening*)

El **escorzamiento apical** es el error más frecuente en ecocardiografía: ocurre cuando el transductor se coloca 1 o 2 espacios intercostales demasiado alto o demasiado medial, cortando el VI en diagonal por encima del ápex real.
- **Cómo detectarlo en pantalla:** el "ápex" aparece **redondeado y grueso** (en lugar de triangular y fino) y **se mueve vigorosamente hacia abajo** en sístole acercándose al anillo mitral; además la longitud longitudinal del VI sale artificialmente corta (`< 7 cm` en adulto) y **sobreestima falsamente la FEVI** mientras oculta acinesias o trombos apicales verdaderos.
- **Cómo corregirlo en vivo:** deslizar la sonda **un espacio intercostal más abajo (caudal) y más lateral** hacia la línea axilar anterior (buscando el punto de impulso máximo palpable) con el paciente en decúbito lateral izquierdo, hasta que el ápex sea fino, puntiagudo y permanezca quieto arriba en el vértice del sector.

## 5.2 Volúmenes y Fracción de Eyección Biplano de Simpson (A4C + A2C)

- **Maniobra entre planos:** desde A4C (marcador a las 3 horas), rotar **60 grados en sentido antihorario** (marcador a la 1 hora) para obtener **Apical 2 Cámaras (A2C: pared inferior a la izquierda, anterior a la derecha, AI abajo, sin VD ni aorta)**; rotar otros **60 grados antihorario** (marcador a las 11 horas) para **Apical 3 Cámaras (A3C / APLAX: pared inferolateral a la izquierda, anteroseptal y aorta a la derecha)**.
- **Reglas estrictas ASE para el método Biplano de Discos (Simpson Modificado):**
  1. Congelar en **Fin de Diástole** (VFD) y **Fin de Sístole** (VFS) tanto en A4C como en A2C.
  2. Trazar exactamente la interfase sangre-endocardio (`inner-edge`) **INCLUYENDO los músculos papilares y trabéculas DENTRO de la cavidad sanguínea** (no rodearlos por dentro como si fueran pared).
  3. Cerrar el trazo en una **línea recta exactamente en el plano de inserción del anillo mitral** (no bajar hasta el techo de la AI).
  4. **Control de calidad anti-escorzamiento:** la longitud del eje mayor `L` (ápex a punto medio mitral) medida en A4C y en A2C **NO debe diferir en más de 10% (ideal < 5-7 mm)**; si una vista es mucho más corta, está escorzada y debe readquirirse.
- **Ecuación y Valores Normales ASE por Sexo:**
  `FEVI (%) = ((VFD - VFS) / VFD) x 100`
  - **FEVI Normal:** Hombres **52% a 72%** (`>= 52%`) | Mujeres **54% a 74%** (`>= 54%`). Disfunción leve 41-51% (H) / 41-53% (M); moderada 30-40%; **severa < 30%**.
  - **VFD Indexado (`VFDi = VFD / ASC`):** Hombres **34 a 74 mL/m2** | Mujeres **29 a 61 mL/m2**.
  - **VFS Indexado (`VFSi = VFS / ASC`):** Hombres **11 a 31 mL/m2** | Mujeres **8 a 24 mL/m2**.

## 5.3 Volúmenes Auriculares (AI Biplano LAVI y AD en A4C)

- **Cuadro exacto:** **Fin de Sístole Ventricular** (cuadro inmediatamente previo a la apertura mitral/tricuspídea, cuando las aurículas son **máximas**).
- **Optimización crítica:** adquirir vistas **enfocadas en aurículas** (profundidad optimizada y ligera angulación posterior para evitar escorzar la AI, ya que el eje mayor auricular no coincide exactamente con el del VI!).
- **Trazado exacto:** borde interno endocárdico, **excluyendo la orejuela izquierda y la desembocadura de las venas pulmonares**, cerrando en línea recta en el plano del anillo mitral.
- **Valores Normales ASE:**
  - **LAVI (Volumen Indexado AI Biplano = Vol_AI / ASC):** **16 a 34 mL/m2** (igual en ambos sexos). **Anormal > 34 mL/m2** (severo > 48 mL/m2 -> marcador crónico clave de presiones de llenado elevadas).
  - **Área de AD (A4C en fin de sístole):** normal **<= 18 cm2** (Volumen indexado AD: Hombres <= 32 mL/m2 | Mujeres <= 27 mL/m2).

## 5.4 Evaluación Diastólica Completa del VI en A4C (PW Mitral + PW-TDI + Venas Pulmonares + CW IT)

### A. Doppler Pulsado (PW) del Llenado Mitral
- *Ubicación exacta:* **Gate de 1 a 3 mm** colocado exactamente **entre las PUNTAS (bordes libres) de las valvas mitrales abiertas en diástole** (guiado con Color).
- *Error técnico crítico:* si colocas el Gate arriba en el **anillo mitral** (en vez de las puntas), **subestimas la onda E** y alteras artificialmente la relación `E/A` (pudiendo fabricar una falsa relajación prolongada). El nivel del anillo solo se usa para medir la duración de la onda A mitral en comparación con la onda Ar pulmonar.
- *Ajustes:* barrido **100 mm/s**, filtro de pared **bajo**, ganancia moderada sin "pelos".
- *Parámetros y valores normales:*
  - **Onda E** (llenado rápido protodiastólico): normal **0.6 a 1.0 m/s**.
  - **Onda A** (contracción auricular telediastólica): normal **0.4 a 0.8 m/s**.
  - **Relación `E / A`:** normal en adulto joven/medio **0.8 a 2.0** (`<= 0.8` con E <= 50 cm/s sugiere relajación alterada / presiones normales; `>= 2.0` sugiere patrón restrictivo / PCP elevada en cardiopatía estructural).
  - **Tiempo de Desaceleración de E (`DT`):** desde el pico de E siguiendo la pendiente recta hasta cruzar la línea base -> Normal **160 a 220 ms** (`> 240 ms` en alteración de relajación; **`< 140-150 ms`** indica rigidez extrema / presiones de AI altas).
  - **Onda L mesodiastólica (> 20 cm/s entre E y A):** marcador específico de relajación muy enlentecida con presiones de llenado elevadas.

### B. Doppler Tisular Pulsado (`PW-TDI`) del Anillo Mitral
- *Ubicación exacta:* **Gate de 5 a 10 mm** sobre el miocardio basal en la **inserción septal** y luego en la **inserción lateral** del anillo mitral (asegurando alineación < 20 grados con el desplazamiento longitudinal).
- *Ajustes:* escala baja (**15 a 20 cm/s**), filtro de pared **mínimo**, ganancia espectral **baja** (el tejido produce señal muy intensa y el exceso de ganancia sobreestima `e'` en 2-3 cm/s), barrido 50-100 mm/s.
- *Parámetros y valores normales ASE:*
  - **Onda `s'` sistólica mitral:** normal >= 7-8 cm/s (evalúa función sistólica longitudinal del VI).
  - **`e'` septal (negativa):** normal **>= 7 cm/s** (`< 7 cm/s` anormal).
  - **`e'` lateral (negativa):** normal **>= 10 cm/s** (`< 10 cm/s` anormal).
  - **Relación `E / e'` promedio (`E / ((e'_septal + e'_lateral) / 2)`):**
    - **Normal:** **< 8**.
    - **Zona gris:** **8 a 14** (requiere integrar LAVI, Vmax IT y venas pulmonares).
    - **Presiones de llenado del VI elevadas (PCP > 15 mmHg):** **`E / e' promedio > 14`** (o `E/e' septal > 15`, `E/e' lateral > 13`). *(En pacientes con calcificación anular mitral severa, BRI o prótesis mitral, `E/e'` pierde fiabilidad).*

### C. PW en Vena Pulmonar Superior Derecha (A4C)
- *Técnica:* colocar Doppler Color (escala baja 30-40 cm/s) en el techo posterior de la AI junto al septum interauricular para ver un chorro rojo entrando; colocar **Gate de 3 a 5 mm** unos **1 a 2 cm dentro de la vena pulmonar**.
- *Interpretación:* normalmente predomina la onda sistólica sobre la diastólica (**`S > D`**). Cuando la presión de AI sube, el flujo sistólico se frena (**`S < D`**, relación `S/D < 1`, muy útil en **Fibrilación Auricular** o disfunción sistólica donde no hay onda A). Si la duración de la onda retrógrada pulmonar `Ar` supera la duración de la onda A mitral en **`> 30 ms` (`Ar - A > 30 ms`)**, indica PTDVI marcadamente elevada.

### D. Algoritmo Integrado ASE/EACVI de Disfunción Diastólica y Presiones de Llenado (PCP)
1. **Con FEVI normal (para diagnosticar disfunción diastólica):** evaluar 4 variables (`e' septal < 7` o `e' lateral < 10`; `E/e' promedio > 14`; `LAVI > 34 mL/m2`; `Vmax IT > 2.8 m/s`). Si `< 50%` positivas -> normal; `50%` -> indeterminada; `> 50%` (3 o 4) -> disfunción diastólica presente.
2. **Para estimar PCP / Grado en pacientes con FEVI reducida o cardiopatía estructural:**
   - Si `E/A <= 0.8` y `E <= 50 cm/s` -> **Grado I (PCP normal)**.
   - Si `E/A >= 2.0` -> **Grado III (PCP elevada, patrón restrictivo)**.
   - Si `E/A` entre `0.8 y 2.0` (o `<= 0.8` con `E > 50 cm/s`) -> aplicar los **3 criterios de desempate**: `E/e' promedio > 14`, `Vmax IT > 2.8 m/s`, `LAVI > 34 mL/m2`:
     - >= 2 positivos -> **Grado II (PCP elevada)**.
     - >= 2 negativos -> **Grado I (PCP normal)**.
3. **Adaptación en UCI ante Fibrilación Auricular o Taquicardia con Fusión E-A:** usar **`E/e' septal > 11`**, **`DT de E <= 160 ms`**, **`TRIV <= 65 ms`**, **`S/D pulmonar < 1`** y presencia de **Líneas B pulmonares** bilaterales.

## 5.5 Evaluación Integral del Ventrículo Derecho en A4C Enfocada en VD (`RV-Focused`)

- **Optimización obligatoria de la vista RV-Focused:** desde A4C estándar, **deslizar la sonda lateralmente 1-2 cm y rotar suavemente** para centrar el VD maximizando su diámetro basal real sin cortar el ápex ni abrir la aorta (en A4C estándar el VD suele quedar cortado tangencialmente subestimando su tamaño!).
- **Mediciones 2D, Modo M, TDI y CW (valores ASE):**
  1. **Diámetros del VD en Fin de Diástole (`inner-to-inner`):**
     - **RVD1 (Basal, tercio inferior máximo sobre el anillo tricuspídeo):** normal **<= 41 mm** (`> 41 mm` dilatado).
     - **RVD2 (Medio, a nivel de músculos papilares):** normal **<= 35 mm**.
     - **RVD3 (Longitudinal, anillo a ápex VD):** normal **<= 83 mm**.
     - **Relación basal `VD / VI` en Fin de Diástole:** normal **< 0.6**; `0.6 a 1.0` dilatación moderada; **`>= 1.0`** dilatación severa / **Cor Pulmonale Agudo**.
  2. **TAPSE (Excursión Sistólica del Plano del Anillo Tricuspídeo) en Modo M:**
     - *Técnica:* alinear el cursor Modo M desde el ápex directamente a través del **anillo tricuspídeo lateral** (ángulo < 20 grados con su trayectoria longitudinal), barrido 50-100 mm/s, medir la amplitud vertical pico a valle.
     - *Normal:* **>= 17 mm** (`< 17 mm` indica disfunción sistólica longitudinal del VD). *(Trampa: post-cirugía cardíaca con pericardiotomía el TAPSE baja aunque la función global del VD esté conservada; usar FAC).*
  3. **Onda `S'` del VD en PW-TDI (Anillo Tricuspídeo Lateral):**
     - *Normal:* **>= 9.5 cm/s** (`< 9.5 cm/s` disfunción sistólica longitudinal del VD).
  4. **FAC (Cambio de Área Fraccional del VD en vista RV-Focused):**
     - Trazar el área endocárdica del VD en Fin de Diástole (`Area_FD`) y Fin de Sístole (`Area_FS`) **excluyendo la banda moderadora y trabéculas gruesas de la pared** (incluyéndolas dentro de la cavidad):
       `FAC (%) = ((Area_FD - Area_FS) / Area_FD) x 100`
     - *Normal:* **>= 35%** (`< 35%` disfunción sistólica global del VD).
  5. **Signo de McConnell:** acinesia marcada de la pared libre media del VD con contractilidad conservada o hiperdinámica del ápex del VD (muy sugestivo de **TEP agudo**, aunque también puede verse en infarto del VD).
  6. **CW sobre Insuficiencia Tricuspídea y Cálculo de PSAP:**
     - Buscar la mayor velocidad de IT comparando **A4C, RV-Focused, PSAX Grandes Vasos y RV Inflow** (quedarse con el pico más alto con envolvente densa bien alineada).
     - `Gradiente_VD_AD (mmHg) = 4 x (Vmax_IT al cuadrado)`
     - `PSAP (mmHg) = Gradiente_VD_AD + PAD_estimada_por_VCI`
     - *Valores:* `Vmax_IT` normal **<= 2.8 m/s** (`PSAP <= 35-36 mmHg`). Probabilidad alta de HTP si `Vmax_IT > 3.4 m/s` (o `2.9-3.4 m/s` con otros signos de sobrecarga VD).
     - *Trampa crítica de la IT masiva/torrencial:* en una IT libre de orificio enorme, las presiones entre VD y AD se igualan casi al instante generando una curva CW **triangular con pico muy temprano y baja velocidad ("cut-off sign" o "dagger-shaped")**; aquí la ecuación simplificada de Bernoulli **subestima gravemente la PSAP real**.

## 5.6 Cuantificación Valvular Mitral/Tricuspídea (PISA, VC y PHT) y Rol de A3C

1. **Método PISA paso a paso en Insuficiencia Mitral (A4C / A2C / A3C):**
   - Activar **HD Zoom** sobre la cara ventricular de la válvula mitral (zona de convergencia proximal del jet).
   - **Desplazar la Línea de Base del Doppler Color en la dirección del flujo regurgitante** (hacia abajo en A4C) hasta fijar la velocidad de aliasing **`Va` entre 30 y 40 cm/s** para que aparezca una **hemiesfera azul/roja nítida** justo antes del orificio.
   - Congelar en **mesosístole** (en el mismo instante exacto que el pico máximo del CW de IM) y medir el **radio `r` (en cm)** desde el primer borde de aliasing hasta el orificio regurgitante (paralelo al haz).
   - Adquirir **CW de la IM** y medir `Vmax_IM` (en cm/s) y `VTI_IM` (en cm):
     - `Flujo_PISA (mL/s) = 6.283 x (r al cuadrado) x Va`
     - `EROA (cm2) = Flujo_PISA / Vmax_IM` -> **IM primaria severa >= 0.40 cm2** (en IM secundaria/funcional >= 0.40 cm2 por guías ASE modernas; algunos criterios consideran alto riesgo >= 0.30 cm2 en orificios elípticos).
     - `Volumen_Regurgitante (mL) = EROA x VTI_IM` -> **IM severa >= 60 mL**.
   - **Vena Contracta (VC) en IM:** `< 3 mm` leve | `3 a 6.9 mm` moderada | **`>= 7 mm` severa**.
2. **Estenosis Mitral en CW (A4C):**
   - `Gradiente_Medio_Mitral`: leve `< 5 mmHg`, moderada `5-10 mmHg`, **severa > 10 mmHg** (dependiente de frecuencia cardíaca!).
   - `AVA_Mitral_PHT (cm2) = 220 / PHT_ms` (severa si `PHT >= 150 ms` -> `<= 1.5 cm2`; ojo: pierde precisión si coexiste insuficiencia aórtica severa o post-valvuloplastia inmediata).
3. **Valor estratégico de Apical 3 Cámaras (A3C / APLAX):**
   - Actúa como **segunda ventana de confirmación obligatoria para A5C** (muchas veces el eje TSVI-aorta está más vertical y paralelo al haz en A3C que en A5C, obteniendo un VTI y una `Vmax_Ao` más fieles), y permite evaluar prolapsos y jets excéntricos de los festones centrales mitrales **A2/P2**.


---

======================================================================
BLOQUE 6: VENTANA SUBCOSTAL (4 CÁMARAS, EJE CORTO Y VCI / SUPRAHEPÁTICAS)
======================================================================

## 6.1 Optimización General Subcostal (La Ventana Salvavidas en UCI)

- **Por qué es irreemplazable en paciente crítico:** en pacientes intubados en ventilación mecánica con PEEP alta, enfisema/EPOC, obesidad o heridas esternales post-quirúrgicas, el aire pulmonar bloquea las ventanas paraesternales y apicales, pero el **lóbulo izquierdo del hígado** permanece intacto debajo del apéndice xifoides como una ventana acústica perfecta.
- **Maniobra de optimización y Troubleshooting técnico:**
  1. **Flexionar las rodillas del paciente** para relajar los músculos rectos abdominales.
  2. Colocar la sonda sectorial (o convexa) **justo por debajo del apéndice xifoides** con el marcador apuntando hacia la **izquierda del paciente (3 horas)**, **acostando el cuerpo de la sonda casi plano contra el abdomen (ángulo de 15 a 30 grados respecto a la piel)** y empujando suavemente hacia adentro y hacia el hombro izquierdo (error clásico del novato: apoyar la sonda demasiado vertical a 60-70 grados -> solo verá hígado y estómago, nunca el corazón).
  3. Aumentar la profundidad inicial a **18 a 22 cm** hasta localizar el corazón y luego reducir a 16-18 cm. Si interfiere gas gástrico, pedir una inspiración suave (el descenso del diafragma baja el corazón hacia la sonda) y desplazar 1-2 cm a la derecha usando el hígado como puente.

## 6.2 Subcostal 4 Cámaras (y Subcostal Eje Corto)

- **Estructuras:** arriba (más cerca de la sonda) el **hígado** -> **pared libre del VD** y cavidad del VD -> **septum interventricular** -> **VI** abajo; a la derecha-arriba la **AD**, el **septum interauricular (SIA) perpendicular al haz** y la **AI** abajo. Rotando 90 grados en sentido antihorario se obtiene el **Subcostal Eje Corto** (valioso para ver contractilidad circular del VI y TSVD cuando PSAX es imposible).
- **Mediciones y Diagnósticos Clave en Subcostal 4C:**
  1. **Septum Interauricular (CIA / FOP) con Doppler Color:**
     - Como el SIA queda **perpendicular al haz** (sin drop-out falso como en A4C!), esta es la mejor ventana transtorácica para detectar shunts interauriculares.
     - *Ajuste obligatorio de Doppler Color:* **bajar la escala Nyquist a 25 a 35 cm/s** (a la escala cardiológica estándar de 65 cm/s, un shunt venoso lento de CIA/FOP pasa totalmente desapercibido!).
  2. **Espesor de la Pared Libre del VD (Zoom 2D, Fin de Diástole):**
     - Medir en la pared libre media del VD (`inner-to-outer` del miocardio compacto, excluyendo grasa epicárdica y trabéculas):
     - *Normal:* **< 5 mm** (3 a 4 mm).
     - **`> 5 mm`:** indica **hipertrofia crónica del VD** (HTP crónica, EPOC evolucionado), diferenciándola de una sobrecarga aguda pura (TEP masivo en corazón previamente sano, donde el VD se dilata pero su pared sigue delgada < 5 mm).
  3. **Signos Ecográficos y Doppler de Taponamiento Cardíaco:**
     - *Signos 2D y Modo M (mejor vistos en Subcostal 4C y PLAX):*
       - **Colapso sistólico tardío / diastólico de la Aurícula Derecha** (signo muy sensible; específico si dura **> 1/3 del ciclo cardíaco**).
       - **Colapso diastólico temprano de la pared libre del VD** (cuando la presión pericárdica supera a la presión diastólica del VD; signo de altísima especificidad; verificar con ECG/Modo M que ocurra en **diástole** tras la apertura mitral!).
       - **VCI pletórica fija** (> 21 mm, colapso < 50% en el 97% de taponamientos).
     - *Signos Doppler de Interdependencia Ventricular Exagerada (PW en A4C con **velocidad de barrido lenta a 25 mm/s** y registro respiratorio):*
       - **Variación respiratoria del pico de onda E mitral > 25% a 30%** (cae en inspiración y sube en espiración): `Variacion_E (%) = ((E_esp - E_insp) / E_esp) x 100`.
       - **Variación respiratoria recíproca del pico de onda E tricuspídea > 40% a 60%** (sube bruscamente en inspiración y cae en espiración).

## 6.3 Vena Cava Inferior (VCI) y Venas Suprahepáticas

- **Maniobra desde Subcostal 4C:** manteniendo la vista sobre la AD, **rotar 90 grados en sentido antihorario** (marcador apuntando cranealmente hacia las **12 horas / cabeza del paciente**) e inclinar suavemente hacia la derecha del paciente hasta desplegar longitudinalmente la **VCI entrando en la AD a través del diafragma** junto con la desembocadura de las **venas suprahepáticas**.
- **Regla anti-error crítica ("Cylinder Tangent Effect"):** medir a **1.5 a 2.0 cm caudal a la unión VCI-AD** (o 0.5 a 1.0 cm caudal a la entrada de la vena suprahepática), perpendicular al eje mayor del vaso, **borde interno a borde interno (`inner-to-inner`)**. Si el diafragma arrastra lateralmente la VCI en inspiración, el Modo M fijo en eje longitudinal puede cortar una cuerda periférica y simular un falso colapso -> **verificar siempre en Modo B cuadro a cuadro y en eje corto transversal** (rotando 90 grados para ver el círculo real de la VCI).

### A. Tabla ASE de Estimación de Presión de Aurícula Derecha (PAD) en Ventilación Espontánea (con Sniff Test)

| Diámetro Máximo VCI (`D_max` en espiración) | Colapso Inspiratorio (`CI` con olfateo / sniff) | PAD Estimada (ASE) | Interpretación Clínica |
| :--- | :--- | :---: | :--- |
| **`<= 2.1 cm` (21 mm)** | **`> 50%`** | **3 mmHg** (rango 0 a 5 mmHg) | PAD normal; se suma `3 mmHg` al gradiente IT para PSAP |
| **`<= 2.1 cm`** con `CI < 50%` **O** **`> 2.1 cm`** con `CI > 50%` | Intermedio / discordante | **8 mmHg** (rango 5 a 10 mmHg) | PAD intermedia; integrar Doppler de vena suprahepática (`S < D`) y clínica |
| **`> 2.1 cm` (21 mm)** | **`< 50%`** (o < 20% en respiración tranquila) | **15 mmHg** (rango 10 a 20 mmHg) | PAD elevada / congestión venosa derecha (evaluar falla VD, HTP, taponamiento o sobrecarga) |

### B. Respuesta a Fluidos en Ventilación Mecánica Invasiva Controlada (Presión Positiva)
- En paciente **sedado/relajado en VM controlada (`P_mus = 0`)**, la VCI se **distiende** en inspiración (`D_max_insp`) y se estrecha en espiración (`D_min_esp`):
  - **Índice de Distensibilidad (Barbier):** `DI (%) = ((D_max_insp - D_min_esp) / D_min_esp) x 100` -> punto de corte clásico **`>= 18%`**.
  - **Índice de Variabilidad (Feissel):** `IVCV (%) = ((D_max_insp - D_min_esp) / ((D_max_insp + D_min_esp) / 2)) x 100` -> punto de corte clásico **`>= 12%`**.
- **Condiciones estrictas de validez y trampas:** exige VM controlada sin esfuerzo inspiratorio espontáneo, volumen corriente `>= 8 mL/kg`, sin hipertensión intraabdominal (que aplasta la VCI dando falsos negativos/positivos), sin disfunción severa del VD, sin taponamiento y sin PEEP extrema. Cuando no se cumplen estas condiciones, preferir **PLR + VTI del TSVI en A5C**.

### C. PW en Vena Suprahepática (Gate 3 a 5 mm, barrido 50 mm/s, filtro bajo)
- *Flujo normal (trifásico dirigido hacia la VCI / debajo de la línea base):* onda **S** sistólica grande (mayor que D: **`S > D`**), pequeña onda positiva **V** y pequeña onda positiva **A** retrógrada tras la contracción auricular.
- *Patrones patológicos críticos (base del score VExUS de congestión venosa):*
  - **Congestión venosa moderada:** **`S < D`** (disminuye el llenado sistólico por elevación de PAD).
  - **Insuficiencia Tricuspídea Severa o Congestión Severa:** **inversión sistólica de la onda S** (onda S completamente positiva por encima de la línea base).
  - **Pericarditis Constrictiva:** **reversión diastólica prominente espiratoria** en venas suprahepáticas (diferencia constricción de miocardiopatía restrictiva).
  - **Taponamiento Cardíaco:** atenuación o desaparición del componente diastólico **D** (predominio casi exclusivo de onda S).

---

======================================================================
BLOQUE 7: VENTANA SUPRAESTERNAL Y PARÁMETROS AVANZADOS DEL CAYADO
======================================================================

## 7.1 Técnica de Adquisición y Estructuras Anatómicas

- **Posición del paciente:** decúbito supino con un rodillo o almohada pequeña debajo de los hombros para lograr **hiperextensión suave del cuello** y rotación leve de la cabeza hacia la izquierda/derecha (relaja el esternocleidomastoideo).
- **Posición de sonda:** fosa supraesternal (escotadura yugular), apuntando caudalmente hacia el tórax con el marcador orientado hacia la **1 a 2 horas** (hombro izquierdo / ligeramente posterior) siguiendo el plano oblicuo real del cayado aórtico.
- **Estructuras visibles:**
  1. **Aorta Ascendente distal**, **Arco/Cayado Aórtico** en arco superior y **Aorta Torácica Descendente proximal** descendiendo a la derecha de la pantalla.
  2. Nacimiento superior de los **3 troncos supraaórticos** (tronco braquiocefálico, arteria carótida común izquierda y arteria subclavia izquierda).
  3. Debajo del arco aórtico, en corte redondo/ovalado: **Arteria Pulmonar Derecha** (y más abajo, la Aurícula Izquierda).
  4. *Troubleshooting:* usar abundante gel y presión suave (duele si se presiona la tráquea); si el arco se corta incompleto, rotar finamente entre las 12 y las 2 horas hasta abrir simultáneamente el istmo aórtico y la aorta descendente.

## 7.2 Doppler Color, PW y CW en Aorta Descendente Proximal (2 Diagnósticos Cardinales)

1. **Coartación de Aorta (Istmo Aórtico distal a la Subclavia Izquierda):**
   - *Doppler Color:* aceleración turbulenta en mosaico justo distal al origen de la arteria subclavia izquierda.
   - *Doppler Continuo (CW) coaxial con la aorta descendente:* velocidad sistólica pico elevada (`> 2.5 a 3.0 m/s`) acompañada de la firma hemodinámica específica: **prolongación del flujo anterógrado durante toda la diástole ("cola diastólica continua" o *diastolic run-off* / *sawtooth pattern*)**, reflejando un gradiente persistente a través de una estenosis fija severa.
2. **Insuficiencia Aórtica Severa (Inversión Holodiastólica en Aorta Descendente):**
   - *Doppler Pulsado (PW):* colocar **Gate de 3 a 5 mm** en la luz central de la **aorta torácica descendente proximal**, justo distal al nacimiento de la subclavia izquierda (barrido 50-100 mm/s, filtro de pared bajo).
   - *Normal:* flujo sistólico negativo (alejándose de la sonda) seguido de una breve muesca reversa protodiastólica fisiológica (cierre valvular y llenado coronario) que vuelve a cero.
   - **Criterio cuantitativo clave ASE de Insuficiencia Aórtica Severa:** **inversión holodiastólica del flujo** (flujo positivo por encima de la línea base sostenido durante TODA la diástole) con **velocidad telediastólica reversa > 20 cm/s** (alta especificidad para IAo severa; verificar que también puede verse en fístula AV gigante, ductus arterioso persistente o rotura de seno de Valsalva).

---

======================================================================
BLOQUE 8: TABLA MAESTRA DE BOLSILLO Y CHECKLIST DE AUDITORÍA DE CALIDAD
======================================================================

## 8.1 Tabla Resumen Global de Todas las Mediciones por Ventana (ASE / EACVI)

| Ventana | Parámetro | Modalidad | Fase del Ciclo y Caliper / Gate | Valor Normal (H / M / Indexado) | Punto de Corte Patológico Crítico |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **PLAX** | **Diámetro TSVI (`D_TSVI`)** | 2D HD Zoom | Mesosístole; `inner-to-inner`, 3-10 mm bajo anillo | `1.8 a 2.3 cm` | `< 1.7` o `> 2.5 cm` (revisar calidad/corte oblicuo) |
| **PLAX** | **DDVI / DSVI** | 2D guiado (o M Anatómico) | FD / FS en puntas mitrales; `inner-to-inner` | DDVI: H `42-58`, M `38-52 mm`; DSVI: H `25-40`, M `22-35 mm` | Dilatación severa: H `>= 69`, M `>= 62 mm` |
| **PLAX** | **SIVd / PPd / RWT** | 2D guiado | FD en puntas mitrales; `RWT = (2 x PPd) / DDVI` | H `6-10 mm`, M `6-9 mm`; `RWT <= 0.42` | `>= 15 mm` HVI severa / sospecha MCH o amiloidosis |
| **PLAX** | **Raíz Aórtica (Senos)** | 2D HD Zoom | Fin de Diástole; `leading-edge to leading-edge` | H `31-37 mm` (`<= 40`), M `27-33 mm` (`<= 36`) | `>= 45 mm` dilatación marcada; `>= 50-55 mm` rango quirúrgico |
| **PLAX** | **EPSS** | Modo M | Diástole temprana (pico E mitral a septum) | `< 7 mm` | `> 10 mm` sugiere FEVI reducida |
| **PLAX** | **Vena Contracta IAo / IM** | Color Zoom | Diástole temprana (IAo) / Mesosístole (IM) | `< 3 mm` (leve) | IAo **`> 6 mm`** severa; IM **`>= 7 mm`** severa |
| **PSAX (GV)** | **AcT Pulmonar / VTI TSVD** | PW (Gate 3-4 mm) | Sístole en TSVD proximal a válvula pulmonar | `AcT > 130 ms`; `VTI 14-18 cm` | `AcT < 100-105 ms` (+ muesca *Flying W*) -> HTP / RVP alta |
| **PSAX (MV)** | **Planimetría Mitral (AVM)** | 2D HD Zoom | Máxima apertura protodiastólica en puntas (`inner`) | `4.0 a 6.0 cm2` | **`<= 1.5 cm2`** Estenosis Mitral severa (`< 1.0` muy severa) |
| **PSAX (PM)** | **Índice Excentricidad (`EI`)** | 2D | FD y FS (`D2 paralelo / D1 perpendicular`) | `1.0` | **`> 1.1`** en FS (sobrecarga presión VD) o FD (volumen VD) |
| **A5C / A3C** | **VTI del TSVI** | PW (Gate 3-5 mm, 100 mm/s) | Sístole, 5 mm proximal a válvula Ao (ventana hueca + clic cierre) | `18 a 22 cm` (`Vmax 0.8-1.2 m/s`) | `< 16 cm` bajo gasto (`< 12-14` crítico); `Delta VTI >= 12%` o PLR `>= 10-15%` respondedor |
| **A5C / A3C** | **VS / IVS / GC / IC** | 2D PLAX + PW A5C | `VS = Area_TSVI x VTI_TSVI`; `GC = VS x FC / 1000` | `VS 60-100 mL`, `IVS 33-47 mL/m2`, `IC 2.5-4.0 L/min/m2` | **`IVS < 35 mL/m2`** bajo flujo; **`IC < 2.2 L/min/m2`** shock cardiogénico |
| **A5C / A3C** | **Vmax Ao / G. Medio / AVA / DVI** | CW transaórtico | Sístole (mayor velocidad entre múltiples ventanas) | `Vmax < 1.7 m/s`, `AVA 3-4 cm2`, `DVI > 0.50` | **EAo Severa:** `Vmax >= 4.0 m/s`, `G_med >= 40 mmHg`, `AVA < 1.0 cm2`, `DVI < 0.25` |
| **A5C / A3C** | **PHT Insuficiencia Aórtica** | CW (100 mm/s) | Diástole completa sobre jet de IAo | `> 500 ms` (leve) | **`< 200 ms`** Insuficiencia Aórtica severa |
| **A5C** | **TRIV** | PW intermedio (4-5 mm) | Cierre aórtico a apertura mitral (100 mm/s) | `70 a 90 ms` | `> 100 ms` relajación alterada; **`< 60 ms`** presión AI elevada |
| **A4C + A2C** | **FEVI y Volúmenes Simpson** | 2D Biplano | FD (VFD) y FS (VFS); incluir papilares en cavidad | FEVI: H `>= 52%`, M `>= 54%`; VFDi: H `34-74`, M `29-61 mL/m2` | `FEVI < 40%` reducida; **`< 30%`** disfunción severa |
| **A4C + A2C** | **LAVI (Volumen AI Indexado)** | 2D Biplano | FS (máximo auricular previo a apertura mitral) | `16 a 34 mL/m2` | **`> 34 mL/m2`** dilatada (`> 48 mL/m2` severa) |
| **A4C** | **PW Mitral (`E, A, E/A, DT`)** | PW (Gate 1-3 mm) | Puntas de valvas mitrales abiertas (100 mm/s) | `E/A 0.8-2.0`; `DT 160-220 ms` | `E/A >= 2.0` y **`DT < 140-150 ms`** restrictivo / PCP alta |
| **A4C** | **PW-TDI (`e'`, `E/e'`)** | PW-TDI (Gate 5-10 mm) | Anillo mitral septal y lateral (escala 15-20 cm/s) | `e' sept >= 7`, `e' lat >= 10 cm/s`; `E/e' prom < 8` | **`E/e' promedio > 14`** presiones de llenado VI (PCP) elevadas |
| **A4C (RV)** | **RVD1 / RVD2 / VD:VI** | 2D RV-Focused | Fin de Diástole; `inner-to-inner` | `RVD1 <= 41 mm`, `RVD2 <= 35 mm`, `VD/VI < 0.6` | `RVD1 > 41 mm`; **`VD/VI >= 1.0`** cor pulmonale agudo |
| **A4C (RV)** | **TAPSE / S' VD / FAC** | Modo M / TDI / 2D | Anillo tricuspídeo lateral / áreas FD y FS VD | `TAPSE >= 17 mm`; `S' >= 9.5 cm/s`; `FAC >= 35%` | `< 17 mm` / `< 9.5 cm/s` / `< 35%` disfunción sistólica VD |
| **A4C / Mult.** | **Vmax IT y PSAP** | CW multiventana | Sístole sobre jet IT + `PAD` por VCI | `Vmax_IT <= 2.8 m/s`; `PSAP <= 35 mmHg` | **`Vmax_IT > 3.4 m/s`** alta probabilidad de HTP |
| **A4C / A2C** | **PISA IM (`EROA`, `Vol Reg`)** | Color Zoom + CW | Mesosístole con `Va` 30-40 cm/s; radio `r` paralelo | `EROA < 0.20 cm2`, `Vol < 30 mL` (leve) | **`EROA >= 0.40 cm2`**, **`Vol Reg >= 60 mL`** IM severa |
| **Subcostal** | **Pared Libre VD / Taponamiento** | 2D / Modo M / PW (25 mm/s) | Pared VD en FD; colapso AD/VD; var. resp. E mitral/tric. | Pared VD `< 5 mm`; var. E mitral `< 15%` | Pared `> 5 mm` HVD crónica; **var. E mitral `> 25-30%` / tric. `> 40%`** taponamiento |
| **Subcostal** | **VCI (`D_max`, `CI`, `DI`)** | 2D + Eje corto (o M perp.) | 1.5-2.0 cm caudal a unión VCI-AD (`inner-to-inner`) | Espontánea: `<= 21 mm` y `CI > 50%` (PAD 3 mmHg) | `> 21 mm` y `CI < 50%` (PAD 15 mmHg); VM controlada: **`DI >= 18%` / `IVCV >= 12%`** |
| **Supraest.** | **Aorta Descendente Proximal** | PW / CW (Gate 3-5 mm) | Diástole completa distal a subclavia izquierda | Sin flujo holodiastólico reverso | **Reversión holodiastólica `> 20 cm/s`** -> IAo severa; cola diastólica -> Coartación |

---

## 8.2 Los 20 Errores Técnicos que Arruinan una Medición Ecocardiográfica y Cómo Corregirlos en Vivo

| # | Error Técnico Crítico | Consecuencia Numérica / Clínica | Cómo Corregirlo en Vivo en el Ecógrafo |
| :---: | :--- | :--- | :--- |
| **1** | Medir **`D_TSVI` sin HD Zoom** o 1-2 mm fuera de borde interno | Error al cuadrado de **10% a 22%** en Volumen Sistólico, Gasto Cardíaco y AVA | Activar **Write/HD Zoom** en PLAX, buscar cuadro de máxima apertura aórtica (mesosístole) y apoyar calipers `inner-to-inner` perpendicular al flujo. |
| **2** | Colocar el **Gate PW del TSVI demasiado pegado a la válvula aórtica** (se ven clics de apertura y cierre muy fuertes) | Mide zona de aceleración pre-valvular -> **sobreestima falsamente VTI y GC** (+15-30%) y enmascara bajo gasto | Aplicar *"walking the sample volume"*: retroceder el Gate 2-5 mm hacia el VI hasta recuperar **ventana oscura hueca + solo clic de cierre aórtico**. |
| **3** | Colocar el **Gate PW del TSVI demasiado profundo dentro del VI** (sin clic de cierre) | Velocidad disminuida -> **subestima VTI y GC** y fabrica falsa EAo severa por continuidad | Avanzar el Gate hacia la válvula hasta oír/ver aparecer nítidamente el clic lineal de cierre aórtico sin aliasing. |
| **4** | Usar **corrección electrónica de ángulo (45-60 grados)** en Doppler cardíaco | Multiplica artificialmente la velocidad y **cuadruplica el error de gradiente** | Mantener **Angle Correct = 0 grados** y buscar alineación física coaxial (< 15-20 grados) cambiando de ventana (A5C, A3C, paraesternal derecha, supraesternal). |
| **5** | **Exceso de ganancia espectral ("Spectral Blooming" / "pelos")** al trazar PW o CW | Sobreestima `Vmax`, `VTI`, `e'` y gradientes en 10-20% | Bajar ganancia espectral hasta que el fondo sea negro puro y trazar el **borde denso brillante modal**, excluyendo el halo gris difuso. |
| **6** | **Escorzamiento apical (*Foreshortening*)** en A4C / A2C | Sobreestima FEVI, oculta acinesia/trombo apical y reduce falsamente VFD | Bajar la sonda **1 espacio intercostal y desplazar lateralmente** hasta ver el ápex puntiagudo, delgado y quieto (verificar diferencia de `L` entre A4C y A2C < 10%). |
| **7** | Medir **dimensiones del VI con Modo M clásico sobre un septum inclinado** en PLAX | Corte oblicuo -> **sobreestima SIVd y DDVI** fabricando falsa HVI o falsa dilatación | Usar **medición directa 2D perpendicular al eje largo del VI** en puntas mitrales, o activar **Modo M Anatómico (`Free Xros M`)**. |
| **8** | **No buscar el pico de Estenosis Aórtica o IT en múltiples ventanas** | Subestima gravemente `Vmax_Ao` (clasifica EAo severa como moderada) o subestima `PSAP` | Interrogar sistemáticamente **A5C + A3C + Paraesternal Derecha + Supraesternal** (para EAo) y **A4C + RV-Focused + PSAX + RV Inflow** (para IT) y quedarse con la velocidad máxima. |
| **9** | Confundir **obstrucción dinámica del TSVI ("en daga")** o **jet de IM** con **Estenosis Aórtica** en CW | Diagnóstico erróneo de EAo severa e indicación terapéutica opuesta | Diferenciar forma (EAo es simétrica; obstrucción TSVI es cóncava tardía "en daga") y duración con ECG (la IM empieza **antes** con el cierre mitral y dura más que la eyección aórtica). |
| **10** | Medir **VCI solo en Modo M longitudinal fijo** con paciente disneico | **Cylinder Tangent Effect:** el desplazamiento lateral del vaso fabrica un falso colapso > 70% | Validar el diámetro real en **Modo B cuadro a cuadro** y confirmar siempre en **eje corto transversal** (corte circular de la VCI). |
| **11** | Colocar el **Gate PW mitral en el anillo** en lugar de las **puntas de las valvas** | Subestima onda E y cambia falsamente la relación `E/A` | Avanzar el Gate (1-3 mm) hasta los **bordes libres de las valvas mitrales abiertas** en diástole guiado con Doppler Color. |
| **12** | **Filtro de pared alto o ganancia excesiva en PW-TDI** | Amputa inicio/fin de onda `e'` o infla `e'` distorsionando `E/e'` | Usar **filtro de pared mínimo**, escala 15-20 cm/s, Gate 5-10 mm y **ganancia baja** para ver el pico denso real. |
| **13** | Usar **velocidad de barrido lenta (25 mm/s)** para medir `DT`, `PHT`, `TRIV` o `VTI` | Curva comprimida horizontalmente -> grandes errores de pendiente y tiempo | Cambiar a **100 mm/s** para todas las mediciones de tiempos, pendientes y áreas; reservar **25 mm/s** únicamente para variación respiratoria. |
| **14** | Evaluar **diámetros del VD o FAC en A4C estándar** en vez de **RV-Focused** | Corte tangencial del VD -> subestima dilatación y oculta falla derecha | Deslizar la sonda lateralmente y rotar para maximizar la base y pared libre del VD (**vista RV-Focused**) sin abrir la aorta. |
| **15** | Medir **planimetría mitral en PSAX cortando el embudo basal** en vez de las puntas | Sobreestima gravemente el Área Valvular Mitral (oculta estenosis mitral severa) | Barrer suavemente hacia el ápex hasta el **plano exacto más estrecho de las puntas comisurales**, bajar ganancia y usar HD Zoom en máxima apertura diastólica. |
| **16** | **No bajar la escala de Doppler Color (dejarla en 65 cm/s)** al buscar CIA/FOP o venas pulmonares | Los flujos venosos lentos (20-35 cm/s) quedan invisibles -> falso negativo de CIA | Reducir la escala/PRF de Color a **25 a 35 cm/s** en Subcostal 4C (SIA) y en A4C (techo de AI para venas pulmonares). |
| **17** | **No desplazar la línea de base del Doppler Color** al medir PISA | Hemiesfera diminuta o inexistente -> error cuadrático severo en `r` y `EROA` | En Zoom sobre la convergencia mitral, bajar la línea de base hacia la dirección del jet hasta fijar `Va` en **30-40 cm/s** para formar una hemiesfera limpia en mesosístole. |
| **18** | Medir **AI en el cuadro de Fin de Diástole** o en vista escorzada del VI | Subestima el volumen auricular izquierdo (`LAVI`) en 20-35% | Congelar en **Fin de Sístole ventricular** (justo antes de abrir mitral) sobre vistas **dedicadas/enfocadas a la AI** excluyendo orejuela y venas pulmonares. |
| **19** | Medir **solo 1 latido en Fibrilación Auricular** o el latido posterior a una extrasístole | Variabilidad extrema del llenado -> FEVI, VTI y gradientes falsos | Promediar **5 a 10 latidos consecutivos** en FA (o usar ciclo índice con R-R previos equivalentes) y descartar siempre el latido post-extrasistólico. |
| **20** | **No estrechar el sector 2D ni la caja de Doppler Color** en corazones taquicárdicos | Caída severa de FPS (< 12-15 Hz) -> se pierde el cuadro real de Fin de Sístole y el pico de apertura valvular | Reducir profundidad a lo estrictamente necesario, **estrechar sector 2D y caja de Color** al mínimo sobre la estructura objetivo para mantener >= 25-40 FPS en Color y >= 50-60 FPS en 2D. |

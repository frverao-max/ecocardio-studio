# BASE DE CONOCIMIENTO Y SIMULACIÓN COMPUTACIONAL DE ECOGRAFÍA PULMONAR: ANATOMÍA TORÁCICA, BIOMECÁNICA DE LA PRESIÓN NEGATIVA, FÍSICA DE ARTEFACTOS Y MOTOR EN PYTHON

**Propósito del Documento:** Especificación teórica, fisiológica, físico-acústica y computacional completa para simular ecografía pulmonar y pleural en tiempo real. Integra la jaula costal, los tejidos intercostales, la dinámica de presiones intratorácicas (ventilación espontánea por presión negativa frente a ventilación mecánica por presión positiva), la génesis matemática de artefactos (Líneas A, Líneas B, Deslizamiento Pleural, Consolidación, Derrame) y una implementación modular vectorizada en **Python (`NumPy + SciPy + Matplotlib`)** directamente portable a *shaders* `WebGL2 / GLSL` del simulador **Mindray TE7**.

**Nota Estricta de Formato:** Todas las ecuaciones diferenciales, fórmulas acústicas, algoritmos y códigos están escritos 100% en texto plano estándar sin código LaTeX ni caracteres matemáticos especiales para lectura limpia y ejecución inmediata.

---

## BLOQUE 1: ANATOMÍA TORÁCICA, PLEURAL Y MICROARQUITECTURA PULMONAR

### 1.1 Estratigrafía Acústica de un Espacio Intercostal (Superficial a Profundo)

Cuando un transductor lineal (`L12-4s`, `7.5 a 12 MHz`) o convexo (`C5-2s`, `3.5 a 5.0 MHz`) se apoya longitudinalmente (perpendicular a dos costillas contiguas, marcador craneal hacia la cabeza del paciente), el haz ultrasónico atraviesa exactamente **9 estratos anatómicos** antes de chocar contra el aire alveolar:

1. **Epidermis y Dermis (`0.0 a 0.2 cm`):** Línea hiperecogénica inicial de acople gel-piel (`Z = 1.58 MRayls`).
2. **Tejido Celular Subcutáneo / Panículo Adiposo (`0.2 a 1.2 cm`, variable con IMC):** Lóbulos grasos hipoecoicos (`Z = 1.38 MRayls`, `c = 1450 m/s`) atravesados por tabiques conectivos fibrosos horizontales brillantes (fascia de Camper y Scarpa).
3. **Fascia Torácica Superficial y Músculos Extrínsecos (`0.8 a 1.6 cm`, según zona):** Pectoral mayor/menor en región anterior, serrato anterior en región lateral o dorsal ancho/trapecio en región posterior. Patrón fibrilar estriado paralelo a la piel.
4. **Tres Capas de Músculos Intercostales (`1.2 a 2.2 cm`):**
   * *Intercostal Externo:* Fibras oblicuas hacia abajo y adelante (músculo inspiratorio accesorio que eleva las costillas).
   * *Intercostal Interno:* Fibras oblicuas hacia abajo y atrás (activo en espiración forzada).
   * *Intercostal Íntimo:* Capa profunda fina; entre el intercostal interno y el íntimo, alojado exactamente en el **surco subcostal del borde inferior de la costilla superior**, corre el paquete vasculonervioso intercostal (`Vena - Arteria - Nervio` de arriba hacia abajo; razón anatómica por la cual toda toracocentesis se punciona rozando el **borde superior de la costilla inferior**).
5. **Fascia Endotorácica (`espesor = 0.2 a 0.4 mm`):** Lámina fibroelástica fina que tapiza por dentro las costillas y músculos intercostales, sirviendo de plano de anclaje externo a la pleura parietal.
6. **Pleura Parietal (`espesor = 0.10 a 0.15 mm`):** Membrana mesotelial fija mecánicamente a la pared torácica (no se desliza horizontalmente respecto a la sonda, solo acompaña la leve expansión radial costal). Irrigada por capilares sistémicos e inervada por fibras somáticas sensibles al dolor.
7. **Espacio Pleural Fisiológico Virtual (`espesor = 10 a 25 micrómetros`, volumen total `5 a 15 mL` por hemitórax, `0.1 a 0.2 mL/kg`):** Película líquida ultrafina de bajo contenido proteico que acopla hidráulicamente ambas hojas pleurales por tensión superficial y presión negativa sin permitir que se despeguen, pero dejándolas resbalar sin fricción (`coeficiente de fricción cinética mu < 0.02`). *Nota física:* Como `20 micrómetros` es 10 veces menor que la resolución axial de una sonda de `10 MHz` (`~154 micrómetros`), en ausencia de derrame **las dos pleuras más el líquido intermedio se fusionan en el monitor en una sola línea hiperecogénica única de `0.5 a 1.5 mm` llamada "Línea Pleural"**.
8. **Pleura Visceral (`espesor = 0.10 a 0.18 mm`):** Íntimamente soldada al intersticio subpleural del parénquima pulmonar; se mueve solidariamente con el pulmón hacia abajo en inspiración y hacia arriba en espiración.
9. **Intersticio Subpleural y Alvéolos Corticales (`profundidad > d_pleura`):** Barrera aireada que refleja el `99.9%` del haz en condiciones normales.

### 1.2 Geometría Costal, el "Signo del Murciélago" (*Bat Sign*) y Cinemática 3D

En el corte longitudinal canónico (protocolo Lichtenstein), la identificación inequívoca de la pleura frente a fascias musculares superficiales descansa en una relación geométrica invariante llamada **Signo del Murciélago**:

* **Las "Alas" del Murciélago (`z_rib = 1.4 a 2.0 cm` en adulto delgado):** Son los arcos convexos hiperbrillantes de la cortical ósea anterior de la **costilla superior** (a la izquierda de la pantalla, craneal) y la **costilla inferior** (a la derecha de la pantalla, caudal). Diámetro craneocaudal de cada costilla: `10 a 14 mm`; separación libre del espacio intercostal: **`15 a 24 mm`**. Detrás de cada cortical ósea cae verticalmente una columna negra absoluta (**sombra acústica limpia**) porque el hueso (`Z = 7.80 MRayls`, `alpha = 20 dB/cm/MHz`) refleja y absorbe toda la energía.
* **El "Cuerpo/Espalda" del Murciélago (`z_pleura = z_rib + 0.5 cm`, rango `0.4 a 0.7 cm` más profundo que el periostio anterior costal):** Es la **Línea Pleural** horizontal tendida entre ambas sombras costales. Esta regla de `+0.5 cm` debajo de la cortical costal impide confundir una fascia muscular intercostal con la pleura en pacientes obesos o con enfisema subcutáneo.
* **Cinemática Costal durante la Inspiración:**
  1. **Palanca de Bomba (*Pump-Handle*, costillas superiores 1ra a 5ta):** Elevación cefálica y avance anterior del esternón y arcos anteriores -> en el monitor, las dos costillas se desplazan ligeramente en sentido craneal (`1 a 2.5 mm` hacia la izquierda) y la distancia piel-pleura cambia mínimamente (`-0.5 mm` por estiramiento intercostal).
  2. **Asa de Balde (*Bucket-Handle*, costillas inferiores 6ta a 10ma):** Rotación hacia afuera y arriba que amplía el diámetro transversal del tórax y abre discretamente el ancho del espacio intercostal (`+1.0 a +2.0 mm` en inspiración profunda).
  3. **Pistón Diafragmático:** Representa el `70% a 80%` del volumen corriente en reposo; desciende `1.5 a 2.5 cm` en respiración tranquila y hasta `6 a 10 cm` en inspiración forzada, arrastrando toda la superficie pleural visceral caudalmente bajo la ventana fija del espacio intercostal.

### 1.3 Microarquitectura del Lobulillo Pulmonar Secundario (La Cuna de las Líneas B)

Para entender por qué nacen las Líneas B y las consolidaciones, el modelo anatómico debe incluir la unidad estructural subpleural: el **Lobulillo Pulmonar Secundario de Miller**:

* Es un poliedro irregular de **`10 a 25 mm` de diámetro** (en promedio `7 mm` entre tabiques subpleurales periféricos visibles bajo la pleura) que agrupa de `3 a 12 acinos` (`~3.000 a 5.000 alvéolos` de `200 a 300 micrómetros` cada uno).
* **Centro del lobulillo:** Bronquiolo terminal y arteriola pulmonar centrolobulillar.
* **Periferia del lobulillo (Septos Interlobulillares):** Tabiques de tejido conectivo que descienden perpendicularmente desde la pleura visceral hacia el interior del pulmón (`2.0 a 3.0 cm` de largo) conteniendo **vénulas pulmonares y vasos linfáticos**.
  * *En pulmón sano seco (`98%` gas, `2%` tisular, densidad media `~0.15 g/cm^3`):* El septo interlobulillar mide apenas **`0.05 a 0.10 mm` (`50 a 100 micrómetros`)**. Es **más delgado que la longitud de onda del ultrasonido** (`lambda = 308 micrómetros` a `5 MHz`; `lambda = 192 micrómetros` a `8 MHz`), por lo que resulta **acústicamente invisible**: el haz solo ve una muralla continua de aire y devuelve Líneas A.
  * *En síndrome intersticial / congestión hidrostática o capilar (`densidad 0.30 a 0.60 g/cm^3`):* El trasudado o exudado edematiza primero los septos interlobulillares engrosándolos a **`0.4 a 1.5 mm`**. En ese instante exacto superan la longitud de onda `lambda` y se convierten en **canales fluidos conductores rodeados por paredes reflectantes de aire alveolar**: nacen las **Líneas B7** (separadas por `~7 mm`, correspondientes a edema septal interlobulillar).
  * *En edema intra-alveolar / vidrio esmerilado (`densidad 0.60 a 0.85 g/cm^3`):* El líquido inunda parcialmente los alvéolos subpleurales acercando los resonadores acústicos a **`<= 3 mm` (`Líneas B3` coalescentes o "Pulmón Blanco")**.
  * *En hepatización / consolidación completa (`densidad ~1.00 g/cm^3`, `0%` aire alveolar periférico):* Desaparece el espejo de aire; la impedancia del pulmón iguala a la del hígado (`Z ≈ 1.62 MRayls`) abriendo una ventana acústica real dentro del lóbulo consolidado donde solo quedan burbujas de aire atrapadas dentro de los bronquios cartilaginosos (**broncograma aéreo**).

### 1.4 Zonificación Clínica Estándar (BLUE, 8 Zonas y 12 Zonas LUS Score)

1. **Protocolo BLUE (Urgencia / Insuficiencia Respiratoria Aguda en 3 minutos):**
   * *Upper BLUE Point:* Región anterosuperior (centro de la mano superior bajo la clavícula, 2do-3er EIC línea medioclavicular -> aire libre sube aquí en paciente supino = zona reina para descartar **Neumotórax**).
   * *Lower BLUE Point:* Región anterolateral media/baja (mitad de la palma inferior, fuera de la silueta cardíaca).
   * *PLAPS Point (Posterolateral Alveolar and/or Pleural Syndrome):* Intersección horizontal del Lower BLUE Point con la **línea axilar posterior** (zona declive supina donde caen por gravedad el **derrame pleural** y las **consolidaciones neumónicas/atelectásicas**).
2. **Protocolo Cuantitativo UCI de 8 Zonas (Volpicelli) y 12 Zonas (LUS Score 0 a 36 puntos):**
   * Cada hemitórax se divide por la **Línea Axilar Anterior (LAA)** y la **Línea Axilar Posterior (LAP)** en 3 columnas (Anterior, Lateral, Posterior), y cada columna en mitad Superior e Inferior (`6 zonas derechas R1..R6 + 6 izquierdas L1..L6 = 12 zonas`).
   * **Puntaje LUS por zona (`0 a 3`):**
     * `0 puntos`: Patrón A con lung sliding o `<= 2` Líneas B aisladas (aireación normal).
     * `1 punto`: `>= 3` Líneas B bien separadas (pérdida moderada de aireación intersticial).
     * `2 puntos`: Líneas B coalescentes / cortina blanca ocupando `> 50%` de la pleura (pérdida severa alveolar).
     * `3 puntos`: Consolidación tisular subpleural/lobar `> 1-2 cm` (pérdida completa de aireación).

---

## BLOQUE 2: FISIOLOGÍA DE LA PRESIÓN NEGATIVA Y BIOMECÁNICA RESPIRATORIA

### 2.1 Ecuación Maestra de Movimiento del Sistema Respiratorio

En cualquier instante `t` (en segundos), el balance mecánico de presiones a través del pulmón y la caja torácica obedece la ecuación diferencial de primer orden de Otis-Rorhër:

`P_total_motriz(t) = P_vent(t) - P_mus(t) = ( V(t) / C_rs ) + ( R_aw * Flujo(t) ) + PEEP_extr`

Donde:
* `V(t)` = Volumen pulmonar por encima de la Capacidad Residual Funcional `CRF` (en Litros; ej. `0.00 a 0.50 L`).
* `Flujo(t) = dV(t) / dt` = Caudal aéreo en `L/s` (`positivo > 0` entrando en inspiración; `negativo < 0` saliendo en espiración).
* `P_vent(t)` = Presión en apertura de vía aérea / boca (`0 cmH2O` constante en respiración espontánea ambiente; positiva `PEEP a P_pico` en ventilación mecánica).
* `P_mus(t)` = Presión generada por contracción del diafragma e intercostales externos (`0 cmH2O` en relajación o parálisis neuromuscular; **positiva en magnitud de succión `5 a 30 cmH2O`** que actúa restando/negativizando la presión pleural).
* `C_rs` = Distensibilidad (*Compliance*) total del sistema respiratorio, acoplada en serie por la distensibilidad pulmonar `C_L` (`normal ~0.20 L/cmH2O`, cae a `0.03 - 0.05 L/cmH2O` en SDRA/fibrosis) y la distensibilidad de la pared torácica `C_cw` (`normal ~0.20 L/cmH2O`):
  `1 / C_rs = (1 / C_L) + (1 / C_cw)`  --->  `C_rs_normal ≈ 0.10 L/cmH2O` (`100 mL/cmH2O`).
* `R_aw` = Resistencia de las vías aéreas (`normal 2 a 4 cmH2O / (L/s)`; sube a `15 - 25` en broncoespasmo/EPOC).

### 2.2 Partición Exacta de Presión Pleural (`P_pl`), Alveolar (`P_alv`) y Transpulmonar (`P_tp`)

A partir de `V(t)` y `Flujo(t)`, las tres presiones internas reales que gobiernan tanto el pulmón como el corazón y la vena cava en el simulador se obtienen exactamente mediante:

1. **Presión Pleural Instantánea (`P_pl(t)`, en `cmH2O`):**
   Con presión pleural de reposo al final de espiración `P_pl_0 = -5.0 cmH2O` (originada por la tracción opuesta del retroceso elástico pulmonar hacia adentro y el resorte costal hacia afuera):
   `P_pl(t) = P_pl_0 + ( V(t) / C_cw ) - P_mus(t)`
   * *Análisis en Ventilación Espontánea Normal (`P_vent = 0`, `P_mus_pico = 8 cmH2O`, `Vt = 0.5 L`, `C_cw = 0.20`):*
     En reposo `P_pl = -5.0 cmH2O`. Durante la inspiración `P_mus` tira hacia afuera más rápido de lo que entra el volumen, haciendo caer **`P_pl` hasta `-8.5 a -9.0 cmH2O`**; al final de la inspiración estática (`Flujo = 0`, `P_mus` sosteniendo `0.5 L` con `C_L = 0.20`), `P_pl = -5.0 + (0.5/0.20) - 5.0 = -7.5 cmH2O`.
   * *Análisis en Distrés Respiratorio / Esfuerzo Inspiratorio Intenso (`P_mus_pico = 28 cmH2O`, `R_aw` alta o `C_L` baja):*
     **`P_pl(t)` se desploma hasta `-22 a -32 cmH2O`**. Esta succión extrema (1) disminuye violentamente la presión intersticial perivascular pulmonar trasudando líquido desde los capilares hacia los septos (**edema pulmonar por presión negativa / P-SILI**, haciendo brotar Líneas B nuevas en minutos), (2) colapsa al `100%` la Vena Cava Inferior, y (3) aumenta drásticamente la poscarga transmural del Ventrículo Izquierdo (`P_transmural_VI = P_sist_VI - P_pl`).
   * *Análisis en Ventilación Mecánica Controlada con Paciente Sedado/Relajado (`P_mus(t) = 0`, `PEEP = 8 cmH2O` -> desplaza `P_pl_0` a `~ -1.0 cmH2O` + `Vt = 0.5 L`):*
     Al insuflar aire a presión positiva, `V(t) / C_cw` **suma** presión positiva al espacio pleural: **`P_pl(t)` SUBE de `-1.0` a `+2.5 o +6.0 cmH2O` en inspiración**, invirtiendo por completo la hemodinamia venosa.

2. **Presión Alveolar (`P_alv(t)`) y Presión Transpulmonar (`P_tp(t)`):**
   `P_alv(t) = P_vent(t) - ( R_aw * Flujo(t) )`
   `P_tp(t) = P_alv(t) - P_pl(t) = P_tp_0 + ( V(t) / C_L )`
   * En ventilación espontánea tranquila, `P_alv(t)` baja a **`-1.2 cmH2O`** a mitad de inspiración (succionando aire desde la boca a `0 cmH2O`), cruza exactamente por `0.0 cmH2O` en la pausa teleinspiratoria, sube a **`+1.2 cmH2O`** a mitad de espiración (empujando el aire hacia afuera por retracción elástica) y vuelve a `0.0 cmH2O` al final de espiración.
   * Mientras tanto, **`P_tp(t)` es SIEMPRE POSITIVA** (`sube de +5.0 cmH2O en espiración a +7.5 o +15 cmH2O en inspiración`): es la verdadera tensión distensora que abre alvéolos atelectásicos basales en cada inspiración.

### 2.3 Traducción Biomecánica Directa de la Presión Negativa a Fenómenos en el Monitor

1. **Cinemática del Deslizamiento Pleural (*Lung Sliding*):**
   La velocidad tangencial cráneo-caudal de la pleura visceral `v_slide(t)` (en `mm/s`) es directamente proporcional al flujo volumétrico local `Flujo(t)` escalado por un gradiente gravitacional-anatómico `G_zona` (`0.25` en ápex `Upper BLUE` porque el vértice pulmonar está anclado en la cúpula pleural; `1.00` en región anterolateral media; `1.85` en bases cercanas al pistón diafragmático):
   `u_pleura(t) = G_zona * Desplazamiento_Max_mm * ( V(t) / Vt_referencia )`
   `v_slide(t) = du_pleura(t) / dt`
   * *Efecto clave en el monitor:* El brillo hormigueante del *lung sliding* alcanza su velocidad máxima a mitad de inspiración (hacia caudal / derecha de la pantalla) y mitad de espiración (hacia craneal / izquierda de la pantalla), **deteniéndose momentáneamente durante 150-250 ms en el giro teleinspiratorio y en la pausa teleespiratoria**.

2. **El "Punto Pulmonar" (*Lung Point* — Signo Patognomónico 100% Específico de Neumotórax):**
   En un neumotórax parcial no a tensión, el aire libre se acumula en la zona anterior no dependiente separando ambas pleuras (`espacio de gas > 1 mm -> R = 100%, cero sliding`), mientras posterolateralmente el pulmón sigue tocando la pared costal. Cuando cae `P_pl(t)` (aumenta `P_tp(t)`) en inspiración, el pulmón se expande circunferencialmente empujando la frontera de contacto `x_lung_point(t)` varios milímetros hacia medial/anterior a través de la ventana de la sonda:
   `x_lung_point(t) = x_borde_esp + Ganancia_Expansion_mm * ( P_tp(t) - P_tp_0 )`
   En el monitor (y en el Modo M fijo en el centro), la mitad del ciclo espiratorio muestra ausencia total de deslizamiento (*código de barras*) y de pronto, en plena inspiración, entra barriendo desde un borde una cortina viva con *lung sliding* y Líneas B/arena (*orilla de playa*).

3. **El "Pulso Pulmonar" (*Lung Pulse* — Atelectasia Obstructiva / Intubación Selectiva):**
   Si un bronquio principal se tapa por tapón mucoso o el tubo endotraqueal se mete al bronquio derecho, en el pulmón izquierdo `Flujo(t) = 0` -> `u_pleura_resp(t) = 0` (no hay sliding respiratorio). Pero como **NO hay aire libre interponiéndose entre las dos pleuras** (a diferencia del neumotórax), el impacto mecánico de cada latido ventricular cardíaco (`frecuencia FC`, amplitud `0.4 a 0.9 mm`) viaja por el parénquima y sacude la línea pleural en fase exacta con el QRS:
   `u_pleura_total(t) = u_pleura_resp(t) + Mascara_Adosamiento_Pleural * 0.65_mm * Pulso_Cardiaco(t)`
   Ver *Lung Pulse* en Modo M (bandas verticales de arena rítmicas a la frecuencia del pulso entre tramos de código de barras) **descarta neumotórax al 100%**.

4. **Fracción de Engrosamiento Diafragmático (`TFdi`) en la Zona de Aposición:**
   Evaluada con sonda lineal en 8vo-9no EIC línea axilar anterior: el diafragma se ve como una banda muscular hipoecoica de `1.8 a 2.5 mm` flanqueada por dos líneas blancas brillantes (pleura y peritoneo). Al activarse `P_mus(t)` en inspiración espontánea, sus fibras se acortan y engrosan proporcionalmente al esfuerzo:
   `Espesor_diaf(t) = Espesor_esp * ( 1.0 + 0.45 * (P_mus(t) / 10.0) )`
   `TFdi (%) = ((Espesor_fin_insp - Espesor_fin_esp) / Espesor_fin_esp) * 100`
   *(En paciente sano o listo para extubar `TFdi >= 30 - 36%`; en parálisis diafragmática o ventilación controlada pasiva con `P_mus = 0`, `TFdi < 10-15%`).*

---

## BLOQUE 3: FÍSICA ACÚSTICA DEL PARÉNQUIMA PULMONAR Y SUS ARTEFACTOS

### 3.1 El Espejo Pleural: Cálculo Exacto del Coeficiente de Reflexión

Al llegar el pulso ultrasónico desde el músculo intercostal / pleura (`Z_1 = 1.63 MRayls`, `c_1 = 1540 m/s`) hacia el aire alveolar subpleural (`rho_aire = 1.2 kg/m^3`, `c_aire = 331 m/s` -> `Z_2 = 0.0004 MRayls`):

`R_intensidad = ((Z_2 - Z_1) / (Z_2 + Z_1))^2 = ((0.0004 - 1.6300) / (0.0004 + 1.6300))^2 = (-0.99951)^2 = 0.99902`

* **El `99.90%` de la energía acústica rebota hacia el transductor con inversión de fase de `180 grados`** (`coeficiente de presión negativo -0.9995` por pasar de medio denso a medio liviano) y apenas el `0.10%` entra al alvéolo donde es aniquilado en `< 0.5 mm` por dispersión gaseosa (`alpha_aire > 40 dB/cm/MHz`).
* Por tanto, debajo de `z = z_pleura` en un pulmón aireado **NO EXISTE anatomía real en pantalla**: todo píxel pintado a `4 cm, 8 cm o 12 cm` es la historia temporal de ecos atrapados rebotando arriba o resonando en la superficie pleural.

### 3.2 Formulación Físico-Matemática de Todos los Signos Pulmonares

1. **Líneas A (Reverberación Especular Fabry-Pérot Piel <-> Pleura):**
   * El pulso tarda `t_1 = (2 * z_pleura) / 1540` en ir a la pleura y volver a la lente del transductor (se dibuja la Línea Pleural en `z_pleura`).
   * La cara frontal del transductor tiene coeficiente de reflexión parcial hacia el paciente `R_sonda ≈ 0.35 - 0.45`. Esa fracción rebota de regreso hacia abajo, atraviesa de nuevo los músculos intercostales (atenuándose `A_pared = 10^(-2 * alpha * f * z_pleura / 20)`), rebota por segunda vez en el espejo pleural (`R_pleura = 0.999`) y llega a los cristales en `t_2 = 2 * t_1`, `t_3 = 3 * t_1`, `t_n = n * t_1`.
   * Como el *Scan Converter* convierte ciegamente tiempo en distancia (`z = 1540 * t / 2`), dibuja réplicas horizontales exactas de la línea pleural en:
     `z_LineaA(n) = n * z_pleura`  para `n = 2, 3, 4...`
     con amplitud `Amp_A(n) = Amp_pleura * (R_sonda * R_pleura * A_pared)^(n - 1)`.
   * *Propiedad cinemática:* Como el tiempo de ida y vuelta depende solo de la distancia vertical `z_pleura`, **las Líneas A NO se deslizan lateralmente** con la respiración.

2. **Física del Modo M: "Orilla de Playa" (*Seashore*) vs. "Código de Barras" (*Stratosphere*):**
   * Sea `S(x, z)` el campo complejo de micro-rugosidades sub-resolución de la superficie pleural visceral. En el instante `t`, la señal retrodispersada por reverberaciones difusas cortas debajo de `z_pleura` en la columna fija del cursor `x_0` depende de `S(x_0 - u_pleura(t), z)`.
   * **Arriba de la pleura (`z < z_pleura`):** Los músculos de la pared torácica tienen `u_pared(t) ≈ 0`. En columnas sucesivas `t_1, t_2, t_3...` del Modo M se muestrea siempre el mismo fasor de speckle -> **líneas horizontales laminares rectas ("las olas del mar")**.
   * **Debajo de la pleura (`z > z_pleura`) CON deslizamiento (`|v_slide(t)| > 0`):** En apenas `20 ms`, la pleura visceral se movió `~0.3 mm` (más que el ancho de correlación lateral del speckle), cambiando aleatoriamente la interferencia constructiva/destructiva en `x_0` -> cada columna vertical del Modo M tiene puntos brillantes y oscuros descorrelacionados de la columna anterior -> **textura arenosa granular ("la arena de la playa")**.
   * **Debajo de la pleura SIN deslizamiento (`v_slide(t) = 0`, Neumotórax):** La interfase aire-pleura parietal está inmóvil -> la fase de la reverberación permanece idéntica en `t_1, t_2, t_3...` -> la arena se transforma instantáneamente en **líneas horizontales continuas idénticas a las de arriba ("Código de Barras o Estratósfera")**.

3. **Líneas B (Trampa Acústica Resonante Hidro-Aérea / *Acoustic Waveguide Ring-Down*):**
   * Cuando un septo interlobulillar edematoso (`ancho w_septo ≈ 0.5 - 1.5 mm`, lleno de fluido `c_fluido = 1540 m/s`, `Z = 1.55 MRayls`) desemboca en la pleura flanqueado a izquierda, derecha y fondo por sacos alveolares aireados (`Z = 0.0004 MRayls`), se forma una **cavidad resonante acústica semi-abierta** con paredes laterales de reflexión interna total (`R = 99.9%`).
   * El pulso incidente entra por el "cuello" subpleural de la trampa en `x_b(t) = x_b0 + u_pleura(t)` y queda rebotando atrapado dentro del fluido intersticial a sus modos propios de resonancia (`f_res ≈ m * c_fluido / (2 * L_trampa)`). En cada oscilación interna, una pequeña fracción de energía escapa por el cuello hacia arriba en dirección al transductor durante cientos de microsegundos continuos (`t = 20 us hasta > 200 us`).
   * **Cuatro consecuencias físicas directas en el motor acústico:**
     1. El receptor escucha energía continua viniendo desde esa columna angular `x_b(t)` durante todo el período de recepción -> dibuja un **haz vertical hiperecogénico estrecho (o radial en sonda convexa/sectorial) que nace en `z_pleura` y llega hasta el borde inferior de la pantalla (`12 - 18 cm`) sin decaer** (compensado y realzado en profundidad por la rampa ascendente del `TGC`).
     2. Como el cuello de la trampa absorbió y desfasó el frente especular plano en `x_b(t)`, el rebote piel-pleura se rompe en esa columna -> **la Línea B borra matemáticamente las Líneas A allí donde las cruza**: `Mascara_Borrado_A(x) = 1.0 - clamp(Densidad_LineaB(x), 0.0, 1.0)`.
     3. Como la trampa es un septo anatómico real de la pleura visceral, su coordenada `x_b(t)` **viaja de izquierda a derecha exactamente con `u_pleura(t)`**.
     4. *Diferencia con Líneas Z / Cola de cometa corta:* Imperfecciones minúsculas superficiales resuenan con factor de calidad `Q` muy bajo (`decaimiento exponencial rápido tau < 15 us`), extinguiéndose en `1 - 2 cm` sin llegar al fondo ni borrar las Líneas A.

4. **Derrame Pleural y el "Signo del Sinusoide" en Modo M:**
   * Al acumularse líquido libre (`Z = 1.48 MRayls`, `alpha = 0.005 dB/cm/MHz`) entre pleura parietal (`z_parietal`, fija) y pleura visceral (`z_visceral(t)`, profunda), se abre una banda negra anecoica delimitada arriba por la pleura parietal, abajo por la línea pulmonar visceral brillante y a los lados por las dos sombras costales (**Signo del Cuadrilátero**).
   * En inspiración espontánea (`P_tp` aumenta), el pulmón flotante se insufla expandiendo su radio hacia afuera (hacia la pared costal), por lo que la distancia interpleural **disminuye en inspiración y aumenta en espiración**:
     `z_visceral(t) = z_parietal + Espesor_Derrame_Esp - Amplitud_Sinusoide * ( V(t) / Vt )`
     En el Modo M, la línea visceral profunda dibuja una onda sinusoidal suave acercándose a la superficie en cada inspiración (**Signo del Sinusoide**, que además confirma baja viscosidad del líquido para drenaje seguro).

5. **Consolidación Pulmonar (*Shred Sign* y Broncograma Aéreo Dinámico):**
   * Cuando los alvéolos de un segmento se llenan por completo de exudado/pus o colapsan sin aire, `Z_consolidacion` sube a `1.62 MRayls` -> **desaparece el espejo pleural** (`R` cae de `0.999` a `0.001`) y el ultrasonido penetra realmente dentro del pulmón mostrando textura parenquimatosa gris moteada idéntica al hígado (**hepatización pulmonar**).
   * Si la consolidación es no translobar, su frontera profunda irregular contra el pulmón profundo aún aireado forma una línea fracturada hiperbrillante con múltiples colas de cometa (**Signo del Borde Desgarrado o *Shred Sign***).
   * Dentro del tejido hepatizado, los bronquios subsegmentarios que aún contienen columnas o burbujas de aire brillan como puntos o ramificaciones blancas lineales (**broncograma aéreo**):
     * Si el bronquio proximal está obstruido (atelectasia obstructiva): los puntos blancos están **inmóviles (`estáticos`)**.
     * Si el bronquio está permeable (neumonía comunitaria/nosocomial): con cada inspiración (`Flujo(t) > 0`), las burbujas de aire avanzan centrífugamente `> 1 mm` hacia la periferia y retroceden en espiración (**broncograma aéreo dinámico**, `94%` específico de neumonía frente a atelectasia reabsortiva).

---

## BLOQUE 4: MODELO MATEMÁTICO COMPUTACIONAL (ECUACIONES DISCRETAS 2D + TIEMPO)

Sea una grilla espacial de imagen con ancho lateral `X ∈ [0, W_cm]` (`N_x = 256` líneas acústicas, ej. `W_cm = 5.0 cm`) y profundidad axial `Z ∈ [0, D_cm]` (`N_z = 400` muestras radiales, ej. `D_cm = 12.0 cm`), evaluada a pasos temporales `t_k = k * dt`:

1. **Activación Muscular Respiratoria Asimétrica (`Relación I:E = 1 : 2`):**
   Sea `tau = mod(t, T_ciclo) / T_ciclo` la fase respiratoria normalizada en `[0, 1)` y `f_insp = T_insp / T_ciclo` (ej. `0.34`):
   * Si `tau < f_insp` (Inspiración): `s = tau / f_insp`; `Pulso_resp(tau) = sin(pi * (s ^ 0.85)) ^ 1.2`
   * Si `tau >= f_insp` (Espiración relajada exponencial): `Pulso_resp(tau) = 0.0` (en ventilación espontánea pasiva)

2. **Integración Numérica de Volumen `V(t)` y Cinemática Pleural `u_pleura(t)`:**
   Resolviendo en cada paso `dt`:
   `Flujo(t) = ( P_vent(t) + P_mus(t) - (V(t) / C_rs) - PEEP ) / R_aw`
   `V(t + dt) = max(0.0, V(t) + Flujo(t) * dt)`
   `P_pl(t) = P_pl_0 + (V(t) / C_cw) - P_mus(t)`
   `u_pleura_cm(t) = G_zona * 1.20 * (V(t) / 0.50) + Mascara_Adosamiento * 0.05 * sin(2 * pi * (FC / 60.0) * t)^8`

3. **Máscara de Transmisión de Sombra Costal `T_costillas(x, z, t)`:**
   Con centros costales `x_c1(t) = 0.95 - 0.08 * (V(t)/0.5)` cm y `x_c2(t) = 4.05 + 0.08 * (V(t)/0.5)` cm, radio costal `r_rib = 0.62 cm` y profundidad cortical `z_rib(x) = 1.55 + 0.35 * ((x - x_ci)/r_rib)^2`:
   Para toda columna `x` donde `|x - x_ci| < r_rib`:
   * Superficie cortical brillante en `z ≈ z_rib(x)`: `Eco_cortical(x, z) = 1.4 * exp(-((z - z_rib(x)) / 0.045)^2)`
   * Factor multiplicativo de sombra para `z > z_rib(x)`: `T_sombra(x, z) = 0.025 + 0.975 * (1.0 - Mascara_Hueso(x))`

4. **Ecuación Vectorizada de la Envolvente Acústica `I_raw(x, z, t)` por Cuadro:**
   `I_raw(x, z, t) = T_sombra(x, z) * [ I_pared(x, z) + I_pleura(x, z) + I_derrame_consol(x, z, t) + (1 - B_mask(x, t)) * I_LineasA(x, z) + I_LineasB(x, z, t) + I_SpeckleDeslizante(x - u_pleura(t), z) ]`
   Seguido de convolución separable `PSF(sigma_z, sigma_x(z))`, multiplicación por rampa exponencial `TGC(z)` y compresión logarítmica a `[0, 255]`:
   `Imagen_dB = 20.0 * log10( max(I_psf * TGC(z), 1e-5) / I_max_ref )`
   `Pixel_8bit = clip( ((Imagen_dB + DR_dB) / DR_dB) * 255.0, 0, 255 )`

---

## BLOQUE 5: CÓDIGOS COMPLETOS Y MODULARES EN PYTHON PARA SIMULACIÓN

El siguiente sistema completo en Python implementa los **4 módulos acoplados** (`Fisiología de Presión Negativa` + `Anatomía Costal/Pleural` + `Motor Acústico Raymarching Vectorizado con Smart B-line` + `Muestreador Real de Modo M y Monitor Clínico`). Se puede guardar como un único script `simulador_ecografia_pulmonar.py` o separar en los 4 archivos indicados y corre directamente con `numpy`, `scipy` y `matplotlib`.

```python
"""
SIMULADOR FISICO-MATEMATICO DE ECOGRAFIA PULMONAR Y MECANICA DE PRESION NEGATIVA
Arquitectura modular de referencia para motor clinico Mindray TE7 (Preset Lung)
Requiere: pip install numpy scipy matplotlib
"""

from dataclasses import dataclass, field
from typing import Dict, List, Tuple
import numpy as np
from scipy.ndimage import gaussian_filter1d
import matplotlib.pyplot as plt
from matplotlib.gridspec import GridSpec


# ==============================================================================
# MODULO 1: fisiologia_respiratoria.py
# Motor diferencial de presion pleural negativa, flujo, volumen y cinematica
# ==============================================================================

@dataclass
class RespiratoryConfig:
    mode: str = "SPONTANEOUS_NORMAL"  # SPONTANEOUS_NORMAL | NEGATIVE_PRESSURE_DISTRESS | MECHANICAL_VENT
    rr_bpm: float = 16.0              # Frecuencia respiratoria (ciclos/min)
    hr_bpm: float = 78.0              # Frecuencia cardiaca para Lung Pulse (latidos/min)
    ie_insp_fraction: float = 0.35    # Fraccion inspiratoria del ciclo (rel. I:E ~ 1:1.85)
    compliance_lung_l_cmh2o: float = 0.18
    compliance_chest_l_cmh2o: float = 0.20
    resistance_aw_cmh2o_ls: float = 3.5
    p_pl_baseline_cmh2o: float = -5.0
    pmus_peak_cmh2o: float = 8.5      # Esfuerzo inspiratorio diafragmatico
    peep_cmh2o: float = 0.0
    p_insp_vent_cmh2o: float = 0.0    # Presion inspiratoria si esta en VM
    zone_sliding_gain: float = 1.0    # 0.3 apex, 1.0 medio, 1.7 basal


class RespiratoryMechanicsEngine:
    def __init__(self, cfg: RespiratoryConfig):
        self.cfg = cfg
        self.volume_l = 0.0

    def reset(self):
        self.volume_l = 0.0

    def step(self, t_sec: float, dt_sec: float) -> Dict[str, float]:
        c = self.cfg
        t_cycle = 60.0 / max(c.rr_bpm, 1.0)
        phase = (t_sec % t_cycle) / t_cycle

        # Distensibilidad total en serie del sistema respiratorio
        inv_crs = (1.0 / c.compliance_lung_l_cmh2o) + (1.0 / c.compliance_chest_l_cmh2o)
        c_rs = 1.0 / inv_crs

        # Generacion de presion muscular (negativa pleural) o presion de ventilador
        if phase < c.ie_insp_fraction:
            s = phase / c.ie_insp_fraction
            insp_wave = (np.sin(np.pi * (s ** 0.85))) ** 1.15
        else:
            insp_wave = 0.0

        if c.mode in ("SPONTANEOUS_NORMAL", "NEGATIVE_PRESSURE_DISTRESS"):
            p_mus = c.pmus_peak_cmh2o * insp_wave
            p_vent = c.peep_cmh2o
        else:  # MECHANICAL_VENT (paciente sedado pasivo: P_mus = 0)
            p_mus = 0.0
            p_vent = c.peep_cmh2o + c.p_insp_vent_cmh2o * (1.0 - np.exp(-5.0 * (phase / max(c.ie_insp_fraction, 0.01)))) if phase < c.ie_insp_fraction else c.peep_cmh2o

        # Ecuacion diferencial de movimiento: Flujo = (P_motriz - P_elastica) / R_aw
        p_elastic = self.volume_l / c_rs
        driving_pressure = (p_vent - c.peep_cmh2o) + p_mus
        flow_ls = (driving_pressure - p_elastic) / max(c.resistance_aw_cmh2o_ls, 0.5)

        self.volume_l = max(0.0, self.volume_l + flow_ls * dt_sec)

        # Particion fisiologica real de presiones (cmH2O)
        peep_pleural_shift = 0.45 * c.peep_cmh2o
        p_pl = c.p_pl_baseline_cmh2o + peep_pleural_shift + (self.volume_l / c.compliance_chest_l_cmh2o) - p_mus
        p_alv = p_vent - (c.resistance_aw_cmh2o_ls * flow_ls)
        p_tp = p_alv - p_pl

        # Desplazamiento tangencial craneo-caudal de la pleura visceral (cm)
        u_resp_cm = c.zone_sliding_gain * 1.15 * (self.volume_l / 0.50)

        # Latido cardiaco transmitido (Lung Pulse, amplitud ~0.5 mm)
        cardiac_phase = (t_sec * (c.hr_bpm / 60.0)) % 1.0
        cardiac_kick = np.exp(-((cardiac_phase - 0.15) / 0.045) ** 2)

        # Fraccion de engrosamiento diafragmatico y diametro relativo de VCI acoplado
        diaphragm_thick_mm = 2.0 * (1.0 + 0.42 * (p_mus / 10.0))
        if c.mode != "MECHANICAL_VENT":
            # Succion venosa por presion pleural negativa -> colapso inspiratorio
            ivc_diam_cm = np.clip(1.85 + 0.045 * (p_pl - c.p_pl_baseline_cmh2o), 0.35, 2.50)
        else:
            # Bloqueo de retorno por presion pleural positiva -> distension inspiratoria
            ivc_diam_cm = np.clip(1.55 + 0.085 * (p_pl - c.p_pl_baseline_cmh2o), 0.50, 2.60)

        return {
            "t": t_sec,
            "phase": phase,
            "p_mus": p_mus,
            "p_vent": p_vent,
            "p_pl": p_pl,
            "p_alv": p_alv,
            "p_tp": p_tp,
            "flow_ls": flow_ls,
            "volume_ml": self.volume_l * 1000.0,
            "u_resp_cm": u_resp_cm,
            "cardiac_kick": cardiac_kick,
            "diaphragm_thick_mm": diaphragm_thick_mm,
            "ivc_diam_cm": ivc_diam_cm,
        }


# ==============================================================================
# MODULO 2: anatomia_torax_campo.py
# Geometria 2D de pared costal, Signo del Murcielago, septos y patologia pleural
# ==============================================================================

@dataclass
class LungPathologyScenario:
    name: str = "Perfil A Normal"
    pleural_depth_cm: float = 2.20
    sliding_enabled: bool = True
    lung_pulse_enabled: bool = True
    pneumothorax: bool = False
    lung_point_active: bool = False     # Borde parcial de neumotorax que entra en inspiracion
    b_line_positions_cm: List[float] = field(default_factory=list)  # Posiciones en reposo sobre pleura visceral
    b_line_coalescent_level: float = 0.0  # 0.0 a 1.0 (edema alveolar / pulmon blanco)
    effusion_thickness_cm: float = 0.0    # Derrame pleural anecoico
    consolidation_active: bool = False    # Hepatizacion tisular subpleural
    dynamic_air_bronchogram: bool = False # Burbujas moviles inspiratorias en bronquios


class ThoraxAnatomyField:
    def __init__(self, width_cm: float = 5.2, depth_cm: float = 12.0, nx: int = 256, nz: int = 400):
        self.width_cm = width_cm
        self.depth_cm = depth_cm
        self.nx = nx
        self.nz = nz
        self.x = np.linspace(0.0, width_cm, nx)
        self.z = np.linspace(0.0, depth_cm, nz)
        self.dx = width_cm / nx
        self.dz = depth_cm / nz

        # Semilla determinista para textura muscular fija vs textura pleural movil
        rng = np.random.default_rng(42)
        # Speckle complejo Rayleigh pre-generado en tira larga (15 cm) para desplazamiento suave sin saltos
        self.strip_nx = int(16.0 / self.dx)
        sc_i = gaussian_filter1d(rng.standard_normal((nz, self.strip_nx)), sigma=1.1, axis=0)
        sc_q = gaussian_filter1d(rng.standard_normal((nz, self.strip_nx)), sigma=1.1, axis=0)
        sc_i = gaussian_filter1d(sc_i, sigma=1.4, axis=1)
        sc_q = gaussian_filter1d(sc_q, sigma=1.4, axis=1)
        self.visceral_rayleigh_strip = np.sqrt(sc_i ** 2 + sc_q ** 2)
        self.visceral_rayleigh_strip /= np.mean(self.visceral_rayleigh_strip)

        # Textura fija de pared toracica (musculos intercostales estriados horizontalmente)
        w_i = gaussian_filter1d(rng.standard_normal((nz, nx)), sigma=0.9, axis=0)
        w_q = gaussian_filter1d(rng.standard_normal((nz, nx)), sigma=0.9, axis=0)
        w_i = gaussian_filter1d(w_i, sigma=3.8, axis=1)
        w_q = gaussian_filter1d(w_q, sigma=3.8, axis=1)
        self.chest_wall_speckle = np.sqrt(w_i ** 2 + w_q ** 2)
        self.chest_wall_speckle /= np.mean(self.chest_wall_speckle)

    def sample_visceral_speckle(self, shift_cm: float) -> np.ndarray:
        """Extrae una ventana de ancho nx desplazada sub-pixelmente segun u_pleura(t)."""
        base_offset = (self.strip_nx // 2) - (self.nx // 2)
        exact_idx = base_offset - (shift_cm / self.dx)
        i0 = int(np.floor(exact_idx))
        frac = exact_idx - i0
        i0 = np.clip(i0, 0, self.strip_nx - self.nx - 2)
        s0 = self.visceral_rayleigh_strip[:, i0:i0 + self.nx]
        s1 = self.visceral_rayleigh_strip[:, i0 + 1:i0 + 1 + self.nx]
        return (1.0 - frac) * s0 + frac * s1

    def compute_rib_geometry(self, volume_ml: float, z_pleura: float) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Calcula arcos corticales de costilla sup/inf y mascara 2D de sombra acustica (Bat Sign)."""
        # Leve apertura intercostal inspiratoria (asa de balde)
        bucket_shift = 0.09 * (volume_ml / 500.0)
        rib_centers = [0.85 - bucket_shift, self.width_cm - 0.85 + bucket_shift]
        rib_radius = 0.65
        z_rib_apex = max(0.75, z_pleura - 0.52)  # Regla anatomica: costilla 0.5 cm mas superficial que pleura

        rib_cortex_echo = np.zeros((self.nz, self.nx), dtype=np.float32)
        shadow_transmission = np.ones((self.nz, self.nx), dtype=np.float32)
        intercostal_window_mask = np.ones(self.nx, dtype=np.float32)

        Z_grid = self.z[:, None]
        for xc in rib_centers:
            rel_x = (self.x - xc) / rib_radius
            in_rib = np.abs(rel_x) <= 1.0
            rib_edge_smooth = np.clip((1.05 - np.abs(rel_x)) * 5.0, 0.0, 1.0)
            intercostal_window_mask *= (1.0 - rib_edge_smooth)

            z_curve = z_rib_apex + 0.38 * (np.clip(rel_x, -1.2, 1.2) ** 2)
            cortex_band = np.exp(-((Z_grid - z_curve[None, :]) / 0.055) ** 2) * rib_edge_smooth[None, :]
            rib_cortex_echo += 2.6 * cortex_band

            # Sombra acustica limpia debajo del periostio costal (transmision residual ~2.5%)
            behind_rib = 1.0 / (1.0 + np.exp(-(Z_grid - (z_curve[None, :] + 0.05)) / 0.04))
            shadow_transmission *= (1.0 - 0.975 * behind_rib * rib_edge_smooth[None, :])

        return rib_cortex_echo, shadow_transmission, np.clip(intercostal_window_mask, 0.0, 1.0)


# ==============================================================================
# MODULO 3: motor_acustico_pulmonar.py
# Sintesis Modo B Mindray TE7 (Preset Lung: iBeam Off, iClear Off) + Smart B-line
# ==============================================================================

class LungUltrasoundAcousticEngine:
    def __init__(self, field_2d: ThoraxAnatomyField, freq_mhz: float = 5.0, dynamic_range_db: float = 58.0):
        self.f = field_2d
        self.freq_mhz = freq_mhz
        self.dynamic_range_db = dynamic_range_db
        self.focus_depth_cm = 2.2

    def render_frame(self, resp_state: Dict[str, float], sc: LungPathologyScenario) -> Tuple[np.ndarray, Dict[str, float]]:
        nx, nz = self.f.nx, self.f.nz
        Z = self.f.z[:, None]
        X = self.f.x[None, :]
        zp = sc.pleural_depth_cm

        # 1. Geometria costal y mascara de sombra (Signo del Murcielago)
        rib_echo, rib_shadow, window_mask_1d = self.f.compute_rib_geometry(resp_state["volume_ml"], zp)

        # 2. Pared toracica estratificada (piel, grasa hipoecoica, fascias intercostales)
        wall_mask = (Z < zp).astype(np.float32)
        fascia_lines = (
            0.75 * np.exp(-((Z - 0.15) / 0.04) ** 2)
            + 0.42 * np.exp(-((Z - 0.85) / 0.05) ** 2)
            + 0.38 * np.exp(-((Z - (zp - 0.55)) / 0.05) ** 2)
        )
        muscle_backscatter = 0.24 * self.f.chest_wall_speckle * (0.65 + 0.35 * np.sin(Z * 14.0) ** 2)
        img_linear = wall_mask * (muscle_backscatter + fascia_lines) + rib_echo

        # 3. Cinematica pleural (Lung Sliding + Lung Pulse + Lung Point)
        contact_mask_1d = np.ones(nx, dtype=np.float32)
        if sc.pneumothorax:
            if sc.lung_point_active:
                # En inspiracion (P_tp sube), el pulmon parcialmente colapsado entra desde x = 0 hasta cruzar el centro
                x_front = 1.65 + 0.28 * (resp_state["p_tp"] - 5.0)
                contact_mask_1d = 1.0 / (1.0 + np.exp(-(self.f.x - x_front) / 0.07))
                # En este modelo x < x_front tiene contacto pulmonar; x > x_front es camara de aire libre
                contact_mask_1d = 1.0 - contact_mask_1d
            else:
                contact_mask_1d[:] = 0.0

        u_slide = resp_state["u_resp_cm"] if sc.sliding_enabled else 0.0
        u_pulse = 0.055 * resp_state["cardiac_kick"] if sc.lung_pulse_enabled else 0.0
        total_visceral_shift_cm = u_slide + u_pulse

        shifted_speckle = self.f.sample_visceral_speckle(total_visceral_shift_cm)
        static_speckle = self.f.sample_visceral_speckle(0.0)
        # Donde hay contacto pleural el speckle se desliza; donde hay neumotorax queda congelado
        subpleural_speckle = (
            contact_mask_1d[None, :] * shifted_speckle
            + (1.0 - contact_mask_1d[None, :]) * static_speckle
        )

        # 4. Derrame pleural vs Pleuras adosadas
        if sc.effusion_thickness_cm > 0.05:
            # Expansion pulmonar inspiratoria acerca la pleura visceral a la parietal (Signo del Sinusoide)
            sinusoid_delta = 0.42 * min(sc.effusion_thickness_cm * 0.45, 0.8) * (resp_state["volume_ml"] / 500.0)
            z_visceral = zp + max(0.15, sc.effusion_thickness_cm - sinusoid_delta)
        else:
            z_visceral = zp

        # Linea pleural parietal y visceral
        parietal_line = 2.35 * np.exp(-((Z - zp) / 0.055) ** 2) * window_mask_1d[None, :]
        img_linear += parietal_line
        if z_visceral > zp + 0.08:
            visceral_line = 2.10 * np.exp(-((Z - z_visceral) / 0.06) ** 2) * window_mask_1d[None, :]
            img_linear += visceral_line

        # 5. Resonadores moviles de Lineas B (solo pueden existir donde las pleuras se tocan o desde pleura visceral)
        b_beam_profile_1d = np.zeros(nx, dtype=np.float32)
        if not sc.consolidation_active:
            for xb0 in sc.b_line_positions_cm:
                xb_now = xb0 + total_visceral_shift_cm
                b_beam_profile_1d += np.exp(-((self.f.x - xb_now) / 0.11) ** 2)

            if sc.b_line_coalescent_level > 0.01:
                b_beam_profile_1d += sc.b_line_coalescent_level * (0.65 + 0.35 * subpleural_speckle[int(zp / self.f.dz), :])

            b_beam_profile_1d *= contact_mask_1d * window_mask_1d
            b_erase_a_mask = np.clip(b_beam_profile_1d, 0.0, 1.0)

            # Rayos laser verticales ring-down desde z_visceral hasta el fondo sin atenuarse
            below_visceral = (Z >= z_visceral).astype(np.float32)
            ring_modulation = 0.72 + 0.28 * subpleural_speckle * (0.75 + 0.25 * np.sin((Z - z_visceral) * 36.0))
            b_lines_2d = 1.45 * b_beam_profile_1d[None, :] * below_visceral * ring_modulation

            # 6. Tren de Reverberacion de Lineas A (borradas matematicamente donde cruza una Linea B)
            a_lines_2d = np.zeros_like(img_linear)
            for n_bounce in range(2, 6):
                z_an = n_bounce * z_visceral
                if z_an < self.f.depth_cm:
                    amp_n = 1.55 * (0.48 ** (n_bounce - 1))
                    band_a = amp_n * np.exp(-((Z - z_an) / (0.065 * n_bounce ** 0.4)) ** 2)
                    a_lines_2d += band_a * (0.65 + 0.35 * subpleural_speckle)

            a_lines_2d *= ((1.0 - 0.92 * b_erase_a_mask) * window_mask_1d)[None, :]

            # Fondo difuso de reverberacion subpleural (genera la "arena" en Modo M cuando se mueve)
            subpleural_haze = 0.16 * below_visceral * subpleural_speckle * np.exp(-(Z - z_visceral) / 5.5)
            if sc.effusion_thickness_cm > 0.05:
                # Refuerzo acustico posterior tras el liquido pleural anecoico
                subpleural_haze *= 1.65

            img_linear += a_lines_2d + b_lines_2d + subpleural_haze * window_mask_1d[None, :]

        else:
            # 7. Consolidacion Pulmonar (Hepatizacion tisular + Shred Sign + Broncograma Aereo Dinamico)
            z_shred_border = z_visceral + 3.6 + 0.35 * np.sin(self.f.x * 5.5) + 0.20 * np.cos(self.f.x * 13.0)
            in_consol = ((Z >= z_visceral) & (Z <= z_shred_border[None, :])).astype(np.float32)
            hepatized_tissue = 0.42 * subpleural_speckle * in_consol * window_mask_1d[None, :]

            # Borde profundo desgarrado (Shred Sign) con pequenas colas de cometa
            shred_line = 1.95 * np.exp(-((Z - z_shred_border[None, :]) / 0.09) ** 2) * window_mask_1d[None, :]
            deep_tails = 0.38 * ((Z > z_shred_border[None, :]).astype(np.float32)) * np.exp(-(Z - z_shred_border[None, :]) / 1.8) * subpleural_speckle

            # Broncograma aereo puntual/ramificado (estatico vs centrifugo dinamico en inspiracion)
            bronch_shift_z = 0.32 * (resp_state["volume_ml"] / 500.0) if sc.dynamic_air_bronchogram else 0.0
            bronch_echo = np.zeros_like(img_linear)
            for (bx, bz) in [(2.1, zp + 1.1), (2.5, zp + 1.8), (2.8, zp + 1.4), (3.1, zp + 2.4), (2.3, zp + 2.7)]:
                bronch_echo += 2.2 * np.exp(-(((X - (bx + 0.3 * total_visceral_shift_cm)) / 0.07) ** 2 + ((Z - (bz + bronch_shift_z)) / 0.06) ** 2))

            img_linear += hepatized_tissue + shred_line + deep_tails * window_mask_1d[None, :] + bronch_echo * in_consol

        # 8. Aplicar sombra acustica costal limpia, PSF lateral fuera de foco, curva TGC y compresion dB
        img_linear *= rib_shadow
        img_psf = gaussian_filter1d(img_linear, sigma=1.15, axis=1)

        # Curva TGC Mindray Lung: compensa profundidad mantendo lineas B firmes hasta el fondo
        tgc_curve = 0.85 + 0.75 * (self.f.z / self.f.depth_cm) ** 1.1
        img_amplified = img_psf * tgc_curve[:, None]

        ref_white = 2.45
        img_db = 20.0 * np.log10(np.maximum(img_amplified, 1e-5) / ref_white)
        img_uint8 = np.clip(((img_db + self.dynamic_range_db) / self.dynamic_range_db) * 255.0, 0, 255).astype(np.uint8)

        # 9. Algoritmo cuantitativo estilo Mindray Smart B-line sobre el espacio intercostal libre
        valid_pleura_cols = window_mask_1d > 0.65
        active_b_cols = (b_beam_profile_1d > 0.42) & valid_pleura_cols
        b_area_percent = 100.0 * np.sum(active_b_cols) / max(np.sum(valid_pleura_cols), 1)
        # Conteo de picos discretos de Lineas B
        peaks = np.where((b_beam_profile_1d[1:-1] > 0.45) &
                         (b_beam_profile_1d[1:-1] >= b_beam_profile_1d[:-2]) &
                         (b_beam_profile_1d[1:-1] > b_beam_profile_1d[2:]))[0]
        smart_b_count = int(len(peaks)) if sc.b_line_coalescent_level < 0.55 else max(int(round(b_area_percent / 15.0)), 5)

        return img_uint8, {
            "smart_b_count": smart_b_count,
            "smart_b_area_pct": b_area_percent,
            "z_visceral_cm": z_visceral,
        }


# ==============================================================================
# MODULO 4: modo_m_y_monitor_lus.py
# Muestreador Ring-Buffer de Modo M + Generador de Monitor Comparativo UCI
# ==============================================================================

def run_clinical_scenario_simulation(
    resp_cfg: RespiratoryConfig,
    scenario: LungPathologyScenario,
    duration_sec: float = 6.0,
    fps_m_mode: int = 60,
) -> Dict[str, np.ndarray]:
    """Corre la simulacion temporal acumulando el Modo M real desde la linea central x_cursor."""
    field_2d = ThoraxAnatomyField()
    resp_engine = RespiratoryMechanicsEngine(resp_cfg)
    us_engine = LungUltrasoundAcousticEngine(field_2d)

    dt = 1.0 / fps_m_mode
    n_steps = int(duration_sec * fps_m_mode)
    cursor_col = field_2d.nx // 2  # Cursor M en el centro exacto del espacio intercostal

    m_mode_buffer = np.zeros((field_2d.nz, n_steps), dtype=np.uint8)
    t_hist, ppl_hist, vol_hist = np.zeros(n_steps), np.zeros(n_steps), np.zeros(n_steps)
    last_b_frame = None
    last_metrics = {}

    for k in range(n_steps):
        t_now = k * dt
        r_state = resp_engine.step(t_now, dt)
        b_frame, metrics = us_engine.render_frame(r_state, scenario)

        m_mode_buffer[:, k] = b_frame[:, cursor_col]
        t_hist[k] = t_now
        ppl_hist[k] = r_state["p_pl"]
        vol_hist[k] = r_state["volume_ml"]

        # Guardar cuadro Modo B en pico inspiratorio para visualizacion optima
        if k == int(0.62 * n_steps) or last_b_frame is None:
            last_b_frame = b_frame.copy()
            last_metrics = metrics

    return {
        "b_frame": last_b_frame,
        "m_mode": m_mode_buffer,
        "t": t_hist,
        "p_pl": ppl_hist,
        "vol_ml": vol_hist,
        "cursor_x_cm": field_2d.x[cursor_col],
        "width_cm": field_2d.width_cm,
        "depth_cm": field_2d.depth_cm,
        "metrics": last_metrics,
    }


def plot_mindray_te7_lung_monitor(sim_out: Dict[str, np.ndarray], title: str, save_path: str = None):
    """Renderiza el layout vertical estilo Mindray TE7: Modo B arriba, Modo M al medio y Presion Pleural abajo."""
    fig = plt.figure(figsize=(7.5, 10.5), facecolor="#0E1116")
    gs = GridSpec(3, 1, height_ratios=[1.35, 1.05, 0.65], hspace=0.26)

    # Panel 1: Modo B con cursor M verde y telemetria Smart B-line
    ax_b = fig.add_subplot(gs[0])
    ax_b.imshow(
        sim_out["b_frame"],
        cmap="gray",
        vmin=0,
        vmax=255,
        extent=[0, sim_out["width_cm"], sim_out["depth_cm"], 0],
        aspect="auto",
    )
    ax_b.axvline(sim_out["cursor_x_cm"], color="#00E676", linestyle="--", linewidth=1.3, label="Cursor M")
    m = sim_out["metrics"]
    telemetry = (
        f"Mindray TE7 | Preset: Lung (iBeam OFF / iClear OFF)\n"
        f"Smart B-line: {m['smart_b_count']} lineas  |  Area B: {m['smart_b_area_pct']:.1f}%"
    )
    ax_b.text(0.12, 1.15, telemetry, color="#D7E0EA", fontsize=8.5, family="monospace",
              bbox=dict(boxstyle="round,pad=0.3", facecolor="#14181F", alpha=0.82, edgecolor="#313A4B"))
    ax_b.set_title(title, color="#F5F8FA", fontsize=11, fontweight="bold", pad=8)
    ax_b.set_ylabel("Profundidad (cm)", color="#C8D6E5")
    ax_b.tick_params(colors="#C8D6E5")

    # Panel 2: Trazo Modo M emergente (Seashore / Barcode / Lung Point / Sinusoid)
    ax_m = fig.add_subplot(gs[1])
    ax_m.imshow(
        sim_out["m_mode"],
        cmap="gray",
        vmin=0,
        vmax=255,
        extent=[sim_out["t"][0], sim_out["t"][-1], sim_out["depth_cm"], 0],
        aspect="auto",
    )
    ax_m.set_ylabel("Modo M (cm)", color="#C8D6E5")
    ax_m.tick_params(colors="#C8D6E5")

    # Panel 3: Curvas fisiologicas sincronizadas de Presion Pleural (cmH2O) y Volumen (mL)
    ax_p = fig.add_subplot(gs[2], facecolor="#14181F")
    ax_p.plot(sim_out["t"], sim_out["p_pl"], color="#00E5FF", linewidth=1.8, label="P_pleural (cmH2O)")
    ax_p.set_ylabel("P_pl (cmH2O)", color="#00E5FF", fontsize=9)
    ax_p.set_xlabel("Tiempo (segundos)", color="#C8D6E5")
    ax_p.tick_params(axis="y", labelcolor="#00E5FF")
    ax_p.tick_params(axis="x", colors="#C8D6E5")
    ax_p.grid(True, color="#262D3A", linestyle=":", linewidth=0.7)

    ax_v = ax_p.twinx()
    ax_v.plot(sim_out["t"], sim_out["vol_ml"], color="#00E676", linewidth=1.4, alpha=0.85, label="Volumen (mL)")
    ax_v.set_ylabel("Volumen (mL)", color="#00E676", fontsize=9)
    ax_v.tick_params(axis="y", labelcolor="#00E676")

    if save_path:
        plt.savefig(save_path, dpi=160, bbox_inches="tight", facecolor=fig.get_facecolor())
    else:
        plt.show()


if __name__ == "__main__":
    # Ejemplo de ejecucion directa: Edema intersticial en esfuerzo inspiratorio negativo vs Neumotorax con Lung Point
    cfg_spont = RespiratoryConfig(mode="SPONTANEOUS_NORMAL", rr_bpm=16.0, pmus_peak_cmh2o=9.0)
    sc_b_profile = LungPathologyScenario(
        name="Perfil B - Edema Intersticial (4 Lineas B moviles)",
        b_line_positions_cm=[1.75, 2.35, 2.95, 3.55],
    )
    out = run_clinical_scenario_simulation(cfg_spont, sc_b_profile, duration_sec=6.0)
    plot_mindray_te7_lung_monitor(out, title=sc_b_profile.name)
```

---

## BLOQUE 6: TABLA PARAMÉTRICA DE LOS 6 ESCENARIOS CLÍNICOS CRÍTICOS EN UCI

Usando exactamente las dos clases de configuración del código anterior (`RespiratoryConfig` y `LungPathologyScenario`), estos son los parámetros exactos para reproducir y validar los **6 síndromes torácicos cardinales**:

| # | Escenario Clínico UCI | Configuración Fisiológica (`RespiratoryConfig`) | Configuración Anatómica (`LungPathologyScenario`) | Resultado Exacto que Emerge en el Monitor (`Modo B + Modo M + Smart B-line`) |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Pulmón Sano en Respiración Espontánea (`Perfil A`)** | `mode="SPONTANEOUS_NORMAL"`, `pmus_peak=8.5 cmH2O` (`P_pl` oscila `-5.0 a -8.8 cmH2O`) | `sliding_enabled=True`, `pneumothorax=False`, `b_line_positions_cm=[]` | *Bat Sign* nítido, pleura a `2.2 cm`, Líneas A fijas a `4.4, 6.6, 8.8 cm`; en Modo M **Signo de la Orilla de Playa** con finas pausas fisiológicas al final de cada espiración; `Smart B-line = 0`. |
| **2** | **Edema Pulmonar / Distrés por Presión Negativa (`Perfil B`)** | `mode="NEGATIVE_PRESSURE_DISTRESS"`, `rr_bpm=28`, `pmus_peak=24.0 cmH2O` (`P_pl` cae a `-22 cmH2O`) | `b_line_positions_cm=[1.7, 2.2, 2.7, 3.2, 3.7]`, `b_line_coalescent_level=0.35` | Haces láser verticales que van y vienen rápido con el esfuerzo inspiratorio, **borran por completo las Líneas A**, colapsan la VCI y disparan `Smart B-line >= 5` (`Área B > 45%`, semáforo rojo). |
| **3** | **Neumotórax Parcial con `Lung Point` (`Perfil A'`)** | `mode="SPONTANEOUS_NORMAL"`, `pmus_peak=11.0 cmH2O` | `pneumothorax=True`, `lung_point_active=True`, `b_line_positions_cm=[2.1]` | En espiración toda la pleura está quieta (**Código de Barras / Estratósfera** en Modo M); en cada pico de presión negativa inspiratoria el pulmón entra desde la izquierda cruzando el cursor central (**transición brusca Estratósfera -> Orilla de Playa + 1 Línea B = Lung Point**). |
| **4** | **Derrame Pleural en Ventilación Mecánica** | `mode="MECHANICAL_VENT"`, `peep=8.0`, `p_insp_vent=14.0` (`P_pl` sube a `+3.2 cmH2O`) | `effusion_thickness_cm=1.80` | Espacio negro anecoico entre `2.2 y 4.0 cm` con refuerzo posterior (**Signo del Cuadrilátero**); en Modo M la pleura visceral dibuja el **Signo del Sinusoide** subiendo hacia la pared costal en cada insuflación del ventilador. |
| **5** | **Neumonía Lobar con Broncograma Aéreo Dinámico (`Perfil C`)** | `mode="SPONTANEOUS_NORMAL"`, `rr_bpm=22`, `compliance_lung=0.09` | `consolidation_active=True`, `dynamic_air_bronchogram=True` | Desaparece el espejo pleural: parénquima gris hepatizado hasta `~5.8 cm` terminado en borde irregular brillante (**Shred Sign**) y ecos puntiformes blancos intrabronquiales que avanzan `3 mm` hacia abajo en cada inspiración. |
| **6** | **Atelectasia Obstructiva / Intubación Selectiva (`Lung Pulse`)** | `rr_bpm=14`, `hr_bpm=96` (flujo local abolido en hemitórax excluido) | `sliding_enabled=False`, `lung_pulse_enabled=True`, `pneumothorax=False` | Sin deslizamiento respiratorio, pero en el Modo M el Código de Barras es interrumpido cada `0.625 s` (`96 lpm`) por columnas verticales de arena sincronizadas con el QRS (**Lung Pulse**, descartando neumotórax). |

---

## BLOQUE 7: PUENTE DIRECTO DE PYTHON A SHADERS `WEBGL2 / GLSL` (MINDRAY TE7 A 60 FPS)

La arquitectura vectorizada en `NumPy` del Bloque 5 fue diseñada deliberadamente sin bucles `for` espaciales por píxel para que su traducción al motor web en tiempo real del **Mindray TE7** sea **1 a 1**:

1. **`RespiratoryMechanicsEngine` -> `TypeScript` en CPU (`< 0.05 ms` por frame):**
   Corre exactamente las mismas 12 líneas algebraicas en cada `requestAnimationFrame(dt)`, inyectando `u_resp_cm`, `cardiac_kick`, `p_pl`, `volume_ml` e `ivc_diam_cm` como variables `uniform float` compartidas tanto por el shader pulmonar como por el shader cardíaco/VCI (garantizando coherencia hemodinámica total en el paciente virtual).
2. **`visceral_rayleigh_strip` -> Textura 2D `WebGLTexture` (`REPEAT` horizontal):**
   En lugar de `sample_visceral_speckle()` interpolando índices en CPU, en `GLSL` basta desplazar la coordenada `UV.x` de lectura de textura con filtrado bilineal nativo de hardware:
   `float sp = texture(uVisceralSpeckleTex, vec2(uv.x - uPleuralShiftNorm, uv.y)).r;`
   obteniendo *lung sliding* sub-píxel sedoso a `60 FPS` con costo cero.
3. **Ecuaciones Vectorizadas de `render_frame()` -> Un único `Fragment Shader` Polar/Lineal:**
   Cada píxel `(x, z)` evalúa en paralelo las gaussianas de costillas (`rib_echo`, `rib_shadow`), la suma de los 4 rebotes de Líneas A multiplicada por `(1.0 - 0.92 * b_erase_a_mask)`, los rayos de Líneas B y la curva `uTgc[8]` del cajón táctil del **Mindray TE7** (recordando que al seleccionar el preset `Lung`, el estado de consola apaga `uIBeam = 0` y `uIClear = 0` automáticamente para preservar la nitidez física de todos estos artefactos).
4. **Módulo 4 (`m_mode_buffer`) -> `FBO_MModeRing` compartido:**
   Se conecta exactamente al mismo *Ring Buffer* de Modo M y al widget de **8/12 cuadrantes con semáforo de `Smart B-line`** especificado en `flujo_pantalla_cuadro_a_cuadro_mindray_te7.md`.
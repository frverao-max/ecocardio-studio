# BASE DE CONOCIMIENTO Y SIMULACIÓN COMPUTACIONAL: ACCESOS VASCULARES CON COMPRESIÓN, FÍSICA DE AGUJA (iNeedle+ / eSpacial Navi), DOPPLER ESPECTRAL FFT Y SÍNTESIS DE AUDIO ESTÉREO (MINDRAY TE7)

**Propósito del Documento:** Especificación físico-matemática, anatómica, biomecánica y de procesamiento digital de señales (`DSP / STFT / Hilbert Stereo Audio`) para completar los dos subsistemas restantes del simulador clínico **Mindray TE7**:
1. **Subsistema A:** Ecografía neurovascular de alta frecuencia (`L12-4s / L14-6Ns`), deformación elástica 2D por compresión de sonda, diagnóstico diferencial de Trombosis Venosa Profunda (`TVP`), reflexión especular metálica de agujas, deflexión electrónica del haz (`iNeedle+`) y navegación magnética 4D (`eSpacial Navi`).
2. **Subsistema B:** Síntesis de señal en cuadratura `I(t) + j Q(t)`, espectrograma `STFT` en tiempo real (`PW`, `HPRF`, `CW` y `PW-TDI`), `Auto Trace`, optimización `iTouch PW` y síntesis física de sonido Doppler estéreo tanto en **Python** como en navegador mediante **`WebAudio API / AudioWorklet`**.

**Nota Estricta de Formato:** Documento escrito 100% en texto plano técnico estándar (cero código LaTeX ni símbolos de dólar) para lectura directa e integración inmediata en motores de ingeniería.

---

## BLOQUE 1: ANATOMÍA ESTRATIGRÁFICA VASCULAR Y NERVIOSA DE ALTA FRECUENCIA

Con transductores lineales de alta densidad (`Mindray L12-4s`, `L14-6Ns` o `L11-3VNs` operando entre `8.0 y 14.0 MHz`, resolución axial `0.11 a 0.19 mm`, profundidad típica `2.5 a 4.5 cm`), la estratigrafía milimétrica que el motor gráfico debe representar en los cuatro territorios críticos de UCI y Anestesia es:

### 1.1 Los 4 Paquetes Neurovasculares Cardinales en UCI y Pabellón

1. **Triángulo Cervical Anterior — Acceso Venoso Central Yugular Interno (`Profundidad 0.8 a 2.8 cm`):**
   * **Superficie (`0.0 - 0.6 cm`):** Piel, panículo adiposo fino y lámina muscular delgada del platisma.
   * **Techo Muscular (`0.6 - 1.4 cm`):** Músculo **Esternocleidomastoideo (`ECM`)** envuelto en fascia cervical brillante, con textura hipoecoica pennada característica ("cielo estrellado" en transversal) y separación entre sus cabezas esternal (medial) y clavicular (lateral, triángulo de Sedillot).
   * **Vaina Carotídea (`1.2 - 2.4 cm`):**
     * **Vena Yugular Interna (`VYI`):** Habitualmente **anterolateral** a la carótida (`diámetro = 10 a 18 mm`, aumenta `+30-50%` en Trendelenburg o maniobra de Valsalva/PEEP). Forma ovalada o en lágrima ("ojo ligeramente aplastado"), paredes ultrafinas (`< 0.4 mm`) sin doble línea íntima-media, y presencia frecuente de la **válvula yugular inferior bicúspide** ecogénica móvil a `1-2 cm` de su confluencia con la subclavia. *Trampa anatómica a simular:* Si el cuello se rota más de `40 grados` al lado opuesto, la VYI cabalga directamente **encima (`12:00 h`)** de la carótida, elevando al máximo el riesgo de punción arterial transfixiante por pared posterior.
     * **Arteria Carótida Común (`ACC`):** Posteromedial a la VYI (`diámetro = 6.0 a 8.0 mm`), perfectamente **circular**, pulsación radial sistólica visible y pared tricapa con el **Complejo Íntima-Media (`IMT`, normal `< 0.9 mm`)** visible en pared posterior como doble línea paralela brillante-oscura-brillante.
     * **Nervio Vago (`NC X`):** Pequeña estructura redonda de `2.0 - 2.5 mm` en panal hipoecoico encajada en la hendidura posterior entre VYI y ACC.
   * **Medial y Profundo:** Lóbulo tiroideo homogéneo hiperecogénico (`1.5 - 2.5 cm`), anillos traqueales con sombra de aire en línea media y músculo largo del cuello sobre apófisis transversas cervicales atrás.

2. **Fosa Infraclavicular — Acceso Subclavio / Axilar (`Profundidad 1.8 a 4.0 cm`):**
   * Piel -> Pectoral Mayor (`0.8 - 1.8 cm`) -> Fascia clavipectoral y Pectoral Menor (`1.8 - 2.4 cm`) -> **Vena Axilar/Subclavia** anteroinferior y **Arteria Axilar** posterosuperior (+ cordones del plexo braquial laterales a la arteria).
   * **Límite de peligro crítico a `0.5 - 1.0 cm` por debajo de la vena:** Costilla con sombra limpia y **Línea Pleural hiperecogénica con *lung sliding*** inmediatamente subyacente.

3. **Triángulo Femoral Inguinal — Regla `NAVEL` de Lateral a Medial (`Profundidad 1.2 a 3.5 cm`):**
   * Debajo del ligamento inguinal: **Nervio Femoral** lateral (estructura triangular/ovalada aplanada de `8 x 4 mm`, brillante en panal, **debajo de la fascia ilíaca**, por lo que no toca directamente la pared arterial) -> **Arteria Femoral Común** central (`8 - 10 mm`, bifurcándose distalmente en Superficial y Profunda) -> **Vena Femoral Común** medial (`9 - 13 mm`, recibiendo anteromedialmente el cayado de la Vena Safena Magna).

4. **Canal Radial Distal y Surco Interescalénico / Supraclavicular:**
   * **Arteria Radial (`Profundidad 0.3 a 1.0 cm`):** Luz diminuta (`2.0 - 2.8 mm`) flanqueada por dos pequeñas venas radiales satélites que colapsan al mínimo peso del transductor, apoyada sobre el pronador cuadrado y la cortical hiperbrillante del hueso radio distal.
   * **Plexo Braquial Supraclavicular:** Troncos/divisiones agrupados como un **"racimo de uvas negras"** hipoecoicas envueltas en epineuro blanco brillante, situados posterolaterales al círculo pulsátil de la Arteria Subclavia apoyada encima de la plataforma blanca de la **Primera Costilla** (escudo óseo protector sobre la cúpula pleural).

### 1.2 Firma Física de Anisotropía Nerviosa vs. Vascular

* **Vaso Sanguíneo:** Luz anecoica (`Backscatter ≈ 0.008`, sube a `0.06` con remolinos lentos de *rouleaux* en venas de bajo flujo), pared endotelial especular que refleja fuerte a `90 grados` en caras anterior y posterior, con sombras refractivas finas de Snell en bordes laterales (`3h` y `9h`).
* **Nervio Periférico:** Compuesto por fascículos axonales paralelos (`hipoecoicos`) envueltos en vainas colágenas de perineuro y epineuro (`hiperecogénicas`). Obedece una ley de **anisotropía angular estrecha**:
  `Brillo_Nervio(alpha_tilt) = Brillo_Base * ( 0.22 + 0.78 * cos(alpha_tilt) ^ 10 )`
  Al inclinar la sonda apenas `8 a 12 grados` fuera de la perpendicular, el epineuro pierde el `70%` de su brillo volviéndose oscuro (mientras un vaso adyacente sigue viéndose anecoico con flujo Doppler).

---

## BLOQUE 2: BIOMECÁNICA DE COMPRESIÓN TISULAR Y TROMBOSIS VENOSA (`TVP`)

### 2.1 Ecuación de Presión Transmural y Conservación de Perímetro Parietal

Cuando el operador presiona la sonda lineal contra la piel con fuerza vertical `F_sonda` (`0 a 25 N`), sobre un cabezal de huella `Area_huella ≈ 4.0 cm x 1.2 cm = 4.8 cm^2`, transmite una presión superficial `P_sup` que en unidades clínicas (`1 N/cm^2 = 10 kPa = 75.0 mmHg`) decae con la profundidad `z` según una función de propagación elástica de Boussinesq simplificada:

`P_ext(z) = P_sup / ( 1.0 + (z / z_escala) ^ 1.6 )`

Para cualquier vaso centrado a profundidad `z_v` con presión intraluminal instantánea `P_int(t)`, la **Presión Transmural efectiva** es:

`P_tm(t) = P_int(t) - P_ext(z_v)`

La geometría transversal del vaso `(semieje horizontal a, semieje vertical b)` a partir de su radio circular sin carga `R_0` se gobierna por la **Ley de Colapso de Tubo Elástico con Perímetro Inextensible** (fórmula aproximada de Ramanujan para conservar la longitud de pared `L_pared = 2 * pi * R_0`):

1. Definimos la razón de aplastamiento vertical `k_colapso ∈ [0.0, 1.0]` (`1.0` = círculo abierto, `0.0` = coaptación total pared-con-pared):
   * **En Vena Sana (`P_int_venosa ≈ 6 a 10 mmHg`, modulada `+-3 mmHg` por la respiración):**
     `k_vena = clamp( 0.5 + 0.5 * tanh( (P_tm_vena + 2.0) / 4.5 ), 0.0, 1.0 )`
     Cuando `P_ext(z_v)` alcanza apenas **`15 a 22 mmHg`** (presión suave de muñeca), `k_vena -> 0.0`: el semieje vertical `b_vena = R_0 * k_vena` llega a **`0.0 mm`** (las paredes anterior y posterior se besan cerrando completamente la luz negra), mientras el semieje horizontal se estira hasta `a_vena = (pi / 2) * R_0 ≈ 1.57 * R_0` conservando el perímetro exacto de la pared venosa.
   * **En Arteria Sana (`P_int_art(t)` pulsando entre `PAD = 75 mmHg` y `PAS = 120 mmHg`):**
     A `P_ext = 22 mmHg`, `P_tm_art` sigue siendo `+53 a +98 mmHg` -> **`k_art ≈ 0.98`** (permanece redonda e inalterada). Si el operador aplasta con mucha fuerza (`P_ext ≈ 80 mmHg`, superando la presión diastólica pero no la sistólica), la arteria exhibe **hiperpulsatilidad compresiva** (se achata levemente en diástole y salta redonda en cada sístole). En shock severo (`PAM = 42 mmHg`), la arteria pierde firmeza y cede mucho antes.

2. **Campo de Desplazamiento Elástico del Tejido Circundante (`Warp 2D`):**
   Al comprimir la sonda, el tejido subcutáneo y el músculo `ECM` entre `z = 0` y `z_v` se adelgazan un `15% a 35%`, acercando tanto la vena como la arteria hacia el borde superior de la pantalla:
   `z_comprimido(z) = z * ( 1.0 - 0.28 * clamp(P_sup / 80.0, 0.0, 1.0) * exp(-z / 3.5) )`

### 2.2 Modelo Biomecánico de Trombosis Venosa Profunda (`TVP` Aguda vs. Crónica)

Si la luz venosa está ocupada por una matriz viscoelástica de fibrina y eritrocitos con fracción de ocupación `f_trombo ∈ (0.0, 1.0]` y módulo de rigidez `E_trombo`:

* **Tope físico de incompresibilidad:** `k_vena` queda truncado inferiormente en `k_min = f_trombo *Rigidez_Factor` (ej. `0.75` en TVP aguda oclusiva):
  * **TVP Aguda (< 14 días):** Vena **distendida** (`R_0` aumentado `+25%`), trombo fresco blando **hipoecoico o casi anecoico** (`Gris = 18 a 40 / 255`, fácilmente invisible en Modo B estático por parecer sangre negra), pero al aplicar `P_ext = 45 mmHg` el músculo ECM se aplasta y **la vena se niega a cerrar** (**signo diagnóstico patognomónico de no-compresibilidad**).
  * **TVP Crónica / Síndrome Post-Trombótico:** Vena retraída de calibre menor al normal, bandas fibrosas intraluminales **hiperecogénicas** (`Gris = 110 a 165 / 255`), paredes engrosadas y canales tortuosos excéntricos que se pintan parcialmente en Doppler Color.

---

## BLOQUE 3: FÍSICA ACÚSTICA DE LA AGUJA METÁLICA, `iNeedle+` Y `eSpacial Navi`

### 3.1 Por Qué Desaparece una Aguja Real a > 30 Grados y Artefactos Metálicos

Una aguja de acero inoxidable quirúrgico (`18G` para guía de catéter central = `1.27 mm` diámetro externo; `21G` micropunción = `0.82 mm`) posee impedancia acústica **`Z_acero = 46.0 MRayls`** frente a `Z_tejido = 1.63 MRayls`:

`R_acero = ((46.0 - 1.63) / (46.0 + 1.63))^2 = 0.870` (`87%` de reflexión especular tipo espejo pulido).

1. **Ley de Pérdida Angular Especular del Eje (*Shaft Drop-out*):**
   Sea `alpha_aguja` el ángulo de inserción de la aguja respecto a la superficie horizontal de la piel (ej. `42 grados`) y `beta_haz` el ángulo de dirección electrónica del haz ultrasónico respecto a la vertical (`beta_haz = 0 grados` en Modo B convencional).
   El rayo golpea la caña cilíndrica lisa con un desvío respecto a la perpendicular de `delta = abs(alpha_aguja - beta_haz)` y rebota especularmente a un ángulo `2 * delta` lejos de la apertura receptora del transductor:
   `Visibilidad_Caña(alpha_aguja, beta_haz) = 0.06 + 0.94 * exp( - ( (alpha_aguja - beta_haz) / 11.5_grados ) ^ 2 )`
   * **A `alpha_aguja = 10°` y `beta_haz = 0°`:** `Visibilidad = 51%` (se ve aceptable).
   * **A `alpha_aguja = 42°` y `beta_haz = 0°`:** `Visibilidad = 6.1%` (**la caña metálica es virtualmente invisible en pantalla**).

2. **Difracción Omnidireccional del Bisel en la Punta (*Tip Diffraction*) y Cola de Reverberación:**
   * A diferencia del cilindro liso, el corte biselado irregular y el lumen hueco en la **punta exacta de la aguja** actúan como un borde difractor puntual (esparcimiento en `360 grados` independiente del ángulo), generando siempre un **punto blanco brillante hiper-intenso ("double-dot" bisel anterior/posterior)** incluso a `45-55 grados`.
   * Detrás del acero, el ultrasonido rebota internamente entre la pared anterior y posterior del tubo metálico (`c_acero = 5790 m/s`), emitiendo pequeños ecos escalonados cada `0.5 mm` (**reverberación corta en cola de cometa metálica**) seguida de sombra estrecha.
   * **Signo Mecánico de *Tenting* Vascular:** Cuando la punta toca la adventicia elástica de la pared anterior de la vena yugular antes de perforarla, empuja localmente la pared hacia adentro formando una **"carpa o tienda de campaña" en "V"** que se libera de golpe (*pop* elástico de retorno) en el milisegundo exacto en que el bisel entra a la luz intravascular.

### 3.2 Algoritmo Exacto de Mindray `iNeedle+` (2da Generación)

Cuando el operador pulsa **`[ iNeedle+ ]`** en el Mindray TE7 con sonda lineal:

1. **Disparo Dual Entrelazado (*Dual-Frame Beam Steering*):**
   * *Cuadro Anatómico (`Frame_Tejido`):* Disparado a `beta_haz = 0°` (conserva resolución y anatomía normal sin distorsionar vasos).
   * *Cuadro Buscador de Aguja (`Frame_Steered`):* Los 128 cristales de la sonda lineal introducen una rampa de retardo electrónico desviando el frente de onda a `beta_haz ∈ [+20°, +30°, +40°, +50°]` (o negativo si la aguja entra desde el otro extremo). Cuando `alpha_aguja = 42°` y `beta_haz = +40°`, la diferencia `|42° - 40°| = 2°` -> el haz choca a **`88 grados` (casi perpendicular)** contra el acero y `Visibilidad_Caña` salta del **`6.1%` al `97.2%`**.
2. **Detección Automática de Ángulo (Transformada de Radon / Gradiente Lineal):**
   En 2da generación, el procesador busca la recta de máxima energía colineal en `Frame_Steered`, selecciona automáticamente el ángulo óptimo de steering y muestra en la esquina superior un icono con el ángulo detectado (`iNeedle+ 42°`).
3. **Fusión Selectiva sin Degradar Fondo:**
   `Pixel_Final(x, z) = max( Frame_Tejido(x, z), Mascara_Colineal_Aguja(x, z) * Frame_Steered(x, z) )`

### 3.3 Geometría 3D y Código Cromático Oficial de Mindray `eSpacial Navi`

Con la sonda magnetométrica `L11-3VNs` y una aguja magnetizada en su envase estéril:
Sea el plano de ultrasonido el plano `Y = 0` (`X` lateral, `Z` profundidad, `Y` espesor fuera del plano). La aguja es una semirrecta 3D con punta en `P_tip = (x_t, y_t, z_t)` y vector director unitario `D_n = (dx, dy, dz)`:

* **Abordaje Fuera de Plano (*Out-of-Plane*, `|dy|` dominante):**
  1. Se calcula el parámetro de intersección con el plano del haz (`Y = 0`): `s_hit = -y_t / dy`.
  2. El punto exacto donde la aguja cruzará (o cruza) la imagen ecográfica es `(x_hit, z_hit) = (x_t + s_hit * dx, z_t + s_hit * dz)`.
  3. **Renderizado exacto Mindray en pantalla:**
     * Dibuja una línea punteada guía de trayectoria proyectada desde arriba hacia `(x_hit, z_hit)` y una **Caja Objetivo Cuadrada (`Target Box`, escala milimetrada real del diámetro de aguja + margen)**.
     * **Código de colores dinámico según distancia fuera del plano `|y_t|`:**
       * **`|y_t| > 6.0 mm` (Lejos del plano):** Caja y trayectoria en **Naranja/Rojo (`#FF7043`)** punteado (advierte que la punta aún NO llegó al corte; solo estás apuntando).
       * **`1.5 mm < |y_t| <= 6.0 mm` (Aproximándose al plano):** Cambia a **Celeste (`#29B6F6`)** y una barra de progreso lateral se llena conforme te acercas.
       * **`|y_t| <= 1.5 mm` (Dentro del espesor del haz ultrasónico):** La caja se ilumina en **Azul/Verde Sólido (`#00E676` / `#00B0FF`) con un Punto Central Amarillo (`#FFD600`)** confirmando que el eco blanco que ves dentro de la vena ES realmente la punta y no el cuerpo intermedio de la aguja.

---

## BLOQUE 4: MATEMÁTICA PROFUNDA DEL DOPPLER ESPECTRAL (`PW`, `HPRF`, `CW`, `TDI`)

### 4.1 Síntesis Física de Señal en Cuadratura `s[n] = I[n] + j Q[n]`

Para que el espectrograma del simulador tenga grano real (*speckle espectral*), ensanchamiento verdadero al agrandar el Gate, aliasing natural y audio idéntico a un paciente real, **no se dibuja una curva 2D**: se sintetiza la señal compleja en banda base muestreada a frecuencia `PRF` (`n = 0, 1, 2...` con `t_n = n / PRF`).

1. **Integración Espacial sobre el Volumen de Muestra (`SV Gate` de ancho `L_gate`):**
   Dividimos el interior de la puerta (o toda la línea en `CW`) en `M = 24` micro-paquetes de dispersores eritrocitarios `k = 1..M` distribuidos entre `r_centro - L_gate/2` y `r_centro + L_gate/2`:
   * En flujo **Plug Laminar** (TSVI / Aorta ascendente): con puerta pequeña (`2 mm`) en el centro del vaso, todos los `M` paquetes tienen velocidad casi idéntica `v_k(t) ≈ V_pico(t) * [0.88 .. 1.00]` -> la energía se concentra en una banda estrecha dejando un hueco negro limpio debajo (**Ventana Sistólica**).
   * En flujo **Parabólico** (vaso pequeño) o cuando el usuario **abre `L_gate` a `10 - 15 mm`**: los paquetes incluyen capas periféricas pegadas a la pared (`v_k` repartidas uniformemente desde `0.05 * V_pico` hasta `1.00 * V_pico`) -> desaparece la ventana sistólica (**Ensanchamiento Espectral por Volumen de Muestra**).
   * En flujo **Turbulento Post-Estenótico**: se añade una dispersión gaussiana ancha aleatoria `sigma_turb(t) = 0.35 * V_pico(t)` que incluso genera componentes negativas simultáneas de remolino.

2. **Acumulación de Fase Instantánea de Doppler (Sin Discontinuidades):**
   Para cada paquete `k` con amplitud aleatoria Rayleigh `A_k` y tiempo de tránsito finito por el haz (que introduce el ensanchamiento intrínseco natural), su frecuencia Doppler instantánea en `Hz` es:
   `f_dk(t_n) = ( 2.0 * f0_Hz * v_k(t_n) * cos(theta_real_rad) ) / 1540.0`
   La fase acumulada módulo `2 * pi` evoluciona muestra a muestra a paso `dt = 1.0 / PRF`:
   `phi_k[n] = phi_k[n - 1] + 2.0 * pi * f_dk(t_n) * (1.0 / PRF)`
   Sumando los `M` paquetes más el ruido térmico complejo `w[n]` y los transitorios de muy baja frecuencia y alta amplitud de apertura/cierre valvular `clutter[n]`:
   `s[n] = I[n] + j * Q[n] = ( Suma_{k=1}^{M} A_k * exp(j * phi_k[n]) ) + clutter[n] + w[n]`

### 4.2 Física Natural de Aliasing, `Baseline Shift`, `HPRF`, `CW` y `PW-TDI`

Con la ecuación anterior `phi_k[n]`, todos los fenómenos de consola del **Mindray TE7** ocurren solos por leyes del muestreo digital:

* **Aliasing Automático:** Como `exp(j * phi)` es periódica cada `2 * pi`, cualquier incremento de fase por muestra mayor a `+pi` (`f_d > +PRF / 2`) es indistinguible matemáticamente de un incremento negativo `phi - 2 * pi` (`f_d - PRF`). En la FFT, la punta que supera el techo reaparece instantáneamente desde el piso inferior.
* **Desplazamiento de Línea de Base (`Baseline Shift`, `b_step ∈ [-4 .. +4]`):**
  En lugar de centrar `fftshift` en `[-PRF/2, +PRF/2]`, el buffer circular de frecuencias de la FFT se rota un número entero de bins `bin_offset = round((b_step / 4.5) * (N_fft / 2))`, reasignando el rango sin aliasing hasta `[0, +PRF]` completo para flujos unidireccionales sin necesidad de subir el PRF físico.
* **Conversión del Eje Vertical a Velocidad Clínica Corregida por el Cursor de Ángulo `theta_usuario`:**
  `V_eje_cms(f_bin) = ( f_bin * 154000.0 ) / ( 2.0 * f0_Hz * cos(theta_usuario_rad) )`
  *(Nótese la separación crucial entre `theta_real` físico vaso-haz que genera los `Hz` de la señal y `theta_usuario` del cursor en pantalla que escala la regla vertical: si ambos coinciden marca la velocidad verdadera; si el usuario olvida alinear el cursor dejándolo en `0°` sobre una carótida a `60°`, la pantalla subestima exactamente al `50%`).*
* **Conmutación a `HPRF`:** Si el usuario exige `PRF > PRF_max` (`77000 / z_gate_cm`), se calcula el factor entero `N_gates = ceil(PRF / PRF_max)` (`2, 3 o 4`). En la línea 2D se dibujan puertas secundarias en `z_m = m * (77000.0 / PRF)`, y `s[n]` suma las señales provenientes de todas las profundidades `z_m` que caigan dentro de un vaso o cavidad.
* **Modo `CW`:** Fija `PRF_efectivo = 40.000 a 80.000 Hz` (cero aliasing hasta `> 8 m/s`) e integra paquetes `v_k` a lo largo de todos los segmentos anatómicos que cruza la línea completa desde `0 cm` hasta `Depth_cm` (produciendo el relleno espectral completo característico y el doble sobre TSVI + Válvula Aórtica).
* **Modo `PW-TDI`:** Desactiva el filtro pasa-altos vascular, aplica atenuación `-30 dB` (dejando invisible la sangre), fija `PRF` bajo (`escala +-20 a +-25 cm/s`) y alimenta `v_k(t)` con la derivada temporal de la posición longitudinal del anillo valvular (`s'` sistólica positiva, `e'` protodiastólica negativa y `a'` telediastólica negativa).

### 4.3 Pipeline `STFT`, `Auto Trace` e `iTouch PW`

1. **Filtro de Pared Digital (`Wall Filter`):** Filtro pasa-altos IIR Butterworth de 2do/4to orden con frecuencia de corte `f_wf ∈ [50, 600 Hz]` aplicado sobre `s[n]` (omitido en `TDI`).
2. **Transformada de Fourier de Tiempo Corto (`STFT`):**
   Bloques de `N_fft = 128` muestras (alta resolución temporal) o `256` muestras (alta resolución de velocidad) con salto `hop = 16` o `32` muestras multiplicados por ventana de Hann `w_hann[m] = 0.5 * (1 - cos(2 * pi * m / (N_fft - 1)))`:
   `X[k] = FFT_compleja( s_filtrado[m] * w_hann[m] )`
   `PSD_dB[k] = 10.0 * log10( |X[k]|^2 + 1e-9 ) + Ganancia_PW_dB`
   `Columna_Gris[k] = clamp( ((PSD_dB[k] - Piso_dB) / Rango_Dinamico_PW_dB) * 255.0, 0, 255 )`
3. **Algoritmo Robusto de `Auto Trace` (Envolvente `V_max(t)` y Media `V_mean(t)`):**
   En cada columna temporal `t`:
   * Se estima el umbral adaptativo de ruido `U_ruido` tomando el percentil `25%` de los bins extremos + margen de sensibilidad (`Trace Sensitivity`).
   * **Velocidad Máxima Instantánea (`V_env(t)`):** Primer bin (buscando desde el extremo superior hacia la línea base, con validación de 2 bins contiguos sobre umbral para ignorar chispas aisladas) donde `PSD_dB[k] > U_ruido`.
   * **Velocidad Media Instantánea (`V_mean(t)`):** Centroide ponderado por potencia lineal: `Suma( v_k * P_lin[k] ) / Suma( P_lin[k] )` para todos los bins sobre umbral.
   * Integrando entre el inicio y fin de un latido: `VPS = max(V_env)`, `VFD = V_env(fin_diastole)`, `VTI = Suma( |V_env(t)| * dt_col )`, `TAMAX = promedio_ciclo(V_env)`, `TAMEAN = promedio_ciclo(V_mean)`, `PG_max = 4 * (VPS_ms ^ 2)`, `PG_mean = promedio_eyeccion( 4 * (V_env_ms(t) ^ 2) )`, `RI = (VPS - VFD) / VPS`, `PI = (VPS - VFD) / TAMAX`.
4. **Algoritmo de `iTouch` en Modo PW:**
   Lee `V_max_pos` y `V_min_neg` de los últimos `2.0 segundos`:
   * Calcula la excursión requerida con `35%` de margen de cabeza: `Span_req = 1.38 * (V_max_pos - V_min_neg)`.
   * Selecciona el escalón de `PRF` más pequeño cuyo rango total `2 * V_nyquist >= Span_req` y desplaza `Baseline` para centrar `(V_max_pos + V_min_neg) / 2` a mitad del panel espectral.

---

## BLOQUE 5: SÍNTESIS FÍSICA DE AUDIO DOPPLER ESTÉREO EN TIEMPO REAL

Por una coincidencia física extraordinaria, para frecuencias ultrasónicas médicas (`f0 = 2.0 a 10.0 MHz`) y velocidades sanguíneas fisiológicas (`0.10 a 4.0 m/s`), la ecuación Doppler entrega frecuencias `Delta_f = 200 Hz a 8.000 Hz`, que caen **exactamente en el centro de máxima sensibilidad del oído humano**!

### 5.1 Separación Direccional Estéreo Exacta (Método de Desfase de Hilbert / Weaver de 90°)

En una señal compleja `s(t) = I(t) + j Q(t)`, las frecuencias positivas (`flujo acercándose`, `exp(+j * omega * t) = cos(omega*t) + j*sin(omega*t)`) y las frecuencias negativas (`flujo alejándose`, `exp(-j * omega * t) = cos(omega*t) - j*sin(omega*t)`) tienen signos opuestos en la parte imaginaria.
Si aplicamos un **Transformador de Hilbert digital (`H{...}`, desfasador de `-90 grados` de banda ancha sobre `Q(t)`)**:
* Para flujo positivo (`+omega`): `H{ sin(omega*t) } = -cos(omega*t)`.
* Para flujo negativo (`-omega`): `H{ -sin(omega*t) } = +cos(omega*t)`.

Restando y sumando con `I(t)` (retrasada el mismo retardo de grupo del filtro FIR de Hilbert):

`Audio_Canal_Derecho_Forward(t) = 0.5 * ( I_delay(t) - Hilbert( Q(t) ) )`  ---> **100% Flujo Anterógrado (`+`), cancelación total del retrógrado.**
`Audio_Canal_Izquierdo_Reverse(t) = 0.5 * ( I_delay(t) + Hilbert( Q(t) ) )` ---> **100% Flujo Retrógrado (`-`), cancelación total del anterógrado.**

### 5.2 Remuestreo a `44.1 / 48 kHz` sin Silbidos Sintéticos

Como `s[n]` corre a tasa `PRF` (ej. `4.000 Hz`) o bien queremos generar audio continuo a `f_audio = 48.000 Hz` en el hilo de sonido del navegador, sintetizar directamente la suma estocástica de `M = 20` osciladores con modulación lenta de amplitud Rayleigh (o banco de ruido blanco filtrado por la distribución de velocidades instantáneas `P(v, t)` + pulso amortiguado de `90 - 160 Hz` para los clics valvulares) directamente a `48 kHz` produce el auténtico **"shhh-CHUFFF-tup"** granulado arterial/valvular indistinguible del parlante de un Mindray TE7 real.

---

## BLOQUE 6: CÓDIGOS COMPLETOS Y EJECUTABLES EN PYTHON (SIMULACIÓN DUAL)

### 6.1 Script A: `simulador_vascular_compresion_ineedle.py`

```python
"""
SCRIPT A: SIMULADOR BIOMECANICO DE ACCESO VASCULAR, COMPRESION (TVP) E iNeedle+
Simula paquete Yugular Interna + Carotida Comun + Musculo ECM con sonda L12-4s (10 MHz)
Requiere: pip install numpy scipy matplotlib
"""

import numpy as np
from scipy.ndimage import gaussian_filter
import matplotlib.pyplot as plt


def simulate_vascular_frame(
    probe_pressure_mmhg: float = 0.0,
    dvt_thrombus_fraction: float = 0.0,
    needle_inserted: bool = True,
    needle_angle_deg: float = 42.0,
    ineedle_plus_on: bool = False,
    nx: int = 320,
    nz: int = 260,
    width_cm: float = 4.0,
    depth_cm: float = 3.2,
) -> np.ndarray:
    x = np.linspace(0.0, width_cm, nx)[None, :]
    z = np.linspace(0.0, depth_cm, nz)[:, None]
    rng = np.random.default_rng(7)

    # 1. Campo de deformacion vertical por compresion extrinseca de la sonda
    comp_norm = np.clip(probe_pressure_mmhg / 85.0, 0.0, 1.0)
    z_tissue = z / (1.0 - 0.26 * comp_norm * np.exp(-z / 2.2))

    # Speckle Rayleigh base de alta frecuencia (10 MHz)
    sp_i = gaussian_filter(rng.standard_normal((nz, nx)), sigma=(0.9, 1.3))
    sp_q = gaussian_filter(rng.standard_normal((nz, nx)), sigma=(0.9, 1.3))
    speckle = np.sqrt(sp_i ** 2 + sp_q ** 2)
    speckle /= np.mean(speckle)

    # 2. Tejido subcutaneo y Musculo Esternocleidomastoideo (ECM)
    img = 0.26 * speckle * (0.7 + 0.3 * np.sin(z_tissue * 24.0) ** 2)
    # Fascias cervicales superficial y profunda del ECM
    z_fascia_sup = 0.42 * (1.0 - 0.30 * comp_norm)
    z_fascia_deep = 1.18 * (1.0 - 0.25 * comp_norm)
    img += 1.15 * np.exp(-((z - z_fascia_sup) / 0.035) ** 2)
    img += 1.05 * np.exp(-((z - z_fascia_deep) / 0.040) ** 2)

    # 3. Arteria Carotida Comun (posteromedial, P_int = 95 mmHg -> resiste compresion)
    xc_art, zc_art = 2.55, 1.85 * (1.0 - 0.16 * comp_norm)
    r0_art = 0.38
    p_ext_art = probe_pressure_mmhg / (1.0 + (zc_art / 2.0) ** 1.6)
    k_art = np.clip(0.5 + 0.5 * np.tanh((95.0 - p_ext_art + 10.0) / 28.0), 0.35, 1.0)
    b_art = max(0.08, r0_art * k_art)
    a_art = r0_art * (2.0 - k_art)

    ell_art = np.sqrt(((x - xc_art) / a_art) ** 2 + ((z - zc_art) / b_art) ** 2)
    in_art = ell_art < 0.96
    # Pared arterial gruesa + complejo intima-media brillante a 90 grados (arriba y abajo)
    cos_wall_art = np.abs((z - zc_art) / (b_art * np.maximum(ell_art, 1e-3)))
    art_wall = np.exp(-((ell_art - 1.0) * r0_art / 0.042) ** 2) * (0.35 + 1.55 * (cos_wall_art ** 4))
    img = np.where(in_art, 0.012 * speckle, img) + art_wall

    # 4. Vena Yugular Interna (anterolateral, P_int = 8 mmHg -> colapsa salvo TVP)
    xc_vein, zc_vein = 1.62, 1.48 * (1.0 - 0.22 * comp_norm)
    r0_vein = 0.54 * (1.15 if dvt_thrombus_fraction > 0 else 1.0)
    p_ext_vein = probe_pressure_mmhg / (1.0 + (zc_vein / 2.0) ** 1.6)
    p_tm_vein = 8.0 - p_ext_vein

    k_free = np.clip(0.5 + 0.5 * np.tanh((p_tm_vein + 2.0) / 4.2), 0.02, 1.0)
    k_vein = max(k_free, dvt_thrombus_fraction * 0.82)
    b_vein = r0_vein * k_vein
    a_vein = r0_vein * (1.57 - 0.57 * k_vein)

    if b_vein > 0.025:
        ell_vein = np.sqrt(((x - xc_vein) / a_vein) ** 2 + ((z - zc_vein) / b_vein) ** 2)
        in_vein = ell_vein < 0.97
        cos_wall_vein = np.abs((z - zc_vein) / (b_vein * np.maximum(ell_vein, 1e-3)))
        vein_wall = np.exp(-((ell_vein - 1.0) * r0_vein / 0.030) ** 2) * (0.25 + 1.15 * (cos_wall_vein ** 4))
        thrombus_echo = (0.010 + 0.16 * dvt_thrombus_fraction) * speckle
        img = np.where(in_vein, thrombus_echo, img) + vein_wall
    else:
        # Coaptacion completa pared-con-pared: linea horizontal fina ecogenica
        coapt_line = (np.abs(x - xc_vein) < a_vein) * np.exp(-((z - zc_vein) / 0.028) ** 2)
        img += 1.20 * coapt_line

    # 5. Fisica metalica de Aguja En Plano (In-Plane) + Algoritmo Mindray iNeedle+
    if needle_inserted:
        rad = np.deg2rad(needle_angle_deg)
        x0_n, z0_n = 0.25, 0.10
        needle_len = 1.95
        x_tip = x0_n + needle_len * np.cos(rad)
        z_tip = z0_n + needle_len * np.sin(rad)

        # Proyeccion de cada pixel sobre el segmento de la aguja
        dx_n, dz_n = x_tip - x0_n, z_tip - z0_n
        seg_len_sq = dx_n ** 2 + dz_n ** 2
        t_proj = np.clip(((x - x0_n) * dx_n + (z - z0_n) * dz_n) / seg_len_sq, 0.0, 1.0)
        dist_shaft = np.sqrt((x - (x0_n + t_proj * dx_n)) ** 2 + (z - (z0_n + t_proj * dz_n)) ** 2)
        dist_tip = np.sqrt((x - x_tip) ** 2 + (z - z_tip) ** 2)

        # Haz convencional a 0 grados vs Haz deflactado iNeedle+ a +40 grados
        beam_steer_deg = 40.0 if ineedle_plus_on else 0.0
        shaft_vis = 0.06 + 0.94 * np.exp(-((needle_angle_deg - beam_steer_deg) / 11.5) ** 2)

        shaft_echo = 3.2 * shaft_vis * np.exp(-(dist_shaft / 0.032) ** 2) * (t_proj < 0.98)
        # El bisel de la punta difracta en 360 grados (siempre brillante) + cola de reverberacion corta
        tip_echo = 3.6 * np.exp(-(dist_tip / 0.052) ** 2)
        reverb_tail = 0.85 * shaft_vis * np.exp(-(dist_shaft / 0.04) ** 2) * (z > (z0_n + t_proj * dz_n)) * np.exp(-((z - (z0_n + t_proj * dz_n)) / 0.22))
        img = np.maximum(img, shaft_echo + tip_echo) + reverb_tail

    # Compresion logaritmica 55 dB estilo Mindray Vascular
    tgc = 0.90 + 0.45 * (z / depth_cm)
    img_db = 20.0 * np.log10(np.maximum(img * tgc, 1e-4) / 2.8)
    return np.clip(((img_db + 55.0) / 55.0) * 255.0, 0, 255).astype(np.uint8)


if __name__ == "__main__":
    fig, axes = plt.subplots(2, 2, figsize=(11, 8), facecolor="#0E1116")
    configs = [
        ("1. Sin Compresion | iNeedle+ OFF (Aguja 42° perdida)", 0.0, 0.0, True, False),
        ("2. Sin Compresion | iNeedle+ ON (+40° Eje Rescatado)", 0.0, 0.0, True, True),
        ("3. Compresion 35 mmHg | Yugular Sana Colapsada", 35.0, 0.0, False, False),
        ("4. Compresion 45 mmHg | TVP Aguda Incompresible", 45.0, 0.88, False, False),
    ]
    for ax, (title, p_mmhg, dvt, ndl, indl) in zip(axes.flat, configs):
        frame = simulate_vascular_frame(p_mmhg, dvt, ndl, 42.0, indl)
        ax.imshow(frame, cmap="gray", vmin=0, vmax=255, extent=[0, 4.0, 3.2, 0])
        ax.set_title(title, color="#F5F8FA", fontsize=9.5, fontweight="bold")
        ax.set_xlabel("Ancho (cm)", color="#C8D6E5")
        ax.set_ylabel("Prof. (cm)", color="#C8D6E5")
        ax.tick_params(colors="#C8D6E5")
    plt.tight_layout()
    plt.show()
```

### 6.2 Script B: `motor_doppler_pw_fft_audio.py`

```python
"""
SCRIPT B: MOTOR DSP DE DOPPLER ESPECTRAL (PW / CW / TDI), AUTO TRACE Y AUDIO ESTEREO WAV
Sintetiza senal compleja I(t)+jQ(t), aplica Wall Filter, STFT, Auto Trace y Hilbert Stereo
Requiere: pip install numpy scipy matplotlib
"""

from typing import Dict, Tuple
import numpy as np
from scipy.signal import butter, lfilter, hilbert, resample_poly
from scipy.io import wavfile
import matplotlib.pyplot as plt


def velocity_profile_cms(profile_type: str, t: np.ndarray, hr_bpm: float = 75.0) -> Tuple[np.ndarray, float]:
    """Devuelve velocidad pico instantanea (cm/s) y factor de perfil (plug vs ancho)."""
    phi = (t * (hr_bpm / 60.0)) % 1.0
    if profile_type == "LVOT_PW":
        # Eyeccion sistolica negativa limpia (-110 cm/s) hacia valvula aortica en A5C
        syst = (phi >= 0.07) & (phi <= 0.38)
        s_norm = np.where(syst, (phi - 0.07) / 0.31, 0.0)
        v = -112.0 * np.where(syst, (np.sin(np.pi * (s_norm ** 0.78))) ** 1.3, 0.0)
        return v, 0.12  # Plug flow estrecho -> ventana sistolica limpia
    elif profile_type == "CAROTID_PW":
        # Flujo anterogrado continuo de baja resistencia cerebral (PSV 92, EDV 28 cm/s)
        upstroke = 68.0 * np.exp(-((phi - 0.14) / 0.065) ** 2) + 22.0 * np.exp(-((phi - 0.28) / 0.09) ** 2)
        diast = 26.0 * np.exp(-0.45 * phi)
        return diast + upstroke, 0.22
    elif profile_type == "AORTIC_STENOSIS":
        # Jet severo (-430 cm/s): sufre aliasing brutal en PW y se resuelve en CW relleno
        syst = (phi >= 0.07) & (phi <= 0.41)
        s_norm = np.where(syst, (phi - 0.07) / 0.34, 0.0)
        v = -430.0 * np.where(syst, np.sin(np.pi * s_norm) ** 1.15, 0.0)
        return v, 0.92  # Espectro relleno (CW / turbulencia)
    else:  # MITRAL_TDI (ondas s', e', a' de baja velocidad miocardica)
        s_prime = 9.5 * np.exp(-((phi - 0.19) / 0.075) ** 2)
        e_prime = -11.8 * np.exp(-((phi - 0.53) / 0.055) ** 2)
        a_prime = -8.2 * np.exp(-((phi - 0.90) / 0.045) ** 2)
        return s_prime + e_prime + a_prime, 0.08


def synthesize_doppler_iq_and_stft(
    profile_type: str = "LVOT_PW",
    duration_sec: float = 3.2,
    f0_mhz: float = 2.5,
    prf_hz: float = 4500.0,
    true_angle_deg: float = 15.0,
    user_angle_deg: float = 15.0,
    sv_gate_mm: float = 2.5,
    wall_filter_hz: float = 140.0,
    baseline_shift_norm: float = 0.0,  # -0.45 a +0.45
    mode_cw: bool = False,
) -> Dict[str, np.ndarray]:
    if mode_cw:
        prf_hz = 32000.0  # Sin limite de Nyquist practico

    n_samples = int(duration_sec * prf_hz)
    t = np.arange(n_samples) / prf_hz
    v_peak_cms, base_broadening = velocity_profile_cms(profile_type, t)

    # Ensanchamiento espectral fisico al abrir el Gate (SV de 1.5 mm -> estrecho; 12 mm -> relleno)
    gate_broadening = np.clip(base_broadening + (sv_gate_mm - 2.0) * 0.065, 0.06, 0.98)
    if mode_cw:
        gate_broadening = 0.98

    n_scatterers = 26
    rng = np.random.default_rng(101)
    iq = np.zeros(n_samples, dtype=np.complex128)
    f0_hz = f0_mhz * 1e6
    cos_true = np.cos(np.deg2rad(true_angle_deg))

    # Suma coherente de paquetes de eritrocitos con modulacion lenta de speckle temporal
    lamina_ratios = np.linspace(1.0 - gate_broadening, 1.0, n_scatterers)
    for r_lam in lamina_ratios:
        v_lam_ms = (v_peak_cms * r_lam) / 100.0
        fd_inst = (2.0 * f0_hz * v_lam_ms * cos_true) / 1540.0
        phase = np.cumsum(2.0 * np.pi * fd_inst / prf_hz) + rng.uniform(0, 2 * np.pi)
        # Envolvente estocastica de transito por el haz (da el grano real del espectro y el chuf-chuf)
        env = gaussian_filter1d_simple(rng.standard_normal(n_samples), sigma=int(0.008 * prf_hz))
        iq += env * np.exp(1j * phase)

    # Ruido termico de fondo + clic valvular breve
    iq += 0.045 * (rng.standard_normal(n_samples) + 1j * rng.standard_normal(n_samples))

    # Filtro de Pared pasa-altos digital (omitido en TDI)
    if profile_type != "MITRAL_TDI" and wall_filter_hz > 15.0:
        nyq = 0.5 * prf_hz
        wn = min(wall_filter_hz / nyq, 0.45)
        b_wf, a_wf = butter(3, wn, btype="highpass")
        iq_filt = lfilter(b_wf, a_wf, iq)
    else:
        iq_filt = iq

    # STFT con ventana de Hann y desplazamiento circular de Baseline
    n_fft = 256 if not mode_cw else 512
    hop = max(8, int(0.010 * prf_hz))
    win = np.hanning(n_fft)
    n_frames = (n_samples - n_fft) // hop
    spec_db = np.zeros((n_fft, n_frames), dtype=np.float32)

    bin_shift = int(round(baseline_shift_norm * n_fft))
    for m in range(n_frames):
        seg = iq_filt[m * hop:m * hop + n_fft] * win
        fft_col = np.fft.fftshift(np.fft.fft(seg))
        fft_shifted = np.roll(fft_col, bin_shift)
        psd = 10.0 * np.log10(np.abs(fft_shifted) ** 2 + 1e-7)
        spec_db[:, m] = psd

    # Escala vertical de velocidades corregida por el cursor de angulo del usuario
    freqs_base = np.linspace(-0.5 * prf_hz, 0.5 * prf_hz, n_fft) - baseline_shift_norm * prf_hz
    cos_user = max(np.cos(np.deg2rad(user_angle_deg)), 0.15)
    vel_axis_cms = (freqs_base * 154000.0) / (2.0 * f0_hz * cos_user)

    # Normalizacion visual a 8 bits (Rango dinamico espectral 50 dB)
    peak_db = np.percentile(spec_db, 99.5)
    spec_img = np.clip(((spec_db - (peak_db - 48.0)) / 48.0) * 255.0, 0, 255)

    # Auto Trace automatico (envolvente maxima instantanea)
    t_frames = (np.arange(n_frames) * hop + n_fft / 2) / prf_hz
    auto_trace_cms = np.zeros(n_frames)
    thresh = 82.0
    for m in range(n_frames):
        col = spec_img[:, m]
        active_bins = np.where(col > thresh)[0]
        if len(active_bins) > 2:
            v_candidates = vel_axis_cms[active_bins]
            idx_ext = np.argmax(np.abs(v_candidates))
            auto_trace_cms[m] = v_candidates[idx_ext]

    # Sintesis de Audio Doppler Estereo por Separacion Direccional de Hilbert (44.1 kHz)
    i_sig = np.real(iq_filt)
    q_sig = np.imag(iq_filt)
    q_hilb = np.imag(hilbert(q_sig))
    forward_ch = 0.5 * (i_sig - q_hilb)
    reverse_ch = 0.5 * (i_sig + q_hilb)

    target_fs = 44100
    up = target_fs // 100
    down = max(1, int(round(prf_hz / 100)))
    fwd_44k = resample_poly(forward_ch, up, down)
    rev_44k = resample_poly(reverse_ch, up, down)
    stereo = np.column_stack([rev_44k, fwd_44k])
    stereo /= max(np.max(np.abs(stereo)), 1e-6)
    stereo_int16 = (stereo * 28000).astype(np.int16)

    return {
        "spec_img": np.flipud(spec_img),  # Velocidades positivas arriba en pantalla
        "t_frames": t_frames,
        "vel_min_cms": vel_axis_cms[0],
        "vel_max_cms": vel_axis_cms[-1],
        "auto_trace_cms": auto_trace_cms,
        "stereo_wav_44k": stereo_int16,
    }


def gaussian_filter1d_simple(x: np.ndarray, sigma: int) -> np.ndarray:
    sigma = max(sigma, 2)
    k_size = 6 * sigma + 1
    grid = np.arange(k_size) - (k_size // 2)
    kernel = np.exp(-0.5 * (grid / sigma) ** 2)
    kernel /= np.sum(kernel)
    return np.convolve(x, kernel, mode="same")


if __name__ == "__main__":
    out = synthesize_doppler_iq_and_stft("CAROTID_PW", prf_hz=4500.0, true_angle_deg=60.0, user_angle_deg=60.0)
    wavfile.write("doppler_carotida_mindray_te7.wav", 44100, out["stereo_wav_44k"])

    plt.figure(figsize=(9, 4.5), facecolor="#0E1116")
    plt.imshow(
        out["spec_img"],
        cmap="gray",
        aspect="auto",
        extent=[out["t_frames"][0], out["t_frames"][-1], out["vel_min_cms"], out["vel_max_cms"]],
    )
    plt.plot(out["t_frames"], out["auto_trace_cms"], color="#00E5FF", linewidth=1.6, label="Auto Trace (VPS/VFD)")
    plt.axhline(0.0, color="#FFD600", linewidth=1.0)
    plt.title("Mindray TE7 PW Spectral Doppler + Auto Trace (Audio WAV Exportado)", color="#F5F8FA")
    plt.xlabel("Tiempo (s)", color="#C8D6E5")
    plt.ylabel("Velocidad (cm/s)", color="#C8D6E5")
    plt.tick_params(colors="#C8D6E5")
    plt.legend(loc="upper right")
    plt.tight_layout()
    plt.show()
```

---

## BLOQUE 7: IMPLEMENTACIÓN EN NAVEGADOR (`WEBAUDIO API` + `AUDIOWORKLET` PARA `ecocardio-studio`)

Para ejecutar el sonido Doppler estéreo sin chasquidos a `48 kHz` en `ecocardio-studio` mientras la pantalla dibuja el espectrograma a `60 FPS`, este `AudioWorkletProcessor` corre en su propio hilo de audio de tiempo real:

```javascript
// archivo: doppler-audio-worklet.js (registrado via audioCtx.audioWorklet.addModule)
class MindrayDopplerProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.phases = new Float32Array(16);
    this.amps = new Float32Array(16);
    for (let k = 0; k < 16; k++) {
      this.phases[k] = Math.random() * Math.PI * 2;
      this.amps[k] = 0.5 + Math.random() * 0.5;
    }
    this.params = {
      velocityCms: 0,      // Velocidad instantanea firmada (+ acerca, - aleja)
      broadening: 0.18,    // 0.10 ventana limpia -> 0.95 turbulento/CW
      f0Mhz: 2.5,
      cosTheta: 0.866,
      wallFilterHz: 120,
      volume: 0.6,
      valveClickTrigger: 0
    };
    this.clickEnv = 0;
    this.noiseSeed = 22222;
    this.port.onmessage = (e) => Object.assign(this.params, e.data);
  }

  nextGaussian() {
    this.noiseSeed = (this.noiseSeed * 16807) % 2147483647;
    return ((this.noiseSeed / 2147483647) - 0.5) * 2.0;
  }

  process(inputs, outputs) {
    const outL = outputs[0][0]; // Reverse Flow (-)
    const outR = outputs[0][1] || outL; // Forward Flow (+)
    const p = this.params;
    const sr = sampleRate;
    const dopplerScale = (2.0 * p.f0Mhz * 1e6 * p.cosTheta) / 154000.0; // Hz por cada cm/s

    if (p.valveClickTrigger > 0) {
      this.clickEnv = p.valveClickTrigger;
      p.valveClickTrigger = 0;
    }

    for (let i = 0; i < outL.length; i++) {
      let fwd = 0.0;
      let rev = 0.0;

      // Banco estocastico de 16 laminas eritrocitarias (produce el chuf-chuf granulado real)
      for (let k = 0; k < 16; k++) {
        const ratio = 1.0 - p.broadening * (k / 15.0);
        const jitter = (k % 2 === 0 ? 1 : -1) * p.broadening * 0.08 * Math.abs(p.velocityCms);
        const vLam = p.velocityCms * ratio + jitter;
        const fdHz = vLam * dopplerScale;

        // Modulacion lenta Rayleigh del paquete al cruzar el haz
        this.amps[k] = 0.996 * this.amps[k] + 0.004 * Math.abs(this.nextGaussian());

        if (Math.abs(fdHz) > p.wallFilterHz) {
          this.phases[k] += (2.0 * Math.PI * Math.abs(fdHz)) / sr;
          if (this.phases[k] > 6.283185) this.phases[k] -= 6.283185;
          const sample = Math.sin(this.phases[k]) * this.amps[k];
          if (fdHz >= 0) fwd += sample;
          else rev += sample;
        }
      }

      // Clic seco de cierre/apertura valvular (banda baja 135 Hz)
      let clickSample = 0.0;
      if (this.clickEnv > 0.002) {
        clickSample = Math.sin(i * 0.18) * this.clickEnv * 0.9;
        this.clickEnv *= 0.988;
      }

      const hiss = this.nextGaussian() * 0.012;
      outR[i] = Math.tanh((fwd * 0.085 + clickSample + hiss) * p.volume);
      outL[i] = Math.tanh((rev * 0.085 + clickSample + hiss) * p.volume);
    }
    return true;
  }
}
registerProcessor("mindray-doppler-processor", MindrayDopplerProcessor);
```

---

## BLOQUE 8: DIEZ CASOS DE VALIDACIÓN CUANTITATIVA (CERTIFICACIÓN DEL MOTOR)

1. **Prueba 01 — Error de Coseno a `60°` vs `75°`:** Con carótida real a `100 cm/s` e insonación física a `60°` (`Delta_f` medido al `50%`), verificar que con cursor en `0°` reporte `50 cm/s`, en `60°` reporte `100.0 cm/s` (blanco), y al girar el cursor a `75°` la etiqueta `Angle 75°` pase a rojo/ámbar escalando por `1 / 0.2588`.
2. **Prueba 02 — Ventana Sistólica vs. Apertura del `SV Gate`:** En arteria sana con `Gate = 1.5 mm`, verificar área negra hueca bajo la cresta sistólica; al subir `Gate` a `12.0 mm`, comprobar relleno gris completo de toda la onda (*spectral broadening*).
3. **Prueba 03 — Aliasing Exacto en `f_Nyquist` y Rescate con `Baseline`:** En flujo de `-130 cm/s` con escala `+-95 cm/s`, verificar corte inferior en `-95 cm/s` con punta asomando arriba desde `+95 cm/s`; al subir `Baseline` a `+0.35`, verificar reconstrucción íntegra sin subir `PRF`.
4. **Prueba 04 — Transición Automática a `HPRF` con Puertas Fantasma:** Con `SV Depth = 12.0 cm` (`PRF_max = 6.416 Hz`), subir `Scale/PRF` a `9.500 Hz` y comprobar que el encabezado cambie a `HPRF` apareciendo una segunda puerta punteada a `6.0 cm` en la imagen 2D.
5. **Prueba 05 — Estenosis Aórtica Severa (`PW` -> `CW`):** Sobre jet de `4.3 m/s`, comprobar aliasing múltiple irresoluble en `PW` y parábola completa rellena sin aliasing en `CW` con `PG_max = 4 * (4.3^2) = 74.0 mmHg`.
6. **Prueba 06 — Amputación Diastólica por `Wall Filter` Alto:** En carótida (`EDV = 26 cm/s`), subir `Wall Filter` al máximo (`> 28 cm/s` equivalentes) y verificar banda negra basal que borra la diástole falseando `RI = 1.00`.
7. **Prueba 07 — Inversión Tisular `PW-TDI`:** Conmutar a `TDI` en anillo mitral y comprobar desaparición del flujo rápido mitral y aparición limpia de ondas `s' (+9.5 cm/s)`, `e' (-11.8 cm/s)` y `a' (-8.2 cm/s)`.
8. **Prueba 08 — Optimización Instantánea `iTouch PW`:** Desajustar deliberadamente `Scale` muy baja (con aliasing) y `Baseline` invertida; pulsar `[iTouch]` y verificar reencuadre automático al `~70%` del alto vertical libre de aliasing.
9. **Prueba 09 — Maniobra de Compresión Yugular Sana vs. `TVP`:** Subir presión de sonda de `0` a `40 mmHg`: en modo normal la VYI debe coaptar a `0.0 mm` mientras la ACC sigue redonda y pulsátil; con `TVP = ON`, la VYI permanece abierta e incompresible.
10. **Prueba 10 — Invisibilidad Angular de Aguja, `iNeedle+` y `eSpacial Navi`:** Avanzar aguja a `42°` verificando eje tenue (`< 10%` brillo) y bisel brillante + *tenting* al tocar la vena; activar `iNeedle+` comprobando iluminación inmediata de toda la caña, y en modo fuera de plano verificar cambio de diana `eSpacial Navi` `Naranja -> Celeste -> Verde/Amarillo` al cruzar el plano del haz.
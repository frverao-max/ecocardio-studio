# SPEC · Cinemática Pura del Transductor en $SE(3)$ y Contacto de Huella

**Módulo:** `objetos/transductor/cinematica-se3.mjs`  
**Dependencias:** únicamente `superficies-base/surface-contract.mjs` (cero DOM, cero WebGL).

---

## 1. Sistema de coordenadas del transductor

Centrado en el **centro del lente acústico en contacto con la piel** $\mathbf{p}_0$:
- $+\hat{\mathbf{m}}$ (`markDir`): eje lateral hacia la muesca ámbar (*Notch*).
- $+\hat{\mathbf{b}}$ (`beamDir`): eje axial del haz ultrasónico hacia el interior del tejido (en reposo sobre piel: $\hat{\mathbf{b}}_0 = -\hat{\mathbf{N}}_s$).
- $+\hat{\mathbf{n}}$ (`planeNormal`): eje de elevación perpendicular al plano de corte, garantizando base ortonormal derecha:
  $$\hat{\mathbf{n}} = \hat{\mathbf{b}} \times \hat{\mathbf{m}}$$

## 2. Orden intrínseco de las 5 maniobras (pivote exacto en la piel)

1. **Slide geodésico $(u, v)$:** integra la posición en subpasos de $\le 0.4\text{ cm}$ sobre la superficie $S(u, v)$ aplicando transporte paralelo de $(\hat{\mathbf{b}}, \hat{\mathbf{m}})$ entre normales consecutivas $\hat{\mathbf{N}}_i \to \hat{\mathbf{N}}_{i+1}$.
   - **Marco Local (`local`, por defecto):** desplazamientos en el plano de la sonda (*In-plane* a lo largo de $\hat{\mathbf{m}}'$ y *Out-of-plane* a lo largo de $\hat{\mathbf{n}}'$) transformados según la rotación axial $\psi$.
   - **Marco Anatómico (`anatomical`):** desplazamientos fijos a lo largo de $(\mathbf{t}_u, \mathbf{t}_v)$ de la superficie.
2. **Rotate ($\psi \in [-180^\circ, +180^\circ]$):** rotación axial alrededor de $\hat{\mathbf{b}}$ mediante fórmula de Rodrigues (con *snap* clínico opcional cada `45°` / `90°`).
3. **Tilt / Fan ($\theta \in [-45^\circ, +45^\circ]$):** inclinación fuera del plano alrededor del $\hat{\mathbf{m}}'$ rotado.
4. **Rock / Heel-Toe ($\phi \in [-35^\circ, +35^\circ]$):** balanceo dentro del plano alrededor del $\hat{\mathbf{n}}''$ inclinado. Elevación geométrica del extremo opuesto del lente de ancho $W$:
   $$\Delta z_{\text{talón}} = \frac{W}{2}\sin|\phi|$$
5. **Compress ($c \in [0, 1]$):** indentación a lo largo de la normal entrante de la piel $-\hat{\mathbf{N}}_s$, acotada por el menor valor entre la compresibilidad tisular y el margen al periostio óseo ($0.14\text{ cm}$):
   $$d_{\text{eff}} = \min\!\left(c \cdot d_{\max},\; d_{\text{óseo}} - 0.14\text{ cm}\right)$$

## 3. Contrato de salida (`ContactPacket`)

Devuelve:
- `pose`: marco final en mundo (`origin`, `beamDir`, `markDir`, `planeNormal`).
- `neutralPose` y `afterRotatePose`: referencias exactas para dibujar arcos de ángulo real desde $0^\circ$ sin que giren con la sonda.
- `mechanics`: `effectiveIndentCm`, `hitBoneStop`, `polarAngleDeg`, `rockHeelLiftCm`, `slideFriction01`.
- `coupling`: `airGapMm`, `contactRatio01`, `airDropoutPct`, `boneShadowPct` y perfil de **9 puntos** (`footprint[0..8]`) calibrado con `sim_tx_torax_fisica.py` (`gap <= 3.5 mm` puenteado por gel $Z = 1.48\text{ MRayl}$; superior $\to$ dropout aéreo $R = 0.999$).

## 4. Invariantes verificados automáticamente

- Ortonormalidad de `pose`: $\|\hat{\mathbf{b}}\| = \|\hat{\mathbf{m}}\| = \|\hat{\mathbf{n}}\| = 1$ y productos punto cruzados $< 10^{-6}$.
- Con `rock = 0, tilt = 0, compress = 0` en Nivel 0: `airGapMm == 0`, `contactRatio01 == 1.0`.
- Con `rock = 30°, compress = 0, useGel = false` en sonda lineal (`4.2 cm`): elevación $\approx 1.05\text{ cm} > 0.04\text{ cm}$ $\to$ `airDropoutPct > 0`.
- Aumentar `compress` bajo `rock` moderado reduce `airGapMm` y recupera `contactRatio01` (sinergia *Rock + Compress*).

---

## 5. Catálogo de sondas (`transductor/transductor-specs.mjs`) y fuentes

El simulador define 3 sondas clínicas genéricas en `PROBE_SPECS`. Si `probeSpec` omite `footprintWidthCm`, `cinematica-se3.mjs` utiliza actualmente `4.2 cm` por defecto.

| Sonda (`id`) | Forma del haz (`sectorType`) | Frecuencia (`freqLabel`) | Ancho de huella (`footprintWidthCm`) | Apertura (`apertureDeg`) | Profundidades `min / default / max` (cm) | Estado y fuente |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Linear** (`linear`) | `linear` (rectangular, líneas paralelas) | `10 MHz` | `4.2 cm` (`42 mm`) | `0°` | `3.5 / 6.5 / 10.0` | **Frecuencia `10 MHz`:** dentro de la banda verificada en fichas GE `12L-RS` (`4.2–13.0 MHz`) y Philips `L12-4` (`4–12 MHz`). **Apertura `0°` y forma lineal:** coherentes con haz lineal paralelo (`L12-4`, `12L-RS`, `L12-4s`; Higdon & Tafti, StatPearls NBK570593). **Huella `4.2 cm`:** PENDIENTE DE VERIFICAR como constante exacta (GE `12L-RS` indica huella física `12.7 × 47.1 mm` y FOV `38.4 mm`; Mindray `L12-4s` FOV `38 mm`; Philips `L12-4` apertura `34 mm`). **Profundidades exactas (`3.5 / 6.5 / 10.0 cm`):** PENDIENTE DE VERIFICAR (presets del simulador; Philips Lumify `L12-4` declara profundidad hasta `12 cm`). |
| **Phased Array** (`phased`) | `phased` (sector desde un punto / huella pequeña) | `2.5 MHz` | `1.7 cm` (`17 mm`) | `82°` | `8.0 / 16.0 / 24.0` | **Frecuencia `2.5 MHz`:** dentro de la banda verificada en fichas GE `3Sc-RS` (`1.7–4.0 MHz`) y Philips `S5-1` (`1–5 MHz`). **Forma sectorial:** verificada en `S5-1`, `3Sc-RS`, `P4-2s`. **Huella `1.7 cm`:** PENDIENTE DE VERIFICAR (Philips `S5-1` declara apertura `20.3 mm`; GE `3Sc-RS` huella `23.7 × 18.4 mm`; huella de Mindray `P4-2s`: NO VERIFICADO (sin enlace)). **Apertura `82°`:** PENDIENTE DE VERIFICAR (Philips `S5-1` y Mindray `P4-2s` declaran `90°`; GE `3Sc-RS` declara `120°` en Versana Premier y `90°` en Voluson SWIFT). **Profundidades exactas (`8.0 / 16.0 / 24.0 cm`):** PENDIENTE DE VERIFICAR (profundidad máxima en Philips `S5-1`: NO VERIFICADO (sin enlace)). |
| **Curvilinear** (`curvilinear`) | `curvilinear` (abanico desde cara curva) | `3.5 MHz` | `4.8 cm` (`48 mm`) | `66°` | `8.0 / 18.0 / 24.0` | **Frecuencia `3.5 MHz`:** dentro de la banda verificada en fichas GE `4C-RS` (`2.0–5.0 MHz`) y Philips `C5-1` (`1–5 MHz`). **Forma convexa:** verificada en `C5-1`, `4C-RS`, `C5-2s`. **Huella `4.8 cm`:** PENDIENTE DE VERIFICAR (Philips `C5-1` declara apertura `55.5 mm`; GE `4C-RS` huella `18.3 × 66.2 mm`; Mindray `C5-2s` declara radio convexo `51 mm`, huella acústica: NO VERIFICADO (sin enlace)). **Apertura `66°`:** PENDIENTE DE VERIFICAR (entre GE `4C-RS` `58°` y Mindray `C5-2s` `76°`; Philips `C5-1` declara `111°`). **Profundidades exactas (`8.0 / 18.0 / 24.0 cm`):** PENDIENTE DE VERIFICAR (profundidad máxima en Philips `C5-1`: NO VERIFICADO (sin enlace)). |

### Referencias

1. **Higdon J, Tafti D.** *Ultrasound Physics and Instrumentation.* StatPearls [Internet]. Treasure Island (FL): StatPearls Publishing; 2026 Jan– *(última actualización registrada en NCBI: 2026 Nov 2; metadatos y resumen verificados vía NCBI E-utilities para PMID `34033355` / `NBK570593`, ya que la página web de Bookshelf presentó reCAPTCHA)*.
   - NCBI Bookshelf: https://www.ncbi.nlm.nih.gov/books/NBK570593/
   - PubMed: https://pubmed.ncbi.nlm.nih.gov/34033355/
2. **GE HealthCare — `12L-RS`, `3Sc-RS`, `4C-RS`:**
   - *Versana Premier™ Transducer guide* (July 2024, `DOC2993174`): https://s7d9.scene7.com/is/content/gehealthcare/transducer-guide-versana-ug-enpdf
     - `12L-RS` (p. 2): huella `12.7 × 47.1 mm`, banda `4.2–13.0 MHz`, FOV `38.4 mm` *(el valor previo `~42 mm` queda descartado / NO VERIFICADO (sin enlace))*.
     - `3Sc-RS` (p. 3): huella `23.7 × 18.4 mm`, banda `1.7–4.0 MHz`, FOV `120°`. *(En *Voluson SWIFT Probe Guide*, Sept 2020, `JB00280XE`, https://s7d9.scene7.com/is/content/gehealthcare/swift_eu_probe_guide_jb00280xepdf, p. 2: `1–4 MHz`, FOV `90°`.)*
     - `4C-RS` (p. 2): huella `18.3 × 66.2 mm`, banda `2.0–5.0 MHz`, FOV `58°`.
3. **Philips — `L12-4`, `S5-1`, `C5-1`:**
   - `L12-4` (carro): https://www.usa.philips.com/healthcare/product/HC989605427121/l124-breitbandlinearschallkopf — banda `12–4 MHz`, lineal, apertura `34 mm`, 128 elementos.
   - `Lumify L12-4` (complemento): https://www.usa.philips.com/healthcare/product/HC989605451352/lumify-l12-4-linear-array-transducer — banda `12–4 MHz`, huella `34 mm`, FOV `34.5 mm`, profundidad hasta `12 cm`.
   - `S5-1`: https://www.usa.philips.com/healthcare/product/HC989605412081/s5-1-broadband-sector-array-transducer — banda `5–1 MHz`, sectorial, apertura `20.3 mm`, FOV `90°`, 80 elementos *(profundidad máxima `30 cm`: NO VERIFICADO (sin enlace))*.
   - `C5-1`: https://www.usa.philips.com/healthcare/product/HC989605412041/c5-1 — banda `5–1 MHz`, convexa, apertura `55.5 mm`, FOV `111°`, 160 elementos *(profundidad máxima `30 cm` y radio `45 mm`: NO VERIFICADO (sin enlace))*.
4. **Mindray — `L12-4s`, `P4-2s`, `C5-2s`:**
   - *TE7 Ultrasound System Transducer Family* (`P/N: 0002-08-40352 Rev B`, 10/18): https://www.mindray.com/content/dam/xpace/en_us/products-solutions/products/ultrasound/point-of-care/te7/resources/Mindray_TE7_transducer_family_40352B.pdf
     - `L12-4s` (p. 1): lineal, FOV `38 mm` *(banda de frecuencia MHz: NO VERIFICADO (sin enlace))*.
     - `P4-2s` (p. 2): sectorial, FOV `90°` *(banda `1.5–4.5 MHz` y huella `23.4 × 15.2 mm`: NO VERIFICADO (sin enlace))*.
     - `C5-2s` (p. 1): convexa, FOV `76°`, radio convexo `51 mm` *(banda MHz y huella acústica `64 mm`: NO VERIFICADO (sin enlace))*.

> **Nota:** Decisión pendiente de la autora: ajustar footprintWidthCm de phased y curvilinear a valores reales cuando las fichas estén verificadas.

---

## 6. Plano de corte y campo de visión del haz (`objetos/transductor/plano-corte.mjs` · F1-T05)

**Modelo geométrico del simulador** *(PENDIENTE DE VERIFICAR contra física de ultrasonido y geometría exacta de matriz de elementos)*:

- **Proyección mundo ↔ plano de corte:**
  - `worldToScan(pose, punto)`: dado $\mathbf{d} = \mathbf{p} - \mathbf{p}_0$,
    $$\text{lateralCm} = \mathbf{d}\cdot\hat{\mathbf{m}},\quad \text{depthCm} = \mathbf{d}\cdot\hat{\mathbf{b}},\quad \text{elevationCm} = \mathbf{d}\cdot\hat{\mathbf{n}}$$
    donde `elevationCm` es la distancia firmada fuera del plano a lo largo de `planeNormal`.
  - `scanToWorld(pose, lateralCm, depthCm)`: $\mathbf{p} = \mathbf{p}_0 + \text{lateralCm}\cdot\hat{\mathbf{m}} + \text{depthCm}\cdot\hat{\mathbf{b}}$ (coincide con `lib/probe-geometry.mjs`).
- **Forma del campo de visión (`isInsideFieldOfView(spec, lateralCm, depthCm, depthMaxCm)`):**
  - `linear`: rectángulo de ancho $W = \text{footprintWidthCm}$ ($|\text{lateralCm}| \le W/2$) para $0 \le \text{depthCm} \le \text{depthMaxCm}$.
  - `phased` y `curvilinear`: abanico de apertura $\alpha = \text{apertureDeg}$ con vértice virtual detrás de la piel a distancia
    $$d_{\text{ápice}} = \frac{W/2}{\tan(\alpha/2)}$$
    de modo que en piel ($\text{depthCm}=0$) el ancho es $W$, el semi-ancho lateral crece con la profundidad como $(d_{\text{ápice}} + \text{depthCm})\tan(\alpha/2)$, y el límite distal sigue el arco radial $\sqrt{\text{lateralCm}^2 + (\text{depthCm} + d_{\text{ápice}})^2} \le d_{\text{ápice}} + \text{depthMaxCm}$ con $0 \le \text{depthCm} \le \text{depthMaxCm}$.

---

## 7. Marcador de orientación (Notch) y convención de pantalla (`objetos/transductor/notch.mjs` · F1-T06)

- **Dirección 3D (`notchWorldDir(pose)`):** apunta siempre a **`+markDir`** de la pose.
  - En reposo (`rotateDeg = 0°`) sobre `FlatPlaneSurfaceLevel0`: `beamDir = [0, 0, -1]`, `markDir = [1, 0, 0]`, `planeNormal = beamDir × markDir = [0, -1, 0]`.
  - Al aplicar **`rotateDeg = +90°`** alrededor de `beamDir` (fórmula de Rodrigues en `cinematica-se3.mjs`), `markDir` gira a `[0, -1, 0]`, que coincide con **`+planeNormal` de la pose neutra (`0°`)**.
- **Convención de pantalla (`notchScreenSide(spec, convencion)`):**
  - **Cardiológica (`"cardiologica"`):** marcador de orientación en la parte superior **derecha** (`"right"`).
  - **Radiológica / general (`"radiologica"`):** marcador de orientación en la parte superior **izquierda** (`"left"`).
  - **Sin convención explícita:** usa `spec.defaultMarkerSide` (`linear: "left"`, `phased: "right"`, `curvilinear: "left"`).
- **Proyección horizontal (`lateralToScreenX`):**
  $$x_{\text{px}} = \frac{W_{\text{px}}}{2} + s \cdot \frac{\text{lateralCm}}{\text{halfSpanCm}} \cdot \frac{W_{\text{px}}}{2}, \qquad s = \begin{cases} +1 & \text{si marcador en } \texttt{"right"} \\ -1 & \text{si marcador en } \texttt{"left"} \end{cases}$$
  De este modo, cualquier estructura en el lado del notch (`lateralCm > 0`) se dibuja siempre del lado del marcador en pantalla (principio *dot matches the dot*). Cambiar de convención invierte izquierda/derecha en pantalla sin alterar la dirección 3D del notch.

### Referencias verificadas (F1-T06)

1. **Anstey J, Bhasin A, Franco-Sadud R, ..., Soni NJ (2026).** *Defining minimum image quality criteria for common diagnostic point-of-care ultrasound images: A position statement of the Society of Hospital Medicine.* Journal of Hospital Medicine, 2026 Feb. PMID: `40977478` · PMCID: `PMC12865264` · DOI: `10.1002/jhm.70156`.
   - PubMed: https://pubmed.ncbi.nlm.nih.gov/40977478/
   - PMC: https://pmc.ncbi.nlm.nih.gov/articles/PMC12865264/
   - Dato verificado (texto completo BioC): consenso 97% para marcador de orientación en la esquina superior **derecha** en imágenes cardíacas (*cardiology*) y esquina superior **izquierda** en pulmón/abdomen/general (*radiology*).
2. **Goyal P, Minardi J, Sakhuja A (2021).** *Cardiac Ultrasound for the Nephrologist: Know Thy Heart to Know Thy Kidneys.* Advances in Chronic Kidney Disease, 2021 May;28(3):208–217. PMID: `34906305` · PMCID: `PMC8675608` · DOI: `10.1053/j.ackd.2021.04.001`.
   - PubMed: https://pubmed.ncbi.nlm.nih.gov/34906305/
   - PMC: https://pmc.ncbi.nlm.nih.gov/articles/PMC8675608/
   - Dato verificado (texto completo BioC): convención cardiológica ubica el marcador en el lado **derecho** del monitor y aplica el principio *“dot matches the dot”* (las estructuras hacia donde apunta el marcador de la sonda aparecen del lado del marcador en pantalla).

---

## 8. Suavizado del movimiento (`objetos/transductor/suavizado.mjs` · F1-T07)

Filtro sin DOM aplicado a la pose `{ origin, beamDir, markDir, planeNormal }` entre cuadros:

- **Posición (`origin`):** filtro exponencial de primer orden independiente de los cuadros por segundo:
  $$\alpha(\Delta t) = 1 - e^{-\Delta t / \tau}, \qquad \tau = 65\text{ ms}$$
  - Tiempo al 95 %: $T_{95} = -\tau \ln(0.05) \approx 194.7\text{ ms} \le 300\text{ ms}$.
  - Respuesta monótona y críticamente amortiguada: nunca sobrepasa el objetivo (cero rebote).
  - Umbral de asentamiento (`settlePosEpsCm = 1e-4 cm`, `settleAngleEpsRad = 1e-4 rad`): con la entrada quieta la pose se fija exactamente al objetivo (cero temblor).
- **Orientación (`beamDir`, `markDir`, `planeNormal`):** interpolación esférica (**SLERP**) de arco más corto sobre cuaternión unitario en $SO(3)$ (conversión de Shepperd desde $R = [\hat{\mathbf{b}}, \hat{\mathbf{m}}, \hat{\mathbf{n}}]$) con re-ortonormalización derecha en cada paso.
- **Modo apagado (`enabled = false`):** devuelve una copia exacta e inalterada de la pose entregada por `solveTransducerOnSurface`.

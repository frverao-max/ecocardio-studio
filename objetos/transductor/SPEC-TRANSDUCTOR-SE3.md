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
| **Linear** (`linear`) | `linear` (rectangular, líneas paralelas) | `10 MHz` | `4.2 cm` (`42 mm`) | `0°` | `3.5 / 6.5 / 10.0` | **Forma, frecuencia y apertura `0°`:** Grogan & Mount, *Ultrasound Physics and Instrumentation*, StatPearls (NCBI Bookshelf NBK570593, PMID 34033355; lineal = haz rectangular de alta frecuencia, rango 5–15 MHz). **Huella `4.2 cm`:** compatible con ficha GE 12L-RS (~42 mm; rango comercial 34–42 mm en Philips L12-4 / Mindray L12-4s / GE 12L-RS). **Profundidades exactas (`3.5 / 6.5 / 10.0 cm`):** PENDIENTE DE VERIFICAR (presets del simulador; literatura confirma uso superficial ≤ 7–10 cm). |
| **Phased Array** (`phased`) | `phased` (sector desde un punto / huella pequeña) | `2.5 MHz` | `1.7 cm` (`17 mm`) | `82°` | `8.0 / 16.0 / 24.0` | **Forma y frecuencia:** Grogan & Mount, StatPearls NBK570593 / PMID 34033355 (sectorial cardíaca de baja frecuencia, 1.5–5 MHz; Philips S5-1: 1–5 MHz; Mindray P4-2s: 1.5–4.5 MHz). **Huella `1.7 cm`:** PENDIENTE DE VERIFICAR (fichas contrastadas: GE 3Sc-RS ~18–24 mm, Philips S5-1 20.3 mm, Mindray P4-2s 23.4 × 15.2 mm; sin ficha con 17.0 mm exactos). **Apertura `82°`:** PENDIENTE DE VERIFICAR (fichas estándar reportan sector de 90°). **Profundidades exactas (`8.0 / 16.0 / 24.0 cm`):** PENDIENTE DE VERIFICAR (fichas alcanzan hasta 25–30 cm; presets del simulador). |
| **Curvilinear** (`curvilinear`) | `curvilinear` (abanico desde cara curva) | `3.5 MHz` | `4.8 cm` (`48 mm`) | `66°` | `8.0 / 18.0 / 24.0` | **Forma y frecuencia:** Grogan & Mount, StatPearls NBK570593 / PMID 34033355 (convexa abdominal de baja frecuencia, 2–5 MHz; Philips C5-1: 1–5 MHz; GE 4C-RS: 2–5.5 MHz). **Huella `4.8 cm`:** PENDIENTE DE VERIFICAR (sondas abdominales contrastadas: Mindray C5-2s ~64 mm, GE 4C-RS ~65 mm; sin ficha con 48 mm exactos). **Apertura `66°`:** PENDIENTE DE VERIFICAR (entre GE 4C-RS 58° y Mindray C5-2s 75°–76°, sin ficha exacta en 66°). **Profundidades exactas (`8.0 / 18.0 / 24.0 cm`):** PENDIENTE DE VERIFICAR (fichas alcanzan hasta 30 cm; presets del simulador). |

**Referencias verificadas:**
1. Grogan SP, Mount CA. *Ultrasound Physics and Instrumentation.* StatPearls [Internet]. Treasure Island (FL): StatPearls Publishing; 2023. NCBI Bookshelf: `https://www.ncbi.nlm.nih.gov/books/NBK570593/` · PubMed: `https://pubmed.ncbi.nlm.nih.gov/34033355/`
2. Fichas de referencia de sondas clínicas comerciales contrastadas: GE `12L-RS` / `3Sc-RS` / `4C-RS`, Philips `L12-4` / `S5-1` / `C5-1`, Mindray `L12-4s` / `P4-2s` / `C5-2s` (usadas únicamente para contraste de rangos reales; las constantes exactas no coincidentes quedan marcadas como `PENDIENTE DE VERIFICAR`).

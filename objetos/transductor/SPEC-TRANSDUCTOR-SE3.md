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

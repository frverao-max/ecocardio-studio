# 02 · Muñeca y Carpo (8 Huesos, Túnel Carpiano y Ligamentos)

## 1. Propósito clínico y educativo
Representar fielmente las **2 filas del carpo** (proximal: escafoides, semilunar, piramidal, pisiforme; distal: trapecio, trapezoide, grande, ganchoso), el **techo del túnel carpiano** (retináculo flexor) y los ligamentos estabilizadores. Es la zona crítica donde las desviaciones de muñeca al ecografiar elevan la presión intratúnel (riesgo WRMSD).

## 2. Fuentes reales vs. `PENDIENTE DE VERIFICAR`
- **Rangos fisiológicos de muñeca:** Fan S et al. 2019 (**PMID `31413492`**) y Ryu JY et al. 1991 (**PMID `1861019`**): ext/flex `[-70°, +80°]`, desv. radial/cubital `[-20°, +40°]`.
- **Umbrales de presión del túnel carpiano:** Keir PJ et al. 2007 (**PMID `17315846`**): 25 mmHg (`-26.6°/+37.7°` F/E, `-17.8°/+12.1°` R/U) y 30 mmHg (`-32.7°/+48.6°` F/E, `-21.8°/+14.5°` R/U).
- **Anatomía gráfica:** Netter 5a ed., **Lám. 440–443, 456** (pilares óseos, retináculo flexor/extensor, radiocarpiano palmar/dorsal, cubitocarpiano palmar, colaterales y DRUJ).
- **`PENDIENTE DE VERIFICAR`:** coordenadas locales exactas `[x, y, z]` y semiejes de `CARPAL_BONES_LOCAL`, reparto 60%/40% radiocarpiano/mediocarpiano y espesores de ligamentos.

## 3. Fórmulas matemáticas y números exactos
- **Eje longitudinal central:** Grande (`capitate`) en `X = 0.00 cm` alineado directamente bajo la base del 3º metacarpiano.
- **8 huesos carpianos en `wristFrame` (`+X` radial, `+Y` distal, `+Z` palmar):**
  - Proximal: escafoides `[1.18, 0.44, 0.08]`, semilunar `[0.16, 0.36, -0.02]`, piramidal `[-0.92, 0.40, -0.05]`, pisiforme `[-1.24, 0.44, 0.48]`.
  - Distal: trapecio `[1.66, 1.14, 0.28]`, trapezoide `[0.88, 1.22, -0.02]`, grande `[0.00, 1.28, -0.04]`, ganchoso `[-1.02, 1.18, 0.08]` (ensanchado `rx = 0.62` para articular D4 y D5).
- **Arco del retináculo flexor (techo del túnel carpiano):**
  $$x(u) = s\,(1.52 - 2.86u),\quad y(u) = 0.92 + 0.08\sin(\pi u),\quad z(u) = 0.86 + 0.30\sin(\pi u),\quad u \in [0, 1]$$
  Los tendones flexores cruzan en `z ≈ 0.52..0.54 cm`, siempre **dentro** del túnel debajo del retináculo.
- **Reparto de movimiento muñeca (`brazo-ik.mjs`):** `60%` radiocarpiana + `40%` mediocarpiana suman exactamente el ángulo total.

## 4. Código, archivos y pruebas
- `objetos/mano-biomecanica/anatomia-y-rom.mjs` (`CARPAL_BONES_LOCAL`, `JOINT_ROM_SPECS`)
- `objetos/mano-biomecanica/brazo-ik.mjs`
- `objetos/mano-biomecanica/piezas-anatomicas-netter.mjs` (`netter_carpal_retinacula`, `netter_wrist_ligaments`, `netter_bone_landmarks`)
- **Pruebas:** `tests/m-pro-1-anatomia-mano.test.mjs`, `tests/m-pro-2-mecanicas-ik.test.mjs`, `tests/m-pro-8-estructura-mano.test.mjs` (`a`), `tests/m-pro-9-netter-piezas.test.mjs` (`c`).

## 5. Traductor visual
Cada carpiano se tesela como elipsoide orientado en `(wf.x, wf.y, wf.z)`. Los ligamentos cordonales usan cilindros (`appendCord`) y los retináculos usan bandas arqueadas (`appendRibbonBox`) pintadas con colores independientes (`bone`, `ligament`, `tfcc`) en WebGL2.

## 6. Errores históricos corregidos y aprendizajes
- **Antes (`M-PRO-7`):** los metacarpianos D2 y D5 estaban separados `> 12 mm` del trapezoide y ganchoso. **Fix (`M-PRO-8`):** anclar las 5 bases CMC directamente sobre la fila distal (`3.4–4.5 mm` centro a centro, `0` flotantes).
- **Aprendizaje:** el túnel carpiano no es decorativo; al validar `z_tendón < z_retináculo` en prueba automática (`m-pro-9 c`), garantizamos que los tendones jamás salgan por el dorso.

## 7. Cómo reutilizar y calibrar
Usa `calibrateCarpalCmcAlignment()` en `herramientas/auto-calibrador.mjs` para recalibrar offsets CMC al cambiar escalas o perfiles antropométricos.

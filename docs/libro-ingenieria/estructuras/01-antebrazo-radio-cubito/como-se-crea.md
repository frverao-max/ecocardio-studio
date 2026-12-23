# 01 · Antebrazo: Radio, Cúbito y Membrana Interósea

## 1. Propósito clínico y educativo
Separar claramente el **cúbito** (eje fijo del antebrazo) del **radio** (hueso móvil que gira y arrastra el carpo durante la pronosupinación). Al manipular un transductor ecográfico, entender esta unidad explica por qué `Rotate` depende de la pronosupinación radiocubital y cómo una pronación extrema sostenida (`> 70°`) sobrecarga el antebrazo.

## 2. Fuentes reales vs. `PENDIENTE DE VERIFICAR`
- **Morfometría distal del radio:** Chaitantipongse S et al. 2026, *J Hand Surg Asian Pac Vol*, **PMID `41508619`** (`n=200`):
  - Inclinación radial: `22.8°` (`radialInclinationDeg`)
  - *Tilt* volar: `13.5°` (`volarTiltDeg`)
  - Altura radial: `1.07 cm` (`10.7 mm`)
  - Varianza cubital: `-0.02 cm` (`-0.2 mm`)
- **Referencia cruzada:** Bilgin Y et al. 2023, **PMID `37719260`** (`n=981`).
- **Cinemática DRUJ:** King GJ et al. 1986 (**PMID `3794232`**); Galik K et al. 2007 (**PMID `17923306`**).
- **Longitudes por perfil operador:** `promedio` (`25.5 / 24.4 cm` base), `hombre` Quddusi 2026 (**PMID `42666922`**: `27.78 / 26.57 cm`), `mujer` Mall 2001 (**PMID `11230943`**: `23.8 / 22.0 cm`).
- **Relieves y ligamentos:** Netter 5a ed., **Lám. 427, 442, 443** (tubérculo de Lister, apófisis coronoides, membrana interósea y cuerda oblicua).
- **`PENDIENTE DE VERIFICAR`:** espesor geométrico de `tfccThicknessCm` (`0.28 cm`), distancia `drujCenterToCenterCm` (`1.93 cm`) y espesores visuales de la membrana interósea.

## 3. Fórmulas matemáticas y números exactos
- **Cúbito fijo (`elbowFrame`):**
  - `ulnaProx = elbowFrame → [s * (-1.15), 0, 0]`
  - `ulnaDist = elbowFrame → [s * (-1.15), L_ulna, 0]` (`s = +1` derecha, `-1` izquierda)
- **Marco DRUJ centrado en cabeza cubital distal:**
  - `drujFrame` rota alrededor de `+Y` un ángulo `s * forearmPronoSup` (`-85°` pronación a `+85°` supinación).
  - `forearmDistalOrigin = drujFrame → [-s * (-1.15), 0, 0]`
  - `radiusDist = forearmDistalFrame → [s * 0.78, -0.02, +0.02]` (siempre bajo escafoides y semilunar).
- **Rigidez exacta del radio (`radiusProx`):**
  $$\Delta x = r_{\text{dist},x} - r_{\text{prox},x},\quad \Delta z = r_{\text{dist},z} - r_{\text{prox},z}$$
  $$r_{\text{prox},y} = r_{\text{dist},y} - \sqrt{\max\!\left(1,\; L_{\text{radio}}^2 - \Delta x^2 - \Delta z^2\right)}$$
- **Epífisis distal radial sólida (loft 5 anillos × 12 segs):**
  $$y_{\text{tilt}} = \left((x - 0.68)\tan(22.8^\circ)\cdot 0.48 - (z - 0.02)\tan(13.5^\circ)\cdot 0.45\right)\cdot f_{\text{flare}}$$
  El anillo distal integra la apófisis estiloides radial sin costura en el borde radial (`ca > 0.35`).
- **Membrana interósea bilaminar:** 10 franjas longitudinales interpolando `t ∈ [0.22, 0.90]` entre `radius` y `ulna`, girando helicoidalmente en cada cuadro.

## 4. Código, archivos y pruebas
- `objetos/mano-biomecanica/anatomia-y-rom.mjs` (`RADIOCARPAL_MORPHOMETRY`, `OPERATOR_BONE_PROFILES`)
- `objetos/mano-biomecanica/cinematica-mano.mjs` (`solveIsolatedArmHandFK`)
- `objetos/mano-biomecanica/mano-mesh-builder.mjs` (`appendFlaredDistalRadius`)
- `objetos/mano-biomecanica/piezas-anatomicas-netter.mjs` (`netter_forearm_ligaments`, `netter_bone_landmarks`)
- **Pruebas:** `tests/f1-m-articulaciones.test.mjs`, `tests/m-pro-7-radio-carpo-capas.test.mjs`, `tests/m-pro-8-estructura-mano.test.mjs`, `tests/m-pro-9-netter-piezas.test.mjs`.

## 5. Traductor visual (números → imagen 3D)
Los vértices de `radiusPos`, `ulnaPos` y la membrana (`Float32Array`) + normales (`computeVertexNormals`) se envían a **WebGL2 (`src/webgl3d.js`)**. El *Vertex Shader* multiplica cada punto por la matriz `viewProj` y el *Fragment Shader* sombrea con iluminación anatómica usando los colores de la paleta activa (`radius`, `ulna`, `ligament`).

## 6. Errores históricos corregidos y aprendizajes
- **Antes (`M-PRO-6`):** un desfase `+0.28π` separaba el radio distal del escafoides al pronar. **Fix (`M-PRO-7`):** anclar `radiusDist` al mismo `forearmDistalFrame` que el carpo (`3.2 mm` constantes en `-85°..+85°`).
- **Antes (`M-PRO-7`):** la epífisis distal eran 2 tubos en horquilla "Y" con un hueco central y un cono aparte con línea de costura. **Fix (`M-PRO-8/9`):** *loft* sólido continuo de 5×12 con estiloides fundida.
- **Antes (`F1-M01`):** el radio variaba `0.45 cm` de longitud al pronar. **Fix:** resolver `rProxElY` por Pitágoras 3D (`error < 1e-5 cm`).

## 7. Cómo reutilizar y calibrar
Importa `solveIsolatedArmHandFK` sin DOM en cualquier otro proyecto o simulador. Para auditar y optimizar el acople radiocarpiano usa `herramientas/auto-calibrador.mjs` manteniendo fijos los ángulos verificados (`22.8°` / `13.5°`).


---

## Actualización `M-PRO-38` (2026-12-22) · Fase 2: 16 músculos diferenciados + tendones del antebrazo y 19 intrínsecos de mano con picking individual Netter

- **Compartimento anterior del antebrazo (8 músculos · Netter Lám. 432–435):** `muscle_pronator_teres`, `muscle_flexor_carpi_radialis` (+ tendón), `muscle_palmaris_longus` (+ tendón), `muscle_flexor_carpi_ulnaris` (+ tendón), `muscle_flexor_digitorum_superficialis` (+ tendón), `muscle_flexor_digitorum_profundus` (+ tendón), `muscle_flexor_pollicis_longus` (+ tendón), `muscle_pronator_quadratus`.
- **Compartimento posterior/lateral del antebrazo (8 músculos · Netter Lám. 436–438):** `muscle_brachioradialis` (+ tendón), `muscle_extensor_carpi_radialis_longus` (+ tendón), `muscle_extensor_carpi_radialis_brevis` (+ tendón), `muscle_extensor_digitorum` (+ tendón), `muscle_extensor_digiti_minimi` (+ tendón), `muscle_extensor_carpi_ulnaris` (+ tendón), `muscle_supinator`, `muscle_apl_epb_epl` (+ tendón).
- **19 músculos intrínsecos de la mano separados individualmente:** tenar (4), hipotenar (4), interóseos dorsales (4), interóseos palmares (3) y lumbricales (4), 100% acoplados al Motor Procedural (`muscleScale`, `forearmScale`, `tendonRelief`, `liveContraction`).
- **Prueba automatizada:** `tests/m-pro-38-musculos-antebrazo-mano-netter.test.mjs` (`23/23` en verde).

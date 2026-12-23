# 03 · Mano, Dedos (D2–D5) y Pulgar (D1)

## 1. Propósito clínico y educativo
Modelar con fidelidad articular las **14 falanges + 5 metacarpianos**, la **oposición en silla de montar del pulgar**, el **acople tendinoso natural de los dedos**, las **placas palmares**, **ligamentos colaterales**, **poleas anulares fibrosas** (`A1/A2/A4`) y el **capuchón extensor dorsal**. Es la unidad que permite estudiar agarres reales del transductor (`palmar`, `lápiz`, `pinza`).

## 2. Fuentes reales vs. `PENDIENTE DE VERIFICAR`
- **Acople tendinoso IFD–IFP (`DIP = 0.76 · PIP`):** Hahn P et al. 1995, *J Hand Surg Br*, **PMID `8543884`**.
- **Extensión MCF de dedos (`-22°`):** B K MI et al. 2024, **PMID `39345665`** (`n=195`).
- **Sistema articular CMC del pulgar:** Burke SW et al. 2013, *J Biomech*, **PMID `23357698`**.
- **Abducción CMC pulgar (`0–60°`):** Dinh HG et al. 2025, **PMID `40807797`** (MCP y IP del pulgar marcados `PENDIENTE DE VERIFICAR` por `n=5`).
- **Anatomía gráfica:** Netter 5a ed., **Lám. 441, 444, 446, 448, 452, 457**.
- **`PENDIENTE DE VERIFICAR`:** longitudes óseas absolutas individuales de cada metacarpiano/falange, coeficientes de `cmcPron` y `palmarArch`, y espesores de poleas/tendones.

## 3. Fórmulas matemáticas y números exactos

### A. Pulgar (D1 · Articulación CMC en silla de montar)
- **3 articulaciones:** CMC (2 DoF activos + pronación axial automática) → MCP (1 DoF) → IP (1 DoF).
- **Pronación conjunta automática (oposición):**
  $$\text{cmcPron} = \operatorname{clamp}(0.55\cdot\text{cmcAbd} + 0.35\cdot\text{cmcFlex},\; 0^\circ,\; 58^\circ)$$
- **Cadena de rotaciones locales (`cinematica-mano.mjs`):**
  $$F_{\text{CMC}} = R_z(-s\cdot 34^\circ)\; R_x(18^\circ)\; R_x(\text{cmcAbd})\; R_z(s\cdot 0.85\cdot\text{cmcFlex})\; R_y(s\cdot\text{cmcPron})$$
  Luego se traslada `4.5 cm` (1º MC) → `Rx(mcpFlex)` → `3.1 cm` (falange proximal) → `Rx(ipFlex)` → `2.3 cm` (falange distal).
- **2 huesos sesamoideos:** desplazados `±0.22 cm` lateral y `+0.44 cm` palmar respecto a la articulación MCP del pulgar.

### B. Dedos D2–D5 (Acople SORL y Divergencia Palmar)
- **Divergencia metacarpiana (`metaFan`):** Índice `-7.5°`, Medio `0°`, Anular `+8.5°`, Meñique `+15.5°` (los nudillos se abren al ancho palmar adulto desde bases compactas en el carpo).
- **Arco palmar cubital:** Anular recibe `0.45 × palmarArch` en flexión (`-0.35` en rotación), Meñique recibe `0.95 × palmarArch` (`-0.75` en rotación).
- **Acople flexor interfalángico (SORL):**
  $$\text{dipFlex} = \operatorname{clamp}(0.76 \cdot \text{pipFlex},\; 0^\circ,\; 80^\circ)$$

### C. Marco local por falange (`makeSegmentFrame` en Netter)
Para cada segmento óseo `A → B` se construye una base ortonormal `(x, y, z)` donde `+y` sigue el eje del hueso y `+z` apunta siempre hacia palmar (`dot(z, wristZ) > 0`). Así:
- Tendón flexor, placa palmar y poleas `A2`/`A4`/`A1` van siempre en `+z`.
- Tendón extensor y capuchón dorsal sobre MCP van siempre en `-z`.
- Ligamentos colaterales radial y cubital van siempre en `±x`.

## 4. Código, archivos y pruebas
- `objetos/mano-biomecanica/anatomia-y-rom.mjs` (`DIP_PIP_COUPLING_RATIO`, `SEGMENT_LENGTHS_CM.fingers`)
- `objetos/mano-biomecanica/cinematica-mano.mjs` (`buildHandFromWristFrame`)
- `objetos/mano-biomecanica/piezas-anatomicas-netter.mjs` (`netter_hand_ligaments`, `netter_flexor_tendons`, `netter_flexor_pulleys`, `netter_extensor_tendons` — en **M-PRO-20**: placas palmares redondeadas con elipsoides sin esquinas salientes, ligamentos CMC 1–5 e intercarpianos, poleas `A1/A2/A3/A4`, tendón `APL`, bandas sagitales y `materialId` `1/5`)
- `objetos/mano-biomecanica/musculos-mano-netter.mjs` (**M-PRO-20/M-PRO-22**, módulo puro `<= 4,800` tris): 23 entradas de catálogo `NETTER_MUSCLES_CATALOG` (eminencia tenar, aductor del pulgar oblicuo y transverso, hipotenar + palmar corto, 4 interóseos dorsales, 3 palmares, 4 lumbricales, aponeurosis palmar en **4 haces fibrosos longitudinales curvos + banda transversa superficial**, y masas flexora/extensora del antebrazo cuando `showArm === true`). Escala en vivo con `evaluateProceduralDynamics` (`thenarBulge`, `hypothenarBulge`, `interosseiBulge`, `forearmBulge`, `effortTint`) manteniendo despeje SDF (`≥ 0.08 cm` sonda, `≥ 0.16 cm` piel). *Nota: espesores y factores de abultamiento marcados `PENDIENTE DE VERIFICAR` contra RM/ecografía morfométrica.*
- `objetos/mano-biomecanica/motor-procedural.mjs` (**M-PRO-22**, módulo puro): presets `estandar`, `delgada`, `atletica`, `edematosa`, generador determinista LCG por semilla (`generateProceduralHandVariant`) y cálculo dinámico de activación/abultamiento muscular, tinte hiperémico, espesores histológicos concéntricos y elasticidad de pulpejos.
- `objetos/mano-biomecanica/mano-mesh-builder.mjs` (**M-PRO-20**): cartílago hialino articular (`hand_articular_cartilage`, `materialId: 2`), asignación de `materialId` (`1` hueso, `2` cartílago/TFCC, `3` músculo estriado SSS, `5` ligamentos/tendones/aponeurosis, `6` piel), contornos nítidos Cel-Shading (`noOutline: false`).
- **Pruebas:** `tests/f1-m-articulaciones.test.mjs`, `tests/m-pro-8-estructura-mano.test.mjs`, `tests/m-pro-9-netter-piezas.test.mjs` (`d`), `tests/m-pro-20-musculos-piel-cel.test.mjs` (`6/6`).

## 5. Traductor visual
Los huesos se construyen como cilindros anatómicos con epífisis (`appendBoneSegment`), las poleas como anillos cerrados (`appendAnnularPulley`), los músculos como vientres fusiformes (`appendMuscleBelly` con `materialId: 3` → estrías helicoidales y *subsurface* de hemoglobina en `src/webgl3d.js`), y los tendones como polilíneas continuas (`appendPolylineCord`, `materialId: 5`). En **M-PRO-20**, el **Estudio 3D** activa **`Cel-Shading` (`hyrule`)** por defecto (además de `Cel Anime`, `Lámina Netter` y `Atlas HD`) con contornos de tinta nítidos (`showInk: true`, `detailStrength: 0.85`).

## 6. Errores históricos corregidos y aprendizajes
- **Antes (`F1-M-CORRECCIONES`):** `DIP/PIP` usaba `0.67` en vez de `0.76` (Hahn 1995) y `MCF ext` estaba en `-15°` en vez de `-22°` (B K 2024).
- **Antes (`M-PRO-7`):** los tendones dorsales flotaban fuera de la piel FCO en modo Híbrido. **Fix (`M-PRO-8`):** leer siempre el esqueleto activo (`fcoSkel` o `handResult`).
- **Antes (`M-PRO-20`):** en `fco-hand-skin.mjs`, `thumb.joints[0]` arrancaba en `FCO_THUMB_CENTERS[0] = [-32.0, -10.0, 22.0] mm`, dejando **`5.01 cm`** de vacío entre Trapecio y 1.er metacarpiano (y el tendón FPL cruzaba el aire); además, en maniobras combinadas extremas (`Tilt -45° + Rock ±35°`), el pulgar se despegaba hasta `1.61 cm`. **Fix (`M-PRO-21`):** `FCO_THUMB_CMC_BASE_MM = [-16.4, -44.8, -1.0]` mm y `FCO_THUMB_MCP_REST_MM = [-33.5, -4.0, 22.0]` mm (1.er MC real `~4.6 cm` pegado al Trapecio, tendón FPL pegado al hueso), radio real del pulgar FCO (`0.38/0.34/0.32/0.28 cm`), pivote de elevación `2.5°` (solo en maniobras activas) y adhesión deslizante sobre la carcasa (`tipSd` peso `260`, `padOffset = 0.34 cm`) → **`162/162` combinaciones** con `touch = true` y `thSd <= 0.68 cm` (`tests/m-pro-21-pulgar-transductor.test.mjs`).
- **Aprendizaje:** crear un marco local seguro por cada falange garantiza que poleas, placas palmares y ligamentos jamás se inviertan ni se despeguen a `MCP=70°, PIP=80°`.

### D. Optimización integral del meñique (`D5`) en las 6 maniobras (`M-PRO-23`, `?v=20261221mpro23`)
- **Problema previo:** en `Tilt` negativo (`-35° / -45°`), el meñique flotaba (`0.86–1.37 cm`) porque la pared rígida `pipY >= 1.1` frenaba el descenso incluso lejos de la sonda; en `Tilt +35°/+45°`, `palmar` y `ondulada rock+25`, saturaba `mcpAbd = +15°..+18°`; en `Slide/Rotate/Compress` casi no flexionaba (`Δ = 2°–4°`).
- **Solución (`objetos/mano-biomecanica/agarre-transductor-ik.mjs` + `cinematica-mano.mjs`):**
  - **`pinkyBias` dinámico** (solo cuando `useFcoRig && !isNeutral`, dejando intactos los presets neutros de `M-PRO-16/17/18`):
    - `wantTipSkin = clamp(0.41 - compDelta·0.05, 0.38, 0.45)`, `wantDipSkin = clamp(0.56 - compDelta·0.08 + max(0, -rockN)·0.12, 0.44, 0.72)`.
    - Guía postural suave hacia `prefMcpFlex`, `prefPipFlex`, `prefAbd` modulada por `slideU`, `slideV`, `rotNorm`, `tiltN`, `rockN` y `compDelta`.
  - **Compuerta física de `pipY`:** `pipY < 0.75` solo penaliza cuando `pipH < 1.35 cm` (cerca de la carcasa), evitando que la sonda inclinada `-45°` bloquee el apoyo cutáneo.
  - **Adhesión y ergonomía:** `skin_anchor` (`110×` punta, `55×` `DIP`, correa `hSd > 2.8` suavizada `20 → 4`), `tucked` (`85×` punta, `45×` `DIP`), penalización `|mcpAbd| > 11°` (`180×` / `140×`), semillas multipostura (incl. `{ mcpFlex: -10, mcpAbd: 4, pipFlex: 62 }`) y **adhesión deslizante en `palmar`** (`tipSd` peso `160`, `dTarget` peso `22`).
- **Resultados verificados (`tests/m-pro-23-menique-movimientos.test.mjs`, `234/234 + 10/10`):**
  - `tilt-35`: `skinTip 0.86 → 0.39 cm`, `mcpAbd = 0.0°` · `tilt-45`: `1.37 → 0.47 cm`, `mcpAbd = 2.0°`.
  - `T-35 R-30 C60`: `0.88 → 0.37 cm`, `mcpAbd = -7.0°` · `T-45 R+35 C100`: `1.24 → 0.46 cm`, `mcpAbd = 8.0°`.
  - `T+35 R+30 C60`: `skinTip 0.90 → 0.67 cm`, `mcpAbd +18.0° → -2.0°`, `minH = 0.24 cm` (0 penetración).
  - `palmar tilt+35`: `prbSd 0.24 → 0.27 cm`, `mcpAbd +18° → +12°` · `palmar comp100`: `prbSd 0.63 → 0.38 cm`, `mcpAbd = +12°`.
  - `cupula tilt-30`: `0.58 → 0.44 cm` (`0.0°`) · `ondulada rock+25`: `0.40 cm`, `mcpAbd +15° → +11°`.
  - Flexibilidad real `Δ >= 3°` en las 6 maniobras; en `rock-35`, el desnivel físico `mcpSkin = 2.78 cm` impone descenso monótono (`pipSkin = 2.19 cm ≤ max(1.75, mcpSkin - 0.35)`).

### E. Naturalidad diferenciada `D1–D5` en `Slide`, `Rotate`, `Tilt` y `Rock` (`M-PRO-25`, `?v=20261221mpro25`)
- **`fTargetOf(baseZ, baseRatio, dzExtra, dAngExtra)`** en `agarre-transductor-ik.mjs` (solo cuando `useFcoRig && !isNeutral`):
  - **`D1` (pulgar):** micro-roll compensatorio en `Rock` (`-0.045·rockN`).
  - **`D2` (índice, guía superior):** `dzExtra = +0.08·slideU + 0.24·rockN - 0.16·tiltN`, `dAngExtra = s·(-0.085·rotNorm - 0.055·tiltN + 0.02·slideU)`.
  - **`D3` (medio, pivote central):** `dzExtra = +0.04·slideU`, `dAngExtra = s·(-0.04·rotNorm - 0.035·tiltN)`.
  - **`D4` (anular, contrapeso inferior):** `dzExtra = -0.22·rockN - 0.06·slideV + 0.10·tiltN`, `dAngExtra = s·(+0.055·rotNorm - 0.025·tiltN - 0.015·slideU)`.
- **`pinkyBias` asimétrico (`-Tilt/+Tilt` y `-Rock/+Rock`):** en `-Tilt` y `+Rock` acerca `DIP` para ampliar soporte cutáneo; en `+Tilt` y `-Rock` eleva `PIP` para alcance natural sin flotar ni abducir (`|mcpAbd| ≤ 10°` objetivo). Probado en `tests/m-pro-25-naturalidad-y-grafica.test.mjs`.

### F. Puente Eco Corazón y simetría especular exacta `Der`/`Izq` (`M-PRO-26`, `?v=20261221mpro26`)
- **Reflexión sagital exacta (`cinematica-mano.mjs`, `det(M) = -1`):** al espejar el marco base de muñeca across `planeNormal` (`wristOrigin` con `wx, s·wy, wz + compDrop` y ejes `-s·beamDir, s·planeNormal, markDir`), los giros locales deben aplicar `rx`, `ry·s` y **`rz·s`**. Antes, omitir `* s` en `rz` (`0.5°` en `phased`/`curvilinear`) desplazaba pulgar/meñique `0.38–0.63 cm` en la mano izquierda; con `rz·s`, las **3 sondas** (`linear`, `phased`, `curvilinear`) espejan en `< 0.02 cm` sobre Plano 0 y se adaptan independientemente al tórax asimétrico.
- **Puente puro `objetos/mano-biomecanica/eco-corazon-hand-bridge.mjs`:**
  - `createEcoCorazonHandBridge({ parsedFco })`: `loadFcoArrayBuffer(buf)`, `invalidate()`, `buildDrawItems(...)`.
  - Caché por firma cuantizada de pose/maniobras/modo (`0.00 ms` durante latidos y reposo), *warm-start* por `${probeType}|${side}|${gripId}|${useFco}` y `deferSubLayers` durante arrastre interactivo.
  - Modos `ghost` (esqueleto + Netter + músculos + piel `Terracota Cel #b57f61` translúcida `0.44` con `skinOutline: true`, `skinShininess: 20`), `solid` (`0.96` opaca) y `off` (`[]`). Todas las piezas llevan `tooltipKey: "operator_hand"`.
  - Probado en `tests/m-pro-26-eco-corazon-mano-y-capas.test.mjs`.

## 7. Cómo reutilizar y calibrar
Las funciones de `piezas-anatomicas-netter.mjs` funcionan sobre **cualquier** esqueleto que exponga listas de articulaciones `[CMC, MCP, PIP, DIP, TIP]`, permitiendo reutilizar ligamentos, tendones y poleas en otras manos o animaciones.

---

## 7. Refinamiento Anatómico Macro (`M-PRO-29`, 2026-12-22)

Tras auditar una vista macro palmar/oblicua de los dedos flexionados, se eliminaron 6 artefactos geométricos clave respetando los presupuestos F2/Netter (`skeleton = 3,814 <= 5,200`, `Netter = 4,682 <= 14,000`, `músculos = 2,330 <= 4,500`):

1. **Tendones flexores y extensores continuos por transporte paralelo (`piezas-anatomicas-netter.mjs`):**
   - Antes: `appendPolylineCord` llamaba a `appendCord` por segmento, creando cilindros abiertos desconectados que sobresalían como "pajillas cortadas" al flexionar `PIP/DIP`.
   - Ahora: un único **tubo continuo con transporte paralelo** del marco `(u, v)` a lo largo de las tangentes bisectrices `t_i = norm3(t_in + t_out)` y cúpulas cerradas ahusadas solo en el inicio y la inserción distal.
   - En cada articulación interna se calcula la **normal bisectriz palmar** `zBis = norm3(z_{k-1} + z_k)` para que los flexores abracen la placa volar sin despegarse y el FDP/FPL termine exactamente en `lerp3(DIP, TIP, 0.28)` sin atravesar la yema.
2. **Poleas anulares fibrosas biseladas (`A1/A2/A3/A4` y `A1` pulgar) y retináculos lenticulares:**
   - `appendAnnularPulley` pasa de 6–7 lados rectangulares a **`10` segmentos × `6` anillos biselados** con ajuste ceñido (`thick = 0.036 cm`, `zShift = 0.055 cm`), y `appendContinuousArchRibbon` usa un perfil lenticular biselado de **`6` vértices**.
3. **Falanges con epífisis bicondilares y tuberosidad ungueal redondeada (`mano-mesh-builder.mjs`):**
   - `appendBoneSegment` incorpora **7 anillos** con estrechamiento diafisario y cúpulas redondeadas en ambos extremos (y perfil distal estilizado en las falanges distales `isDistal = true`), `joint_wrist` compacto (`0.44 cm`) y manguito distal de antebrazo abierto (`capDistal = false`) para eliminar la burbuja/disco translúcido sobre el túnel carpiano.
4. **Músculos cohesivos y aponeurosis palmar en abanico curvo (`musculos-mano-netter.mjs`):**
   - `appendMuscleBelly` sube a `6` anillos × `8` segmentos con curvatura orgánica (`archLift`) y espesores refinados para tenar, aductor del pulgar en abanico plano, hipotenar e interóseos contenidos.
   - `appendCurvedAponeurosisFan` reemplaza la cuña plana y la barra transversal flotante por una **lámina fascial subdividida `4×4`** anclada al margen distal del retináculo flexor con 4 haces pretendinosos al ras y fascículos transversos interdigitales siguiendo el arco palmar.

**Verificación:** `tests/m-pro-29-mejora-anatomica-macro.test.mjs` (`271/271` unitarias + `10/10` mecánicas en verde), captura macro palmar `docs/capturas/M-PRO-29-mejora-anatomica-macro.png` y `0` errores de consola/WebGL en Lab F1 y Eco Corazón (`?v=20261221mpro29`).


---

## 8. Corrección Procedural IFP/IFD, Movimientos Globales, Red Vascular/Nerviosa, Inspector y VFX Gamer (`M-PRO-31..35`, 2026-12-22)

1. **Corrección procedural de IF media (`PIP`), IF distal (`DIP`) y abducción (`M-PRO-31`, `fco-hand-skin.mjs`):**
   - **Diagnóstico:** en `fco-hand.bin`, las falanges en reposo tienen pre-flexión relativa intrínseca (`FCO_REST_PREFLEX_PIP_DEG = [0, 22.0, 15.6, 11.8, 13.2]°` y `FCO_REST_PREFLEX_DIP_DEG = [0, 0.0, 11.0, 17.0, 9.0]°`). Al pedir `PIP = 0°, DIP = 0°`, los dedos quedaban parcialmente flexionados; y al flexionar `PIP = 105°, DIP = 80°`, se sobre-plegaban y pellizcaban el dorso. Además `mcpAbd` aplicaba pesos asimétricos `(-1, -0.3, 0.5, 1)`.
   - **Solución:** en modo aislado (`!probePose`, preservando 100 % la calibración de agarre de sonda `M-PRO-16..30`), tanto `updatePose` como `computeFcoInternalSkeleton` restan la pre-flexión de reposo (`effPip = pipDeg - prePip`, `effDip = dipDeg - preDip`), aplican preservación procedural de volumen dorsal condilar (`+1.25 mm` en `PIP`, `+0.95 mm` en `DIP`) con alivio de pliegue palmar, expanden ROM completo (`MCP 95°`, `PIP 105°`, `DIP 80°`, `IP pulgar 80°`) y normalizan `mcpAbd` `1:1` (`-abdDeg`).
2. **Movimientos Globales de Mano (`M-PRO-32`, `objetos/mano-biomecanica/movimientos-globales-mano.mjs`):**
   - `applyHandOpenClose(joints, 0..100%)`: extensión completa de mano abierta (`0%`) hasta cierre en puño fisiológico (`100%`) con cascada cubital, arco palmar (`2° → 22°`) y oposición del pulgar.
   - `applyFingerAbductionAdduction(joints, -100..+100%)`: separación simétrica en abanico (`+100%`) y aducción hacia el eje del dedo medio D3 (`-100%`).
   - `applyAllFingersFlexExt(joints, -100..+100%, chain)`: flexo-extensión simultánea de los 5 dedos con selector de cadena (`"all"`, `"mcp"`, `"if"` solo `PIP+DIP` + `IP` pulgar), más botones `▶ Animar` en ciclo suave `requestAnimationFrame`.
3. **Red Vascular y Nerviosa de Mano, Muñeca y Antebrazo (`M-PRO-33`, `objetos/mano-biomecanica/vasos-mano-netter.mjs`):**
   - `11` piezas tubulares continuas por transporte paralelo (Netter 5a ed., Lám. 449–455), acopladas al esqueleto vivo (`fcoSkel` o `handResult`):
     - **Arterias (5):** radial + rama principal del pulgar, cubital (canal de Guyon), arco palmar superficial, arco palmar profundo, arterias digitales palmares comunes y propias (`D1–D5`).
     - **Venas (3):** arco y red venosa dorsal de la mano, vena cefálica distal, vena basílica distal.
     - **Nervios (3):** mediano (túnel carpiano), cubital (canal de Guyon) y ramo superficial dorsal del nervio radial.
   - Alternables independientemente en el panel (`5b · Arterias y venas`, `5c · Nervios`) sin afectar las demás capas.
4. **Ventana Emergente Anatómica y Efectos Visuales Gamer (`M-PRO-34` / `M-PRO-35`, `objetos/mano-biomecanica/inspector-y-vfx-mano.mjs` + `src/webgl3d.js`):**
   - Al tocar/hacer clic con **mouse, dedo o S-Pen** sobre cualquier pieza 3D, se dispara una onda de impacto en el punto exacto (`#vfx-ping-layer`), se abre la tarjeta flotante `#anatomy-inspector-popup` (nombre oficial, categoría, lámina Netter, función biomecánica, nota clínica y botones `🎯 Enfocar` / `👁 Aislar` / `Quitar realce`) y se ilumina la malla en WebGL2 a 60 FPS usando `outlineColor`, `outlineWidthScale`, `emissive` y `highlight` pulsantes sobre `renderCameraOnly()` (0 reconstrucciones de malla).
   - **4 estilos visuales seleccionables:** **Ragnarök** (rúnico dorado/Bifrost, por defecto), **Persona** (tinta carmesí/blanco de alto contraste), **Cyber-HIT** (escáner neón cian/violeta) y **Clínico** (sutil).

**Verificación:** `tests/m-pro-31-35-mano-movimientos-vasos-vfx.test.mjs` (`5/5` en verde), regresión completa `M-PRO-21` (`162/162`), `M-PRO-23`, `M-PRO-30` (`5/5`), `F1-M01..M05` (`5/5`) y `laboratorio-basico/test-mecanicas.mjs` (`10/10`), `?v=20261222mpro35`.


---

## Actualización `M-PRO-37` (2026-12-22) · Fase 1: Uñas curvas D1–D5, 31 huesos + 2 sesamoideos, capas 6a/6b/6c en antebrazo y fascias (100% procedural + picking Netter)

- **Uñas dorsales curvas (`appendCurvedNailPlate`):** lámina queratinizada curva de `4×6` segmentos con arco transversal (`-0.30·halfW·u²`) y espesor real (`0.52 mm`) apoyada sobre el lecho ungueal real de `fco-hand.bin` (`maxD + 0.032 cm`), escalada proceduralmente con `profileScale · boneCaliber` y seleccionable dedo a dedo (`hand_nail_1..5`).
- **31 huesos con picking individual Netter (`individualAnatomyPicking: true`):** 8 carpianos (`bone_carpal_*`), 5 metacarpianos (`bone_mc_1..5`), 14 falanges (`bone_phalanx_{prox,mid,dist}_{1..5}`), **2 huesos sesamoideos reales MCP pulgar** (`bone_sesamoid_thumb_radial`, `bone_sesamoid_thumb_ulnar`), Radio y Cúbito.
- **Capas histológicas completas en antebrazo + fascias:** `forearm_skin_hypodermis` (6a), `forearm_skin_dermis` (6b) y `hand_organic_forearm` (6c) concéntricas acopladas a `hypodermisThickCm`, `dermisThickCm` y `forearmSkinScale`, más **Fascia antebraquial profunda** (`netter_antebrachial_fascia`) y **Fascia dorsal de la mano** (`netter_dorsal_hand_fascia`).
- **Diccionario Netter ampliado (`inspector-y-vfx-mano.mjs`):** cada pieza muestra su nombre anatómico exacto (Español + Latín), lámina Netter, función biomecánica y relevancia clínica en el Inspector Anatómico emergente.
- **Prueba automatizada:** `tests/m-pro-37-unas-capas-antebrazo-picking-netter.test.mjs` (`21/21` en verde junto a `M-PRO-36`, `M-PRO-31..35` y `M-PRO-12/16..19`).

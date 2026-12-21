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
- `objetos/mano-biomecanica/piezas-anatomicas-netter.mjs` (`netter_hand_ligaments`, `netter_flexor_tendons`, `netter_flexor_pulleys`, `netter_extensor_tendons`)
- **Pruebas:** `tests/f1-m-articulaciones.test.mjs`, `tests/m-pro-8-estructura-mano.test.mjs`, `tests/m-pro-9-netter-piezas.test.mjs` (`d`).

## 5. Traductor visual
Los huesos se construyen como cilindros anatómicos con epífisis (`appendBoneSegment`), las poleas como anillos cerrados (`appendAnnularPulley`), y los tendones como polilíneas continuas (`appendPolylineCord`). En **M-PRO-10**, cada grupo recibe su propio selector de color (`bone`, `fingerJoints`, `flexorTendon`, `extensorTendon`, `pulley`).

## 6. Errores históricos corregidos y aprendizajes
- **Antes (`F1-M-CORRECCIONES`):** `DIP/PIP` usaba `0.67` en vez de `0.76` (Hahn 1995) y `MCF ext` estaba en `-15°` en vez de `-22°` (B K 2024).
- **Antes (`M-PRO-7`):** los tendones dorsales flotaban fuera de la piel FCO en modo Híbrido. **Fix (`M-PRO-8`):** leer siempre el esqueleto activo (`fcoSkel` o `handResult`).
- **Aprendizaje:** crear un marco local seguro por cada falange garantiza que poleas, placas palmares y ligamentos jamás se inviertan ni se despeguen a `MCP=70°, PIP=80°`.

## 7. Cómo reutilizar y calibrar
Las funciones de `piezas-anatomicas-netter.mjs` funcionan sobre **cualquier** esqueleto que exponga listas de articulaciones `[CMC, MCP, PIP, DIP, TIP]`, permitiendo reutilizar ligamentos, tendones y poleas en otras manos o animaciones.

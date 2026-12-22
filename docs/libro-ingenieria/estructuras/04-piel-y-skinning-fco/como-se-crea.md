# 04 · Piel 3D y Skinning Esculpido (`fco-hand.bin` · FCO LAB)

## 1. Propósito clínico y educativo
Envolver la cinemática real de `ecocardio-studio` con una **malla anatómica esculpida de alta resolución** (`29.489` vértices, `58.880` triángulos) reutilizada de tu propio proyecto **FCO LAB 1.15**, para visualizar el contorno real de palma, eminencias tenar/hipotenar, dedos y contacto cutáneo sobre la sonda y la piel del paciente.

## 2. Fuentes reales y licencia
- **Malla 3D base:** *Hand Model Base Mesh* por **3Dimentional** (Sketchfab, licencia **CC BY 4.0**), documentada en `objetos/mano-biomecanica/assets/CREDITS-FCO-HAND.md`.
- **Pivotes y pesos del pulgar/dedos:** adaptados de **FCO LAB 1.15** (`pulgar.mjs`, `viewer.js`), portados a JavaScript puro sin Three.js.
- **`PENDIENTE DE VERIFICAR`:** curvas exactas de interpolación `fcoCenterX/Z` y espesores de despeje anti-penetración (`0.04 cm` sonda/piel).

## 3. Fórmulas matemáticas y números exactos
- **Segmentación regional (`fcoRegion`):** clasifica cada vértice en `0` (pulgar), `1..4` (índice..meñique), `5` (palma) o `6` (muñeca).
- **Rotación de Rodrigues (pivote `c`, eje unitario `k`, ángulo `θ`):**
  $$\mathbf{v}' = \mathbf{c} + (\mathbf{p}-\mathbf{c})\cos\theta + (\mathbf{k}\times(\mathbf{p}-\mathbf{c}))\sin\theta + \mathbf{k}\bigl(\mathbf{k}\cdot(\mathbf{p}-\mathbf{c})\bigr)(1-\cos\theta)$$
  Cada articulación se pondera con `smoothstep(x, a, b) = t²(3 - 2t)` para evitar quiebres bruscos en la piel.
- **Quiralidad derecha/izquierda:** el archivo base es mano izquierda (`-X` pulgar). Para mano derecha se refleja `x → -x` y se invierte el orden de los triángulos `(a, c, b)` para conservar **volumen signado positivo** y normales externas.
- **Centrado suave del puño al antebrazo (`fcoCenterX`, `fcoCenterZ`):**
  $$t = \operatorname{smoothstep}(r_y,\; -72,\; -18)\text{ mm}$$
  $$c_x(r_y) = 6.4 + (-3.0 - 6.4)t,\qquad c_z(r_y) = 3.2 + (-14.5 - 3.2)t$$
  Con esto el puño pasa de un desfase palmar de **`+17.6 mm`** a **`0.03 mm`**, dejando radio y cúbito concéntricos dentro del antebrazo.
- **Empuje anti-penetración SDF:** si un vértice cae a `signedDistance < 0.04 cm` dentro de la carcasa de la sonda o la piel del paciente, se proyecta a la superficie `+ 0.04 cm`.

## 3b. Piel histológica en 3 capas concéntricas (`M-PRO-20`)
Cuando se solicita `includeSubLayers: true` en `updatePose`, `fco-hand-skin.mjs` reutiliza `indices` y `normals` suaves de la epidermis (cero duplicación de topología) y desplaza hacia el interior (`-n`) dos mallas preasignadas concéntricas, cada una con despeje SDF `≥ 0.04 cm` respecto de sonda y superficie cutánea:
1. **Epidermis (`hand_fco_skin`, `6c`):** superficie externa FCO (`offset = 0 cm`).
2. **Dermis (`hand_skin_dermis`, `6b`, coral `#d88270`):** `offset = -0.085 cm · profileScale` (colágeno y red vascular dérmica).
3. **Tejido subcutáneo / Hipodermis (`hand_skin_hypodermis`, `6a`, ámbar `#e5c166`):** `offset = -0.175 cm · profileScale` en dorso y **`-0.215 cm · profileScale`** en acolchado palmar/tenar/hipotenar y pulpejos.

*Nota: los espesores histológicos (`0.85 mm` dermis, `1.75–2.15 mm` hipodermis) son aproximaciones visuales del simulador (`PENDIENTE DE VERIFICAR` frente a ultrasonografía cutánea de alta frecuencia). Volúmenes verificados estrictamente concéntricos en `tests/m-pro-20-musculos-piel-cel.test.mjs` (`vHypo < vDerm < vEpi`).*

## 4. Código, archivos y pruebas
- `objetos/mano-biomecanica/assets/fco-hand.bin` (708.172 bytes)
- `objetos/mano-biomecanica/fco-hand-skin.mjs` (`parseFcoHandBinary`, `createFcoHandSkinInstance`, `computeFcoInternalSkeleton`, `computeSignedVolume`, `dermisMesh`, `hypodermisMesh`)
- **Pruebas:** `tests/m-pro-5-fco-hand.test.mjs` (`5/5`), `tests/m-pro-8-estructura-mano.test.mjs` (`c`), `tests/m-pro-20-musculos-piel-cel.test.mjs` (`6/6`).

## 5. Traductor visual
Los buffers `positions` y `normals` se reutilizan en memoria (0 asignaciones por cuadro) y solo se incrementa `_gpuVersion` cuando cambia la firma de pose (`buildPoseSignature`). Así **WebGL2** evita re-subir los `58.880` triángulos si el usuario solo está orbitando la cámara o cambiando colores.

## 6. Errores históricos corregidos y aprendizajes
- **Antes (`M-PRO-5`):** invertir `X` sin invertir el orden de índices volvía las normales hacia adentro (mano "hueca"). **Fix:** comprobar siempre `computeSignedVolume > 0`.
- **Antes (`M-PRO-7`):** el desfase fijo `Z_CENTER_MM = -14.5` desplazaba la muñeca `+17.6 mm` hacia palmar y dejaba salir el radio cian por el dorso. **Fix (`M-PRO-8`):** interpolación suave `fcoCenterX/Z`.
- **Antes (`M-PRO-20`):** el esqueleto interno del pulgar usaba directamente el pivote de deformación `FCO_THUMB_CENTERS[0]` (a `5.01 cm` del Trapecio) y el radio procedural sobredimensionado (`0.51 cm`). **Fix (`M-PRO-21`):** separar pivotes de *skinning* (`FCO_THUMB_CENTERS`, sin tocar la piel) de las articulaciones óseas reales (`FCO_THUMB_CMC_BASE_MM = [-16.4, -44.8, -1.0]`, `FCO_THUMB_MCP_REST_MM = [-33.5, -4.0, 22.0]`) y radio anatómico FCO (`0.38/0.34/0.32/0.28 cm`). Verificado en `tests/m-pro-21-pulgar-transductor.test.mjs` (`3/3`, `162/162` combinaciones).
- **Capa de Piel de la Mano con uñas dorsales y estabilidad cromática (`M-PRO-27`, `?v=20261221mpro27`):**
  - En `mano-mesh-builder.mjs`, las capas FCO y procedurales llevan `cullBackFaces: true` y `transparentOrder` fijo (`10` hipodermis, `20` dermis, `30` epidermis/antebrazo, `32` uñas, `40` anclajes cutáneos, `42` discos de contacto) eliminando bandas dobles y cambios de color al girar la cámara.
  - Nuevas láminas ungueales dorsales **`hand_fco_nails`** (`D1–D5`) disponibles tanto en `Piel` (opaca) como en `Híbrido` (translúcida): un solo barrido sobre `fcoMesh.positions` mide la cota dorsal real de cada falange distal y sienta cada uña a `maxD + 0.025 cm` sin flotar ni hundirse.
  - Por defecto en `Híbrido` (`Estudio 3D` y `Eco Corazón`) se muestra únicamente la **epidermis + uñas** (`6a` hipodermis y `6b` dermis quedan como toggles histológicos opcionales) junto al slider rápido `#sl-hand-skin-layer-int` (`10–100 %`). Probado en [m-pro-27-estabilidad-y-capa-piel.test.mjs](file:///c:/Users/frver/Desktop/Proyectos_Antigravity_Gemini/eco-corazon/ecocardio-studio/tests/m-pro-27-estabilidad-y-capa-piel.test.mjs).
- **Piel Procedural Acoplada a la Anatomía Interna y Cero *Poke-Through* (`M-PRO-28`, `?v=20261221mpro28`):**
  - En `parseFcoHandBinary`, se precalculan una sola vez `restNormals` (verificadas con `computeSignedVolume > 0`) y `6` máscaras suaves en `Float32Array` (`wDorsum`, `wThenar`, `wHypo`, `wKnuckle`, `wWrist`, `wTendonRay`).
  - En `updatePose`, antes de las rotaciones articulares, se desplaza cada vértice sobre su normal de reposo (`0` asignaciones/frame):
    $$\Delta_{\text{piel}} = \operatorname{clamp}\!\bigl(b_0 + w_{\text{dorso}}L_d + w_{\text{tenar}}L_t + w_{\text{hipo}}L_h + w_{\text{nud}}L_n + w_{\text{muñ}}L_m + w_{\text{tend}}L_r,\; -1.4,\; 4.4\bigr)\text{ mm}$$
    con `b_0 = (skinPaddingScale - 1) · 1.35 mm` para preservar la concentricidad `vHypo < vDerm < vEpi` y `vDerm(edematosa) < vDerm(delgada)` (`M-PRO-22 d`).
  - `boneCaliber` escala simultáneamente `carpalRadii` y `fingers[k].radii`; `forearmSkinScale` escala el antebrazo construido como **loft único continuo** (`appendCappedLoft` con tapa proximal redondeada sin anillo oscuro Cel ni escalón de muñeca).
  - Los huesos, articulaciones y TFCC se ocultan cuando `skinOpaque` está activo (`95–100 %` / `Piel`), y el 1.er metacarpiano/trapecio/tendón extensor-APL/`APB`/`DI1` se retraen para eliminar el *poke-through* en dorso y tabaquera anatómica (`Atlética` `96%` y `Robusta` `100%`). Probado en [m-pro-28-procedural-piel-y-acoples.test.mjs](file:///c:/Users/frver/Desktop/Proyectos_Antigravity_Gemini/eco-corazon/ecocardio-studio/tests/m-pro-28-procedural-piel-y-acoples.test.mjs).

## 7. Cómo reutilizar y calibrar
El mismo formato binario (`1024 B` cabecera JSON + `Float32` XYZ + `Uint16` índices) permite cargar futuras mallas anatómicas esculpidas sin Three.js.


---

## Actualización `M-PRO-36` (2026-12-22) · Sincronización 1:1 piel ↔ huesos, abducción/aducción y simetría Mano Izquierda

- **Caché unificada (`?v=20261222mpro36`):** todos los importadores de `fco-hand-skin.mjs` (`lab-basico.js`, `mano-mesh-builder.mjs`, `cinematica-mano.mjs`, `eco-corazon-hand-bridge.mjs`) comparten exactamente la misma versión anti-caché, evitando que la piel cargue `M-PRO-31` mientras el esqueleto interno carga una versión previa en caché.
- **Mezcla angular en MCP (`mAng * wb`, `abd * wb`):** reemplaza la interpolación lineal post-rotación `rx + (px - rx) * wb` en la base del dedo (`cutY..cutY+7 mm`), eliminando el colapso de volumen dorsal al cerrar el puño (`0–100%`) y manteniendo los huesos centrados dentro de la envoltura cutánea.
- **Signo único de abducción/aducción:** en el espacio local de `fco-hand.bin` (`-X` radial, `+X` cubital), rotar por `+abd` alrededor de `+Z` produce `px' = j0.x - L·sin(abd)`, por lo que `+mcpAbd` mueve hacia radial y `-mcpAbd` hacia cubital tanto en piel, esqueleto interno e IK. Se calibra el perfil de `movimientos-globales-mano.mjs` (`D4: -8.5°/+4.5°`, `D5: -18°/+11.5°`) para abrir un abanico uniforme sin cruces.
- **Simetría sagital de Mano Izquierda (`solveIsolatedArmHandFK`):** `shoulderFrame` fija `x = [1, 0, 0]` y `drujFrame` usa `x = scale3(elbowFrame.z, s)`, garantizando que ambas extremidades flexionen el codo hacia `-Z`, muestren el pulgar arriba (`+Y`) en neutro `0°`, palma arriba en supinación `+85°` y palma abajo en pronación `-85°`.
- **Prueba automatizada:** `tests/m-pro-36-piel-abduccion-izquierda.test.mjs` (`4/4` en verde junto a `M-PRO-31..35`, `M-PRO-30`, `M-PRO-12/16..19`, `M-PRO-5` y `M-PRO-3`).

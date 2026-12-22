# 09 · Anatomía Real de Tórax y Corazón (SCC-EC, NIH, Atlas V2 y Visor 3D)

## 1. Propósito clínico y educativo
Integrar mallas anatómicas reales (**corazón NIH HRA v1.3**, **AngioTAC `atlas-svm`** y el banco de **252 estructuras `anatomy-atlas-v2/`**) dentro de un único **Sistema de Coordenadas Común (SCC-EC)** y permitir explorarlas libremente en un **Visor 3D estilo Blender** (órbita, paneo, zoom, vistas fijas, aislar, ocultar y transparentar).

## 2. Fuentes reales e integridad
- **Corazón real NIH HRA v1.3:** `assets/atlas-nih-v1.3/` (licencia **CC BY 4.0**), integridad verificada por **SHA-256**.
- **Banco anatómico 252 estructuras:** `anatomy-atlas-v2/` (auditorías Python + contrato JS: `0` brechas > `0.5 mm`).
- **Pendiente:** validación clínica final de proporciones individuales (`docs/PENDIENTES.md`).

## 3. Convención matemática SCC-EC (`docs/F3-COORDENADAS.md`)
- Unidades: **centímetros (cm)**.
- Ejes del paciente: **`+X`** izquierda del paciente · **`+Y`** superior (cefálico) · **`+Z`** anterior.
- Transformación brazo ↔ tronco mediante matriz `4×4` en orden *column-major* (`shoulderToTrunkTransform`).

## 4. Código, archivos y pruebas
- `objetos/anatomia/coordenadas-comunes.mjs` y `SPEC-ANATOMIA-COMUN.md`
- `lib/decode-atlas.mjs`
- `visor-3d/camara-blender.mjs`, `visor-3d/aislar-estructuras.mjs`, `visor-3d/index.html`
- **Pruebas:** `tests/f3-anatomia-exacta.test.mjs` (`4/4`), `tests/f4-visor-3d.test.mjs` (`5/5`), `anatomy-atlas-v2/audit/verify_full_contract.mjs` y `verify_anatomy_continuity.py`.

## 5. Traductor visual
Las mallas decodificadas se renderizan sobre `Viewport3D` (`src/webgl3d.js`) aplicando visibilidad/opacidad por estructura desde `aislar-estructuras.mjs`.

## 6. Errores históricos corregidos y aprendizajes
- **Antes (`F3-A03`):** la transformación brazo↔tronco asumía vector simple en vez de matriz `4×4` *column-major*. **Fix:** soporte matricial completo en `coordenadas-comunes.mjs`.
- **Integración sistólico-diastólica y respiratoria `EC-01` (`?v=20261221ec01`, `src/cardiopulmonary-kinematics.js`):**
  - **Respiración escalable sin doble multiplicación:** `evaluateRespiration(respPhase, respAmp = 1.0)` devuelve la marca `ampApplied: true` para que `applyThoraxRespiration(..., respAmp)` no vuelva a escalar `insp01`. La cuantización costal sube de `64` a **`128` pasos** para elevar suavemente la parrilla costal, con traslación/tilt esternal **`dyS = 0.58·qInsp`**, **`dzBase = 0.78·qInsp`**.
  - **Corazón y las 4 válvulas en antifase fisiológica:** excursión longitudinal actualizada a **`MAPSE = 1.24`**, **`TAPSE = 1.62`** y descenso de raíz **`0.90`** con deformación volumétrica `lvVolStrain`; la apertura valvular lee directamente **`kin.valves.{mitralOpen, tricuspidOpen, aorticOpen, pulmonaryOpen}`** de `lib/cardiac-cycle.mjs` (en vez de una curva genérica), garantizando cierre AV durante sístole y apertura en llenado rápido (onda E).
  - **Optimización CPU y lectura clínica en vivo:** `hideInternalValves` salta en CPU el cálculo de músculos papilares y las 4 válvulas cuando no están visibles; `kinData.lastAudit` expone `isSystole` y `valveStates`, reflejados en la píldora deduplicada **`#cardiac-phase-hud`** y el control de velocidad **`cycleSpeed` (`0.25× / 0.5× / 1×`)**. Probado en [ec-01-ecocorazon-integracion-definitiva.test.mjs](file:///c:/Users/frver/Desktop/Proyectos_Antigravity_Gemini/eco-corazon/ecocardio-studio/tests/ec-01-ecocorazon-integracion-definitiva.test.mjs).
- **Proporciones anatómicas mano + transductor y brazo derecho Cel-Shading (`EC-02`, `?v=20261221ec02`):**
  - `eco-corazon-hand-bridge.mjs` escala isotrópicamente la mano alrededor de `worldPose.origin` mediante `p' = O + effScale · (p - O)` con `scaledPosPool` (`Float32Array` reutilizables sin mutar `fcoSkin`) y wrapper de `projectSurfacePoint` para que el IK resuelva a escala nativa y aterrice al ras sobre la piel real.
  - En `src/main.js`, **`anatomicalProbeHandScale`** calibra sonda, mano, halo, gizmo y ancho del haz por escena (**`0.72×`** en `3. Brazo`, **`0.84×`** en `4. Tórax`, **`0.90×`** en `2. Superficies`), conservando intacto `depthCm * rigScale` (`TAB-06 b`).
  - `right_hand` usa `materialId: 6` (piel) y `isArmSkin` sale del *edge-fade* de caja torácica (`transparentOrder: 25`). `src/right-arm-anatomy.js` suaviza la piel (`ny=64, segs=40`), curva orgánicamente las venas (`median_cubital_v`, `median_antebrachial_v`, `cephalic_v`, `basilic_v`) y refina contornos Cel-Shading (`outlineScale: 0.28–0.46`). Probado en [ec-02-proporciones-y-brazo-cel.test.mjs](file:///c:/Users/frver/Desktop/Proyectos_Antigravity_Gemini/eco-corazon/ecocardio-studio/tests/ec-02-proporciones-y-brazo-cel.test.mjs).
- **Motor Procedural Integral de Paciente, Corazón, Tórax, Brazo Vascular y Superficies (`EC-04`, `?v=20261221ec04`):**
  - `lib/motor-procedural-ecocorazon.mjs` (puro, 0 DOM) unifica **`6` perfiles clínicos** (`Estándar`, `Atleta`, `HTA · HVI`, `Insuf. Card.`, `Acceso Difícil`, `EPOC · Enfisema`), generador determinista LCG (`generateProceduralPatient(seed)`), resumen clínico (`FEVI`, acceso venoso, dificultad de ventana) y acoplamiento cromático derivado (`deriveEcoTissueColors`).
  - `updateCardiopulmonaryHeart` aplica `cardiacProc` (`heartSizeScale` isotrópico alrededor de `baseCenter`, `contractilityScale`, `lvWallScale` en `lv`/`septum`, `valveMobilityScale` en las 4 válvulas y `pulmExpansionScale`) sin asignaciones por frame; `applyThoraxRespiration` aplica `thoraxVolumeScale` respecto a `zPivot = -8.5`; `applyCompressionAndPulse` modula `veinCaliberScale`, `veinCompressGain`, `arteryCaliberScale`, `arteryPulseGain`, `nerveCaliberScale` y `armAdiposeMm` (desplazando la sonda al ras sobre `rightArmVolarSurfaceZ`).
  - **Bug detectado y corregido en vivo:** `applySandboxProceduralIfNeeded` usaba `sandboxSurfaceSets` (inexistente) en vez de `surfaceSets[kind]`, lo que lanzaba `ReferenceError` al pulsar perfiles clínicos; corregido con `lastDeformSig = ""` y re-verificado en navegador con `0` errores. Probado en [ec-04-procedural-integral-ecocorazon.test.mjs](file:///c:/Users/frver/Desktop/Proyectos_Antigravity_Gemini/eco-corazon/ecocardio-studio/tests/ec-04-procedural-integral-ecocorazon.test.mjs).
- **Suavizado Taubin preservador de volumen en mallas TAC y NIH (`EC-05`, `?v=20261221ec05`, `lib/taubin-smooth.mjs`):**
  - Pares Laplacianos alternos ($\lambda = +0.50$, $\mu = -0.53$, `4` iteraciones) sobre vértices espacialmente soldados (`weldPrecision = 200`) aplicados una sola vez al cargar `sternum`, `costal_cartilage` y `ribs` (después de `thoraxSurfaceField.fitFromAngioTacMeshes` para conservar la métrica de contacto intacta), y `2` iteraciones suaves (`+0.42/-0.45`) en las cámaras cardíacas y grandes vasos NIH.
  - Elimina el escalonado voxelizado ("dientes de sierra") del AngioTAC preservando `< 3%` de cambio en el *span* y produciendo normales limpias para un Cel-Shading escultórico al nivel de `fco-hand.bin`. Probado en [ec-05-calidad-labf1-ecocorazon.test.mjs](file:///c:/Users/frver/Desktop/Proyectos_Antigravity_Gemini/eco-corazon/ecocardio-studio/tests/ec-05-calidad-labf1-ecocorazon.test.mjs).

## 7. Cómo reutilizar
Todo módulo nuevo que coloque sondas, agujas o cortes sobre el paciente debe expresar sus poses en **SCC-EC** para alinearse automáticamente con corazón, pulmones, costillas, hígado y VCI.

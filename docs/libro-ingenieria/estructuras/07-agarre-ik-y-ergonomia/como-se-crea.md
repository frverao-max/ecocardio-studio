# 07 · Agarre IK por SDF, Físicas de Agarre y Ergonomía WRMSD

## 1. Propósito clínico y educativo
Conectar la mano con el transductor **sin atravesar la carcasa ni la piel**, calcular las **fuerzas reales de sujeción y torque en muñeca** (incluyendo el efecto resbaladizo del gel) y traducir cada postura al **semáforo ergonómico WRMSD** para prevenir lesiones musculoesqueléticas en ecografistas.

## 2. Fuentes reales vs. `PENDIENTE DE VERIFICAR`
- **Presión del túnel carpiano:** Keir PJ et al. 2007 (**PMID `17315846`**): zonas verde (`25 mmHg`) y precaución (`30 mmHg`) en muñeca.
- **Abducción de hombro segura (`≤ 30°`):** Coffin CT 2012 (**PMID `22523026`**).
- **Componente de muñeca y giro RULA (Pasos 3–4):** McAtamney & Corlett 1993 (**PMID `15676903`**).
- **Orden cualitativo pinza > palmar:** McGorry RW et al. 2014 (**PMID `24391059`**).
- **`PENDIENTE DE VERIFICAR`:** coeficientes exactos de fricción `μ` seco vs. gel, fuerzas nominales de sujeción y pesos geométricos de offset por agarre.

## 3. Fórmulas matemáticas y números exactos
- **SDF de carcasa (`agarre-transductor-ik.mjs`):** para cualquier punto en espacio local de la sonda, devuelve `d > 0` fuera, `d = 0` superficie, `d < 0` penetrando (`error medio < 0.08 cm` contra los vértices 3D reales de las 3 sondas).
- **Física de agarre (`fisica-agarre.mjs`):**
  - Fuerza requerida según fricción seca vs. gel: $F_{\text{grip}} \propto F_{\text{axial}} / \mu$ (el gel reduce `μ` y eleva el riesgo de deslizamiento *slip*).
  - Torque en muñeca: $\tau = \|\mathbf{r} \times \mathbf{F}\|$ (reducido cuando el meñique apoya sobre la piel como estabilizador cutáneo).
- **Semáforo WRMSD + RULA Pasos 3–4 (`evaluateHandErgonomics`):**
  - Clasifica `safe` (0–24%), `caution` (25–54%) o `risk` (55–100%).
  - `rulaWrist` (1–4) + `rulaWristTwist` (1–2) → `rulaWristForearmTotal ∈ [2..6]`. Si `≥ 5`, escala automáticamente a `risk`.

## 4. Código, archivos y pruebas
- `objetos/mano-biomecanica/agarre-transductor-ik.mjs`
- `objetos/mano-biomecanica/fisica-agarre.mjs`
- `objetos/mano-biomecanica/cinematica-mano.mjs` (`evaluateHandErgonomics`, `solveHandCoupledToTransducer`)
- **Pruebas:** `f1-m07-m08`, `f1-m09-ergonomia`, `f1-integracion` (`1.296` combos), `m-pro-3-agarre-ik`, `m-pro-4-fisica-agarre`, `m-pro-12-agarre-camara360`.

## 5. Traductor visual
Dibuja anillos de contacto cutáneo (`hand_skin_anchor_*`) donde el meñique/anular descansan sobre la piel, discos verdes donde cada yema toca la carcasa (`hand_grip_contact_*`), y colorea las esferas articulares según el semáforo WRMSD.

## 6. Errores históricos corregidos y aprendizajes
- **Antes (`M-PRO-4`):** `fisica-agarre.mjs` leía `maneuvers.gelEnabled` en vez de `mechanics.useGel`, ignorando el gel. **Fix:** leer la bandera canónica `mechanics.useGel`.
- **Antes (`M-PRO-6`):** en `solveHandCoupledToTransducer`, codo y hombro caían bajo la piel (`-9.72 / -14.94 cm`) y la muñeca se doblaba `118.9°`. **Fix:** signo correcto de `tiltY` y verificación estricta en `m-pro-2 c` (`14.4°`).
- **Antes (`M-PRO-12`, Fotos 2 y 3):** la muñeca se anclaba en `-6.4 cm` apuntando recto a la sonda (palma atravesada), el IK solo evaluaba colisión en la yema (falanges atravesaban la carcasa), los dedos en rol `tucked` no evitaban la sonda, `metaFan` difería entre IK (`-4/0/3.5/7.5°`) y FK (`-7.5/0/8.5/15.5°`), y el antebrazo estaba siempre activo. **Fix (`M-PRO-12`):** `CALIBRATED_WRIST_POSES` 6-DoF calibradas en lazo cerrado (palma `+Z_w` mirando a la sonda, `palmDot >= 0.58`), colisión SDF en **toda la cadena** (articulaciones + puntos medios de cada falange + `tucked`), paridad exacta de `metaFan`, re-IK tras elevación cutánea, y modo práctica **Mano + Transductor sin antebrazo** por defecto (`#chk-show-forearm-int`). Verificado `0` penetraciones óseas/cutáneas en las 9 combinaciones (3 sondas × 3 agarres).
- **Refinamiento (`M-PRO-13`):** en agarre clínico `pencil` (Lápiz), ahora **4 dedos (`D1–D4`) abrazan flexionados el transductor** (con preferencia ergonómica de flexión `MCP ≥ 28° / PIP ≥ 36°` en `D2–D4` y paso IK fino `[8, 4, 2, 1]°` para no saltar la carcasa estrecha de `phased`) y solo el **meñique (`D5`)** actúa como punto flexible de apoyo cutáneo fuera de la huella. Se restauró además `showArm: true` en `2. Mano pieza a pieza` manteniendo el antebrazo oculto por defecto en `3. Integración`.
- **Control rápido de antebrazo (`M-PRO-13b`):** tanto `2. Mano pieza a pieza` (`#chk-show-forearm-hand`, activo por defecto) como `3. Integración` (`#chk-show-forearm-int`, inactivo por defecto) permiten mostrar u ocultar el antebrazo (radio/cúbito) de forma independiente, sincronizados con el botón rápido `#btn-toggle-forearm` (`Antebrazo: Sí / No`) en la barra superior (oculto automáticamente en `1. Transductor`, y accesible incluso con el panel lateral plegado).
- **Reconstrucción anatómica basada en 5 videos clínicos (`M-PRO-14`):** tras revisar 8 videos de YouTube (`UbbTXatbb0E` UPAndo, `DBkUygxMAhc` SAUMB, `sHLXuwElLCk` The Echo Lady, `QqhosgKRNMk` Sonolearning Academy, `z4DSgbbZE3E` Dr. Gonzalo Díaz; los otros 3 sin mano real), se corrigieron 4 defectos geométricos exactos:
  1. **Error de 90° en el marco base de muñeca:** `X_w = -beamDir`, `Y_w = +planeNormal`, `Z_w = +markDir` (antes `+Y_w = +markDir`, obligando a la muñeca a quedar a `10.5 cm` atrás junto al cable). Ahora `palmDot = 0.97–1.00`, `D1` opuesto en la cara ancha `-planeNormal`, `D2–D4` flexionados abrazando `+planeNormal` y `D5` en piel junto a la huella (`skin = 0.40 cm`, `3.10–3.36 cm` del borde de la carcasa, bajando desde `4.3–5.5 cm`).
  2. **Eliminación del hueco tipo "araña" y pasos IK completos:** calendario `[16, 8, 4, 2, 1]°` en el pase inicial (permite al pulgar recorrer todo su ROM) y afinado `[6, 3, 1]°` en el pase post-elevación (`refineOnly`), con penalización de cercanía en `PIP`/`DIP` y `CALIBRATED_WRIST_POSES` re-calibradas en las 9 combinaciones (3 sondas × 3 agarres).
  3. **Elevación rígida final post-re-IK:** se ejecuta `liftAboveSurface(3)` después del re-IK y se re-proyectan `surfacePoint`, `normalWorld` y `touching` (umbral endurecido `tipRadius + 0.55 cm`), garantizando `0` penetraciones cutáneas en las `1.296` combinaciones de `F1-I` y discos verdes clavados exactamente bajo cada yema.
- **Causa raíz definitiva del "doble esqueleto" y solución nativa `M-PRO-16`:**
  - **Por qué fallaban visualmente las capturas anteriores:** `solveHandCoupledToTransducer` y todas las pruebas `node:test` optimizaban sobre el esqueleto **procedural** (`h.fingers`), mientras que el navegador (`useFcoMesh = true` por defecto) descartaba `h.fingers` en `mano-mesh-builder.mjs` y dibujaba **`computeFcoInternalSkeleton(handResult)` + `fco-hand.bin`** (`fco-hand-skin.mjs`), cuyos pivotes en reposo diferían entre **2.07 y 3.12 cm en cada dedo** (pulgar flotando en el aire y `D2–D4` desplazados hacia el lado equivocado).
  - **Solución unificada (`0.00 cm` de desfase entre IK, pruebas y GPU WebGL2):**
    1. `fco-hand-skin.mjs` exporta la función pura `evalFcoFingerChainWorld(fingerId, wf, angles, isRight, profileScale, sorl = true)` usando exactamente los mismos pivotes, ejes y deformaciones que `computeFcoInternalSkeleton` y `updatePose`.
    2. Se corrigió el bug de paridad SORL en `evalFcoFingerChainWorld`: cuando `sorl = true` siempre recalcula `dipFlex = pipFlex * 0.76` en lugar de quedarse con el `dipFlex` viejo clonado de `HAND_PRESETS`.
    3. `agarre-transductor-ik.mjs` añade `CALIBRATED_FCO_WRIST_POSES`, evalúa colisiones en los tercios `0.33 / 0.67` de cada falange, corrige la semilla de abducción del meñique FCO (`mcpAbd: +14°`) e impone **oposición estricta `±Y`** (pulgar `TIP` e `IP` en `-planeNormal`; `D2–D4` y `D5` palmar en `+planeNormal`; meñique entero sobre piel en `+planeNormal` para `Lápiz`).
    4. `cinematica-mano.mjs` conecta `useFcoRig` al IK, usa solo puntos FCO en `liftAboveSurface` (sin mezclar palma/tenar/hipotenar procedurales) y re-ejecuta IK completo si el levantamiento supera `0.25 cm`.
    5. Nueva prueba `M-PRO-16` en `tests/m-pro-12-agarre-camara360.test.mjs` que audita directamente `computeFcoInternalSkeleton` en las 9 combinaciones (3 sondas × 3 agarres). Capturas verificadas en `docs/capturas/M-PRO-16-fco-cenital-lapiz.png`, `M-PRO-16-fco-lateral-lapiz.png` y `M-PRO-16-fco-cenital-palmar.png`.
- **Refinamiento de yema carnosa y postura ergonómica natural (`M-PRO-17`):**
  - **Regla física aprendida:** para que la **piel esculpida `fco-hand.bin`** no se hunda ni 1 décima de milímetro dentro de la carcasa (antes `207` vértices del pulgar tenían `sd < 0` con eje óseo en `0.14–0.18 cm`), el eje óseo de la punta debe mantener `minAllow >= 0.28 cm` (`padOffset = 0.38 cm` en pulgar y `0.34 cm` en `D2–D4`).
  - **Corrección visual del anular y tríada `D1–D3`:** al subir `ry` de `-20.08°` a `-10.0°`, elevar el objetivo del anular (`z = -1.95 cm`) y penalizar hiperextensión MCP (`< 6°`) y splay extremo (`|mcpAbd| > 9°`), `índice`, `medio` y `anular` quedan paralelos y visibles sobre los 3 anillos verdes (anular claramente encima del faldón inferior y de la franja azul), mientras el `meñique` (`D5`) desciende con arco suave hacia la piel sin formar gancho (`0 / 29.489` vértices penetrando en `Lineal + Lápiz`, verificado en `docs/capturas/M-PRO-17-detalle-anular-triada.png` y `docs/capturas/M-PRO-17-cenital-lapiz.png`).
- **Eliminación del efecto "tijera" en `Pinza` y apoyo amplio `meñique + hipotenar` (`M-PRO-18`):**
  - **Causa del cruce visto en las capturas de `Pinza`:** la semilla inicial de `HAND_PRESETS["grip_pinch_risk"]` arrancaba `anular` y `meñique` hiperflexionados (`MCP = 85°`, `PIP = 90°`) hacia el lado `-Y` (lado del pulgar), dejando la sonda visualmente atrapada entre `medio` y `anular` y cruzando el ligamento intermetacarpiano.
  - **Solución:** en `role === "tucked"` (con `evalChainOverride`), se imponen semillas naturales en `+Y`, prohibición estricta de cruce a `-Y` (`tipY >= 0.85`, `pipY >= 0.95`), ligamentos intermetacarpianos despejados (`>= 1.94 cm` en los 9 combos), atracción de `DIP` del meñique junto a la eminencia hipotenar hacia la piel (`hypoMinZ <= 0.55 cm`, `pkTipS <= 0.60 cm`, `pkDipS <= 0.85 cm`) y poses `Lineal` unificadas (`Lápiz`, `Palmar`, `Pinza` en `{wx:-5.0, wy:-8.6, wz:-3.9, rx:4.0}`) con **`0 / 29.489` vértices de piel** dentro de la sonda en los 3 agarres. Capturas verificadas: `docs/capturas/M-PRO-18-lapiz-frente.png`, `docs/capturas/M-PRO-18-pinza-corregida.png` y `docs/capturas/M-PRO-18-palmar.png`.
- **Flexibilidad dinámica del pulgar en las 6 maniobras (`M-PRO-19`):**
  - **Problema:** antes, `wristFrame` quedaba soldado rígidamente a `pose` (`Δ = 0.0°` en `Slide` y `Rotate`) y `liftAboveSurface` empujaba en `+Z_world` separando lateralmente la mano de la sonda al inclinar (`Tilt ±35°`: `0.78–0.92 cm`, `Rock +25°`: `1.27 cm`, `Compress 100%`: `0.67 cm`).
  - **Solución:** `computeGripTargets(..., maneuvers, shaftSlideCm)` modula suavemente el ángulo y altura del pulgar y `D2–D4` sobre la carcasa manteniendo exacto el reposo (`0` cambios en neutro), `cinematica-mano.mjs` pivotea la muñeca alrededor del centro de agarre `[0, 0, -3.3]` con `pivotFrameAround`, y `liftAboveSurface` desliza axialmente por `-pose.beamDir` recomputando los objetivos antes del re-IK completo. Resultado: `Δ = 6.2°–52.0°` y `thSd = 0.38–0.57 cm` en **todas** las 6 maniobras. Capturas: `docs/capturas/M-PRO-19-tilt-pulgar-flexible.png` y `docs/capturas/M-PRO-19-rock-pulgar-pegado.png`.

## 7. Cómo reutilizar y calibrar
Ejecuta `calibrateGripStability()` en `herramientas/auto-calibrador.mjs` para explorar el compromiso óptimo entre contacto, torque y riesgo de deslizamiento.

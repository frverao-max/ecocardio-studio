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

## 7. Cómo reutilizar y calibrar
Ejecuta `calibrateGripStability()` en `herramientas/auto-calibrador.mjs` para explorar el compromiso óptimo entre contacto, torque y riesgo de deslizamiento.

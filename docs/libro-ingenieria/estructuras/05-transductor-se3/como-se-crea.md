# 05 · Transductor SE(3), Contacto 9 Puntos, Plano de Corte y Notch

## 1. Propósito clínico y educativo
Simular con exactitud de cuerpo rígido los **6 movimientos clásicos de ecografía** (*Slide U/V*, *Rotate*, *Tilt*, *Rock*, *Compress*) sobre cualquier superficie anatómica, mostrando cómo el gel puentea brechas de aire (`air gap`), cómo el *notch* se refleja en pantalla (cardiológica vs. radiológica) y cómo se proyecta el campo de visión (FOV).

## 2. Fuentes reales vs. `PENDIENTE DE VERIFICAR`
- **Convención de pantalla (*notch*):** Anstey et al. 2026 (`PMC12865264`) y Goyal et al. 2021 (`PMC8675608`).
- **Sondas (lineal, phased, convexa):** `objetos/transductor/SPEC-TRANSDUCTOR-SE3.md` (fuentes parciales con enlaces verificados de fabricantes y entradas marcadas `PENDIENTE DE VERIFICAR`).
- **`PENDIENTE DE VERIFICAR`:** límites máximos exactos de `MANEUVER_LIMITS`, umbral exacto de puenteo de gel (`3.5 mm`), y modelo simplificado de vértice virtual FOV.

## 3. Fórmulas matemáticas y números exactos
- **Cuerpo rígido SE(3):** posición `origin` + base ortonormal derecha `(markDir, elevDir, beamDir)` con `|e_i| = 1` y `det = +1`.
- **Límites de maniobra:** `Rotate ∈ [-180°, +180°]` (conservando signo en `±180°`), `Tilt ∈ [-45°, +45°]`, `Rock ∈ [-35°, +35°]`, límite polar combinado `≤ 72°`, `Compress ∈ [0%, 100%]` respetando `periosteumGuardCm`.
- **Elevación del talón al hacer Rock:**
  $$\Delta h = \frac{W}{2}\sin(\theta_{\text{rock}})$$
- **Contacto de 9 puntos y gel:** cada uno de los 9 puntos de la huella mide su `airGapMm`. Sin gel, cualquier brecha produce `air_dropout`; con gel, brechas `≤ 3.5 mm` se puentean (`gel`).
- **Plano de corte (`plano-corte.mjs`):** proyección inversa exacta `worldToScan ↔ scanToWorld` (`error < 0.001 cm`). En lineal el FOV es rectangular; en *phased*/convexa es sectorial con vértice virtual a $(W/2)/\tan(\alpha/2)$.
- **Suavizado exponencial independiente de FPS (`suavizado.mjs`):** filtro exponencial ($\tau = 65\text{ ms}$, $T_{95} \approx 195\text{ ms}$) + **SLERP** en SO(3) para no deformar la base ortonormal a `30`, `60` o `120 FPS`.

## 4. Código, archivos y pruebas
- `objetos/transductor/cinematica-se3.mjs`
- `objetos/transductor/plano-corte.mjs`
- `objetos/transductor/notch.mjs`
- `objetos/transductor/suavizado.mjs`
- `transductor/transductor-specs.mjs` y `transductor/transductor-model.mjs`
- **Pruebas:** `f1-t01-movimientos`, `f1-t03-superficies`, `f1-t04-sondas`, `f1-t05-plano-corte`, `f1-t06-notch`, `f1-t07-suavizado`, `f2-02-sondas-visual`.

## 5. Traductor visual
`buildProbeModel` construye la carcasa ergonómica, lente biselado, cresta táctil del *notch* (`+X`), línea central y cable *strain relief* (marcos Bishop). En cada cuadro, `transformLocalToWorldMesh` transforma esa malla local a mundo según la pose SE(3), sin recalcular la geometría.

## 6. Errores históricos corregidos y aprendizajes
- **Antes (`F1-T01`):** `applyClinicalRotateSnap` invertía el signo en `±180°` según `snapRotate`. **Fix:** preservar siempre el signo de entrada (`+180 → +180`, `-180 → -180`).
- **Aprendizaje:** probar el suavizado a `30`, `60` y `120 FPS` evita depender de la velocidad del monitor del usuario.

## 7. Cómo reutilizar y calibrar
Usa `calibrateTransducerContactWindow()` en `herramientas/auto-calibrador.mjs` para encontrar qué combinación de `Rock` y `Compress` maximiza el contacto sobre cualquier superficie curva o costal.

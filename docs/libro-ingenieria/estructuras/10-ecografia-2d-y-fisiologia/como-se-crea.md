# 10 · Ecografía 2D (B-Mode), Acústica y Fisiología Sincronizada

## 1. Propósito clínico y educativo
Conectar el **corte 3D real del haz** con una **imagen ecográfica 2D en tiempo real**, los **14 controles reales del ecógrafo** (ganancia, TGC 8, profundidad, foco, rango dinámico, frecuencia, Modo M, Doppler Color, PW/CW, ETT, MI/TI) y un **único reloj fisiológico** que sincroniza latido, respiración y flujos vasculares.

## 2. Fuentes reales vs. `PENDIENTE DE VERIFICAR`
- **Seguridad acústica:** FDA `MI ≤ 1.9` / principio ALARA.
- **Pendiente de auditoría fina:** parámetros geométricos de escenarios clínicos (`data/clinical-scenarios.json`) y amplitudes exactas respiratorias/vasculares (`docs/PENDIENTES.md`).

## 3. Fórmulas matemáticas y físicas
- **Hemodinamia (`lib/hemodynamics.mjs`):**
  $$\text{CSA} = \pi\left(\frac{D}{2}\right)^2,\quad \text{VS} = \text{CSA}\times\text{VTI},\quad \text{GC} = \frac{\text{VS}\times\text{FC}}{1000},\quad \Delta P = 4v^2$$
- **Física acústica (`acoustic-physics.mjs`):** atenuación exponencial con la profundidad, reflexión de Fresnel por diferencia de impedancia acústica, PSF focal y sombra posterior ósea.
- **Respiración espontánea vs. ventilación mecánica (PPV):** en inspiración espontánea la VCI **colapsa**; en presión positiva (PPV) la VCI se **distiende**, invirtiendo el patrón fásico de retorno venoso.
- **Reloj maestro único (`MasterPhysiologyClock`):** un único `tSec` alimenta simultáneamente `view3D`, `view2DBMode`, `viewMMode` y `viewDoppler`.

## 4. Código, archivos y pruebas
- `monitor-ecografia-real/bmode-engine.mjs`, `acoustic-physics.mjs`, `corte-3d-a-2d.mjs`, `consola-funciones.mjs`
- `lib/cardiac-cycle.mjs`, `lib/hemodynamics.mjs`
- `fisica/respiracion-motor.mjs`, `fisica/flujos-vasculares.mjs`, `eco-pulmonar/lung-physics-engine.mjs`
- `sincronizacion/reloj-maestro.mjs`, `sincronizacion/escenarios-clinicos.mjs`
- **Pruebas:** `f5-01`, `f5-02`, `f6-funciones-ecografo`, `f7-01..04`, `f8-01..02`, `f9-01..02`.

## 5. Traductor visual
`corte-3d-a-2d.mjs` intersecta las mallas 3D reales con el plano de corte (`F1-T05`) y `bmode-engine.mjs` traduce esa matriz acústica en píxeles escala de grises sobre Canvas 2D respetando la convención de *notch*.

## 6. Errores históricos corregidos y aprendizajes
- **Regresión SHA-256 (`F5-01`):** congelar la salida exacta del motor B-Mode ante una entrada fija permite refactorizar sin degradar nunca la calidad de imagen.

## 7. Cómo reutilizar
El `MasterPhysiologyClock` y las 4 vistas acopladas permiten añadir nuevos escenarios clínicos (p. ej. taponamiento, embolia pulmonar, shock distributivo) editando solo datos declarativos.

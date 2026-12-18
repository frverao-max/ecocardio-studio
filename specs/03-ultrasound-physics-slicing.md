# Especificación 03 · Física Pulso-Eco, Corte Geométrico 2D y Perillas (Knobology)

Implementaciones de referencia: [`lib/probe-geometry.mjs`](../lib/probe-geometry.mjs), [`lib/hemodynamics.mjs`](../lib/hemodynamics.mjs) · Constantes: [`data/ultrasound-defaults.json`](../data/ultrasound-defaults.json).

## 1. Pose 3D de la sonda y plano de corte
Cada ventana define una pose ortonormal `{ origin, beamDir, markDir, planeNormal }` en centímetros:
- `origin`: posición de la huella del transductor.
- `beamDir`: dirección de propagación central del haz (eje de profundidad `+y` en 2D).
- `markDir`: dirección de la muesca/índice del transductor (eje lateral `+x` en 2D; en cardiología la marca se muestra a la **derecha** de la pantalla).
- `planeNormal = beamDir × markDir`: normal al plano de ultrasonido.
- Maniobras soportadas: traslación (`slideMarkCm`, `slideElevCm`, `slideDepthCm`), rotación (`rotationDeg` alrededor de `beamDir`), inclinación/abanico (`tiltDeg` alrededor de `markDir`) y balanceo/heel-toe (`rockDeg` alrededor de `planeNormal`).

## 2. Corte geométrico plano-malla (Slice 3D → 2D)
1. Para cada estructura visible, se evalúa la distancia con signo de cada vértice al plano: `d = (v - origin) · planeNormal`.
2. Todo triángulo con vértices a ambos lados del plano genera un segmento de intersección `(A, B)` por interpolación lineal exacta `t = d_i / (d_i - d_j)`.
3. Los extremos `(A, B)` se proyectan al plano 2D `[lateralCm, depthCm] = worldToScanPlane(pose, P)` y se descartan los que caen fuera del sector (`depth <= 0`, `depth > depthCm`, o `|lateral| > depth * tan(aperture/2)`).
4. Los segmentos se encadenan en contornos cerrados (polígonos) mediante tabla hash espacial (`round(coord * 250)`) para relleno anatómico, bordes especulares y cálculo de normales 2D.

## 3. Trazado de rayos pulso-eco y formación de imagen Modo B
- Velocidad del sonido en tejido blando: `c = 1540 m/s` (`0.154 cm/µs`).
- Tiempo ida y vuelta: `t_rt(µs) = 2 * depthCm / 0.154` (`~12.99 µs/cm`).
- Para cada rayo de ángulo `α`:
  - Intersección con segmentos 2D de la malla (`depth > 0.35 cm`).
  - **Reflexión especular dependiente del ángulo de incidencia:** `cos(θ) = |rayDir · segNormal|`, factor `P = clamp(0.82 * cos(θ)^2.2 + 0.22, 0.12, 1.0)`. Las superficies perpendiculares al haz (septo en PLAX, velos cerrados) brillan más que las paralelas (septo en A4C).
  - **Atenuación exponencial:** `T = exp(-0.028 * depthCm)`.
  - **Eco devuelto:** proporcional a `acousticImpedance * P * T` (con deduplicación de interfaces a `< 0.18 cm` dentro de la misma estructura).
- **Textura speckle:** ruido procedural multi-octava (3 frecuencias espaciales hash-value) modulado por `echogenicity`, `gain`, `TGC` y compresión de **rango dinámico** (`I_out = I_in ^ gamma`, donde `gamma = clamp(1.55 - ((DR - 40)/35)*0.85, 0.70, 1.55)`).

## 4. Compromisos acústicos reales (Profundidad, Sector, THI, FPS)
- `PRF = c / (2 * depthMeters)`
- `scanlines = max(48, round(apertureDeg * 1.45))`
- `FPS = clamp(round((PRF / scanlines) * (thiEnabled ? 0.92 : 1.0)), 18, 120)`
- Resolución axial estimada: `0.45 mm` con THI activo vs. `0.62 mm` sin THI.
- **TGC (3 zonas):** interpolación lineal por tramos entre `tgcNear` (`0%`), `tgcMid` (`50%`) y `tgcFar` (`100%` de la profundidad).

# Especificación 04 · Doppler (Color, PW, CW) y Hemodinámica Clínica

Implementación de referencia: [`lib/hemodynamics.mjs`](../lib/hemodynamics.mjs) · Escenarios y umbrales: [`data/clinical-scenarios.json`](../data/clinical-scenarios.json) · Regiones de flujo: [`data/landmarks-and-flows.json`](../data/landmarks-and-flows.json).

## 1. Campo de flujo cardíaco y clasificación de región
El volumen muestra 3D se clasifica por proximidad a 4 regiones anatómicas definidas en `landmarks-and-flows.json`:
1. **`aortic_jet`:** radio `< 1.15 cm` de `aorticValve` o `< 1.10 cm` de `aorticJetPoint` (`1.35 cm` distal). En `aortic_stenosis` escala a `3.15×` con turbulencia `0.88`.
2. **`mitral`:** radio `< 2.4 cm` de `mitral` (si más cerca que TSVI). Flujo dirigido de `laCenter` hacia `lvApex`.
3. **`lvot` (TSVI):** radio `< 3.4 cm` de `lvotPoint` (`0.68 * aorticValve + 0.32 * lvCenter`). Distancia óptima a la válvula aórtica para clic de cierre y flujo laminar: `1.1–2.6 cm`. Cavidad VI más profunda (`3.4–5.2 cm`) atenúa velocidad al `62%`.
4. **`tricuspid`:** radio `< 2.7 cm` de `tricuspid` (escala `0.72×` flujo mitral).
5. **`myocardium`:** fuera de flujo sanguíneo.

## 2. Ecuación Doppler, ángulo θ y aliasing de Nyquist
- Vector del haz al volumen muestra: `beamUnit = normalize(gateWorld - pose.origin)`.
- Proyección direccional: `proj = -(flowDir · beamUnit)`.
  - `proj > 0` → flujo **hacia la sonda** (**Rojo** en BART, positivo sobre línea base).
  - `proj < 0` → flujo **alejándose de la sonda** (**Azul** en BART, negativo bajo línea base, típico del TSVI en A5C).
- Ángulo de insonación: `θ = acos(|proj|)`. Velocidad medida: `v_meas = sign(proj) * v_true * cos(θ)`.
  - Regla clínica: `θ < 20°` óptimo; `20–25°` advertencia; `> 25°` error por subestimación significativa (`(1 - cos θ) × 100%`).
- **PW vs. CW:**
  - **PW:** muestrea un solo punto, envolvente hueca laminar en TSVI (`spread = 9 cm/s`), sufre **aliasing** al superar `[scaleMin, scaleMax]` (envuelve con `wrapNyquist`).
  - **CW:** recorre toda la línea del haz (`2.2–16.7 cm`, 31 muestras), selecciona el pico de mayor velocidad a lo largo de la línea, sin aliasing (escala automática `240–420 cm/s`) y envolvente rellena (`spread = 36 cm/s`).

## 3. Doppler Color (BART + Mosaico)
- Grilla polar dentro de la caja ROI (`20 columnas × 18 filas`), sumando contribuciones gaussianas de TSVI, jet aórtico, mitral y tricúspide.
- Convención **BART** (*Blue Away, Red Toward*), con aliasing/mosaico verde-amarillo cuando `|v| > 1.02 * nyquistCms` o turbulencia `> 0.45`.

## 4. Cálculos hemodinámicos y maniobra PLR
1. **Área TSVI (`CSA`):** `CSA (cm²) = π × (D_TSVI / 2)²` (medir `D_TSVI` en **PLAX · Mesosístole · Zoom**).
2. **Integración VTI:** `VTI (cm) = ∫ |v(t)| dt` por regla del trapecio sobre la envolvente trazada.
3. **Volumen Sistólico (`VS`):** `VS (mL) = CSA × VTI`.
4. **Gasto Cardíaco (`GC`):** `GC (L/min) = (VS × FC) / 1000`.
5. **Distancia Minuto (`MD`):** `MD (m/min) = (VTI × FC) / 100` (útil cuando `D_TSVI` no se ha medido; solo depende de `VTI` y `FC`).
6. **Gradientes (Bernoulli simplificada):** `ΔP_max = 4 × V_max²` (`mmHg`) y `ΔP_mean = (1/T) ∫ 4 × v(t)² dt`.
7. **Respuesta a fluidos por PLR (Elevación Pasiva de Piernas):**
   - `ΔVTI% = ((VTI_PLR - VTI_basal) / VTI_basal) × 100`
   - `≥ +12%`: **Respondedor a fluidos**
   - `10% – 12%`: **Zona gris** (reevaluar con clínica)
   - `< 10%`: **No respondedor** (evitar sobrecarga)
8. **Fibrilación auricular:** ausencia de onda A mitral y variabilidad latido a latido (`[0.82, 1.15]`), requiriendo promediar **3–5 latidos** de VTI.

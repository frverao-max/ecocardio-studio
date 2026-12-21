# Inventario de Funciones del Ecógrafo · Fase 6 (`F6-01`)

Inventario de perillas y modos de consola en `monitor-ecografia-real/` y `mediciones-ett/`.

| # | Función | Estado | Archivo principal | Prueba | Fuente física / manual |
|---|---|---|---|---|---|
| 1 | Ganancia general (Gain) | ✅ existe | `acoustic-physics.mjs` (`compressRfLog`) | `tests/f6-funciones-ecografo.test.mjs` #1 | Física general ultrasonido (`PENDIENTE DE VERIFICAR` calibración dB TE7) |
| 2 | TGC 8 bandas (spline) + iTouch | ✅ existe | `mecanicas/03-tgc8-itouch-filtros/tgc8-itouch-filters.mjs` | `tests/f6-funciones-ecografo.test.mjs` #2 | `docs/01-ESPECIFICACION-MINDRAY-TE7-COMPLETA.md` (PENDIENTE manual oficial) |
| 3 | Profundidad (Depth → PRF/FPS) | ✅ existe | `acoustic-physics.mjs` (`computeAcousticTelemetry`) + `lib/hemodynamics.mjs` | `tests/f6-funciones-ecografo.test.mjs` #3 | $PRF = c / (2 \cdot d)$, $c = 1540\ \text{m/s}$ |
| 4 | Foco (Focus → PSF lateral) | ✅ existe | `acoustic-physics.mjs` (`computePsfAtDepth`) | `tests/f6-funciones-ecografo.test.mjs` #4 | Haz gaussiano/Rayleigh (`PENDIENTE DE VERIFICAR` `zR` por sonda) |
| 5 | Rango dinámico (DR, dB) | ✅ existe | `acoustic-physics.mjs` (`compressRfLog`) + `lib/hemodynamics.mjs` | `tests/f6-funciones-ecografo.test.mjs` #5 | Compresión logarítmica estándar (`PENDIENTE` curva exacta) |
| 6 | Frecuencia / Sonda | ✅ existe | `acoustic-physics.mjs` (`TRANSDUCER_PROFILES`) | `tests/f6-funciones-ecografo.test.mjs` #6 | $\lambda = c / f$; atenuación $\propto f$ |
| 7 | Congelar / Cine-loop + ECG | ✅ existe | `mecanicas/02-ecg-cineloop/ecg-cineloop-module.mjs` | `tests/f6-funciones-ecografo.test.mjs` #7 | `PENDIENTE DE VERIFICAR` amplitudes mV |
| 8 | Modo M (Free Xros 0–360°) | ✅ existe | `mecanicas/04-modo-m-freexros/mmode-ring-engine.mjs` | `tests/f6-funciones-ecografo.test.mjs` #8 | `docs/02-MOTOR-GPU-CORAZON-3D-SHADERS-TE7.md` |
| 9 | Doppler Color BART | ✅ existe | `acoustic-physics.mjs` (`evaluateColorDoppler`) | `tests/f6-funciones-ecografo.test.mjs` #9 | Poiseuille + Nyquist wrap + BART |
| 10 | Doppler Espectral PW | ✅ existe | `mecanicas/05-doppler-espectral-pw-cw/spectral-doppler-engine.mjs` | `tests/f6-funciones-ecografo.test.mjs` #10 | `lib/hemodynamics.mjs` (`wrapNyquist`) |
| 11 | Doppler Espectral CW | ✅ existe | `mecanicas/05-doppler-espectral-pw-cw/spectral-doppler-engine.mjs` | `tests/f6-funciones-ecografo.test.mjs` #10 | Sin límite de Nyquist para altas velocidades |
| 12 | Mediciones ETT (D_TSVI, VTI, GC, AVA, E/e', VCI) | ✅ existe | `mediciones-ett/tte-measurement-engine.mjs` | `tests/f6-funciones-ecografo.test.mjs` #11 | Referencias ASE/EACVI (`specs/07` — revisar) |
| 13 | Presets de examen TE7 | ✅ existe | `mecanicas/01-telemetria-te7-mi-ti/te7-telemetry-engine.mjs` | `tests/f6-funciones-ecografo.test.mjs` #12 | `PENDIENTE DE VERIFICAR` vs manual oficial Mindray TE7 |
| 14 | Telemetría bioseguridad MI / TI | ✅ existe | `mecanicas/01-telemetria-te7-mi-ti/te7-telemetry-engine.mjs` | `tests/f6-funciones-ecografo.test.mjs` #12 | FDA `MI ≤ 1.9` (`ALARA`, oftálmico limitado) |

## Fachada de verificación
`monitor-ecografia-real/consola-funciones.mjs` unifica el estado de consola y permite probar de forma determinista el efecto de cada perilla sin modificar ninguno de los motores existentes.

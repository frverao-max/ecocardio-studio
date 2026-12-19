# Mecánica 01 · Telemetría Biofísica Mindray TE7 (`MI / TIS / TIB / TIC`, `FPS` real y Presets Clínicos)

Submódulo independiente ubicado en `monitor-ecografia-real/mecanicas/01-telemetria-te7-mi-ti/`.

## Qué aporta
- **Cálculo biofísico en vivo:** `TOF = 13 x Depth_cm`, `PRF_max = 77000 / Depth_cm`, caída real de `FPS` según focos, Color ROI y `Packet Size`, más `MI` y `TI` (`TIS`, `TIB` o `TIC` según preset).
- **Regla ALARA real:** Subir `Gain`, `TGC`, `Dynamic Range` o `iClear` **no cambia** `MI` ni `TI`; solo cambian con `Acoustic Power %`, frecuencia, foco y activación de Doppler/M.
- **Presets clínicos Mindray TE7:** `Vascular`, `Cardíaco` (marcador derecho), `Pulmonar` (`iBeam = 0` e `iClear = 0` para preservar Líneas A/B), `Abdomen`, **`Oftálmico (DVNO)`** con bloqueo automático FDA `MI <= 0.23` y `TI <= 1.0` + alerta de compresión ocular, y `Transcraneal` (`TIC`).
- **Activable/desactivable desde `✦ Personalizar`** sin afectar ninguna otra función.

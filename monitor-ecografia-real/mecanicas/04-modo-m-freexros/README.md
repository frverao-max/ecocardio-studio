# Mecánica 04 · Modo M Real, Modo M Anatómico (`Free Xros M`) y Color M

Submódulo independiente ubicado en `monitor-ecografia-real/mecanicas/04-modo-m-freexros/`.

## Qué aporta
- **Muestreo acústico directo en Ring Buffer (sin curvas falsas):** Toma columnas directamente del buffer B-Mode vivo (+ Color Doppler cuando está activo -> **Color M / Free Xros CM**).
- **Dos geometrías de cursor:**
  - **Modo M clásico:** Línea vertical desplazable horizontalmente a través del sector 2D.
  - **Modo M Anatómico (`Free Xros M`):** Segmento rotatorio libre **`0° a 360°`** con **regla lateral recalibrada automáticamente en centímetros reales** a lo largo de la línea oblicua (ideal para `TAPSE`, `MAPSE`, `DDVI/DSVI` o `VCI`).
- **Presentación clínica Mindray TE7:** División dinámica `Split B + M` (`1:1`, `1:2`, `2:1`), velocidad de barrido configurable (`25`, `50`, `100`, `150 mm/s`) y barra de borrado móvil vertical.
- **Activable/desactivable desde `✦ Personalizar`.**

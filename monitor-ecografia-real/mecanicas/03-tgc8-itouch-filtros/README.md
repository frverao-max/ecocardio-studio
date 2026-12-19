# Mecánica 03 · TGC 8 Bandas Deslizable + `iTouch` + Filtros Mindray TE7 (`PSH`, `iBeam`, `iClear`, `Persistence`, `Lock 10 s`)

Submódulo independiente ubicado en `monitor-ecografia-real/mecanicas/03-tgc8-itouch-filtros/`.

## Qué aporta
- **Curva TGC de 8 Bandas (Spline Catmull-Rom):** Permite ajustar individualmente cada una de las 8 profundidades o **trazar la curva completa con un solo arrastre continuo del dedo** en un cajón deslizable estilo Mindray TE7 (sincronizado automáticamente con las 3 bandas clásicas si se vuelve al modo anterior).
- **Botón `iTouch` (1 toque):** Analiza en tiempo real el histograma de brillo de las 8 franjas del cuadro actual y equilibra automáticamente **Ganancia B + Curva TGC de 8 bandas**.
- **Filtros reales Mindray TE7:** Armónicos de inversión de fase **`PSH`**, composición espacial **`iBeam (0–3)`**, supresión adaptativa de speckle preservadora de bordes **`iClear (0–7)`**, **`Persistence (0–7)`** y **Bloqueo de pantalla de desinfección (`Lock 10 s`)**.
- **Activable/desactivable desde `✦ Personalizar`.**

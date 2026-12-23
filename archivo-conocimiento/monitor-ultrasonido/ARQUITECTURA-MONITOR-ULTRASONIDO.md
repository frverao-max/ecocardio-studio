# Monitor de Ultrasonido 2D — Arquitectura Aislada (`monitor-ecografia-real/`)

Este documento registra el estado completo del **Monitor de Ultrasonido 2D (`ECO 2D · LIVE`)** después de separarlo y aislarlo del entrenador 3D principal (`index.html` / `src/main.js`), de modo que:

1. El entrenador principal (`index.html`) queda **100% libre y a máxima fluidez** para perfeccionar la **mecánica física de superficie torácica, relieves y movimiento del transductor 3D** (0 ms de CPU en slicing 2D / B-Mode).
2. Todo el conocimiento, física acústica, controles Mindray TE7, Doppler y shaders del Monitor de Ultrasonido queda **intacto y ejecutable en su propio laboratorio aislado** para iterar y perfeccionar esas mecánicas de manera dedicada.

---

## Laboratorio Aislado (Ejecutable sin 3D)

- **Página independiente:** [`../../monitor-ecografia-real/monitor-aislado.html`](../../monitor-ecografia-real/monitor-aislado.html)
- **URL en vivo (GitHub Pages):** `https://frverao-max.github.io/ecocardio-studio/monitor-ecografia-real/monitor-aislado.html`
- **Capacidades activas en aislamiento:**
  - Carga directa de mallas reales **NIH HRA v1.3** (corazón 18 mallas) + **Tórax AngioTAC** + ventanas calibradas (`PLAX`, `PSAX`, `A4C`, `A5C`, `Subx 4C`, `Subx VCI`).
  - Acoplamiento físico de 9 puntos sobre relieve (`ThoraxSurfaceField.solveProbeOnThorax`) con interruptor **`💧 Gel: SÍ / ⚠ Sin Gel`**, deslizamiento `Slide X/Y`, `Rotate`, `Tilt`, `Rock` y `Compress`.
  - Consola completa `UltrasoundMonitorConsole` con todas las mecánicas Mindray TE7 activables/desactivables.

---

## Inventario de Módulos Aislados (`monitor-ecografia-real/` y soporte)

| Módulo | Archivo | Responsabilidad |
|---|---|---|
| **Motor B-Mode Acústico** | [`../../monitor-ecografia-real/bmode-engine.mjs`](../../monitor-ecografia-real/bmode-engine.mjs) | Slicing anatómico, PSF focal, TGC 3/8 bandas, atenuación dB/(cm·MHz), speckle Rayleigh, acoplamiento de 9 puntos (drop-out por aire `R = 0.999`, puente de gel `<= 0.35 cm`, `Z_gel = 1.48 MRayl`), cortical y sombra costal, `SIN GEL · AIRE XX%`. |
| **Consola UI del Monitor** | [`../../monitor-ecografia-real/monitor-console.js`](../../monitor-ecografia-real/monitor-console.js) | Controles Gain, Depth, Marker L/R, Freeze, Cine Loop, TGC 8 bandas, iTouch, PSH/iClear/iBeam, Modo M, Free Xros M, Color y PW/CW Doppler. |
| **Shader GLSL 2D (Ray-Marching)** | [`../../monitor-ecografia-real/ultrasoundReliefShader.js`](../../monitor-ecografia-real/ultrasoundReliefShader.js) | Fragment shader WebGL2 2D con relieve analítico `h(x)`, SDFs elípticos costales, Snell, atenuación y speckle procedural a 60 FPS (listo para migración GPU del monitor 2D). |
| **Validador Físico Python** | [`../../fisica/debug-visual/sim_tx_torax_fisica.py`](../../fisica/debug-visual/sim_tx_torax_fisica.py) | Modelo matemático aislado NumPy/Matplotlib del contacto transductor-tórax + costillas (`fisica/debug-visual/validacion_tx_torax.png`). |
| **Mecánicas Mindray TE7 (`01`–`05`)** | `monitor-ecografia-real/mecanicas/` | `01-telemetria-mi-tis-presets`, `02-ecg-cine-loop`, `03-tgc8-itouch-filtros`, `04-modo-m-free-xros`, `05-doppler-espectral-pw-cw`. |
| **2.ª Pantalla & Smart TV Cast** | `dual-screen-bridge.mjs`, `dual-screen-monitor.html`, `tv-cast-bridge.mjs`, `tv-receiver.html` | Proyección del monitor a ventana secundaria o televisor con QR. |
| **Ventana flotante (legado)** | [`../../src/monitor-window.js`](../../src/monitor-window.js) | Drag/resize/collapse para cuando se vuelva a acoplar el monitor depurado a la vista 3D. |
| **Especificación Física** | [`../../monitor-ecografia-real/SPEC-ULTRASOUND-PHYSICS.md`](../../monitor-ecografia-real/SPEC-ULTRASOUND-PHYSICS.md) | Ecuaciones de impedancia, reflexión, atenuación y artefactos acústicos. |

---

## Plan para Retomar y Mejorar el Monitor en Aislamiento

1. Trabajar directamente sobre [`monitor-aislado.html`](../../monitor-ecografia-real/monitor-aislado.html) y `bmode-engine.mjs` / `ultrasoundReliefShader.js` sin tocar la mecánica 3D.
2. Migrar el trazado de rayos 2D a GPU (usando `ultrasoundReliefShader.js` + texturas de corte anatómico) para lograr 60 FPS nativos incluso en tablets.
3. Cuando tanto la **mecánica 3D de superficie/transductor** como el **Monitor 2D aislado** estén depurados por separado, reconectarlos mediante un puente liviano (`pose + thoraxContact -> monitorFrame`).

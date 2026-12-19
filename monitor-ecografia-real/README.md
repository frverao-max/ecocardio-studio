# `monitor-ecografia-real/` — Motor Portable de Ecografía B-Mode y Color Doppler en Tiempo Real

Módulo **100% independiente y reutilizable** (sin dependencias de Eco Corazón, WebGL ni librerías externas), diseñado con el mismo patrón portable que `lapiz-spen-simulado/` y `notas-captura-spen/` para funcionar en:
- **Eco Corazón** (ecografía vascular/musculoesquelética y ecocardiografía transtorácica)
- **Simulador de Ecografía Pulmonar / FAST / UCI**
- **Cualquier aplicación clínica web** en escritorio o **Samsung Galaxy Tab + S-Pen**

## Pipeline Físico Real

```text
Transductor (Linear / Curvilinear / Phased)
  -> Pulso ultrasónico (f0, λ, PSF axial y lateral según Focus)
  -> Interacción tisular (Z en MRayl, reflexión especular de Fresnel, atenuación dB/cm·MHz, anisotropía)
  -> Propagación A-line (refuerzo posterior, sombra ósea, sombra de borde, líneas A pleurales)
  -> Envolvente RF + Speckle de Rayleigh coherente al PSF
  -> TGC 3 bandas (Near / Mid / Far) + Gain + Compresión logarítmica (Dynamic Range dB)
  -> Conversión de escaneo (Scan Conversion polar/lineal -> píxeles + Chroma/Tint + Color Doppler BART)
  -> Imagen clínica 2D + Etiquetas inteligentes con líneas guía sin oclusión
```

## Archivos del módulo

| Archivo | Rol |
| :--- | :--- |
| `SPEC-ULTRASOUND-PHYSICS.md` | Especificación física y clínica completa (impedancias MRayl, atenuación, PSF, Rayleigh, artefactos, Doppler BART). |
| `acoustic-physics.mjs` | **Motor físico puro sin DOM** (ES Module): catálogo de materiales acústicos, perfiles de transductor, PSF dependiente de `Focus`, Fresnel, atenuación, TGC 3 bandas, compresión logarítmica, anisotropía, LUTs Chroma/Tint y física Color Doppler BART. |
| `bmode-engine.mjs` | **Renderizador B-Mode + Color Doppler en tiempo real**: corte de mallas 3D, rasterización de tejido, propagación física rayo-a-rayo, speckle de Rayleigh, ecotexturas tisulares diferenciadas, conversión de escaneo, HUD clínico y etiquetas inteligentes con líneas guía. |
| `monitor-console.js` | **Consola clínica reutilizable** para controles reales de ecógrafo (`Gain`, `Depth`, `TGC Near/Mid/Far`, `Dynamic Range dB`, `Focus`, `Marker L/R`, `Chroma/Tint`, `Color Doppler`, `Freeze`, `Márgenes/Puntero/Sin Etiq.`, `Calidad Std/HD/Ultra`). |
| `dual-screen-bridge.mjs` | **Puente de 2.ª Pantalla (Pop-out)** sin servidor: abre ventana externa a resolución nativa con sincronización bidireccional en tiempo real, modos de consola (`Abajo`, `Lateral`, `Cine`) y opción `Ocultar en P1`. |
| `dual-screen-monitor.html` | **Estación clínica de 2.ª Pantalla** (lista para arrastrar a un monitor externo o a una Galaxy Tab en modo *Segunda Pantalla* y activar `⛶ Full`). |
| `qr-svg.mjs` | Generador vectorial SVG puro de códigos QR sin dependencias externas para vinculación rápida de Smart TV / Tablet. |
| `tv-cast-bridge.mjs` | **Puente Universal Smart TV Cast**: descubrimiento inalámbrico automático con popup de confirmación `[ ✓ Aceptar ] / [ ✕ Rechazar ]` y transmisión HD 1080p. |
| `tv-receiver.html` | Receptor web optimizado para navegadores de Smart TV (Samsung Tizen, LG webOS, Android TV) en pantalla completa. |
| `monitor-real.css` | Estilos encapsulados bajo prefijo `.usm-*` para la consola y controles clínicos. |
| `docs/00-AUDITORIA-INFRAESTRUCTURA-MONITOR.md` | **Auditoría integral** de `ecocardio-studio`, inventario por carpetas, brecha técnica actual vs. Mindray TE7 y hoja de ruta en 4 fases. |
| `docs/01-ESPECIFICACION-MINDRAY-TE7-COMPLETA.md` | **Especificación Maestra (8 Bloques):** estudio de mercado, hardware y sondas Mindray TE7/Crystal/ACE/Max, física matemática acústica/Doppler, GUI táctil, todos los modos, fórmulas clínicas, 8 Smart Tools, diccionario de estados, 28 reglas causa-efecto y 15 casos de prueba UCI. |
| `docs/02-MOTOR-GPU-CORAZON-3D-SHADERS-TE7.md` | **Base de Conocimiento Motor GPU (7 Bloques):** corazón 3D deformable híbrido (Malla + SDF), ventanas ecocardiográficas continuas, shaders GLSL polares (speckle 3D Lagrangiano, raymarching, drop-out), Modo M/Free Xros M/Color M en Ring Buffer, campo vectorial 3D + Doppler Color (Kasai/PISA/varianza) y pipeline WebGL2 de 5 pases a 60 FPS. |
| `docs/03-ANATOMIA-CARDIACA-120-Y-CORRELACION-MONITOR.md` | **Enciclopedia Corazón al 120% (7 Bloques):** anatomía quirúrgica 3D sin brechas (esqueleto fibroso, 17 segmentos AHA/ASE, festones mitrales, cuerdas 1.as/2.as/3.as, banda moderadora, falsas masas), matriz Corte 3D -> Monitor en todas las ventanas, cronología 10 hitos R-R, física de ecogenicidad/drop-out, Modo M, Doppler Color + 6 jets patológicos, tabla paramétrica de 35 estructuras y checklist de 20 detalles. |
| `docs/04-AUDITORIA-CODIGO-Y-PLAN-MECANICAS-NUEVAS.md` | **Auditoría Forense del Código Actual y Plan de 10 Nuevas Mecánicas:** cruce exacto archivo por archivo (`acoustic-physics.mjs`, `bmode-engine.mjs`, `monitor-console.js`, `cardiopulmonary-kinematics.js`, `lib/`, `data/`) frente a las 3 especificaciones maestras, con hoja de ruta ejecutable en 3 Olas. |
| `docs/05-VASCULAR-AGUJA-DOPPLER-ESPECTRAL-Y-AUDIO.md` | **Base de Conocimiento Accesos Vasculares, Aguja (`iNeedle+` / `eSpacial Navi`), Doppler Espectral FFT y Audio Estéreo (8 Bloques):** anatomía lineal, compresión transmural y TVP, física de aguja, DSP `PW/HPRF/CW/TDI`, `AudioWorklet` y 10 pruebas cuantitativas. |
| `python-labs/` | Scripts ejecutables en Python (`simulador_vascular_compresion_ineedle.py` y `motor_doppler_pw_fft_audio.py`) extraídos de `docs/05` para validación física/DSP. |
| `mecanicas/01-telemetria-te7-mi-ti/` | **Mecánica 01 aislada:** Telemetría biofísica `MI / TIS / TIB / TIC`, `TOF/PRF/FPS` real y Presets Mindray TE7 (incluyendo restricción automática FDA `Ocular MI <= 0.23`). |
| `mecanicas/02-ecg-cineloop/` | **Mecánica 02 aislada:** Trazo ECG Derivación II verde sincronizado (~40 ms retardo electromecánico) + `CineLoopBuffer` circular cuadro a cuadro en `Freeze`. |
| `mecanicas/03-tgc8-itouch-filtros/` | **Mecánica 03 aislada:** TGC 8 bandas (spline dibujable con 1 dedo) + `iTouch` automático + Armónicos `PSH`, `iBeam (0-3)`, `iClear (0-7)`, `Persistence (0-7)` y `Lock 10s`. |
| `mecanicas/04-modo-m-freexros/` | **Mecánica 04 aislada:** Modo M real, Modo M Anatómico (`Free Xros M` 0–360°) y Color M en Ring Buffer con barra de borrado móvil y regla en cm reales. |

## Integración rápida en otro proyecto

```html
<link rel="stylesheet" href="./monitor-ecografia-real/monitor-real.css" />
```

```js
import { UltrasoundMonitorConsole } from "./monitor-ecografia-real/monitor-console.js";

const consoleUI = new UltrasoundMonitorConsole({
  canvas: document.querySelector("#canvas-2d"),
  controlsHost: document.querySelector(".monitor-controls"),
  onChange: (settings) => {
    // sincronizar con el estado de tu aplicación si lo necesitas
  },
});

consoleUI.render({
  structures,        // lista de mallas 3D con metadatos acústicos
  pose,              // { origin, beamDir, markDir, planeNormal }
  probeSpec,         // linear | curvilinear | phased
  compression01: 0,  // 0..1
  cyclePhase: 0.2,   // 0..1 fase cardíaca
  pulse01: 0.4,      // 0..1 pulso arterial
  tiltDeg: 0,        // ángulo Tilt (modula anisotropía)
  rockDeg: 0,        // ángulo Rock
  rotateDeg: 0,      // rotación (transición eje corto <-> eje largo)
});
```

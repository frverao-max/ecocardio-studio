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
| `monitor-real.css` | Estilos encapsulados bajo prefijo `.usm-*` para la consola y controles clínicos. |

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

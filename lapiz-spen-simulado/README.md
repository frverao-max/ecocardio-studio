# `lapiz-spen-simulado/` — Capa Portable de Mecánica, Física y Simulador S-Pen

Módulo **100% independiente** (sin dependencias de Eco Corazón, WebGL ni frameworks externos) diseñado para ser reutilizado en:
- **Eco Corazón** (ecografía 3D/2D)
- **Simulador de Ventilación Mecánica**
- **Aplicaciones UCI / Medicina Intensiva**
- Cualquier futura aplicación web para **Samsung Galaxy Tab + S-Pen**

## Archivos del módulo

| Archivo | Rol |
| :--- | :--- |
| `SPEC-SPEN-PHYSICS.md` | Investigación técnica de hardware Wacom EMR, `PointerEvent`, oclusión de mano diestra/zurda, rechazo de palma y estabilización. |
| `spen-physics-engine.mjs` | **Motor puro sin DOM** (ES Module): `OneEuroFilter2D`, `PalmRejectionGuard`, `HandOcclusionModel` (`computeHandSafeAnchor`), `PressureCurveMapper`, `TiltMapper` y `StylusPhysicsEngine`. |
| `spen-overlay-layer.js` | **Capa visual opcional y Simulador en vivo**: activa/desactiva el S-Pen visual con silueta física de mano diestra/zurda, alerta de oclusión en tiempo real, panel de telemetría/simulación, demo automática y modo lápiz real. |
| `spen-layer.css` | Estilos encapsulados bajo prefijo `.spen-*` (se adapta a temas claros y oscuros). |

## Integración rápida en otro proyecto (ej. Ventilación / UCI)

```html
<link rel="stylesheet" href="../_compartido/lapiz-spen-simulado/spen-layer.css" />
```

```js
import { StylusOverlayLayer } from "../_compartido/lapiz-spen-simulado/spen-overlay-layer.js";

const spenLayer = new StylusOverlayLayer({
  stageEl: document.querySelector("#mi-canvas-principal"),
  toggleBtn: document.querySelector("#btn-spen"),
  handedness: "right", // "right" (diestro) | "left" (zurdo)
  onPressureChange: (pct) => { /* ej. ajustar compresión o presión inspiratoria */ },
  onStateChange: (snapshot) => { /* sincronizar UI si hace falta */ },
});

// Posicionar CUALQUIER ventana emergente lejos de la mano del usuario:
const pos = spenLayer.computeSafePopupPosition(clientX, clientY, boxWidth, boxHeight);
```

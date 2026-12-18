# `notas-captura-spen/` — Módulo Portable de Captura, Recorte, Dibujo S-Pen y Notas Emergentes

Módulo **100% independiente y reutilizable** (sin dependencias de Eco Corazón ni librerías externas), diseñado para tablets **Samsung Galaxy Tab + S-Pen** y reutilizable en **Eco Corazón**, **Simulador de Ventilación Mecánica** y **UCI / Medicina Intensiva**.

## Qué incluye
1. **Captura en tiempo real (`screen-capture.mjs`):** captura instantánea del escenario 3D WebGL + monitor 2D + etiquetas visibles en un lienzo de alta nitidez.
2. **Estudio de Recorte + Dibujo S-Pen (`notes-capture-studio.js`):**
   - Selección libre de recorte arrastrando con S-Pen o dedo.
   - Dibujo encima con colores semánticos (Rojo = Error, Verde = Bien, Ámbar = Duda, Azul, Blanco, Grafito), trazos sensibles a presión S-Pen, flecha, borrador y deshacer (`↶`).
   - **Copiar al portapapeles del sistema (`image/png`)** para que aparezca en la barra lateral de portapapeles de Samsung (*Edge Clipboard*).
   - **Enviar directo a Notas** en 1 toque o **Descargar `.png`**.
3. **Ventana Emergente de Notas (`notes-capture-studio.js` + `notes-store.mjs`):**
   - Escribe con **teclado** y/o **a mano con el S-Pen** (con filtro estabilizador y rechazo de palma de `lapiz-spen-simulado/`).
   - Adjunta capturas anotadas o pega imágenes desde el portapapeles.
   - **Guardado automático privado en tu tablet (`IndexedDB`)** — nunca se sube a internet ni a repositorios públicos.
   - **Exportar** en **`.md`** (Markdown legible para ti y para IA), **`.png`** (imagen anotada / dibujo S-Pen) y **`.json`** (respaldo completo importable).

## Integración rápida en cualquier otro proyecto

```js
import { NotesCaptureStudio } from "../_compartido/notas-captura-spen/notes-capture-studio.js";

const studio = new NotesCaptureStudio({
  captureBtn: document.querySelector("#btn-capture"),
  notesBtn: document.querySelector("#btn-notes"),
  getContextLabel: () => "Ventilador · Modo VCV · PEEP 8",
  getCaptureTargets: () => ({
    stageCanvas: document.querySelector("#canvas-3d"),
    monitorWindow: document.querySelector("#monitor-window"),
    monitorCanvas: document.querySelector("#canvas-2d"),
  }),
  onBeforeCapture: () => renderOnce(true),
  spenLayer, // opcional: reutiliza Palm Rejection & física de lapiz-spen-simulado/
});
```

# Infraestructura Modular · `ecocardio-studio`

Este mapa conecta cada carpeta viva del repositorio web (`ecocardio-studio`) con los **7 pilares modulares** organizados en `../biblioteca-aprendizaje/`, permitiendo evolucionar cada subsistema por separado antes de decidir qué se fusiona o se retira.

---

## Mapa de los 7 Pilares vs. Código en Producción

| Pilar | Carpeta en `biblioteca-aprendizaje/` | Módulos de código en `ecocardio-studio/` | Estado |
| :--- | :--- | :--- | :---: |
| **01 · Anatomía por Estructura** | `01-anatomia-por-estructura/` (`corazon`, `torax`, `pulmon`, `higado-y-via-biliar`, `cuello-y-plexo-braquial`, `brazo-derecho-y-hombro`, `sistema-arterial-y-venoso`) | `assets/atlas-nih-v1.3/`, `assets/thorax-angiotac/`, `src/mesh-builders.js`, `src/right-arm-anatomy.js`, `src/liver-vasculature.js`, `data/anatomy-catalog.json`, **`anatomy-atlas-v2/`** (252 estructuras auditadas `PASS`) | ✅ Modular |
| **02 · Mecánicas y Dinámicas** | `02-mecanicas-y-dinamicas/` (ciclo cardíaco, respiración, compresión/torniquete, hemodinamia/Doppler, contacto piel) | `src/cardiopulmonary-kinematics.js`, `lib/cardiac-cycle.mjs`, `lib/hemodynamics.mjs`, `superficie-torax/thorax-surface-field.mjs`, `specs/01..07*.md`, **`eco-pulmonar/`**, **`mediciones-ett/`**, **`coach-a5c/`** | ✅ Activo + Aislado |
| **03 · Interacciones y Navegación** | `03-interacciones-y-navegacion/` (Blender 3D, Personalizar/Atlas HD, Notas y Captura) | `src/axis-gizmo.js`, `src/probe-gizmo.js`, `src/webgl3d.js`, `src/tooltip-catalog.js`, `notas-captura-spen/`, `styles.css` | ✅ Activo |
| **04 · Optimización Tablet y S-Pen** | `04-optimizacion-tablet-y-spen/` (S-Pen + rechazo palmar, DPR/VAO/LOD táctil) | `lapiz-spen-simulado/` (`spen-physics-engine.mjs`, `spen-overlay-layer.js`), DPR/LOD en `src/webgl3d.js` + `monitor-ecografia-real/bmode-engine.mjs` | ✅ Activo |
| **05 · Transductor** | `05-transductor/` (geometría sondas, puntero central aguja, 6 movimientos y `Corte 3D`) | `transductor/` (`transductor-model.mjs`, `transductor-specs.mjs`, `transductor-beam.mjs`), `lib/probe-geometry.mjs`, `data/acoustic-windows.json` | ✅ Activo |
| **06 · Monitor de Ecógrafo (Simulación)** | `06-monitor-ecografo-simulacion/` (B-mode, etiquetas inteligentes, contornos 3D, 2ª pantalla, Smart TV y arquitectura Mindray TE7 + GPU) | `monitor-ecografia-real/` (`bmode-engine.mjs`, `acoustic-physics.mjs`, `monitor-console.js`, `dual-screen-*`, `tv-cast-*`, **`docs/`** [`00..05`], **`python-labs/`**, **`mecanicas/`** [`01-telemetria-te7-mi-ti`, `02-ecg-cineloop`, `03-tgc8-itouch-filtros`, `04-modo-m-freexros`]), `src/monitor-window.js`, `tv.html` | ✅ Activo + 4 Mecánicas TE7 |
| **07 · Auditoría, Python y Decisiones** | `07-codigo-python-auditoria-y-fuentes/` (scripts Python, JSONs fisiológicos y matriz de decisiones) | `anatomy-atlas-v2/audit/` (`verify_anatomy_continuity.py`, `verify_full_contract.mjs`, `verification-report-ecocardio.json`), `AUDIT_REPORT.md` | ✅ Activo |

---

## Estructura estándar dentro de cada módulo anatómico (`01-anatomia-por-estructura/<region>/`)
Cada estructura/región mantiene sus propias 5 subcarpetas independientes:
1. `anatomia-y-modelos/` — Mallas, coordenadas `cm` y trazabilidad A (reales) vs. B (paramétricas).
2. `mecanicas/` — Cinemática, soldaduras zero-gap y deformación física.
3. `dinamicas/` — Fisiología temporal (Wiggers, respiración, flujo Doppler/VExUS, Valsalva).
4. `ecografia-2d/` — Ecogenicidad, impedancia, paredes, sombras y cortes axiales/subcostales.
5. `codigo-y-auditoria/` — Enlaces al código fuente vivo y scripts de verificación.

## Regla de evolución segura
- Los módulos nuevos se desarrollan y auditan **aislados** (como `anatomy-atlas-v2/`, `transductor/`, `superficie-torax/`, `monitor-ecografia-real/`, `lapiz-spen-simulado/`, `notas-captura-spen/`, **`eco-pulmonar/`**, **`mediciones-ett/`** y **`coach-a5c/`**).
- Solo se conectan a `src/main.js` cuando pasan validación matemática + verificación en vivo (0 errores de consola).

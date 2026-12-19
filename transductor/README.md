# `transductor/` — Módulo Dedicado del Transductor Ecográfico (Geometría, Orientación y Mecánica)

Carpeta exclusiva para centralizar, documentar y evolucionar todo lo relacionado con el **transductor ecográfico** de `ecocardio-studio` (actualmente repartido entre `lib/probe-geometry.mjs`, `src/mesh-builders.js`, `src/probe-gizmo.js`, `src/webgl3d.js`, `src/main.js` y `monitor-ecografia-real/bmode-engine.mjs`).

## Objetivo de este módulo

1. **Separación limpia y modular** (mismo patrón que `monitor-ecografia-real/` y `lapiz-spen-simulado/`):
   - Especificaciones de sondas (`Linear`, `Phased Array`, `Curvilinear`).
   - Geometría 3D del transductor: carcasa, lente acústico, **muesca lateral (Notch)**, **línea central de orientación/centrado** (en el cuerpo del transductor y proyectada al haz), y cable.
   - Cinemática y mecánica de los 5 movimientos clínicos (**Deslizar / Slide**, **Rotar / Rotate**, **Inclinación / Tilt-Fan**, **Balanceo / Rock-Heel-Toe**, **Compresión / Compress**).
   - Gizmos 3D interactivos y acople realista a superficies curvas (antebrazo volar y pared torácica).
   - Sincronización 1:1 entre la **línea central del transductor 3D**, el **eje central del haz 3D** y la **línea guía central en el monitor 2D B-mode**.

## Archivos del módulo

| Archivo | Estado | Rol |
| :--- | :---: | :--- |
| `README.md` | Activo | Mapa del módulo y plan de migración/desarrollo. |
| `SPEC-TRANSDUCTOR-MECANICA.md` | Activo | Auditoría técnica y clínica de la línea central de orientación y de las 5 mecánicas de movimiento actuales. |
| `transductor-specs.mjs` | Próximo | Catálogo de sondas (`linear`, `phased`, `curvilinear`), footprints, rangos ergonómicos y geometría de marcas. |
| `transductor-kinematics.mjs` | Próximo | Motor puro de pose 3D, cinemática local vs anatómica, acople a normal de piel curva y pivote clínico. |
| `transductor-model.mjs` | Próximo | Constructor 3D del transductor con **línea central de centrado** (carcasa + lente) y muesca lateral (Notch). |
| `transductor-gizmo.mjs` | Próximo | Anillos/flechas 3D con sectores de ángulo reales desde 0° y guías de alineación. |
| `transductor-controller.js` | Próximo | Lógica de arrastre táctil / S-Pen / ratón, snap de ángulos (0°/45°/90°) y centrado asistido. |

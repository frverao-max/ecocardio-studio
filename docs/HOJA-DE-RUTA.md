# Hoja de ruta · ecocardio-studio

Objetivo final: simulador de ecografía con modelado real de tórax, pulmón, corazón, hígado, arterias y venas, con latido, respiración y flujo sincronizados. Se construye por mecanismos aislados, probados e identificados (ver `AGENTS.md` · Patrón Eco Corazón y `docs/MECANISMOS.md`).

Regla: una fase se abre solo cuando la puerta de la anterior está en verde. Estado al 2026-12-20, según `docs/INVENTARIO.md`.

| Fase | Qué se construye | Puerta (condición de cierre) | Qué existe hoy | Estado |
|---|---|---|---|---|
| **F1** Simular objetos y movimientos | Superficies S0–S7, transductor T0–T7, mano y brazo M0–M9, integración | Mano y transductor se mueven sobre las 8 superficies sin atravesarlas; 1 prueba por mecanismo | `laboratorio-basico/` (10/10 pruebas), `superficies-base/`, `objetos/` | 🟡 **ACTIVA** |
| F2 Modelar objetos | Forma visual real de sondas y mano | Las pruebas de F1 siguen en verde con los modelos nuevos | `transductor/transductor-model.mjs`, `mano-mesh-builder.mjs` | 🔲 |
| F3 Anatomía exacta | Corazón, tórax, pulmón, diafragma, hígado, arterias, venas | Coordenadas comunes (cm) y distancias comprobadas contra fuente | Atlas NIH (18 mallas), `anatomy-atlas-v2/` (252 estructuras, auditoría ✅) | 🟡 adelantada |
| F4 Visor 3D de aprendizaje | Órbita 360°, paneo, zoom con límites, vistas fijas, aislar estructuras | Aislar cualquier estructura y volver a la vista inicial con un botón | `src/webgl3d.js`, gizmos, Personalizar en app | 🟡 parcial |
| F5 Monitor 2D en vivo | Corte del haz → modo B en tiempo real | Mover la sonda en 3D cambia el 2D coherentemente (PLAX, PSAX, A4C, subcostal, VCI) | `monitor-ecografia-real/` (sin pruebas) | 🟡 aislado |
| F6 Funciones del ecógrafo | Ganancia, TGC, profundidad, modo M, Doppler, mediciones | Cada función con su prueba | `monitor-ecografia-real/mecanicas/01–05`, `mediciones-ett/` | 🟡 sin pruebas |
| F7 Mecánicas fisiológicas | Ciclo cardíaco, respiración, flujos, deslizamiento pleural | Cada curva verificable contra fuente | `lib/cardiac-cycle.mjs`, `lib/hemodynamics.mjs`, `eco-pulmonar/` | 🟡 sin pruebas |
| F8 Identificar estructuras | Etiquetas 3D/2D, modo pregunta | Toda estructura visible en 2D se identifica y corresponde a su malla 3D | `tooltip-catalog.js`, `coach-a5c/` | 🔲 |
| F9 Sincronización total | Reloj único para 3D, 2D, modo M y Doppler | Un mismo instante se ve igual en todas las vistas | — | 🔲 |

## Próximos pasos de F1 (en orden)
1. F1-T01: una prueba por cada uno de los 6 movimientos del transductor, con sus límites.
2. F1-S01: plano inclinado sobre `surface-contract`.
3. F1-S02 a S04: migrar ondulada, cilindro y cúpula de `surface-sandbox.mjs` al contrato nuevo.
4. F1-T03: transductor sobre S1–S4 sin perder contacto.
5. F1-M01 a M05: rangos articulares con fuente verificada (hoy PENDIENTE).

## Bitácora de cambios de esta hoja
- 2026-12-20 · Creación a partir del inventario P1. Auditoría Python del atlas reparada (ruta del `.glb`): 252 estructuras, 0 brechas, 0 errores.

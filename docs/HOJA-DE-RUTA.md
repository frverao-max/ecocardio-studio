# Hoja de ruta · ecocardio-studio

Objetivo final: simulador de ecografía con modelado real de tórax, pulmón, corazón, hígado, arterias y venas, con latido, respiración y flujo sincronizados. Se construye por mecanismos aislados, probados e identificados (ver `AGENTS.md` · Patrón Eco Corazón y `docs/MECANISMOS.md`).

Regla: una fase se abre solo cuando la puerta de la anterior está en verde. Estado al 2026-12-20, según `docs/INVENTARIO.md`.

| Fase | Qué se construye | Puerta (condición de cierre) | Qué existe hoy | Estado |
|---|---|---|---|---|
| **F1** Simular objetos y movimientos | Superficies S0–S7, transductor T0–T7, mano y brazo M0–M9, integración | Mano y transductor se mueven sobre las 8 superficies sin atravesarlas; 1 prueba por mecanismo | `laboratorio-basico/`, `superficies-base/`, `objetos/`, `tests/` (`101/101 + 10/10`, `1.296` combos `F1-I`, `docs/PENDIENTES.md`) | ✅ **CERRADA** (`2026-12-21`, base `3e74358`) |
| **F2** Modelar objetos | Forma visual real de sondas y mano | Las pruebas de F1 siguen en verde con los modelos nuevos | `transductor/transductor-model.mjs`, `mano-mesh-builder.mjs` (`109/109 + 10/10`, mallas más ligeras, 60 FPS GPU real, `docs/F2-BASELINE.md`) | ✅ **CERRADA** (`2026-12-21`) |
| **F3** Anatomía exacta | Corazón, tórax, pulmón, diafragma, hígado, arterias, venas | Coordenadas comunes (cm) y distancias comprobadas contra fuente | `docs/F3-COORDENADAS.md`, `objetos/anatomia/coordenadas-comunes.mjs`, `anatomy-atlas-v2/` (`113/113 + 10/10`, atlas PASS) | ✅ **CERRADA** (`2026-12-21`) |
| **F4** Visor 3D de aprendizaje | Órbita 360°, paneo, zoom con límites, vistas fijas, aislar estructuras | Aislar cualquier estructura y volver a la vista inicial con un botón | `visor-3d/` (`camara-blender.mjs`, `aislar-estructuras.mjs`, `118/118 + 10/10`) | ✅ **CERRADA** (`2026-12-21`) |
| **F5** Monitor 2D en vivo | Corte del haz → modo B en tiempo real | Mover la sonda en 3D cambia el 2D coherentemente (PLAX, PSAX, A4C, subcostal, VCI) | `monitor-ecografia-real/corte-3d-a-2d.mjs` + `corte-lab.html` (`125/125 + 10/10`) | ✅ **CERRADA** (`2026-12-21`) |
| **F6** Funciones del ecógrafo | Ganancia, TGC, profundidad, modo M, Doppler, mediciones | Cada función con su prueba | `docs/F6-FUNCIONES.md`, `consola-funciones.mjs` (`137/137 + 10/10`) | ✅ **CERRADA** (`2026-12-21`) |
| **F7** Mecánicas fisiológicas | Ciclo cardíaco, respiración, flujos, deslizamiento pleural | Cada curva verificable contra fuente | `fisica/` (`respiracion-motor`, `flujos-vasculares`), `tests/f7-01..04` (`145/145 + 10/10`) | ✅ **CERRADA** (`2026-12-21`) |
| **F8** Identificar estructuras | Etiquetas 3D/2D, modo pregunta | Toda estructura visible en 2D se identifica y corresponde a su malla 3D | `identificacion/`, `eco-pulmonar/index.html`, `mediciones-ett/index.html`, `coach-a5c/index.html` (`150/150 + 10/10`) | ✅ **CERRADA** (`2026-12-21`) |
| **F9** Sincronización total | Reloj único para 3D, 2D, modo M y Doppler | Un mismo instante se ve igual en todas las vistas | `sincronizacion/` (`reloj-maestro.mjs`, `escenarios-clinicos.mjs`, `153/153 + 10/10`, atlas PASS) | ✅ **CERRADA** (`2026-12-21`) |

## Próximos pasos de F3
1. F3-01 · Sistema de coordenadas común (`docs/F3-COORDENADAS.md`): inventariar origen, unidades, ejes y licencia de todas las mallas anatómicas.
2. F3-02 · Verificar/cargar una estructura por paso en el sistema común con distancias clave contra fuente anatómica.

## Bitácora de cambios de esta hoja
- 2026-12-20 · Creación a partir del inventario P1. Auditoría Python del atlas reparada (ruta del `.glb`): 252 estructuras, 0 brechas, 0 errores.
- 2026-12-21 · **F1 cerrada (PUERTA VERDE, base `3e74358`).** Todas las pruebas (`101/101` + `10/10` + contrato/continuidad del atlas) y 4 páginas en navegador (`0` errores) verificadas. `docs/PENDIENTES.md` y `CHANGELOG.md` creados. Fase 2 activada.
- 2026-12-21 · **F2 cerrada (PUERTA VERDE).** Sondas y mano modeladas y optimizadas (menos triángulos que la base `F2-01`), materiales Atlas/Papel, `109/109 + 10/10` + auditorías atlas `PASS`, FPS SwiftShader `+87.8%` PC / `+8.0%` Tablet y `60.3 FPS` en GPU real (`Intel Iris Xe`). Fase 3 activada.
- 2026-12-21 · **F3 cerrada (PUERTA VERDE).** Sistema común SCC-EC (`docs/F3-COORDENADAS.md`, `objetos/anatomia/coordenadas-comunes.mjs`), `113/113 + 10/10`, integridad SHA-256 NIH/AngioTAC, relaciones cardinales y separación brazo↔corazón verificadas, auditorías atlas `PASS` (`252` estructuras, `0` brechas). Fase 4 activada.
- 2026-12-21 · **F4 cerrada (PUERTA VERDE).** Visor 3D aislado estilo Blender (`visor-3d/`): órbita 360°, paneo, zoom con límites, vistas fijas, aislamiento/transparencia/restauración (`118/118 + 10/10`, `0` errores). Fase 5 activada.
- 2026-12-21 · **F5 cerrada (PUERTA VERDE).** Red de seguridad SHA-256 + física acústica (`f5-01`), puente real 3D→2D (`corte-3d-a-2d.mjs` + `corte-lab.html`) verificado en PLAX/PSAX/A4C/Subx 4C/Subx VCI (`125/125 + 10/10`, `0` errores). Fase 6 activada.
- 2026-12-21 · **F6 cerrada (PUERTA VERDE).** Inventario `docs/F6-FUNCIONES.md`, fachada pura `consola-funciones.mjs` y `12/12` pruebas de perillas/modos (`137/137 + 10/10`, `0` errores). Fase 7 activada.
- 2026-12-21 · **F7 cerrada (PUERTA VERDE).** Pruebas de ciclo cardíaco y hemodinamia (`f7-01`), motor respiración espontánea/PPV (`f7-02`), flujos vasculares arterial/venoso (`f7-03`), eco pulmonar (`f7-04`) y laboratorio `fisica/` (`145/145 + 10/10`, `0` errores). Fase 8 activada.
- 2026-12-21 · **F8 cerrada (PUERTA VERDE).** Identificación 1:1 3D↔2D + Quiz (`identificacion/`) y páginas aisladas para los 3 módulos huérfanos (`eco-pulmonar/`, `mediciones-ett/`, `coach-a5c/`). `150/150 + 10/10`, `0` errores. Fase 9 activada.
- 2026-12-21 · **F9 cerrada (PUERTA VERDE) · Plan F1–F9 completo.** Reloj maestro único `MasterPhysiologyClock` + 4 escenarios clínicos sincronizados en 3D/2D/Modo M/Doppler (`sincronizacion/`), `153/153 + 10/10`, auditorías atlas `PASS`, `0` errores.

# Inventario global · ecocardio-studio

Revisión: 2026-12-20 · Base: commit `36aa7fa` · Método: lectura del código + grafo de `import`/`fetch` desde cada página de entrada + ejecución de las pruebas existentes.
Marcas: **VERIFICADO** (probado aquí) · **INFERIDO** (deducido del código, no ejecutado) · **PENDIENTE**.

## 0. Páginas de entrada (cada una es un "laboratorio" independiente)

| Página | Qué es | Carga sin errores |
|---|---|---|
| `index.html` → `src/main.js` | App principal (entrenador 3D) | VERIFICADO (commit 1bf11cd) |
| `laboratorio-basico/` | F1: superficie + transductor + mano | VERIFICADO (3c3bd40) |
| `anatomy-atlas-v2/` | Banco de anatomía (252 estructuras) | PENDIENTE |
| `monitor-ecografia-real/monitor-aislado.html` | Monitor 2D aislado | PENDIENTE |
| `monitor-ecografia-real/dual-screen-monitor.html`, `tv-receiver.html`, `tv.html` | 2.ª pantalla / Smart TV | PENDIENTE |

## 1. Pruebas existentes

| Prueba | Resultado |
|---|---|
| `node laboratorio-basico/test-mecanicas.mjs` | ✅ 10/10 (VERIFICADO) |
| `node anatomy-atlas-v2/audit/verify_full_contract.mjs` | ✅ termina sin error, entrega reporte JSON (VERIFICADO) |
| `python3 anatomy-atlas-v2/audit/verify_anatomy_continuity.py` | ❌ FALLA: busca `anatomy-atlas-v2/assets/hra-cardiac-atlas.glb`, que está en `assets/atlas-nih-v1.3/` (ruta rota) |
| Motores de `lib/`, monitor, pulmón, ETT, S-Pen, notas | Sin prueba propia |

## 2. Tabla por carpeta

Uso: **APP** = app principal · **LAB** = laboratorio-basico · **ATLAS** = anatomy-atlas-v2 · **MON** = monitor aislado · **—** = ninguna página lo carga.
Ruta: 1 reutilizar · 2 corregir/desarrollar · 3 falta construir · 4 innovar. Fase: F1–F9 de `HOJA-DE-RUTA`.

| Carpeta / archivo | Pieza | Función real | Usado por | Prueba | Ruta | Fase |
|---|---|---|---|---|---|---|
| `superficies-base/surface-contract.mjs` | Contrato de superficie + álgebra 3D | Piel como superficie con normal y proyección | LAB | sí (LAB) | 1 | F1 |
| `superficies-base/plano-nivel0.mjs` | Superficie S0 plano | Piel plana ideal | LAB | sí | 1 | F1 |
| `superficie-torax/thorax-surface-field.mjs` | Superficie tórax + respiración | Piel torácica que se mueve al respirar | APP, MON | no | 2 (no usa el contrato nuevo) | F1/F7 |
| `superficie-torax/surface-sandbox.mjs` | Banco de superficies (plana, ondulada, cilíndrica, cúpula) | Superficies de práctica | APP | no | 2 (migrar al contrato) | F1 |
| `objetos/transductor/cinematica-se3.mjs` | Transductor: 6 movimientos + contacto 9 puntos | Maniobras de sonda sobre piel | LAB | sí | 1 | F1 |
| `transductor/transductor-specs.mjs` | Especificaciones de sondas | Lineal / phased / convexa | APP, LAB, ATLAS | indirecta | 1 | F1 |
| `transductor/transductor-model.mjs` | Malla 3D de la sonda | Forma física de la sonda | LAB, ATLAS | no | 1 | F2 |
| `transductor/transductor-beam.mjs` | Haz / plano de corte | Dónde corta el ultrasonido | APP, LAB, ATLAS | no | 1 | F1/F5 |
| `lib/probe-geometry.mjs` | Pose de sonda (versión antigua) + mundo↔plano | Orientación y corte | APP, ATLAS, MON | no | 2 (duplica parte de cinematica-se3) | F1/F5 |
| `objetos/mano-biomecanica/*` | Mano: ROM, cinemática, malla, ergonomía | Mano-muñeca-antebrazo del operador | LAB | sí | 2 (valores sin fuente verificada) | F1 |
| `transductor/operator-hand-model.mjs` | Mano del operador (versión antigua) | Mano sujetando la sonda | APP | no | 2 (duplica mano-biomecanica) | F1 |
| `src/right-arm-anatomy.js` | Brazo derecho anatómico | Anatomía del brazo | APP, MON | no | 2 (superpone con atlas-v2) | F3 |
| `fisica/debug-visual/physics-debug-3d.mjs` | Vectores, arcos, puntos de contacto | Hace visible la física | LAB | no | 1 | F1 |
| `src/webgl3d.js` | Motor de dibujo 3D (Viewport3D) | — (infraestructura) | APP, LAB, ATLAS | no | 1 | F4 |
| `src/axis-gizmo.js`, `src/probe-gizmo.js` | Gizmos de ejes y sonda | Orientación espacial | APP | no | 1 | F4 |
| `src/main.js` (4.946 líneas) | Orquestador de la app | — | APP | no | 2 (partir) | todas |
| `src/mesh-builders.js` | Constructores de mallas | Formas anatómicas paramétricas | APP, MON | no | 2 | F3 |
| `src/cardiopulmonary-kinematics.js` | Movimiento corazón + pulmón | Latido y respiración | APP, MON | no | 2 | F7 |
| `src/tooltip-catalog.js` | Textos de ayuda | Docencia | APP | no | 1 | F8 |
| `lib/decode-atlas.mjs` | Lector del atlas NIH | Corazón real (NIH HRA v1.3) | todas | no | 1 | F3 |
| `lib/cardiac-cycle.mjs` | Wiggers + ECG + válvulas | Ciclo cardíaco | APP, ATLAS, MON | no | 1 (falta prueba) | F7 |
| `lib/hemodynamics.mjs` | Bernoulli, VTI→VS→GC, aliasing | Hemodinamia Doppler | ATLAS, MON | no | 1 (falta prueba) | F6/F7 |
| `assets/atlas-nih-v1.3/` | Corazón 3D real (18 mallas) | Anatomía cardíaca | todas | hash en manifest | 1 | F3 |
| `assets/thorax-angiotac/` | Tórax / hígado desde AngioTAC | Anatomía torácica | INFERIDO | no | 1 | F3 |
| `anatomy-atlas-v2/` | Banco anatómico 252 estructuras + auditoría | Anatomía exacta | ATLAS | parcial (1 falla) | 2 (corregir ruta) | F3 |
| `monitor-ecografia-real/` (bmode, acoustic-physics, console, mecanicas 01–05) | Monitor 2D, física acústica, TGC, modo M, Doppler PW/CW, ECG, telemetría | Pantalla del ecógrafo | ATLAS, MON | no | 2 (sin pruebas) | F5/F6 |
| `monitor-ecografia-real/dual-screen-*`, `tv-cast-bridge.mjs`, `tv-receiver.html`, `qr-svg.mjs` | 2.ª pantalla / TV | Proyección docente | páginas propias; `tv-cast-bridge.mjs` y `dual-screen-bridge.mjs` sin importador | no | 2 (revisar si funcionan) | F5 |
| `monitor-ecografia-real/ultrasoundReliefShader.js` | Shader de relieve | Imagen 2D | — | no | código muerto | F5 |
| `src/ultrasound2d.js`, `src/monitor-window.js` | Adaptador 2D y ventana flotante | Monitor dentro de la app | — | no | código muerto (monitor retirado de la app) | F5 |
| `eco-pulmonar/` | Motor + vista de pulmón (líneas A/B, deslizamiento) | Ecografía pulmonar | — | no | 2 (huérfano: sin página) | F5/F7 |
| `mediciones-ett/` | Mediciones ETT por ventana | Mediciones ASE/EACVI | — | no | 2 (huérfano: retirado en 4412884) | F6 |
| `coach-a5c/` | Entrenador guiado A5C | Docencia de ventana | — | no | 2 (huérfano: retirado en 4412884) | F8 |
| `lapiz-spen-simulado/` | Física de lápiz S-Pen | Entrada táctil | APP | no | 1 | F4 |
| `notas-captura-spen/` | Notas y capturas | Registro docente | APP | no | 1 | F8 |
| `data/*.json` (7) | Ventanas, catálogo, protocolos, escenarios, fases, defaults | Datos clínicos y físicos | solo 2 de 7 usados (MON) | no | 2 (la app no los lee; INFERIDO: valores repetidos dentro de main.js) | todas |
| `specs/01–07` | Especificaciones científicas | Fuentes y fórmulas | docs | — | 1 (revisar fuentes) | todas |
| `archivo-conocimiento/` | Versiones anteriores archivadas | — | — | no | archivo (no tocar) | — |
| `sim_tx_torax_fisica.py`, `python-labs/` | Simulaciones Python de apoyo | Validación offline | — | no | 1 (documentar) | F7 |

## 3. Duplicados (misma función hecha dos veces)

| Función | Versión antigua (APP) | Versión nueva (LAB) | Decisión sugerida |
|---|---|---|---|
| Movimientos del transductor | `lib/probe-geometry.mjs` (`applyProbeControls`) | `objetos/transductor/cinematica-se3.mjs` | Nueva es la oficial; la antigua se retira cuando la APP migre |
| Mano del operador | `transductor/operator-hand-model.mjs` | `objetos/mano-biomecanica/` | Ídem |
| Superficies | `superficie-torax/surface-sandbox.mjs` | `superficies-base/` | Reescribir las superficies del sandbox sobre `surface-contract` (peldaños S1–S4) |
| Álgebra 3D (`rotateAroundAxis`, vectores) | `lib/probe-geometry.mjs` | `superficies-base/surface-contract.mjs` | Un solo `core/math3d.mjs` |
| Vasculatura hepática | `src/liver-vasculature.js` | `archivo-conocimiento/.../liver-vasculature-builder.mjs` y `anatomy-atlas-v2` | `src/liver-vasculature.js` no se usa: retirar |
| Brazo derecho | `src/right-arm-anatomy.js` | `anatomy-atlas-v2/data/right-arm-shoulder.json` | Decidir fuente única en F3 |

## 4. Código muerto (ninguna página lo carga)
`src/ultrasound2d.js`, `src/monitor-window.js`, `src/liver-vasculature.js`, `monitor-ecografia-real/ultrasoundReliefShader.js`, `monitor-ecografia-real/dual-screen-bridge.mjs`, `monitor-ecografia-real/tv-cast-bridge.mjs` (INFERIDO: revisar si alguna página los carga por otra vía), `anatomy-atlas-v2/builders/build-*.mjs` (alias de 1 línea).
Huérfanos con valor (no borrar, necesitan página propia): `eco-pulmonar/`, `mediciones-ett/`, `coach-a5c/`.

## 5. Las 5 brechas más importantes para avanzar
1. **Dos generaciones conviviendo** (antigua en APP, nueva en LAB) sin regla de cuál manda → la IA no sabe qué tocar. Declarar oficial la nueva y migrar por peldaños.
2. **Casi sin pruebas fuera de F1**: monitor, `lib/`, pulmón y ETT no tienen ninguna. Antes de tocarlos, prueba mínima por motor.
3. **Datos no centralizados**: 5 de 7 `data/*.json` no se leen; constantes viven dentro del código.
4. **Valores biomecánicos y clínicos sin fuente verificada** (ROM, acoples, umbrales): marcar PENDIENTE y verificar.
5. **Ruta rota** en la auditoría Python del atlas (`hra-cardiac-atlas.glb`).

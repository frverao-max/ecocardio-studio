# Línea base · Fase 2 (`F2-01`) — ANTES de modelar sondas y mano

Medición previa a cualquier cambio visual en `transductor/transductor-model.mjs` (`F2-02`) y `objetos/mano-biomecanica/mano-mesh-builder.mjs` (`F2-03`).

- **Fecha:** `2026-12-21`
- **Commit base:** `3f62a19` (`F1: cierre de fase`)
- **Condición de cierre de Fase 2 (`docs/HOJA-DE-RUTA.md`):** las pruebas de F1 siguen en verde (`101/101` + `10/10`) y el rendimiento en PC y vista tablet **no baja más de 10 %** respecto a esta línea base.

---

## 1. Geometría y tiempo CPU de las 3 sondas (`transductor/transductor-model.mjs`)

Promedio sobre `50` construcciones completas por sonda en Node (`v26.15.0`).

| Sonda | Piezas | Vértices | Triángulos | Desglose por pieza (`v/t`) | Tiempo medio (ms) |
|---|---|---:|---:|---|---:|
| `linear` | `body, lens, notch, centerLine, cable` | `481` | `880` | `body 122v/240t` · `lens 50v/96t` · `notch 221v/384t` · `centerLine 56v/100t` · `cable 32v/60t` | `0.259` |
| `phased` | `body, lens, notch, centerLine, cable` | `467` | `852` | `body 112v/220t` · `lens 46v/88t` · `notch 221v/384t` · `centerLine 56v/100t` · `cable 32v/60t` | `0.137` |
| `curvilinear` | `body, lens, notch, centerLine, cable` | `495` | `908` | `body 132v/260t` · `lens 54v/104t` · `notch 221v/384t` · `centerLine 56v/100t` · `cable 32v/60t` | `0.139` |

## 2. Geometría y tiempo CPU de la mano (`objetos/mano-biomecanica/mano-mesh-builder.mjs`)

Promedio sobre `20` construcciones completas (`showArm: true`, postura neutra) en Node.

| Modo visual | Draw items | Vértices | Triángulos | Tiempo medio (ms) |
|---|---:|---:|---:|---:|
| `skeleton` | `6` | `2.490` | `4.238` | `0.804` |
| `hybrid` | `7` | `3.968` | `6.862` | `0.765` |
| `organic` | `1` | `1.478` | `2.624` | `0.261` |

## 3. Benchmark en vivo de FPS (`60` cuadros · `laboratorio-basico/`)

Ejecutado en Chrome headless (`--use-angle=swiftshader-webgl`, software rasterizer WebGL2, `60` cuadros consecutivos en pestaña `3. Integración: Mano + Tx + Plano`, agarre `palmar`, modo `hybrid`, sonda `linear`, moviendo `#sl-rotate` de `-45°` a `+45°` en cada cuadro para forzar reconstrucción de malla y render WebGL2).

> **Nota de medición:** los valores absolutos son bajos porque Chrome headless corre WebGL2 por software (SwiftShader), pero la comparación **antes vs. después** en la misma máquina y flags es reproducible y sirve para validar el límite `≤ 10 %` de caída (`F2-05`). *(En `webview_browser` integrado no hay `page.evaluate`, por lo que las 6 capturas se tomaron allí con `0` errores y los FPS se midieron vía Chrome CDP.)*

| Perfil | Viewport | Cuadros | FPS promedio | Frame medio (ms) | p50 (ms) | p95 (ms) | Piso −10 % (FPS mín.) |
|---|---|---:|---:|---:|---:|---:|---:|
| **PC** | `1280×800` | `60` | **`0.82`** | `1217.99` | `1216.7` | `1316.7` | **`≥ 0.74`** (`≤ 1339.8 ms`) |
| **Tablet** | `820×1180` | `60` | **`1.88`** | `531.11` | `516.7` | `566.7` | **`≥ 1.69`** (`≤ 584.2 ms`) |

## 4. Capturas "ANTES" (`0` errores de consola en las 6 vistas)

| Vista | Archivo | Detalle |
|---|---|---|
| Sonda Lineal | `laboratorio-basico/capturas/F2-01-antes-sonda-lineal.png` | `1280×800`, `rotate 20°`, `tilt 10°`, `linear` |
| Sonda Phased | `laboratorio-basico/capturas/F2-01-antes-sonda-phased.png` | `1280×800`, `rotate 20°`, `tilt 10°`, `phased` |
| Sonda Convexa | `laboratorio-basico/capturas/F2-01-antes-sonda-convexa.png` | `1280×800`, `rotate 20°`, `tilt 10°`, `curvilinear` |
| Agarre Palmar | `laboratorio-basico/capturas/F2-01-antes-agarre-palmar.png` | `1280×800`, integración `hybrid` + `linear` |
| Agarre Lápiz | `laboratorio-basico/capturas/F2-01-antes-agarre-lapiz.png` | `1280×800`, integración `hybrid` + `linear` |
| Agarre Pinza | `laboratorio-basico/capturas/F2-01-antes-agarre-pinza.png` | `1280×800`, integración `hybrid` + `linear` |

## 5. Resultados `F2-02` (DESPUÉS — 3 sondas en `transductor/transductor-model.mjs`)

| Sonda | Antes (`v/t` · ms) | Después (`v/t` · ms) | Captura |
|---|---|---|---|
| `linear` | `481v / 880t` · `0.259 ms` | `738v / 1.428t` · `0.335 ms` | `laboratorio-basico/capturas/F2-02-despues-sonda-lineal.png` |
| `phased` | `467v / 852t` · `0.137 ms` | `738v / 1.428t` · `0.229 ms` | `laboratorio-basico/capturas/F2-02-despues-sonda-phased.png` |
| `curvilinear` | `495v / 908t` · `0.139 ms` | `738v / 1.428t` · `0.212 ms` | `laboratorio-basico/capturas/F2-02-despues-sonda-convexa.png` |

Desglose por pieza (`F2-02`): `body 310v/616t` · `lens 142v/280t` · `notch 108v/192t` (antes `221v/384t`) · `centerLine 56v/100t` · `cable 122v/240t`.

## 6. Objetivos visuales para `F2-03` (sin cambiar cinemática)

- **`F2-03` (`objetos/mano-biomecanica/mano-mesh-builder.mjs`):** proporciones más naturales de palma, eminencias tenar/hipotenar, dedos y uniones articulares, manteniendo exactamente los 22 huesos, pivotes y rigidez verificados en F1.

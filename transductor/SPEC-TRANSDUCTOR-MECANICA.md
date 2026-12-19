# Especificación y Auditoría: Transductor, Línea de Centrado y Mecánicas de Movimiento

Este documento resume el estado actual del transductor en `ecocardio-studio`, identifica qué falta respecto a la **línea de orientación para centrar la imagen** y analiza los puntos críticos de la **mecánica de los 5 movimientos** para planificar su mejora progresiva dentro de `transductor/`.

---

## 1. Diagnóstico: ¿Qué falta para la línea de orientación y centrado?

En ecografía real (especialmente acceso vascular, bloqueos nerviosos y ecocardiografía), el operador usa **dos referencias físicas distintas** en el transductor que se corresponden 1:1 con la pantalla:

| Referencia | Función clínica | Estado actual en el código |
| :--- | :--- | :--- |
| **Muesca lateral (Notch / Index Mark)** en `+markDir` | Indica qué lado de la sonda corresponde al marcador (`L` o `R`) de la pantalla. | **Existe**: elipsoide ámbar en `src/mesh-builders.js` (`buildProbeModel`) + borde ámbar `notchEdge` en `src/webgl3d.js` + punto `NOTCH` en `monitor-ecografia-real/bmode-engine.mjs`. |
| **Línea central de orientación / centrado (`lat = 0`)** | Marca el **centro exacto** del cristal/imagen para alinear una estructura (vaso, nervio, válvula) en el centro de la pantalla y saber exactamente dónde cae bajo el transductor. | **FALTA POR COMPLETO** en las 3 capas: ni en el transductor 3D, ni en el haz 3D, ni en el monitor 2D. |

### Las 3 capas sincronizadas que debe tener la línea de centrado

1. **Marca física central en el transductor 3D** (`src/mesh-builders.js` → `transductor/transductor-model.mjs`):
   - Una **línea/muesca central bien visible** (`x = 0`, caras anterior y posterior de la carcasa + marca sutil en el borde del lente) en color contrastante (p. ej. blanco/cian clínico, claramente distinto del ámbar del Notch lateral) para ver a simple vista dónde está el eje medio de la sonda al rotarla o deslizarla.
2. **Eje central del haz acústico 3D** (`src/webgl3d.js` → `buildBeamMeshes`):
   - Actualmente `buildBeamMeshes` dibuja `notchEdge` (`+halfW`), `farEdge` (`-halfW`), `distalEdge` y `depthTicks` horizontales, pero **no dibuja la línea central vertical (`lat = 0`)** desde `origin` a lo largo de `beamDir` hasta `depthCm`.
   - Agregar una línea central segmentada/sutil con marcas de profundidad cada 1 cm (o 2 cm en cardíaco) permite ver exactamente qué estructura anatómica 3D está siendo atravesada por el centro de la imagen.
3. **Línea guía central en el monitor 2D B-mode** (`monitor-ecografia-real/bmode-engine.mjs`):
   - Agregar una **línea vertical central punteada (`lat = 0`)** con pequeñas marcas cada 1 cm y una muesca/triángulo superior central (toggleable desde el monitor, activa por defecto en modo vascular/orientación).
   - Al mover el transductor, el usuario alinea la arteria/vena/estructura directamente sobre esa línea punteada y ve inmediatamente la correspondencia con la línea central del transductor 3D.

---

## 2. Auditoría técnica de la mecánica de los 5 movimientos

Actualmente la mecánica está dividida en:
- Pose matemática: `lib/probe-geometry.mjs` (`createPose`, `applyProbeControls`)
- Pose base y anclaje a piel: `src/main.js` (`getBaseProbePose`, `getActiveProbePose`)
- Delta de arrastre (ratón / táctil / S-Pen): `src/main.js` (`applyProbeDelta`)
- Gizmos 3D: `src/probe-gizmo.js` (`buildProbeGizmoItems`)

### Orden actual de transformaciones (`applyProbeControls`)

1. Traslación `origin` usando los ejes de **`basePose`** (`slideMarkCm`, `slideElevCm`, `slideDepthCm`).
2. `Rotate` alrededor de `beamDir` (`-180°` a `+180°`).
3. `Tilt / Fan` alrededor del `markDir` ya rotado (`-45°` a `+45°`).
4. `Rock / Heel-Toe` alrededor del `planeNormal` ya inclinado (`-35°` a `+35°`).

Es una secuencia intrínseca **Z–X–Y** con pivote en `origin` (centro del lente sobre la piel). El pivote en la piel es clínicamente correcto, pero la auditoría detectó **6 debilidades mecánicas concretas**:

### Hallazgo A — Deslizar (`Slide`) NO sigue la curvatura de la piel ni la normal anatómica
- **Antebrazo (`vessels`)**: `getBaseProbePose` ajusta únicamente `surfaceZ = rightArmVolarSurfaceZ(yNow, xNow) + 0.08`, pero mantiene `beamDir = [0, 0, -1]` fijo vertical. Al deslizar lateralmente hacia bordes radial o cubital (`slideX` cerca de ±3–4 cm), el transductor no rota para seguir la normal de la piel cilíndrica del antebrazo: un borde se hunde y el otro queda flotando.
- **Tórax (`heart`)**: al deslizar desde una ventana cardíaca (`PLAX`, `A4C`, etc.), la sonda se mueve sobre un **plano tangente rígido** (`currentHeartBasePose`), por lo que al desplazarse varios centímetros puede despegarse de la caja torácica o enterrarse en las costillas.

### Hallazgo B — Deslizar (`Slide`) usa ejes de `basePose`, no los ejes locales de la sonda rotada
- En `applyProbeControls`, `slideX`/`slideY` siempre mueven según `basePose.markDir` y `basePose.planeNormal`.
- Cuando el usuario rota el transductor `90°` (de eje corto a eje largo), el gizmo de `slide` (`src/probe-gizmo.js`) dibuja sus flechas rojas y verdes siguiendo la **sonda rotada** (`worldPose.markDir`, `worldPose.planeNormal`), pero el movimiento real en `applyProbeDelta` usa `lastWorldBasePose` (sin rotar).
- **Consecuencia**: en eje largo (90°), las flechas visuales del gizmo de deslizamiento y los ejes reales del slider no coinciden conceptualmente con "deslizar en plano (in-plane)" vs "barrer fuera de plano (out-of-plane)".

### Hallazgo C — El sector angular del Gizmo 3D (`buildAngleSector`) gira con la sonda
- En `src/probe-gizmo.js`, los anillos se centran en `pivot = origin - 2.0 * beamDir` (mitad del mango), mientras la sonda pivota en `origin` (piel).
- Además, `buildAngleSector` comienza desde el vector **ya rotado** (`m` o `-b`) y barre `+angleDeg` hacia adelante, en vez de dibujar el arco entre la referencia neutra (`0°`) y la orientación actual. Eso hace que la cuña visual rote junto con la sonda en lugar de mostrar el ángulo real desviado desde el neutro.

### Hallazgo D — Balanceo (`Rock / Heel-Toe`) levanta un extremo del lente lineal
- Un transductor lineal de `4.2 cm` balanceado `35°` alrededor del centro eleva un extremo `2.1 * sin(35°) ≈ 1.2 cm` por encima de la piel mientras entierra el otro extremo `1.2 cm`.
- Clínicamente, en `Rock` conviene: (1) ajustar el rango ergonómico o acoplamiento con la piel/gel, y (2) opcionalmente mostrar o simular la **pérdida de contacto acústico (sombra lateral por aire)** si el extremo se despega sin suficiente compresión/gel.

### Hallazgo E — Rotación (`Rotate`) y eje de pantalla
- Al arrastrar directamente sobre el anillo de rotación o el Notch, existe seguimiento angular circular en pantalla (`circularPivotCss`), lo cual es excelente.
- Pero al usar el modo `Rotate` desde cualquier parte del canvas (o con el botón `R`), solo usa `dx * 0.52` y no cuenta con **imán/snap opcional en ángulos clave** (`0°` Eje Corto, `±45°`, `±90°` Eje Largo, `180°`) ni feedback visual de "alineado a 0° / 90°".

### Hallazgo F — Compresión (`Compress`)
- La indentación (`0.58 cm` máx.) se aplica siempre a lo largo de `basePose.beamDir`. Cuando hay `tilt`/`rock` pronunciado, conviene diferenciar claramente entre **presión normal a la piel** (deformación venosa real) y el ángulo del haz.

---

## 3. Plan propuesto de mejoras (orden sugerido)

1. **Línea de orientación para centrar la imagen (Prioridad 1)**:
   - Marca central física en el modelo 3D de las 3 sondas (carcasa anterior/posterior + lente).
   - Eje central 3D en el haz (`lat = 0`) con marcas de profundidad.
   - Línea guía central punteada en el monitor 2D B-mode (con toggle rápido en la barra del monitor y telemetría de centrado).
2. **Migración limpia al módulo `transductor/`**:
   - Extraer geometría, cinemática y gizmo a `transductor/*.mjs` manteniendo compatibilidad limpia con `src/main.js`.
3. **Mejora de mecánicas de movimiento**:
   - Corregir desajuste entre gizmo visual y ejes reales (incluido `buildAngleSector` desde `0°` real y pivote claro).
   - Acople automático a la **normal real de la superficie curva** del antebrazo al deslizar lateralmente (sin despegar bordes del lente).
   - Opción de deslizamiento **Anatómico vs Local de sonda (In-plane / Out-of-plane)** + snap suave en `0° / 45° / 90°` al rotar + botón rápido de **"Centrar / Nivelar sonda (Tilt=0°, Rock=0°)"**.

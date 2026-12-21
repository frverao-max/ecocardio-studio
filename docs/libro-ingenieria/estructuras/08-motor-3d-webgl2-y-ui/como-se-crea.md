# 08 · Motor 3D (WebGL2/GLSL), Cámara Macro e Interfaz de Estudio

## 1. Propósito clínico y educativo
Convertir todos los números matemáticos en una **imagen 3D nítida, sobria, rápida y manipulable sin estorbos** tanto en computador como en tablet con S-Pen. El protagonista es el modelo 3D, sin estética neón artificial.

## 2. Arquitectura y decisiones técnicas
- **Renderizador propio (`src/webgl3d.js`):** WebGL2 + shaders GLSL puros, cero dependencias pesadas (no carga Three.js).
- **Motor de paletas y atajos (`laboratorio-basico/paletas-y-atajos.mjs`):** módulo puro sin DOM probado en Node (`m-pro-10`).

## 3. Fórmulas matemáticas y números exactos
- **Zoom logarítmico (`1.5 cm` macro a `120 cm` panorámico):**
  $$d_{\text{nueva}} = \operatorname{clamp}\!\left(d_{\text{actual}} \cdot e^{\Delta y \cdot 0.00125},\; 1.5,\; 120\right)$$
  En macro (`2 cm`) el paso es milimétrico (`< 0.3 cm`); en panorámico (`80 cm`) es rápido.
- **Planos *near/far* adaptativos:**
  $$\text{near} = \max(0.05,\; \min(0.25,\; d \cdot 0.015)),\qquad \text{far} = \max(180,\; d \cdot 5)$$
  Evita recortar huesos/ligamentos al acercar la cámara.
- **Nitidez DPR:** hasta `2.0×` en GPU real (respeta límites seguros en GPU por software).
- **Picking 3D por rayo (`pickAtCss`):** al hacer doble clic sobre una pieza se intersecta el rayo de la cámara contra su AABB y triángulos para centrar `camera.target` y mostrar su nombre.
- **Órbita libre 360° por cuaterniones (`M-PRO-12`):** `orbitQuaternion(q, dx, dy, speed)` rota alrededor de `localUp` y `localRight` actuales sin bloqueo de cardán (*gimbal lock*) ni tope vertical `±81°`, permitiendo ver desde arriba, debajo del plano (`eye.y < 0`) e invertido (`up.y < 0`). Compatible hacia atrás cuando `!camera.quat`.

## 4. Código, archivos y pruebas
- `src/webgl3d.js` (parámetros opcionales `clearColor`, `maxDpr` y *near/far* adaptativo)
- `laboratorio-basico/paletas-y-atajos.mjs` (9 paletas sobrias, 14 estructuras personalizables, zoom logarítmico y atajos)
- `laboratorio-basico/index.html`, `lab-basico.css`, `lab-basico.js`, `laboratorio-basico/tablet-gestures.mjs` (`TAB-03`: pellizco+paneo 2 dedos, doble toque táctil y dock flotante `Q/W/E/R/T/H/Y`)
- `lib/tablet-layout-rules.mjs` (`TAB-01`: motor puro AABB de zonas anti-colisión y estándares táctiles W3C WCAG 2.2 / Apple HIG `44 px`), `styles.css`, `lapiz-spen-simulado/spen-layer.css`, `lapiz-spen-simulado/spen-overlay-layer.js`
- **Pruebas:** `tests/m-pro-10-estudio-ui-zoom-paletas.test.mjs` (`4/4`), `tests/m-pro-12-agarre-camara360.test.mjs` (`4/4`), `tests/tab-01-layout-tablet.test.mjs` (`4/4`), `tests/tab-03-lab-gestos.test.mjs` (`4/4`) y `tests/tab-04-reset-global.test.mjs` (`3/3`).

## 5. Cómo funciona el traductor (números → píxeles)
1. **CPU (JS):** arma `drawList` con `Float32Array` de vértices, normales, índices, color RGB y opacidad.
2. **WebGL2:** sube los buffers (cacheados si `_gpuVersion` no cambia).
3. **Vertex Shader (GLSL):** proyecta `gl_Position = viewProj * vec4(pos, 1.0)`.
4. **Fragment Shader (GLSL):** calcula luz anatómica suave, contorno sutil, transparencia y escribe el píxel final.

## 6. Errores históricos corregidos y aprendizajes
- **Antes (`M-PRO-10` captura 1):** en pantallas angostas la topbar se solapaba y los acordeones cerrados se aplastaban por falta de `flex-shrink: 0`. **Fix:** `flex-wrap` + ocultado responsivo del título + `flex-shrink: 0` en `details.acc-group`.
- **Antes (`TAB-01` auditoría tablet `1138×640` y `800×1120`):** el bloque `FULL-BLEED` al final de `styles.css` pisaba los `@media` de tablet, la topbar vertical tenía 3 filas (`L1–L3` antes del título y `repeat(3, 1fr)` con 4 botones), el rail izquierdo tapaba la tecla `Q` y el modo pulgar izquierdo, la consola `✎ S-Pen` caía sobre el rail y el teclado táctil, y `100vh` recortaba laboratorios en Chrome Android. **Fix:** reordenación de cascada CSS, topbar vertical de 2 filas (`repeat(4, 1fr)`), rail arriba-izquierda en vertical, consola S-Pen arriba-derecha con altura dinámica sobre `.blender-nav-cluster`, objetivos `@media (pointer: coarse)` de `40–44 px`, enlaces en pestaña nueva (`target="_blank"`) y `100dvh` global.
- **Antes (`TAB-03` en `laboratorio-basico/`):** en tablet no existía paneo táctil (solo clic derecho / `Shift`), `dblclick` fallaba bajo `touch-action: none` y manipular la sonda exigía usar sliders laterales en vez del lienzo. **Fix:** `tablet-gestures.mjs` con pellizco + paneo simultáneo de 2 dedos (con guardia anti-salto), detector de doble toque (`≤320 ms`, `≤28 px`), dock flotante plegable `Q W E R T H Y` con *scrubbing* directo + micro-pasos (`−/+`/`+90°`/`↺0`) y botones `✋ Pan` / `↻ Orbit` en `.zoom-bar` (`0` solapamientos en `1138×640` y `800×1120`).
- **Antes (`TAB-04`):** `↺ Reset` estaba oculto dentro de `⋯` en la app principal, incompleto en `Lab F1` y ausente en 6 laboratorios secundarios. **Fix:** `↺ Reset` visible a 1 toque en `.topbar-actions` (sin tocar `src/main.js`), Reset completo en `Lab F1` y `#btn-reset-lab` verificado en vivo en `corte-lab`, `fisica`, `identificacion`, `sincronizacion`, `eco-pulmonar` y `coach-a5c`.
- **Aprendizaje:** separar colores en 2 niveles (Nivel 1: 9 paletas editoriales · Nivel 2: 14 selectores `<input type="color">` guardados en `localStorage`) da control total sin depender de gustos fijos; validar la geometría de regiones flotantes en un módulo puro sin DOM (`tablet-layout-rules.mjs`) evita regresiones de cascada CSS.
- **Aprendizaje (`M-PRO-12`):** reemplazar ángulos Euler con `pitch` recortado a `±1.42 rad` por cuaternión unitario `camera.quat` en `computeCamera` (`src/webgl3d.js`) elimina por completo el tope vertical manteniendo intactos `panCamera`, `screenToRay` y `pickAtCss`.

## 7. Cómo reutilizar
`paletas-y-atajos.mjs`, `lib/tablet-layout-rules.mjs` y `laboratorio-basico/tablet-gestures.mjs` pueden conectarse a cualquier otro laboratorio (`visor-3d/`, `fisica/`, `sincronizacion/`) para unificar estética, zoom logarítmico, gestos 2-dedos y ergonomía anti-colisión en tablet.

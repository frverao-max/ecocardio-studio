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

## 4. Código, archivos y pruebas
- `src/webgl3d.js` (parámetros opcionales `clearColor`, `maxDpr` y *near/far* adaptativo)
- `laboratorio-basico/paletas-y-atajos.mjs` (9 paletas sobrias, 14 estructuras personalizables, zoom logarítmico y atajos)
- `laboratorio-basico/index.html`, `lab-basico.css`, `lab-basico.js`
- **Pruebas:** `tests/m-pro-10-estudio-ui-zoom-paletas.test.mjs` (`4/4`).

## 5. Cómo funciona el traductor (números → píxeles)
1. **CPU (JS):** arma `drawList` con `Float32Array` de vértices, normales, índices, color RGB y opacidad.
2. **WebGL2:** sube los buffers (cacheados si `_gpuVersion` no cambia).
3. **Vertex Shader (GLSL):** proyecta `gl_Position = viewProj * vec4(pos, 1.0)`.
4. **Fragment Shader (GLSL):** calcula luz anatómica suave, contorno sutil, transparencia y escribe el píxel final.

## 6. Errores históricos corregidos y aprendizajes
- **Antes (`M-PRO-10` captura 1):** en pantallas angostas la topbar se solapaba y los acordeones cerrados se aplastaban por falta de `flex-shrink: 0`. **Fix:** `flex-wrap` + ocultado responsivo del título + `flex-shrink: 0` en `details.acc-group`.
- **Aprendizaje:** separar colores en 2 niveles (Nivel 1: 9 paletas editoriales · Nivel 2: 14 selectores `<input type="color">` guardados en `localStorage`) da control total sin depender de gustos fijos.

## 7. Cómo reutilizar
`paletas-y-atajos.mjs` puede conectarse a cualquier otro laboratorio (`visor-3d/`, `fisica/`, `sincronizacion/`) para unificar estética, zoom logarítmico y atajos de teclado.

# Auditoría de Infraestructura Interna y Hoja de Ruta del Monitor Ecográfico (`ecocardio-studio`)

**Repositorio auditado:** `frverao-max/ecocardio-studio` (rama `main`, commit base `945b883`, versión anti-caché `?v=20261219t`)
**Fecha de auditoría:** 2026-12-19
**Alcance:** Análisis estructural de las carpetas del repositorio, inventario de módulos activos, detección de deuda técnica y mapa de evolución del Pilar 06 (`monitor-ecografia-real/`) hacia un simulador clínico de fidelidad Mindray TE7 en GPU (WebGL2 / WebGPU).

---

## 1. Diagnóstico General de la Infraestructura (`ecocardio-studio`)

El proyecto ya posee una arquitectura notablemente limpia y modular organizada en **7 pilares funcionales** documentados en `INFRAESTRUCTURA.md`, con un tamaño total en disco (excluyendo `.git`) de aproximadamente **9.6 MB**, dominado en un 83% por los activos anatómicos 3D reales del atlas NIH (`assets/`).

### Inventario cuantitativo por carpeta raíz

| Carpeta | Archivos | Tamaño aprox. | Rol arquitectónico | Estado de salud |
|---|---|---|---|---|
| `assets/` | 8 | 7.959 KB | Mallas reales NIH HuBMAP v1.3 (`.glb`, `.bin.gz`) y AngioTC torácico | Óptimo (binarios verificados) |
| `src/` | 11 | 509 KB | Orquestador principal (`main.js`), WebGL3D, anatomía brazo/cuello/hígado, cinemática y tooltips | Funcional; **`main.js` (198 KB) y `right-arm-anatomy.js` (98 KB)** son monolitos candidatos a división progresiva |
| `anatomy-atlas-v2/` | 28 | 471 KB | Atlas V2 esculpido orgánico (252 estructuras con contrato JSON y auditorías automatizadas) | Excelente (módulo aislado con pruebas) |
| `monitor-ecografia-real/` | 11 (+ `docs/`) | 256 KB (+ docs) | **Pilar 06:** Motor B-Mode + Color Doppler, consola clínica, 2.a pantalla y Smart TV Cast | Muy sólido; **`bmode-engine.mjs` (77 KB)** listo para evolución a pipeline GPU WebGL2 |
| `(raíz)` | 7 | 119 KB | `index.html`, `styles.css`, `tv.html`, `AGENTS.md`, `INFRAESTRUCTURA.md`, `AUDIT_REPORT.md`, `README.md` | Limpio y ordenado |
| `notas-captura-spen/` | 5 | 78 KB | Estudio portable de notas y capturas táctiles | Óptimo (encapsulado) |
| `lapiz-spen-simulado/` | 5 | 65 KB | Motor físico y capa S-Pen + rechazo palmar | Óptimo (encapsulado) |
| `superficie-torax/` | 3 | 45 KB | Campo de superficie cutánea torácica para contacto de sonda | Óptimo (encapsulado) |
| `data/` | 7 | 43 KB | Catálogos JSON (ventanas acústicas, fases Wiggers, protocolos, escenarios, defaults) | Excelente separación datos/lógica |
| `transductor/` | 5 | 29 KB | Geometría de sondas, specs y haz 3D | Óptimo (encapsulado) |
| `lib/` | 4 | 22 KB | Módulos puros ESM (`cardiac-cycle`, `decode-atlas`, `hemodynamics`, `probe-geometry`) | Excelente (testeable en Node sin DOM) |
| `specs/` | 4 | 13 KB | Especificaciones base de fisiología Wiggers, biomecánica, pulso-eco y Doppler | Válidas; ahora complementadas por `monitor-ecografia-real/docs/` |

---

## 2. Hallazgos Críticos de Auditoría (Qué está excelente vs. Qué conviene mejorar)

### Fortalezas confirmadas
1. **Separación por subcarpetas portables sin dependencias externas:** `monitor-ecografia-real/`, `lapiz-spen-simulado/`, `notas-captura-spen/`, `superficie-torax/`, `transductor/` y `anatomy-atlas-v2/` siguen un patrón consistente, fácil de mantener y reutilizar.
2. **Consistencia anti-caché en la app principal:** Todos los 18 archivos de la aplicación principal (`index.html`, `src/*`, `monitor-ecografia-real/*`, `lapiz-spen-simulado/*`, `notas-captura-spen/*`) están sincronizados en la etiqueta `?v=20261219t`.
3. **Ecosistema multipantalla ya operativo:** `dual-screen-bridge.mjs` y `tv-cast-bridge.mjs` + `tv.html` permiten proyectar el monitor ecográfico en monitor secundario, tablet o Smart TV a resolución 1080p sin backend obligatorio.
4. **Cero archivos basura o temporales en raíz:** No hay archivos huérfanos, logs ni respaldos sueltos en el repositorio.

### Desvíos menores y deuda técnica detectados (para corregir ordenadamente)
1. **Documentación desactualizada en `monitor-ecografia-real/README.md`:** Faltaba documentar los 3 archivos del módulo Universal Smart TV Cast (`qr-svg.mjs`, `tv-cast-bridge.mjs`, `tv-receiver.html`) y la nueva carpeta de base de conocimiento `docs/`. **(Corregido en esta reorganización).**
2. **Pequeño desfase de versión anti-caché dentro de `anatomy-atlas-v2/`:** `atlas-audit.mjs` conserva `?v=20261219v2b` mientras el resto de `anatomy-atlas-v2/` usa `?v=20261219v2c` (no afecta la app principal `index.html`, conviene unificarlo en el próximo mantenimiento del Atlas V2).
3. **Monolitos en crecimiento (`src/main.js` 198 KB y `bmode-engine.mjs` 77 KB):** Antes de añadir Modo M completo, Doppler Espectral PW/CW/TDI y consola vertical Mindray TE7, conviene modularizar el motor del monitor en capas dedicadas (sin romper los archivos actuales).
4. **Motor actual B-Mode en CPU Canvas 2D vs. Motor Objetivo en GPU WebGL2:** El motor actual (`bmode-engine.mjs`) funciona muy bien para cortes vasculares/brazo y vistas cardíacas rápidas, pero al escalar hacia speckle 3D Lagrangiano adherido al miocardio, raymarching polar completo, Modo M de alta frecuencia, Doppler Color con PISA/varianza y 60 FPS en tablets, el siguiente salto arquitectónico natural es un **pipeline multipaso en GPU (WebGL2 GLSL)** especificado en el documento `02-MOTOR-GPU-CORAZON-3D-SHADERS-TE7.md`.

---

## 3. Análisis de Brecha del Monitor Ecográfico (`monitor-ecografia-real/` Actual vs. Estándar Mindray TE7)

| Capacidad Clínica / Física | Estado actual en `monitor-ecografia-real/` | Estado objetivo (Mindray TE7 + Motor GPU) | Documento maestro de referencia |
|---|---|---|---|
| **Pipeline B-Mode y PSF focal** | CPU Canvas 2D con impedancias MRayl, Fresnel, atenuación y TGC de 3 bandas | GPU WebGL2 polar-a-cartesiano con **TGC de 8 bandas deslizable**, Dynamic Range real 30–180 dB, Armónicos PSH, iBeam, iClear y Persistencia | `01-ESPECIFICACION-MINDRAY-TE7-COMPLETA.md` (Bloques 2, 3, 5) y `02-MOTOR-GPU-CORAZON-3D-SHADERS-TE7.md` (Bloque 3) |
| **Speckle ecográfico** | Speckle Rayleigh coherente 2D por cuadro | **Speckle 3D Lagrangiano** evaluado en coordenadas materiales UVW del miocardio (viaja con el músculo al contraerse) | `02-MOTOR-GPU-CORAZON-3D-SHADERS-TE7.md` (Bloque 3.3 y 7.3) |
| **Artefactos físicos UCI** | Sombra ósea, sombra lateral de borde, refuerzo posterior, líneas A, anisotropía | Añadir **Líneas B resonantes dinámicas**, sombra sucia vs limpia, imagen en espejo y drop-out especular por ángulo normal | `01` (Bloque 3.3) y `02` (Bloque 3.2 y 3.4) |
| **Modo M / Free Xros M / Color M** | Pendiente de implementación | **Ring Buffer de alta frecuencia (250–500 líneas/s)** desacoplado del FPS 2D, cursor libre 0–360 grados y superposición Color M | `01` (Bloque 5.2) y `02` (Bloque 4) |
| **Doppler Color (CDI), PISA y Varianza** | BART básico en arterias/venas con colapso por compresión | Campo vectorial 3D continuo + jets analíticos de Schlichting/Glauert + **aliasing circular de fase de Kasai + Baseline móvil (PISA) + mapa de varianza verde/mosaico** | `01` (Bloques 3.4, 5.3) y `02` (Bloque 5) |
| **Doppler Espectral (PW / HPRF / CW / TDI)** | Fórmulas base en `lib/hemodynamics.mjs` (sin sonograma vivo en monitor) | Sonograma FFT en tiempo real, puerta SV 0.5–20 mm, Angle -80/+80 y Quick Angle 60, Wall Filter 8 niveles, HPRF con puertas fantasma, CW sin aliasing, TDI anular y audio Doppler | `01` (Bloques 3.4, 5.5–5.8) |
| **Interfaz Táctil Vertical Mindray TE7** | Consola compacta horizontal/lateral con controles básicos | Layout vertical Mindray TE7 (telemetría MI/TIS/TIB/TIC/FPS, regla mm, ECG sincronizado, TGC 8 bandas en cajón deslizable, Cine Loop, lupa en calipers, bloqueo 10 s y Smart Tools) | `01` (Bloques 4, 6) y `02` (Bloque 6) |
| **Seguridad biofísica (MI/TI)** | No modelada en vivo | Cálculo en vivo de `MI` y `TIS/TIB/TIC` con restricción automática **`MI <= 0.23` y `TI <= 1.0`** en preset Oftálmico (DVNO) | `01` (Bloques 2.4, 4.3, 7.2) |

---

## 4. Organización Interna de la Base de Conocimiento (`monitor-ecografia-real/docs/`)

Toda la investigación técnica recolectada queda preservada y versionada dentro de `monitor-ecografia-real/docs/` sin alterar ningún módulo vivo de producción:

1. **`00-AUDITORIA-INFRAESTRUCTURA-MONITOR.md`** *(este archivo)*: Diagnóstico del repositorio, inventario modular, brechas técnicas y plan de evolución por fases.
2. **`01-ESPECIFICACION-MINDRAY-TE7-COMPLETA.md`**: Informe técnico enciclopédico de 8 bloques sobre arquitectura de ecógrafos clínicos, hardware interno, sondas Mindray TE7/Crystal/ACE/Max, física matemática acústica y Doppler, interfaz táctil y presets, mecánica de todos los modos, fórmulas clínicas avanzadas + 8 Smart Tools, diccionario de estados (`SimulatorState`), 28 reglas causa-efecto acopladas y 15 casos de prueba de validación clínica.
3. **`02-MOTOR-GPU-CORAZON-3D-SHADERS-TE7.md`**: Documento fundacional de 7 bloques sobre representación matemática 3D híbrida (Malla + SDF/Textura 3D) del corazón deformable y caja torácica, geometría continua de ventanas ecocardiográficas, shaders GLSL en coordenadas polares (raymarching acústico, speckle 3D Lagrangiano, drop-out especular), Modo M/Anatómico/Color M en Ring Buffer, campo vectorial 3D de fluidos + Doppler Color (BART, aliasing, PISA, varianza), especificación visual píxel a píxel del monitor vertical Mindray TE7 y arquitectura multipaso WebGL2 a 60 FPS con pseudocódigo GLSL.

---

## 5. Hoja de Ruta Recomendada (Evolución Segura en 4 Fases)

Siguiendo la regla de evolución segura de `INFRAESTRUCTURA.md` (desarrollar aislado, validar matemáticamente y conectar a `src/main.js` solo con 0 errores de consola):

- **Fase A (Estado y Telemetría TE7):** Incorporar `SimulatorState` + motor de cálculo en vivo de `TOF / PRF / Nyquist / FPS / MI / TI` y restricción oftálmica `MI <= 0.23` dentro de `monitor-ecografia-real/acoustic-physics.mjs`.
- **Fase B (Motor GPU WebGL2 Polar):** Construir `monitor-ecografia-real/gpu/` con los 5 pases de shaders (mapa acústico polar, raymarching + speckle 3D Lagrangiano, Doppler Color + Kasai + varianza, Ring Buffer Modo M/Free Xros M y Scan Conversion Mindray TE7), manteniendo el motor Canvas 2D actual como fallback automático.
- **Fase C (Consola Táctil Vertical Mindray TE7 + Modo M / PW / CW / TDI):** Añadir el modo visual `Consola TE7` seleccionable en el panel de personalización (TGC 8 bandas deslizable, ECG sincronizado, Cine Loop, calipers con lupa y modo Dual/Split).
- **Fase D (Smart Tools y Certificación Clínica):** Implementar `Smart IVC`, `Smart VTI`, `Smart B-line`, `Auto EF` e `iNeedle+` y ejecutar las **15 pruebas clínicas** del Bloque 8 de `01-ESPECIFICACION-MINDRAY-TE7-COMPLETA.md`.

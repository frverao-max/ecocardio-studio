# Mapa de Carpetas · `ecocardio-studio`

Guía rápida para identificar por separado qué pertenece a **Eco Corazón**, qué pertenece a **Eco Corazón Studio 3D (Laboratorio)**, qué piezas son compartidas entre ambos y dónde está cada documento o prueba.

---

## Accesos rápidos en tu PC (doble clic)

En esta misma carpeta raíz tenés dos lanzadores locales (funcionan incluso **sin internet**):

- **`Abrir-Eco-Corazon.cmd`** → inicia un servidor local en `http://127.0.0.1:8080/` y abre **Eco Corazón**.
- **`Abrir-Studio-3D-Laboratorio.cmd`** → inicia el servidor local y abre **Eco Corazón Studio 3D (Laboratorio)** en `http://127.0.0.1:8080/laboratorio-basico/`.

> **Enlaces en vivo (GitHub Pages):**
> - Eco Corazón: https://frverao-max.github.io/ecocardio-studio/
> - Studio 3D Laboratorio: https://frverao-max.github.io/ecocardio-studio/laboratorio-basico/
> - Libro Vivo de Ingeniería: https://frverao-max.github.io/ecocardio-studio/docs/libro-ingenieria/

---

## 1. Eco Corazón (Aplicación Principal)

| Ruta | Qué contiene |
|---|---|
| `index.html`, `styles.css`, `tv.html` | Entrada principal de **Eco Corazón**, estilos y vista TV. |
| `src/` | Motor WebGL2 (`webgl3d.js`), lógica principal (`main.js`), anatomía del brazo derecho, cinemática cardiopulmonar y gizmo del transductor. |
| `lapiz-spen-simulado/` | Capa de dibujo/anotación con S-Pen y lápiz simulado. |
| `notas-captura-spen/` | Captura rápida de notas y pantallas con S-Pen. |

---

## 2. Eco Corazón Studio 3D (Laboratorio Atómico / Fase 1)

| Ruta | Qué contiene |
|---|---|
| `laboratorio-basico/` | Aplicación completa de **Estudio 3D** (`index.html`, `lab-basico.js`, `lab-basico.css`, gestos táctiles `tablet-gestures.mjs`, registro perezoso de superficies `superficies-registry.mjs`). |
| `laboratorio-basico/capturas/` | Capturas de verificación visual del laboratorio 3D. |

---

## 3. Piezas Compartidas (Anatomía, Mano, Transductor, Física y Superficies)

Estas carpetas las usan **ambas aplicaciones** para no duplicar código ni modelos 3D:

| Ruta | Subcarpetas | Qué contiene |
|---|---|---|
| `objetos/` | `anatomia/`, `mano-biomecanica/`, `transductor/` | Piezas 3D desmontables: mano biomecánica FCO/Netter (IK, piel, huesos, músculos, vasos, nervios, uñas, atlas/quiz), transductor SE(3) y anatomía modular. |
| `transductor/` | — | Cinemática, presets y física base del transductor. |
| `superficies-base/` | — | Contrato `BaseSurfaceField` y superficies analíticas/procedurales (`S00–S08`). |
| `superficie-torax/` | — | Campo de superficie torácica real (`thorax-surface-field.mjs`) y sandbox de 10 superficies HD (`surface-sandbox.mjs`). |
| `fisica/` | `debug-visual/` | Fisiología, ciclo cardíaco, validación física Python (`sim_tx_torax_fisica.py`, `validacion_tx_torax.png`) y debug visual 3D. |
| `lib/` | — | Librerías puras compartidas (motor procedural de paciente, suavizado Taubin, utilidades matemáticas). |
| `assets/` | `atlas-nih-v1.3/`, `thorax-angiotac/` | Mallas 3D reales (corazón NIH HRA v1.3, tórax AngioTAC, mano esculpida `fco-hand.bin`). |
| `data/` | — | Tablas y datos fisiológicos/anatómicos en JSON. |

---

## 4. Otros Laboratorios y Módulos Clínicos Aislados

| Ruta | Subcarpetas | Qué contiene |
|---|---|---|
| `monitor-ecografia-real/` | `docs/`, `mecanicas/`, `python-labs/` | Monitor 2D aislado (`monitor-aislado.html`), corte 3D→2D (`corte-lab.html`), motor B-Mode, shader GLSL y mecánicas Mindray TE7. |
| `visor-3d/` | — | Visor 3D anatómico estilo Blender. |
| `anatomy-atlas-v2/` | `assets/`, `audit/`, `builders/`, `data/`, `schemas/` | Atlas anatómico v2 (252 estructuras) y scripts de auditoría. |
| `eco-pulmonar/` | — | Módulo aislado de ecografía pulmonar. |
| `coach-a5c/` | — | Entrenador guiado de ventana apical 5 cámaras (A5C). |
| `mediciones-ett/` | — | Módulo de mediciones ecocardiográficas transtorácicas (ETT). |
| `identificacion/` | — | Laboratorio de identificación de estructuras. |
| `sincronizacion/` | — | Reloj maestro y sincronización 3D / 2D / Modo M / Doppler. |

---

## 5. Documentación, Conocimiento y Pruebas

| Ruta | Subcarpetas | Qué contiene |
|---|---|---|
| `docs/` | `libro-ingenieria/`, `capturas/` | **Libro Vivo de Ingeniería** (`docs/libro-ingenieria/LIBRO-MAESTRO.md` + 11 subcarpetas por estructura), inventario de mecanismos y capturas. |
| `archivo-conocimiento/` | `cuello-plexo-higado/`, `eco-pulmonar/`, `monitor-ultrasonido/` | Notas y arquitectura de dominios clínicos aislados. |
| `specs/` | — | Especificaciones técnicas formales. |
| `tests/` | — | Batería de pruebas automáticas en Node (`.test.mjs`) para validar cada pieza antes de publicar. |
| `README.md`, `AGENTS.md`, `INFRAESTRUCTURA.md`, `AUDIT_REPORT.md`, `CHANGELOG.md` | — | Documentos raíz del repositorio, reglas fijas del proyecto e historial. |

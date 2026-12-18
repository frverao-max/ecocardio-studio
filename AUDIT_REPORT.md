# Auditoría Completa · EcoCardio Studio v1.8.1

**Origen auditado:** `frverao-max/ecocardio-studio` (`ecocardio_studio.html`, `1,868,852` bytes, commit `16b99ec`, 2026-12-16)  
**Fecha de auditoría:** 2026-12-18  
**Objetivo:** Desempaquetar, verificar, clasificar y preservar en infraestructura reutilizable toda la información anatómica, fisiológica, física y clínica usada para construir el simulador antes de eliminarlo.

---

## 1. Inventario exacto de activos extraídos

| Capa | Contenido extraído | Origen real vs. sintético | Ubicación en esta infraestructura |
| :--- | :--- | :--- | :--- |
| **Anatomía 3D** | 18 mallas cardíacas/vasculares (`137,684` vértices, `273,918` triángulos, precisión `0.05 mm`) | **Real** — NIH HuBMAP Human Reference Atlas v1.3 (Visible Human Male · CC BY 4.0) | `assets/atlas-nih-v1.3/hra-cardiac-atlas.glb`, `hra-cardiac-atlas.bin.gz`, `manifest.json` |
| **Ventana hepática** | Lóbulo izquierdo hepático para planos subxifoideos | **Sintético** — elipsoide deformado procedural (`center [-5.8, -7.8, 1.4]`, `radii [5.6, 2.7, 4.0]` cm) | `data/anatomy-catalog.json` (`id: "liver"`) |
| **Propiedades acústicas** | Ecogenicidad, impedancia acústica relativa, colores 3D/2D, orden Z y dirección de despiece para 19 estructuras | **Curado didáctico** — calibrado para contraste Modo B (válvulas `0.90–0.96`, septo `0.62`, miocardio `0.48–0.56`, cavidades anecoicas) | `data/anatomy-catalog.json` |
| **Hitos 3D y 8 ventanas** | 10 hitos anatómicos 3D calibrados al atlas NIH + 8 poses exactas de sonda (`PLAX`, `PSAX Ao/MV/PM`, `A4C`, `A5C`, `Subx 4C/VCI`) + `quickTilts` + guía torácica | **Calibrado geométricamente sobre anatomía NIH real** | `data/landmarks-and-flows.json`, `data/acoustic-windows.json`, `lib/probe-geometry.mjs` |
| **Fisiología del ciclo** | Wiggers (`P_VI`, `P_Ao`, `P_AI`, `P_VD`, `V_VI`, `V_AI`), ECG derivación II, 4 válvulas, 9 hitos de fase dependientes de FC (`40–140 lpm`) | **Modelo analítico fisiológico** (curvas paramétricas de Wiggers) | `data/cardiac-cycle-phases.json`, `specs/01-cardiac-physiology-wiggers.md`, `lib/cardiac-cycle.mjs` |
| **Biomecánica 3D** | Deformación no rígida de vértices: contracción radial VI/VD, torsión helicoidal, descenso anular (MAPSE/TAPSE), apertura valvular, pulsatilidad aórtica | **Modelo cinemático acoplado a Wiggers** | `specs/02-biomechanics-deformation.md` |
| **Física pulso-eco** | Corte plano-malla exacto, trazado de rayos (`c = 1540 m/s`), reflexión especular (`cos^2.2 θ`), atenuación (`e^-0.028d`), PRF/FPS/THI, TGC 3 zonas, rango dinámico | **Física acústica 2D simplificada** (sin sombra acústica ni reverberación) | `data/ultrasound-defaults.json`, `specs/03-ultrasound-physics-slicing.md`, `lib/hemodynamics.mjs` |
| **Doppler y hemodinámica** | Color BART + mosaico, PW con aliasing de Nyquist, CW de línea completa, error por ángulo `cos θ`, Bernoulli (`4v²`), `D_TSVI → CSA → VTI → VS → GC`, Distancia Minuto, PLR y promedio FA | **Fórmulas clínicas estándar** sobre un campo de flujo sintético de 4 regiones gaussianas | `data/clinical-scenarios.json`, `specs/04-doppler-and-hemodynamics.md`, `lib/hemodynamics.mjs` |
| **Guías y presets clínicos** | Fichas docentes de las 8 ventanas (qué ver, qué medir, modo, fase exacta, valores normales), 4 escenarios clínicos, 4 presets de flujo de trabajo y 3 presets de Modo M | **Contenido clínico docente (UCI / POCUS)** | `data/clinical-protocols.json`, `data/clinical-scenarios.json` |

---

## 2. Evaluación crítica: qué es excelente vs. qué tiene limitaciones

### A. Activos de altísimo valor (reutilizar directamente)
1. **Atlas 3D NIH v1.3 decodificado y validado:** 18 estructuras anatómicas reales en centímetros con correspondencia espacial exacta entre sí (aorta descendente posterior a AI, seno coronario en surco AV, venas suprahepáticas en VCI, músculos papilares reales, 4 válvulas separadas). Exportado ahora tanto en `.glb` estándar (`6.30 MB`) como en `.bin.gz` ultracompacto (`1.21 MB`).
2. **Calibración de las 8 ventanas acústicas sobre el atlas NIH:** las poses ortonormales (`origin`, `beamDir`, `markDir`, `planeNormal`) y los 10 hitos (`lvApex`, `mitral`, `aorticValve`, `tricuspid`, `papillary`, `ivcJunction`, etc.) ahorran decenas de horas de alineación 3D.
3. **Motor de Wiggers + ECG II + 4 válvulas:** dependiente de FC (`40–140 lpm`) con acortamiento fisiológico de la diástasis, incisura dícrota aórtica, asincronía pulmonar leve y temporización exacta para enseñar *en qué milisegundo medir cada parámetro*.
4. **Fórmulas hemodinámicas y didáctica POCUS:** `CSA = π(D/2)²`, `VS = CSA × VTI`, `GC = VS × FC / 1000`, Distancia Minuto, regla `θ < 20°`, PLR (`> 12%` respondedor, `10–12%` zona gris), comparación PW (aliasing) vs. CW (`ΔP = 4v²`) y promediado de 3–5 latidos en FA.

### B. Simplificaciones y brechas detectadas (oportunidades para un simulador Mindray de nivel superior)
1. **Patologías desacopladas de la geometría 3D:** los 4 escenarios (`normal`, `low_output`, `aortic_stenosis`, `afib`) escalan las velocidades Doppler, pero **no modifican la malla 3D** (en `low_output` el VI no se ve hiperdinámico/colapsado ni la VCI colapsa; en `aortic_stenosis` los velos aórticos siguen abriendo normal y no hay hipertrofia concéntrica ni calcificación).
2. **VCI estática sin ciclo respiratorio:** `ivc` y `liver` no tienen deformación respiratoria, por lo que en Modo M subxifoideo la VCI no muestra colapso inspiratorio real acoplado a ventilación espontánea vs. mecánica.
3. **Sin artefactos acústicos reales:** el trazado pulso-eco modela reflexión especular y atenuación, pero no incluye sombra acústica (costillas / calcio valvular), reverberación (líneas A / pericardio), espejo ni atenuación pulmonar.
4. **Campo de flujo sintético por gaussianas:** útil para docencia de PW/CW/BART en TSVI, aorta y mitral, pero no modela insuficiencias valvulares (IM, IAo, IT para PSAP) ni flujos venosos pulmonares/hepáticos.
5. **Ergonomía de consola genérica ("estilo SonoSite"):** no replica la arquitectura de pantalla, flujo de botones, Trackball/Touchscreen ni presets específicos de una consola **Mindray** (ej. TE7 / M9 / TEX).
6. **Ventanas no incluidas aún:** faltan `A2C` (Apical 2 cámaras para Simpson biplano), `A3C` (Apical 3 cámaras), `Supraesternal` (arco aórtico) y planos pulmonares/vasculares si se busca POCUS integral.

---

## 3. Verificación de integridad realizada
- Decodificación del binario `hra-cardiac-atlas.bin.gz`: **`4,113,456 / 4,113,456` bytes** consumidos exactamente, `0` índices fuera de rango.
- Exportación y verificación de `hra-cardiac-atlas.glb` (glTF 2.0) con 18 nodos/mallas y checksums SHA-256 en `manifest.json`.
- Validación de los 7 JSON en `data/` y pruebas unitarias ejecutables de los 4 módulos ESM en `lib/`.

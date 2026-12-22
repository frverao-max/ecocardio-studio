# Changelog · ecocardio-studio

Registro de cierres de fase verificados (ver `docs/HOJA-DE-RUTA.md`, `docs/MECANISMOS.md` y `docs/PENDIENTES.md`).

---

## M-PRO · 2026-12-21 — Mejora profunda de la mano (anatomía, IK, agarre y físicas)

- **`M-PRO-1` (`3cbeca5`):** 8 huesos carpianos en 2 filas (`CARPAL_BONES_LOCAL`), apófisis estiloides radial/cubital, olécranon, comisuras interdigitales, tendones extensores dorsales, uñas diferenciadas (`hand_organic_nails`) y perfil antropométrico `"mujer"` verificado en PubMed (Mall et al. 2001, `PMID 11230943`: húmero `30.7`, cúbito `23.8`, radio `22.0 cm`).
- **`M-PRO-2` (`2cd763b`):** `brazo-ik.mjs` — IK analítica de 2 eslabones con longitudes exactas de húmero, cúbito y radio en modo acoplado (3 perfiles × 3 agarres) y reparto radiocarpiano (60%) / mediocarpiano (40%).
- **`M-PRO-3` (`ff325d4`):** `agarre-transductor-ik.mjs` — envolvente SDF de las 3 sondas (`error medio < 0.08 cm`), reorientación anatómica real de muñeca para abrazar la carcasa, IK por dedo sin penetración en cabezal ni piel y anclaje cutáneo real del meñique en agarre lápiz + discos de contacto yema↔sonda.
- **`M-PRO-4` (`45d2985`):** `fisica-agarre.mjs` — fuerza axial, fricción seca vs gel (`μ`), fuerza requerida y por dedo, apoyo estabilizador cutáneo, torque en muñeca y riesgo de deslizamiento en vivo en `laboratorio-basico/` (`?v=20261221mpro`), junto al selector de perfil óseo (`Promedio`/`Hombre`/`Mujer`).
- **`M-PRO-5` (`95d6c53`):** malla 3D esculpida de **FCO LAB 1.15** (`assets/fco-hand.bin`, 29.489 vértices / 58.880 triángulos, CC BY 4.0) articulada sin Three.js en `fco-hand-skin.mjs` con las mecánicas de pivotes/pesos de FCO LAB y la cinemática e IK `M-PRO-1..4`, integrada en `laboratorio-basico/` (`?v=20261221fco`).
- **`M-PRO-6` (`db0bd1e`):** coherencia anatómica completa brazo–codo–antebrazo–muñeca–mano FCO (`brazo-ik.mjs`, `cinematica-mano.mjs`, `fco-hand-skin.mjs`, `mano-mesh-builder.mjs`, `?v=20261221fco3`): ángulo antebrazo-muñeca `118.9° → 14.4°`, codo y hombro siempre sobre la piel, puño soldado sin escalón al antebrazo, esqueleto híbrido 100% contenido dentro de la malla FCO, `0` penetraciones contra carcasa y piel, y anillos cutáneos reales.
- **`M-PRO-7` (`cabe195`):** separación en 2 unidades (**Mano pieza a pieza** sin `200%` + **Antebrazo radio-cúbito** sin brazo superior en el laboratorio), morfometría radiocarpiana verificada (`PMID 41508619`: inclinación radial `22.8°`, tilt volar `13.5°`, altura radial `10.7 mm`, varianza cubital `-0.2 mm`; DRUJ `PMID 3794232` / `17923306`), epífisis radial distal real acoplada directamente a escafoides y semilunar, TFCC, eje de prono-supinación y **4 capas anatómicas aislables** (`?v=20261221mpro7`).
- **`M-PRO-8` (`f9e0720`):** reparación estructural anatómica de **Mano pieza a pieza** (`?v=20261221mpro8`): alineación de las 5 bases metacarpianas sobre sus huesos carpianos (`D1↔Trapecio`, `D2↔Trapezoide`, `D3↔Grande` en `X=0`, `D4/D5↔Ganchoso`), epífisis distal radial sólida y continua sin horquilla Y (`appendFlaredDistalRadius`), 8 carpianos arqueados en `fcoSkel`, tendones extensores dorsales pegados al esqueleto activo y centrado suave del puño FCO (`+1.76 cm → 0.003 cm`) para envolver radio y cúbito dentro de la piel del antebrazo (`179/179` + `10/10`, `0` errores).
- **`M-PRO-9` (`65250fd`):** módulo puro `objetos/mano-biomecanica/piezas-anatomicas-netter.mjs` con **20 piezas anatómicas del Netter 5a ed.** (Lám. 427, 440–446, 448, 452, 456–457): relieves óseos (Lister, coronoides, hamulus, tubérculos, 2 sesamoideos del pulgar), membrana interósea y cuerda oblicua articuladas en pronosupinación, retináculos flexor (techo del túnel carpiano) y extensor dorsal, ligamentos del carpo/DRUJ/dedos (transverso profundo, placas palmares, colaterales), tendones flexores FDS/FDP/FPL cruzando el túnel carpiano, poleas anulares A1/A2/A4, tendones extensores ED/EPL/EPB y capuchón dorsal; apófisis estiloides radial fundida sin costura en el *loft*; UI con **5 capas aislables** y botón **`Anatomía Netter`** (`?v=20261221mpro9`, `184/184` + `10/10`, `0` errores).
- **`M-PRO-10` (`2ad41bb`):** rediseño completo de **`laboratorio-basico/`** como Estudio Anatómico 3D sobrio (`?v=20261221mpro10`): adiós estética neón IA, **9 paletas completas** (por defecto *Lámina Netter*) + **14 selectores libres por estructura** y transparencia de piel guardados en `localStorage`, **zoom logarítmico `1,5–120 cm`** con *near plane* adaptativo y DPR hasta `2×` en GPU real (*pinch-to-zoom* táctil, doble clic enfocar pieza, botones `+/−/F`), menús en **acordeones desplegables** ocultables (`H`), **atajos lógicos de teclado** (`S/R/T/K/C/G/P/N/Q/E/W/U/A/1–5/0`), y **`Lectura Clínica / Medidas`** (ex *Debug Físico en Vivo*) en barra desplegable discreta (`188/188` + `10/10`, `0` errores).
- **`M-PRO-11` (`ae85eb3`):** **Libro Vivo de Ingeniería** (`docs/libro-ingenieria/`, publicado online en GitHub Pages) dejando intacto el primer libro recuerdo en `eco-corazon/Libro-Tecnico-EcoCorazon/`. Incluye directorio de aplicaciones en vivo, **10 subcarpetas independientes por estructura** (`como-se-crea.md` con fórmulas exactas, código, traductor visual, fuentes y aprendizajes, cargados en vivo en `index.html`), **`herramientas/auto-calibrador.mjs`** (optimización inversa en lazo cerrado para CMC, estabilidad de agarre y contacto transductor sin alterar constantes PubMed), y 2 reglas fijas nuevas en `AGENTS.md` (`192/192` + `10/10`, `0` errores).
- **`TAB-01` + `TAB-02` (`c8e230b`):** **Optimización de interacción en Tablet** (`?v=20261221tab01`, sin tocar `src/main.js`): motor puro `lib/tablet-layout-rules.mjs` + pruebas (`tests/tab-01-layout-tablet.test.mjs`, `4/4`), cascada CSS reordenada en `styles.css`, topbar vertical limpia en 2 filas (`Eco Corazón` → `L1–L3` → acciones + 4 columnas en `.lab-bar`), cero colisiones en `1138×640` y `800×1120` (rail, teclado táctil inferior/pulgar izq./pulgar der., consola `✎ S-Pen` arriba-derecha con altura dinámica y backdrop de drawer), objetivos `@media (pointer: coarse)` de `40–44 px`, enlaces entre módulos con `target="_blank" rel="noopener noreferrer"`, `100dvh` global y favicon SVG sin `404` en `laboratorio-basico/`.
- **`TAB-03` (`813d059`):** **`Lab F1` (`laboratorio-basico/`) 100% táctil y S-Pen** (`?v=20261221tab03`, sin tocar `src/main.js`): motor puro `laboratorio-basico/tablet-gestures.mjs` + pruebas (`tests/tab-03-lab-gestos.test.mjs`, `4/4`), pellizco + paneo simultáneo de 2 dedos con guardia anti-salto, doble toque táctil para enfocar pieza, dock flotante plegable **`Q W E R T H Y`** (`⌨ Táctil`) con *scrubbing* directo + micro-pasos (`− / + / +90° / ↺0`) sincronizado con sliders y botones **`✋ Pan` / `↻ Orbit`** en `.zoom-bar` (`0` colisiones y `0` errores en `1138×640` y `800×1120`).
- **`TAB-04` (`679ea64`):** **Cobertura global de botón `↺ Reset` a 1 toque** (`?v=20261221tab04`, sin tocar `src/main.js`): `#btn-reset-all` promovido directo a `.topbar-actions` en la App Principal, Reset completo en `Lab F1` (restaura `Orbit`, 5 capas de mano y superficie) y botón **`↺ Reset`** (`#btn-reset-lab`) + `target="_blank"` añadidos y verificados en vivo en `corte-lab`, `fisica`, `identificacion`, `sincronizacion`, `eco-pulmonar` y `coach-a5c` (`tests/tab-04-reset-global.test.mjs`, `3/3`).
- **`TAB-05` (`9348cfc`):** **Movimientos SE(3) S-Pen/tablet corregidos y Gizmo Blender universal en todos los visores 3D** (`?v=20261221tab05`, sin tocar `src/main.js`): en `laboratorio-basico/`, `Q Slide` pasa a proyección 3D 1:1 alineada a cámara con inversión exacta `surfaceDeltaToSlideSliders` (corrige eje vertical invertido en marco `local` y sigue la punta del lápiz a cualquier rotación/cámara), `W Rotate` usa dial circular continuo `360°`, `E Tilt`/`R Rock`/`T Compress` proyectan sobre ejes reales SE(3) y `directInteract: true` elimina el retardo rígido durante `pointermove`; además se monta el **Gizmo Blender `MUNDO · ±X / ±Y / ±Z`** en `Lab F1` y vía `visor-3d/blender-gizmo-widget.js` (con `✋ Pan`, `↻ Orbit`, `+`, `−`, `⌖` y gestos 2 dedos) en `Visor 3D`, `Corte 3D → 2D` e `Identificación` (`tests/tab-03-lab-gestos.test.mjs`, `5/5`, `0` colisiones y `0` errores JS en los 4 visores).
- **`TAB-06`:** **App principal · Brazo Izquierdo en Corazón, `Tilt ±75°` y penetración `Depth` hasta `28–30 cm`** (`?v=20261221tab06`, con autorización explícita en `src/main.js`): (1) `4. Tórax & Corazón` inicia con **Brazo Izquierdo** (`left`) + botón rápido 1 toque `Brazo: Izq/Der` en HUD + fix del clamp invertido en anclaje IK del meñique izquierdo (`transductor/operator-hand-model.mjs`); (2) rango de **`Tilt`** ampliado de `±45°` a **`±75°`**; (3) eliminado el tope artificial de `14.0 cm` en `src/webgl3d.js` (ahora hasta `30 cm`) y añadido deslizador **`Depth` (`4–28 cm`)** + profundidades base `A4C 22 cm / A5C 23 cm / Subx 25 cm` para alcanzar claramente la aorta ascendente y el callado aórtico (`tests/tab-06-mano-tilt-depth.test.mjs`, `3/3`, captura `TAB-06-corazon-izq-tilt-depth.png`, `0` errores).

---

## F9 · 2026-12-21 — Sincronización total · Plan F1–F9 completo (**PUERTA VERDE**)

- **`F9-01` (`F9-S01`):** `sincronizacion/reloj-maestro.mjs` (`MasterPhysiologyClock`) + `tests/f9-01-reloj-unico.test.mjs` (`1/1`) — instante único `tSec` y congelación/salto de fase sincronizados en `view3D`, `view2DBMode`, `viewMMode` y `viewDoppler`.
- **`F9-02` (`F9-S02`):** `sincronizacion/escenarios-clinicos.mjs` + `tests/f9-02-escenarios.test.mjs` (`2/2`) — `normal`, `low_output`, `aortic_stenosis` y `afib` modifican simultáneamente 3D, 2D, Modo M y Doppler.
- **Laboratorio aislado:** `sincronizacion/index.html` (`?v=20261221f9`) con 4 paneles sincronizados en vivo y enlace `← Volver a Eco Corazón`.
- **Cierre global:** `153/153 + 10/10`, auditorías `anatomy-atlas-v2/` `PASS` (`252` estructuras, `0` brechas), `0` errores de consola en todos los laboratorios.

---

## F8 · 2026-12-21 — Identificar estructuras y módulos huérfanos (**PUERTA VERDE**)

- **`F8-01` (`F8-I02`):** `identificacion/modo-identificacion.mjs` + `identificacion/index.html` (`?v=20261221f8`) + `tests/f8-01-identificacion.test.mjs` (`2/2`): correspondencia 1:1 entre cada estructura visible en 2D (`PLAX`, `PSAX`, `A4C`, `Subx 4C`, `VCI`) y su malla 3D, más Quiz `"¿Qué es esto?"`.
- **`F8-02` (`F8-I03`):** páginas aisladas con enlace `← Volver a Eco Corazón` para los 3 módulos huérfanos (`eco-pulmonar/index.html`, `mediciones-ett/index.html`, `coach-a5c/index.html`) + `tests/f8-02-huerfanos.test.mjs` (`3/3`).

---

## F7 · 2026-12-21 — Mecánicas fisiológicas (**PUERTA VERDE**)

- **`F7-01`:** `tests/f7-01-fisiologia-base.test.mjs` (`2/2`) — ciclo cardíaco a 60/90/120 lpm + orden valvular + hemodinamia calculada a mano (CSA, VS, GC, Bernoulli, PLR, Nyquist).
- **`F7-02` (`F7-P05`):** `fisica/respiracion-motor.mjs` + `tests/f7-02-respiracion.test.mjs` (`3/3`) — periodicidad exacta, descenso diafragmático, seguimiento hepático, colapsabilidad de VCI en espontánea vs distensibilidad en PPV.
- **`F7-03` (`F7-P06`):** `fisica/flujos-vasculares.mjs` + `tests/f7-03-flujos.test.mjs` (`2/2`) — pico arterial alineado a sístole y retorno venoso fásico invertido entre espontánea y PPV.
- **`F7-04` (`F7-P04`):** `tests/f7-04-pulmon.test.mjs` (`1/1`) sobre `eco-pulmonar/lung-physics-engine.mjs`.
- **Laboratorio aislado:** `fisica/index.html` (`?v=20261221f7`) con enlace `← Volver a Eco Corazón`.

---

## F6 · 2026-12-21 — Funciones del ecógrafo (**PUERTA VERDE**)

- **`F6-01`:** `docs/F6-FUNCIONES.md` inventaría las 14 funciones de consola (`gain`, `TGC 8 + iTouch`, `depth`, `focus`, `DR`, `freq`, `freeze/cine + ECG`, `Modo M`, `Doppler Color`, `PW`, `CW`, `ETT`, `presets TE7`, `MI/TI`).
- **`F6-02`:** `monitor-ecografia-real/consola-funciones.mjs` + `tests/f6-funciones-ecografo.test.mjs` (`12/12`) verificando el sentido físico de cada control sin modificar los motores existentes.
- Verificación: `137/137 + 10/10`, `0` errores de consola en `monitor-aislado.html`.

---

## F5 · 2026-12-21 — Monitor ecográfico 2D en vivo (**PUERTA VERDE**)

- **`F5-01`:** `tests/f5-01-monitor-regresion.test.mjs` (`4/4`) — determinismo SHA-256, atenuación diferencial, Fresnel, PSF focal y clasificación de materiales sin alterar `bmode-engine.mjs` ni `acoustic-physics.mjs`.
- **`F5-02` / `F5-B03`:** `monitor-ecografia-real/corte-3d-a-2d.mjs` + `corte-lab.html` (`?v=20261221f5`) + `tests/f5-02-corte-anatomia.test.mjs` (`3/3`) sobre las mallas reales NIH + AngioTAC y ventanas PLAX, PSAX, A4C, Subcostal 4C y Subcostal VCI con *notch* según convención (`cardio`/`radio`).
- Verificación: `125/125 + 10/10`, `0` errores de consola en `monitor-aislado.html` y `corte-lab.html`.

---

## F4 · 2026-12-21 — Visor 3D de aprendizaje estilo Blender (**PUERTA VERDE**)

- **`F4-V01`:** `visor-3d/camara-blender.mjs` — órbita 360°, paneo 4 direcciones, zoom con límites (`[8, 95] cm`), vistas fijas (`frontal`, `lateral`, `superior`, `eje_sonda`), recuperación exacta de vista inicial y adaptadores mouse/teclado/táctil.
- **`F4-V02`:** `visor-3d/aislar-estructuras.mjs` — aislar estructura/grupo, ocultar, mostrar, transparentar y restaurar estado inicial.
- **Laboratorio aislado:** `visor-3d/index.html` (`?v=20261221f4`) cargando mallas reales NIH + AngioTAC sobre `Viewport3D` sin modificar `src/main.js`. Enlace `← Volver a Eco Corazón`.
- Verificación: `tests/f4-visor-3d.test.mjs` (`5/5`), total `118/118 + 10/10`, `0` errores de consola.

---

## F3 · 2026-12-21 — Anatomía exacta (**PUERTA VERDE**)

- **`F3-01`:** `docs/F3-COORDENADAS.md` inventaría las 5 fuentes anatómicas (NIH HRA v1.3, AngioTAC `atlas-svm`, `anatomy-atlas-v2/`, `src/mesh-builders.js`, `src/right-arm-anatomy.js`) y formaliza el **Sistema de Coordenadas Común Eco Corazón (SCC-EC)** en `cm` (`+X` izquierda paciente, `+Y` superior, `+Z` anterior).
- **`F3-A03`:** `objetos/anatomia/coordenadas-comunes.mjs` + `SPEC-ANATOMIA-COMUN.md` + `tests/f3-anatomia-exacta.test.mjs` (`4/4`): transformaciones brazo↔tronco (soportando matriz 4×4 column-major) y AngioTAC, integridad SHA-256 de binarios reales, presencia y ordenamiento anatómico cardinal (`lv/rv/la/ra/aorta/desc_aorta/ivc/sternum/ribs/liver/pleura/diaphragm`) y separación brazo↔corazón.
- Verificación: `113/113 + 10/10`, auditorías `anatomy-atlas-v2/` `PASS` (`252` estructuras, `0` brechas), `0` errores de consola en `anatomy-atlas-v2/`.

---

## F2 · 2026-12-21 — Modelar objetos (**PUERTA VERDE**)

Modelos visuales mejorados para las 3 sondas y la mano/brazo sin alterar la cinemática de la Fase 1 (`?v=20261221f`).

- **`F2-01` (`b9ae6c6`):** línea base de mallas, FPS y 6 capturas ANTES en `docs/F2-BASELINE.md`.
- **`F2-02` (`053cfa7`):** carcasa ergonómica, lente biselado, cresta táctil del *notch* en `+X`, `centerLine` al ras y protector de cable (*strain relief*) en `transductor/transductor-model.mjs` + `tests/f2-02-sondas-visual.test.mjs` (`4/4`).
- **`F2-03/F2-04` (`fcd3390`):** bloque carpiano, esfera de hombro (`joint_shoulder`), puente de muñeca, contorno orgánico suave con nudillos, antebrazo braquiorradial y paletas de materiales para temas Oscuro Atlas y Claro Papel en `mano-mesh-builder.mjs` + `tests/f2-03-mano-visual.test.mjs` (`4/4`).
- **`F2-05` (cierre):** optimización de teselación y rotación directa de normales cacheadas en `transformLocalToWorldMesh` (todas las mallas quedaron **más ligeras que la base**: sondas `−1.4 %` a `−4.4 %`, mano `skeleton −26.3 %`, `hybrid −18.8 %`, `organic −6.6 %`). Benchmark: SwiftShader PC `+87.8 %` (`1.54 FPS`), Tablet `+8.0 %` (`2.03 FPS`); GPU real (`Intel Iris Xe`): `60.36 FPS` PC / `60.33 FPS` Tablet. Pruebas: `109/109` + `10/10` + auditorías atlas `PASS`, `0` errores de consola.

---

## F1 · 2026-12-21 — Simular objetos y movimientos (**PUERTA VERDE**)

Base técnica cerrada en `3e74358` con **101/101 pruebas** (`tests/*.test.mjs`), **10/10** (`laboratorio-basico/test-mecanicas.mjs`), auditorías de `anatomy-atlas-v2/` en `PASS` (`252` estructuras, `0` brechas > 0.5 mm, `0` errores) y **0 errores de consola** en las 4 páginas (`index.html`, `laboratorio-basico/`, `anatomy-atlas-v2/`, `monitor-aislado.html`).

### Qué se construyó y verificó

- **Superficies (`S00`–`S07`):**
  - `plano-nivel0.mjs` (`F1-S00`), `plano-inclinado.mjs` 0°–45° (`F1-S01`), `ondulada.mjs` migrada (`F1-S02`), `cilindro.mjs` R=5.4 cm (`F1-S03`), `cupula.mjs` R=11.2 cm (`F1-S04`), `deformable.mjs` soporte compacto R=3.0 cm (`F1-S05`), `costillas.mjs` con anchos Kim 2014 PMID `24951216` (`F1-S06`), y adaptador `torax-real.mjs` con respiración (`F1-S07`).
- **Transductor SE(3) (`T00`–`T07`):**
  - Cinemática pura y contacto de huella 9 puntos (`cinematica-se3.mjs`), corrección de signo en `±180°` en `applyClinicalRotateSnap` (`F1-T01`), pruebas sobre las 8 superficies (`F1-T03`), catálogo de 3 sondas lineal/phased/convexa con fichas de fabricante (`F1-T04`), plano de corte y FOV (`plano-corte.mjs`, `F1-T05`), marcador notch y convención cardiológica/radiológica verificada con Anstey 2026 y Goyal 2021 (`notch.mjs`, `F1-T06`), y suavizado exponencial independiente de FPS con SLERP en SO(3) (`suavizado.mjs`, `F1-T07`).
- **Mano y extremidad superior (`M00`–`M09`):**
  - Auditoría bibliográfica `objetos/mano-biomecanica/FUENTES.md` con 22 PMIDs verificados en PubMed (`F1-M-FUENTES`, `7c22432`).
  - Correcciones aprobadas por la autora (`F1-M-CORRECCIONES`, `9d8cda6`): acople `IFD = 0.76 · IFP` (Hahn 1995), zonas de muñeca Keir 2007 (25/30 mmHg), RULA Pasos 3–4 (McAtamney 1993), hombro 150°/60° (Gill 2020), MCF ext. `-22°` (B K 2024), perfil de operador configurable (`promedio`/`hombre` Quddusi 2026).
  - Pruebas por articulación + recorte ROM proximal/muñeca + rigidez exacta del radio (`F1-M01..M05`, `66987bf`).
  - Codo y hombro + controles en laboratorio (`F1-M06`, `98440b6`).
  - Agarres palmar/lápiz/pinza, elevación rígida anti-penetración sobre 4 superficies, falanges rígidas e indicador `limitReached`/`clampedJoints` (`F1-M07/M08`, `2508707`).
  - Semáforo WRMSD exacto en umbrales Keir 2007, Coffin 2012 y RULA 3–4 (`F1-M09`, `1e0edd0`).
- **Integración Fase 1 (`F1-I`, `3e74358`):**
  - Barrido de **1.296 combinaciones** (`8 superficies × 3 sondas × 3 agarres × 6 movimientos` en `−tope, 0, +tope`): `0` penetraciones de mano, `0` articulaciones fuera de rango, `0` bases no ortonormales, `0` contactos inválidos.
- **Laboratorio y navegación:**
  - Enlace bidireccional `Eco Corazón ↔ Laboratorio F1` (`5b36a81`), sin modificar `src/main.js`.
  - Capturas de cierre: `F1-CIERRE-app-principal.png`, `F1-CIERRE-laboratorio.png`, `F1-CIERRE-atlas-v2.png`, `F1-CIERRE-monitor-aislado.png`.
- **Pendientes documentados:**
  - `docs/PENDIENTES.md`: `51` ítems (`12` transductor, `7` superficies, `32` mano) + `3` decisiones abiertas de la autora.

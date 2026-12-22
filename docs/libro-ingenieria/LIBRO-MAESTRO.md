# Libro Vivo de Ingeniería · EcoCorazón Studio & FCO LAB

> **Manual vivo, actualizable y modular** que documenta **cómo se construye cada estructura**, sus **fórmulas matemáticas exactas**, su **código**, cómo el **traductor visual** (WebGL2/GLSL o Canvas 2D) la convierte en imagen, sus **fuentes científicas verificadas**, los **errores corregidos** y el **Auto-Calibrador en lazo cerrado**.
>
> *(Nota: el primer libro histórico de referencia permanece intacto en `eco-corazon/Libro-Tecnico-EcoCorazon/` para el recuerdo).*

---

## Directorio de Aplicaciones en Vivo

| Aplicación | Enlace directo en vivo (GitHub Pages) |
|---|---|
| **App principal · Eco Corazón** | https://frverao-max.github.io/ecocardio-studio/ |
| **Estudio 3D (Transductor + Mano pieza a pieza + Integración)** | https://frverao-max.github.io/ecocardio-studio/laboratorio-basico/ |
| **Libro Vivo de Ingeniería (esta guía + Auto-Calibrador)** | https://frverao-max.github.io/ecocardio-studio/docs/libro-ingenieria/ |
| **Visor 3D Anatómico (estilo Blender)** | https://frverao-max.github.io/ecocardio-studio/visor-3d/ |
| **Monitor 2D aislado** | https://frverao-max.github.io/ecocardio-studio/monitor-aislado.html |
| **Corte 3D → 2D sobre anatomía real** | https://frverao-max.github.io/ecocardio-studio/monitor-ecografia-real/corte-lab.html |
| **Fisiología (ciclo, respiración y flujos)** | https://frverao-max.github.io/ecocardio-studio/fisica/ |
| **Sincronización total (3D/2D/M/Doppler)** | https://frverao-max.github.io/ecocardio-studio/sincronizacion/ |

---

## Las 11 Subcarpetas por Estructura (reutilizables y actualizables)

| # | Subcarpeta / Estructura | Qué explica y permite reutilizar |
|---|---|---|
| **01** | [01 · Antebrazo (Radio y Cúbito)](./estructuras/01-antebrazo-radio-cubito/como-se-crea.md) | DRUJ (cúbito fijo + radio móvil), inclinación `22.8°` / *tilt* volar `13.5°`, *loft* sólido distal sin costura y membrana interósea. |
| **02** | [02 · Muñeca y Carpo](./estructuras/02-muneca-y-carpo/como-se-crea.md) | 8 carpianos en 2 filas, alineación `D3↔Grande` en `X=0`, túnel carpiano, retináculos flexor/extensor, TFCC y ligamentos. |
| **03** | [03 · Mano, Dedos y Pulgar](./estructuras/03-mano-dedos-y-pulgar/como-se-crea.md) | Pulgar D1 en silla de montar (oposición + rotaciones locales), dedos D2–D5, acople SORL `0.76·PIP`, poleas A1/A2/A4, placas palmares, colaterales y capuchón. |
| **04** | [04 · Piel 3D y Skinning FCO](./estructuras/04-piel-y-skinning-fco/como-se-crea.md) | Malla `fco-hand.bin` (CC BY 4.0, FCO LAB 1.15), rotación de Rodrigues, quiralidad, centrado suave de puño (`+17.6 → 0.03 mm`) y despeje SDF. |
| **05** | [05 · Transductor SE(3)](./estructuras/05-transductor-se3/como-se-crea.md) | Cuerpo rígido SE(3), 6 maniobras, signo `±180°`, contacto 9 pts + gel `≤3.5 mm`, FOV, *notch* y suavizado exponencial + SLERP. |
| **06** | [06 · Superficies S00–S07](./estructuras/06-superficies-s0-s7/como-se-crea.md) | Contrato `BaseSurfaceField` y ecuaciones exactas de plano, inclinado, ondulada, cilindro, cúpula, deformable, costillas y tórax real. |
| **07** | [07 · Agarre IK y Ergonomía](./estructuras/07-agarre-ik-y-ergonomia/como-se-crea.md) | SDF de carcasa, IK brazo/dedos, fricción/torque (`F=μN`, `τ=r×F`), Keir 2007 (`25/30 mmHg`), Coffin 2012 y RULA Pasos 3–4. |
| **08** | [08 · Motor 3D WebGL2 y UI](./estructuras/08-motor-3d-webgl2-y-ui/como-se-crea.md) | Pipeline CPU→WebGL2→GLSL, *near/far* adaptativo, DPR `2×`, zoom log `1.5–120 cm`, *picking*, 9 paletas + 14 colores y atajos de teclado. |
| **09** | [09 · Anatomía Tórax y Corazón](./estructuras/09-anatomia-torax-y-corazon/como-se-crea.md) | Mallas NIH HRA v1.3 (CC BY 4.0), AngioTAC, `anatomy-atlas-v2/` (252 estructuras), SCC-EC y Visor 3D estilo Blender. |
| **10** | [10 · Ecografía 2D y Fisiología](./estructuras/10-ecografia-2d-y-fisiologia/como-se-crea.md) | B-Mode, acústica, corte 3D→2D, consola de 14 funciones, ciclo Wiggers, Bernoulli `4v²`, respiración/PPV, pulmón y Reloj Maestro. |
| **11** | [11 · Optimización Inversa y Taller Local S-Pen (0 Tokens)](./estructuras/11-optimizacion-inversa-y-taller-lapiz/como-se-crea.md) | Extensiones 3D/médicas, Optimización Inversa (*Human-in-the-Loop*), taller local PC con Samsung S-Pen/lápiz simulado y **Prompt Maestro FreeLM API**. |

---

## Herramienta Ejecutora de Auto-Calibración por Simulaciones

- **Archivo puro:** [`herramientas/auto-calibrador.mjs`](./herramientas/auto-calibrador.mjs) (corre en Node y en el navegador).
- **3 calibradores reales:**
  1. `calibrateCarpalCmcAlignment` — ajusta `cmcOffset` respecto a `CARPAL_BONES_LOCAL` sin alterar longitudes óseas.
  2. `calibrateGripStability` — barre agarre × compresión minimizando falta de contacto, *slip*, torque y carga RULA.
  3. `calibrateTransducerContactWindow` — barre `rockDeg × compressPct` sobre cualquier superficie (`S0–S6`).
- **Principio científico:** nunca modifica constantes verificadas en PubMed; únicamente entrega propuestas auditables (`antes → óptimo` + código sugerido).

---

## Historia y Registro Vivo de Actualizaciones

| Fecha | Hito | Resumen de aprendizaje / cambio | Commit |
|---|---|---|---|
| 2026-12-20 | `F1` | Base física/cinemática de transductor (`T00–T07`), 8 superficies (`S00–S07`) y signo `±180°` | `3e74358` |
| 2026-12-21 | `F1–F9` | Auditoría PubMed mano (`FUENTES.md`), cierre F1–F9 completo (`153/153 + 10/10`) | `817de11` |
| 2026-12-21 | `M-PRO-1..4` | 8 carpianos, perfil mujer (Mall 2001), IK brazo/dedos SDF y físicas de agarre | `45d2985` |
| 2026-12-21 | `M-PRO-5..6` | Malla esculpida `fco-hand.bin` (FCO LAB 1.15), coherencia brazo-muñeca y 0 penetraciones | `db0bd1e` |
| 2026-12-21 | `M-PRO-7` | Mano pieza a pieza (sin `200%`), sin brazo, morfometría `22.8°/13.5°` (`PMID 41508619`) | `cabe195` |
| 2026-12-21 | `M-PRO-8` | Alineación carpo↔5 CMC, epífisis radial sólida 5×12 y puño FCO centrado (`0.03 mm`) | `f9e0720` |
| 2026-12-21 | `M-PRO-9` | Atlas Netter 5a ed. completo (20 piezas articuladas) + 5 capas aislables + estiloides sin costura | `65250fd` |
| 2026-12-21 | `M-PRO-10` | Estudio 3D sobrio, zoom log `1.5–120 cm`, acordeones, atajos, `Lectura Clínica` y 9 paletas + 14 colores | `2ad41bb` |
| 2026-12-21 | `M-PRO-11` | Libro Vivo de Ingeniería (`docs/libro-ingenieria/`), 10 subcarpetas por estructura y Auto-Calibrador | `ae85eb3` |
| 2026-12-21 | `M-PRO-11b` | Capítulo 11: extensiones 3D, Optimización Inversa (*Human-in-the-Loop*), taller local S-Pen (0 tokens) y Prompt Maestro FreeLM API | `ede5ab9` |
| 2026-12-21 | `TAB-01..02` | Ergonomía tablet (`1138×640` y `800×1120`): motor puro AABB `tablet-layout-rules.mjs`, cascada CSS limpia, topbar 2 filas (4 cols), cero colisiones (rail/teclado/pulgar/S-Pen), `target="_blank"` y `100dvh` | `c8e230b` |
| 2026-12-21 | `TAB-03` | `Lab F1` 100% táctil/S-Pen (`tablet-gestures.mjs`): pellizco+paneo simultáneo 2 dedos, doble toque enfocar, dock flotante plegable `Q W E R T H Y` con *scrubbing* directo y `✋ Pan` / `↻ Orbit` (0 colisiones) | `813d059` |
| 2026-12-21 | `TAB-04` | Cobertura global de `↺ Reset` a 1 toque: topbar principal visible, Reset completo de `Lab F1` (capas, superficie, `Orbit`) y `#btn-reset-lab` conectado en los 6 laboratorios secundarios (`corte-lab`, `fisica`, `identificacion`, `sincronizacion`, `eco-pulmonar`, `coach-a5c`) | `679ea64` |
| 2026-12-21 | `M-PRO-12` | Agarre real calibrado 6-DoF (`0` penetraciones palma/falanges en 3 sondas × 3 agarres), cámara 360° libre por cuaterniones y modo práctica sin antebrazo | `15c8ab4` |
| 2026-12-21 | `TAB-05` | Movimientos SE(3) alineados a cámara 3D para S-Pen/tablet (`Q Slide` 1:1 con inversión exacta `local`/`anatomical`, `W Rotate 360°` circular, `E Tilt`/`R Rock`/`T Compress` continuos + `directInteract` 0 ms lag) y Gizmo Blender `MUNDO · ±X / ±Y / ±Z` montado en `Lab F1`, `Visor 3D`, `Corte 3D→2D` e `Identificación` | `9348cfc` |
| 2026-12-21 | `M-PRO-12b` | Conecta teclas físicas `Q/W/E/R/T/H/Y` + flechas + `0` al dock del Estudio 3D (y `B` para panel), elimina último recorte `pitch` en scrub | `b9f913d` |
| 2026-12-21 | `M-PRO-13` | Agarre clínico 4 dedos flexionados (`D1–D4`) + meñique flexible (`D5`) en piel, órbita 360° instantánea con `Clic Der` / `Espacio+Izq` (`#btn-rmb-mode`) y antebrazo visible en Modo 2 / oculto por defecto en Modo 3 | `5f093bb` |
| 2026-12-21 | `M-PRO-13b` | Interruptor independiente Mostrar/Ocultar antebrazo en `2. Mano pieza a pieza` (`#chk-show-forearm-hand`, visible por defecto), `3. Integración` (`#chk-show-forearm-int`, oculto por defecto) y botón rápido sincronizado `#btn-toggle-forearm` (`Antebrazo: Sí / No`) en la barra superior | `774a9e8` |
| 2026-12-21 | `TAB-06` | App principal (autorizado `src/main.js`): Brazo Izquierdo por defecto en Corazón + fix clamp IK meñique izq. + botón rápido `Brazo: Izq/Der`, `Tilt` ampliado a `±75°`, sin tope de `14 cm` en `webgl3d.js` (hasta `30 cm`) y control `Depth` (`4–28 cm`) alcanzando aorta y callado aórtico | `77dec5a` |
| 2026-12-22 | `M-PRO-14` | Reconstrucción anatómica del agarre mano ↔ transductor basada en 5 videos clínicos reales de YouTube (`UbbTXatbb0E`, `DBkUygxMAhc`, `sHLXuwElLCk`, `QqhosgKRNMk`, `z4DSgbbZE3E`): marco base real (`X_w=-beamDir`, `Y_w=+planeNormal`, `Z_w=+markDir`, `palmDot = 0.97–1.00`), pasos IK `[16,8,4,2,1]°` + afinado `[6,3,1]°`, elevación rígida final post-re-IK, proyección exacta de discos de contacto y `touching` endurecido (`0` penetraciones en `1.296` combos `F1-I` y 3×3 sondas/agarres) | `b35fc41` |
| 2026-12-22 | `M-PRO-16` | **IK nativo directo sobre `fco-hand.bin` (0 mm de desfase):** detecta y corrige la causa raíz de los fallos visuales previos (el doble esqueleto `h.fingers` procedural vs. `computeFcoInternalSkeleton` esculpido difería 2.07–3.12 cm en cada dedo). Exporta `evalFcoFingerChainWorld(..., sorl)`, corrige bug de `dipFlex` estático del preset, semilla de meñique FCO (`mcpAbd: +14°`), `liftAboveSurface` puro para `useFcoRig` y oposición estricta `±Y` verificada en vistas cenital `+Z` y lateral 3/4 (`214/214` + `10/10`, `0` errores consola) | `20e48b4` |
| 2026-12-22 | `M-PRO-17` | **Tríada `D1–D3` ergonómica, anular sin hundimiento y meñique natural en piel:** holgura de yema carnosa (`minAllow >= 0.28 cm` eje óseo, `padOffset = 0.34/0.38 cm`), regularización ergonómica (sin hiperextensión MCP ni splay extremo), meñique relajado descendiendo hacia la piel sin gancho y re-calibración de `CALIBRATED_FCO_WRIST_POSES` (`ry = -10°` en lugar de `-20°`): **`0 / 29.489` vértices de piel** penetrando la sonda en `Lineal + Lápiz` (antes `207` en pulgar), verificado en primer plano `Eje -Y` (`215/215` + `10/10`, `0` errores consola) | `44293ed` |
| 2026-12-22 | `M-PRO-18` | **Cero efecto "tijera" en `Pinza`, anular alineado y contacto amplio `meñique + hipotenar` en piel:** prohíbe cruce hacia `-Y` en `role === "tucked"` (`ring` y `pinky` permanecen 100 % en `+Y` con semillas naturales, ligamentos intermetacarpianos despejados `>= 1.94 cm`), alinea `anular` (`z = -2.05 cm`), añade atracción de `DIP` del meñique + hipotenar hacia la piel, y unifica las 3 poses `Lineal` en `{wx:-5.0, wy:-8.6, wz:-3.9, rx:4.0}` con **`0 / 29.489` vértices** dentro de la sonda en los 3 agarres (`216/216` + `10/10`, `0` errores consola) | `81b8c63` |
| 2026-12-22 | `M-PRO-19` | **Pulgar flexible y siempre pegado en las 6 maniobras (`Slide`, `Rotate`, `Tilt`, `Rock`, `Compress`):** pivote elástico de muñeca alrededor del centro de agarre `[0, 0, -3.3]`, deslizamiento de despeje cutáneo axial a lo largo de `-pose.beamDir` (no lateral `+Z`) y objetivos dinámicos sobre la carcasa en `computeGripTargets`. El pulgar pasa de `0.0°` (congelado) / `1.27 cm` despegado a articular `Δ = 6.2°–52.0°` con `thSd = 0.38–0.57 cm` en todas las maniobras (`217/217` + `10/10`, `0` errores consola) | `8c14bbb` |
| 2026-12-22 | `M-PRO-20` | **Músculos intrínsecos Netter, ligamentos/poleas/cartílago revisados, piel histológica de 3 capas y Cel-Shading:** nuevo módulo puro `musculos-mano-netter.mjs` (tenar, aductor oblicuo/transverso que sella el 1.er espacio interóseo, hipotenar + palmar corto, 4 interóseos dorsales, 3 palmares, 4 lumbricales, aponeurosis palmar y masas de antebrazo con despeje SDF `≥0.08/0.16 cm`); placas palmares elipsoidales lisas, ligamentos CMC 1–5 e intercarpianos, poleas `A1/A3`, tendón `APL`, bandas sagitales y cartílago hialino articular; piel `fco-hand.bin` concéntrica en 3 capas alternables (hipodermis ámbar `-0.175..-0.215 cm`, dermis coral `-0.085 cm`, epidermis FCO); `materialId` (`1/2/3/5/6`) y estilo `Cel-Shading` (`hyrule` por defecto + `anime`/`paper`/`atlas`) en `Estudio 3D` (`223/223` + `10/10`, `0` errores consola) | `4635ca9` |
| 2026-12-22 | `M-PRO-21` | **Corrección integral pulgar ↔ transductor (brecha CMC `5.01 → ≤ 0.65 cm` + adhesión deslizante `162/162`):** conecta el 1.er metacarpiano al Trapecio en `fco-hand-skin.mjs` (`FCO_THUMB_CMC_BASE_MM = [-16.4, -44.8, -1.0]`, `FCO_THUMB_MCP_REST_MM = [-33.5, -4.0, 22.0]`, tendón FPL pegado al hueso); reemplaza el empuje axial rígido por pivote de elevación `2.5°` (solo en maniobras activas) + adhesión deslizante sobre la carcasa (`tipSd` peso `260`, `padOffset = 0.34 cm`, radio real FCO `0.38/0.34/0.32/0.28 cm`). Barrido **`162/162`** (`3` sondas × `3` agarres × `Tilt ±45°` × `Rock ±35°` × `Compress 12/100%`) con **`0` pulgares despegados** (`226/226` + `10/10`, `0` errores consola) | `678a450` |
| 2026-12-22 | `M-PRO-22` | **Motor Procedural Anatómico y Biomecánico en Tiempo Real:** nuevo módulo puro `motor-procedural.mjs` (`PROCEDURAL_PRESETS`: `estandar`, `delgada`, `atletica`, `edematosa`, generador determinista por semilla `generateProceduralHandVariant(seed)` y `evaluateProceduralDynamics`): activación muscular viva `[0..1]` por grupo (`thenar`, `hypothenar`, `interossei`, `forearm`), abultamiento por conservación de volumen, tinte hiperémico sutil, espesores histológicos concéntricos vivos (dermis/hipodermis), pulpejos elásticos (`sd ≥ 0.04 cm`), aponeurosis palmar en 4 haces fibrosos curvos + banda transversa (Netter Lám. 448), micro-textura GPU (`detailStrength`), grosor de tinta Cel (`inkWidthScale`) y acordeón interactivo **`Motor Procedural`** con telemetría y persistencia en `localStorage` (`231/231` + `10/10`, `0` errores consola) | `bd73419` |
| 2026-12-22 | `M-PRO-23` | **Optimización integral del meñique (`D5`) en las 6 maniobras, 3 agarres y superficies curvas:** sesgo dinámico `pinkyBias` (solo en maniobras activas `useFcoRig && !isNeutral`, manteniendo intactos los presets neutros de `M-PRO-16/17/18`), adhesión cutánea reforzada (`110×/85×` punta, `55×/45×` `DIP`), compuerta física de `pipY` (`pipH < 1.35 cm`) para no frenar el descenso en `Tilt` negativo, penalización reforzada de abducción (`|mcpAbd| > 11°`), correa `hSd > 2.8` suavizada (`20 → 4`) y adhesión deslizante en agarre `palmar` (`tipSd` peso `160`). `tilt-45`: `1.37 → 0.47 cm`, `T-45 R+35 C100`: `1.24 → 0.46 cm`, `T+35 R+30 C60`: `mcpAbd +18° → -2°`, `palmar comp100`: `prbSd 0.63 → 0.38 cm` (`234/234` + `10/10`, `0` errores consola) | `fea1594` |
| 2026-12-22 | `M-PRO-24` | **Optimización de fluidez 60 FPS (caché de cámara, `rAF`, SDF de piel y *warm-start* IK):** `renderCameraOnly()` evita recalcular IK/piel/mallas al orbitar/pan/zoom (`< 2 ms`); `scheduleRender()` coalescido a `requestAnimationFrame` + *debounce* `localStorage` (`250 ms`); `fco-hand-skin.mjs` con descarte rápido AABB inline, `Float32Array` `epiProbeSd`/`epiSkinSd` (omite re-proyección en dermis/hipodermis donde `sd ≥ 0.35 cm`) y reutilización de `projS` (sin 4.ª proyección en D4–D5); *warm-start* IK (`fastInteractive`, `ikWarm 5.1 ms` vs `27.3 ms` en Plano 0) + diferimiento de subcapas y `maxDpr` `1.35 ↔ 2.0` durante arrastre con *settle* automático a `140 ms` (`S0` arrastre `85.0 → 26.3 ms`, `S3` `111.5 → 24.4 ms`, `S5` `78.8 → 14.5 ms`, `S7` `342.2 → 87.4 ms`; `237/237` + `10/10`, `0` errores consola) | `8384898` |
| 2026-12-22 | `M-PRO-25` | **Naturalidad diferenciada de dedos/meñique (`Slide`/`Rotate`/`Tilt`/`Rock`) + Cel-Shading oscuro no-encandilante y personalización gráfica:** objetivos diferenciados `fTargetOf` por rol (`D2` guía superior, `D3` pivote central, `D4` contrapeso inferior, contra-balanceo real en `Rotate` y `Rock`), micro-roll en pulgar, `pinkyBias` asimétrico (`-Tilt/+Tilt` y `-Rock/+Rock`) manteniendo soporte cutáneo. Acabado gráfico descansado por defecto **`Obsidiana Cel · Oscuro`** (`eco-lab-palette-v2`, `lightPreset: dramatic`, `sceneBrightnessPct: 94%`, piel no-pálida `#b57f61`, contorno tinta Cel activado en piel translúcida `skinOutline: true`, `skinShininess: 20`). 3 nuevas paletas oscuras (`12` totales), `5` acabados de piel (`HAND_SKIN_TONES`), `5` estilos de render (`+Estudio Mate`), `3` iluminaciones 3D, botones rápidos `☾ Oscuro / ☀ Claro` y atenuador global `applyToneGain` (`240/240` + `10/10`, `0` errores consola) | *(commit actual)* |

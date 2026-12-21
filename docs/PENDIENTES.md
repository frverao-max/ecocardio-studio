# Valores pendientes de verificar · Fase 1 (`F1-CIERRE`)

Lista consolidada de todos los valores **`PENDIENTE DE VERIFICAR`** o **`SIN FUENTE`** de la Fase 1 (al `2026-12-21`, base `3e74358`), agrupados por bloque, junto con las decisiones abiertas de la autora.

---

## 1. Transductor (`12` ítems)

| # | Archivo | Valor / parámetro | Estado | Por qué falta fuente |
|---|---|---|---|---|
| 1 | `objetos/transductor/cinematica-se3.mjs` | Límites angulares (`rotate ±180°`, `tilt ±45°`, `rock ±35°`, `maxPolarAngleDeg 72°`) | `PENDIENTE DE VERIFICAR` | Límites cinemáticos del simulador; no hay estándar único publicado en literatura que fije estos topes exactos. |
| 2 | `objetos/transductor/cinematica-se3.mjs` | Puenteo de gel `0.35 cm` (`Z = 1.48 MRayl`) y umbral seco `0.04 cm` | `PENDIENTE DE VERIFICAR` | Calibrados contra `sim_tx_torax_fisica.py` sin referencia bibliográfica verificada para el espesor máximo de puenteo clínico. |
| 3 | `objetos/transductor/cinematica-se3.mjs` | Margen de periostio `periosteumGuardCm = 0.14 cm` | `PENDIENTE DE VERIFICAR` | Valor heurístico de protección ósea para impedir que el lente penetre costillas/esternón. |
| 4 | `objetos/transductor/cinematica-se3.mjs` | Fricción `slideFriction01` y curvatura de lente convexo `curveZ = 0.42 cm` | `PENDIENTE DE VERIFICAR` | Constantes geométricas/mecánicas del simulador sin tabla experimental verificada. |
| 5 | `transductor/transductor-specs.mjs` | Sonda `linear`: `footprintWidthCm = 4.2 cm` | `PENDIENTE DE VERIFICAR` | GE `12L-RS` indica huella física `47.1 mm` / FOV `38.4 mm`; Mindray `L12-4s` FOV `38 mm`; Philips `L12-4` apertura `34 mm` (ver `SPEC-TRANSDUCTOR-SE3.md` §5). |
| 6 | `transductor/transductor-specs.mjs` | Sonda `linear`: profundidades `3.5 / 6.5 / 10.0 cm` | `PENDIENTE DE VERIFICAR` | Presets internos del simulador; Philips Lumify `L12-4` declara profundidad máxima hasta `12 cm`. |
| 7 | `transductor/transductor-specs.mjs` | Sonda `phased`: `footprintWidthCm = 1.7 cm` | `PENDIENTE DE VERIFICAR` | Philips `S5-1` declara apertura `20.3 mm`; GE `3Sc-RS` huella `23.7 × 18.4 mm`; Mindray `P4-2s` sin enlace de huella. |
| 8 | `transductor/transductor-specs.mjs` | Sonda `phased`: `apertureDeg = 82°` | `PENDIENTE DE VERIFICAR` | Philips `S5-1` y Mindray `P4-2s` declaran `90°`; GE `3Sc-RS` declara `120°` (Versana Premier) o `90°` (Voluson SWIFT). |
| 9 | `transductor/transductor-specs.mjs` | Sonda `phased`: profundidades `8.0 / 16.0 / 24.0 cm` | `PENDIENTE DE VERIFICAR` | Presets internos; profundidad máxima de ficha técnica `S5-1` no verificada (sin enlace). |
| 10 | `transductor/transductor-specs.mjs` | Sonda `curvilinear`: `footprintWidthCm = 4.8 cm` | `PENDIENTE DE VERIFICAR` | Philips `C5-1` declara apertura `55.5 mm`; GE `4C-RS` huella `66.2 mm`; Mindray `C5-2s` radio convexo `51 mm` (huella acústica sin enlace). |
| 11 | `transductor/transductor-specs.mjs` | Sonda `curvilinear`: `apertureDeg = 66°` y profundidades `8.0 / 18.0 / 24.0 cm` | `PENDIENTE DE VERIFICAR` | Apertura entre GE `4C-RS` (`58°`) y Mindray `C5-2s` (`76°`), mientras Philips `C5-1` declara `111°`; profundidad máx. de `C5-1` sin enlace. |
| 12 | `objetos/transductor/plano-corte.mjs` | Modelo geométrico del FOV (`d_ápice = (W/2)/tan(apertura/2)` y arco radial distal) | `PENDIENTE DE VERIFICAR` | Simplificación geométrica del simulador; falta contraste contra física acústica y radio real de matriz de elementos. |

---

## 2. Superficies (`7` ítems)

| # | Archivo | Valor / parámetro | Estado | Por qué falta fuente |
|---|---|---|---|---|
| 1 | `superficies-base/deformable.mjs` | `stiffness01 = 0.28` | `PENDIENTE DE VERIFICAR` | Rigidez heurística de pared torácica blanda sin medición biomecánica citada. |
| 2 | `superficies-base/deformable.mjs` | `maxCompressCm = 0.90 cm` | `PENDIENTE DE VERIFICAR` | Hundimiento máximo supuesto del simulador; falta fuente experimental de compresibilidad de tejidos blandos torácicos. |
| 3 | `superficies-base/deformable.mjs` | `boneClearanceCm = 1.20 cm` | `PENDIENTE DE VERIFICAR` | Espesor piel+grasa+músculo hasta plano óseo elegido de forma heurística. |
| 4 | `superficies-base/deformable.mjs` | `periosteumGuardCm = 0.14 cm` | `PENDIENTE DE VERIFICAR` | Heredado de `cinematica-se3.mjs` para coherencia del tope óseo. |
| 5 | `superficies-base/costillas.mjs` | Anchos precordiales específicos del 3.º–5.º EIC | `PENDIENTE DE VERIFICAR` | Kim 2014 (PMID `24951216`) verifica `1.45 cm` costal y `1.85 cm` EIC en línea axilar anterior inferior derecha, no en ventanas precordiales. |
| 6 | `superficies-base/costillas.mjs` | Parámetros mecánicos/acústicos (`stiffness01`, `boneClearanceCm`, `maxCompressCm`, `acousticQuality`) | `PENDIENTE DE VERIFICAR` | Constantes del simulador sin tabla cuantitativa publicada en PubMed. |
| 7 | `superficies-base/torax-real.mjs` | Parámetros tisulares/respiratorios heredados de `thorax-surface-field.mjs` y `THORAX_ARC_REF_RADIUS_CM = 10.0 cm` | `PENDIENTE DE VERIFICAR` | Adaptador fiel del campo torácico existente; sus constantes anatómicas/mecánicas aún no tienen auditoría bibliográfica individual. |

---

## 3. Mano y brazo (`32` ítems · coincide 1:1 con `objetos/mano-biomecanica/FUENTES.md`)

### 3a. `PENDIENTE DE VERIFICAR (fuente débil)` (`3` ítems)

| # | Archivo | Valor / parámetro | Por qué se marca pendiente |
|---|---|---|---|
| 1 | `objetos/mano-biomecanica/anatomia-y-rom.mjs` | `forearmPronoSup [-85°, 85°]` | Meng 2019 (PMID `31976331`) midió supinación `58.51°` sentado en silla de ruedas (fuente débil; valor no modificado por decisión de la autora). |
| 2 | `objetos/mano-biomecanica/anatomia-y-rom.mjs` | `thumbMcpFlex.max (55°)` | Dinh 2025 (PMID `40807797`) tiene muestra pequeña (`n = 5`, reportó `67.0° ± 1.3°`; no modificado por decisión de la autora). |
| 3 | `objetos/mano-biomecanica/anatomia-y-rom.mjs` | `thumbIpFlex.max (80°)` | Dinh 2025 (PMID `40807797`) tiene muestra pequeña (`n = 5`, reportó `86.5° ± 0.9°`; no modificado por decisión de la autora). |

### 3b. `SIN FUENTE` (`29` ítems)

**Antropometría (`10` ítems — `objetos/mano-biomecanica/anatomia-y-rom.mjs`):**
1. `forearmInterosseousHalfGap (1.45 cm)` — sin tabla numérica de semiancho interóseo radio-cúbito en neutro.
2. `wristCarpiLen (2.6 cm)` — sin longitud aislada del bloque carpiano verificada en PubMed.
3. `palmThickness (2.2 cm)` — sin espesor palmar medio adulto verificado.
4. `fingers.thumb` (`metacarpal 4.5 / proximal 3.1 / distal 2.3 cm`) — sin tabla radiográfica ósea completa verificada.
5. `fingers.index` (`6.7 / 4.0 / 2.4 / 1.8 cm`) — sin tabla radiográfica ósea verificada (Hussein 2025 mide piel externa).
6. `fingers.middle` (`6.5 / 4.4 / 2.7 / 1.9 cm`) — sin tabla radiográfica ósea verificada.
7. `fingers.ring` (`5.9 / 4.1 / 2.5 / 1.8 cm`) — sin tabla radiográfica ósea verificada.
8. `fingers.pinky` (`5.3 / 3.3 / 1.9 / 1.6 cm`) — sin tabla radiográfica ósea verificada.
9. `fingers.*.cmcOffset` (D1–D5) — coordenadas locales de modelado geométrico del carpo.
10. `fingers.*.radii` (D1–D5, `0.30–0.68 cm`) — radios cilíndricos de visualización 3D.

**ROM y zonas ergonómicas (`11` ítems — `objetos/mano-biomecanica/anatomia-y-rom.mjs`):**
11. `shoulderFlexExt.safe/caution` (`[-10°, 35°]` / `[-20°, 55°]`) — sin umbral WRMSD exacto de ecografistas recuperado.
12. `shoulderAbdAdd.min (-10°)` — sin referencia normativa de aducción glenohumeral coronal.
13. `shoulderAbdAdd.safeMin / caution` (`0°` / `[-5°, 45°]`) — solo `safeMax = 30°` está confirmado (Coffin 2012, PMID `22523026`).
14. `shoulderRot.safe/caution` (`[-35°, 35°]` / `[-55°, 55°]`) — sin umbral ergonómico validado en ecografistas.
15. `elbowFlex.safe/caution` (`[65°, 115°]` / `[40°, 130°]`) — solo recomendación cualitativa cercana a `90°`.
16. `forearmPronoSup.safe/caution` (`[-55°, 45°]` / `[-72°, 65°]`) — Morrey 1981 describe arco funcional `±50°`, no cortes WRMSD.
17. `palmarArch ([0°, 25°], safe 22°, caution 25°)` — sin estudio goniométrico normativo para CMC 4.º–5.º.
18. `thumbCmcFlex ([-15°, 50°])` — sin tabla normativa directa de flexo-extensión CMC en los XML consultados.
19. `thumbMcpFlex.min (-5°)` — sin referencia exacta de hiperextensión MCP del pulgar.
20. `thumbIpFlex.min (-10°)` — sin referencia exacta de hiperextensión IP del pulgar.
21. `fingerMcpAbd ([-18°, 18°])` — sin tabla goniométrica normativa de abducción/aducción MCP D2–D5.

**Perfiles de agarre `GRIP_PROFILES` (`3` ítems — `objetos/mano-biomecanica/anatomia-y-rom.mjs`):**
22. Sesgos posturales (`wristBiasRadUln`, `wristBiasFlexExt`, `pronoBias` de `palmar`, `pencil`, `pinch`) — parámetros de diseño del simulador.
23. `pinchStressBase` numéricos exactos (`12 / 28 / 58`) — escala interna `0–100` (solo el orden `pinch > palmar` está confirmado por McGorry 2014).
24. `palmOffsetLocal` (`[-2.8,-1.2,-3.6]`, `[-3.5,-1.8,-2.9]`, `[-3.9,-2.1,-4.4] cm`) — anclajes geométricos locales mano-sonda.

**Cinemática acoplada (`5` ítems — `objetos/mano-biomecanica/cinematica-mano.mjs`):**
25. Fórmula de pronación conjunta CMC (`0.55·cmcAbd + 0.35·cmcFlex`, tope `58°`) — ecuación empírica sin coeficientes publicados.
26. Reparto del arco palmar (`0.45 / 0.35` en anular, `0.95 / 0.75` en meñique) — pesos geométricos internos.
27. Ganancias maniobra→articulación (`0.55`, `0.68`, `0.72`, `3.8`, `3.2`, `2.4`, compresión `10°` / `0.35 cm`) — heurísticos de acoplamiento mano-transductor.
28. Guardia/holgura cutánea (`minClearCm = 0.36 cm`, detección `skinAnchor` a `+1.8 cm`) — parámetros de control geométrico de colisión.
29. Acortamiento visual del húmero acoplado (`18.0 cm`) — simplificación de cámara para no obstruir la vista 3D.

---

## 4. Decisiones abiertas de la autora (`2`)

1. **Ancho de sondas `phased` y `curvilinear`:** decidir si se mantienen los valores genéricos actuales (`1.7 cm` / `4.8 cm`) o se ajustan a una ficha comercial concreta verificada (`SPEC-TRANSDUCTOR-SE3.md` §5).
2. **Supinación y pulgar (MCF/IF):** seleccionar un estudio normativo con muestra adulta amplia que sustituya las 3 fuentes débiles actuales (`Meng 2019` en silla de ruedas y `Dinh 2025` con `n = 5`).

*(Resuelta en `M-PRO-1`: perfil de operador **`"mujer"`** añadido con Mall et al. 2001, `PMID 11230943`, `DOI 10.1016/s0379-0738(00)00445-x`, `n = 79` mujeres adultas, osteometría directa: húmero `30.7`, cúbito `23.8`, radio `22.0 cm`.)*

---

## Conteo total

- **Transductor:** `12`
- **Superficies:** `7`
- **Mano:** `32` (`3` fuente débil + `29` sin fuente)
- **Total de valores pendientes en Fase 1:** **`51`** (+ `3` decisiones abiertas de la autora)

---

## 5. Valores pendientes agregados en Fases F3–F9

| Fase | Archivo | Parámetro / grupo | Estado | Por qué falta fuente |
|---|---|---|---|---|
| F3 | `assets/thorax-angiotac/ATTRIBUTION.md` | Registro uniforme `scale = 0.90`, `translation = [-0.35, 4.45, -1.65] cm` y holgura retroesternal `~1.65 cm` | `PENDIENTE DE VERIFICAR` | Registro visual/geométrico contra `atlas-svm`, sin serie TAC normativa citada. |
| F3 | `anatomy-atlas-v2/data/right-arm-shoulder.json` | `shoulderToTrunkTransform = [-13, -21, 0] cm` | `PENDIENTE DE VERIFICAR` | Traslación de unificación brazo→tronco del prototipo educativo. |
| F5/F6 | `monitor-ecografia-real/acoustic-physics.mjs` | Parámetros PSF (`rayleighRangeCm`), calibración dB TE7, curvas de compresión DR | `PENDIENTE DE VERIFICAR` | Sin contrastación contra manual oficial Mindray TE7. |
| F7 | `fisica/respiracion-motor.mjs` | Excursión diafragmática (`-1.8 cm`), colapsabilidad (`0.42`), distensibilidad (`0.24`), deslizamiento pleural (`1.4`) | `PENDIENTE DE VERIFICAR` | Parámetros educativos del simulador sin PMID verificado en PubMed. |
| F7 | `fisica/flujos-vasculares.mjs` | Amplitudes pico de carótida, braquial, VCI, suprahepática, porta y yugular | `PENDIENTE DE VERIFICAR` | Perfiles cualitativos acoplados a ciclo cardíaco y respiración sin tabla normativa verificada. |
| F9 | `sincronizacion/escenarios-clinicos.mjs` | Factores geométricos 3D/2D (`lvEdvScale`, `wallHypertrophyScale`, `aorticValveMaxOpen`, `ivcCollapsibility`) | `PENDIENTE DE VERIFICAR` | Escalamientos educativos ilustrativos para sincronizar 3D/2D/Modo M con `data/clinical-scenarios.json`. |
| M-PRO-1 | `objetos/mano-biomecanica/anatomia-y-rom.mjs` | Coordenadas y semiejes de `CARPAL_BONES_LOCAL` (8 huesos carpianos en 2 filas) | `PENDIENTE DE VERIFICAR` | Geometría visual simplificada en marco local del carpo sin atlas morfométrico TC citado. |
| M-PRO-2 | `objetos/mano-biomecanica/brazo-ik.mjs` | Reparto muñeca radiocarpiana `60%` / mediocarpiana `40%` y anclaje proximal de hombro | `PENDIENTE DE VERIFICAR` | Simplificación cinemática educativa; falta cita goniométrica/fluoroscópica exacta. |
| M-PRO-4 | `objetos/mano-biomecanica/fisica-agarre.mjs` | Fuerza axial (`1.5–18 N`), fricción dedo-carcasa (`μ=0.56` seca; `0.24–0.36` gel), soporte cutáneo y escala de riesgo `gripSlipRisk01` | `PENDIENTE DE VERIFICAR` | Modelo mecánico educativo de Coulomb sin estudio experimental de ergonomía ecográfica citado. |

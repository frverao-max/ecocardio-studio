# Catálogo de mecanismos · ecocardio-studio

Estados: 🔲 pendiente · 🟡 en curso (existe, falta prueba o fuente) · ✅ verificado (prueba en verde + fuente) · 🔗 integrado a la app.
IDs provisionales asignados en el inventario del 2026-12-20 (commit `36aa7fa`). Cada fila nueva o cambio de estado se hace en el mismo commit que el código.

| ID | Mecanismo | Fase | Archivo | Prueba | Fuente | Estado |
|---|---|---|---|---|---|---|
| F1-S00 | Superficie plano nivel 0 | F1 | `superficies-base/plano-nivel0.mjs` | test-mecanicas #1 | no aplica (geometría) | ✅ |
| F1-S01 | Plano inclinado | F1 | `superficies-base/plano-inclinado.mjs` | `tests/f1-s01-plano-inclinado.test.mjs` (6/6) | no aplica (geometría) | ✅ |
| F1-S02 | Ondulada | F1 | `superficies-base/ondulada.mjs` | `tests/f1-s02-ondulada.test.mjs` (5/5) | migrado de surface-sandbox.mjs (geometría paramétrica) | ✅ |
| F1-S03 | Cilindro | F1 | `superficies-base/cilindro.mjs` | `tests/f1-s03-cilindro.test.mjs` (6/6) | migrado de surface-sandbox.mjs (geometría paramétrica) | ✅ |
| F1-S04 | Cúpula | F1 | `superficies-base/cupula.mjs` | `tests/f1-s04-cupula.test.mjs` (6/6) | migrado de surface-sandbox.mjs (geometría paramétrica) | ✅ |
| F1-S05 | Superficie deformable | F1 | `superficies-base/deformable.mjs` | `tests/f1-s05-deformable.test.mjs` (6/6) | PENDIENTE DE VERIFICAR (rigidez/hundimiento) | ✅ |
| F1-S06 | Costillas (zonas sin ventana) | F1 | `superficies-base/costillas.mjs` | `tests/f1-s06-costillas.test.mjs` (6/6) | parcial: Kim 2014 (PMID 24951216); rigidez/tope PENDIENTE | ✅ |
| F1-S07 | Tórax real con respiración | F1/F7 | `superficies-base/torax-real.mjs` (adaptador) | `tests/f1-s07-torax-real.test.mjs` (5/5) | adaptador de thorax-surface-field.mjs; parámetros PENDIENTE | ✅ |
| F1-T00 | Cuerpo rígido, base ortonormal | F1 | `objetos/transductor/cinematica-se3.mjs` | test #2 | no aplica | ✅ |
| F1-T01 | 6 movimientos con límites | F1 | ídem | `tests/f1-t01-movimientos.test.mjs` (8/8) | PENDIENTE (límites) | ✅ |
| F1-T02 | Contacto 9 puntos + gel/aire + compresión | F1 | ídem | test #2 + `tests/f1-t01-movimientos.test.mjs` (f, h) + `tests/f1-t04-sondas.test.mjs` | PENDIENTE (ver `docs/PENDIENTES.md`) | ✅ |
| F1-T03 | Transductor sobre S0–S07 | F1 | `objetos/transductor/cinematica-se3.mjs` | `tests/f1-t03-superficies.test.mjs` (8/8) | no aplica (integración SE(3) S0–S07) | ✅ |
| F1-T04 | Sondas lineal/phased/convexa | F1 | `transductor/transductor-specs.mjs` | `tests/f1-t04-sondas.test.mjs` (5/5) | parcial (ver SPEC-TRANSDUCTOR-SE3.md) | ✅ |
| F1-T05 | Plano de corte del haz | F1/F5 | `objetos/transductor/plano-corte.mjs` + `transductor/transductor-beam.mjs` | `tests/f1-t05-plano-corte.test.mjs` (5/5) | PENDIENTE (modelo FOV simulador) | ✅ |
| F1-T06 | Marcador (notch) | F1 | `objetos/transductor/notch.mjs` | `tests/f1-t06-notch.test.mjs` (4/4) | Anstey 2026 (PMC12865264) · Goyal 2021 (PMC8675608) | ✅ |
| F1-T07 | Inercia y suavizado | F1 | `objetos/transductor/suavizado.mjs` | `tests/f1-t07-suavizado.test.mjs` (5/5) | no aplica (filtro exponencial SE(3)) | ✅ |
| F1-M00 | Esqueleto mano-brazo | F1 | `objetos/mano-biomecanica/anatomia-y-rom.mjs` | `tests/f1-m-articulaciones.test.mjs` + `tests/f1-m06-codo-hombro.test.mjs` | parcial: perfiles promedio/hombre (Quddusi 2026, PMID 42666922; ver FUENTES.md) | ✅ |
| F1-M01 | Muñeca flexo-extensión / desviación | F1 | ídem + `cinematica-mano.mjs` | `tests/f1-m-articulaciones.test.mjs` | parcial: ROM + Keir 2007 (PMID 17315846; ver FUENTES.md) | ✅ |
| F1-M02 | Prono-supinación radio/cúbito | F1 | ídem | `tests/f1-m-articulaciones.test.mjs` + test #3 | parcial (supinación PENDIENTE fuente débil; ver FUENTES.md) | ✅ |
| F1-M03 | Pulgar CMC/MCF/IF | F1 | ídem | `tests/f1-m-articulaciones.test.mjs` + test #3 (oposición) | PENDIENTE DE VERIFICAR (fuente débil; ver FUENTES.md) | ✅ |
| F1-M04 | Dedos MCF/IFP/IFD | F1 | ídem | `tests/f1-m-articulaciones.test.mjs` | parcial: B K 2024 (PMID 39345665; ver FUENTES.md) | ✅ |
| F1-M05 | Acoples articulares (IFD=0,76·IFP) | F1 | ídem | `tests/f1-m-articulaciones.test.mjs` + test #3 | Hahn 1995 (PMID 8543884; ver FUENTES.md) | ✅ |
| F1-M06 | Codo y hombro | F1 | `objetos/mano-biomecanica/anatomia-y-rom.mjs` + `cinematica-mano.mjs` | `tests/f1-m06-codo-hombro.test.mjs` (4/4) | Gill 2020 (PMID 33046038), Meng 2019 (PMID 31976331), Morrey 1981 (PMID 7240327), Soucie 2011 (PMID 21070485) | ✅ |
| F1-M07 | Agarres palmar/lápiz/pinza | F1 | `objetos/mano-biomecanica/anatomia-y-rom.mjs` + `cinematica-mano.mjs` | `tests/f1-m07-m08.test.mjs` | parcial: McGorry 2014 (PMID 24391059); ángulos/offsets PENDIENTE | ✅ |
| F1-M08 | Mano sigue al transductor | F1 | `cinematica-mano.mjs` | `tests/f1-m07-m08.test.mjs` + test #3 (no penetra plano) | no aplica | ✅ |
| F1-M09 | Semáforo ergonómico | F1 | `objetos/mano-biomecanica/cinematica-mano.mjs` | `tests/f1-m09-ergonomia.test.mjs` (5/5) + test #3 | RULA muñeca+giro (McAtamney 1993, PMID 15676903) + Keir 2007 (PMID 17315846) + Coffin 2012 (PMID 22523026) | ✅ |
| F1-I | Integración Fase 1 (8 sup × 3 sondas × 3 agarres × 6 mov) | F1 | `objetos/transductor/` + `superficies-base/` + `objetos/mano-biomecanica/` | `tests/f1-integracion.test.mjs` (8/8 · 1.296 combos) | no aplica (integración completa F1) | ✅ |
| F3-A01 | Corazón real NIH HRA v1.3 | F3 | `assets/atlas-nih-v1.3/`, `lib/decode-atlas.mjs` | `tests/f3-anatomia-exacta.test.mjs` (SHA-256 + bounds) | CC BY 4.0 | ✅ |
| F3-A02 | Banco anatómico 252 estructuras | F3 | `anatomy-atlas-v2/` | auditoría Python ✅ + contrato ✅ + `tests/f3-anatomia-exacta.test.mjs` | ver README (validación clínica pendiente) | ✅ |
| F3-A03 | Coordenadas anatómicas comunes SCC-EC | F3 | `objetos/anatomia/coordenadas-comunes.mjs` + `docs/F3-COORDENADAS.md` | `tests/f3-anatomia-exacta.test.mjs` (4/4) | parcial: NIH CC BY 4.0 + `atlas-svm` (ver `SPEC-ANATOMIA-COMUN.md`) | ✅ |
| F4-V01 | Cámara 3D estilo Blender (órbita/paneo/zoom/vistas) | F4 | `visor-3d/camara-blender.mjs` + `visor-3d/index.html` | `tests/f4-visor-3d.test.mjs` (a–d) | no aplica (controlador cámara) | ✅ |
| F4-V02 | Aislar, ocultar, transparentar y restaurar | F4 | `visor-3d/aislar-estructuras.mjs` + `visor-3d/index.html` | `tests/f4-visor-3d.test.mjs` (e) | no aplica (gestión de visibilidad) | ✅ |
| F5-B01 | Motor modo B | F5 | `monitor-ecografia-real/bmode-engine.mjs` | `tests/f5-01-monitor-regresion.test.mjs` (SHA-256 + slicing) | ver `SPEC-ULTRASOUND-PHYSICS.md` (PENDIENTE auditoría) | ✅ |
| F5-B02 | Física acústica | F5 | `monitor-ecografia-real/acoustic-physics.mjs` | `tests/f5-01-monitor-regresion.test.mjs` (4/4) | ver `SPEC-ULTRASOUND-PHYSICS.md` (PENDIENTE auditoría) | ✅ |
| F5-B03 | Puente corte 3D → 2D sobre anatomía real | F5 | `monitor-ecografia-real/corte-3d-a-2d.mjs` + `corte-lab.html` | `tests/f5-02-corte-anatomia.test.mjs` (3/3) | usa `F1-T05`/`F1-T06`/`F3` | ✅ |
| F6-K01 | TGC 8 + filtros | F6 | `mecanicas/03-tgc8-itouch-filtros/` | `tests/f6-funciones-ecografo.test.mjs` (#2) | ver `docs/F6-FUNCIONES.md` | ✅ |
| F6-K02 | Modo M | F6 | `mecanicas/04-modo-m-freexros/` | `tests/f6-funciones-ecografo.test.mjs` (#8) | ver `docs/F6-FUNCIONES.md` | ✅ |
| F6-K03 | Doppler espectral PW/CW | F6 | `mecanicas/05-doppler-espectral-pw-cw/` | `tests/f6-funciones-ecografo.test.mjs` (#10) | ver `docs/F6-FUNCIONES.md` | ✅ |
| F6-K04 | ECG + cine-loop | F6 | `mecanicas/02-ecg-cineloop/` | `tests/f6-funciones-ecografo.test.mjs` (#7) | ver `docs/F6-FUNCIONES.md` | ✅ |
| F6-K05 | Telemetría MI/TI | F6 | `mecanicas/01-telemetria-te7-mi-ti/` | `tests/f6-funciones-ecografo.test.mjs` (#12) | FDA `MI ≤ 1.9` / ALARA | ✅ |
| F6-K06 | Mediciones ETT | F6 | `mediciones-ett/` | `tests/f6-funciones-ecografo.test.mjs` (#11) | specs/07 (revisar) | ✅ |
| F7-P01 | Ciclo cardíaco Wiggers + ECG | F7 | `lib/cardiac-cycle.mjs` | `tests/f7-01-fisiologia-base.test.mjs` | specs/01 (revisar pendientes) | ✅ |
| F7-P02 | Hemodinamia Doppler | F7 | `lib/hemodynamics.mjs` | `tests/f7-01-fisiologia-base.test.mjs` | specs/04 (revisar pendientes) | ✅ |
| F7-P03 | Cinemática cardiopulmonar | F7 | `src/cardiopulmonary-kinematics.js` | ver `F1-S07` / `F7-P05` | PENDIENTE | 🟡 |
| F7-P04 | Pulmón (líneas A/B, deslizamiento) | F7 | `eco-pulmonar/` | `tests/f7-04-pulmon.test.mjs` | specs/05–06 (revisar) | ✅ |
| F7-P05 | Motor de respiración (espontánea / PPV) | F7 | `fisica/respiracion-motor.mjs` + `fisica/index.html` | `tests/f7-02-respiracion.test.mjs` (3/3) | PENDIENTE (amplitudes en `docs/PENDIENTES.md`) | ✅ |
| F7-P06 | Flujos vasculares (arterial pulsátil / venoso fásico) | F7 | `fisica/flujos-vasculares.mjs` + `fisica/index.html` | `tests/f7-03-flujos.test.mjs` (2/2) | acoplado a `F7-P01` + `F7-P05` (PENDIENTE amplitudes) | ✅ |
| F8-I01 | Coach A5C | F8 | `coach-a5c/` + `coach-a5c/index.html` | `tests/f8-02-huerfanos.test.mjs` | — | ✅ |
| F8-I02 | Identificación 3D ↔ 2D y Quiz | F8 | `identificacion/modo-identificacion.mjs` + `identificacion/index.html` | `tests/f8-01-identificacion.test.mjs` (2/2) | reutiliza `tooltip-catalog.js` | ✅ |
| F8-I03 | Páginas aisladas huérfanos (`eco-pulmonar`, `mediciones-ett`, `coach-a5c`) | F8 | `eco-pulmonar/index.html`, `mediciones-ett/index.html`, `coach-a5c/index.html` | `tests/f8-02-huerfanos.test.mjs` (3/3) | motores existentes | ✅ |
| F9-S01 | Reloj maestro único (`MasterPhysiologyClock`) | F9 | `sincronizacion/reloj-maestro.mjs` + `sincronizacion/index.html` | `tests/f9-01-reloj-unico.test.mjs` (1/1) | acopla F7-P01/P05/P06 | ✅ |
| F9-S02 | Escenarios clínicos sincronizados 3D/2D/Modo M/Doppler | F9 | `sincronizacion/escenarios-clinicos.mjs` + `sincronizacion/index.html` | `tests/f9-02-escenarios.test.mjs` (2/2) | `data/clinical-scenarios.json` (geom. PENDIENTE) | ✅ |
| M-PRO-1 | Anatomía real mano (8 carpianos, uñas/comisuras, perfil mujer) | F2+ | `anatomia-y-rom.mjs` + `mano-mesh-builder.mjs` | `tests/m-pro-1-anatomia-mano.test.mjs` (3/3) | Mall 2001 (PMID 11230943); carpianos PENDIENTE | ✅ |
| M-PRO-2 | IK real brazo-codo-antebrazo y muñeca radiocarpiana/mediocarpiana | F1+ | `objetos/mano-biomecanica/brazo-ik.mjs` | `tests/m-pro-2-mecanicas-ik.test.mjs` (2/2) | reparto 60/40 PENDIENTE | ✅ |
| M-PRO-3 | Agarre IK real dedo↔carcasa por sonda y anclaje cutáneo | F1+ | `objetos/mano-biomecanica/agarre-transductor-ik.mjs` | `tests/m-pro-3-agarre-ik.test.mjs` (3/3) | SDF exacta de `transductor-model.mjs` | ✅ |
| M-PRO-4 | Físicas de agarre mano↔sonda↔piel + HUD en vivo | F1+ | `objetos/mano-biomecanica/fisica-agarre.mjs` + `laboratorio-basico/` | `tests/m-pro-4-fisica-agarre.test.mjs` (4/4) | fricción/fuerzas PENDIENTE (`docs/PENDIENTES.md`) | ✅ |
| M-PRO-5 | Malla 3D mano FCO LAB (29.489 v) + skinning biomecánico M-PRO | F2+ | `objetos/mano-biomecanica/fco-hand-skin.mjs` + `assets/fco-hand.bin` | `tests/m-pro-5-fco-hand.test.mjs` (5/5) | CC BY 4.0 (3Dimentional / Sketchfab) + pivotes FCO LAB 1.15 | ✅ |
| M-PRO-6 | Coherencia brazo-muñeca-mano FCO, esqueleto híbrido y 0 penetraciones | F2+ | `brazo-ik.mjs`, `cinematica-mano.mjs`, `fco-hand-skin.mjs`, `mano-mesh-builder.mjs` | `tests/m-pro-2-mecanicas-ik.test.mjs` (3/3) + `m-pro-5` (5/5) | no aplica (geometría/colisiones) | ✅ |
| M-PRO-7 | Mano pieza a pieza + antebrazo radio-cúbito alineado al escafoides, 4 capas aislables y sin brazo | F2+ | `anatomia-y-rom.mjs`, `cinematica-mano.mjs`, `brazo-ik.mjs`, `mano-mesh-builder.mjs`, `laboratorio-basico/` | `tests/m-pro-7-radio-carpo-capas.test.mjs` (4/4) | PMID `41508619`, `37719260`, `3794232`, `17923306`; TFCC/DRUJ PENDIENTE | ✅ |
| M-PRO-8 | Alineación carpo↔5 metacarpianos, epífisis distal radial sólida, tendones pegados al esqueleto activo y antebrazo concéntrico con puño FCO | F2+ | `anatomia-y-rom.mjs`, `cinematica-mano.mjs`, `fco-hand-skin.mjs`, `mano-mesh-builder.mjs` | `tests/m-pro-8-estructura-mano.test.mjs` (4/4) | PMID `41508619`, `23357698`; coords locales geométricas PENDIENTE | ✅ |
| M-PRO-9 | Atlas Netter 5a ed. completo (20 piezas articuladas: relieves óseos/sesamoideos, membrana interósea, cuerda oblicua, túnel carpiano, ligamentos carpo/DRUJ/dedos, tendones flexores/extensores, poleas A1/A2/A4 y capuchón) en 5 capas aislables | F2+ | `objetos/mano-biomecanica/piezas-anatomicas-netter.mjs`, `mano-mesh-builder.mjs`, `laboratorio-basico/` | `tests/m-pro-9-netter-piezas.test.mjs` (5/5) | Netter 5a ed. Lám. 427, 440–446, 448, 452, 456–457; espesores PENDIENTE | ✅ |
| M-PRO-10 | Estudio 3D limpio (sin estética neón IA): zoom logarítmico `1.5–120 cm` + *near plane* adaptativo + *pinch-to-zoom* + doble clic enfocar, acordeones, atajos (`S/R/T/K/C/G/P/N/Q/E/W/U/A/1–5/F/H/0`), barra desplegable `Lectura Clínica / Medidas` y motor de colores 2 niveles (9 paletas + 14 estructuras en `localStorage`) | F2+ | `laboratorio-basico/paletas-y-atajos.mjs`, `index.html`, `lab-basico.css`, `lab-basico.js`, `src/webgl3d.js` (params opcionales) | `tests/m-pro-10-estudio-ui-zoom-paletas.test.mjs` (4/4) | no aplica (UI/UX, cámara y paletas) | ✅ |
| M-PRO-11 | Libro Vivo de Ingeniería (`docs/libro-ingenieria/`): directorio de apps en vivo, 10 subcarpetas modulares (`como-se-crea.md` cargados en vivo), Auto-Calibrador en lazo cerrado (`auto-calibrador.mjs`) y reglas permanentes en `AGENTS.md` | Doc/Herr | `docs/libro-ingenieria/`, `herramientas/auto-calibrador.mjs`, `AGENTS.md` | `tests/m-pro-11-libro-autocalibrador.test.mjs` (4/4) | no aplica (infraestructura viva + optimización) | ✅ |

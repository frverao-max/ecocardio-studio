# AUDITORÍA TÉCNICA DEL CÓDIGO ACTUAL (`ecocardio-studio`) Y PLAN PRIORIZADO DE NUEVAS MECÁNICAS (VS. SPECS 01, 02 Y 03)

**Fecha:** 2026-12-19
**Commit base auditado:** `a4ef57b` (`?v=20261219t`)
**Referencias cruzadas:**
- `01-ESPECIFICACION-MINDRAY-TE7-COMPLETA.md` (Hardware, controles, modos, fórmulas y Smart Tools Mindray TE7)
- `02-MOTOR-GPU-CORAZON-3D-SHADERS-TE7.md` (Corazón 3D continuo, shaders polares WebGL2, Modo M, Doppler Color y UI vertical TE7)
- `03-ANATOMIA-CARDIACA-120-Y-CORRELACION-MONITOR.md` (Anatomía quirúrgica al 120%, 17 segmentos, 35 estructuras, 20 detalles de verificación)

---

## 1. Mapa Forense: Qué Existe Hoy en el Código vs. Qué Falta

| Archivo / Módulo Vivo | Líneas / Tamaño | Qué ya hace muy bien hoy | Brechas concretas detectadas frente a Specs 01, 02 y 03 |
|---|---|---|---|
| `monitor-ecografia-real/acoustic-physics.mjs` | 704 líneas / 23.7 KB | Perfiles Linear/Curvilinear/Phased, PSF dependiente de `Focus`, materiales en MRayl, Fresnel, atenuación 2-way, anisotropía por Tilt/Rock, TGC 3 bandas, compresión logarítmica, LUTs Chroma, Doppler vascular BART y `computeAcousticTelemetry` (PRF/FPS básicos). | 1) Solo **TGC 3 bandas** (falta spline de **8 bandas**). 2) **No calcula `MI` ni `TIS/TIB/TIC`** ni aplica restricción oftálmica `MI <= 0.23`. 3) **0 soporte** de `iClear (0–7)`, `iBeam (0–3)`, `Persistence (0–7)` y Armónicos `PSH` reales. 4) `evaluateColorDoppler` es solo vascular periférico (falta campo 3D cardíaco, Baseline Shift/PISA, varianza verde y Wall Filter 8 niveles). 5) `computeAcousticTelemetry` no descuenta aún la penalización real de FPS por caja ROI Color y `Packet Size`. |
| `monitor-ecografia-real/bmode-engine.mjs` | 2.093 líneas / 75.2 KB | Corte 3D en tiempo real, rasterizado de tejidos, sombras óseas/de borde, refuerzo posterior, líneas A, speckle Rayleigh 2D, etiquetas inteligentes sin oclusión, soporte de 2.a pantalla y TV Cast 1080p. | 1) Monolito CPU Canvas 2D: **speckle 2D en pantalla** (no Lagrangiano 3D adherido al músculo). 2) **0 soporte** de Modo M / Free Xros M / Color M. 3) **0 soporte** de Doppler Espectral (PW / HPRF / CW / TDI) ni trazo ECG verde en la base. 4) **0 soporte** de Cine Loop circular con `Freeze`, Calipers con lupa ni Smart Tools (`Smart IVC`, `Smart VTI`, `Smart B-line`, `Auto EF`). |
| `monitor-ecografia-real/monitor-console.js` | ~650 líneas / 22.2 KB | Consola limpia con Gain, Depth, TGC 3 bandas, DR, Focus, Marker L/R, Chroma, Color Doppler, Freeze, 2.a Pantalla y TV Cast. | Falta modo seleccionable **Consola Vertical Mindray TE7** (cajón deslizable 8 bandas TGC, pestañas `B/C/P/M/PW/CW/TDI`, `iTouch`, `Bloqueo 10 s`, Dual B+B, Split B+M 1:1/1:2/2:1 y telemetría `MI / TIS / TIB / TIC / FR`). |
| `src/cardiopulmonary-kinematics.js` | 586 líneas / 23.8 KB | Cinemática de pistón del plano AV, expansión radial Windkessel de grandes vasos, 4 válvulas y `applyThoraxRespiration`. | 1) Falta mapa regional de **17 segmentos AHA/ASE** (hipocinesia/acinesia/discinesia por arteria coronaria DA/CX/CD). 2) Falta conmutador fisiológico de **VCI en Ventilación Espontánea (Colapsabilidad) vs. Ventilación Mecánica (Distensibilidad)** acoplado a la fase respiratoria. 3) Falta avance dinámico de la **lengüeta pulmonar izquierda** sobre la ventana paraesternal en inspiración y **Signo de la D** septal por sobrecarga de VD. |
| `lib/cardiac-cycle.mjs` y `lib/hemodynamics.mjs` | ~500 líneas / 12 KB | Excelente motor puro ESM: Wiggers + `computeEcgMv` (Derivación II) + 4 válvulas + fórmulas hemodinámicas (`CSA`, `VTI`, `VS`, `GC`, `Bernoulli`). | **Subutilizado en el monitor:** `computeEcgMv` ya existe y funciona en `lib/cardiac-cycle.mjs`, pero aún no alimenta un trazado ECG vivo en el monitor ecográfico ni los cálculos `Smart VTI` / `Simpson` / `PSAP` / `E/e'` / `Lindegaard`. |
| `data/acoustic-windows.json` y `data/anatomy-catalog.json` | 8 ventanas / 19 estructuras | Poses calibradas sobre el atlas NIH v1.3 (`plax`, `psax_ao`, `psax_mv`, `psax_pm`, `a4c`, `a5c`, `subx_4c`, `subx_ivc`) y 19 mallas reales. | Faltan **6 ventanas clínicas**: `A2C` (indispensable para Simpson Biplano), `A3C`, `PSAX Apical`, `RV Inflow`, `RV Outflow` y `Supraesternal`. De las **35 estructuras** del Bloque 7 (`03`), 19 son mallas NIH y conviene complementar analíticamente en el motor del monitor las microestructuras finas (banda moderadora, fosa oval, seno coronario destacado, grasa epicárdica, pericardio parietal + espacio virtual para derrames, aorta descendente y venas suprahepáticas). |

---

## 2. Catálogo Priorizado de 10 Nuevas Mecánicas a Crear (Todas Personalizables)

Siguiendo la regla del proyecto (**crear de forma modular y dejar siempre opciones personalizables para probar**), estas son las 10 nuevas mecánicas ordenadas por impacto clínico inmediato y menor riesgo técnico:

### Ola 1 — Impacto Clínico y Realismo Inmediato (sobre la arquitectura actual, rápida entrega)
1. **Mecánica M1 · Telemetría Biofísica Real Mindray TE7 (`MI / TIS / TIB / TIC`, `TOF / PRF / FPS` acoplados y Presets Clínicos):**
   - Módulo nuevo `monitor-ecografia-real/te7-physics-telemetry.mjs`.
   - Calcula en vivo `MI`, `TIS/TIB/TIC` y caída real de `FPS` según `Depth`, `Focus`, `Color ROI` y `Packet Size`.
   - Presets seleccionables (`Cardiac`, `Lung` apagando `iBeam/iClear`, `Abdomen`, `Vascular`, `Ophthalmic` bloqueando automáticamente `MI <= 0.23` y `TI <= 1.0`).
2. **Mecánica M2 · Trazo ECG Verde Sincronizado + Reloj del Ciclo R-R + Cine Loop Circular en `Freeze`:**
   - Conecta `lib/cardiac-cycle.mjs` (`computeEcgMv`) al borde inferior del monitor con retardo electromecánico real (~40 ms tras pico R).
   - Al pulsar `Freeze`, guarda un búfer circular de los últimos `180 a 300` snapshots y habilita la **barra deslizadora de Cine Loop cuadro a cuadro** con marcador sobre el ECG para ubicar exactamente Fin de Diástole y Fin de Sístole.
3. **Mecánica M3 · Cajón Deslizable TGC de 8 Bandas + Controles TE7 (`iClear`, `iBeam`, `Persistence`, `PSH Armónicos`, `iTouch` y Bloqueo 10 s):**
   - Evoluciona TGC de 3 bandas a spline suave de **8 bandas** (con modo clásico 3 bandas o TE7 8 bandas seleccionable en Personalizar).
   - Botón **`iTouch`** en un toque que auto-nivela Ganancia + TGC en B y escala/baseline en Doppler.
4. **Mecánica M4 · Modo M Real, Modo M Anatómico (`Free Xros M`) y Color M en Ring Buffer (250–500 líneas/s):**
   - Módulo aislado `monitor-ecografia-real/mmode-ring-engine.mjs`.
   - Desacopla la tasa de muestreo M del FPS 2D; soporta cursor radial clásico y rotación libre `0 a 360 deg` (`Free Xros M`) con regla reescalada en cm reales y barra de borrado móvil Mindray.
   - Permite visualizar en vivo la **"M" mitral + EPSS**, **caja aórtica**, **DDVI/DSVI**, **TAPSE/MAPSE**, **Signo de la Orilla del Mar vs. Código de Barras (neumotórax)** y **oscilación respiratoria de la VCI**.

### Ola 2 — Hemodinamia Avanzada, Doppler Real y Patologías Dinámicas
5. **Mecánica M5 · Motor Doppler Color Cardiológico (BART, Aliasing Circular de Kasai, Baseline Shift para PISA y Varianza Verde):**
   - Módulo aislado `monitor-ecografia-real/doppler-flow-field.mjs`.
   - Campo vectorial 3D cardíaco + jets analíticos de Schlichting/Bernoulli (`V = raiz_cuadrada(Delta_P / 4)`) para los **6 jets patológicos** (IM central y excéntrica P2 con efecto Coanda, EAo, IAo, IT, CIV, CIA) + vórtice diastólico en A4C + flujo trifásico en venas suprahepáticas.
   - Control deslizable de **Línea Base (Baseline)**, **Prioridad de Tejido**, **Wall Filter (8 niveles)** y **Mapa de Varianza (VV verde)**.
6. **Mecánica M6 · Doppler Espectral Vivo (`PW`, `HPRF` con puertas fantasma, `CW` sin aliasing y `PW-TDI` anular + Audio Estéreo WebAudio):**
   - Módulo `monitor-ecografia-real/spectral-doppler-engine.mjs`.
   - Puerta `SV (0.5–20 mm)`, corrección angular `-80 a +80 deg` + `Quick Angle (-60/0/+60)` con alerta visual `> 60 deg`, ensanchamiento espectral real y artefactual, Auto Trace (`VTI`, `VPS`, `VFD`, `IR`, `IP`, `PG_max`, `PG_mean`) y audio Doppler sintetizado en tiempo real.
7. **Mecánica M7 · Fisiopatología Dinámica Acoplada al 3D (17 Segmentos AHA + Respiración Espontánea vs. VM en VCI + Líneas B / Neumotórax):**
   - Extensión modular sobre `src/cardiopulmonary-kinematics.js` y nuevas ventanas (`A2C`, `A3C`, `PSAX Apical`, `RV Inflow`, `RV Outflow`, `Supraesternal`).
   - Selector de escenarios clínicos vivos: *Normal*, *Infarto DA (acinesia anterior/apical)*, *TEP Agudo (Signo de la D + TAPSE 11 mm + PSAP 62 mmHg)*, *Estenosis Aórtica Severa*, *Taponamiento Pericárdico (colapso VD)*, *Edema Pulmonar (Líneas B confluentes)*, *Neumotórax* y *Fibrilación Auricular*.

### Ola 3 — Herramientas Clínicas Mindray TE7 y Salto de Rendimiento GPU WebGL2
8. **Mecánica M8 · Calipers Clínicos con Lupa Flotante 2.5x + Paquetes de Cálculo (`Calc`) y Smart Tools (`Smart IVC`, `Smart VTI`, `Smart B-line`, `Auto EF`):**
   - Lupa circular automática sobre el dedo/cursor al medir (`D_TSVI`, `Simpson Biplano`, `DVNO a 3 mm`, `PSAP`, `AVA Continuidad`, `PISA`, `Lindegaard`).
   - Flujos semiautomáticos reales de `Smart IVC` (CI vs DI), `Smart VTI` con gráfico de tendencias PLR y `Smart B-line` con mapa semáforo por zonas.
9. **Mecánica M9 · Layout Vertical Mindray TE7 Seleccionable (Dual B+B, Split B+M / B+PW `1:1 / 1:2 / 2:1` y `iZoom`):**
   - Modo de interfaz `Mindray TE7 Vertical` activable desde Personalizar (y proyectable directo a la 2.a Pantalla y Smart TV Cast) sin perder el modo clásico compacto actual.
10. **Mecánica M10 · Pipeline Acústico GPU WebGL2 Polar en 5 Pases (`monitor-ecografia-real/gpu/`):**
    - Migra el trazado polar, el **Speckle 3D Lagrangiano adherido al miocardio** (coordenadas materiales UVW), el drop-out especular por normal SDF y el raymarching de sombras/Líneas A/B a shaders GLSL WebGL2 a 60 FPS constantes en tablets, dejando el motor Canvas 2D actual como respaldo automático.

---

## 3. Regla de Validación Obligatoria Antes de Cerrar Cada Ola

Ninguna mecánica se integrará a `main` sin pasar:
1. Pruebas matemáticas unitarias en Node (`lib/` y `monitor-ecografia-real/*.mjs`).
2. Validación en vivo en navegador en **Labs 1, 2 y 3** con `0` errores de consola y compatibilidad verificada en `dual-screen-monitor.html`, `tv-receiver.html`, `lapiz-spen-simulado/` y `notas-captura-spen/`.
3. Verificación progresiva contra los **15 Casos de Prueba UCI/Cardiología/Vascular** (`01`, Bloque 8) y el **Checklist de 20 Detalles Finos** (`03`, Bloque 7).

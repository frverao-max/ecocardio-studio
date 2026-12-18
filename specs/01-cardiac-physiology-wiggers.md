# Especificación 01 · Fisiología del Ciclo Cardíaco (Wiggers, ECG II y 4 Válvulas)

Implementación de referencia reutilizable: [`lib/cardiac-cycle.mjs`](../lib/cardiac-cycle.mjs) · Datos de fases: [`data/cardiac-cycle-phases.json`](../data/cardiac-cycle-phases.json).

## 1. Temporización dependiente de la FC (`40–140 lpm`)
Para una frecuencia cardíaca `hr = clamp(bpm, 40, 140)`:
- Intervalo RR: `rrMs = 60000 / hr`
- Sístole total: `sysMs = clamp(410 - 1.35 * hr, 235, 355)`
- Contracción isovolumétrica (CIV): `ivctMs = clamp(sysMs * 0.175, 42, 62)`
- Eyección: `ejectMs = sysMs - ivctMs` (Protosístole `0–34%`, Mesosístole `34–68%`, Telesístole `68–100%`)
- Diástole total: `diasMs = max(180, rrMs - sysMs)`
- Relajación isovolumétrica (TRIV): `ivrtMs = clamp(84 - 0.14 * hr, 58, 86)`
- Sístole auricular (onda P/A): `atrialMs = clamp(108 - 0.15 * hr, 78, 112)`
- Llenado rápido (onda E): `rapidFillMs = min(0.85 * max(40, diasMs - ivrtMs - atrialMs), clamp(155 - 0.25 * hr, 95, 165))`
- **Diástasis:** absorbe el resto del tiempo diastólico; se acorta progresivamente al aumentar la FC.

## 2. Volúmenes y presiones (Wiggers)
- **Volumen VI:** `EDV = 120 mL`, `ESV = 45 mL`, `SV = 75 mL` (`FEVI = 62.5%`).
  - CIV constante en `120 mL`; eyección `120 - 75 * sin(w * pi/2)^1.35`; TRIV constante en `45 mL`; llenado rápido aporta `74%` del `SV`; diástasis `6%`; patada auricular `20%`.
- **Volumen AI:** oscila entre `32 mL` (post-patada auricular) y `54 mL` (telesístole / onda `v`).
- **Presiones (`mmHg`):**
  - `P_VI`: `10 -> 80` en CIV, pico `~122` en mesosístole, caída rápida `96 -> 7` en TRIV, `6.5–12` en diástole.
  - `P_Ao`: `80` en CIV, pico `~120` en sístole, **incisura dícrota** al inicio del TRIV (`-5.5` + rebote `+3.2 mmHg`), descenso diastólico `93 -> 80`.
  - `P_AI`: onda `c` leve en CIV, descenso `x`, onda `v` (~`13.5`) al fin de sístole, descenso `y` en llenado rápido y onda `a` (~`14.2`) en sístole auricular.
  - `P_VD`: escalada proporcionalmente `4 + ((P_VI - 6) / 116) * 21` (`~4–25 mmHg`).

## 3. Velocidades basales de flujo
- **TSVI (`vLvotMs`):** en eyección (`ivctEnd < t < endSystoleEnd`), perfil asimétrico `1.18 * sin(w^0.76 * pi)` (`m/s`).
- **Transmitral (`vMitralMs`):** doble gaussiana en diástole tras TRIV — Onda E pico `0.86 m/s` (36% del llenado rápido) y Onda A pico `0.54 m/s` (48% de la sístole auricular). En escenario `afib` la onda A se atenúa al `12%`.

## 4. Apertura de las 4 válvulas (`0..1`)
- **Aórtica y Pulmonar:** ventana suavizada (`smoothstep`) entre `ivctEnd` y `endSystoleEnd` (pulmonar abre `0.009` antes y cierra `0.009` después, reflejando menor resistencia pulmonar).
- **Mitral y Tricúspide:** envolvente bifásica con pico E (`0.98`), flotación mesodiastólica (`0.34`) y reapertura por onda A (`0.82`), cerrando antes del QRS (`0.996 / 0.999`).
- **Estados discretos:** `< 0.06` Cerrada, `> 0.72` Abierta, intermedia Abriendo/Cerrando según derivada.

## 5. ECG derivación II (`mV`)
Suma de 5 gaussianas periódicas en `[0..1)`:
- Onda **P**: centro `diastasisEnd + 0.14 * (1 - diastasisEnd)`, ancho `0.028`, amp `+0.19 mV`
- **Q**: `0.986`, ancho `0.008`, amp `-0.14 mV`
- **R**: `0.010`, ancho `0.010`, amp `+1.18 mV`
- **S**: `0.032`, ancho `0.011`, amp `-0.26 mV`
- Onda **T**: `midSystoleEnd + 0.42 * (endSystoleEnd - midSystoleEnd)`, ancho `max(0.034, 0.52 * durEndSys)`, amp `+0.31 mV`

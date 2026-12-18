# Especificación 02 · Biomecánica y Deformación No Rígida 3D

Describe cómo se deforman en tiempo real los `137,684` vértices del atlas NIH v1.3 en función del estado instantáneo de `evaluateCardiacCycle(phase, bpm)`.

## 1. Marco anatómico derivado de las mallas en reposo
Al cargar el atlas:
- `lvCenter`, `rvCenter`, `laCenter`, `raCenter`: centroides de las cajas envolventes de `lv`, `rv`, `la`, `ra`.
- `baseCenter`: punto medio entre los centroides de `mitral` y `aortic_valve`.
- `apexPoint`: vértice de `lv` que maximiza `x - y + z` (vértice más izquierdo, inferior y anterior).
- `longAxis`: vector unitario `(apexPoint - baseCenter) / ||apexPoint - baseCenter||`.
- `aorticAxis`: vector unitario desde centro de `aortic_valve` hacia `aorta`.
- `pulmAxis`: vector unitario desde centro de `pulmonary_valve` hacia `pulmonary`.
- Coordenada longitudinal normalizada por vértice: `tApex = clamp(((p - baseCenter) · longAxis) / axisLength, -0.5, 1.15)`.

## 2. Reglas de deformación por grupo estructural
Entradas del ciclo: `ventSystole` (`0..1`), `annularDescent` (`0..1`), `atrialKick` (`0..1`), `atrialReservoir` (`0..1`), `aoPulse = clamp((pAoMmHg - 80) / 42, 0, 1.2)`.

1. **Estáticas (sin deformación en v1.8.1):** `liver`, `svc`, `ivc`. *(Nota de auditoría: en una nueva versión clínica conviene añadir colapso respiratorio dinámico en `ivc` y respiración diafragmática en `liver`).*
2. **Ventrículos, septo, papilares y vasos epicárdicos** (`lv`, `rv`, `septum`, `papillary`, `coronaries`, `cardiac_veins`):
   - **Contracción radial:** factor `1 - g * sin(clamp(tApex * 0.92 + 0.06, 0, 1) * pi)` perpendicular al `longAxis` respecto a `lvCenter` (`g = 0.175 * ventSystole`) o `rvCenter` (`g = 0.145 * ventSystole`).
   - **Descenso anular hacia el ápex (MAPSE / TAPSE):** desplazamiento a lo largo de `longAxis` igual a `M * (1 - clamp(tApex, 0, 1))`, con `M = 0.92 * annularDescent` cm en VI y `M = 1.32 * annularDescent` cm en VD (reproduce excursión tricuspídea mayor que mitral).
   - **Torsión helicoidal (twist):** rotación alrededor de `longAxis` con ángulo `y * (tApex - 0.28)` (`y = 0.14 * ventSystole` rad en VI; `0.08 * ventSystole` rad en VD).
3. **Aurículas y venas pulmonares** (`la`, `ra`, `pulmonary_veins`):
   - Expansión/contracción isotrópica alrededor de `laCenter`/`raCenter`: escala `0.94 + 0.13 * atrialReservoir - 0.17 * atrialKick` (venas pulmonares amortiguado `1 + 0.03 * atrialReservoir - 0.03 * atrialKick`).
   - Arrastre basal hacia el ápex durante la sístole ventricular (`0.72` cm en AI, `0.95` cm en AD) ponderado cerca del plano AV.
4. **Válvulas AV** (`mitral`, `tricuspid`):
   - Descenso anular (`0.90` cm mitral, `1.32` cm tricúspide) + apertura/cierre radial y longitudinal de los velos en función de `mitralOpen` / `tricuspidOpen`.
5. **Válvulas semilunares** (`aortic_valve`, `pulmonary_valve`):
   - Desplazamiento axial suave (`0.42 / 0.48` cm) + apertura radial de las 3 cúspides alrededor de `aorticAxis` / `pulmAxis` según `aorticOpen` / `pulmonaryOpen`.
6. **Grandes vasos** (`aorta`, `pulmonary`, `desc_aorta`):
   - Pulsatilidad sistólica radial (`+4.8%` en raíz aórtica/pulmonar, `+2.5%` en aorta descendente) acoplada a `aoPulse` + leve tracción longitudinal basal (`0.35 * annularDescent` cm).

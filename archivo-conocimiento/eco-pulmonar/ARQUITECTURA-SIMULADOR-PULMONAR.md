# Arquitectura y Base de Conocimiento — Futuro Simulador de Ecografía Pulmonar

Este documento organiza todo el conocimiento clínico, físico y de prototipado de **Ecografía Pulmonar (LUS)** desarrollado hasta ahora, retirado de la interfaz activa de **Eco Corazón** para construir un **simulador pulmonar dedicado** en una etapa posterior.

---

## 1. Base Teórica y Clínica Preservada (`specs/`)

1. **[`specs/05-lung-ultrasound-physics-and-physiology.md`](../../specs/05-lung-ultrasound-physics-and-physiology.md)**
   - Física de la interfaz pleura-aire ($Z_{\text{tejido}} \approx 1.63$ MRayl vs $Z_{\text{aire}} \approx 0.0004$ MRayl; reflexión $>99.9\%$).
   - **Líneas A:** reverberaciones horizontales equidistantes a múltiplos de la profundidad pleural ($2d, 3d, 4d\dots$).
   - **Líneas B (Colas de Cometa):** artefactos verticales hiperecogénicos desde la línea pleural hasta el fondo sin atenuarse, que borran líneas A y se mueven con el deslizamiento pleural (síndrome intersticial: $\ge 3$ líneas B por espacio intercostal; líneas B coalescentes / «pulmón blanco» en edema/SDRA).
   - **Signo del Murciélago (Bat Sign):** dos sombras acústicas costales flanqueando la línea pleural hiperecogénica profunda a ~0.5 cm del borde costal.
   - **Deslizamiento Pleural y Modo M:** *Seashore Sign* (playa/arena granulada bajo la pleura = pulmón aireado deslizante) vs *Stratosphere / Barcode Sign* (código de barras = ausencia de deslizamiento en neumotórax, apnea o atelectasia masiva).
   - **Punto Pulmonar (*Lung Point*):** signo patognomónico (especificidad ~100%) del límite dinámico entre neumotórax (código de barras) y pulmón expandido (playa) durante el ciclo respiratorio.
   - **Consolidación / Hepatización y Broncograma Aéreo:** pérdida de aireación alveolar, tejido pulmonar con ecotextura tipo hígado, signo del desgarro (*Shred Sign*) y broncogramas aéreos dinámicos vs estáticos.
   - **Derrame Pleural:** espacio anecoico supradiafragmático, *Quad Sign*, *Sinusoid Sign* en Modo M y signo de la columna (*Spine Sign*).

2. **[`specs/06-lung-pleura-diaphragm-ivc-clinical-encyclopedia.md`](../../specs/06-lung-pleura-diaphragm-ivc-clinical-encyclopedia.md)**
   - Protocolos clínicos estructurados: **BLUE Protocol** (perfiles A, A', B, B', A/B, C), **FALLS Protocol** (manejo de shock guiado por pulmón), **LUS Score** (puntuación de aireación de 0 a 3 por zona en 12 regiones torácicas).
   - Evaluación integrada **Diafragma** (excursión diafragmática en Modo M subcostal y fracción de engrosamiento diafragmático `DTF` en zona de aposición) + **VCI** (colapsabilidad/distensibilidad respiratoria).

---

## 2. Prototipo Inicial de Mecánicas Preservado (`eco-pulmonar/`)

- **[`eco-pulmonar/lung-physics-engine.mjs`](../../eco-pulmonar/lung-physics-engine.mjs):**
  - Motor inicial de escenarios pulmonares (Normal perfil A, Edema/Intersticial perfil B, Neumotórax con Punto Pulmonar, Consolidación/Neumonía, Derrame Pleural).
  - Síntesis de imagen 2D con Bat Sign, línea pleural, líneas A/B, consolidación y Modo M en tiempo real (playa vs código de barras).
- **[`eco-pulmonar/lung-lab-view.js`](../../eco-pulmonar/lung-lab-view.js) & [`eco-pulmonar/lung-lab.css`](../../eco-pulmonar/lung-lab.css):**
  - Interfaz piloto con selector de escenarios, transductor lineal/curvilíneo, controles de ganancia/profundidad y panel Modo M.

---

## 3. Hoja de Ruta Recomendada para el Futuro Simulador Pulmonar Dedicado

Cuando retomemos este proyecto en su propia app independiente:
1. **Tórax 3D con 12 zonas BLUE/LUS interactivas** (anteriores superiores/inferiores, laterales, posteriores PLAPS) con acoplamiento real del transductor sobre espacios intercostales.
2. **Física pleural/artefactual unificada** (calibración realista de líneas B móviles, ancho de haz, orientación longitudinal vs oblicua intercostal, y transición continua entre aireación 0–1–2–3).
3. **Motor respiratorio mecánico completo** (ventilación espontánea vs ventilación mecánica con PEEP, reclutamiento alveolar, colapso/reapertura y excursión diafragmática cuantitativa).
4. **Modo examen clínico guiado (BLUE / LUS Score)** con casos clínicos aleatorizados y evaluación automática.

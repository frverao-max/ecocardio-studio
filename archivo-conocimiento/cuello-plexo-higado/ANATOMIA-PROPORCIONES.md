# Anatomía, Coordenadas y Proporciones — Cuello, Plexo Braquial, Hombro e Hígado

Documento de referencia estructurado para futuros simuladores de **Anestesia Regional (Bloqueos de Plexo Braquial)**, **Accesos Vasculares Cervicales (VJI/Subclavia)** y **Ecografía Abdominal / Hepática (FAST / RUQ / Porta)**.

---

## 1. Marco de Coordenadas Anatómicas (cm)

| Eje | Sentido Positivo (`+`) | Sentido Negativo (`-`) | Referencia Ecográfica |
| :--- | :--- | :--- | :--- |
| **X** | Medial / Línea media (Tráquea / Meñique en supinación) | Lateral / Radial / Deltoides (Pulgar en supinación) | En miembro superior derecho/cuello: `-X` (Lateral) a izquierda en pantalla |
| **Y** | Proximal / Cefálico (Cabeza) | Distal / Caudal (Mano / Pelvis) | Ver tabla de niveles longitudinales |
| **Z** | Anterior / Volar (Piel anterior donde apoya el transductor) | Posterior / Dorsal (Columna / Escápula) | Profundidad acústica hacia `-Z` |

---

## 2. Proporciones Longitudinales — Miembro Superior Derecho → Hombro → Cuello (`Y` en cm)

Extraídas y verificadas contra Netter 5.ª Ed. (Láminas 29, 31–34, 400–437) y `anatomy-atlas-v2`:

| Nivel Anatómico | Rango / Centro `Y` (cm) | Profundidad Eco típica (cm) | Estructuras Clave y Relaciones Espaciales |
| :--- | :---: | :---: | :--- |
| **Cuello (VJI / ACC / Tiroides)** | `+38.8` (rango `+36.5 .. +44.5`) | `4.5` | ECM superficial; VJI anterolateral compresible; ACC medial pulsátil; N. Vago posterior entre ambos; Tráquea con anillos en C + Tiroides medial; Esófago posteromedial; A. Vertebral en forámenes transversos |
| **Interescalénico (C5–C7)** | `+36.8` | `4.5` | «Semáforo» de raíces C5–C6–C7 entre Escaleno Anterior (medial) y Escaleno Medio (lateral); N. Frénico sobre cara anterior del escaleno anterior; ECM arriba |
| **Supraclavicular** | `+34.4` | `5.0` | A. Subclavia medial sobre 1.ª costilla; troncos/divisiones del plexo braquial («racimo de uvas») posterolaterales a la arteria; cúpula pleural (líneas A) profunda y medial |
| **Clavícula / Infraclavicular** | `+31.5` (clavícula) · `+28.8` (infraclav.) | `6.0` | Pectoral Mayor y Menor superficiales; A. Axilar con fascículos Lateral (9 h), Posterior (6 h) y Medial (3 h); V. Axilar medial/caudal |
| **Axila** | `+24.5` | `5.0` | A. Axilar rodeada por N. Mediano, Cubital, Radial; N. Musculocutáneo dentro del M. Coracobraquial; V. Axilar compresible; sombra del húmero proximal |
| **Brazo medio (PICC)** | `+11.5` | `6.0` | V. Basílica medial perforando fascia; A. Braquial + 2 venas comitantes; cruce del N. Mediano; N. Cubital posterior; Bíceps/Braquial/Tríceps y Húmero |
| **Fosa Cubital (Codo)** | `+5.6` | `5.5` | V. Mediana Cubital sobre aponeurosis bicipital; regla TAN lateral→medial (Tendón Bíceps · A. Braquial · N. Mediano) |
| **Antebrazo Medio** | `-2.0` | `5.5` | N. Mediano entre FDS y FDP; A. Radial bajo Braquiorradial; A./N. Cubital bajo FCU; Radio, Cúbito y Membrana Interósea |
| **Muñeca / Carpo** | `-11.4` | `4.5` | A. Radial superficial sobre Pronador Cuadrado; Túnel Carpiano (N. Mediano + tendones flexores); Canal de Guyon |
| **Mano en supinación** | `-12.5 .. -24.5` | — | Carpo, arcos palmares, músculos tenares/hipotenares, pulgar lateral (`-X`) |

---

## 3. Anatomía y Proporciones Hepáticas y Sistema Portal (Marco AngioTAC Tórax/Abdomen)

Calibradas en `liver-vasculature-builder.mjs` y `anatomy-atlas-v2/data/liver-complete-vasculature.json` respecto a la VCI real del Atlas NIH (`ivc` centro `[-3.1, -3.5, -1.9] cm`) y el hígado real de AngioTAC (`thorax-angiotac.bin.gz`):

| Estructura | Características Geométricas y Ecográficas Preservadas |
| :--- | :--- |
| **Segmentación de Couinaud (I–VIII)** | Definida en `anatomy-atlas-v2/data/liver-complete-vasculature.json` (68 estructuras + anclajes segmentarios) |
| **Venas Suprahepáticas (Derecha, Media e Izquierda)** | Confluyen hacia la VCI retrohepática (signo del «conejito» en corte subcostal oblicuo); paredes finas **sin** cápsula de Glisson hiperecogénica |
| **Sistema Portal (Tronco, Ramas Der./Izq. y 8 ramas segmentarias)** | Paredes gruesas e **hiperecogénicas** por vaina fibroconectiva de Glisson (diferenciador ecográfico clave frente a suprahepáticas) |
| **Tríada Portal («Signo de Mickey Mouse»)** | Vena Porta posterior (lumen mayor), Arteria Hepática anterior izquierda (pulsátil), Conducto Biliar Común anterior derecho (sin flujo Doppler) |
| **Vesícula Biliar** | Estructura piriforme anecoica en fosa vesicular inferior al segmento IVb/V con refuerzo acústico posterior |
| **Espacio de Morison (RUQ)** | Interfaz hepatorenal en cuadrante superior derecho (`ruq_oblique` en `ultrasound-cross-sections.json`) |

---

## 4. Archivos Fuente Preservados
- **Constructor 61 mallas Brazo→Cuello:** `./right-arm-neck-plexus-builder.mjs`
- **Constructor Vasculatura Hepática:** `./liver-vasculature-builder.mjs`
- **Datasets JSON validados + esquemas:** `../../anatomy-atlas-v2/data/*.json` y `../../anatomy-atlas-v2/schemas/structure-contract.schema.json`
- **Auditoría y cargador standalone:** `../../anatomy-atlas-v2/atlas-loader.mjs`, `../../anatomy-atlas-v2/atlas-contract.mjs`, `../../anatomy-atlas-v2/atlas-audit.mjs`

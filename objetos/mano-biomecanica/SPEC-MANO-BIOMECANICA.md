# SPEC · Biomecánica Articular de Mano, Muñeca, Antebrazo y Brazo (200%)

**Módulos:** `objetos/mano-biomecanica/` (`anatomia-y-rom.mjs`, `cinematica-mano.mjs`, `mano-mesh-builder.mjs`)  
**Referencias biomédicas:** A.I. Kapandji (*Fisiología Articular · Miembro Superior*), guías ergonómicas SDMS / Society of Radiographers / CDC-NIOSH para trastornos musculoesqueléticos en ecografistas (WRMSD).

---

## 1. Cadena cinemática completa (27+ Grados de Libertad anatómicos)

| Segmento / Articulación | Tipo anatómico | DoF | Rango fisiológico (ROM) | Zona ergonómica segura (WRMSD) | Rol en ecografía |
| :--- | :--- | :-: | :--- | :--- | :--- |
| **Hombro** *(Glenohumeral + Escapulotorácica)* | Enartrosis (3 ejes) | 3 | Flex `-45°..165°`, Abd `-10°..150°` *(Gill 2020, PMID `33046038`)*, Rot `-80°..60°` *(Gill 2020, PMID `33046038`)* | Abducción **`≤ 30°`** *(Coffin 2012, PMID `22523026`)* | Traslada el transductor en **Slide** amplio y transmite peso corporal en **Compress**. |
| **Codo** *(Humerocubital)* | Bisagra (tróclea) | 1 | Flexión `0–145°` *(Morrey 1981, PMID `7240327`)* | `65°–115°` neutro | Ajusta alcance sagital sin elevar el hombro. |
| **Antebrazo** *(Radiocubital prox. + distal)* | Pivote (trocoide) | 1 | Pronación `-85°` a Supinación `+85°` *(PENDIENTE DE VERIFICAR, fuente débil)* | `-55°` a `+45°` (evitar pronación sostenida `> 72°`) | Ejecuta **Rotate** del transductor: el **radio cruza helicoidalmente sobre el cúbito** fijo. |
| **Muñeca** *(Radiocarpiana + Mediocarpiana)* | Condílea (2 ejes) | 2 | Flex `0–80°`, Ext `0–70°`; Desv. Radial `0–20°`, Cubital `0–40°` *(Ryu 1991, PMID `1861019`; Fan 2019, PMID `31413492`)* | Seguro (25 mmHg): Ext `26.6°`, Flex `37.7°`, Rad `17.8°`, Cub `12.1°`; Precaución (30 mmHg): `32.7° / 48.6° / 21.8° / 14.5°` *(Keir 2007, PMID `17315846`)* | Ejecuta **Tilt** (flex/ext) y **Rock** (desv. radial/cubital). Exceder límites comprime el túnel carpiano. |
| **Arco Palmar Cubital** *(CMC 4º y 5º)* | Artrodia móvil | 1 | Ahuecamiento palmar `0–25°` | Libre | Adapta la palma al cuerpo del cabezal en el agarre palmar. |
| **Pulgar CMC** *(Trapeciometacarpiana)* | **Silla de montar** | 2+1 | Flex/Ext `-15..50°`, Abd/Add `0–60°` + **pronación axial conjunta automática** | Evitar pinza fuerte sostenida | Aporta ~40% de la función manual; enfrenta la yema del pulgar al cabezal (oposición Kapandji). |
| **Pulgar MCP & IP** | Condílea / Bisagra | 2 | MCP `-5..55°`, IP `-10..80°` *(PENDIENTE DE VERIFICAR, fuente débil)* | Neutro-semiflex | Estabiliza la cara lateral/superior del cuello del transductor. |
| **Dedos 2–5 MCP** *(Índice, Medio, Anular, Meñique)* | Condílea (2 ejes) | 2 c/u | Ext/Flex `-22°..95°` *(ext: B K MI 2024, PMID `39345665`)*, Abd/Add `±18°` | Semiflex `25–55°` | Envuelven el cabezal (D2–D3) o buscan contacto cutáneo (D4–D5). |
| **Dedos 2–5 PIP & DIP** *(Interfalángicas)* | Bisagra (1 eje) | 2 c/u | PIP `0–105°`, DIP `0–80°` | Acoplamiento natural | **Acoplamiento tendinoso SORL:** $\theta_{\text{DIP}} = 0.76\,\theta_{\text{PIP}}$ *(Hahn 1995, PMID `8543884`)*. |

---

## 2. Mecánicas fisiológicas clave modeladas

1. **Cruce real Radio sobre Cúbito en Prono-Supinación:**
   - El **cúbito** permanece alineado desde el olécranon (codo) hasta la estiloides cubital (lado meñique de la muñeca).
   - El **radio** nace lateral en la cabeza radial y en **pronación (`-85°`)** su extremo distal rota alrededor de la cabeza cubital pasando por delante hacia el lado medial, arrastrando consigo el carpo y el pulgar.
2. **Oposición conjunta del Pulgar (Silla de montar CMC):**
   - La geometría recíproca trapecio-metacarpiana produce una rotación axial automática (pronación del 1º metacarpiano):
     $$\theta_{\text{pron,CMC}} \approx 0.55\,\theta_{\text{abd,CMC}} + 0.35\,\theta_{\text{flex,CMC}}$$
3. **Acoplamiento flexor PIP–DIP (SORL):**
   - Configurable pieza por pieza: cuando está activado, flexionar la interfalángica proximal arrastra fisiológicamente la distal (`DIP = clamp(0.76 * PIP, 0, 80)`, **Hahn et al. 1995, PMID `8543884`**), pero puede desactivarse para estudiar cada falange aislada.

---

## 3. Los 3 Agarres Clínicos y Mapeo a las 5 Maniobras

| Agarre | Contacto digital | Ventaja clínica | Riesgo WRMSD |
| :--- | :--- | :--- | :--- |
| **1. Palmar Modificado** *(Recomendado)* | Cabezal anidado en la palma; 5 dedos envuelven con baja fuerza de pinza. | Distribuye carga a músculos grandes del antebrazo; muñeca neutra. | Bajo (óptimo para jornadas largas). |
| **2. Lápiz Bajo / Trípode** *(Anclaje meñique)* | Pulgar + Índice + Medio en cuello bajo; **Anular + Meñique apoyados en la piel**. | Precisión milimétrica en vascular/ecocardio; feedback táctil directo de la piel. | Moderado si el anclaje fuerza **desviación cubital `> 25°`** o hiperextensión del 5º MCP. |
| **3. Pinza Alta** *(Pinch Grip)* | Yemas de pulgar + índice + medio sujetan alto el mango sin apoyo palmar. | Visibilidad máxima del cabezal. | **Alto:** fatiga tenar, riesgo de síndrome de De Quervain y túnel carpiano. |

### Cómo reparte el cuerpo las 5 maniobras del transductor
- **Slide:** Hombro + Codo (traslación proximal) manteniendo la muñeca neutra.
- **Rotate:** Prono-supinación radiocubital del antebrazo (primaria) + ajuste fino del arco palmar.
- **Tilt:** Flexión/extensión de muñeca (acotada a zona segura `< 15–25°`; ángulos mayores reclutan codo/hombro).
- **Rock:** Desviación radial/cubital controlada de muñeca (con alerta roja WRMSD si supera `25°`).
- **Compress:** Empuje axial alineado desde antebrazo/hombro + asiento automático de meñique/hipotenar sobre la `SurfaceField` sin penetración.

---

## 4. Semáforo ergonómico (`evaluateHandErgonomics` — RULA parcial + Keir 2007 + Coffin 2012)

**Qué partes de RULA (McAtamney & Corlett 1993, PMID `15676903`) SÍ se usan:**
- **Paso 3 (Muñeca):** postura de flexión/extensión (`1` neutra `≤ 1°`, `2` dentro de `0–15°` en zona segura, `3` `> 15°`) más `+1` si la desviación radial/cubital supera el umbral seguro de `25 mmHg` de **Keir et al. 2007 (PMID `17315846`)** (`-17.8°` radial / `+12.1°` cubital).
- **Paso 4 (Giro de muñeca / prono-supinación):** `1` en rango medio (`-55°..45°`), `2` cerca del límite de torsión.
- **Total parcial RULA muñeca + antebrazo:** `2..6`, mapeado a penalización base (`0 / 15 / 28 / 45 / 65`) y sumado a zonas proximales (`caution +8`, `risk +22`) y carga de pinza (`extraPinchStress`).

**Qué partes de RULA NO se usan (fuera de alcance del módulo mano-brazo):**
- **Grupo B completo:** postura de cuello, tronco y piernas.
- **Tabla C combinada** y puntuación global final `1–7` de cuerpo entero.
- **Carga/fuerza externa (kg)** y **puntuación de actividad muscular estática/repetitiva** (duración o repeticiones por minuto).

---

## 5. Perfiles antropométricos de operador (`OPERATOR_BONE_PROFILES`)

Configurable mediante `opts.operatorProfile` (por defecto `"promedio"`):

| Perfil | Húmero | Cúbito | Radio | Fuente y método |
| :--- | :-: | :-: | :-: | :--- |
| **`"promedio"`** *(por defecto)* | `29.5 cm` | `25.5 cm` | `24.4 cm` | Valores base del simulador (sin cambio). |
| **`"hombre"`** | `32.21 cm` | `27.78 cm` | `26.57 cm` | **Quddusi et al. 2026** (*Cureus*, PMID `42666922`, DOI `10.7759/cureus.113588`): `n = 500` varones adultos del sur de India (20–35 años, estatura media `173.5 cm`), medición percutánea con cinta métrica lado derecho. |

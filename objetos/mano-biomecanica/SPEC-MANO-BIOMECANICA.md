# SPEC · Biomecánica Articular de Mano, Muñeca, Antebrazo y Brazo (200%)

**Módulos:** `objetos/mano-biomecanica/` (`anatomia-y-rom.mjs`, `cinematica-mano.mjs`, `mano-mesh-builder.mjs`)  
**Referencias biomédicas:** A.I. Kapandji (*Fisiología Articular · Miembro Superior*), guías ergonómicas SDMS / Society of Radiographers / CDC-NIOSH para trastornos musculoesqueléticos en ecografistas (WRMSD).

---

## 1. Cadena cinemática completa (27+ Grados de Libertad anatómicos)

| Segmento / Articulación | Tipo anatómico | DoF | Rango fisiológico (ROM) | Zona ergonómica segura (WRMSD) | Rol en ecografía |
| :--- | :--- | :-: | :--- | :--- | :--- |
| **Hombro** *(Glenohumeral + Escapulotorácica)* | Enartrosis (3 ejes) | 3 | Flex `0–180°`, Ext `0–50°`, Abd `0–180°`, Rot Int/Ext `±85°` | Abducción **`< 30°`** | Traslada el transductor en **Slide** amplio y transmite peso corporal en **Compress**. |
| **Codo** *(Humerocubital)* | Bisagra (tróclea) | 1 | Flexión `0–145°` | `70°–110°` neutro | Ajusta alcance sagital sin elevar el hombro. |
| **Antebrazo** *(Radiocubital prox. + distal)* | Pivote (trocoide) | 1 | Pronación `-85°` a Supinación `+85°` | `-60°` a `+45°` (evitar pronación máxima sostenida `> 70°`) | Ejecuta **Rotate** del transductor: el **radio cruza helicoidalmente sobre el cúbito** fijo. |
| **Muñeca** *(Radiocarpiana + Mediocarpiana)* | Condílea (2 ejes) | 2 | Flex `0–80°`, Ext `0–70°`; Desv. Radial `0–20°`, Cubital `0–40°` | Flex/Ext **`< 15°`**; Desv. Rad/Cub **`< 25°`** | Ejecuta **Tilt** (flex/ext) y **Rock** (desv. radial/cubital). Exceder límites comprime el túnel carpiano. |
| **Arco Palmar Cubital** *(CMC 4º y 5º)* | Artrodia móvil | 1 | Ahuecamiento palmar `0–25°` | Libre | Adapta la palma al cuerpo del cabezal en el agarre palmar. |
| **Pulgar CMC** *(Trapeciometacarpiana)* | **Silla de montar** | 2+1 | Flex/Ext `0–50°`, Abd/Add `0–60°` + **pronación axial conjunta automática** | Evitar pinza fuerte sostenida | Aporta ~40% de la función manual; enfrenta la yema del pulgar al cabezal (oposición Kapandji). |
| **Pulgar MCP & IP** | Condílea / Bisagra | 2 | MCP `0–55°`, IP `0–80°` | Neutro-semiflex | Estabiliza la cara lateral/superior del cuello del transductor. |
| **Dedos 2–5 MCP** *(Índice, Medio, Anular, Meñique)* | Condílea (2 ejes) | 2 c/u | Flex `0–90°`, Abd/Add `±15°` | Semiflex `25–55°` | Envuelven el cabezal (D2–D3) o buscan contacto cutáneo (D4–D5). |
| **Dedos 2–5 PIP & DIP** *(Interfalángicas)* | Bisagra (1 eje) | 2 c/u | PIP `0–105°`, DIP `0–80°` | Acoplamiento natural | **Acoplamiento tendinoso SORL:** al flexionar PIP, el ligamento retinacular oblicuo espiral arrastra DIP con razón $\theta_{\text{DIP}} \approx 0.67\,\theta_{\text{PIP}}$. |

---

## 2. Mecánicas fisiológicas clave modeladas

1. **Cruce real Radio sobre Cúbito en Prono-Supinación:**
   - El **cúbito** permanece alineado desde el olécranon (codo) hasta la estiloides cubital (lado meñique de la muñeca).
   - El **radio** nace lateral en la cabeza radial y en **pronación (`-85°`)** su extremo distal rota alrededor de la cabeza cubital pasando por delante hacia el lado medial, arrastrando consigo el carpo y el pulgar.
2. **Oposición conjunta del Pulgar (Silla de montar CMC):**
   - La geometría recíproca trapecio-metacarpiana produce una rotación axial automática (pronación del 1º metacarpiano):
     $$\theta_{\text{pron,CMC}} \approx 0.55\,\theta_{\text{abd,CMC}} + 0.35\,\theta_{\text{flex,CMC}}$$
3. **Acoplamiento flexor PIP–DIP (SORL):**
   - Configurable pieza por pieza: cuando está activado, flexionar la interfalángica proximal arrastra fisiológicamente la distal (`DIP = clamp(0.67 * PIP, 0, 80)`), pero puede desactivarse para estudiar cada falange aislada.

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

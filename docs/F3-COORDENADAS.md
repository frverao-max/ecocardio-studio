# Sistema de Coordenadas Común · Fase 3 (`F3-01`)

Documento de referencia que inventaría todas las fuentes anatómicas existentes en `ecocardio-studio` y formaliza el **Sistema de Coordenadas Común Eco Corazón (SCC-EC)**.

---

## 1. Inventario de fuentes anatómicas existentes

| Fuente / Carpeta | Contenido | Origen | Unidades | Sistema de coordenadas | Licencia / Atribución |
|---|---|---|---|---|---|
| `assets/atlas-nih-v1.3/` | 18 mallas cardíacas (`lv`, `rv`, `la`, `ra`, `septum`, `papillary`, `aorta`, `desc_aorta`, `pulmonary`, `pulmonary_veins`, `svc`, `ivc`, `coronaries`, `cardiac_veins`, `mitral`, `tricuspid`, `aortic_valve`, `pulmonary_valve`) · 137.684 vértices / 273.918 triángulos | **Real** — NIH HuBMAP Human Reference Atlas v1.3 (Visible Human Male) | `cm` | `+X` izquierda del paciente (`patient_left`), `+Y` superior (`superior_head`), `+Z` anterior (`anterior_chest`) | **CC BY 4.0** · Kristen Browne et al. (NIH / HuBMAP), DOI `10.48539/HBM564.WKNG.249` |
| `assets/thorax-angiotac/` | 4 mallas torácicas/hepáticas (`sternum`, `costal_cartilage`, `ribs`, `liver`) · 27.227 vértices / 55.553 triángulos | **Real** — reconstrucción AngioTAC extraída de `frverao-max/atlas-svm` | `cm` | Registrado a NIH HRA v1.3 con escala uniforme `0.90` y traslación `(-0.35, +4.45, -1.65) cm` (ver `assets/thorax-angiotac/manifest.json`) | Propiedad / material docente de la autora (`frverao-max/atlas-svm`) |
| `anatomy-atlas-v2/` | 252 estructuras distribuidas en 5 JSON (`heart-great-vessels-anchors`, `liver-complete-vasculature`, `neck-brachial-plexus`, `right-arm-shoulder`, `systemic-arteries-veins`) + 12 cortes ecográficos base | **Híbrido** — 18 mallas reales **A** (NIH) + 4 externas **A-ext** (AngioTAC) + 234 reconstrucciones paramétricas **B** | `cm` | Tronco en marco NIH (`cm`); brazo derecho en marco local (`-X` radial, `+X` cubital, `+Y` proximal, `+Z` volar) unido mediante `shoulderToTrunkTransform = [-13, -21, 0] cm` | Ver `anatomy-atlas-v2/README.md` (A: CC BY 4.0; A-ext: `atlas-svm`; B: prototipo educativo sin calibración clínica) |
| `src/mesh-builders.js` | Tórax paramétrico (piel, parrilla costal, esternón), almohadilla cervical, vasos superficiales compresibles (VYI, ACC), pericardio y lóbulo hepático auxiliar | **Paramétrica** — prototipo educativo | `cm` | `+X` izquierda del paciente, `+Y` superior, `+Z` anterior | Código del repositorio `ecocardio-studio` |
| `src/right-arm-anatomy.js` | Extremidad superior derecha en supinación (~43 cm: brazo distal, codo, antebrazo, muñeca, mano derecha con pulgar lateral) | **Paramétrica** — basada en referencias docentes (Netter 5.ª Ed., láminas 400–437) | `cm` | Marco local del brazo: `-X` lateral/radial, `+X` medial/cubital, `+Y` proximal, `-Y` distal, `+Z` anterior/volar | Código del repositorio `ecocardio-studio` |

---

## 2. Sistema de Coordenadas Común Eco Corazón (SCC-EC)

Se adopta como único marco canónico el mismo de **NIH HuBMAP HRA v1.3**:

- **Unidades:** centímetros (`cm`).
- **Origen:** centro anatómico cardíaco de referencia NIH HuBMAP HRA v1.3 (`[0, 0, 0] cm`).
- **Ejes (mano derecha):**
  - `+X`: izquierda del paciente (`patient_left`).
  - `+Y`: superior / craneal (`superior_head`).
  - `+Z`: anterior / ventral (`anterior_chest`).

### Transformaciones exactas hacia SCC-EC

1. **Atlas NIH (`assets/atlas-nih-v1.3/`):** identidad ($p_{\text{SCC}} = p_{\text{NIH}}$).
2. **Tórax e hígado AngioTAC (`assets/thorax-angiotac/`):** ya almacenados en SCC-EC en `thorax-angiotac.bin.gz`. Para coordenadas crudas originales de `atlas-svm`:
   $$p_{\text{SCC}} = 0.90 \cdot p_{\text{raw}} + (-0.35,\ +4.45,\ -1.65)\ \text{cm}$$
3. **Tronco `anatomy-atlas-v2/` y `src/mesh-builders.js`:** identidad ($p_{\text{SCC}} = p_{\text{trunk}}$).
4. **Brazo derecho (`right-arm-shoulder.json` y `src/right-arm-anatomy.js`):**
   $$p_{\text{SCC}} = p_{\text{arm}} + (-13,\ -21,\ 0)\ \text{cm}$$
   Inversa exacta:
   $$p_{\text{arm}} = p_{\text{SCC}} - (-13,\ -21,\ 0)\ \text{cm}$$

> [!NOTE]
> Las distancias numéricas de separación entre estructuras en SCC-EC que derivan de modelos paramétricos **B** o del registro `0.90 / (-0.35, 4.45, -1.65)` se documentan como **`PENDIENTE DE VERIFICAR`** frente a mediciones de cohorte anatómica publicada cuando no cuentan con cita PMID verificada. El **ordenamiento anatómico cardinal** (lateralidad izquierda/derecha, anterior/posterior, superior/inferior) y la ausencia de colisiones cruzadas brazo↔corazón sí quedan comprobados automáticamente por `tests/f3-anatomia-exacta.test.mjs`.

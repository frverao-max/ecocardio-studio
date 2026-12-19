# Anatomy Atlas V2 · Integración Aislada y Banco de Verificación (`ecocardio-studio`)

Módulo aislado para auditar y verificar visual, geométrica y ecográficamente los **252 registros** del contrato `PAQUETE_ANATOMIA_PARA_ANTIGRAVITY.md` (Secciones 1–5) junto a las **4 mallas torácicas/hepáticas de referencia AngioTAC**, utilizando directamente los motores existentes de `ecocardio-studio`:

- **Motor 3D WebGL2:** `../src/webgl3d.js` (`Viewport3D`)
- **Motor 2D B-Mode y Doppler Color BART:** `../monitor-ecografia-real/bmode-engine.mjs` (`BModeUltrasoundEngine`)
- **Transductores 3D y geometría de haz:** `../transductor/transductor-model.mjs` y `../lib/probe-geometry.mjs`

Los archivos núcleo de `ecocardio-studio` (`src/*`, `index.html`) permanecen intactos mientras el desarrollo continúa aislado en `anatomy-atlas-v2/`.

## Uso del Banco Interactivo

Abrir `anatomy-atlas-v2/index.html` desde un servidor HTTP local o GitHub Pages:

- Selector de **24 planos de adquisición**:
  - **12 cortes originales B** (`data/ultrasound-cross-sections.json`)
  - **2 variantes oblicuas verificadas** (`supraclavicular_oblique` y `ruq_oblique`, recuperando 6/6 objetivos)
  - **8 ventanas cardíacas de referencia** (Lab 15 · `../data/acoustic-windows.json`)
  - **2 apoyos subcostales de reposo** (`subx_4c_lab`, `subx_ivc_lab`)
- **Distinción estricta Procedencia A vs B**:
  - **18 mallas cardíacas A** resueltas desde el activo auditado NIH HuBMAP HRA v1.3 (`../assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz`, 137,684 vértices / 273,918 triángulos), excluyendo los marcadores auxiliares de 0.01 cm.
  - **4 mallas externas A-ext** (`thorax_sternum`, `thorax_costal_cartilage`, `thorax_ribs`, `thorax_liver`, 27,227 vértices / 55,553 triángulos).
  - **234 reconstrucciones paramétricas B** generadas con `builders/mesh.mjs` (20,506 vértices / 40,512 triángulos) + cáscara externa de luz única para rasterización par-impar en B-Mode 2D y Doppler Color BART.
- **Control en vivo de discrepancias documentadas**:
  - Corrección alternable en memoria de los **5 vectores Doppler venosos invertidos** (`retro_ivc`, `ivc_intrathoracic`, `svc_intrathoracic`, `splenic`, `smv`) con proyección axial 3D `dot(vFlow, beamDir)`.
  - Separación de luz biliar anecoica sin flujo para los **17 perfiles biliares/vesícula** y clasificación pleural (`pleural_dome`, Z = 0.0004 MRayl).
  - Modo **Marco nativo del corte** vs **Cuerpo unificado** (`shoulderToTrunkTransform`: `-13, -21, 0` cm) para auditar intrusiones cruzadas entre brazo y tronco.

## Verificación Matemática Reproducible

Ejecutar desde la raíz de `ecocardio-studio`:

```bash
node anatomy-atlas-v2/audit/verify_full_contract.mjs
```

El reporte completo se guarda en `anatomy-atlas-v2/audit/verification-report-ecocardio.json`.

## Atribución y Licencias

- **Mallas cardíacas (Procedencia A):** Kristen Browne et al., NIH HuBMAP Human Reference Atlas v1.3 (Visible Human Male), licencia CC BY 4.0 (`https://doi.org/10.48539/HBM564.WKNG.249`). Ver `assets/atlas-attribution.md`.
- **Tórax AngioTAC e hígado de referencia (Procedencia A-externa):** `../assets/thorax-angiotac/ATTRIBUTION.md`.
- **Reconstrucciones paramétricas, perfiles acústicos y Doppler (Procedencia B):** prototipo educativo sin calibración clínica.

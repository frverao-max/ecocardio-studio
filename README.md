# Eco Corazón · Base de Conocimiento e Infraestructura Reutilizable

Infraestructura ordenada, modular y verificada con toda la información anatómica, fisiológica, física y clínica extraída y auditada de **EcoCardio Studio v1.8.1** — lista para construir cualquier nuevo simulador (por ejemplo, estilo **Mindray**) sin arrastrar código legado ni UI acoplada.

> Ver análisis completo, hallazgos y brechas clínicas en [`AUDIT_REPORT.md`](./AUDIT_REPORT.md).

## Estructura del repositorio

```text
ecocorazon-knowledge/
├── README.md                              # Este índice
├── AUDIT_REPORT.md                        # Auditoría técnica y clínica completa (qué es real vs. sintético y qué mejorar)
├── assets/
│   └── atlas-nih-v1.3/
│       ├── ATTRIBUTION.md                 # Licencia CC BY 4.0 (NIH HuBMAP HRA v1.3 · Visible Human Male)
│       ├── format-spec.md                 # Especificación binaria exacta y sistema de coordenadas (cm)
│       ├── manifest.json                  # Inventario verificado de 18 mallas (137,684 vértices · 273,918 triángulos · SHA-256)
│       ├── hra-cardiac-atlas.glb          # Atlas 3D estándar glTF 2.0 (6.30 MB) listo para Three.js / WebGL / Blender
│       └── hra-cardiac-atlas.bin.gz       # Atlas 3D compacto cuantizado (1.21 MB) para carga web ultrarrápida
├── data/
│   ├── anatomy-catalog.json               # 19 estructuras (18 NIH + hígado), ecogenicidad, impedancia, grupos y colores
│   ├── landmarks-and-flows.json           # 10 hitos anatómicos 3D calibrados (cm) + 4 regiones/vectores de flujo Doppler
│   ├── acoustic-windows.json              # 8 ventanas ETT (PLAX, PSAX Ao/MV/PM, A4C, A5C, Subx 4C/VCI) con poses 3D exactas
│   ├── clinical-protocols.json            # Guías clínicas por ventana, valores normales y presets (D_TSVI, VTI, Estenosis, Modo M)
│   ├── clinical-scenarios.json            # 4 escenarios clínicos (Normal, Bajo gasto/PLR, Estenosis aórtica, FA) + umbrales
│   ├── cardiac-cycle-phases.json          # 9 hitos de fase del ciclo cardíaco (ED..Sístole auricular) con tips de medición
│   └── ultrasound-defaults.json           # Constantes físicas (c = 1540 m/s, atenuación, PRF/FPS, TGC, DR, sonda y cámara)
├── specs/
│   ├── 01-cardiac-physiology-wiggers.md   # Ecuaciones de Wiggers, ECG II y cinemática de las 4 válvulas (40–140 lpm)
│   ├── 02-biomechanics-deformation.md     # Deformación 3D no rígida de las 18 mallas NIH (radial, twist, TAPSE/MAPSE)
│   ├── 03-ultrasound-physics-slicing.md   # Corte geométrico plano-malla, física pulso-eco y perillas (knobology)
│   └── 04-doppler-and-hemodynamics.md     # Doppler Color/PW/CW, aliasing, ángulo θ, Bernoulli 4v², VTI→VS→GC y PLR
└── lib/
    ├── decode-atlas.mjs                   # Decodificador ESM sin dependencias para hra-cardiac-atlas.bin.gz
    ├── cardiac-cycle.mjs                  # Motor ESM puro de fisiología Wiggers + ECG + 4 válvulas
    ├── probe-geometry.mjs                 # Motor ESM puro de poses 3D de sonda y proyección mundo ↔ plano 2D
    └── hemodynamics.mjs                   # Motor ESM puro de física acústica, aliasing, Bernoulli, VTI→VS→GC y PLR
```

## Cómo reutilizar en un nuevo proyecto

1. **Cargar el corazón 3D real:** usa `assets/atlas-nih-v1.3/hra-cardiac-atlas.glb` directamente con `GLTFLoader` (Three.js) o carga `hra-cardiac-atlas.bin.gz` con `lib/decode-atlas.mjs`.
2. **Importar datos declarativos:** consume los JSON de `data/` para poblar ventanas, protocolos clínicos, valores de referencia y propiedades acústicas sin duplicar constantes.
3. **Importar lógica pura sin UI:** importa directamente `lib/cardiac-cycle.mjs`, `lib/probe-geometry.mjs` y `lib/hemodynamics.mjs` (ES Modules estándar, 0 dependencias).
4. **Revisar brechas antes de diseñar v2:** consulta la sección 2.B de `AUDIT_REPORT.md` para planificar mejoras (respiración en VCI, patologías reflejadas en geometría 3D, vistas A2C/A3C, consola Mindray).

## Licencia y atribución
- **Anatomía 3D (`assets/atlas-nih-v1.3/`):** NIH HuBMAP Human Reference Atlas v1.3 (*Visible Human Male Heart & Blood Vasculature*, Kristen Browne et al.) bajo **CC BY 4.0**.
- **Alcance:** material estrictamente educativo y de simulación; no sustituye un ecógrafo ni criterio clínico.

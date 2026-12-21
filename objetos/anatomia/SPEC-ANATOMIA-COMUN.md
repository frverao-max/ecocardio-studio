# SPEC · Coordenadas Anatómicas Comunes (`F3-A03`)

## Ficha Patrón Eco Corazón

- **ID:** `F3-A03`
- **Fase:** F3 — Anatomía exacta
- **Clasificación:** `3` (construir conocida — registro y verificación en marco común)
- **Archivo:** `objetos/anatomia/coordenadas-comunes.mjs` (puro, sin DOM)
- **Prueba:** `tests/f3-anatomia-exacta.test.mjs`

### Función Real (Anatomía / Registro)
Unificar corazón (NIH HuBMAP HRA v1.3, CC BY 4.0), caja torácica e hígado (AngioTAC `frverao-max/atlas-svm`), estructuras vasculares/viscerales/pulmonares (`anatomy-atlas-v2/`, 252 registros) y brazo derecho (`shoulderToTrunkTransform = [-13, -21, 0] cm`) en el marco común **SCC-EC** (`cm`, `+X` izquierda del paciente, `+Y` superior, `+Z` anterior).

### Función en Código
- Entradas: manifiestos `assets/atlas-nih-v1.3/manifest.json`, `assets/thorax-angiotac/manifest.json` y los 5 JSON de `anatomy-atlas-v2/data/`.
- Salidas:
  - `COMMON_FRAME`: definición canónica del marco SCC-EC.
  - `armToTrunkCm(pt)` / `trunkToArmCm(pt)`: transformación exacta reversible brazo ↔ tronco (`cm`).
  - `angioTacToCommonCm(pt)`: registro desde AngioTAC crudo hacia SCC-EC (`cm`).
  - `loadCommonAnatomyCatalog(repoRoot)`: catálogo consolidado de mallas reales y registros paramétricos en SCC-EC.
  - `getStructureBoundsCommon(catalog, id)`: caja envolvente `{ min, max, center }` y tamaño en `cm`.
  - `centerDistanceCm(a, b)` y `aabbSeparationCm(a, b)`: distancias euclidianas en `cm`.
  - `verifyAnatomicalRelations(catalog)`: verificación automática de lateralidad, relación anteroposterior, craneocaudal, holgura retroesternal, contigüidad hígado–VCI y no colisión brazo–corazón.

### Relaciones anatómicas verificadas y pendientes

| Relación | Criterio en SCC-EC | Fuente / Estado |
|---|---|---|
| `lv` a la izquierda de `ra` | `lv.center.x > ra.center.x` | Anatomía humana estándar + atlas real NIH HRA v1.3 (CC BY 4.0) |
| `rv` anterior a `la` y `desc_aorta` | `rv.center.z > la.center.z > desc_aorta.center.z` | Anatomía humana estándar + atlas real NIH HRA v1.3 |
| `aorta` superior a `lv` | `aorta.center.y > lv.center.y` | Anatomía humana estándar + atlas real NIH HRA v1.3 |
| `ivc` inferior y derecha respecto a `lv` | `ivc.center.y < lv.center.y` y `ivc.center.x < lv.center.x` | Anatomía humana estándar + atlas real NIH HRA v1.3 |
| `sternum` anterior a `rv` y `la` | `sternum.center.z > rv.center.z > la.center.z` | AngioTAC `atlas-svm` registrado a NIH HRA v1.3 (`ATTRIBUTION.md`) |
| Holgura retroesternal `~1.65 cm` | Registrada en `assets/thorax-angiotac/ATTRIBUTION.md` | `PENDIENTE DE VERIFICAR` contra serie TAC normativa publicada |
| `liver` inferior a corazón y contiguo a `ivc` | `liver.center.y < lv.center.y` y `aabbSeparationCm(liver, ivc) === 0` | AngioTAC `atlas-svm` + NIH HRA v1.3 |
| Brazo derecho sin intrusión cardíaca | `aabbSeparationCm(arm, heart) > 0` con `shoulderToTrunk = [-13, -21, 0]` | Contrato `anatomy-atlas-v2` (valor `[-13, -21, 0]` paramétrico: `PENDIENTE DE VERIFICAR`) |

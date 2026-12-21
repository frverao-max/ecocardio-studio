# 09 · Anatomía Real de Tórax y Corazón (SCC-EC, NIH, Atlas V2 y Visor 3D)

## 1. Propósito clínico y educativo
Integrar mallas anatómicas reales (**corazón NIH HRA v1.3**, **AngioTAC `atlas-svm`** y el banco de **252 estructuras `anatomy-atlas-v2/`**) dentro de un único **Sistema de Coordenadas Común (SCC-EC)** y permitir explorarlas libremente en un **Visor 3D estilo Blender** (órbita, paneo, zoom, vistas fijas, aislar, ocultar y transparentar).

## 2. Fuentes reales e integridad
- **Corazón real NIH HRA v1.3:** `assets/atlas-nih-v1.3/` (licencia **CC BY 4.0**), integridad verificada por **SHA-256**.
- **Banco anatómico 252 estructuras:** `anatomy-atlas-v2/` (auditorías Python + contrato JS: `0` brechas > `0.5 mm`).
- **Pendiente:** validación clínica final de proporciones individuales (`docs/PENDIENTES.md`).

## 3. Convención matemática SCC-EC (`docs/F3-COORDENADAS.md`)
- Unidades: **centímetros (cm)**.
- Ejes del paciente: **`+X`** izquierda del paciente · **`+Y`** superior (cefálico) · **`+Z`** anterior.
- Transformación brazo ↔ tronco mediante matriz `4×4` en orden *column-major* (`shoulderToTrunkTransform`).

## 4. Código, archivos y pruebas
- `objetos/anatomia/coordenadas-comunes.mjs` y `SPEC-ANATOMIA-COMUN.md`
- `lib/decode-atlas.mjs`
- `visor-3d/camara-blender.mjs`, `visor-3d/aislar-estructuras.mjs`, `visor-3d/index.html`
- **Pruebas:** `tests/f3-anatomia-exacta.test.mjs` (`4/4`), `tests/f4-visor-3d.test.mjs` (`5/5`), `anatomy-atlas-v2/audit/verify_full_contract.mjs` y `verify_anatomy_continuity.py`.

## 5. Traductor visual
Las mallas decodificadas se renderizan sobre `Viewport3D` (`src/webgl3d.js`) aplicando visibilidad/opacidad por estructura desde `aislar-estructuras.mjs`.

## 6. Errores históricos corregidos y aprendizajes
- **Antes (`F3-A03`):** la transformación brazo↔tronco asumía vector simple en vez de matriz `4×4` *column-major*. **Fix:** soporte matricial completo en `coordenadas-comunes.mjs`.

## 7. Cómo reutilizar
Todo módulo nuevo que coloque sondas, agujas o cortes sobre el paciente debe expresar sus poses en **SCC-EC** para alinearse automáticamente con corazón, pulmones, costillas, hígado y VCI.

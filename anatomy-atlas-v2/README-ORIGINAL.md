# Anatomy Atlas V2

Prototipo educativo modular para revisión anatómica y adaptación futura al motor del simulador. Las coordenadas están en centímetros y los archivos core permanecen intactos.

## Procedencia

- A — 18 referencias de mallas HRA locales, manifiesto y archivo GLB incluidos en assets. Licencia declarada CC BY 4.0; consultar atlas-attribution.md. Las centerlines de estas entradas son marcadores auxiliares, no reconstrucciones de las mallas.
- B — geometrías paramétricas originales inspiradas por anatomía regional. Radios y amplitudes son parámetros de trabajo, sin calibración clínica.
- Observación directa en Visible Body Atlas de anatomía humana 2026. Vista Carótida y yugular: relación yugular-subclavia, vasos profundos a clavícula y tránsito hacia axila. Vista Circulación hepática: lóbulo derecho dominante, vesícula inferior, riñón derecho posterior-inferior, VCI posterior y selección individual IVa. El esqueleto completo confirmó el orden hombro, húmero, codo, radio/cúbito, muñeca y mano. La aplicación no proporcionó coordenadas métricas ni exportación de mallas durante la inspección.
- Referencia del plexo: https://pmc.ncbi.nlm.nih.gov/articles/PMC6290743/
- Referencia hepática: https://pmc.ncbi.nlm.nih.gov/articles/PMC8248309/
- HRA: https://doi.org/10.48539/HBM564.WKNG.249

## Integración

Los JSON contienen perfiles centro-radiales. Los builders reciben el objeto JSON y devuelven arrays tipados, metadatos y límites. Importar buildStructure para una pieza o buildAtlas/buildNeckPlexus/buildLiverVasculature/buildVascularTree para un conjunto. Las 18 entradas asset-reference necesitan el importador glTF existente y la correspondencia assetMeshId, evitando reconstruirlas mediante los perfiles auxiliares.

La matriz shoulderToTrunkTransform está en orden column-major. Es una traslación provisional (-13,-21,0) cm, elegida para hacer coincidir la anatomía paramétrica en el hombro; falta verificarla contra right-arm-anatomy.js original. Las conexiones parentAnchorId representan coincidencia de ejes. Actualmente los tubos conservan sus paredes y luces independientes; la unión booleana/manifold de bifurcaciones está pendiente. Cada lumen tiene dos superficies anulares. Para B-mode, aplicar prioridad de materiales y reglas de composición del motor existente.

El impedancia acústica se expresa en MRayl; Doppler en cm/s, convención BART. Todos los perfiles fisiológicos son valores sintéticos. Los 12 planos son propuestas de adquisición, con orientación y campo en cm; no se ha contrastado su aspecto en el monitor.

## Auditoría

Ejecutar desde la raíz del proyecto:

```bash
python anatomy-atlas-v2/audit/verify_anatomy_continuity.py
node --check anatomy-atlas-v2/builders/mesh.mjs
```

El informe JSON identifica discontinuidades en enlaces declarados, errores numéricos, proximidades conservadoras entre hueso y vaso y cobertura axial aproximada. No equivale a intersección de mallas ni certificación clínica. Falta registrar los cuatro ostia pulmonares, conexiones en malla de vasos cardíacos y las variantes de drenaje; se necesita revisar las geometrías regionales, completar las fusiones del plexo, comprobar todas las conexiones de retorno y calibrar distancias en el atlas original. Los modelos de segmentos son aproximaciones volumétricas y no constituyen partición exhaustiva del hígado.
## Ampliación prioritaria

La revisión ampliada contiene 252 entradas, incluidas la aorta ascendente y el arco, ramas coronarias, seno coronario, las cuatro venas pulmonares diferenciadas, tronco y ramas pulmonares, VCS y VCI intratorácicas, segmentos hepáticos con ramas arteriales y biliares, venas hepáticas principales y accesorias, sistema portal, vesícula y conductos. Los nuevos trayectos son reconstrucciones B; las conexiones de sus perfiles con los orificios de las mallas HRA requieren registro y unión topológica explícitos.

# `superficie-torax/` — Reconocimiento de Superficie Torácica y Física Anatómica

Módulo dedicado de `ecocardio-studio` encargado de **reconocer la superficie 3D real del tórax** a partir del AngioTAC (`sternum`, `costal_cartilage`, `ribs`), simular la **física anatómica de la pared torácica** (piel, tejido subcutáneo, espacios intercostales compresibles vs hueso rígido incompresible y respiración costal) y servir de base física exacta para el acople y los movimientos del transductor (`tx`).

## Archivos del módulo

| Archivo | Función |
| :--- | :--- |
| [`SPEC-SUPERFICIE-TORAX.md`](./SPEC-SUPERFICIE-TORAX.md) | Especificación matemática, diagnóstico del problema original y arquitectura en 2 fases (Fase 1: superficie y física anatómica; Fase 2: optimización avanzada del `tx`). |
| [`thorax-surface-field.mjs`](./thorax-surface-field.mjs) | Motor de reconocimiento de superficie 3D, mapa físico-anatómico por capas (hueso / cartílago / espacio intercostal / subcostal), raycast, proyección ortogonal, acoplamiento respiratorio y solver de contacto pared–transductor. |

## Sistema de coordenadas (cm)

- `+X`: izquierda del paciente
- `+Y`: superior / craneal (cabeza)
- `+Z`: anterior (pecho)
- Eje cilíndrico anatómico calibrado al AngioTAC: `CX = -1.10 cm`, `CZ = -1.50 cm`.

## API principal (`ThoraxSurfaceField`)

- `fitFromAngioTacMeshes({ sternum, costal_cartilage, ribs })`: ajusta el campo de superficie y el mapa óseo/intercostal a los meshes reales del AngioTAC.
- `buildFittedSkinMesh()`: construye una malla de piel anatómica adherida a la parrilla costal real (sin huecos artificiales).
- `evaluateAt(theta, y, insp01)`: devuelve punto en piel, normal exterior, tangentes, espesor hasta hueso y clasificación tisular.
- `projectPoint(worldPt, insp01)`: proyecta cualquier punto 3D sobre la superficie torácica real (con distancia con signo).
- `raycastSurface(origin, dir, insp01)`: halla la intersección exacta de un rayo con la piel torácica (para asentar ventanas acústicas sin enterrar ni despegar la sonda).
- `solveProbeOnThorax(basePose, moves, probeSpec, insp01)`: desliza el transductor siguiendo la curvatura real del tórax, aplica tope óseo en compresión y calcula acoplamiento acústico del lente.
- `applyThoraxSkinDeformation(skinStructure, contact, insp01)`: deforma la piel torácica con expansión respiratoria acoplada e indentación local física bajo el transductor.

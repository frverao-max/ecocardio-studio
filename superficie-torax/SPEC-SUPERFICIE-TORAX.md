# Especificación Técnica: Reconocimiento de Superficie Torácica y Física Anatómica (`superficie-torax/`)

## 1. Problema identificado

En la arquitectura previa de `ecocardio-studio`:
1. La piel del tórax (`buildThoraxSurfaceStructures`) era únicamente una **malla visual paramétrica** desacoplada del AngioTAC real (generando huecos de hasta 3.5 cm en el tórax superior y desajustes en la zona apical).
2. El motor **no reconocía la superficie 3D del tórax**: no existía una consulta de punto de contacto, normal exterior ni espesor real hasta las costillas/esternón.
3. Las ventanas acústicas (`PLAX`, `PSAX`, `A4C`, `A5C`, `SUBX`) usaban offsets fijos (`z = 8.85`, `chestPullCm`), provocando que en la zona apical el transductor y el pin quedaran parcialmente enterrados dentro de las costillas y cartílagos.
4. Al deslizar (`Slide`) o comprimir (`Compress`), el transductor se desplazaba sobre un **plano tangente rígido**, atravesando las costillas o despegándose al aire en lugar de recorrer la curvatura real del pecho y respetar la rigidez ósea.

---

## 2. Arquitectura de solución (2 Fases)

### Fase 1 — Reconocimiento de superficie y física anatómica del tórax (`superficie-torax/`)

1. **Campo de superficie cilíndrico-anatómico ajustado al AngioTAC (`96 × 72`)**
   - Parametrizado alrededor del eje torácico real (`CX = -1.10 cm`, `CZ = -1.50 cm`), cubriendo `theta ∈ [-1.50, +1.50] rad` y `y ∈ [-13.6, +13.0] cm`.
   - Proyecta los vértices reales de `sternum`, `costal_cartilage` y `ribs` para obtener la envolvente esquelética exterior `skeletalR(theta, y)`.
   - Construye la envolvente continua de tejidos blandos (`envelopeR >= skeletalR`) puenteando los espacios intercostales y moldeando la depresión epigástrica subcostal (`y < -5.2 cm`).
   - Suma el espesor anatómico de dermis + tejido subcutáneo + plano muscular superficial (`0.62–0.88 cm`), garantizando piel adherida sin huecos artificiales ni penetración costal.

2. **Mapa físico-anatómico por capas**
   Cada punto `(theta, y)` de la superficie expone sus propiedades biomecánicas y acústicas reales:

   | Zona anatómica | Rigidez (`stiffness01`) | Compresión máx. (`maxCompressCm`) | Calidad de ventana acústica | Comportamiento físico |
   | :--- | :---: | :---: | :---: | :--- |
   | **Espacio intercostal** (`intercostal`) | `0.26` | `0.62 cm` | `0.96` (óptima) | Tejido blando compresible; paso limpio del haz ultrasónico. |
   | **Epigastrio / Subxifoideo** (`subcostal`) | `0.18` | `0.85 cm` | `0.94` (ventana hepática) | Pared abdominal blanda que cede para angular bajo el xifoides. |
   | **Cartílago costal** (`cartilage`) | `0.62` | `0.38 cm` | `0.58` (parcial) | Semirrígido; atenuación parcial y compresión limitada. |
   | **Costilla** (`rib`) | `0.95` | `0.22 cm` | `0.08` (sombra) | Hueso cortical rígido: tope mecánico y sombra acústica posterior. |
   | **Esternón** (`sternum`) | `0.98` | `0.18 cm` | `0.05` (sombra) | Hueso superficial con mínimo panículo adiposo; tope inmediato. |

3. **Acoplamiento respiratorio en cadena cerrada**
   - Replica exactamente la cinemática *pump-handle* + *bucket-handle* de `applyThoraxRespiration` para que la piel ajustada, las consultas de superficie y la posición del transductor asciendan y se expandan en sincronía 1:1 con la parrilla costal.

4. **Asiento real de ventanas acústicas y pines 3D**
   - `raycastSurface` proyecta cada ventana cardíaca desde el objetivo anatómico interno hacia afuera (`-beamDir`) hasta intersectar la superficie cutánea real, preservando el plano de corte clínico exacto mientras asienta la huella del transductor 100% sobre la piel.

5. **Solver físico de contacto pared–transductor (`solveProbeOnThorax`)**
   - **Deslizamiento geodésico sobre la superficie curva**: integra `slideX`/`slideY` en subpasos adheridos a la piel con transporte paralelo del marco local, siguiendo la normal anatómica en cada punto del pecho.
   - **Tope óseo real en compresión**: limita la indentación efectiva al menor valor entre la elasticidad local del tejido y el margen libre hasta el periostio (`boneClearanceCm - 0.14 cm`).
   - **Verificación de bordes del lente**: calcula `contactRatio01` y `airGapMm`, evitando que los bordes del cristal atraviesen hueso cortical bajo `Tilt`/`Rock` pronunciados.

---

### Fase 2 — Optimización avanzada de los movimientos del `tx` (próximo paso)

Apoyándose directamente en `ThoraxSurfaceField` y en [`transductor/SPEC-TRANSDUCTOR-MECANICA.md`](../transductor/SPEC-TRANSDUCTOR-MECANICA.md):
- Deslizamiento seleccionable **Anatómico vs Local de sonda (In-plane / Out-of-plane)** con transporte geodésico continuo entre ventanas (`Paraesternal ↔ Apical ↔ Subxifoidea`).
- Línea central de orientación sincronizada (transductor 3D + eje del haz + monitor 2D).
- Acoplamiento directo de `airGapMm` y `contactRatio01` con pérdida lateral de contacto (dropout aéreo) en el motor B-mode 2D.
- Asistente ergonómico de encaje intercostal ("snapping suave a espacio intercostal" opcional) y nivelación rápida (`Tilt = 0°`, `Rock = 0°`).

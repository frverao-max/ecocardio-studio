# Créditos y licencia — Malla 3D de mano (FCO LAB → Eco Corazón)

- **Obra original:** *Hand Model Base Mesh* — **3Dimentional** (`https://sketchfab.com/insectscorch`)
- **Fuente:** https://sketchfab.com/3d-models/hand-model-base-mesh-329adc60f55144ef95d08b8867453db3
- **Licencia:** **CC BY 4.0** — https://creativecommons.org/licenses/by/4.0/
- **Hash SHA-256 original (registrado en cabecera de `fco-hand.bin`):** `a5b01542f413d1058548839ac77a18ad82969440b5d18142d12bb3109bb78f18`
- **Archivo binario:** `fco-hand.bin` (708,172 bytes · 29,489 vértices · 58,880 triángulos · cabecera JSON de 1,024 bytes + `Float32` XYZ en mm + `Uint16` índices).

## Adaptaciones realizadas
1. **FCO LAB 1.15:** reorientación, unión de superficies, eliminación de contorno auxiliar, subdivisión Loop (×3) y segmentación regional (`pulgar`, `índice`, `medio`, `anular`, `meñique`, `palma`, `muñeca`), más el algoritmo de pivotes/pesos del pulgar (`pulgar.mjs`) y dedos (`viewer.js`).
2. **Eco Corazón (`M-PRO-5`):** importación sin dependencias (sin Three.js) en `objetos/mano-biomecanica/fco-hand-skin.mjs`, inversión de quiralidad y winding para mano derecha/izquierda, normales suaves en sitio y articulación en tiempo real guiada por los ángulos biomecánicos e IK de `M-PRO-1..4`.

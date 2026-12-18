# Especificación del Formato Binario `hra-cardiac-atlas.bin.gz`

## Sistema de coordenadas
- **Unidades:** centímetros (`cm`).
- **Ejes anatómicos (marco paciente):**
  - `+X`: izquierda del paciente
  - `+Y`: superior (cabeza)
  - `+Z`: anterior (pared torácica anterior)

## Estructura binaria (Little-Endian, tras descomprimir GZIP)
1. **Cabecera global:**
   - `uint32` `meshCount` (= `18`)
2. **Por cada malla (`0 .. meshCount - 1`):**
   - `uint8` `nameLen`: longitud en bytes del identificador UTF-8 (ej. `lv`, `rv`, `mitral`, `aortic_valve`).
   - `byte[nameLen]` `nameUtf8`: identificador que enlaza con `data/anatomy-catalog.json`.
   - Padding a múltiplo de 4 bytes: `offset = (offset + 3) & ~3`.
   - `uint32` `vertexCount`.
   - `uint32` `indexCount` (`3 × triangleCount`).
   - `int16[vertexCount * 3]` `quantizedPositions`: coordenadas cuantizadas en unidades de `1/200 cm` (`0.005 cm = 0.05 mm`). Coordenada real en cm = `int16 / 200.0`.
   - Padding a múltiplo de 4 bytes: `offset = (offset + 3) & ~3`.
   - `int32[indexCount]` `deltaIndices`: índices de triángulos codificados por diferencias (`idx[k] = idx[k-1] + delta[k]`, iniciando `acc = 0`).

## Precisión y compresión
- Precisión espacial: `0.05 mm` (más de 10× más fina que la resolución axial clínica en Modo B).
- Tamaño descomprimido: `4,113,456` bytes (`137,684` vértices, `273,918` triángulos).
- Tamaño comprimido (`.bin.gz`): `1,214,837` bytes (`1.21 MB`) frente a `6.30 MB` en `.glb` float32 sin comprimir.
- Decodificador de referencia: `../../lib/decode-atlas.mjs`.

/**
 * Constructor 3D de la línea central de orientación del haz ecográfico (`transductor/transductor-beam.mjs`).
 *
 * Genera:
 *   - `centerAxis` : eje central segmentado (`lat = 0`) desde la huella en piel (`origin`) hasta `depthCm`,
 *                    construido con dos planos ortogonales cruzados (`markDir` y `planeNormal`) para que
 *                    sea nítido y visible desde CUALQUIER ángulo de cámara 3D.
 *   - `centerTicks`: retícula de entrada en piel (`d ≈ 0.06 cm`) + marcas transversales cada 1 cm (o 2 cm)
 *                    a lo largo de `lat = 0` para alinear estructuras al centro exacto de la imagen.
 */

export function buildBeamCenterlineMeshes(pose, depthCm) {
  const [ox, oy, oz] = pose.origin;
  const [mx, my, mz] = pose.markDir;
  const [bx, by, bz] = pose.beamDir;
  const [nx, ny, nz] = pose.planeNormal;

  const pt = (lat, elev, dep) => [
    ox + mx * lat + nx * elev + bx * dep,
    oy + my * lat + ny * elev + by * dep,
    oz + mz * lat + nz * elev + bz * dep,
  ];

  // 1. Eje central punteado/segmentado con doble cinta ortogonal (visible desde todos los ángulos)
  const aPos = [];
  const aNorm = [];
  const aIdx = [];
  let aBase = 0;

  const isDeep = depthCm > 10;
  const dashOn = isDeep ? 0.85 : 0.42;
  const dashGap = isDeep ? 0.42 : 0.22;
  const step = dashOn + dashGap;
  const halfThick = isDeep ? 0.052 : 0.036;

  const pushQuad = (posArr, normArr, idxArr, baseIdx, p0, p1, p2, p3, nVec) => {
    posArr.push(...p0, ...p1, ...p2, ...p3);
    normArr.push(...nVec, ...nVec, ...nVec, ...nVec);
    idxArr.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
    return baseIdx + 4;
  };

  for (let d = 0.08; d < depthCm - 0.08; d += step) {
    const d1 = Math.min(depthCm - 0.05, d + dashOn);
    if (d1 - d < 0.05) break;

    // Cinta en el plano del haz ({markDir, beamDir})
    aBase = pushQuad(
      aPos,
      aNorm,
      aIdx,
      aBase,
      pt(-halfThick, 0, d),
      pt(halfThick, 0, d),
      pt(halfThick, 0, d1),
      pt(-halfThick, 0, d1),
      [nx, ny, nz]
    );
    // Cinta perpendicular ({planeNormal, beamDir}) para visibilidad lateral/oblicua
    aBase = pushQuad(
      aPos,
      aNorm,
      aIdx,
      aBase,
      pt(0, -halfThick, d),
      pt(0, halfThick, d),
      pt(0, halfThick, d1),
      pt(0, -halfThick, d1),
      [mx, my, mz]
    );
  }

  // 2. Retícula de contacto en piel (d = 0.06) + marcas de profundidad centradas en lat = 0
  const tPos = [];
  const tNorm = [];
  const tIdx = [];
  let tBase = 0;

  const skinCrossHalf = isDeep ? 0.42 : 0.28;
  const skinCrossThick = isDeep ? 0.06 : 0.044;
  // Cruz en superficie de piel indicando el centro exacto bajo el lente
  tBase = pushQuad(
    tPos,
    tNorm,
    tIdx,
    tBase,
    pt(-skinCrossHalf, -skinCrossThick, 0.06),
    pt(skinCrossHalf, -skinCrossThick, 0.06),
    pt(skinCrossHalf, skinCrossThick, 0.06),
    pt(-skinCrossHalf, skinCrossThick, 0.06),
    [-bx, -by, -bz]
  );
  tBase = pushQuad(
    tPos,
    tNorm,
    tIdx,
    tBase,
    pt(-skinCrossThick, -skinCrossHalf, 0.06),
    pt(skinCrossThick, -skinCrossHalf, 0.06),
    pt(skinCrossThick, skinCrossHalf, 0.06),
    pt(-skinCrossThick, skinCrossHalf, 0.06),
    [-bx, -by, -bz]
  );

  const tickStep = isDeep ? 2 : 1;
  const tickHalfW = isDeep ? 0.34 : 0.22;
  const tickHalfH = isDeep ? 0.055 : 0.038;
  for (let d = tickStep; d < depthCm - 0.25; d += tickStep) {
    tBase = pushQuad(
      tPos,
      tNorm,
      tIdx,
      tBase,
      pt(-tickHalfW, 0, d - tickHalfH),
      pt(tickHalfW, 0, d - tickHalfH),
      pt(tickHalfW, 0, d + tickHalfH),
      pt(-tickHalfW, 0, d + tickHalfH),
      [nx, ny, nz]
    );
  }

  return {
    centerAxis:
      aIdx.length > 0
        ? {
            positions: new Float32Array(aPos),
            normals: new Float32Array(aNorm),
            indices: new Uint32Array(aIdx),
          }
        : null,
    centerTicks:
      tIdx.length > 0
        ? {
            positions: new Float32Array(tPos),
            normals: new Float32Array(tNorm),
            indices: new Uint32Array(tIdx),
          }
        : null,
  };
}

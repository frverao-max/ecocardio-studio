/**
 * Suavizado de Mallas Taubin Preservador de Volumen (`lib/taubin-smooth.mjs`, EC-05).
 *
 * Módulo PURO (0 DOM, 0 WebGL):
 *   - Elimina el escalonado voxelizado ("dientes de sierra") de mallas TAC/NIH
 *     (`ribs`, `sternum`, `costal_cartilage`, cámaras cardíacas) mediante pares
 *     de pasos Laplacianos alternos (+lambda, -mu con |mu| > lambda; Taubin 1995)
 *     que atenúan frecuencias altas de superficie SIN encoger el volumen anatómico.
 *   - Agrupa espacialmente vértices coincidentes (`weldPrecision`) para mantener
 *     100 % selladas las costuras en mallas con vértices duplicados.
 */

import { computeBounds, computeVertexNormals } from "./decode-atlas.mjs?v=20261220k";

/**
 * Suaviza `mesh.positions` in-place preservando volumen y recomputa `normals` y `bounds`.
 * @param {{ positions: Float32Array, indices: Uint32Array|Uint16Array }} mesh
 * @param {{ iterations?: number, lambda?: number, mu?: number, weldPrecision?: number }} [opts]
 */
export function taubinSmoothMesh(
  mesh,
  { iterations = 4, lambda = 0.50, mu = -0.53, weldPrecision = 200 } = {}
) {
  if (!mesh || !mesh.positions || !mesh.indices) {
    return { vertexCount: 0, groupCount: 0, meanDisplacementCm: 0 };
  }
  const pos = mesh.positions;
  const idx = mesh.indices;
  const vCount = (pos.length / 3) | 0;
  if (vCount < 4 || idx.length < 3) {
    return { vertexCount: vCount, groupCount: vCount, meanDisplacementCm: 0 };
  }

  // 1. Spatial welding so split-seam TAC vertices move identically (zero cracks)
  const vToGroup = new Int32Array(vCount);
  const keyMap = new Map();
  let gCount = 0;
  for (let i = 0; i < vCount; i++) {
    const k = i * 3;
    const kx = Math.round(pos[k] * weldPrecision);
    const ky = Math.round(pos[k + 1] * weldPrecision);
    const kz = Math.round(pos[k + 2] * weldPrecision);
    const key = `${kx},${ky},${kz}`;
    let gid = keyMap.get(key);
    if (gid === undefined) {
      gid = gCount++;
      keyMap.set(key, gid);
    }
    vToGroup[i] = gid;
  }

  // Group initial positions & representative tracking
  const gx = new Float32Array(gCount);
  const gy = new Float32Array(gCount);
  const gz = new Float32Array(gCount);
  const gCnt = new Int32Array(gCount);
  for (let i = 0; i < vCount; i++) {
    const g = vToGroup[i];
    const k = i * 3;
    gx[g] += pos[k];
    gy[g] += pos[k + 1];
    gz[g] += pos[k + 2];
    gCnt[g]++;
  }
  for (let g = 0; g < gCount; g++) {
    const inv = 1 / Math.max(1, gCnt[g]);
    gx[g] *= inv;
    gy[g] *= inv;
    gz[g] *= inv;
  }

  // 2. Build CSR neighbor list on welded groups (fast & low-memory)
  const adjSets = new Array(gCount);
  for (let g = 0; g < gCount; g++) adjSets[g] = new Set();
  for (let t = 0; t + 2 < idx.length; t += 3) {
    const a = vToGroup[idx[t]];
    const b = vToGroup[idx[t + 1]];
    const c = vToGroup[idx[t + 2]];
    if (a !== b) { adjSets[a].add(b); adjSets[b].add(a); }
    if (b !== c) { adjSets[b].add(c); adjSets[c].add(b); }
    if (c !== a) { adjSets[c].add(a); adjSets[a].add(c); }
  }

  let totalEdges = 0;
  const offsets = new Int32Array(gCount + 1);
  for (let g = 0; g < gCount; g++) {
    offsets[g] = totalEdges;
    totalEdges += adjSets[g].size;
  }
  offsets[gCount] = totalEdges;
  const neighbors = new Int32Array(totalEdges);
  for (let g = 0; g < gCount; g++) {
    let off = offsets[g];
    for (const nb of adjSets[g]) {
      neighbors[off++] = nb;
    }
    adjSets[g] = null;
  }

  // 3. Taubin smoothing iterations (+lambda shrink pass, then mu < 0 inflate pass)
  const ox = new Float32Array(gx);
  const oy = new Float32Array(gy);
  const oz = new Float32Array(gz);
  const nx = new Float32Array(gCount);
  const ny = new Float32Array(gCount);
  const nz = new Float32Array(gCount);

  const step = (factor) => {
    for (let g = 0; g < gCount; g++) {
      const start = offsets[g];
      const end = offsets[g + 1];
      const deg = end - start;
      if (deg === 0) {
        nx[g] = gx[g];
        ny[g] = gy[g];
        nz[g] = gz[g];
        continue;
      }
      let sx = 0, sy = 0, sz = 0;
      for (let e = start; e < end; e++) {
        const nb = neighbors[e];
        sx += gx[nb];
        sy += gy[nb];
        sz += gz[nb];
      }
      const inv = 1 / deg;
      nx[g] = gx[g] + factor * (sx * inv - gx[g]);
      ny[g] = gy[g] + factor * (sy * inv - gy[g]);
      nz[g] = gz[g] + factor * (sz * inv - gz[g]);
    }
    gx.set(nx);
    gy.set(ny);
    gz.set(nz);
  };

  const iters = Math.max(1, Math.min(12, Math.floor(iterations)));
  for (let it = 0; it < iters; it++) {
    step(lambda);
    step(mu);
  }

  // 4. Write back to mesh positions & measure mean displacement
  let sumDisp = 0;
  for (let g = 0; g < gCount; g++) {
    sumDisp += Math.hypot(gx[g] - ox[g], gy[g] - oy[g], gz[g] - oz[g]);
  }
  for (let i = 0; i < vCount; i++) {
    const g = vToGroup[i];
    const k = i * 3;
    pos[k] = gx[g];
    pos[k + 1] = gy[g];
    pos[k + 2] = gz[g];
  }

  mesh.normals = computeVertexNormals(pos, idx);
  mesh.bounds = computeBounds(pos);
  mesh._gpuVersion = (mesh._gpuVersion || 0) + 1;
  mesh._normalsDirty = true;

  return {
    vertexCount: vCount,
    groupCount: gCount,
    meanDisplacementCm: gCount > 0 ? sumDisp / gCount : 0,
  };
}

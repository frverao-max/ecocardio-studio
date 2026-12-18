/**
 * Zero-dependency decoder for the compact NIH HuBMAP HRA v1.3 cardiac atlas (.bin.gz).
 * Works in modern browsers (DecompressionStream) and Node.js >= 18.
 *
 * Units: centimeters (cm)
 * Coordinate frame: +X patient left, +Y superior (head), +Z anterior (chest)
 */

export function computeBounds(positions) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    if (positions[i] < min[0]) min[0] = positions[i];
    if (positions[i + 1] < min[1]) min[1] = positions[i + 1];
    if (positions[i + 2] < min[2]) min[2] = positions[i + 2];
    if (positions[i] > max[0]) max[0] = positions[i];
    if (positions[i + 1] > max[1]) max[1] = positions[i + 1];
    if (positions[i + 2] > max[2]) max[2] = positions[i + 2];
  }
  return {
    min,
    max,
    center: [
      (min[0] + max[0]) * 0.5,
      (min[1] + max[1]) * 0.5,
      (min[2] + max[2]) * 0.5,
    ],
  };
}

export function computeVertexNormals(positions, indices) {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    const ux = positions[b] - positions[a];
    const uy = positions[b + 1] - positions[a + 1];
    const uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a];
    const vy = positions[c + 1] - positions[a + 1];
    const vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    normals[a] += nx; normals[a + 1] += ny; normals[a + 2] += nz;
    normals[b] += nx; normals[b + 1] += ny; normals[b + 2] += nz;
    normals[c] += nx; normals[c + 1] += ny; normals[c + 2] += nz;
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    if (len > 1e-8) {
      normals[i] /= len;
      normals[i + 1] /= len;
      normals[i + 2] /= len;
    } else {
      normals[i] = 0;
      normals[i + 1] = 1;
      normals[i + 2] = 0;
    }
  }
  return normals;
}

/**
 * Decode an already-decompressed ArrayBuffer of hra-cardiac-atlas.bin.
 * @param {ArrayBuffer} buffer
 * @returns {Array<{id: string, positions: Float32Array, normals: Float32Array, indices: Uint32Array, bounds: object}>}
 */
export function decodeAtlasBuffer(buffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const textDecoder = new TextDecoder("utf-8");

  let offset = 0;
  const meshCount = view.getUint32(offset, true);
  offset += 4;

  const meshes = [];
  for (let m = 0; m < meshCount; m++) {
    const nameLen = view.getUint8(offset);
    offset += 1;
    const id = textDecoder.decode(bytes.subarray(offset, offset + nameLen));
    offset += nameLen;
    offset = (offset + 3) & ~3;

    const vertexCount = view.getUint32(offset, true);
    offset += 4;
    const indexCount = view.getUint32(offset, true);
    offset += 4;

    const positions = new Float32Array(vertexCount * 3);
    for (let i = 0; i < vertexCount * 3; i++) {
      positions[i] = view.getInt16(offset, true) / 200;
      offset += 2;
    }
    offset = (offset + 3) & ~3;

    const indices = new Uint32Array(indexCount);
    let acc = 0;
    for (let i = 0; i < indexCount; i++) {
      acc += view.getInt32(offset, true);
      indices[i] = acc >>> 0;
      offset += 4;
    }

    meshes.push({
      id,
      positions,
      normals: computeVertexNormals(positions, indices),
      indices,
      bounds: computeBounds(positions),
    });
  }
  return meshes;
}

/**
 * Decompress and decode a gzipped .bin.gz Uint8Array / ArrayBuffer.
 */
export async function decodeAtlasGzip(gzBytes) {
  const ds = new DecompressionStream("gzip");
  const decompressed = await new Response(
    new Blob([gzBytes]).stream().pipeThrough(ds)
  ).arrayBuffer();
  return decodeAtlasBuffer(decompressed);
}

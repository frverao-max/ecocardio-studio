/**
 * Constructor paramétrico 3D del transductor ecográfico (`transductor/transductor-model.mjs`).
 *
 * Incluye las 5 piezas físicas de cada sonda (`linear`, `curvilinear`, `phased`):
 *   - `body`       : carcasa ergonómica
 *   - `lens`       : lente acústico en contacto con la piel (z = 0)
 *   - `notch`      : muesca lateral de orientación en +X (`markDir`, color ámbar)
 *   - `centerLine` : línea física central de orientación en x = 0 (caras +Y y -Y + borde del lente)
 *                    para centrar estructuras 1:1 con el eje medio de la pantalla B-mode
 *   - `cable`      : cable flexible proximal
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261219o";
import { PROBE_SPECS } from "./transductor-specs.mjs?v=20261219o";

export { PROBE_SPECS };

function makeMesh(positions, indices) {
  const pos = new Float32Array(positions);
  const idx = new Uint32Array(indices);
  return {
    positions: pos,
    normals: computeVertexNormals(pos, idx),
    indices: idx,
    bounds: computeBounds(pos),
  };
}

function buildLoftedProbe(sections, segs = 24) {
  const pos = [];
  const idx = [];
  for (let i = 0; i < sections.length; i++) {
    const { z, rx, ry, power = 2.6, curveZ = 0 } = sections[i];
    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const x = Math.sign(ca) * Math.pow(Math.abs(ca), 2 / power) * rx;
      const y = Math.sign(sa) * Math.pow(Math.abs(sa), 2 / power) * ry;
      const zOff = curveZ ? -curveZ * (x / Math.max(0.1, rx)) * (x / Math.max(0.1, rx)) : 0;
      pos.push(x, y, z + zOff);
    }
  }
  for (let i = 0; i < sections.length - 1; i++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      const a = i * segs + s;
      const b = i * segs + sn;
      const c = (i + 1) * segs + s;
      const d = (i + 1) * segs + sn;
      idx.push(a, b, d, a, d, c);
    }
  }
  const frontC = pos.length / 3;
  pos.push(0, 0, sections[0].z);
  for (let s = 0; s < segs; s++) idx.push(frontC, (s + 1) % segs, s);
  const backC = pos.length / 3;
  const last = (sections.length - 1) * segs;
  pos.push(0, 0, sections[sections.length - 1].z);
  for (let s = 0; s < segs; s++) idx.push(backC, last + s, last + ((s + 1) % segs));

  return makeMesh(pos, idx);
}

function buildEllipsoid(center = [0, 0, 0], radii = [1, 1, 1], latSegs = 12, lonSegs = 16) {
  const [cx, cy, cz] = center;
  const [rx, ry, rz] = radii;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= latSegs; i++) {
    const theta = (i / latSegs) * Math.PI;
    const st = Math.sin(theta);
    const ct = Math.cos(theta);
    for (let j = 0; j <= lonSegs; j++) {
      const phi = (j / lonSegs) * Math.PI * 2;
      pos.push(
        cx + rx * st * Math.cos(phi),
        cy + ry * ct,
        cz + rz * st * Math.sin(phi)
      );
    }
  }
  const stride = lonSegs + 1;
  for (let i = 0; i < latSegs; i++) {
    for (let j = 0; j < lonSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return makeMesh(pos, idx);
}

function buildTube(points, rStart, rEnd, radialSegs = 10, closedCaps = true) {
  const n = points.length;
  const pos = [];
  const idx = [];
  const frames = [];

  for (let i = 0; i < n; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    let tx = next[0] - prev[0];
    let ty = next[1] - prev[1];
    let tz = next[2] - prev[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;

    const up = Math.abs(ty) < 0.88 ? [0, 1, 0] : [1, 0, 0];
    let bx = ty * up[2] - tz * up[1];
    let by = tz * up[0] - tx * up[2];
    let bz = tx * up[1] - ty * up[0];
    const bl = Math.hypot(bx, by, bz) || 1;
    bx /= bl; by /= bl; bz /= bl;
    const nx = by * tz - bz * ty;
    const ny = bz * tx - bx * tz;
    const nz = bx * ty - by * tx;
    frames.push({ p: points[i], n: [nx, ny, nz], b: [bx, by, bz] });
  }

  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const r = rStart + (rEnd - rStart) * t;
    const { p, n: nv, b: bv } = frames[i];
    for (let s = 0; s < radialSegs; s++) {
      const ang = (s / radialSegs) * Math.PI * 2;
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      pos.push(
        p[0] + (nv[0] * c + bv[0] * sn) * r,
        p[1] + (nv[1] * c + bv[1] * sn) * r,
        p[2] + (nv[2] * c + bv[2] * sn) * r
      );
    }
  }

  for (let i = 0; i < n - 1; i++) {
    for (let s = 0; s < radialSegs; s++) {
      const sn = (s + 1) % radialSegs;
      const a = i * radialSegs + s;
      const b = i * radialSegs + sn;
      const c = (i + 1) * radialSegs + s;
      const d = (i + 1) * radialSegs + sn;
      idx.push(a, b, d, a, d, c);
    }
  }

  if (closedCaps) {
    const cStart = pos.length / 3;
    pos.push(...points[0]);
    for (let s = 0; s < radialSegs; s++) idx.push(cStart, (s + 1) % radialSegs, s);
    const cEnd = pos.length / 3;
    const last = (n - 1) * radialSegs;
    pos.push(...points[n - 1]);
    for (let s = 0; s < radialSegs; s++) idx.push(cEnd, last + s, last + ((s + 1) % radialSegs));
  }

  return makeMesh(pos, idx);
}

/**
 * Construye una guía física tridimensional de línea central (`x = 0`) en AMBAS caras
 * (+Y anterior y -Y posterior) siguiendo exactamente el perfil `ry(z)` del lente y carcasa,
 * con una pequeña punta/flecha hacia el contacto con la piel (`z ≈ 0`) para centrar la imagen.
 */
function buildCenterLineMesh(profileSamples, halfWidthX = 0.088) {
  const pos = [];
  const idx = [];

  const pushBoxPrism = (x0, x1, y0, y1, z0, z1) => {
    const base = pos.length / 3;
    pos.push(
      x0, y0, z0, // 0
      x1, y0, z0, // 1
      x1, y1, z0, // 2
      x0, y1, z0, // 3
      x0, y0, z1, // 4
      x1, y0, z1, // 5
      x1, y1, z1, // 6
      x0, y1, z1  // 7
    );
    idx.push(
      base + 0, base + 2, base + 1, base + 0, base + 3, base + 2, // z0
      base + 4, base + 5, base + 6, base + 4, base + 6, base + 7, // z1
      base + 0, base + 1, base + 5, base + 0, base + 5, base + 4, // y0
      base + 3, base + 7, base + 6, base + 3, base + 6, base + 2, // y1
      base + 0, base + 4, base + 7, base + 0, base + 7, base + 3, // x0
      base + 1, base + 2, base + 6, base + 1, base + 6, base + 5  // x1
    );
  };

  // Construye tira continua con relieve en ambas caras (+Y y -Y) siguiendo la silueta de la sonda
  for (const side of [1, -1]) {
    const ringBase = [];
    for (let i = 0; i < profileSamples.length; i++) {
      const s = profileSamples[i];
      const hw = s.hw ?? halfWidthX;
      const yInner = side * (s.ry - 0.03);
      const yOuter = side * (s.ry + (s.protrude ?? 0.075));
      const base = pos.length / 3;
      ringBase.push(base);
      // 4 vértices formando sección rectangular en z = s.z
      if (side > 0) {
        pos.push(
          -hw, yInner, s.z,
          hw, yInner, s.z,
          hw, yOuter, s.z,
          -hw, yOuter, s.z
        );
      } else {
        pos.push(
          -hw, yOuter, s.z,
          hw, yOuter, s.z,
          hw, yInner, s.z,
          -hw, yInner, s.z
        );
      }
    }

    for (let i = 0; i < ringBase.length - 1; i++) {
      const a = ringBase[i];
      const b = ringBase[i + 1];
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4;
        idx.push(a + k, a + kn, b + kn, a + k, b + kn, b + k);
      }
    }

    // Tapas distal (lente) y proximal (mango)
    const first = ringBase[0];
    idx.push(first + 0, first + 2, first + 1, first + 0, first + 3, first + 2);
    const last = ringBase[ringBase.length - 1];
    idx.push(last + 0, last + 1, last + 2, last + 0, last + 2, last + 3);
  }

  // Pequeña marca central transversal en el borde del lente (para lectura cenital/oblicua)
  const tip = profileSamples[0];
  const tipY = tip.ry + 0.08;
  pushBoxPrism(-halfWidthX * 1.45, halfWidthX * 1.45, -tipY, tipY, tip.z - 0.04, tip.z + 0.04);

  return makeMesh(pos, idx);
}

/**
 * Construye el modelo 3D completo `{ body, lens, notch, centerLine, cable }` en coordenadas locales.
 */
export function buildProbeModel(probeType = "linear") {
  const spec = PROBE_SPECS[probeType] || PROBE_SPECS.linear;
  const hw = spec.centerLineHalfW || 0.088;
  let body;
  let lens;
  let notchX;
  let notchZ;
  let centerProfile;

  if (probeType === "linear") {
    lens = buildLoftedProbe([
      { z: 0.0, rx: 2.15, ry: 0.42, power: 5 },
      { z: -0.35, rx: 2.25, ry: 0.48, power: 5 },
    ], 24);
    body = buildLoftedProbe([
      { z: -0.32, rx: 2.3, ry: 0.56, power: 4.5 },
      { z: -1.4, rx: 2.35, ry: 0.72, power: 4 },
      { z: -2.8, rx: 1.45, ry: 0.82, power: 3 },
      { z: -5.4, rx: 1.05, ry: 0.75, power: 2.4 },
      { z: -7.2, rx: 0.72, ry: 0.58, power: 2 },
    ], 24);
    notchX = 2.48;
    notchZ = -1.15;
    centerProfile = [
      { z: -0.02, ry: 0.42, hw: hw * 1.28, protrude: 0.085 },
      { z: -0.34, ry: 0.55, hw: hw * 1.08, protrude: 0.082 },
      { z: -1.40, ry: 0.72, hw: hw * 0.96, protrude: 0.078 },
      { z: -2.80, ry: 0.82, hw: hw * 0.88, protrude: 0.072 },
      { z: -4.10, ry: 0.785, hw: hw * 0.70, protrude: 0.055 },
    ];
  } else if (probeType === "curvilinear") {
    lens = buildLoftedProbe([
      { z: 0.08, rx: 2.45, ry: 0.52, power: 4, curveZ: 0.48 },
      { z: -0.42, rx: 2.55, ry: 0.62, power: 4, curveZ: 0.45 },
    ], 26);
    body = buildLoftedProbe([
      { z: -0.38, rx: 2.6, ry: 0.68, power: 3.8, curveZ: 0.35 },
      { z: -1.7, rx: 2.35, ry: 0.85, power: 3.2 },
      { z: -3.5, rx: 1.4, ry: 0.9, power: 2.6 },
      { z: -6.2, rx: 1.0, ry: 0.78, power: 2.2 },
      { z: -7.8, rx: 0.68, ry: 0.58, power: 2 },
    ], 26);
    notchX = 2.68;
    notchZ = -1.2;
    centerProfile = [
      { z: 0.04, ry: 0.52, hw: hw * 1.25, protrude: 0.088 },
      { z: -0.40, ry: 0.68, hw: hw * 1.05, protrude: 0.082 },
      { z: -1.70, ry: 0.85, hw: hw * 0.94, protrude: 0.078 },
      { z: -3.50, ry: 0.90, hw: hw * 0.84, protrude: 0.072 },
      { z: -4.80, ry: 0.84, hw: hw * 0.68, protrude: 0.055 },
    ];
  } else {
    // Phased Array (huella pequeña para espacios intercostales)
    lens = buildLoftedProbe([
      { z: 0.0, rx: 0.88, ry: 0.62, power: 4.2 },
      { z: -0.35, rx: 0.96, ry: 0.7, power: 4 },
    ], 22);
    body = buildLoftedProbe([
      { z: -0.32, rx: 1.04, ry: 0.78, power: 3.8 },
      { z: -1.5, rx: 1.38, ry: 0.96, power: 3.2 },
      { z: -3.6, rx: 1.22, ry: 0.88, power: 2.6 },
      { z: -6.4, rx: 0.96, ry: 0.72, power: 2.2 },
      { z: -7.8, rx: 0.66, ry: 0.54, power: 2 },
    ], 22);
    notchX = 1.48;
    notchZ = -1.25;
    centerProfile = [
      { z: -0.02, ry: 0.62, hw: hw * 1.24, protrude: 0.082 },
      { z: -0.34, ry: 0.78, hw: hw * 1.05, protrude: 0.080 },
      { z: -1.50, ry: 0.96, hw: hw * 0.94, protrude: 0.076 },
      { z: -3.60, ry: 0.88, hw: hw * 0.82, protrude: 0.068 },
      { z: -4.90, ry: 0.80, hw: hw * 0.66, protrude: 0.052 },
    ];
  }

  const notch = buildEllipsoid([notchX, 0, notchZ], [0.28, 0.42, 0.52], 12, 16);
  const centerLine = buildCenterLineMesh(centerProfile, hw);
  const cable = buildTube(
    [
      [0, 0, -7.2],
      [0, 0.15, -8.8],
      [-0.35, 0.55, -10.4],
    ],
    0.26,
    0.26,
    10,
    true
  );

  return { body, lens, notch, centerLine, cable };
}

/**
 * Transforma un mesh local del transductor a coordenadas del mundo usando `pose`.
 */
export function transformLocalToWorldMesh(localMesh, pose, scale = 1.0) {
  const src = localMesh.positions;
  const dst = new Float32Array(src.length);
  const [ox, oy, oz] = pose.origin;
  const [mx, my, mz] = pose.markDir;
  const [nx, ny, nz] = pose.planeNormal;
  const [bx, by, bz] = pose.beamDir;

  for (let i = 0; i < src.length; i += 3) {
    const lx = src[i] * scale;
    const ly = src[i + 1] * scale;
    const lz = src[i + 2] * scale;
    dst[i] = ox + mx * lx + nx * ly + bx * lz;
    dst[i + 1] = oy + my * lx + ny * ly + by * lz;
    dst[i + 2] = oz + mz * lx + nz * ly + bz * lz;
  }
  return {
    ...makeMesh(dst, localMesh.indices),
    ephemeral: true,
  };
}

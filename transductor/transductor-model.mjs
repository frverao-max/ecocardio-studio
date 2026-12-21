/**
 * Constructor paramétrico 3D del transductor ecográfico (`transductor/transductor-model.mjs`).
 *
 * Fase 2 (F2-02): geometría visual mejorada sin alterar `PROBE_SPECS` ni cinemática SE(3).
 * Incluye las 5 piezas físicas de cada sonda (`linear`, `curvilinear`, `phased`):
 *   - `body`       : carcasa ergonómica suavizada (cabeza biselada, cintura de agarre, cola)
 *   - `lens`       : lente acústico biselado en contacto con la piel (z = 0)
 *   - `notch`      : cresta táctil de orientación en +X (`markDir`, color ámbar)
 *   - `centerLine` : aguja central de orientación en x = 0 (caras +Y y -Y + borde del lente)
 *   - `cable`      : protector flexible de cable (*strain relief*) + curva suave (marcos Bishop)
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261221e";
import { PROBE_SPECS } from "./transductor-specs.mjs?v=20261221e";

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

function buildLoftedProbe(sections, segs = 28) {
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

/** Interpola suavemente `ry(z)` sobre la tabla de secciones de `body` para apoyar `centerLine` al ras. */
function sampleSectionRy(sections, zQuery) {
  for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[i];
    const b = sections[i + 1];
    if ((zQuery <= a.z && zQuery >= b.z) || (zQuery >= a.z && zQuery <= b.z)) {
      const t = (zQuery - a.z) / (b.z - a.z || 1);
      return a.ry + (b.ry - a.ry) * t;
    }
  }
  return sections[0].ry;
}

/**
 * Cresta táctil biselada (notch) empotrada sobre el hombro +X (+markDir) de la carcasa.
 * Garantiza `bounds.min[0] > 0` y lectura clara desde vistas cenital, lateral y 3/4.
 */
function buildTactileNotch(xBase, zCenter, halfH = 0.56, depthX = 0.36, halfY = 0.42, latSegs = 8, lonSegs = 12) {
  const pos = [];
  const idx = [];
  const cx = xBase + depthX * 0.22;
  const rx = depthX * 0.78;
  const power = 2.6;

  for (let i = 0; i <= latSegs; i++) {
    const u = (i / latSegs) * Math.PI;
    const su = Math.sin(u);
    const cu = Math.cos(u);
    const zLocal = Math.sign(cu) * Math.pow(Math.abs(cu), 2 / power) * halfH;
    const ringScale = Math.pow(Math.max(0, su), 0.85);
    for (let j = 0; j < lonSegs; j++) {
      const v = (j / lonSegs) * Math.PI * 2;
      const cv = Math.cos(v);
      const sv = Math.sin(v);
      const rawX = Math.sign(cv) * Math.pow(Math.abs(cv), 2 / power) * rx * ringScale;
      // Aplanar la cara interna (-X) que se inserta dentro de la carcasa; realzar la cara externa (+X)
      const x = Math.max(xBase - 0.08, cx + (rawX >= 0 ? rawX * 1.18 : rawX * 0.65));
      const y = Math.sign(sv) * Math.pow(Math.abs(sv), 2 / power) * halfY * ringScale;
      pos.push(x, y, zCenter + zLocal);
    }
  }
  for (let i = 0; i < latSegs; i++) {
    for (let j = 0; j < lonSegs; j++) {
      const jn = (j + 1) % lonSegs;
      const a = i * lonSegs + j;
      const b = i * lonSegs + jn;
      const c = (i + 1) * lonSegs + j;
      const d = (i + 1) * lonSegs + jn;
      idx.push(a, b, d, a, d, c);
    }
  }
  return makeMesh(pos, idx);
}

function normVec(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function crossVec(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dotVec(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Tubo con radio variable usando marcos de transporte paralelo (Bishop frames)
 * para evitar torsión en el protector de cable (*strain relief*) y la curva flexible.
 */
function buildVariableTube(points, radii, radialSegs = 12, closedCaps = true) {
  const n = points.length;
  const pos = [];
  const idx = [];
  const tangents = [];

  for (let i = 0; i < n; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    tangents.push(normVec([next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]]));
  }

  const ref = Math.abs(tangents[0][0]) < 0.85 ? [1, 0, 0] : [0, 1, 0];
  let nVec = normVec(crossVec(tangents[0], ref));
  let bVec = normVec(crossVec(tangents[0], nVec));
  const frames = [{ p: points[0], n: nVec, b: bVec }];

  for (let i = 1; i < n; i++) {
    const tPrev = tangents[i - 1];
    const tCur = tangents[i];
    const axis = crossVec(tPrev, tCur);
    const axisLen = Math.hypot(axis[0], axis[1], axis[2]);
    if (axisLen > 1e-6) {
      const k = [axis[0] / axisLen, axis[1] / axisLen, axis[2] / axisLen];
      const cosA = Math.max(-1, Math.min(1, dotVec(tPrev, tCur)));
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      const rot = (v) => {
        const kv = crossVec(k, v);
        const kd = dotVec(k, v);
        return [
          v[0] * cosA + kv[0] * sinA + k[0] * kd * (1 - cosA),
          v[1] * cosA + kv[1] * sinA + k[1] * kd * (1 - cosA),
          v[2] * cosA + kv[2] * sinA + k[2] * kd * (1 - cosA),
        ];
      };
      nVec = normVec(rot(nVec));
      bVec = normVec(crossVec(tCur, nVec));
    }
    frames.push({ p: points[i], n: nVec, b: bVec });
  }

  for (let i = 0; i < n; i++) {
    const r = Array.isArray(radii) ? radii[i] : radii;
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
 * Marca física central de orientación (`x = 0`) en ambas caras amplias (+Y y -Y)
 * más muesca fina de alineación en el borde del lente acústico.
 */
function buildCenterLineMesh(profileSamples, lensTipZ = -0.02, lensTipRy = 0.42, tipTickHalfW = 0.055) {
  const pos = [];
  const idx = [];

  const pushBoxPrism = (x0, x1, y0, y1, z0, z1) => {
    const base = pos.length / 3;
    pos.push(
      x0, y0, z0,
      x1, y0, z0,
      x1, y1, z0,
      x0, y1, z0,
      x0, y0, z1,
      x1, y0, z1,
      x1, y1, z1,
      x0, y1, z1
    );
    idx.push(
      base + 0, base + 2, base + 1, base + 0, base + 3, base + 2,
      base + 4, base + 5, base + 6, base + 4, base + 6, base + 7,
      base + 0, base + 1, base + 5, base + 0, base + 5, base + 4,
      base + 3, base + 7, base + 6, base + 3, base + 6, base + 2,
      base + 0, base + 4, base + 7, base + 0, base + 7, base + 3,
      base + 1, base + 2, base + 6, base + 1, base + 6, base + 5
    );
  };

  for (const side of [1, -1]) {
    const ringBase = [];
    for (let i = 0; i < profileSamples.length; i++) {
      const s = profileSamples[i];
      const hw = s.hw;
      const yInner = side * (s.ry - 0.024);
      const yOuter = side * (s.ry + (s.protrude ?? 0.068));
      const base = pos.length / 3;
      ringBase.push(base);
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

    const first = ringBase[0];
    idx.push(first + 0, first + 2, first + 1, first + 0, first + 3, first + 2);
    const last = ringBase[ringBase.length - 1];
    idx.push(last + 0, last + 1, last + 2, last + 0, last + 2, last + 3);
  }

  const rimY = lensTipRy + 0.062;
  pushBoxPrism(-tipTickHalfW, tipTickHalfW, -rimY, rimY, lensTipZ - 0.045, lensTipZ + 0.035);

  return makeMesh(pos, idx);
}

/** Construye cable proximal con protector *strain relief* escalonado y arco suave. */
function buildProbeCable(zJoin, zEnd) {
  const dz = zJoin - zEnd; // positivo
  const points = [
    [0, 0, zJoin + 0.15],
    [0, 0, zJoin - 0.25],
    [0, 0.02, zJoin - 0.65],
    [0, 0.05, zJoin - 1.0],
    [-0.02, 0.09, zJoin - 1.35],
    [-0.06, 0.15, zJoin - 1.85],
    [-0.14, 0.26, zJoin - dz * 0.56],
    [-0.26, 0.42, zJoin - dz * 0.72],
    [-0.42, 0.62, zJoin - dz * 0.87],
    [-0.60, 0.84, zEnd],
  ];
  // Protector de cable acanalado sutil (strain relief) hacia cordón flexible uniforme
  const radii = [0.54, 0.46, 0.39, 0.34, 0.29, 0.25, 0.24, 0.24, 0.24, 0.23];
  return buildVariableTube(points, radii, 12, true);
}

/**
 * Construye el modelo 3D completo `{ body, lens, notch, centerLine, cable }` en coordenadas locales.
 */
export function buildProbeModel(probeType = "linear") {
  const spec = PROBE_SPECS[probeType] || PROBE_SPECS.linear;
  const hw = spec.centerLineHalfW || 0.088;
  let bodySections;
  let lens;
  let notch;
  let centerProfile;
  let cable;
  let lensTipZ = -0.02;
  let lensTipRy = 0.42;

  if (probeType === "linear") {
    lens = buildLoftedProbe([
      { z: 0.0, rx: 2.06, ry: 0.36, power: 5.2 },
      { z: -0.05, rx: 2.14, ry: 0.42, power: 5.2 },
      { z: -0.15, rx: 2.19, ry: 0.46, power: 5.0 },
      { z: -0.26, rx: 2.22, ry: 0.48, power: 4.9 },
      { z: -0.36, rx: 2.24, ry: 0.50, power: 4.8 },
    ], 28);
    bodySections = [
      { z: -0.32, rx: 2.26, ry: 0.54, power: 4.6 },
      { z: -0.58, rx: 2.36, ry: 0.64, power: 4.4 },
      { z: -1.10, rx: 2.38, ry: 0.72, power: 4.1 },
      { z: -1.65, rx: 2.24, ry: 0.77, power: 3.8 },
      { z: -2.25, rx: 1.78, ry: 0.82, power: 3.3 },
      { z: -2.95, rx: 1.38, ry: 0.84, power: 2.9 },
      { z: -3.75, rx: 1.08, ry: 0.76, power: 2.6 },
      { z: -4.65, rx: 1.02, ry: 0.74, power: 2.4 },
      { z: -5.65, rx: 1.08, ry: 0.78, power: 2.4 },
      { z: -6.65, rx: 0.88, ry: 0.68, power: 2.2 },
      { z: -7.45, rx: 0.56, ry: 0.52, power: 2.0 },
    ];
    notch = buildTactileNotch(2.28, -1.15, 0.56, 0.36, 0.40);
    lensTipZ = -0.02;
    lensTipRy = 0.40;
    const zs = [-0.36, -0.78, -1.35, -1.92, -2.24, -2.40];
    centerProfile = [
      { z: zs[0], ry: sampleSectionRy(bodySections, zs[0]), hw: 0.016, protrude: 0.064 },
      { z: zs[1], ry: sampleSectionRy(bodySections, zs[1]), hw: hw * 0.58, protrude: 0.068 },
      { z: zs[2], ry: sampleSectionRy(bodySections, zs[2]), hw: hw * 1.18, protrude: 0.072 },
      { z: zs[3], ry: sampleSectionRy(bodySections, zs[3]), hw: hw * 1.48, protrude: 0.074 },
      { z: zs[4], ry: sampleSectionRy(bodySections, zs[4]), hw: hw * 1.16, protrude: 0.070 },
      { z: zs[5], ry: sampleSectionRy(bodySections, zs[5]), hw: 0.036, protrude: 0.056 },
    ];
    cable = buildProbeCable(-7.35, -11.6);
  } else if (probeType === "curvilinear") {
    lens = buildLoftedProbe([
      { z: 0.06, rx: 2.36, ry: 0.46, power: 4.2, curveZ: 0.48 },
      { z: 0.0, rx: 2.45, ry: 0.53, power: 4.2, curveZ: 0.48 },
      { z: -0.14, rx: 2.50, ry: 0.57, power: 4.1, curveZ: 0.46 },
      { z: -0.30, rx: 2.53, ry: 0.60, power: 4.0, curveZ: 0.44 },
      { z: -0.44, rx: 2.55, ry: 0.62, power: 4.0, curveZ: 0.42 },
    ], 28);
    bodySections = [
      { z: -0.40, rx: 2.56, ry: 0.66, power: 3.9, curveZ: 0.36 },
      { z: -0.82, rx: 2.58, ry: 0.74, power: 3.6, curveZ: 0.28 },
      { z: -1.40, rx: 2.46, ry: 0.82, power: 3.3, curveZ: 0.16 },
      { z: -2.05, rx: 2.16, ry: 0.88, power: 3.1, curveZ: 0.06 },
      { z: -2.85, rx: 1.72, ry: 0.90, power: 2.8, curveZ: 0.0 },
      { z: -3.70, rx: 1.34, ry: 0.88, power: 2.6, curveZ: 0.0 },
      { z: -4.65, rx: 1.08, ry: 0.79, power: 2.4, curveZ: 0.0 },
      { z: -5.65, rx: 1.04, ry: 0.77, power: 2.3, curveZ: 0.0 },
      { z: -6.55, rx: 1.00, ry: 0.75, power: 2.2, curveZ: 0.0 },
      { z: -7.25, rx: 0.80, ry: 0.64, power: 2.1, curveZ: 0.0 },
      { z: -7.90, rx: 0.56, ry: 0.52, power: 2.0, curveZ: 0.0 },
    ];
    notch = buildTactileNotch(2.44, -1.25, 0.58, 0.38, 0.44);
    lensTipZ = 0.02;
    lensTipRy = 0.52;
    const zs = [-0.44, -0.95, -1.65, -2.35, -2.72, -2.90];
    centerProfile = [
      { z: zs[0], ry: sampleSectionRy(bodySections, zs[0]), hw: 0.018, protrude: 0.066 },
      { z: zs[1], ry: sampleSectionRy(bodySections, zs[1]), hw: hw * 0.62, protrude: 0.070 },
      { z: zs[2], ry: sampleSectionRy(bodySections, zs[2]), hw: hw * 1.22, protrude: 0.074 },
      { z: zs[3], ry: sampleSectionRy(bodySections, zs[3]), hw: hw * 1.50, protrude: 0.076 },
      { z: zs[4], ry: sampleSectionRy(bodySections, zs[4]), hw: hw * 1.15, protrude: 0.070 },
      { z: zs[5], ry: sampleSectionRy(bodySections, zs[5]), hw: 0.038, protrude: 0.056 },
    ];
    cable = buildProbeCable(-7.80, -12.0);
  } else {
    // Phased Array (huella pequeña cardíaca para espacios intercostales)
    lens = buildLoftedProbe([
      { z: 0.0, rx: 0.82, ry: 0.54, power: 4.4 },
      { z: -0.05, rx: 0.88, ry: 0.62, power: 4.2 },
      { z: -0.15, rx: 0.92, ry: 0.66, power: 4.1 },
      { z: -0.26, rx: 0.94, ry: 0.68, power: 4.0 },
      { z: -0.36, rx: 0.96, ry: 0.70, power: 4.0 },
    ], 28);
    bodySections = [
      { z: -0.32, rx: 1.02, ry: 0.76, power: 3.9 },
      { z: -0.70, rx: 1.24, ry: 0.86, power: 3.6 },
      { z: -1.35, rx: 1.40, ry: 0.96, power: 3.3 },
      { z: -2.05, rx: 1.40, ry: 0.96, power: 3.1 },
      { z: -2.75, rx: 1.28, ry: 0.90, power: 2.9 },
      { z: -3.45, rx: 1.16, ry: 0.85, power: 2.7 },
      { z: -4.25, rx: 1.08, ry: 0.80, power: 2.5 },
      { z: -5.10, rx: 1.10, ry: 0.81, power: 2.4 },
      { z: -5.85, rx: 1.12, ry: 0.82, power: 2.4 },
      { z: -6.95, rx: 0.86, ry: 0.66, power: 2.2 },
      { z: -7.90, rx: 0.54, ry: 0.50, power: 2.0 },
    ];
    notch = buildTactileNotch(1.30, -1.30, 0.54, 0.34, 0.42);
    lensTipZ = -0.02;
    lensTipRy = 0.60;
    const zs = [-0.36, -0.88, -1.50, -2.18, -2.50, -2.65];
    centerProfile = [
      { z: zs[0], ry: sampleSectionRy(bodySections, zs[0]), hw: 0.015, protrude: 0.064 },
      { z: zs[1], ry: sampleSectionRy(bodySections, zs[1]), hw: hw * 0.62, protrude: 0.068 },
      { z: zs[2], ry: sampleSectionRy(bodySections, zs[2]), hw: hw * 1.22, protrude: 0.072 },
      { z: zs[3], ry: sampleSectionRy(bodySections, zs[3]), hw: hw * 1.44, protrude: 0.072 },
      { z: zs[4], ry: sampleSectionRy(bodySections, zs[4]), hw: hw * 1.10, protrude: 0.066 },
      { z: zs[5], ry: sampleSectionRy(bodySections, zs[5]), hw: 0.032, protrude: 0.054 },
    ];
    cable = buildProbeCable(-7.80, -12.0);
  }

  const body = buildLoftedProbe(bodySections, 28);
  const centerLine = buildCenterLineMesh(centerProfile, lensTipZ, lensTipRy, hw * 0.68);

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

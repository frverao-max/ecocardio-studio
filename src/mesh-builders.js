/**
 * Parametric 3D anatomy & transducer builders for Level 1 Ultrasound Training.
 * Units: centimeters (cm). Frame: +X patient left, +Y superior (head), +Z anterior (chest).
 *
 * Includes:
 * - Layer 1 (Surface): Thorax (Skin + Ribcage + Sternum), Neck Soft Pad, Flat Training Phantom
 * - Layer 2 (Structures): Compressible Superficial Vessels (IJV + CCA + Trachea/Thyroid),
 *                         Anatomical Pericardium (wrapping NIH heart), Bilobar Anatomical Liver
 * - Layer 3 (Probes): Phased Array, Linear, Curvilinear — each with prominent 3D Notch indicator
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261218l";

function makeMesh(positions, indices) {
  const pos = positions instanceof Float32Array ? positions : new Float32Array(positions);
  const idx = indices instanceof Uint32Array ? indices : new Uint32Array(indices);
  return {
    positions: pos,
    normals: computeVertexNormals(pos, idx),
    indices: idx,
    bounds: computeBounds(pos),
  };
}

function mergeMeshes(list) {
  let totalPos = 0;
  let totalIdx = 0;
  for (const m of list) {
    totalPos += m.positions.length;
    totalIdx += m.indices.length;
  }
  const pos = new Float32Array(totalPos);
  const idx = new Uint32Array(totalIdx);
  let pOff = 0;
  let iOff = 0;
  let vOff = 0;
  for (const m of list) {
    pos.set(m.positions, pOff);
    for (let k = 0; k < m.indices.length; k++) {
      idx[iOff + k] = m.indices[k] + vOff;
    }
    pOff += m.positions.length;
    iOff += m.indices.length;
    vOff += m.positions.length / 3;
  }
  return makeMesh(pos, idx);
}

/** Build a curved tubular mesh along a 3D centerline with elliptical cross section. */
function buildTube(centerline, radiusA, radiusB, segs = 14, closedEnds = true) {
  const rings = centerline.length;
  const pos = [];
  const idx = [];

  for (let i = 0; i < rings; i++) {
    const p = centerline[i];
    const pPrev = centerline[Math.max(0, i - 1)];
    const pNext = centerline[Math.min(rings - 1, i + 1)];
    let tx = pNext[0] - pPrev[0];
    let ty = pNext[1] - pPrev[1];
    let tz = pNext[2] - pPrev[2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen; ty /= tLen; tz /= tLen;

    // Reference up vector not parallel to tangent
    const ref = Math.abs(ty) < 0.85 ? [0, 1, 0] : [1, 0, 0];
    let bx = ty * ref[2] - tz * ref[1];
    let by = tz * ref[0] - tx * ref[2];
    let bz = tx * ref[1] - ty * ref[0];
    const bLen = Math.hypot(bx, by, bz) || 1;
    bx /= bLen; by /= bLen; bz /= bLen;

    const nx = by * tz - bz * ty;
    const ny = bz * tx - bx * tz;
    const nz = bx * ty - by * tx;

    const rA = typeof radiusA === "function" ? radiusA(i / Math.max(1, rings - 1)) : radiusA;
    const rB = typeof radiusB === "function" ? radiusB(i / Math.max(1, rings - 1)) : radiusB;

    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const ca = Math.cos(ang) * rA;
      const sa = Math.sin(ang) * rB;
      pos.push(p[0] + bx * ca + nx * sa, p[1] + by * ca + ny * sa, p[2] + bz * ca + nz * sa);
    }
  }

  for (let i = 0; i < rings - 1; i++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      const a = i * segs + s;
      const b = i * segs + sn;
      const c = (i + 1) * segs + s;
      const d = (i + 1) * segs + sn;
      idx.push(a, b, d, a, d, c);
    }
  }

  if (closedEnds) {
    const startCenterIdx = pos.length / 3;
    pos.push(...centerline[0]);
    for (let s = 0; s < segs; s++) {
      idx.push(startCenterIdx, (s + 1) % segs, s);
    }
    const endCenterIdx = pos.length / 3;
    pos.push(...centerline[rings - 1]);
    const base = (rings - 1) * segs;
    for (let s = 0; s < segs; s++) {
      idx.push(endCenterIdx, base + s, base + ((s + 1) % segs));
    }
  }

  return makeMesh(pos, idx);
}

/** Smooth Catmull-Rom spline interpolation along control points (cm). */
function sampleSpline(ctrlPts, samplesPerSeg = 6) {
  if (ctrlPts.length <= 2) return ctrlPts;
  const out = [];
  const n = ctrlPts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrlPts[Math.max(0, i - 1)];
    const p1 = ctrlPts[i];
    const p2 = ctrlPts[i + 1];
    const p3 = ctrlPts[Math.min(n - 1, i + 2)];
    const steps = i === n - 2 ? samplesPerSeg : samplesPerSeg - 1;
    for (let s = 0; s <= steps; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      const z = 0.5 * ((2 * p1[2]) + (-p0[2] + p2[2]) * t + (2 * p0[2] - 5 * p1[2] + 4 * p2[2] - p3[2]) * t2 + (-p0[2] + 3 * p1[2] - 3 * p2[2] + p3[2]) * t3);
      out.push([x, y, z]);
    }
  }
  return out;
}

/**
 * Build a curved tubular mesh while recording the exact centerline center for every vertex
 * (enables realistic anteroposterior collapse of curved veins & radial pulsation of curved arteries).
 */
function buildTubeWithCenters(centerline, radiusA, radiusB, segs = 18, closedEnds = true) {
  const rings = centerline.length;
  const pos = [];
  const centers = [];
  const idx = [];

  for (let i = 0; i < rings; i++) {
    const p = centerline[i];
    const pPrev = centerline[Math.max(0, i - 1)];
    const pNext = centerline[Math.min(rings - 1, i + 1)];
    let tx = pNext[0] - pPrev[0];
    let ty = pNext[1] - pPrev[1];
    let tz = pNext[2] - pPrev[2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen; ty /= tLen; tz /= tLen;

    // Keep local X/Z axes aligned with forearm anatomical lateral (X) & anterior-posterior (Z)
    let bx = 1 - tx * tx;
    let by = -tx * ty;
    let bz = -tx * tz;
    let bLen = Math.hypot(bx, by, bz);
    if (bLen < 0.15) {
      bx = -ty * 0; by = 1 - ty * ty; bz = -ty * tz;
      bLen = Math.hypot(bx, by, bz) || 1;
    }
    bx /= bLen; by /= bLen; bz /= bLen;

    const nx = ty * bz - tz * by;
    const ny = tz * bx - tx * bz;
    const nz = tx * by - ty * bx;

    const u = i / Math.max(1, rings - 1);
    const rA = typeof radiusA === "function" ? radiusA(u) : radiusA;
    const rB = typeof radiusB === "function" ? radiusB(u) : radiusB;

    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const ca = Math.cos(ang) * rA;
      const sa = Math.sin(ang) * rB;
      pos.push(p[0] + bx * ca + nx * sa, p[1] + by * ca + ny * sa, p[2] + bz * ca + nz * sa);
      centers.push(p[0], p[1], p[2]);
    }
  }

  for (let i = 0; i < rings - 1; i++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      const a = i * segs + s;
      const b = i * segs + sn;
      const c = (i + 1) * segs + s;
      const d = (i + 1) * segs + sn;
      idx.push(a, b, d, a, d, c);
    }
  }

  if (closedEnds) {
    const startCenterIdx = pos.length / 3;
    pos.push(...centerline[0]);
    centers.push(...centerline[0]);
    for (let s = 0; s < segs; s++) {
      idx.push(startCenterIdx, (s + 1) % segs, s);
    }
    const endCenterIdx = pos.length / 3;
    pos.push(...centerline[rings - 1]);
    centers.push(...centerline[rings - 1]);
    const base = (rings - 1) * segs;
    for (let s = 0; s < segs; s++) {
      idx.push(endCenterIdx, base + s, base + ((s + 1) % segs));
    }
  }

  const mesh = makeMesh(pos, idx);
  mesh.ringCenters = new Float32Array(centers);
  return mesh;
}

function mergeMeshesWithCenters(list) {
  const merged = mergeMeshes(list);
  const total = merged.positions.length;
  const rc = new Float32Array(total);
  let off = 0;
  for (const m of list) {
    if (m.ringCenters) rc.set(m.ringCenters, off);
    else rc.set(m.positions, off);
    off += m.positions.length;
  }
  merged.ringCenters = rc;
  return merged;
}

/** Build a deformed ellipsoid mesh. */
function buildEllipsoid(center, radii, rings = 16, segs = 24, deformFn = null) {
  const pos = [];
  const idx = [];
  for (let r = 0; r <= rings; r++) {
    const phi = (r / rings) * Math.PI;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    for (let s = 0; s <= segs; s++) {
      const theta = (s / segs) * Math.PI * 2;
      const ux = sp * Math.cos(theta);
      const uy = cp;
      const uz = sp * Math.sin(theta);
      let x = center[0] + ux * radii[0];
      let y = center[1] + uy * radii[1];
      let z = center[2] + uz * radii[2];
      if (deformFn) {
        [x, y, z] = deformFn([x, y, z], ux, uy, uz);
      }
      pos.push(x, y, z);
    }
  }
  const stride = segs + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  return makeMesh(pos, idx);
}

/** Build a subdivided box (deformable top surface for realistic probe compression indentation). */
function buildSubdividedSlab(center, size, nx = 22, ny = 18, thickness = 1.1) {
  const [cx, cy, cz] = center;
  const [sx, sy] = size;
  const pos = [];
  const idx = [];

  // Top face (anterior, +Z) and Bottom face (-Z)
  const stride = nx + 1;
  const layerVerts = (nx + 1) * (ny + 1);
  for (let layer = 0; layer < 2; layer++) {
    const z = cz + (layer === 0 ? thickness * 0.5 : -thickness * 0.5);
    for (let j = 0; j <= ny; j++) {
      const v = j / ny - 0.5;
      for (let i = 0; i <= nx; i++) {
        const u = i / nx - 0.5;
        pos.push(cx + u * sx, cy + v * sy, z);
      }
    }
  }

  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = (j + 1) * stride + i;
      const d = c + 1;
      // Top (+Z)
      idx.push(a, b, d, a, d, c);
      // Bottom (-Z)
      const ab = a + layerVerts;
      const bb = b + layerVerts;
      const cb = c + layerVerts;
      const db = d + layerVerts;
      idx.push(ab, db, bb, ab, cb, db);
    }
  }

  // Side skirts
  for (let i = 0; i < nx; i++) {
    // Bottom edge (j=0)
    idx.push(i, i + layerVerts, i + 1 + layerVerts, i, i + 1 + layerVerts, i + 1);
    // Top edge (j=ny)
    const t = ny * stride + i;
    idx.push(t, t + 1, t + 1 + layerVerts, t, t + 1 + layerVerts, t + layerVerts);
  }
  for (let j = 0; j < ny; j++) {
    const l = j * stride;
    const ln = (j + 1) * stride;
    idx.push(l, ln, ln + layerVerts, l, ln + layerVerts, l + layerVerts);
    const r = j * stride + nx;
    const rn = (j + 1) * stride + nx;
    idx.push(r, rn + layerVerts, rn, r, r + layerVerts, rn + layerVerts);
  }

  return makeMesh(pos, idx);
}

// =============================================================================
// LAYER 1: SURFACE PRESETS (Thorax + Ribcage + Sternum, Neck Soft Pad, Phantom)
// =============================================================================

export function buildThoraxSurfaceStructures() {
  // Sternum: midline anterior (-0.8..+0.8 cm X, -4.5..+6.8 cm Y, Z ~ 7.3..7.9 cm)
  const sternumSegs = [];
  const sternumPts = [
    [-0.1, 7.2, 6.9],
    [-0.1, 4.8, 7.45],
    [-0.1, 2.0, 7.75],
    [-0.1, -1.2, 7.75],
    [-0.1, -4.0, 7.35],
    [-0.1, -5.6, 6.85],
  ];
  sternumSegs.push(
    buildTube(
      sternumPts,
      (t) => (t < 0.25 ? 1.55 : t > 0.85 ? 0.65 : 1.15),
      0.48,
      14,
      true
    )
  );
  const sternumMesh = mergeMeshes(sternumSegs);

  // Ribcage: 6 pairs of anterior-lateral ribs (2nd to 7th ribs) wrapping around the heart
  // Leaving realistic ~1.6 cm intercostal spaces for acoustic windows!
  const ribMeshes = [];
  const ribLevelsY = [5.6, 3.2, 0.8, -1.6, -4.0, -6.4];
  for (let rIdx = 0; rIdx < ribLevelsY.length; rIdx++) {
    const yBase = ribLevelsY[rIdx];
    const widthX = 11.4 + Math.sin((rIdx / 5) * Math.PI) * 1.4;
    const depthZ = 7.45 - Math.abs(rIdx - 2) * 0.12;
    for (const side of [-1, 1]) {
      const pts = [];
      const steps = 18;
      for (let k = 0; k <= steps; k++) {
        const u = k / steps; // 0 = sternal attachment, 1 = lateral/posterior thoracic curve
        const ang = u * Math.PI * 0.78;
        const x = side * (1.05 + Math.sin(ang) * widthX);
        const z = depthZ * Math.cos(ang * 0.92) + (rIdx >= 4 ? -0.35 * u : 0);
        // Ribs slope gently downward anteriorly and upward laterally
        const y = yBase - Math.sin(u * Math.PI * 0.7) * 0.95 + u * 0.75;
        pts.push([x, y, z]);
      }
      ribMeshes.push(buildTube(pts, 0.34, 0.56, 10, true));
    }
  }
  const ribsMesh = mergeMeshes(ribMeshes);

  // Translucent curved anterior thoracic skin layer smoothly hugging the real AngioTAC ribcage
  const skinPos = [];
  const skinIdx = [];
  const nx = 28;
  const ny = 22;
  for (let layer = 0; layer < 2; layer++) {
    const rOffset = layer === 0 ? 0.55 : -0.18;
    for (let j = 0; j <= ny; j++) {
      const v = j / ny;
      const y = -11.5 + v * 23.0;
      for (let i = 0; i <= nx; i++) {
        const u = i / nx - 0.5;
        const ang = u * Math.PI * 0.94;
        const rx = 14.6 + rOffset;
        const rz = 9.25 + rOffset;
        skinPos.push(-0.65 + Math.sin(ang) * rx, y, -0.35 + Math.cos(ang) * rz);
      }
    }
  }
  const stride = nx + 1;
  const lv = (nx + 1) * (ny + 1);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * stride + i;
      const b = a + 1;
      const c = (j + 1) * stride + i;
      const d = c + 1;
      skinIdx.push(a, b, d, a, d, c);
      skinIdx.push(a + lv, d + lv, b + lv, a + lv, c + lv, d + lv);
    }
  }
  const skinMesh = makeMesh(skinPos, skinIdx);

  return [
    {
      id: "skin",
      name: "Piel y pared torácica",
      shortLabel: "Skin",
      layer: "surface",
      color3D: [0.92, 0.72, 0.60],
      opacity3D: 0.26,
      echogenicity: 0.42,
      acousticImpedance: 0.44,
      acousticShadow: false,
      compressible: true,
      noOutline: true,
      restPositions: new Float32Array(skinMesh.positions),
      mesh: skinMesh,
    },
    {
      id: "sternum",
      name: "Esternón",
      shortLabel: "Sternum",
      layer: "surface",
      color3D: [0.95, 0.90, 0.79],
      opacity3D: 0.96,
      echogenicity: 0.98,
      acousticImpedance: 0.99,
      acousticShadow: true,
      compressible: false,
      restPositions: new Float32Array(sternumMesh.positions),
      mesh: sternumMesh,
    },
    {
      id: "ribs",
      name: "Parrilla costal (costillas)",
      shortLabel: "Ribs",
      layer: "surface",
      color3D: [0.93, 0.87, 0.75],
      opacity3D: 0.96,
      echogenicity: 0.97,
      acousticImpedance: 0.98,
      acousticShadow: true,
      compressible: false,
      restPositions: new Float32Array(ribsMesh.positions),
      mesh: ribsMesh,
    },
  ];
}

/**
 * Build a realistic tapered right-forearm volar skin sleeve (supination, anterior face at +Z).
 * +Y = proximal (cubital fossa / elbow), -Y = distal (wrist).
 * -X = lateral / radial (thumb side), +X = medial / ulnar (pinky side).
 */
function buildRightForearmSkinShell(lengthY = 13.4, ny = 28, segs = 34) {
  const pos = [];
  const idx = [];
  for (let r = 0; r <= ny; r++) {
    const v = r / ny; // 0 = distal wrist (-Y), 1 = proximal cubital fossa (+Y)
    const y = -lengthY * 0.5 + v * lengthY;
    // Realistic anatomical forearm taper: narrower oval wrist -> fuller proximal flexor belly
    const halfX = 3.05 + 1.35 * Math.pow(v, 0.85);
    const halfZ = 2.05 + 0.55 * Math.pow(v, 0.85);
    const centerZ = 3.10 - 0.35 * (1 - v); // keeps anterior volar skin near Z = +5.25 cm
    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const cx = Math.cos(ang);
      const sz = Math.sin(ang);
      // Slightly flatter anterior volar surface facing transducer (+Z), fuller rounded dorsal curve (-Z)
      const volarFlat = sz > 0 ? Math.pow(sz, 0.86) : -Math.pow(-sz, 0.96);
      const x = cx * halfX;
      const z = centerZ + volarFlat * halfZ;
      pos.push(x, y, z);
    }
  }
  for (let r = 0; r < ny; r++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      const a = r * segs + s;
      const b = r * segs + sn;
      const c = (r + 1) * segs + s;
      const d = (r + 1) * segs + sn;
      idx.push(a, b, d, a, d, c);
    }
  }
  return makeMesh(pos, idx);
}

/** Build thin arched antebrachial fascia sheet separating superficial veins from deep neurovascular bundles. */
function buildAntebrachialFascia(lengthY = 12.6, ny = 18, nx = 18) {
  const pos = [];
  const idx = [];
  const stride = nx + 1;
  for (let iy = 0; iy <= ny; iy++) {
    const vy = iy / ny;
    const y = -lengthY * 0.5 + vy * lengthY;
    const halfX = 2.65 + 1.15 * Math.pow(vy, 0.85);
    for (let ix = 0; ix <= nx; ix++) {
      const u = (ix / nx) * 2 - 1; // -1..+1
      const x = u * halfX;
      const z = 4.18 - 0.55 * u * u;
      pos.push(x, y, z);
    }
  }
  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
  return makeMesh(pos, idx);
}

export function buildRightForearmSurfaceStructures() {
  const skinMesh = buildRightForearmSkinShell(13.4, 28, 34);
  const fasciaMesh = buildAntebrachialFascia(12.6, 18, 18);
  return [
    {
      id: "skin",
      name: "Piel volar y subcutáneo · Antebrazo Derecho (supinación)",
      shortLabel: "Skin",
      layer: "surface",
      color3D: [0.92, 0.75, 0.62],
      opacity3D: 0.30,
      echogenicity: 0.44,
      acousticImpedance: 0.48,
      acousticShadow: false,
      compressible: true,
      noOutline: true,
      restPositions: new Float32Array(skinMesh.positions),
      mesh: skinMesh,
    },
    {
      id: "fascia",
      name: "Fascia antebraquial (separa plano venoso superficial de plano neurovascular profundo)",
      shortLabel: "Fascia",
      layer: "surface",
      color3D: [0.93, 0.90, 0.80],
      opacity3D: 0.16,
      echogenicity: 0.78,
      wallEchogenicity: 0.82,
      acousticImpedance: 0.76,
      acousticShadow: false,
      compressible: true,
      noOutline: true,
      restPositions: new Float32Array(fasciaMesh.positions),
      mesh: fasciaMesh,
    },
  ];
}

export const buildNeckSoftSurfaceStructures = buildRightForearmSurfaceStructures;

export function buildFlatPhantomSurfaceStructures() {
  const pad = buildSubdividedSlab([0, 0, 5.25], [12.5, 13.0], 22, 18, 0.72);
  return [
    {
      id: "phantom",
      name: "Phantom acústico plano (entrenamiento)",
      shortLabel: "Phantom",
      layer: "surface",
      color3D: [0.54, 0.75, 0.69],
      opacity3D: 0.28,
      echogenicity: 0.36,
      acousticImpedance: 0.38,
      acousticShadow: false,
      compressible: true,
      noOutline: true,
      restPositions: new Float32Array(pad.positions),
      mesh: pad,
    },
  ];
}

// =============================================================================
// LAYER 2: RIGHT FOREARM ANATOMY (NETTER · VOLAR VIEW IN SUPINATION)
// Orientation (facing patient's right arm in anatomical supination):
//   -X = Lateral / Radial (Thumb side)    | +X = Medial / Ulnar (Pinky side)
//   +Y = Proximal (Cubital Fossa / Elbow) | -Y = Distal (Wrist / Radial Pulse)
//   +Z = Anterior / Volar (Skin ~5.25 cm) | -Z = Posterior / Dorsal (Radius & Ulna)
// =============================================================================

export function buildRightForearmStructures() {
  // --- 1. SUPERFICIAL VENOUS NETWORK (Subcutaneous, Z ~4.4..4.68 cm, HIGHLY COMPRESSIBLE) ---
  const cephalicPts = sampleSpline([
    [-2.25, -6.3, 4.38],
    [-2.20, -3.2, 4.50],
    [-2.10, 0.0, 4.58],
    [-2.15, 3.0, 4.62],
    [-2.30, 6.3, 4.55],
  ], 7);
  const cephalicMesh = buildTubeWithCenters(cephalicPts, 0.33, 0.24, 20, true);

  const basilicPts = sampleSpline([
    [2.10, -6.3, 4.35],
    [2.12, -3.0, 4.46],
    [2.10, 0.0, 4.54],
    [2.15, 3.2, 4.56],
    [2.00, 6.3, 4.32],
  ], 7);
  const basilicMesh = buildTubeWithCenters(basilicPts, 0.34, 0.25, 20, true);

  // Classic Netter oblique Median Cubital Vein bridging Cephalic (-X) -> Basilic (+X) across cubital fossa
  const medCubitalPts = sampleSpline([
    [-2.10, 2.55, 4.62],
    [-0.95, 3.35, 4.68],
    [0.55, 4.15, 4.66],
    [2.10, 4.95, 4.54],
  ], 7);
  const medAntebrachialPts = sampleSpline([
    [-0.12, -6.2, 4.52],
    [-0.22, -2.5, 4.60],
    [-0.38, 0.2, 4.64],
    [-0.65, 2.4, 4.66],
    [-0.95, 3.35, 4.68],
  ], 7);
  const medianCubitalMesh = mergeMeshesWithCenters([
    buildTubeWithCenters(medCubitalPts, 0.36, 0.26, 20, true),
    buildTubeWithCenters(medAntebrachialPts, 0.25, 0.19, 18, true),
  ]);

  // --- 2. DEEP ARTERIAL TREE (PULSATILE, RESISTANT TO COMPRESSION) ---
  // Brachial Artery in cubital fossa -> bifurcates at y ≈ +2.8 cm into Radial (-X) & Ulnar (+X)
  const brachialPts = sampleSpline([
    [0.52, 6.3, 3.65],
    [0.36, 4.7, 3.55],
    [0.14, 2.85, 3.45],
  ], 6);
  const brachialMesh = buildTubeWithCenters(brachialPts, (u) => 0.33 - 0.03 * u, (u) => 0.33 - 0.03 * u, 20, true);

  const radialPts = sampleSpline([
    [0.14, 2.85, 3.45],
    [-0.78, 1.55, 3.36],
    [-1.42, 0.0, 3.48],
    [-1.60, -2.6, 3.74],
    [-1.50, -4.6, 4.12],
    [-1.42, -6.3, 4.24],
  ], 7);
  const radialMesh = buildTubeWithCenters(radialPts, (u) => 0.25 - 0.04 * u, (u) => 0.25 - 0.04 * u, 20, true);

  const ulnarPts = sampleSpline([
    [0.14, 2.85, 3.45],
    [0.92, 1.50, 2.98],
    [1.42, 0.0, 3.06],
    [1.52, -2.8, 3.42],
    [1.42, -4.8, 3.78],
    [1.32, -6.3, 3.88],
  ], 7);
  const ulnarMesh = buildTubeWithCenters(ulnarPts, (u) => 0.26 - 0.04 * u, (u) => 0.26 - 0.04 * u, 20, true);

  // Paired Venae Comitantes flanking Radial & Ulnar arteries (classic "Mickey Mouse / double-eye" venous collapse!)
  const offsetCurve = (pts, dx, dz) => pts.map(([x, y, z]) => [x + dx, y, z + dz]);
  const deepVeinsMesh = mergeMeshesWithCenters([
    buildTubeWithCenters(offsetCurve(radialPts, -0.35, 0.08), 0.16, 0.14, 14, true),
    buildTubeWithCenters(offsetCurve(radialPts, 0.35, 0.06), 0.16, 0.14, 14, true),
    buildTubeWithCenters(offsetCurve(ulnarPts, -0.36, 0.06), 0.17, 0.14, 14, true),
    buildTubeWithCenters(offsetCurve(ulnarPts, 0.36, 0.08), 0.16, 0.14, 14, true),
    buildTubeWithCenters(offsetCurve(brachialPts, -0.44, 0.08), 0.20, 0.17, 14, true),
    buildTubeWithCenters(offsetCurve(brachialPts, 0.42, 0.06), 0.19, 0.16, 14, true),
  ]);

  // --- 3. PERIPHERAL NERVES (Bright honeycomb fascicular pattern in 2D, NON-compressible, NON-pulsatile) ---
  // Median Nerve: medial to brachial artery in elbow, then right down forearm midline into carpal tunnel
  const medianNPts = sampleSpline([
    [1.12, 6.3, 3.56],
    [0.88, 4.4, 3.46],
    [0.52, 2.4, 3.32],
    [0.14, 0.0, 3.36],
    [0.05, -2.8, 3.68],
    [0.0, -4.8, 4.06],
    [0.0, -6.3, 4.16],
  ], 7);
  const medianNMesh = buildTubeWithCenters(medianNPts, 0.27, 0.17, 18, true);

  // Ulnar Nerve: medial border accompanying ulnar artery toward Guyon's canal
  const ulnarNPts = sampleSpline([
    [2.28, 6.3, 2.68],
    [2.12, 3.2, 2.90],
    [2.04, 0.0, 3.08],
    [1.98, -3.2, 3.48],
    [1.86, -6.3, 3.86],
  ], 7);
  const ulnarNMesh = buildTubeWithCenters(ulnarNPts, 0.22, 0.16, 16, true);

  // Superficial branch of Radial Nerve: lateral to radial artery under brachioradialis
  const radialNPts = sampleSpline([
    [-1.48, 6.3, 3.12],
    [-1.88, 3.0, 3.28],
    [-2.04, 0.0, 3.52],
    [-2.14, -3.4, 3.86],
    [-2.18, -6.3, 4.04],
  ], 7);
  const radialNMesh = buildTubeWithCenters(radialNPts, 0.17, 0.13, 16, true);

  // --- 4. FOREARM BONES & INTEROSSEOUS MEMBRANE (True bright anterior cortex + black posterior acoustic shadow!) ---
  // Radius (Lateral / -X): slender proximal neck -> broad flared distal wrist epiphysis
  const radiusPts = sampleSpline([
    [-1.52, 6.3, 1.56],
    [-1.70, 2.0, 1.54],
    [-1.74, -1.6, 1.66],
    [-1.44, -6.3, 1.98],
  ], 7);
  const radiusMesh = buildTubeWithCenters(
    radiusPts,
    (u) => 0.62 + 0.36 * Math.pow(u, 1.4),
    (u) => 0.56 + 0.26 * Math.pow(u, 1.4),
    20,
    true
  );

  // Ulna (Medial / +X): broad proximal coronoid/olecranon -> slender distal ulnar head
  const ulnaPts = sampleSpline([
    [1.42, 6.3, 1.46],
    [1.56, 2.0, 1.46],
    [1.56, -2.0, 1.62],
    [1.36, -6.3, 1.90],
  ], 7);
  const ulnaMesh = buildTubeWithCenters(
    ulnaPts,
    (u) => 0.94 - 0.38 * Math.pow(u, 0.95),
    (u) => 0.80 - 0.28 * Math.pow(u, 0.95),
    20,
    true
  );

  // Interosseous membrane strip linking Radius and Ulna
  const ioMemMesh = buildSubdividedSlab([0.0, 0.0, 1.66], [2.4, 11.6], 8, 12, 0.12);

  return [
    {
      id: "cephalic_v",
      name: "Vena Cefálica (superficial lateral / radial)",
      shortLabel: "V. Cefálica",
      layer: "structures",
      group: "superficial_veins",
      color3D: [0.24, 0.54, 0.90],
      opacity3D: 1.0,
      echogenicity: 0.08,
      wallEchogenicity: 0.74,
      acousticImpedance: 0.70,
      acousticShadow: false,
      hollowLumen: true,
      compressibleVein: true,
      compressible: true,
      restPositions: new Float32Array(cephalicMesh.positions),
      mesh: cephalicMesh,
    },
    {
      id: "basilic_v",
      name: "Vena Basílica (superficial medial / ulnar)",
      shortLabel: "V. Basílica",
      layer: "structures",
      group: "superficial_veins",
      color3D: [0.22, 0.50, 0.88],
      opacity3D: 1.0,
      echogenicity: 0.08,
      wallEchogenicity: 0.74,
      acousticImpedance: 0.70,
      acousticShadow: false,
      hollowLumen: true,
      compressibleVein: true,
      compressible: true,
      restPositions: new Float32Array(basilicMesh.positions),
      mesh: basilicMesh,
    },
    {
      id: "median_cubital_v",
      name: "Vena Mediana Cubital y Mediana del Antebrazo",
      shortLabel: "V. Med. Cubital",
      layer: "structures",
      group: "superficial_veins",
      color3D: [0.30, 0.62, 0.94],
      opacity3D: 1.0,
      echogenicity: 0.08,
      wallEchogenicity: 0.76,
      acousticImpedance: 0.72,
      acousticShadow: false,
      hollowLumen: true,
      compressibleVein: true,
      compressible: true,
      restPositions: new Float32Array(medianCubitalMesh.positions),
      mesh: medianCubitalMesh,
    },
    {
      id: "deep_veins",
      name: "Venas Comitantes pareadas (braquiales, radiales y ulnares)",
      shortLabel: "V. Comitantes",
      layer: "structures",
      group: "arteries",
      color3D: [0.26, 0.48, 0.82],
      opacity3D: 1.0,
      echogenicity: 0.09,
      wallEchogenicity: 0.72,
      acousticImpedance: 0.68,
      acousticShadow: false,
      hollowLumen: true,
      compressibleVein: true,
      compressible: true,
      noOutline: true,
      restPositions: new Float32Array(deepVeinsMesh.positions),
      mesh: deepVeinsMesh,
    },
    {
      id: "brachial_a",
      name: "Arteria Braquial (fosa cubital, previa a bifurcación)",
      shortLabel: "A. Braquial",
      layer: "structures",
      group: "arteries",
      color3D: [0.91, 0.28, 0.30],
      opacity3D: 1.0,
      echogenicity: 0.07,
      wallEchogenicity: 0.94,
      acousticImpedance: 0.88,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      pulsatileArtery: true,
      pulsatile: true,
      restPositions: new Float32Array(brachialMesh.positions),
      mesh: brachialMesh,
    },
    {
      id: "radial_a",
      name: "Arteria Radial (borde lateral / pulso radial)",
      shortLabel: "A. Radial",
      layer: "structures",
      group: "arteries",
      color3D: [0.93, 0.31, 0.32],
      opacity3D: 1.0,
      echogenicity: 0.07,
      wallEchogenicity: 0.94,
      acousticImpedance: 0.88,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      pulsatileArtery: true,
      pulsatile: true,
      restPositions: new Float32Array(radialMesh.positions),
      mesh: radialMesh,
    },
    {
      id: "ulnar_a",
      name: "Arteria Ulnar / Cubital (borde medial)",
      shortLabel: "A. Ulnar",
      layer: "structures",
      group: "arteries",
      color3D: [0.88, 0.27, 0.31],
      opacity3D: 1.0,
      echogenicity: 0.07,
      wallEchogenicity: 0.92,
      acousticImpedance: 0.86,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      pulsatileArtery: true,
      pulsatile: true,
      restPositions: new Float32Array(ulnarMesh.positions),
      mesh: ulnarMesh,
    },
    {
      id: "median_n",
      name: "Nervio Mediano (eje central entre flexores, panal de abeja)",
      shortLabel: "N. Mediano",
      layer: "structures",
      group: "nerves",
      color3D: [0.95, 0.80, 0.32],
      opacity3D: 1.0,
      echogenicity: 0.82,
      wallEchogenicity: 0.92,
      acousticImpedance: 0.80,
      acousticShadow: false,
      isNerve: true,
      compressible: false,
      restPositions: new Float32Array(medianNMesh.positions),
      mesh: medianNMesh,
    },
    {
      id: "ulnar_n",
      name: "Nervio Ulnar (borde medial junto a A. Ulnar)",
      shortLabel: "N. Ulnar",
      layer: "structures",
      group: "nerves",
      color3D: [0.93, 0.77, 0.29],
      opacity3D: 1.0,
      echogenicity: 0.80,
      wallEchogenicity: 0.90,
      acousticImpedance: 0.78,
      acousticShadow: false,
      isNerve: true,
      compressible: false,
      restPositions: new Float32Array(ulnarNMesh.positions),
      mesh: ulnarNMesh,
    },
    {
      id: "radial_n",
      name: "Nervio Radial · Rama Superficial (lateral a A. Radial)",
      shortLabel: "N. Radial",
      layer: "structures",
      group: "nerves",
      color3D: [0.94, 0.79, 0.34],
      opacity3D: 1.0,
      echogenicity: 0.78,
      wallEchogenicity: 0.88,
      acousticImpedance: 0.76,
      acousticShadow: false,
      isNerve: true,
      compressible: false,
      restPositions: new Float32Array(radialNMesh.positions),
      mesh: radialNMesh,
    },
    {
      id: "radius",
      name: "Radio (hueso lateral · sombra acústica posterior)",
      shortLabel: "Radio",
      layer: "structures",
      group: "bones",
      color3D: [0.92, 0.88, 0.78],
      opacity3D: 1.0,
      echogenicity: 0.96,
      wallEchogenicity: 0.99,
      acousticImpedance: 0.98,
      acousticShadow: true,
      compressible: false,
      restPositions: new Float32Array(radiusMesh.positions),
      mesh: radiusMesh,
    },
    {
      id: "ulna",
      name: "Cúbito / Ulna (hueso medial · sombra acústica posterior)",
      shortLabel: "Cúbito",
      layer: "structures",
      group: "bones",
      color3D: [0.90, 0.85, 0.75],
      opacity3D: 1.0,
      echogenicity: 0.96,
      wallEchogenicity: 0.99,
      acousticImpedance: 0.98,
      acousticShadow: true,
      compressible: false,
      restPositions: new Float32Array(ulnaMesh.positions),
      mesh: ulnaMesh,
    },
    {
      id: "interosseous_mem",
      name: "Membrana interósea antebraquial",
      shortLabel: "Memb. Interósea",
      layer: "structures",
      group: "bones",
      color3D: [0.85, 0.82, 0.74],
      opacity3D: 0.55,
      echogenicity: 0.72,
      wallEchogenicity: 0.78,
      acousticImpedance: 0.72,
      acousticShadow: false,
      compressible: false,
      noOutline: true,
      restPositions: new Float32Array(ioMemMesh.positions),
      mesh: ioMemMesh,
    },
  ];
}

export const buildSuperficialVesselsStructures = buildRightForearmStructures;

// =============================================================================
// LAYER 2 EXTRAS: NETTER CARDIAC & THORACIC LANDMARKS (PERICARDIUM, LIVER,
// CORONARY SINUS, MODERATOR BAND, DIAPHRAGM & PLEURAL LUNG MARGINS)
// =============================================================================

export function buildPericardiumAndLiverStructures() {
  // 1. Anatomical fibrous pericardial sac snugly wrapping the NIH heart chambers (Netter Lám. 4)
  const pericardiumMesh = buildEllipsoid(
    [0.95, -0.75, 0.45],
    [5.75, 5.15, 4.95],
    22,
    30,
    ([x, y, z], ux, uy, uz) => {
      const apexPull = Math.max(0, ux * 0.65 - uy * 0.55 + uz * 0.52);
      return [
        x + apexPull * 1.15,
        y - apexPull * 0.85,
        z + apexPull * 0.75,
      ];
    }
  );

  // 2. Bilobar anatomical liver fallback (replaced at boot by real EcoCorazón AngioTAC liver)
  const rightLobe = buildEllipsoid(
    [-6.6, -7.7, 0.9],
    [4.4, 3.0, 3.8],
    18,
    24,
    ([x, y, z], ux, uy, uz) => {
      const dome = uy > 0 ? 1 - 0.14 * uy : 1;
      const visceral = uy < 0 ? 0.45 * (-uy) : 0;
      return [x, y + visceral * 0.5, z * dome - 0.3 * ux * uy];
    }
  );
  const leftLobe = buildEllipsoid(
    [-1.4, -7.2, 2.35],
    [3.8, 1.85, 2.85],
    16,
    22,
    ([x, y, z], ux, uy, uz) => {
      const taper = ux > 0 ? 1 - 0.52 * ux : 1;
      return [x, y + (1 - taper) * 0.55, z - 0.25 * uy];
    }
  );
  const liverMesh = mergeMeshes([rightLobe, leftLobe]);

  // 3. Coronary Sinus (Netter Lám. 3, 5, 6, 10): posterior left AV groove draining into posterior-inferior RA
  // Classic PLAX reference right anterior to descending thoracic aorta!
  const csPts = sampleSpline([
    [2.15, 0.25, -2.55],
    [0.85, -0.35, -3.10],
    [-0.75, -0.85, -2.95],
    [-2.15, -0.95, -2.10],
  ], 5);
  const coronarySinusMesh = buildTube(csPts, (u) => 0.34 + 0.14 * u, (u) => 0.32 + 0.12 * u, 14, true);

  // 4. Moderator Band / Septomarginal Trabecula (Netter Lám. 9, 13, 14): crosses lower RV from IVS to RV anterior free wall
  // Key anatomical sign identifying the Right Ventricle in Apical 4-Chamber (A4C)!
  const mbPts = sampleSpline([
    [1.65, -2.05, 1.85],
    [1.15, -2.35, 2.55],
    [0.45, -2.20, 3.10],
  ], 5);
  const moderatorBandMesh = buildTube(mbPts, 0.26, 0.22, 12, true);

  // 5. Diaphragmatic Dome (Netter Lám. 2 & 4): muscular fibrous line fused to inferior pericardium over liver dome
  const diagPos = [];
  const diagIdx = [];
  const dnx = 20, dnz = 14;
  for (let iz = 0; iz <= dnz; iz++) {
    const vz = (iz / dnz) * 2 - 1;
    const z = 0.6 + vz * 5.2;
    for (let ix = 0; ix <= dnx; ix++) {
      const vx = (ix / dnx) * 2 - 1;
      const x = -1.2 + vx * 9.5;
      // Right hemidiaphragm slightly higher than left (Netter CXR Lám. 2!)
      const domeR = Math.exp(-Math.pow((x + 5.2) / 5.5, 2) - vz * vz * 0.7) * 1.65;
      const domeL = Math.exp(-Math.pow((x - 4.4) / 5.2, 2) - vz * vz * 0.7) * 1.15;
      const y = -6.15 + domeR + domeL - 0.55 * vz * vz;
      diagPos.push(x, y, z);
    }
  }
  const dStride = dnx + 1;
  for (let iz = 0; iz < dnz; iz++) {
    for (let ix = 0; ix < dnx; ix++) {
      const a = iz * dStride + ix;
      const b = a + 1;
      const c = a + dStride;
      const d = c + 1;
      diagIdx.push(a, b, d, a, d, c);
    }
  }
  const diaphragmMesh = makeMesh(diagPos, diagIdx);

  // 6. Bilateral Pleural Lung Margins with true Left Parasternal Cardiac Notch (Netter Lám. 1 & 5)
  const rightLung = buildEllipsoid([-8.4, 0.6, 0.2], [4.2, 7.6, 5.2], 14, 18, ([x, y, z], ux, uy, uz) => {
    const medFlatten = ux > 0.2 ? (ux - 0.2) * 1.3 : 0;
    return [x - medFlatten, y, z];
  });
  const leftLung = buildEllipsoid([9.2, 0.8, -0.3], [4.0, 7.4, 5.0], 14, 18, ([x, y, z], ux, uy, uz) => {
    // Carve left cardiac notch anteriorly around 3rd-5th intercostal space (x ~ 1..5, y ~ -3..2, z > 1)
    const notch = ux < -0.1 && uz > 0.0 && y > -4.5 && y < 3.0 ? Math.abs(ux) * Math.max(0, uz) * 2.2 : 0;
    return [x + notch, y, z - notch * 0.4];
  });
  const lungsMesh = mergeMeshes([rightLung, leftLung]);

  return [
    {
      id: "pericardium",
      name: "Pericardio fibroso (Netter Lám. 4)",
      shortLabel: "Pericardium",
      layer: "structures",
      group: "pericardium",
      color3D: [0.96, 0.91, 0.80],
      opacity3D: 0.19,
      echogenicity: 0.94,
      wallEchogenicity: 0.96,
      acousticImpedance: 0.92,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      noOutline: true,
      restPositions: new Float32Array(pericardiumMesh.positions),
      mesh: pericardiumMesh,
    },
    {
      id: "liver",
      name: "Hígado anatómico (lóbulos derecho e izquierdo)",
      shortLabel: "Liver",
      layer: "structures",
      group: "liver",
      color3D: [0.69, 0.36, 0.31],
      opacity3D: 0.96,
      echogenicity: 0.48,
      acousticImpedance: 0.44,
      acousticShadow: false,
      compressible: true,
      restPositions: new Float32Array(liverMesh.positions),
      mesh: liverMesh,
    },
    {
      id: "coronary_sinus",
      name: "Seno coronario (surco AV posterior · Netter Lám. 3, 5, 6)",
      shortLabel: "Seno Cor.",
      layer: "structures",
      group: "coronary_sinus",
      color3D: [0.27, 0.56, 0.88],
      opacity3D: 1.0,
      echogenicity: 0.10,
      wallEchogenicity: 0.82,
      acousticImpedance: 0.78,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      noOutline: true,
      restPositions: new Float32Array(coronarySinusMesh.positions),
      mesh: coronarySinusMesh,
    },
    {
      id: "moderator_band",
      name: "Banda moderadora / Trabécula septomarginal (VD · Netter Lám. 9, 13)",
      shortLabel: "Banda Mod.",
      layer: "structures",
      group: "moderator_band",
      color3D: [0.82, 0.46, 0.48],
      opacity3D: 1.0,
      echogenicity: 0.78,
      wallEchogenicity: 0.84,
      acousticImpedance: 0.74,
      acousticShadow: false,
      compressible: false,
      noOutline: true,
      restPositions: new Float32Array(moderatorBandMesh.positions),
      mesh: moderatorBandMesh,
    },
    {
      id: "diaphragm",
      name: "Cúpula diafragmática (Netter Lám. 2 y 4)",
      shortLabel: "Diafragma",
      layer: "structures",
      group: "diaphragm",
      color3D: [0.80, 0.48, 0.44],
      opacity3D: 0.62,
      echogenicity: 0.92,
      wallEchogenicity: 0.95,
      acousticImpedance: 0.90,
      acousticShadow: false,
      compressible: false,
      noOutline: true,
      restPositions: new Float32Array(diaphragmMesh.positions),
      mesh: diaphragmMesh,
    },
    {
      id: "lungs",
      name: "Pulmones y pleuras · Escotadura cardíaca (Netter Lám. 1 y 5)",
      shortLabel: "Pulmón (Aire)",
      layer: "structures",
      group: "lungs",
      color3D: [0.84, 0.64, 0.68],
      opacity3D: 0.34,
      echogenicity: 0.96,
      wallEchogenicity: 0.98,
      acousticImpedance: 0.99,
      acousticShadow: true,
      isAirArtifact: true,
      compressible: false,
      noOutline: true,
      restPositions: new Float32Array(lungsMesh.positions),
      mesh: lungsMesh,
    },
  ];
}

// =============================================================================
// REAL-TIME PHYSICAL COMPRESSION & PULSATILITY DEFORMATION
// =============================================================================

/**
 * Apply physical probe compression + arterial pulsatility to Surface & Forearm Vessel structures.
 * Supports arbitrarily curved veins (via per-vertex ringCenters) and curved pulsatile arteries!
 */
export function applyCompressionAndPulse(structures, pose, compression01, pulse01) {
  const c = Math.max(0, Math.min(1, compression01));
  const [ox, oy, oz] = pose.origin;
  const [bx, by, bz] = pose.beamDir;

  for (const s of structures) {
    if (!s.restPositions) continue;
    const rest = s.restPositions;
    const out = s.mesh.positions;

    if (s.compressibleVein) {
      // Realistic venous collapse along true curved vessel centerline!
      if (c < 0.004) {
        if (s._wasDeformed) {
          out.set(rest);
          s.mesh.normals = computeVertexNormals(out, s.mesh.indices);
          s.mesh.bounds = computeBounds(out);
          s.mesh._gpuVersion = (s.mesh._gpuVersion || 0) + 1;
          s.mesh._normalsDirty = true;
          s._wasDeformed = false;
        }
        continue;
      }
      const rc = s.mesh.ringCenters;
      for (let i = 0; i < rest.length; i += 3) {
        const cx = rc ? rc[i] : s.vesselCenter[0];
        const cy = rc ? rc[i + 1] : rest[i + 1];
        const cz = rc ? rc[i + 2] : s.vesselCenter[2];
        const dx = rest[i] - cx;
        const dy = rest[i + 1] - cy;
        const dz = rest[i + 2] - cz;

        // Strongest compression right beneath the linear probe footprint (width ~5.4 cm, elevation ~2.5 cm)
        const latDist = Math.abs(cx - ox);
        const axDist = Math.abs(cy - oy);
        const focus =
          Math.exp(-(latDist * latDist) / 10.5) *
          Math.exp(-(axDist * axDist) / 14.0);
        const effC = Math.min(1, c * (0.28 + 0.92 * focus));
        const sz = Math.max(0.05, 1 - 0.95 * Math.pow(effC, 0.82));
        const sx = 1 + 0.36 * effC;
        const pushDown = effC * (s.group === "superficial_veins" ? 0.52 : 0.30);

        out[i] = cx + dx * sx;
        out[i + 1] = cy + dy;
        out[i + 2] = cz + dz * sz - pushDown;
      }
      s.mesh.normals = computeVertexNormals(out, s.mesh.indices);
      s.mesh.bounds = computeBounds(out);
      s.mesh._gpuVersion = (s.mesh._gpuVersion || 0) + 1;
      s.mesh._normalsDirty = true;
      s._wasDeformed = true;
    } else if (s.pulsatileArtery) {
      // Arteries resist compression (<8% flattening at extreme pressure) and visibly expand radially with systole!
      const rc = s.mesh.ringCenters;
      const pulseScale = 1 + 0.11 * pulse01;
      const tinySquish = 1 - 0.08 * c * c;
      const pushDown = c * 0.12;
      for (let i = 0; i < rest.length; i += 3) {
        const cx = rc ? rc[i] : s.vesselCenter[0];
        const cy = rc ? rc[i + 1] : rest[i + 1];
        const cz = rc ? rc[i + 2] : s.vesselCenter[2];
        const dx = rest[i] - cx;
        const dy = rest[i + 1] - cy;
        const dz = rest[i + 2] - cz;
        const axDist = Math.abs(cy - oy);
        const localPush = pushDown * Math.exp(-(axDist * axDist) / 16.0);
        out[i] = cx + dx * pulseScale * (1 + 0.03 * c);
        out[i + 1] = cy + dy;
        out[i + 2] = cz + dz * pulseScale * tinySquish - localPush;
      }
      s.mesh.normals = computeVertexNormals(out, s.mesh.indices);
      s.mesh.bounds = computeBounds(out);
      s.mesh._gpuVersion = (s.mesh._gpuVersion || 0) + 1;
      s.mesh._normalsDirty = true;
    } else if (s.compressible) {
      // Smooth Gaussian indentation on volar skin / fascia / phantom directly under the probe footprint
      const indentCm = c * (s.layer === "surface" ? 1.05 : 0.42);
      if (indentCm < 0.002) {
        if (s._wasIndented) {
          out.set(rest);
          s.mesh.normals = computeVertexNormals(out, s.mesh.indices);
          s.mesh.bounds = computeBounds(out);
          s.mesh._gpuVersion = (s.mesh._gpuVersion || 0) + 1;
          s.mesh._normalsDirty = true;
          s._wasIndented = false;
        }
      } else {
        for (let i = 0; i < rest.length; i += 3) {
          const rx = rest[i] - ox;
          const ry = rest[i + 1] - oy;
          const rz = rest[i + 2] - oz;
          const along = rx * bx + ry * by + rz * bz;
          const perpSq = Math.max(0, rx * rx + ry * ry + rz * rz - along * along);
          const w = Math.exp(-perpSq / 8.5);
          out[i] = rest[i] + bx * indentCm * w;
          out[i + 1] = rest[i + 1] + by * indentCm * w;
          out[i + 2] = rest[i + 2] + bz * indentCm * w;
        }
        s.mesh.normals = computeVertexNormals(out, s.mesh.indices);
        s.mesh.bounds = computeBounds(out);
        s.mesh._gpuVersion = (s.mesh._gpuVersion || 0) + 1;
        s.mesh._normalsDirty = true;
        s._wasIndented = true;
      }
    }
  }
}

// =============================================================================
// LAYER 3: 3 PARAMETRIC TRANSDUCER MODELS WITH PROMINENT 3D NOTCH INDICATOR
// Local probe coords:
//   +Z = beamDir (into patient, footprint at z = 0, handle extends toward -Z)
//   +X = markDir (Notch side!)
//   +Y = planeNormal (elevation thickness)
// =============================================================================

function buildLoftedProbe(sections, segs = 24) {
  const pos = [];
  const idx = [];
  for (let i = 0; i < sections.length; i++) {
    const { z, rx, ry, power = 2.6, curveZ = 0 } = sections[i];
    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      // Superellipse for sleek ergonomic ultrasound probe casing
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
  // Cap front (footprint) and back (cable exit)
  const frontC = pos.length / 3;
  pos.push(0, 0, sections[0].z);
  for (let s = 0; s < segs; s++) idx.push(frontC, (s + 1) % segs, s);
  const backC = pos.length / 3;
  const last = (sections.length - 1) * segs;
  pos.push(0, 0, sections[sections.length - 1].z);
  for (let s = 0; s < segs; s++) idx.push(backC, last + s, last + ((s + 1) % segs));

  return makeMesh(pos, idx);
}

export const PROBE_SPECS = {
  linear: {
    id: "linear",
    name: "Linear",
    freqLabel: "10 MHz",
    footprintWidthCm: 4.2,
    sectorType: "linear",
    defaultDepthCm: 6.5,
    minDepthCm: 3.5,
    maxDepthCm: 10.0,
    apertureDeg: 0,
    defaultMarkerSide: "left",
  },
  phased: {
    id: "phased",
    name: "Phased Array",
    freqLabel: "2.5 MHz",
    footprintWidthCm: 1.7,
    sectorType: "phased",
    defaultDepthCm: 16.0,
    minDepthCm: 8.0,
    maxDepthCm: 24.0,
    apertureDeg: 82,
    defaultMarkerSide: "right",
  },
  curvilinear: {
    id: "curvilinear",
    name: "Curvilinear",
    freqLabel: "3.5 MHz",
    footprintWidthCm: 4.8,
    sectorType: "curvilinear",
    defaultDepthCm: 18.0,
    minDepthCm: 8.0,
    maxDepthCm: 24.0,
    apertureDeg: 66,
    defaultMarkerSide: "left",
  },
};

/**
 * Returns { body, lens, notch, cable } meshes in local probe coordinates.
 */
export function buildProbeModel(probeType = "linear") {
  let body;
  let lens;
  let notchX;
  let notchZ;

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
  } else {
    // Phased Array (small footprint for intercostal spaces)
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
  }

  // Prominent physical Notch ridge + glowing orientation indicator on the +X (markDir) side
  const notch = buildEllipsoid([notchX, 0, notchZ], [0.28, 0.42, 0.52], 12, 16);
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

  return { body, lens, notch, cable };
}

/**
 * Transform local probe coordinates into world coordinates given pose { origin, beamDir, markDir, planeNormal }.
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

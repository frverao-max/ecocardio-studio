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

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261219k";
import {
  buildRightArmSurfaceStructures,
  buildRightArmStructures,
  rightArmVolarSurfaceZ,
  rightArmCrossSection,
} from "./right-arm-anatomy.js?v=20261219k";

export {
  buildRightArmSurfaceStructures,
  buildRightArmStructures,
  rightArmVolarSurfaceZ,
  rightArmCrossSection,
};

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

  // Anatomically contoured anterior thoracic skin shell hugging the real AngioTAC ribcage
  // (tapers organically toward clavicles/shoulders above and costal arch below; no hard boxy edges)
  const skinPos = [];
  const skinIdx = [];
  const nx = 32;
  const ny = 24;
  for (let layer = 0; layer < 2; layer++) {
    const rOffset = layer === 0 ? 0.52 : -0.16;
    for (let j = 0; j <= ny; j++) {
      const v = j / ny;
      const y = -11.2 + v * 22.4;
      // Anatomical chest profile: slightly wider at pectoral level, gentler taper at upper thorax & waist
      const upperTaper = v > 0.72 ? 1.0 - Math.pow((v - 0.72) / 0.28, 1.8) * 0.16 : 1.0;
      const waistTaper = v < 0.24 ? 1.0 - Math.pow((0.24 - v) / 0.24, 1.7) * 0.11 : 1.0;
      const chestContour = 1.0 + Math.sin(v * Math.PI) * 0.04;
      const profileX = upperTaper * waistTaper * chestContour;
      const profileZ = (v > 0.75 ? 1.0 - ((v - 0.75) / 0.25) * 0.18 : 1.0) * (v < 0.2 ? 1.0 - ((0.2 - v) / 0.2) * 0.08 : 1.0);
      for (let i = 0; i <= nx; i++) {
        const u = i / nx - 0.5;
        const ang = u * Math.PI * 0.92;
        // Subtle sternal midline furrow & gentle pectoral fullness
        const sternalDip = Math.exp(-Math.pow(u / 0.085, 2)) * 0.36 * Math.sin(v * Math.PI);
        const rx = (14.45 * profileX) + rOffset;
        const rz = (9.15 * profileZ) + rOffset - sternalDip;
        skinPos.push(-0.65 + Math.sin(ang) * rx, y, -0.30 + Math.cos(ang) * rz);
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

export const buildRightForearmSurfaceStructures = buildRightArmSurfaceStructures;
export const buildNeckSoftSurfaceStructures = buildRightArmSurfaceStructures;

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

export const buildRightForearmStructures = buildRightArmStructures;
export const buildSuperficialVesselsStructures = buildRightArmStructures;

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

  // 5. Double-walled Sculpted Diaphragmatic Dome (Netter Lám. 2, 4 & 191):
  // Solid muscular-tendinous dome with elevated right hemidiaphragm (liver), central cardiac saddle, & real thickness
  const diagPos = [];
  const diagIdx = [];
  const dnx = 26, dnz = 18;
  const dStride = dnx + 1;
  const dLayerVerts = (dnx + 1) * (dnz + 1);
  for (let layer = 0; layer < 2; layer++) {
    const yThick = layer === 0 ? 0.16 : -0.16;
    for (let iz = 0; iz <= dnz; iz++) {
      const vz = (iz / dnz) * 2 - 1;
      for (let ix = 0; ix <= dnx; ix++) {
        const vx = (ix / dnx) * 2 - 1;
        // Elliptical ribcage footprint so diaphragm fits cleanly inside the costal arch
        const rEll = Math.min(1.0, Math.hypot(vx, vz));
        const ang = Math.atan2(vz, vx);
        const x = -0.8 + Math.cos(ang) * rEll * 10.6;
        const z = 0.2 + Math.sin(ang) * rEll * 6.2;
        // Right hemidiaphragm ~1.5 cm higher over liver dome; subtle central pericardial saddle; sloping peripheral crura
        const domeR = Math.exp(-Math.pow((x + 5.2) / 5.1, 2) - Math.pow((z - 0.3) / 4.8, 2)) * 2.05;
        const domeL = Math.exp(-Math.pow((x - 4.8) / 4.8, 2) - Math.pow((z - 0.1) / 4.6, 2)) * 1.45;
        const cardiacSaddle = Math.exp(-Math.pow((x - 0.4) / 3.2, 2) - Math.pow((z - 1.2) / 3.4, 2)) * 0.35;
        const skirtDrop = Math.pow(rEll, 2.6) * 2.15;
        const y = -5.95 + domeR + domeL - cardiacSaddle - skirtDrop + yThick;
        diagPos.push(x, y, z);
      }
    }
  }
  for (let iz = 0; iz < dnz; iz++) {
    for (let ix = 0; ix < dnx; ix++) {
      const a = iz * dStride + ix;
      const b = a + 1;
      const c = a + dStride;
      const d = c + 1;
      diagIdx.push(a, b, d, a, d, c);
      const ab = a + dLayerVerts;
      const bb = b + dLayerVerts;
      const cb = c + dLayerVerts;
      const db = d + dLayerVerts;
      diagIdx.push(ab, db, bb, ab, cb, db);
    }
  }
  const diaphragmMesh = makeMesh(diagPos, diagIdx);

  // 6. Sculpted Bilateral Lungs with Conical Apices, Diaphragmatic Concavity, Oblique Fissures & Left Cardiac Notch
  const rightLung = buildEllipsoid([-7.9, 0.7, -0.1], [4.5, 7.8, 5.4], 20, 26, ([x, y, z], ux, uy, uz) => {
    // Taper gracefully toward the 1st-rib lung apex above, flare slightly at costophrenic base below
    const apexTaper = uy > 0 ? 1.0 - Math.pow(uy, 1.65) * 0.48 : 1.0 + Math.abs(uy) * 0.12;
    const nx = -7.9 + (x + 7.9) * apexTaper;
    const nz = -0.1 + (z + 0.1) * (uy > 0 ? 1.0 - Math.pow(uy, 1.7) * 0.40 : 1.0);
    // Mediastinal flattening facing the RA/SVC
    const medFlat = ux > 0.18 ? (ux - 0.18) * 1.45 : 0;
    // Concave diaphragmatic base hugging the right hemidiaphragm
    const baseConcave = uy < -0.58 ? (Math.abs(uy) - 0.58) * (1.0 - 0.5 * (ux * ux + uz * uz)) * 2.1 : 0;
    // Subtle oblique fissure indentation
    const fissDist = Math.abs((uy + 0.15) * 1.15 + uz * 0.65);
    const fissGroove = Math.exp(-Math.pow(fissDist / 0.11, 2)) * 0.22;
    return [nx - medFlat - fissGroove * ux, y + baseConcave, nz - fissGroove * uz];
  });
  const leftLung = buildEllipsoid([8.4, 0.85, -0.35], [4.35, 7.65, 5.2], 20, 26, ([x, y, z], ux, uy, uz) => {
    const apexTaper = uy > 0 ? 1.0 - Math.pow(uy, 1.65) * 0.48 : 1.0 + Math.abs(uy) * 0.10;
    const nx = 8.4 + (x - 8.4) * apexTaper;
    const nz = -0.35 + (z + 0.35) * (uy > 0 ? 1.0 - Math.pow(uy, 1.7) * 0.40 : 1.0);
    // Anatomical Left Cardiac Notch + Lingula wrapping around the anterior-left cardiac apex/parasternal window
    const notchMask = ux < -0.05 && uz > -0.15 && uy > -0.68 && uy < 0.36
      ? Math.pow(Math.min(1, (-ux - 0.05) / 0.95), 0.9) * Math.max(0, (uz + 0.15) / 1.15) * Math.sin(((uy + 0.68) / 1.04) * Math.PI)
      : 0;
    const baseConcave = uy < -0.60 ? (Math.abs(uy) - 0.60) * (1.0 - 0.5 * (ux * ux + uz * uz)) * 1.7 : 0;
    const fissDist = Math.abs((uy + 0.08) * 1.12 + uz * 0.68);
    const fissGroove = Math.exp(-Math.pow(fissDist / 0.11, 2)) * 0.22;
    return [nx + notchMask * 2.85 - fissGroove * ux, y + baseConcave, nz - notchMask * 0.75 - fissGroove * uz];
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
      color3D: [0.76, 0.39, 0.36],
      opacity3D: 0.86,
      echogenicity: 0.92,
      wallEchogenicity: 0.95,
      acousticImpedance: 0.90,
      acousticShadow: false,
      compressible: false,
      noOutline: false,
      outlineScale: 0.50,
      restPositions: new Float32Array(diaphragmMesh.positions),
      mesh: diaphragmMesh,
    },
    {
      id: "lungs",
      name: "Pulmones y pleuras · Escotadura cardíaca (Netter Lám. 1 y 5)",
      shortLabel: "Pulmón (Aire)",
      layer: "structures",
      group: "lungs",
      color3D: [0.85, 0.61, 0.66],
      opacity3D: 0.42,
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
export function applyCompressionAndPulse(structures, pose, compression01, pulse01, options = {}) {
  const c = Math.max(0, Math.min(1, compression01));
  const tourniquet = Boolean(options?.tourniquet);
  const [ox, oy, oz] = pose.origin;
  const [bx, by, bz] = pose.beamDir;

  for (const s of structures) {
    if (!s.restPositions) continue;
    const rest = s.restPositions;
    const out = s.mesh.positions;

    if (s.compressibleVein) {
      const isSuperficial = s.group === "superficial_veins";
      // Realistic venous collapse & tourniquet engorgement along true curved vessel centerline!
      if (c < 0.004 && !tourniquet) {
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

      // Venous tourniquet (PMC11586153): dilates superficial veins +24% width / +34% AP (rounder & turgid)
      // and raises venous pressure (~45 mmHg) so they resist light probe pressure before collapsing!
      const dilX = tourniquet ? (isSuperficial ? 1.24 : 1.10) : 1.0;
      const dilZ = tourniquet ? (isSuperficial ? 1.34 : 1.14) : 1.0;
      // Differential compressibility:
      // - Superficial veins without tourniquet: ultra-low pressure (~8 mmHg) -> flatten under light pressure (15-35%) & coapt by ~55%!
      // - Superficial veins WITH tourniquet: firmer resistance -> coapt by ~80%!
      // - Deep venae comitantes: cushioned under deep fascia -> coapt by ~78% (or ~88% with tourniquet).
      const collapseRate = isSuperficial
        ? (tourniquet ? 1.15 : 1.68)
        : (tourniquet ? 1.02 : 1.20);

      const rc = s.mesh.ringCenters;
      for (let i = 0; i < rest.length; i += 3) {
        const cx = rc ? rc[i] : s.vesselCenter[0];
        const cy = rc ? rc[i + 1] : rest[i + 1];
        const cz = rc ? rc[i + 2] : s.vesselCenter[2];
        const dx = rest[i] - cx;
        const dy = rest[i + 1] - cy;
        const dz = rest[i + 2] - cz;

        // Strongest compression right beneath the linear probe footprint
        const latDist = Math.abs(cx - ox);
        const axDist = Math.abs(cy - oy);
        const focus =
          Math.exp(-(latDist * latDist) / 10.5) *
          Math.exp(-(axDist * axDist) / 14.0);
        const effC = Math.min(1, c * (0.30 + 0.96 * focus));
        const collapseProg = Math.min(1, effC * collapseRate);

        // Smooth wall coaptation ("kissing walls") with authentic constant-perimeter lateral spreading
        const sz = Math.max(0.05, 1 - 0.95 * Math.pow(collapseProg, 0.88));
        const sx = 1 + 0.44 * (1 - sz);

        // Compute probe-axis tissue displacement so vein ALWAYS stays strictly beneath indented skin
        const rx = cx - ox;
        const ry = cy - oy;
        const rz = cz - oz;
        const along = rx * bx + ry * by + rz * bz;
        const perpSq = Math.max(0, rx * rx + ry * ry + rz * rz - along * along);
        const wSkin = Math.exp(-perpSq / 8.5);
        const pushDown = isSuperficial
          ? c * 0.44 * wSkin + collapseProg * 0.05
          : c * 0.24 * wSkin;

        out[i] = cx + dx * dilX * sx;
        out[i + 1] = cy + dy;
        out[i + 2] = cz + dz * dilZ * sz - pushDown;
      }
      s.mesh.normals = computeVertexNormals(out, s.mesh.indices);
      s.mesh.bounds = computeBounds(out);
      s.mesh._gpuVersion = (s.mesh._gpuVersion || 0) + 1;
      s.mesh._normalsDirty = true;
      s._wasDeformed = true;
    } else if (s.pulsatileArtery) {
      // Arteries resist compression (<7% flattening at max pressure) and visibly amplify radial
      // pulsation at moderate probe pressure (25–60%, approaching diastolic BP · PMC11586153)!
      const rc = s.mesh.ringCenters;
      const pulseBoost = 1 + 0.45 * Math.exp(-Math.pow((c - 0.42) / 0.24, 2));
      const pulseScale = 1 + 0.11 * pulse01 * pulseBoost;
      const tinySquish = 1 - 0.07 * c * c;
      const pushDown = c * 0.20;
      for (let i = 0; i < rest.length; i += 3) {
        const cx = rc ? rc[i] : s.vesselCenter[0];
        const cy = rc ? rc[i + 1] : rest[i + 1];
        const cz = rc ? rc[i + 2] : s.vesselCenter[2];
        const dx = rest[i] - cx;
        const dy = rest[i + 1] - cy;
        const dz = rest[i + 2] - cz;
        const axDist = Math.abs(cy - oy);
        const localPush = pushDown * Math.exp(-(axDist * axDist) / 14.0);
        out[i] = cx + dx * pulseScale * (1 + 0.03 * c);
        out[i + 1] = cy + dy;
        out[i + 2] = cz + dz * pulseScale * tinySquish - localPush;
      }
      s.mesh.normals = computeVertexNormals(out, s.mesh.indices);
      s.mesh.bounds = computeBounds(out);
      s.mesh._gpuVersion = (s.mesh._gpuVersion || 0) + 1;
      s.mesh._normalsDirty = true;
    } else if (s.compressible) {
      // Smooth Gaussian indentation on volar skin (max 5.8 mm) -> deep fascia (3.6 mm) -> muscles (2.4 mm)
      // Synchronized with probe slideDepthCm so superficial veins flatten cleanly inside the subcutis!
      const maxIndent =
        s.layer === "surface" && s.id !== "fascia" ? 0.58
        : s.id === "fascia" ? 0.36
        : 0.24;
      const indentCm = c * maxIndent;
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

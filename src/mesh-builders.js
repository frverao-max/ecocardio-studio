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

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs";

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

export function buildNeckSoftSurfaceStructures() {
  const pad = buildSubdividedSlab([0, 0, 5.2], [13.5, 11.5], 24, 18, 0.75);
  return [
    {
      id: "skin",
      name: "Superficie cervical blanda (piel + gel)",
      shortLabel: "Skin",
      layer: "surface",
      color3D: [0.93, 0.74, 0.62],
      opacity3D: 0.32,
      echogenicity: 0.46,
      acousticImpedance: 0.48,
      acousticShadow: false,
      compressible: true,
      noOutline: true,
      restPositions: new Float32Array(pad.positions),
      mesh: pad,
    },
  ];
}

export function buildFlatPhantomSurfaceStructures() {
  const pad = buildSubdividedSlab([0, 0, 5.2], [14.5, 12.0], 22, 18, 0.7);
  return [
    {
      id: "phantom",
      name: "Phantom acústico plano (entrenamiento)",
      shortLabel: "Phantom",
      layer: "surface",
      color3D: [0.54, 0.75, 0.69],
      opacity3D: 0.3,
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
// LAYER 2: SUPERFICIAL VESSELS (COMPRESSIBLE IJV + PULSATILE CCA + TRACHEA/THYROID)
// =============================================================================

export function buildSuperficialVesselsStructures() {
  // Vessels run along Y (superior-inferior), located ~2.2-2.8 cm below skin (Z = 5.2 -> vessel Z ~ 2.4..3.1)
  const makeVesselCylinder = (cx, cz, rx, rz, lengthY = 11.0, rings = 28, segs = 28) => {
    const pos = [];
    const idx = [];
    for (let r = 0; r <= rings; r++) {
      const y = -lengthY * 0.5 + (r / rings) * lengthY;
      for (let s = 0; s < segs; s++) {
        const ang = (s / segs) * Math.PI * 2;
        pos.push(cx + Math.cos(ang) * rx, y, cz + Math.sin(ang) * rz);
      }
    }
    for (let r = 0; r < rings; r++) {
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
  };

  // Internal Jugular Vein (IJV): lateral (+X = +1.45 cm), slightly shallower (Z = 3.1 cm), larger & oval, HIGHLY COMPRESSIBLE
  const ijvMesh = makeVesselCylinder(1.45, 3.15, 0.92, 0.72, 10.6, 28, 30);
  // Common Carotid Artery (CCA): medial (+X = -0.65 cm), slightly deeper (Z = 2.45 cm), circular, PULSATILE & RESISTANT
  const ccaMesh = makeVesselCylinder(-0.65, 2.45, 0.56, 0.56, 10.6, 26, 28);
  // Trachea (medial landmark at X = -3.1, Z = 2.55): bright cartilaginous anterior ring + acoustic shadow
  const tracheaMesh = makeVesselCylinder(-3.2, 2.55, 0.98, 0.95, 10.6, 20, 24);
  // Thyroid lobe / fascial bed (between CCA and trachea)
  const thyroidMesh = buildEllipsoid([-2.05, 0.0, 2.85], [0.85, 2.9, 0.95], 14, 20);

  return [
    {
      id: "ijv",
      name: "Vena Yugular Interna (IJV)",
      shortLabel: "IJV (Vein)",
      layer: "structures",
      group: "vessels",
      color3D: [0.31, 0.58, 0.90],
      opacity3D: 1.0,
      echogenicity: 0.1,
      wallEchogenicity: 0.76,
      acousticImpedance: 0.72,
      acousticShadow: false,
      hollowLumen: true,
      compressible: true,
      vesselCenter: [1.45, 0, 3.15],
      restPositions: new Float32Array(ijvMesh.positions),
      mesh: ijvMesh,
    },
    {
      id: "cca",
      name: "Arteria Carótida Común (CCA)",
      shortLabel: "Carotid (Art)",
      layer: "structures",
      group: "vessels",
      color3D: [0.91, 0.30, 0.31],
      opacity3D: 1.0,
      echogenicity: 0.08,
      wallEchogenicity: 0.92,
      acousticImpedance: 0.86,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      pulsatile: true,
      vesselCenter: [-0.65, 0, 2.45],
      restPositions: new Float32Array(ccaMesh.positions),
      mesh: ccaMesh,
    },
    {
      id: "trachea",
      name: "Tráquea (referencia medial)",
      shortLabel: "Trachea",
      layer: "structures",
      group: "vessels",
      color3D: [0.88, 0.84, 0.76],
      opacity3D: 1.0,
      echogenicity: 0.94,
      acousticImpedance: 0.95,
      acousticShadow: true,
      compressible: false,
      restPositions: new Float32Array(tracheaMesh.positions),
      mesh: tracheaMesh,
    },
    {
      id: "thyroid",
      name: "Lóbulo tiroideo / fascia cervical",
      shortLabel: "Thyroid",
      layer: "structures",
      group: "vessels",
      color3D: [0.85, 0.54, 0.55],
      opacity3D: 1.0,
      echogenicity: 0.56,
      acousticImpedance: 0.52,
      acousticShadow: false,
      compressible: true,
      restPositions: new Float32Array(thyroidMesh.positions),
      mesh: thyroidMesh,
    },
  ];
}

// =============================================================================
// LAYER 2 EXTRAS: ANATOMICAL PERICARDIUM & BILOBAR LIVER (FOR NIH HEART)
// =============================================================================

export function buildPericardiumAndLiverStructures() {
  // Anatomical fibrous pericardial sac snugly wrapping the NIH heart chambers
  const pericardiumMesh = buildEllipsoid(
    [0.95, -0.75, 0.45],
    [5.75, 5.15, 4.95],
    22,
    30,
    ([x, y, z], ux, uy, uz) => {
      // Taper gently toward the left-inferior-anterior LV apex
      const apexPull = Math.max(0, ux * 0.65 - uy * 0.55 + uz * 0.52);
      return [
        x + apexPull * 1.15,
        y - apexPull * 0.85,
        z + apexPull * 0.75,
      ];
    }
  );

  // Bilobar anatomical liver (right dome + tapered left lobe serving as subcostal acoustic window)
  const rightLobe = buildEllipsoid(
    [-6.6, -7.7, 0.9],
    [4.4, 3.0, 3.8],
    18,
    24,
    ([x, y, z], ux, uy, uz) => {
      // Flat diaphragmatic dome on top, concave visceral underside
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
      // Taper sharply toward patient left (+X) under xiphoid
      const taper = ux > 0 ? 1 - 0.52 * ux : 1;
      return [x, y + (1 - taper) * 0.55, z - 0.25 * uy];
    }
  );
  const liverMesh = mergeMeshes([rightLobe, leftLobe]);

  return [
    {
      id: "pericardium",
      name: "Pericardio fibroso",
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
  ];
}

// =============================================================================
// REAL-TIME PHYSICAL COMPRESSION & PULSATILITY DEFORMATION
// =============================================================================

/**
 * Apply physical probe compression + arterial pulsatility to Surface & Vessel structures.
 * @param {Array} structures - surface and/or vessel structure objects
 * @param {object} pose - active probe pose { origin, beamDir, markDir, planeNormal }
 * @param {number} compression01 - 0..1 compression level
 * @param {number} pulse01 - 0..1 arterial systolic expansion
 */
export function applyCompressionAndPulse(structures, pose, compression01, pulse01) {
  const c = Math.max(0, Math.min(1, compression01));
  const [ox, oy, oz] = pose.origin;
  const [bx, by, bz] = pose.beamDir;

  for (const s of structures) {
    if (!s.restPositions) continue;
    const rest = s.restPositions;
    const out = s.mesh.positions;

    if (s.id === "ijv") {
      // Realistic venous collapse: anteroposterior axis flattens down to ~4% lumen while lateral widens slightly
      const [vcx, vcy, vcz] = s.vesselCenter;
      const distLat = Math.hypot(ox - vcx, (oy - vcy) * 0.25);
      const localFocus = Math.exp(-(distLat * distLat) / 14.0);
      const effC = Math.min(1, c * (0.55 + 0.55 * localFocus));
      const scaleZ = Math.max(0.04, 1 - 0.96 * Math.pow(effC, 0.85));
      const scaleX = 1 + 0.34 * effC;
      const pushDown = effC * 0.55;
      for (let i = 0; i < rest.length; i += 3) {
        const dx = rest[i] - vcx;
        const dy = rest[i + 1] - vcy;
        const dz = rest[i + 2] - vcz;
        const axialFalloff = Math.exp(-((rest[i + 1] - oy) * (rest[i + 1] - oy)) / 18.0);
        const sz = 1 - (1 - scaleZ) * (0.35 + 0.65 * axialFalloff);
        const sx = 1 + (scaleX - 1) * (0.35 + 0.65 * axialFalloff);
        out[i] = vcx + dx * sx;
        out[i + 1] = rest[i + 1];
        out[i + 2] = vcz + dz * sz - pushDown * (0.35 + 0.65 * axialFalloff);
      }
      s.mesh.normals = computeVertexNormals(out, s.mesh.indices);
      s.mesh.bounds = computeBounds(out);
      s.mesh._gpuVersion = (s.mesh._gpuVersion || 0) + 1;
      s.mesh._normalsDirty = true;
    } else if (s.id === "cca") {
      // Carotid resists compression (max ~10% flattening at extreme pressure) and visibly pulses
      const [vcx, , vcz] = s.vesselCenter;
      const pulseScale = 1 + 0.085 * pulse01;
      const tinySquish = 1 - 0.09 * c * c;
      const pushDown = c * 0.14;
      for (let i = 0; i < rest.length; i += 3) {
        const dx = rest[i] - vcx;
        const dz = rest[i + 2] - vcz;
        out[i] = vcx + dx * pulseScale * (1 + 0.04 * c);
        out[i + 1] = rest[i + 1];
        out[i + 2] = vcz + dz * pulseScale * tinySquish - pushDown;
      }
      s.mesh.normals = computeVertexNormals(out, s.mesh.indices);
      s.mesh.bounds = computeBounds(out);
      s.mesh._gpuVersion = (s.mesh._gpuVersion || 0) + 1;
      s.mesh._normalsDirty = true;
    } else if (s.compressible) {
      // Smooth Gaussian indentation on skin / phantom / thyroid under the probe footprint
      const indentCm = c * (s.layer === "surface" ? 1.15 : 0.45);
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

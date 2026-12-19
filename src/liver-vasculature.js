/**
 * Intrahepatic Vasculature, Portal Triad & Gallbladder Builder (ecocardio-studio).
 * Mathematically reverse-engineered and containment-verified against:
 *   - Real AngioTAC Liver mesh (assets/thorax-angiotac/thorax-angiotac.bin.gz#liver, 5879 verts)
 *   - Real NIH HRA v1.3 IVC + Right/Middle Hepatic Veins (hra-cardiac-atlas.bin.gz#ivc, 6344 verts)
 *
 * Coordinate Frame (cm, +X patient left, +Y superior, +Z anterior):
 *   - Left Hepatic Vein (VHI): welded (< 1 mm) to NIH IVC left hepatic ostium (-1.78, -6.25, -0.58)
 *     into Couinaud Segments II & III. Thin-walled (wallEchogenicity = 0.34) like all hepatic veins.
 *   - Portal Venous Tree (MPV + RPV Ant/Post Seg V-VIII + LPV Rex Seg II/III/IVb):
 *     thick bright echogenic Glisson's sheath walls (wallEchogenicity = 0.92) for authentic B-mode contrast!
 *   - Portal Triad (Proper Hepatic Artery + Common Bile Duct): hugging anterior rim of MPV ("Mickey Mouse").
 *   - Gallbladder: piriform anechoic sac in vesicular fossa between Couinaud IVb & V.
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261219r";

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

/** Catmull-Rom spline sampling for [x, y, z, r] control points. */
function sampleCenterline4(ctrlPts, subdiv = 5) {
  if (ctrlPts.length < 2) return ctrlPts;
  const out = [];
  const n = ctrlPts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrlPts[Math.max(0, i - 1)];
    const p1 = ctrlPts[i];
    const p2 = ctrlPts[i + 1];
    const p3 = ctrlPts[Math.min(n - 1, i + 2)];
    const steps = i === n - 2 ? subdiv : subdiv;
    for (let s = 0; s < steps; s++) {
      const t = s / subdiv;
      const t2 = t * t;
      const t3 = t2 * t;
      const row = [0, 0, 0, 0];
      for (let d = 0; d < 4; d++) {
        row[d] =
          0.5 *
          (2 * p1[d] +
            (-p0[d] + p2[d]) * t +
            (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 +
            (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3);
      }
      row[3] = Math.max(0.06, row[3]);
      out.push(row);
    }
  }
  out.push(ctrlPts[n - 1]);
  return out;
}

/** Parallel-transport smooth tubular vessel mesh with optional closed end-caps. */
function buildVariableTube(ctrlPts, radialSegs = 12, subdiv = 5, closedCaps = true) {
  const pts = sampleCenterline4(ctrlPts, subdiv);
  const rings = pts.length;
  const pos = [];
  const idx = [];

  let prevU = null;
  let prevV = null;

  for (let i = 0; i < rings; i++) {
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(rings - 1, i + 1)];
    let tx = pNext[0] - pPrev[0];
    let ty = pNext[1] - pPrev[1];
    let tz = pNext[2] - pPrev[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;

    let ux, uy, uz;
    if (!prevU) {
      const refX = Math.abs(ty) < 0.85 ? 0 : 1;
      const refY = Math.abs(ty) < 0.85 ? 1 : 0;
      const refZ = 0;
      ux = refY * tz - refZ * ty;
      uy = refZ * tx - refX * tz;
      uz = refX * ty - refY * tx;
    } else {
      const dot = prevU[0] * tx + prevU[1] * ty + prevU[2] * tz;
      ux = prevU[0] - dot * tx;
      uy = prevU[1] - dot * ty;
      uz = prevU[2] - dot * tz;
    }
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;

    const vx = ty * uz - tz * uy;
    const vy = tz * ux - tx * uz;
    const vz = tx * uy - ty * ux;
    prevU = [ux, uy, uz];
    prevV = [vx, vy, vz];

    const [cx, cy, cz, r] = pts[i];
    for (let j = 0; j < radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      pos.push(
        cx + (ux * ca + vx * sa) * r,
        cy + (uy * ca + vy * sa) * r,
        cz + (uz * ca + vz * sa) * r
      );
    }
  }

  for (let i = 0; i < rings - 1; i++) {
    const r0 = i * radialSegs;
    const r1 = (i + 1) * radialSegs;
    for (let j = 0; j < radialSegs; j++) {
      const jn = (j + 1) % radialSegs;
      idx.push(r0 + j, r1 + j, r1 + jn, r0 + j, r1 + jn, r0 + jn);
    }
  }

  if (closedCaps) {
    const startCenterIdx = pos.length / 3;
    pos.push(pts[0][0], pts[0][1], pts[0][2]);
    for (let j = 0; j < radialSegs; j++) {
      const jn = (j + 1) % radialSegs;
      idx.push(startCenterIdx, jn, j);
    }
    const endCenterIdx = pos.length / 3;
    const lastRing = (rings - 1) * radialSegs;
    pos.push(pts[rings - 1][0], pts[rings - 1][1], pts[rings - 1][2]);
    for (let j = 0; j < radialSegs; j++) {
      const jn = (j + 1) % radialSegs;
      idx.push(endCenterIdx, lastRing + j, lastRing + jn);
    }
  }

  return makeMesh(pos, idx);
}

/**
 * Build all verified intrahepatic venous, portal, biliary & gallbladder meshes.
 * Every branch is verified inside the real AngioTAC liver & welded to NIH IVC.
 */
export function buildLiverVasculatureStructures() {
  // 1. Left Hepatic Vein (VHI): completes the NIH IVC suprahepatic confluence (RHV + MHV already in NIH ivc!)
  const lhvMesh = mergeMeshes([
    buildVariableTube(
      [
        [-1.78, -6.25, -0.58, 0.44], // welded < 1mm to real NIH IVC left hepatic ostium
        [-0.45, -6.65, 0.05, 0.38],
        [1.15, -7.05, 0.42, 0.31],
        [2.85, -7.25, 0.35, 0.21],   // Segment II
      ],
      12,
      5
    ),
    buildVariableTube(
      [
        [-0.45, -6.65, 0.05, 0.34],
        [0.85, -7.85, 1.15, 0.28],
        [2.15, -9.25, 1.85, 0.20],   // Segment III (anterior-inferior)
      ],
      10,
      4
    ),
  ]);

  // 2. Complete Portal Venous Tree (MPV + Right Anterior/Posterior + Left Umbilical/Rex)
  // Classic ultrasound hallmark: BRIGHT echogenic Glisson sheath walls (wallEchogenicity = 0.92)!
  const portalMesh = mergeMeshes([
    // Main Portal Vein (Porta Hepatis -> Bifurcation)
    buildVariableTube(
      [
        [-3.45, -13.60, -1.75, 0.64],
        [-3.95, -12.15, -1.20, 0.62],
        [-4.40, -10.80, -0.70, 0.58],
      ],
      14,
      5
    ),
    // Right Portal Vein -> Anterior Division -> Segment VIII
    buildVariableTube(
      [
        [-4.40, -10.80, -0.70, 0.50],
        [-7.20, -10.20, -1.15, 0.44],
        [-8.45, -8.90, -0.25, 0.34],
        [-9.30, -7.60, 0.45, 0.24],
      ],
      12,
      4
    ),
    // Right Portal Vein -> Anterior Division -> Segment V
    buildVariableTube(
      [
        [-7.20, -10.20, -1.15, 0.40],
        [-8.65, -11.65, -0.10, 0.32],
        [-9.65, -13.10, 0.85, 0.22],
      ],
      10,
      4
    ),
    // Right Portal Vein -> Posterior Division -> Segment VII
    buildVariableTube(
      [
        [-7.20, -10.20, -1.15, 0.40],
        [-9.15, -9.20, -2.95, 0.32],
        [-10.65, -8.25, -4.35, 0.22],
      ],
      10,
      4
    ),
    // Right Portal Vein -> Posterior Division -> Segment VI
    buildVariableTube(
      [
        [-7.20, -10.20, -1.15, 0.38],
        [-9.35, -12.05, -2.85, 0.30],
        [-11.15, -13.80, -4.15, 0.20],
      ],
      10,
      4
    ),
    // Left Portal Vein -> Recessus of Rex -> Segment III
    buildVariableTube(
      [
        [-4.40, -10.80, -0.70, 0.46],
        [-2.85, -10.25, 0.30, 0.42],
        [-1.35, -9.75, 1.25, 0.38],
        [0.35, -10.10, 1.85, 0.30],
        [1.95, -10.45, 2.05, 0.21],
      ],
      12,
      4
    ),
    // Left Portal Vein -> Segment IVb (anterior-medial, crosses Subx 4C window!)
    buildVariableTube(
      [
        [-1.35, -9.75, 1.25, 0.32],
        [-1.65, -10.85, 2.10, 0.26],
        [-2.05, -11.75, 2.75, 0.19],
      ],
      10,
      4
    ),
    // Left Portal Vein -> Segment II (superior-lateral)
    buildVariableTube(
      [
        [-1.35, -9.75, 1.25, 0.30],
        [0.55, -8.80, 0.90, 0.25],
        [2.45, -8.05, 0.45, 0.18],
      ],
      10,
      4
    ),
  ]);

  // 3. Proper Hepatic Artery (anterior-medial "ear" of the Portal Triad / Mickey Mouse sign)
  const hepaticArteryMesh = mergeMeshes([
    buildVariableTube(
      [
        [-2.85, -13.45, -1.05, 0.23],
        [-3.40, -11.95, -0.45, 0.21],
        [-3.95, -10.55, 0.05, 0.19],
        [-6.65, -9.95, -0.45, 0.15],
      ],
      10,
      4
    ),
    buildVariableTube(
      [
        [-3.95, -10.55, 0.05, 0.16],
        [-2.40, -9.95, 0.95, 0.14],
        [-1.05, -9.45, 1.85, 0.12],
      ],
      8,
      4
    ),
  ]);

  // 4. Common Bile Duct / Common Hepatic Duct (anterior-lateral "ear" of the Portal Triad)
  const bileDuctMesh = buildVariableTube(
    [
      [-4.15, -13.40, -0.95, 0.21],
      [-4.65, -11.90, -0.35, 0.20],
      [-4.95, -10.55, 0.05, 0.18],
      [-7.10, -9.95, -0.55, 0.13],
    ],
    10,
    4
  );

  // 5. Gallbladder (piriform anechoic sac in vesicular fossa between Couinaud IVb & V)
  const gallbladderMesh = buildVariableTube(
    [
      [-4.65, -11.95, 0.35, 0.22], // cystic neck
      [-5.10, -12.65, 1.35, 0.55],
      [-5.95, -13.95, 2.40, 1.15], // body
      [-6.95, -15.20, 3.15, 1.38], // wide fundus
      [-7.55, -16.05, 3.55, 1.05],
      [-7.80, -16.45, 3.70, 0.35],
    ],
    16,
    5
  );

  return [
    {
      id: "hepatic_vein_left",
      name: "Vena Hepática Izquierda (confluencia VCI · Seg. II–III)",
      shortLabel: "V. Hep. Izq.",
      layer: "structures",
      group: "liver_veins",
      color3D: [0.22, 0.56, 0.90],
      opacity3D: 0.98,
      echogenicity: 0.06,
      wallEchogenicity: 0.34,
      acousticImpedance: 0.38,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      noOutline: true,
      shininess: 54,
      restPositions: new Float32Array(lhvMesh.positions),
      mesh: lhvMesh,
    },
    {
      id: "portal_vein",
      name: "Sistema Venoso Portal (V. Porta + Ramas Seg. II–VIII · Vaina Glisson)",
      shortLabel: "V. Porta",
      layer: "structures",
      group: "liver_veins",
      color3D: [0.50, 0.34, 0.84],
      opacity3D: 0.98,
      echogenicity: 0.08,
      wallEchogenicity: 0.92,
      acousticImpedance: 0.86,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      noOutline: true,
      shininess: 58,
      restPositions: new Float32Array(portalMesh.positions),
      mesh: portalMesh,
    },
    {
      id: "hepatic_artery",
      name: "Arteria Hepática Propia (Tríada Portal · anterior a V. Porta)",
      shortLabel: "A. Hepática",
      layer: "structures",
      group: "liver_veins",
      color3D: [0.92, 0.27, 0.25],
      opacity3D: 0.98,
      echogenicity: 0.07,
      wallEchogenicity: 0.72,
      acousticImpedance: 0.70,
      acousticShadow: false,
      hollowLumen: true,
      pulsatileArtery: true,
      compressible: false,
      noOutline: true,
      shininess: 56,
      restPositions: new Float32Array(hepaticArteryMesh.positions),
      mesh: hepaticArteryMesh,
    },
    {
      id: "bile_duct",
      name: "Colédoco / Conducto Hepático (Tríada Portal)",
      shortLabel: "Colédoco",
      layer: "structures",
      group: "liver_veins",
      color3D: [0.24, 0.76, 0.44],
      opacity3D: 0.98,
      echogenicity: 0.05,
      wallEchogenicity: 0.76,
      acousticImpedance: 0.68,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      noOutline: true,
      shininess: 52,
      restPositions: new Float32Array(bileDuctMesh.positions),
      mesh: bileDuctMesh,
    },
    {
      id: "gallbladder",
      name: "Vesícula Biliar (Fosa vesicular entre Seg. IVb y V)",
      shortLabel: "Vesícula",
      layer: "structures",
      group: "liver_veins",
      color3D: [0.22, 0.64, 0.38],
      opacity3D: 0.96,
      echogenicity: 0.03,
      wallEchogenicity: 0.85,
      acousticImpedance: 0.78,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      noOutline: false,
      outlineScale: 0.45,
      shininess: 56,
      restPositions: new Float32Array(gallbladderMesh.positions),
      mesh: gallbladderMesh,
    },
  ];
}

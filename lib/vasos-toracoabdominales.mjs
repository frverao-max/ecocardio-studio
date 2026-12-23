/**
 * Pieza modular pura (sin DOM ni WebGL): Vasos Toracoabdominales de 4. Tórax (`EC-24`).
 *
 * Completa los grandes vasos del tórax y abdomen superior alineados 1:1 con el atlas cardíaco
 * NIH HRA v1.3 (`svc`, `ivc`, `aorta`, `desc_aorta`) y el hígado/diafragma AngioTAC:
 *   1. `ivc_abdominal`       — Vena Cava Inferior retrohepática/abdominal (colapso inspiratorio ~38%)
 *   2. `svc_brachiocephalic` — Vena Cava Superior distal + Troncos Venosos Braquiocefálicos Der/Izq
 *   3. `hepatic_veins`       — 3 Venas Hepáticas (Derecha, Media, Izquierda) drenando en la VCI
 *   4. `portal_vein`         — Vena Porta hepática (tronco + ramas derecha e izquierda en hilio)
 *   5. `abdominal_aorta`     — Aorta descendente/abdominal paralela a la izquierda de la VCI (pulsátil)
 *   6. `hepatic_artery`      — Tronco Celíaco + Arteria Hepática propia + Arteria Esplénica (pulsátil)
 *   7. `supraaortic_arteries`— Arco supraaórtico (Braquiocefálico, Carótida izq., Subclavia izq.)
 *
 * Conteo total liviano (~2.200 vértices en 7 piezas) para mantener 60 FPS en 4. Tórax.
 */

import { computeBounds, computeVertexNormals } from "./decode-atlas.mjs?v=20261220k";

function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
    0.5 * (2 * p1[2] + (-p0[2] + p2[2]) * t + (2 * p0[2] - 5 * p1[2] + 4 * p2[2] - p3[2]) * t2 + (-p0[2] + 3 * p1[2] - 3 * p2[2] + p3[2]) * t3),
  ];
}

function sampleSpline(ctrlPts, stepsPerSeg = 4) {
  const out = [];
  const n = ctrlPts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrlPts[Math.max(0, i - 1)];
    const p1 = ctrlPts[i];
    const p2 = ctrlPts[i + 1];
    const p3 = ctrlPts[Math.min(n - 1, i + 2)];
    for (let s = 0; s < stepsPerSeg; s++) {
      out.push(catmullRomPoint(p0, p1, p2, p3, s / stepsPerSeg));
    }
  }
  out.push(ctrlPts[n - 1]);
  return out;
}

function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function cross3(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function buildVesselTube(pts, rStart, rEnd, radialSegs = 10) {
  const pos = [];
  const idx = [];
  const n = pts.length;
  let prevN = null;

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(n - 1, i + 1)];
    const T = norm3([pNext[0] - pPrev[0], pNext[1] - pPrev[1], pNext[2] - pPrev[2]]);
    let N;
    if (!prevN) {
      const ref = Math.abs(T[2]) < 0.85 ? [0, 0, 1] : [1, 0, 0];
      N = norm3(cross3(T, ref));
    } else {
      const dot = prevN[0] * T[0] + prevN[1] * T[1] + prevN[2] * T[2];
      N = norm3([prevN[0] - T[0] * dot, prevN[1] - T[1] * dot, prevN[2] - T[2] * dot]);
    }
    prevN = N;
    const B = norm3(cross3(T, N));
    const u = n > 1 ? i / (n - 1) : 0;
    const r = typeof rStart === "function" ? rStart(u) : rStart + (rEnd - rStart) * u;

    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pos.push(
        p[0] + (N[0] * ca + B[0] * sa) * r,
        p[1] + (N[1] * ca + B[1] * sa) * r,
        p[2] + (N[2] * ca + B[2] * sa) * r
      );
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  // Tapas limpias en ambos extremos
  const capStartIdx = pos.length / 3;
  pos.push(pts[0][0], pts[0][1], pts[0][2]);
  for (let j = 0; j < radialSegs; j++) idx.push(capStartIdx, j, j + 1);

  const capEndIdx = pos.length / 3;
  const lastBase = (n - 1) * stride;
  pos.push(pts[n - 1][0], pts[n - 1][1], pts[n - 1][2]);
  for (let j = 0; j < radialSegs; j++) idx.push(capEndIdx, lastBase + j + 1, lastBase + j);

  return { positions: pos, indices: idx };
}

function mergeTubeParts(parts) {
  let totalPos = 0;
  let totalIdx = 0;
  for (const p of parts) {
    totalPos += p.positions.length;
    totalIdx += p.indices.length;
  }
  const positions = new Float32Array(totalPos);
  const indices = new Uint32Array(totalIdx);
  let pOff = 0;
  let iOff = 0;
  let vBase = 0;
  for (const p of parts) {
    positions.set(p.positions, pOff);
    for (let k = 0; k < p.indices.length; k++) {
      indices[iOff + k] = p.indices[k] + vBase;
    }
    vBase += p.positions.length / 3;
    pOff += p.positions.length;
    iOff += p.indices.length;
  }
  return {
    positions,
    normals: computeVertexNormals(positions, indices),
    indices,
    bounds: computeBounds(positions),
  };
}

/**
 * Construye las 7 estructuras vasculares toracoabdominales complementarias para `4. Tórax`.
 * @returns {Array<object>}
 */
export function buildThoracoabdominalVessels() {
  // 1. Vena Cava Inferior retrohepática y abdominal (conectada a AD/VCI NIH y pasando tras el hígado)
  const ivcAbdMesh = mergeTubeParts([
    buildVesselTube(
      sampleSpline([
        [-3.05, -2.6, -2.25],
        [-3.20, -6.1, -2.05],
        [-3.15, -10.2, -2.55],
        [-2.95, -14.8, -3.20],
      ], 4),
      0.98,
      0.86,
      12
    ),
  ]);

  // 2. Vena Cava Superior alta + Troncos Venosos Braquiocefálicos Derecho e Izquierdo
  const svcBrachioMesh = mergeTubeParts([
    // Tronco venoso braquiocefálico derecho
    buildVesselTube(
      sampleSpline([
        [-4.05, 8.2, -1.60],
        [-4.85, 10.2, -1.55],
        [-6.10, 12.2, -1.30],
      ], 3),
      0.72,
      0.56,
      10
    ),
    // Tronco venoso braquiocefálico izquierdo (cruza oblicuamente anterior a los troncos arteriales)
    buildVesselTube(
      sampleSpline([
        [-3.95, 8.3, -1.50],
        [-1.10, 9.8, -0.95],
        [2.60, 11.4, -0.75],
        [5.20, 12.1, -0.95],
      ], 4),
      0.70,
      0.54,
      10
    ),
  ]);

  // 3. 3 Venas Hepáticas (Derecha, Media e Izquierda) convergiendo en la VCI justo bajo el diafragma
  const hepaticVeinsMesh = mergeTubeParts([
    // Vena Hepática Derecha
    buildVesselTube(
      sampleSpline([
        [-3.20, -6.15, -2.05],
        [-6.35, -7.15, -1.85],
        [-9.80, -8.70, -2.15],
      ], 4),
      0.46,
      0.20,
      10
    ),
    // Vena Hepática Media
    buildVesselTube(
      sampleSpline([
        [-3.10, -6.05, -1.90],
        [-4.15, -8.10, -0.15],
        [-5.35, -10.25, 1.45],
      ], 4),
      0.44,
      0.19,
      10
    ),
    // Vena Hepática Izquierda
    buildVesselTube(
      sampleSpline([
        [-2.95, -5.95, -1.80],
        [-0.75, -6.75, 0.35],
        [2.35, -7.55, 1.75],
      ], 4),
      0.42,
      0.18,
      10
    ),
  ]);

  // 4. Vena Porta Hepática (tronco principal + rama porta derecha + rama porta izquierda en hilio)
  const portalVeinMesh = mergeTubeParts([
    // Tronco porta principal
    buildVesselTube(
      sampleSpline([
        [-2.20, -13.2, -1.85],
        [-2.90, -11.3, -1.25],
        [-3.65, -9.65, -0.65],
      ], 3),
      0.58,
      0.52,
      10
    ),
    // Rama porta derecha
    buildVesselTube(
      sampleSpline([
        [-3.65, -9.65, -0.65],
        [-6.10, -9.75, -1.15],
        [-8.70, -10.30, -1.60],
      ], 3),
      0.46,
      0.22,
      9
    ),
    // Rama porta izquierda
    buildVesselTube(
      sampleSpline([
        [-3.65, -9.65, -0.65],
        [-1.65, -8.95, 0.35],
        [0.85, -8.55, 1.25],
      ], 3),
      0.42,
      0.20,
      9
    ),
  ]);

  // 5. Aorta Descendente Baja y Abdominal (paralela a la izquierda de la VCI, anterior a la columna)
  const abdAortaMesh = mergeTubeParts([
    buildVesselTube(
      sampleSpline([
        [-0.20, -6.75, -6.15],
        [-0.15, -9.80, -5.65],
        [-0.10, -12.80, -5.25],
        [-0.05, -15.40, -4.95],
      ], 4),
      0.94,
      0.78,
      12
    ),
  ]);

  // 6. Tronco Celíaco + Arteria Hepática Común/Propia + Arteria Esplénica
  const hepaticArteryMesh = mergeTubeParts([
    // Tronco celíaco -> Arteria hepática común/propia hacia el hilio hepático
    buildVesselTube(
      sampleSpline([
        [-0.15, -9.35, -5.60],
        [-0.45, -9.40, -3.95],
        [-2.20, -9.55, -2.05],
        [-4.25, -9.20, -0.75],
        [-6.25, -9.30, -0.95],
      ], 4),
      0.32,
      0.16,
      9
    ),
    // Arteria esplénica (hacia izquierda)
    buildVesselTube(
      sampleSpline([
        [-0.45, -9.40, -3.95],
        [1.45, -9.50, -3.55],
        [3.65, -9.60, -3.15],
      ], 3),
      0.28,
      0.18,
      8
    ),
  ]);

  // 7. Troncos Supraaórticos (Braquiocefálico arterial, Carótida común izq., Subclavia izq.)
  const supraaorticMesh = mergeTubeParts([
    // Tronco braquiocefálico arterial
    buildVesselTube(
      sampleSpline([
        [-2.05, 8.60, -2.15],
        [-2.85, 10.60, -2.25],
        [-3.60, 12.60, -2.20],
      ], 3),
      0.52,
      0.40,
      9
    ),
    // Arteria carótida común izquierda
    buildVesselTube(
      sampleSpline([
        [-0.85, 9.15, -2.65],
        [-0.10, 11.10, -2.65],
        [0.65, 13.00, -2.55],
      ], 3),
      0.38,
      0.32,
      9
    ),
    // Arteria subclavia izquierda
    buildVesselTube(
      sampleSpline([
        [0.35, 8.85, -3.50],
        [1.95, 10.65, -3.45],
        [4.15, 12.00, -3.35],
      ], 3),
      0.42,
      0.34,
      9
    ),
  ]);

  return [
    {
      id: "ivc_abdominal",
      name: "Vena Cava Inferior (VCI retrohepática/abdominal · Colapso inspiratorio 38%)",
      shortLabel: "VCI Abd.",
      layer: "structures",
      group: "thorax_vessels",
      color3D: [0.24, 0.48, 0.84],
      opacity3D: 0.98,
      echogenicity: 0.08,
      wallEchogenicity: 0.78,
      acousticImpedance: 0.72,
      acousticShadow: false,
      hollowLumen: true,
      compressible: true,
      noOutline: false,
      outlineScale: 0.45,
      restPositions: new Float32Array(ivcAbdMesh.positions),
      mesh: ivcAbdMesh,
    },
    {
      id: "svc_brachiocephalic",
      name: "Vena Cava Superior · Troncos Venosos Braquiocefálicos",
      shortLabel: "VCS / Braquiocef.",
      layer: "structures",
      group: "thorax_vessels",
      color3D: [0.27, 0.51, 0.86],
      opacity3D: 0.98,
      echogenicity: 0.08,
      wallEchogenicity: 0.76,
      acousticImpedance: 0.72,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      noOutline: false,
      outlineScale: 0.45,
      restPositions: new Float32Array(svcBrachioMesh.positions),
      mesh: svcBrachioMesh,
    },
    {
      id: "hepatic_veins",
      name: "Venas Hepáticas (Derecha, Media e Izquierda → VCI)",
      shortLabel: "V. Hepáticas",
      layer: "structures",
      group: "thorax_vessels",
      color3D: [0.22, 0.56, 0.88],
      opacity3D: 0.98,
      echogenicity: 0.08,
      wallEchogenicity: 0.64,
      acousticImpedance: 0.68,
      acousticShadow: false,
      hollowLumen: true,
      compressible: true,
      noOutline: false,
      outlineScale: 0.42,
      restPositions: new Float32Array(hepaticVeinsMesh.positions),
      mesh: hepaticVeinsMesh,
    },
    {
      id: "portal_vein",
      name: "Vena Porta Hepática (Tronco y Ramas Der/Izq)",
      shortLabel: "V. Porta",
      layer: "structures",
      group: "thorax_vessels",
      color3D: [0.36, 0.44, 0.82],
      opacity3D: 0.98,
      echogenicity: 0.10,
      wallEchogenicity: 0.92,
      acousticImpedance: 0.84,
      acousticShadow: false,
      hollowLumen: true,
      compressible: true,
      noOutline: false,
      outlineScale: 0.44,
      restPositions: new Float32Array(portalVeinMesh.positions),
      mesh: portalVeinMesh,
    },
    {
      id: "abdominal_aorta",
      name: "Aorta Descendente y Abdominal (Pulsátil)",
      shortLabel: "Aorta Abd.",
      layer: "structures",
      group: "thorax_vessels",
      color3D: [0.85, 0.23, 0.23],
      opacity3D: 0.98,
      echogenicity: 0.08,
      wallEchogenicity: 0.88,
      acousticImpedance: 0.82,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      noOutline: false,
      outlineScale: 0.46,
      restPositions: new Float32Array(abdAortaMesh.positions),
      mesh: abdAortaMesh,
    },
    {
      id: "hepatic_artery",
      name: "Tronco Celíaco · Arteria Hepática y Esplénica",
      shortLabel: "Art. Hepática",
      layer: "structures",
      group: "thorax_vessels",
      color3D: [0.90, 0.28, 0.25],
      opacity3D: 0.98,
      echogenicity: 0.08,
      wallEchogenicity: 0.86,
      acousticImpedance: 0.80,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      noOutline: false,
      outlineScale: 0.40,
      restPositions: new Float32Array(hepaticArteryMesh.positions),
      mesh: hepaticArteryMesh,
    },
    {
      id: "supraaortic_arteries",
      name: "Troncos Supraaórticos (Braquiocefálico, Carótida y Subclavia Izq.)",
      shortLabel: "Supraaórticos",
      layer: "structures",
      group: "thorax_vessels",
      color3D: [0.88, 0.25, 0.24],
      opacity3D: 0.98,
      echogenicity: 0.08,
      wallEchogenicity: 0.86,
      acousticImpedance: 0.80,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      noOutline: false,
      outlineScale: 0.44,
      restPositions: new Float32Array(supraaorticMesh.positions),
      mesh: supraaorticMesh,
    },
  ];
}

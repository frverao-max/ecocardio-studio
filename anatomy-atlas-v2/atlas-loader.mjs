/**
 * Anatomy Atlas V2 — Isolated Loader & Engine Adapter for ecocardio-studio.
 *
 * Bridges the 252-structure Anatomy Atlas V2 package + 4 external AngioTAC thorax/liver meshes
 * directly onto ecocardio-studio's existing:
 *   - WebGL2 3D Viewport (`../src/webgl3d.js`)
 *   - Clinical 2D B-Mode & Color Doppler BART Engine (`../monitor-ecografia-real/bmode-engine.mjs`)
 *
 * Guarantees:
 *   1. Provenance A (18 NIH HRA v1.3 cardiac meshes) are ALWAYS loaded from the audited binary atlas
 *      (`../assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz`), NEVER built from the 0.01 cm markers.
 *   2. Provenance A-external (4 AngioTAC thorax/liver meshes) are loaded from
 *      `../assets/thorax-angiotac/thorax-angiotac.bin.gz` with prefix `thorax_*`.
 *   3. Provenance B (234 parametric structures) preserve the exact `builders/mesh.mjs` 3D output
 *      (20,506 verts, 40,512 tris) while also generating a single-outer-shell ultrasound slicing mesh
 *      for `hollowLumen: true` vessels/ducts so `bmode-engine.mjs` even-odd rasterization fills lumens
 *      and renders genuine anechoic cavities + Color Doppler BART.
 *   4. Original JSON files are never mutated.
 */

import { decodeAtlasGzip, computeBounds } from "../lib/decode-atlas.mjs?v=20261219v2c";
import { buildStructure } from "./builders/mesh.mjs?v=20261219v2c";
import { buildOrganicDisplayMesh, refineAtlasColor3D } from "./builders/organic-mesh.mjs?v=20261219v2c";
import {
  REGION_DATASET_FILES,
  BILIARY_LUMEN_IDS,
  OBLIQUE_VERIFIED_CUTS,
  SUBCOSTAL_LAB_REST_POSES,
  CUT_DISPLAY_NAMES,
  translateMesh,
  getEffectiveDopplerFlow,
} from "./atlas-contract.mjs?v=20261219v2c";

const EXTERNAL_THORAX_META = [
  {
    srcId: "sternum",
    id: "thorax_sternum",
    name: "Esternón (AngioTAC real)",
    shortLabel: "Esternón A",
    materialId: 1,
    color3D: [0.90, 0.84, 0.72],
    opacity3D: 0.75,
    acousticMaterial: "bone",
    acousticShadow: true,
    isThoraxCage: true,
  },
  {
    srcId: "costal_cartilage",
    id: "thorax_costal_cartilage",
    name: "Cartílagos costales (AngioTAC real)",
    shortLabel: "Cartílago A",
    materialId: 2,
    color3D: [0.64, 0.79, 0.85],
    opacity3D: 0.72,
    acousticMaterial: "cartilage",
    acousticShadow: false,
    isThoraxCage: true,
  },
  {
    srcId: "ribs",
    id: "thorax_ribs",
    name: "Parrilla costal (AngioTAC real)",
    shortLabel: "Costillas A",
    materialId: 1,
    color3D: [0.89, 0.83, 0.71],
    opacity3D: 0.72,
    acousticMaterial: "bone",
    acousticShadow: true,
    isThoraxCage: true,
  },
  {
    srcId: "liver",
    id: "thorax_liver",
    name: "Hígado contorno de referencia (EcoCorazón A)",
    shortLabel: "Hígado ref A",
    materialId: 7,
    color3D: [0.56, 0.25, 0.20],
    opacity3D: 0.42,
    acousticMaterial: "liver",
    acousticShadow: false,
    isThoraxCage: false,
  },
];

const CARDIAC_LABEL_ES = {
  hra_desc_aorta: "Aorta descendente (HRA)",
  hra_la: "Aurícula izquierda (HRA)",
  hra_ra: "Aurícula derecha (HRA)",
  hra_pulmonary_veins: "Venas pulmonares (HRA)",
  hra_svc: "Vena cava superior (HRA)",
  hra_ivc: "Vena cava inferior (HRA)",
  hra_pulmonary: "Árbol pulmonar (HRA)",
  hra_aorta: "Aorta proximal y arco (HRA)",
  hra_lv: "Ventrículo izquierdo (HRA)",
  hra_rv: "Ventrículo derecho (HRA)",
  hra_septum: "Septo interventricular (HRA)",
  hra_papillary: "Músculos papilares (HRA)",
  hra_coronaries: "Arterias coronarias (HRA)",
  hra_cardiac_veins: "Venas cardíacas (HRA)",
  hra_tricuspid: "Válvula tricúspide (HRA)",
  hra_pulmonary_valve: "Válvula pulmonar (HRA)",
  hra_mitral: "Válvula mitral (HRA)",
  hra_aortic_valve: "Válvula aórtica (HRA)",
};

const NON_SKELETAL_MAT3 = new Set(["thyroid", "esophagus", "right_kidney"]);
const SUPERFICIAL_VEIN_IDS = new Set(["cephalic", "basilic", "median_cubital", "ejv"]);

/**
 * Determine accurate B-mode acoustic material for any Atlas V2 structure without mutating JSON.
 * Honors documented Section 3 edge cases:
 *   - 17 biliary/gallbladder ducts: anechoic lumen without Doppler flow (`bile_lumen` -> fluid/anechoic)
 *   - `pleural_dome`: Z = 0.0004 MRayl -> `lung_air` (pleural line + A-lines)
 *   - `trachea`: `isAirArtifact: true` -> `lung_air`
 *   - Portal vs hepatic vein wall echogenicity preserved via `wallEchogenicity` (0.88 vs 0.35)
 */
export function resolveAcousticAdapterProps(meta) {
  const isBiliary = BILIARY_LUMEN_IDS.has(meta.id);
  const isPleuralAir = meta.isAirArtifact || meta.materialId === 8 || meta.acousticImpedance <= 0.01;
  const isCardiacHra = meta.provenance === "A" && meta.geometryMode === "asset-reference";
  const isMuscle =
    meta.materialId === 3 &&
    !isCardiacHra &&
    meta.region !== "heart-great-vessels-anchors" &&
    !NON_SKELETAL_MAT3.has(meta.id);

  let acousticMaterial = "background_soft";
  if (isPleuralAir) acousticMaterial = "lung_air";
  else if (meta.acousticShadow || meta.materialId === 1) acousticMaterial = "bone";
  else if (meta.isTendon) acousticMaterial = "tendon";
  else if (meta.isNerve || meta.materialId === 10) acousticMaterial = "nerve";
  else if (isBiliary) {
    // Anechoic bile lumen with echogenic wall, NO Doppler flow
    acousticMaterial = "blood_vein";
  } else if (meta.hollowLumen) {
    acousticMaterial = meta.pulsatileArtery ? "blood_artery" : "blood_vein";
  } else if (meta.materialId === 5) {
    acousticMaterial = "valve";
  } else if (meta.materialId === 7) {
    acousticMaterial = "liver";
  } else if (meta.materialId === 2) {
    acousticMaterial = "cartilage";
  } else if (meta.id === "skin" || meta.id === "subcutis") {
    acousticMaterial = "subcutaneous_fat";
  } else if (meta.materialId === 6 || meta.materialId === 9) {
    acousticMaterial = "fascia";
  } else if (isCardiacHra) {
    const mid = meta.assetMeshId || "";
    if (mid === "septum" || mid === "papillary" || mid === "coronaries" || mid === "cardiac_veins") {
      acousticMaterial = "myocardium";
    } else if (mid === "mitral" || mid === "tricuspid" || mid === "aortic_valve" || mid === "pulmonary_valve") {
      acousticMaterial = "valve";
    } else {
      acousticMaterial = "cardiac_wall";
    }
  } else if (isMuscle) {
    acousticMaterial = "muscle";
  } else if (meta.materialId === 3) {
    acousticMaterial = "myocardium";
  }

  return {
    acousticMaterial,
    isAirArtifact: isPleuralAir,
    isMuscle,
    isBiliary,
    isSuperficialVein: SUPERFICIAL_VEIN_IDS.has(meta.id),
  };
}

/**
 * Build single-outer-shell closed tube for 2D even-odd ultrasound slicing when `hollowLumen === true`.
 * Preserves exact outer radii & centerline from JSON while preventing double-ring even-odd cancellation.
 */
export function buildUltrasoundLumenShell(meta, sides = 24) {
  if (!meta.hollowLumen || meta.geometryMode === "asset-reference") return null;
  const solidClone = { ...meta, hollowLumen: false };
  const built = buildStructure(solidClone, sides);
  return {
    positions: built.positions,
    normals: built.normals,
    indices: built.indices,
    bounds: computeBounds(built.positions),
  };
}

/**
 * Build a normalized probe pose compatible with `Viewport3D` and `BModeUltrasoundEngine`
 * from either an Atlas V2 cross-section (`originCm`, `normal`, `lateral`, `depthDirection`)
 * or a Lab 15 cardiac window (`basePose`).
 */
export function cutToProbePose(cut) {
  if (cut.basePose) {
    return {
      origin: [...cut.basePose.origin],
      beamDir: [...cut.basePose.beamDir],
      markDir: [...cut.basePose.markDir],
      planeNormal: [...cut.basePose.planeNormal],
    };
  }
  return {
    origin: [...cut.originCm],
    beamDir: [...cut.depthDirection],
    markDir: [...cut.lateral],
    planeNormal: [...cut.normal],
  };
}

/**
 * Load the complete isolated Anatomy Atlas V2 bundle in the browser.
 * @param {object} [opts]
 * @param {string} [opts.basePath] Base URL relative to current page (default ".")
 * @param {string} [opts.ecocardioRoot] Relative path to ecocardio-studio root (default "..")
 * @param {number} [opts.ringSides] Radial resolution for B meshes (default 24, matching contract)
 */
export async function loadAnatomyAtlasV2({
  basePath = ".",
  ecocardioRoot = "..",
  ringSides = 24,
} = {}) {
  const qs = `?v=${Date.now()}`;

  // 1. Fetch all 5 JSON region files, cuts, uniones, manifest, and Lab 15 cardiac windows in parallel
  const [regionJsons, cutsJson, unionesJson, hraManifestJson, cardiacWindowsJson, hraGzBuf, thoraxGzBuf] =
    await Promise.all([
      Promise.all(
        REGION_DATASET_FILES.map((r) =>
          fetch(`${basePath}/${r.file}${qs}`).then((res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status} loading ${r.file}`);
            return res.json();
          })
        )
      ),
      fetch(`${basePath}/data/ultrasound-cross-sections.json${qs}`).then((r) => r.json()),
      fetch(`${basePath}/assets/uniones.json${qs}`).then((r) => r.json()),
      fetch(`${basePath}/assets/atlas-manifest.json${qs}`).then((r) => r.json()),
      fetch(`${ecocardioRoot}/data/acoustic-windows.json${qs}`).then((r) => r.json()),
      fetch(`${ecocardioRoot}/assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz`).then((r) => r.arrayBuffer()),
      fetch(`${ecocardioRoot}/assets/thorax-angiotac/thorax-angiotac.bin.gz`).then((r) => r.arrayBuffer()),
    ]);

  // 2. Decode audited Provenance A binary meshes (18 NIH HRA cardiac + 4 AngioTAC thorax/liver)
  const [hraDecodedList, thoraxDecodedList] = await Promise.all([
    decodeAtlasGzip(hraGzBuf),
    decodeAtlasGzip(thoraxGzBuf),
  ]);

  const hraMeshById = new Map(hraDecodedList.map((m) => [m.id, m]));
  const thoraxMeshById = new Map(thoraxDecodedList.map((m) => [m.id, m]));

  // 3. Assemble all 252 Atlas V2 structures preserving exact IDs, frames, and provenance
  const structures = [];
  const byId = new Map();
  let bMeshCount = 0;
  let bVertexCount = 0;
  let bTriangleCount = 0;
  let aMeshCount = 0;
  let aVertexCount = 0;
  let aTriangleCount = 0;

  for (let rIdx = 0; rIdx < REGION_DATASET_FILES.length; rIdx++) {
    const regJson = regionJsons[rIdx];
    for (const meta of regJson.structures) {
      let meshNative;
      let meshDisplayNative;
      let meshUltrasoundNative;

      if (meta.geometryMode === "asset-reference") {
        // Provenance A: resolve strictly from audited NIH HRA v1.3 mesh, NEVER from 0.01 cm marker
        const realMesh = hraMeshById.get(meta.assetMeshId);
        if (!realMesh) {
          throw new Error(`Missing audited HRA mesh '${meta.assetMeshId}' for '${meta.id}'`);
        }
        meshNative = realMesh;
        meshDisplayNative = realMesh;
        meshUltrasoundNative = realMesh;
        aMeshCount++;
        aVertexCount += realMesh.positions.length / 3;
        aTriangleCount += realMesh.indices.length / 3;
      } else {
        // Provenance B: exact contract builder (builders/mesh.mjs) + sculpted organic 3D display mesh
        const built = buildStructure(meta, ringSides);
        meshNative = {
          positions: built.positions,
          normals: built.normals,
          indices: built.indices,
          bounds: computeBounds(built.positions),
        };
        meshDisplayNative = buildOrganicDisplayMesh(meta, 20) || meshNative;
        meshUltrasoundNative = meta.hollowLumen
          ? buildUltrasoundLumenShell(meta, ringSides)
          : meshNative;
        bMeshCount++;
        bVertexCount += built.positions.length / 3;
        bTriangleCount += built.indices.length / 3;
      }

      // Precompute trunk-frame translated meshes for `frame === "arm"` structures (apply transform ONCE)
      const meshTrunk =
        meta.frame === "arm" ? translateMesh(meshNative, -13, -21, 0) : meshNative;
      const meshDisplayTrunk =
        meta.frame === "arm" ? translateMesh(meshDisplayNative, -13, -21, 0) : meshDisplayNative;
      const meshUltrasoundTrunk =
        meta.frame === "arm" ? translateMesh(meshUltrasoundNative, -13, -21, 0) : meshUltrasoundNative;

      const acoustic = resolveAcousticAdapterProps(meta);
      const dopplerCorrected = getEffectiveDopplerFlow(meta, true);
      const refinedColor = meta.provenance === "B" ? refineAtlasColor3D(meta) : meta.color3D;

      const entry = {
        ...meta,
        color3DRefined: refinedColor,
        displayName: CARDIAC_LABEL_ES[meta.id] || meta.name,
        shortLabel: CARDIAC_LABEL_ES[meta.id] ? CARDIAC_LABEL_ES[meta.id].replace(" (HRA)", "") : meta.shortLabel,
        // Native-frame and unified-trunk meshes (contract + organic 3D display + ultrasound)
        meshNative,
        meshTrunk,
        meshDisplayNative,
        meshDisplayTrunk,
        meshUltrasoundNative,
        meshUltrasoundTrunk,
        // Active mesh pointers (switched by frame mode)
        mesh: meshTrunk,
        meshDisplay: meshDisplayTrunk,
        meshUltrasound: meshUltrasoundTrunk,
        // Acoustic & Doppler adapter flags
        acousticMaterial: acoustic.acousticMaterial,
        isAirArtifactEffective: acoustic.isAirArtifact,
        isMuscle: acoustic.isMuscle,
        isBiliary: acoustic.isBiliary,
        isSuperficialVein: acoustic.isSuperficialVein,
        groupForUltrasound: acoustic.isSuperficialVein ? "superficial_veins" : meta.group,
        dopplerCorrected,
        // 3D viewport defaults
        visible: true,
        isAnatomy: true,
        isThoraxCage: false,
        shininess: meta.materialId === 4 ? 64 : meta.materialId === 1 ? 26 : 42,
      };

      structures.push(entry);
      byId.set(entry.id, entry);
    }
  }

  // 4. Assemble 4 Provenance A-external thorax/liver reference meshes
  const externalThorax = [];
  let extVertexCount = 0;
  let extTriangleCount = 0;
  for (const cfg of EXTERNAL_THORAX_META) {
    const rawMesh = thoraxMeshById.get(cfg.srcId);
    if (!rawMesh) continue;
    extVertexCount += rawMesh.positions.length / 3;
    extTriangleCount += rawMesh.indices.length / 3;
    const meshArm = translateMesh(rawMesh, 13, 21, 0);
    const extEntry = {
      id: cfg.id,
      name: cfg.name,
      displayName: cfg.name,
      shortLabel: cfg.shortLabel,
      region: "external-thorax-angiotac",
      layer: "surface",
      group: "external_asset",
      materialId: cfg.materialId,
      color3D: cfg.color3D,
      opacity3D: cfg.opacity3D,
      echogenicity: cfg.materialId === 1 ? 0.95 : cfg.materialId === 7 ? 0.55 : 0.35,
      wallEchogenicity: cfg.materialId === 1 ? 0.98 : 0.68,
      acousticImpedance: cfg.materialId === 1 ? 7.8 : 1.65,
      acousticShadow: cfg.acousticShadow,
      isAirArtifact: false,
      isAirArtifactEffective: false,
      hollowLumen: false,
      pulsatileArtery: false,
      compressibleVein: false,
      isNerve: false,
      isTendon: false,
      isMuscle: false,
      isBiliary: false,
      dopplerFlowDir: { vector: [0, 0, 0], peakVelocityCmS: 0, pattern: "none" },
      dopplerCorrected: { vector: [0, 0, 0], peakVelocityCmS: 0, pattern: "none", corrected: false },
      parentAnchorId: null,
      couinaudSegment: null,
      frame: "trunk",
      provenance: "A-external",
      assetMeshId: cfg.srcId,
      geometryMode: "external-asset-reference",
      acousticMaterial: cfg.acousticMaterial,
      meshNative: rawMesh,
      meshTrunk: rawMesh,
      meshArm,
      meshUltrasoundNative: rawMesh,
      meshUltrasoundTrunk: rawMesh,
      meshUltrasoundArm: meshArm,
      mesh: rawMesh,
      meshUltrasound: rawMesh,
      visible: true,
      isAnatomy: true,
      isThoraxCage: cfg.isThoraxCage,
      shininess: cfg.materialId === 1 ? 28 : 44,
    };
    externalThorax.push(extEntry);
    byId.set(extEntry.id, extEntry);
  }

  // 5. Build unified catalog of all 24 scan planes (12 original + 2 oblique B + 8 cardiac + 2 subcostal lab)
  const originalCuts = cutsJson.cuts.map((c) => ({
    ...c,
    name: CUT_DISPLAY_NAMES[c.id] || c.id,
    category: "original_cut",
    sectorType: c.depthCm >= 12 ? "curvilinear" : "linear",
  }));

  const obliqueCuts = OBLIQUE_VERIFIED_CUTS.map((c) => ({
    ...c,
    sectorType: c.depthCm >= 12 ? "curvilinear" : "linear",
  }));

  const cardiacWindows = (cardiacWindowsJson.windows || []).map((w) => ({
    id: w.id,
    name: `${w.shortName} · ${w.name} (Lab 15)`,
    category: "cardiac_window",
    frame: "trunk",
    sectorType: "phased",
    basePose: w.basePose,
    originCm: w.basePose.origin,
    depthDirection: w.basePose.beamDir,
    lateral: w.basePose.markDir,
    normal: w.basePose.planeNormal,
    depthCm: w.defaultDepthCm,
    apertureDeg: w.defaultApertureDeg,
    placementGuide: w.placementGuide,
    clinicalNotes: w.clinicalNotes,
    showLiverByDefault: w.showLiverByDefault,
    targets: [],
    provenance: "A-ref/B-pose",
    doppler: { enabled: true, convention: "BART" },
  }));

  const subcostalLabCuts = SUBCOSTAL_LAB_REST_POSES.map((c) => ({ ...c }));

  const scanPlanes = [
    ...originalCuts,
    ...obliqueCuts,
    ...cardiacWindows,
    ...subcostalLabCuts,
  ];

  return {
    structures,
    externalThorax,
    allEntries: [...structures, ...externalThorax],
    byId,
    scanPlanes,
    scanPlanesById: new Map(scanPlanes.map((p) => [p.id, p])),
    uniones: unionesJson,
    hraManifest: hraManifestJson,
    totals: {
      totalContractStructures: structures.length,
      provenanceA: { meshes: aMeshCount, vertices: aVertexCount, triangles: aTriangleCount },
      provenanceB: { meshes: bMeshCount, vertices: bVertexCount, triangles: bTriangleCount },
      provenanceAExternal: { meshes: externalThorax.length, vertices: extVertexCount, triangles: extTriangleCount },
      scanPlanesCount: scanPlanes.length,
    },
  };
}

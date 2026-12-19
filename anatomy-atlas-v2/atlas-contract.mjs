/**
 * Anatomy Atlas V2 — Audited Contract, Coordinate Transforms, Doppler Corrections & Discrepancy Registry.
 *
 * Preserves 100% of original identifiers, units (cm; 1 cm = 10 mm), frames (`trunk`, `arm`),
 * and Provenance A vs B distinction from PAQUETE_ANATOMIA_PARA_ANTIGRAVITY.md (Sections 1–5).
 * Original JSON files under `data/` remain completely unmodified; all documented corrections
 * are applied declaratively in memory and can be toggled/inspected during verification.
 */

export const ATLAS_V2_VERSION = "20261219v2a";

export const REGION_DATASET_FILES = [
  { key: "right-arm-shoulder", label: "Brazo derecho, hombro y axila", file: "data/right-arm-shoulder.json" },
  { key: "neck-brachial-plexus", label: "Cuello derecho y plexo braquial", file: "data/neck-brachial-plexus.json" },
  { key: "heart-great-vessels-anchors", label: "Corazón (HRA), grandes vasos y diafragma", file: "data/heart-great-vessels-anchors.json" },
  { key: "systemic-arteries-veins", label: "Arterias y venas sistémicas", file: "data/systemic-arteries-veins.json" },
  { key: "liver-complete-vasculature", label: "Hígado, Couinaud, portal, tríada y vesícula", file: "data/liver-complete-vasculature.json" },
];

export const MATERIAL_CONTRACT = {
  1: { name: "Hueso", acousticMaterial: "bone" },
  2: { name: "Cartílago", acousticMaterial: "cartilage" },
  3: { name: "Músculo o miocardio", acousticMaterial: "muscle" },
  4: { name: "Vaso", acousticMaterial: "blood_vein" },
  5: { name: "Válvula o tendón", acousticMaterial: "valve" },
  6: { name: "Piel, fascia o pericardio", acousticMaterial: "fascia" },
  7: { name: "Hígado", acousticMaterial: "liver" },
  8: { name: "Pulmón o pleura", acousticMaterial: "lung_air" },
  9: { name: "Diafragma", acousticMaterial: "fascia" },
  10: { name: "Nervio", acousticMaterial: "nerve" },
};

/**
 * Column-major WebGL mat4 provisional transform (`arm` -> `trunk`):
 * trunk = [arm.x - 13, arm.y - 21, arm.z] cm  (i.e. -130, -210, 0 mm).
 * Apply at most ONCE to structures with frame === "arm".
 */
export const SHOULDER_TO_TRUNK_TRANSFORM = Object.freeze([
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  -13, -21, 0, 1,
]);

export const SHOULDER_TO_TRUNK_OFFSET_CM = Object.freeze([-13, -21, 0]);

/**
 * Documented Section 3 in-memory Doppler BART sign corrections (5 veins whose centerlines
 * already pointed toward their venous destination before the generator inverted `vein`/`hepatic`).
 */
export const DOPPLER_VENOUS_SIGN_CORRECTIONS = Object.freeze({
  retro_ivc: {
    expectedDestination: "VCI intratorácica (cefálico hacia AD)",
    originalVector: [-0.1414213562373095, -0.9899494936611665, 0],
    correctedVector: [0.1414213562373095, 0.9899494936611665, 0],
  },
  ivc_intrathoracic: {
    expectedDestination: "Aurícula derecha desde caudal",
    originalVector: [-0.31234752377721214, -0.9370425713316364, -0.15617376188860607],
    correctedVector: [0.31234752377721214, 0.9370425713316364, 0.15617376188860607],
  },
  svc_intrathoracic: {
    expectedDestination: "Aurícula derecha desde craneal",
    originalVector: [-0.07223936438307697, 0.9932912602673085, -0.09029920547884623],
    correctedVector: [0.07223936438307697, -0.9932912602673085, 0.09029920547884623],
  },
  splenic: {
    expectedDestination: "Confluencia portal (hacia la derecha del paciente)",
    originalVector: [0.9805806756909202, 0, -0.19611613513818404],
    correctedVector: [-0.9805806756909202, 0, 0.19611613513818404],
  },
  smv: {
    expectedDestination: "Confluencia portal (cefálico)",
    originalVector: [0, -1, 0],
    correctedVector: [0, 1, 0],
  },
});

/**
 * 17 biliary/gallbladder structures (Section 3): wall is materialId 6 (echogenicity 0.62),
 * but lumen is anechoic fluid with NO Doppler flow (`pattern: "none"`).
 */
export const BILIARY_LUMEN_IDS = new Set([
  "common_hepatic_duct",
  "cbd",
  "gallbladder",
  "gallbladder_fundus",
  "gallbladder_neck",
  "cystic",
  "right_hepatic_duct",
  "left_hepatic_duct",
  "bd_I",
  "bd_II",
  "bd_III",
  "bd_IVa",
  "bd_IVb",
  "bd_V",
  "bd_VI",
  "bd_VII",
  "bd_VIII",
]);

export const CUT_DISPLAY_NAMES = Object.freeze({
  wrist: "Muñeca (original B)",
  forearm: "Antebrazo medio (original B)",
  elbow: "Codo / Fosa cubital (original B)",
  arm: "Brazo medio (original B)",
  axilla: "Axila (original B)",
  interscalene: "Interescalénico (original B)",
  supraclavicular: "Supraclavicular (original B · 1/3 objetivos)",
  supraclavicular_oblique: "Supraclavicular oblicuo (variante B · 3/3)",
  infraclavicular: "Infraclavicular (original B)",
  jugular: "Yugular derecha (original B)",
  hepatic: "Confluencia hepática (original B)",
  portal: "Bifurcación portal (original B)",
  ruq: "Hepatorrenal derecha RUQ (original B · 2/3)",
  ruq_oblique: "Hepatorrenal RUQ oblicuo (variante B · 3/3)",
  subx_4c_lab: "Subxifoidea 4C · apoyo reposo Lab 15",
  subx_ivc_lab: "Subxifoidea VCI · apoyo reposo Lab 15",
});

/**
 * Two verified oblique B scan planes documented in Section 4 that recover the 3 missed targets
 * (`upper`, `pleural_dome` in supraclavicular; `right_kidney` in RUQ).
 */
export const OBLIQUE_VERIFIED_CUTS = Object.freeze([
  {
    id: "supraclavicular_oblique",
    name: "Supraclavicular oblicuo (variante B · 3/3)",
    category: "oblique_verified",
    frame: "trunk",
    originCm: [-5.279276978422942, 13.726578417261646, 4.339260277475669],
    normal: [0.7154547587901781, 0.5723638070321424, -0.4006546649224997],
    lateral: [0.6246950475544243, -0.7808688094430304, 0],
    depthDirection: [-0.31285873119582863, -0.2502869849566629, -0.9162291413592125],
    depthCm: 10,
    widthCm: 12,
    targets: ["subclavian_a", "upper", "pleural_dome"],
    provenance: "B",
    compression: { enabled: false, model: "qualitative" },
    doppler: { enabled: true, convention: "BART" },
  },
  {
    id: "ruq_oblique",
    name: "Hepatorrenal RUQ oblicuo (variante B · 3/3)",
    category: "oblique_verified",
    frame: "trunk",
    originCm: [-8, -7.3170825813696165, 5.9953720414008504],
    normal: [0, 0.9119215051751063, -0.41036467732879783],
    lateral: [1, 0, 0],
    depthDirection: [0, -0.41036467732879783, -0.9119215051751063],
    depthCm: 13,
    widthCm: 12,
    targets: ["right_lobe", "right_kidney", "morison"],
    provenance: "B",
    compression: { enabled: false, model: "qualitative" },
    doppler: { enabled: true, convention: "BART" },
  },
]);

/**
 * Two Lab 15 subcostal rest-support poses from Section 4 (`subx_4c_lab`, `subx_ivc_lab`).
 */
export const SUBCOSTAL_LAB_REST_POSES = Object.freeze([
  {
    id: "subx_4c_lab",
    name: "Subxifoidea 4C · apoyo reposo Lab 15",
    category: "subcostal_lab",
    frame: "trunk",
    sectorType: "phased",
    originCm: [-2.2, -10.9, 7.5],
    depthDirection: [0.1929664022256264, 0.7706334421115425, -0.6073615607785973],
    lateral: [0.972677739085011, -0.23166881973368442, 0.015085551089466187],
    normal: [0.12908130577496119, 0.5936780742645946, 0.7942822927882212],
    depthCm: 21,
    apertureDeg: 86,
    targets: ["hra_rv", "hra_lv", "hra_ra", "hra_la", "left_lobe"],
    provenance: "B",
    doppler: { enabled: true, convention: "BART" },
  },
  {
    id: "subx_ivc_lab",
    name: "Subxifoidea VCI · apoyo reposo Lab 15",
    category: "subcostal_lab",
    frame: "trunk",
    sectorType: "phased",
    originCm: [-4.8, -11.8, 7.5],
    depthDirection: [0.013560590213010315, 0.6987938880602306, -0.715194527665544],
    lateral: [0.10307182546614335, 0.7104731618766782, 0.6961351054558536],
    normal: [-0.994581474384151, 0.08315640842786134, 0.062391526261400425],
    depthCm: 21,
    apertureDeg: 82,
    targets: ["hra_ivc", "retro_ivc", "hra_ra", "rhv", "right_lobe"],
    provenance: "B",
    doppler: { enabled: true, convention: "BART" },
  },
]);

/**
 * Exhaustive list of documented discrepancies & limitations across Sections 1–5
 * for transparent verification before any core ecocardio-studio integration.
 */
export const DOCUMENTED_DISCREPANCIES = Object.freeze([
  {
    id: "doppler_5_reversed_veins",
    severity: "high",
    category: "Doppler BART",
    title: "5 venas con vector Doppler invertido en JSON original",
    structures: ["retro_ivc", "ivc_intrathoracic", "svc_intrathoracic", "splenic", "smv"],
    detail: "El generador invirtió la cuerda de extremo a extremo para vein/hepatic, pero estos 5 trayectos ya apuntaban hacia su destino venoso. Corregido en memoria en el adaptador (alternable).",
  },
  {
    id: "cut_targets_missed_original",
    severity: "high",
    category: "Cortes ecográficos",
    title: "3 objetivos fuera de plano en 2 cortes originales (34/37)",
    structures: ["upper", "pleural_dome", "right_kidney"],
    detail: "supraclavicular (Y=12.8 cm) omite upper (Y>=12.90 cm) y pleural_dome (Y<=12 cm); ruq (Y=-10.5 cm) omite right_kidney (Y<=-11 cm). Recuperados al 100% (6/6) en supraclavicular_oblique y ruq_oblique.",
  },
  {
    id: "hollow_lumen_annular_evenodd",
    severity: "high",
    category: "Motor 2D B-Mode",
    title: "Doble pared anular (0.78×R) vs rasterizado par-impar en B-Mode",
    structures: ["99 vasos + 17 conductos biliares + trachea"],
    detail: "mesh.mjs genera cilindro externo + interno (0.78R). En bmode-engine.mjs (even-odd) eso dejaría la luz sin clasificar. El adaptador preserva la malla original para 3D/auditoría y usa cáscara externa cerrada para corte 2D + Doppler.",
  },
  {
    id: "biliary_lumen_echogenicity",
    severity: "medium",
    category: "Acústica",
    title: "17 perfiles biliares/vesícula con materialId 6 (eco 0.62) y luz hueca",
    structures: Array.from(BILIARY_LUMEN_IDS),
    detail: "La pared usa 0.62, pero la luz biliar es anecoica sin flujo Doppler. El adaptador separa la luz anecoica sin flujo de la pared ecogénica.",
  },
  {
    id: "pleural_dome_air_flag",
    severity: "medium",
    category: "Acústica",
    title: "pleural_dome tiene Z=0.0004 MRayl pero isAirArtifact=false",
    structures: ["pleural_dome"],
    detail: "Se clasifica como interfaz aire/pleura (línea pleural + líneas A) por Z <= 0.01 MRayl manteniendo constancia de la discrepancia del JSON.",
  },
  {
    id: "subclavian_pleura_intersection",
    severity: "medium",
    category: "Geometría B",
    title: "Contacto/penetración entre pleural_dome y subclavian_a (0 mm)",
    structures: ["pleural_dome", "subclavian_a"],
    detail: "Distancia mínima entre superficies trianguladas = 0.000 mm en posición de reposo (Sección 2).",
  },
  {
    id: "elbow_median_tendon_overlap",
    severity: "medium",
    category: "Geometría B",
    title: "Superposición artificial de median y biceps_tendon en el codo",
    structures: ["median", "biceps_tendon"],
    detail: "Ambos centros coinciden en u=0, d=3.7 cm (Y=+7, Z=+2 cm) en el corte de codo.",
  },
  {
    id: "shared_node_artery_bile",
    severity: "medium",
    category: "Topología",
    title: "Coincidencia espacial arteria/biliar en [-1, -8, 1] cm",
    structures: ["ha_l", "ha_I", "ha_II", "ha_III", "ha_IVa", "ha_IVb", "left_hepatic_duct"],
    detail: "Comparten coordenada exacta pero pertenecen a sistemas distintos; sus luces nunca deben fusionarse.",
  },
  {
    id: "aortic_gap_143mm",
    severity: "medium",
    category: "Continuidad A/B",
    title: "Brecha de 14.3 cm entre aortic_arch y descending cubierta por hra_desc_aorta",
    structures: ["aortic_arch", "hra_desc_aorta", "descending"],
    detail: "El arco B acaba en [-0.2, 6.9, -6.2] cm y la aorta abdominal B inicia en [-0.2, -7.4, -6.2] cm; el tramo torácico reside en la malla real A hra_desc_aorta.",
  },
  {
    id: "plexus_topology_simplifications",
    severity: "low",
    category: "Topología",
    title: "Simplificaciones topológicas en plexo braquial, venas hepáticas y conductos biliares",
    structures: ["root_C6", "root_T1", "median", "rhv", "mhv", "lhv", "bd_I..VIII"],
    detail: "C6 y T1 sin parentAnchorId a troncos; mediano desde 1 fascículo; 5 venas hepáticas convergen en 1 solo punto [-4,-5,-2]; 9 conductos biliares convergen en [-4,-9,0.8]; bifurcaciones sin soldadura manifold.",
  },
  {
    id: "shoulder_transform_intrusion",
    severity: "medium",
    category: "Registro de marcos",
    title: "shoulderToTrunkTransform (-13, -21, 0) cm es provisional y causa intrusiones en cuerpo unificado",
    structures: ["skin", "thorax_liver", "thorax_ribs"],
    detail: "Al combinar arm+trunk, el brazo entra en cortes hepáticos/subcostales y thorax_liver/ribs entran en codo/brazo/axila. El banco ofrece modo Aislado por Marco y modo Cuerpo Unificado para auditar ambas vistas.",
  },
]);

export function transformPointToTrunk(pt, frame) {
  if (frame === "arm") {
    return [pt[0] - 13, pt[1] - 21, pt[2]];
  }
  return [pt[0], pt[1], pt[2]];
}

export function transformPointToArm(pt, frame) {
  if (frame === "trunk") {
    return [pt[0] + 13, pt[1] + 21, pt[2]];
  }
  return [pt[0], pt[1], pt[2]];
}

export function translateMesh(mesh, dx, dy, dz) {
  if (!mesh || (dx === 0 && dy === 0 && dz === 0)) return mesh;
  const src = mesh.positions;
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) {
    out[i] = src[i] + dx;
    out[i + 1] = src[i + 1] + dy;
    out[i + 2] = src[i + 2] + dz;
  }
  const min = [mesh.bounds.min[0] + dx, mesh.bounds.min[1] + dy, mesh.bounds.min[2] + dz];
  const max = [mesh.bounds.max[0] + dx, mesh.bounds.max[1] + dy, mesh.bounds.max[2] + dz];
  const center = [(min[0] + max[0]) * 0.5, (min[1] + max[1]) * 0.5, (min[2] + max[2]) * 0.5];
  return {
    positions: out,
    normals: mesh.normals,
    indices: mesh.indices,
    bounds: { min, max, center },
  };
}

/**
 * Resolve effective Doppler vector for a structure (preserving original JSON untouched).
 */
export function getEffectiveDopplerFlow(structure, applySignCorrection = true) {
  const raw = structure.dopplerFlowDir || { vector: [0, 0, 0], peakVelocityCmS: 0, pattern: "none" };
  const corr = DOPPLER_VENOUS_SIGN_CORRECTIONS[structure.id];
  if (applySignCorrection && corr) {
    return {
      vector: corr.correctedVector,
      peakVelocityCmS: raw.peakVelocityCmS,
      pattern: raw.pattern,
      corrected: true,
      originalVector: raw.vector,
      expectedDestination: corr.expectedDestination,
    };
  }
  return {
    vector: raw.vector,
    peakVelocityCmS: raw.peakVelocityCmS,
    pattern: raw.pattern,
    corrected: false,
    originalVector: raw.vector,
    expectedDestination: corr ? corr.expectedDestination : null,
  };
}

/**
 * Evaluate exact BART Color Doppler axial projection for a vessel vector & probe beam unit vector.
 * Convention (Section 3):
 *   beamDir points from transducer INTO tissue.
 *   dot = flowVector · beamDir
 *   - dot < 0 => flow TOWARD probe => RED (positive axial Doppler shift)
 *   - dot > 0 => flow AWAY from probe => BLUE (negative axial Doppler shift)
 *   - dot == 0 => perpendicular => no axial component
 */
export function evaluateBartProjection(flowVector, beamDir, peakVelocityCmS) {
  if (!peakVelocityCmS || !flowVector) {
    return { dot: 0, axialVelocityCmS: 0, bartColor: "none", angleDeg: 90 };
  }
  const dot = flowVector[0] * beamDir[0] + flowVector[1] * beamDir[1] + flowVector[2] * beamDir[2];
  const clamped = Math.max(-1, Math.min(1, dot));
  const angleDeg = (Math.acos(Math.abs(clamped)) * 180) / Math.PI;
  // Positive axialVelocityCmS = toward probe (Red in BART)
  const axialVelocityCmS = -clamped * peakVelocityCmS;
  let bartColor = "perpendicular";
  if (axialVelocityCmS > 0.5) bartColor = "red";
  else if (axialVelocityCmS < -0.5) bartColor = "blue";
  return {
    dot: clamped,
    axialVelocityCmS,
    bartColor,
    angleDeg,
  };
}

/**
 * Approximate anterior abdominal skin envelope Z (cm) from Lab 15 (Section 4).
 */
export function estimateAbdomenEnvelopeZ(xCm, yCm) {
  const R = 15.8 * (1 - 0.1 * Math.max(0, (Math.abs(yCm) - 10) / 8));
  const ratio = Math.abs(xCm) / Math.max(0.01, R);
  if (ratio >= 1) return 0;
  return 9.1 * Math.pow(Math.max(0, 1 - Math.pow(ratio, 2.8)), 1 / 2.8);
}

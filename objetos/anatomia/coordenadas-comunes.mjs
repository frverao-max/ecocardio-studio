/**
 * Sistema de Coordenadas Común Eco Corazón (SCC-EC) — Pieza F3-A03 (sin DOM).
 * Unidades: cm | +X izquierda del paciente | +Y superior | +Z anterior.
 */

export const COMMON_FRAME = Object.freeze({
  id: "SCC-EC",
  units: "cm",
  axes: Object.freeze({
    "+X": "patient_left",
    "+Y": "superior_head",
    "+Z": "anterior_chest",
  }),
  angioTacRegistration: Object.freeze({
    scale: 0.9,
    translationCm: Object.freeze([-0.35, 4.45, -1.65]),
  }),
  shoulderToTrunkCm: Object.freeze([-13, -21, 0]),
});

export function armToTrunkCm(pt, offset = COMMON_FRAME.shoulderToTrunkCm) {
  return [pt[0] + offset[0], pt[1] + offset[1], pt[2] + offset[2]];
}

export function trunkToArmCm(pt, offset = COMMON_FRAME.shoulderToTrunkCm) {
  return [pt[0] - offset[0], pt[1] - offset[1], pt[2] - offset[2]];
}

export function angioTacToCommonCm(pt, reg = COMMON_FRAME.angioTacRegistration) {
  const s = reg.scale;
  const t = reg.translationCm;
  return [pt[0] * s + t[0], pt[1] * s + t[1], pt[2] * s + t[2]];
}

function boundsFromPoints(points) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of points) {
    if (!Array.isArray(p) || p.length < 3) continue;
    for (let i = 0; i < 3; i++) {
      const v = Number(p[i]);
      if (!Number.isFinite(v)) continue;
      if (v < min[i]) min[i] = v;
      if (v > max[i]) max[i] = v;
    }
  }
  if (!Number.isFinite(min[0])) return null;
  const center = [
    (min[0] + max[0]) * 0.5,
    (min[1] + max[1]) * 0.5,
    (min[2] + max[2]) * 0.5,
  ];
  return { min, max, center };
}

function normalizeBounds(b) {
  if (!b || !Array.isArray(b.min) || !Array.isArray(b.max)) return null;
  const min = [Number(b.min[0]), Number(b.min[1]), Number(b.min[2])];
  const max = [Number(b.max[0]), Number(b.max[1]), Number(b.max[2])];
  const center = Array.isArray(b.center)
    ? [Number(b.center[0]), Number(b.center[1]), Number(b.center[2])]
    : [(min[0] + max[0]) * 0.5, (min[1] + max[1]) * 0.5, (min[2] + max[2]) * 0.5];
  if (![...min, ...max, ...center].every(Number.isFinite)) return null;
  return { min, max, center };
}

function extractCenterlinePoints(centerlineCm) {
  if (!Array.isArray(centerlineCm)) return [];
  const pts = [];
  for (const item of centerlineCm) {
    if (Array.isArray(item) && item.length >= 3) {
      pts.push([Number(item[0]), Number(item[1]), Number(item[2])]);
    } else if (item && typeof item === "object") {
      const arr = item.pos || item.p || item.point || [item.x, item.y, item.z];
      if (Array.isArray(arr) && arr.length >= 3 && arr.every((v) => Number.isFinite(Number(v)))) {
        pts.push([Number(arr[0]), Number(arr[1]), Number(arr[2])]);
      }
    }
  }
  return pts;
}

/**
 * Build unified catalog from already-loaded manifest & atlas JSON objects (browser & Node friendly).
 */
export function buildCommonAnatomyCatalog({ nihManifest, thoraxManifest, atlasGroups }) {
  const byId = new Map();
  const atlasRecords = [];

  for (const mesh of nihManifest?.meshes || []) {
    const boundsCm = normalizeBounds(mesh.bounds_cm);
    const entry = {
      id: mesh.id,
      source: "nih-hra-v1.3",
      provenance: "A",
      region: "heart",
      frame: "trunk",
      vertices: mesh.vertices,
      triangles: mesh.triangles,
      boundsCm,
    };
    byId.set(mesh.id, entry);
  }

  for (const mesh of thoraxManifest?.meshes || []) {
    const boundsCm = normalizeBounds(mesh.bounds_cm);
    const entry = {
      id: mesh.id,
      source: "thorax-angiotac",
      provenance: "A-ext",
      region: mesh.id === "liver" ? "liver" : "thorax",
      frame: "trunk",
      vertices: mesh.vertices,
      triangles: mesh.triangles,
      boundsCm,
    };
    byId.set(mesh.id, entry);
  }

  for (const group of atlasGroups || []) {
    const rawTransform = group?.shoulderToTrunkTransform;
    const armOffset = Array.isArray(rawTransform) && rawTransform.length === 16
      ? [rawTransform[12], rawTransform[13], rawTransform[14]]
      : Array.isArray(rawTransform) && rawTransform.length === 3
        ? rawTransform
        : rawTransform?.translationCm || COMMON_FRAME.shoulderToTrunkCm;

    for (const rec of group?.structures || []) {
      const isArm = rec.frame === "arm";
      let boundsCm = null;
      if (rec.assetBoundsCm) {
        boundsCm = normalizeBounds(rec.assetBoundsCm);
      } else {
        const rawPts = extractCenterlinePoints(rec.centerlineCm);
        const commonPts = isArm ? rawPts.map((p) => armToTrunkCm(p, armOffset)) : rawPts;
        boundsCm = boundsFromPoints(commonPts);
      }
      const normalized = {
        id: rec.id,
        name: rec.name,
        source: "anatomy-atlas-v2",
        provenance: rec.provenance || "B",
        region: rec.region || "unknown",
        group: rec.group || "",
        frame: rec.frame || "trunk",
        assetMeshId: rec.assetMeshId || null,
        boundsCm,
      };
      atlasRecords.push(normalized);
      if (!byId.has(rec.id)) {
        byId.set(rec.id, normalized);
      }
    }
  }

  return {
    frame: COMMON_FRAME,
    nihCount: (nihManifest?.meshes || []).length,
    thoraxCount: (thoraxManifest?.meshes || []).length,
    atlasCount: atlasRecords.length,
    nihManifest,
    thoraxManifest,
    atlasRecords,
    byId,
  };
}

/**
 * Node.js loader reading the repository manifests and anatomy-atlas-v2 data files.
 */
export async function loadCommonAnatomyCatalog(repoRoot) {
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const readJson = async (rel) =>
    JSON.parse(await fs.readFile(path.join(repoRoot, rel), "utf8"));

  const [nihManifest, thoraxManifest, g1, g2, g3, g4, g5] = await Promise.all([
    readJson("assets/atlas-nih-v1.3/manifest.json"),
    readJson("assets/thorax-angiotac/manifest.json"),
    readJson("anatomy-atlas-v2/data/heart-great-vessels-anchors.json"),
    readJson("anatomy-atlas-v2/data/liver-complete-vasculature.json"),
    readJson("anatomy-atlas-v2/data/neck-brachial-plexus.json"),
    readJson("anatomy-atlas-v2/data/right-arm-shoulder.json"),
    readJson("anatomy-atlas-v2/data/systemic-arteries-veins.json"),
  ]);

  return buildCommonAnatomyCatalog({
    nihManifest,
    thoraxManifest,
    atlasGroups: [g1, g2, g3, g4, g5],
  });
}

export function getStructureBoundsCommon(catalog, id) {
  const entry = catalog.byId.get(id);
  if (!entry || !entry.boundsCm) return null;
  const { min, max, center } = entry.boundsCm;
  return {
    id: entry.id,
    source: entry.source,
    region: entry.region,
    boundsCm: { min: [...min], max: [...max], center: [...center] },
    sizeCm: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
  };
}

export function centerDistanceCm(boundsA, boundsB) {
  const a = boundsA.boundsCm ? boundsA.boundsCm.center : boundsA.center;
  const b = boundsB.boundsCm ? boundsB.boundsCm.center : boundsB.center;
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function aabbSeparationCm(boundsA, boundsB) {
  const a = boundsA.boundsCm || boundsA;
  const b = boundsB.boundsCm || boundsB;
  let sq = 0;
  for (let i = 0; i < 3; i++) {
    const gap = Math.max(0, a.min[i] - b.max[i], b.min[i] - a.max[i]);
    sq += gap * gap;
  }
  return Math.sqrt(sq);
}

/**
 * Verify cardinal anatomical relations in SCC-EC (NIH HRA v1.3 + AngioTAC + anatomy-atlas-v2).
 */
export function verifyAnatomicalRelations(catalog) {
  const get = (id) => getStructureBoundsCommon(catalog, id);
  const lv = get("lv");
  const rv = get("rv");
  const la = get("la");
  const ra = get("ra");
  const aorta = get("aorta");
  const descAorta = get("desc_aorta");
  const ivc = get("ivc");
  const sternum = get("sternum");
  const ribs = get("ribs");
  const liver = get("liver");

  const checks = [];
  const push = (id, label, passed, detail) => checks.push({ id, label, passed, detail });

  push(
    "lv_left_of_ra",
    "VI más a la izquierda (+X) que AD",
    Boolean(lv && ra && lv.boundsCm.center[0] > ra.boundsCm.center[0]),
    lv && ra ? `lv.x=${lv.boundsCm.center[0].toFixed(2)}, ra.x=${ra.boundsCm.center[0].toFixed(2)}` : "faltante"
  );
  push(
    "rv_anterior_to_la",
    "VD más anterior (+Z) que AI",
    Boolean(rv && la && rv.boundsCm.center[2] > la.boundsCm.center[2]),
    rv && la ? `rv.z=${rv.boundsCm.center[2].toFixed(2)}, la.z=${la.boundsCm.center[2].toFixed(2)}` : "faltante"
  );
  push(
    "la_anterior_to_desc_aorta",
    "AI más anterior (+Z) que aorta descendente",
    Boolean(la && descAorta && la.boundsCm.center[2] > descAorta.boundsCm.center[2]),
    la && descAorta
      ? `la.z=${la.boundsCm.center[2].toFixed(2)}, desc_aorta.z=${descAorta.boundsCm.center[2].toFixed(2)}`
      : "faltante"
  );
  push(
    "aorta_superior_to_lv",
    "Aorta ascendente/arco superior (+Y) al VI",
    Boolean(aorta && lv && aorta.boundsCm.center[1] > lv.boundsCm.center[1]),
    aorta && lv ? `aorta.y=${aorta.boundsCm.center[1].toFixed(2)}, lv.y=${lv.boundsCm.center[1].toFixed(2)}` : "faltante"
  );
  push(
    "ivc_inferior_right_of_lv",
    "VCI inferior (-Y) y a la derecha (-X) del VI",
    Boolean(ivc && lv && ivc.boundsCm.center[1] < lv.boundsCm.center[1] && ivc.boundsCm.center[0] < lv.boundsCm.center[0]),
    ivc && lv
      ? `ivc=(${ivc.boundsCm.center[0].toFixed(2)}, ${ivc.boundsCm.center[1].toFixed(2)}), lv=(${lv.boundsCm.center[0].toFixed(2)}, ${lv.boundsCm.center[1].toFixed(2)})`
      : "faltante"
  );
  push(
    "sternum_anterior_to_rv",
    "Esternón anterior (+Z) al VD",
    Boolean(sternum && rv && sternum.boundsCm.center[2] > rv.boundsCm.center[2]),
    sternum && rv ? `sternum.z=${sternum.boundsCm.center[2].toFixed(2)}, rv.z=${rv.boundsCm.center[2].toFixed(2)}` : "faltante"
  );
  push(
    "ribs_enclose_heart_lat",
    "Costillas envuelven lateralmente el VI/AD",
    Boolean(
      ribs &&
        lv &&
        ra &&
        ribs.boundsCm.min[0] < ra.boundsCm.min[0] &&
        ribs.boundsCm.max[0] > lv.boundsCm.max[0]
    ),
    ribs && lv && ra
      ? `ribs.x=[${ribs.boundsCm.min[0].toFixed(2)}, ${ribs.boundsCm.max[0].toFixed(2)}], heart.x=[${ra.boundsCm.min[0].toFixed(2)}, ${lv.boundsCm.max[0].toFixed(2)}]`
      : "faltante"
  );
  push(
    "liver_inferior_and_adjacent_ivc",
    "Hígado inferior (-Y) al VI y contiguo a VCI",
    Boolean(liver && lv && ivc && liver.boundsCm.center[1] < lv.boundsCm.center[1] && aabbSeparationCm(liver, ivc) === 0),
    liver && lv && ivc
      ? `liver.y=${liver.boundsCm.center[1].toFixed(2)}, lv.y=${lv.boundsCm.center[1].toFixed(2)}, gap(liver,ivc)=${aabbSeparationCm(liver, ivc).toFixed(2)} cm`
      : "faltante"
  );

  // Verify arm structures are separated right/inferior from cardiac chambers in unified frame
  const armWithBounds = catalog.atlasRecords.filter((r) => r.frame === "arm" && r.boundsCm);
  let minArmHeartGap = Infinity;
  const heartBox = lv && rv && la && ra
    ? {
        min: [
          Math.min(lv.boundsCm.min[0], rv.boundsCm.min[0], la.boundsCm.min[0], ra.boundsCm.min[0]),
          Math.min(lv.boundsCm.min[1], rv.boundsCm.min[1], la.boundsCm.min[1], ra.boundsCm.min[1]),
          Math.min(lv.boundsCm.min[2], rv.boundsCm.min[2], la.boundsCm.min[2], ra.boundsCm.min[2]),
        ],
        max: [
          Math.max(lv.boundsCm.max[0], rv.boundsCm.max[0], la.boundsCm.max[0], ra.boundsCm.max[0]),
          Math.max(lv.boundsCm.max[1], rv.boundsCm.max[1], la.boundsCm.max[1], ra.boundsCm.max[1]),
          Math.max(lv.boundsCm.max[2], rv.boundsCm.max[2], la.boundsCm.max[2], ra.boundsCm.max[2]),
        ],
      }
    : null;
  if (heartBox && armWithBounds.length > 0) {
    for (const r of armWithBounds) {
      const gap = aabbSeparationCm(r.boundsCm, heartBox);
      if (gap < minArmHeartGap) minArmHeartGap = gap;
    }
  }
  push(
    "arm_separated_from_heart",
    "Brazo derecho (SCC-EC) sin intrusión en cámaras cardíacas",
    Number.isFinite(minArmHeartGap) && minArmHeartGap > 0,
    `armRecords=${armWithBounds.length}, minGap=${Number.isFinite(minArmHeartGap) ? minArmHeartGap.toFixed(2) : "NaN"} cm`
  );

  // Verify presence of pleural/lung and diaphragm structures in anatomy-atlas-v2
  const hasPleura = catalog.atlasRecords.some((r) => /pleur|lung|pulm/i.test(`${r.id} ${r.name}`));
  const hasDiaphragm = catalog.atlasRecords.some((r) => /diaphragm|diafragm/i.test(`${r.id} ${r.name}`));
  push("pleura_present", "Estructura pleural/pulmonar presente en catálogo", hasPleura, `hasPleura=${hasPleura}`);
  push("diaphragm_present", "Diafragma presente en catálogo", hasDiaphragm, `hasDiaphragm=${hasDiaphragm}`);

  return {
    allPassed: checks.every((c) => c.passed),
    checks,
  };
}

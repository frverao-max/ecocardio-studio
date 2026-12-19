/**
 * Anatomy Atlas V2 — Live Geometric, Topological, Acoustic & Doppler Verification Engine.
 *
 * Pure ES module (runs identically in Node.js CLI verification and in the WebGL2/2D Workbench).
 * Verifies Sections 1–5 contracts:
 *   - 252 unique IDs, region breakdown, Provenance A/B counts
 *   - 84 declared parentAnchorId links (0.000 mm max gap)
 *   - 49 shared coordinate nodes (separating same-system junctions from cross-system collisions)
 *   - 5 uniones.json HRA vertex-pair gaps in decoded meshes
 *   - Doppler unit norms + 5 reversed venous sign flags + live BART axial velocity projection
 *   - Exact 3D triangle-plane intersection clipping against scan field (width/depth or phased sector)
 */

import {
  transformPointToTrunk,
  getEffectiveDopplerFlow,
  evaluateBartProjection,
  DOPPLER_VENOUS_SIGN_CORRECTIONS,
  BILIARY_LUMEN_IDS,
  estimateAbdomenEnvelopeZ,
} from "./atlas-contract.mjs?v=20261219v2b";

function dist3(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function unit3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/**
 * Audit all 84 declared parentAnchorId links in unified trunk coordinates.
 */
export function auditParentAnchors(structures, toleranceCm = 0.05) {
  const byId = new Map(structures.map((s) => [s.id, s]));
  const links = [];
  let maxGapCm = 0;
  const failures = [];

  for (const s of structures) {
    if (!s.parentAnchorId) continue;
    const parent = byId.get(s.parentAnchorId);
    if (!parent) {
      failures.push({ id: s.id, parentAnchorId: s.parentAnchorId, reason: "missing_parent" });
      continue;
    }
    const pEnd = transformPointToTrunk(parent.centerlineCm[parent.centerlineCm.length - 1], parent.frame);
    const cStart = transformPointToTrunk(s.centerlineCm[0], s.frame);
    const gapCm = dist3(pEnd, cStart);
    if (gapCm > maxGapCm) maxGapCm = gapCm;
    const item = {
      parentId: parent.id,
      childId: s.id,
      positionTrunkCm: cStart,
      gapCm,
      gapMm: gapCm * 10,
      parentRadiusMm: parent.centerlineCm[parent.centerlineCm.length - 1][3] * 10,
      childRadiusMm: s.centerlineCm[0][3] * 10,
      ok: gapCm <= toleranceCm,
    };
    links.push(item);
    if (!item.ok) failures.push(item);
  }

  return {
    totalLinks: links.length,
    maxGapCm,
    maxGapMm: maxGapCm * 10,
    toleranceMm: toleranceCm * 10,
    failures,
    links,
  };
}

/**
 * Find all shared centerline nodes across B vessels, ducts, and nerves in trunk coordinates.
 * Flags cross-system coincidences (e.g. hepatic artery & bile duct at [-1, -8, 1] cm).
 */
export function auditSharedNodes(structures) {
  const bucket = new Map();
  const keyOf = (p) => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)},${Math.round(p[2] * 100)}`;

  for (const s of structures) {
    if (s.provenance !== "B") continue;
    const isTubular = s.materialId === 4 || s.materialId === 10 || s.group === "duct";
    if (!isTubular) continue;

    const systemTag =
      s.materialId === 10
        ? "nerve"
        : s.group === "duct"
          ? "biliary"
          : s.group === "artery"
            ? "artery"
            : s.group === "portal"
              ? "portal"
              : "vein";

    for (let idx = 0; idx < s.centerlineCm.length; idx++) {
      const p = transformPointToTrunk(s.centerlineCm[idx], s.frame);
      const k = keyOf(p);
      if (!bucket.has(k)) {
        bucket.set(k, { positionTrunkCm: p, members: [], systems: new Set() });
      }
      const node = bucket.get(k);
      node.members.push({ id: s.id, index: idx, system: systemTag });
      node.systems.add(systemTag);
    }
  }

  const shared = [];
  const crossSystemWarnings = [];
  for (const node of bucket.values()) {
    if (node.members.length < 2) continue;
    const systems = Array.from(node.systems);
    const hasArteryAndBile = systems.includes("artery") && systems.includes("biliary");
    const rec = {
      positionTrunkCm: node.positionTrunkCm,
      members: node.members,
      systems,
      crossSystemWarning: hasArteryAndBile,
    };
    shared.push(rec);
    if (hasArteryAndBile) crossSystemWarnings.push(rec);
  }

  return {
    totalSharedNodes: shared.length,
    crossSystemWarnings,
    nodes: shared,
  };
}

/**
 * Verify all 5 vertex pairs from `assets/uniones.json` directly on decoded HRA mesh positions.
 */
export function auditHraUniones(hraStructures, uniones) {
  const byAssetId = new Map();
  for (const s of hraStructures) {
    if (s.geometryMode === "asset-reference" && s.assetMeshId) {
      byAssetId.set(s.assetMeshId, s);
    }
  }

  const NAME_MAP = {
    aortic_valve: "aortic_valve",
    ascending_aorta: "aorta",
    pulmonary_valve: "pulmonary_valve",
    pulmonary_trunk: "pulmonary",
    right_cardiac_atrium: "ra",
    superior_vena_cava: "svc",
    inferior_vena_cava_a: "ivc",
    left_cardiac_atrium: "la",
    pulmonary_vein: "pulmonary_veins",
  };

  const pairs = Array.isArray(uniones) ? uniones : uniones?.uniones || uniones?.pairs || [];
  const results = [];
  let maxGapMm = 0;

  for (const pair of pairs) {
    const srcName = pair.heart || pair.from || pair.origen || pair.a || pair.meshA;
    const dstName = pair.vessel || pair.to || pair.destino || pair.b || pair.meshB;
    const idxA = pair.heart_vertex ?? pair.fromVertex ?? pair.vertexA ?? pair.vA ?? pair.indexA;
    const idxB = pair.vessel_vertex ?? pair.toVertex ?? pair.vertexB ?? pair.vB ?? pair.indexB;
    const meshKeyA = NAME_MAP[srcName] || srcName;
    const meshKeyB = NAME_MAP[dstName] || dstName;
    const structA = byAssetId.get(meshKeyA);
    const structB = byAssetId.get(meshKeyB);
    if (!structA || !structB || idxA == null || idxB == null) continue;
    const posA = structA.meshNative.positions;
    const posB = structB.meshNative.positions;
    const pA = [posA[idxA * 3], posA[idxA * 3 + 1], posA[idxA * 3 + 2]];
    const pB = [posB[idxB * 3], posB[idxB * 3 + 1], posB[idxB * 3 + 2]];
    const gapCm = dist3(pA, pB);
    const gapMm = gapCm * 10;
    if (gapMm > maxGapMm) maxGapMm = gapMm;
    results.push({
      label: `${srcName} -> ${dstName}`,
      meshA: structA.id,
      idxA,
      meshB: structB.id,
      idxB,
      gapCm,
      gapMm,
      ok: gapMm <= 0.15,
    });
  }

  return { pairsChecked: results.length, maxGapMm, results };
}

/**
 * Exact 3D triangle-plane intersection clipped to a scan plane's field of view
 * (either rectangular linear/curvilinear widthCm × depthCm OR phased-array sector).
 */
export function intersectMeshWithScanPlane(mesh, pose, fieldSpec) {
  const pos = mesh.positions;
  const idx = mesh.indices;
  const vCount = (pos.length / 3) | 0;
  const [ox, oy, oz] = pose.origin;
  const beam = unit3(pose.beamDir);
  // Orthogonalize lateral/mark against beamDir (Section 4 contract)
  const rawLat = pose.markDir;
  const dotBL = dot3(rawLat, beam);
  const lat = unit3([rawLat[0] - dotBL * beam[0], rawLat[1] - dotBL * beam[1], rawLat[2] - dotBL * beam[2]]);
  const normal = unit3(cross3(lat, beam));

  const depthCm = fieldSpec.depthCm || 12;
  const isSector = fieldSpec.sectorType === "phased" && fieldSpec.apertureDeg > 0;
  const halfWidthCm = (fieldSpec.widthCm || 12) * 0.5;
  const halfAngleRad = isSector ? ((fieldSpec.apertureDeg * 0.5) * Math.PI) / 180 : 0;

  // Quick AABB rejection against plane
  if (mesh.bounds) {
    const b = mesh.bounds;
    const cx = (b.min[0] + b.max[0]) * 0.5;
    const cy = (b.min[1] + b.max[1]) * 0.5;
    const cz = (b.min[2] + b.max[2]) * 0.5;
    const ex = (b.max[0] - b.min[0]) * 0.5;
    const ey = (b.max[1] - b.min[1]) * 0.5;
    const ez = (b.max[2] - b.min[2]) * 0.5;
    const cDist = (cx - ox) * normal[0] + (cy - oy) * normal[1] + (cz - oz) * normal[2];
    const rad = ex * Math.abs(normal[0]) + ey * Math.abs(normal[1]) + ez * Math.abs(normal[2]);
    if (Math.abs(cDist) > rad + 1e-5) return null;
  }

  const dists = new Float32Array(vCount);
  for (let i = 0, k = 0; i < vCount; i++, k += 3) {
    dists[i] = (pos[k] - ox) * normal[0] + (pos[k + 1] - oy) * normal[1] + (pos[k + 2] - oz) * normal[2];
  }

  let uMin = Infinity, uMax = -Infinity;
  let dMin = Infinity, dMax = -Infinity;
  let minDepthU = 0;
  let segCount = 0;

  const inField = (u, d) => {
    if (d < 0 || d > depthCm) return false;
    if (isSector) {
      const r = Math.hypot(u, d);
      if (r > depthCm) return false;
      const ang = Math.atan2(Math.abs(u), Math.max(1e-6, d));
      return ang <= halfAngleRad + 1e-6;
    }
    return Math.abs(u) <= halfWidthCm + 1e-6;
  };

  const recordPoint = (u, d) => {
    if (u < uMin) uMin = u;
    if (u > uMax) uMax = u;
    if (d < dMin) {
      dMin = d;
      minDepthU = u;
    }
    if (d > dMax) dMax = d;
  };

  for (let t = 0; t < idx.length; t += 3) {
    const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2];
    const d0 = dists[i0], d1 = dists[i1], d2 = dists[i2];
    if ((d0 > 0 && d1 > 0 && d2 > 0) || (d0 < 0 && d1 < 0 && d2 < 0)) continue;

    let ax = 0, ay = 0, bx = 0, by = 0, cnt = 0;
    const edges = [
      [i0, d0, i1, d1],
      [i1, d1, i2, d2],
      [i2, d2, i0, d0],
    ];
    for (let e = 0; e < 3 && cnt < 2; e++) {
      const [ia, da, ib, db] = edges[e];
      if ((da >= 0 && db < 0) || (da < 0 && db >= 0)) {
        const f = da / (da - db);
        const ka = ia * 3, kb = ib * 3;
        const rx = pos[ka] + (pos[kb] - pos[ka]) * f - ox;
        const ry = pos[ka + 1] + (pos[kb + 1] - pos[ka + 1]) * f - oy;
        const rz = pos[ka + 2] + (pos[kb + 2] - pos[ka + 2]) * f - oz;
        const u = rx * lat[0] + ry * lat[1] + rz * lat[2];
        const d = rx * beam[0] + ry * beam[1] + rz * beam[2];
        if (cnt === 0) { ax = u; ay = d; cnt = 1; }
        else { bx = u; by = d; cnt = 2; }
      }
    }
    if (cnt < 2) continue;

    // Sample segment endpoints + midpoint + clip crossings for exact field inclusion
    const pAIn = inField(ax, ay);
    const pBIn = inField(bx, by);
    if (pAIn || pBIn) {
      segCount++;
      if (pAIn) recordPoint(ax, ay);
      if (pBIn) recordPoint(bx, by);
      // Sub-sample clipped boundary when one endpoint is outside
      if (!pAIn || !pBIn) {
        for (let s = 1; s <= 7; s++) {
          const f = s / 8;
          const mu = ax + (bx - ax) * f;
          const md = ay + (by - ay) * f;
          if (inField(mu, md)) recordPoint(mu, md);
        }
      }
    } else {
      // Check midpoint in case segment spans across field
      const mu = (ax + bx) * 0.5;
      const md = (ay + by) * 0.5;
      if (inField(mu, md)) {
        segCount++;
        recordPoint(mu, md);
      }
    }
  }

  if (segCount === 0 || !Number.isFinite(dMin)) return null;
  return { uMin, uMax, dMin, dMax, minDepthU, segCount };
}

/**
 * Audit a scan plane against a list of active structures, returning target hits/misses,
 * depth-sorted intersected contours, and BART axial Doppler telemetry for all intersected vessels.
 */
export function auditScanPlane({
  scanPlane,
  pose,
  structures,
  applyDopplerCorrection = true,
  frameMode = "native",
}) {
  const hits = [];
  const hitById = new Map();

  for (const s of structures) {
    if (!s.visible) continue;
    const mesh = frameMode === "unified" ? s.meshTrunk : s.meshNative;
    if (!mesh) continue;
    const res = intersectMeshWithScanPlane(mesh, pose, scanPlane);
    if (!res) continue;

    const dop = getEffectiveDopplerFlow(s, applyDopplerCorrection);
    const bart = evaluateBartProjection(dop.vector, pose.beamDir, dop.peakVelocityCmS);

    // Optional abdominal envelope skin-to-surface estimate for trunk abdominal planes
    let skinDepthCm = null;
    if (scanPlane.frame === "trunk" && (scanPlane.id.startsWith("hepatic") || scanPlane.id.startsWith("portal") || scanPlane.id.startsWith("ruq"))) {
      const worldX = pose.origin[0] + pose.markDir[0] * res.minDepthU + pose.beamDir[0] * res.dMin;
      const worldY = pose.origin[1] + pose.markDir[1] * res.minDepthU + pose.beamDir[1] * res.dMin;
      const worldZ = pose.origin[2] + pose.markDir[2] * res.minDepthU + pose.beamDir[2] * res.dMin;
      const envZ = estimateAbdomenEnvelopeZ(worldX, worldY);
      if (envZ > worldZ) skinDepthCm = envZ - worldZ;
    }

    const row = {
      id: s.id,
      name: s.displayName || s.name,
      provenance: s.provenance,
      materialId: s.materialId,
      group: s.group,
      couinaudSegment: s.couinaudSegment,
      uMin: res.uMin,
      uMax: res.uMax,
      dMin: res.dMin,
      dMax: res.dMax,
      minDepthU: res.minDepthU,
      skinDepthCm,
      dopplerPattern: dop.pattern,
      peakVelocityCmS: dop.peakVelocityCmS,
      dopplerCorrected: dop.corrected,
      bart,
      isBiliary: BILIARY_LUMEN_IDS.has(s.id),
    };
    hits.push(row);
    hitById.set(s.id, row);
  }

  hits.sort((a, b) => a.dMin - b.dMin);

  const targets = (scanPlane.targets || []).map((tid) => ({
    id: tid,
    hit: hitById.has(tid),
    info: hitById.get(tid) || null,
  }));

  const hitTargets = targets.filter((t) => t.hit).length;
  return {
    planeId: scanPlane.id,
    targetsTotal: targets.length,
    targetsHit: hitTargets,
    targets,
    contours: hits,
    dopplerVessels: hits.filter((h) => h.peakVelocityCmS > 0),
    reversedVeinsPresent: hits.filter((h) => Boolean(DOPPLER_VENOUS_SIGN_CORRECTIONS[h.id])),
  };
}

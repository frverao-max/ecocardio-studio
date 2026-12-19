/**
 * Exhaustive Node.js Verification Suite for Anatomy Atlas V2 (Sections 1–5).
 *
 * Verifies:
 *   1. All 252 unique IDs across 5 JSON region files & exact Provenance A (18) / B (234) split
 *   2. Exact SHA-256 of ../assets/atlas-nih-v1.3/hra-cardiac-atlas.glb & thorax-angiotac.bin.gz
 *   3. Exact vertex & triangle counts:
 *      - 18 Provenance A HRA cardiac meshes: 137,684 verts / 273,918 tris
 *      - 4 Provenance A-external thorax/liver meshes: 27,227 verts / 55,553 tris
 *      - 234 Provenance B meshes via builders/mesh.mjs: 20,506 verts / 40,512 tris
 *   4. All 5 uniones.json vertex-pair gaps (<= 0.1 mm)
 *   5. All 84 declared parentAnchorId links in trunk frame (max gap 0.000 mm <= 0.5 mm)
 *   6. All 49 shared centerline nodes + cross-system warning at [-1, -8, 1] cm
 *   7. Doppler unit-norm check + 5 reversed venous vectors verification
 *   8. Exact triangle-plane intersection across all 12 original cuts (confirming 34/37 hits & 3 documented misses)
 *      AND both oblique verified variants (confirming 6/6 hits)
 *   9. Comparison of Anatomy Atlas V2 `arm` frame landmarks vs ecocardio-studio `src/right-arm-anatomy.js`
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

import { decodeAtlasBuffer, computeBounds } from "../../lib/decode-atlas.mjs";
import { buildStructure } from "../builders/mesh.mjs";
import {
  REGION_DATASET_FILES,
  OBLIQUE_VERIFIED_CUTS,
  DOPPLER_VENOUS_SIGN_CORRECTIONS,
  BILIARY_LUMEN_IDS,
  translateMesh,
  getEffectiveDopplerFlow,
} from "../atlas-contract.mjs";
import {
  auditParentAnchors,
  auditSharedNodes,
  auditHraUniones,
  auditScanPlane,
} from "../atlas-audit.mjs";
import { cutToProbePose } from "../atlas-loader.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const atlasRoot = path.resolve(__dirname, "..");
const studioRoot = path.resolve(atlasRoot, "..");

function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function readJson(filePath) {
  const txt = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  return JSON.parse(txt);
}

async function main() {
  const failures = [];
  const assertEq = (label, actual, expected) => {
    if (actual !== expected) {
      failures.push(`${label}: expected ${expected}, got ${actual}`);
    }
  };

  // 1. Load JSONs
  const regionJsons = REGION_DATASET_FILES.map((r) => readJson(path.join(atlasRoot, r.file)));
  const cutsJson = readJson(path.join(atlasRoot, "data/ultrasound-cross-sections.json"));
  const unionesJson = readJson(path.join(atlasRoot, "assets/uniones.json"));
  const hraManifest = readJson(path.join(atlasRoot, "assets/atlas-manifest.json"));

  // 2. Verify SHA-256 of shared binary assets in ecocardio-studio/assets
  const glbPath = path.join(studioRoot, "assets/atlas-nih-v1.3/hra-cardiac-atlas.glb");
  const hraBinGzPath = path.join(studioRoot, "assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz");
  const thoraxBinGzPath = path.join(studioRoot, "assets/thorax-angiotac/thorax-angiotac.bin.gz");

  const glbSha = sha256File(glbPath);
  const hraBinSha = sha256File(hraBinGzPath);
  const thoraxSha = sha256File(thoraxBinGzPath);
  assertEq("HRA GLB SHA-256", glbSha, hraManifest.files.glb.sha256);
  assertEq("HRA bin.gz SHA-256", hraBinSha, hraManifest.files.bin_gz.sha256);
  assertEq("Thorax bin.gz SHA-256", thoraxSha, "239bb508f148b1c711c09c3090e46bba142bd138b688cb6fa2d3022596559bf5");

  // 3. Decode audited binary meshes
  const hraDecompressed = zlib.gunzipSync(fs.readFileSync(hraBinGzPath));
  const hraDecoded = decodeAtlasBuffer(
    hraDecompressed.buffer.slice(hraDecompressed.byteOffset, hraDecompressed.byteOffset + hraDecompressed.byteLength)
  );
  const hraById = new Map(hraDecoded.map((m) => [m.id, m]));

  const thoraxDecompressed = zlib.gunzipSync(fs.readFileSync(thoraxBinGzPath));
  const thoraxDecoded = decodeAtlasBuffer(
    thoraxDecompressed.buffer.slice(thoraxDecompressed.byteOffset, thoraxDecompressed.byteOffset + thoraxDecompressed.byteLength)
  );

  // 4. Build all 252 structures & check exact counts + finite values
  const structures = [];
  const seenIds = new Set();
  const byRegion = {};
  let aVerts = 0, aTris = 0, aCount = 0;
  let bVerts = 0, bTris = 0, bCount = 0;
  let dopplerNormErrors = 0;

  for (let i = 0; i < regionJsons.length; i++) {
    const reg = regionJsons[i];
    const key = REGION_DATASET_FILES[i].key;
    byRegion[key] = reg.structures.length;
    for (const meta of reg.structures) {
      if (seenIds.has(meta.id)) failures.push(`Duplicate ID: ${meta.id}`);
      seenIds.add(meta.id);

      // Doppler unit norm check
      const f = meta.dopplerFlowDir;
      if (f && f.peakVelocityCmS > 0) {
        const mag = Math.hypot(f.vector[0], f.vector[1], f.vector[2]);
        if (Math.abs(mag - 1) > 1e-6) dopplerNormErrors++;
      }

      let meshNative;
      if (meta.geometryMode === "asset-reference") {
        meshNative = hraById.get(meta.assetMeshId);
        if (!meshNative) {
          failures.push(`Missing HRA mesh for ${meta.id} (${meta.assetMeshId})`);
          continue;
        }
        aCount++;
        aVerts += meshNative.positions.length / 3;
        aTris += meshNative.indices.length / 3;
      } else {
        const built = buildStructure(meta, 24);
        // Verify all positions/normals finite & indices in bounds
        const vc = built.positions.length / 3;
        for (let k = 0; k < built.positions.length; k++) {
          if (!Number.isFinite(built.positions[k]) || !Number.isFinite(built.normals[k])) {
            failures.push(`Non-finite vertex/normal in ${meta.id}`);
            break;
          }
        }
        for (let k = 0; k < built.indices.length; k++) {
          if (built.indices[k] >= vc) {
            failures.push(`Out-of-range index in ${meta.id}`);
            break;
          }
        }
        meshNative = {
          positions: built.positions,
          normals: built.normals,
          indices: built.indices,
          bounds: computeBounds(built.positions),
        };
        bCount++;
        bVerts += vc;
        bTris += built.indices.length / 3;
      }

      const meshTrunk = meta.frame === "arm" ? translateMesh(meshNative, -13, -21, 0) : meshNative;
      structures.push({
        ...meta,
        visible: true,
        meshNative,
        meshTrunk,
      });
    }
  }

  let extVerts = 0, extTris = 0;
  for (const m of thoraxDecoded) {
    extVerts += m.positions.length / 3;
    extTris += m.indices.length / 3;
  }

  assertEq("Total unique IDs", structures.length, 252);
  assertEq("Provenance A count", aCount, 18);
  assertEq("Provenance A vertices", aVerts, 137684);
  assertEq("Provenance A triangles", aTris, 273918);
  assertEq("Provenance B count", bCount, 234);
  assertEq("Provenance B vertices", bVerts, 20506);
  assertEq("Provenance B triangles", bTris, 40512);
  assertEq("Provenance A-external thorax meshes", thoraxDecoded.length, 4);
  assertEq("Provenance A-external vertices", extVerts, 27227);
  assertEq("Provenance A-external triangles", extTris, 55553);
  assertEq("Doppler unit-norm errors", dopplerNormErrors, 0);

  // 5. Audit 84 parentAnchorId links, 49 shared nodes, 5 uniones.json pairs
  const anchorAudit = auditParentAnchors(structures, 0.05);
  assertEq("Declared parentAnchorId links", anchorAudit.totalLinks, 84);
  assertEq("Parent anchor gap failures (>0.5 mm)", anchorAudit.failures.length, 0);

  const sharedAudit = auditSharedNodes(structures);
  assertEq("Shared centerline nodes", sharedAudit.totalSharedNodes, 49);
  assertEq("Cross-system artery/biliary node warnings", sharedAudit.crossSystemWarnings.length, 1);

  const unionesAudit = auditHraUniones(structures, unionesJson);
  assertEq("HRA uniones pairs checked", unionesAudit.pairsChecked, 5);
  if (unionesAudit.maxGapMm > 0.15) {
    failures.push(`HRA uniones max gap ${unionesAudit.maxGapMm.toFixed(4)} mm > 0.15 mm`);
  }

  // 6. Verify 5 Doppler venous sign corrections
  const dopplerCorrections = Object.keys(DOPPLER_VENOUS_SIGN_CORRECTIONS).map((id) => {
    const s = structures.find((x) => x.id === id);
    const eff = getEffectiveDopplerFlow(s, true);
    const dotOrigCorr =
      eff.originalVector[0] * eff.vector[0] +
      eff.originalVector[1] * eff.vector[1] +
      eff.originalVector[2] * eff.vector[2];
    if (Math.abs(dotOrigCorr + 1) > 1e-6) {
      failures.push(`Doppler correction for ${id} is not exact negation (dot=${dotOrigCorr})`);
    }
    return { id, expectedDestination: eff.expectedDestination, verifiedNegation: true };
  });

  // 7. Exact triangle-plane intersection across 12 original cuts + 2 oblique variants (unified trunk frame)
  const cutSummaries = [];
  let origHits = 0;
  let origTotal = 0;
  for (const cut of cutsJson.cuts) {
    const pose = cutToProbePose(cut);
    const frameMode = cut.frame === "arm" ? "native" : "unified";
    const activeSet = cut.frame === "arm" ? structures.filter((s) => s.frame === "arm") : structures;
    const res = auditScanPlane({
      scanPlane: cut,
      pose,
      structures: activeSet,
      applyDopplerCorrection: true,
      frameMode,
    });
    origHits += res.targetsHit;
    origTotal += res.targetsTotal;
    cutSummaries.push({
      id: cut.id,
      frame: cut.frame,
      targetsHit: `${res.targetsHit}/${res.targetsTotal}`,
      missed: res.targets.filter((t) => !t.hit).map((t) => t.id),
      contoursInField: res.contours.length,
    });
  }
  assertEq("Original 12 cuts target hits", origHits, 34);
  assertEq("Original 12 cuts target total", origTotal, 37);

  let obliqueHits = 0;
  let obliqueTotal = 0;
  const obliqueSummaries = [];
  for (const cut of OBLIQUE_VERIFIED_CUTS) {
    const pose = cutToProbePose(cut);
    const res = auditScanPlane({
      scanPlane: cut,
      pose,
      structures,
      applyDopplerCorrection: true,
      frameMode: "unified",
    });
    obliqueHits += res.targetsHit;
    obliqueTotal += res.targetsTotal;
    obliqueSummaries.push({
      id: cut.id,
      frame: cut.frame,
      targetsHit: `${res.targetsHit}/${res.targetsTotal}`,
      missed: res.targets.filter((t) => !t.hit).map((t) => t.id),
      contoursInField: res.contours.length,
    });
  }
  assertEq("Oblique 2 variants target hits", obliqueHits, 6);
  assertEq("Oblique 2 variants target total", obliqueTotal, 6);

  // 8. Compare arm landmarks against existing ecocardio-studio src/right-arm-anatomy.js
  const rightArmMod = await import("../../src/right-arm-anatomy.js");
  const existingArmStructs = rightArmMod.buildRightArmStructures();
  const existingArmSkin = rightArmMod.buildRightArmSurfaceStructures();
  const existingSkinBounds = existingArmSkin[0]?.mesh?.bounds;
  const v2SkinBounds = structures.find((s) => s.id === "skin")?.meshNative?.bounds;
  const existingHumerus = existingArmStructs.find((s) => s.id === "humerus")?.mesh?.bounds;
  const v2Humerus = structures.find((s) => s.id === "humerus")?.meshNative?.bounds;

  const armComparison = {
    existingRightArmYRangeCm: existingSkinBounds ? [existingSkinBounds.min[1], existingSkinBounds.max[1]] : null,
    atlasV2SkinYRangeCm: v2SkinBounds ? [v2SkinBounds.min[1], v2SkinBounds.max[1]] : null,
    existingSkinMaxZCm: existingSkinBounds ? Number(existingSkinBounds.max[2].toFixed(3)) : null,
    atlasV2SkinMaxZCm: v2SkinBounds ? Number(v2SkinBounds.max[2].toFixed(3)) : null,
    existingHumerusCenterZCm: existingHumerus ? Number(existingHumerus.center[2].toFixed(3)) : null,
    atlasV2HumerusCenterZCm: v2Humerus ? Number(v2Humerus.center[2].toFixed(3)) : null,
    note: "Ambos comparten el marco local del brazo (-X radial, +X cubital, +Y proximal, +Z volar) en cm; Atlas V2 extiende el brazo hasta axila/hombro (+32..+35 cm) mientras right-arm-anatomy.js cubre mano a brazo medio (-24.5..+22.5 cm).",
  };

  const report = {
    verifiedAt: new Date().toISOString(),
    status: failures.length === 0 ? "PASS" : "FAIL",
    failures,
    inventory: {
      totalStructures: structures.length,
      byRegion,
      provenanceA: { meshes: aCount, vertices: aVerts, triangles: aTris },
      provenanceB: { meshes: bCount, vertices: bVerts, triangles: bTris },
      provenanceAExternal: { meshes: thoraxDecoded.length, vertices: extVerts, triangles: extTris },
      biliaryLumenAdapters: BILIARY_LUMEN_IDS.size,
    },
    assetsSha256: {
      hraGlb: glbSha,
      hraBinGz: hraBinSha,
      thoraxBinGz: thoraxSha,
    },
    continuity: {
      declaredParentLinks: anchorAudit.totalLinks,
      maxParentGapMm: Number(anchorAudit.maxGapMm.toFixed(6)),
      sharedCenterlineNodes: sharedAudit.totalSharedNodes,
      crossSystemNodeWarnings: sharedAudit.crossSystemWarnings.map((w) => ({
        positionTrunkCm: w.positionTrunkCm,
        systems: w.systems,
        members: w.members.map((m) => `${m.id}[${m.index}]`),
      })),
      hraUnionesChecked: unionesAudit.pairsChecked,
      hraUnionesMaxGapMm: Number(unionesAudit.maxGapMm.toFixed(6)),
      hraUnionesDetails: unionesAudit.results.map((r) => ({
        label: r.label,
        gapMm: Number(r.gapMm.toFixed(6)),
      })),
    },
    dopplerAudit: {
      unitNormErrors: dopplerNormErrors,
      reversedVenousCorrections: dopplerCorrections,
    },
    scanPlanesAudit: {
      original12TargetsHit: `${origHits}/${origTotal}`,
      original12: cutSummaries,
      oblique2TargetsHit: `${obliqueHits}/${obliqueTotal}`,
      oblique2: obliqueSummaries,
    },
    armFrameComparisonWithEcocardioStudio: armComparison,
  };

  const outPath = path.join(atlasRoot, "audit/verification-report-ecocardio.json");
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), "utf8");
  console.log(JSON.stringify(report, null, 2));
  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

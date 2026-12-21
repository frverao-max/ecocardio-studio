/**
 * Puente puro 3D → 2D (Fase 5 · F5-B03, sin DOM).
 * Conecta `plano-corte.mjs` (F1-T05), `notch.mjs` (F1-T06), `PROBE_SPECS` (F1-T04),
 * `sliceMeshTo2DSegments`/`chainSegments` (bmode-engine.mjs) y `classifyStructureMaterial` (acoustic-physics.mjs).
 */

import { isInsideFieldOfView, getFieldOfViewHalfWidthCm } from "../objetos/transductor/plano-corte.mjs?v=20261221f5";
import { notchScreenSide, lateralToScreenX } from "../objetos/transductor/notch.mjs?v=20261221f5";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs?v=20261221f5";
import { sliceMeshTo2DSegments, chainSegments } from "./bmode-engine.mjs?v=20261221f5";
import { classifyStructureMaterial } from "./acoustic-physics.mjs?v=20261221f5";

export function sliceAnatomyToBModeFrame({
  meshes = [],
  pose,
  probeSpec = PROBE_SPECS.phased,
  depthCm = probeSpec?.defaultDepthCm ?? 17,
  convention = "cardio",
  canvasWidthPx = 420,
}) {
  const halfSpanCm = getFieldOfViewHalfWidthCm(probeSpec, depthCm);
  const notchSide = notchScreenSide(probeSpec, convention);
  const contoursById = {};
  const materialsById = {};
  const windowStructures = [];
  let totalSegments = 0;

  for (const mesh of meshes) {
    if (!mesh || !mesh.positions || !mesh.indices) continue;
    const rawSegs = sliceMeshTo2DSegments(mesh, pose, depthCm);
    if (!rawSegs.length) continue;

    // Filter segments where at least one endpoint lies inside the probe FOV
    const fovSegs = rawSegs.filter(
      (s) =>
        isInsideFieldOfView(probeSpec, s.ax, s.ay, depthCm) ||
        isInsideFieldOfView(probeSpec, s.bx, s.by, depthCm)
    );
    if (!fovSegs.length) continue;

    const loops = chainSegments(fovSegs);
    const mappedLoops = loops.map((poly) =>
      poly.map(([latCm, depCm]) => ({
        lateralCm: latCm,
        depthCm: depCm,
        screenX: lateralToScreenX(latCm, probeSpec, convention, canvasWidthPx, {
          halfSpanCm,
          depthCm,
        }),
      }))
    );

    const id = mesh.id || "unknown";
    contoursById[id] = {
      segments: fovSegs,
      loops: mappedLoops,
      segmentCount: fovSegs.length,
    };
    materialsById[id] = classifyStructureMaterial({ id });
    windowStructures.push(id);
    totalSegments += fovSegs.length;
  }

  return {
    windowStructures,
    contoursById,
    materialsById,
    totalSegments,
    notchSide,
    convention,
    depthCm,
    halfSpanCm,
    pose,
  };
}

export function evaluateStandardWindows({
  meshes = [],
  windowsData,
  probeSpec = PROBE_SPECS.phased,
  convention = "cardio",
}) {
  const out = {};
  for (const win of windowsData?.windows || []) {
    out[win.id] = sliceAnatomyToBModeFrame({
      meshes,
      pose: win.basePose,
      probeSpec,
      depthCm: win.defaultDepthCm || probeSpec.defaultDepthCm,
      convention,
    });
  }
  return out;
}

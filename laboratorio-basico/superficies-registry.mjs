/**
 * Registro perezoso (lazy) de las 9 superficies 3D de Estudio 3D (`M-PRO-46`).
 *
 * Evita construir en memoria las 9 mallas de superficie (y sus huesos/costillas
 * subyacentes) al arrancar la aplicación: cada superficie se instancia y triangula
 * únicamente la primera vez que el usuario la selecciona.
 */

import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs?v=20261221f";
import { InclinedPlaneSurfaceLevel1 } from "../superficies-base/plano-inclinado.mjs?v=20261221f";
import { WavySurfaceLevel2 } from "../superficies-base/ondulada.mjs?v=20261221f";
import { CylinderSurfaceLevel3 } from "../superficies-base/cilindro.mjs?v=20261221f";
import { DomeSurfaceLevel4 } from "../superficies-base/cupula.mjs?v=20261221f";
import { DeformableSkinSurfaceLevel5 } from "../superficies-base/deformable.mjs?v=20261221f";
import { RibsPlaneSurfaceLevel6 } from "../superficies-base/costillas.mjs?v=20261221f";
import { RealThoraxSurfaceLevel7 } from "../superficies-base/torax-real.mjs?v=20261221f";
import {
  PROCEDURAL_SURFACE_PRESETS,
  COMPLEX_SURFACE_PRESETS,
  COMPLEX_SURFACE_SCENARIO_IDS,
  ProceduralSurfaceField,
} from "../superficies-base/procedural-superficie.mjs?v=20261223mpro58";

export { PROCEDURAL_SURFACE_PRESETS, COMPLEX_SURFACE_PRESETS, COMPLEX_SURFACE_SCENARIO_IDS };

export function isProceduralSurfaceId(id) {
  return id === "mezcla" || Boolean(PROCEDURAL_SURFACE_PRESETS[id] || COMPLEX_SURFACE_PRESETS[id]);
}

export function createLazySurfaceRegistry() {
  const cache = new Map();
  let lastDeformSig = "";
  let lastProcDeformSig = "";

  function ensureEntry(key) {
    if (cache.has(key)) return cache.get(key);
    let entry;
    if (key === "inclinado") {
      const surface = new InclinedPlaneSurfaceLevel1({ angleDeg: 15 });
      entry = { surface, mesh: surface.buildMesh() };
    } else if (key === "ondulada") {
      const surface = new WavySurfaceLevel2();
      entry = { surface, mesh: surface.buildMesh(), ribs: surface.buildSubsurfaceRibMeshes() };
    } else if (key === "cilindro") {
      const surface = new CylinderSurfaceLevel3();
      entry = { surface, mesh: surface.buildMesh(), core: surface.buildSubsurfaceCoreMesh() };
    } else if (key === "cupula") {
      const surface = new DomeSurfaceLevel4();
      entry = { surface, mesh: surface.buildMesh() };
    } else if (key === "deformable") {
      const surface = new DeformableSkinSurfaceLevel5();
      entry = { surface, mesh: surface.buildMesh() };
    } else if (key === "costillas") {
      const surface = new RibsPlaneSurfaceLevel6();
      entry = { surface, mesh: surface.buildMesh(), ribs: surface.buildSubsurfaceRibMeshes() };
    } else if (key === "torax") {
      const surface = new RealThoraxSurfaceLevel7();
      entry = { surface, mesh: surface.buildMesh() };
    } else if (key === "procedural") {
      const surface = new ProceduralSurfaceField({ presetId: "silla" });
      entry = { surface, mesh: surface.buildMesh(), bones: surface.buildSubsurfaceBoneMeshes() };
    } else {
      const surface = new FlatPlaneSurfaceLevel0();
      entry = { surface, mesh: surface.buildMesh() };
    }
    cache.set(key, entry);
    return entry;
  }

  function normalizeKey(surfaceId) {
    if (isProceduralSurfaceId(surfaceId)) return "procedural";
    if (
      surfaceId === "inclinado" ||
      surfaceId === "ondulada" ||
      surfaceId === "cilindro" ||
      surfaceId === "cupula" ||
      surfaceId === "deformable" ||
      surfaceId === "costillas" ||
      surfaceId === "torax"
    ) {
      return surfaceId;
    }
    return "plano0";
  }

  return {
    getLoadedKeys() {
      return Array.from(cache.keys());
    },

    getActive(surfaceId) {
      return ensureEntry(normalizeKey(surfaceId));
    },

    getProcedural() {
      return ensureEntry("procedural");
    },

    setInclinedAngle(angleDeg) {
      const entry = ensureEntry("inclinado");
      const applied = entry.surface.setAngleDeg(angleDeg);
      entry.mesh = entry.surface.buildMesh();
      return applied;
    },

    setThoraxInspiration(ratio01) {
      const entry = ensureEntry("torax");
      entry.surface.setInspiration(ratio01);
      entry.mesh = entry.surface.buildMesh();
    },

    applyProceduralPreset(presetId) {
      const entry = ensureEntry("procedural");
      entry.surface.applyPreset(presetId);
      entry.surface.releaseIndentation();
      entry.mesh = entry.surface.buildMesh();
      entry.bones = entry.surface.buildSubsurfaceBoneMeshes();
      lastProcDeformSig = "";
    },

    applyRandomProceduralCombo(seed) {
      const entry = ensureEntry("procedural");
      const params = entry.surface.applyRandomCombo(seed);
      entry.surface.releaseIndentation();
      entry.mesh = entry.surface.buildMesh();
      entry.bones = entry.surface.buildSubsurfaceBoneMeshes();
      lastProcDeformSig = "";
      return { params, label: entry.surface.label, description: entry.surface.description };
    },

    setProceduralParams(patch) {
      const entry = ensureEntry("procedural");
      entry.surface.setParams(patch);
      entry.surface.releaseIndentation();
      entry.mesh = entry.surface.buildMesh();
      entry.bones = entry.surface.buildSubsurfaceBoneMeshes();
      lastProcDeformSig = "";
    },

    setProceduralLivePhase(phase01) {
      const entry = ensureEntry("procedural");
      entry.surface.setLivePhase(phase01);
      entry.mesh = entry.surface.buildMesh({ segU: 34, segV: 30 });
      entry.bones = entry.surface.buildSubsurfaceBoneMeshes();
      lastProcDeformSig = "";
    },

    releaseIndentationIfNeeded(surfaceId) {
      if (surfaceId === "deformable") {
        ensureEntry("deformable").surface.releaseIndentation();
      } else if (isProceduralSurfaceId(surfaceId)) {
        ensureEntry("procedural").surface.releaseIndentation();
      }
    },

    updateDeformationIfNeeded(surfaceId, contactPacket, probeTypeOverride = null) {
      if (!contactPacket) return;
      if (surfaceId === "deformable") {
        const entry = ensureEntry("deformable");
        const defU = contactPacket.surfaceSample.u;
        const defV = contactPacket.surfaceSample.v;
        const defD = contactPacket.mechanics.effectiveIndentCm;
        const sig = `${defU.toFixed(2)}|${defV.toFixed(2)}|${defD.toFixed(3)}`;
        if (sig !== lastDeformSig) {
          entry.mesh = entry.surface.buildDeformedMesh({
            centerU: defU,
            centerV: defV,
            depthCm: defD,
          });
          lastDeformSig = sig;
        }
      } else if (isProceduralSurfaceId(surfaceId)) {
        const entry = ensureEntry("procedural");
        const defU = contactPacket.surfaceSample.u;
        const defV = contactPacket.surfaceSample.v;
        const defD = contactPacket.mechanics.effectiveIndentCm;
        const p = contactPacket.pose;
        const pType = probeTypeOverride || contactPacket.probeType || contactPacket.probeSpec?.id || "linear";
        const poseSig = p?.origin
          ? `${p.origin[0].toFixed(2)},${p.origin[1].toFixed(2)},${p.origin[2].toFixed(2)}|${p.beamDir[0].toFixed(2)},${p.beamDir[1].toFixed(2)}|${p.markDir[0].toFixed(2)},${p.markDir[1].toFixed(2)}|${pType}`
          : "";
        const sig = `${entry.surface.getSignature()}|${defU.toFixed(2)}|${defV.toFixed(2)}|${defD.toFixed(3)}|${poseSig}`;
        if (sig !== lastProcDeformSig || entry.surface.needsViscoSettle()) {
          entry.mesh = entry.surface.buildDeformedMesh({
            centerU: defU,
            centerV: defV,
            depthCm: defD,
            probePose: p || null,
            probeType: pType,
          });
          // M-PRO-56/58: Reconstruir también las costillas/relieves subsuperficiales acopladas al campo elástico
          entry.bones = entry.surface.buildSubsurfaceBoneMeshes();
          lastProcDeformSig = sig;
        }
        return entry.surface.needsViscoSettle();
      }
      return false;
    },
  };
}

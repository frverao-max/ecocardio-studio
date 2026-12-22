/**
 * Puente puro (sin DOM ni WebGL) entre la mano biomecánica FCO/Netter (`objetos/mano-biomecanica/`)
 * y la aplicación principal Eco Corazón (`src/main.js`).
 *
 * M-PRO-26:
 *   - Caché por firma cuantizada de pose/maniobras/modo (`0.00 ms` durante latidos y reposo).
 *   - Warm-start de articulaciones por `${probeType}|${handedness}`.
 *   - Acabado Cel-Shading descansado por defecto (Terracota Cel `#b57f61`, contorno activo,
 *     dermis/hipodermis diferidas durante arrastre interactivo).
 *   - Fallback procedural limpio si `fco-hand.bin` todavía está descargando.
 */

import { solveHandCoupledToTransducer } from "./cinematica-mano.mjs?v=20261221mpro27";
import { buildHandBiomechanicsDrawItems } from "./mano-mesh-builder.mjs?v=20261221mpro27";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
} from "./fco-hand-skin.mjs?v=20261221mpro27";
import {
  createDefaultProceduralParams,
  evaluateProceduralDynamics,
} from "./motor-procedural.mjs?v=20261221mpro27";

const TERRACOTA_CEL_RGB = Object.freeze([0.71, 0.50, 0.38]); // #b57f61

const GHOST_LAYERS = Object.freeze({
  bones: true,
  joints: true,
  ligaments: true,
  tendons: true,
  muscles: true,
  hypodermis: false,
  dermis: false,
  skin: true,
  skinTranslucent: true,
});

const SOLID_LAYERS = Object.freeze({
  bones: false,
  joints: false,
  ligaments: false,
  tendons: false,
  muscles: false,
  hypodermis: false,
  dermis: false,
  skin: true,
  skinTranslucent: false,
});

function q(v, d = 3) {
  return Number.isFinite(v) ? v.toFixed(d) : "0";
}

function makePoseSig(worldPose, probeType, mv, handedness, handMode, visualStyle, isInteracting, hasFco, rigScale, hasSurfProj) {
  const o = worldPose.origin;
  const b = worldPose.beamDir;
  const m = worldPose.markDir;
  const n = worldPose.planeNormal;
  return (
    `${hasFco ? 1 : 0}|${handMode}|${handedness}|${probeType}|${visualStyle}|${isInteracting ? 1 : 0}|${hasSurfProj ? 1 : 0}|${q(rigScale, 2)}|` +
    `${q(o[0], 2)},${q(o[1], 2)},${q(o[2], 2)}|` +
    `${q(b[0], 3)},${q(b[1], 3)},${q(b[2], 3)}|` +
    `${q(m[0], 3)},${q(m[1], 3)},${q(m[2], 3)}|` +
    `${q(n[0], 3)},${q(n[1], 3)},${q(n[2], 3)}|` +
    `${q(mv.slideU, 2)},${q(mv.slideV, 2)},${q(mv.rotateDeg, 1)},${q(mv.tiltDeg, 1)},${q(mv.rockDeg, 1)},${q(mv.compressPct, 1)}`
  );
}

/**
 * Crea el puente con caché y warm-start para integrar la mano FCO/Netter en Eco Corazón.
 * @param {{ parsedFco?: object|null }} [options]
 */
export function createEcoCorazonHandBridge({ parsedFco = null } = {}) {
  let fcoSkin = parsedFco ? createFcoHandSkinInstance(parsedFco) : null;
  let lastSig = "";
  let cachedItems = [];
  let lastWarmKey = "";
  let lastWarmJoints = null;
  const procParams = createDefaultProceduralParams();

  return {
    /** Indica si la malla esculpida `fco-hand.bin` ya está cargada. */
    hasFcoSkin() {
      return Boolean(fcoSkin);
    },

    /** Carga `fco-hand.bin` (ArrayBuffer o Uint8Array) y limpia caché para re-render. */
    loadFcoArrayBuffer(buf) {
      const parsed = parseFcoHandBinary(buf);
      fcoSkin = createFcoHandSkinInstance(parsed);
      lastSig = "";
      cachedItems = [];
      lastWarmJoints = null;
      return fcoSkin;
    },

    /** Invalida manualmente la caché (p. ej. tras cambiar de escena o superficie). */
    invalidate() {
      lastSig = "";
      cachedItems = [];
    },

    /**
     * Construye (o reutiliza desde caché) los `drawItems` WebGL2 de la mano FCO/Netter.
     */
    buildDrawItems({
      worldPose,
      probeType = "linear",
      moves = null,
      handedness = "right",
      handMode = "ghost",
      projectSurfacePoint = null,
      visualStyle = "hyrule",
      isInteracting = false,
      rigScale = 1.0,
      gripId = "pencil",
    } = {}) {
      if (handMode === "off" || !worldPose) {
        return [];
      }

      const rawMoves = moves || {};
      const maneuvers = {
        slideU: Number(rawMoves.slideX) || 0,
        slideV: Number(rawMoves.slideY) || 0,
        rotateDeg: Number(rawMoves.rotate) || 0,
        tiltDeg: Number(rawMoves.tilt) || 0,
        rockDeg: Number(rawMoves.rock) || 0,
        compressPct: Number(rawMoves.compress) || 0,
      };

      const useFco = Boolean(fcoSkin);
      const side = handedness === "left" ? "left" : "right";
      const sig = makePoseSig(
        worldPose,
        probeType,
        maneuvers,
        side,
        handMode,
        visualStyle,
        isInteracting,
        useFco,
        rigScale,
        Boolean(projectSurfacePoint)
      );

      if (sig === lastSig && cachedItems.length > 0) {
        return cachedItems;
      }

      const warmKey = `${probeType}|${side}|${gripId}|${useFco ? 1 : 0}`;
      if (warmKey !== lastWarmKey) {
        lastWarmJoints = null;
        lastWarmKey = warmKey;
      }

      const surfaceField = typeof projectSurfacePoint === "function"
        ? { id: "ecocorazon_surface", projectPoint: projectSurfacePoint }
        : null;

      const contactPacket = {
        pose: worldPose,
        probeType,
        maneuvers,
      };

      const handResult = solveHandCoupledToTransducer(
        contactPacket,
        gripId,
        surfaceField,
        {
          handedness: side,
          probeType,
          useFcoRig: useFco,
          fastInteractive: Boolean(isInteracting && lastWarmJoints && useFco),
          warmStartJoints: lastWarmJoints,
          preferInitialContinuity: Boolean(lastWarmJoints),
        }
      );
      lastWarmJoints = handResult.joints;

      const procDyn = evaluateProceduralDynamics(handResult, contactPacket, procParams);
      const isGhost = handMode !== "solid";
      const theme = visualStyle === "paper" ? "paper" : "atlas";

      const rawItems = buildHandBiomechanicsDrawItems(handResult, {
        visualMode: isGhost ? "hybrid" : "organic",
        layers: isGhost ? GHOST_LAYERS : SOLID_LAYERS,
        showArm: false,
        showUpperArm: false,
        theme,
        colorOverrides: { skin: TERRACOTA_CEL_RGB },
        skinOpacity: isGhost ? 0.44 : 0.96,
        skinOutline: true,
        skinShininess: isGhost ? 20 : 24,
        fcoHandSkin: useFco ? fcoSkin : null,
        useFcoMesh: useFco,
        probePose: worldPose,
        probeType,
        surfaceField,
        procedural: procDyn,
        deferSubLayers: false,
      });

      const tagged = rawItems.map((it) => ({
        ...it,
        tooltipKey: "operator_hand",
        pickId: it.pickId || "operator_hand",
      }));

      lastSig = sig;
      cachedItems = tagged;
      return tagged;
    },
  };
}

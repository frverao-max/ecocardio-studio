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
import { buildHandBiomechanicsDrawItems } from "./mano-mesh-builder.mjs?v=20261221mpro28";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
} from "./fco-hand-skin.mjs?v=20261221mpro28";
import {
  createDefaultProceduralParams,
  evaluateProceduralDynamics,
} from "./motor-procedural.mjs?v=20261221mpro28";
import { deriveCoupledHandColors } from "../../laboratorio-basico/paletas-y-atajos.mjs?v=20261221mpro28";

export const ECO_HAND_SKIN_TONES = Object.freeze({
  terracota: Object.freeze({ id: "terracota", label: "Terracota", hex: "#b57f61", rgb: Object.freeze([0.71, 0.50, 0.38]) }),
  canela: Object.freeze({ id: "canela", label: "Canela", hex: "#a16c4f", rgb: Object.freeze([0.63, 0.42, 0.31]) }),
  oliva: Object.freeze({ id: "oliva", label: "Oliva", hex: "#9d7d5e", rgb: Object.freeze([0.62, 0.49, 0.37]) }),
  bronce: Object.freeze({ id: "bronce", label: "Bronce", hex: "#7a4f38", rgb: Object.freeze([0.48, 0.31, 0.22]) }),
  marfil: Object.freeze({ id: "marfil", label: "Marfil", hex: "#c49a7c", rgb: Object.freeze([0.77, 0.60, 0.49]) }),
});

const TERRACOTA_CEL_RGB = ECO_HAND_SKIN_TONES.terracota.rgb;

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

function makePoseSig(
  worldPose,
  probeType,
  mv,
  handedness,
  handMode,
  visualStyle,
  isInteracting,
  hasFco,
  rigScale,
  hasSurfProj,
  showForearm,
  gripId,
  skinColor,
  skinOpacity
) {
  const o = worldPose.origin;
  const b = worldPose.beamDir;
  const m = worldPose.markDir;
  const n = worldPose.planeNormal;
  const sc = skinColor ? `${q(skinColor[0], 2)},${q(skinColor[1], 2)},${q(skinColor[2], 2)}` : "def";
  return (
    `${hasFco ? 1 : 0}|${handMode}|${handedness}|${probeType}|${gripId}|${showForearm ? 1 : 0}|${visualStyle}|${isInteracting ? 1 : 0}|${hasSurfProj ? 1 : 0}|${q(rigScale, 2)}|${sc}|${q(skinOpacity, 2)}|` +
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
  // EC-02: pool de buffers Float32Array por item id para escalar isotrópicamente sin mutar fcoSkin ni reasignar memoria
  const scaledPosPool = new Map();

  function scaleItemsAroundOrigin(items, origin, effScale) {
    const ox = origin[0];
    const oy = origin[1];
    const oz = origin[2];
    const out = new Array(items.length);
    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      const srcMesh = it.mesh;
      if (!srcMesh || !srcMesh.positions) {
        out[idx] = it;
        continue;
      }
      const src = srcMesh.positions;
      const n = src.length;
      const key = it.id || `__idx_${idx}`;
      let dst = scaledPosPool.get(key);
      if (!dst || dst.length !== n) {
        dst = new Float32Array(n);
        scaledPosPool.set(key, dst);
      }
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (let i = 0; i < n; i += 3) {
        const x = ox + (src[i] - ox) * effScale;
        const y = oy + (src[i + 1] - oy) * effScale;
        const z = oz + (src[i + 2] - oz) * effScale;
        dst[i] = x;
        dst[i + 1] = y;
        dst[i + 2] = z;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const rad = Math.hypot(maxX - cx, maxY - cy, maxZ - cz);
      const nextGpuVer = ((srcMesh._gpuVersion || 0) + 1) | 0;
      const scaledMesh = {
        ...srcMesh,
        positions: dst,
        bounds: {
          min: [minX, minY, minZ],
          max: [maxX, maxY, maxZ],
          center: [cx, cy, cz],
          radius: rad,
        },
        _gpuVersion: nextGpuVer,
        _normalsDirty: false,
        ephemeral: true,
      };
      out[idx] = { ...it, mesh: scaledMesh };
    }
    return out;
  }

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
      visualStyle = "obsidiana",
      isInteracting = false,
      rigScale = 1.0,
      gripId = "pencil",
      showForearm = false,
      skinColor = null,
      skinOpacity = null,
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
      const isGhost = handMode !== "solid";
      const effOpacity = Number.isFinite(skinOpacity)
        ? Math.max(0.15, Math.min(1.0, skinOpacity))
        : (isGhost ? 0.52 : 0.96);
      const effSkinRgb = Array.isArray(skinColor) && skinColor.length >= 3 ? skinColor : TERRACOTA_CEL_RGB;
      const effForearm = Boolean(showForearm);
      const effScale = Math.max(0.45, Math.min(1.8, Number.isFinite(rigScale) ? rigScale : 1.0));
      const needsScale = Math.abs(effScale - 1.0) > 1e-4;
      const sig = makePoseSig(
        worldPose,
        probeType,
        maneuvers,
        side,
        handMode,
        visualStyle,
        isInteracting,
        useFco,
        effScale,
        Boolean(projectSurfacePoint),
        effForearm,
        gripId,
        effSkinRgb,
        effOpacity
      );

      if (sig === lastSig && cachedItems.length > 0) {
        return cachedItems;
      }

      const warmKey = `${probeType}|${side}|${gripId}|${useFco ? 1 : 0}`;
      if (warmKey !== lastWarmKey) {
        lastWarmJoints = null;
        lastWarmKey = warmKey;
      }

      const orig = worldPose.origin;
      const scaledProjectPoint = typeof projectSurfacePoint === "function"
        ? (needsScale
            ? (pt) => {
                const wPt = [
                  orig[0] + (pt[0] - orig[0]) * effScale,
                  orig[1] + (pt[1] - orig[1]) * effScale,
                  orig[2] + (pt[2] - orig[2]) * effScale,
                ];
                const r = projectSurfacePoint(wPt);
                if (!r) return r;
                const inv = 1 / effScale;
                return {
                  ...r,
                  point: [
                    orig[0] + (r.point[0] - orig[0]) * inv,
                    orig[1] + (r.point[1] - orig[1]) * inv,
                    orig[2] + (r.point[2] - orig[2]) * inv,
                  ],
                  signedDistanceCm: r.signedDistanceCm * inv,
                };
              }
            : projectSurfacePoint)
        : null;
      const surfaceField = scaledProjectPoint
        ? { id: "ecocorazon_surface", projectPoint: scaledProjectPoint }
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
      const theme = visualStyle === "paper" ? "paper" : "atlas";

      const rawItems = buildHandBiomechanicsDrawItems(handResult, {
        visualMode: isGhost ? "hybrid" : "organic",
        layers: isGhost ? GHOST_LAYERS : SOLID_LAYERS,
        showArm: effForearm,
        showUpperArm: false,
        theme,
        colorOverrides: deriveCoupledHandColors(
          { skin: effSkinRgb },
          {
            skinWarmth: procDyn.skinWarmth,
            vascularity: procDyn.vascularity01,
            couplingEnabled: true,
            isLight: theme === "paper",
          }
        ),
        skinOpacity: effOpacity,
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

      const taggedRaw = rawItems.map((it) => ({
        ...it,
        tooltipKey: "operator_hand",
        pickId: it.pickId || "operator_hand",
      }));
      const tagged = needsScale ? scaleItemsAroundOrigin(taggedRaw, orig, effScale) : taggedRaw;

      lastSig = sig;
      cachedItems = tagged;
      return tagged;
    },
  };
}

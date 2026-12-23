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

import { solveHandCoupledToTransducer } from "./cinematica-mano.mjs?v=20261223ec22";
import { buildHandBiomechanicsDrawItems } from "./mano-mesh-builder.mjs?v=20261223ec21";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
  buildFcoRealNailMesh,
} from "./fco-hand-skin.mjs?v=20261223ec21";
import { computeBounds, computeVertexNormals } from "../../lib/decode-atlas.mjs?v=20261220k";
import {
  PROCEDURAL_PRESETS,
  createDefaultProceduralParams,
  generateProceduralHandVariant,
  evaluateProceduralDynamics,
} from "./motor-procedural.mjs?v=20261223mpro46";
import { deriveCoupledHandColors } from "../../laboratorio-basico/paletas-y-atajos.mjs?v=20261221mpro28";

export {
  PROCEDURAL_PRESETS,
  createDefaultProceduralParams,
  generateProceduralHandVariant,
};

export const DEFAULT_ECO_HAND_LAYERS = Object.freeze({
  bones: true,
  joints: true,
  ligaments: true,
  tendons: true,
  muscles: true,
  hypodermis: false,
  dermis: false,
  skin: true,
});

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
  skinOpacity,
  layers,
  operatorProfile,
  procP,
  skinShininess,
  skinOutline,
  colorCoupling
) {
  const o = worldPose.origin;
  const b = worldPose.beamDir;
  const m = worldPose.markDir;
  const n = worldPose.planeNormal;
  const sc = skinColor ? `${q(skinColor[0], 2)},${q(skinColor[1], 2)},${q(skinColor[2], 2)}` : "def";
  const ly = layers
    ? `${layers.bones ? 1 : 0}${layers.joints ? 1 : 0}${layers.ligaments ? 1 : 0}${layers.tendons ? 1 : 0}${layers.muscles ? 1 : 0}${layers.hypodermis ? 1 : 0}${layers.dermis ? 1 : 0}${layers.skin ? 1 : 0}${layers.skinTranslucent ? 1 : 0}`
    : "def";
  const pp = procP
    ? `${procP.presetId || procP.id || "e"}:${q(procP.muscleScale, 2)},${q(procP.boneCaliber, 2)},${q(procP.tendonRelief, 2)},${q(procP.forearmScale, 2)},${q(procP.skinPaddingScale, 2)},${q(procP.skinRelief, 0)},${q(procP.hypodermisScale, 2)},${q(procP.dermisScale, 2)},${q(procP.skinWarmth, 0)},${q(procP.vascularity, 0)},${procP.autoAlignSkin !== false ? 1 : 0}${procP.liveContraction !== false ? 1 : 0}${procP.padSquish !== false ? 1 : 0},${procP.seed || 0}`
    : "def";
  return (
    `${hasFco ? 1 : 0}|${handMode}|${handedness}|${probeType}|${gripId}|${operatorProfile}|${showForearm ? 1 : 0}|${visualStyle}|${isInteracting ? 1 : 0}|${hasSurfProj ? 1 : 0}|${q(rigScale, 2)}|${sc}|${q(skinOpacity, 2)}|${q(skinShininess, 0)}|${skinOutline ? 1 : 0}|${colorCoupling ? 1 : 0}|${ly}|${pp}|` +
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
  let fcoParsed = parsedFco || null;
  let fcoSkin = parsedFco ? createFcoHandSkinInstance(parsedFco) : null;
  let lastSig = "";
  let lastNonOriginSig = "";
  let lastOrigin = null;
  let lastHandPose = null;
  let lastFastMetaSig = "";
  let lastFastRotDeg = 0;
  let lastFastCompPct = 0;
  let cachedItems = [];
  let lastWarmKey = "";
  let lastWarmJoints = null;
  let lastTelemetry = null;
  const procParams = createDefaultProceduralParams();
  // EC-02 + EC-25: pool de buffers Float32Array + objetos mesh persistentes (0 allocs y 0 subidas ephemeral de 2.8 MB/frame en GPU!)
  const scaledPosPool = new Map();
  const scaledMeshPool = new Map();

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
      let scaledMesh = scaledMeshPool.get(key);
      if (!scaledMesh) {
        scaledMesh = {
          positions: dst,
          normals: srcMesh.normals,
          indices: srcMesh.indices,
          bounds: {
            min: [minX, minY, minZ],
            max: [maxX, maxY, maxZ],
            center: [cx, cy, cz],
            radius: rad,
          },
          _gpuVersion: 1,
          _normalsDirty: true,
          ephemeral: false,
        };
        scaledMeshPool.set(key, scaledMesh);
      } else {
        scaledMesh.positions = dst;
        scaledMesh.normals = srcMesh.normals;
        scaledMesh.indices = srcMesh.indices;
        scaledMesh.bounds.min[0] = minX; scaledMesh.bounds.min[1] = minY; scaledMesh.bounds.min[2] = minZ;
        scaledMesh.bounds.max[0] = maxX; scaledMesh.bounds.max[1] = maxY; scaledMesh.bounds.max[2] = maxZ;
        scaledMesh.bounds.center[0] = cx; scaledMesh.bounds.center[1] = cy; scaledMesh.bounds.center[2] = cz;
        scaledMesh.bounds.radius = rad;
        scaledMesh._gpuVersion = ((scaledMesh._gpuVersion || 0) + 1) | 0;
        scaledMesh._normalsDirty = Boolean(srcMesh._normalsDirty);
        scaledMesh.ephemeral = false;
      }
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
      fcoParsed = parsed;
      fcoSkin = createFcoHandSkinInstance(parsed);
      lastSig = "";
      lastNonOriginSig = "";
      lastOrigin = null;
      lastHandPose = null;
      lastFastMetaSig = "";
      cachedItems = [];
      lastWarmJoints = null;
      return fcoSkin;
    },

    /**
     * EC-08 + EC-11: Construye la mano derecha anatómica esculpida (`fco-hand.bin`, 29.489 vértices)
     * en supinación relajada con empalme procedural continuo a `rightArmCrossSection(y)` + `armAdiposeMm`
     * (cero escalón, cero vasos/huesos sobresaliendo) y 5 uñas dorsales curvas (`D1–D5`) acopladas al ras.
     */
    buildPatientRightHandMesh({
      armAdiposeMm = 0,
      wristHalfX = 3.08,
      wristHalfZ = 1.96,
      wristCenterZ = 3.12,
      profileScale = null,
    } = {}) {
      if (!fcoParsed) return null;
      const inst = createFcoHandSkinInstance(fcoParsed);
      const adipCm = Math.max(-0.25, Math.min(0.85, (Number(armAdiposeMm) || 0) / 10));
      const effScale = Number.isFinite(profileScale) ? profileScale : Math.max(1.08, Math.min(1.42, 1.24 + adipCm * 0.20));
      const ratio = effScale / 0.98;
      // Compensar el offset intrínseco del puño FCO para centrar X=0.00 y Z=wristCenterZ
      const wf = {
        origin: [-0.22 * ratio, -12.65, wristCenterZ - 0.36 * ratio],
        x: [-1, 0, 0], // lx > 0 (Pulgar en mano derecha) -> -X Lateral/Radial
        y: [0, -1, 0], // ly > 0 (Dedos) -> -Y Distal
        z: [0, 0, 1],  // lz > 0 (Palma) -> +Z Anterior/Volar (det = +1)
      };
      const handResult = {
        mode: "isolated_hand",
        handedness: "right",
        frames: { wrist: wf, forearmDistal: wf },
        fingers: {
          thumb: { angles: { cmcFlex: 4, cmcAbd: 16, mcpFlex: 4, ipFlex: 4 } },
          index: { angles: { mcpFlex: 5, mcpAbd: 3, pipFlex: 8, dipFlex: 4 } },
          middle: { angles: { mcpFlex: 6, mcpAbd: 0, pipFlex: 9, dipFlex: 5 } },
          ring: { angles: { mcpFlex: 7, mcpAbd: -2, pipFlex: 10, dipFlex: 5 } },
          pinky: { angles: { mcpFlex: 8, mcpAbd: -4, pipFlex: 11, dipFlex: 6 } },
        },
      };
      const mesh = inst.updatePose(handResult, {
        handedness: "right",
        profileScale: effScale,
        includeSubLayers: false,
      });
      if (!mesh || !mesh.positions) return null;

      const positions = new Float32Array(mesh.positions);
      const indices = new Uint32Array(mesh.indices);

      // EC-11: Empalme procedural suave del puño proximal (y ∈ [-15.2 .. -12.2]) al contorno elíptico exacto del antebrazo
      const smooth01 = (v, a, b) => {
        if (v <= a) return 0;
        if (v >= b) return 1;
        const t = (v - a) / (b - a);
        return t * t * (3 - 2 * t);
      };
      const targetHX = wristHalfX + adipCm;
      const targetHZ = wristHalfZ + adipCm * 0.85;
      for (let i = 0; i < positions.length; i += 3) {
        const y = positions[i + 1];
        if (y > -15.2) {
          const tBlend = smooth01(y, -15.2, -12.2);
          const x = positions[i];
          const z = positions[i + 2];
          const dz = z - wristCenterZ;
          const ang = Math.atan2(dz, x);
          const tx = Math.cos(ang) * targetHX;
          const tz = wristCenterZ + Math.sin(ang) * targetHZ;
          positions[i] = x + (tx - x) * tBlend;
          positions[i + 2] = z + (tz - z) * tBlend;
        }
      }
      const normals = computeVertexNormals(positions, indices);
      const bounds = computeBounds(positions);

      // EC-13: Uñas dorsales reales 1:1 extraídas directamente de los triángulos esculpidos de fco-hand.bin (D1–D5)
      const nailsMesh = buildFcoRealNailMesh(
        { positions, normals, _nailPatches: fcoParsed.nailPatches, _isRight: true },
        -1,
        0.014
      );

      return {
        positions,
        normals,
        indices,
        bounds,
        nailsMesh,
      };
    },

    /** Invalida manualmente la caché (p. ej. tras cambiar de escena o superficie). */
    invalidate() {
      lastSig = "";
      lastNonOriginSig = "";
      lastOrigin = null;
      lastHandPose = null;
      lastFastMetaSig = "";
      cachedItems = [];
    },

    /** Devuelve la última telemetría biomecánica, WRMSD/RULA y procedural sin recalcular. */
    getLastTelemetry() {
      return lastTelemetry;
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
      layers = null,
      proceduralParams = null,
      operatorProfile = "promedio",
      skinShininess = null,
      skinOutline = true,
      colorCoupling = true,
      operatorAnchorDir = null,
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
      const effProfile = ["promedio", "hombre", "mujer"].includes(operatorProfile) ? operatorProfile : "promedio";
      const effLayers = layers && typeof layers === "object"
        ? {
            bones: Boolean(layers.bones),
            joints: Boolean(layers.joints),
            ligaments: Boolean(layers.ligaments),
            tendons: Boolean(layers.tendons),
            muscles: Boolean(layers.muscles),
            hypodermis: Boolean(layers.hypodermis),
            dermis: Boolean(layers.dermis),
            skin: Boolean(layers.skin),
            skinTranslucent: isGhost && effOpacity < 0.92,
          }
        : (isGhost ? GHOST_LAYERS : SOLID_LAYERS);
      const effProc = proceduralParams && typeof proceduralParams === "object"
        ? { ...procParams, ...proceduralParams }
        : procParams;
      const effShininess = Number.isFinite(skinShininess)
        ? Math.max(8, Math.min(64, skinShininess))
        : (isGhost ? 20 : 24);
      const effOutline = skinOutline !== false;
      const effCoupling = colorCoupling !== false;

      const orig = worldPose.origin;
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
        effOpacity,
        effLayers,
        effProfile,
        effProc,
        effShininess,
        effOutline,
        effCoupling
      );

      if (sig === lastSig && cachedItems.length > 0) {
        return cachedItems;
      }

      // EC-14: Ruta ultrarrápida (<0.25 ms vs ~35 ms IK+skinning) para traslación rígida pura (respiración del tórax!)
      // Si orientación, maniobras, agarre y capas no cambiaron y solo trasladó worldPose.origin (< 2.5 cm), trasladar mallas in-place.
      const nonOriginSig = makePoseSig(
        { origin: [0, 0, 0], beamDir: worldPose.beamDir, markDir: worldPose.markDir, planeNormal: worldPose.planeNormal },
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
        effOpacity,
        effLayers,
        effProfile,
        effProc,
        effShininess,
        effOutline,
        effCoupling
      );
      if (nonOriginSig === lastNonOriginSig && lastOrigin && cachedItems.length > 0) {
        const dx = orig[0] - lastOrigin[0];
        const dy = orig[1] - lastOrigin[1];
        const dz = orig[2] - lastOrigin[2];
        if (Math.hypot(dx, dy, dz) < 2.5) {
          for (let idx = 0; idx < cachedItems.length; idx++) {
            const m = cachedItems[idx]?.mesh;
            if (!m || !m.positions) continue;
            const pos = m.positions;
            for (let k = 0; k < pos.length; k += 3) {
              pos[k] += dx;
              pos[k + 1] += dy;
              pos[k + 2] += dz;
            }
            if (m.bounds && m.bounds.min && m.bounds.max && m.bounds.center) {
              m.bounds.min[0] += dx; m.bounds.min[1] += dy; m.bounds.min[2] += dz;
              m.bounds.max[0] += dx; m.bounds.max[1] += dy; m.bounds.max[2] += dz;
              m.bounds.center[0] += dx; m.bounds.center[1] += dy; m.bounds.center[2] += dz;
            }
            m._gpuVersion = ((m._gpuVersion || 0) + 1) | 0;
          }
          lastOrigin = [orig[0], orig[1], orig[2]];
          lastSig = sig;
          return cachedItems;
        }
      }

      const warmKey = `${probeType}|${side}|${gripId}|${effProfile}|${useFco ? 1 : 0}`;
      if (warmKey !== lastWarmKey) {
        lastWarmJoints = null;
        lastWarmKey = warmKey;
      }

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

      // EC-10 + EC-18 + EC-19: Orientación anatómica ergonómica bilateral + rodamiento digital real:
      // - En 4. Tórax (Mano Izquierda o Derecha): marco ergonómico anclado al eje cefálico (+Y) para que
      //   el PULGAR SIEMPRE mire hacia arriba (+Y) y al rotar (PLAX <-> PSAX) la mano solo acompañe ~22% (±22°)
      //   mientras los dedos ruedan el transductor; al pasar a Apical (A4C) viajan juntos en bloque.
      // - En 2. Superficies / 3. Brazo: espejo sagital (-X, -Y) para Izquierda, con absorción digital suave en W·Rotate.
      let handPose = worldPose;
      let handManeuvers = maneuvers;
      if (Array.isArray(operatorAnchorDir) && operatorAnchorDir.length === 3) {
        const b = worldPose.beamDir;
        const bLen = Math.hypot(b[0], b[1], b[2]) || 1;
        const bx = b[0] / bLen, by = b[1] / bLen, bz = b[2] / bLen;
        const uDot = by;
        let ux = -bx * uDot, uy = 1 - by * uDot, uz = -bz * uDot;
        const uLen = Math.hypot(ux, uy, uz);
        if (uLen > 0.12) { ux /= uLen; uy /= uLen; uz /= uLen; }
        else { ux = 0; uy = 0; uz = 1; }
        let lx = uy * bz - uz * by;
        let ly = uz * bx - ux * bz;
        let lz = ux * by - uy * bx;
        const lLen = Math.hypot(lx, ly, lz) || 1;
        lx /= lLen; ly /= lLen; lz /= lLen;

        // Marco base ergonómico: Izquierda deg=95° (pulgar +Y, muñeca abajo-der +X,-Y), Derecha deg=85° (pulgar +Y, muñeca abajo-izq -X,-Y)
        const baseRad = ((side === "left" ? 95 : 85) * Math.PI) / 180;
        const cb = Math.cos(baseRad), sb = Math.sin(baseRad);
        const bmX = lx * cb + ux * sb;
        const bmY = ly * cb + uy * sb;
        const bmZ = lz * cb + uz * sb;
        const bpX = by * bmZ - bz * bmY;
        const bpY = bz * bmX - bx * bmZ;
        const bpZ = bx * bmY - by * bmX;

        const wm = worldPose.markDir;
        const cosA = wm[0] * bmX + wm[1] * bmY + wm[2] * bmZ;
        const sinA = wm[0] * bpX + wm[1] * bpY + wm[2] * bpZ;
        // EC-22: Curva periódica C^∞ (0.5 * sin(2·δ)) — 0 saltos bruscos al cruzar ±90° o 180° en 360°
        const rawDeltaRad = Math.atan2(sinA, cosA);
        const smoothDelta = 0.5 * Math.sin(2 * rawDeltaRad);
        const followRad = Math.max(-0.32, Math.min(0.32, smoothDelta * 0.36));
        const cf = Math.cos(followRad), sf = Math.sin(followRad);
        const hmX = bmX * cf + bpX * sf;
        const hmY = bmY * cf + bpY * sf;
        const hmZ = bmZ * cf + bpZ * sf;
        const hpX = by * hmZ - bz * hmY;
        const hpY = bz * hmX - bx * hmZ;
        const hpZ = bx * hmY - by * hmX;

        handPose = {
          origin: worldPose.origin,
          beamDir: [bx, by, bz],
          markDir: [hmX, hmY, hmZ],
          planeNormal: [hpX, hpY, hpZ],
        };
        handManeuvers = {
          ...maneuvers,
          rotateDeg: Math.max(-42, Math.min(42, smoothDelta * (180 / Math.PI) * 1.35)),
        };
      } else {
        // 2. Superficies / 3. Brazo: espejo sagital para Mano Izquierda + rodamiento digital suave en W·Rotate
        let basePose = side === "left"
          ? {
              origin: worldPose.origin,
              beamDir: worldPose.beamDir,
              markDir: [-worldPose.markDir[0], -worldPose.markDir[1], -worldPose.markDir[2]],
              planeNormal: [-worldPose.planeNormal[0], -worldPose.planeNormal[1], -worldPose.planeNormal[2]],
            }
          : worldPose;

        // Absorber ~72% del giro W·Rotate con los dedos (la muñeca acompaña hasta ±24° en vez de girar 180° en bloque)
        const rotDegRaw = Number(maneuvers.rotateDeg) || 0;
        if (Math.abs(rotDegRaw) > 0.5) {
          let wrapped = ((rotDegRaw + 90) % 180 + 180) % 180 - 90;
          const keepDeg = Math.max(-24, Math.min(24, wrapped * 0.28));
          const undoRad = ((keepDeg - rotDegRaw) * Math.PI) / 180;
          const b = basePose.beamDir;
          const c = Math.cos(undoRad), sR = Math.sin(undoRad);
          const rotB = (v) => {
            const bd = v[0] * b[0] + v[1] * b[1] + v[2] * b[2];
            return [
              v[0] * c + (b[1] * v[2] - b[2] * v[1]) * sR + b[0] * bd * (1 - c),
              v[1] * c + (b[2] * v[0] - b[0] * v[2]) * sR + b[1] * bd * (1 - c),
              v[2] * c + (b[0] * v[1] - b[1] * v[0]) * sR + b[2] * bd * (1 - c),
            ];
          };
          basePose = {
            origin: basePose.origin,
            beamDir: b,
            markDir: rotB(basePose.markDir),
            planeNormal: rotB(basePose.planeNormal),
          };
          handManeuvers = {
            ...maneuvers,
            rotateDeg: Math.max(-45, Math.min(45, wrapped * 0.55)),
            ...(side === "left" ? { tiltDeg: -maneuvers.tiltDeg, rockDeg: -maneuvers.rockDeg } : {}),
          };
        } else if (side === "left") {
          handManeuvers = {
            ...maneuvers,
            tiltDeg: -maneuvers.tiltDeg,
            rockDeg: -maneuvers.rockDeg,
          };
        }
        handPose = basePose;
      }

      // EC-21: Ruta ultrarrápida SE(3) (< 1 ms vs ~60 ms IK+skinning) durante arrastre / transición de ventana
      // Transforma rígidamente posiciones, normales y bounds de la malla FCO cacheada acompañando al transductor,
      // y al soltar (isInteracting === false) ejecuta un único frame HD completo con IK + contacto milimétrico.
      const fastMetaSig = `${useFco ? 1 : 0}|${handMode}|${side}|${probeType}|${gripId}|${effProfile}|${effForearm ? 1 : 0}|${visualStyle}|${q(effScale, 2)}|${q(effOpacity, 2)}|${effOutline ? 1 : 0}|${effCoupling ? 1 : 0}`;
      if (
        isInteracting &&
        lastHandPose &&
        fastMetaSig === lastFastMetaSig &&
        cachedItems.length > 0 &&
        Math.abs((handManeuvers.rotateDeg || 0) - lastFastRotDeg) < 5.5 &&
        Math.abs((handManeuvers.compressPct || 0) - lastFastCompPct) < 25
      ) {
        const o0 = lastHandPose.origin;
        const m0 = lastHandPose.markDir;
        const n0 = lastHandPose.planeNormal;
        const b0 = lastHandPose.beamDir;
        const o1 = handPose.origin;
        const m1 = handPose.markDir;
        const n1 = handPose.planeNormal;
        const b1 = handPose.beamDir;
        // R = M1 * M0^T (transformación ortonormal exacta de marco previo -> marco actual)
        const r00 = m1[0] * m0[0] + n1[0] * n0[0] + b1[0] * b0[0];
        const r01 = m1[0] * m0[1] + n1[0] * n0[1] + b1[0] * b0[1];
        const r02 = m1[0] * m0[2] + n1[0] * n0[2] + b1[0] * b0[2];
        const r10 = m1[1] * m0[0] + n1[1] * n0[0] + b1[1] * b0[0];
        const r11 = m1[1] * m0[1] + n1[1] * n0[1] + b1[1] * b0[1];
        const r12 = m1[1] * m0[2] + n1[1] * n0[2] + b1[1] * b0[2];
        const r20 = m1[2] * m0[0] + n1[2] * n0[0] + b1[2] * b0[0];
        const r21 = m1[2] * m0[1] + n1[2] * n0[1] + b1[2] * b0[1];
        const r22 = m1[2] * m0[2] + n1[2] * n0[2] + b1[2] * b0[2];
        const tx = o1[0] - (r00 * o0[0] + r01 * o0[1] + r02 * o0[2]);
        const ty = o1[1] - (r10 * o0[0] + r11 * o0[1] + r12 * o0[2]);
        const tz = o1[2] - (r20 * o0[0] + r21 * o0[1] + r22 * o0[2]);

        for (let idx = 0; idx < cachedItems.length; idx++) {
          const m = cachedItems[idx]?.mesh;
          if (!m || !m.positions) continue;
          const pos = m.positions;
          let minX = Infinity, minY = Infinity, minZ = Infinity;
          let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
          for (let k = 0; k < pos.length; k += 3) {
            const x = pos[k], y = pos[k + 1], z = pos[k + 2];
            const nx = r00 * x + r01 * y + r02 * z + tx;
            const ny = r10 * x + r11 * y + r12 * z + ty;
            const nz = r20 * x + r21 * y + r22 * z + tz;
            pos[k] = nx; pos[k + 1] = ny; pos[k + 2] = nz;
            if (nx < minX) minX = nx; if (nx > maxX) maxX = nx;
            if (ny < minY) minY = ny; if (ny > maxY) maxY = ny;
            if (nz < minZ) minZ = nz; if (nz > maxZ) maxZ = nz;
          }
          if (m.normals && m.normals.length === pos.length) {
            const nrm = m.normals;
            for (let k = 0; k < nrm.length; k += 3) {
              const vx = nrm[k], vy = nrm[k + 1], vz = nrm[k + 2];
              nrm[k] = r00 * vx + r01 * vy + r02 * vz;
              nrm[k + 1] = r10 * vx + r11 * vy + r12 * vz;
              nrm[k + 2] = r20 * vx + r21 * vy + r22 * vz;
            }
          }
          if (m.bounds && m.bounds.min && m.bounds.max && m.bounds.center) {
            const cx = (minX + maxX) * 0.5;
            const cy = (minY + maxY) * 0.5;
            const cz = (minZ + maxZ) * 0.5;
            m.bounds.min[0] = minX; m.bounds.min[1] = minY; m.bounds.min[2] = minZ;
            m.bounds.max[0] = maxX; m.bounds.max[1] = maxY; m.bounds.max[2] = maxZ;
            m.bounds.center[0] = cx; m.bounds.center[1] = cy; m.bounds.center[2] = cz;
            m.bounds.radius = Math.hypot(maxX - cx, maxY - cy, maxZ - cz);
          }
          m._normalsDirty = true;
          m._gpuVersion = ((m._gpuVersion || 0) + 1) | 0;
        }
        lastHandPose = {
          origin: [o1[0], o1[1], o1[2]],
          beamDir: [b1[0], b1[1], b1[2]],
          markDir: [m1[0], m1[1], m1[2]],
          planeNormal: [n1[0], n1[1], n1[2]],
        };
        lastOrigin = [orig[0], orig[1], orig[2]];
        lastSig = sig;
        return cachedItems;
      }

      const contactPacket = {
        pose: handPose,
        probeType,
        maneuvers: handManeuvers,
      };

      // EC-16: durante arrastre interactivo pesado (Tórax), omitir proyección Newton de 29.489 vértices y re-aplicarla al soltar
      const dragSurfaceField = isInteracting && useFco ? null : surfaceField;
      const handResult = solveHandCoupledToTransducer(
        contactPacket,
        gripId,
        dragSurfaceField,
        {
          handedness: side,
          probeType,
          operatorProfile: effProfile,
          useFcoRig: useFco,
          fastInteractive: Boolean(isInteracting && lastWarmJoints && useFco),
          warmStartJoints: lastWarmJoints,
          preferInitialContinuity: Boolean(lastWarmJoints),
        }
      );
      lastWarmJoints = handResult.joints;

      // EC-18: Evitar muñeca hiper-angulada/deformada cuando el antebrazo está oculto (puño neutro alineado a la mano)
      if (!effForearm && handResult.frames?.wrist) {
        handResult.frames.forearmDistal = handResult.frames.wrist;
        handResult.frames.elbow = handResult.frames.wrist;
      }

      const procDyn = evaluateProceduralDynamics(handResult, contactPacket, effProc);
      const theme = visualStyle === "paper" ? "paper" : "atlas";

      lastTelemetry = {
        ergonomics: handResult.ergonomics || null,
        procDyn: {
          presetId: procDyn.presetId || effProc.presetId || effProc.id || "estandar",
          label: procDyn.label || "Estándar",
          seed: Number(procDyn.seed ?? effProc.seed ?? 0),
          thenarPct: Math.round((procDyn.activations?.thenar || 0) * 100),
          interosseiPct: Math.round((procDyn.activations?.interossei || 0) * 100),
          dorsumLiftMm: Number((procDyn.skinCoupling?.dorsumLiftMm || 0).toFixed(1)),
        },
        gripPhysics: handResult.gripPhysics || null,
        joints: handResult.joints || null,
        handedness: side,
        gripId,
        operatorProfile: effProfile,
        rigScale: effScale,
      };

      const rawItems = buildHandBiomechanicsDrawItems(handResult, {
        visualMode: isGhost ? "hybrid" : "organic",
        layers: effLayers,
        showArm: effForearm,
        showUpperArm: false,
        theme,
        colorOverrides: deriveCoupledHandColors(
          { skin: effSkinRgb },
          {
            skinWarmth: procDyn.skinWarmth,
            vascularity: procDyn.vascularity01,
            couplingEnabled: effCoupling,
            isLight: theme === "paper",
          }
        ),
        skinOpacity: effOpacity,
        skinOutline: effOutline,
        skinShininess: effShininess,
        fcoHandSkin: useFco ? fcoSkin : null,
        useFcoMesh: useFco,
        // EC-22: Proyectar la piel de los dedos contra la carcasa REAL rotada (worldPose) para abrazar
        // sin solapes ni huecos la geometría exacta del transductor a cualquier ángulo (0°–360°)
        probePose: worldPose,
        probeType,
        surfaceField,
        procedural: procDyn,
        deferSubLayers: Boolean(isInteracting),
        skipNormals: Boolean(isInteracting),
      });

      const taggedRaw = rawItems.map((it) => ({
        ...it,
        tooltipKey: "operator_hand",
        pickId: it.pickId || "operator_hand",
      }));
      const tagged = needsScale ? scaleItemsAroundOrigin(taggedRaw, orig, effScale) : taggedRaw;

      lastSig = sig;
      lastNonOriginSig = nonOriginSig;
      lastOrigin = [orig[0], orig[1], orig[2]];
      lastHandPose = {
        origin: [handPose.origin[0], handPose.origin[1], handPose.origin[2]],
        beamDir: [handPose.beamDir[0], handPose.beamDir[1], handPose.beamDir[2]],
        markDir: [handPose.markDir[0], handPose.markDir[1], handPose.markDir[2]],
        planeNormal: [handPose.planeNormal[0], handPose.planeNormal[1], handPose.planeNormal[2]],
      };
      lastFastMetaSig = fastMetaSig;
      lastFastRotDeg = handManeuvers.rotateDeg || 0;
      lastFastCompPct = handManeuvers.compressPct || 0;
      cachedItems = tagged;
      return tagged;
    },
  };
}

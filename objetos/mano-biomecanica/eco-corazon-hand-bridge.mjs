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

import { solveHandCoupledToTransducer } from "./cinematica-mano.mjs?v=20261222mpro36";
import { buildHandBiomechanicsDrawItems } from "./mano-mesh-builder.mjs?v=20261222ec11";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
  computeFcoInternalSkeleton,
} from "./fco-hand-skin.mjs?v=20261222mpro36";
import { computeBounds, computeVertexNormals } from "../../lib/decode-atlas.mjs?v=20261220k";
import {
  PROCEDURAL_PRESETS,
  createDefaultProceduralParams,
  generateProceduralHandVariant,
  evaluateProceduralDynamics,
} from "./motor-procedural.mjs?v=20261221ec03";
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
  let cachedItems = [];
  let lastWarmKey = "";
  let lastWarmJoints = null;
  let lastTelemetry = null;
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
      fcoParsed = parsed;
      fcoSkin = createFcoHandSkinInstance(parsed);
      lastSig = "";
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

      // EC-11: Uñas dorsales curvas (D1–D5) proyectadas directamente sobre la piel dorsal real de la mano del paciente
      const fcoSkel = computeFcoInternalSkeleton(handResult, { profileScale: effScale });
      const nailPos = [];
      const nailIdx = [];
      if (fcoSkel && Array.isArray(fcoSkel.fingers)) {
        const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
        const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
        const sc3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
        const cr3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
        const n3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
        const nailSpecs = fcoSkel.fingers.map((f) => {
          const dip = f.joints[f.joints.length - 2];
          const tip = f.joints[f.joints.length - 1];
          const dir = sub3(tip, dip);
          const len = Math.hypot(dir[0], dir[1], dir[2]);
          const yAx = len > 1e-4 ? sc3(dir, 1 / len) : wf.y;
          const rBone = f.radii[f.radii.length - 1] || 0.24;
          const mid = add3(dip, sc3(dir, 0.58));
          let dRef;
          if (f.id === "thumb") {
            const rawD = add3(sc3(wf.x, 0.72), sc3(wf.z, -0.69));
            dRef = n3(sub3(rawD, sc3(yAx, rawD[0] * yAx[0] + rawD[1] * yAx[1] + rawD[2] * yAx[2])));
          } else {
            const cD = cr3(yAx, wf.x);
            dRef = Math.hypot(cD[0], cD[1], cD[2]) > 0.12 ? n3(cD) : n3(sc3(wf.z, -1));
          }
          const xAx = n3(cr3(yAx, dRef));
          const zAx = n3(cr3(xAx, yAx));
          return { id: f.id, mid, yAx, xAx, zAx, len, rBone, maxD: -Infinity };
        });
        for (let i = 0; i < positions.length; i += 6) {
          const px = positions[i], py = positions[i + 1], pz = positions[i + 2];
          for (let fi = 0; fi < nailSpecs.length; fi++) {
            const ns = nailSpecs[fi];
            const dx = px - ns.mid[0], dy = py - ns.mid[1], dz = pz - ns.mid[2];
            if (Math.abs(dx) > 1.35 || Math.abs(dy) > 1.35 || Math.abs(dz) > 1.35) continue;
            const along = dx * ns.yAx[0] + dy * ns.yAx[1] + dz * ns.yAx[2];
            if (Math.abs(along) > 0.34) continue;
            const lat = Math.abs(dx * ns.xAx[0] + dy * ns.xAx[1] + dz * ns.xAx[2]);
            if (lat > ns.rBone * 1.15) continue;
            const nDot = normals[i] * ns.zAx[0] + normals[i + 1] * ns.zAx[1] + normals[i + 2] * ns.zAx[2];
            if (nDot <= 0.22) continue;
            const dors = dx * ns.zAx[0] + dy * ns.zAx[1] + dz * ns.zAx[2];
            if (dors > ns.maxD && dors < 1.35) ns.maxD = dors;
          }
        }
        for (const ns of nailSpecs) {
          const dorsOff = Number.isFinite(ns.maxD) ? ns.maxD + 0.008 : ns.rBone * 1.24;
          const center = add3(ns.mid, sc3(ns.zAx, dorsOff));
          const halfW = (ns.id === "thumb" ? 0.50 : ns.id === "pinky" ? 0.29 : ns.id === "middle" ? 0.39 : 0.36) * effScale;
          const halfL = Math.min(0.68, Math.max(0.38, ns.len * 0.33)) * effScale;
          const thick = 0.052 * effScale;
          const cols = 6, rows = 4, stride = cols + 1;
          const topBase = nailPos.length / 3;
          const pushGrid = (zOff) => {
            for (let r = 0; r <= rows; r++) {
              const v = (r / rows) * 2 - 1;
              const taper = v < 0 ? (1 - 0.14 * v * v) : (1 - 0.22 * v * v);
              const longArch = -0.045 * halfL * v * v;
              for (let c = 0; c <= cols; c++) {
                const u = (c / cols) * 2 - 1;
                const lx = u * halfW * taper;
                const ly = v * halfL;
                const lz = zOff + longArch - 0.32 * halfW * u * u;
                nailPos.push(
                  center[0] + ns.xAx[0] * lx + ns.yAx[0] * ly + ns.zAx[0] * lz,
                  center[1] + ns.xAx[1] * lx + ns.yAx[1] * ly + ns.zAx[1] * lz,
                  center[2] + ns.xAx[2] * lx + ns.yAx[2] * ly + ns.zAx[2] * lz
                );
              }
            }
          };
          pushGrid(thick * 0.65);
          const botBase = nailPos.length / 3;
          pushGrid(-thick * 0.35);
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const a = topBase + r * stride + c, b = a + stride;
              nailIdx.push(a, a + 1, b + 1, a, b + 1, b);
              const ba = botBase + r * stride + c, bb = ba + stride;
              nailIdx.push(ba, bb + 1, ba + 1, ba, bb, bb + 1);
            }
          }
        }
      }
      const nPosArr = new Float32Array(nailPos);
      const nIdxArr = new Uint32Array(nailIdx);
      const nailsMesh = nIdxArr.length > 0
        ? {
            positions: nPosArr,
            indices: nIdxArr,
            normals: computeVertexNormals(nPosArr, nIdxArr),
            bounds: computeBounds(nPosArr),
          }
        : null;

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

      const warmKey = `${probeType}|${side}|${gripId}|${effProfile}|${useFco ? 1 : 0}`;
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

      // EC-10: Desde la mirada del operador frente a la pantalla, la Mano Izquierda debe entrar
      // desde abajo-izquierda (-X, -Y) — espejo sagital exacto de la Mano Derecha (+X, -Y) —
      // rotando 180° el marco de agarre alrededor de +beamDir (det = +1, 0 penetraciones).
      const handPose = side === "left"
        ? {
            origin: worldPose.origin,
            beamDir: worldPose.beamDir,
            markDir: [-worldPose.markDir[0], -worldPose.markDir[1], -worldPose.markDir[2]],
            planeNormal: [-worldPose.planeNormal[0], -worldPose.planeNormal[1], -worldPose.planeNormal[2]],
          }
        : worldPose;
      const handManeuvers = side === "left"
        ? {
            ...maneuvers,
            tiltDeg: -maneuvers.tiltDeg,
            rockDeg: -maneuvers.rockDeg,
          }
        : maneuvers;

      const contactPacket = {
        pose: handPose,
        probeType,
        maneuvers: handManeuvers,
      };

      const handResult = solveHandCoupledToTransducer(
        contactPacket,
        gripId,
        surfaceField,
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
        probePose: handPose,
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

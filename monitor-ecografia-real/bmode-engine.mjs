/**
 * Real-Time Clinical HD B-Mode & Color Doppler Ultrasound Engine.
 * Portable ES Module (Zero Eco Corazón dependencies, pure Canvas2D).
 *
 * Authentic Clinical Signal Chain:
 *   1. 3D Mesh Plane Slicing -> 2D Segments & Closed Loops (zero-GC)
 *   2. HD Even-Odd Scanline Tissue Rasterization (360x280) + Specular Interface Splatting
 *   3. Beam-Space (ray, sample) A-Line Propagation:
 *      - Pure black air dropout outside body envelope + crisp anterior dermis/skin coupling line
 *      - Pre-compensated differential attenuation (dB/cm·MHz) -> genuine Posterior Acoustic Enhancement
 *      - Jet-black cortical bone acoustic shadows (Radio/Cúbito/Húmero/Costillas/Esternón)
 *      - Pleural line + A-line reverberations + dirty air curtain behind lung pleura
 *      - Subtle lateral edge refraction shadows on curved vessel walls
 *      - Organic muscle compartments (no artificial wireframe circles), starry-night short-axis
 *        morphing to pennate fibrillar long-axis at Rotate 90°, honeycomb nerves, anisotropic tendons
 *   4. Depth-Dependent Lateral PSF Shaping driven by Focus Zone
 *   5. 3-Band TGC (Near/Mid/Far) + Gain + Logarithmic Compression (Dynamic Range dB)
 *   6. Cached HD Scan Conversion -> Chroma/Tint LUT + Color Doppler BART (Aliasing & Venous Cutoff)
 *   7. High-DPI Clinical HUD, Depth Ruler, Focus Carat, Doppler Bar & Clean Leader-Line Labels
 */

import {
  clamp,
  smoothstep,
  getTransducerProfile,
  computePsfAtDepth,
  classifyStructureMaterial,
  ACOUSTIC_MATERIALS,
  fresnelReflectionAmp,
  differentialAttenuationStep,
  computeAnisotropyFactor,
  evaluateTgc3Band,
  compressRfLog,
  buildRayleighSpeckleField,
  getChromaLut,
  evaluateColorDoppler,
  computeAcousticTelemetry,
} from "./acoustic-physics.mjs?v=20261220i";
import {
  computeTe7BioTelemetry,
  drawTe7BioOverlay,
} from "./mecanicas/01-telemetria-te7-mi-ti/te7-telemetry-engine.mjs?v=20261220i";
import {
  CineLoopBuffer,
  drawClinicalEcgStrip,
} from "./mecanicas/02-ecg-cineloop/ecg-cineloop-module.mjs?v=20261220i";
import {
  evaluateTgc8Spline,
  applyTe7ImageFilters,
  computeITouchBMode,
  createFlatTgc8,
} from "./mecanicas/03-tgc8-itouch-filtros/tgc8-itouch-filters.mjs?v=20261220i";
import { MModeRingEngine } from "./mecanicas/04-modo-m-freexros/mmode-ring-engine.mjs?v=20261220i";
import {
  SpectralDopplerEngine,
  CARDIAC_FLOW_LANDMARKS,
  CLINICAL_DOPPLER_SCENARIOS,
} from "./mecanicas/05-doppler-espectral-pw-cw/spectral-doppler-engine.mjs?v=20261220i";
import { evaluateCardiacCycle } from "../lib/cardiac-cycle.mjs?v=20261220i";

// Reusable scratch arrays for zero-GC mesh slicing
let _scratchDists = new Float32Array(32768);
const _scanXs = new Float32Array(128);

function hash2Fast(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2Fast(xi, yi);
  const b = hash2Fast(xi + 1, yi);
  const c = hash2Fast(xi, yi + 1);
  const d = hash2Fast(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/**
 * Fast, zero-GC 3D plane-triangle intersection returning 2D scan-plane segments.
 */
export function sliceMeshTo2DSegments(mesh, pose, maxDepthCm) {
  const pos = mesh.positions;
  const idx = mesh.indices;
  const vCount = (pos.length / 3) | 0;
  const ox = pose.origin[0], oy = pose.origin[1], oz = pose.origin[2];
  const nx = pose.planeNormal[0], ny = pose.planeNormal[1], nz = pose.planeNormal[2];

  const b = mesh.bounds;
  if (b) {
    const cx = (b.min[0] + b.max[0]) * 0.5;
    const cy = (b.min[1] + b.max[1]) * 0.5;
    const cz = (b.min[2] + b.max[2]) * 0.5;
    const ex = (b.max[0] - b.min[0]) * 0.5;
    const ey = (b.max[1] - b.min[1]) * 0.5;
    const ez = (b.max[2] - b.min[2]) * 0.5;
    const centerDist = (cx - ox) * nx + (cy - oy) * ny + (cz - oz) * nz;
    const radius = ex * Math.abs(nx) + ey * Math.abs(ny) + ez * Math.abs(nz);
    if (Math.abs(centerDist) > radius) return [];
  }

  if (_scratchDists.length < vCount) {
    _scratchDists = new Float32Array(Math.max(vCount, _scratchDists.length * 2));
  }
  const dists = _scratchDists;
  for (let i = 0, k = 0; i < vCount; i++, k += 3) {
    dists[i] = (pos[k] - ox) * nx + (pos[k + 1] - oy) * ny + (pos[k + 2] - oz) * nz;
  }

  const mx = pose.markDir[0], my = pose.markDir[1], mz = pose.markDir[2];
  const bx = pose.beamDir[0], by = pose.beamDir[1], bz = pose.beamDir[2];
  const maxD = maxDepthCm + 1.5;

  const segs = [];
  const iLen = idx.length;
  for (let t = 0; t < iLen; t += 3) {
    const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2];
    const d0 = dists[i0], d1 = dists[i1], d2 = dists[i2];
    if ((d0 > 0 && d1 > 0 && d2 > 0) || (d0 < 0 && d1 < 0 && d2 < 0)) continue;

    let ax = 0, ay = 0, px = 0, py = 0, count = 0;

    if ((d0 >= 0 && d1 < 0) || (d0 < 0 && d1 >= 0)) {
      const f = d0 / (d0 - d1);
      const k0 = i0 * 3, k1 = i1 * 3;
      const rx = pos[k0] + (pos[k1] - pos[k0]) * f - ox;
      const ry = pos[k0 + 1] + (pos[k1 + 1] - pos[k0 + 1]) * f - oy;
      const rz = pos[k0 + 2] + (pos[k1 + 2] - pos[k0 + 2]) * f - oz;
      ax = rx * mx + ry * my + rz * mz;
      ay = rx * bx + ry * by + rz * bz;
      count = 1;
    }
    if ((d1 >= 0 && d2 < 0) || (d1 < 0 && d2 >= 0)) {
      const f = d1 / (d1 - d2);
      const k1 = i1 * 3, k2 = i2 * 3;
      const rx = pos[k1] + (pos[k2] - pos[k1]) * f - ox;
      const ry = pos[k1 + 1] + (pos[k2 + 1] - pos[k1 + 1]) * f - oy;
      const rz = pos[k1 + 2] + (pos[k2 + 2] - pos[k1 + 2]) * f - oz;
      const lx = rx * mx + ry * my + rz * mz;
      const ly = rx * bx + ry * by + rz * bz;
      if (count === 0) { ax = lx; ay = ly; count = 1; }
      else { px = lx; py = ly; count = 2; }
    }
    if (count < 2 && ((d2 >= 0 && d0 < 0) || (d2 < 0 && d0 >= 0))) {
      const f = d2 / (d2 - d0);
      const k2 = i2 * 3, k0 = i0 * 3;
      const rx = pos[k2] + (pos[k0] - pos[k2]) * f - ox;
      const ry = pos[k2 + 1] + (pos[k0 + 1] - pos[k2 + 1]) * f - oy;
      const rz = pos[k2 + 2] + (pos[k0 + 2] - pos[k2 + 2]) * f - oz;
      const lx = rx * mx + ry * my + rz * mz;
      const ly = rx * bx + ry * by + rz * bz;
      if (count === 0) { ax = lx; ay = ly; count = 1; }
      else { px = lx; py = ly; count = 2; }
    }

    if (count === 2) {
      if ((ay < -0.5 && py < -0.5) || (ay > maxD && py > maxD)) continue;
      const dx = px - ax, dy = py - ay;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1e-8) continue;
      const invLen = 1 / Math.sqrt(lenSq);
      segs.push({
        ax, ay,
        bx: px, by: py,
        nx: -dy * invLen,
        ny: dx * invLen,
      });
    }
  }
  return segs;
}

/** Chain unordered 2D segments into closed loops using integer hash keys. */
export function chainSegments(segs) {
  const n = segs.length;
  if (!n) return [];
  const keyOf = (x, y) => ((Math.round(x * 45) + 4096) << 14) | ((Math.round(y * 45) + 4096) & 0x3fff);
  const adj = new Map();
  for (let i = 0; i < n; i++) {
    const s = segs[i];
    const k0 = keyOf(s.ax, s.ay);
    let a0 = adj.get(k0);
    if (!a0) { a0 = []; adj.set(k0, a0); }
    a0.push((i << 1) | 0);
    const k1 = keyOf(s.bx, s.by);
    let a1 = adj.get(k1);
    if (!a1) { a1 = []; adj.set(k1, a1); }
    a1.push((i << 1) | 1);
  }
  const used = new Uint8Array(n);
  const loops = [];
  for (let i = 0; i < n; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const s0 = segs[i];
    const poly = [[s0.ax, s0.ay], [s0.bx, s0.by]];
    let tx = s0.bx, ty = s0.by;
    let guard = 0;
    while (guard++ < n + 2) {
      const list = adj.get(keyOf(tx, ty));
      if (!list) break;
      let found = -1;
      for (let j = 0; j < list.length; j++) {
        const entry = list[j];
        const si = entry >> 1;
        if (!used[si]) { found = entry; break; }
      }
      if (found < 0) break;
      const si = found >> 1;
      const end = found & 1;
      used[si] = 1;
      const s = segs[si];
      tx = end === 0 ? s.bx : s.ax;
      ty = end === 0 ? s.by : s.ay;
      poly.push([tx, ty]);
    }
    if (poly.length >= 3) loops.push(poly);
  }
  return loops;
}

const OPEN_SHEET_IDS = new Set([
  "fascia",
  "pericardium",
  "diaphragm",
  "interosseous_mem",
  "mitral",
  "tricuspid",
  "aortic_valve",
  "pulmonary_valve",
]);

const SKIP_LABEL_IDS = new Set([
  "skin",
  "right_hand",
  "phantom",
  "fascia",
  "interosseous_mem",
  "deep_veins",
]);

const CRITICAL_LABEL_IDS = new Set([
  "brachial_a", "radial_a", "ulnar_a",
  "median_cubital_v", "cephalic_v", "basilic_v", "median_antebrachial_v",
  "median_n", "ulnar_n", "radial_n", "biceps_tendon",
  "humerus", "radius", "ulna",
  "lv", "rv", "septum", "la", "ra", "mitral", "aortic_valve", "tricuspid", "coronary_sinus", "moderator_band",
  "aorta", "desc_aorta", "ivc",
  "portal_vein", "hepatic_vein_left", "gallbladder",
]);

const SECONDARY_LABEL_IDS = new Set([
  "biceps_m", "brachialis_m", "brachioradialis_m",
  "pronator_teres_m", "flexor_sup_m", "flexor_deep_m", "fcu_m", "flexor_tendons", "extensor_comp_m",
  "diaphragm", "pericardium", "liver", "ribs", "sternum", "lungs",
  "hepatic_artery", "bile_duct",
]);

// =============================================================================
// REAL HD B-MODE & COLOR DOPPLER ULTRASOUND ENGINE
// =============================================================================
export class BModeUltrasoundEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.lastSlices = [];
    this.lastTransform = null;

    // 256x256 HD coherent Rayleigh speckle field
    this.speckleField = buildRayleighSpeckleField(256);

    // HD offscreen scan-conversion canvas & pixel buffer (bound to target window's document for Dual-Screen support!)
    this.bufW = 360;
    this.bufH = 264;
    const ownerDoc = canvas.ownerDocument || document;
    this.offCanvas = ownerDoc.createElement("canvas");
    this.offCanvas.width = this.bufW;
    this.offCanvas.height = this.bufH;
    this.offCtx = this.offCanvas.getContext("2d");
    this.offImg = this.offCtx.createImageData(this.bufW, this.bufH);
    this.offImgU32 = new Uint32Array(this.offImg.data.buffer);
    const isLE = new Uint8Array(new Uint32Array([0x01020304]).buffer)[0] === 4;
    this._blackPixelU32 = isLE ? 0xff000000 : 0x000000ff;

    // Instancias aisladas de las mecánicas modulares Mindray TE7
    this.cineBuffer = new CineLoopBuffer(48);
    this.mmodeEngine = new MModeRingEngine(320, 148);
    this.spectralEngine = new SpectralDopplerEngine(340, 144);
    this._filterScratch = new Float32Array(0);
    this._prevLumaBuf = new Float32Array(0);
    this._lastLumaMeta = null;
    // Per-mesh 2D slice cache keyed by (mesh._gpuVersion, poseKey) — skips re-slicing 60k static rib/skin/liver tris every cardiac frame!
    this._sliceCache = new WeakMap();

    // Pre-allocated zero-GC dual acoustic tissue Cartesian lookup grids:
    // - HD (360 x 280) at rest / capture for razor-sharp vessels & nerves
    // - Interactive fast LOD (216 x 168) while dragging on touch/tablet for 3x faster frame response
    const makeGrid = (w, h) => {
      const n = w * h;
      return {
        w,
        h,
        structIdGrid: new Int16Array(n),
        edgeAmpGrid: new Float32Array(n),
        edgeStructGrid: new Int16Array(n),
        edgeGrazeGrid: new Float32Array(n),
      };
    };
    this._grids = {
      hd: makeGrid(360, 280),
      fast: makeGrid(216, 168),
    };
    this._selectGrid(false);

    // Beam-space (ray, sample) RF matrices
    this.numRays = 0;
    this.numSamples = 0;
    this.rfBuf = new Float32Array(0);
    this.lumaBuf = new Float32Array(0);
    this.dopR = new Uint8Array(0);
    this.dopG = new Uint8Array(0);
    this.dopB = new Uint8Array(0);
    this.dopA = new Uint8Array(0);

    // Cached beam ray geometry & scan-conversion map
    this._beamCacheKey = "";
    this.rayLatCm = new Float32Array(0);
    this.rayDepCm = new Float32Array(0);

    this._scanCacheKey = "";
    this.scanPixIdx = new Int32Array(0);
    this.scanRayF = new Float32Array(0);
    this.scanSampF = new Float32Array(0);
    this.scanCount = 0;
  }

  _selectGrid(interactive) {
    const g = interactive ? this._grids.fast : this._grids.hd;
    this.gridW = g.w;
    this.gridH = g.h;
    this.structIdGrid = g.structIdGrid;
    this.edgeAmpGrid = g.edgeAmpGrid;
    this.edgeStructGrid = g.edgeStructGrid;
    this.edgeGrazeGrid = g.edgeGrazeGrid;
  }

  _ensureBeamBuffers(numRays, numSamples) {
    if (this.numRays === numRays && this.numSamples === numSamples) return;
    this.numRays = numRays;
    this.numSamples = numSamples;
    const n = numRays * numSamples;
    this.rfBuf = new Float32Array(n);
    this.lumaBuf = new Float32Array(n);
    this.dopR = new Uint8Array(n);
    this.dopG = new Uint8Array(n);
    this.dopB = new Uint8Array(n);
    this.dopA = new Uint8Array(n);
    this.rayLatCm = new Float32Array(n);
    this.rayDepCm = new Float32Array(n);
    this._beamCacheKey = "";
  }

  _ensureOffscreenSize(targetW, targetH, interactive = false, quality = "hd") {
    const minW = interactive ? 168 : 240;
    const minH = interactive ? 128 : 192;
    const [qMaxW, qMaxH] =
      quality === "ultra" ? [640, 480]
      : quality === "standard" ? [320, 240]
      : [480, 360];
    const maxW = interactive ? Math.min(260, qMaxW) : qMaxW;
    const maxH = interactive ? Math.min(200, qMaxH) : qMaxH;
    const w = clamp(Math.round(targetW), minW, maxW);
    const h = clamp(Math.round(targetH), minH, maxH);
    if (this.bufW === w && this.bufH === h) return;
    this.bufW = w;
    this.bufH = h;
    this.offCanvas.width = w;
    this.offCanvas.height = h;
    this.offImg = this.offCtx.createImageData(w, h);
    this.offImgU32 = new Uint32Array(this.offImg.data.buffer);
    this._scanCacheKey = "";
  }

  _updateGeometryCaches(geom) {
    const {
      sectorType,
      depthCm,
      halfSpanCm,
      halfFootprintCm,
      apertureDeg,
      lateralSign,
      numRays,
      numSamples,
    } = geom;

    const beamKey = `${sectorType}|${depthCm.toFixed(2)}|${halfSpanCm.toFixed(3)}|${halfFootprintCm.toFixed(2)}|${apertureDeg}|${numRays}x${numSamples}`;
    if (beamKey !== this._beamCacheKey) {
      this._beamCacheKey = beamKey;
      const halfAng = ((apertureDeg * 0.5) * Math.PI) / 180;
      const virtualR =
        sectorType === "curvilinear"
          ? halfFootprintCm / Math.max(0.15, Math.sin(halfAng))
          : 0;
      const virtualTopOffset = sectorType === "curvilinear" ? virtualR * Math.cos(halfAng) : 0;

      for (let r = 0; r < numRays; r++) {
        const u = (r + 0.5) / numRays;
        let rx0 = 0, ry0 = 0, dx = 0, dy = 1;
        if (sectorType === "linear") {
          rx0 = -halfSpanCm + u * (halfSpanCm * 2);
          ry0 = 0;
          dx = 0;
          dy = 1;
        } else if (sectorType === "curvilinear") {
          const ang = -halfAng + u * (halfAng * 2);
          dx = Math.sin(ang);
          dy = Math.cos(ang);
          rx0 = virtualR * dx;
          ry0 = virtualR * dy - virtualTopOffset;
        } else {
          const ang = -halfAng + u * (halfAng * 2);
          dx = Math.sin(ang);
          dy = Math.cos(ang);
          rx0 = 0;
          ry0 = 0;
        }
        const base = r * numSamples;
        for (let s = 0; s < numSamples; s++) {
          const dist = ((s + 0.5) / numSamples) * depthCm;
          this.rayLatCm[base + s] = rx0 + dx * dist;
          this.rayDepCm[base + s] = ry0 + dy * dist;
        }
      }
    }

    const scanKey = `${beamKey}|${this.bufW}x${this.bufH}|${lateralSign}|${geom.viewHalfLatCm.toFixed(3)}`;
    if (scanKey !== this._scanCacheKey) {
      this._scanCacheKey = scanKey;
      const W = this.bufW;
      const H = this.bufH;
      const maxN = W * H;
      if (this.scanPixIdx.length < maxN) {
        this.scanPixIdx = new Int32Array(maxN);
        this.scanRayF = new Float32Array(maxN);
        this.scanSampF = new Float32Array(maxN);
      }

      const halfAng = ((apertureDeg * 0.5) * Math.PI) / 180;
      const virtualR =
        sectorType === "curvilinear"
          ? halfFootprintCm / Math.max(0.15, Math.sin(halfAng))
          : 0;
      const virtualTopOffset = sectorType === "curvilinear" ? virtualR * Math.cos(halfAng) : 0;

      let count = 0;
      const viewHalfLat = geom.viewHalfLatCm;
      for (let py = 0; py < H; py++) {
        const depCm = ((py + 0.5) / H) * depthCm;
        for (let px = 0; px < W; px++) {
          const screenLatCm = ((px + 0.5) / W * 2 - 1) * viewHalfLat;
          const latCm = screenLatCm * lateralSign;

          let rayU = -1;
          let sampU = -1;
          if (sectorType === "linear") {
            rayU = (latCm + halfSpanCm) / Math.max(1e-4, halfSpanCm * 2);
            sampU = depCm / depthCm;
          } else if (sectorType === "curvilinear") {
            const dy = depCm + virtualTopOffset;
            const rDist = Math.hypot(latCm, dy);
            const ang = Math.atan2(latCm, dy);
            if (Math.abs(ang) <= halfAng && rDist >= virtualR && rDist <= virtualR + depthCm) {
              rayU = (ang + halfAng) / Math.max(1e-4, halfAng * 2);
              sampU = (rDist - virtualR) / depthCm;
            }
          } else {
            const rDist = Math.hypot(latCm, depCm);
            const ang = Math.atan2(latCm, Math.max(1e-4, depCm));
            if (Math.abs(ang) <= halfAng && rDist >= 0.12 && rDist <= depthCm) {
              rayU = (ang + halfAng) / Math.max(1e-4, halfAng * 2);
              sampU = rDist / depthCm;
            }
          }

          if (rayU >= 0 && rayU <= 1 && sampU >= 0 && sampU <= 1) {
            this.scanPixIdx[count] = py * W + px;
            this.scanRayF[count] = clamp(rayU * (numRays - 1), 0, numRays - 1.001);
            this.scanSampF[count] = clamp(sampU * (numSamples - 1), 0, numSamples - 1.001);
            count++;
          }
        }
      }
      this.scanCount = count;
    }
  }

  /**
   * HD Even-odd scanline rasterizer for all loops of a sliced structure into structIdGrid.
   */
  _rasterizeStructureLoops(loops, structIndex, minLat, invSpanLat, invDepth) {
    const gw = this.gridW;
    const gh = this.gridH;
    const grid = this.structIdGrid;

    let yMin = gh;
    let yMax = -1;
    for (let l = 0; l < loops.length; l++) {
      const poly = loops[l];
      for (let k = 0; k < poly.length; k++) {
        const gy = Math.floor(poly[k][1] * invDepth * gh);
        if (gy < yMin) yMin = gy;
        if (gy > yMax) yMax = gy;
      }
    }
    yMin = Math.max(0, yMin);
    yMax = Math.min(gh - 1, yMax);
    if (yMin > yMax) return;

    for (let gy = yMin; gy <= yMax; gy++) {
      const dep = ((gy + 0.5) / gh) / invDepth;
      let hitCount = 0;

      for (let l = 0; l < loops.length; l++) {
        const poly = loops[l];
        const len = poly.length;
        if (len < 3) continue;
        let prev = poly[len - 1];
        for (let k = 0; k < len; k++) {
          const cur = poly[k];
          const y0 = prev[1];
          const y1 = cur[1];
          if ((y0 <= dep && y1 > dep) || (y1 <= dep && y0 > dep)) {
            const t = (dep - y0) / (y1 - y0);
            const xHit = prev[0] + (cur[0] - prev[0]) * t;
            if (hitCount < _scanXs.length) {
              _scanXs[hitCount++] = xHit;
            }
          }
          prev = cur;
        }
      }

      if (hitCount < 2) continue;
      for (let i = 1; i < hitCount; i++) {
        const key = _scanXs[i];
        let j = i - 1;
        while (j >= 0 && _scanXs[j] > key) {
          _scanXs[j + 1] = _scanXs[j];
          j--;
        }
        _scanXs[j + 1] = key;
      }

      const rowOff = gy * gw;
      for (let i = 0; i + 1 < hitCount; i += 2) {
        const x0 = Math.max(0, Math.floor((_scanXs[i] - minLat) * invSpanLat * gw));
        const x1 = Math.min(gw - 1, Math.ceil((_scanXs[i + 1] - minLat) * invSpanLat * gw));
        for (let gx = x0; gx <= x1; gx++) {
          grid[rowOff + gx] = structIndex;
        }
      }
    }
  }

  /**
   * Splat physically directional specular interfaces:
   *  - Muscles: ONLY subtle horizontal epimysial planes (cosInc > 0.58) -> ZERO cartoon wireframe circles!
   *  - Vessels: Crisp bright anterior/posterior intima-media walls + grazing lateral edge refraction shadow!
   *  - Bones/Air: Blazing smooth cortical arc / pleural line!
   */
  _splatSegments(segs, structIndex, mat, structure, minLat, invSpanLat, invDepth, sectorType, tiltDeg, rockDeg) {
    const gw = this.gridW;
    const gh = this.gridH;
    const ampGrid = this.edgeAmpGrid;
    const idGrid = this.edgeStructGrid;
    const grazeGrid = this.edgeGrazeGrid;

    const aniso = computeAnisotropyFactor(mat, tiltDeg, rockDeg);
    const isBoneOrAir = mat.isBone || mat.isAir;
    const isMuscle = Boolean(structure.isMuscle);
    const isSkin = structure.id === "skin" || structure.id === "phantom" || structure.id === "right_hand";
    const isVesselWall = Boolean(structure.hollowLumen) || mat.id === "cardiac_wall";
    const isFasciaSheet = OPEN_SHEET_IDS.has(structure.id);

    const baseWall = (structure.wallEchogenicity ?? mat.wallSpecular ?? 0.68) * aniso;

    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      const gx0 = (seg.ax - minLat) * invSpanLat * gw;
      const gy0 = seg.ay * invDepth * gh;
      const gx1 = (seg.bx - minLat) * invSpanLat * gw;
      const gy1 = seg.by * invDepth * gh;

      let rdx = 0, rdy = 1;
      if (sectorType !== "linear") {
        const midLat = (seg.ax + seg.bx) * 0.5;
        const midDep = Math.max(0.25, (seg.ay + seg.by) * 0.5);
        const invL = 1 / Math.hypot(midLat, midDep);
        rdx = midLat * invL;
        rdy = midDep * invL;
      }
      const cosInc = Math.min(1, Math.abs(seg.nx * rdx + seg.ny * rdy));

      let amp = 0;
      if (isBoneOrAir) {
        amp = 1.25 * (0.65 + 0.35 * cosInc);
      } else if (isSkin) {
        // Only the anterior epidermis/dermis facing the transducer shines brightly (not lateral air sides)
        amp = cosInc > 0.55 ? 0.68 * Math.pow((cosInc - 0.55) / 0.45, 1.2) : 0;
      } else if (isMuscle) {
        // Real MSK ultrasound: ONLY perpendicular horizontal epimysium reflects; vertical edges fade organically!
        amp = cosInc > 0.62 ? 0.34 * Math.pow((cosInc - 0.62) / 0.38, 1.55) * aniso : 0;
      } else if (isFasciaSheet) {
        amp = baseWall * (0.28 + 0.72 * Math.pow(cosInc, 1.5)) * 0.78;
      } else if (isVesselWall) {
        // Authentic arterial/venous wall: crisp bright anterior & posterior walls, drops out laterally!
        // Superficial veins (cephalic, basilic, median cubital) sit inside the thin echogenic
        // superficial fascia ("Egyptian eye" / compartimento fascial superficial · PMC9406830).
        const isSuperficialVein = structure.group === "superficial_veins";
        const isCardiacWall = mat.id === "cardiac_wall";
        const wallStrength = structure.pulsatileArtery
          ? 0.94
          : isCardiacWall
          ? 0.42
          : isSuperficialVein
          ? 0.72
          : 0.62;
        amp = cosInc > 0.34 ? wallStrength * Math.pow((cosInc - 0.30) / 0.70, 1.32) : 0.03;
      } else if (structure.isNerve) {
        // Bright continuous hyperechoic epineural rim
        amp = 0.52 * (0.45 + 0.55 * Math.pow(cosInc, 1.2)) * aniso;
      } else if (structure.isTendon) {
        amp = 0.62 * (0.42 + 0.58 * Math.pow(cosInc, 1.3)) * aniso;
      } else {
        amp = baseWall * (0.14 + 0.86 * Math.pow(cosInc, 1.8)) * 0.62;
      }

      const graze = isVesselWall && cosInc < 0.34 ? (0.34 - cosInc) / 0.34 : 0;
      if (amp <= 0.01 && graze <= 0.01 && !isBoneOrAir) continue;

      const isSuperficialVein = structure.group === "superficial_veins";
      const steps = Math.max(1, Math.ceil(Math.hypot(gx1 - gx0, gy1 - gy0) * 1.45));
      for (let st = 0; st <= steps; st++) {
        const f = st / steps;
        const gx = Math.round(gx0 + (gx1 - gx0) * f);
        const gy = Math.round(gy0 + (gy1 - gy0) * f);
        if (gx < 0 || gx >= gw || gy < 0 || gy >= gh) continue;
        const idx = gy * gw + gx;
        if (amp > ampGrid[idx] || isBoneOrAir) {
          ampGrid[idx] = Math.max(ampGrid[idx], amp);
          idGrid[idx] = structIndex;
        }
        if (graze > grazeGrid[idx]) {
          grazeGrid[idx] = graze;
        }
        // Subtle 2-px axial thickness for cortical bone, pleural line, and anterior arterial intima-media double wall
        if ((isBoneOrAir || (structure.pulsatileArtery && cosInc > 0.76)) && gy + 1 < gh) {
          const idx2 = (gy + 1) * gw + gx;
          const amp2 = amp * (isBoneOrAir ? 0.90 : 0.44);
          if (amp2 > ampGrid[idx2]) {
            ampGrid[idx2] = amp2;
            idGrid[idx2] = structIndex;
          }
        }
        // Subtle "Egyptian eye" perivenous superficial fascia wings extending 2-3 px laterally off vein equator
        if (isSuperficialVein && graze > 0.42) {
          const wingDir = seg.nx >= 0 ? 1 : -1;
          for (let w = 1; w <= 3; w++) {
            const wgx = gx + wingDir * w;
            if (wgx < 0 || wgx >= gw) break;
            const wIdx = gy * gw + wgx;
            const wAmp = 0.32 * (1 - w * 0.24) * graze;
            if (wAmp > ampGrid[wIdx]) {
              ampGrid[wIdx] = wAmp;
              idGrid[wIdx] = structIndex;
            }
          }
        }
      }
    }
  }

  /**
   * Evaluate authentic high-resolution anatomical tissue echotexture calibrated to real clinical dB levels.
   */
  _evalTissueEchotexture(mat, structItem, latCm, depCm, rayleigh, longAxisBlend, anisoFactor) {
    const tex = mat.texture;
    if (tex === "lumen") {
      // Pure velvety black anechoic blood lumen (tiny noise floor only shows if Gain > 135%)
      return 0.0022 * rayleigh;
    }

    if (tex === "fat") {
      // Subcutaneous fat: dark hypoechoic oval lobules interlaced with delicate bright curved fibrous septa!
      const lobule = valueNoise2D(latCm * 3.1 + 4.1, depCm * 6.0 + 1.7);
      const septumPhase = Math.sin(depCm * 16.5 + Math.sin(latCm * 2.2) * 1.8 + lobule * 1.5);
      const septum = septumPhase > 0.87 ? Math.pow((septumPhase - 0.87) / 0.13, 1.3) * 0.28 : 0;
      return (0.038 + 0.044 * lobule + septum) * rayleigh;
    }

    if (tex === "muscle") {
      // Authentic MSK skeletal muscle:
      // Short-axis: dark hypoechoic myofibers + crisp tiny scattered bright perimysial flecks ("cielo estrellado")!
      // Long-axis (Rotate ~90°): smooth pennate oblique fibrillar perimysial striations!
      const fine = valueNoise2D(latCm * 7.5 + 13.2, depCm * 9.0 - 5.1);
      const bundle = valueNoise2D(latCm * 3.4 - 2.1, depCm * 4.0 + 7.3);
      // Crisp small starry-night perimysial fibroadipose flecks & short curved arcs
      const fleckCell = hash2Fast(Math.floor(latCm * 24 + 400), Math.floor(depCm * 28 + 400));
      const starryFleck = fleckCell > 0.925 ? Math.pow((fleckCell - 0.925) / 0.075, 1.1) * 0.34 : 0;
      const microSeptum = Math.sin(depCm * 26.0 + latCm * 8.5 + bundle * 4.5);
      const sepEcho = microSeptum > 0.93 ? ((microSeptum - 0.93) / 0.07) * 0.16 : 0;
      const shortAxisVal = 0.052 + 0.042 * fine + starryFleck + sepEcho;

      // Long-axis pennate fibrillar bands
      const fiberWave = Math.sin(depCm * 21.0 + latCm * 4.8 + bundle * 1.6);
      const fibril = fiberWave > 0.58 ? Math.pow((fiberWave - 0.58) / 0.42, 1.25) * 0.28 : 0;
      const longAxisVal = 0.058 + 0.036 * fine + fibril;

      const blended = shortAxisVal * (1 - longAxisBlend) + longAxisVal * longAxisBlend;
      return blended * rayleigh * anisoFactor;
    }

    if (tex === "tendon") {
      // Dense hyperechoic fibrillar tendon — dramatic Tilt anisotropy!
      const stria = 0.5 + 0.5 * Math.sin(depCm * 30.0 + latCm * 4.5);
      return (0.28 + 0.24 * stria) * (0.65 + 0.35 * rayleigh) * anisoFactor;
    }

    if (tex === "nerve") {
      // Crisp HD "honeycomb / panal de abeja": bright epineurium/perineurium mesh + dark rounded fascicles
      const cLat = structItem.centroid[0];
      const cDep = structItem.centroid[1];
      const rx = (latCm - cLat) * 9.5;
      const ry = (depCm - cDep) * 12.0;
      const gx = rx + 0.5 * Math.floor(ry);
      const fx = gx - Math.floor(gx) - 0.5;
      const fy = ry - Math.floor(ry) - 0.5;
      const dFasc = Math.hypot(fx, fy);
      const isFascicle = dFasc < 0.29;
      const base = isFascicle ? 0.024 : 0.34 + 0.18 * (1 - smoothstep(0.29, 0.48, dFasc));
      return base * (0.72 + 0.28 * rayleigh) * anisoFactor;
    }

    if (tex === "fibrous") {
      return 0.48 * (0.72 + 0.28 * rayleigh) * anisoFactor;
    }

    if (tex === "parenchyma") {
      const baseEcho = structItem.structure.echogenicity ?? mat.backscatter;
      return (0.08 + baseEcho * 0.24) * rayleigh;
    }

    if (tex === "myocardium") {
      const baseEcho = structItem.structure.echogenicity ?? mat.backscatter;
      const grain = 0.78 + 0.22 * valueNoise2D(latCm * 5.2, depCm * 5.8);
      // Calibrated mid-gray clinical myocardium so black anechoic chambers & bright valves stand out crisply
      return (0.024 + baseEcho * 0.102) * grain * rayleigh * anisoFactor;
    }

    return (0.06 + (structItem.structure.echogenicity ?? mat.backscatter) * 0.20) * rayleigh;
  }

  /**
   * Main real-time render pass.
   */
  render({
    structures,
    pose,
    probeSpec,
    depthCm,
    gain = 1.0,
    markerSide = "left",
    showLabels = true,
    labelMode = null, // "margin" | "hover" | "off" (falls back to showLabels)
    pinnedIds = null,
    isFrozen = false,
    compression01 = 0,
    hoveredId = null,
    tgcNear = 1.0,
    tgcMid = 1.0,
    tgcFar = 1.0,
    dynamicRangeDb = 55,
    focusCm = null,
    chroma = "gray",
    colorDoppler = false,
    cyclePhase = 0.2,
    pulse01 = 0.25,
    tiltDeg = 0,
    rockDeg = 0,
    rotateDeg = 0,
    interactive = false,
    quality = "hd",
    tourniquet = false,
    showCenterLine = true,
    // Flags modulares activables/desactivables desde Personalizar
    mechTelemetry = true,
    mechEcgCine = true,
    mechTgc8Filters = true,
    mechMMode = true,
    // Parámetros de las 4 mecánicas Mindray TE7
    te7Preset = "vascular",
    acousticPowerPct = 90,
    tgcMode = "8band",
    tgc8Bands = null,
    harmonicPSH = false,
    iBeamLevel = 0,
    iClearLevel = 2,
    persistenceLevel = 1,
    mModeActive = false,
    mModeFreeXros = false,
    mModeAngleDeg = 0,
    mModeCursorX = 0.5,
    mModeSweepMmS = 50,
    mModeSplit = "1:1",
    heartRateBpm = 72,
    // Mecánica 05: Doppler Espectral PW / HPRF / CW en tiempo real con Gate móvil 2D/3D
    pwActive = false,
    pwMode = "PW",
    pwGateAngleDeg = 1.5,
    pwGateDepthCm = 16.5,
    pwGateLatNorm = 0.0,
    pwSvGateMm = 4.0,
    pwScaleCms = 140,
    pwBaselineShift = 0.25,
    pwSweepMmS = 100,
    pwWallFilterHz = 120,
    pwGain = 1.0,
    pwInvert = false,
    pwAutoTrace = true,
    pwSplit = "1:1",
    pwScenario = "normal",
    pwDragging = false,
    pwHovered = false,
    lvotDiamCm = 2.04,
    thoraxContact = null,
  }) {
    const canvas = this.canvas;
    const ownerWin = canvas.ownerDocument?.defaultView || window;
    const isOffscreen = !canvas.clientWidth && Boolean(canvas._virtualWidth);
    const dpr = isOffscreen ? (canvas._virtualDpr || 1) : Math.min(ownerWin.devicePixelRatio || 1, 2);
    const cssW = Math.max(240, canvas.clientWidth || canvas._virtualWidth || 380);
    const cssH = Math.max(180, canvas.clientHeight || canvas._virtualHeight || 280);
    if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Pure diagnostic black CRT background
    ctx.fillStyle = "#030508";
    ctx.fillRect(0, 0, cssW, cssH);

    const profile = getTransducerProfile(probeSpec);
    const sectorType = probeSpec.sectorType || "linear";
    const effFocusCm = clamp(
      focusCm == null ? depthCm * profile.defaultFocusRatio : focusCm,
      0.5,
      Math.max(0.8, depthCm - 0.4)
    );

    const showSpectralNow = Boolean(pwActive);
    const showMModeNow = Boolean(!showSpectralNow && mechMMode && mModeActive);
    const padTop = mechTelemetry ? 37 : 26;
    const ecgReserveH = mechEcgCine ? 30 : 18;
    const availTotalH = Math.max(120, cssH - padTop - ecgReserveH);
    let mPanelH = 0;
    let specPanelH = 0;
    if (showSpectralNow) {
      const sRatio = pwSplit === "1:2" ? 0.54 : pwSplit === "2:1" ? 0.36 : 0.46;
      specPanelH = Math.max(76, Math.round(availTotalH * sRatio));
    } else if (showMModeNow) {
      const mRatio = mModeSplit === "1:2" ? 0.56 : mModeSplit === "2:1" ? 0.34 : 0.46;
      mPanelH = Math.max(66, Math.round(availTotalH * mRatio));
    }
    const padBot = ecgReserveH + mPanelH + specPanelH;
    const padLeft = colorDoppler ? 24 : 8;
    const padRight = 32; // Generous clearance for depth ruler, focus carat & right HUD badge!
    const drawW = Math.max(150, cssW - padLeft - padRight);
    const drawH = Math.max(84, cssH - padTop - padBot);

    const halfFootprint = probeSpec.footprintWidthCm * 0.5;
    let halfSpanCm;
    let viewHalfLatCm;
    let scaleX;
    let scaleY;

    if (sectorType === "linear") {
      scaleY = drawH / depthCm;
      const isoHalfCm = (drawW / scaleY) * 0.5;
      halfSpanCm = clamp(isoHalfCm, halfFootprint, 4.75);
      viewHalfLatCm = halfSpanCm;
      scaleX = drawW / (halfSpanCm * 2);
      if (scaleX > scaleY * 1.12) {
        scaleX = scaleY * 1.12;
      }
    } else if (sectorType === "curvilinear") {
      const halfAng = ((probeSpec.apertureDeg * 0.5) * Math.PI) / 180;
      const virtualR = halfFootprint / Math.max(0.15, Math.sin(halfAng));
      halfSpanCm = (virtualR + depthCm) * Math.sin(halfAng);
      const scale = Math.min(drawH / depthCm, drawW / Math.max(1.5, halfSpanCm * 2));
      scaleX = scale;
      scaleY = scale;
      viewHalfLatCm = (drawW / scale) * 0.5;
    } else {
      const halfAng = ((probeSpec.apertureDeg * 0.5) * Math.PI) / 180;
      halfSpanCm = Math.sin(halfAng) * depthCm;
      const scale = Math.min(drawH / depthCm, drawW / Math.max(1.5, halfSpanCm * 2));
      scaleX = scale;
      scaleY = scale;
      viewHalfLatCm = (drawW / scale) * 0.5;
    }

    const fieldW = sectorType === "linear" ? Math.min(drawW, halfSpanCm * 2 * scaleX) : drawW;
    const fieldH = depthCm * scaleY;
    const fieldX0 = padLeft + (drawW - fieldW) * 0.5;
    const cx = fieldX0 + fieldW * 0.5;
    const topY = padTop + Math.max(0, (drawH - fieldH) * 0.5);

    const lateralSign = markerSide === "right" ? 1 : -1;
    const toPx = (latCm, depCm) => [cx + latCm * lateralSign * scaleX, topY + depCm * scaleY];

    this.lastTransform = {
      cx,
      topY,
      scale: scaleX,
      scaleX,
      scaleY,
      lateralSign,
      depthCm,
      cssW,
      cssH,
      fieldX0,
      fieldW,
      fieldH,
      padRight,
      sectorType,
      apertureDeg: probeSpec.apertureDeg || 84,
      halfSpanCm,
      halfFootprint,
    };

    // 1. SLICE ALL VISIBLE 3D MESHES AGAINST PROBE PLANE (with per-mesh cache for static ribs/skin/liver/vessels!)
    const poseSliceKey =
      `${pose.origin[0].toFixed(3)},${pose.origin[1].toFixed(3)},${pose.origin[2].toFixed(3)}|` +
      `${pose.planeNormal[0].toFixed(3)},${pose.planeNormal[1].toFixed(3)},${pose.planeNormal[2].toFixed(3)}|` +
      `${pose.markDir[0].toFixed(3)},${pose.markDir[1].toFixed(3)}|${depthCm.toFixed(1)}`;
    const sliced = [];
    let hasClosedBodyEnvelope = false;
    for (const s of structures) {
      if (!s.visible || !s.mesh) continue;
      const mesh = s.mesh;
      const gpuVer = mesh._gpuVersion ?? -1;
      const isOpenSheet = OPEN_SHEET_IDS.has(s.id);
      let cached = this._sliceCache.get(mesh);
      if (
        !cached ||
        cached.gpuVer !== gpuVer ||
        cached.poseKey !== poseSliceKey ||
        cached.isOpenSheet !== isOpenSheet
      ) {
        const segs = sliceMeshTo2DSegments(mesh, pose, depthCm);
        if (!segs.length) {
          this._sliceCache.set(mesh, { gpuVer, poseKey: poseSliceKey, isOpenSheet, empty: true });
          continue;
        }
        const loops = isOpenSheet ? [] : chainSegments(segs);
        let sx = 0, sy = 0, n = 0;
        let minLat = Infinity, maxLat = -Infinity, minDep = Infinity, maxDep = -Infinity;
        for (let i = 0; i < segs.length; i++) {
          const seg = segs[i];
          sx += seg.ax + seg.bx;
          sy += seg.ay + seg.by;
          n += 2;
          if (seg.ax < minLat) minLat = seg.ax;
          if (seg.bx < minLat) minLat = seg.bx;
          if (seg.ax > maxLat) maxLat = seg.ax;
          if (seg.bx > maxLat) maxLat = seg.bx;
          if (seg.ay < minDep) minDep = seg.ay;
          if (seg.by < minDep) minDep = seg.by;
          if (seg.ay > maxDep) maxDep = seg.ay;
          if (seg.by > maxDep) maxDep = seg.by;
        }
        cached = {
          gpuVer,
          poseKey: poseSliceKey,
          isOpenSheet,
          empty: false,
          segs,
          loops,
          centroid: [sx / Math.max(1, n), sy / Math.max(1, n)],
          bounds2D: { minLat, maxLat, minDep, maxDep },
          radLat: Math.max(0.14, (maxLat - minLat) * 0.5),
          radDep: Math.max(0.14, (maxDep - minDep) * 0.5),
        };
        this._sliceCache.set(mesh, cached);
      }
      if (cached.empty) continue;
      if ((s.id === "skin" || s.id === "phantom") && cached.loops.length > 0 && sectorType === "linear") {
        hasClosedBodyEnvelope = true;
      }
      const mat = classifyStructureMaterial(s);
      sliced.push({
        structure: s,
        material: mat,
        segs: cached.segs,
        loops: cached.loops,
        centroid: cached.centroid,
        bounds2D: cached.bounds2D,
        radLat: cached.radLat,
        radDep: cached.radDep,
      });
    }

    // Anatomical priority order
    const orderRank = (item) => {
      const s = item.structure;
      const m = item.material;
      if (m.isAir || m.isBone) return 9;
      if (OPEN_SHEET_IDS.has(s.id)) return 8;
      if (s.hollowLumen) return 7;
      if (s.isNerve) return 6;
      if (s.isTendon) return 5;
      if (m.id === "myocardium" || m.id === "cardiac_wall") return 4;
      if (m.id === "liver" || m.id === "cartilage") return 3;
      if (s.isMuscle) return 2;
      if (s.layer === "surface") return 1;
      return 3;
    };
    sliced.sort((a, b) => orderRank(a) - orderRank(b));
    this.lastSlices = sliced;

    // 2. ADAPTIVE HD / SPLIT-SCREEN / INTERACTIVE RASTERIZATION INTO ACOUSTIC MATERIAL & INTERFACE GRIDS
    const isSplitLive = !isFrozen && (showSpectralNow || showMModeNow);
    this._selectGrid(interactive || isSplitLive);
    const minGridLat = -Math.max(halfSpanCm, viewHalfLatCm) - 0.25;
    const spanGridLat = Math.max(1.0, Math.abs(minGridLat) * 2);
    const invSpanLat = 1 / spanGridLat;
    const invDepth = 1 / Math.max(0.5, depthCm);

    this.structIdGrid.fill(-1);
    this.edgeAmpGrid.fill(0);
    this.edgeStructGrid.fill(-1);
    this.edgeGrazeGrid.fill(0);

    for (let i = 0; i < sliced.length; i++) {
      const item = sliced[i];
      if (item.loops.length > 0) {
        this._rasterizeStructureLoops(item.loops, i, minGridLat, invSpanLat, invDepth);
      }
      this._splatSegments(
        item.segs,
        i,
        item.material,
        item.structure,
        minGridLat,
        invSpanLat,
        invDepth,
        sectorType,
        tiltDeg,
        rockDeg
      );
    }

    // 3. ADAPTIVE HD BEAM BUFFERS & CACHED SCAN CONVERSION
    const rayScale = interactive ? 0.56 : isSplitLive ? 0.78 : 1.0;
    const sampScale = interactive ? 0.58 : isSplitLive ? 0.78 : 1.0;
    const numRays = Math.max(128, Math.round(profile.numRays * rayScale));
    const numSamples = Math.max(132, Math.round(profile.numSamples * sampScale));
    this._ensureBeamBuffers(numRays, numSamples);
    const offScale = interactive ? 0.65 : isSplitLive ? 0.85 : 1.0;
    const capW = quality === "ultra" ? 640 : quality === "standard" ? 320 : 480;
    const capH = quality === "ultra" ? 480 : quality === "standard" ? 240 : 360;
    this._ensureOffscreenSize(Math.min(capW, fieldW) * offScale, Math.min(capH, fieldH) * offScale, interactive, quality);

    this._updateGeometryCaches({
      sectorType,
      depthCm,
      halfSpanCm,
      halfFootprintCm: halfFootprint,
      apertureDeg: probeSpec.apertureDeg || 0,
      lateralSign,
      viewHalfLatCm: sectorType === "linear" ? halfSpanCm : viewHalfLatCm,
      numRays,
      numSamples,
    });

    // 4. TRUE TOP-TO-BOTTOM A-LINE ACOUSTIC PROPAGATION (CALIBRATED dB PHYSICS!)
    const gw = this.gridW;
    const gh = this.gridH;
    const sIdGrid = this.structIdGrid;
    const eAmpGrid = this.edgeAmpGrid;
    const eIdGrid = this.edgeStructGrid;
    const eGrazeGrid = this.edgeGrazeGrid;

    const rfBuf = this.rfBuf;
    const dopR = this.dopR;
    const dopG = this.dopG;
    const dopB = this.dopB;
    const dopA = this.dopA;
    if (colorDoppler) dopA.fill(0);

    const spMask = this.speckleField.mask; // 255
    const spData = this.speckleField.data;
    const spLatScale = profile.speckleScaleLat * 22.0;
    const spAxScale = profile.speckleScaleAx * 24.0;

    const rotRad = (rotateDeg * Math.PI) / 180;
    const longAxisBlend = Math.abs(Math.sin(rotRad));
    const deltaDepCm = depthCm / numSamples;

    const nStruct = sliced.length;
    const structAniso = new Float32Array(nStruct);
    const structAttenMul = new Float32Array(nStruct);
    const bgMat = ACOUSTIC_MATERIALS.background_soft;
    const bgAttenMul = differentialAttenuationStep(bgMat.attenDbCmMhz, profile.freqMhz, deltaDepCm);
    for (let i = 0; i < nStruct; i++) {
      structAniso[i] = computeAnisotropyFactor(sliced[i].material, tiltDeg, rockDeg);
      structAttenMul[i] = differentialAttenuationStep(sliced[i].material.attenDbCmMhz, profile.freqMhz, deltaDepCm);
    }

    let shadowedRays = 0;
    let airDroppedRays = 0;
    const fpTrans = thoraxContact?.footprintTrans || null;
    const fpBone = thoraxContact?.footprintBone || null;
    const fpLen = fpTrans ? fpTrans.length : 0;

    // Precompute per-depth PSF focal gain, lateral blur, and TGC (8-band Mindray TE7 or classic 3-band)
    const useTgc8 = Boolean(mechTgc8Filters && tgcMode === "8band" && Array.isArray(tgc8Bands) && tgc8Bands.length === 8);
    const depthTgc = new Float32Array(numSamples);
    const depthBlur = new Float32Array(numSamples);
    for (let s = 0; s < numSamples; s++) {
      const dCm = ((s + 0.5) / numSamples) * depthCm;
      const psf = computePsfAtDepth(dCm, effFocusCm, profile);
      const tgc = useTgc8
        ? evaluateTgc8Spline(dCm, depthCm, tgc8Bands)
        : evaluateTgc3Band(dCm, depthCm, { tgcNear, tgcMid, tgcFar });
      depthTgc[s] = tgc * psf.focalGain;
      depthBlur[s] = psf.blurAmount;
    }

    const spRayStep = profile.speckleScaleLat * 0.72;
    const spSampStep = profile.speckleScaleAx * 0.72;
    const spLatK = spLatScale * 0.14;
    const spAxK = spAxScale * 0.16;

    for (let r = 0; r < numRays; r++) {
      const base = r * numSamples;
      const spRayBase = r * spRayStep;
      let rayEnergy = 1.0;
      let surfaceBoneCov = 0.0;
      let rayAirDropout = false;

      // Live surface-coupling physics (air drop-out vs gel film Z=1.48 vs costal/sternal shadow)
      if (fpLen >= 2) {
        const endLat = this.rayLatCm[base + numSamples - 1];
        const uMark = clamp(endLat / Math.max(0.5, halfSpanCm), -1, 1);
        const fIdx = (uMark * 0.5 + 0.5) * (fpLen - 1);
        const i0 = Math.min(fpLen - 2, Math.max(0, Math.floor(fIdx)));
        const frac = fIdx - i0;
        const couplingTrans = fpTrans[i0] + (fpTrans[i0 + 1] - fpTrans[i0]) * frac;
        surfaceBoneCov = fpBone ? fpBone[i0] + (fpBone[i0 + 1] - fpBone[i0]) * frac : 0;

        if (couplingTrans < 0.08) {
          // Air gap drop-out (R = 0.999): jet-black vertical band from lens face (depth = 0)
          rayAirDropout = true;
          airDroppedRays++;
          for (let s = 0; s < numSamples; s++) {
            const k = base + s;
            const depCm = this.rayDepCm[k];
            if (depCm < 0.28) {
              const spX = ((spRayBase + 64) | 0) & spMask;
              const spY = ((s * spSampStep) | 0) & spMask;
              const rayleigh = spData[(spY << 8) | spX];
              // Faint probe-air ringdown artifact right at the crystal face
              rfBuf[k] = 0.14 * (1 - depCm / 0.28) * rayleigh;
            } else {
              rfBuf[k] = 0;
            }
          }
          continue;
        }
        // Round-trip transmission across gel-skin interface (T^2)
        rayEnergy *= couplingTrans * couplingTrans;
      }

      let prevIdx = -1;
      let prevZ = bgMat.Z;
      let inBoneShadow = false;
      let boneShadowSamples = 0;
      let inAirShadow = false;
      let pleuralDepthCm = -1;
      let rayShadowCounted = false;
      let enteredBody = false;
      let skinEntryDepthCm = -1;
      let surfaceCortexHit = false;

      for (let s = 0; s < numSamples; s++) {
        const k = base + s;
        const latCm = this.rayLatCm[k];
        const depCm = this.rayDepCm[k];

        const gx = ((latCm - minGridLat) * invSpanLat * gw) | 0;
        const gy = (depCm * invDepth * gh) | 0;

        let curIdx = -1;
        let edgeAmp = 0;
        let edgeIdx = -1;
        let graze = 0;
        if (gx >= 0 && gx < gw && gy >= 0 && gy < gh) {
          const gOff = gy * gw + gx;
          curIdx = sIdGrid[gOff];
          edgeAmp = eAmpGrid[gOff];
          edgeIdx = eIdGrid[gOff];
          graze = eGrazeGrid[gOff];
        }

        // Coherent 256x256 micro-grain Rayleigh speckle tied to physical probe-beam coordinates
        const spX = ((spRayBase + (latCm + 12) * spLatK) | 0) & spMask;
        const spY = ((s * spSampStep + depCm * spAxK) | 0) & spMask;
        const rayleigh = spData[(spY << 8) | spX];

        // 1. PURE BLACK AIR OUTSIDE CLOSED ARM/PHANTOM BODY ENVELOPE!
        if (hasClosedBodyEnvelope && curIdx < 0 && edgeIdx < 0) {
          rfBuf[k] = 0;
          continue;
        }

        // Track anterior dermis/skin entry for realistic probe-gel coupling & lateral curvature roll-off
        let dermisFlash = 0;
        if (hasClosedBodyEnvelope && !enteredBody && curIdx >= 0) {
          enteredBody = true;
          skinEntryDepthCm = depCm;
          if (skinEntryDepthCm > 0.55) {
            const fd = (skinEntryDepthCm - 0.55) / 0.85;
            const flankDrop = Math.exp(-fd * fd);
            rayEnergy *= 0.25 + 0.75 * flankDrop;
          }
          dermisFlash = 0.52 * (0.78 + 0.22 * rayleigh);
        } else if (hasClosedBodyEnvelope && enteredBody && depCm - skinEntryDepthCm < 0.14) {
          dermisFlash = 0.36 * (1 - (depCm - skinEntryDepthCm) / 0.14) * (0.75 + 0.25 * rayleigh);
        }

        // 1b. PHYSICAL SURFACE COSTAL/STERNAL CORTEX + ACOUSTIC SHADOW (from ThoraxSurfaceField)
        // Guarantees immediate, unmistakable rib/sternum cortical arc + posterior shadow while gliding!
        if (surfaceBoneCov > 0.58 && !inBoneShadow && !surfaceCortexHit && depCm >= 0.82 && depCm <= 1.25) {
          surfaceCortexHit = true;
          const boneStrength = clamp((surfaceBoneCov - 0.52) / 0.42, 0.35, 1.0);
          rfBuf[k] = Math.min(1.8, (1.15 * boneStrength) * rayEnergy * (0.82 + 0.18 * rayleigh));
          if (!rayShadowCounted) {
            shadowedRays++;
            rayShadowCounted = true;
          }
          if (boneStrength > 0.70) {
            inBoneShadow = true;
            boneShadowSamples = 0;
          } else {
            rayEnergy *= (1.0 - 0.82 * boneStrength);
          }
          continue;
        }

        // 2. CORTICAL BONE SHADOW (PURE JET-BLACK BEHIND CORTEX!)
        if (inBoneShadow) {
          boneShadowSamples++;
          if (boneShadowSamples <= 2) {
            rfBuf[k] = (boneShadowSamples === 1 ? 0.28 : 0.045) * rayEnergy * rayleigh;
          } else {
            rfBuf[k] = 0;
          }
          continue;
        }

        // 3. PLEURAL AIR SHADOW + HORIZONTAL A-LINE REVERBERATIONS!
        if (inAirShadow) {
          let airSignal = 0.032 * rayleigh * Math.exp(-0.10 * Math.max(0, depCm - pleuralDepthCm));
          if (pleuralDepthCm > 0.35) {
            const mult = depCm / pleuralDepthCm;
            const nearestK = Math.round(mult);
            if (nearestK >= 2 && nearestK <= 5) {
              const distToALineCm = Math.abs(depCm - nearestK * pleuralDepthCm);
              if (distToALineCm < 0.16) {
                const ad = distToALineCm / 0.068;
                const aLineEnv = Math.exp(-ad * ad);
                const decay = Math.pow(0.55, nearestK - 1);
                airSignal += 0.92 * decay * aLineEnv * (0.78 + 0.22 * rayleigh);
              }
            }
          }
          rfBuf[k] = airSignal;
          continue;
        }

        if (graze > 0.22) {
          rayEnergy *= 1 - 0.12 * graze;
        }

        // 4. DETECT BONE CORTEX OR LUNG PLEURA ENTRY
        const hitItem =
          edgeIdx >= 0 && (sliced[edgeIdx].material.isBone || sliced[edgeIdx].material.isAir)
            ? sliced[edgeIdx]
            : curIdx >= 0 && (sliced[curIdx].material.isBone || sliced[curIdx].material.isAir)
              ? sliced[curIdx]
              : null;

        if (hitItem) {
          if (!rayShadowCounted) {
            shadowedRays++;
            rayShadowCounted = true;
          }
          if (hitItem.material.isAir) {
            pleuralDepthCm = Math.max(0.4, depCm);
            rfBuf[k] = 1.42 * rayEnergy * (0.88 + 0.12 * rayleigh);
            inAirShadow = true;
          } else {
            rfBuf[k] = 1.48 * rayEnergy * (0.90 + 0.10 * rayleigh);
            inBoneShadow = true;
            boneShadowSamples = 0;
          }
          continue;
        }

        const curItem = curIdx >= 0 ? sliced[curIdx] : null;
        const curMat = curItem ? curItem.material : bgMat;

        let fresnelEcho = 0;
        if (curIdx !== prevIdx) {
          const rAmp = fresnelReflectionAmp(prevZ, curMat.Z);
          fresnelEcho = rAmp > 0.04 ? Math.pow(rAmp, 0.72) * 0.22 : 0;
          prevIdx = curIdx;
          prevZ = curMat.Z;
        }

        let tissueEcho;
        if (curItem) {
          tissueEcho = this._evalTissueEchotexture(
            curMat,
            curItem,
            latCm,
            depCm,
            rayleigh,
            longAxisBlend,
            structAniso[curIdx]
          );
        } else {
          tissueEcho = 0.004 * rayleigh;
        }

        const specEcho = edgeAmp > 0 ? edgeAmp * 0.76 * (0.82 + 0.18 * rayleigh) : 0;
        rfBuf[k] = (tissueEcho + fresnelEcho + specEcho + dermisFlash) * rayEnergy;

        // Color Doppler BART inside blood lumens
        if (colorDoppler && curItem && curMat.isFluid && curMat.flowType) {
          const dx = (latCm - curItem.centroid[0]) / curItem.radLat;
          const dy = (depCm - curItem.centroid[1]) / curItem.radDep;
          const rNorm = Math.sqrt(dx * dx + dy * dy);
          if (rNorm < 0.96) {
            const dop = evaluateColorDoppler({
              flowType: curMat.flowType,
              rNorm,
              cyclePhase,
              pulse01,
              compression01,
              tiltDeg,
              nyquistCms: sectorType === "linear" ? 38 : 54,
              structureId: curItem.structure.id,
              isSuperficialVein: curItem.structure.group === "superficial_veins",
              tourniquet,
            });
            if (dop) {
              dopR[k] = dop.r;
              dopG[k] = dop.g;
              dopB[k] = dop.b;
              dopA[k] = (dop.alpha * 255) | 0;
            }
          }
        }

        // Precomputed per-material attenuation multiplier (zero Math.pow() in hot A-line loop!)
        const nextE = rayEnergy * (curIdx >= 0 ? structAttenMul[curIdx] : bgAttenMul);
        rayEnergy = nextE < 0.28 ? 0.28 : nextE > 1.78 ? 1.78 : nextE;
      }
    }

    // Lab 3 Cardiac Color Doppler flow: true 3D flow-vector jets projected onto probe plane & masked strictly against solid tissue
    if (colorDoppler && sectorType !== "linear") {
      this._injectCardiacCavityDoppler(
        sliced,
        cyclePhase,
        pulse01,
        tiltDeg,
        numRays,
        numSamples,
        minGridLat,
        invSpanLat,
        invDepth,
        pose,
        heartRateBpm,
        pwScenario
      );
    }

    // 5. DEPTH-DEPENDENT LATERAL PSF SHAPING + 3-BAND TGC + LOG COMPRESSION (Dynamic Range dB)
    const lumaBuf = this.lumaBuf;
    for (let s = 0; s < numSamples; s++) {
      const blur = depthBlur[s];
      const tgcScale = depthTgc[s];
      const wSide = blur * 0.24;
      const wCenter = 1 - 2 * wSide;

      if (wSide < 0.015) {
        for (let r = 0; r < numRays; r++) {
          const idx = r * numSamples + s;
          lumaBuf[idx] = compressRfLog(rfBuf[idx] * tgcScale, dynamicRangeDb, gain);
        }
      } else {
        for (let r = 0; r < numRays; r++) {
          const idx = r * numSamples + s;
          const rL = r > 0 ? idx - numSamples : idx;
          const rR = r < numRays - 1 ? idx + numSamples : idx;
          const val = rfBuf[rL] * wSide + rfBuf[idx] * wCenter + rfBuf[rR] * wSide;
          lumaBuf[idx] = compressRfLog(val * tgcScale, dynamicRangeDb, gain);
        }
      }
    }

    // 5b. FILTROS MINDRAY TE7 (Armónicos PSH, iBeam 0-3, iClear 0-7, Persistencia 0-7)
    const totalPolar = numRays * numSamples;
    const effIClear = interactive ? 0 : iClearLevel;
    if (mechTgc8Filters && (harmonicPSH || iBeamLevel > 0 || effIClear > 0 || persistenceLevel > 0)) {
      if (this._filterScratch.length < totalPolar) this._filterScratch = new Float32Array(totalPolar);
      if (this._prevLumaBuf.length < totalPolar) this._prevLumaBuf = new Float32Array(totalPolar);
      applyTe7ImageFilters(lumaBuf, this._filterScratch, this._prevLumaBuf, numRays, numSamples, {
        harmonicPSH,
        iBeamLevel,
        iClearLevel: effIClear,
        persistenceLevel,
        isFrozen,
      });
    }
    this._lastLumaMeta = { lumaBuf, numRays, numSamples };

    // 6. CACHED HD SCAN CONVERSION -> CHROMA/TINT LUT + COLOR DOPPLER COMPOSITE
    const data = this.offImg.data;
    this.offImgU32.fill(this._blackPixelU32);

    const lut = getChromaLut(chroma);
    const pixIdx = this.scanPixIdx;
    const rayF = this.scanRayF;
    const sampF = this.scanSampF;
    const scCount = this.scanCount;

    for (let i = 0; i < scCount; i++) {
      const rf = rayF[i];
      const sf = sampF[i];
      const r0 = rf | 0;
      const s0 = sf | 0;
      const fr = rf - r0;
      const fs = sf - s0;
      const i00 = r0 * numSamples + s0;
      const i10 = i00 + numSamples;

      const v0 = lumaBuf[i00] + (lumaBuf[i00 + 1] - lumaBuf[i00]) * fs;
      const v1 = lumaBuf[i10] + (lumaBuf[i10 + 1] - lumaBuf[i10]) * fs;
      const luma = v0 + (v1 - v0) * fr;
      const lutIdx = clamp((luma * 255 + 0.5) | 0, 0, 255) * 3;

      let cr = lut[lutIdx];
      let cg = lut[lutIdx + 1];
      let cb = lut[lutIdx + 2];

      if (colorDoppler) {
        const da = dopA[i00];
        if (da > 0) {
          const a = da / 255;
          const invA = 1 - a;
          cr = (cr * invA + dopR[i00] * a) | 0;
          cg = (cg * invA + dopG[i00] * a) | 0;
          cb = (cb * invA + dopB[i00] * a) | 0;
        }
      }

      const pOff = pixIdx[i] << 2;
      data[pOff] = cr;
      data[pOff + 1] = cg;
      data[pOff + 2] = cb;
      data[pOff + 3] = 255;
    }

    this.offCtx.putImageData(this.offImg, 0, 0);

    // 6b. CINE LOOP CIRCULAR (Mecánica 02): graba vivo y reproduce cuadro seleccionado al congelar
    let displayCanvas = this.offCanvas;
    let displayCyclePhase = cyclePhase;
    let displayHrBpm = heartRateBpm;
    if (mechEcgCine) {
      if (!isFrozen) {
        this.cineBuffer.capture(this.offCanvas, { cyclePhase, hrBpm: heartRateBpm, depthCm });
      } else if (this.cineBuffer.count > 0) {
        const snap = this.cineBuffer.getCurrentFrame();
        if (snap && snap.canvas) {
          displayCanvas = snap.canvas;
          displayCyclePhase = snap.cyclePhase;
          displayHrBpm = snap.hrBpm || heartRateBpm;
        }
      }
    }

    // 6c. MODO M / FREE XROS M / COLOR M (Mecánica 04): muestreo directo en Ring Buffer
    let mGeom = null;
    if (showMModeNow) {
      mGeom = this.mmodeEngine.getCursorGeometry({
        cursorXNorm: mModeCursorX,
        freeXros: mModeFreeXros,
        freeAngleDeg: mModeAngleDeg,
        depthCm,
        fieldWidthCm: halfSpanCm * 2,
      });
      this.mmodeEngine.sampleFromOffscreen(this.offImg, mGeom, {
        sweepSpeedMmS: mModeSweepMmS,
        isFrozen,
      });
    }

    // 6d. DOPPLER ESPECTRAL PW / HPRF / CW EN TIEMPO REAL (Mecánica 05): Gate 3D móvil + Espectrograma Ring Buffer
    let spectralEval = null;
    if (showSpectralNow) {
      spectralEval = this.spectralEngine.evaluateSample({
        pose,
        sliced,
        sectorType,
        depthCm,
        apertureDeg: probeSpec.apertureDeg || 84,
        halfSpanCm,
        halfFootprintCm: halfFootprint,
        gateAngleDeg: pwGateAngleDeg,
        gateDepthCm: pwGateDepthCm,
        gateLatNorm: pwGateLatNorm,
        svGateMm: pwSvGateMm,
        mode: pwMode,
        scaleCms: pwScaleCms,
        baselineShift: pwBaselineShift,
        wallFilterHz: pwWallFilterHz,
        invert: pwInvert,
        freqMhz: profile.freqMhz,
        cyclePhase: displayCyclePhase,
        heartRateBpm: displayHrBpm,
        pulse01,
        compression01,
        tourniquet,
        tiltDeg,
        scenarioId: pwScenario,
        lvotDiamCm,
      });
      this.spectralEngine.stepSpectrogram(spectralEval, {
        sweepSpeedMmS: pwSweepMmS,
        pwGain,
        isFrozen,
        chroma,
        freqMhz: profile.freqMhz,
        wallFilterHz: pwWallFilterHz,
      });
    } else {
      this.spectralEngine.lastCursor2D = null;
      this.spectralEngine.audio.update({ signalStrength: 0, isFrozen: true });
    }

    // Draw scan-converted HD B-mode image onto high-DPI display canvas
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = interactive ? "low" : "high";
    ctx.drawImage(displayCanvas, fieldX0, topY, fieldW, fieldH);
    ctx.restore();

    // Subtle clinical hover highlight ring on hovered 2D structure
    if (hoveredId) {
      const hItem = sliced.find((it) => it.structure.id === hoveredId);
      if (hItem) {
        ctx.save();
        ctx.strokeStyle = "rgba(45, 212, 191, 0.90)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (const seg of hItem.segs) {
          const [x1, y1] = toPx(seg.ax, seg.ay);
          const [x2, y2] = toPx(seg.bx, seg.by);
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // 7. CRISP SECTOR BORDER
    ctx.save();
    this._traceSectorBorder(ctx, sectorType, cx, topY, halfSpanCm, halfFootprint, depthCm, probeSpec.apertureDeg || 0, scaleX, scaleY, fieldX0, fieldW, fieldH);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
    ctx.lineWidth = 1.0;
    ctx.stroke();
    ctx.restore();

    // 7b. SUBTLE 2D ANATOMICAL CONTOUR SPOTLIGHT FOR HOVERED OR PINNED STRUCTURE(S)
    const activeLabelMode = labelMode || (showLabels ? "margin" : "off");
    const hasPins = Boolean(pinnedIds && pinnedIds.size > 0);
    if (activeLabelMode !== "off" && (hoveredId || hasPins)) {
      ctx.save();
      this._traceSectorBorder(ctx, sectorType, cx, topY, halfSpanCm, halfFootprint, depthCm, probeSpec.apertureDeg || 0, scaleX, scaleY, fieldX0, fieldW, fieldH);
      ctx.clip();
      for (const item of sliced) {
        const s = item.structure;
        const isHov = hoveredId && hoveredId === s.id;
        const isPin = hasPins && pinnedIds.has(s.id);
        if (!isHov && !isPin) continue;
        ctx.strokeStyle = isHov ? "rgba(45, 212, 191, 0.88)" : "rgba(251, 191, 36, 0.72)";
        ctx.lineWidth = isHov ? 1.8 : 1.35;
        ctx.beginPath();
        for (const seg of item.segs) {
          const [x1, y1] = toPx(seg.ax, seg.ay);
          const [x2, y2] = toPx(seg.bx, seg.by);
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
        }
        ctx.stroke();
        if (isHov && item.loops.length) {
          ctx.fillStyle = "rgba(45, 212, 191, 0.11)";
          for (const poly of item.loops) {
            if (poly.length < 3) continue;
            ctx.beginPath();
            for (let k = 0; k < poly.length; k++) {
              const [px, py] = toPx(poly[k][0], poly[k][1]);
              if (k === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    // 8. INTELLIGENT NON-OCCLUDING OUTER-MARGIN / POINTER-SPOTTER LABELS
    this._lastLabelHits = [];
    if (activeLabelMode !== "off") {
      this._drawSmartMarginLabels(ctx, sliced, toPx, {
        cssW,
        cssH,
        cx,
        topY,
        fieldX0,
        fieldW,
        fieldH,
        scaleX,
        scaleY,
        depthCm,
        sectorType,
        halfFootprint: sectorType === "linear" ? halfSpanCm : halfFootprint,
        halfAngRad: (((probeSpec.apertureDeg || 72) * 0.5) * Math.PI) / 180,
        markerSide,
        compression01,
        tourniquet,
        hoveredId,
        pinnedIds,
        labelMode: activeLabelMode,
        colorDoppler,
      });
    }

    // 8b. VERTICAL CENTER ORIENTATION LINE (lat = 0 · matches 3D transducer physical center mark & beam axis)
    if (showCenterLine) {
      this._drawCenterOrientationLine(ctx, {
        cx,
        topY,
        fieldX0,
        fieldW,
        fieldH,
        depthCm,
        scaleX,
        scaleY,
        sectorType,
        halfSpanCm,
        halfFootprint,
        apertureDeg: probeSpec.apertureDeg || 0,
        sliced,
        hoveredId,
      });
    }

    // 9. ORIENTATION MARKER DOT (NOTCH)
    const markerX = markerSide === "right" ? fieldX0 + fieldW - 14 : fieldX0 + 14;
    const markerY = topY + 11;
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(markerX, markerY, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 1.3;
    ctx.stroke();

    ctx.font = '700 9.5px "Inter", system-ui, sans-serif';
    ctx.fillStyle = "#fbbf24";
    ctx.textBaseline = "middle";
    ctx.textAlign = markerSide === "right" ? "right" : "left";
    ctx.fillText("NOTCH", markerSide === "right" ? markerX - 9 : markerX + 9, markerY + 0.5);

    // 10. COLOR DOPPLER BART SCALE BAR (WHEN ACTIVE)
    if (colorDoppler) {
      this._drawDopplerBar(ctx, 5, topY + 26, Math.min(110, fieldH - 40), sectorType === "linear" ? 38 : 54);
    }

    // 11. RIGHT DEPTH RULER + INTERACTIVE FOCUS CARAT + TGC MINI-CURVE
    this._drawDepthRulerAndFocus(ctx, {
      cssW,
      topY,
      fieldH,
      depthCm,
      scaleY,
      focusCm: effFocusCm,
      tgcNear,
      tgcMid,
      tgcFar,
    });

    // 12. TOP CLINICAL HUD, BIO-TELEMETRY TE7, M-MODE SPLIT & CLINICAL ECG STRIP
    const telemetry = computeAcousticTelemetry(depthCm, probeSpec, effFocusCm);
    const bioTelemetry = mechTelemetry
      ? computeTe7BioTelemetry({
          depthCm,
          probeSpec,
          focusCm: effFocusCm,
          presetId: te7Preset,
          acousticPowerPct,
          harmonicPSH,
          colorDoppler,
          mModeActive: showMModeNow,
          compression01,
        })
      : null;

    if (bioTelemetry) {
      telemetry.mi = bioTelemetry.mi;
      telemetry.ti = bioTelemetry.ti;
      telemetry.tiType = bioTelemetry.tiType;
      telemetry.fps = bioTelemetry.fps;
      telemetry.prfKhz = bioTelemetry.prfKhz;
      telemetry.freqLabel = `${bioTelemetry.freqLabel}MHz`;
    }

    // 12a. Cursor M / Free Xros M o Doppler Espectral PW/CW sobre el 2D + Panel Split inferior
    if (showSpectralNow && spectralEval) {
      this.spectralEngine.drawCursorOn2D(ctx, toPx, spectralEval.geom, {
        svGateMm: pwSvGateMm,
        mode: pwMode,
        scaleY,
        isDragging: pwDragging,
        isHovered: pwHovered,
      });
      const specPanelY = cssH - ecgReserveH - specPanelH;
      this.spectralEngine.drawSpectralPanel(ctx, {
        x: 0,
        y: specPanelY,
        w: cssW,
        h: specPanelH,
        minVelCms: spectralEval.minVelCms,
        maxVelCms: spectralEval.maxVelCms,
        sweepSpeedMmS: pwSweepMmS,
        mode: pwMode,
        svGateMm: pwSvGateMm,
        autoTrace: pwAutoTrace,
        isFrozen,
      });
    } else if (showMModeNow && mGeom) {
      this.mmodeEngine.drawCursorOn2D(
        ctx,
        { fieldX0, topY, fieldW, fieldH },
        mGeom,
        { freeXros: mModeFreeXros, freeAngleDeg: mModeAngleDeg }
      );
      const mPanelY = cssH - ecgReserveH - mPanelH;
      this.mmodeEngine.drawMModePanel(ctx, {
        x: 0,
        y: mPanelY,
        w: cssW,
        h: mPanelH,
        lengthCm: mGeom.lengthCm,
        sweepSpeedMmS: mModeSweepMmS,
        freeXros: mModeFreeXros,
        colorDoppler,
      });
    }

    // 12b. Overlay biofísico Mindray TE7 (MI / TIS / TIB / TIC / Preset)
    if (mechTelemetry && bioTelemetry) {
      drawTe7BioOverlay(ctx, { cssW, topY: 22 }, bioTelemetry);
    }

    const isNarrowHud = cssW < 385;
    ctx.font = isNarrowHud
      ? '600 9px ui-monospace, "JetBrains Mono", monospace'
      : '600 9.5px ui-monospace, "JetBrains Mono", monospace';
    ctx.textBaseline = "middle";

    let statusText = isNarrowHud ? "B-MODE" : "LIVE B-MODE";
    let statusColor = "#2dd4bf";
    if (isFrozen) {
      statusText = "❄ FROZEN";
      statusColor = "#f59e0b";
    } else if (airDroppedRays > numRays * 0.14) {
      const airPct = Math.round((airDroppedRays / Math.max(1, numRays)) * 100);
      statusText = isNarrowHud
        ? `⚠ AIRE ${airPct}%`
        : thoraxContact && thoraxContact.useGel === false
          ? `SIN GEL · AIRE ${airPct}%`
          : `⚠ AIRE ${airPct}%`;
      statusColor = "#fb7185";
    } else if (showSpectralNow) {
      statusText =
        pwMode === "CW"
          ? colorDoppler ? "CW + CFM" : "CW LIVE"
          : spectralEval?.geom?.isHprf
          ? "HPRF LIVE"
          : colorDoppler ? "TRIPLEX PW" : "PW LIVE";
      statusColor = pwMode === "CW" ? "#38bdf8" : spectralEval?.aliased ? "#fb7185" : "#facc15";
    } else if (showMModeNow) {
      statusText = mModeFreeXros ? "FREE XROS M" : colorDoppler ? "COLOR M" : "B + M LIVE";
      statusColor = "#38bdf8";
    } else if (shadowedRays > numRays * 0.18) {
      const hasLimbBone = sliced.some((it) => it.structure.id === "humerus" || it.structure.id === "radius" || it.structure.id === "ulna");
      const hasAir = sliced.some((it) => it.material.isAir);
      statusText = hasAir
        ? "A-LINES"
        : isNarrowHud
          ? "SHADOW"
          : hasLimbBone ? "BONE SHADOW" : "RIB SHADOW";
      statusColor = "#fbbf24";
    } else if (thoraxContact && thoraxContact.useGel === false) {
      statusText = isNarrowHud ? "SIN GEL" : "SIN GEL · CONTACTO SECO";
      statusColor = "#fb923c";
    } else if (colorDoppler) {
      statusText = cssW < 450 ? "CFM LIVE" : "COLOR DOPPLER";
      statusColor = "#f97316";
    } else if (tourniquet && sectorType === "linear") {
      statusText = isNarrowHud ? "TORN. ON" : "TORNIQUETE";
      statusColor = "#60a5fa";
    }

    const rightPad = 14; // Generous right padding so last letter ("W") NEVER clips!
    const statusW = ctx.measureText(statusText).width;
    const availLeftW = Math.max(80, cssW - statusW - rightPad - 20);
    const shortProbe = probeSpec.name.split(" ")[0].toUpperCase();

    const hudCandidates = [
      `${shortProbe} ${telemetry.freqLabel} · D ${depthCm.toFixed(1)}cm · F ${effFocusCm.toFixed(1)} · DR ${Math.round(dynamicRangeDb)}dB · ${telemetry.fps}Hz`,
      `${shortProbe} ${telemetry.freqLabel} · D ${depthCm.toFixed(1)} · F ${effFocusCm.toFixed(1)} · DR ${Math.round(dynamicRangeDb)}`,
      `${shortProbe} ${telemetry.freqLabel} · D${depthCm.toFixed(1)} · DR${Math.round(dynamicRangeDb)}`,
      `${shortProbe} · D${depthCm.toFixed(1)}cm · G${Math.round(gain * 100)}%`,
    ];
    let hudLeft = hudCandidates[hudCandidates.length - 1];
    for (const cand of hudCandidates) {
      if (ctx.measureText(cand).width <= availLeftW) {
        hudLeft = cand;
        break;
      }
    }

    ctx.fillStyle = "#94a3b8";
    ctx.textAlign = "left";
    ctx.fillText(hudLeft, 8, 13);

    ctx.fillStyle = statusColor;
    ctx.textAlign = "right";
    ctx.fillText(statusText, cssW - rightPad, 13);

    // 12c. Franja clínica ECG verde sincronizada (Mecánica 02) o pie clásico
    if (mechEcgCine) {
      drawClinicalEcgStrip(ctx, {
        cssW,
        cssH,
        cyclePhase: displayCyclePhase,
        hrBpm: displayHrBpm,
        isFrozen,
        cineIndex: this.cineBuffer.cursor,
        cineCount: this.cineBuffer.count,
      });
    } else {
      ctx.font = isNarrowHud ? '500 9px "Inter", system-ui, sans-serif' : '500 9.5px "Inter", system-ui, sans-serif';
      ctx.fillStyle = "rgba(148, 163, 184, 0.84)";
      ctx.textAlign = "center";
      const axisTag =
        sectorType === "linear"
          ? (longAxisBlend > 0.55 ? " · Eje Largo" : " · Eje Corto")
          : "";
      const anisoTag =
        sectorType === "linear" && Math.abs(tiltDeg) >= 8
          ? ` · Anisotropía ${Math.round(Math.abs(tiltDeg))}°`
          : "";
      const footerText = isNarrowHud
        ? `${markerSide === "right" ? "Marker: R" : "Marker: L"}${axisTag}${anisoTag}`
        : `${markerSide === "right" ? "Marker: RIGHT (Cardio)" : "Marker: LEFT (Vascular)"}${axisTag}${anisoTag} · MI ${telemetry.mi}`;
      ctx.fillText(footerText, cssW * 0.5, cssH - 8);
    }

    // Save lightweight context for 45fps Spectral-only fast overlay pass (zero B-mode re-slice, smooth continuous PW/CW curve!)
    if (showSpectralNow && spectralEval && !isFrozen) {
      this._lastSpectralFastCtx = {
        dpr,
        cssW,
        cssH,
        specPanelY: cssH - ecgReserveH - specPanelH,
        specPanelH,
        mechEcgCine,
        pose,
        sectorType,
        depthCm,
        apertureDeg: probeSpec.apertureDeg || 84,
        halfSpanCm,
        halfFootprintCm: halfFootprint,
        gateAngleDeg: pwGateAngleDeg,
        gateDepthCm: pwGateDepthCm,
        gateLatNorm: pwGateLatNorm,
        svGateMm: pwSvGateMm,
        mode: pwMode,
        scaleCms: pwScaleCms,
        baselineShift: pwBaselineShift,
        wallFilterHz: pwWallFilterHz,
        invert: pwInvert,
        freqMhz: profile.freqMhz,
        compression01,
        tourniquet,
        tiltDeg,
        scenarioId: pwScenario,
        lvotDiamCm,
        sweepSpeedMmS: pwSweepMmS,
        pwGain,
        chroma,
        autoTrace: pwAutoTrace,
      };
    } else {
      this._lastSpectralFastCtx = null;
    }

    ctx.restore();

    return {
      shadowedPct: Math.round((shadowedRays / Math.max(1, numRays)) * 100),
      sliceCount: sliced.length,
      telemetry,
      bioTelemetry,
      cineCount: this.cineBuffer.count,
      cineIndex: this.cineBuffer.cursor,
      focusCm: effFocusCm,
      spectralMetrics: showSpectralNow ? { ...this.spectralEngine.liveMetrics } : null,
    };
  }

  /**
   * Ultra-fast (<0.4ms) Spectral Doppler + ECG strip update between full B-mode/3D frames.
   * Keeps PW/CW waveforms razor-smooth at 40-60 FPS with zero stair-stepped blocks!
   */
  stepSpectralOverlayOnly(cyclePhase, pulse01, heartRateBpm = 72) {
    const sc = this._lastSpectralFastCtx;
    if (!sc || !this.canvas || !this.ctx) return false;
    const spectralEval = this.spectralEngine.evaluateSample({
      pose: sc.pose,
      sliced: this.lastSlices,
      sectorType: sc.sectorType,
      depthCm: sc.depthCm,
      apertureDeg: sc.apertureDeg,
      halfSpanCm: sc.halfSpanCm,
      halfFootprintCm: sc.halfFootprintCm,
      gateAngleDeg: sc.gateAngleDeg,
      gateDepthCm: sc.gateDepthCm,
      gateLatNorm: sc.gateLatNorm,
      svGateMm: sc.svGateMm,
      mode: sc.mode,
      scaleCms: sc.scaleCms,
      baselineShift: sc.baselineShift,
      wallFilterHz: sc.wallFilterHz,
      invert: sc.invert,
      freqMhz: sc.freqMhz,
      cyclePhase,
      heartRateBpm,
      pulse01,
      compression01: sc.compression01,
      tourniquet: sc.tourniquet,
      tiltDeg: sc.tiltDeg,
      scenarioId: sc.scenarioId,
      lvotDiamCm: sc.lvotDiamCm,
    });
    this.spectralEngine.stepSpectrogram(spectralEval, {
      sweepSpeedMmS: sc.sweepSpeedMmS,
      pwGain: sc.pwGain,
      isFrozen: false,
      chroma: sc.chroma,
      freqMhz: sc.freqMhz,
      wallFilterHz: sc.wallFilterHz,
    });

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(sc.dpr, sc.dpr);
    this.spectralEngine.drawSpectralPanel(ctx, {
      x: 0,
      y: sc.specPanelY,
      w: sc.cssW,
      h: sc.specPanelH,
      minVelCms: spectralEval.minVelCms,
      maxVelCms: spectralEval.maxVelCms,
      sweepSpeedMmS: sc.sweepSpeedMmS,
      mode: sc.mode,
      svGateMm: sc.svGateMm,
      autoTrace: sc.autoTrace,
      isFrozen: false,
    });
    if (sc.mechEcgCine) {
      drawClinicalEcgStrip(ctx, {
        cssW: sc.cssW,
        cssH: sc.cssH,
        cyclePhase,
        hrBpm: heartRateBpm,
        isFrozen: false,
        cineIndex: this.cineBuffer.cursor,
        cineCount: this.cineBuffer.count,
      });
    }
    ctx.restore();
    return true;
  }

  /** Ejecuta Mindray iTouch real analizando las 8 franjas de profundidad del último cuadro. */
  computeITouch(currentGain = 1.0, currentTgc8 = createFlatTgc8()) {
    const meta = this._lastLumaMeta;
    if (!meta) return { gain: 1.0, tgc8: createFlatTgc8(), tgcNear: 1.0, tgcMid: 1.0, tgcFar: 1.0 };
    return computeITouchBMode(meta.lumaBuf, meta.numRays, meta.numSamples, currentGain, currentTgc8);
  }

  _injectCardiacCavityDoppler(
    sliced,
    cyclePhase,
    pulse01,
    tiltDeg,
    numRays,
    numSamples,
    minLat,
    invSpanLat,
    invDepth,
    pose = null,
    heartRateBpm = 72,
    scenarioId = "normal"
  ) {
    const byId = new Map();
    for (let i = 0; i < sliced.length; i++) {
      byId.set(sliced[i].structure.id, { item: sliced[i], idx: i });
    }

    const kin = evaluateCardiacCycle(cyclePhase, heartRateBpm);
    const scenario = CLINICAL_DOPPLER_SCENARIOS[scenarioId] || CLINICAL_DOPPLER_SCENARIOS.normal;
    const nyq = 54; // Standard cardiac Color Doppler Nyquist limit (+/- 54 cm/s)

    const projPt = (pt3) => {
      if (!pose || !pose.origin) return null;
      const rx = pt3[0] - pose.origin[0];
      const ry = pt3[1] - pose.origin[1];
      const rz = pt3[2] - pose.origin[2];
      return {
        lat: rx * pose.markDir[0] + ry * pose.markDir[1] + rz * pose.markDir[2],
        dep: rx * pose.beamDir[0] + ry * pose.beamDir[1] + rz * pose.beamDir[2],
        off: Math.abs(rx * pose.planeNormal[0] + ry * pose.planeNormal[1] + rz * pose.planeNormal[2]),
      };
    };
    const dotBeam = (dir3) =>
      pose && pose.beamDir
        ? -(dir3[0] * pose.beamDir[0] + dir3[1] * pose.beamDir[1] + dir3[2] * pose.beamDir[2])
        : -0.9;

    const jets = [];
    const addJet = (ax, ay, bx, by, halfWidthCm, peakVelCms, turbulence = 0.05) => {
      if (Math.abs(peakVelCms) < 4) return;
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy);
      if (len < 0.35) return;
      jets.push({
        ax,
        ay,
        ux: dx / len,
        uy: dy / len,
        len,
        halfW: halfWidthCm,
        peakVelCms,
        turbulence,
      });
    };

    const lv = byId.get("lv")?.item;
    const rv = byId.get("rv")?.item;
    const la = byId.get("la")?.item;
    const ra = byId.get("ra")?.item;
    const aoV = byId.get("aortic_valve")?.item;
    const mitral = byId.get("mitral")?.item;
    const tricuspid = byId.get("tricuspid")?.item;
    const pulmV = byId.get("pulmonary_valve")?.item;
    const pulm = byId.get("pulmonary")?.item;
    const ivcEntry = byId.get("ivc");

    const lm = CARDIAC_FLOW_LANDMARKS;
    const aoProj = projPt(lm.aorticValve);
    const lvotProj = projPt(lm.lvotCenter);
    const aoDownProj = projPt(lm.aorticDownstream);

    // 1. SYSTOLIC LVOT -> AORTIC VALVE -> PROXIMAL ASCENDING ROOT (true 3D flow axis!)
    const vLvotCms = kin.vLvotMs * 100 * scenario.lvotScale;
    if (vLvotCms > 4 && aoV && aoProj && lvotProj && aoProj.off < 2.2) {
      const bartProj = dotBeam(lm.lvotFlowDir);
      // Laminar LVOT plume approaching the aortic valve (blue away in A5C)
      const startX = lvotProj.lat - (aoProj.lat - lvotProj.lat) * 0.55;
      const startY = lvotProj.dep - (aoProj.dep - lvotProj.dep) * 0.55;
      addJet(startX, startY, aoProj.lat, aoProj.dep, 0.72, bartProj * vLvotCms, 0.06);

      // Transvalvular & proximal aortic root jet (accelerates & aliases with variance mosaic in Aortic Stenosis!)
      if (aoDownProj) {
        const aoJetCms = kin.vLvotMs * 100 * scenario.aoJetScale;
        const endX = aoProj.lat + (aoDownProj.lat - aoProj.lat) * 1.15;
        const endY = aoProj.dep + (aoDownProj.dep - aoProj.dep) * 1.15;
        addJet(aoProj.lat, aoProj.dep, endX, endY, 0.68, bartProj * aoJetCms, scenario.aoTurbulence);
      }
    }

    // 1b. SYSTOLIC RVOT -> PULMONARY VALVE
    if (vLvotCms > 4 && pulmV && rv) {
      const endX = pulm ? pulm.centroid[0] : pulmV.centroid[0] + (pulmV.centroid[0] - rv.centroid[0]) * 0.45;
      const endY = pulm ? pulm.centroid[1] : pulmV.centroid[1] + (pulmV.centroid[1] - rv.centroid[1]) * 0.45;
      addJet(
        rv.centroid[0] * 0.45 + pulmV.centroid[0] * 0.55,
        rv.centroid[1] * 0.45 + pulmV.centroid[1] * 0.55,
        endX,
        endY,
        0.58,
        -0.75 * vLvotCms * 0.72,
        0.06
      );
    }

    // 2. DIASTOLIC AORTIC REGURGITATION JET (only in aortic_regurg scenario: red/mosaic back into LVOT!)
    if (scenario.arPeakCms > 0 && kin.phase > kin.boundaries.endSystoleEnd && aoV && aoProj && lvotProj && aoProj.off < 2.2) {
      const dFrac = (kin.phase - kin.boundaries.endSystoleEnd) / Math.max(0.1, 1 - kin.boundaries.endSystoleEnd);
      const vAr = scenario.arPeakCms * Math.exp(-1.15 * dFrac);
      const bartRev = -dotBeam(lm.lvotFlowDir);
      const endX = lvotProj.lat - (aoProj.lat - lvotProj.lat) * 0.95;
      const endY = lvotProj.dep - (aoProj.dep - lvotProj.dep) * 0.95;
      addJet(aoProj.lat, aoProj.dep, endX, endY, 0.52, bartRev * vAr, 0.72);
    }

    // 3. DIASTOLIC MITRAL & TRICUSPID INFLOW (true Wiggers E & A waves, red toward apical probe!)
    const vMitralCms = kin.vMitralMs * 100 * scenario.mitralScale;
    if (vMitralCms > 4) {
      if (mitral && lv) {
        const bartM = dotBeam(lm.mitralFlowDir);
        const startX = la ? mitral.centroid[0] * 0.75 + la.centroid[0] * 0.25 : mitral.centroid[0];
        const startY = la ? mitral.centroid[1] * 0.75 + la.centroid[1] * 0.25 : mitral.centroid[1];
        const endX = mitral.centroid[0] * 0.28 + lv.centroid[0] * 0.72;
        const endY = mitral.centroid[1] * 0.28 + lv.centroid[1] * 0.72;
        addJet(startX, startY, endX, endY, 0.78, bartM * vMitralCms, 0.06);
      }
      if (tricuspid && rv) {
        const bartT = dotBeam(lm.tricuspidFlowDir);
        const startX = ra ? tricuspid.centroid[0] * 0.75 + ra.centroid[0] * 0.25 : tricuspid.centroid[0];
        const startY = ra ? tricuspid.centroid[1] * 0.75 + ra.centroid[1] * 0.25 : tricuspid.centroid[1];
        const endX = tricuspid.centroid[0] * 0.30 + rv.centroid[0] * 0.70;
        const endY = tricuspid.centroid[1] * 0.30 + rv.centroid[1] * 0.70;
        addJet(startX, startY, endX, endY, 0.72, bartT * vMitralCms * 0.72, 0.06);
      }
    }

    if (!jets.length && !ivcEntry) return;

    // Precompute union 2D bounding box of all active jets so empty 85% of the sector skips immediately!
    let jMinLat = Infinity, jMaxLat = -Infinity, jMinDep = Infinity, jMaxDep = -Infinity;
    for (let t = 0; t < jets.length; t++) {
      const j = jets[t];
      const pad = j.halfW + 0.35;
      const ex = j.ax + j.ux * j.len;
      const ey = j.ay + j.uy * j.len;
      const x0 = Math.min(j.ax, ex) - pad;
      const x1 = Math.max(j.ax, ex) + pad;
      const y0 = Math.min(j.ay, ey) - pad;
      const y1 = Math.max(j.ay, ey) + pad;
      j.minLat = x0; j.maxLat = x1; j.minDep = y0; j.maxDep = y1;
      if (x0 < jMinLat) jMinLat = x0;
      if (x1 > jMaxLat) jMaxLat = x1;
      if (y0 < jMinDep) jMinDep = y0;
      if (y1 > jMaxDep) jMaxDep = y1;
    }

    // Lazy-init hoisted 512-entry BART Color Doppler RGB LUT (zero Math.pow() in hot loop!)
    if (!this._bartLutR) {
      const lutR = new Uint8Array(512);
      const lutG = new Uint8Array(512);
      const lutB = new Uint8Array(512);
      for (let i = 0; i < 512; i++) {
        const u = (i / 511) * 2 - 1;
        if (u >= 0) {
          lutR[i] = Math.round(145 + 110 * Math.pow(u, 0.55));
          lutG[i] = Math.round(20 + 225 * Math.pow(u, 1.4));
          lutB[i] = Math.round(14 + 44 * Math.pow(u, 2.2));
        } else {
          const a = -u;
          lutR[i] = Math.round(10 + 48 * Math.pow(a, 1.8));
          lutG[i] = Math.round(52 + 195 * Math.pow(a, 1.1));
          lutB[i] = Math.round(158 + 97 * Math.pow(a, 0.55));
        }
      }
      this._bartLutR = lutR;
      this._bartLutG = lutG;
      this._bartLutB = lutB;
    }
    const bartR = this._bartLutR;
    const bartG = this._bartLutG;
    const bartB = this._bartLutB;

    const dopR = this.dopR;
    const dopG = this.dopG;
    const dopB = this.dopB;
    const dopA = this.dopA;
    const rfBuf = this.rfBuf;
    const gw = this.gridW;
    const gh = this.gridH;
    const idGrid = this.structIdGrid;
    const ivcIdx = ivcEntry ? ivcEntry.idx : -999;

    // Precompute blocked struct index flags once (zero Set creation / string lookups per pixel!)
    const isBlocked = new Uint8Array(sliced.length);
    for (let i = 0; i < sliced.length; i++) {
      const sid = sliced[i]?.structure?.id;
      if (
        sid === "liver" || sid === "diaphragm" || sid === "ribs" ||
        sid === "sternum" || sid === "lungs" || sid === "pericardium" ||
        sid === "septum" || sid === "papillary"
      ) {
        isBlocked[i] = 1;
      }
    }

    const hasIvc = Boolean(ivcEntry);
    const hasJets = jets.length > 0;
    const ivcDop = hasIvc
      ? evaluateColorDoppler({
          flowType: "vein",
          rNorm: 0.35,
          cyclePhase,
          pulse01,
          compression01: 0,
          tiltDeg,
          nyquistCms: 42,
          structureId: "ivc",
        })
      : null;
    const phaseFlick = Math.floor(cyclePhase * 120);
    const invTwoNyq = 1 / (2 * nyq);

    for (let r = 0; r < numRays; r++) {
      const base = r * numSamples;
      for (let s = 0; s < numSamples; s++) {
        const k = base + s;
        if (dopA[k] > 0 || rfBuf[k] > 0.088) continue;

        const lat = this.rayLatCm[k];
        const dep = this.rayDepCm[k];
        const inJetBox = hasJets && lat >= jMinLat && lat <= jMaxLat && dep >= jMinDep && dep <= jMaxDep;
        if (!inJetBox && !hasIvc) continue;

        let gx = ((lat - minLat) * invSpanLat * gw) | 0;
        let gy = (dep * invDepth * gh) | 0;
        if (gx < 0) gx = 0; else if (gx >= gw) gx = gw - 1;
        if (gy < 0) gy = 0; else if (gy >= gh) gy = gh - 1;
        const sIdx = idGrid[gy * gw + gx];
        if (sIdx >= 0 && isBlocked[sIdx]) continue;

        // Venous flow strictly inside rasterized IVC lumen
        if (hasIvc && sIdx === ivcIdx && ivcDop) {
          dopR[k] = ivcDop.r;
          dopG[k] = ivcDop.g;
          dopB[k] = ivcDop.b;
          dopA[k] = (ivcDop.alpha * 195) | 0;
          continue;
        }
        if (!inJetBox) continue;

        // Streamlined capsule-shaped directional 3D-projected valve/outflow jet
        for (let t = 0; t < jets.length; t++) {
          const j = jets[t];
          if (lat < j.minLat || lat > j.maxLat || dep < j.minDep || dep > j.maxDep) continue;
          const px = lat - j.ax;
          const py = dep - j.ay;
          const along = px * j.ux + py * j.uy;
          if (along < -0.25 || along > j.len + 0.25) continue;
          const perp = Math.abs(px * -j.uy + py * j.ux);
          const uLen = along < 0 ? 0 : along > j.len ? 1 : along / j.len;
          const taper = 0.66 + 0.34 * Math.sin(Math.PI * uLen);
          const hw = j.halfW * taper;
          const rn = perp / (hw > 0.18 ? hw : 0.18);
          if (rn < 0.96) {
            const prof = 1 - rn * rn * 0.85;
            const velCms = j.peakVelCms * (prof > 0 ? prof : 0);
            const absVel = velCms < 0 ? -velCms : velCms;
            if (absVel < 4) break;

            // True circular Nyquist aliasing wrap for Color Doppler (BART)!
            let aliased = false;
            let vWrap = velCms;
            if (vWrap > nyq || vWrap < -nyq) {
              aliased = true;
              vWrap = ((vWrap + nyq) % (2 * nyq) + 2 * nyq) % (2 * nyq) - nyq;
            }

            const lutIdx = clamp(((vWrap + nyq) * invTwoNyq * 511 + 0.5) | 0, 0, 511);
            let cr = bartR[lutIdx];
            let cg = bartG[lutIdx];
            let cb = bartB[lutIdx];

            // Variance green mosaic when turbulent (Aortic Stenosis / Aortic Regurgitation!)
            if (j.turbulence > 0.35 && (aliased || absVel > nyq * 0.75)) {
              const flick = hash2Fast(r + phaseFlick, s);
              if (flick > 0.42) {
                const vm = j.turbulence * 0.85;
                cg = Math.min(255, (cg * (1 - vm) + 245 * vm) | 0);
                cr = (cr * (1 - vm * 0.35) + 40 * vm * 0.35) | 0;
              }
            }

            const uFade = clamp((along + 0.25) / (j.len + 0.5), 0.05, 0.95);
            const fade = Math.sin(Math.PI * uFade);
            const velRatio = absVel / (nyq * 0.85);
            const alpha01 = clamp(0.42 + 0.48 * (velRatio < 1 ? velRatio : 1), 0.34, 0.90);
            dopR[k] = cr;
            dopG[k] = cg;
            dopB[k] = cb;
            dopA[k] = (alpha01 * 215 * (0.45 + 0.55 * fade)) | 0;
            break;
          }
        }
      }
    }
  }

  _traceSectorBorder(ctx, sectorType, cx, topY, halfSpanCm, halfFootprint, depthCm, apertureDeg, scaleX, scaleY, fieldX0, fieldW, fieldH) {
    ctx.beginPath();
    if (sectorType === "linear") {
      ctx.rect(fieldX0, topY, fieldW, fieldH);
    } else if (sectorType === "curvilinear") {
      const halfAng = ((apertureDeg * 0.5) * Math.PI) / 180;
      const virtualR = halfFootprint / Math.max(0.15, Math.sin(halfAng));
      const arcCenterY = topY - virtualR * Math.cos(halfAng) * scaleY;
      ctx.arc(cx, arcCenterY, (virtualR + depthCm) * scaleY, Math.PI * 0.5 - halfAng, Math.PI * 0.5 + halfAng);
      ctx.arc(cx, arcCenterY, virtualR * scaleY, Math.PI * 0.5 + halfAng, Math.PI * 0.5 - halfAng, true);
      ctx.closePath();
    } else {
      const halfAng = ((apertureDeg * 0.5) * Math.PI) / 180;
      ctx.moveTo(cx, topY);
      ctx.arc(cx, topY, depthCm * scaleY, Math.PI * 0.5 - halfAng, Math.PI * 0.5 + halfAng);
      ctx.closePath();
    }
  }

  _drawDopplerBar(ctx, x, y, h, nyquistCms) {
    const w = 8;
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0.0, "#fef08a");
    grad.addColorStop(0.22, "#ef4444");
    grad.addColorStop(0.46, "#7f1d1d");
    grad.addColorStop(0.50, "#05070a");
    grad.addColorStop(0.54, "#1e3a8a");
    grad.addColorStop(0.78, "#2563eb");
    grad.addColorStop(1.0, "#38bdf8");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
    ctx.lineWidth = 0.9;
    ctx.strokeRect(x, y, w, h);

    ctx.font = '600 8.5px ui-monospace, "JetBrains Mono", monospace';
    ctx.textAlign = "left";
    ctx.fillStyle = "#fde047";
    ctx.fillText(`+${nyquistCms}`, x, y - 6);
    ctx.fillStyle = "#7dd3fc";
    ctx.fillText(`-${nyquistCms}`, x, y + h + 8);
  }

  _drawDepthRulerAndFocus(ctx, { cssW, topY, fieldH, depthCm, scaleY, focusCm, tgcNear, tgcMid, tgcFar }) {
    const tickStep = depthCm <= 7 ? 1 : depthCm <= 14 ? 2 : 4;
    const rulerX = cssW - 7;

    ctx.font = '500 9.5px ui-monospace, "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    for (let d = 0; d <= depthCm + 0.01; d += tickStep) {
      const y = topY + d * scaleY;
      if (y > topY + fieldH + 2) break;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.42)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rulerX - 6, y);
      ctx.lineTo(rulerX, y);
      ctx.stroke();
      if (d > 0) {
        ctx.fillStyle = "rgba(148, 163, 184, 0.80)";
        ctx.fillText(`${d}`, rulerX - 9, y);
      }
    }

    const tgcNonFlat = Math.abs(tgcNear - 1) > 0.03 || Math.abs(tgcMid - 1) > 0.03 || Math.abs(tgcFar - 1) > 0.03;
    if (tgcNonFlat) {
      ctx.save();
      ctx.strokeStyle = "rgba(98, 196, 166, 0.58)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      const steps = 18;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const val = u <= 0.5
          ? tgcNear + (tgcMid - tgcNear) * smoothstep(0, 0.5, u)
          : tgcMid + (tgcFar - tgcMid) * smoothstep(0.5, 1, u);
        const x = rulerX - 10 + clamp(val - 1, -0.55, 0.65) * 9;
        const y = topY + u * fieldH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    const fy = topY + clamp(focusCm, 0.4, depthCm - 0.2) * scaleY;
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.moveTo(rulerX - 11, fy);
    ctx.lineTo(rulerX - 3, fy - 4.5);
    ctx.lineTo(rulerX - 3, fy + 4.5);
    ctx.closePath();
    ctx.fill();
  }

  /**
   * Línea vertical central de orientación (lat = 0):
   * - Se corresponde 1:1 con la marca física central del transductor 3D y el eje central del haz 3D.
   * - Incluye flecha superior (▼), línea punteada con marcas de profundidad cada 1–2 cm
   *   y corchete sutil de confirmación cuando un vaso/nervio/cavidad queda centrado en el eje.
   */
  _drawCenterOrientationLine(
    ctx,
    {
      cx,
      topY,
      fieldX0,
      fieldW,
      fieldH,
      depthCm,
      scaleX,
      scaleY,
      sectorType,
      halfSpanCm,
      halfFootprint,
      apertureDeg,
      sliced,
      hoveredId,
    }
  ) {
    const isHighlighted = hoveredId === "probe_centerline";
    const tickStep = depthCm <= 7 ? 1 : depthCm <= 14 ? 2 : 4;
    const xLine = Math.round(cx) + 0.5;

    ctx.save();
    this._traceSectorBorder(
      ctx,
      sectorType,
      cx,
      topY,
      halfSpanCm,
      halfFootprint,
      depthCm,
      apertureDeg,
      scaleX,
      scaleY,
      fieldX0,
      fieldW,
      fieldH
    );
    ctx.clip();

    // 1. Halo oscuro sutil para legibilidad incluso sobre tejidos hiperecoicos (fascia/hueso)
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(2, 6, 12, 0.62)";
    ctx.lineWidth = isHighlighted ? 3.2 : 2.4;
    ctx.beginPath();
    ctx.moveTo(xLine, topY + 4);
    ctx.lineTo(xLine, topY + fieldH - 2);
    ctx.stroke();

    // 2. Línea vertical central punteada cian clínica
    ctx.strokeStyle = isHighlighted ? "rgba(165, 243, 252, 0.96)" : "rgba(56, 232, 245, 0.78)";
    ctx.lineWidth = isHighlighted ? 1.55 : 1.15;
    ctx.beginPath();
    ctx.moveTo(xLine, topY + 4);
    ctx.lineTo(xLine, topY + fieldH - 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. Marcas de profundidad (ticks) cada 1 cm (o 2/4 cm en profundidad cardíaca)
    for (let d = tickStep; d < depthCm - 0.15; d += tickStep) {
      const y = Math.round(topY + d * scaleY) + 0.5;
      if (y > topY + fieldH - 3) break;
      const halfTick = d % (tickStep * 2) === 0 ? 5.2 : 3.4;
      ctx.strokeStyle = "rgba(2, 6, 12, 0.65)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(xLine - halfTick, y);
      ctx.lineTo(xLine + halfTick, y);
      ctx.stroke();

      ctx.strokeStyle = isHighlighted ? "rgba(207, 250, 254, 0.98)" : "rgba(125, 249, 255, 0.88)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(xLine - halfTick, y);
      ctx.lineTo(xLine + halfTick, y);
      ctx.stroke();
    }

    // 4. Indicador sutil de alineación cuando una estructura clave está centrada sobre lat = 0
    const IGNORE_CENTER_IDS = new Set([
      "skin", "subcutis", "phantom", "fascia_superficial", "fascia_deep",
      "aponeurosis", "muscle_bg", "pleura", "lungs", "pericardium",
    ]);
    const centerTolCm = depthCm > 10 ? 0.42 : 0.20;
    let lockedTarget = null;
    for (const item of sliced) {
      const id = item.structure?.id || "";
      if (IGNORE_CENTER_IDS.has(id) || id.startsWith("muscle_") || id.startsWith("fascia_")) continue;
      const [latCm, depCm] = item.centroid;
      if (depCm < 0.25 || depCm > depthCm - 0.2) continue;
      if (Math.abs(latCm) <= centerTolCm) {
        if (!lockedTarget || Math.abs(latCm) < Math.abs(lockedTarget.centroid[0])) {
          lockedTarget = item;
        }
      }
    }
    if (lockedTarget) {
      const ty = topY + lockedTarget.centroid[1] * scaleY;
      const br = 8.5;
      ctx.strokeStyle = "rgba(56, 232, 245, 0.92)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      // Pequeños corchetes horizontales [ + ] indicando estructura centrada
      ctx.moveTo(xLine - br - 3, ty - 4);
      ctx.lineTo(xLine - br, ty - 4);
      ctx.lineTo(xLine - br, ty + 4);
      ctx.lineTo(xLine - br - 3, ty + 4);
      ctx.moveTo(xLine + br + 3, ty - 4);
      ctx.lineTo(xLine + br, ty - 4);
      ctx.lineTo(xLine + br, ty + 4);
      ctx.lineTo(xLine + br + 3, ty + 4);
      ctx.stroke();
    }

    ctx.restore();

    // 5. Triángulo indicador superior central (▼) en la superficie de piel (correspondiente al centro del transductor 3D)
    ctx.save();
    const triY = topY + 1;
    ctx.fillStyle = isHighlighted ? "#a5f3fc" : "#38e8f5";
    ctx.strokeStyle = "#042f2e";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, triY + 7.2);
    ctx.lineTo(cx - 5.2, triY - 0.8);
    ctx.lineTo(cx + 5.2, triY - 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Intelligent non-occluding anatomical callouts:
   * - Places ALL text strictly OUTSIDE the active ultrasound beam in left/right black margin columns!
   * - Filters out structures outside the acoustic fan (zero floating labels in empty black air).
   * - Sorts each margin column top-to-bottom so leader lines NEVER cross each other.
   * - Supports two smart modes:
   *     * "margin": clean outer-margin callouts with ultra-thin elbow lines + hover/pin spotlight
   *     * "hover":  100% untouched clinical B-mode; reveals callout + contour ONLY on hover or click-pin!
   */
  _drawSmartMarginLabels(ctx, sliced, toPx, layout) {
    const {
      cssW, cx, topY, fieldH, scaleX, depthCm,
      sectorType, halfFootprint, halfAngRad,
      markerSide, compression01, tourniquet = false, hoveredId, pinnedIds, labelMode, colorDoppler,
    } = layout;

    const hasPins = Boolean(pinnedIds && pinnedIds.size > 0);
    const hasSpotlight = Boolean(hoveredId || hasPins);

    // Helper: acoustic fan half-width in cm at a given depth
    const fanHalfLatCm = (depCm) => {
      if (sectorType === "linear") return halfFootprint;
      if (sectorType === "curvilinear") return halfFootprint + Math.tan(halfAngRad) * depCm * 0.72;
      return Math.tan(halfAngRad) * Math.max(0.2, depCm);
    };

    const rankLabel = (id) => (CRITICAL_LABEL_IDS.has(id) ? 0 : SECONDARY_LABEL_IDS.has(id) ? 1 : 2);
    const WALL_CLUTTER_IDS = new Set(["ribs", "costal_cartilage", "sternum"]);

    // 1. Collect eligible structures genuinely INSIDE the active acoustic beam
    const candidates = [];
    const seen = new Set();
    const sortedSlices = [...sliced].sort((a, b) => rankLabel(a.structure.id) - rankLabel(b.structure.id));

    for (const item of sortedSlices) {
      const s = item.structure;
      if (SKIP_LABEL_IDS.has(s.id) || seen.has(s.shortLabel)) continue;

      const isHov = hoveredId && hoveredId === s.id;
      const isPin = hasPins && pinnedIds.has(s.id);

      // In "hover" (Puntero) mode, ONLY show hovered or user-pinned structures!
      if (labelMode === "hover" && !isHov && !isPin) continue;

      const [latCm, depCm] = item.centroid;
      const maxLat = fanHalfLatCm(depCm);
      // Strictly reject structures outside the actual beam triangle/box (e.g. off-sector VCS)
      if (!isHov && !isPin) {
        if (depCm < 0.25 || depCm > depthCm * 0.97) continue;
        if (Math.abs(latCm) > maxLat * 0.96 + 0.15) continue;
      }

      const [ax, ay] = toPx(latCm, depCm);
      if (ay < topY + 12 || ay > topY + fieldH - 8) continue;

      seen.add(s.shortLabel);
      candidates.push({
        item,
        s,
        ax,
        ay,
        latCm,
        depCm,
        isHov,
        isPin,
        priority: isHov ? -2 : isPin ? -1 : WALL_CLUTTER_IDS.has(s.id) ? 3 : rankLabel(s.id),
      });
    }

    if (!candidates.length) return;

    // 2. Cap clutter in "margin" mode to the most clinically valuable structures (max 9, always keeping hover/pins)
    candidates.sort((a, b) => a.priority - b.priority);
    const maxLabels = cssW < 380 ? 7 : 9;
    const chosen = labelMode === "hover" ? candidates : candidates.slice(0, maxLabels);

    // 3. Split cleanly into Left and Right margin columns (sorted top-to-bottom -> ZERO crossed lines!)
    const leftCol = [];
    const rightCol = [];
    for (const c of chosen) {
      if (c.ax < cx - 2) leftCol.push(c);
      else rightCol.push(c);
    }
    // Gentle rebalance only if one side is overcrowded and the other has plenty of room
    if (leftCol.length > 5 && rightCol.length < 3) {
      leftCol.sort((a, b) => b.ax - a.ax);
      rightCol.push(leftCol.shift());
    } else if (rightCol.length > 5 && leftCol.length < 3) {
      rightCol.sort((a, b) => a.ax - b.ax);
      leftCol.push(rightCol.shift());
    }
    leftCol.sort((a, b) => a.ay - b.ay);
    rightCol.sort((a, b) => a.ay - b.ay);

    ctx.font = '600 9.5px "Inter", system-ui, sans-serif';
    ctx.textBaseline = "middle";

    const relaxColumn = (col, isRight) => {
      if (!col.length) return;
      const notchOnSide = (isRight && markerSide === "right") || (!isRight && markerSide === "left");
      const dopplerOnLeft = !isRight && colorDoppler;
      const minY = topY + (notchOnSide ? 32 : 18);
      const maxY = topY + fieldH - 12;
      const minGap = 15.5;

      for (const c of col) {
        c.ly = clamp(c.ay, minY, maxY);
      }
      for (let i = 1; i < col.length; i++) {
        if (col[i].ly < col[i - 1].ly + minGap) {
          col[i].ly = col[i - 1].ly + minGap;
        }
      }
      if (col[col.length - 1].ly > maxY) {
        col[col.length - 1].ly = maxY;
        for (let i = col.length - 2; i >= 0; i--) {
          if (col[i].ly > col[i + 1].ly - minGap) {
            col[i].ly = Math.max(minY, col[i + 1].ly - minGap);
          }
        }
      }
      for (const c of col) {
        c.marginMinX = dopplerOnLeft ? 28 : 5;
      }
    };

    relaxColumn(leftCol, false);
    relaxColumn(rightCol, true);

    const drawColumn = (col, isRight) => {
      const rightEdgeLimit = cssW - 35;
      for (const c of col) {
        const { s, ax, ay, ly, isHov, isPin } = c;
        const colapThresh =
          s.group === "superficial_veins"
            ? (tourniquet ? 0.78 : 0.52)
            : (tourniquet ? 0.84 : 0.74);
        const label =
          s.compressibleVein && compression01 > colapThresh
            ? `${s.shortLabel} (Colap.)`
            : s.shortLabel;
        const textW = ctx.measureText(label).width;
        const padX = 5;
        const pillW = textW + padX * 2 + 5;
        const pillH = 14;

        const depAtLy = Math.max(0.3, (ly - topY) / Math.max(1, layout.scaleY));
        const halfFanPx = fanHalfLatCm(depAtLy) * scaleX;
        const sectorEdgeX = isRight ? cx + halfFanPx : cx - halfFanPx;

        let tx, elbowX, pillX0;
        if (isRight) {
          const preferredX = Math.max(sectorEdgeX + 8, cx + 28);
          const clampedX = Math.min(preferredX, rightEdgeLimit - pillW);
          pillX0 = Math.max(cx + 12, clampedX);
          tx = pillX0 + 8;
          elbowX = Math.min(pillX0 - 4, Math.max(ax + 6, sectorEdgeX + 3));
        } else {
          const preferredRight = Math.min(sectorEdgeX - 8, cx - 28);
          const clampedLeft = Math.max(c.marginMinX, preferredRight - pillW);
          pillX0 = Math.min(cx - 12 - pillW, clampedLeft);
          tx = pillX0 + pillW - 8;
          elbowX = Math.max(pillX0 + pillW + 4, Math.min(ax - 6, sectorEdgeX - 3));
        }

        const dimmed = hasSpotlight && !isHov && !isPin;
        const baseColor =
          isHov ? "#2dd4bf"
          : isPin ? "#fbbf24"
          : s.pulsatileArtery ? "#f87171"
          : s.compressibleVein ? "#60a5fa"
          : s.isNerve ? "#facc15"
          : s.isTendon ? "#e2e8f0"
          : s.acousticShadow ? "#fde68a"
          : "#cbd5e1";

        const lineAlpha = isHov ? 0.96 : isPin ? 0.88 : dimmed ? 0.14 : 0.44;
        const dotAlpha = isHov ? 1.0 : isPin ? 0.95 : dimmed ? 0.22 : 0.72;
        const textAlpha = isHov || isPin ? 1.0 : dimmed ? 0.34 : 0.90;

        // 1. Delicate 2-segment elbow leader line
        const lineEndX = isRight ? pillX0 - 2 : pillX0 + pillW + 2;
        ctx.save();
        ctx.globalAlpha = lineAlpha;
        ctx.strokeStyle = baseColor;
        ctx.lineWidth = isHov || isPin ? 1.25 : 0.85;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(elbowX, ly);
        ctx.lineTo(lineEndX, ly);
        ctx.stroke();

        // 2. Tiny subtle target pinpoint on exact structure centroid
        ctx.globalAlpha = dotAlpha;
        ctx.fillStyle = "rgba(4, 7, 11, 0.85)";
        ctx.beginPath();
        ctx.arc(ax, ay, isHov || isPin ? 3.4 : 2.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = baseColor;
        ctx.beginPath();
        ctx.arc(ax, ay, isHov || isPin ? 2.4 : 1.8, 0, Math.PI * 2);
        ctx.fill();

        // 3. Borderless dark-glass micro-label in the black outer margin
        ctx.globalAlpha = textAlpha;
        ctx.fillStyle = isHov || isPin ? "rgba(8, 13, 20, 0.94)" : "rgba(4, 7, 11, 0.76)";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(pillX0, ly - pillH * 0.5, pillW, pillH, 3);
        else ctx.rect(pillX0, ly - pillH * 0.5, pillW, pillH);
        ctx.fill();

        if (isHov || isPin) {
          ctx.strokeStyle = baseColor;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }

        const indX = isRight ? pillX0 + 4 : pillX0 + pillW - 4;
        ctx.fillStyle = baseColor;
        ctx.beginPath();
        ctx.arc(indX, ly, 1.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isHov ? "#5eead4" : isPin ? "#fde68a" : "#e2e8f0";
        ctx.textAlign = isRight ? "left" : "right";
        ctx.fillText(label, tx, ly + 0.5);
        ctx.restore();

        this._lastLabelHits.push({
          id: s.id,
          structure: s,
          x0: pillX0 - 2,
          y0: ly - pillH * 0.5 - 2,
          x1: pillX0 + pillW + 2,
          y1: ly + pillH * 0.5 + 2,
        });
      }
    };

    drawColumn(leftCol, false);
    drawColumn(rightCol, true);
  }

  /** Detect whether pointer is over the right-edge interactive Focus Carat / Depth Ruler. */
  hitTestFocusRuler(cssX, cssY) {
    if (!this.lastTransform) return null;
    const { cssW, topY, fieldH, depthCm, scaleY } = this.lastTransform;
    if (cssX >= cssW - 32 && cssY >= topY - 8 && cssY <= topY + fieldH + 8) {
      return clamp((cssY - topY) / Math.max(1, scaleY), 0.5, Math.max(0.8, depthCm - 0.4));
    }
    return null;
  }

  /** Detect which 2D structure (or outer-margin label!) is under the cursor for hover & click-to-pin. */
  pickAtCss(cssX, cssY) {
    if (this._lastLabelHits && this._lastLabelHits.length) {
      for (const h of this._lastLabelHits) {
        if (cssX >= h.x0 && cssX <= h.x1 && cssY >= h.y0 && cssY <= h.y1) {
          return h.structure;
        }
      }
    }

    if (!this.lastTransform || !this.lastSlices.length) return null;
    const { cx, topY, scaleX, scaleY, lateralSign } = this.lastTransform;
    const latCm = ((cssX - cx) / scaleX) * lateralSign;
    const depCm = (cssY - topY) / scaleY;

    let best = null;
    let bestDist = 1.6;
    for (const item of this.lastSlices) {
      const s = item.structure;
      if (s.id === "skin" || s.id === "right_hand" || s.id === "phantom") continue;
      const d = Math.hypot(item.centroid[0] - latCm, item.centroid[1] - depCm);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }
}

/**
 * Real-Time Clinical B-Mode & Color Doppler Ultrasound Engine.
 * Portable ES Module (Zero Eco Corazón dependencies, pure Canvas2D).
 *
 * Pipeline:
 *   1. 3D Mesh Plane Slicing -> 2D Segments & Closed Loops (zero-GC)
 *   2. Even-Odd Scanline Tissue Rasterization + Specular Interface Splatting
 *   3. Beam-Space (ray, sample) A-Line Propagation:
 *      - Real MRayl Fresnel interfaces & lateral edge refraction shadowing
 *      - Depth & frequency attenuation (dB/cm·MHz) -> natural Posterior Acoustic Enhancement
 *      - Cortical bone shadowing & Pleural A-line reverberations
 *      - Coherent Rayleigh speckle & anatomical echotextures (Fat lobules, Starry-Night vs Long-Axis Muscle,
 *        Honeycomb Nerve, Anisotropic Tendon, Intima-Media Vessel Walls, Myocardium/Liver)
 *   4. Depth-Dependent Lateral PSF Shaping driven by Focus Zone
 *   5. 3-Band TGC (Near/Mid/Far) + Gain + Logarithmic Compression (Dynamic Range dB)
 *   6. Cached Scan Conversion -> Chroma/Tint LUT + Color Doppler BART (Aliasing & Venous Cutoff)
 *   7. High-DPI Clinical HUD, Depth Ruler, Focus Carat, Doppler Bar & Smart Leader-Line Labels
 */

import {
  clamp,
  smoothstep,
  getTransducerProfile,
  computePsfAtDepth,
  classifyStructureMaterial,
  ACOUSTIC_MATERIALS,
  fresnelReflectionAmp,
  twoWayAttenuationFactor,
  computeAnisotropyFactor,
  evaluateTgc3Band,
  compressRfLog,
  buildRayleighSpeckleField,
  getChromaLut,
  evaluateColorDoppler,
  computeAcousticTelemetry,
} from "./acoustic-physics.mjs?v=20261219c";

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
]);

const CRITICAL_LABEL_IDS = new Set([
  "brachial_a", "radial_a", "ulnar_a",
  "median_cubital_v", "cephalic_v", "basilic_v", "median_antebrachial_v",
  "median_n", "ulnar_n", "radial_n", "biceps_tendon",
  "humerus", "radius", "ulna",
  "lv", "rv", "septum", "la", "ra", "mitral", "aortic_valve", "tricuspid", "coronary_sinus", "moderator_band",
]);

const SECONDARY_LABEL_IDS = new Set([
  "deep_veins", "biceps_m", "brachialis_m", "brachioradialis_m",
  "pronator_teres_m", "flexor_sup_m", "flexor_deep_m", "fcu_m", "flexor_tendons",
  "diaphragm", "pericardium", "liver", "ribs", "sternum", "lungs", "aorta", "ivc",
]);

// =============================================================================
// REAL B-MODE & COLOR DOPPLER ULTRASOUND ENGINE
// =============================================================================
export class BModeUltrasoundEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.lastSlices = [];
    this.lastTransform = null;

    // Coherent Rayleigh speckle LUT (128x128 tileable)
    this.speckleField = buildRayleighSpeckleField(128);

    // Offscreen scan-conversion canvas & pixel buffer
    this.bufW = 240;
    this.bufH = 192;
    this.offCanvas = document.createElement("canvas");
    this.offCanvas.width = this.bufW;
    this.offCanvas.height = this.bufH;
    this.offCtx = this.offCanvas.getContext("2d");
    this.offImg = this.offCtx.createImageData(this.bufW, this.bufH);

    // Acoustic tissue Cartesian lookup grid (fast scanline rasterization)
    this.gridW = 192;
    this.gridH = 160;
    const gridN = this.gridW * this.gridH;
    this.structIdGrid = new Int16Array(gridN);
    this.edgeAmpGrid = new Float32Array(gridN);
    this.edgeStructGrid = new Int16Array(gridN);
    this.edgeGrazeGrid = new Float32Array(gridN);

    // Beam-space (ray, sample) RF matrices (resized on demand)
    this.numRays = 0;
    this.numSamples = 0;
    this.rfBuf = new Float32Array(0);
    this.rfPsfBuf = new Float32Array(0);
    this.lumaBuf = new Float32Array(0);
    this.dopR = new Uint8Array(0);
    this.dopG = new Uint8Array(0);
    this.dopB = new Uint8Array(0);
    this.dopA = new Uint8Array(0);

    // Cached beam ray geometry & scan-conversion map
    this._beamCacheKey = "";
    this.rayLatCm = new Float32Array(0);
    this.rayDepCm = new Float32Array(0);
    this.rayDirX = new Float32Array(0);
    this.rayDirY = new Float32Array(0);

    this._scanCacheKey = "";
    this.scanPixIdx = new Int32Array(0);
    this.scanRayF = new Float32Array(0);
    this.scanSampF = new Float32Array(0);
    this.scanCount = 0;
  }

  _ensureBeamBuffers(numRays, numSamples) {
    if (this.numRays === numRays && this.numSamples === numSamples) return;
    this.numRays = numRays;
    this.numSamples = numSamples;
    const n = numRays * numSamples;
    this.rfBuf = new Float32Array(n);
    this.rfPsfBuf = new Float32Array(n);
    this.lumaBuf = new Float32Array(n);
    this.dopR = new Uint8Array(n);
    this.dopG = new Uint8Array(n);
    this.dopB = new Uint8Array(n);
    this.dopA = new Uint8Array(n);
    this.rayLatCm = new Float32Array(n);
    this.rayDepCm = new Float32Array(n);
    this.rayDirX = new Float32Array(numRays);
    this.rayDirY = new Float32Array(numRays);
    this._beamCacheKey = "";
  }

  _ensureOffscreenSize(targetW, targetH) {
    const w = clamp(Math.round(targetW), 176, 304);
    const h = clamp(Math.round(targetH), 144, 240);
    if (this.bufW === w && this.bufH === h) return;
    this.bufW = w;
    this.bufH = h;
    this.offCanvas.width = w;
    this.offCanvas.height = h;
    this.offImg = this.offCtx.createImageData(w, h);
    this._scanCacheKey = "";
  }

  /**
   * Build cached (ray, sample) physical coordinates AND cached scan-conversion mapping
   * from offscreen Cartesian pixels -> (rayF, sampleF).
   */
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
        const u = (r + 0.5) / numRays; // 0..1 across probe field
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
          // Phased Array fan from origin (0, 0)
          const ang = -halfAng + u * (halfAng * 2);
          dx = Math.sin(ang);
          dy = Math.cos(ang);
          rx0 = 0;
          ry0 = 0;
        }
        this.rayDirX[r] = dx;
        this.rayDirY[r] = dy;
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
          // Screen-x mapped back into anatomical lateral cm (respecting markerSide!)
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
   * Even-odd scanline rasterizer for all loops of a sliced structure into structIdGrid.
   * Handles annular heart chambers (epicardium + endocardium) without filling blood cavities!
   */
  _rasterizeStructureLoops(loops, structIndex, minLat, invSpanLat, invDepth) {
    const gw = this.gridW;
    const gh = this.gridH;
    const grid = this.structIdGrid;

    // Collect vertical bounds across all loops of this structure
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
      // Fast insertion sort (typically 2-6 intersections)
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
   * Splat all sliced segments into specular interface & lateral edge-refraction grids.
   */
  _splatSegments(segs, structIndex, mat, structure, minLat, invSpanLat, invDepth, sectorType, tiltDeg, rockDeg) {
    const gw = this.gridW;
    const gh = this.gridH;
    const ampGrid = this.edgeAmpGrid;
    const idGrid = this.edgeStructGrid;
    const grazeGrid = this.edgeGrazeGrid;

    const aniso = computeAnisotropyFactor(mat, tiltDeg, rockDeg);
    const baseWall = (structure.wallEchogenicity ?? mat.wallSpecular ?? 0.72) * aniso;
    const isBoneOrAir = mat.isBone || mat.isAir;
    const isVesselWall = Boolean(structure.hollowLumen) || mat.id === "cardiac_wall";

    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      const gx0 = (seg.ax - minLat) * invSpanLat * gw;
      const gy0 = seg.ay * invDepth * gh;
      const gx1 = (seg.bx - minLat) * invSpanLat * gw;
      const gy1 = seg.by * invDepth * gh;

      // Incidence angle against local ultrasound ray
      let rdx = 0, rdy = 1;
      if (sectorType !== "linear") {
        const midLat = (seg.ax + seg.bx) * 0.5;
        const midDep = Math.max(0.25, (seg.ay + seg.by) * 0.5);
        const invL = 1 / Math.hypot(midLat, midDep);
        rdx = midLat * invL;
        rdy = midDep * invL;
      }
      const cosInc = Math.min(1, Math.abs(seg.nx * rdx + seg.ny * rdy));
      // Specular Fresnel directivity: perpendicular walls shine brightest
      const spec = isBoneOrAir
        ? 0.55 + 0.45 * Math.pow(cosInc, 0.9)
        : 0.22 + 0.78 * Math.pow(cosInc, 1.75);
      // Intima-media double highlight boost on perpendicular vessel walls
      const intimaBoost = isVesselWall && cosInc > 0.62 ? 1.24 : 1.0;
      const amp = baseWall * spec * intimaBoost;

      // Grazing incidence on curved vessel/cyst lateral walls -> lateral edge refraction shadow!
      const graze = isVesselWall && cosInc < 0.36 ? (0.36 - cosInc) / 0.36 : 0;

      const steps = Math.max(1, Math.ceil(Math.hypot(gx1 - gx0, gy1 - gy0) * 1.4));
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
        // Cortical bone / pleural lines & anterior intima-media get slight axial thickness (1 px neighbor)
        if ((isBoneOrAir || (isVesselWall && cosInc > 0.72)) && gy + 1 < gh) {
          const idx2 = (gy + 1) * gw + gx;
          const amp2 = amp * (isBoneOrAir ? 0.85 : 0.48);
          if (amp2 > ampGrid[idx2]) {
            ampGrid[idx2] = amp2;
            idGrid[idx2] = structIndex;
          }
        }
      }
    }
  }

  /**
   * Evaluate authentic anatomical tissue echotexture at physical coordinates (latCm, depCm).
   */
  _evalTissueEchotexture(mat, structItem, latCm, depCm, rayleigh, longAxisBlend, anisoFactor) {
    const tex = mat.texture;
    if (tex === "lumen") {
      // Anechoic blood lumen: near-zero backscatter (tiny speckle floor only visible if Gain is cranked up!)
      return 0.012 * rayleigh;
    }

    if (tex === "fat") {
      // Subcutaneous fat: hypoechoic oval lobules + curved bright fibrous connective septa!
      const lobule = valueNoise2D(latCm * 2.8 + 4.1, depCm * 5.2 + 1.7);
      const septumWave = Math.sin(depCm * 14.5 + Math.sin(latCm * 2.4) * 1.6);
      const septum = septumWave > 0.88 ? ((septumWave - 0.88) / 0.12) * 0.42 : 0;
      const base = (0.14 + 0.16 * lobule + septum) * rayleigh;
      return base;
    }

    if (tex === "muscle") {
      // Skeletal muscle:
      // Short-axis (longAxisBlend ~ 0): "cielo estrellado / starry night" hypoechoic myofibers + bright perimysial flecks!
      // Long-axis (longAxisBlend -> 1): parallel/oblique pennate fibrillar bands!
      const fine = valueNoise2D(latCm * 6.5 + 13.2, depCm * 7.8 - 5.1);
      const fleckCell = hash2Fast(Math.floor(latCm * 16 + 200), Math.floor(depCm * 18 + 200));
      const starryFleck = fleckCell > 0.905 ? ((fleckCell - 0.905) / 0.095) * 0.58 : 0;
      const shortAxisVal = 0.18 + 0.14 * fine + starryFleck;

      // Long-axis pennate fibrillar striation (oblique parallel perimysial sheets)
      const fiberPhase = Math.sin((depCm * 17.0 + latCm * 4.2) + valueNoise2D(latCm * 2.2, depCm * 2.5) * 1.4);
      const fibril = fiberPhase > 0.55 ? ((fiberPhase - 0.55) / 0.45) * 0.48 : 0;
      const longAxisVal = 0.20 + 0.12 * fine + fibril;

      const blended = shortAxisVal * (1 - longAxisBlend) + longAxisVal * longAxisBlend;
      return blended * rayleigh * anisoFactor;
    }

    if (tex === "tendon") {
      // Dense hyperechoic fibrillar tendon — strongly modulated by Tilt anisotropy!
      const stria = 0.5 + 0.5 * Math.sin(depCm * 24.0 + latCm * 3.5);
      const base = (0.58 + 0.34 * stria) * (0.65 + 0.35 * rayleigh) * anisoFactor;
      return base;
    }

    if (tex === "nerve") {
      // Peripheral nerve: classic "honeycomb / panal de abeja"!
      // Hyperechoic epineurium/perineurium mesh surrounding dark hypoechoic rounded fascicles
      const cLat = structItem.centroid[0];
      const cDep = structItem.centroid[1];
      const rx = (latCm - cLat) * 8.2;
      const ry = (depCm - cDep) * 10.5;
      // Hexagonal honeycomb lattice of dark fascicular pockets
      const gx = rx + 0.5 * Math.floor(ry);
      const fx = gx - Math.floor(gx) - 0.5;
      const fy = ry - Math.floor(ry) - 0.5;
      const dFasc = Math.hypot(fx, fy);
      const isFascicleCore = dFasc < 0.28;
      const base = isFascicleCore ? 0.14 : 0.72 + 0.20 * (1 - smoothstep(0.28, 0.48, dFasc));
      return base * (0.72 + 0.28 * rayleigh) * anisoFactor;
    }

    if (tex === "fibrous") {
      return 0.78 * (0.7 + 0.3 * rayleigh) * anisoFactor;
    }

    if (tex === "parenchyma") {
      const baseEcho = structItem.structure.echogenicity ?? mat.backscatter;
      return baseEcho * 0.88 * rayleigh;
    }

    if (tex === "myocardium") {
      const baseEcho = structItem.structure.echogenicity ?? mat.backscatter;
      const grain = 0.84 + 0.16 * valueNoise2D(latCm * 4.5, depCm * 5.0);
      return baseEcho * 0.92 * grain * rayleigh * anisoFactor;
    }

    return (structItem.structure.echogenicity ?? mat.backscatter) * 0.75 * rayleigh;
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
    isFrozen = false,
    compression01 = 0,
    hoveredId = null,
    // New real ultrasound console parameters (all with clinical defaults)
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
  }) {
    const canvas = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Math.max(240, canvas.clientWidth || 380);
    const cssH = Math.max(180, canvas.clientHeight || 280);
    if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Pure clinical ultrasound bezel background
    ctx.fillStyle = "#030508";
    ctx.fillRect(0, 0, cssW, cssH);

    const profile = getTransducerProfile(probeSpec);
    const sectorType = probeSpec.sectorType || "linear";
    const effFocusCm = clamp(
      focusCm == null ? depthCm * profile.defaultFocusRatio : focusCm,
      0.5,
      Math.max(0.8, depthCm - 0.4)
    );

    // Responsive margins maximizing usable B-mode area (zero wasted black margins on Linear!)
    const padTop = 28;
    const padBot = 19;
    const padLeft = colorDoppler ? 22 : 8;
    const padRight = 28; // Depth ruler + Focus carat
    const drawW = Math.max(150, cssW - padLeft - padRight);
    const drawH = Math.max(110, cssH - padTop - padBot);

    const halfFootprint = probeSpec.footprintWidthCm * 0.5;
    let halfSpanCm;
    let viewHalfLatCm;
    let scaleX;
    let scaleY;

    if (sectorType === "linear") {
      // Full-width isotropic linear field for Right Arm (Labs 1-2): uses 100% of drawW with 1:1 circularity!
      scaleY = drawH / depthCm;
      const isoHalfCm = (drawW / scaleY) * 0.5;
      halfSpanCm = clamp(isoHalfCm, halfFootprint, 4.75);
      viewHalfLatCm = halfSpanCm;
      scaleX = drawW / (halfSpanCm * 2);
      // Keep aspect near-isotropic if monitor is ultra-wide
      if (scaleX > scaleY * 1.15) {
        scaleX = scaleY * 1.15;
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
    };

    // 1. SLICE ALL VISIBLE 3D MESHES AGAINST PROBE PLANE
    const sliced = [];
    for (const s of structures) {
      if (!s.visible || !s.mesh) continue;
      const segs = sliceMeshTo2DSegments(s.mesh, pose, depthCm);
      if (!segs.length) continue;
      const loops = OPEN_SHEET_IDS.has(s.id) ? [] : chainSegments(segs);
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
      const mat = classifyStructureMaterial(s);
      sliced.push({
        structure: s,
        material: mat,
        segs,
        loops,
        centroid: [sx / Math.max(1, n), sy / Math.max(1, n)],
        bounds2D: { minLat, maxLat, minDep, maxDep },
        radLat: Math.max(0.14, (maxLat - minLat) * 0.5),
        radDep: Math.max(0.14, (maxDep - minDep) * 0.5),
      });
    }

    // Anatomical draw priority: skin/fat -> muscles -> parenchyma/myocardium -> tendons -> nerves -> blood vessels -> thin fascia/valves -> bone/air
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

    // 2. RASTERIZE SLICED STRUCTURES INTO ACOUSTIC MATERIAL & INTERFACE GRIDS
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

    // 3. PREPARE BEAM-SPACE BUFFERS & CACHED SCAN CONVERSION
    const numRays = profile.numRays;
    const numSamples = profile.numSamples;
    this._ensureBeamBuffers(numRays, numSamples);
    this._ensureOffscreenSize(Math.min(288, fieldW * 0.85), Math.min(224, fieldH * 0.85));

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

    // 4. TRUE TOP-TO-BOTTOM A-LINE ACOUSTIC PROPAGATION (RAY BY RAY)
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

    const spSize = this.speckleField.size;
    const spMask = this.speckleField.mask;
    const spData = this.speckleField.data;
    const spLatScale = profile.speckleScaleLat * 14.0;
    const spAxScale = profile.speckleScaleAx * 16.0;

    // Long-axis vs Short-axis muscle texture blend from Rotate angle!
    const rotRad = (rotateDeg * Math.PI) / 180;
    const longAxisBlend = Math.abs(Math.sin(rotRad));
    const deltaDepCm = depthCm / numSamples;
    const refAtten = twoWayAttenuationFactor(0.66, profile.freqMhz, deltaDepCm);

    // Precompute per-structure anisotropy & material tables
    const nStruct = sliced.length;
    const structAniso = new Float32Array(nStruct);
    for (let i = 0; i < nStruct; i++) {
      structAniso[i] = computeAnisotropyFactor(sliced[i].material, tiltDeg, rockDeg);
    }

    let shadowedRays = 0;
    const hasSkinOrSoftBg = sectorType === "linear";
    const bgMat = ACOUSTIC_MATERIALS.background_soft;

    // Precompute per-depth PSF focal gain and TGC
    const depthTgc = new Float32Array(numSamples);
    const depthBlur = new Float32Array(numSamples);
    for (let s = 0; s < numSamples; s++) {
      const dCm = ((s + 0.5) / numSamples) * depthCm;
      const psf = computePsfAtDepth(dCm, effFocusCm, profile);
      const tgc = evaluateTgc3Band(dCm, depthCm, { tgcNear, tgcMid, tgcFar });
      depthTgc[s] = tgc * psf.focalGain;
      depthBlur[s] = psf.blurAmount;
    }

    for (let r = 0; r < numRays; r++) {
      const base = r * numSamples;
      let rayEnergy = 1.0;
      let refEnergy = 1.0; // Reference soft-tissue ray energy to compute genuine relative enhancement!
      let prevIdx = -1;
      let prevZ = bgMat.Z;
      let inBoneShadow = false;
      let inAirShadow = false;
      let pleuralDepthCm = -1;
      let rayShadowCounted = false;

      for (let s = 0; s < numSamples; s++) {
        const k = base + s;
        const latCm = this.rayLatCm[k];
        const depCm = this.rayDepCm[k];

        const gx = Math.floor((latCm - minGridLat) * invSpanLat * gw);
        const gy = Math.floor(depCm * invDepth * gh);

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

        // Sample coherent Rayleigh speckle tied to physical probe-beam coordinates
        const spX = Math.floor(r * profile.speckleScaleLat * 0.92 + (latCm + 12) * spLatScale * 0.12) & spMask;
        const spY = Math.floor(s * profile.speckleScaleAx * 0.92 + depCm * spAxScale * 0.14) & spMask;
        const rayleigh = spData[(spY << 7) | spX];

        // Edge refraction shadow along lateral walls of curved vessels/chambers
        if (graze > 0.25 && !inBoneShadow && !inAirShadow) {
          rayEnergy *= 1 - 0.14 * graze;
        }

        // Handle active cortical bone shadow or pleural air curtain + A-lines!
        if (inBoneShadow) {
          rfBuf[k] = 0.008 * rayleigh;
          continue;
        }
        if (inAirShadow) {
          // Dirty gray air shadow behind pleura + authentic horizontal A-Line reverberations at 2d, 3d, 4d!
          let airSignal = 0.10 * rayleigh * Math.exp(-0.08 * Math.max(0, depCm - pleuralDepthCm));
          if (pleuralDepthCm > 0.35) {
            const mult = depCm / pleuralDepthCm;
            const nearestK = Math.round(mult);
            if (nearestK >= 2 && nearestK <= 5) {
              const distToALineCm = Math.abs(depCm - nearestK * pleuralDepthCm);
              if (distToALineCm < 0.18) {
                const aLineEnv = Math.exp(-Math.pow(distToALineCm / 0.075, 2));
                const decay = Math.pow(0.56, nearestK - 1);
                airSignal += 1.05 * decay * aLineEnv * (0.78 + 0.22 * rayleigh);
              }
            }
          }
          rfBuf[k] = airSignal;
          continue;
        }

        // Check bone / lung air entry on either interior or edge hit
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
            rfBuf[k] = 1.68 * rayEnergy * (0.85 + 0.15 * rayleigh);
            inAirShadow = true;
          } else {
            // Blazing bright cortical anterior rim -> immediate jet-black acoustic shadow behind!
            rfBuf[k] = 1.72 * rayEnergy * (0.88 + 0.12 * rayleigh);
            inBoneShadow = true;
          }
          continue;
        }

        const curItem = curIdx >= 0 ? sliced[curIdx] : null;
        const curMat = curItem ? curItem.material : bgMat;

        // Genuine Fresnel impedance reflection at any tissue boundary transition
        let fresnelEcho = 0;
        if (curIdx !== prevIdx) {
          const rAmp = fresnelReflectionAmp(prevZ, curMat.Z);
          fresnelEcho = Math.pow(rAmp, 0.55) * 0.52;
          prevIdx = curIdx;
          prevZ = curMat.Z;
        }

        // Tissue interior echotexture + coherent Rayleigh speckle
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
          // Near-field skin/gel coupling band + soft ambient tissue in linear / dark blood pool in heart
          const nearRing = depCm < 0.28 ? (1 - depCm / 0.28) * 0.24 : 0;
          tissueEcho = (hasSkinOrSoftBg ? 0.055 : 0.024) * rayleigh + nearRing;
        }

        // Specular wall / intima-media / fascia / valve reflection
        const specEcho = edgeAmp > 0 ? edgeAmp * 0.92 * (0.78 + 0.22 * rayleigh) : 0;

        // Relative enhancement ratio (rayEnergy / refEnergy) gives genuine Posterior Acoustic Enhancement
        // behind anechoic blood vessels where alpha_blood << alpha_tissue!
        const enhancementBoost = clamp(rayEnergy / Math.max(0.05, refEnergy), 0.35, 1.55);
        // Subtle extra brightness behind vessels without blowing out speculars
        const effectiveEnergy = rayEnergy * (enhancementBoost > 1.03 ? 1 + (enhancementBoost - 1) * 0.72 : 1);

        rfBuf[k] = (tissueEcho + fresnelEcho + specEcho) * effectiveEnergy;

        // Color Doppler BART evaluation inside blood vessels (or hollow lumens)
        if (colorDoppler && curItem && curMat.isFluid && curMat.flowType) {
          const dx = (latCm - curItem.centroid[0]) / curItem.radLat;
          const dy = (depCm - curItem.centroid[1]) / curItem.radDep;
          const rNorm = Math.hypot(dx, dy);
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
            });
            if (dop) {
              dopR[k] = dop.r;
              dopG[k] = dop.g;
              dopB[k] = dop.b;
              dopA[k] = Math.round(dop.alpha * 255);
            }
          }
        }

        // Advance physical two-way attenuation along ray
        const stepAtten = twoWayAttenuationFactor(curMat.attenDbCmMhz, profile.freqMhz, deltaDepCm);
        rayEnergy *= stepAtten;
        refEnergy *= refAtten;
      }
    }

    // Lab 3 Cardiac Color Doppler flow inside heart cavities (blood pool surrounded by myocardial walls)
    if (colorDoppler && sectorType !== "linear") {
      this._injectCardiacCavityDoppler(sliced, cyclePhase, pulse01, tiltDeg, numRays, numSamples);
    }

    // 5. DEPTH-DEPENDENT LATERAL PSF SHAPING (SHARPEST AT FOCUS, BROADER IN FAR FIELD)
    const rfPsf = this.rfPsfBuf;
    const lumaBuf = this.lumaBuf;
    for (let s = 0; s < numSamples; s++) {
      const blur = depthBlur[s];
      const tgcScale = depthTgc[s];
      // Lateral blur weight: 0 at exact focus, smoothly increases away from focus
      const wSide = blur * 0.28;
      const wCenter = 1 - 2 * wSide;

      if (wSide < 0.015) {
        for (let r = 0; r < numRays; r++) {
          const idx = r * numSamples + s;
          rfPsf[idx] = rfBuf[idx];
          lumaBuf[idx] = compressRfLog(rfBuf[idx] * tgcScale, dynamicRangeDb, gain);
        }
      } else {
        for (let r = 0; r < numRays; r++) {
          const idx = r * numSamples + s;
          const rL = r > 0 ? idx - numSamples : idx;
          const rR = r < numRays - 1 ? idx + numSamples : idx;
          const val = rfBuf[rL] * wSide + rfBuf[idx] * wCenter + rfBuf[rR] * wSide;
          rfPsf[idx] = val;
          lumaBuf[idx] = compressRfLog(val * tgcScale, dynamicRangeDb, gain);
        }
      }
    }

    // 6. CACHED SCAN CONVERSION -> CHROMA/TINT LUT + COLOR DOPPLER COMPOSITE
    const data = this.offImg.data;
    data.fill(0);
    // Pure black alpha=255 outside sector
    for (let p = 3; p < data.length; p += 4) data[p] = 255;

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

      // Bilinear scan conversion from polar/beam space -> Cartesian screen pixel
      const v0 = lumaBuf[i00] + (lumaBuf[i00 + 1] - lumaBuf[i00]) * fs;
      const v1 = lumaBuf[i10] + (lumaBuf[i10 + 1] - lumaBuf[i10]) * fs;
      const luma = v0 + (v1 - v0) * fr;
      const lutIdx = (clamp((luma * 255 + 0.5) | 0, 0, 255)) * 3;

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

    // Draw scan-converted clinical B-mode image onto high-DPI display canvas
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(this.offCanvas, fieldX0, topY, fieldW, fieldH);
    ctx.restore();

    // Highlight hovered 2D structure softly if user hovers in monitor or 3D
    if (hoveredId) {
      const hItem = sliced.find((it) => it.structure.id === hoveredId);
      if (hItem) {
        ctx.save();
        ctx.strokeStyle = "rgba(45, 212, 191, 0.92)";
        ctx.lineWidth = 2.0;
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
    ctx.strokeStyle = "rgba(148, 163, 184, 0.24)";
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    // 8. SMART NON-OCCLUDING ANATOMICAL LABELS WITH LEADER LINES
    if (showLabels) {
      this._drawSmartLeaderLabels(ctx, sliced, toPx, {
        cssW,
        cssH,
        topY,
        fieldX0,
        fieldW,
        fieldH,
        markerSide,
        compression01,
        hoveredId,
        colorDoppler,
      });
    }

    // 9. ORIENTATION MARKER DOT (NOTCH)
    const markerX = markerSide === "right" ? fieldX0 + fieldW - 14 : fieldX0 + 14;
    const markerY = topY + 11;
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(markerX, markerY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 1.4;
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

    // 12. TOP CLINICAL HUD & BOTTOM ORIENTATION BAR (zero-collision measured layout!)
    const telemetry = computeAcousticTelemetry(depthCm, probeSpec, effFocusCm);
    const isNarrowHud = cssW < 385;
    ctx.font = isNarrowHud
      ? '600 9px ui-monospace, "JetBrains Mono", monospace'
      : '600 9.5px ui-monospace, "JetBrains Mono", monospace';
    ctx.textBaseline = "middle";

    // Determine right-aligned status badge first so left telemetry NEVER collides with it!
    let statusText = isNarrowHud ? "B-MODE" : "LIVE B-MODE";
    let statusColor = "#2dd4bf";
    if (isFrozen) {
      statusText = "❄ FROZEN";
      statusColor = "#38bdf8";
    } else if (shadowedRays > numRays * 0.22) {
      const hasLimbBone = sliced.some((it) => it.structure.id === "humerus" || it.structure.id === "radius" || it.structure.id === "ulna");
      const hasAir = sliced.some((it) => it.material.isAir);
      statusText = hasAir ? "A-LINES" : hasLimbBone ? "BONE SHADOW" : "RIB SHADOW";
      statusColor = "#fbbf24";
    } else if (colorDoppler) {
      statusText = cssW < 450 ? "CFM LIVE" : "COLOR DOPPLER";
      statusColor = "#f97316";
    }

    const statusW = ctx.measureText(statusText).width;
    const availLeftW = Math.max(80, cssW - statusW - 26);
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
    ctx.fillText(hudLeft, 8, 14);

    ctx.fillStyle = statusColor;
    ctx.textAlign = "right";
    ctx.fillText(statusText, cssW - 8, 14);

    // Bottom status line (Marker convention + active Tilt anisotropy / Rotation axis hint)
    ctx.font = isNarrowHud ? '500 9px "Inter", system-ui, sans-serif' : '500 9.5px "Inter", system-ui, sans-serif';
    ctx.fillStyle = "rgba(148, 163, 184, 0.82)";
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

    ctx.restore();

    return {
      shadowedPct: Math.round((shadowedRays / Math.max(1, numRays)) * 100),
      sliceCount: sliced.length,
      telemetry,
      focusCm: effFocusCm,
    };
  }

  _injectCardiacCavityDoppler(sliced, cyclePhase, pulse01, tiltDeg, numRays, numSamples) {
    const flowTargets = [];
    for (const item of sliced) {
      const id = item.structure.id;
      if (id === "lv" || id === "rv" || id === "la" || id === "ra" || id === "aorta" || id === "ivc") {
        flowTargets.push({
          id,
          lat: item.centroid[0],
          dep: item.centroid[1],
          rx: clamp(item.radLat * 0.58, 0.45, 2.2),
          ry: clamp(item.radDep * 0.58, 0.45, 2.2),
          flowType: id === "aorta" ? "artery" : id === "ivc" ? "vein" : "cardiac",
        });
      }
    }
    if (!flowTargets.length) return;

    const dopR = this.dopR;
    const dopG = this.dopG;
    const dopB = this.dopB;
    const dopA = this.dopA;
    const rfBuf = this.rfBuf;

    for (let r = 0; r < numRays; r++) {
      const base = r * numSamples;
      for (let s = 0; s < numSamples; s++) {
        const k = base + s;
        // Only paint Doppler inside low-echo blood cavity (not over bright myocardial wall!)
        if (dopA[k] > 0 || rfBuf[k] > 0.24) continue;
        const lat = this.rayLatCm[k];
        const dep = this.rayDepCm[k];
        for (let t = 0; t < flowTargets.length; t++) {
          const ft = flowTargets[t];
          const dx = (lat - ft.lat) / ft.rx;
          const dy = (dep - ft.dep) / ft.ry;
          const rn = Math.hypot(dx, dy);
          if (rn < 0.95) {
            const dop = evaluateColorDoppler({
              flowType: ft.flowType,
              rNorm: rn,
              cyclePhase,
              pulse01,
              compression01: 0,
              tiltDeg,
              nyquistCms: 54,
              structureId: ft.id,
            });
            if (dop) {
              dopR[k] = dop.r;
              dopG[k] = dop.g;
              dopB[k] = dop.b;
              dopA[k] = Math.round(dop.alpha * 225);
            }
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
    grad.addColorStop(0.0, "#fef08a"); // +Nyquist yellow
    grad.addColorStop(0.22, "#ef4444"); // Red toward
    grad.addColorStop(0.46, "#7f1d1d");
    grad.addColorStop(0.50, "#05070a"); // Baseline 0
    grad.addColorStop(0.54, "#1e3a8a");
    grad.addColorStop(0.78, "#2563eb"); // Blue away
    grad.addColorStop(1.0, "#38bdf8"); // -Nyquist cyan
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
    const rulerX = cssW - 5;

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
        ctx.fillStyle = "rgba(148, 163, 184, 0.78)";
        ctx.fillText(`${d}`, rulerX - 9, y);
      }
    }

    // Subtle 3-band TGC curve profile along the right edge when user adjusts TGC
    const tgcNonFlat = Math.abs(tgcNear - 1) > 0.03 || Math.abs(tgcMid - 1) > 0.03 || Math.abs(tgcFar - 1) > 0.03;
    if (tgcNonFlat) {
      ctx.save();
      ctx.strokeStyle = "rgba(98, 196, 166, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      const steps = 18;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const val = u <= 0.5
          ? tgcNear + (tgcMid - tgcNear) * smoothstep(0, 0.5, u)
          : tgcMid + (tgcFar - tgcMid) * smoothstep(0.5, 1, u);
        const x = cssW - 14 + clamp(val - 1, -0.6, 0.8) * 10;
        const y = topY + u * fieldH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Crisp clinical Focus Carat (◁) at focusCm on the right depth ruler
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
   * Smart non-occluding anatomical labels with crisp leader lines:
   * NEVER places a label pill on top of an artery, vein, nerve, or tendon!
   */
  _drawSmartLeaderLabels(ctx, sliced, toPx, layout) {
    const { cssW, topY, fieldX0, fieldW, fieldH, markerSide, compression01, hoveredId, colorDoppler } = layout;

    ctx.font = '600 9.5px "Inter", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // 1. Build protected anatomy exclusion zones (arteries, veins, nerves, tendons)
    const protectedZones = [];
    for (const item of sliced) {
      const s = item.structure;
      if (s.pulsatileArtery || s.compressibleVein || s.isNerve || s.isTendon) {
        const [x0, y0] = toPx(item.bounds2D.minLat, item.bounds2D.minDep);
        const [x1, y1] = toPx(item.bounds2D.maxLat, item.bounds2D.maxDep);
        const pad = 6;
        protectedZones.push({
          id: s.id,
          x0: Math.min(x0, x1) - pad,
          y0: Math.min(y0, y1) - pad,
          x1: Math.max(x0, x1) + pad,
          y1: Math.max(y0, y1) + pad,
        });
      }
    }

    // Reserve Notch badge + Doppler bar areas
    const placedBoxes = [
      markerSide === "right"
        ? { x0: fieldX0 + fieldW - 76, y0: topY, x1: fieldX0 + fieldW, y1: topY + 24 }
        : { x0: fieldX0, y0: topY, x1: fieldX0 + 76, y1: topY + 24 },
    ];
    if (colorDoppler) {
      placedBoxes.push({ x0: 0, y0: topY + 14, x1: 26, y1: topY + fieldH });
    }

    const rankLabel = (id) => (CRITICAL_LABEL_IDS.has(id) ? 0 : SECONDARY_LABEL_IDS.has(id) ? 1 : 2);
    const ordered = [...sliced].sort((a, b) => rankLabel(a.structure.id) - rankLabel(b.structure.id));

    const minX = Math.max(6, fieldX0 + 2);
    const maxX = Math.min(cssW - 28, fieldX0 + fieldW - 2);
    const minY = topY + 11;
    const maxY = topY + fieldH - 10;

    const boxesOverlap = (a, b) => !(a.x1 < b.x0 || a.x0 > b.x1 || a.y1 < b.y0 || a.y0 > b.y1);

    const drawn = new Set();
    const candidates = [
      // Radial ring of clean offset positions around the target (never centered directly on top of a vessel/nerve!)
      [0, -24], [0, 24],
      [-38, -20], [38, -20],
      [-38, 20], [38, 20],
      [-56, 0], [56, 0],
      [0, -40], [0, 40],
      [-58, -32], [58, -32],
      [-58, 32], [58, 32],
      [0, -56], [0, 56],
    ];

    for (const item of ordered) {
      const s = item.structure;
      if (SKIP_LABEL_IDS.has(s.id) || drawn.has(s.shortLabel)) continue;

      const [ax, ay] = toPx(item.centroid[0], item.centroid[1]);
      if (ax < fieldX0 - 4 || ax > fieldX0 + fieldW + 4 || ay < topY + 6 || ay > topY + fieldH - 4) continue;

      const label =
        s.compressibleVein && compression01 > 0.70
          ? `${s.shortLabel} (Colap.)`
          : s.shortLabel;
      const tw = ctx.measureText(label).width + 10;
      const th = 15;
      const isProtectedSelf = Boolean(s.pulsatileArtery || s.compressibleVein || s.isNerve || s.isTendon);
      const isCritical = CRITICAL_LABEL_IDS.has(s.id);

      // Muscles & large bones can sit on themselves if clean, whereas vessels/nerves/tendons MUST offset with a leader line!
      const offsetsToTry = isProtectedSelf
        ? candidates
        : [[0, 0], [0, -18], [0, 18], [-32, 0], [32, 0]];

      let bestPos = null;
      let bestScore = Infinity;

      for (let c = 0; c < offsetsToTry.length; c++) {
        const [ox, oy] = offsetsToTry[c];
        const cxLbl = clamp(ax + ox, minX + tw * 0.5, maxX - tw * 0.5);
        const cyLbl = clamp(ay + oy, minY + th * 0.5, maxY - th * 0.5);
        const box = {
          x0: cxLbl - tw * 0.5 - 2,
          y0: cyLbl - th * 0.5 - 2,
          x1: cxLbl + tw * 0.5 + 2,
          y1: cyLbl + th * 0.5 + 2,
        };

        // Never overlap any already-placed label pill
        if (placedBoxes.some((b) => boxesOverlap(box, b))) continue;

        // Heavy penalty for overlapping ANY protected artery, vein, nerve, or tendon!
        let hitsProtected = 0;
        for (let z = 0; z < protectedZones.length; z++) {
          if (boxesOverlap(box, protectedZones[z])) hitsProtected++;
        }
        if (hitsProtected > 0 && !isCritical) continue;

        const dist = Math.hypot(cxLbl - ax, cyLbl - ay);
        const score = hitsProtected * 10000 + dist + c * 2;
        if (score < bestScore) {
          bestScore = score;
          bestPos = { cxLbl, cyLbl, box, dist, hitsProtected };
          if (hitsProtected === 0 && dist < 34) break;
        }
      }

      if (!bestPos) continue;
      // Strict rule: never occlude arteries, veins, or nerves even for critical labels unless zero alternatives exist
      if (bestPos.hitsProtected > 0 && !isProtectedSelf) continue;

      placedBoxes.push(bestPos.box);
      drawn.add(s.shortLabel);

      const { cxLbl, cyLbl, dist } = bestPos;
      const accentColor =
        hoveredId === s.id ? "#2dd4bf"
        : s.pulsatileArtery ? "rgba(248, 113, 113, 0.85)"
        : s.compressibleVein ? "rgba(96, 165, 250, 0.85)"
        : s.isNerve ? "rgba(250, 204, 21, 0.88)"
        : s.isTendon ? "rgba(226, 232, 240, 0.78)"
        : "rgba(203, 213, 225, 0.45)";

      // Draw crisp thin leader line + anchor dot when label is offset from structure
      if (dist > 10) {
        const dx = cxLbl - ax;
        const dy = cyLbl - ay;
        const inv = 1 / Math.max(1, dist);
        // Stop leader line cleanly at edge of pill box
        const endX = cxLbl - dx * inv * Math.min(dist * 0.45, tw * 0.42);
        const endY = cyLbl - dy * inv * Math.min(dist * 0.45, th * 0.5);

        ctx.save();
        ctx.strokeStyle = "rgba(4, 7, 11, 0.78)";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        // Tiny crisp target dot right on the structure edge/center
        ctx.fillStyle = accentColor;
        ctx.beginPath();
        ctx.arc(ax, ay, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Label pill
      const rx = cxLbl - tw * 0.5;
      const ry = cyLbl - th * 0.5;
      ctx.fillStyle = "rgba(8, 11, 16, 0.86)";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(rx, ry, tw, th, 4);
      else ctx.rect(rx, ry, tw, th);
      ctx.fill();

      ctx.strokeStyle = accentColor;
      ctx.lineWidth = hoveredId === s.id ? 1.4 : 0.95;
      ctx.stroke();

      ctx.fillStyle =
        s.acousticShadow ? "#fde68a"
        : s.isNerve ? "#fef08a"
        : s.pulsatileArtery ? "#fecaca"
        : s.compressibleVein ? "#bfdbfe"
        : "#f1f5f9";
      ctx.fillText(label, cxLbl, cyLbl + 0.5);
    }
  }

  /** Detect whether pointer is over the right-edge interactive Focus Carat / Depth Ruler. */
  hitTestFocusRuler(cssX, cssY) {
    if (!this.lastTransform) return null;
    const { cssW, topY, fieldH, depthCm, scaleY } = this.lastTransform;
    if (cssX >= cssW - 30 && cssY >= topY - 8 && cssY <= topY + fieldH + 8) {
      return clamp((cssY - topY) / Math.max(1, scaleY), 0.5, Math.max(0.8, depthCm - 0.4));
    }
    return null;
  }

  /** Detect which 2D structure is under the mouse cursor for live educational hover tooltips. */
  pickAtCss(cssX, cssY) {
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

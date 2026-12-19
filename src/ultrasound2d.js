/**
 * Real-time 2D B-Mode Ultrasound Engine.
 * Slices live-deformed 3D meshes (Layer 1 Surface + Layer 2 Structures) against the active probe plane,
 * renders authentic probe geometries (Linear, Curvilinear, Phased Array),
 * simulates true posterior acoustic shadowing behind Ribs/Sternum/Trachea,
 * shows real-time venous collapse under Compress, and respects Screen Marker (LEFT vs RIGHT), Gain, and Depth.
 */

import { computeAcousticTiming } from "../lib/hemodynamics.mjs?v=20261218m";

function hash2(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = ((n ^ (n >>> 13)) >>> 0);
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function speckleNoise(x, y) {
  return (
    valueNoise(x * 7.5 + 11.3, y * 10.2 + 5.7) * 0.55 +
    valueNoise(x * 18.4 - 6.1, y * 22.0 + 19.4) * 0.32 +
    valueNoise(x * 3.1 + 2.2, y * 3.6 - 4.8) * 0.13
  );
}

// Reusable scratch typed array to eliminate per-frame Float32Array GC churn
let _scratchDists = new Float32Array(32768);

/**
 * Fast, zero-GC 3D plane-triangle intersection returning 2D scan-plane segments.
 */
function sliceMeshTo2DSegments(mesh, pose, maxDepthCm) {
  const pos = mesh.positions;
  const idx = mesh.indices;
  const vCount = (pos.length / 3) | 0;
  const ox = pose.origin[0], oy = pose.origin[1], oz = pose.origin[2];
  const nx = pose.planeNormal[0], ny = pose.planeNormal[1], nz = pose.planeNormal[2];

  // Fast AABB-to-plane rejection using center + half-extents (6 ops instead of 8 corner loops!)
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

    // Edge 0-1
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
    // Edge 1-2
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
    // Edge 2-0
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

/** Chain unordered 2D segments into closed loops using integer hash keys (zero string GC). */
function chainSegments(segs) {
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

export class UltrasoundMonitor2D {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.lastSlices = [];
    this.lastTransform = null;
    this.specklePatternCanvas = this.createSpeckleTile();
    this.musclePatternCanvas = this.createMuscleTile();
  }

  /** Pre-rendered "starry night" skeletal muscle ultrasound tile (hypoechoic myofibers + hyperechoic perimysial flecks). */
  createMuscleTile() {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(c.width, c.height);
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        // Hypoechoic muscle fiber base + fine granular speckle
        const coarse = valueNoise(x * 0.09 + 3.1, y * 0.11 + 8.4);
        const fine = valueNoise(x * 0.36 + 19.2, y * 0.42 - 4.7);
        let luma = 30 + coarse * 26 + fine * 18;
        // Occasional crisp hyperechoic perimysial fibroadipose flecks ("starry night" in transverse ultrasound!)
        const fleck = hash2(x >> 1, y >> 1);
        if (fleck > 0.935) luma += 82 * ((fleck - 0.935) / 0.065);
        const v = Math.floor(Math.max(12, Math.min(225, luma)));
        const idx = (y * c.width + x) * 4;
        img.data[idx] = v;
        img.data[idx + 1] = v;
        img.data[idx + 2] = Math.min(255, v + 3);
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // Fine bright curved fibroadipose perimysial septa lines
    ctx.strokeStyle = "rgba(215, 224, 232, 0.30)";
    ctx.lineWidth = 1.0;
    for (let i = 0; i < 16; i++) {
      const sx = hash2(i, 71) * 128;
      const sy = hash2(i, 193) * 128;
      const len = 8 + hash2(i, 317) * 14;
      const ang = (hash2(i, 509) - 0.5) * 0.7;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      ctx.stroke();
    }
    return c;
  }

  createSpeckleTile() {
    const c = document.createElement("canvas");
    c.width = 160;
    c.height = 160;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(c.width, c.height);
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const n = speckleNoise(x * 0.14, y * 0.19);
        const v = Math.floor(Math.max(0, Math.min(255, n * 255)));
        const idx = (y * c.width + x) * 4;
        img.data[idx] = v;
        img.data[idx + 1] = v;
        img.data[idx + 2] = v;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  /**
   * Render live B-mode ultrasound image for the active probe, layers, marker side, gain, and depth.
   */
  render({ structures, pose, probeSpec, depthCm, gain, markerSide, showLabels, isFrozen, compression01, hoveredId }) {
    const canvas = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Math.max(240, canvas.clientWidth || 380);
    const cssH = Math.max(200, canvas.clientHeight || 300);
    if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Pure black ultrasound CRT background
    ctx.fillStyle = "#04070a";
    ctx.fillRect(0, 0, cssW, cssH);

    const padTop = 34;
    const padBot = 24;
    const padSide = 26;
    const drawH = Math.max(120, cssH - padTop - padBot);
    const drawW = Math.max(140, cssW - padSide * 2);

    // Compute lateral span in cm for this probe type
    const halfFootprint = probeSpec.footprintWidthCm * 0.5;
    let maxHalfLatCm;
    if (probeSpec.sectorType === "linear") {
      maxHalfLatCm = halfFootprint;
    } else if (probeSpec.sectorType === "curvilinear") {
      const halfAng = ((probeSpec.apertureDeg * 0.5) * Math.PI) / 180;
      maxHalfLatCm = halfFootprint + Math.tan(halfAng) * depthCm * 0.65;
    } else {
      const halfAng = ((probeSpec.apertureDeg * 0.5) * Math.PI) / 180;
      maxHalfLatCm = Math.tan(halfAng) * depthCm;
    }

    const pxPerCmY = drawH / depthCm;
    const pxPerCmX = Math.min(pxPerCmY, drawW / Math.max(1.5, maxHalfLatCm * 2));
    const scale = pxPerCmX;
    const cx = cssW * 0.5;
    const topY = padTop;

    // Marker side convention:
    // +markDir = Notch side.
    // markerSide === "left"  -> +markDir maps to LEFT  (-X on screen) [Radiology / Vascular]
    // markerSide === "right" -> +markDir maps to RIGHT (+X on screen) [Cardiology]
    const lateralSign = markerSide === "right" ? 1 : -1;

    const toPx = (latCm, depCm) => [cx + latCm * lateralSign * scale, topY + depCm * scale];
    this.lastTransform = { cx, topY, scale, lateralSign, depthCm, cssW, cssH };

    // Build probe field-of-view clipping path
    const clipField = () => {
      ctx.beginPath();
      if (probeSpec.sectorType === "linear") {
        const x0 = cx - halfFootprint * scale;
        const w = halfFootprint * 2 * scale;
        const h = depthCm * scale;
        ctx.rect(x0, topY, w, h);
      } else if (probeSpec.sectorType === "curvilinear") {
        const halfAng = ((probeSpec.apertureDeg * 0.5) * Math.PI) / 180;
        const virtualR = halfFootprint / Math.max(0.15, Math.sin(halfAng));
        const arcCenterY = topY - virtualR * Math.cos(halfAng) * scale;
        const rInner = virtualR * scale;
        const rOuter = (virtualR + depthCm) * scale;
        ctx.arc(cx, arcCenterY, rOuter, Math.PI * 0.5 - halfAng, Math.PI * 0.5 + halfAng);
        ctx.arc(cx, arcCenterY, rInner, Math.PI * 0.5 + halfAng, Math.PI * 0.5 - halfAng, true);
        ctx.closePath();
      } else {
        const halfAng = ((probeSpec.apertureDeg * 0.5) * Math.PI) / 180;
        const r = depthCm * scale;
        ctx.moveTo(cx, topY);
        ctx.arc(cx, topY, r, Math.PI * 0.5 - halfAng, Math.PI * 0.5 + halfAng);
        ctx.closePath();
      }
    };

    // Slice all visible Layer 1 + Layer 2 meshes
    const sliced = [];
    for (const s of structures) {
      if (!s.visible || !s.mesh) continue;
      const segs = sliceMeshTo2DSegments(s.mesh, pose, depthCm);
      if (!segs.length) continue;
      const loops = chainSegments(segs);
      // Compute 2D centroid for labels & hover picking
      let sx = 0, sy = 0, n = 0;
      for (const seg of segs) {
        sx += seg.ax + seg.bx;
        sy += seg.ay + seg.by;
        n += 2;
      }
      sliced.push({
        structure: s,
        segs,
        loops,
        centroid: [sx / Math.max(1, n), sy / Math.max(1, n)],
      });
    }
    this.lastSlices = sliced;

    // Begin clipped ultrasound sector
    ctx.save();
    clipField();
    ctx.clip();

    // 1. Acoustic tissue background (modulated by Gain)
    const g = Math.max(0.15, Math.min(1.65, gain));
    const bgLuma = Math.round(Math.min(48, 12 * g));
    const bgGrad = ctx.createLinearGradient(0, topY, 0, topY + depthCm * scale);
    bgGrad.addColorStop(0, `rgb(${bgLuma + 10}, ${bgLuma + 12}, ${bgLuma + 14})`);
    bgGrad.addColorStop(0.55, `rgb(${bgLuma + 2}, ${bgLuma + 3}, ${bgLuma + 4})`);
    bgGrad.addColorStop(1, `rgb(${Math.max(2, bgLuma - 4)}, ${Math.max(2, bgLuma - 3)}, ${Math.max(3, bgLuma - 2)})`);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, topY, cssW, depthCm * scale + 2);

    // Subtle soft-tissue speckle texture across sector
    ctx.save();
    ctx.globalAlpha = Math.min(0.28, 0.13 * g);
    const pat = ctx.createPattern(this.specklePatternCanvas, "repeat");
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, topY, cssW, depthCm * scale + 2);
    }
    ctx.restore();

    // 2. Render sliced anatomical structures (tissue fill + specular wall interfaces)
    // Order: surface -> muscles -> parenchyma/myocardium -> tendons -> nerves -> hollow vessels -> pericardium -> bones
    const orderRank = (s) => {
      if (s.acousticShadow) return 6;
      if (s.id === "pericardium") return 5;
      if (s.hollowLumen) return 4;
      if (s.isNerve) return 3.4;
      if (s.isTendon) return 3.0;
      if (s.isMuscle) return 1.5;
      if (s.layer === "surface") return 1;
      return 2;
    };
    sliced.sort((a, b) => orderRank(a.structure) - orderRank(b.structure));
    const musclePat = ctx.createPattern(this.musclePatternCanvas, "repeat");

    const shadowCasters = [];

    for (const item of sliced) {
      const s = item.structure;
      const isHovered = hoveredId && hoveredId === s.id;

      // Fill polygons
      for (const poly of item.loops) {
        if (poly.length < 3) continue;
        ctx.beginPath();
        for (let k = 0; k < poly.length; k++) {
          const [px, py] = toPx(poly[k][0], poly[k][1]);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();

        if (s.hollowLumen && s.id !== "pericardium") {
          // Anechoic blood lumen (jet black unless Gain is cranked way too high!)
          const noiseFill = Math.round(Math.max(0, (g - 1.05) * 42));
          ctx.fillStyle = `rgb(${noiseFill}, ${noiseFill}, ${noiseFill + 2})`;
          ctx.fill();
        } else if (s.isMuscle) {
          // Authentic skeletal muscle: hypoechoic belly + starry-night perimysial fibroadipose pattern!
          const mBase = Math.round(Math.min(92, 34 * g));
          ctx.fillStyle = `rgba(${mBase}, ${mBase}, ${mBase + 3}, 0.86)`;
          ctx.fill();
          if (musclePat) {
            ctx.save();
            ctx.globalAlpha = Math.min(0.72, 0.48 * g);
            ctx.fillStyle = musclePat;
            ctx.fill();
            ctx.restore();
          }
        } else if (s.isTendon) {
          // Tendon: dense hyperechoic fibrillar echotexture (brighter & more uniform than muscle/nerve)
          const tBright = Math.round(Math.min(248, 206 * g));
          ctx.fillStyle = `rgba(${tBright}, ${tBright}, ${Math.min(255, tBright + 4)}, 0.92)`;
          ctx.fill();
          ctx.save();
          ctx.clip();
          const [tcx, tcy] = toPx(item.centroid[0], item.centroid[1]);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
          ctx.lineWidth = 0.9;
          for (let f = -5; f <= 5; f += 2.5) {
            ctx.beginPath();
            ctx.moveTo(tcx - 10, tcy + f);
            ctx.lineTo(tcx + 10, tcy + f);
            ctx.stroke();
          }
          ctx.restore();
        } else if (s.isNerve) {
          // Peripheral nerve: bright hyperechoic epineurium + "honeycomb" fascicular echotexture!
          const bright = Math.round(Math.min(242, 178 * g));
          ctx.fillStyle = `rgba(${bright}, ${bright}, ${Math.min(255, bright + 6)}, 0.90)`;
          ctx.fill();
          ctx.save();
          ctx.clip();
          const [cx, cy] = toPx(item.centroid[0], item.centroid[1]);
          ctx.fillStyle = "rgba(18, 22, 28, 0.72)";
          const fascicleOffsets = [
            [-4, -2], [0, -3], [4, -1.5],
            [-3, 2], [1.5, 1.5], [4.5, 2],
            [-1, 0],
          ];
          for (const [fx, fy] of fascicleOffsets) {
            ctx.beginPath();
            ctx.arc(cx + fx, cy + fy, 1.35, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (s.id !== "pericardium" && s.id !== "fascia" && s.id !== "diaphragm") {
          const baseBright = Math.round(Math.min(245, (s.echogenicity ?? 0.5) * 165 * g));
          ctx.fillStyle = `rgba(${baseBright}, ${baseBright}, ${Math.min(255, baseBright + 4)}, 0.86)`;
          ctx.fill();
        }
      }

      // Draw specular ultrasound edges (brighter when perpendicular to beam)
      for (const seg of item.segs) {
        const [x1, y1] = toPx(seg.ax, seg.ay);
        const [x2, y2] = toPx(seg.bx, seg.by);
        const midDep = Math.max(0.2, (seg.ay + seg.by) * 0.5);
        // Specular factor: perpendicular surfaces (ny close to 1) reflect strongest
        const cosInc = Math.min(1, Math.abs(seg.ny));
        const spec = 0.28 + 0.72 * Math.pow(cosInc, 1.8);
        const atten = Math.exp(-0.022 * midDep);
        const imp = s.wallEchogenicity ?? s.acousticImpedance ?? 0.6;
        const luma = Math.round(Math.min(255, imp * spec * atten * 255 * g));

        ctx.strokeStyle = isHovered
          ? "rgba(45, 212, 191, 0.98)"
          : `rgba(${luma}, ${luma}, ${Math.min(255, luma + 6)}, ${s.id === "pericardium" || s.id === "diaphragm" ? 0.96 : s.isMuscle ? 0.62 : 0.92})`;
        ctx.lineWidth =
          s.acousticShadow ? 3.2
          : s.id === "pericardium" || s.id === "diaphragm" ? 2.4
          : s.isTendon ? 2.2
          : s.isNerve ? 2.1
          : s.hollowLumen ? 2.0
          : s.isMuscle ? 1.25
          : 1.5;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      if (s.acousticShadow) {
        shadowCasters.push(item);
      }
    }

    // 3. REAL POSTERIOR ACOUSTIC SHADOWING behind Bones (Ribs, Sternum, Radius, Ulna) & Pleural Air!
    let shadowedRayCount = 0;
    const totalShadowRays = 120;
    if (shadowCasters.length > 0) {
      for (let r = 0; r < totalShadowRays; r++) {
        const u = (r + 0.5) / totalShadowRays; // 0..1 across field
        let rx0, ry0, rdx, rdy;

        if (probeSpec.sectorType === "linear") {
          const lat = -halfFootprint + u * halfFootprint * 2;
          rx0 = lat; ry0 = 0; rdx = 0; rdy = 1;
        } else if (probeSpec.sectorType === "curvilinear") {
          const halfAng = ((probeSpec.apertureDeg * 0.5) * Math.PI) / 180;
          const ang = -halfAng + u * halfAng * 2;
          const lat0 = -halfFootprint + u * halfFootprint * 2;
          rx0 = lat0; ry0 = 0; rdx = Math.sin(ang); rdy = Math.cos(ang);
        } else {
          const halfAng = ((probeSpec.apertureDeg * 0.5) * Math.PI) / 180;
          const ang = -halfAng + u * halfAng * 2;
          rx0 = 0; ry0 = 0; rdx = Math.sin(ang); rdy = Math.cos(ang);
        }

        let minHitT = Infinity;
        let hitIsAir = false;
        for (const sc of shadowCasters) {
          for (const seg of sc.segs) {
            const sx = seg.bx - seg.ax;
            const sy = seg.by - seg.ay;
            const denom = rdx * sy - rdy * sx;
            if (Math.abs(denom) < 1e-7) continue;
            const qx = seg.ax - rx0;
            const qy = seg.ay - ry0;
            const t = (qx * sy - qy * sx) / denom;
            const sParam = (qx * rdy - qy * rdx) / denom;
            if (t > 0.15 && t < depthCm && sParam >= -0.02 && sParam <= 1.02 && t < minHitT) {
              minHitT = t;
              hitIsAir = Boolean(sc.structure.isAirArtifact);
            }
          }
        }

        if (minHitT < Infinity) {
          shadowedRayCount++;
          const hitLat = rx0 + rdx * (minHitT + 0.18);
          const hitDep = ry0 + rdy * (minHitT + 0.18);
          const endLat = rx0 + rdx * (depthCm + 1.5);
          const endDep = ry0 + rdy * (depthCm + 1.5);
          const [p1x, p1y] = toPx(hitLat, hitDep);
          const [p2x, p2y] = toPx(endLat, endDep);

          // Dirty gray air-curtain behind lung pleura vs jet-black bone shadow behind Radius/Ulna/Ribs/Sternum
          ctx.strokeStyle = hitIsAir ? "rgba(38, 44, 52, 0.86)" : "rgba(3, 5, 7, 0.94)";
          ctx.lineWidth = Math.max(3.5, (drawW / totalShadowRays) * 2.1);
          ctx.beginPath();
          ctx.moveTo(p1x, p1y);
          ctx.lineTo(p2x, p2y);
          ctx.stroke();

          // Bright hyperechoic anterior cortex / pleural flash right at entry
          const [bx, by] = toPx(rx0 + rdx * minHitT, ry0 + rdy * minHitT);
          ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
          ctx.fillRect(bx - 2, by - 1.5, 4, 3);
        }
      }
    }

    ctx.restore(); // end clip before drawing labels & sector outline

    // 4. Crisp sector outline
    ctx.save();
    clipField();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // 5. Optional anatomical callout tags (drawn cleanly outside sector clip so text never clips!)
    if (showLabels) {
      ctx.font = '600 10px "Inter", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const drawn = new Set();
      const notchBox = markerSide === "right"
        ? { x0: cssW - 88, y0: topY, x1: cssW - 6, y1: topY + 26 }
        : { x0: 6, y0: topY, x1: 88, y1: topY + 26 };
      const placedBoxes = [notchBox];
      const tier0 = new Set([
        "brachial_a", "radial_a", "ulnar_a",
        "median_cubital_v", "cephalic_v", "basilic_v",
        "median_n", "biceps_tendon", "humerus", "radius", "ulna",
        "lv", "rv", "septum", "la", "ra", "mitral", "aortic_valve", "tricuspid", "coronary_sinus", "moderator_band",
      ]);
      const tier1 = new Set([
        "median_antebrachial_v", "ulnar_n", "radial_n", "biceps_m", "brachialis_m", "brachioradialis_m",
        "pronator_teres_m", "flexor_sup_m", "flexor_deep_m", "fcu_m", "flexor_tendons",
        "diaphragm", "pericardium", "liver", "ribs", "sternum", "lungs",
      ]);
      const rankLabel = (id) => (tier0.has(id) ? 0 : tier1.has(id) ? 1 : 2);
      const orderedLabels = [...sliced].sort((a, b) => rankLabel(a.structure.id) - rankLabel(b.structure.id));

      for (const item of orderedLabels) {
        const s = item.structure;
        if (s.id === "skin" || s.id === "right_hand" || s.id === "phantom" || s.id === "fascia" || s.id === "interosseous_mem" || drawn.has(s.shortLabel)) continue;
        const [lx, ly0] = toPx(item.centroid[0], item.centroid[1]);
        if (ly0 < topY + 18 || ly0 > topY + depthCm * scale - 12) continue;
        const label =
          s.compressibleVein && compression01 > 0.72
            ? `${s.shortLabel} (Colapsada)`
            : s.shortLabel;
        const tw = ctx.measureText(label).width + 10;
        const th = 16;
        const clampedX = Math.max(tw * 0.5 + 10, Math.min(cssW - tw * 0.5 - 26, lx));
        // Critical tier0 vessels/nerves/bones retry small vertical offsets so A. Radial / A. Braquial never drop!
        const yOffsets = tier0.has(s.id) ? [0, -15, 15, -28, 28] : [0];
        let ly = null;
        let placedBox = null;
        for (const dy of yOffsets) {
          const candY = ly0 + dy;
          if (candY < topY + 20 || candY > topY + depthCm * scale - 14) continue;
          const box = { x0: clampedX - tw * 0.5 - 2, y0: candY - th * 0.5 - 2, x1: clampedX + tw * 0.5 + 2, y1: candY + th * 0.5 + 2 };
          const collides = placedBoxes.some((b) => !(box.x1 < b.x0 || box.x0 > b.x1 || box.y1 < b.y0 || box.y0 > b.y1));
          if (!collides) {
            ly = candY;
            placedBox = box;
            break;
          }
        }
        if (ly === null) continue;
        placedBoxes.push(placedBox);
        drawn.add(s.shortLabel);

        ctx.fillStyle = "rgba(10, 12, 16, 0.86)";
        ctx.fillRect(clampedX - tw * 0.5, ly - 8, tw, th);
        ctx.strokeStyle = hoveredId === s.id ? "#62c4a6" : s.isNerve ? "rgba(245, 200, 76, 0.65)" : "rgba(236, 224, 210, 0.28)";
        ctx.lineWidth = 1;
        ctx.strokeRect(clampedX - tw * 0.5, ly - 8, tw, th);
        ctx.fillStyle = s.acousticShadow ? "#ffebc2" : s.isNerve ? "#fde68a" : "#f3ede4";
        ctx.fillText(label, clampedX, ly);
      }
    }

    // 6. ORIENTATION MARKER DOT (LEFT or RIGHT) synced directly to the 3D Probe Notch!
    const markerX = markerSide === "right" ? cssW - 22 : 22;
    const markerY = topY + 10;
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(markerX, markerY, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '700 10px "Inter", system-ui, sans-serif';
    ctx.fillStyle = "#fbbf24";
    ctx.textAlign = markerSide === "right" ? "right" : "left";
    ctx.fillText("NOTCH", markerSide === "right" ? markerX - 10 : markerX + 10, markerY + 3.5);

    // 7. Depth ruler ticks on right border
    const tickStep = depthCm <= 8 ? 1 : depthCm <= 14 ? 2 : 4;
    ctx.font = '500 10px ui-monospace, "JetBrains Mono", monospace';
    ctx.fillStyle = "rgba(148, 163, 184, 0.75)";
    ctx.textAlign = "right";
    for (let d = 0; d <= depthCm; d += tickStep) {
      const y = topY + d * scale;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.4)";
      ctx.beginPath();
      ctx.moveTo(cssW - 10, y);
      ctx.lineTo(cssW - 4, y);
      ctx.stroke();
      if (d > 0) ctx.fillText(`${d}`, cssW - 13, y + 3);
    }

    // 8. Top clinical HUD bar (responsive for compact tablet monitor widths)
    const timing = computeAcousticTiming(depthCm, probeSpec.apertureDeg || 60, true);
    const isNarrowHud = cssW < 395;
    ctx.font = isNarrowHud
      ? '600 9.5px ui-monospace, "JetBrains Mono", monospace'
      : '600 10.5px ui-monospace, "JetBrains Mono", monospace';
    ctx.fillStyle = "#94a3b8";
    ctx.textAlign = "left";
    const hudLeft = isNarrowHud
      ? `${probeSpec.name.split(" ")[0].toUpperCase()} · D${depthCm.toFixed(1)}cm · G${Math.round(gain * 100)}%`
      : `${probeSpec.name.toUpperCase()} · ${probeSpec.freqLabel} · D ${depthCm.toFixed(1)}cm · G ${Math.round(gain * 100)}% · ${timing.fps} FPS`;
    ctx.fillText(hudLeft, 10, 17);

    if (isFrozen) {
      ctx.fillStyle = "#38bdf8";
      ctx.textAlign = "right";
      ctx.fillText("FROZEN", cssW - 10, 17);
    } else if (shadowedRayCount > 24) {
      const hasForearmBone = shadowCasters.some((sc) => sc.structure.id === "humerus" || sc.structure.id === "radius" || sc.structure.id === "ulna");
      ctx.fillStyle = "#fbbf24";
      ctx.textAlign = "right";
      ctx.fillText(hasForearmBone ? "BONE SHADOW" : "RIB SHADOW", cssW - 10, 17);
    } else {
      ctx.fillStyle = "#2dd4bf";
      ctx.textAlign = "right";
      ctx.fillText(isNarrowHud ? "LIVE" : "LIVE B-MODE", cssW - 10, 17);
    }

    // 9. Bottom orientation bar confirming Marker <-> Notch convention (responsive for compact tablets)
    ctx.font = isNarrowHud ? '500 9.5px "Inter", system-ui, sans-serif' : '500 10px "Inter", system-ui, sans-serif';
    ctx.fillStyle = "rgba(148, 163, 184, 0.8)";
    ctx.textAlign = "center";
    const footerText = isNarrowHud
      ? (markerSide === "right" ? "Marker: RIGHT · Notch a la derecha" : "Marker: LEFT · Notch a la izquierda")
      : (markerSide === "right"
          ? "Marker: RIGHT (Cardiology) · Notch side shown on right"
          : "Marker: LEFT (Vascular / General) · Notch side shown on left");
    ctx.fillText(footerText, cssW * 0.5, cssH - 8);

    ctx.restore();
    return { shadowedPct: Math.round((shadowedRayCount / totalShadowRays) * 100), sliceCount: sliced.length };
  }

  /** Detect which 2D structure is under the mouse cursor for live educational hover tooltips. */
  pickAtCss(cssX, cssY) {
    if (!this.lastTransform || !this.lastSlices.length) return null;
    const { cx, topY, scale, lateralSign } = this.lastTransform;
    const latCm = ((cssX - cx) / scale) * lateralSign;
    const depCm = (cssY - topY) / scale;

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

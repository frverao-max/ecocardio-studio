/**
 * Real-time 2D B-Mode Ultrasound Engine.
 * Slices live-deformed 3D meshes (Layer 1 Surface + Layer 2 Structures) against the active probe plane,
 * renders authentic probe geometries (Linear, Curvilinear, Phased Array),
 * simulates true posterior acoustic shadowing behind Ribs/Sternum/Trachea,
 * shows real-time venous collapse under Compress, and respects Screen Marker (LEFT vs RIGHT), Gain, and Depth.
 */

import { worldToScanPlane } from "../lib/probe-geometry.mjs";
import { computeAcousticTiming } from "../lib/hemodynamics.mjs";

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

/**
 * Exact 3D plane-triangle intersection returning 2D scan-plane segments [latA, depA, latB, depB].
 */
function sliceMeshTo2DSegments(mesh, pose, maxDepthCm) {
  const pos = mesh.positions;
  const idx = mesh.indices;
  const vCount = pos.length / 3;
  const [ox, oy, oz] = pose.origin;
  const [nx, ny, nz] = pose.planeNormal;

  // Quick AABB rejection against plane
  if (mesh.bounds) {
    const { min, max } = mesh.bounds;
    let hasPos = false, hasNeg = false;
    for (let cx = 0; cx < 2; cx++) {
      for (let cy = 0; cy < 2; cy++) {
        for (let cz = 0; cz < 2; cz++) {
          const d =
            ((cx ? max[0] : min[0]) - ox) * nx +
            ((cy ? max[1] : min[1]) - oy) * ny +
            ((cz ? max[2] : min[2]) - oz) * nz;
          if (d >= 0) hasPos = true;
          if (d <= 0) hasNeg = true;
        }
      }
    }
    if (!hasPos || !hasNeg) return [];
  }

  const dists = new Float32Array(vCount);
  for (let i = 0; i < vCount; i++) {
    const k = i * 3;
    dists[i] = (pos[k] - ox) * nx + (pos[k + 1] - oy) * ny + (pos[k + 2] - oz) * nz;
  }

  const segs = [];
  for (let t = 0; t < idx.length; t += 3) {
    const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2];
    const d0 = dists[i0], d1 = dists[i1], d2 = dists[i2];
    if ((d0 > 0 && d1 > 0 && d2 > 0) || (d0 < 0 && d1 < 0 && d2 < 0)) continue;

    const pts = [];
    const addEdge = (a, b, da, db) => {
      if ((da >= 0 && db < 0) || (da < 0 && db >= 0)) {
        const f = da / (da - db);
        const ka = a * 3, kb = b * 3;
        const wx = pos[ka] + (pos[kb] - pos[ka]) * f;
        const wy = pos[ka + 1] + (pos[kb + 1] - pos[ka + 1]) * f;
        const wz = pos[ka + 2] + (pos[kb + 2] - pos[ka + 2]) * f;
        pts.push(worldToScanPlane(pose, [wx, wy, wz]));
      }
    };
    addEdge(i0, i1, d0, d1);
    addEdge(i1, i2, d1, d2);
    addEdge(i2, i0, d2, d0);

    if (pts.length >= 2) {
      const a = pts[0], b = pts[1];
      if ((a[1] < -0.5 && b[1] < -0.5) || (a[1] > maxDepthCm + 1.5 && b[1] > maxDepthCm + 1.5)) continue;
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      if (len < 1e-4) continue;
      segs.push({
        ax: a[0], ay: a[1],
        bx: b[0], by: b[1],
        nx: -dy / len,
        ny: dx / len,
      });
    }
  }
  return segs;
}

/** Chain unordered 2D segments into closed loops for crisp tissue/lumen rendering. */
function chainSegments(segs) {
  if (!segs.length) return [];
  const keyOf = (x, y) => `${Math.round(x * 45)},${Math.round(y * 45)}`;
  const adj = new Map();
  const addNode = (k, segIdx, end) => {
    let arr = adj.get(k);
    if (!arr) { arr = []; adj.set(k, arr); }
    arr.push({ segIdx, end });
  };
  for (let i = 0; i < segs.length; i++) {
    addNode(keyOf(segs[i].ax, segs[i].ay), i, 0);
    addNode(keyOf(segs[i].bx, segs[i].by), i, 1);
  }
  const used = new Uint8Array(segs.length);
  const loops = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const poly = [[segs[i].ax, segs[i].ay], [segs[i].bx, segs[i].by]];
    let guard = 0;
    while (guard++ < segs.length + 2) {
      const tail = poly[poly.length - 1];
      const list = adj.get(keyOf(tail[0], tail[1]));
      if (!list) break;
      let next = null;
      for (const cand of list) {
        if (!used[cand.segIdx]) { next = cand; break; }
      }
      if (!next) break;
      used[next.segIdx] = 1;
      const s = segs[next.segIdx];
      poly.push(next.end === 0 ? [s.bx, s.by] : [s.ax, s.ay]);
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
    // Order: parenchyma/surface first -> myocardium/valves -> hollow vessels -> bones/shadow casters last
    const orderRank = (s) => {
      if (s.acousticShadow) return 5;
      if (s.id === "pericardium") return 4;
      if (s.hollowLumen) return 3;
      if (s.layer === "surface") return 1;
      return 2;
    };
    sliced.sort((a, b) => orderRank(a.structure) - orderRank(b.structure));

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
        } else if (s.id !== "pericardium") {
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
          : `rgba(${luma}, ${luma}, ${Math.min(255, luma + 6)}, ${s.id === "pericardium" ? 0.96 : 0.92})`;
        ctx.lineWidth = s.acousticShadow ? 3.2 : s.id === "pericardium" ? 2.4 : s.hollowLumen ? 2.0 : 1.5;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      if (s.acousticShadow) {
        shadowCasters.push(item);
      }
    }

    // 3. REAL POSTERIOR ACOUSTIC SHADOWING behind Ribs, Sternum, and Trachea!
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

          // Dark acoustic shadow cone behind bone/trachea
          ctx.strokeStyle = "rgba(3, 5, 7, 0.94)";
          ctx.lineWidth = Math.max(3.5, (drawW / totalShadowRays) * 2.1);
          ctx.beginPath();
          ctx.moveTo(p1x, p1y);
          ctx.lineTo(p2x, p2y);
          ctx.stroke();

          // Bright hyperechoic anterior cortex flash right at bone entry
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
      const placedBoxes = [];
      const priorityIds = new Set(["ijv", "cca", "trachea", "ribs", "sternum", "lv", "rv", "septum", "la", "ra", "mitral", "aortic_valve", "pericardium", "liver"]);
      const orderedLabels = [...sliced].sort((a, b) => {
        const pa = priorityIds.has(a.structure.id) ? 0 : 1;
        const pb = priorityIds.has(b.structure.id) ? 0 : 1;
        return pa - pb;
      });

      for (const item of orderedLabels) {
        const s = item.structure;
        if (s.id === "skin" || s.id === "phantom" || drawn.has(s.shortLabel)) continue;
        const [lx, ly] = toPx(item.centroid[0], item.centroid[1]);
        if (ly < topY + 20 || ly > topY + depthCm * scale - 14) continue;
        const label = s.id === "ijv" && compression01 > 0.72 ? "IJV (Collapsed)" : s.shortLabel;
        const tw = ctx.measureText(label).width + 10;
        const th = 16;
        const clampedX = Math.max(tw * 0.5 + 10, Math.min(cssW - tw * 0.5 - 26, lx));
        const box = { x0: clampedX - tw * 0.5 - 2, y0: ly - th * 0.5 - 2, x1: clampedX + tw * 0.5 + 2, y1: ly + th * 0.5 + 2 };
        const collides = placedBoxes.some((b) => !(box.x1 < b.x0 || box.x0 > b.x1 || box.y1 < b.y0 || box.y0 > b.y1));
        if (collides) continue;
        placedBoxes.push(box);
        drawn.add(s.shortLabel);

        ctx.fillStyle = "rgba(10, 12, 16, 0.86)";
        ctx.fillRect(clampedX - tw * 0.5, ly - 8, tw, th);
        ctx.strokeStyle = hoveredId === s.id ? "#62c4a6" : "rgba(236, 224, 210, 0.28)";
        ctx.lineWidth = 1;
        ctx.strokeRect(clampedX - tw * 0.5, ly - 8, tw, th);
        ctx.fillStyle = s.acousticShadow ? "#ffebc2" : "#f3ede4";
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

    // 8. Top clinical HUD bar
    const timing = computeAcousticTiming(depthCm, probeSpec.apertureDeg || 60, true);
    ctx.font = '600 10.5px ui-monospace, "JetBrains Mono", monospace';
    ctx.fillStyle = "#94a3b8";
    ctx.textAlign = "left";
    ctx.fillText(
      `${probeSpec.name.toUpperCase()} · ${probeSpec.freqLabel} · D ${depthCm.toFixed(1)}cm · G ${Math.round(gain * 100)}% · ${timing.fps} FPS`,
      12,
      17
    );

    if (isFrozen) {
      ctx.fillStyle = "#38bdf8";
      ctx.textAlign = "right";
      ctx.fillText("FROZEN", cssW - 12, 17);
    } else if (shadowedRayCount > 24) {
      ctx.fillStyle = "#fbbf24";
      ctx.textAlign = "right";
      ctx.fillText("RIB SHADOW", cssW - 12, 17);
    } else {
      ctx.fillStyle = "#2dd4bf";
      ctx.textAlign = "right";
      ctx.fillText("LIVE B-MODE", cssW - 12, 17);
    }

    // 9. Bottom orientation bar confirming Marker <-> Notch convention
    ctx.font = '500 10px "Inter", system-ui, sans-serif';
    ctx.fillStyle = "rgba(148, 163, 184, 0.8)";
    ctx.textAlign = "center";
    ctx.fillText(
      markerSide === "right"
        ? "Marker: RIGHT (Cardiology) · Notch side shown on right"
        : "Marker: LEFT (Vascular / General) · Notch side shown on left",
      cssW * 0.5,
      cssH - 8
    );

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
      if (s.id === "skin" || s.id === "phantom") continue;
      const d = Math.hypot(item.centroid[0] - latCm, item.centroid[1] - depCm);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }
}

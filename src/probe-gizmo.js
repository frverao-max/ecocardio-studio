/**
 * Blender-style 3D Transform Gizmos around the Ultrasound Transducer
 * + Interactive 3D Acoustic Window Target Rings on the Thorax.
 *
 * - Rotate (W): 3-circle Blender rotation sphere with active Axial Spin ring (beamDir) + angle arc + arrows
 * - Tilt (E)  : 3-circle Blender rotation sphere with active Out-of-Plane Fan ring (markDir) + angle arc + arrows
 * - Rock (R)  : 3-circle Blender rotation sphere with active In-Plane Heel-Toe ring (planeNormal) + angle arc + arrows
 * - Slide (Q) : Bidirectional 3D surface move arrows along Lateral (markDir) & Superior (planeNormal)
 * - Compress (T): 3D downward pressure arrow along beamDir + concentric footprint force rings
 */

import { computeBounds } from "../lib/decode-atlas.mjs";

function makeGizmoMesh(positions, normals, indices) {
  const pos = new Float32Array(positions);
  const norm = new Float32Array(normals);
  const idx = new Uint32Array(indices);
  return {
    positions: pos,
    normals: norm,
    indices: idx,
    bounds: computeBounds(pos),
    ephemeral: true,
  };
}

/**
 * Build a 3D circular torus ring centered at `center` in the plane spanned by unit vectors `u` and `v`,
 * with normal `w = u x v`.
 */
export function buildTorusRing(center, u, v, w, radius, tubeRadius, segs = 44, tubeSegs = 8, startAng = 0, endAng = Math.PI * 2) {
  const pos = [];
  const norm = [];
  const idx = [];
  const full = Math.abs(endAng - startAng) >= Math.PI * 1.999;
  const steps = full ? segs : Math.max(4, Math.round((Math.abs(endAng - startAng) / (Math.PI * 2)) * segs));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = startAng + (endAng - startAng) * t;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    const rx = u[0] * ca + v[0] * sa;
    const ry = u[1] * ca + v[1] * sa;
    const rz = u[2] * ca + v[2] * sa;

    const cx = center[0] + rx * radius;
    const cy = center[1] + ry * radius;
    const cz = center[2] + rz * radius;

    for (let j = 0; j < tubeSegs; j++) {
      const phi = (j / tubeSegs) * Math.PI * 2;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const nx = rx * cp + w[0] * sp;
      const ny = ry * cp + w[1] * sp;
      const nz = rz * cp + w[2] * sp;
      pos.push(cx + nx * tubeRadius, cy + ny * tubeRadius, cz + nz * tubeRadius);
      norm.push(nx, ny, nz);
    }
  }

  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < tubeSegs; j++) {
      const jn = (j + 1) % tubeSegs;
      const a = i * tubeSegs + j;
      const b = i * tubeSegs + jn;
      const c = (i + 1) * tubeSegs + j;
      const d = (i + 1) * tubeSegs + jn;
      idx.push(a, b, d, a, d, c);
    }
  }

  return makeGizmoMesh(pos, norm, idx);
}

/** Build a translucent pie wedge showing the exact swept angle on a Blender rotation circle. */
function buildAngleSector(center, u, v, w, radius, angleDeg) {
  if (Math.abs(angleDeg) < 0.8) return null;
  const rad = (angleDeg * Math.PI) / 180;
  const steps = Math.max(6, Math.min(36, Math.ceil(Math.abs(angleDeg) / 5)));
  const pos = [center[0], center[1], center[2]];
  const norm = [w[0], w[1], w[2]];
  const idx = [];

  for (let i = 0; i <= steps; i++) {
    const ang = (rad * i) / steps;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    pos.push(
      center[0] + (u[0] * ca + v[0] * sa) * radius,
      center[1] + (u[1] * ca + v[1] * sa) * radius,
      center[2] + (u[2] * ca + v[2] * sa) * radius
    );
    norm.push(w[0], w[1], w[2]);
  }
  for (let i = 1; i <= steps; i++) {
    idx.push(0, i, i + 1);
  }
  return makeGizmoMesh(pos, norm, idx);
}

/** Build a 3D Blender-style arrow (shaft + conical head) from `start` along unit `dir`. */
function buildArrow3D(start, dir, length, shaftR, headLen, headR, segs = 12) {
  // Construct orthogonal frame (u, v) perpendicular to dir
  const ref = Math.abs(dir[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
  let ux = dir[1] * ref[2] - dir[2] * ref[1];
  let uy = dir[2] * ref[0] - dir[0] * ref[2];
  let uz = dir[0] * ref[1] - dir[1] * ref[0];
  const ul = Math.hypot(ux, uy, uz) || 1;
  ux /= ul; uy /= ul; uz /= ul;
  const vx = dir[1] * uz - dir[2] * uy;
  const vy = dir[2] * ux - dir[0] * uz;
  const vz = dir[0] * uy - dir[1] * ux;

  const pos = [];
  const norm = [];
  const idx = [];
  const shaftEnd = Math.max(0.1, length - headLen);

  const pushRing = (dist, r) => {
    const base = pos.length / 3;
    const cx = start[0] + dir[0] * dist;
    const cy = start[1] + dir[1] * dist;
    const cz = start[2] + dir[2] * dist;
    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const nx = ux * ca + vx * sa;
      const ny = uy * ca + vy * sa;
      const nz = uz * ca + vz * sa;
      pos.push(cx + nx * r, cy + ny * r, cz + nz * r);
      norm.push(nx, ny, nz);
    }
    return base;
  };

  const r0 = pushRing(0, shaftR);
  const r1 = pushRing(shaftEnd, shaftR);
  const r2 = pushRing(shaftEnd, headR);
  const tipIdx = pos.length / 3;
  pos.push(start[0] + dir[0] * length, start[1] + dir[1] * length, start[2] + dir[2] * length);
  norm.push(dir[0], dir[1], dir[2]);

  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    // Shaft
    idx.push(r0 + s, r0 + sn, r1 + sn, r0 + s, r1 + sn, r1 + s);
    // Head collar + cone
    idx.push(r1 + s, r2 + sn, r2 + s, r1 + s, r1 + sn, r2 + sn);
    idx.push(r2 + s, r2 + sn, tipIdx);
  }

  return makeGizmoMesh(pos, norm, idx);
}

/** Build radial tick marks around a rotation ring (every 30 deg) as tiny crisp ticks. */
function buildRingTicks(center, u, v, w, radius, tickLen, thickness) {
  const pos = [];
  const norm = [];
  const idx = [];
  for (let deg = 0; deg < 360; deg += 30) {
    const ang = (deg * Math.PI) / 180;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const rx = u[0] * ca + v[0] * sa;
    const ry = u[1] * ca + v[1] * sa;
    const rz = u[2] * ca + v[2] * sa;
    const tx = -u[0] * sa + v[0] * ca;
    const ty = -u[1] * sa + v[1] * ca;
    const tz = -u[2] * sa + v[2] * ca;

    const isMajor = deg % 90 === 0;
    const len = isMajor ? tickLen * 1.65 : tickLen;
    const hw = isMajor ? thickness * 1.45 : thickness;
    const rIn = radius - len * 0.5;
    const rOut = radius + len * 0.5;

    const base = pos.length / 3;
    const pts = [
      [center[0] + rx * rIn - tx * hw, center[1] + ry * rIn - ty * hw, center[2] + rz * rIn - tz * hw],
      [center[0] + rx * rIn + tx * hw, center[1] + ry * rIn + ty * hw, center[2] + rz * rIn + tz * hw],
      [center[0] + rx * rOut + tx * hw, center[1] + ry * rOut + ty * hw, center[2] + rz * rOut + tz * hw],
      [center[0] + rx * rOut - tx * hw, center[1] + ry * rOut - ty * hw, center[2] + rz * rOut - tz * hw],
    ];
    for (const p of pts) {
      pos.push(p[0], p[1], p[2]);
      norm.push(w[0], w[1], w[2]);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return makeGizmoMesh(pos, norm, idx);
}

/**
 * Build draw items for the active Blender-style 3D Transform Gizmo around the transducer.
 * @param {object} pose - worldPose { origin, beamDir, markDir, planeNormal }
 * @param {string} activeMode - "rotate" | "tilt" | "rock" | "slide" | "compress" | null
 * @param {object} moves - current { slideX, slideY, rotate, tilt, rock, compress }
 * @param {number} rigScale - coupled scale factor
 * @returns {Array} WebGL2 drawList items with `alwaysOnTop: true`
 */
export function buildProbeGizmoItems(pose, activeMode, moves, rigScale = 1.0) {
  if (!pose || !activeMode || activeMode === "orbit" || activeMode === "pan") return [];

  const [ox, oy, oz] = pose.origin;
  const b = pose.beamDir;
  const m = pose.markDir;
  const n = pose.planeNormal;
  const s = rigScale;

  // Pivot around the transducer handle/pivot so the 3 Blender rings visibly wrap the probe!
  const pivot = [
    ox - b[0] * 2.1 * s,
    oy - b[1] * 2.1 * s,
    oz - b[2] * 2.1 * s,
  ];
  const footCenter = [
    ox - b[0] * 0.35 * s,
    oy - b[1] * 0.35 * s,
    oz - b[2] * 0.35 * s,
  ];

  const items = [];
  const pushItem = (mesh, color3D, opacity = 0.96, emissive = 0.55) => {
    if (!mesh) return;
    items.push({
      mesh,
      color3D,
      opacity,
      emissive,
      visible: true,
      noOutline: true,
      alwaysOnTop: true,
      shininess: 18,
    });
  };

  if (activeMode === "rotate" || activeMode === "tilt" || activeMode === "rock") {
    const R = 3.25 * s;

    // 1. ROTATE circle (axial spin around beamDir -> ring lies in {markDir, planeNormal})
    const isRot = activeMode === "rotate";
    pushItem(
      buildTorusRing(pivot, m, n, b, R, (isRot ? 0.13 : 0.055) * s, isRot ? 52 : 36, isRot ? 10 : 6),
      isRot ? [0.32, 0.88, 0.74] : [0.32, 0.78, 0.66],
      isRot ? 0.98 : 0.34,
      isRot ? 0.72 : 0.35
    );

    // 2. TILT circle (out-of-plane fan around markDir -> ring lies in {beamDir, planeNormal})
    const isTilt = activeMode === "tilt";
    pushItem(
      buildTorusRing(pivot, b, n, m, R * 1.03, (isTilt ? 0.13 : 0.055) * s, isTilt ? 52 : 36, isTilt ? 10 : 6),
      isTilt ? [0.96, 0.38, 0.36] : [0.90, 0.38, 0.38],
      isTilt ? 0.98 : 0.34,
      isTilt ? 0.72 : 0.35
    );

    // 3. ROCK circle (in-plane heel-toe around planeNormal -> ring lies in {beamDir, markDir})
    const isRock = activeMode === "rock";
    pushItem(
      buildTorusRing(pivot, b, m, n, R * 0.97, (isRock ? 0.13 : 0.055) * s, isRock ? 52 : 36, isRock ? 10 : 6),
      isRock ? [0.38, 0.68, 0.98] : [0.38, 0.62, 0.92],
      isRock ? 0.98 : 0.34,
      isRock ? 0.72 : 0.35
    );

    // Active axis ticks, live swept angle wedge, and directional Blender arrowheads!
    if (isRot) {
      pushItem(buildRingTicks(pivot, m, n, b, R, 0.36 * s, 0.045 * s), [0.95, 0.97, 0.92], 0.85, 0.6);
      pushItem(buildAngleSector(pivot, m, n, b, R * 0.96, moves.rotate), [0.32, 0.88, 0.74], 0.22, 0.5);
      // Twin tangent arrowheads along the Rotate circle
      const pPos = [pivot[0] + m[0] * R, pivot[1] + m[1] * R, pivot[2] + m[2] * R];
      const pNeg = [pivot[0] - m[0] * R, pivot[1] - m[1] * R, pivot[2] - m[2] * R];
      pushItem(buildArrow3D(pPos, n, 0.95 * s, 0.06 * s, 0.42 * s, 0.22 * s, 10), [0.98, 0.76, 0.22], 0.98, 0.8);
      pushItem(buildArrow3D(pNeg, [-n[0], -n[1], -n[2]], 0.95 * s, 0.06 * s, 0.42 * s, 0.22 * s, 10), [0.98, 0.76, 0.22], 0.98, 0.8);
    } else if (isTilt) {
      const rt = R * 1.03;
      pushItem(buildRingTicks(pivot, b, n, m, rt, 0.36 * s, 0.045 * s), [0.98, 0.92, 0.88], 0.85, 0.6);
      pushItem(buildAngleSector(pivot, [-b[0], -b[1], -b[2]], n, m, rt * 0.96, moves.tilt), [0.96, 0.38, 0.36], 0.24, 0.5);
      const pTop = [pivot[0] - b[0] * rt, pivot[1] - b[1] * rt, pivot[2] - b[2] * rt];
      pushItem(buildArrow3D(pTop, n, 0.95 * s, 0.06 * s, 0.42 * s, 0.22 * s, 10), [0.98, 0.76, 0.22], 0.98, 0.8);
      pushItem(buildArrow3D(pTop, [-n[0], -n[1], -n[2]], 0.95 * s, 0.06 * s, 0.42 * s, 0.22 * s, 10), [0.98, 0.76, 0.22], 0.98, 0.8);
    } else if (isRock) {
      const rr = R * 0.97;
      pushItem(buildRingTicks(pivot, b, m, n, rr, 0.36 * s, 0.045 * s), [0.90, 0.95, 1.0], 0.85, 0.6);
      pushItem(buildAngleSector(pivot, [-b[0], -b[1], -b[2]], m, n, rr * 0.96, moves.rock), [0.38, 0.68, 0.98], 0.24, 0.5);
      const pTop = [pivot[0] - b[0] * rr, pivot[1] - b[1] * rr, pivot[2] - b[2] * rr];
      pushItem(buildArrow3D(pTop, m, 0.95 * s, 0.06 * s, 0.42 * s, 0.22 * s, 10), [0.98, 0.76, 0.22], 0.98, 0.8);
      pushItem(buildArrow3D(pTop, [-m[0], -m[1], -m[2]], 0.95 * s, 0.06 * s, 0.42 * s, 0.22 * s, 10), [0.98, 0.76, 0.22], 0.98, 0.8);
    }
  } else if (activeMode === "slide") {
    // Blender Move Gizmo: bidirectional Lateral (±markDir, red) & Superior (±planeNormal, green) arrows on surface
    const len = 3.5 * s;
    pushItem(buildTorusRing(footCenter, m, n, b, 2.2 * s, 0.065 * s, 40, 6), [0.95, 0.88, 0.74], 0.55, 0.45);
    pushItem(buildArrow3D(footCenter, m, len, 0.095 * s, 0.65 * s, 0.28 * s, 12), [0.95, 0.38, 0.36], 0.98, 0.65);
    pushItem(buildArrow3D(footCenter, [-m[0], -m[1], -m[2]], len, 0.095 * s, 0.65 * s, 0.28 * s, 12), [0.95, 0.38, 0.36], 0.98, 0.65);
    pushItem(buildArrow3D(footCenter, n, len, 0.095 * s, 0.65 * s, 0.28 * s, 12), [0.36, 0.86, 0.68], 0.98, 0.65);
    pushItem(buildArrow3D(footCenter, [-n[0], -n[1], -n[2]], len, 0.095 * s, 0.65 * s, 0.28 * s, 12), [0.36, 0.86, 0.68], 0.98, 0.65);
  } else if (activeMode === "compress") {
    // Blender Force / Pressure Gizmo: downward marigold arrow along beamDir + concentric force rings
    const c01 = Math.max(0, Math.min(1, (moves.compress || 0) / 100));
    const arrowStart = [
      ox - b[0] * (5.2 - c01 * 0.8) * s,
      oy - b[1] * (5.2 - c01 * 0.8) * s,
      oz - b[2] * (5.2 - c01 * 0.8) * s,
    ];
    pushItem(buildArrow3D(arrowStart, b, (3.6 + c01 * 0.8) * s, 0.14 * s, 0.85 * s, 0.38 * s, 14), [0.98, 0.67, 0.16], 0.98, 0.78);
    pushItem(buildTorusRing(footCenter, m, n, b, (2.3 - c01 * 0.45) * s, 0.09 * s, 40, 8), [0.98, 0.67, 0.16], 0.88, 0.7);
    pushItem(buildTorusRing(footCenter, m, n, b, (3.1 - c01 * 0.65) * s, 0.06 * s, 40, 6), [0.98, 0.67, 0.16], 0.48, 0.5);
  }

  return items;
}

/**
 * Build interactive 3D Acoustic Window target rings placed on the real AngioTAC thoracic surface.
 */
export function buildWindowSpotItems(spots, activeSpotId) {
  const items = [];
  for (const spot of spots) {
    const isActive = spot.id === activeSpotId;
    const w = spot.normal;
    // Build tangent basis (u, v) perpendicular to chest normal w
    const ref = Math.abs(w[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
    let ux = w[1] * ref[2] - w[2] * ref[1];
    let uy = w[2] * ref[0] - w[0] * ref[2];
    let uz = w[0] * ref[1] - w[1] * ref[0];
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    const vx = w[1] * uz - w[2] * uy;
    const vy = w[2] * ux - w[0] * uz;
    const vz = w[0] * uy - w[1] * ux;

    const ring = buildTorusRing(
      spot.position,
      [ux, uy, uz],
      [vx, vy, vz],
      w,
      isActive ? 1.45 : 1.15,
      isActive ? 0.13 : 0.09,
      36,
      8
    );
    items.push({
      pickId: `winspot_${spot.id}`,
      tooltipKey: spot.tooltipKey,
      mesh: ring,
      color3D: isActive ? [0.98, 0.68, 0.16] : [0.36, 0.82, 0.70],
      opacity: isActive ? 0.96 : 0.72,
      emissive: isActive ? 0.78 : 0.45,
      visible: true,
      noOutline: true,
      alwaysOnTop: isActive,
      priority: 3,
    });
  }
  return items;
}

/**
 * Blender-style 3D Transform Gizmos around the Ultrasound Transducer
 * + Interactive 3D Acoustic Window Target Rings on the Thorax.
 *
 * Design principles:
 * - ISOLATED by default (shows ONLY the single active axis ring/arrow so it never crowds the view!)
 * - Shows all 3 orthogonal circles ONLY when `mode === "free"` (or when user enables 3-axis sphere in Personalizar)
 * - Compact radius & slender tube geometry scaled by user's `gizmoScale` and `gizmoOpacity` preferences
 */

import { computeBounds } from "../lib/decode-atlas.mjs?v=20261220k";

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
 * Build a sleek 3D circular torus ring centered at `center` in the plane spanned by unit vectors `u` and `v`,
 * with normal `w = u x v`.
 */
export function buildTorusRing(center, u, v, w, radius, tubeRadius, segs = 40, tubeSegs = 8, startAng = 0, endAng = Math.PI * 2) {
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

/** Build a subtle translucent pie wedge showing the exact swept angle on a rotation circle. */
function buildAngleSector(center, u, v, w, radius, angleDeg) {
  if (Math.abs(angleDeg) < 1.0) return null;
  const rad = (angleDeg * Math.PI) / 180;
  const steps = Math.max(6, Math.min(32, Math.ceil(Math.abs(angleDeg) / 6)));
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

/** Build a slender 3D Blender-style arrow (shaft + conical head) from `start` along unit `dir`. */
function buildArrow3D(start, dir, length, shaftR, headLen, headR, segs = 10) {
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
  const shaftEnd = Math.max(0.08, length - headLen);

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
    idx.push(r0 + s, r0 + sn, r1 + sn, r0 + s, r1 + sn, r1 + s);
    idx.push(r1 + s, r2 + sn, r2 + s, r1 + s, r1 + sn, r2 + sn);
    idx.push(r2 + s, r2 + sn, tipIdx);
  }

  return makeGizmoMesh(pos, norm, idx);
}

/** Build subtle radial degree ticks (every 30 deg) around a rotation circle. */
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
    const len = isMajor ? tickLen * 1.45 : tickLen;
    const hw = isMajor ? thickness * 1.35 : thickness;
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
 * Build draw items for the Blender-style 3D Transform Gizmo around the transducer.
 *
 * @param {object} pose - worldPose { origin, beamDir, markDir, planeNormal }
 * @param {string} activeMode - "rotate" | "tilt" | "rock" | "slide" | "compress" | "free" | null
 * @param {object} moves - current { slideX, slideY, rotate, tilt, rock, compress }
 * @param {number} rigScale - coupled surface scale factor
 * @param {object} opts - { gizmoMode: "isolated" | "free", gizmoScale: 0.55..1.35, gizmoOpacity: 0.35..1.0 }
 * @returns {Array} WebGL2 drawList items with `alwaysOnTop: true`
 */
export function buildProbeGizmoItems(pose, activeMode, moves, rigScale = 1.0, opts = {}) {
  if (!pose || !activeMode || activeMode === "orbit" || activeMode === "pan") return [];

  const gizmoMode = opts.gizmoMode || "isolated"; // "isolated" = 1 clean ring per axis; "free" = all 3 rings
  const userScale = opts.gizmoScale ?? 0.78;
  const userAlpha = opts.gizmoOpacity ?? 0.85;

  const [ox, oy, oz] = pose.origin;
  const b = pose.beamDir;
  const m = pose.markDir;
  const n = pose.planeNormal;
  const s = rigScale * userScale;

  // Compact pivot hugging the probe body so rings frame the transducer without invading the anatomy
  const pivot = [
    ox - b[0] * 2.0 * rigScale,
    oy - b[1] * 2.0 * rigScale,
    oz - b[2] * 2.0 * rigScale,
  ];
  const footCenter = [
    ox - b[0] * 0.35 * rigScale,
    oy - b[1] * 0.35 * rigScale,
    oz - b[2] * 0.35 * rigScale,
  ];

  const items = [];
  const pushItem = (mesh, color3D, opacity = 0.92, emissive = 0.52, pickId = null) => {
    if (!mesh) return;
    items.push({
      pickId: pickId || undefined,
      priority: pickId ? 6 : 0,
      mesh,
      color3D,
      opacity: Math.max(0.08, Math.min(1.0, opacity * userAlpha)),
      emissive,
      visible: true,
      noOutline: true,
      alwaysOnTop: true,
      shininess: 18,
    });
  };

  const showAllRings = activeMode === "free" || gizmoMode === "free";
  const R = 2.65 * s;
  const tubeActive = 0.072 * s;
  const tubeRef = 0.036 * s;

  if (activeMode === "rotate" || activeMode === "tilt" || activeMode === "rock" || activeMode === "free") {
    // 1. ROTATE circle (axial spin around beamDir -> lies in {markDir, planeNormal})
    if (activeMode === "rotate" || showAllRings) {
      const isAct = activeMode === "rotate" || activeMode === "free";
      pushItem(
        buildTorusRing(pivot, m, n, b, R, isAct ? tubeActive : tubeRef, isAct ? 44 : 32, isAct ? 8 : 6),
        [0.14, 0.76, 0.66],
        isAct ? 0.96 : 0.24,
        isAct ? 0.58 : 0.30,
        "gizmo_rotate"
      );
      if (activeMode === "rotate") {
        pushItem(buildRingTicks(pivot, m, n, b, R, 0.24 * s, 0.032 * s), [0.96, 0.94, 0.86], 0.75, 0.5);
        pushItem(buildAngleSector(pivot, m, n, b, R * 0.95, moves.rotate), [0.18, 0.78, 0.68], 0.16, 0.45);
        const pPos = [pivot[0] + m[0] * R, pivot[1] + m[1] * R, pivot[2] + m[2] * R];
        const pNeg = [pivot[0] - m[0] * R, pivot[1] - m[1] * R, pivot[2] - m[2] * R];
        pushItem(buildArrow3D(pPos, n, 0.68 * s, 0.042 * s, 0.30 * s, 0.15 * s, 8), [0.92, 0.70, 0.20], 0.96, 0.68, "gizmo_rotate");
        pushItem(buildArrow3D(pNeg, [-n[0], -n[1], -n[2]], 0.68 * s, 0.042 * s, 0.30 * s, 0.15 * s, 8), [0.92, 0.70, 0.20], 0.96, 0.68, "gizmo_rotate");
      }
    }

    // 2. TILT circle (out-of-plane fan around markDir -> lies in {beamDir, planeNormal})
    if (activeMode === "tilt" || showAllRings) {
      const isAct = activeMode === "tilt" || activeMode === "free";
      const rt = R * 1.03;
      pushItem(
        buildTorusRing(pivot, b, n, m, rt, isAct ? tubeActive : tubeRef, isAct ? 44 : 32, isAct ? 8 : 6),
        [0.88, 0.35, 0.31],
        isAct ? 0.96 : 0.24,
        isAct ? 0.58 : 0.30,
        "gizmo_tilt"
      );
      if (activeMode === "tilt") {
        pushItem(buildRingTicks(pivot, b, n, m, rt, 0.24 * s, 0.032 * s), [0.98, 0.92, 0.86], 0.75, 0.5);
        pushItem(buildAngleSector(pivot, [-b[0], -b[1], -b[2]], n, m, rt * 0.95, moves.tilt), [0.88, 0.35, 0.31], 0.18, 0.45);
        const pTop = [pivot[0] - b[0] * rt, pivot[1] - b[1] * rt, pivot[2] - b[2] * rt];
        pushItem(buildArrow3D(pTop, n, 0.68 * s, 0.042 * s, 0.30 * s, 0.15 * s, 8), [0.92, 0.70, 0.20], 0.96, 0.68, "gizmo_tilt");
        pushItem(buildArrow3D(pTop, [-n[0], -n[1], -n[2]], 0.68 * s, 0.042 * s, 0.30 * s, 0.15 * s, 8), [0.92, 0.70, 0.20], 0.96, 0.68, "gizmo_tilt");
      }
    }

    // 3. ROCK circle (in-plane heel-toe around planeNormal -> lies in {beamDir, markDir})
    if (activeMode === "rock" || showAllRings) {
      const isAct = activeMode === "rock" || activeMode === "free";
      const rr = R * 0.97;
      pushItem(
        buildTorusRing(pivot, b, m, n, rr, isAct ? tubeActive : tubeRef, isAct ? 44 : 32, isAct ? 8 : 6),
        [0.24, 0.58, 0.90],
        isAct ? 0.96 : 0.24,
        isAct ? 0.58 : 0.30,
        "gizmo_rock"
      );
      if (activeMode === "rock") {
        pushItem(buildRingTicks(pivot, b, m, n, rr, 0.24 * s, 0.032 * s), [0.92, 0.95, 1.0], 0.75, 0.5);
        pushItem(buildAngleSector(pivot, [-b[0], -b[1], -b[2]], m, n, rr * 0.95, moves.rock), [0.24, 0.58, 0.90], 0.18, 0.45);
        const pTop = [pivot[0] - b[0] * rr, pivot[1] - b[1] * rr, pivot[2] - b[2] * rr];
        pushItem(buildArrow3D(pTop, m, 0.68 * s, 0.042 * s, 0.30 * s, 0.15 * s, 8), [0.92, 0.70, 0.20], 0.96, 0.68, "gizmo_rock");
        pushItem(buildArrow3D(pTop, [-m[0], -m[1], -m[2]], 0.68 * s, 0.042 * s, 0.30 * s, 0.15 * s, 8), [0.92, 0.70, 0.20], 0.96, 0.68, "gizmo_rock");
      }
    }
  } else if (activeMode === "slide") {
    // Sleek compact Blender Move Gizmo arrows on surface
    const len = 2.6 * s;
    pushItem(buildTorusRing(footCenter, m, n, b, 1.65 * s, 0.045 * s, 36, 6), [0.92, 0.84, 0.64], 0.45, 0.4, "gizmo_slide");
    pushItem(buildArrow3D(footCenter, m, len, 0.062 * s, 0.48 * s, 0.20 * s, 10), [0.88, 0.35, 0.31], 0.96, 0.58, "gizmo_slide");
    pushItem(buildArrow3D(footCenter, [-m[0], -m[1], -m[2]], len, 0.062 * s, 0.48 * s, 0.20 * s, 10), [0.88, 0.35, 0.31], 0.96, 0.58, "gizmo_slide");
    pushItem(buildArrow3D(footCenter, n, len, 0.062 * s, 0.48 * s, 0.20 * s, 10), [0.16, 0.74, 0.62], 0.96, 0.58, "gizmo_slide");
    pushItem(buildArrow3D(footCenter, [-n[0], -n[1], -n[2]], len, 0.062 * s, 0.48 * s, 0.20 * s, 10), [0.16, 0.74, 0.62], 0.96, 0.58, "gizmo_slide");
  } else if (activeMode === "compress") {
    // Compact downward pressure arrow along beamDir + skin force ring
    const c01 = Math.max(0, Math.min(1, (moves.compress || 0) / 100));
    const arrowStart = [
      ox - b[0] * (4.2 - c01 * 0.6) * rigScale,
      oy - b[1] * (4.2 - c01 * 0.6) * rigScale,
      oz - b[2] * (4.2 - c01 * 0.6) * rigScale,
    ];
    pushItem(buildArrow3D(arrowStart, b, (2.7 + c01 * 0.6) * s, 0.095 * s, 0.62 * s, 0.28 * s, 12), [0.92, 0.64, 0.16], 0.96, 0.68, "gizmo_compress");
    pushItem(buildTorusRing(footCenter, m, n, b, (1.85 - c01 * 0.35) * s, 0.065 * s, 36, 8), [0.92, 0.64, 0.16], 0.85, 0.62, "gizmo_compress");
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
      isActive ? 1.25 : 1.0,
      isActive ? 0.095 : 0.07,
      36,
      8
    );
    items.push({
      pickId: `winspot_${spot.id}`,
      tooltipKey: spot.tooltipKey,
      mesh: ring,
      color3D: isActive ? [0.92, 0.68, 0.18] : [0.16, 0.74, 0.64],
      opacity: isActive ? 0.94 : 0.74,
      emissive: isActive ? 0.65 : 0.42,
      visible: true,
      noOutline: true,
      isSurfaceOverlay: true,
      alwaysOnTop: isActive,
      priority: 3,
    });
  }
  return items;
}

/**
 * Build Blender-style 3D Object Transform Gizmo (RGB Rotation Rings / XYZ Arrows)
 * around the arm or thorax pivot whenever Brazo Libre 360° (Surface Edit) is active!
 */
export function buildSurfaceBlenderGizmo(center, tool = "rotate", axis = "free", radius = 5.6) {
  const items = [];
  const C_X = [0.95, 0.44, 0.42]; // Blender soft coral-red (+X)
  const C_Y = [0.58, 0.88, 0.44]; // Blender soft lime-green (+Y)
  const C_Z = [0.46, 0.70, 0.98]; // Blender soft sky-blue (+Z)

  if (tool === "rotate") {
    const specs = [
      { id: "surf_ring_x", ax: "x", u: [0, 1, 0], v: [0, 0, 1], w: [1, 0, 0], color: C_X, rMul: 1.0 },
      { id: "surf_ring_y", ax: "y", u: [1, 0, 0], v: [0, 0, 1], w: [0, 1, 0], color: C_Y, rMul: 1.05 },
      { id: "surf_ring_z", ax: "z", u: [1, 0, 0], v: [0, 1, 0], w: [0, 0, 1], color: C_Z, rMul: 0.95 },
    ];
    for (const s of specs) {
      const active = axis === "free" || axis === s.ax;
      const ring = buildTorusRing(
        center,
        s.u,
        s.v,
        s.w,
        radius * s.rMul,
        active ? 0.15 : 0.09,
        48,
        10
      );
      items.push({
        pickId: s.id,
        tooltipKey: "blender_arm_free",
        mesh: ring,
        color3D: s.color,
        opacity: active ? 0.96 : 0.26,
        emissive: active ? 0.72 : 0.24,
        visible: true,
        noOutline: true,
        alwaysOnTop: true,
        priority: active ? 6 : 3,
      });
    }
  } else if (tool === "grab" || tool === "scale") {
    const len = radius * 1.15;
    const specs = [
      { id: "surf_axis_x", ax: "x", dir: [1, 0, 0], color: C_X },
      { id: "surf_axis_y", ax: "y", dir: [0, 1, 0], color: C_Y },
      { id: "surf_axis_z", ax: "z", dir: [0, 0, 1], color: C_Z },
    ];
    for (const s of specs) {
      const active = axis === "free" || axis === s.ax;
      const arrow = buildArrow3D(
        center,
        s.dir,
        len,
        active ? 0.13 : 0.08,
        active ? 0.85 : 0.60,
        active ? 0.34 : 0.24,
        12
      );
      items.push({
        pickId: s.id,
        tooltipKey: "blender_arm_free",
        mesh: arrow,
        color3D: s.color,
        opacity: active ? 0.96 : 0.26,
        emissive: active ? 0.68 : 0.24,
        visible: true,
        noOutline: true,
        alwaysOnTop: true,
        priority: active ? 6 : 3,
      });
    }
  }

  return items;
}

/**
 * Build a sleek, surface-hugging acoustic contact footprint halo flush on the sculpted thorax skin
 * right beneath the transducer — color-coded by underlying wall tissue (emerald intercostal/subcostal,
 * amber costal cartilage, coral-red rib/sternum shadow) to give instant tactile/visual gliding feedback.
 */
export function buildThoraxContactHaloItem(contact, rigScale = 1.0) {
  if (!contact || !contact.surfacePoint || !contact.surfaceNormal) return null;
  const sn = contact.surfaceNormal;
  const nLen = Math.hypot(sn[0], sn[1], sn[2]) || 1;
  const n = [sn[0] / nLen, sn[1] / nLen, sn[2] / nLen];
  const ref = Math.abs(n[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
  const ux = ref[1] * n[2] - ref[2] * n[1];
  const uy = ref[2] * n[0] - ref[0] * n[2];
  const uz = ref[0] * n[1] - ref[1] * n[0];
  const uLen = Math.hypot(ux, uy, uz) || 1;
  const u = [ux / uLen, uy / uLen, uz / uLen];
  const vx = n[1] * u[2] - n[2] * u[1];
  const vy = n[2] * u[0] - n[0] * u[2];
  const vz = n[0] * u[1] - n[1] * u[0];
  const vLen = Math.hypot(vx, vy, vz) || 1;
  const v = [vx / vLen, vy / vLen, vz / vLen];
  const lift = 0.14 * rigScale;
  const center = [
    contact.surfacePoint[0] + n[0] * lift,
    contact.surfacePoint[1] + n[1] * lift,
    contact.surfacePoint[2] + n[2] * lift,
  ];

  let color3D = contact.useGel !== false ? [0.12, 0.84, 0.72] : [0.22, 0.76, 0.54]; // clean gel / intercostal contact
  let radius = 1.25 * rigScale;
  if ((contact.airDropoutPct || 0) >= 20) {
    color3D = [0.98, 0.32, 0.18]; // live air-gap drop-out warning!
    radius = 1.04 * rigScale;
  } else if (contact.boneBlocked) {
    color3D = [0.94, 0.44, 0.24]; // rib or sternum acoustic shadow
    radius = 1.12 * rigScale;
  } else if (contact.tissueType === "cartilage") {
    color3D = [0.92, 0.68, 0.18]; // costal cartilage
    radius = 1.18 * rigScale;
  } else if (contact.nearbyWindow && contact.nearbyWindow.inWindow) {
    color3D = [0.08, 0.94, 0.68]; // inside an echocardiographic acoustic window with full contact!
    radius = 1.44 * rigScale;
  }

  const ring = buildTorusRing(center, u, v, n, radius, 0.072 * rigScale, 32, 8);
  return {
    mesh: ring,
    color3D,
    opacity: (contact.airDropoutPct || 0) >= 20 ? 0.96 : contact.nearbyWindow?.inWindow ? 0.94 : 0.78,
    emissive: (contact.airDropoutPct || 0) >= 20 ? 0.76 : contact.nearbyWindow?.inWindow ? 0.68 : 0.48,
    visible: true,
    noOutline: true,
    isSurfaceOverlay: true,
    alwaysOnTop: false,
    shininess: 20,
  };
}



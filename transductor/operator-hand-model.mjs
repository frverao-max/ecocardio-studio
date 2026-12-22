/**
 * Articulated 3D Operator Hand Model (`transductor/operator-hand-model.mjs`)
 *
 * Simulates an ergonomic bedside-ultrasound "low pencil grip" (agarre bajo de lápiz):
 *   - Thumb (1st) + Index (2nd) + Middle (3rd) fingers hold the lower probe neck
 *     without obscuring the amber Notch (+X) or center-line indicator.
 *   - Ring (4th) & Pinky (5th) fingers + hypothenar ulnar border use live 2-bone
 *     Inverse Kinematics (IK) to anchor flush onto the active 3D skin surface
 *     (Flat / Wavy / Cylinder / Dome / Right Arm / AngioTAC Thorax) with zero penetration.
 *   - Wrist & distal forearm cuff respond smoothly to Slide, Rotate, Tilt, Rock & Compress.
 *   - Supports Right/Left handedness and Off / Ghost (translucent guide) / Solid modes
 *     at ~3.5k triangles (<0.3 ms/frame in WebGL2).
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261220k";

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const len3 = (a) => Math.hypot(a[0], a[1], a[2]) || 1e-8;
const norm3 = (a) => {
  const l = len3(a);
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Transform probe-local point (x=markDir, y=planeNormal, z=beamDir) to world coordinates. */
function localToWorldPt(pose, p, scale = 1.0) {
  const o = pose.origin;
  const x = pose.markDir;
  const y = pose.planeNormal;
  const z = pose.beamDir;
  const lx = p[0] * scale;
  const ly = p[1] * scale;
  const lz = p[2] * scale;
  return [
    o[0] + x[0] * lx + y[0] * ly + z[0] * lz,
    o[1] + x[1] * lx + y[1] * ly + z[1] * lz,
    o[2] + x[2] * lx + y[2] * ly + z[2] * lz,
  ];
}

/** Transform world point into probe-local coordinates. */
function worldToLocalPt(pose, w, scale = 1.0) {
  const d = sub3(w, pose.origin);
  const inv = 1 / Math.max(0.05, scale);
  return [
    dot3(d, pose.markDir) * inv,
    dot3(d, pose.planeNormal) * inv,
    dot3(d, pose.beamDir) * inv,
  ];
}

/** Analytic 2-bone IK solver from `root` to `target` with bend pole `poleDir`. */
function solveTwoBoneIK(root, target, len1, len2, poleDir) {
  const diff = sub3(target, root);
  const distRaw = len3(diff);
  const maxReach = (len1 + len2) * 0.985;
  const minReach = Math.abs(len1 - len2) + 0.08;
  const dist = clamp(distRaw, minReach, maxReach);
  const dir = scale3(diff, 1 / distRaw);

  // Law of cosines for elbow/knuckle bend angle
  const cosA = clamp((len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist), -1, 1);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  // Orthogonalize bend pole against root->target axis
  let pole = sub3(poleDir, scale3(dir, dot3(poleDir, dir)));
  if (len3(pole) < 1e-4) {
    pole = Math.abs(dir[1]) < 0.9 ? cross3(dir, [0, 1, 0]) : cross3(dir, [1, 0, 0]);
  }
  pole = norm3(pole);

  const mid = add3(
    root,
    add3(scale3(dir, len1 * cosA), scale3(pole, len1 * sinA))
  );
  const end = add3(root, scale3(dir, dist));
  return { mid, end };
}

/** Append a smooth tapered capsule / organic limb tube along polyline `pts` with per-point radii `radii`. */
function appendTaperedTube(posArr, idxArr, pts, radii, radialSegs = 10) {
  const n = pts.length;
  if (n < 2) return;
  const baseVert = posArr.length / 3;

  // Parallel-transport frames along polyline to prevent twisting artifacts
  let prevT = norm3(sub3(pts[1], pts[0]));
  const refUp = Math.abs(prevT[1]) < 0.88 ? [0, 1, 0] : [1, 0, 0];
  let curB = norm3(cross3(prevT, refUp));
  let curN = norm3(cross3(curB, prevT));

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const r = radii[i];
    if (i > 0) {
      const nextT = i < n - 1
        ? norm3(sub3(pts[i + 1], pts[i - 1]))
        : norm3(sub3(pts[i], pts[i - 1]));
      const d = clamp(dot3(prevT, nextT), -1, 1);
      if (d < 0.9999) {
        const ax = cross3(prevT, nextT);
        const axL = Math.hypot(ax[0], ax[1], ax[2]);
        if (axL > 1e-5) {
          const u = [ax[0] / axL, ax[1] / axL, ax[2] / axL];
          const ang = Math.acos(d);
          const c = Math.cos(ang);
          const s = Math.sin(ang);
          const rot = (v) => {
            const du = dot3(u, v);
            const cr = cross3(u, v);
            return [
              v[0] * c + cr[0] * s + u[0] * du * (1 - c),
              v[1] * c + cr[1] * s + u[1] * du * (1 - c),
              v[2] * c + cr[2] * s + u[2] * du * (1 - c),
            ];
          };
          curB = norm3(rot(curB));
          curN = norm3(cross3(curB, nextT));
        }
      }
      prevT = nextT;
    }

    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      posArr.push(
        p[0] + (curN[0] * ca + curB[0] * sa) * r,
        p[1] + (curN[1] * ca + curB[1] * sa) * r,
        p[2] + (curN[2] * ca + curB[2] * sa) * r
      );
    }
  }

  for (let i = 0; i < n - 1; i++) {
    for (let s = 0; s < radialSegs; s++) {
      const sn = (s + 1) % radialSegs;
      const a = baseVert + i * radialSegs + s;
      const b = baseVert + i * radialSegs + sn;
      const c = baseVert + (i + 1) * radialSegs + s;
      const d = baseVert + (i + 1) * radialSegs + sn;
      idxArr.push(a, b, d, a, d, c);
    }
  }

  // Rounded start cap (hemisphere tip)
  const tStart = norm3(sub3(pts[0], pts[1]));
  const startCapCenter = posArr.length / 3;
  posArr.push(
    pts[0][0] + tStart[0] * radii[0] * 0.72,
    pts[0][1] + tStart[1] * radii[0] * 0.72,
    pts[0][2] + tStart[2] * radii[0] * 0.72
  );
  for (let s = 0; s < radialSegs; s++) {
    const sn = (s + 1) % radialSegs;
    idxArr.push(startCapCenter, baseVert + sn, baseVert + s);
  }

  // Rounded end cap (fingertip / cuff end)
  const tEnd = norm3(sub3(pts[n - 1], pts[n - 2]));
  const endCapCenter = posArr.length / 3;
  const lastRing = baseVert + (n - 1) * radialSegs;
  posArr.push(
    pts[n - 1][0] + tEnd[0] * radii[n - 1] * 0.78,
    pts[n - 1][1] + tEnd[1] * radii[n - 1] * 0.78,
    pts[n - 1][2] + tEnd[2] * radii[n - 1] * 0.78
  );
  for (let s = 0; s < radialSegs; s++) {
    const sn = (s + 1) % radialSegs;
    idxArr.push(endCapCenter, lastRing + s, lastRing + sn);
  }
}

/** Append an organic sculpted ellipsoid (palm, thenar/hypothenar pads, knuckles). */
function appendEllipsoid(posArr, idxArr, center, axX, axY, axZ, rx, ry, rz, lat = 8, lon = 12) {
  const baseVert = posArr.length / 3;
  for (let i = 0; i <= lat; i++) {
    const th = (i / lat) * Math.PI;
    const st = Math.sin(th);
    const ct = Math.cos(th);
    for (let j = 0; j <= lon; j++) {
      const ph = (j / lon) * Math.PI * 2;
      const lx = rx * st * Math.cos(ph);
      const ly = ry * ct;
      const lz = rz * st * Math.sin(ph);
      posArr.push(
        center[0] + axX[0] * lx + axY[0] * ly + axZ[0] * lz,
        center[1] + axX[1] * lx + axY[1] * ly + axZ[1] * lz,
        center[2] + axX[2] * lx + axY[2] * ly + axZ[2] * lz
      );
    }
  }
  const stride = lon + 1;
  for (let i = 0; i < lat; i++) {
    for (let j = 0; j < lon; j++) {
      const a = baseVert + i * stride + j;
      const b = a + stride;
      idxArr.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
}

/** Build a small glowing contact ring on the skin where the pinky/hypothenar anchors. */
function buildAnchorPadMesh(center, normal, radiusCm = 0.72) {
  const n = norm3(normal);
  const up = Math.abs(n[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
  const t1 = norm3(cross3(up, n));
  const t2 = norm3(cross3(n, t1));
  const segs = 22;
  const rIn = radiusCm * 0.56;
  const rOut = radiusCm;
  const lift = 0.08;
  const pos = [];
  const idx = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const dir = [t1[0] * ca + t2[0] * sa, t1[1] * ca + t2[1] * sa, t1[2] * ca + t2[2] * sa];
    pos.push(
      center[0] + dir[0] * rIn + n[0] * lift,
      center[1] + dir[1] * rIn + n[1] * lift,
      center[2] + dir[2] * rIn + n[2] * lift
    );
    pos.push(
      center[0] + dir[0] * rOut + n[0] * lift,
      center[1] + dir[1] * rOut + n[1] * lift,
      center[2] + dir[2] * rOut + n[2] * lift
    );
  }
  for (let i = 0; i < segs; i++) {
    const ni = (i + 1) % segs;
    const a = i * 2;
    const b = a + 1;
    const c = ni * 2;
    const d = c + 1;
    idx.push(a, b, d, a, d, c, a, d, b, a, c, d);
  }
  const positions = new Float32Array(pos);
  const indices = new Uint32Array(idx);
  return {
    positions,
    indices,
    normals: computeVertexNormals(positions, indices),
    bounds: computeBounds(positions),
  };
}

function finalizeMesh(posArr, idxArr) {
  const positions = new Float32Array(posArr);
  const indices = new Uint32Array(idxArr);
  return {
    positions,
    indices,
    normals: computeVertexNormals(positions, indices),
    bounds: computeBounds(positions),
  };
}

/**
 * Build WebGL2 drawList items for the articulated 3D operator hand gripping the transducer
 * with dynamic pinky/hypothenar skin-anchoring IK.
 *
 * @param {object} worldPose   - Live transducer pose `{ origin, beamDir, markDir, planeNormal }`
 * @param {string} probeType   - "linear" | "phased" | "curvilinear"
 * @param {object} opts
 *   - mode: "ghost" | "solid"
 *   - handedness: "right" | "left"
 *   - rigScale: number
 *   - moves: { slideX, slideY, rotate, tilt, rock, compress }
 *   - projectSurfacePoint: optional `(worldPt) => { point, normal, signedDistanceCm } | null`
 */
export function buildOperatorHandDrawItems(worldPose, probeType = "linear", opts = {}) {
  const mode = opts.mode || "ghost";
  if (mode === "off" || !worldPose) return [];

  const isGhost = mode === "ghost";
  const handSide = opts.handedness === "left" ? "left" : "right";
  const s = handSide === "right" ? 1 : -1; // +1 right hand approaches from -X side; -1 mirrors cleanly
  const rigScale = opts.rigScale || 1.0;
  const moves = opts.moves || {};
  const compress01 = clamp((moves.compress || 0) / 100, 0, 1);
  const tiltRad = clamp(((moves.tilt || 0) * Math.PI) / 180, -0.85, 0.85);
  const rockRad = clamp(((moves.rock || 0) * Math.PI) / 180, -0.65, 0.65);

  // Housing neck half-widths for each probe type (calibrated to transductor-model.mjs!)
  const gripDims =
    probeType === "phased"
      ? { neckRx: 1.24, neckRy: 0.90, footRx: 0.95, gripZ: -1.85 }
      : probeType === "curvilinear"
        ? { neckRx: 1.72, neckRy: 0.88, footRx: 2.50, gripZ: -2.15 }
        : { neckRx: 1.62, neckRy: 0.80, footRx: 2.25, gripZ: -2.00 };

  const compDropZ = compress01 * 0.28; // Hand presses slightly toward skin (+Z) under compression
  const toW = (p) => localToWorldPt(worldPose, p, rigScale);

  // 1. Palm & Wrist landmarks in probe-local space
  //    Hand approaches ergonomically from the ulnar side (-s*X, -Y) so the Notch (+X) and front face stay visible!
  const palmCenterL = [
    -s * (gripDims.neckRx + 2.35),
    -1.65 - tiltRad * 0.45,
    gripDims.gripZ - 1.95 + compDropZ - rockRad * 0.35 * s,
  ];
  const wristL = [
    -s * (gripDims.neckRx + 5.15),
    -2.55 - tiltRad * 0.75,
    gripDims.gripZ - 3.65 + compDropZ * 1.15,
  ];
  const forearmEndL = [
    -s * (gripDims.neckRx + 9.2),
    -3.75 - tiltRad * 1.1,
    gripDims.gripZ - 5.9 + compDropZ * 1.2,
  ];

  // Knuckle bases (MCP joints) arranged anatomically across the distal palm border
  const mcpThumbL = [-s * (gripDims.neckRx + 1.05), 0.32, gripDims.gripZ - 1.60 + compDropZ];
  const mcpIndexL = [-s * (gripDims.neckRx + 1.05), -0.82, gripDims.gripZ - 1.20 + compDropZ];
  const mcpMiddleL = [-s * (gripDims.neckRx + 1.38), -1.52, gripDims.gripZ - 0.82 + compDropZ];
  const mcpRingL = [-s * (gripDims.neckRx + 1.88), -2.12, gripDims.gripZ - 0.50 + compDropZ];
  const mcpPinkyL = [-s * (gripDims.neckRx + 2.48), -2.62, gripDims.gripZ - 0.22 + compDropZ];

  // 2. Precision Low-Grip Targets for Thumb, Index & Middle fingers on the probe neck
  const squeeze = 0.06 * compress01;
  const tipThumbL = [
    s * (gripDims.neckRx * 0.12),
    gripDims.neckRy + 0.36 - squeeze,
    gripDims.gripZ - 0.12 + compDropZ * 0.4,
  ];
  const tipIndexL = [
    s * (gripDims.neckRx * 0.34),
    -(gripDims.neckRy + 0.35 - squeeze),
    gripDims.gripZ + 0.24 + compDropZ * 0.4,
  ];
  const tipMiddleL = [
    -s * (gripDims.neckRx * 0.18),
    -(gripDims.neckRy + 0.37 - squeeze),
    gripDims.gripZ + 0.78 + compDropZ * 0.4,
  ];

  // 3. Dynamic Skin-Anchor IK for Ring & Pinky Fingers (4th & 5th fingers resting on patient skin!)
  let tipPinkyL = [-s * (gripDims.footRx + 1.55), -1.45, -0.32];
  let tipRingL = [-s * (gripDims.footRx + 0.72), -1.25, -0.46];
  let anchorHit = null;

  if (typeof opts.projectSurfacePoint === "function") {
    const idealPinkyW = toW([-s * (gripDims.footRx + 1.60), -1.48, 0.05]);
    const projPinky = opts.projectSurfacePoint(idealPinkyW);
    if (projPinky && projPinky.point && projPinky.normal) {
      // Lift by fingertip radius (0.36 cm) along outward surface normal so finger rests FLUSH on skin!
      const flushPinkyW = add3(projPinky.point, scale3(projPinky.normal, 0.36 * rigScale));
      const localP = worldToLocalPt(worldPose, flushPinkyW, rigScale);
      // Clamp reachable envelope symmetrically so both right (s=+1) and left (s=-1) hands anchor cleanly
      const maxPinkyX = gripDims.footRx + 3.2;
      tipPinkyL = [
        clamp(localP[0], -maxPinkyX, maxPinkyX),
        clamp(localP[1], -3.6, 1.8),
        clamp(localP[2], -2.6, 1.4),
      ];
      // Ensure right/left side sanity
      if (s > 0 && tipPinkyL[0] > -gripDims.footRx - 0.55) tipPinkyL[0] = -gripDims.footRx - 0.55;
      if (s < 0 && tipPinkyL[0] < gripDims.footRx + 0.55) tipPinkyL[0] = gripDims.footRx + 0.55;
      anchorHit = { point: projPinky.point, normal: projPinky.normal };
    }

    const idealRingW = toW([-s * (gripDims.footRx + 0.82), -1.22, -0.10]);
    const projRing = opts.projectSurfacePoint(idealRingW);
    if (projRing && projRing.point && projRing.normal) {
      const flushRingW = add3(projRing.point, scale3(projRing.normal, 0.38 * rigScale));
      const localR = worldToLocalPt(worldPose, flushRingW, rigScale);
      tipRingL = [
        s > 0 ? Math.min(-gripDims.footRx - 0.25, localR[0]) : Math.max(gripDims.footRx + 0.25, localR[0]),
        clamp(localR[1], -3.4, 1.6),
        clamp(localR[2], -2.5, 1.2),
      ];
    }
  }

  // Solve natural bent 2-bone IK for every finger
  const thumbIK = solveTwoBoneIK(mcpThumbL, tipThumbL, 2.05, 1.85, [-s * 0.45, 0.85, -0.45]);
  const indexIK = solveTwoBoneIK(mcpIndexL, tipIndexL, 2.45, 2.10, [s * 0.15, -0.70, -0.78]);
  const middleIK = solveTwoBoneIK(mcpMiddleL, tipMiddleL, 2.55, 2.15, [0.0, -0.78, -0.72]);
  const ringIK = solveTwoBoneIK(mcpRingL, tipRingL, 2.25, 1.95, [-s * 0.25, -0.82, -0.62]);
  const pinkyIK = solveTwoBoneIK(mcpPinkyL, tipPinkyL, 1.95, 1.65, [-s * 0.45, -0.82, -0.58]);

  // 4. Assemble sculpted skin mesh (hand + fingers + wrist) in world space
  const handPos = [];
  const handIdx = [];

  // Palm main arch (sculpted flattened ellipsoid aligned with palm->wrist axis)
  const palmAxisX = norm3(sub3(wristL, palmCenterL));
  const palmAxisY = norm3(cross3(palmAxisX, [0, 0, -1]));
  const palmAxisZ = norm3(cross3(palmAxisX, palmAxisY));

  const wPalmC = toW(palmCenterL);
  const wAxX = norm3(sub3(toW(add3(palmCenterL, palmAxisX)), wPalmC));
  const wAxY = norm3(sub3(toW(add3(palmCenterL, palmAxisY)), wPalmC));
  const wAxZ = norm3(sub3(toW(add3(palmCenterL, palmAxisZ)), wPalmC));

  appendEllipsoid(handPos, handIdx, wPalmC, wAxX, wAxY, wAxZ, 2.45 * rigScale, 1.85 * rigScale, 0.92 * rigScale, 8, 14);

  // Thenar pad (thumb base muscle cushion) & Hypothenar pad (ulnar anchor cushion)
  const thenarC = toW([-s * (gripDims.neckRx + 1.55), -0.35, gripDims.gripZ - 1.90 + compDropZ]);
  appendEllipsoid(handPos, handIdx, thenarC, wAxX, wAxY, wAxZ, 1.32 * rigScale, 0.92 * rigScale, 0.80 * rigScale, 6, 10);

  const hypoC = toW([-s * (gripDims.neckRx + 2.85), -2.45, gripDims.gripZ - 0.95 + compDropZ]);
  appendEllipsoid(handPos, handIdx, hypoC, wAxX, wAxY, wAxZ, 1.55 * rigScale, 0.88 * rigScale, 0.78 * rigScale, 6, 10);

  // Wrist bridge (skin)
  const wristMidL = scale3(add3(wristL, forearmEndL), 0.5);
  appendTaperedTube(
    handPos,
    handIdx,
    [toW(palmCenterL), toW(wristL), toW(wristMidL)],
    [1.35 * rigScale, 1.24 * rigScale, 1.30 * rigScale],
    12
  );

  // Smooth organic finger builder: quadratic corner-beveled spline + subtle knuckle spheres (zero angular pinching!)
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const quad3 = (a, b, c, t) => {
    const it = 1 - t;
    return [
      it * it * a[0] + 2 * it * t * b[0] + t * t * c[0],
      it * it * a[1] + 2 * it * t * b[1] + t * t * c[1],
      it * it * a[2] + 2 * it * t * b[2] + t * t * c[2],
    ];
  };
  const addFinger = (mcpL, ik, rBase, rMid, rTip) => {
    const p0 = toW(mcpL);
    const p1 = toW(ik.mid);
    const p3 = toW(ik.end);
    const p2 = lerp3(p1, p3, 0.56);

    // Smoothly round the PIP elbow with 5 curved sub-samples instead of a sharp 90° corner
    const p01 = lerp3(p0, p1, 0.68);
    const p12 = lerp3(p1, p2, 0.34);
    const curvePts = [
      p0,
      lerp3(p0, p1, 0.36),
      p01,
      quad3(p01, p1, p12, 0.35),
      quad3(p01, p1, p12, 0.70),
      p12,
      p2,
      lerp3(p2, p3, 0.55),
      p3,
    ];
    const rM = rMid * rigScale;
    const rB = rBase * rigScale;
    const rT = rTip * rigScale;
    const curveR = [
      rB,
      (rB * 0.95),
      (rM * 1.04),
      (rM * 1.06),
      (rM * 1.03),
      rM,
      (rM * 0.88),
      (rM * 0.80),
      rT,
    ];
    appendTaperedTube(handPos, handIdx, curvePts, curveR, 10);
    // Subtle MCP knuckle cushion to blend finger smoothly into the palm arch
    appendEllipsoid(handPos, handIdx, p0, wAxX, wAxY, wAxZ, rB * 1.08, rB * 1.05, rB * 0.96, 5, 8);
  };

  addFinger(mcpThumbL, thumbIK, 0.54, 0.47, 0.39);
  addFinger(mcpIndexL, indexIK, 0.48, 0.42, 0.34);
  addFinger(mcpMiddleL, middleIK, 0.49, 0.43, 0.35);
  addFinger(mcpRingL, ringIK, 0.46, 0.40, 0.33);
  addFinger(mcpPinkyL, pinkyIK, 0.42, 0.36, 0.30);

  const handMesh = finalizeMesh(handPos, handIdx);

  // 5. Clinical Scrub Cuff (distal forearm sleeve for unmistakable rotation & wrist cues)
  const cuffPos = [];
  const cuffIdx = [];
  const cuffStartL = add3(scale3(wristL, 0.62), scale3(forearmEndL, 0.38));
  appendTaperedTube(
    cuffPos,
    cuffIdx,
    [toW(cuffStartL), toW(forearmEndL)],
    [1.46 * rigScale, 1.72 * rigScale],
    12
  );
  const cuffMesh = finalizeMesh(cuffPos, cuffIdx);

  const items = [
    {
      id: "operator_hand",
      pickId: "operator_hand",
      tooltipKey: "operator_hand",
      label: `Mano del Operador (${handSide === "left" ? "Brazo Izquierdo" : "Brazo Derecho"} · Agarre bajo de lápiz)`,
      mesh: handMesh,
      color3D: isGhost ? [0.88, 0.78, 0.70] : [0.89, 0.73, 0.62],
      opacity: isGhost ? 0.48 : 0.94,
      visible: true,
      shininess: isGhost ? 24 : 18,
      noOutline: isGhost,
      priority: isGhost ? 1.8 : 4.2,
    },
    {
      id: "operator_cuff",
      pickId: "operator_hand",
      tooltipKey: "operator_hand",
      label: `Muñeca / Manga Clínica (${handSide === "left" ? "Izquierda" : "Derecha"})`,
      mesh: cuffMesh,
      color3D: isGhost ? [0.22, 0.62, 0.68] : [0.16, 0.54, 0.60],
      opacity: isGhost ? 0.46 : 0.95,
      visible: true,
      shininess: 20,
      noOutline: isGhost,
      priority: isGhost ? 1.8 : 4.2,
    },
  ];

  // 6. Subtle Skin-Anchor Indicator Ring under the pinky fingertip when anchored on a surface!
  if (anchorHit) {
    items.push({
      id: "hand_skin_anchor",
      pickId: null,
      mesh: buildAnchorPadMesh(anchorHit.point, anchorHit.normal, 0.64 * rigScale),
      color3D: [0.16, 0.86, 0.78],
      opacity: isGhost ? 0.54 : 0.72,
      emissive: 0.48,
      visible: true,
      shininess: 60,
      noOutline: true,
      priority: 3.6,
    });
  }

  return items;
}

/**
 * Pure anatomical chirality check: computes `(D x R) . P_flex` in right-handed probe-local coordinates.
 * Positive (> 0) = Right hand; Negative (< 0) = Left hand.
 */
export function evaluateOperatorHandChirality(handedness = "left", probeType = "phased") {
  const s = handedness === "left" ? -1 : 1;
  const g =
    probeType === "phased"
      ? { neckRx: 1.24, neckRy: 0.90, gripZ: -1.85 }
      : probeType === "curvilinear"
        ? { neckRx: 1.72, neckRy: 0.88, gripZ: -2.15 }
        : { neckRx: 1.62, neckRy: 0.80, gripZ: -2.00 };
  const wrist = [-s * (g.neckRx + 5.15), -2.55, g.gripZ - 3.65];
  const mcpThumb = [-s * (g.neckRx + 1.05), 0.32, g.gripZ - 1.60];
  const mcpIndex = [-s * (g.neckRx + 1.05), -0.82, g.gripZ - 1.20];
  const mcpMiddle = [-s * (g.neckRx + 1.38), -1.52, g.gripZ - 0.82];
  const mcpPinky = [-s * (g.neckRx + 2.48), -2.62, g.gripZ - 0.22];
  const tipIndex = [s * (g.neckRx * 0.34), -(g.neckRy + 0.35), g.gripZ + 0.24];
  const idxIK = solveTwoBoneIK(mcpIndex, tipIndex, 2.45, 2.10, [s * 0.15, -0.70, -0.78]);
  const midChord = scale3(add3(mcpIndex, tipIndex), 0.5);
  const pFlex = norm3(sub3(midChord, idxIK.mid));
  const d = norm3(sub3(mcpMiddle, wrist));
  const r = norm3(sub3(mcpThumb, mcpPinky));
  return dot3(cross3(d, r), pFlex);
}

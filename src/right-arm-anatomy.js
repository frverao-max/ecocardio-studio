/**
 * Real-Anatomy Right Upper Limb Builder (Netter 5th Ed. Section 6 · Plates 400–437).
 * Full anatomical right arm in supination (~43 cm: Mid/Distal Arm + Elbow/Cubital Fossa
 * + Full Forearm + Wrist/Carpal Tunnel + Anatomical Right Hand with Lateral Thumb).
 *
 * Coordinate Frame (centimeters, matching ecocardio-studio):
 *   -X = Lateral / Radial (Thumb side -> LEFT on vascular ultrasound monitor)
 *   +X = Medial / Ulnar   (Pinky side -> RIGHT on vascular ultrasound monitor)
 *   +Y = Proximal (Mid-Arm +18.5 cm -> Elbow +7.0 cm -> Mid-Forearm -2.0 cm)
 *   -Y = Distal   (Wrist -11.4 cm -> Right Hand & Fingers -13.0..-24.5 cm)
 *   +Z = Anterior / Volar (Skin ~5.05..5.70 cm where the linear probe sits)
 *   -Z = Posterior / Dorsal (Triceps, Olecranon, Extensor compartment)
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261220k";

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function makeMesh(positions, indices) {
  const pos = positions instanceof Float32Array ? positions : new Float32Array(positions);
  const idx = indices instanceof Uint32Array ? indices : new Uint32Array(indices);
  return {
    positions: pos,
    normals: computeVertexNormals(pos, idx),
    indices: idx,
    bounds: computeBounds(pos),
  };
}

function mergeMeshes(list) {
  let totalPos = 0;
  let totalIdx = 0;
  for (const m of list) {
    totalPos += m.positions.length;
    totalIdx += m.indices.length;
  }
  const pos = new Float32Array(totalPos);
  const idx = new Uint32Array(totalIdx);
  let pOff = 0;
  let iOff = 0;
  let vOff = 0;
  for (const m of list) {
    pos.set(m.positions, pOff);
    for (let k = 0; k < m.indices.length; k++) {
      idx[iOff + k] = m.indices[k] + vOff;
    }
    pOff += m.positions.length;
    iOff += m.indices.length;
    vOff += m.positions.length / 3;
  }
  return makeMesh(pos, idx);
}

function sampleSpline(ctrlPts, samplesPerSeg = 6) {
  if (ctrlPts.length <= 2) return ctrlPts;
  const out = [];
  const n = ctrlPts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrlPts[Math.max(0, i - 1)];
    const p1 = ctrlPts[i];
    const p2 = ctrlPts[i + 1];
    const p3 = ctrlPts[Math.min(n - 1, i + 2)];
    const steps = i === n - 2 ? samplesPerSeg : samplesPerSeg - 1;
    for (let s = 0; s <= steps; s++) {
      const t = s / samplesPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      const z = 0.5 * ((2 * p1[2]) + (-p0[2] + p2[2]) * t + (2 * p0[2] - 5 * p1[2] + 4 * p2[2] - p3[2]) * t2 + (-p0[2] + 3 * p1[2] - 3 * p2[2] + p3[2]) * t3);
      out.push([x, y, z]);
    }
  }
  return out;
}

/**
 * Curved elliptical tube recording ringCenters for real-time venous compression
 * and arterial pulsatility, with optional per-ring angle twist & shape modulation.
 */
function buildTubeWithCenters(centerline, radiusA, radiusB, segs = 18, closedEnds = true, shapeFn = null) {
  const rings = centerline.length;
  const pos = [];
  const centers = [];
  const idx = [];

  for (let i = 0; i < rings; i++) {
    const p = centerline[i];
    const pPrev = centerline[Math.max(0, i - 1)];
    const pNext = centerline[Math.min(rings - 1, i + 1)];
    let tx = pNext[0] - pPrev[0];
    let ty = pNext[1] - pPrev[1];
    let tz = pNext[2] - pPrev[2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen; ty /= tLen; tz /= tLen;

    // Keep local basis aligned with anatomical lateral (X) & anterior-posterior (Z)
    let bx = 1 - tx * tx;
    let by = -tx * ty;
    let bz = -tx * tz;
    let bLen = Math.hypot(bx, by, bz);
    if (bLen < 0.15) {
      bx = 0; by = 1 - ty * ty; bz = -ty * tz;
      bLen = Math.hypot(bx, by, bz) || 1;
    }
    bx /= bLen; by /= bLen; bz /= bLen;

    const nx = ty * bz - tz * by;
    const ny = tz * bx - tx * bz;
    const nz = tx * by - ty * bx;

    const u = i / Math.max(1, rings - 1);
    const rA = typeof radiusA === "function" ? radiusA(u, p) : radiusA;
    const rB = typeof radiusB === "function" ? radiusB(u, p) : radiusB;

    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      let ca = Math.cos(ang) * rA;
      let sa = Math.sin(ang) * rB;
      if (shapeFn) {
        [ca, sa] = shapeFn(ca, sa, ang, u, p);
      }
      pos.push(p[0] + bx * ca + nx * sa, p[1] + by * ca + ny * sa, p[2] + bz * ca + nz * sa);
      centers.push(p[0], p[1], p[2]);
    }
  }

  for (let i = 0; i < rings - 1; i++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      const a = i * segs + s;
      const b = i * segs + sn;
      const c = (i + 1) * segs + s;
      const d = (i + 1) * segs + sn;
      idx.push(a, b, d, a, d, c);
    }
  }

  if (closedEnds) {
    const startCenterIdx = pos.length / 3;
    pos.push(...centerline[0]);
    centers.push(...centerline[0]);
    for (let s = 0; s < segs; s++) {
      idx.push(startCenterIdx, (s + 1) % segs, s);
    }
    const endCenterIdx = pos.length / 3;
    pos.push(...centerline[rings - 1]);
    centers.push(...centerline[rings - 1]);
    const base = (rings - 1) * segs;
    for (let s = 0; s < segs; s++) {
      idx.push(endCenterIdx, base + s, base + ((s + 1) % segs));
    }
  }

  const mesh = makeMesh(pos, idx);
  mesh.ringCenters = new Float32Array(centers);
  return mesh;
}

function mergeMeshesWithCenters(list) {
  const merged = mergeMeshes(list);
  const rc = new Float32Array(merged.positions.length);
  let off = 0;
  for (const m of list) {
    if (m.ringCenters) rc.set(m.ringCenters, off);
    else rc.set(m.positions, off);
    off += m.positions.length;
  }
  merged.ringCenters = rc;
  return merged;
}

function buildEllipsoid(center, radii, rings = 12, segs = 18, deformFn = null) {
  const pos = [];
  const idx = [];
  for (let r = 0; r <= rings; r++) {
    const phi = (r / rings) * Math.PI;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    for (let s = 0; s <= segs; s++) {
      const theta = (s / segs) * Math.PI * 2;
      const ux = sp * Math.cos(theta);
      const uy = cp;
      const uz = sp * Math.sin(theta);
      let x = center[0] + ux * radii[0];
      let y = center[1] + uy * radii[1];
      let z = center[2] + uz * radii[2];
      if (deformFn) [x, y, z] = deformFn([x, y, z], ux, uy, uz);
      pos.push(x, y, z);
    }
  }
  const stride = segs + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  return makeMesh(pos, idx);
}

function buildSheet(ny, nx, evalFn) {
  const pos = [];
  const idx = [];
  const stride = nx + 1;
  for (let iy = 0; iy <= ny; iy++) {
    const vy = iy / ny;
    for (let ix = 0; ix <= nx; ix++) {
      const vx = ix / nx;
      const [x, y, z] = evalFn(vx, vy);
      pos.push(x, y, z);
    }
  }
  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }
  return makeMesh(pos, idx);
}

// =============================================================================
// ANATOMICAL SKIN ENVELOPE FUNCTION (NETTER LÁM. 400, 423, 437)
// Shared by the 3D skin mesh AND the probe pose so the transducer stays 100%
// flush against the anterior volar skin at every level from Wrist to Mid-Arm!
// =============================================================================

/**
 * Returns { halfX, halfZ, centerZ, volarZ, dorsalZ } in cm for any Y along the right limb
 * (y = -13.0 wrist .. +18.5 mid-arm).
 */
export function rightArmCrossSection(y) {
  const yc = clamp(y, -13.2, 18.5);
  // Key anatomical stations [y, halfX, halfZ, centerZ] calibrated to Netter Lám. 423 & 437:
  // Keeps anterior volar skin smoothly near Z = 5.05 (wrist) -> 5.30 (mid-forearm) -> 5.50 (cubital) -> 5.68 (mid-arm)
  const stations = [
    [-13.2, 3.05, 1.92, 3.12], // Wrist / carpal crease
    [-11.4, 3.08, 1.98, 3.08], // Distal wrist / radial pulse (Lám. 437 distal)
    [-6.8,  3.42, 2.38, 2.82], // Distal-mid forearm taper
    [-2.0,  3.82, 2.75, 2.55], // Mid forearm (Lám. 437 middle)
    [2.6,   4.36, 3.22, 2.22], // Proximal forearm flexor/brachioradialis belly (Lám. 437 proximal)
    [5.6,   4.50, 3.55, 1.95], // Cubital fossa (Lám. 434/435)
    [7.4,   4.68, 3.68, 1.84], // Elbow epicondyles + olecranon (Lám. 424)
    [11.5,  4.56, 4.12, 1.48], // Distal arm / PICC zone (Lám. 423 distal-mid)
    [15.2,  4.66, 4.35, 1.32], // Mid-arm biceps belly (Lám. 423 mid)
    [18.5,  4.75, 4.48, 1.22], // Proximal-mid arm (Lám. 423 proximal)
  ];

  let i = 0;
  while (i < stations.length - 2 && yc > stations[i + 1][0]) i++;
  const s0 = stations[i];
  const s1 = stations[i + 1];
  const tRaw = (yc - s0[0]) / Math.max(1e-5, s1[0] - s0[0]);
  const t = tRaw * tRaw * (3 - 2 * tRaw); // C1 smoothstep interpolation

  const halfX = s0[1] + (s1[1] - s0[1]) * t;
  const halfZ = s0[2] + (s1[2] - s0[2]) * t;
  const centerZ = s0[3] + (s1[3] - s0[3]) * t;
  return {
    halfX,
    halfZ,
    centerZ,
    volarZ: centerZ + halfZ,
    dorsalZ: centerZ - halfZ,
  };
}

/**
 * Exact anterior volar skin Z coordinate (cm) at any (x, y) on the right upper limb,
 * used to seat the linear ultrasound transducer flush on the skin at every slide position!
 */
export function rightArmVolarSurfaceZ(y, x = 0) {
  const cs = rightArmCrossSection(y);
  const u = clamp(x / Math.max(1.2, cs.halfX), -0.88, 0.88);
  const sz = Math.sqrt(Math.max(0.04, 1 - u * u));
  // Subtle cubital fossa central dimple around y ~ +6.0 cm & flattened volar forearm face
  const cubitalDip = Math.exp(-Math.pow((y - 6.0) / 1.9, 2)) * Math.exp(-u * u * 3.0) * 0.14;
  const volarFlat = Math.pow(sz, 0.84);
  return cs.centerZ + volarFlat * cs.halfZ - cubitalDip;
}

// =============================================================================
// LAYER 1: RIGHT UPPER LIMB SKIN + RIGHT HAND (SUPINATION) + DEEP FASCIA
// =============================================================================

function buildRightArmSkinSleeve() {
  const yMin = -13.2;
  const yMax = 18.5;
  const ny = 64;
  const segs = 40;
  const pos = [];
  const idx = [];

  for (let r = 0; r <= ny; r++) {
    const v = r / ny;
    const y = yMin + v * (yMax - yMin);
    const cs = rightArmCrossSection(y);

    // Subtle real surface anatomy reliefs (Netter Lám. 400):
    // - Medial epicondyle prominence (+X, y ~ +7.5)
    // - Olecranon prominence (-Z, y ~ +7.4)
    // - Biceps anterior contour (y ~ +11..+18) & medial bicipital sulcus (+X)
    // - Brachioradialis lateral bulge (-X, y ~ +1..+7)
    // - Distal radial styloid (-X), ulnar head (+X, -Z) & volar flexor tendon ridge (FCR/PL)
    const epicMedBump = Math.exp(-Math.pow((y - 7.5) / 1.4, 2)) * 0.28;
    const epicLatBump = Math.exp(-Math.pow((y - 7.4) / 1.3, 2)) * 0.16;
    const olecranonBump = Math.exp(-Math.pow((y - 7.4) / 1.5, 2)) * 0.34;
    const cubitalDip = Math.exp(-Math.pow((y - 6.0) / 1.9, 2)) * 0.14;
    const brBulge = Math.exp(-Math.pow((y - 3.0) / 3.8, 2)) * 0.22;
    const bicepsSulcus = smoothstep(8.5, 13.0, y) * 0.16;
    const radStylBump = Math.exp(-Math.pow((y + 11.8) / 1.1, 2)) * 0.12;
    const ulnHeadBump = Math.exp(-Math.pow((y + 11.5) / 1.0, 2)) * 0.11;
    const wristTendonRidge = Math.exp(-Math.pow((y + 10.5) / 2.2, 2)) * 0.06;

    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const cx = Math.cos(ang);
      const sz = Math.sin(ang);

      let x = cx * cs.halfX;
      if (cx > 0) x += Math.pow(cx, 3) * (epicMedBump + ulnHeadBump * 0.6);
      if (cx < 0) x -= Math.pow(-cx, 3) * (epicLatBump + brBulge + radStylBump);
      // Slight medial bicipital groove in the arm (+X, slightly anterior)
      if (cx > 0.35 && sz > -0.15 && sz < 0.65) {
        x -= bicepsSulcus * Math.sin(((sz + 0.15) / 0.8) * Math.PI);
      }

      const volarCurve = sz >= 0 ? Math.pow(sz, 0.84) : -Math.pow(-sz, 0.96);
      let z = cs.centerZ + volarCurve * cs.halfZ;
      if (sz > 0.3) {
        z -= cubitalDip * Math.pow(sz, 2) * Math.exp(-cx * cx * 3.0);
        z += wristTendonRidge * Math.exp(-Math.pow((cx + 0.18) / 0.22, 2));
      }
      if (sz < -0.4) {
        z -= (olecranonBump * Math.exp(-cx * cx * 3.5) + ulnHeadBump * Math.exp(-Math.pow((cx - 0.65) / 0.3, 2))) * Math.pow(-sz, 3);
      }

      pos.push(x, y, z);
    }
  }

  for (let r = 0; r < ny; r++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      const a = r * segs + s;
      const b = r * segs + sn;
      const c = (r + 1) * segs + s;
      const d = (r + 1) * segs + sn;
      idx.push(a, b, d, a, d, c);
    }
  }

  // Cap proximal arm end cleanly
  const topCenter = pos.length / 3;
  const topCs = rightArmCrossSection(yMax);
  pos.push(0, yMax, topCs.centerZ);
  const topBase = ny * segs;
  for (let s = 0; s < segs; s++) {
    idx.push(topCenter, topBase + s, topBase + ((s + 1) % segs));
  }

  return makeMesh(pos, idx);
}

/**
 * Anatomical Right Hand in Supination (palm facing +Z, Thumb on LATERAL -X side,
 * Pinky on MEDIAL +X side). Sculpted solid Netter-style anatomy:
 * - Seamless wrist-to-palm transition with prominent Thenar (-X) & Hypothenar (+X) pads
 * - Real anatomical metacarpal arch (radial/middle distal, ulnar proximal) + hollow palm
 * - Smooth anatomical multi-joint Thumb emerging naturally from the thenar eminence
 * - 4 proportional fingers (Middle > Ring > Index > Pinky) with MCP/PIP/DIP contours,
 *   natural resting volar flexion cascade, and smooth rounded hemispherical fingertips.
 */
function buildRightHandSupination() {
  const parts = [];

  // Smooth ellipsoidal dome taper near u -> 1 so tips are naturally rounded, never flat-cut cylinders
  const roundTip = (u, startU = 0.85) => {
    if (u <= startU) return 1.0;
    const t = Math.min(1, (u - startU) / (1 - startU));
    return Math.sqrt(Math.max(0.015, 1 - t * t));
  };

  // 1. Sculpted Palm (carpal crease -> anatomical metacarpal arch with Thenar & Hypothenar eminences)
  const palmPts = sampleSpline([
    [0.0,  -12.35, 3.12], // Seamless overlap with wrist skin sleeve (-13.2)
    [-0.08, -14.3, 3.16], // Carpal heel & base of thenar/hypothenar
    [-0.16, -16.7, 3.22], // Mid-palm (hollow volar center, slightly arched dorsally)
    [-0.19, -18.8, 3.24], // Distal palmar crease
    [-0.22, -20.15, 3.20], // Distal metacarpal arch apex
  ], 8);

  const palmMesh = buildTubeWithCenters(
    palmPts,
    (u) => {
      // Smoothly widens from matched wrist (3.04) to broad metacarpal palm (3.72), softly rounds at MCP border
      const width = 3.04 + 0.80 * Math.sin(u * Math.PI * 0.72) - 0.14 * Math.pow(u, 3);
      return width * roundTip(u, 0.90);
    },
    (u) => {
      const thick = 1.92 - 0.64 * Math.pow(u, 0.82);
      return thick * roundTip(u, 0.89);
    },
    32,
    true,
    (ca, sa, ang, u) => {
      // Subtle radial-ulnar asymmetry: thenar pad flares smoothly toward lateral thumb base (-X)
      const thenarFlare = ca < 0 ? -Math.exp(-Math.pow((u - 0.44) / 0.28, 2)) * 0.42 * Math.min(1, -ca / 2.1) : 0;
      const outCa = ca + thenarFlare;
      let outSa = sa;
      if (sa > 0) {
        // Volar (+Z): sculpted Thenar (-X), Hypothenar (+X), distal MCP pad, central palm concavity
        const thenar = Math.exp(-Math.pow((ca + 1.85) / 1.38, 2)) * Math.exp(-Math.pow((u - 0.38) / 0.32, 2)) * 0.72;
        const hypothenar = Math.exp(-Math.pow((ca - 2.02) / 1.12, 2)) * Math.exp(-Math.pow((u - 0.46) / 0.36, 2)) * 0.44;
        const distalPad = Math.exp(-Math.pow((u - 0.84) / 0.14, 2)) * 0.20;
        const palmHollow = Math.exp(-Math.pow((ca - 0.05) / 1.35, 2)) * Math.sin(u * Math.PI) * 0.30;
        outSa = sa * 0.82 + thenar + hypothenar + distalPad - palmHollow;
      } else {
        // Dorsal (-Z): gentle transverse metacarpal arch
        const dorsalArch = -Math.exp(-Math.pow(ca / 2.4, 2)) * Math.sin(u * Math.PI) * 0.16;
        outSa = sa * 0.92 + dorsalArch;
      }
      return [outCa, outSa];
    }
  );
  parts.push(palmMesh);

  // 1b. Smooth muscular 1st web saddle (adductor pollicis fold bridging thenar & index MCP)
  const web1Pts = sampleSpline([
    [-1.75, -16.4, 3.28],
    [-2.55, -17.3, 3.38],
    [-3.45, -18.1, 3.55],
  ], 5);
  parts.push(
    buildTubeWithCenters(
      web1Pts,
      (u) => (0.95 - 0.32 * u) * roundTip(u, 0.88),
      (u) => (0.68 - 0.24 * u) * roundTip(u, 0.88),
      14,
      true
    )
  );

  // 2. ANATOMICAL RIGHT THUMB (1st digit, LATERAL -X side — unmistakable Radial/Notch landmark!)
  // Emerges smoothly from deep inside the thenar eminence with ~33° abduction, volar curve & rounded pulp
  const thumbPts = sampleSpline([
    [-1.85, -14.25, 3.38], // Anchored deep inside thenar CMC eminence
    [-3.05, -15.70, 3.66], // 1st metacarpal shaft
    [-4.10, -17.35, 3.92], // Thumb MCP joint
    [-4.90, -18.92, 4.18], // Proximal phalanx -> IP joint
    [-5.44, -20.18, 4.44], // Distal phalanx slight volar curve
    [-5.72, -20.96, 4.62], // Rounded distal thumb pulp
  ], 8);
  parts.push(
    buildTubeWithCenters(
      thumbPts,
      (u) => {
        const base = 1.14 - 0.42 * Math.pow(u, 0.76);
        const mcpContour = Math.exp(-Math.pow((u - 0.36) / 0.12, 2)) * 0.08;
        const ipContour = Math.exp(-Math.pow((u - 0.68) / 0.09, 2)) * 0.055;
        const pulpPad = Math.exp(-Math.pow((u - 0.84) / 0.09, 2)) * 0.045;
        return (base + mcpContour + ipContour + pulpPad) * roundTip(u, 0.85);
      },
      (u) => {
        const base = 0.98 - 0.34 * Math.pow(u, 0.78);
        const pulpPad = Math.exp(-Math.pow((u - 0.84) / 0.09, 2)) * 0.05;
        return (base + pulpPad) * roundTip(u, 0.85);
      },
      18,
      true
    )
  );

  // 3. Four Anatomical Fingers (Index -X -> Middle -> Ring -> Pinky +X)
  // Real human length ratios, smooth metacarpal arch stagger, subtle natural splay,
  // physiological resting volar flexion cascade (ulnar fingers curl slightly more), PIP/DIP contours & rounded tips!
  const fingerSpecs = [
    { bx: -2.26, tx: -2.86, by: -19.45, len: 7.10, rb: 0.62, rt: 0.42, curlZ: 0.92, archZ: 0.04 }, // Index (2nd)
    { bx: -0.78, tx: -0.94, by: -19.95, len: 7.90, rb: 0.66, rt: 0.44, curlZ: 1.12, archZ: 0.08 }, // Middle (3rd, longest)
    { bx:  0.68, tx:  0.94, by: -19.55, len: 7.20, rb: 0.61, rt: 0.41, curlZ: 1.32, archZ: 0.06 }, // Ring (4th)
    { bx:  2.02, tx:  2.54, by: -18.70, len: 5.60, rb: 0.52, rt: 0.35, curlZ: 1.50, archZ: 0.00 }, // Pinky (5th, medial/ulnar)
  ];

  for (const f of fingerSpecs) {
    const z0 = 3.20 + f.archZ;
    const fPts = sampleSpline([
      [f.bx,                              f.by + 0.65,           z0 - 0.06], // Smoothly rooted inside palm MCP
      [f.bx + (f.tx - f.bx) * 0.16,       f.by - f.len * 0.16,   z0 + f.curlZ * 0.08], // Proximal phalanx base
      [f.bx + (f.tx - f.bx) * 0.44,       f.by - f.len * 0.44,   z0 + f.curlZ * 0.28], // PIP joint
      [f.bx + (f.tx - f.bx) * 0.72,       f.by - f.len * 0.72,   z0 + f.curlZ * 0.62], // DIP joint
      [f.bx + (f.tx - f.bx) * 0.90,       f.by - f.len * 0.90,   z0 + f.curlZ * 0.88], // Distal pulp
      [f.tx,                              f.by - f.len,          z0 + f.curlZ],        // Rounded fingertip apex
    ], 7);

    parts.push(
      buildTubeWithCenters(
        fPts,
        (u) => {
          const linear = f.rb + (f.rt - f.rb) * Math.pow(u, 0.80);
          const mcpFlare = Math.exp(-Math.pow(u / 0.14, 2)) * 0.10;
          const pipJoint = Math.exp(-Math.pow((u - 0.44) / 0.08, 2)) * 0.045;
          const dipJoint = Math.exp(-Math.pow((u - 0.73) / 0.07, 2)) * 0.03;
          const pulpPad = Math.exp(-Math.pow((u - 0.87) / 0.07, 2)) * 0.025;
          return (linear + mcpFlare + pipJoint + dipJoint + pulpPad) * roundTip(u, 0.86);
        },
        (u) => {
          const linear = (f.rb + (f.rt - f.rb) * Math.pow(u, 0.80)) * 0.88;
          const mcpFlare = Math.exp(-Math.pow(u / 0.14, 2)) * 0.08;
          const pipJoint = Math.exp(-Math.pow((u - 0.44) / 0.08, 2)) * 0.04;
          const pulpPad = Math.exp(-Math.pow((u - 0.87) / 0.07, 2)) * 0.03;
          return (linear + mcpFlare + pipJoint + pulpPad) * roundTip(u, 0.86);
        },
        16,
        true
      )
    );
  }

  return mergeMeshes(parts);
}

/**
 * Deep Brachial & Antebrachial Fascia + Bicipital Aponeurosis (Lacertus Fibrosus)
 * + Flexor Retinaculum (Carpal Tunnel roof) — Netter Lám. 421, 423, 434, 437.
 */
function buildDeepFasciaAndAponeurosis() {
  // Main anterior deep fascia separating subcutaneous superficial veins from deep muscles/vessels
  const fasciaSheet = buildSheet(32, 18, (vx, vy) => {
    const y = -12.6 + vy * 30.2; // -12.6 .. +17.6
    const cs = rightArmCrossSection(y);
    const u = vx * 2 - 1; // -1..+1
    const halfX = cs.halfX * 0.86;
    const x = u * halfX;
    // Authentic adult subcutaneous fat thickness (PMC12064190 / PMC9406830):
    // ~6.2 mm at wrist -> ~7.6 mm mid-forearm -> ~8.5 mm cubital -> ~9.2 mm mid-arm
    const subqThick = 0.62 + 0.30 * smoothstep(-12.0, 12.0, y);
    const z = rightArmVolarSurfaceZ(y, x) - subqThick;
    return [x, y, z];
  });

  // Bicipital Aponeurosis (Lacertus Fibrosus): dense fibrous diagonal band in cubital fossa
  // bridging from Biceps Tendon (-X) medially over Brachial Artery & Median Nerve (+X), deep to Median Cubital Vein
  const aponeurosis = buildSheet(8, 10, (vx, vy) => {
    const u = vx; // 0 = lateral (biceps tendon), 1 = medial (flexor fascia)
    const v = vy; // 0 = distal, 1 = proximal
    const x = -0.95 + u * 3.45;
    const y = 3.7 + v * 2.6 + u * 0.55;
    const z = rightArmVolarSurfaceZ(y, x) - (0.86 + 0.08 * u);
    return [x, y, z];
  });

  // Flexor Retinaculum (Transverse Carpal Ligament) roofing the Carpal Tunnel over Median Nerve
  const retinaculum = buildSheet(6, 10, (vx, vy) => {
    const u = vx * 2 - 1;
    const y = -12.9 + vy * 2.1; // -12.9 .. -10.8
    const x = u * 1.95;
    const z = rightArmVolarSurfaceZ(y, x) - 0.64;
    return [x, y, z];
  });

  return mergeMeshes([fasciaSheet, aponeurosis, retinaculum]);
}

export function buildRightArmSurfaceStructures() {
  const skinMesh = buildRightArmSkinSleeve();
  const handMesh = buildRightHandSupination();
  const fasciaMesh = buildDeepFasciaAndAponeurosis();

  return [
    {
      id: "skin",
      name: "Piel y subcutáneo · Brazo y Antebrazo Derecho (supinación · Netter Lám. 400)",
      shortLabel: "Piel / Subcut.",
      layer: "surface",
      color3D: [0.78, 0.58, 0.46],
      opacity3D: 0.34,
      shininess: 22,
      echogenicity: 0.45,
      acousticImpedance: 0.50,
      acousticShadow: false,
      compressible: true,
      noOutline: false,
      outlineScale: 0.45,
      restPositions: new Float32Array(skinMesh.positions),
      mesh: skinMesh,
    },
    {
      id: "right_hand",
      name: "Mano Derecha en supinación (Pulgar = Lateral/Radial −X · Meñique = Medial/Ulnar +X)",
      shortLabel: "Mano Der.",
      layer: "surface",
      color3D: [0.78, 0.58, 0.46],
      opacity3D: 1.0,
      shininess: 24,
      echogenicity: 0.42,
      acousticImpedance: 0.44,
      acousticShadow: false,
      compressible: false,
      outlineScale: 0.46,
      restPositions: new Float32Array(handMesh.positions),
      mesh: handMesh,
    },
    {
      id: "fascia",
      name: "Fascia Braquial/Antebraquial, Aponeurosis Bicipital y Retináculo Flexor (Netter Lám. 421, 434)",
      shortLabel: "Fascia Prof.",
      layer: "surface",
      color3D: [0.94, 0.91, 0.82],
      opacity3D: 0.16,
      echogenicity: 0.84,
      wallEchogenicity: 0.88,
      acousticImpedance: 0.82,
      acousticShadow: false,
      compressible: true,
      noOutline: true,
      restPositions: new Float32Array(fasciaMesh.positions),
      mesh: fasciaMesh,
    },
  ];
}

// =============================================================================
// LAYER 2: REAL RIGHT ARM & FOREARM INTERNAL ANATOMY (NETTER LÁM. 403–437)
//   1. Skeletal: Humerus (distal + epicondyles), Radius (head/tuberosity/styloid),
//                Ulna (olecranon/coronoid/head), Interosseous Membrane
//   2. Muscles & Tendons: Biceps + Tendon, Brachialis, Triceps, Brachioradialis,
//                Pronator Teres, Superficial Flexors (FCR/PL/FDS + tendons),
//                FCU, Deep Flexors (FDP/FPL/Pronator Quadratus), Dorsal Extensors
//   3. Superficial Veins: Cephalic, Basilic (pierces brachial fascia!), Median Cubital
//   4. Deep Arteries & Paired Venae Comitantes: Brachial -> Radial + Ulnar
//   5. Peripheral Nerves: Median, Ulnar (behind medial epicondyle!), Radial
// =============================================================================

function buildSkeletalStructures() {
  // --- 1. DISTAL HUMERUS (Netter Lám. 423, 424, 425) ---
  const humShaftPts = sampleSpline([
    [0.05, 18.5, 1.15],
    [0.02, 14.5, 1.25],
    [-0.02, 10.8, 1.32],
    [-0.08, 8.2, 1.28],
    [-0.12, 7.0, 1.22],
  ], 6);
  const humShaft = buildTubeWithCenters(
    humShaftPts,
    (u) => 1.10 + 0.16 * (1 - u) + 1.22 * Math.pow(smoothstep(0.62, 1.0, u), 1.35),
    (u) => 1.06 - 0.26 * smoothstep(0.62, 1.0, u),
    22,
    true,
    (ca, sa, ang, u) => {
      // Subtle medial supracondylar ridge flare toward the epitrochlea (+X) near distal humerus
      const ridge = smoothstep(0.68, 0.96, u);
      const medFlare = ca > 0 ? ridge * 0.28 * Math.min(1, ca / 1.8) : 0;
      return [ca + medFlare, sa];
    }
  );
  // Medial Epicondyle (Epitróclea, blended smoothly into medial supracondylar ridge) & Lateral Epicondyle (-X)
  const medEpicondyle = buildEllipsoid([2.24, 7.52, 1.16], [0.78, 0.62, 0.56], 10, 14, (p, ux, uy) => [
    p[0] - Math.max(0, uy) * 0.24,
    p[1] + Math.max(0, ux) * 0.14,
    p[2],
  ]);
  const latEpicondyle = buildEllipsoid([-2.16, 7.46, 1.18], [0.64, 0.56, 0.54], 10, 14);
  // Capitellum (lateral, articulates with radial head) & Trochlea (medial, articulates with ulna)
  const capitellum = buildEllipsoid([-1.46, 6.82, 1.32], [0.76, 0.68, 0.76], 10, 14);
  const trochlea = buildEllipsoid([0.72, 6.72, 1.22], [1.05, 0.72, 0.80], 10, 16);
  const humerusMesh = mergeMeshes([humShaft, medEpicondyle, latEpicondyle, capitellum, trochlea]);

  // --- 2. RADIUS (Lateral / Thumb side -X · Netter Lám. 424, 425, 437) ---
  const radiusPts = sampleSpline([
    [-1.54, 6.18, 1.32], // Radial head
    [-1.50, 5.15, 1.36], // Radial neck
    [-1.42, 4.05, 1.56], // Radial tuberosity (biceps insertion!)
    [-1.72, 0.8, 1.72],  // Lateral bow of mid-shaft
    [-1.68, -3.2, 1.88],
    [-1.48, -8.2, 2.22],
    [-1.18, -11.4, 2.48], // Broad distal radial epiphysis (under PQ & Radial Artery!)
    [-1.15, -12.7, 2.55],
  ], 6);
  const radiusShaft = buildTubeWithCenters(
    radiusPts,
    (u, p) => {
      // Head (u~0) -> narrow neck (u~0.08) -> mid shaft -> broad flared distal wrist epiphysis (u~0.92)
      const head = Math.exp(-Math.pow(u / 0.055, 2)) * 0.28;
      const neckPinch = -Math.exp(-Math.pow((u - 0.09) / 0.045, 2)) * 0.14;
      const distalFlare = 0.56 * Math.pow(smoothstep(0.62, 0.96, u), 1.35);
      return 0.62 + head + neckPinch + distalFlare;
    },
    (u) => {
      const head = Math.exp(-Math.pow(u / 0.055, 2)) * 0.22;
      const distalDepth = 0.18 * smoothstep(0.68, 0.96, u);
      return 0.56 + head + distalDepth;
    },
    20,
    true
  );
  const radialTuberosity = buildEllipsoid([-1.05, 4.10, 1.78], [0.46, 0.62, 0.42], 8, 12);
  const radialStyloid = buildEllipsoid([-2.10, -12.55, 2.48], [0.34, 0.55, 0.36], 8, 10);
  const radiusMesh = mergeMeshes([radiusShaft, radialTuberosity, radialStyloid]);

  // --- 3. ULNA / CÚBITO (Medial / Pinky side +X · Netter Lám. 424, 425, 437) ---
  const ulnaPts = sampleSpline([
    [0.98, 7.35, 0.45],  // Olecranon base
    [1.18, 5.75, 1.24],  // Coronoid region
    [1.45, 2.6, 1.48],
    [1.52, -2.0, 1.72],
    [1.45, -7.5, 2.08],
    [1.32, -11.4, 2.42], // Slender distal ulnar head
    [1.34, -12.5, 2.46],
  ], 6);
  const ulnaShaft = buildTubeWithCenters(
    ulnaPts,
    (u) => 0.98 - 0.44 * Math.pow(u, 0.85),
    (u) => 0.88 - 0.36 * Math.pow(u, 0.85),
    20,
    true
  );
  const olecranon = buildEllipsoid([0.82, 7.55, -0.15], [0.88, 1.05, 0.86], 10, 14);
  const coronoid = buildEllipsoid([1.05, 6.08, 1.68], [0.76, 0.52, 0.58], 8, 12);
  const ulnaMesh = mergeMeshes([ulnaShaft, olecranon, coronoid]);

  // --- 4. INTEROSSEOUS MEMBRANE (Netter Lám. 437) ---
  const ioMemMesh = buildSheet(16, 6, (vx, vy) => {
    const y = -11.2 + vy * 14.8; // -11.2 .. +3.6
    const u = vx * 2 - 1;
    const x = -0.08 + u * 1.18;
    const z = 2.38 - vy * 0.82;
    return [x, y, z];
  });

  return [
    {
      id: "humerus",
      name: "Húmero Distal (diáfisis, epicóndilos medial/lateral, tróclea y cóndilo · Netter Lám. 423–425)",
      shortLabel: "Húmero",
      layer: "structures",
      group: "bones",
      color3D: [0.88, 0.82, 0.70],
      opacity3D: 1.0,
      outlineScale: 0.42,
      echogenicity: 0.96,
      wallEchogenicity: 0.99,
      acousticImpedance: 0.98,
      acousticShadow: true,
      compressible: false,
      restPositions: new Float32Array(humerusMesh.positions),
      mesh: humerusMesh,
    },
    {
      id: "radius",
      name: "Radio (cabeza, tuberosidad bicipital y epífisis distal bajo A. Radial · Netter Lám. 424, 437)",
      shortLabel: "Radio",
      layer: "structures",
      group: "bones",
      color3D: [0.88, 0.82, 0.70],
      opacity3D: 1.0,
      outlineScale: 0.42,
      echogenicity: 0.96,
      wallEchogenicity: 0.99,
      acousticImpedance: 0.98,
      acousticShadow: true,
      compressible: false,
      restPositions: new Float32Array(radiusMesh.positions),
      mesh: radiusMesh,
    },
    {
      id: "ulna",
      name: "Cúbito / Ulna (olécranon, coronoides y cabeza distal · Netter Lám. 424, 437)",
      shortLabel: "Cúbito",
      layer: "structures",
      group: "bones",
      color3D: [0.86, 0.80, 0.68],
      opacity3D: 1.0,
      outlineScale: 0.42,
      echogenicity: 0.96,
      wallEchogenicity: 0.99,
      acousticImpedance: 0.98,
      acousticShadow: true,
      compressible: false,
      restPositions: new Float32Array(ulnaMesh.positions),
      mesh: ulnaMesh,
    },
    {
      id: "interosseous_mem",
      name: "Membrana Interósea Antebraquial (separa flexores de extensores · Netter Lám. 437)",
      shortLabel: "Memb. Interósea",
      layer: "structures",
      group: "bones",
      color3D: [0.87, 0.83, 0.75],
      opacity3D: 0.52,
      echogenicity: 0.76,
      wallEchogenicity: 0.82,
      acousticImpedance: 0.75,
      acousticShadow: false,
      compressible: false,
      noOutline: true,
      restPositions: new Float32Array(ioMemMesh.positions),
      mesh: ioMemMesh,
    },
  ];
}

function buildMuscleAndTendonStructures() {
  // --- 1. BICEPS BRACHII (belly in arm, Lám. 419, 423) + DISTAL BICEPS TENDON (Lám. 421, 434 — "T" of TAN!) ---
  const bicepsBellyPts = sampleSpline([
    [-0.15, 18.4, 3.65],
    [-0.22, 14.5, 3.88],
    [-0.32, 11.2, 3.92],
    [-0.48, 8.6, 3.80],
    [-0.68, 7.1, 3.68],
  ], 5);
  const bicepsMesh = buildTubeWithCenters(
    bicepsBellyPts,
    (u) => 2.25 * (1 - 0.65 * Math.pow(u, 1.8)) + 0.35 * Math.sin(u * Math.PI),
    (u) => 1.08 * (1 - 0.62 * Math.pow(u, 1.8)) + 0.16 * Math.sin(u * Math.PI),
    18,
    true
  );

  // Distal Biceps Tendon diving from distal biceps belly -> radial tuberosity (-X, lateral to Brachial Artery!)
  const bicepsTendonPts = sampleSpline([
    [-0.65, 7.4, 3.66],
    [-0.82, 5.8, 3.52],
    [-0.96, 4.6, 2.75],
    [-1.08, 4.05, 1.92],
  ], 5);
  const bicepsTendonMesh = buildTubeWithCenters(
    bicepsTendonPts,
    (u) => 0.46 - 0.08 * u,
    (u) => 0.28 - 0.04 * u,
    14,
    true
  );

  // --- 2. BRACHIALIS (deep anterior arm cushion over distal humerus & cubital fossa floor · Lám. 419, 423) ---
  const brachialisPts = sampleSpline([
    [-0.08, 17.5, 2.48],
    [-0.10, 13.5, 2.68],
    [-0.10, 10.0, 2.78],
    [-0.05, 7.4, 2.66],
    [0.45, 5.8, 2.38],
  ], 5);
  const brachialisMesh = buildTubeWithCenters(
    brachialisPts,
    (u) => 2.20 + 0.32 * Math.sin(u * Math.PI) - 0.78 * Math.pow(u, 2.2),
    (u) => 0.68 + 0.12 * Math.sin(u * Math.PI) - 0.24 * Math.pow(u, 2.2),
    18,
    true
  );

  // --- 3. TRICEPS BRACHII (posterior arm compartment · Lám. 420, 423) ---
  const tricepsPts = sampleSpline([
    [0.08, 18.4, -0.95],
    [0.05, 14.0, -0.78],
    [0.12, 10.2, -0.45],
    [0.62, 7.7, -0.10],
  ], 5);
  const tricepsMesh = buildTubeWithCenters(
    tricepsPts,
    (u) => 3.15 * (1 - 0.56 * Math.pow(u, 1.6)),
    (u) => 1.32 * (1 - 0.55 * Math.pow(u, 1.6)),
    18,
    true
  );

  // --- 4. BRACHIORADIALIS (lateral cubital wall & roof over Radial Artery + Superficial Radial Nerve · Lám. 423, 434, 437) ---
  const brachioradPts = sampleSpline([
    [-2.42, 11.2, 2.52],
    [-2.82, 7.6, 2.98],
    [-2.86, 4.8, 3.18],
    [-2.62, 1.0, 3.34],
    [-2.42, -2.5, 3.38],
    [-2.28, -7.2, 3.54],
    [-2.15, -11.4, 3.68],
  ], 5);
  const brachioradMesh = buildTubeWithCenters(
    brachioradPts,
    (u) => 0.55 + 0.78 * Math.sin(Math.pow(u, 0.72) * Math.PI) * (1 - 0.58 * u) - 0.16 * smoothstep(0.75, 1.0, u),
    (u) => 0.40 + 0.56 * Math.sin(Math.pow(u, 0.72) * Math.PI) * (1 - 0.55 * u) - 0.14 * smoothstep(0.75, 1.0, u),
    16,
    true
  );

  // --- 5. PRONATOR TERES (medial border of cubital fossa; oblique toward mid-radius · Lám. 434, 435, 437) ---
  const pronTeresPts = sampleSpline([
    [2.32, 7.3, 2.75],
    [1.82, 5.6, 3.46],
    [0.82, 3.4, 3.68],
    [-0.45, 1.4, 3.32],
    [-1.45, -0.3, 2.42],
  ], 5);
  const pronTeresMesh = buildTubeWithCenters(
    pronTeresPts,
    (u) => 0.52 + 0.68 * Math.sin(u * Math.PI),
    (u) => 0.42 + 0.52 * Math.sin(u * Math.PI),
    16,
    true
  );

  // --- 6. SUPERFICIAL FLEXORS: FCR + PALMARIS LONGUS + FDS (roof over Median Nerve! · Lám. 434, 435, 437) ---
  const fdsPts = sampleSpline([
    [1.75, 6.8, 3.25],
    [0.95, 3.2, 3.72],
    [0.20, -0.5, 3.92],
    [0.05, -4.2, 4.00],
    [0.02, -8.0, 4.02],
  ], 5);
  const fdsMesh = buildTubeWithCenters(
    fdsPts,
    (u) => 1.38 + 0.42 * Math.sin(u * Math.PI) - 0.45 * Math.pow(u, 2.0),
    (u) => 0.54 + 0.16 * Math.sin(u * Math.PI) - 0.18 * Math.pow(u, 2.0),
    18,
    true
  );

  // --- 7. FLEXOR CARPI ULNARIS (FCU — medial border roofing Ulnar Artery & Ulnar Nerve! · Lám. 434, 437) ---
  const fcuPts = sampleSpline([
    [2.48, 7.1, 2.15],
    [2.46, 3.6, 2.86],
    [2.32, -0.8, 3.22],
    [2.12, -5.8, 3.55],
    [1.92, -10.8, 3.82],
  ], 5);
  const fcuMesh = buildTubeWithCenters(
    fcuPts,
    (u) => 0.68 + 0.34 * Math.sin(u * Math.PI) - 0.32 * Math.pow(u, 1.8),
    (u) => 0.56 + 0.26 * Math.sin(u * Math.PI) - 0.26 * Math.pow(u, 1.8),
    16,
    true
  );

  // --- 8. DEEP FLEXORS: FDP + FPL (floor beneath Median Nerve!) + PRONATOR QUADRATUS (wrist!) · Lám. 436, 437 ---
  const fdpPts = sampleSpline([
    [0.42, 4.4, 2.48],
    [0.24, 0.6, 2.66],
    [0.08, -3.5, 2.84],
    [0.04, -7.8, 3.12],
  ], 5);
  const fdpMesh = buildTubeWithCenters(
    fdpPts,
    (u) => 1.68 + 0.24 * Math.sin(u * Math.PI) - 0.35 * Math.pow(u, 2.0),
    (u) => 0.56 - 0.14 * Math.pow(u, 1.5),
    18,
    true
  );

  // Pronator Quadratus: transverse deep muscle bridging distal Ulna (+X) -> distal Radius (-X) right beneath Radial Artery & flexor tendons!
  const pqPts = sampleSpline([
    [-1.78, -11.0, 3.36],
    [-0.55, -11.0, 3.44],
    [0.65, -11.0, 3.40],
    [1.52, -11.0, 3.26],
  ], 4);
  const pqMesh = buildTubeWithCenters(pqPts, 0.30, 1.55, 14, true);
  const flexorDeepMesh = mergeMeshes([fdpMesh, pqMesh]);

  // --- 9. DISTAL FLEXOR TENDONS (FCR, FDS & FDP cords entering Carpal Tunnel beside Median Nerve! · Lám. 434–437) ---
  const tendonSpecs = [
    // FCR tendon (lateral to Median Nerve, medial to Radial Artery!)
    [[-0.86, -7.8, 4.02], [-0.88, -10.8, 4.18], [-0.90, -13.0, 4.18], 0.22, 0.16],
    // FDS tendons (central-medial inside carpal tunnel)
    [[0.46, -7.8, 4.02], [0.42, -10.8, 4.14], [0.40, -13.0, 4.12], 0.24, 0.17],
    [[0.84, -7.8, 3.94], [0.78, -10.8, 4.06], [0.74, -13.0, 4.04], 0.22, 0.16],
    // FDP deep tendons (deep to Median Nerve inside carpal tunnel)
    [[-0.36, -7.8, 3.68], [-0.34, -10.8, 3.82], [-0.32, -13.0, 3.82], 0.22, 0.16],
    [[0.16, -7.8, 3.66], [0.16, -10.8, 3.80], [0.16, -13.0, 3.80], 0.23, 0.16],
    [[0.62, -7.8, 3.62], [0.58, -10.8, 3.76], [0.54, -13.0, 3.76], 0.21, 0.15],
  ];
  const flexorTendonsMesh = mergeMeshes(
    tendonSpecs.map(([p0, p1, p2, rA, rB]) =>
      buildTubeWithCenters(sampleSpline([p0, p1, p2], 4), rA, rB, 12, true)
    )
  );

  // --- 10. POSTERIOR / EXTENSOR COMPARTMENT (dorsal forearm behind Radius/Ulna · Lám. 437) ---
  const extPts = sampleSpline([
    [-0.18, 6.4, 0.15],
    [-0.12, 1.5, 0.48],
    [-0.08, -3.5, 0.85],
    [-0.05, -8.5, 1.32],
    [-0.04, -11.8, 1.66],
  ], 5);
  const extensorMesh = buildTubeWithCenters(
    extPts,
    (u) => 2.95 - 0.95 * Math.pow(u, 1.15),
    (u) => 0.96 - 0.48 * Math.pow(u, 1.1),
    18,
    true
  );

  const muscleBase = {
    layer: "structures",
    group: "muscles",
    isMuscle: true,
    echogenicity: 0.34,
    wallEchogenicity: 0.72,
    acousticImpedance: 0.56,
    acousticShadow: false,
    compressible: true,
    noOutline: true,
  };

  return [
    {
      ...muscleBase,
      id: "biceps_m",
      name: "Músculo Bíceps Braquial (compartimento anterior del brazo · Netter Lám. 419, 423)",
      shortLabel: "M. Bíceps",
      color3D: [0.74, 0.30, 0.30],
      opacity3D: 0.42,
      restPositions: new Float32Array(bicepsMesh.positions),
      mesh: bicepsMesh,
    },
    {
      id: "biceps_tendon",
      name: "Tendón del Bíceps Braquial (regla TAN en fosa cubital: lateral a A. Braquial · Netter Lám. 421, 434)",
      shortLabel: "Tend. Bíceps",
      layer: "structures",
      group: "muscles",
      isTendon: true,
      color3D: [0.90, 0.87, 0.79],
      opacity3D: 0.92,
      echogenicity: 0.86,
      wallEchogenicity: 0.95,
      acousticImpedance: 0.86,
      acousticShadow: false,
      compressible: false,
      outlineScale: 0.34,
      restPositions: new Float32Array(bicepsTendonMesh.positions),
      mesh: bicepsTendonMesh,
    },
    {
      ...muscleBase,
      id: "brachialis_m",
      name: "Músculo Braquial Anterior (suelo muscular de la fosa cubital sobre el húmero · Netter Lám. 419, 423)",
      shortLabel: "M. Braquial",
      color3D: [0.69, 0.28, 0.28],
      opacity3D: 0.38,
      restPositions: new Float32Array(brachialisMesh.positions),
      mesh: brachialisMesh,
    },
    {
      ...muscleBase,
      id: "triceps_m",
      name: "Músculo Tríceps Braquial (compartimento posterior del brazo · Netter Lám. 420, 423)",
      shortLabel: "M. Tríceps",
      color3D: [0.66, 0.27, 0.29],
      opacity3D: 0.36,
      restPositions: new Float32Array(tricepsMesh.positions),
      mesh: tricepsMesh,
    },
    {
      ...muscleBase,
      id: "brachioradialis_m",
      name: "Músculo Braquiorradial (borde lateral: cubre A. Radial y N. Radial sup. · Netter Lám. 434, 437)",
      shortLabel: "Braquiorradial",
      color3D: [0.76, 0.32, 0.31],
      opacity3D: 0.42,
      restPositions: new Float32Array(brachioradMesh.positions),
      mesh: brachioradMesh,
    },
    {
      ...muscleBase,
      id: "pronator_teres_m",
      name: "Músculo Pronador Redondo (pared medial de la fosa cubital · Netter Lám. 434, 437)",
      shortLabel: "Pron. Redondo",
      color3D: [0.73, 0.31, 0.30],
      opacity3D: 0.42,
      restPositions: new Float32Array(pronTeresMesh.positions),
      mesh: pronTeresMesh,
    },
    {
      ...muscleBase,
      id: "flexor_sup_m",
      name: "Flexores Superficiales (FDS / FCR / Palmar Largo · techo del N. Mediano · Netter Lám. 435, 437)",
      shortLabel: "Flex. Sup. (FDS)",
      color3D: [0.75, 0.31, 0.31],
      opacity3D: 0.40,
      restPositions: new Float32Array(fdsMesh.positions),
      mesh: fdsMesh,
    },
    {
      ...muscleBase,
      id: "fcu_m",
      name: "Músculo Flexor Cubital del Carpo (FCU · cubre A. y N. Cubitales · Netter Lám. 434, 437)",
      shortLabel: "M. FCU",
      color3D: [0.71, 0.30, 0.31],
      opacity3D: 0.40,
      restPositions: new Float32Array(fcuMesh.positions),
      mesh: fcuMesh,
    },
    {
      ...muscleBase,
      id: "flexor_deep_m",
      name: "Flexores Profundos (FDP / FPL) y Pronador Cuadrado en muñeca (suelo del N. Mediano · Netter Lám. 436, 437)",
      shortLabel: "Flex. Prof. / PQ",
      color3D: [0.68, 0.28, 0.29],
      opacity3D: 0.38,
      restPositions: new Float32Array(flexorDeepMesh.positions),
      mesh: flexorDeepMesh,
    },
    {
      id: "flexor_tendons",
      name: "Tendones Flexores en Muñeca y Túnel Carpiano (FCR, FDS y FDP · Netter Lám. 434, 437)",
      shortLabel: "Tend. Flexores",
      layer: "structures",
      group: "muscles",
      isTendon: true,
      color3D: [0.90, 0.87, 0.79],
      opacity3D: 0.90,
      outlineScale: 0.34,
      echogenicity: 0.86,
      wallEchogenicity: 0.95,
      acousticImpedance: 0.86,
      acousticShadow: false,
      compressible: false,
      noOutline: false,
      restPositions: new Float32Array(flexorTendonsMesh.positions),
      mesh: flexorTendonsMesh,
    },
    {
      ...muscleBase,
      id: "extensor_comp_m",
      name: "Compartimento Extensor Posterior (dorsal al Radio y Cúbito · Netter Lám. 437)",
      shortLabel: "Extensores",
      color3D: [0.68, 0.31, 0.33],
      opacity3D: 0.24,
      restPositions: new Float32Array(extensorMesh.positions),
      mesh: extensorMesh,
    },
  ];
}

function buildNeurovascularStructures() {
  // Helper: sample [x, y, centerDepthBelowSkinCm] spline and convert EVERY sampled vertex
  // against the true curved anterior skin surface rightArmVolarSurfaceZ(y, x).
  // Guarantees superficial veins ALWAYS sit cleanly inside subcutaneous fat (below dermis, above deep fascia)!
  const sampleSubqSpline = (ctrlXYDepth, samplesPerSeg = 7) =>
    sampleSpline(ctrlXYDepth, samplesPerSeg).map(([x, y, depthCm]) => [
      x,
      y,
      rightArmVolarSurfaceZ(y, x) - depthCm,
    ]);

  // --- 1. SUPERFICIAL VENOUS NETWORK (Subcutaneous "Egyptian eye" compartment -> ULTRA-COMPRESSIBLE! · PMC12064190 / Netter Lám. 403, 404, 423, 437) ---
  // Cephalic Vein: lateral subcutaneous compartment (~2.3–3.8 mm anterior wall depth, subtle organic S-curve)
  const cephalicPts = sampleSubqSpline([
    [-2.02, -13.0, 0.36],
    [-2.20, -8.5,  0.41],
    [-2.16, -4.5,  0.44],
    [-2.30, -1.0,  0.46],
    [-2.52,  3.8,  0.48], // Lateral cubital fossa (joins Median Cubital V.)
    [-2.60,  7.2,  0.50],
    [-2.78, 11.5,  0.53],
    [-2.66, 15.5,  0.55],
    [-2.38, 18.4,  0.56],
  ], 9);
  const cephalicMesh = buildTubeWithCenters(
    cephalicPts,
    (u) => 0.165 + 0.045 * u,
    (u) => 0.125 + 0.038 * u,
    20,
    true
  );

  // Basilic Vein: subcutaneous medial forearm -> organic gentle arch -> PIERCES deep brachial fascia at mid-arm
  const basilicPts = sampleSubqSpline([
    [1.90, -12.8, 0.37],
    [2.06,  -8.0, 0.42],
    [1.96,  -3.5, 0.46],
    [2.12,   1.2, 0.48],
    [2.18,   4.8, 0.50],
    [2.12,   7.6, 0.54],
    [1.86,  11.5, 0.96],
    [1.80,  15.0, 1.18],
    [1.76,  18.4, 1.28],
  ], 9);
  const basilicMesh = buildTubeWithCenters(
    basilicPts,
    (u) => 0.175 + 0.065 * u,
    (u) => 0.135 + 0.055 * u,
    20,
    true
  );

  // Curved anatomical Median Cubital Vein confluence (smooth S-arc bridging Cephalic -> Basilic)
  const medCubitalPts = sampleSubqSpline([
    [-2.52, 3.8, 0.48],
    [-1.48, 4.35, 0.46],
    [-0.12, 5.45, 0.45],
    [ 1.08, 6.65, 0.48],
    [ 2.12, 7.45, 0.52],
  ], 9);
  const medianCubitalMesh = buildTubeWithCenters(
    medCubitalPts,
    (u) => 0.18 + 0.04 * Math.sin(u * Math.PI),
    (u) => 0.135 + 0.025 * Math.sin(u * Math.PI),
    20,
    true
  );

  // Organic Median Antebrachial Vein ascending volar forearm midline with gentle meander
  const medAntebrachialPts = sampleSubqSpline([
    [-0.12, -12.0, 0.36],
    [-0.36,  -8.2, 0.39],
    [-0.18,  -4.2, 0.42],
    [-0.44,  -0.4, 0.44],
    [-0.38,   3.0, 0.45],
    [-0.78,   5.15, 0.46],
  ], 9);
  const medianAntebrachialMesh = buildTubeWithCenters(
    medAntebrachialPts,
    (u) => 0.125 + 0.03 * u,
    (u) => 0.10 + 0.025 * u,
    20,
    true
  );

  // --- 2. DEEP ARTERIAL TREE (PULSATILE, RESISTANT TO COMPRESSION · Netter Lám. 421, 423, 435–437) ---
  // Brachial Artery: medial bicipital groove in arm -> cubital fossa (medial to biceps tendon) -> bifurcates at y = +4.4 cm!
  const brachialPts = sampleSpline([
    [1.82, 18.4, 3.38],
    [1.72, 15.0, 3.48],
    [1.55, 11.5, 3.56],
    [0.95, 8.2, 3.68],
    [0.24, 5.8, 3.74], // Cubital fossa (exact "A" of TAN!)
    [0.10, 4.4, 3.58], // Bifurcation ~1.5 cm distal to elbow joint (neck of radius)
  ], 7);
  const brachialMesh = buildTubeWithCenters(brachialPts, (u) => 0.24 - 0.03 * u, (u) => 0.24 - 0.03 * u, 20, true);

  // Radial Artery: lateral under Brachioradialis -> very superficial over Pronator Quadratus & Radius at wrist!
  const radialPts = sampleSpline([
    [0.10, 4.4, 3.58],
    [-0.86, 2.8, 3.56],
    [-1.44, 0.4, 3.62],
    [-1.56, -2.0, 3.68],
    [-1.60, -6.5, 3.92],
    [-1.52, -11.4, 4.24], // Classic radial pulse / arterial line site!
    [-1.48, -13.0, 4.26],
  ], 7);
  const radialMesh = buildTubeWithCenters(radialPts, (u) => 0.19 - 0.035 * u, (u) => 0.19 - 0.035 * u, 18, true);

  // Ulnar Artery: dives obliquely deep under Pronator Teres & FDS -> joins Ulnar Nerve under FCU -> Guyon's Canal
  const ulnarPts = sampleSpline([
    [0.10, 4.4, 3.58],
    [0.92, 2.6, 3.04],
    [1.36, 0.2, 3.12],
    [1.42, -2.0, 3.25],
    [1.44, -6.5, 3.64],
    [1.28, -11.4, 4.16], // Guyon's canal lateral to Ulnar Nerve
    [1.24, -13.0, 4.18],
  ], 7);
  const ulnarMesh = buildTubeWithCenters(ulnarPts, (u) => 0.195 - 0.038 * u, (u) => 0.195 - 0.038 * u, 18, true);

  // Common & Anterior Interosseous Artery (branch off proximal Ulnar Artery running on Interosseous Membrane · Lám. 436, 437)
  const interosseousAPts = sampleSpline([
    [0.72, 3.1, 3.10],
    [0.12, 1.2, 2.38],
    [0.02, -2.0, 2.26],
    [-0.02, -6.8, 2.64],
    [-0.04, -10.0, 3.06],
  ], 6);
  const ulnarWithIoMesh = mergeMeshesWithCenters([
    ulnarMesh,
    buildTubeWithCenters(interosseousAPts, 0.11, 0.11, 12, true),
  ]);

  // --- 3. PAIRED VENAE COMITANTES (Brachial, Radial & Ulnar satellite veins — COLLAPSIBLE!) ---
  const offsetCurve = (pts, dx, dz) => pts.map(([x, y, z]) => [x + dx, y, z + dz]);
  const deepVeinsMesh = mergeMeshesWithCenters([
    buildTubeWithCenters(offsetCurve(brachialPts, -0.36, 0.05), 0.17, 0.14, 14, true),
    buildTubeWithCenters(offsetCurve(brachialPts,  0.36, 0.04), 0.17, 0.14, 14, true),
    buildTubeWithCenters(offsetCurve(radialPts,   -0.27, 0.05), 0.13, 0.11, 14, true),
    buildTubeWithCenters(offsetCurve(radialPts,    0.27, 0.04), 0.13, 0.11, 14, true),
    buildTubeWithCenters(offsetCurve(ulnarPts,    -0.27, 0.04), 0.135, 0.11, 14, true),
    buildTubeWithCenters(offsetCurve(ulnarPts,     0.27, 0.05), 0.13, 0.11, 14, true),
  ]);

  // --- 4. PERIPHERAL NERVES (Bright "honeycomb" fascicular echotexture in 2D, NON-compressible · Lám. 421, 423, 435–437) ---
  // Median Nerve: lateral to Brachial A. proximally -> crosses anteriorly to MEDIAL in distal arm/cubital fossa ("N" of TAN!)
  // -> midline fascial plane between FDS & FDP -> superficial into Carpal Tunnel at wrist!
  const medianNPts = sampleSpline([
    [1.35, 18.4, 3.76], // Lateral-anterior to brachial artery proximally (Lám. 421)
    [1.56, 14.5, 4.02], // Crossing anteriorly over brachial artery
    [1.68, 11.5, 4.08], // Anteromedial to brachial artery (Lám. 423)
    [1.36, 8.2, 3.84],
    [0.98, 5.6, 3.68],  // Medial to brachial artery in cubital fossa ("N" of TAN!)
    [0.42, 2.2, 3.30],  // Passing between heads of pronator teres
    [0.06, -2.0, 3.32], // Exact fascial plane between FDS & FDP (Lám. 437!)
    [0.00, -6.8, 3.72],
    [-0.04, -11.4, 4.28], // Superficial under flexor retinaculum (Carpal Tunnel!)
    [-0.04, -13.2, 4.28],
  ], 7);
  const medianNMesh = buildTubeWithCenters(medianNPts, 0.28, 0.18, 16, true);

  // Ulnar Nerve: medial arm -> pierces medial intermuscular septum -> POSTERIOR to Medial Epicondyle (Cubital Tunnel!)
  // -> enters anterior forearm beneath FCU -> medial to Ulnar Artery -> Guyon's Canal!
  const ulnarNPts = sampleSpline([
    [2.32, 18.4, 2.95],
    [2.52, 14.5, 2.48],
    [2.65, 11.5, 2.02], // Posterior to medial intermuscular septum (Lám. 423)
    [2.85, 7.6, 0.92],  // Posterior to medial epicondyle (Cubital Tunnel · Lám. 420, 424!)
    [2.45, 4.4, 2.38],  // Diving between heads of FCU
    [2.12, 1.0, 3.00],
    [1.96, -2.0, 3.22], // Under FCU, medial to Ulnar Artery (Lám. 437!)
    [1.86, -6.8, 3.62],
    [1.72, -11.4, 4.10], // Guyon's canal
    [1.66, -13.2, 4.12],
  ], 7);
  const ulnarNMesh = buildTubeWithCenters(ulnarNPts, 0.23, 0.17, 16, true);

  // Radial Nerve: spiral groove posterior-lateral to humerus -> lateral cubital plane between Brachialis & Brachioradialis
  // -> Superficial Sensory Branch lateral to Radial Artery + Posterior Interosseous deep branch!
  const radialMainAndSupPts = sampleSpline([
    [-1.45, 18.4, 0.25], // Spiral groove posterior to humerus (Lám. 420, 423)
    [-2.05, 14.5, 1.15],
    [-2.35, 11.5, 2.15], // Piercing lateral intermuscular septum (Lám. 423)
    [-2.18, 7.6, 2.92],  // Between brachialis and brachioradialis
    [-1.96, 5.4, 3.25],  // Bifurcation into superficial & deep branches
    [-2.02, 1.8, 3.50],  // Superficial branch under brachioradialis
    [-2.06, -2.0, 3.68], // Lateral to Radial Artery (Lám. 437!)
    [-2.14, -6.8, 3.94],
    [-2.16, -11.4, 4.10],
  ], 7);
  const radialDeepBranchPts = sampleSpline([
    [-1.96, 5.4, 3.25],
    [-2.18, 3.8, 2.25],
    [-2.12, 1.8, 1.25],
    [-1.42, -1.2, 1.10],
  ], 5);
  const radialNMesh = mergeMeshesWithCenters([
    buildTubeWithCenters(radialMainAndSupPts, (u) => 0.25 - 0.08 * smoothstep(0.35, 0.9, u), (u) => 0.18 - 0.05 * smoothstep(0.35, 0.9, u), 16, true),
    buildTubeWithCenters(radialDeepBranchPts, 0.16, 0.13, 12, true),
  ]);

  return [
    {
      id: "cephalic_v",
      name: "Vena Cefálica (superficial lateral / radial · Netter Lám. 403, 404)",
      shortLabel: "V. Cefálica",
      layer: "structures",
      group: "superficial_veins",
      color3D: [0.20, 0.48, 0.80],
      opacity3D: 1.0,
      shininess: 48,
      outlineScale: 0.30,
      echogenicity: 0.08,
      wallEchogenicity: 0.75,
      acousticImpedance: 0.70,
      acousticShadow: false,
      hollowLumen: true,
      compressibleVein: true,
      compressible: true,
      restPositions: new Float32Array(cephalicMesh.positions),
      mesh: cephalicMesh,
    },
    {
      id: "basilic_v",
      name: "Vena Basílica (superficial medial; perfora fascia en brazo · objetivo PICC · Netter Lám. 403, 423)",
      shortLabel: "V. Basílica",
      layer: "structures",
      group: "superficial_veins",
      color3D: [0.19, 0.45, 0.78],
      opacity3D: 1.0,
      shininess: 48,
      outlineScale: 0.30,
      echogenicity: 0.08,
      wallEchogenicity: 0.75,
      acousticImpedance: 0.70,
      acousticShadow: false,
      hollowLumen: true,
      compressibleVein: true,
      compressible: true,
      restPositions: new Float32Array(basilicMesh.positions),
      mesh: basilicMesh,
    },
    {
      id: "median_cubital_v",
      name: "Vena Mediana Cubital (puente oblicuo en fosa cubital sobre aponeurosis bicipital · Netter Lám. 403, 404)",
      shortLabel: "V. Med. Cubital",
      layer: "structures",
      group: "superficial_veins",
      color3D: [0.24, 0.54, 0.84],
      opacity3D: 1.0,
      shininess: 48,
      outlineScale: 0.30,
      echogenicity: 0.08,
      wallEchogenicity: 0.76,
      acousticImpedance: 0.72,
      acousticShadow: false,
      hollowLumen: true,
      compressibleVein: true,
      compressible: true,
      restPositions: new Float32Array(medianCubitalMesh.positions),
      mesh: medianCubitalMesh,
    },
    {
      id: "median_antebrachial_v",
      name: "Vena Mediana del Antebrazo (superficial volar central · drena a V. Mediana Cubital · Netter Lám. 404)",
      shortLabel: "V. Med. Antebr.",
      layer: "structures",
      group: "superficial_veins",
      color3D: [0.22, 0.51, 0.82],
      opacity3D: 1.0,
      shininess: 48,
      outlineScale: 0.30,
      echogenicity: 0.08,
      wallEchogenicity: 0.75,
      acousticImpedance: 0.71,
      acousticShadow: false,
      hollowLumen: true,
      compressibleVein: true,
      compressible: true,
      restPositions: new Float32Array(medianAntebrachialMesh.positions),
      mesh: medianAntebrachialMesh,
    },
    {
      id: "deep_veins",
      name: "Venas Comitantes Pareadas (braquiales, radiales y ulnares · colapsan con Compress)",
      shortLabel: "V. Comitantes",
      layer: "structures",
      group: "arteries",
      color3D: [0.22, 0.43, 0.74],
      opacity3D: 1.0,
      shininess: 46,
      echogenicity: 0.09,
      wallEchogenicity: 0.72,
      acousticImpedance: 0.68,
      acousticShadow: false,
      hollowLumen: true,
      compressibleVein: true,
      compressible: true,
      noOutline: true,
      restPositions: new Float32Array(deepVeinsMesh.positions),
      mesh: deepVeinsMesh,
    },
    {
      id: "brachial_a",
      name: "Arteria Braquial (surco bicipital medial → fosa cubital → bifurcación · Netter Lám. 421, 423)",
      shortLabel: "A. Braquial",
      layer: "structures",
      group: "arteries",
      color3D: [0.84, 0.22, 0.25],
      opacity3D: 1.0,
      shininess: 52,
      outlineScale: 0.34,
      echogenicity: 0.07,
      wallEchogenicity: 0.94,
      acousticImpedance: 0.88,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      pulsatileArtery: true,
      pulsatile: true,
      restPositions: new Float32Array(brachialMesh.positions),
      mesh: brachialMesh,
    },
    {
      id: "radial_a",
      name: "Arteria Radial (bajo braquiorradial → superficial sobre Radio/PQ en muñeca · Netter Lám. 435, 437)",
      shortLabel: "A. Radial",
      layer: "structures",
      group: "arteries",
      color3D: [0.86, 0.24, 0.26],
      opacity3D: 1.0,
      shininess: 52,
      outlineScale: 0.34,
      echogenicity: 0.07,
      wallEchogenicity: 0.94,
      acousticImpedance: 0.88,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      pulsatileArtery: true,
      pulsatile: true,
      restPositions: new Float32Array(radialMesh.positions),
      mesh: radialMesh,
    },
    {
      id: "ulnar_a",
      name: "Arteria Ulnar / Cubital e Interósea Común (bajo FCU hacia Canal de Guyon · Netter Lám. 436, 437)",
      shortLabel: "A. Ulnar",
      layer: "structures",
      group: "arteries",
      color3D: [0.82, 0.21, 0.25],
      opacity3D: 1.0,
      shininess: 52,
      outlineScale: 0.34,
      echogenicity: 0.07,
      wallEchogenicity: 0.92,
      acousticImpedance: 0.86,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      pulsatileArtery: true,
      pulsatile: true,
      restPositions: new Float32Array(ulnarWithIoMesh.positions),
      mesh: ulnarWithIoMesh,
    },
    {
      id: "median_n",
      name: "Nervio Mediano (cruce braquial → medial en fosa cubital → entre FDS y FDP → túnel carpiano · Netter Lám. 421, 437)",
      shortLabel: "N. Mediano",
      layer: "structures",
      group: "nerves",
      color3D: [0.88, 0.73, 0.32],
      opacity3D: 1.0,
      shininess: 40,
      outlineScale: 0.28,
      echogenicity: 0.82,
      wallEchogenicity: 0.92,
      acousticImpedance: 0.80,
      acousticShadow: false,
      isNerve: true,
      compressible: false,
      restPositions: new Float32Array(medianNMesh.positions),
      mesh: medianNMesh,
    },
    {
      id: "ulnar_n",
      name: "Nervio Cubital / Ulnar (túnel cubital detrás del epicóndilo medial → bajo FCU → Canal de Guyon · Netter Lám. 420, 437)",
      shortLabel: "N. Cubital",
      layer: "structures",
      group: "nerves",
      color3D: [0.86, 0.71, 0.30],
      opacity3D: 1.0,
      shininess: 40,
      outlineScale: 0.28,
      echogenicity: 0.80,
      wallEchogenicity: 0.90,
      acousticImpedance: 0.78,
      acousticShadow: false,
      isNerve: true,
      compressible: false,
      restPositions: new Float32Array(ulnarNMesh.positions),
      mesh: ulnarNMesh,
    },
    {
      id: "radial_n",
      name: "Nervio Radial (canal lateral → ramo superficial lateral a A. Radial + interóseo posterior · Netter Lám. 423, 435)",
      shortLabel: "N. Radial",
      layer: "structures",
      group: "nerves",
      color3D: [0.88, 0.73, 0.34],
      opacity3D: 1.0,
      shininess: 40,
      outlineScale: 0.28,
      compressible: false,
      restPositions: new Float32Array(radialNMesh.positions),
      mesh: radialNMesh,
    },
  ];
}

export function buildRightArmStructures() {
  return [
    ...buildSkeletalStructures(),
    ...buildMuscleAndTendonStructures(),
    ...buildNeurovascularStructures(),
  ];
}

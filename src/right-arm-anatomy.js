/**
 * Real-Anatomy Right Upper Limb, Shoulder, Axilla & Right Neck Builder
 * (Netter 5th Ed. · Plates 29, 31–34, 400–437).
 * Full continuous anatomical model (~69 cm: Anatomical Right Hand with Lateral Thumb
 * + Wrist/Carpal Tunnel + Full Forearm + Elbow/Cubital Fossa + Full Arm + Axilla & Shoulder
 * + Clavicle/Infraclavicular/Supraclavicular Fossa + Right Neck with IJV, CCA, Brachial Plexus,
 * Scalenes, SCM, Thyroid, Trachea, 1st Rib & Pleural Dome).
 *
 * Coordinate Frame (centimeters, matching ecocardio-studio):
 *   -X = Lateral / Radial / Deltoid (Thumb side -> LEFT on vascular ultrasound monitor)
 *   +X = Medial / Ulnar / Neck Midline (Pinky / Trachea side -> RIGHT on vascular ultrasound monitor)
 *   +Y = Proximal / Cephalic (Hand -24.5 -> Wrist -11.4 -> Mid-Forearm -2.0 -> Cubital +5.6
 *        -> Mid-Arm +11.5 -> Axilla +24.5 -> Clavicle +31.5 -> Supraclavicular +34.4 -> Right Neck +38.8..+44.5 cm)
 *   +Z = Anterior / Volar (Skin ~5.05..5.95 cm where the linear probe sits flush!)
 *   -Z = Posterior / Dorsal (Triceps, Scapula, Cervical Spine)
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261219w";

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
 * Returns { centerX, halfX, halfZ, centerZ, volarZ, dorsalZ } in cm for any Y along the
 * continuous Right Upper Limb -> Shoulder/Axilla -> Right Neck (y = -13.2 .. +44.5 cm).
 */
export function rightArmCrossSection(y) {
  const yc = clamp(y, -13.2, 44.5);
  // Stations [y, centerX, halfX, halfZ, centerZ] calibrated to Netter Lám. 31, 400, 423 & 437:
  // Preserves Wrist (-13.2) -> Mid-Arm (+18.5) identically at centerX = 0, then sculpts
  // Shoulder/Axilla (+24..+30) -> Clavicular transition (+32) -> Right Neck (+35..+44.5)!
  const stations = [
    [-13.2, 0.00, 3.05, 1.92, 3.12], // Wrist / carpal crease
    [-11.4, 0.00, 3.08, 1.98, 3.08], // Distal wrist / radial pulse (Lám. 437 distal)
    [-6.8,  0.00, 3.42, 2.38, 2.82], // Distal-mid forearm taper
    [-2.0,  0.00, 3.82, 2.75, 2.55], // Mid forearm (Lám. 437 middle)
    [2.6,   0.00, 4.36, 3.22, 2.22], // Proximal forearm flexor/brachioradialis belly
    [5.6,   0.00, 4.50, 3.55, 1.95], // Cubital fossa (Lám. 434/435)
    [7.4,   0.00, 4.68, 3.68, 1.84], // Elbow epicondyles + olecranon (Lám. 424)
    [11.5,  0.00, 4.56, 4.12, 1.48], // Distal-mid arm / PICC zone (Lám. 423)
    [15.2,  0.00, 4.66, 4.35, 1.32], // Mid-arm biceps belly
    [18.5,  0.00, 4.75, 4.48, 1.22], // Proximal-mid arm
    [21.6,  0.48, 5.15, 4.58, 1.15], // Upper arm -> anterior axillary fold
    [24.8,  1.45, 5.85, 4.72, 1.08], // Axilla + lateral deltoid belly
    [28.6,  2.95, 7.05, 4.84, 1.04], // Shoulder cap (deltoid -X) + pectoralis/infraclavicular (+X)
    [31.8,  5.35, 6.85, 4.78, 1.05], // Clavicular ridge & trapezius slope
    [34.6,  8.15, 5.55, 4.68, 1.04], // Supraclavicular fossa -> base of right neck
    [38.5,  8.75, 5.20, 4.62, 1.05], // Mid right neck (IJV / CCA / Interscalene)
    [44.5,  8.90, 5.05, 4.52, 1.08], // Upper right neck (submandibular / mastoid)
  ];

  let i = 0;
  while (i < stations.length - 2 && yc > stations[i + 1][0]) i++;
  const s0 = stations[i];
  const s1 = stations[i + 1];
  const tRaw = (yc - s0[0]) / Math.max(1e-5, s1[0] - s0[0]);
  const t = tRaw * tRaw * (3 - 2 * tRaw); // C1 smoothstep interpolation

  const centerX = s0[1] + (s1[1] - s0[1]) * t;
  const halfX = s0[2] + (s1[2] - s0[2]) * t;
  const halfZ = s0[3] + (s1[3] - s0[3]) * t;
  const centerZ = s0[4] + (s1[4] - s0[4]) * t;
  return {
    centerX,
    halfX,
    halfZ,
    centerZ,
    volarZ: centerZ + halfZ,
    dorsalZ: centerZ - halfZ,
  };
}

/**
 * Exact anterior volar skin Z coordinate (cm) at any (x, y) from Wrist to Upper Right Neck,
 * used to seat the linear ultrasound transducer flush on the skin at every slide position!
 */
export function rightArmVolarSurfaceZ(y, x = 0) {
  const cs = rightArmCrossSection(y);
  const u = clamp((x - cs.centerX) / Math.max(1.2, cs.halfX), -0.88, 0.88);
  const sz = Math.sqrt(Math.max(0.04, 1 - u * u));
  // Subtle cubital fossa dimple (y ~ +6.0) & supraclavicular fossa dimple (y ~ +34.2, x ~ +5.8)
  const cubitalDip = Math.exp(-Math.pow((y - 6.0) / 1.9, 2)) * Math.exp(-u * u * 3.0) * 0.14;
  const supraclavDip =
    Math.exp(-Math.pow((y - 34.0) / 1.8, 2)) * Math.exp(-Math.pow((x - 5.8) / 2.2, 2)) * 0.22;
  const volarFlat = Math.pow(sz, 0.84);
  return cs.centerZ + volarFlat * cs.halfZ - cubitalDip - supraclavDip;
}

// =============================================================================
// LAYER 1: RIGHT UPPER LIMB + SHOULDER + RIGHT NECK SKIN & DEEP FASCIA
// =============================================================================

function buildRightArmSkinSleeve() {
  const yMin = -13.2;
  const yMax = 44.5;
  const ny = 96;
  const segs = 38;
  const pos = [];
  const idx = [];

  for (let r = 0; r <= ny; r++) {
    const v = r / ny;
    const y = yMin + v * (yMax - yMin);
    const cs = rightArmCrossSection(y);

    // Subtle real surface anatomy reliefs (Netter Lám. 31, 400):
    const epicMedBump = Math.exp(-Math.pow((y - 7.5) / 1.4, 2)) * 0.28;
    const epicLatBump = Math.exp(-Math.pow((y - 7.4) / 1.3, 2)) * 0.16;
    const olecranonBump = Math.exp(-Math.pow((y - 7.4) / 1.5, 2)) * 0.34;
    const cubitalDip = Math.exp(-Math.pow((y - 6.0) / 1.9, 2)) * 0.14;
    const brBulge = Math.exp(-Math.pow((y - 3.0) / 3.8, 2)) * 0.22;
    const bicepsSulcus = smoothstep(8.5, 13.0, y) * (1 - smoothstep(18.5, 23.0, y)) * 0.16;
    const deltoidCap = Math.exp(-Math.pow((y - 27.6) / 3.2, 2)) * 0.42;
    const clavRidge = Math.exp(-Math.pow((y - 31.8) / 1.15, 2)) * 0.20;
    const supraclavDip = Math.exp(-Math.pow((y - 34.0) / 1.8, 2)) * 0.22;

    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const cx = Math.cos(ang);
      const sz = Math.sin(ang);

      let x = cs.centerX + cx * cs.halfX;
      if (cx > 0) x += Math.pow(cx, 3) * epicMedBump;
      if (cx < 0) x -= Math.pow(-cx, 3) * (epicLatBump + brBulge + deltoidCap);
      // Slight medial bicipital groove in the arm (+X, slightly anterior)
      if (cx > 0.35 && sz > -0.15 && sz < 0.65) {
        x -= bicepsSulcus * Math.sin(((sz + 0.15) / 0.8) * Math.PI);
      }

      const volarCurve = sz >= 0 ? Math.pow(sz, 0.84) : -Math.pow(-sz, 0.96);
      let z = cs.centerZ + volarCurve * cs.halfZ;
      if (sz > 0.3) {
        z -= cubitalDip * Math.pow(sz, 2) * Math.exp(-cx * cx * 3.0);
        z += clavRidge * Math.pow(sz, 2) * Math.exp(-Math.pow((x - 5.2) / 5.0, 2));
        z -= supraclavDip * Math.pow(sz, 2) * Math.exp(-Math.pow((x - 5.8) / 2.2, 2));
      }
      if (sz < -0.4) z -= olecranonBump * Math.pow(-sz, 3) * Math.exp(-cx * cx * 3.5);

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

  // Cap proximal upper-neck end cleanly
  const topCenter = pos.length / 3;
  const topCs = rightArmCrossSection(yMax);
  pos.push(topCs.centerX, yMax, topCs.centerZ);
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
    [0.0,  -12.70, 3.10], // Seamless overlap with wrist skin sleeve (-13.2)
    [-0.10, -14.5, 3.16], // Carpal heel & base of thenar/hypothenar
    [-0.18, -16.8, 3.22], // Mid-palm (hollow volar center, slightly arched dorsally)
    [-0.20, -18.8, 3.24], // Distal palmar crease
    [-0.22, -20.15, 3.20], // Distal metacarpal arch apex
  ], 8);

  const palmMesh = buildTubeWithCenters(
    palmPts,
    (u) => {
      // Smoothly widens from wrist (2.94) to broad metacarpal palm (3.65), softly rounds at MCP border
      const width = 2.94 + 0.86 * Math.sin(u * Math.PI * 0.70) - 0.16 * Math.pow(u, 3);
      return width * roundTip(u, 0.90);
    },
    (u) => {
      const thick = 1.82 - 0.56 * Math.pow(u, 0.80);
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
    { bx: -2.26, tx: -2.84, by: -19.45, len: 6.75, rb: 0.72, rt: 0.44, curlZ: 0.92, archZ: 0.04 }, // Index (2nd)
    { bx: -0.78, tx: -0.94, by: -19.95, len: 7.55, rb: 0.76, rt: 0.46, curlZ: 1.12, archZ: 0.08 }, // Middle (3rd, longest)
    { bx:  0.68, tx:  0.94, by: -19.55, len: 6.95, rb: 0.71, rt: 0.43, curlZ: 1.32, archZ: 0.06 }, // Ring (4th)
    { bx:  2.02, tx:  2.54, by: -18.70, len: 5.35, rb: 0.60, rt: 0.37, curlZ: 1.50, archZ: 0.00 }, // Pinky (5th, medial/ulnar)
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
  // Main anterior deep fascia extending continuously from wrist through shoulder & superficial cervical fascia
  const fasciaSheet = buildSheet(48, 20, (vx, vy) => {
    const y = -12.6 + vy * 55.6; // -12.6 .. +43.0
    const cs = rightArmCrossSection(y);
    const u = vx * 2 - 1; // -1..+1
    const halfX = cs.halfX * 0.84;
    const x = cs.centerX + u * halfX;
    // Authentic subcutaneous fat depth: ~6.2 mm wrist -> ~9.0 mm arm -> ~6.8 mm anterior neck
    const subqThick =
      0.62 +
      0.30 * smoothstep(-12.0, 12.0, y) -
      0.26 * smoothstep(30.0, 37.0, y);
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
      name: "Piel y subcutáneo · Miembro Superior Derecho, Hombro y Cuello Derecho (Netter Lám. 31, 400)",
      shortLabel: "Piel / Subcut.",
      layer: "surface",
      color3D: [0.92, 0.76, 0.64],
      opacity3D: 0.28,
      echogenicity: 0.45,
      acousticImpedance: 0.50,
      acousticShadow: false,
      compressible: true,
      noOutline: true,
      restPositions: new Float32Array(skinMesh.positions),
      mesh: skinMesh,
    },
    {
      id: "right_hand",
      name: "Mano Derecha en supinación (Pulgar = Lateral/Radial −X · Meñique = Medial/Ulnar +X)",
      shortLabel: "Mano Der.",
      layer: "surface",
      color3D: [0.92, 0.76, 0.64],
      opacity3D: 1.0,
      echogenicity: 0.42,
      acousticImpedance: 0.44,
      acousticShadow: false,
      compressible: false,
      outlineScale: 0.68,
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
  // --- 1. FULL HUMERUS (Head, Tubercles, Full Shaft, Epicondyles, Trochlea · Netter Lám. 405, 423–425) ---
  const humShaftPts = sampleSpline([
    [-0.25, 27.6, 1.32], // Surgical neck below humeral head
    [-0.18, 24.5, 1.35], // Axillary / deltoid tuberosity level
    [-0.06, 21.0, 1.24], // Upper-mid shaft
    [0.05, 18.5, 1.15],
    [0.02, 14.5, 1.25],
    [-0.02, 10.8, 1.32],
    [-0.08, 8.2, 1.28],
    [-0.12, 7.0, 1.22],
  ], 6);
  const humShaft = buildTubeWithCenters(
    humShaftPts,
    (u) => {
      const proxFlare = 0.34 * Math.pow(1 - smoothstep(0.0, 0.22, u), 1.4);
      const distFlare = 1.22 * Math.pow(smoothstep(0.74, 1.0, u), 1.35);
      return 1.12 + proxFlare + distFlare;
    },
    (u) => {
      const proxFlare = 0.26 * Math.pow(1 - smoothstep(0.0, 0.22, u), 1.4);
      return 1.06 + proxFlare - 0.26 * smoothstep(0.74, 1.0, u);
    },
    22,
    true,
    (ca, sa, ang, u) => {
      const ridge = smoothstep(0.78, 0.97, u);
      const medFlare = ca > 0 ? ridge * 0.28 * Math.min(1, ca / 1.8) : 0;
      return [ca + medFlare, sa];
    }
  );
  // Sculpted Humeral Head (facing medially into glenoid) + Greater & Lesser Tubercles (bicipital groove!)
  const humeralHead = buildEllipsoid([0.55, 28.65, 1.30], [1.65, 1.60, 1.52], 14, 18);
  const greaterTubercle = buildEllipsoid([-1.22, 28.15, 1.32], [0.85, 0.92, 0.88], 10, 14);
  const lesserTubercle = buildEllipsoid([0.12, 27.55, 2.15], [0.58, 0.65, 0.56], 8, 12);
  // Medial Epicondyle (Epitróclea) & Lateral Epicondyle (-X)
  const medEpicondyle = buildEllipsoid([2.24, 7.52, 1.16], [0.78, 0.62, 0.56], 10, 14, (p, ux, uy) => [
    p[0] - Math.max(0, uy) * 0.24,
    p[1] + Math.max(0, ux) * 0.14,
    p[2],
  ]);
  const latEpicondyle = buildEllipsoid([-2.16, 7.46, 1.18], [0.64, 0.56, 0.54], 10, 14);
  const capitellum = buildEllipsoid([-1.46, 6.82, 1.32], [0.76, 0.68, 0.76], 10, 14);
  const trochlea = buildEllipsoid([0.72, 6.72, 1.22], [1.05, 0.72, 0.80], 10, 16);
  const humerusMesh = mergeMeshes([
    humShaft,
    humeralHead,
    greaterTubercle,
    lesserTubercle,
    medEpicondyle,
    latEpicondyle,
    capitellum,
    trochlea,
  ]);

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

  // --- 5. RIGHT CLAVICLE (Authentic S-curve over Subclavian Vessels · Netter Lám. 405) ---
  const claviclePts = sampleSpline([
    [-1.85, 30.8, 2.25], // Acromial end (lateral)
    [0.85,  31.2, 3.05], // Lateral posterior-concave bend
    [4.45,  31.8, 4.15], // Midshaft anterior convexity (over subclavian vessels!)
    [8.20,  31.7, 4.45], // Medial anterior convexity
    [11.20, 31.3, 4.28], // Sternoclavicular end
  ], 6);
  const clavicleMesh = buildTubeWithCenters(
    claviclePts,
    (u) => 0.56 + 0.18 * Math.exp(-Math.pow((u - 0.95) / 0.12, 2)) + 0.12 * Math.exp(-Math.pow(u / 0.12, 2)),
    (u) => 0.48 + 0.16 * Math.exp(-Math.pow((u - 0.95) / 0.12, 2)),
    18,
    true
  );

  // --- 6. RIGHT SCAPULA (Glenoid, Coracoid Process, Acromion & Scapular Blade · Netter Lám. 405–406) ---
  const glenoid = buildEllipsoid([2.25, 28.4, 0.85], [0.78, 1.48, 0.95], 10, 14);
  const coracoid = buildTubeWithCenters(
    sampleSpline([
      [2.55, 29.3, 1.45],
      [3.15, 29.8, 2.35],
      [3.35, 29.3, 3.15], // Coracoid tip (Pec Minor & Coracobrachialis insertion)
    ], 4),
    0.42,
    0.36,
    12,
    true
  );
  const acromion = buildTubeWithCenters(
    sampleSpline([
      [3.80, 29.8, -1.65], // Scapular spine
      [0.45, 30.4, -1.25],
      [-2.15, 30.6, 0.65], // Acromion arch over humeral head
      [-2.05, 30.7, 1.85],
    ], 5),
    0.55,
    0.38,
    14,
    true
  );
  const scapularBlade = buildEllipsoid([4.6, 25.2, -2.05], [2.85, 4.4, 0.58], 10, 16);
  const scapulaMesh = mergeMeshes([glenoid, coracoid, acromion, scapularBlade]);

  // --- 7. RIGHT FIRST RIB (Classic Supraclavicular Ultrasound Floor under Subclavian A. · Netter Lám. 32) ---
  const firstRibPts = sampleSpline([
    [8.8,  34.4, -0.55], // Posterior T1 articulation
    [5.0,  34.2, 1.15],  // Lateral curve
    [5.45, 33.8, 2.02],  // Directly beneath Brachial Plexus & Subclavian A. at y = 33.8!
    [7.05, 33.5, 2.12],  // Beneath Subclavian A./V.
    [10.2, 31.8, 3.45],  // Anterior sternal insertion
  ], 6);
  const firstRibMesh = buildTubeWithCenters(firstRibPts, 0.46, 0.25, 16, true);

  // --- 8. CERVICAL SPINE C4–C7 (Bodies + Transverse Processes / Chassaignac C6 · Netter Lám. 18, 34) ---
  const vertParts = [];
  for (let idxV = 0; idxV < 4; idxV++) {
    const vy = 42.6 - idxV * 2.25; // C4 (42.6), C5 (40.35), C6 (38.1), C7 (35.85)
    vertParts.push(buildEllipsoid([10.05, vy, 0.72], [1.20, 0.82, 0.96], 10, 14));
    vertParts.push(buildEllipsoid([8.35, vy, 0.85], [0.85, 0.36, 0.52], 8, 12));
    if (idxV === 2) {
      vertParts.push(buildEllipsoid([7.65, vy, 1.38], [0.42, 0.34, 0.42], 8, 10));
    }
  }
  const cervicalVertMesh = mergeMeshes(vertParts);

  // --- 9. TRACHEA (Anterior cartilaginous rings + bright air reverberation at neck midline · Netter Lám. 31, 34) ---
  const tracheaPts = sampleSpline([
    [11.20, 31.6, 3.05],
    [11.22, 35.5, 3.22],
    [11.22, 39.5, 3.32],
    [11.20, 43.8, 3.35],
  ], 6);
  const tracheaMesh = buildTubeWithCenters(tracheaPts, 0.86, 0.82, 20, true);

  // --- 10. RIGHT PLEURAL DOME (Apical lung pleura beneath 1st Rib -> crisp Pleural Line + A-lines at y = 33.8!) ---
  const pleuralDomeMesh = buildEllipsoid([6.55, 33.3, 1.05], [2.65, 2.35, 1.15], 14, 18);

  // --- 11. RIGHT THYROID LOBE (Homogeneous mid-echogenic gland medial to CCA, lateral to Trachea · Netter Lám. 34, 74) ---
  const thyroidMesh = buildEllipsoid([9.88, 38.4, 3.58], [0.76, 2.45, 0.92], 12, 16);

  // --- 12. CERVICAL ESOPHAGUS (Posterior to Trachea & medial to Thyroid/CCA · Netter Lám. 34, 65) ---
  const esophagusPts = sampleSpline([
    [11.35, 31.6, 1.88],
    [11.38, 35.8, 2.02],
    [11.35, 39.8, 2.08],
    [11.30, 43.8, 2.10],
  ], 5);
  const esophagusMesh = buildTubeWithCenters(esophagusPts, 0.56, 0.34, 14, true);

  // --- 13. CARPAL BONES & HAND SKELETON (Scaphoid/Lunate/Carpal Arch · Netter Lám. 440) ---
  const carpusMesh = mergeMeshes([
    buildEllipsoid([-0.05, -13.6, 2.52], [1.95, 0.85, 0.62], 10, 16), // Proximal/distal carpal arch
    buildEllipsoid([-1.35, -15.4, 2.72], [0.42, 1.05, 0.40], 8, 12),  // 1st metacarpal base (thumb)
    buildEllipsoid([-0.55, -16.2, 2.65], [0.34, 1.65, 0.32], 8, 10),  // 2nd metacarpal
    buildEllipsoid([0.12,  -16.4, 2.64], [0.34, 1.72, 0.32], 8, 10),  // 3rd metacarpal
    buildEllipsoid([0.78,  -16.1, 2.62], [0.32, 1.58, 0.30], 8, 10),  // 4th metacarpal
    buildEllipsoid([1.38,  -15.7, 2.58], [0.30, 1.42, 0.28], 8, 10),  // 5th metacarpal
  ]);

  // --- 14. ARTICULAR CARTILAGE & GLENOID LABRUM (Shoulder + Elbow + Wrist TFCC · Netter Lám. 408, 425) ---
  const jointCartilageMesh = mergeMeshes([
    buildEllipsoid([1.85, 28.4, 1.15], [0.48, 1.42, 1.08], 10, 16), // Glenoid labrum ring
    buildEllipsoid([-0.25, 6.62, 1.28], [1.65, 0.32, 0.68], 8, 14), // Elbow trochlear/capitellar cartilage
    buildEllipsoid([1.05, -12.6, 2.48], [0.58, 0.26, 0.38], 8, 12), // Wrist TFCC fibrocartilage
  ]);

  return [
    {
      id: "humerus",
      name: "Húmero Completo (cabeza humeral, troquíter, diáfisis, epicóndilos y tróclea · Netter Lám. 405, 423–425)",
      shortLabel: "Húmero",
      layer: "structures",
      group: "bones",
      color3D: [0.93, 0.89, 0.79],
      opacity3D: 1.0,
      echogenicity: 0.96,
      wallEchogenicity: 0.99,
      acousticImpedance: 0.98,
      acousticShadow: true,
      compressible: false,
      restPositions: new Float32Array(humerusMesh.positions),
      mesh: humerusMesh,
    },
    {
      id: "clavicle",
      name: "Clavícula Derecha (curvatura en S sobre vasos subclavios y plexo · Netter Lám. 405)",
      shortLabel: "Clavícula",
      layer: "structures",
      group: "bones",
      color3D: [0.94, 0.90, 0.80],
      opacity3D: 1.0,
      echogenicity: 0.96,
      wallEchogenicity: 0.99,
      acousticImpedance: 0.98,
      acousticShadow: true,
      compressible: false,
      restPositions: new Float32Array(clavicleMesh.positions),
      mesh: clavicleMesh,
    },
    {
      id: "scapula",
      name: "Escápula Derecha (glena, apófisis coracoides, acromion y espina · Netter Lám. 405–406)",
      shortLabel: "Escápula",
      layer: "structures",
      group: "bones",
      color3D: [0.90, 0.86, 0.76],
      opacity3D: 1.0,
      echogenicity: 0.95,
      wallEchogenicity: 0.98,
      acousticImpedance: 0.98,
      acousticShadow: true,
      compressible: false,
      restPositions: new Float32Array(scapulaMesh.positions),
      mesh: scapulaMesh,
    },
    {
      id: "first_rib",
      name: "Primera Costilla Derecha (suelo óseo protector bajo A. Subclavia y Plexo Braquial · Netter Lám. 32)",
      shortLabel: "1.ª Costilla",
      layer: "structures",
      group: "bones",
      color3D: [0.92, 0.88, 0.77],
      opacity3D: 1.0,
      echogenicity: 0.96,
      wallEchogenicity: 0.99,
      acousticImpedance: 0.98,
      acousticShadow: true,
      compressible: false,
      restPositions: new Float32Array(firstRibMesh.positions),
      mesh: firstRibMesh,
    },
    {
      id: "cervical_vertebrae",
      name: "Columna Cervical C4–C7 (cuerpos vertebrales y tubérculo anterior de C6 / Chassaignac · Netter Lám. 18)",
      shortLabel: "Vértebras C4–C7",
      layer: "structures",
      group: "bones",
      color3D: [0.91, 0.87, 0.78],
      opacity3D: 1.0,
      echogenicity: 0.95,
      wallEchogenicity: 0.99,
      acousticImpedance: 0.98,
      acousticShadow: true,
      compressible: false,
      restPositions: new Float32Array(cervicalVertMesh.positions),
      mesh: cervicalVertMesh,
    },
    {
      id: "trachea",
      name: "Tráquea Cervical (anillos cartilaginosos y sombra aérea en línea media · Netter Lám. 34)",
      shortLabel: "Tráquea",
      layer: "structures",
      group: "bones",
      color3D: [0.72, 0.84, 0.90],
      opacity3D: 0.92,
      echogenicity: 0.92,
      wallEchogenicity: 0.98,
      acousticImpedance: 0.0004,
      acousticShadow: true,
      isAirArtifact: true,
      compressible: false,
      restPositions: new Float32Array(tracheaMesh.positions),
      mesh: tracheaMesh,
    },
    {
      id: "pleural_dome",
      name: "Cúpula Pleural Derecha (vértice pulmonar bajo 1.ª costilla · línea pleural y líneas A · Netter Lám. 32)",
      shortLabel: "Cúpula Pleural",
      layer: "structures",
      group: "bones",
      color3D: [0.82, 0.56, 0.58],
      opacity3D: 0.68,
      echogenicity: 0.94,
      wallEchogenicity: 0.99,
      acousticImpedance: 0.0004,
      acousticShadow: false,
      isAirArtifact: true,
      compressible: false,
      noOutline: true,
      restPositions: new Float32Array(pleuralDomeMesh.positions),
      mesh: pleuralDomeMesh,
    },
    {
      id: "thyroid_gland",
      name: "Lóbulo Tiroideo Derecho (parénquima homogéneo medial a A. Carótida y lateral a Tráquea · Netter Lám. 34, 74)",
      shortLabel: "Tiroides Der.",
      layer: "structures",
      group: "bones",
      acousticMaterial: "liver",
      color3D: [0.78, 0.44, 0.46],
      opacity3D: 0.78,
      echogenicity: 0.56,
      wallEchogenicity: 0.72,
      acousticImpedance: 0.65,
      acousticShadow: false,
      compressible: false,
      noOutline: true,
      restPositions: new Float32Array(thyroidMesh.positions),
      mesh: thyroidMesh,
    },
    {
      id: "esophagus",
      name: "Esófago Cervical (posterior a Tráquea y Tiroides · patrón en diana · Netter Lám. 34, 65)",
      shortLabel: "Esófago",
      layer: "structures",
      group: "bones",
      acousticMaterial: "myocardium",
      color3D: [0.76, 0.42, 0.40],
      opacity3D: 0.85,
      echogenicity: 0.48,
      wallEchogenicity: 0.78,
      acousticImpedance: 0.68,
      acousticShadow: false,
      compressible: false,
      noOutline: true,
      restPositions: new Float32Array(esophagusMesh.positions),
      mesh: esophagusMesh,
    },
    {
      id: "carpus_bones",
      name: "Huesos del Carpo y Metacarpianos (suelo óseo del Túnel Carpiano · Netter Lám. 440)",
      shortLabel: "Carpo / Mano",
      layer: "structures",
      group: "bones",
      color3D: [0.91, 0.87, 0.77],
      opacity3D: 1.0,
      echogenicity: 0.96,
      wallEchogenicity: 0.99,
      acousticImpedance: 0.98,
      acousticShadow: true,
      compressible: false,
      restPositions: new Float32Array(carpusMesh.positions),
      mesh: carpusMesh,
    },
    {
      id: "joint_cartilage",
      name: "Labrum Glenoideo, Cartílago Articular del Codo y Fibrocartílago Triangular (TFCC · Netter Lám. 408, 425)",
      shortLabel: "Cartílago / Labrum",
      layer: "structures",
      group: "bones",
      acousticMaterial: "cartilage",
      color3D: [0.64, 0.80, 0.88],
      opacity3D: 0.85,
      echogenicity: 0.25,
      wallEchogenicity: 0.72,
      acousticImpedance: 0.66,
      acousticShadow: false,
      compressible: false,
      noOutline: true,
      restPositions: new Float32Array(jointCartilageMesh.positions),
      mesh: jointCartilageMesh,
    },
    {
      id: "radius",
      name: "Radio (cabeza, tuberosidad bicipital y epífisis distal bajo A. Radial · Netter Lám. 424, 437)",
      shortLabel: "Radio",
      layer: "structures",
      group: "bones",
      color3D: [0.92, 0.88, 0.78],
      opacity3D: 1.0,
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
      color3D: [0.90, 0.85, 0.75],
      opacity3D: 1.0,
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
  // --- 1. BICEPS BRACHII (Long + Short heads to shoulder & belly in arm, Lám. 419, 423) + DISTAL BICEPS TENDON ---
  const bicepsBellyPts = sampleSpline([
    [-0.18, 25.5, 3.35],
    [-0.15, 21.5, 3.62],
    [-0.15, 18.4, 3.65],
    [-0.22, 14.5, 3.88],
    [-0.32, 11.2, 3.92],
    [-0.48, 8.6, 3.80],
    [-0.68, 7.1, 3.68],
  ], 5);
  const bicepsShortHeadPts = sampleSpline([
    [3.15, 29.1, 3.15], // Coracoid process origin
    [1.35, 25.8, 3.45],
    [0.45, 22.0, 3.68],
    [-0.10, 18.4, 3.65],
  ], 5);
  const bicepsLongTendonPts = sampleSpline([
    [-0.55, 28.4, 2.35], // Bicipital groove
    [-0.65, 26.2, 2.75],
    [-0.35, 23.0, 3.45],
  ], 4);
  const bicepsMesh = mergeMeshes([
    buildTubeWithCenters(
      bicepsBellyPts,
      (u) => 2.15 * (1 - 0.58 * Math.pow(u, 1.8)) + 0.35 * Math.sin(u * Math.PI),
      (u) => 1.04 * (1 - 0.56 * Math.pow(u, 1.8)) + 0.16 * Math.sin(u * Math.PI),
      18,
      true
    ),
    buildTubeWithCenters(bicepsShortHeadPts, (u) => 0.45 + 0.48 * u, (u) => 0.36 + 0.34 * u, 14, true),
    buildTubeWithCenters(bicepsLongTendonPts, 0.24, 0.20, 12, true),
  ]);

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

  // --- 3. TRICEPS BRACHII (posterior full-arm compartment to infraglenoid · Lám. 420, 423) ---
  const tricepsPts = sampleSpline([
    [1.15, 26.8, -0.85],
    [0.45, 22.5, -1.05],
    [0.08, 18.4, -0.95],
    [0.05, 14.0, -0.78],
    [0.12, 10.2, -0.45],
    [0.62, 7.7, -0.10],
  ], 5);
  const tricepsMesh = buildTubeWithCenters(
    tricepsPts,
    (u) => 2.95 * (1 - 0.52 * Math.pow(u, 1.6)) + 0.25 * Math.sin(u * Math.PI),
    (u) => 1.28 * (1 - 0.50 * Math.pow(u, 1.6)),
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

  // --- 11. DELTOID CAP (lateral shoulder muscle wrapping proximal humerus · Netter Lám. 409) ---
  const deltoidPts = sampleSpline([
    [-1.45, 30.6, 1.75], // Lateral clavicle / acromion origin
    [-2.85, 28.4, 1.65], // Rounded lateral shoulder cap
    [-3.15, 25.2, 1.60], // Broad deltoid belly
    [-2.45, 21.8, 1.55],
    [-1.35, 18.8, 1.52], // Deltoid tuberosity insertion
  ], 5);
  const deltoidMesh = buildTubeWithCenters(
    deltoidPts,
    (u) => 0.85 + 0.72 * Math.sin(u * Math.PI),
    (u) => 1.45 + 1.15 * Math.sin(u * Math.PI) - 0.55 * Math.pow(u, 2),
    18,
    true
  );

  // --- 12. CORACOBRACHIALIS (pierced by Musculocutaneous Nerve in Axilla! · Netter Lám. 419) ---
  const coracobrachPts = sampleSpline([
    [3.20, 29.2, 3.05], // Coracoid process
    [1.65, 25.8, 3.25], // Axillary level (lateral to axillary artery, pierced by MCN!)
    [0.95, 22.4, 3.10],
    [0.85, 18.6, 2.35], // Mid-medial humeral shaft
  ], 5);
  const coracobrachMesh = buildTubeWithCenters(
    coracobrachPts,
    (u) => 0.45 + 0.34 * Math.sin(u * Math.PI),
    (u) => 0.42 + 0.28 * Math.sin(u * Math.PI),
    14,
    true
  );

  // --- 13. PECTORALIS MAJOR & MINOR (Anterior Axillary Fold & Infraclavicular Roof · Netter Lám. 409, 412) ---
  const pecMajorPts = sampleSpline([
    [0.65, 25.4, 3.85], // Humeral insertion
    [3.10, 26.8, 4.65], // Anterior axillary fold over axillary neurovascular bundle
    [6.15, 28.4, 4.78], // Broad infraclavicular chest belly
    [9.40, 29.5, 4.68], // Sternal/clavicular origin
  ], 5);
  const pecMinorPts = sampleSpline([
    [3.25, 29.2, 3.25], // Coracoid insertion
    [4.85, 27.6, 3.72], // Roof over 2nd part of Axillary Artery & Cords!
    [6.85, 25.4, 3.85], // Ribs 3–5 origin
  ], 5);
  const pectoralisMesh = mergeMeshes([
    buildTubeWithCenters(pecMajorPts, (u) => 0.65 + 0.48 * Math.sin(u * Math.PI), (u) => 1.65 + 1.25 * u, 16, true),
    buildTubeWithCenters(pecMinorPts, (u) => 0.38 + 0.16 * Math.sin(u * Math.PI), (u) => 0.85 + 0.55 * u, 14, true),
  ]);

  // --- 14. STERNOCLEIDOMASTOID (SCM — Iconic Triangular Roof over IJV & CCA! · Netter Lám. 29, 34) ---
  const scmSternalPts = sampleSpline([
    [5.85, 44.2, 2.85], // Mastoid origin
    [7.25, 41.2, 4.18],
    [8.25, 38.5, 4.68], // Classic superficial triangular cap right over IJV at y=38.5!
    [9.45, 35.2, 4.75],
    [10.85, 32.0, 4.62], // Sternal manubrium insertion
  ], 6);
  const scmClavicularPts = sampleSpline([
    [5.85, 44.2, 2.85],
    [6.35, 40.6, 3.92],
    [6.75, 37.8, 4.38], // Clavicular head roofing interscalene/lateral IJV
    [7.45, 34.8, 4.55],
    [8.45, 32.0, 4.48], // Medial third of clavicle
  ], 6);
  const scmMesh = mergeMeshes([
    buildTubeWithCenters(scmSternalPts, (u) => 0.72 + 0.28 * Math.sin(u * Math.PI), (u) => 0.36 + 0.12 * Math.sin(u * Math.PI), 16, true),
    buildTubeWithCenters(scmClavicularPts, (u) => 0.68 + 0.26 * Math.sin(u * Math.PI), (u) => 0.32 + 0.10 * Math.sin(u * Math.PI), 16, true),
  ]);

  // --- 15. ANTERIOR & MIDDLE SCALENES (Interscalene Groove sandwiching C5–C7 Roots! · Netter Lám. 31, 32) ---
  const scaleneAntPts = sampleSpline([
    [7.70, 42.2, 2.05], // C3–C6 anterior tubercles
    [7.25, 39.8, 2.45],
    [6.75, 38.0, 2.82], // Medial border of interscalene groove (Phrenic Nerve on its anterior face!)
    [6.65, 35.8, 2.85],
    [7.05, 33.6, 2.55], // Scalene tubercle of 1st rib (separates Subclavian Vein anterior from Artery posterior!)
  ], 6);
  const scaleneMidPts = sampleSpline([
    [6.45, 42.5, 1.55], // C2–C7 posterior tubercles
    [5.65, 40.0, 1.98],
    [4.92, 38.0, 2.48], // Lateral wall of interscalene groove!
    [4.82, 35.6, 2.45],
    [5.25, 33.8, 2.18], // 1st rib posterior to subclavian groove
  ], 6);
  const scaleneAntMesh = buildTubeWithCenters(scaleneAntPts, (u) => 0.52 + 0.22 * Math.sin(u * Math.PI), (u) => 0.44 + 0.18 * Math.sin(u * Math.PI), 16, true);
  const scaleneMidMesh = buildTubeWithCenters(scaleneMidPts, (u) => 0.56 + 0.24 * Math.sin(u * Math.PI), (u) => 0.48 + 0.20 * Math.sin(u * Math.PI), 16, true);

  // --- 16. POSTERIOR SCALENE (deep posterior-lateral to Middle Scalene -> 2nd rib · Netter Lám. 31) ---
  const scalenePostPts = sampleSpline([
    [5.65, 41.2, 0.95],
    [4.45, 38.2, 1.38],
    [4.18, 35.2, 1.45],
    [4.55, 32.8, 1.25],
  ], 5);
  const scalenePostMesh = buildTubeWithCenters(scalenePostPts, 0.42, 0.36, 14, true);

  // --- 17. OMOHYOID & INFRAHYOID STRAP MUSCLES (Classic Neck Ultrasound Landmarks · Netter Lám. 29, 34) ---
  const omohyoidPts = sampleSpline([
    [4.25, 33.8, 3.65], // Inferior belly crossing supraclavicular fossa!
    [6.15, 36.2, 4.12], // Intermediate tendon crossing anterior to IJV!
    [7.95, 38.8, 4.35],
    [9.45, 42.4, 4.42], // Superior belly toward hyoid
  ], 5);
  const omohyoidMesh = buildTubeWithCenters(omohyoidPts, 0.30, 0.16, 12, true);

  const infrahyoidPts = sampleSpline([
    [10.25, 32.2, 4.62], // Sternal manubrium
    [10.18, 36.2, 4.65], // Thin hypoechoic strap layer directly anterior to Thyroid lobe!
    [10.12, 39.8, 4.62],
    [10.05, 43.2, 4.52], // Hyoid
  ], 5);
  const infrahyoidMesh = buildTubeWithCenters(infrahyoidPts, 0.85, 0.20, 14, true);

  // --- 18. ROTATOR CUFF + LATISSIMUS DORSI (Supraspinatus, Infraspinatus, Subscapularis, Teres Major/Minor · Lám. 410–411) ---
  const rotatorCuffMesh = mergeMeshes([
    // Supraspinatus (superior over humeral head into greater tubercle)
    buildTubeWithCenters(sampleSpline([[4.15, 30.2, -0.85], [1.45, 30.3, 0.55], [-1.05, 28.6, 1.32]], 5), 0.72, 0.58, 14, true),
    // Subscapularis (anterior scapular fossa -> lesser tubercle, posterior wall of axilla!)
    buildTubeWithCenters(sampleSpline([[4.45, 26.8, -0.75], [2.45, 27.2, 0.45], [0.25, 27.5, 1.85]], 5), 1.15, 0.65, 14, true),
    // Infraspinatus & Teres Minor (posterior cuff behind humeral head)
    buildTubeWithCenters(sampleSpline([[4.45, 26.6, -2.25], [1.85, 27.2, -1.65], [-1.15, 27.8, 0.45]], 5), 1.10, 0.62, 14, true),
    // Teres Major & Latissimus Dorsi (posterior axillary fold!)
    buildTubeWithCenters(sampleSpline([[4.65, 22.8, -2.15], [2.45, 23.8, -0.75], [0.35, 25.2, 1.65]], 5), 0.88, 0.58, 14, true),
  ]);

  // --- 19. SUPINATOR (wrapping proximal radius around Posterior Interosseous Nerve · Netter Lám. 432) ---
  const supinatorPts = sampleSpline([
    [-1.45, 6.2, 1.52],
    [-1.78, 4.2, 1.68],
    [-1.72, 1.8, 1.78],
  ], 4);
  const supinatorMesh = buildTubeWithCenters(supinatorPts, 0.82, 0.62, 14, true);

  // --- 20. THENAR & HYPOTHENAR INTRINSIC HAND MUSCLES (Netter Lám. 446) ---
  const handMusclesMesh = mergeMeshes([
    buildEllipsoid([-1.58, -15.6, 3.65], [0.95, 2.05, 0.55], 10, 14), // Thenar eminence
    buildEllipsoid([1.68,  -15.8, 3.55], [0.76, 1.95, 0.48], 10, 14), // Hypothenar eminence
  ]);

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
      color3D: [0.78, 0.34, 0.33],
      opacity3D: 0.34,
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
      color3D: [0.94, 0.91, 0.83],
      opacity3D: 0.88,
      echogenicity: 0.86,
      wallEchogenicity: 0.95,
      acousticImpedance: 0.86,
      acousticShadow: false,
      compressible: false,
      outlineScale: 0.75,
      restPositions: new Float32Array(bicepsTendonMesh.positions),
      mesh: bicepsTendonMesh,
    },
    {
      ...muscleBase,
      id: "brachialis_m",
      name: "Músculo Braquial Anterior (suelo muscular de la fosa cubital sobre el húmero · Netter Lám. 419, 423)",
      shortLabel: "M. Braquial",
      color3D: [0.73, 0.32, 0.32],
      opacity3D: 0.32,
      restPositions: new Float32Array(brachialisMesh.positions),
      mesh: brachialisMesh,
    },
    {
      ...muscleBase,
      id: "triceps_m",
      name: "Músculo Tríceps Braquial (compartimento posterior del brazo · Netter Lám. 420, 423)",
      shortLabel: "M. Tríceps",
      color3D: [0.70, 0.31, 0.33],
      opacity3D: 0.28,
      restPositions: new Float32Array(tricepsMesh.positions),
      mesh: tricepsMesh,
    },
    {
      ...muscleBase,
      id: "brachioradialis_m",
      name: "Músculo Braquiorradial (borde lateral: cubre A. Radial y N. Radial sup. · Netter Lám. 434, 437)",
      shortLabel: "Braquiorradial",
      color3D: [0.80, 0.38, 0.35],
      opacity3D: 0.34,
      restPositions: new Float32Array(brachioradMesh.positions),
      mesh: brachioradMesh,
    },
    {
      ...muscleBase,
      id: "pronator_teres_m",
      name: "Músculo Pronador Redondo (pared medial de la fosa cubital · Netter Lám. 434, 437)",
      shortLabel: "Pron. Redondo",
      color3D: [0.77, 0.36, 0.34],
      opacity3D: 0.34,
      restPositions: new Float32Array(pronTeresMesh.positions),
      mesh: pronTeresMesh,
    },
    {
      ...muscleBase,
      id: "flexor_sup_m",
      name: "Flexores Superficiales (FDS / FCR / Palmar Largo · techo del N. Mediano · Netter Lám. 435, 437)",
      shortLabel: "Flex. Sup. (FDS)",
      color3D: [0.79, 0.36, 0.35],
      opacity3D: 0.32,
      restPositions: new Float32Array(fdsMesh.positions),
      mesh: fdsMesh,
    },
    {
      ...muscleBase,
      id: "fcu_m",
      name: "Músculo Flexor Cubital del Carpo (FCU · cubre A. y N. Cubitales · Netter Lám. 434, 437)",
      shortLabel: "M. FCU",
      color3D: [0.75, 0.34, 0.35],
      opacity3D: 0.32,
      restPositions: new Float32Array(fcuMesh.positions),
      mesh: fcuMesh,
    },
    {
      ...muscleBase,
      id: "flexor_deep_m",
      name: "Flexores Profundos (FDP / FPL) y Pronador Cuadrado en muñeca (suelo del N. Mediano · Netter Lám. 436, 437)",
      shortLabel: "Flex. Prof. / PQ",
      color3D: [0.71, 0.32, 0.33],
      opacity3D: 0.30,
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
      color3D: [0.94, 0.91, 0.84],
      opacity3D: 0.86,
      echogenicity: 0.86,
      wallEchogenicity: 0.95,
      acousticImpedance: 0.86,
      acousticShadow: false,
      compressible: false,
      noOutline: true,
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
    {
      ...muscleBase,
      id: "deltoid_m",
      name: "Músculo Deltoides (casquete lateral del hombro · Netter Lám. 409)",
      shortLabel: "Deltoides",
      color3D: [0.80, 0.35, 0.34],
      opacity3D: 0.30,
      restPositions: new Float32Array(deltoidMesh.positions),
      mesh: deltoidMesh,
    },
    {
      ...muscleBase,
      id: "coracobrachialis_m",
      name: "Músculo Coracobraquial (atravesado por el N. Musculocutáneo en axila · Netter Lám. 419)",
      shortLabel: "Coracobraquial",
      color3D: [0.76, 0.33, 0.33],
      opacity3D: 0.34,
      restPositions: new Float32Array(coracobrachMesh.positions),
      mesh: coracobrachMesh,
    },
    {
      ...muscleBase,
      id: "pectoralis_m",
      name: "Pectoral Mayor y Menor (pliegue axilar anterior y techo infraclavicular · Netter Lám. 409, 412)",
      shortLabel: "Pectoral May./Men.",
      color3D: [0.81, 0.37, 0.35],
      opacity3D: 0.28,
      restPositions: new Float32Array(pectoralisMesh.positions),
      mesh: pectoralisMesh,
    },
    {
      ...muscleBase,
      id: "scm_m",
      name: "Esternocleidomastoideo (ECM · cabezas esternal y clavicular · techo triangular sobre VJI · Netter Lám. 29, 34)",
      shortLabel: "M. ECM",
      color3D: [0.82, 0.38, 0.36],
      opacity3D: 0.34,
      restPositions: new Float32Array(scmMesh.positions),
      mesh: scmMesh,
    },
    {
      ...muscleBase,
      id: "scalene_ant_m",
      name: "Músculo Escaleno Anterior (pared medial del surco interescalénico · N. Frénico anterior · Netter Lám. 31)",
      shortLabel: "Escaleno Ant.",
      color3D: [0.74, 0.33, 0.34],
      opacity3D: 0.38,
      restPositions: new Float32Array(scaleneAntMesh.positions),
      mesh: scaleneAntMesh,
    },
    {
      ...muscleBase,
      id: "scalene_mid_m",
      name: "Músculo Escaleno Medio (pared lateral del surco interescalénico · Netter Lám. 31, 32)",
      shortLabel: "Escaleno Medio",
      color3D: [0.71, 0.32, 0.34],
      opacity3D: 0.36,
      restPositions: new Float32Array(scaleneMidMesh.positions),
      mesh: scaleneMidMesh,
    },
    {
      ...muscleBase,
      id: "scalene_post_m",
      name: "Músculo Escaleno Posterior (plano profundo posterolateral hacia 2.ª costilla · Netter Lám. 31)",
      shortLabel: "Escaleno Post.",
      color3D: [0.68, 0.30, 0.33],
      opacity3D: 0.32,
      restPositions: new Float32Array(scalenePostMesh.positions),
      mesh: scalenePostMesh,
    },
    {
      ...muscleBase,
      id: "omohyoid_m",
      name: "Músculo Omohioideo (vientre inferior y tendón intermedio cruzando la VJI y fosa supraclavicular · Netter Lám. 29)",
      shortLabel: "Omohioideo",
      color3D: [0.80, 0.39, 0.36],
      opacity3D: 0.42,
      restPositions: new Float32Array(omohyoidMesh.positions),
      mesh: omohyoidMesh,
    },
    {
      ...muscleBase,
      id: "infrahyoid_m",
      name: "Músculos Infrahioideos (Esternohioideo y Esternotiroideo · techo fino anterior al Tiroides · Netter Lám. 29, 34)",
      shortLabel: "Infrahioideos",
      color3D: [0.78, 0.37, 0.36],
      opacity3D: 0.36,
      restPositions: new Float32Array(infrahyoidMesh.positions),
      mesh: infrahyoidMesh,
    },
    {
      ...muscleBase,
      id: "rotator_cuff_m",
      name: "Manguito Rotador y Pared Axilar Posterior (Supraespinoso, Infraespinoso, Subescapular, Redondos y Dorsal Ancho · Lám. 410)",
      shortLabel: "Manguito Rotador",
      color3D: [0.74, 0.31, 0.32],
      opacity3D: 0.28,
      restPositions: new Float32Array(rotatorCuffMesh.positions),
      mesh: rotatorCuffMesh,
    },
    {
      ...muscleBase,
      id: "supinator_m",
      name: "Músculo Supinador (envuelve el radio proximal alrededor del ramo interóseo posterior · Netter Lám. 432)",
      shortLabel: "Supinador",
      color3D: [0.73, 0.34, 0.34],
      opacity3D: 0.32,
      restPositions: new Float32Array(supinatorMesh.positions),
      mesh: supinatorMesh,
    },
    {
      ...muscleBase,
      id: "hand_muscles_m",
      name: "Eminencias Tenar e Hipotenar (musculatura intrínseca de la mano derecha · Netter Lám. 446)",
      shortLabel: "Tenar / Hipotenar",
      color3D: [0.77, 0.35, 0.34],
      opacity3D: 0.36,
      restPositions: new Float32Array(handMusclesMesh.positions),
      mesh: handMusclesMesh,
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
  // Cephalic Vein: lateral subcutaneous forearm/arm -> DELTOPECTORAL GROOVE -> arches into Axillary Vein!
  const cephalicPts = [
    ...sampleSubqSpline([
      [-2.04, -13.0, 0.36],
      [-2.14, -8.5,  0.41],
      [-2.24, -2.0,  0.46],
      [-2.48,  4.0,  0.48],
      [-2.56,  7.2,  0.50],
      [-2.74, 11.5,  0.53],
      [-2.68, 15.5,  0.55],
      [-2.32, 18.8,  0.56],
      [-1.78, 23.0,  0.60], // Deltopectoral groove
      [-0.65, 27.2,  0.68], // Arching medially below clavicle
    ], 7),
    ...sampleSpline([
      [-0.65, 27.2, rightArmVolarSurfaceZ(27.2, -0.65) - 0.68],
      [1.85,  29.2, 4.15],
      [4.95,  29.8, 3.45], // Piercing clavipectoral fascia into Axillary Vein!
    ], 5).slice(1),
  ];
  const cephalicMesh = buildTubeWithCenters(
    cephalicPts,
    (u) => 0.165 + 0.065 * u,
    (u) => 0.125 + 0.052 * u,
    18,
    true
  );

  // Basilic Vein: medial forearm -> pierces brachial fascia at mid-arm (PICC) -> merges into Axillary Vein!
  const basilicPts = [
    ...sampleSubqSpline([
      [1.92, -12.8, 0.37],
      [1.98,  -8.0, 0.42],
      [2.04,  -2.0, 0.47],
      [2.14,   4.5, 0.50],
      [2.12,   7.6, 0.54],
      [1.86,  11.5, 0.96], // PICC zone
      [1.82,  15.0, 1.18],
      [1.84,  18.4, 1.28],
    ], 7),
    ...sampleSpline([
      [1.84, 18.4, rightArmVolarSurfaceZ(18.4, 1.84) - 1.28],
      [2.18, 21.5, 4.05],
      [2.68, 24.2, 3.76], // Seamless confluence into Axillary Vein!
    ], 5).slice(1),
  ];
  const basilicMesh = buildTubeWithCenters(
    basilicPts,
    (u) => 0.175 + 0.095 * u,
    (u) => 0.135 + 0.075 * u,
    18,
    true
  );

  // Classic Netter Oblique Median Cubital Vein bridging Cephalic (-X) -> Basilic (+X) over Bicipital Aponeurosis
  const medCubitalPts = sampleSubqSpline([
    [-2.48, 4.0, 0.48],
    [-1.32, 4.8, 0.46],
    [ 0.02, 5.6, 0.45], // Center of cubital fossa (~3.0 mm anterior wall, cleanly above bicipital aponeurosis at 8.6 mm!)
    [ 1.18, 6.4, 0.48],
    [ 2.12, 7.3, 0.52],
  ], 7);
  const medianCubitalMesh = buildTubeWithCenters(medCubitalPts, 0.21, 0.155, 18, true);

  // Separate Median Antebrachial Vein ascending volar forearm midline into Median Cubital Vein (Netter Lám. 404)
  const medAntebrachialPts = sampleSubqSpline([
    [-0.18, -12.0, 0.36],
    [-0.25,  -7.0, 0.40],
    [-0.32,  -2.0, 0.43],
    [-0.45,   2.5, 0.45],
    [-0.65,   5.1, 0.46],
  ], 6);
  const medianAntebrachialMesh = buildTubeWithCenters(medAntebrachialPts, 0.145, 0.115, 16, true);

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

  // --- 5. PROXIMAL CONTINUATION: AXILLARY / SUBCLAVIAN / RIGHT NECK VASCULATURE & BRACHIAL PLEXUS ---
  // (Netter Lám. 29, 31, 32, 34, 412, 416)

  // Right Subclavian -> Axillary Artery (high arch across Supraclavicular Fossa at y = 33.8..34.8 directly over 1st Rib!)
  const axSubclavianAPts = sampleSpline([
    [8.68, 31.4, 2.78], // Brachiocephalic bifurcation
    [7.75, 33.4, 3.04], // Medial subclavian arch ascending into supraclavicular fossa
    [6.85, 34.8, 3.18], // Supraclavicular arch apex (guarantees crisp cross-section at y = 33.8!)
    [6.15, 33.9, 3.12], // Lateral supraclavicular over 1st Rib (beside Brachial Plexus "cluster of grapes"!)
    [5.25, 32.0, 3.04], // Passing posteriorly beneath Clavicle
    [4.35, 29.4, 3.05], // Infraclavicular 2nd part (under Pec Minor!)
    [2.85, 26.6, 3.20], // Proximal axilla
    [1.85, 24.5, 3.25], // Mid-axilla (depth ~2.5 cm, wrapped by cords!)
    [1.82, 21.2, 3.34],
    [1.82, 18.4, 3.38], // Continuous handoff to Brachial Artery!
  ], 7);
  const profundaAPts = sampleSpline([
    [1.82, 21.8, 3.32],
    [1.25, 20.0, 2.45],
    [-0.45, 18.2, 0.85],
    [-1.45, 14.5, 0.65],
  ], 5);
  const axSubclavianAMesh = mergeMeshesWithCenters([
    buildTubeWithCenters(axSubclavianAPts, (u) => 0.46 - 0.21 * u, (u) => 0.44 - 0.19 * u, 20, true),
    buildTubeWithCenters(profundaAPts, 0.15, 0.14, 12, true),
  ]);

  // Right Common Carotid Artery -> Carotid Bifurcation (Internal & External Carotid at upper neck · Netter Lám. 34, 71)
  const ccaPts = sampleSpline([
    [8.68, 31.4, 2.78], // Brachiocephalic origin
    [8.68, 34.8, 3.02],
    [8.68, 38.5, 3.16], // Mid-neck carotid ultrasound plane (depth ~2.5 cm!)
    [8.66, 41.6, 3.24], // Carotid bulb / bifurcation (~C4 level)
  ], 6);
  const icaPts = sampleSpline([
    [8.66, 41.6, 3.24],
    [8.25, 43.2, 2.95], // Internal Carotid (posterolateral)
    [8.12, 44.5, 2.82],
  ], 4);
  const ecaPts = sampleSpline([
    [8.66, 41.6, 3.24],
    [9.12, 43.2, 3.55], // External Carotid (anteromedial)
    [9.25, 44.5, 3.68],
  ], 4);
  const ccaMesh = mergeMeshesWithCenters([
    buildTubeWithCenters(ccaPts, 0.36, 0.36, 20, true),
    buildTubeWithCenters(icaPts, 0.29, 0.29, 16, true),
    buildTubeWithCenters(ecaPts, 0.25, 0.25, 16, true),
  ]);

  // Right Vertebral Artery (ascending through C6–C4 transverse foramina) & Thyrocervical Trunk · Netter Lám. 32
  const vertebralPts = sampleSpline([
    [7.85, 33.4, 2.85], // Subclavian origin
    [8.22, 35.8, 1.65],
    [8.35, 38.2, 1.38], // Entering C6 transverse foramen!
    [8.38, 41.0, 1.32],
    [8.38, 44.0, 1.28],
  ], 5);
  const thyrocervicalPts = sampleSpline([
    [7.45, 33.6, 3.05],
    [7.75, 35.2, 3.55],
    [9.15, 36.8, 3.45], // Inferior thyroid branch
  ], 4);
  const vertebralMesh = mergeMeshesWithCenters([
    buildTubeWithCenters(vertebralPts, 0.16, 0.16, 14, true),
    buildTubeWithCenters(thyrocervicalPts, 0.13, 0.13, 12, true),
  ]);

  // Superficial & Deep Palmar Arterial Arches connecting Radial (-X) & Ulnar (+X) arteries in Right Hand · Lám. 445
  const palmarArchesMesh = mergeMeshesWithCenters([
    buildTubeWithCenters(
      sampleSpline([
        [1.24, -13.0, 4.18], // Ulnar artery
        [1.15, -15.6, 4.15],
        [0.05, -17.2, 4.18], // Superficial palmar arch
        [-1.18, -15.6, 4.18],
        [-1.48, -13.0, 4.26], // Radial superficial branch
      ], 5),
      0.125,
      0.12,
      12,
      true
    ),
    buildTubeWithCenters(
      sampleSpline([
        [-1.48, -13.0, 4.26],
        [-1.25, -15.2, 3.52],
        [-0.05, -15.9, 3.45], // Deep palmar arch
        [1.08, -15.1, 3.55],
        [1.24, -13.0, 4.18],
      ], 5),
      0.11,
      0.105,
      12,
      true
    ),
  ]);

  // Right Subclavian -> Axillary Vein (anterior-medial to artery, compressible · receives Basilic, Cephalic & Brachial!)
  const axSubclavianVPts = sampleSpline([
    [7.68, 31.6, 3.72], // Pirogoff venous angle (meets IJV!)
    [6.75, 32.8, 3.78], // Subclavian vein anterior to Anterior Scalene!
    [5.20, 29.8, 3.62], // Infraclavicular (receives Cephalic arch!)
    [3.55, 26.8, 3.72],
    [2.72, 24.5, 3.76], // Axilla medial & slightly anterior to Axillary A. (depth ~2.0 cm, collapsible!)
    [2.45, 21.5, 3.72],
    [2.18, 18.4, 3.45], // Meets brachial venae comitantes!
  ], 7);
  const axSubclavianVMesh = buildTubeWithCenters(
    axSubclavianVPts,
    (u) => 0.56 - 0.22 * u,
    (u) => 0.42 - 0.16 * u,
    20,
    true
  );

  // Right Internal Jugular Vein (IJV — iconic large oval compressible vein under SCM, cleanly anterolateral to CCA!)
  const ijvPts = sampleSpline([
    [7.68, 31.6, 3.72], // Venous angle
    [7.48, 35.0, 3.92],
    [7.28, 38.5, 4.06], // Mid-neck jugular window (depth ~1.6 cm, cleanly anterolateral to CCA at [8.68, 3.16]!)
    [7.18, 41.8, 4.02],
    [7.12, 44.4, 3.95],
  ], 6);
  const ijvMesh = buildTubeWithCenters(
    ijvPts,
    (u) => 0.62 - 0.08 * u, // 12.4 -> 10.8 mm width
    (u) => 0.42 - 0.06 * u, // 8.4 -> 7.2 mm AP oval
    20,
    true
  );

  // Right External Jugular Vein (superficial over SCM draining to Subclavian Vein · Netter Lám. 29)
  const ejvPts = sampleSubqSpline([
    [6.85, 43.2, 0.42],
    [6.35, 39.2, 0.44],
    [6.15, 35.5, 0.48],
    [6.65, 32.8, 0.72],
  ], 6);
  const ejvMesh = buildTubeWithCenters(ejvPts, 0.20, 0.15, 14, true);

  // --- BRACHIAL PLEXUS (C5–T1 Roots in Interscalene "Traffic Light" -> Supraclavicular "Cluster of Grapes"
  //     -> Infraclavicular/Axillary Cords -> Continuous handoff into Median, Ulnar, Radial & Musculocutaneous!) ---
  // Root C5 -> Superior Trunk -> Lateral Cord -> Median + Musculocutaneous
  const bpC5LatPts = sampleSpline([
    [7.55, 40.4, 2.35], // C5 foramen
    [5.75, 38.0, 3.35], // Interscalene groove TOP "semáforo" (depth ~1.6 cm!)
    [5.48, 35.6, 3.55], // Superior Trunk
    [5.40, 34.4, 3.62], // Supraclavicular "racimo de uvas" superolateral to Subclavian A.!
    [4.45, 31.2, 3.55],
    [3.65, 29.2, 3.50], // Lateral Cord (lateral/anterior to Axillary A.)
    [1.42, 24.5, 3.65], // Axillary Median origin (~11 o'clock on Axillary A.)
    [1.35, 21.4, 3.74],
    [1.35, 18.4, 3.76], // Seamless weld to Median Nerve!
  ], 6);

  // Root C6 -> Superior/Middle Trunk -> Lateral/Posterior division
  const bpC6MidPts = sampleSpline([
    [7.65, 38.6, 2.02], // C6 foramen
    [5.75, 38.0, 2.88], // Interscalene groove MIDDLE "semáforo" (depth ~2.1 cm!)
    [5.55, 35.5, 3.25], // Middle Trunk
    [5.65, 34.4, 3.36], // Supraclavicular "racimo de uvas" center!
    [4.55, 31.0, 3.12],
    [3.85, 29.0, 2.65], // Posterior Cord (posterior to Axillary A.)
    [1.75, 24.5, 2.65], // Axilla 6 o'clock (Radial origin behind Axillary A.!)
    [0.35, 21.5, 1.55], // Entering spiral groove behind proximal humerus
    [-1.45, 18.4, 0.25], // Seamless weld to Radial Nerve!
  ], 6);

  // Root C7 -> Inferior/Medial Cord -> Ulnar Nerve
  const bpC7MedPts = sampleSpline([
    [7.70, 36.8, 1.72], // C7 foramen
    [5.75, 38.0, 2.42], // Interscalene groove BOTTOM "semáforo" (depth ~2.5 cm!)
    [5.85, 35.4, 2.98], // Inferior Trunk
    [5.88, 34.4, 3.14], // Supraclavicular "racimo de uvas" corner pocket (right next to Subclavian A. & 1st Rib!)
    [4.85, 30.8, 2.92],
    [4.75, 28.8, 3.25], // Medial Cord (medial to Axillary A.)
    [2.32, 24.5, 3.28], // Axilla 2 o'clock (Ulnar origin between Axillary A. & V.!)
    [2.34, 21.4, 3.12],
    [2.32, 18.4, 2.95], // Seamless weld to Ulnar Nerve!
  ], 6);

  // Root C8/T1 merging into Inferior Trunk in the classic supraclavicular "corner pocket"
  const bpC8T1Pts = sampleSpline([
    [7.75, 35.2, 1.55], // C8/T1
    [6.25, 34.8, 2.62],
    [5.88, 34.4, 3.14], // Joins Inferior Trunk at corner pocket
  ], 5);

  // Musculocutaneous Nerve (branching from Lateral Cord and piercing Coracobrachialis at y=24.5!)
  const musculocutPts = sampleSpline([
    [3.65, 29.2, 3.50], // Lateral cord
    [2.15, 26.8, 3.42],
    [0.85, 24.5, 3.35], // Piercing Coracobrachialis (classic axillary ultrasound target!)
    [0.45, 21.2, 3.25], // Between Biceps and Brachialis
    [-0.15, 17.8, 3.20],
  ], 5);

  // Axillary Nerve (branching from Posterior Cord through quadrangular space around surgical neck of Humerus!)
  const axillaryNPts = sampleSpline([
    [3.85, 29.0, 2.65], // Posterior cord
    [2.15, 27.8, 1.55],
    [0.25, 27.2, 0.15], // Quadrangular space behind surgical neck
    [-1.85, 27.0, 0.65], // Wrapping lateral deltoid
  ], 5);

  const brachialPlexusMesh = mergeMeshesWithCenters([
    buildTubeWithCenters(bpC5LatPts, 0.21, 0.17, 14, true),
    buildTubeWithCenters(bpC6MidPts, 0.21, 0.17, 14, true),
    buildTubeWithCenters(bpC7MedPts, 0.20, 0.17, 14, true),
    buildTubeWithCenters(bpC8T1Pts, 0.17, 0.15, 12, true),
    buildTubeWithCenters(musculocutPts, 0.16, 0.14, 12, true),
    buildTubeWithCenters(axillaryNPts, 0.16, 0.14, 12, true),
  ]);

  // Right Vagus Nerve (X) inside Carotid Sheath posteriorly between IJV & CCA · Netter Lám. 34
  const vagusPts = sampleSpline([
    [8.20, 32.0, 2.52],
    [8.15, 35.2, 2.65],
    [8.12, 38.5, 2.75], // Exact carotid sheath triangle behind IJV/CCA!
    [8.10, 41.8, 2.80],
    [8.08, 44.2, 2.82],
  ], 5);
  const vagusMesh = buildTubeWithCenters(vagusPts, 0.13, 0.12, 12, true);

  // Right Phrenic Nerve descending anterior surface of Anterior Scalene · Netter Lám. 31, 32
  const phrenicPts = sampleSpline([
    [7.25, 42.0, 2.88],
    [6.82, 39.8, 3.22],
    [6.48, 38.0, 3.45], // Right on anterior face of Anterior Scalene!
    [6.55, 35.6, 3.42],
    [7.15, 32.8, 3.15],
  ], 5);
  const phrenicMesh = buildTubeWithCenters(phrenicPts, 0.10, 0.09, 12, true);

  return [
    {
      id: "cephalic_v",
      name: "Vena Cefálica (superficial lateral / radial · Netter Lám. 403, 404)",
      shortLabel: "V. Cefálica",
      layer: "structures",
      group: "superficial_veins",
      color3D: [0.24, 0.54, 0.90],
      opacity3D: 1.0,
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
      color3D: [0.22, 0.50, 0.88],
      opacity3D: 1.0,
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
      color3D: [0.30, 0.62, 0.94],
      opacity3D: 1.0,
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
      color3D: [0.28, 0.58, 0.92],
      opacity3D: 1.0,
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
      color3D: [0.26, 0.48, 0.82],
      opacity3D: 1.0,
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
      color3D: [0.91, 0.28, 0.30],
      opacity3D: 1.0,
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
      color3D: [0.93, 0.31, 0.32],
      opacity3D: 1.0,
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
      color3D: [0.88, 0.27, 0.31],
      opacity3D: 1.0,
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
      color3D: [0.95, 0.80, 0.32],
      opacity3D: 1.0,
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
      color3D: [0.93, 0.77, 0.29],
      opacity3D: 1.0,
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
      color3D: [0.94, 0.79, 0.34],
      opacity3D: 1.0,
      echogenicity: 0.78,
      wallEchogenicity: 0.88,
      acousticImpedance: 0.76,
      acousticShadow: false,
      isNerve: true,
      compressible: false,
      restPositions: new Float32Array(radialNMesh.positions),
      mesh: radialNMesh,
    },
    {
      id: "ijv_v",
      name: "Vena Yugular Interna Derecha (VJI · anterolateral a A. Carótida bajo ECM · muy compresible · Netter Lám. 34)",
      shortLabel: "V. Yugular Int.",
      layer: "structures",
      group: "superficial_veins",
      color3D: [0.22, 0.54, 0.94],
      opacity3D: 1.0,
      echogenicity: 0.07,
      wallEchogenicity: 0.74,
      acousticImpedance: 0.70,
      acousticShadow: false,
      hollowLumen: true,
      compressibleVein: true,
      compressible: true,
      restPositions: new Float32Array(ijvMesh.positions),
      mesh: ijvMesh,
    },
    {
      id: "ejv_v",
      name: "Vena Yugular Externa Derecha (superficial sobre ECM hacia V. Subclavia · Netter Lám. 29)",
      shortLabel: "V. Yugular Ext.",
      layer: "structures",
      group: "superficial_veins",
      color3D: [0.28, 0.60, 0.94],
      opacity3D: 1.0,
      echogenicity: 0.08,
      wallEchogenicity: 0.72,
      acousticImpedance: 0.68,
      acousticShadow: false,
      hollowLumen: true,
      compressibleVein: true,
      compressible: true,
      restPositions: new Float32Array(ejvMesh.positions),
      mesh: ejvMesh,
    },
    {
      id: "axillary_subclavian_v",
      name: "Vena Axilar y Subclavia Derecha (recibe Basílica, Cefálica y Braquiales · anterior al Escaleno Ant. · Netter Lám. 412)",
      shortLabel: "V. Axilar/Subcl.",
      layer: "structures",
      group: "superficial_veins",
      color3D: [0.20, 0.48, 0.88],
      opacity3D: 1.0,
      echogenicity: 0.07,
      wallEchogenicity: 0.74,
      acousticImpedance: 0.70,
      acousticShadow: false,
      hollowLumen: true,
      compressibleVein: true,
      compressible: true,
      restPositions: new Float32Array(axSubclavianVMesh.positions),
      mesh: axSubclavianVMesh,
    },
    {
      id: "cca_a",
      name: "Arteria Carótida Común, Interna y Externa Derechas (bifurcación en C4 · pulsátil · Netter Lám. 34, 71)",
      shortLabel: "A. Carótida",
      layer: "structures",
      group: "arteries",
      color3D: [0.94, 0.26, 0.28],
      opacity3D: 1.0,
      echogenicity: 0.06,
      wallEchogenicity: 0.95,
      acousticImpedance: 0.90,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      pulsatileArtery: true,
      pulsatile: true,
      restPositions: new Float32Array(ccaMesh.positions),
      mesh: ccaMesh,
    },
    {
      id: "vertebral_a",
      name: "Arteria Vertebral y Tronco Tirocervical Derechos (asciende por forámenes transversos C6–C4 · Netter Lám. 32)",
      shortLabel: "A. Vertebral",
      layer: "structures",
      group: "arteries",
      color3D: [0.90, 0.30, 0.31],
      opacity3D: 1.0,
      echogenicity: 0.07,
      wallEchogenicity: 0.90,
      acousticImpedance: 0.86,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      pulsatileArtery: true,
      pulsatile: true,
      restPositions: new Float32Array(vertebralMesh.positions),
      mesh: vertebralMesh,
    },
    {
      id: "palmar_arches_a",
      name: "Arcos Palmares Superficial y Profundo (anastomosis Radial-Ulnar en la mano derecha · Netter Lám. 445)",
      shortLabel: "Arcos Palmares",
      layer: "structures",
      group: "arteries",
      color3D: [0.92, 0.32, 0.33],
      opacity3D: 1.0,
      echogenicity: 0.07,
      wallEchogenicity: 0.90,
      acousticImpedance: 0.86,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      pulsatileArtery: true,
      pulsatile: true,
      restPositions: new Float32Array(palmarArchesMesh.positions),
      mesh: palmarArchesMesh,
    },
    {
      id: "axillary_subclavian_a",
      name: "Arteria Subclavia y Axilar Derecha (sobre 1.ª costilla → infraclavicular → axila → A. Braquial · Netter Lám. 32, 412)",
      shortLabel: "A. Subcl./Axilar",
      layer: "structures",
      group: "arteries",
      color3D: [0.92, 0.28, 0.29],
      opacity3D: 1.0,
      echogenicity: 0.06,
      wallEchogenicity: 0.95,
      acousticImpedance: 0.90,
      acousticShadow: false,
      hollowLumen: true,
      compressible: false,
      pulsatileArtery: true,
      pulsatile: true,
      restPositions: new Float32Array(axSubclavianAMesh.positions),
      mesh: axSubclavianAMesh,
    },
    {
      id: "brachial_plexus_n",
      name: "Plexo Braquial Derecho (Raíces C5–T1 «semáforo» → Troncos «racimo de uvas» → Fascículos axilares · Netter Lám. 32, 416)",
      shortLabel: "Plexo Braquial",
      layer: "structures",
      group: "nerves",
      color3D: [0.97, 0.83, 0.28],
      opacity3D: 1.0,
      echogenicity: 0.84,
      wallEchogenicity: 0.92,
      acousticImpedance: 0.80,
      acousticShadow: false,
      isNerve: true,
      compressible: false,
      restPositions: new Float32Array(brachialPlexusMesh.positions),
      mesh: brachialPlexusMesh,
    },
    {
      id: "vagus_n",
      name: "Nervio Vago Derecho (X · en la vaina carotídea posterior entre VJI y A. Carótida · Netter Lám. 34)",
      shortLabel: "N. Vago (X)",
      layer: "structures",
      group: "nerves",
      color3D: [0.95, 0.80, 0.34],
      opacity3D: 1.0,
      echogenicity: 0.80,
      wallEchogenicity: 0.90,
      acousticImpedance: 0.78,
      acousticShadow: false,
      isNerve: true,
      compressible: false,
      restPositions: new Float32Array(vagusMesh.positions),
      mesh: vagusMesh,
    },
    {
      id: "phrenic_n",
      name: "Nervio Frénico Derecho (desciende sobre la cara anterior del Escaleno Anterior · Netter Lám. 31, 32)",
      shortLabel: "N. Frénico",
      layer: "structures",
      group: "nerves",
      color3D: [0.95, 0.82, 0.38],
      opacity3D: 1.0,
      echogenicity: 0.78,
      wallEchogenicity: 0.88,
      acousticImpedance: 0.76,
      acousticShadow: false,
      isNerve: true,
      compressible: false,
      restPositions: new Float32Array(phrenicMesh.positions),
      mesh: phrenicMesh,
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

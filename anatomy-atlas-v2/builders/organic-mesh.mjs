/**
 * Sculpted Organic 3D Display Mesh Builder for Anatomy Atlas V2.
 * Transforms the 234 parametric Provenance B centerlines into smooth, sculpted
 * medical-atlas 3D anatomy (fusiform muscles, C-ringed trachea, dome-capped organs
 * and bones, silky Catmull-Rom vascular & brachial plexus trees) WITHOUT altering
 * the contract `builders/mesh.mjs` or the 2D ultrasound slicing geometry.
 */

import { computeBounds, computeVertexNormals } from "../../lib/decode-atlas.mjs?v=20261219v2c";

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function unit3(a) {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l > 1e-8 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
}

/** Catmull-Rom 5D spline resampling of [x, y, z, rx, rz] control rows. */
function resampleCenterline5(rows, totalSegs) {
  if (!rows || rows.length < 2) return rows || [];
  const n = rows.length;
  const segsPerSpan = Math.max(2, Math.ceil(totalSegs / (n - 1)));
  const out = [];
  for (let i = 0; i < n - 1; i++) {
    const p0 = rows[Math.max(0, i - 1)];
    const p1 = rows[i];
    const p2 = rows[i + 1];
    const p3 = rows[Math.min(n - 1, i + 2)];
    for (let s = 0; s < segsPerSpan; s++) {
      const t = s / segsPerSpan;
      const t2 = t * t;
      const t3 = t2 * t;
      const r = [0, 0, 0, 0, 0];
      for (let d = 0; d < 5; d++) {
        r[d] =
          0.5 *
          (2 * p1[d] +
            (-p0[d] + p2[d]) * t +
            (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 +
            (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3);
      }
      r[3] = Math.max(0.03, r[3]);
      r[4] = Math.max(0.03, r[4]);
      out.push(r);
    }
  }
  out.push([...rows[n - 1]]);
  return out;
}

/** Classify each Provenance B structure for tailored anatomical sculpting. */
function classifyOrganShape(meta) {
  const id = (meta.id || "").toLowerCase();
  const grp = (meta.group || "").toLowerCase();
  if (id.includes("trachea")) return "trachea";
  if (
    id.includes("thyroid") ||
    id.includes("gallbladder") ||
    id.includes("kidney") ||
    id.includes("pleural") ||
    id.includes("pleura") ||
    id.includes("lung") ||
    grp === "parenchyma" ||
    grp === "segment" ||
    grp === "organ"
  ) {
    return "organ";
  }
  if (meta.materialId === 3 && !meta.isTendon && grp !== "fascia" && grp !== "envelope") {
    return "muscle";
  }
  if (meta.materialId === 1) return "bone";
  if (meta.materialId === 2) return "cartilage";
  if (meta.materialId === 10 || meta.isNerve) return "nerve";
  if (meta.materialId === 4 || meta.hollowLumen) return "vessel";
  return "generic";
}

/** Refined Netter / Atlas HD medical pigment calibration (preserves clinical color coding). */
export function refineAtlasColor3D(meta) {
  const id = (meta.id || "").toLowerCase();
  const grp = (meta.group || "").toLowerCase();
  if (id.includes("trachea")) return [0.74, 0.85, 0.89];
  if (id.includes("thyroid")) return [0.80, 0.44, 0.44];
  if (id.includes("gallbladder") || id.includes("bile") || id.includes("duct") || id.includes("cystic")) {
    return [0.22, 0.66, 0.40];
  }
  if (id.includes("kidney")) return [0.64, 0.34, 0.31];
  if (id.includes("pleural") || id.includes("lung")) return [0.82, 0.60, 0.65];
  if (id.includes("portal") || id.startsWith("pv_") || id.startsWith("rpv") || id.startsWith("lpv") || id === "mpv" || id === "smv" || id === "splenic") {
    return [0.48, 0.33, 0.80];
  }
  if (meta.pulsatileArtery || grp.includes("arter")) return [0.86, 0.23, 0.22];
  if (meta.compressibleVein || grp.includes("vein") || id.includes("ivc") || id.includes("svc") || id.includes("hv")) {
    return [0.23, 0.48, 0.84];
  }
  if (meta.materialId === 10 || meta.isNerve) return [0.94, 0.80, 0.30];
  if (meta.materialId === 1) return [0.92, 0.87, 0.76];
  if (meta.materialId === 2) return [0.58, 0.80, 0.86];
  if (meta.materialId === 3) {
    if (meta.isTendon) return [0.90, 0.88, 0.82];
    return [0.76, 0.34, 0.33];
  }
  if (meta.materialId === 7) return [0.66, 0.33, 0.29];
  return meta.color3D || [0.78, 0.72, 0.68];
}

/**
 * Build a high-craft organic sculpted 3D mesh for a Provenance B structure.
 * Keeps every point strictly bounded along the verified `centerlineCm`.
 */
export function buildOrganicDisplayMesh(meta, radialSegs = 20) {
  const rawRows = meta.centerlineCm;
  if (!rawRows || rawRows.length < 2) return null;

  const shape = classifyOrganShape(meta);
  const segCount =
    shape === "trachea" ? 28
    : shape === "muscle" ? 16
    : shape === "organ" ? 16
    : shape === "bone" ? 14
    : Math.min(20, Math.max(8, (rawRows.length - 1) * 4));

  const sides =
    shape === "vessel" || shape === "nerve" ? Math.max(12, Math.min(18, radialSegs))
    : Math.max(16, Math.min(24, radialSegs));

  const pts = resampleCenterline5(rawRows, segCount);
  const nPts = pts.length;

  // Compute cumulative arc length along spline
  const arcLen = new Float32Array(nPts);
  for (let i = 1; i < nPts; i++) {
    arcLen[i] =
      arcLen[i - 1] +
      Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
  }
  const totalLen = Math.max(0.05, arcLen[nPts - 1]);

  // Add silky hemispherical dome caps (2 rings at each pole) for non-hollow or soft-ended shapes
  const addDomeEnds = shape === "muscle" || shape === "organ" || shape === "bone" || shape === "cartilage" || shape === "trachea";
  const ringEntries = [];

  const pushFrame = (idx, pos, tNorm, sArc, rx, rz, ringRole = "body") => {
    ringEntries.push({ idx, pos, tNorm, sArc, rx, rz, ringRole });
  };

  // Compute parallel-transport frames for all centerline samples
  const tangents = [];
  const uVecs = [];
  const vVecs = [];
  let prevU = null;
  for (let i = 0; i < nPts; i++) {
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(nPts - 1, i + 1)];
    const t = unit3(sub3(pNext, pPrev));
    let u;
    if (!prevU) {
      u = unit3(cross3(Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], t));
    } else {
      const proj = [
        prevU[0] - dot3(prevU, t) * t[0],
        prevU[1] - dot3(prevU, t) * t[1],
        prevU[2] - dot3(prevU, t) * t[2],
      ];
      u = Math.hypot(proj[0], proj[1], proj[2]) > 1e-5
        ? unit3(proj)
        : unit3(cross3(Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], t));
    }
    const v = cross3(t, u);
    prevU = u;
    tangents.push(t);
    uVecs.push(u);
    vVecs.push(v);
  }

  // Sculpt cross-section radius modifier at normalized parameter t in [0..1]
  const lengthScale = (t, sArc) => {
    if (shape === "muscle") {
      // Fusiform skeletal muscle belly with graceful tendinous tapering at origin/insertion
      const belly = Math.pow(Math.sin(Math.PI * clamp(t, 0.02, 0.98)), 0.56);
      return 0.34 + 0.68 * belly;
    }
    if (shape === "organ") {
      // Silky organic elliptical viscera profile
      const env = Math.pow(Math.sin(Math.PI * clamp(t, 0.03, 0.97)), 0.42);
      return 0.42 + 0.60 * env;
    }
    if (shape === "bone") {
      // Subtle epiphyseal widening near ends, slimmer cortical diaphysis
      const epi =
        0.13 * Math.exp(-Math.pow(t / 0.14, 2)) +
        0.13 * Math.exp(-Math.pow((1 - t) / 0.14, 2));
      return 0.94 + epi;
    }
    if (shape === "trachea") {
      // Sculpted C-shaped cartilaginous tracheal rings every ~0.46 cm
      const ringWave = Math.max(0, Math.sin(sArc * 13.6));
      return 0.95 + 0.095 * Math.pow(ringWave, 2.0);
    }
    return 1.0;
  };

  // Start dome cap rings (pulls slightly inward for smooth rounded pole)
  if (addDomeEnds) {
    const p0 = pts[0];
    const t0 = tangents[0];
    const rMean0 = 0.5 * (p0[3] + p0[4]) * lengthScale(0, 0);
    const capDepth0 = Math.min(rMean0 * 0.48, totalLen * 0.14);
    for (const [dFrac, rFrac] of [[1.0, 0.06], [0.58, 0.58]]) {
      pushFrame(
        0,
        [p0[0] - t0[0] * capDepth0 * dFrac, p0[1] - t0[1] * capDepth0 * dFrac, p0[2] - t0[2] * capDepth0 * dFrac],
        0,
        0,
        p0[3] * lengthScale(0, 0) * rFrac,
        p0[4] * lengthScale(0, 0) * rFrac,
        "cap"
      );
    }
  }

  for (let i = 0; i < nPts; i++) {
    const t = arcLen[i] / totalLen;
    const sc = lengthScale(t, arcLen[i]);
    pushFrame(i, [pts[i][0], pts[i][1], pts[i][2]], t, arcLen[i], pts[i][3] * sc, pts[i][4] * sc, "body");
  }

  if (addDomeEnds) {
    const last = nPts - 1;
    const pN = pts[last];
    const tN = tangents[last];
    const rMeanN = 0.5 * (pN[3] + pN[4]) * lengthScale(1, totalLen);
    const capDepthN = Math.min(rMeanN * 0.48, totalLen * 0.14);
    for (const [dFrac, rFrac] of [[0.58, 0.58], [1.0, 0.06]]) {
      pushFrame(
        last,
        [pN[0] + tN[0] * capDepthN * dFrac, pN[1] + tN[1] * capDepthN * dFrac, pN[2] + tN[2] * capDepthN * dFrac],
        1,
        totalLen,
        pN[3] * lengthScale(1, totalLen) * rFrac,
        pN[4] * lengthScale(1, totalLen) * rFrac,
        "cap"
      );
    }
  }

  const pos = [];
  const idx = [];
  const nRings = ringEntries.length;

  for (let r = 0; r < nRings; r++) {
    const re = ringEntries[r];
    const u = uVecs[re.idx];
    const v = vVecs[re.idx];
    const [cx, cy, cz] = re.pos;
    for (let j = 0; j < sides; j++) {
      const ang = (j / sides) * Math.PI * 2;
      const co = Math.cos(ang);
      const si = Math.sin(ang);
      // Subtle organic radial sculpting (fascicle fluting on muscles, membranous flat posterior wall on trachea)
      let radMod = 1.0;
      if (re.ringRole === "body") {
        if (shape === "muscle") {
          radMod = 1.0 + 0.032 * Math.cos(ang * 6.0 + re.tNorm * 2.5);
        } else if (shape === "trachea") {
          // Posterior tracheal wall slightly flattened (trachealis muscle)
          const postFlat = si < -0.25 ? 0.14 * (-si - 0.25) : 0.0;
          radMod = 1.0 - postFlat;
        }
      }
      const rx = re.rx * radMod;
      const rz = re.rz * radMod;
      pos.push(
        cx + u[0] * rx * co + v[0] * rz * si,
        cy + u[1] * rx * co + v[1] * rz * si,
        cz + u[2] * rx * co + v[2] * rz * si
      );
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const r0 = r * sides;
    const r1 = (r + 1) * sides;
    for (let j = 0; j < sides; j++) {
      const jn = (j + 1) % sides;
      idx.push(r0 + j, r0 + jn, r1 + j, r0 + jn, r1 + jn, r1 + j);
    }
  }

  // Close pole tips cleanly
  const startPoleIdx = pos.length / 3;
  pos.push(ringEntries[0].pos[0], ringEntries[0].pos[1], ringEntries[0].pos[2]);
  for (let j = 0; j < sides; j++) {
    const jn = (j + 1) % sides;
    idx.push(startPoleIdx, jn, j);
  }
  const endPoleIdx = pos.length / 3;
  const lastRingOff = (nRings - 1) * sides;
  pos.push(
    ringEntries[nRings - 1].pos[0],
    ringEntries[nRings - 1].pos[1],
    ringEntries[nRings - 1].pos[2]
  );
  for (let j = 0; j < sides; j++) {
    const jn = (j + 1) % sides;
    idx.push(endPoleIdx, lastRingOff + j, lastRingOff + jn);
  }

  const positions = new Float32Array(pos);
  const indices = new Uint32Array(idx);
  return {
    positions,
    normals: computeVertexNormals(positions, indices),
    indices,
    bounds: computeBounds(positions),
  };
}

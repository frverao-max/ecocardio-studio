/**
 * Thorax Surface Recognition & Anatomical Wall Physics Engine (`superficie-torax/`).
 *
 * Fits a continuous, queryable anterior/lateral thoracic skin & soft-tissue surface
 * directly to the real AngioTAC skeletal meshes (`sternum`, `costal_cartilage`, `ribs`),
 * classifies underlying anatomical wall layers (rigid bone vs costal cartilage vs
 * compressible intercostal / subcostal spaces), couples seamlessly with closed-chain
 * ribcage respiration, and solves physically grounded transducer-to-thorax contact.
 *
 * Units: cm. Coordinate frame: +X patient left, +Y superior (head), +Z anterior (chest).
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261220c";
import { rotateAroundAxis } from "../lib/probe-geometry.mjs?v=20261220c";

const DEG2RAD = Math.PI / 180;

// Anatomical cylindrical axis calibrated to the real AngioTAC ribcage
const AXIS_CX = -1.10;
const AXIS_CZ = -1.50;
const THETA_MIN = -1.50; // ~ -86 deg (right mid-axillary)
const THETA_MAX = 1.50;  // ~ +86 deg (left mid-axillary)
const Y_MIN = -13.6;     // subxiphoid / epigastric margin
const Y_MAX = 13.0;      // manubrium / clavicular taper

const N_THETA = 96;
const N_Y = 72;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function add3(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale3(a, s) {
  return [a[0] * s, a[1] * s, a[2] * s];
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

function norm3(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

/**
 * Parallel-transport vector `v` by the minimal rotation mapping unit vector `fromN` -> `toN`.
 */
function transportVector(v, fromN, toN) {
  const d = clamp(dot3(fromN, toN), -1, 1);
  if (d > 0.999999) return [v[0], v[1], v[2]];
  const axis = cross3(fromN, toN);
  const axisLen = Math.hypot(axis[0], axis[1], axis[2]);
  if (axisLen < 1e-6) return [v[0], v[1], v[2]];
  const k = [axis[0] / axisLen, axis[1] / axisLen, axis[2] / axisLen];
  const angle = Math.acos(d);
  return rotateAroundAxis(v, k, angle);
}

/**
 * Closed-chain anterior thoracic respiratory displacement matching `applyThoraxRespiration`
 * in `src/cardiopulmonary-kinematics.js` so skin & surface queries move in 1:1 lockstep with ribs/sternum.
 */
export function computeThoraxRespDelta(px, py, pz, insp01) {
  if (!insp01 || insp01 < 0.002) return [0, 0, 0];
  const zPivot = -8.5;
  const antW = clamp((pz - zPivot) / 16.5, 0, 1);
  const lowerW = clamp((4.0 - py) / 14.0, 0, 1);
  const latSign = Math.sign(px);
  const latMag = Math.min(1, Math.abs(px) / 12.0);
  const ribW = clamp((Math.abs(px) - 1.5) / 8.5, 0, 1);

  const dx = latSign * latMag * ribW * (0.45 + 0.55 * lowerW) * 0.85 * insp01 * antW;
  const dy = 0.55 * insp01 * (1 - ribW + ribW * antW);
  const dz = 0.72 * insp01 * (0.65 + 0.35 * lowerW) * (1 - ribW + ribW * antW);
  return [dx, dy, dz];
}

/**
 * Realistic soft-tissue thickness (dermis + subcutis + pectoralis / intercostal overlay) in cm
 * as a function of anatomical `(theta, y)`.
 */
function computeSoftTissueThicknessCm(theta, y) {
  const absT = Math.abs(theta);
  // Presternal midline has thinner subcutis (~0.64 cm); pectoral & anterolateral chest ~0.88 cm
  const sternalThin = Math.exp(-Math.pow(absT / 0.16, 2)) * (y > -5.5 && y < 10.0 ? 0.22 : 0.08);
  // Subtle pectoral fullness around y = 0..6, |theta| = 0.25..0.75
  const pecFullness =
    Math.exp(-Math.pow((y - 2.6) / 4.2, 2)) *
    Math.exp(-Math.pow((absT - 0.48) / 0.35, 2)) *
    0.16;
  // Slightly leaner subcostal epigastrium
  const subcostalThin = y < -6.5 ? clamp((-6.5 - y) / 6.0, 0, 1) * 0.12 : 0;
  return clamp(0.84 - sternalThin + pecFullness - subcostalThin, 0.58, 1.05);
}

/**
 * Parametric fallback outer skeletal radius calibrated directly to the real AngioTAC
 * radial profile (used briefly before the gzipped AngioTAC atlas finishes decoding).
 */
function fallbackSkeletalRadius(theta, y) {
  const absT = Math.abs(theta);
  // Base elliptical ribcage cross-section: narrower anteriorly (~9.5 cm), wider laterally (~14.0 cm)
  const rx = 14.15;
  const rz = 9.55;
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  let r = (rx * rz) / Math.hypot(rz * s, rx * c);

  // Upper thoracic taper toward manubrium / clavicles (y > 2 -> drops smoothly to ~5.4 cm anteriorly at y=11)
  if (y > 1.5) {
    const u = clamp((y - 1.5) / 11.5, 0, 1);
    const antWeight = Math.pow(Math.max(0, c), 1.2);
    r *= 1.0 - u * u * (0.28 + 0.16 * antWeight);
  }
  // Subcostal / epigastric soft-wall contour below xiphoid (y < -5.5, midline)
  if (y < -5.5) {
    const d = clamp((-5.5 - y) / 8.0, 0, 1);
    const mid = Math.exp(-Math.pow(absT / 0.38, 2));
    r -= d * mid * 1.15;
  }
  return Math.max(4.6, r);
}

export class ThoraxSurfaceField {
  constructor() {
    this.cx = AXIS_CX;
    this.cz = AXIS_CZ;
    this.thetaMin = THETA_MIN;
    this.thetaMax = THETA_MAX;
    this.yMin = Y_MIN;
    this.yMax = Y_MAX;
    this.nTheta = N_THETA;
    this.nY = N_Y;
    this.isAtlasFitted = false;

    const total = N_THETA * N_Y;
    this.skeletalR = new Float32Array(total);
    this.envelopeR = new Float32Array(total);
    this.skinOuterR = new Float32Array(total);
    this.boneClearance = new Float32Array(total);
    this.ribCov = new Float32Array(total);
    this.sternumCov = new Float32Array(total);
    this.cartilageCov = new Float32Array(total);

    this._initParametricFallback();
  }

  _idx(it, iy) {
    return iy * this.nTheta + it;
  }

  _thetaOf(it) {
    return this.thetaMin + (it / (this.nTheta - 1)) * (this.thetaMax - this.thetaMin);
  }

  _yOf(iy) {
    return this.yMin + (iy / (this.nY - 1)) * (this.yMax - this.yMin);
  }

  _thetaToGrid(theta) {
    return clamp(
      ((theta - this.thetaMin) / (this.thetaMax - this.thetaMin)) * (this.nTheta - 1),
      0,
      this.nTheta - 1
    );
  }

  _yToGrid(y) {
    return clamp(((y - this.yMin) / (this.yMax - this.yMin)) * (this.nY - 1), 0, this.nY - 1);
  }

  _sampleGrid(arr, theta, y) {
    const ft = this._thetaToGrid(theta);
    const fy = this._yToGrid(y);
    const it0 = Math.min(this.nTheta - 2, Math.floor(ft));
    const iy0 = Math.min(this.nY - 2, Math.floor(fy));
    const ut = ft - it0;
    const uy = fy - iy0;
    const i00 = this._idx(it0, iy0);
    const i10 = i00 + 1;
    const i01 = i00 + this.nTheta;
    const i11 = i01 + 1;
    const v0 = arr[i00] + (arr[i10] - arr[i00]) * ut;
    const v1 = arr[i01] + (arr[i11] - arr[i01]) * ut;
    return v0 + (v1 - v0) * uy;
  }

  _initParametricFallback() {
    for (let iy = 0; iy < this.nY; iy++) {
      const y = this._yOf(iy);
      for (let it = 0; it < this.nTheta; it++) {
        const theta = this._thetaOf(it);
        const idx = this._idx(it, iy);
        const rSkel = fallbackSkeletalRadius(theta, y);
        const off = computeSoftTissueThicknessCm(theta, y);
        this.skeletalR[idx] = rSkel;
        this.envelopeR[idx] = rSkel;
        this.skinOuterR[idx] = rSkel + off;
        this.boneClearance[idx] = off;
        // Approximate fallback coverage so queries still behave sensibly pre-atlas
        const isSternum = Math.abs(theta) < 0.22 && y > -4.8 && y < 10.2;
        const isSubcostal = y < -6.2 && Math.abs(theta) < 0.36;
        this.sternumCov[idx] = isSternum ? 1.0 : 0.0;
        this.ribCov[idx] = !isSternum && !isSubcostal && Math.sin(y * 2.55) > 0.42 ? 0.85 : 0.0;
        this.cartilageCov[idx] = 0.0;
      }
    }
    this.isAtlasFitted = false;
  }

  /**
   * Fit the thorax surface field & anatomical bone/cartilage/intercostal maps directly
   * to the real AngioTAC meshes (`sternum`, `costal_cartilage`, `ribs`).
   */
  fitFromAngioTacMeshes({ sternum, costal_cartilage: cartilage, ribs }) {
    const total = this.nTheta * this.nY;
    const sternumR = new Float32Array(total);
    const cartilageR = new Float32Array(total);
    const ribsR = new Float32Array(total);
    const sternumHit = new Float32Array(total);
    const cartilageHit = new Float32Array(total);
    const ribsHit = new Float32Array(total);

    const splatMesh = (mesh, targetR, targetHit, radT, radY) => {
      if (!mesh || !mesh.positions) return;
      const pos = mesh.positions;
      const dtStep = (this.thetaMax - this.thetaMin) / (this.nTheta - 1);
      const dyStep = (this.yMax - this.yMin) / (this.nY - 1);
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i];
        const y = pos[i + 1];
        const z = pos[i + 2];
        if (y < this.yMin - 1.0 || y > this.yMax + 1.0) continue;
        // Keep anterior & lateral thoracic wall vertices (exclude posterior spine/back ribs)
        if (z < this.cz - 1.8) continue;
        const dx = x - this.cx;
        const dz = z - this.cz;
        const r = Math.hypot(dx, dz);
        if (r < 3.0) continue;
        const theta = Math.atan2(dx, dz);
        if (theta < this.thetaMin - 0.12 || theta > this.thetaMax + 0.12) continue;

        const ft = (theta - this.thetaMin) / dtStep;
        const fy = (y - this.yMin) / dyStep;
        const itC = Math.round(ft);
        const iyC = Math.round(fy);
        for (let oy = -radY; oy <= radY; oy++) {
          const iy = iyC + oy;
          if (iy < 0 || iy >= this.nY) continue;
          for (let ot = -radT; ot <= radT; ot++) {
            const it = itC + ot;
            if (it < 0 || it >= this.nTheta) continue;
            const distSq = (ot / (radT + 0.35)) ** 2 + (oy / (radY + 0.35)) ** 2;
            if (distSq > 1.05) continue;
            const w = Math.max(0, 1.0 - distSq);
            const idx = this._idx(it, iy);
            if (r > targetR[idx]) targetR[idx] = r;
            if (w > targetHit[idx]) targetHit[idx] = w;
          }
        }
      }
    };

    // Tight splat radii preserve crisp intercostal spaces (~1.4-2.0 cm) while keeping bones solid
    splatMesh(sternum, sternumR, sternumHit, 1, 1);
    splatMesh(cartilage, cartilageR, cartilageHit, 1, 1);
    splatMesh(ribs, ribsR, ribsHit, 1, 1);

    // Combine skeletal outer radius & initialize smooth envelope
    const env = new Float32Array(total);
    const hasSkel = new Uint8Array(total);
    for (let iy = 0; iy < this.nY; iy++) {
      const y = this._yOf(iy);
      for (let it = 0; it < this.nTheta; it++) {
        const theta = this._thetaOf(it);
        const idx = this._idx(it, iy);
        const rMax = Math.max(sternumR[idx], cartilageR[idx], ribsR[idx]);
        this.skeletalR[idx] = rMax;
        if (rMax > 0.1) {
          env[idx] = rMax;
          hasSkel[idx] = 1;
        } else {
          env[idx] = fallbackSkeletalRadius(theta, y);
        }
      }
    }

    // Multi-pass harmonic envelope bridging across intercostal spaces & epigastric notch
    // Hard constraint: envelope NEVER dips inside real AngioTAC skeletal geometry!
    const tmp = new Float32Array(total);
    for (let iter = 0; iter < 54; iter++) {
      for (let iy = 0; iy < this.nY; iy++) {
        const y = this._yOf(iy);
        for (let it = 0; it < this.nTheta; it++) {
          const theta = this._thetaOf(it);
          const idx = this._idx(it, iy);
          const l = it > 0 ? env[idx - 1] : env[idx];
          const r = it < this.nTheta - 1 ? env[idx + 1] : env[idx];
          const d = iy > 0 ? env[idx - this.nTheta] : env[idx];
          const u = iy < this.nY - 1 ? env[idx + this.nTheta] : env[idx];
          // Slightly stronger vertical bridging so intercostal soft tissue spans cleanly between adjacent ribs
          let avg = 0.22 * (l + r) + 0.28 * (d + u);

          // Gentle anatomical epigastric concavity below the costal arch (subxiphoid acoustic pocket)
          if (!hasSkel[idx] && y < -5.2 && Math.abs(theta) < 0.48) {
            const subW = clamp((-5.2 - y) / 6.5, 0, 1) * Math.exp(-Math.pow(theta / 0.36, 2));
            avg -= 0.032 * subW;
          }

          if (hasSkel[idx]) {
            // Never sink below bone; allow slight outward smoothing to avoid sharp skeletal spikes
            tmp[idx] = Math.max(this.skeletalR[idx], avg * 0.45 + this.skeletalR[idx] * 0.55);
          } else {
            tmp[idx] = Math.max(4.4, avg);
          }
        }
      }
      env.set(tmp);
    }

    // Final C1-smooth outer envelope pass still strictly outside every AngioTAC vertex
    for (let pass = 0; pass < 4; pass++) {
      for (let iy = 0; iy < this.nY; iy++) {
        for (let it = 0; it < this.nTheta; it++) {
          const idx = this._idx(it, iy);
          const l = it > 0 ? env[idx - 1] : env[idx];
          const r = it < this.nTheta - 1 ? env[idx + 1] : env[idx];
          const d = iy > 0 ? env[idx - this.nTheta] : env[idx];
          const u = iy < this.nY - 1 ? env[idx + this.nTheta] : env[idx];
          const smooth = 0.40 * env[idx] + 0.15 * (l + r + d + u);
          tmp[idx] = hasSkel[idx] ? Math.max(this.skeletalR[idx] + 0.04, smooth) : smooth;
        }
      }
      env.set(tmp);
    }

    // Build final outer skin surface + exact bone clearance + anti-aliased tissue layer coverage
    for (let iy = 0; iy < this.nY; iy++) {
      const y = this._yOf(iy);
      for (let it = 0; it < this.nTheta; it++) {
        const theta = this._thetaOf(it);
        const idx = this._idx(it, iy);
        this.envelopeR[idx] = env[idx];
        const softOff = computeSoftTissueThicknessCm(theta, y);
        this.skinOuterR[idx] = env[idx] + softOff;
      }
    }

    // Smooth outer skin contour gently (subcutaneous tissue naturally bridges micro skeletal steps)
    // while strictly preserving >= 0.52 cm clearance outside every real AngioTAC bone/cartilage!
    for (let pass = 0; pass < 6; pass++) {
      for (let iy = 0; iy < this.nY; iy++) {
        for (let it = 0; it < this.nTheta; it++) {
          const idx = this._idx(it, iy);
          const l = it > 0 ? this.skinOuterR[idx - 1] : this.skinOuterR[idx];
          const r = it < this.nTheta - 1 ? this.skinOuterR[idx + 1] : this.skinOuterR[idx];
          const d = iy > 0 ? this.skinOuterR[idx - this.nTheta] : this.skinOuterR[idx];
          const u = iy < this.nY - 1 ? this.skinOuterR[idx + this.nTheta] : this.skinOuterR[idx];
          const sm = 0.44 * this.skinOuterR[idx] + 0.14 * (l + r + d + u);
          const minAllowed = this.skeletalR[idx] > 0.1 ? this.skeletalR[idx] + 0.54 : 4.8;
          tmp[idx] = Math.max(minAllowed, sm);
        }
      }
      this.skinOuterR.set(tmp);
    }

    for (let iy = 0; iy < this.nY; iy++) {
      for (let it = 0; it < this.nTheta; it++) {
        const idx = this._idx(it, iy);
        const skel = this.skeletalR[idx];
        this.boneClearance[idx] = skel > 0.1 ? Math.max(0.50, this.skinOuterR[idx] - skel) : 3.2;

        // Light 3x3 cross-blend on coverage maps for smooth probe footprint transitions
        const blur = (src) => {
          const c = src[idx];
          const l = it > 0 ? src[idx - 1] : c;
          const r = it < this.nTheta - 1 ? src[idx + 1] : c;
          const d = iy > 0 ? src[idx - this.nTheta] : c;
          const u = iy < this.nY - 1 ? src[idx + this.nTheta] : c;
          return clamp(0.56 * c + 0.11 * (l + r + d + u), 0, 1);
        };
        this.sternumCov[idx] = blur(sternumHit);
        this.ribCov[idx] = blur(ribsHit);
        this.cartilageCov[idx] = blur(cartilageHit);
      }
    }

    this.isAtlasFitted = true;
    return this.getFitDiagnostics();
  }

  /** Summary diagnostics verifying zero bone penetration and exact anatomical clearance. */
  getFitDiagnostics() {
    let minClearance = Infinity;
    let intercostalCells = 0;
    let boneCells = 0;
    let cartilageCells = 0;
    const total = this.nTheta * this.nY;
    for (let i = 0; i < total; i++) {
      if (this.skeletalR[i] > 0.1) {
        const cl = this.skinOuterR[i] - this.skeletalR[i];
        if (cl < minClearance) minClearance = cl;
      }
      if (this.sternumCov[i] > 0.35 || this.ribCov[i] > 0.35) boneCells++;
      else if (this.cartilageCov[i] > 0.35) cartilageCells++;
      else intercostalCells++;
    }
    return {
      isAtlasFitted: this.isAtlasFitted,
      minBoneClearanceCm: Number.isFinite(minClearance) ? +minClearance.toFixed(2) : null,
      bonePct: +((boneCells / total) * 100).toFixed(1),
      cartilagePct: +((cartilageCells / total) * 100).toFixed(1),
      softWindowPct: +((intercostalCells / total) * 100).toFixed(1),
    };
  }

  /** Classify underlying anatomical wall layer and biomechanical properties at `(theta, y)`. */
  classifyTissueAt(theta, y) {
    const stern = this._sampleGrid(this.sternumCov, theta, y);
    const rib = this._sampleGrid(this.ribCov, theta, y);
    const cart = this._sampleGrid(this.cartilageCov, theta, y);
    const clearance = this._sampleGrid(this.boneClearance, theta, y);

    const isSubcostalZone = y < -5.8 && Math.abs(theta) < 0.44 && stern < 0.2 && rib < 0.2 && cart < 0.25;
    const boneCov = Math.max(stern, rib);

    let type = "intercostal";
    let label = "Espacio intercostal";
    let stiffness01 = 0.26;
    let maxCompressCm = 0.62;
    let acousticWindowQuality01 = 0.96;

    if (stern >= 0.42 && stern >= rib) {
      type = "sternum";
      label = "Esternón (tope óseo)";
      stiffness01 = 0.98;
      maxCompressCm = 0.18;
      acousticWindowQuality01 = 0.05;
    } else if (rib >= 0.42) {
      type = "rib";
      label = "Costilla (tope óseo)";
      stiffness01 = 0.95;
      maxCompressCm = 0.22;
      acousticWindowQuality01 = 0.08;
    } else if (cart >= 0.40) {
      type = "cartilage";
      label = "Cartílago costal";
      stiffness01 = 0.62;
      maxCompressCm = 0.38;
      acousticWindowQuality01 = 0.58;
    } else if (isSubcostalZone) {
      type = "subcostal";
      label = "Epigastrio / Subxifoideo";
      stiffness01 = 0.18;
      maxCompressCm = 0.85;
      acousticWindowQuality01 = 0.94;
    } else {
      // Smoothly modulate intercostal compliance near rib/cartilage margins
      const rigidMix = clamp(Math.max(boneCov, cart * 0.65), 0, 1);
      stiffness01 = 0.24 + rigidMix * 0.42;
      maxCompressCm = 0.64 - rigidMix * 0.28;
      acousticWindowQuality01 = 0.97 - rigidMix * 0.45;
    }

    return {
      type,
      label,
      stiffness01,
      maxCompressCm,
      acousticWindowQuality01,
      boneClearanceCm: clearance,
      ribCoverage: rib,
      sternumCoverage: stern,
      cartilageCoverage: cart,
      boneCoverage: boneCov,
      boneBlocked: type === "sternum" || type === "rib",
    };
  }

  /**
   * Evaluate exact outer thoracic skin point, outward unit normal, local tangent basis,
   * and underlying wall physics at `(theta, y)` with optional respiratory phase `insp01`.
   */
  evaluateAt(theta, y, insp01 = 0) {
    const tC = clamp(theta, this.thetaMin, this.thetaMax);
    const yC = clamp(y, this.yMin, this.yMax);

    const ptOf = (th, yy) => {
      const r = this._sampleGrid(this.skinOuterR, th, yy);
      const bx = this.cx + Math.sin(th) * r;
      const by = yy;
      const bz = this.cz + Math.cos(th) * r;
      if (insp01 > 0.002) {
        const [dx, dy, dz] = computeThoraxRespDelta(bx, by, bz, insp01);
        return [bx + dx, by + dy, bz + dz];
      }
      return [bx, by, bz];
    };

    const point = ptOf(tC, yC);
    const dt = 0.065;
    const dy = 0.55;
    const pT1 = ptOf(clamp(tC - dt, this.thetaMin, this.thetaMax), yC);
    const pT2 = ptOf(clamp(tC + dt, this.thetaMin, this.thetaMax), yC);
    const pY1 = ptOf(tC, clamp(yC - dy, this.yMin, this.yMax));
    const pY2 = ptOf(tC, clamp(yC + dy, this.yMin, this.yMax));

    // +tangentTheta points toward patient Left (+X at midline); +tangentY points Superior (+Y)
    const tangentTheta = norm3(sub3(pT2, pT1));
    const tangentY = norm3(sub3(pY2, pY1));
    // Right-handed outward normal: tangentY x tangentTheta points +Z anteriorly!
    let normal = norm3(cross3(tangentY, tangentTheta));
    // Guarantee outward orientation away from thoracic axis
    const radialOut = [point[0] - this.cx, 0, point[2] - this.cz];
    if (dot3(normal, radialOut) < 0) {
      normal = [-normal[0], -normal[1], -normal[2]];
    }

    const tissue = this.classifyTissueAt(tC, yC);
    return {
      point,
      normal,
      tangentTheta,
      tangentY,
      theta: tC,
      y: yC,
      radius: this._sampleGrid(this.skinOuterR, tC, yC),
      boneClearanceCm: tissue.boneClearanceCm,
      tissue,
    };
  }

  /**
   * Project any 3D world point onto the nearest point on the real thorax skin surface.
   * Returns surface sample + `signedDistanceCm` (>0 in air outside skin, =0 flush, <0 penetrating thorax).
   */
  projectPoint(worldPt, insp01 = 0) {
    let theta = clamp(Math.atan2(worldPt[0] - this.cx, worldPt[2] - this.cz), this.thetaMin, this.thetaMax);
    let y = clamp(worldPt[1], this.yMin, this.yMax);

    let sample = this.evaluateAt(theta, y, insp01);
    // 2 orthogonal Newton tangent-projection steps for accurate nearest-surface point
    for (let iter = 0; iter < 2; iter++) {
      const diff = sub3(worldPt, sample.point);
      const dTanT = dot3(diff, sample.tangentTheta);
      const dTanY = dot3(diff, sample.tangentY);
      const rEff = Math.max(4.5, sample.radius);
      theta = clamp(theta + dTanT / rEff, this.thetaMin, this.thetaMax);
      y = clamp(y + dTanY, this.yMin, this.yMax);
      sample = this.evaluateAt(theta, y, insp01);
    }

    const diff = sub3(worldPt, sample.point);
    const signedDistanceCm = dot3(diff, sample.normal);
    return {
      ...sample,
      signedDistanceCm,
    };
  }

  /**
   * Raycast a ray `origin + t * dir` against the outer thoracic skin surface (`signedDistance = 0`).
   * Ideal for seating cardiac acoustic windows from an internal cardiac target outward along `-beamDir`!
   */
  raycastSurface(origin, dir, insp01 = 0, { tMin = 0, tMax = 24, stepCm = 0.45 } = {}) {
    const uDir = norm3(dir);
    let prevT = tMin;
    let prevP = add3(origin, scale3(uDir, prevT));
    let prevSd = this.projectPoint(prevP, insp01).signedDistanceCm;

    for (let t = tMin + stepCm; t <= tMax; t += stepCm) {
      const p = add3(origin, scale3(uDir, t));
      const sd = this.projectPoint(p, insp01).signedDistanceCm;
      if ((prevSd <= 0 && sd >= 0) || (prevSd >= 0 && sd <= 0)) {
        // Bisect to < 0.005 cm precision
        let lo = prevT;
        let hi = t;
        let loSd = prevSd;
        for (let b = 0; b < 10; b++) {
          const mid = 0.5 * (lo + hi);
          const midSd = this.projectPoint(add3(origin, scale3(uDir, mid)), insp01).signedDistanceCm;
          if ((loSd <= 0 && midSd <= 0) || (loSd >= 0 && midSd >= 0)) {
            lo = mid;
            loSd = midSd;
          } else {
            hi = mid;
          }
        }
        const hitT = 0.5 * (lo + hi);
        const hitPt = add3(origin, scale3(uDir, hitT));
        const sample = this.projectPoint(hitPt, insp01);
        return { t: hitT, ...sample };
      }
      prevT = t;
      prevSd = sd;
    }
    return null;
  }

  /**
   * Search a small local neighborhood on the real thorax surface around `worldPt`
   * to find the cleanest nearby intercostal/subcostal acoustic window (avoiding direct ribs/sternum).
   */
  findNearestAcousticWindow(worldPt, { maxRadiusCm = 1.65, insp01 = 0 } = {}) {
    const base = this.projectPoint(worldPt, insp01);
    if (!this.isAtlasFitted || base.tissue.acousticWindowQuality01 >= 0.88) {
      return base;
    }
    const rEff = Math.max(5.5, base.radius);
    let best = base;
    let bestScore = base.tissue.acousticWindowQuality01;

    const steps = 7;
    for (let iy = -steps; iy <= steps; iy++) {
      const dy = (iy / steps) * maxRadiusCm;
      for (let it = -steps; it <= steps; it++) {
        const dxArc = (it / steps) * maxRadiusCm;
        const dist = Math.hypot(dxArc, dy);
        if (dist > maxRadiusCm || dist < 0.05) continue;
        const cand = this.evaluateAt(base.theta + dxArc / rEff, base.y + dy, insp01);
        const score = cand.tissue.acousticWindowQuality01 - 0.12 * (dist / maxRadiusCm);
        if (score > bestScore) {
          bestScore = score;
          best = cand;
        }
      }
    }
    return best;
  }

  /**
   * Seat an acoustic window pose flush on the true thorax skin while preserving the exact
   * cardiac anatomical target along `beamDir` (zero rib burial, zero floating!).
   */
  seatWindowPoseOnSurface(
    rawPose,
    { targetDepthCm = 7.4, insp01 = 0, fallbackOrigin = null, snapToSoftWindowCm = 1.65 } = {}
  ) {
    const beamDir = norm3(rawPose.beamDir);
    const cardiacTarget = add3(rawPose.origin, scale3(beamDir, targetDepthCm));
    const outDir = [-beamDir[0], -beamDir[1], -beamDir[2]];

    // Cast outward from internal cardiac target to true anterior/lateral skin
    const hit = this.raycastSurface(cardiacTarget, outDir, insp01, {
      tMin: 1.0,
      tMax: 22.0,
      stepCm: 0.4,
    });

    const rawSurfacePt = hit
      ? hit.point
      : fallbackOrigin || this.projectPoint(rawPose.origin, insp01).point;
    const seated =
      snapToSoftWindowCm > 0
        ? this.findNearestAcousticWindow(rawSurfacePt, { maxRadiusCm: snapToSoftWindowCm, insp01 })
        : hit || this.projectPoint(rawSurfacePt, insp01);
    const origin = add3(seated.point, scale3(seated.normal, 0.04));

    const effBeam = norm3(sub3(cardiacTarget, origin));
    const rawMark = sub3(rawPose.markDir, scale3(effBeam, dot3(rawPose.markDir, effBeam)));
    const markDir = norm3(rawMark);
    const planeNormal = norm3(cross3(effBeam, markDir));
    return {
      origin,
      beamDir: effBeam,
      markDir,
      planeNormal,
    };
  }

  /**
   * Build a high-resolution, anatomically fitted double-walled thoracic skin mesh
   * hugging the real AngioTAC ribcage with zero artificial air gaps.
   */
  buildFittedSkinMesh() {
    const nx = 44;
    const ny = 34;
    const positions = [];
    const indices = [];
    const wallThickness = 0.42;

    for (let layer = 0; layer < 2; layer++) {
      const layerOff = layer === 0 ? 0.0 : -wallThickness;
      for (let j = 0; j <= ny; j++) {
        const v = j / ny;
        const y = -12.8 + v * 24.4; // -12.8 cm (epigastrium) to +11.6 cm (clavicular/manubrium)
        for (let i = 0; i <= nx; i++) {
          const u = i / nx;
          const theta = -1.42 + u * 2.84;
          const rOuter = this._sampleGrid(this.skinOuterR, theta, y);
          // Organic edge feathering at far lateral/superior/inferior margins
          const r = Math.max(4.0, rOuter + layerOff);
          const x = this.cx + Math.sin(theta) * r;
          const z = this.cz + Math.cos(theta) * r;
          positions.push(x, y, z);
        }
      }
    }

    const stride = nx + 1;
    const layerVerts = (nx + 1) * (ny + 1);
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = j * stride + i;
        const b = a + 1;
        const c = (j + 1) * stride + i;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
        indices.push(a + layerVerts, d + layerVerts, b + layerVerts, a + layerVerts, c + layerVerts, d + layerVerts);
      }
    }

    const posArr = new Float32Array(positions);
    const idxArr = new Uint32Array(indices);
    return {
      positions: posArr,
      indices: idxArr,
      normals: computeVertexNormals(posArr, idxArr),
      bounds: computeBounds(posArr),
    };
  }

  /**
   * Solve physically grounded transducer pose & wall-contact physics on the real thorax surface:
   *  1. Geodesic surface-hugging `Slide` with parallel transport of the probe frame along chest curvature.
   *  2. Anatomical tissue recognition across the transducer footprint (intercostal vs rib vs sternum vs cartilage).
   *  3. Compression bounded by real tissue compliance + hard cortical bone collision guard.
   *  4. True skin-contact pivot for `Rotate / Tilt / Rock` + lens-edge contact & bone anti-penetration guard.
   */
  solveProbeOnThorax(basePose, moves, probeSpec, insp01 = 0) {
    const slideMarkCm = -(moves.slideX || 0);
    const slideElevCm = moves.slideY || 0;
    const compress01 = clamp((moves.compress || 0) / 100, 0, 1);
    const rotationDeg = moves.rotate || 0;
    const tiltDeg = moves.tilt || 0;
    const rockDeg = moves.rock || 0;

    // 1. Anchor starting point to the true live thorax surface (including respiratory expansion)
    let curSample = this.projectPoint(basePose.origin, insp01);
    let curOrigin = add3(curSample.point, scale3(curSample.normal, 0.04));
    let curBeam = norm3(basePose.beamDir);
    let curMark = norm3(sub3(basePose.markDir, scale3(curBeam, dot3(basePose.markDir, curBeam))));
    let curPlaneN = norm3(cross3(curBeam, curMark));

    // 2. Geodesic surface-hugging Slide (parallel transport along curved thoracic wall!)
    const totalSlideDist = Math.hypot(slideMarkCm, slideElevCm);
    if (totalSlideDist > 1e-4) {
      const steps = Math.max(2, Math.min(28, Math.ceil(totalSlideDist / 0.28)));
      const dMark = slideMarkCm / steps;
      const dElev = slideElevCm / steps;

      for (let s = 0; s < steps; s++) {
        const prevN = curSample.normal;
        // Project step direction onto the local tangent plane of the thorax surface!
        const rawStep = add3(scale3(curMark, dMark), scale3(curPlaneN, dElev));
        const tanStep = sub3(rawStep, scale3(prevN, dot3(rawStep, prevN)));
        const tanLen = Math.hypot(tanStep[0], tanStep[1], tanStep[2]);
        const stepVec = tanLen > 1e-5 ? scale3(tanStep, Math.hypot(dMark, dElev) / tanLen) : rawStep;

        const nextCandidate = add3(curOrigin, stepVec);
        const nextSample = this.projectPoint(nextCandidate, insp01);
        const nextN = nextSample.normal;

        // Parallel-transport probe basis so probe naturally wraps around the curved ribcage!
        curBeam = norm3(transportVector(curBeam, prevN, nextN));
        curMark = norm3(transportVector(curMark, prevN, nextN));
        curMark = norm3(sub3(curMark, scale3(curBeam, dot3(curMark, curBeam))));
        curPlaneN = norm3(cross3(curBeam, curMark));
        curOrigin = add3(nextSample.point, scale3(nextN, 0.04));
        curSample = nextSample;
      }
    }

    // Ensure base beam always points into the thorax (never skimming outward along skin)
    const inwardDot = dot3(curBeam, curSample.normal);
    if (inwardDot > -0.22) {
      const targetBeam = norm3(add3(curBeam, scale3(curSample.normal, -0.22 - inwardDot)));
      curMark = norm3(transportVector(curMark, curBeam, targetBeam));
      curBeam = targetBeam;
      curMark = norm3(sub3(curMark, scale3(curBeam, dot3(curMark, curBeam))));
      curPlaneN = norm3(cross3(curBeam, curMark));
    }

    // 3. Apply Rotate -> Tilt -> Rock around the TRUE skin contact pivot
    let beamDir = curBeam;
    let markDir = norm3(rotateAroundAxis(curMark, beamDir, rotationDeg * DEG2RAD));
    let planeNormal = norm3(cross3(beamDir, markDir));

    if (Math.abs(tiltDeg) > 1e-4) {
      beamDir = norm3(rotateAroundAxis(beamDir, markDir, tiltDeg * DEG2RAD));
      planeNormal = norm3(cross3(beamDir, markDir));
    }
    if (Math.abs(rockDeg) > 1e-4) {
      const rRad = rockDeg * DEG2RAD;
      beamDir = norm3(rotateAroundAxis(beamDir, planeNormal, rRad));
      markDir = norm3(rotateAroundAxis(markDir, planeNormal, rRad));
    }

    // Prevent extreme Tilt/Rock from pointing the probe beam out into open air
    const finalInward = dot3(beamDir, curSample.normal);
    if (finalInward > -0.14) {
      const clampedBeam = norm3(add3(beamDir, scale3(curSample.normal, -0.14 - finalInward)));
      markDir = norm3(transportVector(markDir, beamDir, clampedBeam));
      beamDir = clampedBeam;
      markDir = norm3(sub3(markDir, scale3(beamDir, dot3(markDir, beamDir))));
      planeNormal = norm3(cross3(beamDir, markDir));
    }

    // 4. Sample anatomical wall physics across the transducer footprint (center + left/right lens edges)
    const halfFoot = Math.max(0.75, ((probeSpec?.footprintWidthCm || 2.1) * 0.45));
    const leftSample = this.projectPoint(add3(curSample.point, scale3(markDir, -halfFoot)), insp01);
    const rightSample = this.projectPoint(add3(curSample.point, scale3(markDir, halfFoot)), insp01);

    const cT = curSample.tissue;
    const boneCovFootprint = Math.max(
      cT.boneCoverage,
      0.72 * Math.max(leftSample.tissue.boneCoverage, rightSample.tissue.boneCoverage)
    );
    const minBoneClearance = Math.min(
      curSample.boneClearanceCm,
      leftSample.boneClearanceCm,
      rightSample.boneClearanceCm
    );

    // Physical compression along -surfaceNormal with hard cortical bone collision guard!
    const boneGuardMaxCm =
      boneCovFootprint > 0.42
        ? Math.max(0.14, minBoneClearance - 0.16)
        : Math.max(0.32, minBoneClearance - 0.12);
    const maxAllowedIndentCm = Math.min(cT.maxCompressCm, boneGuardMaxCm);
    const requestedIndentCm = compress01 * 0.72;
    const effectiveIndentCm = Math.min(requestedIndentCm, maxAllowedIndentCm);
    const hitBoneStop = compress01 > 0.25 && requestedIndentCm > maxAllowedIndentCm + 0.03 && boneCovFootprint > 0.35;

    // Seat origin at skin minus physical compression along inward surface normal
    let finalOrigin = add3(curSample.point, scale3(curSample.normal, 0.04 - effectiveIndentCm));

    // 5. Lens-edge contact & rigid bone anti-penetration guard under Rock / curvature
    const leftEdgePt = add3(finalOrigin, scale3(markDir, -halfFoot));
    const rightEdgePt = add3(finalOrigin, scale3(markDir, halfFoot));
    const leftEdgeProj = this.projectPoint(leftEdgePt, insp01);
    const rightEdgeProj = this.projectPoint(rightEdgePt, insp01);

    // If either lens edge would dig deep into rigid bone, react smoothly outward along surfaceNormal
    const leftMaxPen = -(leftEdgeProj.tissue.boneBlocked ? Math.max(0.16, leftEdgeProj.boneClearanceCm - 0.14) : 0.75);
    const rightMaxPen = -(rightEdgeProj.tissue.boneBlocked ? Math.max(0.16, rightEdgeProj.boneClearanceCm - 0.14) : 0.75);
    let liftOut = 0;
    if (leftEdgeProj.signedDistanceCm < leftMaxPen) {
      liftOut = Math.max(liftOut, leftMaxPen - leftEdgeProj.signedDistanceCm);
    }
    if (rightEdgeProj.signedDistanceCm < rightMaxPen) {
      liftOut = Math.max(liftOut, rightMaxPen - rightEdgeProj.signedDistanceCm);
    }
    if (liftOut > 0.002) {
      finalOrigin = add3(finalOrigin, scale3(curSample.normal, liftOut));
    }

    // Recompute acoustic gel contact metrics across the footprint (gel bridges gaps up to ~2.5 mm)
    const maxEdgeGapCm = Math.max(
      0,
      leftEdgeProj.signedDistanceCm + liftOut - 0.06,
      rightEdgeProj.signedDistanceCm + liftOut - 0.06
    );
    const airGapMm = +(maxEdgeGapCm * 10).toFixed(1);
    const contactRatio01 = clamp(1.0 - Math.max(0, maxEdgeGapCm - 0.18) / 0.95, 0.25, 1.0);

    return {
      pose: {
        origin: finalOrigin,
        beamDir,
        markDir,
        planeNormal,
      },
      contact: {
        surfacePoint: curSample.point,
        surfaceNormal: curSample.normal,
        theta: curSample.theta,
        y: curSample.y,
        effectiveIndentCm,
        maxAllowedIndentCm,
        boneClearanceCm: minBoneClearance,
        tissueType: cT.type,
        tissueLabel: cT.label,
        stiffness01: cT.stiffness01,
        acousticWindowQuality01: cT.acousticWindowQuality01,
        boneBlocked: cT.boneBlocked,
        hitBoneStop,
        contactRatio01,
        airGapMm,
        isAtlasFitted: this.isAtlasFitted,
      },
    };
  }

  /**
   * Deform the thoracic skin mesh in real time with:
   *  1. Exact closed-chain respiratory expansion matching the AngioTAC ribcage.
   *  2. Physically accurate local Gaussian compression indentation along `-surfaceNormal`
   *     (bounded by bone vs intercostal stiffness).
   */
  applySkinPhysics(skinStructure, contact, insp01 = 0) {
    if (!skinStructure || !skinStructure.restPositions || !skinStructure.mesh) return;
    const indentCm = contact ? contact.effectiveIndentCm : 0;
    const qInsp = insp01 < 0.002 ? 0 : Math.round(insp01 * 64) / 64;
    const qIndent = indentCm < 0.004 || !contact ? 0 : Math.round(indentCm * 100) / 100;
    const sp = contact?.surfacePoint || [0, 0, 8];
    const sig = qIndent > 0
      ? `${qInsp}|${qIndent}|${Math.round(sp[0] * 10)},${Math.round(sp[1] * 10)},${Math.round(sp[2] * 10)}`
      : `${qInsp}|0`;
    if (skinStructure._lastSkinPhysSig === sig) return;
    skinStructure._lastSkinPhysSig = sig;

    const needsResp = qInsp > 0;
    const needsIndent = qIndent > 0;

    if (!needsResp && !needsIndent) {
      if (skinStructure._wasThoraxDeformed) {
        skinStructure.mesh.positions.set(skinStructure.restPositions);
        if (skinStructure._restNormals) {
          skinStructure.mesh.normals.set(skinStructure._restNormals);
          skinStructure.mesh._normalsDirty = true;
        }
        skinStructure.mesh.bounds = computeBounds(skinStructure.mesh.positions);
        skinStructure.mesh._gpuVersion = (skinStructure.mesh._gpuVersion || 0) + 1;
        skinStructure._wasThoraxDeformed = false;
      }
      return;
    }

    if (!skinStructure._restNormals && skinStructure.mesh.normals) {
      skinStructure._restNormals = new Float32Array(skinStructure.mesh.normals);
    }

    const rest = skinStructure.restPositions;
    const out = skinStructure.mesh.positions;
    const sn = contact?.surfaceNormal || [0, 0, 1];
    const spX = sp[0], spY = sp[1], spZ = sp[2];
    const snX = sn[0], snY = sn[1], snZ = sn[2];
    const sigmaSq = contact && contact.tissueType === "subcostal" ? 11.5 : 6.2;
    const maxDistSq = sigmaSq * 4.5;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    for (let i = 0; i < rest.length; i += 3) {
      let x = rest[i];
      let y = rest[i + 1];
      let z = rest[i + 2];

      if (needsResp) {
        const [dx, dy, dz] = computeThoraxRespDelta(x, y, z, qInsp);
        x += dx;
        y += dy;
        z += dz;
      }

      if (needsIndent) {
        const rx = x - spX;
        const ry = y - spY;
        const rz = z - spZ;
        const distSq = rx * rx + ry * ry + rz * rz;
        if (distSq < maxDistSq) {
          const w = Math.exp(-distSq / sigmaSq);
          x -= snX * qIndent * w;
          y -= snY * qIndent * w;
          z -= snZ * qIndent * w;
        }
      }

      out[i] = x;
      out[i + 1] = y;
      out[i + 2] = z;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }

    // Only recompute vertex normals when local probe indentation actually creates a dimple!
    if (needsIndent) {
      skinStructure.mesh.normals = computeVertexNormals(out, skinStructure.mesh.indices);
      skinStructure.mesh._normalsDirty = true;
    }
    let b = skinStructure.mesh.bounds;
    if (!b || !b.min) {
      b = { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0] };
      skinStructure.mesh.bounds = b;
    }
    b.min[0] = minX; b.min[1] = minY; b.min[2] = minZ;
    b.max[0] = maxX; b.max[1] = maxY; b.max[2] = maxZ;
    b.center[0] = (minX + maxX) * 0.5;
    b.center[1] = (minY + maxY) * 0.5;
    b.center[2] = (minZ + maxZ) * 0.5;
    skinStructure.mesh._gpuVersion = (skinStructure.mesh._gpuVersion || 0) + 1;
    skinStructure._wasThoraxDeformed = true;
  }
}

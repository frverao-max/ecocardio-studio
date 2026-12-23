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

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261220k";
import { rotateAroundAxis } from "../lib/probe-geometry.mjs?v=20261220k";

const DEG2RAD = Math.PI / 180;

// Anatomical cylindrical axis calibrated to the real AngioTAC ribcage
const AXIS_CX = -1.10;
const AXIS_CZ = -1.50;
const THETA_MIN = -1.50; // ~ -86 deg (right mid-axillary)
const THETA_MAX = 1.50;  // ~ +86 deg (left mid-axillary)
const Y_MIN = -13.6;     // subxiphoid / epigastric margin
const Y_MAX = 13.0;      // manubrium / clavicular taper

const N_THETA = 128;
const N_Y = 96;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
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
 * Realistic soft-tissue thickness + palpable human chest body reliefs (in cm)
 * as a function of anatomical `(theta, y)`:
 *  - Suprasternal notch (horquilla esternal) & clavicular ridges
 *  - Angle of Louis (manubriosternal ridge at 2nd ICS) & presternal midline sulcus
 *  - Bilateral pectoralis major fullness + inframammary crease (~5th ICS apical landmark)
 *  - Bilateral costal arch & epigastric / subxiphoid soft fossa
 */
function computeSoftTissueThicknessCm(theta, y) {
  const absT = Math.abs(theta);

  // 1. Presternal midline sulcus (thinner subcutis right over sternum between pectorals)
  const sternalSulcus =
    Math.exp(-Math.pow(absT / 0.14, 2)) * (y > -5.2 && y < 9.8 ? 0.28 : 0.08);

  // 2. Suprasternal notch concavity at top of manubrium (y ~ 10.6..12.2, midline)
  const suprasternalNotch =
    Math.exp(-Math.pow(absT / 0.17, 2)) * Math.exp(-Math.pow((y - 11.1) / 1.15, 2)) * 0.36;

  // 3. Sternal Angle of Louis (palpable transverse ridge at 2nd costal cartilage, y ~ 6.2)
  const louisRidge =
    Math.exp(-Math.pow(absT / 0.22, 2)) * Math.exp(-Math.pow((y - 6.2) / 0.75, 2)) * 0.16;

  // 4. Bilateral clavicular ridges sweeping laterally from manubrium (y ~ 10.0..11.2)
  const clavY = 10.15 + smoothstep(0.16, 0.95, absT) * 1.15;
  const clavBand = smoothstep(0.14, 0.28, absT) * (1 - smoothstep(0.88, 1.12, absT));
  const clavRidge = clavBand * Math.exp(-Math.pow((y - clavY) / 0.68, 2)) * 0.28;

  // 5. Bilateral pectoralis major contour (upper-mid anterior chest) with crisp lower inframammary crease
  const pecLat = Math.exp(-Math.pow((absT - 0.50) / 0.34, 2));
  const pecVert = Math.exp(-Math.pow((y - 2.35) / 3.9, 2));
  const pecFullness = pecLat * pecVert * 0.38;
  // Subtle inframammary groove around y ~ -3.4..-4.4 (clinical guide right above apical 5th ICS)
  const infraCrease =
    Math.exp(-Math.pow((absT - 0.58) / 0.32, 2)) *
    Math.exp(-Math.pow((y + 3.65) / 0.85, 2)) *
    0.16;

  // 6. Bilateral costal arch prominence descending obliquely from xiphoid (y=-5.0, theta=0) -> (y=-11.6, |theta|=0.82)
  const archY = -5.1 - Math.pow(clamp(absT / 0.86, 0, 1.15), 1.08) * 6.5;
  const archBand = smoothstep(0.12, 0.24, absT) * (1 - smoothstep(0.76, 1.02, absT));
  const costalArchRelief = archBand * Math.exp(-Math.pow((y - archY) / 0.95, 2)) * 0.20;

  // 7. Subxiphoid / epigastric hollow below xiphoid & medial to costal arches
  const subxFossa =
    y < -5.0
      ? smoothstep(-5.0, -7.8, y) * Math.exp(-Math.pow(absT / 0.34, 2)) * 0.42
      : 0;

  return clamp(
    0.84 -
      sternalSulcus -
      suprasternalNotch +
      louisRidge +
      clavRidge +
      pecFullness -
      infraCrease +
      costalArchRelief -
      subxFossa,
    0.54,
    1.32
  );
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

    // Build outer skin surface with anatomical body reliefs (clavicles, Angle of Louis,
    // pectoralis, costal arch, epigastric fossa) + palpable costal ridges / intercostal grooves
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

    // 5-pass smooth subcutaneous envelope bridges raw AngioTAC vertex steps into an organic chest wall
    for (let pass = 0; pass < 5; pass++) {
      for (let iy = 0; iy < this.nY; iy++) {
        for (let it = 0; it < this.nTheta; it++) {
          const idx = this._idx(it, iy);
          const l = it > 0 ? this.skinOuterR[idx - 1] : this.skinOuterR[idx];
          const r = it < this.nTheta - 1 ? this.skinOuterR[idx + 1] : this.skinOuterR[idx];
          const d = iy > 0 ? this.skinOuterR[idx - this.nTheta] : this.skinOuterR[idx];
          const u = iy < this.nY - 1 ? this.skinOuterR[idx + this.nTheta] : this.skinOuterR[idx];
          // Stronger horizontal smoothing along rib arcs removes segmented CT bumps
          const sm = 0.42 * this.skinOuterR[idx] + 0.17 * (l + r) + 0.12 * (d + u);
          const minAllowed = this.skeletalR[idx] > 0.1 ? this.skeletalR[idx] + 0.54 : 4.8;
          tmp[idx] = Math.max(minAllowed, sm);
        }
      }
      this.skinOuterR.set(tmp);
    }

    // Compute anti-aliased tissue layer coverage maps first so we can imprint crisp palpable costal/intercostal relief
    for (let iy = 0; iy < this.nY; iy++) {
      for (let it = 0; it < this.nTheta; it++) {
        const idx = this._idx(it, iy);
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

    // Smooth costal relief mask horizontally along the ribs so surface reliefs read as continuous anatomical arches
    const smoothRibMask = new Float32Array(total);
    for (let i = 0; i < total; i++) {
      smoothRibMask[i] = Math.max(this.ribCov[i], this.cartilageCov[i] * 0.72);
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let iy = 0; iy < this.nY; iy++) {
        for (let it = 0; it < this.nTheta; it++) {
          const idx = this._idx(it, iy);
          const l = it > 0 ? smoothRibMask[idx - 1] : smoothRibMask[idx];
          const r = it < this.nTheta - 1 ? smoothRibMask[idx + 1] : smoothRibMask[idx];
          const d = iy > 0 ? smoothRibMask[idx - this.nTheta] : smoothRibMask[idx];
          const u = iy < this.nY - 1 ? smoothRibMask[idx + this.nTheta] : smoothRibMask[idx];
          tmp[idx] = 0.44 * smoothRibMask[idx] + 0.18 * (l + r) + 0.10 * (d + u);
        }
      }
      smoothRibMask.set(tmp);
    }

    // Imprint refined, smooth anatomical rib ridges (+) vs intercostal space grooves (-)
    // strictly above the skeletal safety envelope (>= 0.52 cm bone clearance)
    for (let iy = 0; iy < this.nY; iy++) {
      const y = this._yOf(iy);
      for (let it = 0; it < this.nTheta; it++) {
        const theta = this._thetaOf(it);
        const idx = this._idx(it, iy);
        const boneRidge = smoothRibMask[idx];
        const sternC = this.sternumCov[idx];
        const inRibZone = y > -11.2 && y < 9.5 && Math.abs(theta) > 0.14;
        const isSubx = y < -5.2 && Math.abs(theta) < 0.42;
        let reliefDelta = 0;
        if (inRibZone && !isSubx) {
          // Subtle anatomical costal relief (+0.085 cm) and intercostal groove (-0.075 cm)
          reliefDelta = boneRidge * 0.085 - (1 - Math.max(boneRidge, sternC)) * 0.075;
        } else if (sternC > 0.45 && y > -4.8 && y < 10.2) {
          reliefDelta = 0.04 * sternC;
        }
        const minAllowed = this.skeletalR[idx] > 0.1 ? this.skeletalR[idx] + 0.52 : 4.6;
        tmp[idx] = Math.max(minAllowed, this.skinOuterR[idx] + reliefDelta);
      }
    }
    this.skinOuterR.set(tmp);

    // 4 final C2 polish passes yield a smooth, mannequin-grade sculpted human chest with zero CT lumpiness
    for (let pass = 0; pass < 4; pass++) {
      for (let iy = 0; iy < this.nY; iy++) {
        for (let it = 0; it < this.nTheta; it++) {
          const idx = this._idx(it, iy);
          const l = it > 0 ? this.skinOuterR[idx - 1] : this.skinOuterR[idx];
          const r = it < this.nTheta - 1 ? this.skinOuterR[idx + 1] : this.skinOuterR[idx];
          const d = iy > 0 ? this.skinOuterR[idx - this.nTheta] : this.skinOuterR[idx];
          const u = iy < this.nY - 1 ? this.skinOuterR[idx + this.nTheta] : this.skinOuterR[idx];
          const sm = 0.48 * this.skinOuterR[idx] + 0.15 * (l + r) + 0.11 * (d + u);
          const minAllowed = this.skeletalR[idx] > 0.1 ? this.skeletalR[idx] + 0.52 : 4.6;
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
      stiffness01 = 0.16;
      maxCompressCm = 1.15;
      acousticWindowQuality01 = 0.96;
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
   * Register the 3 core seated echocardiographic window targets on the thorax surface
   * so free exploration can recognize when the operator arrives at a window by themselves.
   */
  setWindowTargets(targets) {
    this._windowTargets = Array.isArray(targets)
      ? targets.map((t) => {
          const p = this.projectPoint(t.position, 0);
          return {
            id: t.id,
            label: t.label,
            hint: t.hint || "Usa W Rotate · E Tilt · R Rock para afinar",
            radiusCm: t.radiusCm || 2.8,
            theta: p.theta,
            y: p.y,
            radius: p.radius,
          };
        })
      : [];
  }

  /**
   * Identify the exact palpable anatomical landmark & chest line at `(theta, y)`.
   */
  getAnatomicalLandmarkAt(theta, y, tissue = null) {
    const absT = Math.abs(theta);
    const isLeft = theta >= 0;
    const side = isLeft ? "izq." : "der.";

    let horizLine = "Línea medioesternal";
    if (absT < 0.17) horizLine = "Línea medioesternal";
    else if (absT < 0.46) horizLine = `Paraesternal ${side}`;
    else if (absT < 0.88) horizLine = `Medioclavicular ${side}`;
    else horizLine = `Axilar ant. ${side}`;

    let levelLabel = "4.º EIC";
    if (y >= 9.7 && absT < 0.24) {
      levelLabel = "Horquilla supraesternal";
    } else if (y >= 9.0) {
      levelLabel = `Región clavicular ${side}`;
    } else if (absT < 0.22 && y >= 5.2 && y < 7.6) {
      levelLabel = "Ángulo de Louis (2.º EIC)";
    } else if (absT < 0.22 && y > -4.5 && y < 5.2) {
      levelLabel = "Cuerpo esternal";
    } else if (y <= -4.5 && y > -6.3 && absT < 0.24) {
      levelLabel = "Apófisis xifoides";
    } else if (y < -5.2 && absT < 0.44) {
      levelLabel = "Fosa epigástrica (Subxifoidea)";
      horizLine = "Línea media subcostal";
    } else if (y >= 4.4) {
      levelLabel = "2.º EIC";
    } else if (y >= 2.0) {
      levelLabel = "3.er EIC";
    } else if (y >= -0.7) {
      levelLabel = "4.º EIC";
    } else if (y >= -3.6) {
      levelLabel = "4.º–5.º EIC";
    } else if (y >= -7.4) {
      levelLabel = isLeft && theta > 0.50 ? "5.º EIC (Zona Apical)" : "5.º–6.º EIC";
    } else {
      levelLabel = `Reborde costal ${side}`;
    }

    const tType = tissue?.type;
    let shortTag = `${levelLabel} · ${horizLine}`;
    if (tType === "sternum" && absT < 0.22) {
      shortTag = levelLabel;
    } else if (tType === "subcostal") {
      shortTag = "Fosa subxifoidea · Epigastrio";
    }

    return {
      levelLabel,
      horizLine,
      shortTag,
    };
  }

  /**
   * Check proximity of `(theta, y)` to the 3 core echocardiographic windows (Paraesternal, Apical, Subxifoidea)
   * without teleporting — strictly for live operator guidance during free exploration.
   */
  detectNearbyWindow(theta, y, tissue) {
    const targets = this._windowTargets;
    if (!targets || !targets.length) return null;
    let best = null;
    let bestDist = Infinity;
    for (const wt of targets) {
      const rEff = Math.max(5.5, wt.radius || 9.5);
      const dArc = (theta - wt.theta) * rEff;
      const dY = y - wt.y;
      const distCm = Math.hypot(dArc, dY);
      if (distCm < bestDist) {
        bestDist = distCm;
        best = wt;
      }
    }
    if (!best || bestDist > best.radiusCm * 1.45) return null;
    const goodAcoustic = (tissue?.acousticWindowQuality01 ?? 0.5) >= 0.52;
    const inWindow = bestDist <= best.radiusCm && goodAcoustic;
    return {
      id: best.id,
      label: best.label,
      hint: best.hint,
      distCm: +bestDist.toFixed(1),
      inWindow,
    };
  }

  /**
   * Raycast a world/local ray `(origin, dir)` onto the sculpted outer thorax surface,
   * optimized for interactive pointer-to-chest gliding (supports camera rays up to 85 cm).
   */
  raycastChestFromCamera(origin, dir, insp01 = 0) {
    const uDir = norm3(dir);
    // Quick bounding cylinder intersection around (cx, cz), R_max = 17.5 cm
    const ox = origin[0] - this.cx;
    const oz = origin[2] - this.cz;
    const dx = uDir[0];
    const dz = uDir[2];
    const a = dx * dx + dz * dz;
    let tStart = 1.0;
    let tEnd = 78.0;
    if (a > 1e-6) {
      const b = 2 * (ox * dx + oz * dz);
      const c = ox * ox + oz * oz - 17.5 * 17.5;
      const disc = b * b - 4 * a * c;
      if (disc < 0) return null;
      const sqrtD = Math.sqrt(disc);
      const t0 = (-b - sqrtD) / (2 * a);
      const t1 = (-b + sqrtD) / (2 * a);
      if (t1 < 0.5) return null;
      tStart = Math.max(0.5, t0 - 0.8);
      tEnd = Math.min(82.0, t1 + 0.8);
    }

    // Coarse march + binary refinement for the FIRST front-facing surface crossing (air -> skin)
    const stepCm = 0.55;
    let prevT = tStart;
    let prevP = add3(origin, scale3(uDir, prevT));
    let prevSample = this.projectPoint(prevP, insp01);
    let prevSd = prevSample.signedDistanceCm;

    for (let t = tStart + stepCm; t <= tEnd; t += stepCm) {
      const p = add3(origin, scale3(uDir, t));
      const sample = this.projectPoint(p, insp01);
      const sd = sample.signedDistanceCm;
      if (prevSd >= 0 && sd <= 0) {
        // Confirm the hit lies within the anterior/lateral thoracic wall Y & theta range
        let lo = prevT;
        let hi = t;
        let loSd = prevSd;
        for (let iter = 0; iter < 9; iter++) {
          const mid = 0.5 * (lo + hi);
          const midSd = this.projectPoint(add3(origin, scale3(uDir, mid)), insp01).signedDistanceCm;
          if (loSd >= 0 && midSd >= 0) {
            lo = mid;
            loSd = midSd;
          } else {
            hi = mid;
          }
        }
        const hitT = 0.5 * (lo + hi);
        const hitPt = add3(origin, scale3(uDir, hitT));
        // Reject hits outside the real thorax vertical envelope
        if (hitPt[1] < this.yMin - 0.6 || hitPt[1] > this.yMax + 0.6) {
          prevT = t;
          prevSd = sd;
          continue;
        }
        const hitTheta = Math.atan2(hitPt[0] - this.cx, hitPt[2] - this.cz);
        if (hitTheta < this.thetaMin - 0.08 || hitTheta > this.thetaMax + 0.08) {
          prevT = t;
          prevSd = sd;
          continue;
        }
        const finalSample = this.projectPoint(hitPt, insp01);
        return { t: hitT, ...finalSample };
      }
      prevT = t;
      prevSd = sd;
    }
    return null;
  }

  /**
   * Convert a target chest surface coordinate `(targetTheta, targetY)` into exact anatomical
   * `(slideX, slideY)` arc displacements relative to `basePose.origin`.
   */
  computeSlideForSurfaceTarget(basePose, targetTheta, targetY, insp01 = 0) {
    const start = this.projectPoint(basePose.origin, insp01);
    const tClamped = clamp(targetTheta, this.thetaMin + 0.10, this.thetaMax - 0.10);
    const yClamped = clamp(targetY, this.yMin + 0.65, this.yMax - 1.15);
    const midTheta = 0.5 * (start.theta + tClamped);
    const midY = 0.5 * (start.y + yClamped);
    const rMid = Math.max(5.5, this._sampleGrid(this.skinOuterR, midTheta, midY));
    const slideX = (tClamped - start.theta) * rMid;
    const slideY = yClamped - start.y;
    return { slideX, slideY };
  }

  /**
   * Build a high-resolution, sculpted double-walled thoracic skin mesh with palpable
   * anatomical reliefs (sternum/Louis angle, clavicles, ribs/intercostal grooves,
   * costal arch, pectorals, subxiphoid fossa) hugging the real AngioTAC ribcage.
   */
  buildFittedSkinMesh() {
    const nx = 60;
    const ny = 46;
    const positions = [];
    const indices = [];
    const wallThickness = 0.42;

    for (let layer = 0; layer < 2; layer++) {
      const layerOff = layer === 0 ? 0.0 : -wallThickness;
      for (let j = 0; j <= ny; j++) {
        const v = j / ny;
        const y = -12.9 + v * 24.6; // -12.9 cm (epigastrium) to +11.7 cm (clavicular/manubrium)
        for (let i = 0; i <= nx; i++) {
          const u = i / nx;
          const theta = -1.44 + u * 2.88;
          const rOuter = this._sampleGrid(this.skinOuterR, theta, y);
          const r = Math.max(4.0, rOuter + layerOff);
          const x = this.cx + Math.sin(theta) * r;
          const z = this.cz + Math.cos(theta) * r;
          positions.push(x, y, z);
        }
      }
    }

    const stride = nx + 1;
    const layerVerts = (nx + 1) * (ny + 1);
    // 1. Outer sculpted skin wall first (used directly in 3D via `renderIndexCount` -> zero double-wall striping!)
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = j * stride + i;
        const b = a + 1;
        const c = (j + 1) * stride + i;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }
    const outerIndexCount = indices.length;
    // 2. Inner subcutaneous lining wall (retained in full `indices` for 2D B-mode skin band slicing)
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const a = j * stride + i;
        const b = a + 1;
        const c = (j + 1) * stride + i;
        const d = c + 1;
        indices.push(a + layerVerts, d + layerVerts, b + layerVerts, a + layerVerts, c + layerVerts, d + layerVerts);
      }
    }

    const posArr = new Float32Array(positions);
    const idxArr = new Uint32Array(indices);
    return {
      positions: posArr,
      indices: idxArr,
      renderIndexCount: outerIndexCount,
      normals: computeVertexNormals(posArr, idxArr),
      bounds: computeBounds(posArr),
    };
  }

  /**
   * Solve physically grounded transducer pose & wall-contact physics on the sculpted thorax surface:
   *  1. Unrestricted anatomical surface gliding along chest coordinates:
   *     `+slideX` = patient Left (`+tangentTheta`), `+slideY` = Superior (`+tangentY`),
   *     hugging every costal ridge, intercostal groove, sternal contour, costal arch & subxiphoid fossa.
   *  2. Smooth natural-angle relaxation toward `-surfaceNormal` when exploring far from a preset
   *     (preserving 100% exact calibrated preset poses when `slideDist === 0`!).
   *  3. True skin-contact pivot for `Rotate / Tilt / Rock` + compression bounded by cortical bone collision guard.
   *  4. Real-time clinical palpation landmark & acoustic window proximity recognition.
   */
  solveProbeOnThorax(basePose, moves, probeSpec, insp01 = 0, opts = null) {
    const useGel = opts?.useGel !== false;
    const slideArcX = moves.slideX || 0;
    const slideY = moves.slideY || 0;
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

    const thetaMinSafe = this.thetaMin + 0.10;
    const thetaMaxSafe = this.thetaMax - 0.10;
    const yMinSafe = this.yMin + 0.65;
    const yMaxSafe = this.yMax - 1.15;

    // 2. Unrestricted anatomical surface-hugging Slide across the entire chest reliefs!
    const totalSlideDist = Math.hypot(slideArcX, slideY);
    if (totalSlideDist > 1e-4) {
      const steps = Math.max(2, Math.min(36, Math.ceil(totalSlideDist / 0.45)));
      const dArcX = slideArcX / steps;
      const dY = slideY / steps;

      let theta = curSample.theta;
      let y = curSample.y;

      for (let s = 0; s < steps; s++) {
        const prevN = curSample.normal;
        const rEff = Math.max(5.2, curSample.radius);
        theta = clamp(theta + dArcX / rEff, thetaMinSafe, thetaMaxSafe);
        y = clamp(y + dY, yMinSafe, yMaxSafe);

        const nextSample = this.evaluateAt(theta, y, insp01);
        const nextN = nextSample.normal;

        // Parallel-transport probe basis so probe naturally wraps around the curved ribcage & reliefs!
        curBeam = norm3(transportVector(curBeam, prevN, nextN));
        curMark = norm3(transportVector(curMark, prevN, nextN));
        curMark = norm3(sub3(curMark, scale3(curBeam, dot3(curMark, curBeam))));
        curPlaneN = norm3(cross3(curBeam, curMark));
        curOrigin = add3(nextSample.point, scale3(nextN, 0.04));
        curSample = nextSample;
      }

      // Smooth natural-angle relaxation toward perpendicular skin contact when exploring far from a preset,
      // plus gentle ergonomic seating along steep lateral curves (Apical/Axillary) and soft subxiphoid pocket!
      const relax = smoothstep(1.2, 4.4, totalSlideDist) * 0.90;
      if (relax > 0.002) {
        let natBeam = [-curSample.normal[0], -curSample.normal[1], -curSample.normal[2]];
        // In soft subxiphoid fossa, gently encourage ergonomic cephalad aim under the costal arch as user presses in
        if (curSample.tissue.type === "subcostal") {
          const tuckW = 0.22 + 0.26 * compress01;
          natBeam = norm3([natBeam[0] * 0.92, natBeam[1] + tuckW, natBeam[2]]);
        }
        const blendedBeam = norm3([
          curBeam[0] * (1 - relax) + natBeam[0] * relax,
          curBeam[1] * (1 - relax) + natBeam[1] * relax,
          curBeam[2] * (1 - relax) + natBeam[2] * relax,
        ]);
        curMark = norm3(transportVector(curMark, curBeam, blendedBeam));
        curBeam = blendedBeam;
        curMark = norm3(sub3(curMark, scale3(curBeam, dot3(curMark, curBeam))));
        curPlaneN = norm3(cross3(curBeam, curMark));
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

    // 3. Apply Rotate -> Tilt -> Rock around the TRUE skin contact pivot (in-place fine maneuvers!)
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
    // (soft subxiphoid epigastrium allows steeper cephalad angulation under the xiphoid process!)
    const minInward = curSample.tissue.type === "subcostal" ? -0.07 : -0.14;
    const finalInward = dot3(beamDir, curSample.normal);
    if (finalInward > minInward) {
      const clampedBeam = norm3(add3(beamDir, scale3(curSample.normal, minInward - finalInward)));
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
      cT.type === "subcostal"
        ? cT.maxCompressCm
        : boneCovFootprint > 0.42
          ? Math.max(0.14, minBoneClearance - 0.16)
          : Math.max(0.32, minBoneClearance - 0.12);
    const maxAllowedIndentCm = Math.min(cT.maxCompressCm, boneGuardMaxCm);
    const requestedIndentCm = compress01 * (cT.type === "subcostal" ? 1.05 : 0.72);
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
    const leftMaxPen = -(leftEdgeProj.tissue.boneBlocked ? Math.max(0.16, leftEdgeProj.boneClearanceCm - 0.14) : 0.85);
    const rightMaxPen = -(rightEdgeProj.tissue.boneBlocked ? Math.max(0.16, rightEdgeProj.boneClearanceCm - 0.14) : 0.85);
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

    // 6. 9-Point Physical Lens Aperture Profile (calibrated to sim_tx_torax_fisica.py):
    //    Measures exact air gap, gel bridging (<= 0.35 cm, Z_gel=1.48), air drop-out (R=0.999),
    //    and underlying costal/sternal bone coverage across u in [-1, +1] along `markDir`.
    const N_FP = 9;
    if (!this._fpGaps) {
      this._fpGaps = new Float32Array(N_FP);
      this._fpTrans = new Float32Array(N_FP);
      this._fpBone = new Float32Array(N_FP);
    }
    const maxBridgeCm = useGel ? 0.35 : 0.045;
    let maxGapCm = 0;
    let airDropCount = 0;
    let transSum = 0;

    for (let k = 0; k < N_FP; k++) {
      const u = (k / (N_FP - 1)) * 2 - 1; // -1 (opposite notch) .. +1 (notch side)
      const pt = [
        finalOrigin[0] + markDir[0] * (u * halfFoot),
        finalOrigin[1] + markDir[1] * (u * halfFoot),
        finalOrigin[2] + markDir[2] * (u * halfFoot),
      ];
      const pr = this.projectPoint(pt, insp01);
      // Local skin compliance around center indentation softens small contact gaps near probe center
      const indentRelief = effectiveIndentCm * (1 - 0.55 * u * u);
      const rawGap = Math.max(0, pr.signedDistanceCm - 0.04 - indentRelief * 0.35);
      this._fpGaps[k] = rawGap;
      this._fpBone[k] = pr.tissue.boneCoverage;
      if (rawGap > maxGapCm) maxGapCm = rawGap;

      let trans = 1.0;
      if (rawGap > maxBridgeCm) {
        // Air gap exceeds acoustic coupling bridge -> R = 0.999 drop-out!
        trans = 0.0;
        airDropCount++;
      } else if (rawGap > 0.02) {
        // Bridged by acoustic gel (Z_gel = 1.48 -> Z_tissue = 1.63)
        const frac = rawGap / maxBridgeCm;
        trans = useGel ? 0.996 * (1.0 - 0.16 * frac) : 0.65 * (1.0 - frac);
      }
      this._fpTrans[k] = trans;
      transSum += trans;
    }

    const airGapMm = +(maxGapCm * 10).toFixed(1);
    const airDropoutPct = Math.round((airDropCount / N_FP) * 100);
    const contactRatio01 = clamp(transSum / N_FP, 0.0, 1.0);

    const landmark = this.getAnatomicalLandmarkAt(curSample.theta, curSample.y, cT);
    const nearbyWindow = this.detectNearbyWindow(curSample.theta, curSample.y, cT);
    const phaseStage =
      nearbyWindow && nearbyWindow.inWindow && !cT.boneBlocked && airDropoutPct < 20
        ? "afinar"
        : "posicionar";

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
        tangentTheta: curSample.tangentTheta,
        tangentY: curSample.tangentY,
        theta: curSample.theta,
        y: curSample.y,
        effectiveIndentCm,
        maxAllowedIndentCm,
        boneClearanceCm: minBoneClearance,
        tissueType: cT.type,
        tissueLabel: cT.label,
        landmark,
        nearbyWindow,
        phaseStage,
        useGel,
        airDropoutPct,
        footprintGapsCm: this._fpGaps,
        footprintTrans: this._fpTrans,
        footprintBone: this._fpBone,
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
  applySkinPhysics(skinStructure, contact, insp01 = 0, skipNormals = false) {
    if (!skinStructure || !skinStructure.restPositions || !skinStructure.mesh) return;
    const indentCm = contact ? contact.effectiveIndentCm : 0;
    // EC-14: 128 pasos de cuantización (sincronizado con tórax/diafragma) + inlining zero-GC + normales solo si cambia indentación
    const qInsp = insp01 < 0.002 ? 0 : Math.round(insp01 * 128) / 128;
    const qIndent = indentCm < 0.004 || !contact ? 0 : Math.round(indentCm * 100) / 100;
    const sp = contact?.surfacePoint || [0, 0, 8];
    const indentSig = qIndent > 0
      ? `${qIndent}|${Math.round(sp[0] * 10)},${Math.round(sp[1] * 10)},${Math.round(sp[2] * 10)}`
      : "0";
    const sig = `${qInsp}|${indentSig}`;
    if (skinStructure._lastSkinPhysSig === sig) return;
    const indentChanged = skinStructure._lastSkinIndentSig !== indentSig;
    skinStructure._lastSkinPhysSig = sig;
    skinStructure._lastSkinIndentSig = indentSig;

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
    const invSigmaSq = 1 / sigmaSq;
    const maxDistSq = sigmaSq * 4.5;
    const kLat = 0.85 * qInsp;
    const kY = 0.55 * qInsp;
    const kZ = 0.72 * qInsp;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    for (let i = 0; i < rest.length; i += 3) {
      let x = rest[i];
      let y = rest[i + 1];
      let z = rest[i + 2];

      if (needsResp) {
        // Inline zero-GC de computeThoraxRespDelta (evita 5.734 asignaciones de array por frame)
        const antRaw = (z + 8.5) * (1 / 16.5);
        const antW = antRaw < 0 ? 0 : antRaw > 1 ? 1 : antRaw;
        const lowRaw = (4.0 - y) * (1 / 14.0);
        const lowW = lowRaw < 0 ? 0 : lowRaw > 1 ? 1 : lowRaw;
        const absX = x < 0 ? -x : x;
        const latMag = absX > 12.0 ? 1.0 : absX * (1 / 12.0);
        const ribRaw = (absX - 1.5) * (1 / 8.5);
        const ribW = ribRaw < 0 ? 0 : ribRaw > 1 ? 1 : ribRaw;
        const blend = 1 - ribW + ribW * antW;
        x += (x < 0 ? -1 : x > 0 ? 1 : 0) * latMag * ribW * (0.45 + 0.55 * lowW) * kLat * antW;
        y += kY * blend;
        z += kZ * (0.65 + 0.35 * lowW) * blend;
      }

      if (needsIndent) {
        const rx = x - spX;
        const ry = y - spY;
        const rz = z - spZ;
        const distSq = rx * rx + ry * ry + rz * rz;
        if (distSq < maxDistSq) {
          const w = Math.exp(-distSq * invSigmaSq);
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

    // Recalcular normales solo cuando cambia la indentación local y no se está arrastrando activamente (EC-16)
    if (needsIndent && indentChanged && !skipNormals) {
      skinStructure.mesh.normals = computeVertexNormals(out, skinStructure.mesh.indices);
      skinStructure.mesh._normalsDirty = true;
    } else if (!needsIndent && indentChanged && skinStructure._restNormals) {
      skinStructure.mesh.normals.set(skinStructure._restNormals);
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

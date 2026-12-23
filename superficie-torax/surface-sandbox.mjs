/**
 * Parametric Surface Sandbox Field (`superficie-torax/surface-sandbox.mjs`)
 *
 * Unified analytical surface-geometry, 3D mesh builder, camera raycast, and 9-point
 * transducer physical coupling engine for practicing probe mechanics across
 * diverse surface topologies:
 *   1. `flat`     — Plana (phantom acústico plano uniforme)
 *   2. `wavy`     — Ondulada (2 prominencias costales rígidas + surco blando central)
 *   3. `cylinder` — Cilíndrica (curvatura circular en 1 eje tipo extremidad)
 *   4. `dome`     — Cúpula / Esférica (doble curvatura simultánea en X e Y)
 *
 * Exposes the same `solveProbeOnSurface` & `raycastFromCamera` contact contract as
 * `ThoraxSurfaceField` so 1:1 direct gliding, 9-point air/gel drop-out, bone stops,
 * 3D contact halo, and tactile footprint strip work seamlessly on every surface.
 */

import { computeBounds, computeVertexNormals } from "../lib/decode-atlas.mjs?v=20261220k";

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale3 = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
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

function rotateAroundAxis(v, axis, rad) {
  const u = norm3(axis);
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const d = dot3(u, v);
  const cr = cross3(u, v);
  return [
    v[0] * c + cr[0] * s + u[0] * d * (1 - c),
    v[1] * c + cr[1] * s + u[1] * d * (1 - c),
    v[2] * c + cr[2] * s + u[2] * d * (1 - c),
  ];
}

function rotateBasisFromTo(vec, fromN, toN) {
  const f = norm3(fromN);
  const t = norm3(toN);
  const d = clamp(dot3(f, t), -1, 1);
  if (d > 0.99995) return vec;
  const ax = cross3(f, t);
  const axLen = Math.hypot(ax[0], ax[1], ax[2]);
  if (axLen < 1e-6) return vec;
  return rotateAroundAxis(vec, [ax[0] / axLen, ax[1] / axLen, ax[2] / axLen], Math.acos(d));
}

export const SANDBOX_SURFACE_CATALOG = {
  flat: {
    id: "flat",
    label: "Plana",
    shortLabel: "Plana",
    desc: "Superficie acústica plana uniforme · Ideal para aislar Tilt, Rock, Rotate y Compress con 100% contacto base.",
    uMin: -8.6,
    uMax: 8.6,
    vMin: -7.6,
    vMax: 7.6,
    startU: 0,
    startV: 0,
    cam: { yaw: 0.34, pitch: 0.42, distance: 24.5, target: [0, 0, 3.8] },
  },
  wavy: {
    id: "wavy",
    label: "Ondulada (2 Lomas)",
    shortLabel: "Ondulada",
    desc: "Relieve continuo con 2 crestas rígidas tipo costilla (x = ±2.9 cm) y surco blando central · Ideal para probar Gel vs Aire y tope óseo.",
    uMin: -8.4,
    uMax: 8.4,
    vMin: -7.4,
    vMax: 7.4,
    startU: 0,
    startV: 0,
    cam: { yaw: 0.38, pitch: 0.38, distance: 25.0, target: [0, 0, 4.0] },
  },
  cylinder: {
    id: "cylinder",
    label: "Cilíndrica (1 Eje)",
    shortLabel: "Cilíndrica",
    desc: "Curvatura circular constante tipo antebrazo/cuello (R = 5.4 cm) · Entrena seguimiento continuo de normal y desacoplamiento en bordes.",
    uMin: -7.0,
    uMax: 7.0,
    vMin: -8.6,
    vMax: 8.6,
    startU: 0,
    startV: 0,
    cam: { yaw: 0.42, pitch: 0.28, distance: 25.5, target: [0, 0, 1.8] },
  },
  dome: {
    id: "dome",
    label: "Cúpula (Doble Curva)",
    shortLabel: "Cúpula",
    desc: "Superficie esférica curva en X e Y simultáneamente (R = 11 cm) · Exige pivotar en contacto y usar Gel o Compresión para sellar bordes.",
    uMin: -6.8,
    uMax: 6.8,
    vMin: -6.8,
    vMax: 6.8,
    startU: 0,
    startV: 0,
    cam: { yaw: 0.36, pitch: 0.36, distance: 25.5, target: [0, 0, 2.8] },
  },
  inclined: {
    id: "inclined",
    label: "Inclinado (15°)",
    shortLabel: "Inclinado",
    desc: "Plano inclinado 15° · Entrena alineación automática con normal inclinada y compensación de ángulo de incidencia.",
    uMin: -8.6,
    uMax: 8.6,
    vMin: -7.4,
    vMax: 7.4,
    startU: 0,
    startV: 0,
    cam: { yaw: 0.38, pitch: 0.36, distance: 25.0, target: [0, 0, 3.8] },
  },
  ribs: {
    id: "ribs",
    label: "Costillas (Intercostal)",
    shortLabel: "Costillas",
    desc: "Pared torácica con 4 costillas rígidas y espacios intercostales blandos · Ideal para ventanas acústicas y sombra posterior.",
    uMin: -8.4,
    uMax: 8.4,
    vMin: -7.4,
    vMax: 7.4,
    startU: 0,
    startV: 0,
    cam: { yaw: 0.36, pitch: 0.38, distance: 25.2, target: [0, 0, 4.0] },
  },
  saddle: {
    id: "saddle",
    label: "Silla (Procedural)",
    shortLabel: "Silla",
    desc: "Silla de montar hiperbólica (convexa en U, cóncava en V) · Exige combinar Rock + Tilt para mantener acoplamiento.",
    uMin: -7.8,
    uMax: 7.8,
    vMin: -7.0,
    vMax: 7.0,
    startU: 0,
    startV: 0,
    cam: { yaw: 0.40, pitch: 0.36, distance: 25.2, target: [0, 0, 3.6] },
  },
  fossa: {
    id: "fossa",
    label: "Fosa (Cóncava)",
    shortLabel: "Fosa",
    desc: "Fosa cóncava en ambos ejes (tipo fosa supraclavicular/axilar) · Pone a prueba el puenteo con Gel y angulación en depresión.",
    uMin: -7.6,
    uMax: 7.6,
    vMin: -7.0,
    vMax: 7.0,
    startU: 0,
    startV: 0,
    cam: { yaw: 0.36, pitch: 0.40, distance: 25.0, target: [0, 0, 3.6] },
  },
  ridge: {
    id: "ridge",
    label: "Reborde (Subcostal)",
    shortLabel: "Reborde",
    desc: "Escalón/reborde costal óseo superior + pared abdominal blanda inferior · Simula abordaje subcostal con angulación cefálica.",
    uMin: -8.2,
    uMax: 8.2,
    vMin: -7.2,
    vMax: 7.2,
    startU: 0,
    startV: -1.4,
    cam: { yaw: 0.40, pitch: 0.36, distance: 25.2, target: [0, 0, 3.8] },
  },
  cone: {
    id: "cone",
    label: "Cono (Anatómico)",
    shortLabel: "Cono",
    desc: "Superficie cónica de radio variable (tipo antebrazo distal/cuello) · Entrena Slide + Rotate 90° con radio cambiante.",
    uMin: -7.2,
    uMax: 7.2,
    vMin: -7.6,
    vMax: 7.6,
    startU: 0,
    startV: 0,
    cam: { yaw: 0.42, pitch: 0.32, distance: 25.5, target: [0, 0, 2.4] },
  },
};

function buildCylinderMesh(xCenter, yHalf, zCenter, rx, rz, segs = 24) {
  const pos = [];
  const idx = [];
  for (let iy = 0; iy <= 1; iy++) {
    const y = iy === 0 ? -yHalf : yHalf;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pos.push(xCenter + Math.cos(a) * rx, y, zCenter + Math.sin(a) * rz);
    }
  }
  const stride = segs + 1;
  for (let i = 0; i < segs; i++) {
    const a = i;
    const b = i + 1;
    const c = stride + i;
    const d = stride + i + 1;
    idx.push(a, c, b, b, c, d);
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

export class ParametricSurfaceField {
  constructor(kind = "flat") {
    this.kind = SANDBOX_SURFACE_CATALOG[kind] ? kind : "flat";
    this.spec = SANDBOX_SURFACE_CATALOG[this.kind];
    this.proc = { reliefAmp: 1.0, curvatureScale: 1.0, stiffness: 1.0 };
    this._fpGaps = new Float32Array(9);
    this._fpTrans = new Float32Array(9);
    this._fpBone = new Float32Array(9);
  }

  /** Actualiza parámetros procedurales de relieve, curvatura y rigidez tisular. */
  setProceduralParams({ reliefAmp = 1.0, curvatureScale = 1.0, stiffness = 1.0 } = {}) {
    const nextR = clamp(Number.isFinite(reliefAmp) ? reliefAmp : 1.0, 0.35, 1.9);
    const nextC = clamp(Number.isFinite(curvatureScale) ? curvatureScale : 1.0, 0.55, 1.7);
    const nextS = clamp(Number.isFinite(stiffness) ? stiffness : 1.0, 0.45, 2.0);
    const changed =
      Math.abs(nextR - this.proc.reliefAmp) > 0.004 ||
      Math.abs(nextC - this.proc.curvatureScale) > 0.004 ||
      Math.abs(nextS - this.proc.stiffness) > 0.004;
    this.proc.reliefAmp = nextR;
    this.proc.curvatureScale = nextC;
    this.proc.stiffness = nextS;
    return changed;
  }

  /**
   * Height / 3D surface evaluation at canonical surface coordinates (u, v) in cm:
   *  - flat/wavy: u = x, v = y
   *  - cylinder:  u = arc-length theta * R, v = y
   *  - dome:      u = x, v = y on spherical cap z = z0 + sqrt(R^2 - u^2 - v^2)
   */
  _surfacePoint(u, v) {
    const rAmp = this.proc?.reliefAmp ?? 1.0;
    const cScale = this.proc?.curvatureScale ?? 1.0;
    if (this.kind === "flat") {
      const microWave = Math.abs(rAmp - 1.0) > 0.05 ? (rAmp - 1.0) * 0.28 * Math.sin(u * 0.65) : 0;
      return [u, v, 5.6 + microWave];
    }
    if (this.kind === "wavy") {
      const gL = Math.exp(-Math.pow((u + 2.9) / 1.38, 2));
      const gR = Math.exp(-Math.pow((u - 2.9) / 1.38, 2));
      const baseCurve = -0.011 * u * u - 0.005 * v * v;
      const z = 5.45 + baseCurve + 0.88 * rAmp * (gL + gR);
      return [u, v, z];
    }
    if (this.kind === "cylinder") {
      const R = clamp(5.4 / cScale, 3.2, 9.5);
      const cz = 5.6 - R;
      const th = clamp(u / R, -1.34, 1.34);
      return [Math.sin(th) * R, v, cz + Math.cos(th) * R];
    }
    if (this.kind === "inclined") {
      const slope = Math.tan((15 * Math.PI) / 180) * cScale;
      return [u, v, 5.4 + u * slope];
    }
    if (this.kind === "ribs") {
      const ribYs = [-4.5, -1.5, 1.5, 4.5];
      let ridge = 0;
      for (const ry of ribYs) {
        ridge += Math.exp(-Math.pow((v - ry) / 0.62, 2));
      }
      const baseCurve = -0.012 * u * u - 0.004 * v * v;
      return [u, v, 5.35 + baseCurve + 0.56 * rAmp * ridge];
    }
    if (this.kind === "saddle") {
      const z = 5.45 + (-0.036 * u * u + 0.032 * v * v) * cScale;
      return [u, v, z];
    }
    if (this.kind === "fossa") {
      const r2 = u * u + v * v;
      const z = 5.85 - 1.35 * cScale * Math.exp(-r2 / 14.5);
      return [u, v, z];
    }
    if (this.kind === "ridge") {
      const step = 0.5 * (1 + Math.tanh((v - 0.6) / 1.05));
      const ribCrest = Math.exp(-Math.pow((v - 1.6) / 0.85, 2));
      const z = 4.95 + 1.15 * rAmp * step + 0.42 * rAmp * ribCrest - 0.008 * u * u;
      return [u, v, z];
    }
    if (this.kind === "cone") {
      const R = clamp((5.8 - 0.24 * v) / cScale, 2.6, 9.0);
      const cz = 5.6 - R;
      const th = clamp(u / R, -1.28, 1.28);
      return [Math.sin(th) * R, v, cz + Math.cos(th) * R];
    }
    // dome
    const R = clamp(11.2 / cScale, 7.2, 18.0);
    const cz = 5.8 - R;
    const r2 = u * u + v * v;
    const maxR = Math.min(7.4, R * 0.90);
    const scale = r2 > maxR * maxR ? maxR / Math.sqrt(r2) : 1;
    const x = u * scale;
    const y = v * scale;
    const z = cz + Math.sqrt(Math.max(4.0, R * R - x * x - y * y));
    return [x, y, z];
  }

  classifyTissueAt(u, v) {
    const stiff = this.proc?.stiffness ?? 1.0;
    const invStiff = 1 / Math.max(0.45, stiff);
    if (this.kind === "wavy") {
      const dRidge = Math.min(Math.abs(u + 2.9), Math.abs(u - 2.9));
      const boneCov = Math.exp(-Math.pow(dRidge / 0.82, 2));
      if (boneCov > 0.56) {
        return {
          type: "rib",
          label: "Cresta rígida (tipo costilla)",
          boneCoverage: boneCov,
          boneBlocked: true,
          boneClearanceCm: 0.36,
          maxCompressCm: 0.20 * invStiff,
          acousticWindowQuality01: 0.22,
          shortTag: u < 0 ? "Cresta Izq. (Rígida)" : "Cresta Der. (Rígida)",
        };
      }
      const inValley = Math.abs(u) < 1.8;
      return {
        type: "intercostal",
        label: inValley ? "Surco central blando" : "Tejido blando lateral",
        boneCoverage: boneCov * 0.4,
        boneBlocked: false,
        boneClearanceCm: 1.6,
        maxCompressCm: 0.85 * invStiff,
        acousticWindowQuality01: inValley ? 0.96 : 0.84,
        shortTag: inValley ? "Surco Central (Ventana)" : "Flanco Blando",
      };
    }
    if (this.kind === "cylinder") {
      const absU = Math.abs(u);
      return {
        type: "intercostal",
        label: absU < 2.2 ? "Cara anterior cilíndrica" : "Curvatura lateral cilíndrica",
        boneCoverage: 0,
        boneBlocked: false,
        boneClearanceCm: 2.2,
        maxCompressCm: 0.72 * invStiff,
        acousticWindowQuality01: 0.92,
        shortTag: `Cilindro (arco ${u >= 0 ? "+" : ""}${u.toFixed(1)} cm)`,
      };
    }
    if (this.kind === "ribs") {
      const ribYs = [-4.5, -1.5, 1.5, 4.5];
      let dMin = 99;
      for (const ry of ribYs) dMin = Math.min(dMin, Math.abs(v - ry));
      const boneCov = Math.exp(-Math.pow(dMin / 0.54, 2));
      if (boneCov > 0.55) {
        return {
          type: "rib",
          label: "Arco costal rígido",
          boneCoverage: boneCov,
          boneBlocked: true,
          boneClearanceCm: 0.34,
          maxCompressCm: 0.18 * invStiff,
          acousticWindowQuality01: 0.20,
          shortTag: "Costilla (Tope óseo)",
        };
      }
      return {
        type: "intercostal",
        label: "Espacio intercostal blando",
        boneCoverage: boneCov * 0.35,
        boneBlocked: false,
        boneClearanceCm: 1.8,
        maxCompressCm: 0.82 * invStiff,
        acousticWindowQuality01: 0.96,
        shortTag: "Espacio Intercostal",
      };
    }
    if (this.kind === "ridge") {
      const boneCov = Math.exp(-Math.pow((v - 1.6) / 0.85, 2));
      if (v > 0.9 && boneCov > 0.52) {
        return {
          type: "rib",
          label: "Reborde costal óseo",
          boneCoverage: boneCov,
          boneBlocked: true,
          boneClearanceCm: 0.36,
          maxCompressCm: 0.22 * invStiff,
          acousticWindowQuality01: 0.24,
          shortTag: "Reborde Costal",
        };
      }
      return {
        type: "intercostal",
        label: v <= 0.6 ? "Pared subcostal blanda" : "Tejido superior",
        boneCoverage: boneCov * 0.3,
        boneBlocked: false,
        boneClearanceCm: 2.0,
        maxCompressCm: 0.90 * invStiff,
        acousticWindowQuality01: v <= 0.6 ? 0.96 : 0.78,
        shortTag: v <= 0.6 ? "Ventana Subcostal" : "Plano Superior",
      };
    }
    if (this.kind === "dome") {
      const r = Math.hypot(u, v);
      return {
        type: "intercostal",
        label: r < 2.2 ? "Ápice de cúpula" : "Pendiente esférica (2 ejes)",
        boneCoverage: 0,
        boneBlocked: false,
        boneClearanceCm: 2.2,
        maxCompressCm: 0.74 * invStiff,
        acousticWindowQuality01: 0.92,
        shortTag: `Cúpula (r = ${r.toFixed(1)} cm)`,
      };
    }
    return {
      type: "intercostal",
      label: "Superficie plana uniforme",
      boneCoverage: 0,
      boneBlocked: false,
      boneClearanceCm: 2.5,
      maxCompressCm: 0.78 * invStiff,
      acousticWindowQuality01: 0.98,
      shortTag: `Plano (${u.toFixed(1)}, ${v.toFixed(1)} cm)`,
    };
  }

  evaluateAt(u, v) {
    const uC = clamp(u, this.spec.uMin, this.spec.uMax);
    const vC = clamp(v, this.spec.vMin, this.spec.vMax);
    const du = 0.14;
    const dv = 0.14;
    const point = this._surfacePoint(uC, vC);
    const pU1 = this._surfacePoint(clamp(uC - du, this.spec.uMin, this.spec.uMax), vC);
    const pU2 = this._surfacePoint(clamp(uC + du, this.spec.uMin, this.spec.uMax), vC);
    const pV1 = this._surfacePoint(uC, clamp(vC - dv, this.spec.vMin, this.spec.vMax));
    const pV2 = this._surfacePoint(uC, clamp(vC + dv, this.spec.vMin, this.spec.vMax));

    const tangentU = norm3(sub3(pU2, pU1)); // +X / +Left
    const tangentV = norm3(sub3(pV2, pV1)); // +Y / +Superior
    let normal = norm3(cross3(tangentU, tangentV)); // +Z outward
    if (normal[2] < 0) normal = [-normal[0], -normal[1], -normal[2]];

    const tissue = this.classifyTissueAt(uC, vC);
    return { point, normal, tangentU, tangentV, u: uC, v: vC, tissue };
  }

  projectPoint(worldPt) {
    let u = worldPt[0];
    let v = worldPt[1];
    if (this.kind === "cylinder") {
      const R = 5.4;
      const cz = 0.2;
      const th = clamp(Math.atan2(worldPt[0], worldPt[2] - cz), -1.34, 1.34);
      u = th * R;
      v = worldPt[1];
    }
    u = clamp(u, this.spec.uMin, this.spec.uMax);
    v = clamp(v, this.spec.vMin, this.spec.vMax);

    let sample = this.evaluateAt(u, v);
    for (let iter = 0; iter < 3; iter++) {
      const diff = sub3(worldPt, sample.point);
      u = clamp(u + dot3(diff, sample.tangentU), this.spec.uMin, this.spec.uMax);
      v = clamp(v + dot3(diff, sample.tangentV), this.spec.vMin, this.spec.vMax);
      sample = this.evaluateAt(u, v);
    }
    const signedDistanceCm = dot3(sub3(worldPt, sample.point), sample.normal);
    return { ...sample, signedDistanceCm };
  }

  raycastFromCamera(origin, dir) {
    const uDir = norm3(dir);
    let prevT = 0.5;
    let prevP = add3(origin, scale3(uDir, prevT));
    let prevSd = this.projectPoint(prevP).signedDistanceCm;

    for (let t = 1.1; t <= 72; t += 0.55) {
      const p = add3(origin, scale3(uDir, t));
      const sd = this.projectPoint(p).signedDistanceCm;
      if (prevSd >= 0 && sd <= 0) {
        let lo = prevT;
        let hi = t;
        for (let b = 0; b < 9; b++) {
          const mid = 0.5 * (lo + hi);
          const mSd = this.projectPoint(add3(origin, scale3(uDir, mid))).signedDistanceCm;
          if (mSd >= 0) lo = mid;
          else hi = mid;
        }
        const hitT = 0.5 * (lo + hi);
        const hitPt = add3(origin, scale3(uDir, hitT));
        const proj = this.projectPoint(hitPt);
        // Reject hits outside valid surface bounds
        if (Math.hypot(hitPt[0] - proj.point[0], hitPt[1] - proj.point[1], hitPt[2] - proj.point[2]) > 0.65) {
          prevT = t;
          prevSd = sd;
          continue;
        }
        return { t: hitT, ...proj };
      }
      prevT = t;
      prevSd = sd;
    }
    return null;
  }

  getDefaultBasePose() {
    const s = this.evaluateAt(this.spec.startU, this.spec.startV);
    const origin = add3(s.point, scale3(s.normal, 0.04));
    const beamDir = [-s.normal[0], -s.normal[1], -s.normal[2]];
    const markDir = norm3([-s.tangentU[0], -s.tangentU[1], -s.tangentU[2]]); // Notch toward -X (right of patient / left screen)
    const planeNormal = norm3(cross3(beamDir, markDir));
    return { origin, beamDir, markDir, planeNormal };
  }

  solveProbeOnSurface(basePose, moves, probeSpec, opts = null) {
    const useGel = opts?.useGel !== false;
    const slideX = moves.slideX || 0;
    const slideY = moves.slideY || 0;
    const compress01 = clamp((moves.compress || 0) / 100, 0, 1);
    const rotationDeg = moves.rotate || 0;
    const tiltDeg = moves.tilt || 0;
    const rockDeg = moves.rock || 0;

    let curSample = this.projectPoint(basePose.origin);
    let curBeam = norm3(basePose.beamDir);
    let curMark = norm3(sub3(basePose.markDir, scale3(curBeam, dot3(basePose.markDir, curBeam))));
    let curPlaneN = norm3(cross3(curBeam, curMark));

    const totalSlide = Math.hypot(slideX, slideY);
    if (totalSlide > 1e-4) {
      const steps = Math.max(2, Math.min(28, Math.ceil(totalSlide / 0.4)));
      const du = slideX / steps;
      const dv = slideY / steps;
      let u = curSample.u;
      let v = curSample.v;
      for (let s = 0; s < steps; s++) {
        const prevN = curSample.normal;
        u = clamp(u + du, this.spec.uMin + 0.35, this.spec.uMax - 0.35);
        v = clamp(v + dv, this.spec.vMin + 0.35, this.spec.vMax - 0.35);
        const nextSample = this.evaluateAt(u, v);
        curBeam = norm3(rotateBasisFromTo(curBeam, prevN, nextSample.normal));
        curMark = norm3(rotateBasisFromTo(curMark, prevN, nextSample.normal));
        curPlaneN = norm3(cross3(curBeam, curMark));
        curSample = nextSample;
      }
    }

    // Apply Rotate -> Tilt -> Rock around the seated contact point
    let beamDir = curBeam;
    let markDir = curMark;
    let planeNormal = curPlaneN;

    if (Math.abs(rotationDeg) > 1e-4) {
      const rad = (rotationDeg * Math.PI) / 180;
      markDir = norm3(rotateAroundAxis(markDir, beamDir, rad));
      planeNormal = norm3(cross3(beamDir, markDir));
    }
    if (Math.abs(tiltDeg) > 1e-4) {
      const rad = (tiltDeg * Math.PI) / 180;
      beamDir = norm3(rotateAroundAxis(beamDir, markDir, rad));
      planeNormal = norm3(cross3(beamDir, markDir));
    }
    if (Math.abs(rockDeg) > 1e-4) {
      const rad = (rockDeg * Math.PI) / 180;
      beamDir = norm3(rotateAroundAxis(beamDir, planeNormal, rad));
      markDir = norm3(rotateAroundAxis(markDir, planeNormal, rad));
    }

    // Prevent beam flipping above skin plane
    const inwardDot = dot3(beamDir, curSample.normal);
    if (inwardDot > -0.14) {
      const push = inwardDot + 0.14;
      beamDir = norm3(sub3(beamDir, scale3(curSample.normal, push)));
      markDir = norm3(sub3(markDir, scale3(beamDir, dot3(markDir, beamDir))));
      planeNormal = norm3(cross3(beamDir, markDir));
    }

    const halfFoot = Math.max(0.85, (probeSpec?.footprintWidthCm || 3.4) * 0.45);
    const cT = curSample.tissue;
    const requestedIndentCm = compress01 * 0.78;
    const effectiveIndentCm = Math.min(requestedIndentCm, cT.maxCompressCm);
    const hitBoneStop = compress01 > 0.25 && requestedIndentCm > cT.maxCompressCm + 0.03 && cT.boneBlocked;

    let finalOrigin = add3(curSample.point, scale3(curSample.normal, 0.04 - effectiveIndentCm));

    // Anti-penetration guard on lens edges
    const lProj = this.projectPoint(add3(finalOrigin, scale3(markDir, -halfFoot)));
    const rProj = this.projectPoint(add3(finalOrigin, scale3(markDir, halfFoot)));
    const maxPenL = -(lProj.tissue.boneBlocked ? 0.18 : 0.78);
    const maxPenR = -(rProj.tissue.boneBlocked ? 0.18 : 0.78);
    let liftOut = 0;
    if (lProj.signedDistanceCm < maxPenL) liftOut = Math.max(liftOut, maxPenL - lProj.signedDistanceCm);
    if (rProj.signedDistanceCm < maxPenR) liftOut = Math.max(liftOut, maxPenR - rProj.signedDistanceCm);
    if (liftOut > 0.002) {
      finalOrigin = add3(finalOrigin, scale3(curSample.normal, liftOut));
    }

    // 9-point physical coupling aperture profile
    const N_FP = 9;
    const maxBridgeCm = useGel ? 0.35 : 0.045;
    let maxGapCm = 0;
    let airDropCount = 0;
    let transSum = 0;
    for (let k = 0; k < N_FP; k++) {
      const uF = (k / (N_FP - 1)) * 2 - 1;
      const pt = [
        finalOrigin[0] + markDir[0] * (uF * halfFoot),
        finalOrigin[1] + markDir[1] * (uF * halfFoot),
        finalOrigin[2] + markDir[2] * (uF * halfFoot),
      ];
      const pr = this.projectPoint(pt);
      const indentRelief = effectiveIndentCm * (1 - 0.55 * uF * uF);
      const rawGap = Math.max(0, pr.signedDistanceCm - 0.04 - indentRelief * 0.35);
      this._fpGaps[k] = rawGap;
      this._fpBone[k] = pr.tissue.boneCoverage;
      if (rawGap > maxGapCm) maxGapCm = rawGap;

      let trans = 1.0;
      if (rawGap > maxBridgeCm) {
        trans = 0.0;
        airDropCount++;
      } else if (rawGap > 0.02) {
        const frac = rawGap / maxBridgeCm;
        trans = useGel ? 0.996 * (1.0 - 0.16 * frac) : 0.65 * (1.0 - frac);
      }
      this._fpTrans[k] = trans;
      transSum += trans;
    }

    const airDropoutPct = Math.round((airDropCount / N_FP) * 100);
    const contactRatio01 = clamp(transSum / N_FP, 0, 1);

    return {
      pose: { origin: finalOrigin, beamDir, markDir, planeNormal },
      contact: {
        surfacePoint: curSample.point,
        surfaceNormal: curSample.normal,
        u: curSample.u,
        v: curSample.v,
        effectiveIndentCm,
        maxAllowedIndentCm: cT.maxCompressCm,
        tissueType: cT.type,
        tissueLabel: cT.label,
        landmark: { shortTag: cT.shortTag, levelLabel: this.spec.label, horizLine: cT.label },
        nearbyWindow: null,
        phaseStage: airDropoutPct < 18 && !cT.boneBlocked ? "afinar" : "posicionar",
        boneBlocked: cT.boneBlocked,
        hitBoneStop,
        acousticWindowQuality01: cT.acousticWindowQuality01,
        contactRatio01,
        airGapMm: +(maxGapCm * 10).toFixed(1),
        airDropoutPct,
        useGel,
        footprintGapsCm: this._fpGaps,
        footprintTrans: this._fpTrans,
        footprintBone: this._fpBone,
      },
    };
  }

  /** Build crisp high-resolution volumetric 3D surface block (top + bottom + closed side walls) matching Estudio 3D. */
  buildSurfaceStructures() {
    const nu = 64;
    const nv = 48;
    const thick = this.kind === "flat" || this.kind === "inclined" ? 2.2 : 1.55;
    const positions = [];
    const indices = [];

    for (let layer = 0; layer < 2; layer++) {
      for (let j = 0; j <= nv; j++) {
        const v = this.spec.vMin + (j / nv) * (this.spec.vMax - this.spec.vMin);
        for (let i = 0; i <= nu; i++) {
          const u = this.spec.uMin + (i / nu) * (this.spec.uMax - this.spec.uMin);
          const ev = this.evaluateAt(u, v);
          const p = layer === 0 ? ev.point : sub3(ev.point, scale3(ev.normal, thick));
          positions.push(p[0], p[1], p[2]);
        }
      }
    }

    const stride = nu + 1;
    const layerVerts = (nu + 1) * (nv + 1);
    // Cara superior (piel/fantoma)
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = j * stride + i;
        const b = a + 1;
        const c = (j + 1) * stride + i;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }
    // Cara inferior (volumen sólido)
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = j * stride + i + layerVerts;
        const b = a + 1;
        const c = (j + 1) * stride + i + layerVerts;
        const d = c + 1;
        indices.push(a, d, b, a, c, d);
      }
    }
    // 4 paredes laterales cerradas (bloque anatómico sólido igual a Estudio 3D)
    // Borde frontal (j = 0) y trasero (j = nv)
    for (let i = 0; i < nu; i++) {
      const t0 = i;
      const t1 = i + 1;
      const b0 = t0 + layerVerts;
      const b1 = t1 + layerVerts;
      indices.push(t0, b0, b1, t0, b1, t1);

      const tf0 = nv * stride + i;
      const tf1 = tf0 + 1;
      const bf0 = tf0 + layerVerts;
      const bf1 = tf1 + layerVerts;
      indices.push(tf0, tf1, bf1, tf0, bf1, bf0);
    }
    // Borde izquierdo (i = 0) y derecho (i = nu)
    for (let j = 0; j < nv; j++) {
      const tl0 = j * stride;
      const tl1 = (j + 1) * stride;
      const bl0 = tl0 + layerVerts;
      const bl1 = tl1 + layerVerts;
      indices.push(tl0, tl1, bl1, tl0, bl1, bl0);

      const tr0 = j * stride + nu;
      const tr1 = (j + 1) * stride + nu;
      const br0 = tr0 + layerVerts;
      const br1 = tr1 + layerVerts;
      indices.push(tr0, br0, br1, tr0, br1, tr1);
    }

    const posArr = new Float32Array(positions);
    const idxArr = new Uint32Array(indices);
    const skinMesh = {
      positions: posArr,
      indices: idxArr,
      normals: computeVertexNormals(posArr, idxArr),
      bounds: computeBounds(posArr),
    };

    const colorByKind = {
      flat: [0.68, 0.78, 0.78],
      inclined: [0.72, 0.79, 0.75],
      wavy: [0.85, 0.74, 0.65],
      cylinder: [0.84, 0.72, 0.64],
      dome: [0.76, 0.78, 0.86],
      ribs: [0.84, 0.73, 0.64],
      saddle: [0.78, 0.76, 0.84],
      fossa: [0.74, 0.80, 0.82],
      ridge: [0.83, 0.74, 0.66],
      cone: [0.83, 0.73, 0.65],
    };

    const out = [
      {
        id: "skin",
        isSandboxSurface: true,
        sandboxPhysicsManaged: true,
        _topLayerVerts: layerVerts,
        name: `Superficie ${this.spec.label}`,
        shortLabel: this.spec.shortLabel,
        layer: "surface",
        color3D: colorByKind[this.kind] || [0.78, 0.74, 0.68],
        opacity3D: this.kind === "ribs" ? 0.68 : 0.80,
        echogenicity: 0.42,
        acousticImpedance: 0.42,
        acousticShadow: false,
        compressible: true,
        outlineScale: 0.50,
        shininess: 20,
        restPositions: new Float32Array(posArr),
        mesh: skinMesh,
      },
    ];

    // Add subsurface rigid acoustic ribs beneath the two ridges in `wavy` mode!
    if (this.kind === "wavy") {
      for (const side of [-1, 1]) {
        const ribMesh = buildCylinderMesh(side * 2.9, 6.8, 4.65, 0.72, 0.42, 24);
        out.push({
          id: side < 0 ? "sandbox_rib_l" : "sandbox_rib_r",
          name: side < 0 ? "Cresta Ósea Simulada (Izq.)" : "Cresta Ósea Simulada (Der.)",
          shortLabel: "Rib",
          layer: "surface",
          group: "bones",
          color3D: [0.92, 0.87, 0.76],
          opacity3D: 0.96,
          echogenicity: 0.96,
          acousticImpedance: 0.98,
          acousticShadow: true,
          compressible: false,
          outlineScale: 0.55,
          shininess: 28,
          restPositions: new Float32Array(ribMesh.positions),
          mesh: ribMesh,
        });
      }
    } else if (this.kind === "ribs") {
      const ribYs = [-4.5, -1.5, 1.5, 4.5];
      ribYs.forEach((ry, idxRib) => {
        // Horizontal rib bars along X at y = ry
        const pos = [];
        const idx = [];
        const segs = 22;
        const xHalf = 7.6;
        const rx = 0.44;
        const rz = 0.36;
        const zCenter = 4.68;
        for (let ix = 0; ix <= 1; ix++) {
          const x = ix === 0 ? -xHalf : xHalf;
          for (let i = 0; i <= segs; i++) {
            const a = (i / segs) * Math.PI * 2;
            pos.push(x, ry + Math.cos(a) * rx, zCenter + Math.sin(a) * rz);
          }
        }
        const st = segs + 1;
        for (let i = 0; i < segs; i++) {
          idx.push(i, i + 1, st + i, i + 1, st + i + 1, st + i);
        }
        const pArr = new Float32Array(pos);
        const iArr = new Uint32Array(idx);
        const ribMesh = {
          positions: pArr,
          indices: iArr,
          normals: computeVertexNormals(pArr, iArr),
          bounds: computeBounds(pArr),
        };
        out.push({
          id: `sandbox_rib_${idxRib}`,
          name: `Arco Costal ${idxRib + 1}`,
          shortLabel: `Costilla ${idxRib + 1}`,
          layer: "surface",
          group: "bones",
          color3D: [0.92, 0.87, 0.76],
          opacity3D: 0.96,
          echogenicity: 0.96,
          acousticImpedance: 0.98,
          acousticShadow: true,
          compressible: false,
          outlineScale: 0.55,
          shininess: 28,
          restPositions: new Float32Array(pArr),
          mesh: ribMesh,
        });
      });
    } else if (this.kind === "ridge") {
      // Reborde costal óseo superior horizontal a lo largo de X en y = 1.6 cm
      const pos = [];
      const idx = [];
      const segs = 22;
      const xHalf = 7.6;
      const ry = 1.6;
      for (let ix = 0; ix <= 1; ix++) {
        const x = ix === 0 ? -xHalf : xHalf;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          pos.push(x, ry + Math.cos(a) * 0.62, 5.45 + Math.sin(a) * 0.40);
        }
      }
      const st = segs + 1;
      for (let i = 0; i < segs; i++) {
        idx.push(i, i + 1, st + i, i + 1, st + i + 1, st + i);
      }
      const pArr = new Float32Array(pos);
      const iArr = new Uint32Array(idx);
      const ridgeMesh = {
        positions: pArr,
        indices: iArr,
        normals: computeVertexNormals(pArr, iArr),
        bounds: computeBounds(pArr),
      };
      out.push({
        id: "sandbox_ridge_bone",
        name: "Reborde Costal Óseo",
        shortLabel: "Reborde",
        layer: "surface",
        group: "bones",
        color3D: [0.92, 0.87, 0.76],
        opacity3D: 0.96,
        echogenicity: 0.96,
        acousticImpedance: 0.98,
        acousticShadow: true,
        compressible: false,
        outlineScale: 0.55,
        shininess: 28,
        restPositions: new Float32Array(pArr),
        mesh: ridgeMesh,
      });
    } else if (this.kind === "cylinder" || this.kind === "cone") {
      // Central bone shaft inside cylinder/cone to give anatomical reference depth
      const shaft = buildCylinderMesh(0, 7.6, 0.2, 1.35, 1.35, 24);
      out.push({
        id: "sandbox_core",
        name: "Eje Óseo Central",
        shortLabel: "Core",
        layer: "surface",
        group: "bones",
        color3D: [0.91, 0.86, 0.76],
        opacity3D: 0.95,
        echogenicity: 0.95,
        acousticImpedance: 0.98,
        acousticShadow: true,
        compressible: false,
        outlineScale: 0.52,
        shininess: 24,
        restPositions: new Float32Array(shaft.positions),
        mesh: shaft,
      });
    }

    return out;
  }

  /**
   * EC-19: Indentación elástica viva (zero-GC) sobre cualquiera de las 10 superficies HD
   * bajo la huella del transductor, respetando tope óseo rígido en crestas/costillas/reborde.
   */
  applySurfaceIndentation(skinStructure, contact, { skipNormals = false } = {}) {
    if (!skinStructure || !skinStructure.mesh || !skinStructure.restPositions) return;
    const indentCm = contact && Number.isFinite(contact.effectiveIndentCm) ? contact.effectiveIndentCm : 0;
    const qIndent = indentCm < 0.006 ? 0 : Math.round(indentCm * 100) / 100;
    const sp = contact?.surfacePoint || [0, 0, 5.5];
    const sn = contact?.surfaceNormal || [0, 0, 1];
    const sig = qIndent > 0
      ? `${qIndent}|${Math.round(sp[0] * 10)},${Math.round(sp[1] * 10)},${Math.round(sp[2] * 10)}|${skipNormals ? 0 : 1}`
      : "0";
    if (skinStructure._lastSandboxIndentSig === sig) return;
    skinStructure._lastSandboxIndentSig = sig;

    const rest = skinStructure.restPositions;
    const out = skinStructure.mesh.positions;
    if (!skinStructure._restNormals && skinStructure.mesh.normals) {
      skinStructure._restNormals = new Float32Array(skinStructure.mesh.normals);
    }

    if (qIndent <= 0) {
      if (skinStructure._wasSandboxIndented) {
        out.set(rest);
        if (skinStructure._restNormals) {
          skinStructure.mesh.normals.set(skinStructure._restNormals);
          skinStructure.mesh._normalsDirty = true;
        }
        skinStructure.mesh._gpuVersion = (skinStructure.mesh._gpuVersion || 0) + 1;
        skinStructure._wasSandboxIndented = false;
      }
      return;
    }

    const topVerts = skinStructure._topLayerVerts || Math.floor(rest.length / 6);
    const spX = sp[0], spY = sp[1], spZ = sp[2];
    const snX = sn[0], snY = sn[1], snZ = sn[2];
    const sigmaSq = 4.6;
    const invSigmaSq = 1 / sigmaSq;
    const maxDistSq = sigmaSq * 4.5;

    // Copiar capa superior y aplicar depresión elástica modulada por rigidez ósea local
    out.set(rest);
    const topFloats = Math.min(rest.length, topVerts * 3);
    for (let i = 0; i < topFloats; i += 3) {
      const x = rest[i], y = rest[i + 1], z = rest[i + 2];
      const rx = x - spX, ry = y - spY, rz = z - spZ;
      const distSq = rx * rx + ry * ry + rz * rz;
      if (distSq < maxDistSq) {
        let boneResist = 1.0;
        if (this.kind === "wavy") {
          const dRidge = Math.min(Math.abs(x + 2.9), Math.abs(x - 2.9));
          boneResist = 1.0 - 0.86 * Math.exp(-Math.pow(dRidge / 0.85, 2));
        } else if (this.kind === "ribs") {
          let dMin = 99;
          for (const ryRib of [-4.5, -1.5, 1.5, 4.5]) {
            const d = Math.abs(y - ryRib);
            if (d < dMin) dMin = d;
          }
          boneResist = 1.0 - 0.86 * Math.exp(-Math.pow(dMin / 0.56, 2));
        } else if (this.kind === "ridge" && y > 0.7) {
          boneResist = 1.0 - 0.84 * Math.exp(-Math.pow((y - 1.6) / 0.88, 2));
        }
        const d = qIndent * boneResist * Math.exp(-distSq * invSigmaSq);
        out[i] = x - snX * d;
        out[i + 1] = y - snY * d;
        out[i + 2] = z - snZ * d;
      }
    }

    if (!skipNormals) {
      skinStructure.mesh.normals = computeVertexNormals(out, skinStructure.mesh.indices);
      skinStructure.mesh._normalsDirty = true;
    }
    skinStructure.mesh._gpuVersion = (skinStructure.mesh._gpuVersion || 0) + 1;
    skinStructure._wasSandboxIndented = true;
  }
}

export function createSandboxSurfaceFields() {
  return {
    flat: new ParametricSurfaceField("flat"),
    inclined: new ParametricSurfaceField("inclined"),
    wavy: new ParametricSurfaceField("wavy"),
    cylinder: new ParametricSurfaceField("cylinder"),
    dome: new ParametricSurfaceField("dome"),
    ribs: new ParametricSurfaceField("ribs"),
    saddle: new ParametricSurfaceField("saddle"),
    fossa: new ParametricSurfaceField("fossa"),
    ridge: new ParametricSurfaceField("ridge"),
    cone: new ParametricSurfaceField("cone"),
  };
}

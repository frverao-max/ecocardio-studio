/**
 * Constructor 3D Anatómico y Esquelético de la Mano Biomecánica
 * (`objetos/mano-biomecanica/mano-mesh-builder.mjs`).
 *
 * Fase 2 (F2-03/F2-04): mejora visual anatómica y soporte de temas (`atlas` / `paper`)
 * manteniendo intactos los 22 huesos, pivotes y cinemática verificados en Fase 1.
 *
 * Genera drawItems compatibles con `Viewport3D` (WebGL2) en 3 modos educativos:
 *   - "skeleton" : Huesos anatómicos separados (Húmero, Cúbito azulado, Radio cian,
 *                  bloque carpiano, 5 Metacarpianos, 14 Falanges) + esferas articulares
 *                  (Hombro, Codo, Muñeca) coloreadas según semáforo ergonómico WRMSD.
 *   - "organic"  : Mano anatómica esculpida (puente carpiano/muñeca, palma, eminencias
 *                  tenar/hipotenar, 5 dedos con nudillos suaves y yemas, antebrazo
 *                  braquiorradial) + anillo de anclaje cutáneo.
 *   - "hybrid"   : Piel orgánica translúcida envolviendo el esqueleto articular vivo.
 */

import { computeBounds, computeVertexNormals } from "../../lib/decode-atlas.mjs?v=20261221f";
import {
  add3,
  sub3,
  scale3,
  cross3,
  norm3,
} from "../../superficies-base/surface-contract.mjs?v=20261221f";

import { CARPAL_BONES_LOCAL, RADIOCARPAL_MORPHOMETRY } from "./anatomia-y-rom.mjs?v=20261221mpro10";
import { computeFcoInternalSkeleton } from "./fco-hand-skin.mjs?v=20261222mpro40";
import { buildNetterHandForearmPieces } from "./piezas-anatomicas-netter.mjs?v=20261222mpro40";
import { buildNetterHandMuscles } from "./musculos-mano-netter.mjs?v=20261222mpro38";
import { buildNetterHandVesselsAndNerves } from "./vasos-mano-netter.mjs?v=20261222mpro39";

function finalizeMesh(posArr, idxArr) {
  const positions = new Float32Array(posArr);
  const indices = new Uint32Array(idxArr);
  return {
    positions,
    indices,
    normals: computeVertexNormals(positions, indices),
    bounds: computeBounds(positions),
    ephemeral: true,
  };
}

function appendSphere(pos, idx, center, radius, lat = 7, lon = 10) {
  const base = pos.length / 3;
  for (let i = 0; i <= lat; i++) {
    const th = (i / lat) * Math.PI;
    const st = Math.sin(th);
    const ct = Math.cos(th);
    for (let j = 0; j <= lon; j++) {
      const ph = (j / lon) * Math.PI * 2;
      pos.push(
        center[0] + radius * st * Math.cos(ph),
        center[1] + radius * ct,
        center[2] + radius * st * Math.sin(ph)
      );
    }
  }
  const stride = lon + 1;
  for (let i = 0; i < lat; i++) {
    for (let j = 0; j < lon; j++) {
      const a = base + i * stride + j;
      const b = a + stride;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
}

function appendEllipsoid(pos, idx, center, axX, axY, axZ, rx, ry, rz, lat = 8, lon = 12) {
  const base = pos.length / 3;
  for (let i = 0; i <= lat; i++) {
    const th = (i / lat) * Math.PI;
    const st = Math.sin(th);
    const ct = Math.cos(th);
    for (let j = 0; j <= lon; j++) {
      const ph = (j / lon) * Math.PI * 2;
      const lx = rx * st * Math.cos(ph);
      const ly = ry * ct;
      const lz = rz * st * Math.sin(ph);
      pos.push(
        center[0] + axX[0] * lx + axY[0] * ly + axZ[0] * lz,
        center[1] + axX[1] * lx + axY[1] * ly + axZ[1] * lz,
        center[2] + axX[2] * lx + axY[2] * ly + axZ[2] * lz
      );
    }
  }
  const stride = lon + 1;
  for (let i = 0; i < lat; i++) {
    for (let j = 0; j < lon; j++) {
      const a = base + i * stride + j;
      const b = a + stride;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
}

/** Lámina ungueal curva anatómica (M-PRO-37): arco transversal siguiendo la falange distal + espesor real. */
function appendCurvedNailPlate(pos, idx, center, xAx, yAx, zAx, halfW, halfL, thick = 0.052) {
  const cols = 6;
  const rows = 4;
  const stride = cols + 1;
  const topBase = pos.length / 3;
  const pushGrid = (zOff) => {
    for (let r = 0; r <= rows; r++) {
      const v = (r / rows) * 2 - 1; // -1 proximal (matriz/lúnula) -> +1 distal (borde libre)
      // Contorno ovalado suave (ligeramente más estrecho en matriz proximal y redondeado en borde libre)
      const taper = v < 0 ? (1 - 0.14 * v * v) : (1 - 0.22 * v * v);
      const longArch = -0.045 * halfL * v * v;
      for (let c = 0; c <= cols; c++) {
        const u = (c / cols) * 2 - 1; // -1 borde lateral -> +1 borde opuesto
        const lx = u * halfW * taper;
        const ly = v * halfL;
        const lz = zOff + longArch - 0.36 * halfW * u * u;
        pos.push(
          center[0] + xAx[0] * lx + yAx[0] * ly + zAx[0] * lz,
          center[1] + xAx[1] * lx + yAx[1] * ly + zAx[1] * lz,
          center[2] + xAx[2] * lx + yAx[2] * ly + zAx[2] * lz
        );
      }
    }
  };
  pushGrid(thick * 0.42);
  const botBase = pos.length / 3;
  pushGrid(-thick * 0.58);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = topBase + r * stride + c;
      const b = a + stride;
      idx.push(a, a + 1, b + 1, a, b + 1, b);
      const ba = botBase + r * stride + c;
      const bb = ba + stride;
      idx.push(ba, bb + 1, ba + 1, ba, bb, bb + 1);
    }
  }
  // Bordes laterales y distal/proximal cerrados
  for (let c = 0; c < cols; c++) {
    const t0 = topBase + c; const t1 = t0 + 1;
    const b0 = botBase + c; const b1 = b0 + 1;
    idx.push(t0, b0, b1, t0, b1, t1);
    const td0 = topBase + rows * stride + c; const td1 = td0 + 1;
    const bd0 = botBase + rows * stride + c; const bd1 = bd0 + 1;
    idx.push(td0, td1, bd1, td0, bd1, bd0);
  }
  for (let r = 0; r < rows; r++) {
    const tl0 = topBase + r * stride; const tl1 = tl0 + stride;
    const bl0 = botBase + r * stride; const bl1 = bl0 + stride;
    idx.push(tl0, tl1, bl1, tl0, bl1, bl0);
    const tr0 = topBase + r * stride + cols; const tr1 = tr0 + stride;
    const br0 = botBase + r * stride + cols; const br1 = br0 + stride;
    idx.push(tr0, br0, br1, tr0, br1, tr1);
  }
}

/** Hueso anatómico con epífisis bicondilares redondeadas y cúpula distal/ungueal (M-PRO-29: cero tapas planas). */
function appendBoneSegment(pos, idx, a, b, rA, rB, segs = 10, refAxis = null, isDistal = false) {
  const dir = sub3(b, a);
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  if (len < 1e-4) return;
  const t = scale3(dir, 1 / len);
  let u = null;
  if (refAxis) {
    const rProj = sub3(refAxis, scale3(t, refAxis[0] * t[0] + refAxis[1] * t[1] + refAxis[2] * t[2]));
    const rLen = Math.hypot(rProj[0], rProj[1], rProj[2]);
    if (rLen > 1e-3) u = norm3(cross3(t, scale3(rProj, 1 / rLen)));
  }
  if (!u) {
    const up = Math.abs(t[1]) < 0.88 ? [0, 1, 0] : [1, 0, 0];
    u = norm3(cross3(t, up));
  }
  const v = norm3(cross3(u, t));

  // Perfil anatómico: base proximal redondeada → diáfisis estilizada → cabeza distal / tuberosidad ungueal redondeada
  const rings = isDistal
    ? [
        { frac: 0.00, r: rA * 0.56, flatV: 0.88 },
        { frac: 0.06, r: rA * 0.96, flatV: 0.88 },
        { frac: 0.18, r: rA * 0.98, flatV: 0.86 },
        { frac: 0.52, r: (rA + rB) * 0.37, flatV: 0.84 },
        { frac: 0.82, r: rB * 0.86, flatV: 0.80 },
        { frac: 0.94, r: rB * 0.68, flatV: 0.76 },
        { frac: 1.00, r: rB * 0.38, flatV: 0.72 },
      ]
    : [
        { frac: 0.00, r: rA * 0.58, flatV: 0.92 },
        { frac: 0.05, r: rA * 0.95, flatV: 0.92 },
        { frac: 0.16, r: rA * 0.98, flatV: 0.90 },
        { frac: 0.50, r: (rA + rB) * 0.39, flatV: 0.90 },
        { frac: 0.84, r: rB * 0.96, flatV: 0.90 },
        { frac: 0.95, r: rB * 0.90, flatV: 0.90 },
        { frac: 1.00, r: rB * 0.54, flatV: 0.90 },
      ];

  const base = pos.length / 3;
  for (const ring of rings) {
    const c = add3(a, scale3(dir, ring.frac));
    const rv = ring.r * ring.flatV;
    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      pos.push(
        c[0] + u[0] * ca * ring.r + v[0] * sa * rv,
        c[1] + u[1] * ca * ring.r + v[1] * sa * rv,
        c[2] + u[2] * ca * ring.r + v[2] * sa * rv
      );
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      const p0 = base + i * segs + s;
      const p1 = base + i * segs + sn;
      const p2 = base + (i + 1) * segs + s;
      const p3 = base + (i + 1) * segs + sn;
      idx.push(p0, p1, p3, p0, p3, p2);
    }
  }
  const domeA = Math.min(len * 0.07, rA * 0.22);
  const domeB = Math.min(len * 0.08, rB * (isDistal ? 0.20 : 0.22));
  const tipA = add3(a, scale3(t, -domeA));
  const tipB = add3(b, scale3(t, domeB));
  const capA = pos.length / 3;
  pos.push(tipA[0], tipA[1], tipA[2]);
  const capB = pos.length / 3;
  pos.push(tipB[0], tipB[1], tipB[2]);
  const lastBase = base + (rings.length - 1) * segs;
  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    idx.push(capA, base + sn, base + s);
    idx.push(capB, lastBase + s, lastBase + sn);
  }
}

/** Segmento blando anatómico sin estrechamiento óseo, con contorno orgánico y aplanado opcional. */
function appendSoftLimbSegment(pos, idx, a, b, rA, rMid, rB, segs = 10, flatAxis = null, flatRatio = 1.0) {
  const dir = sub3(b, a);
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  if (len < 1e-4) return;
  const t = scale3(dir, 1 / len);

  let u;
  let v;
  if (flatAxis) {
    // Proyectar flatAxis al plano perpendicular a t para aplanamiento dorsovolar estable
    const proj = sub3(flatAxis, scale3(t, flatAxis[0] * t[0] + flatAxis[1] * t[1] + flatAxis[2] * t[2]));
    const pLen = Math.hypot(proj[0], proj[1], proj[2]);
    if (pLen > 1e-3) {
      v = scale3(proj, 1 / pLen);
      u = norm3(cross3(v, t));
    }
  }
  if (!u || !v) {
    const up = Math.abs(t[1]) < 0.88 ? [0, 1, 0] : [1, 0, 0];
    u = norm3(cross3(t, up));
    v = norm3(cross3(u, t));
  }

  const rings = [
    { frac: 0.0, r: rA },
    { frac: 0.25, r: rA * 0.42 + rMid * 0.58 },
    { frac: 0.55, r: rMid * 0.65 + rB * 0.35 },
    { frac: 0.85, r: rMid * 0.16 + rB * 0.84 },
    { frac: 1.0, r: rB },
  ];

  const base = pos.length / 3;
  for (const ring of rings) {
    const c = add3(a, scale3(dir, ring.frac));
    const rv = ring.r * flatRatio;
    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      pos.push(
        c[0] + u[0] * ca * ring.r + v[0] * sa * rv,
        c[1] + u[1] * ca * ring.r + v[1] * sa * rv,
        c[2] + u[2] * ca * ring.r + v[2] * sa * rv
      );
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      const p0 = base + i * segs + s;
      const p1 = base + i * segs + sn;
      const p2 = base + (i + 1) * segs + s;
      const p3 = base + (i + 1) * segs + sn;
      idx.push(p0, p1, p3, p0, p3, p2);
    }
  }
  const capA = pos.length / 3;
  pos.push(...a);
  const capB = pos.length / 3;
  pos.push(...b);
  const lastBase = base + (rings.length - 1) * segs;
  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    idx.push(capA, base + sn, base + s);
    idx.push(capB, lastBase + s, lastBase + sn);
  }
}

/**
 * Epífisis distal sólida y continua del radio (sin horquilla hueca):
 * loft de 5 anillos × 12 segmentos desde el cuello radial circular hasta una plataforma
 * articular ensanchada y ligeramente cóncava (escotadura sigmoidea cubital → fosa semilunar
 * → fosa escafoidea → base de la apófisis estiloides radial).
 */
function appendFlaredDistalRadius(pos, idx, radNeck, fd, sideSign, rc) {
  const segs = 12;
  const xAx = scale3(fd.x, sideSign); // +X local = radial (hacia estiloides)
  const yAx = fd.y;                   // +Y local = distal
  const zAx = fd.z;                   // +Z local = palmar
  const origin = fd.origin;

  // Coordenadas locales del cuello radial respecto de forearmDistalFrame
  const relN = sub3(radNeck, origin);
  const nx = relN[0] * xAx[0] + relN[1] * xAx[1] + relN[2] * xAx[2];
  const ny = relN[0] * yAx[0] + relN[1] * yAx[1] + relN[2] * yAx[2];
  const nz = relN[0] * zAx[0] + relN[1] * zAx[1] + relN[2] * zAx[2];

  // Plataforma distal: desde x=-0.34 (escotadura sigmoidea) hasta x=+1.70 (base estiloides)
  const dCenterX = 0.68;
  const dCenterY = -0.02;
  const dCenterZ = 0.02;
  const radIncTan = Math.tan((RADIOCARPAL_MORPHOMETRY.radialInclinationDeg * Math.PI) / 180);
  const volarTan = Math.tan((RADIOCARPAL_MORPHOMETRY.volarTiltDeg * Math.PI) / 180);

  const rings = [
    { t: 0.00, rx: 0.58, rz: 0.56, flare: 0.00, stylShift: 0.00 },
    { t: 0.30, rx: 0.64, rz: 0.58, flare: 0.14, stylShift: 0.00 },
    { t: 0.62, rx: 0.78, rz: 0.63, flare: 0.45, stylShift: 0.00 },
    { t: 0.86, rx: 0.96, rz: 0.68, flare: 0.82, stylShift: 0.00 },
    { t: 1.00, rx: 1.02, rz: 0.68, flare: 1.00, stylShift: 0.24 },
  ];

  const toW = (lx, ly, lz) => [
    origin[0] + xAx[0] * lx + yAx[0] * ly + zAx[0] * lz,
    origin[1] + xAx[1] * lx + yAx[1] * ly + zAx[1] * lz,
    origin[2] + xAx[2] * lx + yAx[2] * ly + zAx[2] * lz,
  ];

  const base = pos.length / 3;
  for (const r of rings) {
    const cx = nx + (dCenterX - nx) * r.flare;
    const cy = ny + (dCenterY - ny) * r.t;
    const cz = nz + (dCenterZ - nz) * r.flare;
    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      // En el borde radial (+ca > 0) del anillo distal se funde la apófisis estiloides radial sin costura
      const stylBias = r.stylShift > 0 && ca > 0.35 ? Math.pow((ca - 0.35) / 0.65, 1.5) * r.stylShift : 0;
      const lx = cx + ca * r.rx + stylBias * 0.38;
      const lz = cz + sa * r.rz + stylBias * 0.16;
      // Inclinación radial (lado radial más distal) y tilt volar en la metáfisis distal
      const yTilt = ((lx - dCenterX) * radIncTan * 0.48 - (lz - dCenterZ) * volarTan * 0.45) * r.flare + stylBias * 0.62;
      const ly = cy + yTilt;
      const wp = toW(lx, ly, lz);
      pos.push(wp[0], wp[1], wp[2]);
    }
  }

  for (let i = 0; i < rings.length - 1; i++) {
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      const p0 = base + i * segs + s;
      const p1 = base + i * segs + sn;
      const p2 = base + (i + 1) * segs + s;
      const p3 = base + (i + 1) * segs + sn;
      idx.push(p0, p1, p3, p0, p3, p2);
    }
  }

  // Tapa proximal en cuello radial y tapa distal cóncava continua (fosas escafoidea + semilunar)
  const capA = pos.length / 3;
  const pProx = toW(nx, ny, nz);
  pos.push(pProx[0], pProx[1], pProx[2]);
  const capB = pos.length / 3;
  const pDist = toW(dCenterX, dCenterY - 0.06, dCenterZ);
  pos.push(pDist[0], pDist[1], pDist[2]);

  const lastBase = base + (rings.length - 1) * segs;
  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    idx.push(capA, base + sn, base + s);
    idx.push(capB, lastBase + s, lastBase + sn);
  }
}

function getThemePalette(theme = "atlas") {
  if (theme === "paper") {
    return {
      bone: [0.84, 0.78, 0.66],
      ulna: [0.24, 0.44, 0.70],
      radius: [0.06, 0.60, 0.56],
      fingerJoints: [0.86, 0.48, 0.08],
      skinHybrid: [0.82, 0.66, 0.54],
      skinOrganic: [0.86, 0.69, 0.56],
      nail: [0.92, 0.80, 0.74],
      contactOk: [0.06, 0.66, 0.52],
      hybridOpacity: 0.42,
      organicOpacity: 0.95,
      anchor: [0.06, 0.68, 0.56],
      zoneSafe: [0.08, 0.64, 0.50],
      zoneCaution: [0.86, 0.56, 0.06],
      zoneRisk: [0.84, 0.18, 0.16],
    };
  }
  return {
    bone: [0.92, 0.88, 0.78],
    ulna: [0.48, 0.66, 0.88],
    radius: [0.24, 0.88, 0.82],
    fingerJoints: [0.95, 0.68, 0.25],
    skinHybrid: [0.76, 0.56, 0.44],
    skinOrganic: [0.79, 0.58, 0.46],
    nail: [0.96, 0.87, 0.83],
    contactOk: [0.22, 0.94, 0.76],
    hybridOpacity: 0.38,
    organicOpacity: 0.95,
    anchor: [0.16, 0.92, 0.78],
    zoneSafe: [0.18, 0.86, 0.72],
    zoneCaution: [0.95, 0.72, 0.20],
    zoneRisk: [0.94, 0.28, 0.24],
  };
}

function zoneToColor(zone, palette) {
  if (zone === "risk") return palette.zoneRisk;
  if (zone === "caution") return palette.zoneCaution;
  return palette.zoneSafe;
}

function worstZone(zones) {
  if (zones.includes("risk")) return "risk";
  if (zones.includes("caution")) return "caution";
  return "safe";
}

function buildRingPad(center, normal, rOut = 0.65) {
  const n = norm3(normal);
  const up = Math.abs(n[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
  const t1 = norm3(cross3(up, n));
  const t2 = norm3(cross3(n, t1));
  const rIn = rOut * 0.55;
  const segs = 20;
  const lift = 0.05;
  const pos = [];
  const idx = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const d = add3(scale3(t1, Math.cos(a)), scale3(t2, Math.sin(a)));
    pos.push(
      center[0] + d[0] * rIn + n[0] * lift,
      center[1] + d[1] * rIn + n[1] * lift,
      center[2] + d[2] * rIn + n[2] * lift,
      center[0] + d[0] * rOut + n[0] * lift,
      center[1] + d[1] * rOut + n[1] * lift,
      center[2] + d[2] * rOut + n[2] * lift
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
  return finalizeMesh(pos, idx);
}

/**
 * Construye los elementos WebGL2 para visualizar la Mano Biomecánica.
 * @param {object} handResult - Salida de `solveIsolatedArmHandFK` o `solveHandCoupledToTransducer`
 * @param {{ visualMode?: "skeleton"|"organic"|"hybrid", showArm?: boolean, theme?: "atlas"|"paper" }} opts
 */
export function buildHandBiomechanicsDrawItems(handResult, opts = {}) {
  const visualMode = opts.visualMode || "hybrid";
  const showArm = opts.showArm !== false;
  const showUpperArm = opts.showUpperArm !== false;
  const theme = opts.theme === "paper" ? "paper" : "atlas";
  const ov = opts.colorOverrides || null;
  const basePalette = getThemePalette(theme);
  const palette = ov
    ? {
        ...basePalette,
        bone: ov.bone || basePalette.bone,
        radius: ov.radius || basePalette.radius,
        ulna: ov.ulna || basePalette.ulna,
        fingerJoints: ov.fingerJoints || basePalette.fingerJoints,
        skinHybrid: ov.skin || basePalette.skinHybrid,
        skinOrganic: ov.skin || basePalette.skinOrganic,
        nail: ov.nail || basePalette.nail,
      }
    : basePalette;
  const skinOpacityOverride = Number.isFinite(opts.skinOpacity) ? opts.skinOpacity : null;
  const skinShininessOverride = Number.isFinite(opts.skinShininess) ? opts.skinShininess : null;
  const skinOutlineOpt = typeof opts.skinOutline === "boolean" ? opts.skinOutline : null;
  const items = [];
  const erg = handResult.ergonomics.perJoint;
  const wf = handResult.frames.wrist;
  const fd = handResult.frames.forearmDistal || wf;
  const rc = handResult.radiocarpalLandmarks || null;
  const hasLayers = Boolean(opts.layers);
  const showBones = hasLayers ? opts.layers.bones !== false : visualMode === "skeleton" || visualMode === "hybrid";
  const showJoints = hasLayers ? opts.layers.joints !== false : visualMode === "skeleton" || visualMode === "hybrid";
  const showSoftTissues = hasLayers ? opts.layers.softTissues !== false : visualMode === "organic" || visualMode === "hybrid";
  const showLigaments = hasLayers ? (opts.layers.ligaments ?? showSoftTissues) : false;
  const showTendons = hasLayers ? (opts.layers.tendons ?? showSoftTissues) : false;
  const showMuscles = hasLayers ? Boolean(opts.layers.muscles) : false;
  const showVessels = hasLayers ? Boolean(opts.layers.vessels) : false;
  const showNerves = hasLayers ? Boolean(opts.layers.nerves) : false;
  const showHypodermis = hasLayers ? Boolean(opts.layers.hypodermis) : false;
  const showDermis = hasLayers ? Boolean(opts.layers.dermis) : false;
  const showSkin = hasLayers ? opts.layers.skin !== false : visualMode === "organic" || visualMode === "hybrid";
  const hasAnySkinLayer = showSkin || showDermis || showHypodermis;
  // M-PRO-24: durante arrastre continuo, diferir dermis/hipodermis internas (nunca si epidermis está oculta)
  const buildSubLayers = (showDermis || showHypodermis) && !(opts.deferSubLayers && showSkin);
  const skinTranslucent = hasLayers
    ? (opts.layers.skinTranslucent ?? (showBones || showJoints || showLigaments || showTendons || showMuscles || showVessels || showNerves))
    : visualMode === "hybrid";
  const skinOpaque = showSkin && !skinTranslucent;

  const proc = opts.procedural || null;
  const includeSkeleton = showBones || showJoints;
  const includeOrganic = hasAnySkinLayer;
  const useFcoMesh = Boolean(opts.fcoHandSkin) && opts.useFcoMesh !== false;
  const fcoMesh = useFcoMesh && includeOrganic
    ? opts.fcoHandSkin.updatePose(handResult, {
        handedness: opts.handedness || handResult.handedness || "right",
        probePose: opts.probePose || null,
        probeType: opts.probeType || handResult.probeType || null,
        surfaceField: opts.surfaceField || null,
        includeSubLayers: buildSubLayers,
        procedural: proc,
      })
    : null;
  const fcoSkel = useFcoMesh && (showBones || showJoints || showLigaments || showTendons || showMuscles || showSkin)
    ? computeFcoInternalSkeleton(handResult, {
        handedness: opts.handedness || handResult.handedness || "right",
        probePose: opts.probePose || null,
        probeType: opts.probeType || handResult.probeType || null,
        surfaceField: opts.surfaceField || null,
        procedural: proc,
      })
    : null;

  // 1. CAPA 1: HUESOS (Cúbito, Radio con epífisis distal real → escafoides/semilunar, 8 carpianos, metacarpianos y falanges)
  if (showBones && !skinOpaque) {
    const bonePos = [];
    const boneIdx = [];
    const radiusPos = [];
    const radiusIdx = [];
    const ulnaPos = [];
    const ulnaIdx = [];

    if (showArm) {
      if (showUpperArm) {
        const hum = handResult.armBones.humerus;
        appendBoneSegment(bonePos, boneIdx, hum.a, hum.b, hum.radius * 0.65, hum.radius * 0.62, 8, fd.z);
      }

      const uln = handResult.armBones.ulna;
      appendBoneSegment(ulnaPos, ulnaIdx, uln.a, uln.b, uln.radius * 0.85, uln.radius * 0.65, 7, fd.z);
      // Olécranon (relieve posterior proximal del cúbito), apófisis coronoides (anterior) y cabeza/estiloides cubital distal
      const ulnDir = norm3(sub3(uln.b, uln.a));
      const bCalArm = Math.min(1.25, Math.max(0.78, proc?.boneCaliber ?? 1.0));
      const olecranonPos = add3(sub3(uln.a, scale3(ulnDir, 0.52)), scale3(fd.z, -0.38));
      const coronoidPos = add3(add3(uln.a, scale3(ulnDir, 0.65)), scale3(fd.z, 0.48));
      appendSphere(ulnaPos, ulnaIdx, olecranonPos, 0.56 * bCalArm, 4, 6);
      appendEllipsoid(ulnaPos, ulnaIdx, coronoidPos, fd.x, ulnDir, fd.z, 0.44 * bCalArm, 0.36 * bCalArm, 0.42 * bCalArm, 4, 6);
      appendSphere(ulnaPos, ulnaIdx, uln.b, 0.52 * bCalArm, 4, 6);
      const ulnStyloid = add3(add3(uln.b, scale3(fd.y, 0.28)), scale3(fd.x, handResult.handedness === "left" ? 0.30 : -0.30));
      appendSphere(ulnaPos, ulnaIdx, ulnStyloid, 0.24 * bCalArm, 3, 5);

      // Radio real: cabeza radial discoide + tuberosidad bicipital + diáfisis + epífisis distal ensanchada
      const rad = handResult.armBones.radius;
      const radDir = norm3(sub3(rad.b, rad.a));
      const radNeck = sub3(rad.b, scale3(radDir, 2.3));
      const radTuberosity = add3(add3(rad.a, scale3(radDir, 2.35)), add3(scale3(fd.x, (handResult.handedness === "left" ? 1 : -1) * 0.42), scale3(fd.z, 0.36)));
      appendEllipsoid(radiusPos, radiusIdx, rad.a, fd.x, radDir, fd.z, 0.82 * bCalArm, 0.42 * bCalArm, 0.82 * bCalArm, 4, 7);
      appendEllipsoid(radiusPos, radiusIdx, radTuberosity, fd.x, radDir, fd.z, 0.42 * bCalArm, 0.56 * bCalArm, 0.38 * bCalArm, 4, 6);
      appendBoneSegment(radiusPos, radiusIdx, rad.a, radNeck, 0.54 * bCalArm, 0.62 * bCalArm, 7, fd.z);
      if (rc) {
        // Epífisis distal sólida continua (sin horquilla Y) con inclinación radial 22.8° y tilt volar 13.5°
        const sideSign = handResult.handedness === "left" ? -1 : 1;
        appendFlaredDistalRadius(radiusPos, radiusIdx, radNeck, fd, sideSign, rc);
      } else {
        appendBoneSegment(radiusPos, radiusIdx, radNeck, rad.b, 0.62, 0.88, 7, fd.z);
        const radStyloid = add3(rad.b, scale3(radDir, 0.42));
        appendSphere(radiusPos, radiusIdx, radStyloid, 0.34, 3, 5);
      }
    }

    // 8 huesos carpianos diferenciados en 2 filas (proximal y distal) + 5 metacarpianos + 14 falanges + 2 sesamoideos del pulgar
    const individualPick = Boolean(opts.individualAnatomyPicking);
    const boneCaliber = Math.min(1.25, Math.max(0.78, proc?.boneCaliber ?? 1.0));
    const profScale = fcoSkel?.profileScale || 1.0;
    const CARPAL_META = [
      { id: "bone_carpal_scaphoid", label: "Hueso escafoides (Os scaphoideum)" },
      { id: "bone_carpal_lunate", label: "Hueso semilunar (Os lunatum)" },
      { id: "bone_carpal_triquetrum", label: "Hueso piramidal (Os triquetrum)" },
      { id: "bone_carpal_pisiform", label: "Hueso pisiforme (Os pisiforme)" },
      { id: "bone_carpal_trapezium", label: "Hueso trapecio (Os trapezium)" },
      { id: "bone_carpal_trapezoid", label: "Hueso trapezoide (Os trapezoideum)" },
      { id: "bone_carpal_capitate", label: "Hueso grande (Os capitatum)" },
      { id: "bone_carpal_hamate", label: "Hueso ganchoso (Os hamatum)" },
    ];
    const FINGER_META = {
      thumb:  { num: 1, name: "del pulgar (D1)" },
      index:  { num: 2, name: "del índice (D2)" },
      middle: { num: 3, name: "del dedo medio (D3)" },
      ring:   { num: 4, name: "del anular (D4)" },
      pinky:  { num: 5, name: "del meñique (D5)" },
    };
    const pushIndividualBone = (id, label, pArr, iArr) => {
      if (iArr.length === 0) return;
      items.push({
        id,
        pickId: id,
        label,
        mesh: finalizeMesh(pArr, iArr),
        color3D: palette.bone,
        materialId: 1,
        opacity: 1.0,
        noOutline: false,
        visible: true,
        shininess: 34,
        priority: 4.5,
      });
    };

    if (fcoSkel) {
      for (let ci = 0; ci < fcoSkel.carpals.length; ci++) {
        const cp = fcoSkel.carpals[ci];
        const cr = fcoSkel.carpalRadii?.[ci] || [0.42, 0.42, 0.34];
        if (individualPick) {
          const pArr = []; const iArr = [];
          appendEllipsoid(pArr, iArr, cp, wf.x, wf.y, wf.z, cr[0], cr[1], cr[2], 4, 6);
          const cm = CARPAL_META[ci] || { id: `bone_carpal_${ci}`, label: `Hueso carpiano ${ci + 1}` };
          pushIndividualBone(cm.id, cm.label, pArr, iArr);
        } else {
          appendEllipsoid(bonePos, boneIdx, cp, wf.x, wf.y, wf.z, cr[0], cr[1], cr[2], 4, 6);
        }
      }
      for (const f of fcoSkel.fingers) {
        const fm = FINGER_META[f.id] || { num: 0, name: f.id };
        const segCount = f.joints.length - 1;
        for (let k = 0; k < segCount; k++) {
          const r = f.radii[Math.min(k, f.radii.length - 1)];
          const isDistal = k === segCount - 1;
          if (individualPick) {
            const pArr = []; const iArr = [];
            appendBoneSegment(pArr, iArr, f.joints[k], f.joints[k + 1], r * 0.9, r * 0.78, 8, wf.z, isDistal);
            let bId; let bLabel;
            if (k === 0) {
              bId = `bone_mc_${fm.num}`;
              bLabel = `${fm.num}.º Metacarpiano ${fm.name}`;
            } else if (k === 1) {
              bId = `bone_phalanx_prox_${fm.num}`;
              bLabel = `Falange proximal ${fm.name}`;
            } else if (k === 2 && !isDistal) {
              bId = `bone_phalanx_mid_${fm.num}`;
              bLabel = `Falange media ${fm.name}`;
            } else {
              bId = `bone_phalanx_dist_${fm.num}`;
              bLabel = `Falange distal ${fm.name}`;
            }
            pushIndividualBone(bId, bLabel, pArr, iArr);
          } else {
            appendBoneSegment(bonePos, boneIdx, f.joints[k], f.joints[k + 1], r * 0.9, r * 0.78, 8, wf.z, isDistal);
          }
        }
      }
      // M-PRO-37: 2 huesos sesamoideos reales en MCP palmar del pulgar (radial y cubital, 100% procedurales)
      const thF = fcoSkel.fingers[0];
      if (thF && thF.joints.length >= 3) {
        const sideSign = handResult.handedness === "left" ? -1 : 1;
        const mcpPos = thF.joints[1];
        const thDir = norm3(sub3(thF.joints[2], thF.joints[0]));
        const latAx = norm3(cross3(thDir, wf.z));
        const palmAx = norm3(cross3(latAx, thDir));
        const rSes = 0.16 * profScale * boneCaliber;
        const sesRadCenter = add3(add3(mcpPos, scale3(palmAx, 0.30 * profScale)), scale3(latAx, sideSign * 0.19 * profScale));
        const sesUlnCenter = add3(add3(mcpPos, scale3(palmAx, 0.30 * profScale)), scale3(latAx, -sideSign * 0.19 * profScale));
        if (individualPick) {
          const pR = []; const iR = [];
          appendEllipsoid(pR, iR, sesRadCenter, latAx, thDir, palmAx, rSes, rSes * 1.22, rSes * 0.78, 4, 6);
          pushIndividualBone("bone_sesamoid_thumb_radial", "Hueso sesamoideo radial del pulgar (MCP D1)", pR, iR);
          const pU = []; const iU = [];
          appendEllipsoid(pU, iU, sesUlnCenter, latAx, thDir, palmAx, rSes * 0.95, rSes * 1.18, rSes * 0.76, 4, 6);
          pushIndividualBone("bone_sesamoid_thumb_ulnar", "Hueso sesamoideo cubital del pulgar (MCP D1)", pU, iU);
        }
      }
    } else {
      const sideSign = handResult.handedness === "left" ? -1 : 1;
      for (let ci = 0; ci < CARPAL_BONES_LOCAL.length; ci++) {
        const cb = CARPAL_BONES_LOCAL[ci];
        const cx = wf.origin[0] + wf.x[0] * (cb.pos[0] * sideSign) + wf.y[0] * cb.pos[1] + wf.z[0] * cb.pos[2];
        const cy = wf.origin[1] + wf.x[1] * (cb.pos[0] * sideSign) + wf.y[1] * cb.pos[1] + wf.z[1] * cb.pos[2];
        const cz = wf.origin[2] + wf.x[2] * (cb.pos[0] * sideSign) + wf.y[2] * cb.pos[1] + wf.z[2] * cb.pos[2];
        if (individualPick) {
          const pArr = []; const iArr = [];
          appendEllipsoid(pArr, iArr, [cx, cy, cz], wf.x, wf.y, wf.z, cb.radii[0] * boneCaliber, cb.radii[1] * boneCaliber, cb.radii[2] * boneCaliber, 4, 6);
          const cm = CARPAL_META[ci] || { id: `bone_carpal_${cb.id}`, label: cb.label };
          pushIndividualBone(cm.id, cm.label, pArr, iArr);
        } else {
          appendEllipsoid(bonePos, boneIdx, [cx, cy, cz], wf.x, wf.y, wf.z, cb.radii[0], cb.radii[1], cb.radii[2], 4, 6);
        }
      }

      // Metacarpianos y 14 falanges
      for (const f of Object.values(handResult.fingers)) {
        const fm = FINGER_META[f.id] || { num: 0, name: f.id };
        for (let bi = 0; bi < f.bones.length; bi++) {
          const b = f.bones[bi];
          const isDistal = bi === f.bones.length - 1;
          if (individualPick) {
            const pArr = []; const iArr = [];
            appendBoneSegment(pArr, iArr, b.a, b.b, b.radius * 0.62 * boneCaliber, b.radius * 0.52 * boneCaliber, 6, wf.z, isDistal);
            const bId = bi === 0 ? `bone_mc_${fm.num}` : bi === 1 ? `bone_phalanx_prox_${fm.num}` : (!isDistal ? `bone_phalanx_mid_${fm.num}` : `bone_phalanx_dist_${fm.num}`);
            const bLabel = bi === 0 ? `${fm.num}.º Metacarpiano ${fm.name}` : bi === 1 ? `Falange proximal ${fm.name}` : (!isDistal ? `Falange media ${fm.name}` : `Falange distal ${fm.name}`);
            pushIndividualBone(bId, bLabel, pArr, iArr);
          } else {
            appendBoneSegment(bonePos, boneIdx, b.a, b.b, b.radius * 0.62, b.radius * 0.52, 6, wf.z, isDistal);
          }
        }
      }
    }

    if (boneIdx.length > 0) {
      items.push({
        id: "hand_bones_main",
        pickId: "hand_bones_main",
        label: "Esqueleto Mano (Carpo, Metacarpianos y 14 Falanges)",
        mesh: finalizeMesh(bonePos, boneIdx),
        color3D: palette.bone,
        materialId: 1,
        opacity: 1.0,
        noOutline: false,
        visible: true,
        shininess: 34,
        priority: 4.5,
      });
    }
    if (ulnaIdx.length > 0) {
      items.push({
        id: "hand_bone_ulna",
        pickId: "hand_bone_ulna",
        label: "Cúbito (Eje fijo en Prono-Supinación)",
        mesh: finalizeMesh(ulnaPos, ulnaIdx),
        color3D: palette.ulna,
        materialId: 1,
        opacity: 1.0,
        noOutline: false,
        visible: true,
        shininess: 38,
        priority: 4.5,
      });
    }
    if (radiusIdx.length > 0) {
      items.push({
        id: "hand_bone_radius",
        pickId: "hand_bone_radius",
        label: "Radio (epífisis distal → escafoides y semilunar · inclinación 22.8°)",
        mesh: finalizeMesh(radiusPos, radiusIdx),
        color3D: palette.radius,
        materialId: 1,
        opacity: 1.0,
        noOutline: false,
        visible: true,
        shininess: 44,
        priority: 4.6,
      });
    }
  }

  // 2. CAPA 2: ARTICULACIONES Y EJE PRONO-SUPINACIÓN
  if (showJoints && !skinOpaque) {
    // Esferas articulares coloreadas según semáforo WRMSD
    const wristZone = worstZone([erg.wristFlexExt.zone, erg.wristRadUln.zone]);
    const elbowZone = worstZone([erg.elbowFlex.zone, erg.forearmPronoSup.zone]);
    const shoulderZone = worstZone([
      erg.shoulderFlexExt.zone,
      erg.shoulderAbdAdd.zone,
      erg.shoulderRot.zone,
    ]);

    const wPos = [];
    const wIdx = [];
    appendSphere(wPos, wIdx, wf.origin, hasLayers ? 0.44 : 0.88, 6, 9);
    items.push({
      id: "joint_wrist",
      pickId: "joint_wrist",
      label: `Muñeca (${erg.wristFlexExt.value}° Flex/Ext · ${erg.wristRadUln.value}° Rad/Cub)`,
      mesh: finalizeMesh(wPos, wIdx),
      color3D: zoneToColor(wristZone, palette),
      materialId: 2,
      emissive: theme === "paper" ? 0.22 : 0.35,
      opacity: 1.0,
      noOutline: false,
      visible: true,
      shininess: 50,
      priority: 5.0,
    });

    if (showArm && showUpperArm) {
      const ePos = [];
      const eIdx = [];
      appendSphere(ePos, eIdx, handResult.frames.elbow.origin, 1.15, 6, 9);
      items.push({
        id: "joint_elbow",
        pickId: "joint_elbow",
        label: `Codo / Radiocubital (${erg.elbowFlex.value}° Flex · ${erg.forearmPronoSup.value}° Prono/Sup)`,
        mesh: finalizeMesh(ePos, eIdx),
        color3D: zoneToColor(elbowZone, palette),
        materialId: 2,
        emissive: theme === "paper" ? 0.20 : 0.32,
        opacity: 0.96,
        noOutline: false,
        visible: true,
        shininess: 50,
        priority: 5.0,
      });

      const sPos = [];
      const sIdx = [];
      appendSphere(sPos, sIdx, handResult.frames.shoulder.origin, 1.25, 6, 8);
      items.push({
        id: "joint_shoulder",
        pickId: "joint_shoulder",
        label: `Hombro (${erg.shoulderFlexExt.value}° Flex · ${erg.shoulderAbdAdd.value}° Abd · ${erg.shoulderRot.value}° Rot)`,
        mesh: finalizeMesh(sPos, sIdx),
        color3D: zoneToColor(shoulderZone, palette),
        materialId: 2,
        emissive: theme === "paper" ? 0.20 : 0.30,
        opacity: 0.96,
        noOutline: false,
        visible: true,
        shininess: 48,
        priority: 5.0,
      });
    }

    // Eje de prono-supinación (cabeza radial → cabeza cubital) cuando se usan capas explícitas
    if (hasLayers && showArm && rc?.pronoAxisProx && rc?.pronoAxisDist) {
      const axPos = [];
      const axIdx = [];
      appendBoneSegment(axPos, axIdx, rc.pronoAxisProx, rc.pronoAxisDist, 0.11, 0.11, 6);
      items.push({
        id: "hand_prono_axis",
        pickId: "hand_prono_axis",
        label: "Eje de Prono-Supinación (cabeza radial → cabeza cubital)",
        mesh: finalizeMesh(axPos, axIdx),
        color3D: [0.96, 0.78, 0.24],
        emissive: 0.35,
        opacity: 0.88,
        noOutline: true,
        visible: true,
        priority: 4.9,
      });
    }

    // Nódulos de articulaciones digitales (CMC, MCP, PIP, DIP)
    const jPos = [];
    const jIdx = [];
    if (fcoSkel) {
      for (const f of fcoSkel.fingers) {
        for (let k = 0; k < f.joints.length - 1; k++) {
          const rad = k === 0 ? 0.30 : k === 1 ? 0.33 : 0.25;
          appendSphere(jPos, jIdx, f.joints[k], rad, 5, 7);
        }
      }
    } else {
      for (const f of Object.values(handResult.fingers)) {
        for (const j of f.joints) {
          if (j.name === "TIP") continue;
          const rad = j.name === "CMC" ? 0.40 : j.name === "MCP" ? 0.42 : 0.32;
          appendSphere(jPos, jIdx, j.pos, rad, 4, 6);
        }
      }
    }
    items.push({
      id: "joints_fingers",
      pickId: "joints_fingers",
      label: "Articulaciones Digitales (CMC / MCP / PIP / DIP)",
      mesh: finalizeMesh(jPos, jIdx),
      color3D: palette.fingerJoints,
      materialId: 2,
      emissive: theme === "paper" ? 0.16 : 0.28,
      opacity: 1.0,
      noOutline: false,
      visible: true,
      shininess: 46,
      priority: 4.9,
    });

    // Cartílago hialino articular nacarado sobre epífisis distales del antebrazo y superficies MCP/PIP/DIP
    if (hasLayers) {
      const cPos = [];
      const cIdx = [];
      if (showArm && rc) {
        if (rc.scaphoidFossa) appendEllipsoid(cPos, cIdx, rc.scaphoidFossa, fd.x, fd.y, fd.z, 0.56, 0.14, 0.44, 3, 5);
        if (rc.lunateFossa) appendEllipsoid(cPos, cIdx, rc.lunateFossa, fd.x, fd.y, fd.z, 0.48, 0.14, 0.42, 3, 5);
        if (rc.ulnarHead) appendEllipsoid(cPos, cIdx, add3(rc.ulnarHead, scale3(fd.y, 0.12)), fd.x, fd.y, fd.z, 0.44, 0.12, 0.40, 3, 5);
      }
      const listCart = fcoSkel
        ? fcoSkel.fingers.map((f) => ({ joints: f.joints, radii: f.radii }))
        : Object.values(handResult.fingers).map((f) => ({ joints: f.joints.map((j) => j.pos), radii: f.radii.map((r) => r * 0.62) }));
      for (const fc of listCart) {
        for (let k = 1; k < fc.joints.length - 1; k++) {
          const rC = (fc.radii[Math.min(k, fc.radii.length - 1)] || 0.30) * 1.01;
          appendSphere(cPos, cIdx, fc.joints[k], rC, 4, 6);
        }
      }
      if (cIdx.length > 0) {
        items.push({
          id: "hand_articular_cartilage",
          pickId: "hand_articular_cartilage",
          label: "Cartílago hialino articular (radiocarpiano y digital)",
          mesh: finalizeMesh(cPos, cIdx),
          color3D: ov?.cartilage || (theme === "paper" ? [0.70, 0.84, 0.90] : [0.78, 0.89, 0.96]),
          materialId: 2,
          opacity: 1.0,
          noOutline: false,
          visible: true,
          shininess: 62,
          priority: 4.85,
        });
      }
    }
  }

  // 2. MALLA ORGÁNICA DE TEJIDOS BLANDOS
  // Si se suministra `opts.fcoHandSkin` (M-PRO-5), se usa la malla esculpida 3D de FCO LAB
  // (29,489 vértices, CC BY 4.0) articulada en vivo con los ángulos biomecánicos M-PRO-1..4.
  // 3. CAPA 3 y 4: TFCC, TENDONES EXTENSORES BASE + ATLAS ANATÓMICO NETTER 5a ED.
  if (hasLayers && !skinOpaque && (showLigaments || showSoftTissues)) {
    if (rc?.tfccCenter) {
      const tfPos = [];
      const tfIdx = [];
      const th = RADIOCARPAL_MORPHOMETRY.tfccThicknessCm;
      appendEllipsoid(tfPos, tfIdx, rc.tfccCenter, fd.x, fd.y, fd.z, 0.72, th * 0.65, 0.56, 4, 7);
      items.push({
        id: "hand_tfcc",
        pickId: "hand_tfcc",
        label: "TFCC (Fibrocartílago triangular cubitocarpiano)",
        mesh: finalizeMesh(tfPos, tfIdx),
        color3D: ov?.tfcc || (theme === "paper" ? [0.16, 0.64, 0.66] : [0.36, 0.88, 0.90]),
        materialId: 2,
        opacity: skinTranslucent || !showSkin ? 1.0 : 0.45,
        noOutline: false,
        visible: true,
        shininess: 40,
        priority: 4.4,
      });
    }
  }
  if (hasLayers && (showTendons || showSoftTissues)) {
    const stPos = [];
    const stIdx = [];
    if (fcoSkel) {
      for (const fk of ["index", "middle", "ring", "pinky"]) {
        const f = fcoSkel.fingers.find((x) => x.id === fk);
        if (!f || f.joints.length < 2) continue;
        const cDorsal = add3(f.joints[0], scale3(wf.z, -0.09));
        const mDorsal = add3(f.joints[1], scale3(wf.z, -0.09));
        appendSoftLimbSegment(stPos, stIdx, cDorsal, mDorsal, 0.10, 0.09, 0.08, 5);
      }
    } else {
      for (const fk of ["index", "middle", "ring", "pinky"]) {
        const f = handResult.fingers[fk];
        if (!f) continue;
        const cDorsal = add3(f.joints[0].pos, scale3(wf.z, -0.34));
        const mDorsal = add3(f.joints[1].pos, scale3(wf.z, -0.30));
        appendSoftLimbSegment(stPos, stIdx, cDorsal, mDorsal, 0.15, 0.14, 0.12, 5);
      }
    }
    if (stIdx.length > 0) {
      items.push({
        id: "hand_soft_tissues",
        pickId: "hand_soft_tissues",
        label: "Tendones extensores dorsales",
        mesh: finalizeMesh(stPos, stIdx),
        color3D: ov?.extensorTendon || (theme === "paper" ? [0.76, 0.68, 0.58] : [0.88, 0.82, 0.74]),
        materialId: 5,
        opacity: showSkin && !skinTranslucent ? 0.0 : 1.0,
        noOutline: false,
        visible: !(showSkin && !skinTranslucent),
        shininess: 28,
        priority: 4.3,
      });
    }
  }
  if (hasLayers && opts.includeNetter !== false) {
    items.push(
      ...buildNetterHandForearmPieces(handResult, {
        fcoSkel,
        showArm,
        showBones,
        showLigaments,
        showTendons,
        theme,
        skinOpaque: showSkin && !skinTranslucent,
        colorOverrides: ov,
        individualAnatomyPicking: Boolean(opts.individualAnatomyPicking),
        procedural: proc,
      })
    );
  }
  if (hasLayers && showMuscles) {
    items.push(
      ...buildNetterHandMuscles(handResult, {
        fcoSkel,
        showArm,
        theme,
        skinOpaque: showSkin && !skinTranslucent,
        colorOverrides: ov,
        probePose: opts.probePose || null,
        probeType: opts.probeType || handResult.probeType || null,
        surfaceField: opts.surfaceField || null,
        individualAnatomyPicking: Boolean(opts.individualAnatomyPicking),
        procedural: proc,
      })
    );
  }

  if (hasLayers && (showVessels || showNerves)) {
    items.push(
      ...buildNetterHandVesselsAndNerves(handResult, {
        layers: { vessels: showVessels, nerves: showNerves },
        fcoSkel,
        showArm,
        individualAnatomyPicking: Boolean(opts.individualAnatomyPicking),
        procedural: proc,
        palette: {
          artery: ov?.artery || [0.85, 0.16, 0.20],
          vein: ov?.vein || [0.18, 0.44, 0.80],
          nerve: ov?.nerve || [0.92, 0.78, 0.28],
        },
      })
    );
  }

  // 3b. FASCIA ANTEBRAQUIAL PROFUNDA Y FASCIA DORSAL DE LA MANO (M-PRO-37, 100% procedurales)
  if (hasLayers && !skinOpaque && (showLigaments || showMuscles)) {
    const fasciaCol = ov?.aponeurosis || (theme === "paper" ? [0.80, 0.78, 0.72] : [0.88, 0.85, 0.78]);
    if (showArm && handResult.armBones?.ulna && handResult.armBones?.radius) {
      const fPos = [];
      const fIdx = [];
      const midProxF = scale3(add3(handResult.armBones.ulna.a, handResult.armBones.radius.a), 0.5);
      const midDistF = add3(wf.origin, scale3(fd.y, -0.35));
      const fSkinScale = proc?.skinCoupling?.forearmSkinScale ?? 1.0;
      const hypoThick = (proc?.hypodermisThickCm ?? 0.175) * (fcoSkel?.profileScale || 1.0);
      const rProxF = Math.max(1.2, 3.24 * fSkinScale - hypoThick - 0.18);
      const rMidF = Math.max(1.2, 3.42 * fSkinScale - hypoThick - 0.18);
      const rWristF = Math.max(1.1, (fcoMesh?.cuffRadiusCm || 2.05) - hypoThick - 0.14);
      const rFlatF = Math.max(fcoMesh?.cuffFlatRatio || 0.82, 0.80);
      const dVec = sub3(midDistF, midProxF);
      const len = Math.hypot(dVec[0], dVec[1], dVec[2]);
      if (len > 1e-4) {
        const tAx = scale3(dVec, 1 / len);
        const proj = sub3(fd.z, scale3(tAx, fd.z[0] * tAx[0] + fd.z[1] * tAx[1] + fd.z[2] * tAx[2]));
        const pLen = Math.hypot(proj[0], proj[1], proj[2]);
        const vAx = pLen > 1e-3 ? scale3(proj, 1 / pLen) : norm3(cross3(tAx, [0, 1, 0]));
        const uAx = norm3(cross3(vAx, tAx));
        const segs = 16;
        const ringDefs = [
          { frac: 0.06, r: rProxF },
          { frac: 0.30, r: rMidF },
          { frac: 0.68, r: rMidF * 0.56 + rWristF * 0.44 },
          { frac: 0.96, r: rWristF },
        ];
        for (const rd of ringDefs) {
          const c = add3(midProxF, scale3(dVec, rd.frac));
          const rv = rd.r * rFlatF;
          for (let s = 0; s < segs; s++) {
            const ang = (s / segs) * Math.PI * 2;
            const ca = Math.cos(ang); const sa = Math.sin(ang);
            fPos.push(
              c[0] + uAx[0] * ca * rd.r + vAx[0] * sa * rv,
              c[1] + uAx[1] * ca * rd.r + vAx[1] * sa * rv,
              c[2] + uAx[2] * ca * rd.r + vAx[2] * sa * rv
            );
          }
        }
        for (let i = 0; i < ringDefs.length - 1; i++) {
          for (let s = 0; s < segs; s++) {
            const sn = (s + 1) % segs;
            const p0 = i * segs + s; const p1 = i * segs + sn;
            const p2 = (i + 1) * segs + s; const p3 = (i + 1) * segs + sn;
            fIdx.push(p0, p1, p3, p0, p3, p2);
          }
        }
        items.push({
          id: "netter_antebrachial_fascia",
          pickId: "netter_antebrachial_fascia",
          label: "Fascia antebraquial profunda (Fascia antebrachii)",
          mesh: finalizeMesh(fPos, fIdx),
          color3D: fasciaCol,
          materialId: 5,
          opacity: 0.32,
          cullBackFaces: true,
          transparentOrder: 5,
          noOutline: true,
          visible: true,
          shininess: 30,
          priority: 2.2,
        });
      }
    }
    if (fcoSkel && fcoSkel.fingers.length >= 5) {
      // Fascia dorsal de la mano (hoja fibrosa delgada sobre los metacarpianos 2–5)
      const dPos = [];
      const dIdx = [];
      const cols = 4; // index..pinky
      const rows = 3; // proximal -> mid -> distal metacarpal
      const mFingers = [fcoSkel.fingers[1], fcoSkel.fingers[2], fcoSkel.fingers[3], fcoSkel.fingers[4]];
      for (let r = 0; r < rows; r++) {
        const t = 0.14 + (r / (rows - 1)) * 0.72;
        for (let c = 0; c < cols; c++) {
          const f = mFingers[c];
          const p0 = f.joints[0]; const p1 = f.joints[1];
          const pt = add3(p0, scale3(sub3(p1, p0), t));
          const lifted = add3(pt, scale3(wf.z, -0.30 * (fcoSkel.profileScale || 1.0)));
          dPos.push(lifted[0], lifted[1], lifted[2]);
        }
      }
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
          const a = r * cols + c;
          const b = a + 1;
          const d = a + cols;
          const e = d + 1;
          dIdx.push(a, d, e, a, e, b, a, e, d, a, b, e);
        }
      }
      if (dIdx.length > 0) {
        items.push({
          id: "netter_dorsal_hand_fascia",
          pickId: "netter_dorsal_hand_fascia",
          label: "Fascia dorsal de la mano (Fascia dorsalis manus)",
          mesh: finalizeMesh(dPos, dIdx),
          color3D: fasciaCol,
          materialId: 5,
          opacity: 0.34,
          cullBackFaces: false,
          transparentOrder: 5,
          noOutline: true,
          visible: true,
          shininess: 28,
          priority: 2.25,
        });
      }
    }
  }

  // 4. CAPA 6: PIEL HISTOLÓGICA EN 3 CAPAS (Subcutáneo/Hipodermis → Dermis → Epidermis)
  if (includeOrganic) {
    const isTranslucent = skinTranslucent;
    const dermisCol = ov?.dermis || (theme === "paper" ? [0.78, 0.45, 0.39] : [0.85, 0.51, 0.44]);
    const hypoCol = ov?.hypodermis || (theme === "paper" ? [0.82, 0.68, 0.34] : [0.90, 0.76, 0.40]);
    const baseOpacity = skinOpacityOverride !== null ? skinOpacityOverride : (isTranslucent ? palette.hybridOpacity : 0.96);

    if (useFcoMesh && fcoMesh) {
      if (buildSubLayers && showHypodermis && fcoMesh.hypodermisMesh) {
        const isOuter = !showDermis && !showSkin;
        const hOp = isOuter ? Math.max(baseOpacity, 0.88) : Math.min(0.46, Math.max(0.24, baseOpacity + 0.14));
        items.push({
          id: "hand_skin_hypodermis",
          pickId: "hand_skin_hypodermis",
          label: "Tejido subcutáneo / Hipodermis (panículo adiposo palmar)",
          mesh: fcoMesh.hypodermisMesh,
          color3D: hypoCol,
          materialId: 6,
          opacity: hOp,
          cullBackFaces: true,
          transparentOrder: 10,
          noOutline: !isOuter,
          visible: true,
          shininess: 18,
          priority: isOuter ? 3.85 : 1.25,
        });
      }
      if (buildSubLayers && showDermis && fcoMesh.dermisMesh) {
        const isOuter = !showSkin;
        const dOp = isOuter ? Math.max(baseOpacity, 0.86) : Math.min(0.40, Math.max(0.20, baseOpacity + 0.08));
        items.push({
          id: "hand_skin_dermis",
          pickId: "hand_skin_dermis",
          label: "Dermis (colágeno y red vascular dérmica)",
          mesh: fcoMesh.dermisMesh,
          color3D: dermisCol,
          materialId: 6,
          opacity: dOp,
          cullBackFaces: true,
          transparentOrder: 20,
          noOutline: !isOuter,
          visible: true,
          shininess: 22,
          priority: isOuter ? 3.95 : 1.38,
        });
      }
      if (showSkin) {
        const useSkinOutline = skinOutlineOpt !== null ? skinOutlineOpt : !isTranslucent;
        items.push({
          id: "hand_fco_skin",
          pickId: "hand_fco_skin",
          label: `Epidermis · Mano 3D FCO LAB (${handResult.handedness === "left" ? "Izquierda" : "Derecha"} · CC BY 4.0)`,
          mesh: fcoMesh,
          color3D: isTranslucent ? palette.skinHybrid : palette.skinOrganic,
          materialId: 6,
          opacity: baseOpacity,
          cullBackFaces: true,
          transparentOrder: 30,
          noOutline: !useSkinOutline,
          visible: true,
          shininess: skinShininessOverride !== null ? skinShininessOverride : (isTranslucent ? 20 : 24),
          priority: isTranslucent ? 1.5 : 4.1,
        });

        // M-PRO-37: Uñas dorsales curvas anatómicas (D1–D5) apoyadas sobre la piel real de fco-hand.bin (100% procedurales + picking individual)
        if (fcoSkel && Array.isArray(fcoSkel.fingers) && fcoMesh.positions && fcoMesh.positions.length > 0) {
          const nailPos = [];
          const nailIdx = [];
          const fPos = fcoMesh.positions;
          const fNorm = fcoMesh.normals;
          const sideSign = handResult.handedness === "left" ? -1 : 1;
          const nailScale = (fcoSkel.profileScale || 1.0) * Math.min(1.16, Math.max(0.86, proc?.boneCaliber ?? 1.0));
          const individualNails = Boolean(opts.individualAnatomyPicking);
          const nailLabels = {
            thumb:  { id: "hand_nail_1", label: "Uña del pulgar — Lámina ungueal (D1)" },
            index:  { id: "hand_nail_2", label: "Uña del índice — Lámina ungueal (D2)" },
            middle: { id: "hand_nail_3", label: "Uña del dedo medio — Lámina ungueal (D3)" },
            ring:   { id: "hand_nail_4", label: "Uña del anular — Lámina ungueal (D4)" },
            pinky:  { id: "hand_nail_5", label: "Uña del meñique — Lámina ungueal (D5)" },
          };
          const nailSpecs = fcoSkel.fingers.map((f) => {
            const dip = f.joints[f.joints.length - 2];
            const tip = f.joints[f.joints.length - 1];
            const dir = sub3(tip, dip);
            const len = Math.hypot(dir[0], dir[1], dir[2]);
            const yAx = len > 1e-4 ? scale3(dir, 1 / len) : wf.y;
            const rBone = f.radii[f.radii.length - 1] || 0.24;
            const mid = add3(dip, scale3(dir, 0.58));
            let dRef;
            if (f.id === "thumb") {
              const rawD = add3(scale3(wf.x, sideSign * 0.72), scale3(wf.z, -0.69));
              dRef = norm3(sub3(rawD, scale3(yAx, rawD[0] * yAx[0] + rawD[1] * yAx[1] + rawD[2] * yAx[2])));
            } else {
              const cD = cross3(yAx, wf.x);
              dRef = Math.hypot(cD[0], cD[1], cD[2]) > 0.12 ? norm3(cD) : norm3(scale3(wf.z, -1));
            }
            const xAx = norm3(cross3(yAx, dRef));
            const zAx = norm3(cross3(xAx, yAx));
            return {
              id: f.id, mid, yAx, xAx, zAx, len, rBone,
              proxSum: 0, proxN: 0, midSum: 0, midN: 0, distSum: 0, distN: 0,
            };
          });
          // EC-12: Barrido en 3 bandas (proximal/centro/distal) sobre fcoMesh.positions para seguir la pendiente real del lecho ungueal sin flotación
          for (let i = 0; i < fPos.length; i += 6) {
            const px = fPos[i];
            const py = fPos[i + 1];
            const pz = fPos[i + 2];
            for (let fi = 0; fi < nailSpecs.length; fi++) {
              const ns = nailSpecs[fi];
              const dx = px - ns.mid[0];
              const dy = py - ns.mid[1];
              const dz = pz - ns.mid[2];
              if (Math.abs(dx) > 1.10 || Math.abs(dy) > 1.10 || Math.abs(dz) > 1.10) continue;
              const along = dx * ns.yAx[0] + dy * ns.yAx[1] + dz * ns.yAx[2];
              if (Math.abs(along) > 0.38) continue;
              const lat = Math.abs(dx * ns.xAx[0] + dy * ns.xAx[1] + dz * ns.xAx[2]);
              if (lat > ns.rBone * 0.85) continue;
              if (fNorm) {
                const nDot = fNorm[i] * ns.zAx[0] + fNorm[i + 1] * ns.zAx[1] + fNorm[i + 2] * ns.zAx[2];
                if (nDot <= 0.30) continue;
              }
              const dors = dx * ns.zAx[0] + dy * ns.zAx[1] + dz * ns.zAx[2];
              if (dors > 0.05 && dors < 1.05) {
                if (along < -0.10) { ns.proxSum += dors; ns.proxN++; }
                else if (along > 0.10) { ns.distSum += dors; ns.distN++; }
                else { ns.midSum += dors; ns.midN++; }
              }
            }
          }
          for (const ns of nailSpecs) {
            const dMid = ns.midN > 0 ? ns.midSum / ns.midN : (ns.proxN > 0 ? ns.proxSum / ns.proxN : ns.rBone * 1.12);
            const dProx = ns.proxN > 0 ? ns.proxSum / ns.proxN : dMid;
            const dDist = ns.distN > 0 ? ns.distSum / ns.distN : dMid;
            // Inclinar yAx/zAx suavemente siguiendo la pendiente longitudinal real de la falange distal
            const slope = Math.max(-0.42, Math.min(0.42, (dDist - dProx) / 0.44));
            const yFit = norm3(add3(ns.yAx, scale3(ns.zAx, slope)));
            const zFit = norm3(cross3(ns.xAx, yFit));
            // Embeber la base en la piel del dedo (cero espacio de aire incluso en zoom macro)
            const dorsOff = dMid - 0.006;
            const nailCenter = add3(ns.mid, scale3(ns.zAx, dorsOff));
            const halfW = (ns.id === "thumb" ? 0.48 : ns.id === "pinky" ? 0.28 : ns.id === "middle" ? 0.37 : 0.34) * nailScale;
            const halfL = Math.min(0.60, Math.max(0.36, ns.len * 0.31)) * nailScale;
            if (individualNails) {
              const pN = []; const iN = [];
              appendCurvedNailPlate(pN, iN, nailCenter, ns.xAx, yFit, zFit, halfW, halfL, 0.056 * nailScale);
              const meta = nailLabels[ns.id] || { id: `hand_nail_${ns.id}`, label: `Uña (${ns.id})` };
              items.push({
                id: meta.id,
                pickId: meta.id,
                label: meta.label,
                mesh: finalizeMesh(pN, iN),
                color3D: palette.nail,
                materialId: 1,
                opacity: isTranslucent ? Math.min(0.86, baseOpacity + 0.36) : 0.99,
                cullBackFaces: true,
                transparentOrder: 32,
                noOutline: true,
                visible: true,
                shininess: 76,
                priority: isTranslucent ? 1.85 : 4.35,
              });
            } else {
              appendCurvedNailPlate(nailPos, nailIdx, nailCenter, ns.xAx, yFit, zFit, halfW, halfL, 0.056 * nailScale);
            }
          }
          if (!individualNails && nailIdx.length > 0) {
            items.push({
              id: "hand_fco_nails",
              pickId: "hand_fco_nails",
              label: "Uñas dorsales (lámina ungueal D1–D5)",
              mesh: finalizeMesh(nailPos, nailIdx),
              color3D: palette.nail,
              materialId: 1,
              opacity: isTranslucent ? Math.min(0.86, baseOpacity + 0.36) : 0.99,
              cullBackFaces: true,
              transparentOrder: 32,
              noOutline: true,
              visible: true,
              shininess: 76,
              priority: isTranslucent ? 1.85 : 4.35,
            });
          }
        }
      }

      // Antebrazo conectado concéntricamente al centro real del puño FCO (M-PRO-28/37: 3 capas histológicas 6a/6b/6c)
      if (showArm) {
        const hum = handResult.armBones.humerus;
        const midProx = scale3(add3(handResult.armBones.ulna.a, handResult.armBones.radius.a), 0.5);
        const fSkinScale = proc?.skinCoupling?.forearmSkinScale ?? 1.0;
        const cuffTarget = add3(fcoMesh.cuffCenter || wf.origin, scale3(fd.y, 0.06));
        const rWrist = Math.max((fcoMesh.cuffRadiusCm || 2.05) * 0.995, 2.02);
        const rFlat = Math.max(fcoMesh.cuffFlatRatio || 0.82, 0.80);
        const rProx = 3.24 * fSkinScale;
        const rMid = 3.42 * fSkinScale;
        // M-PRO-37: Capas histológicas concéntricas completas en el antebrazo (6a Tejido graso/subcutáneo, 6b Dermis, 6c Epidermis)
        const buildForearmLoftMesh = (radialShrinkCm = 0) => {
          const p = [];
          const ix = [];
          const sr = (val) => Math.max(0.65, val - radialShrinkCm);
          const appendLoft = (pA, pB, ringDefs, segs = 18, flatAxis = fd.z, flatRatio = rFlat, capDistal = true) => {
            const dVec = sub3(pB, pA);
            const len = Math.hypot(dVec[0], dVec[1], dVec[2]);
            if (len < 1e-4) return;
            const tAx = scale3(dVec, 1 / len);
            const proj = sub3(flatAxis, scale3(tAx, flatAxis[0] * tAx[0] + flatAxis[1] * tAx[1] + flatAxis[2] * tAx[2]));
            const pLen = Math.hypot(proj[0], proj[1], proj[2]);
            const vAx = pLen > 1e-3 ? scale3(proj, 1 / pLen) : norm3(cross3(tAx, Math.abs(tAx[1]) < 0.88 ? [0, 1, 0] : [1, 0, 0]));
            const uAx = norm3(cross3(vAx, tAx));
            const base = p.length / 3;
            for (const rd of ringDefs) {
              const c = add3(pA, scale3(dVec, rd.frac));
              const r = sr(rd.r);
              const rv = r * flatRatio;
              for (let s = 0; s < segs; s++) {
                const ang = (s / segs) * Math.PI * 2;
                const ca = Math.cos(ang);
                const sa = Math.sin(ang);
                p.push(
                  c[0] + uAx[0] * ca * r + vAx[0] * sa * rv,
                  c[1] + uAx[1] * ca * r + vAx[1] * sa * rv,
                  c[2] + uAx[2] * ca * r + vAx[2] * sa * rv
                );
              }
            }
            for (let i = 0; i < ringDefs.length - 1; i++) {
              for (let s = 0; s < segs; s++) {
                const sn = (s + 1) % segs;
                const p0 = base + i * segs + s;
                const p1 = base + i * segs + sn;
                const p2 = base + (i + 1) * segs + s;
                const p3 = base + (i + 1) * segs + sn;
                ix.push(p0, p1, p3, p0, p3, p2);
              }
            }
            const tipA = add3(pA, scale3(dVec, ringDefs[0].frac - 0.015));
            const capA = p.length / 3;
            p.push(tipA[0], tipA[1], tipA[2]);
            for (let s = 0; s < segs; s++) {
              const sn = (s + 1) % segs;
              ix.push(capA, base + sn, base + s);
            }
            if (capDistal) {
              const capB = p.length / 3;
              p.push(pB[0], pB[1], pB[2]);
              const lastBase = base + (ringDefs.length - 1) * segs;
              for (let s = 0; s < segs; s++) {
                const sn = (s + 1) % segs;
                ix.push(capB, lastBase + s, lastBase + sn);
              }
            }
          };
          appendLoft(midProx, cuffTarget, [
            { frac: -0.09, r: rProx * 0.42 },
            { frac: -0.05, r: rProx * 0.76 },
            { frac: 0.0, r: rProx * 0.96 },
            { frac: 0.08, r: rProx },
            { frac: 0.30, r: rMid },
            { frac: 0.72, r: rMid * 0.58 + rWrist * 0.42 },
            { frac: 1.0, r: rWrist },
          ], 18, fd.z, rFlat, false);
          if (showUpperArm) {
            const rSh = 3.80 * fSkinScale;
            appendLoft(hum.a, hum.b, [
              { frac: -0.06, r: rSh * 0.48 },
              { frac: -0.02, r: rSh * 0.85 },
              { frac: 0.06, r: rSh },
              { frac: 0.48, r: 3.55 * fSkinScale },
              { frac: 1.0, r: rProx },
            ]);
          }
          return finalizeMesh(p, ix);
        };

        const dermShrink = (proc?.dermisThickCm ?? 0.085) * (fcoSkel?.profileScale || 1.0);
        const hypoShrink = (proc?.hypodermisThickCm ?? 0.175) * (fcoSkel?.profileScale || 1.0) * 1.18;

        if (buildSubLayers && showHypodermis) {
          const isOuter = !showDermis && !showSkin;
          const hOp = isOuter ? Math.max(baseOpacity, 0.88) : Math.min(0.46, Math.max(0.24, baseOpacity + 0.14));
          items.push({
            id: "forearm_skin_hypodermis",
            pickId: "forearm_skin_hypodermis",
            label: "Tejido subcutáneo / Hipodermis del antebrazo (panículo adiposo)",
            mesh: buildForearmLoftMesh(hypoShrink),
            color3D: hypoCol,
            materialId: 6,
            opacity: hOp,
            cullBackFaces: true,
            transparentOrder: 10,
            noOutline: !isOuter,
            visible: true,
            shininess: 18,
            priority: isOuter ? 3.82 : 1.22,
          });
        }
        if (buildSubLayers && showDermis) {
          const isOuter = !showSkin;
          const dOp = isOuter ? Math.max(baseOpacity, 0.86) : Math.min(0.40, Math.max(0.20, baseOpacity + 0.08));
          items.push({
            id: "forearm_skin_dermis",
            pickId: "forearm_skin_dermis",
            label: "Dermis del antebrazo (colágeno y plexo dérmico)",
            mesh: buildForearmLoftMesh(dermShrink),
            color3D: dermisCol,
            materialId: 6,
            opacity: dOp,
            cullBackFaces: true,
            transparentOrder: 20,
            noOutline: !isOuter,
            visible: true,
            shininess: 22,
            priority: isOuter ? 3.92 : 1.35,
          });
        }
        if (showSkin || (!showDermis && !showHypodermis)) {
          items.push({
            id: "hand_organic_forearm",
            pickId: "hand_organic_forearm",
            label: showUpperArm ? "Epidermis · Brazo y antebrazo" : "Epidermis · Piel del antebrazo",
            mesh: buildForearmLoftMesh(0),
            color3D: ov?.forearmSkin || (showSkin ? (isTranslucent ? palette.skinHybrid : palette.skinOrganic) : (showDermis ? dermisCol : hypoCol)),
            materialId: 6,
            opacity: baseOpacity,
            cullBackFaces: true,
            transparentOrder: 30,
            noOutline: skinOutlineOpt !== null ? !skinOutlineOpt : isTranslucent,
            visible: true,
            shininess: skinShininessOverride !== null ? skinShininessOverride : (isTranslucent ? 20 : 24),
            priority: isTranslucent ? 1.4 : 4.0,
          });
        }
      }
    } else {
      const skinPos = [];
      const skinIdx = [];
      const nailPos = [];
      const nailIdx = [];

    // Puente de muñeca, palma ligeramente más plana dorsovolar, tenar e hipotenar
    appendEllipsoid(skinPos, skinIdx, wf.origin, wf.x, wf.y, wf.z, 2.18, 1.35, 1.48, 4, 7);
    appendEllipsoid(skinPos, skinIdx, handResult.palmCenter, wf.x, wf.y, wf.z, 3.40, 3.60, 1.08, 5, 9);
    appendEllipsoid(skinPos, skinIdx, handResult.thenarCenter, wf.x, wf.y, wf.z, 1.58, 2.05, 1.12, 4, 7);
    appendEllipsoid(skinPos, skinIdx, handResult.hypothenarCenter, wf.x, wf.y, wf.z, 1.38, 2.25, 1.02, 4, 7);

    // Comisuras interdigitales (web spaces) y tendones extensores dorsales
    const fList = ["thumb", "index", "middle", "ring", "pinky"].map((k) => handResult.fingers[k]).filter(Boolean);
    for (let i = 0; i < fList.length - 1; i++) {
      const aMcp = fList[i].joints[1]?.pos;
      const bMcp = fList[i + 1].joints[1]?.pos;
      if (aMcp && bMcp) {
        const mid = scale3(add3(aMcp, bMcp), 0.5);
        const wCenter = i === 0 ? add3(mid, scale3(wf.y, -0.35)) : mid;
        appendEllipsoid(skinPos, skinIdx, wCenter, wf.x, wf.y, wf.z, i === 0 ? 0.95 : 0.62, i === 0 ? 0.95 : 0.58, 0.56, 3, 5);
      }
    }
    for (const fk of ["index", "middle", "ring", "pinky"]) {
      const f = handResult.fingers[fk];
      if (!f) continue;
      const cDorsal = add3(f.joints[0].pos, scale3(wf.z, -0.68));
      const mDorsal = add3(f.joints[1].pos, scale3(wf.z, -0.56));
      appendSoftLimbSegment(skinPos, skinIdx, cDorsal, mDorsal, 0.22, 0.20, 0.18, 5);
    }

    // Dedos orgánicos con contorno suave, nudillos articulares y uñas dorsales diferenciadas
    for (const f of Object.values(handResult.fingers)) {
      for (let i = 0; i < f.bones.length; i++) {
        const b = f.bones[i];
        if (i === 0 && f.id !== "thumb") continue;
        appendSoftLimbSegment(skinPos, skinIdx, b.a, b.b, b.radius * 1.14, b.radius * 1.07, b.radius * 0.99, 6);
      }
      for (const j of f.joints) {
        if (j.name === "CMC" || j.name === "TIP") continue;
        const kr = j.name === "MCP" ? f.radii[1] * 1.06 : j.name === "IP" ? f.radii[2] * 1.04 : f.radii[2] * 1.03;
        appendSphere(skinPos, skinIdx, j.pos, kr, 3, 5);
      }
      const distBone = f.bones[f.bones.length - 1];
      const tip = f.joints[f.joints.length - 1];
      appendSphere(skinPos, skinIdx, tip.pos, f.radii[3] * 1.02, 4, 5);
      // Uña dorsal diferenciada sobre la cara dorsal (-frame.z) de la falange distal
      if (distBone && tip.frame) {
        const nailCenter = add3(
          scale3(add3(distBone.a, distBone.b), 0.56),
          scale3(tip.frame.z, -f.radii[3] * 0.86)
        );
        appendEllipsoid(
          nailPos,
          nailIdx,
          nailCenter,
          tip.frame.x,
          tip.frame.y,
          tip.frame.z,
          f.radii[3] * 0.68,
          Math.hypot(distBone.b[0] - distBone.a[0], distBone.b[1] - distBone.a[1], distBone.b[2] - distBone.a[2]) * 0.34,
          0.09,
          3,
          5
        );
      }
    }

    // Antebrazo blando con relieve braquiorradial + tapa redondeada de codo
    if (showArm) {
      const midProx = scale3(add3(handResult.armBones.ulna.a, handResult.armBones.radius.a), 0.5);
      const midDist = scale3(add3(handResult.armBones.ulna.b, handResult.armBones.radius.b), 0.5);
      appendSoftLimbSegment(skinPos, skinIdx, midProx, midDist, 3.25, 3.45, 2.15, 9, wf.z, 0.86);
      appendSphere(skinPos, skinIdx, midProx, 3.05, 4, 7);
    }

      const procMesh = finalizeMesh(skinPos, skinIdx);
      const fbHypo = proc ? proc.hypodermisThickCm : 0.16;
      const fbDerm = proc ? proc.dermisThickCm : 0.08;
      if (showHypodermis) {
        const hPos = new Float32Array(procMesh.positions.length);
        for (let i = 0; i < procMesh.positions.length; i += 3) {
          hPos[i] = procMesh.positions[i] - procMesh.normals[i] * fbHypo;
          hPos[i + 1] = procMesh.positions[i + 1] - procMesh.normals[i + 1] * fbHypo;
          hPos[i + 2] = procMesh.positions[i + 2] - procMesh.normals[i + 2] * fbHypo;
        }
        const isOuter = !showDermis && !showSkin;
        items.push({
          id: "hand_skin_hypodermis",
          pickId: "hand_skin_hypodermis",
          label: "Tejido subcutáneo / Hipodermis",
          mesh: { positions: hPos, normals: procMesh.normals, indices: procMesh.indices, bounds: computeBounds(hPos), ephemeral: true },
          color3D: hypoCol,
          materialId: 6,
          opacity: isOuter ? 0.88 : 0.34,
          cullBackFaces: true,
          transparentOrder: 10,
          noOutline: !isOuter,
          visible: true,
          shininess: 18,
          priority: isOuter ? 3.85 : 1.25,
        });
      }
      if (showDermis) {
        const dPos = new Float32Array(procMesh.positions.length);
        for (let i = 0; i < procMesh.positions.length; i += 3) {
          dPos[i] = procMesh.positions[i] - procMesh.normals[i] * fbDerm;
          dPos[i + 1] = procMesh.positions[i + 1] - procMesh.normals[i + 1] * fbDerm;
          dPos[i + 2] = procMesh.positions[i + 2] - procMesh.normals[i + 2] * fbDerm;
        }
        const isOuter = !showSkin;
        items.push({
          id: "hand_skin_dermis",
          pickId: "hand_skin_dermis",
          label: "Dermis",
          mesh: { positions: dPos, normals: procMesh.normals, indices: procMesh.indices, bounds: computeBounds(dPos), ephemeral: true },
          color3D: dermisCol,
          materialId: 6,
          opacity: isOuter ? 0.86 : 0.30,
          cullBackFaces: true,
          transparentOrder: 20,
          noOutline: !isOuter,
          visible: true,
          shininess: 22,
          priority: isOuter ? 3.95 : 1.38,
        });
      }
      if (showSkin) {
        items.push({
          id: "hand_organic_skin",
          pickId: "hand_organic_skin",
          label: `Epidermis · Mano Anatómica (${handResult.handedness === "right" ? "Derecha" : "Izquierda"})`,
          mesh: procMesh,
          color3D: isTranslucent ? palette.skinHybrid : palette.skinOrganic,
          materialId: 6,
          opacity: skinOpacityOverride !== null ? skinOpacityOverride : (isTranslucent ? palette.hybridOpacity : palette.organicOpacity),
          cullBackFaces: true,
          transparentOrder: 30,
          noOutline: isTranslucent,
          visible: true,
          shininess: isTranslucent ? 16 : 24,
          priority: isTranslucent ? 1.5 : 4.1,
        });
      }

      if (nailIdx.length > 0 && !isTranslucent) {
        items.push({
          id: "hand_organic_nails",
          pickId: null,
          label: "Uñas dorsales",
          mesh: finalizeMesh(nailPos, nailIdx),
          color3D: palette.nail,
          opacity: 0.98,
          cullBackFaces: true,
          transparentOrder: 32,
          noOutline: true,
          visible: true,
          shininess: 58,
          priority: 4.3,
        });
      } else if (nailIdx.length > 0 && isTranslucent) {
        items.push({
          id: "hand_organic_nails",
          pickId: null,
          label: "Uñas dorsales",
          mesh: finalizeMesh(nailPos, nailIdx),
          color3D: palette.nail,
          opacity: 0.55,
          cullBackFaces: true,
          transparentOrder: 32,
          noOutline: true,
          visible: true,
          shininess: 46,
          priority: 1.7,
        });
      }
    }
  }

  // 3. Anillos de anclaje cutáneo (solo dedos realmente próximos/apoyados sobre la piel)
  const anchorsToDraw = useFcoMesh && fcoMesh && Array.isArray(fcoMesh.fcoSkinAnchors)
    ? fcoMesh.fcoSkinAnchors
    : handResult.skinAnchors;
  for (let i = 0; i < anchorsToDraw.length; i++) {
    const a = anchorsToDraw[i];
    items.push({
      id: `hand_skin_anchor_${i}`,
      pickId: null,
      mesh: buildRingPad(a.point, a.normal, 0.62),
      color3D: palette.anchor,
      emissive: theme === "paper" ? 0.28 : 0.52,
      opacity: 0.86,
      transparentOrder: 40,
      noOutline: true,
      visible: true,
      priority: 4.8,
    });
  }

  // 4. Discos de contacto yema ↔ carcasa del transductor (M-PRO-3)
  if (Array.isArray(handResult.gripContacts)) {
    let cIdx = 0;
    for (const c of handResult.gripContacts) {
      if (c && c.role === "probe" && c.touching && c.surfacePoint && c.normalWorld) {
        items.push({
          id: `hand_grip_contact_${cIdx++}`,
          pickId: null,
          mesh: buildRingPad(c.surfacePoint, c.normalWorld, 0.34),
          color3D: palette.contactOk,
          emissive: theme === "paper" ? 0.24 : 0.48,
          opacity: 0.90,
          transparentOrder: 42,
          noOutline: true,
          visible: true,
          priority: 4.9,
        });
      }
    }
  }

  return items;
}

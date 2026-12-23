/**
 * Red Vascular (Arterias y Venas) y Nerviosa Articulada de Mano, Muñeca y Antebrazo (`M-PRO-33`).
 * (`objetos/mano-biomecanica/vasos-mano-netter.mjs`).
 *
 * Referencias gráficas: Netter, Atlas de Anatomía Humana, 5a edición:
 *   - Lám. 449–450: Arterias y nervios palmares (arterias radial y cubital, arcos palmares
 *     superficial y profundo, arterias digitales palmares comunes y propias, nervios mediano y cubital).
 *   - Lám. 453–455: Red venosa dorsal de la mano, arco venoso dorsal, venas cefálica y basílica
 *     distales, y ramo superficial del nervio radial.
 *
 * Nota: calibres y desplazamientos geométricos son aproximaciones educativas del simulador
 * (PENDIENTE DE VERIFICAR contra mediciones angiográficas/ecográficas morfométricas).
 * Módulo puro: CERO dependencias de DOM o WebGL.
 */

import { computeBounds, computeVertexNormals } from "../../lib/decode-atlas.mjs?v=20261221f";
import {
  add3,
  sub3,
  scale3,
  dot3,
  cross3,
  norm3,
} from "../../superficies-base/surface-contract.mjs?v=20261221f";

export const NETTER_VASCULAR_NERVE_CATALOG = Object.freeze([
  Object.freeze({ id: "hand_artery_radial", label: "Arteria radial y rama del pulgar", group: "artery", layer: "vessels", netterPlate: "449, 450, 454" }),
  Object.freeze({ id: "hand_artery_ulnar", label: "Arteria cubital (canal de Guyon)", group: "artery", layer: "vessels", netterPlate: "449, 450" }),
  Object.freeze({ id: "hand_artery_palmar_arch_superficial", label: "Arco palmar arterial superficial", group: "artery", layer: "vessels", netterPlate: "449" }),
  Object.freeze({ id: "hand_artery_palmar_arch_deep", label: "Arco palmar arterial profundo", group: "artery", layer: "vessels", netterPlate: "450" }),
  Object.freeze({ id: "hand_artery_digital_palmar", label: "Arterias digitales palmares comunes y propias (D1–D5)", group: "artery", layer: "vessels", netterPlate: "449, 450" }),
  Object.freeze({ id: "hand_vein_dorsal_arch", label: "Arco y red venosa dorsal de la mano", group: "vein", layer: "vessels", netterPlate: "453, 455" }),
  Object.freeze({ id: "hand_vein_cephalic", label: "Vena cefálica (borde radial distal)", group: "vein", layer: "vessels", netterPlate: "453, 455" }),
  Object.freeze({ id: "hand_vein_basilic", label: "Vena basílica (borde cubital distal)", group: "vein", layer: "vessels", netterPlate: "453, 455" }),
  Object.freeze({ id: "hand_nerve_median", label: "Nervio mediano (túnel carpiano y ramos D1–D4)", group: "nerve", layer: "nerves", netterPlate: "449, 450" }),
  Object.freeze({ id: "hand_nerve_ulnar", label: "Nervio cubital (canal de Guyon y ramos D4–D5)", group: "nerve", layer: "nerves", netterPlate: "449, 450" }),
  Object.freeze({ id: "hand_nerve_radial_superficial", label: "Nervio radial (ramo superficial dorsal)", group: "nerve", layer: "nerves", netterPlate: "454, 455" }),
]);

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

function lerp3(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function frameToWorld(f, lx, ly, lz) {
  return [
    f.origin[0] + f.x[0] * lx + f.y[0] * ly + f.z[0] * lz,
    f.origin[1] + f.x[1] * lx + f.y[1] * ly + f.z[1] * lz,
    f.origin[2] + f.x[2] * lx + f.y[2] * ly + f.z[2] * lz,
  ];
}

/** Construye marco ortonormal de un segmento óseo con +z apuntando hacia palmar. */
function makeSegmentFrame(a, b, palmarRef) {
  const dy = sub3(b, a);
  const len = Math.hypot(dy[0], dy[1], dy[2]);
  if (len < 1e-4) return null;
  const y = scale3(dy, 1 / len);
  let z = sub3(palmarRef, scale3(y, dot3(palmarRef, y)));
  if (Math.hypot(z[0], z[1], z[2]) < 1e-4) {
    const alt = Math.abs(y[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    z = sub3(alt, scale3(y, dot3(alt, y)));
  }
  z = norm3(z);
  const x = norm3(cross3(y, z));
  return { origin: a, x, y, z, len };
}

/** Tubo continuo con transporte paralelo y extremos redondeados (cero cortes en curvas). */
function appendVesselTube(pos, idx, pts, rStart, rEnd = rStart, segs = 6) {
  if (!pts || pts.length < 2) return;
  const clean = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const d = sub3(pts[i], clean[clean.length - 1]);
    if (Math.hypot(d[0], d[1], d[2]) > 0.035) clean.push(pts[i]);
  }
  if (clean.length < 2) return;

  const n = clean.length;
  const tangs = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) tangs.push(norm3(sub3(clean[1], clean[0])));
    else if (i === n - 1) tangs.push(norm3(sub3(clean[n - 1], clean[n - 2])));
    else {
      const tIn = norm3(sub3(clean[i], clean[i - 1]));
      const tOut = norm3(sub3(clean[i + 1], clean[i]));
      const sum = add3(tIn, tOut);
      tangs.push(Math.hypot(sum[0], sum[1], sum[2]) > 1e-4 ? norm3(sum) : tOut);
    }
  }

  let u = Math.abs(tangs[0][2]) < 0.9 ? cross3(tangs[0], [0, 0, 1]) : cross3(tangs[0], [1, 0, 0]);
  u = norm3(u);
  let v = norm3(cross3(tangs[0], u));

  const rings = [];
  for (let i = 0; i < n; i++) {
    const t = tangs[i];
    if (i > 0) {
      let uProj = sub3(u, scale3(t, dot3(u, t)));
      if (Math.hypot(uProj[0], uProj[1], uProj[2]) < 1e-4) {
        uProj = Math.abs(t[2]) < 0.9 ? cross3(t, [0, 0, 1]) : cross3(t, [1, 0, 0]);
      }
      u = norm3(uProj);
      v = norm3(cross3(t, u));
    }
    const frac = i / (n - 1);
    const r = rStart + (rEnd - rStart) * frac;
    const base = pos.length / 3;
    rings.push(base);
    const c = clean[i];
    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const ca = Math.cos(ang) * r;
      const sa = Math.sin(ang) * r;
      pos.push(
        c[0] + u[0] * ca + v[0] * sa,
        c[1] + u[1] * ca + v[1] * sa,
        c[2] + u[2] * ca + v[2] * sa
      );
    }
  }

  for (let i = 0; i < n - 1; i++) {
    const b0 = rings[i];
    const b1 = rings[i + 1];
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      idx.push(b0 + s, b1 + s, b0 + sn, b0 + sn, b1 + s, b1 + sn);
    }
  }

  // Tapas suaves en inicio y final
  const startCap = pos.length / 3;
  const p0 = sub3(clean[0], scale3(tangs[0], rStart * 0.45));
  pos.push(p0[0], p0[1], p0[2]);
  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    idx.push(startCap, rings[0] + sn, rings[0] + s);
  }
  const endCap = pos.length / 3;
  const p1 = add3(clean[n - 1], scale3(tangs[n - 1], rEnd * 0.45));
  pos.push(p1[0], p1[1], p1[2]);
  const lastRing = rings[n - 1];
  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    idx.push(endCap, lastRing + s, lastRing + sn);
  }
}

/** Construye puntos de un arco cuadrático suave entre 3 puntos de control. */
function sampleQuadraticArc(p0, p1, p2, steps = 8) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    out.push([
      mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0],
      mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1],
      mt * mt * p0[2] + 2 * mt * t * p1[2] + t * t * p2[2],
    ]);
  }
  return out;
}

/**
 * Construye las mallas 3D de Arterias, Venas y Nervios de la mano/muñeca/antebrazo.
 * @param {object} handResult - Salida de `solveIsolatedArmHandFK` o `solveHandCoupledToTransducer`
 * @param {object} opts
 * @returns {Array<object>} drawItems compatibles con `Viewport3D`
 */
export function buildNetterHandVesselsAndNerves(handResult, opts = {}) {
  const layers = opts.layers || {};
  const showVessels = layers.vessels === true;
  const showNerves = layers.nerves === true;
  if (!showVessels && !showNerves) return [];

  const wf = handResult.frames?.wrist;
  const fd = handResult.frames?.forearmDistal || wf;
  if (!wf) return [];

  const s = handResult.handedness === "left" ? -1 : 1;
  const showArm = opts.showArm !== false;
  const fcoSkel = opts.fcoSkel || null;
  const palette = opts.palette || {};
  const arteryColor = palette.artery || [0.85, 0.16, 0.20];
  const veinColor = palette.vein || [0.18, 0.44, 0.80];
  const nerveColor = palette.nerve || [0.92, 0.78, 0.28];

  // Obtener cadenas de dedos sincronizadas (fcoSkel si existe, si no handResult.fingers)
  const fingerMap = {};
  if (fcoSkel && Array.isArray(fcoSkel.fingers)) {
    for (const f of fcoSkel.fingers) {
      fingerMap[f.id] = { joints: f.joints, radii: f.radii };
    }
  } else if (handResult.fingers) {
    for (const fk of ["thumb", "index", "middle", "ring", "pinky"]) {
      const f = handResult.fingers[fk];
      if (f) {
        fingerMap[fk] = {
          joints: f.joints.map((j) => j.pos),
          radii: f.radii || [0.42, 0.36, 0.30, 0.25],
        };
      }
    }
  }

  const thJ = fingerMap.thumb?.joints;
  const inJ = fingerMap.index?.joints;
  const miJ = fingerMap.middle?.joints;
  const riJ = fingerMap.ring?.joints;
  const piJ = fingerMap.pinky?.joints;
  if (!thJ || !inJ || !miJ || !riJ || !piJ) return [];

  const items = [];
  const fullForearm = Boolean(opts.includeFullForearm || opts.individualAnatomyPicking);
  const vScale = 0.85 + 0.45 * Math.min(1, Math.max(0, opts.procedural?.vascularity01 ?? 0.35));
  const forearmProxLen = showArm ? (fullForearm ? -22.5 : -16.5) : -3.2;

  // Puntos clave de muñeca / palma
  const pRadWrist = frameToWorld(wf, s * 1.52, -0.35, 0.62);
  const pUlnWrist = frameToWorld(wf, -s * 1.38, -0.25, 0.66);
  const pMidWrist = frameToWorld(wf, s * 0.08, -0.20, 0.56);

  // Palmar arches reference points (derived from live MCPs so they move with palmarArch & fcoSkel)
  const idxBase = lerp3(inJ[0], inJ[1], 0.52);
  const midBase = lerp3(miJ[0], miJ[1], 0.54);
  const rngBase = lerp3(riJ[0], riJ[1], 0.54);
  const pnkBase = lerp3(piJ[0], piJ[1], 0.50);

  const palmarShift = (pt, zOff) => add3(pt, scale3(wf.z, zOff));

  if (showVessels) {
    // -------------------------------------------------------------------------
    // 1. ARTERIA RADIAL + RAMA DEL PULGAR
    // -------------------------------------------------------------------------
    {
      const pos = [];
      const idx = [];
      const pRadFore = frameToWorld(fd, s * 1.48, forearmProxLen, 0.72);
      const pRadMid = frameToWorld(fd, s * 1.54, forearmProxLen * 0.45, 0.68);
      const pSnuffbox = frameToWorld(wf, s * 1.98, 0.68, 0.05);
      const pFirstWeb = lerp3(thJ[1], inJ[0], 0.46);
      const pFirstWebDors = palmarShift(pFirstWeb, -0.22);
      const pDeepRadEntry = palmarShift(lerp3(inJ[0], inJ[1], 0.34), 0.34);

      appendVesselTube(pos, idx, [pRadFore, pRadMid, pRadWrist, pSnuffbox, pFirstWebDors, pDeepRadEntry], 0.135, 0.095, 6);

      // Arteria principal del pulgar (acompaña 1.er MC -> falanges)
      const thPts = [pFirstWebDors];
      for (let k = 1; k < thJ.length; k++) {
        const prev = thJ[k - 1];
        const curr = thJ[k];
        const fSeg = makeSegmentFrame(prev, curr, wf.z);
        if (fSeg) {
          const offset = add3(scale3(fSeg.z, 0.24), scale3(fSeg.x, -s * 0.16));
          if (k === 1) thPts.push(add3(prev, offset));
          thPts.push(add3(curr, scale3(offset, k === thJ.length - 1 ? 0.65 : 0.9)));
        }
      }
      appendVesselTube(pos, idx, thPts, 0.085, 0.050, 5);

      items.push({
        id: "hand_artery_radial",
        pickId: "hand_artery_radial",
        label: "Arteria radial y rama del pulgar",
        mesh: finalizeMesh(pos, idx),
        color3D: arteryColor,
        visible: true,
        noOutline: false,
        priority: 4.45,
        opacity: 1.0,
        shininess: 42,
        materialId: 3,
      });
    }

    // -------------------------------------------------------------------------
    // 2. ARTERIA CUBITAL (CANAL DE GUYON)
    // -------------------------------------------------------------------------
    {
      const pos = [];
      const idx = [];
      const pUlnFore = frameToWorld(fd, -s * 1.28, forearmProxLen, 0.68);
      const pUlnMid = frameToWorld(fd, -s * 1.36, forearmProxLen * 0.45, 0.68);
      const pGuyon = frameToWorld(wf, -s * 1.26, 0.85, 0.72);
      const pSupUlnStart = palmarShift(pnkBase, 0.48);

      appendVesselTube(pos, idx, [pUlnFore, pUlnMid, pUlnWrist, pGuyon, pSupUlnStart], 0.140, 0.105, 6);

      items.push({
        id: "hand_artery_ulnar",
        pickId: "hand_artery_ulnar",
        label: "Arteria cubital (canal de Guyon)",
        mesh: finalizeMesh(pos, idx),
        color3D: arteryColor,
        visible: true,
        noOutline: false,
        priority: 4.45,
        opacity: 1.0,
        shininess: 42,
        materialId: 3,
      });
    }

    // -------------------------------------------------------------------------
    // 3. ARCO PALMAR ARTERIAL SUPERFICIAL
    // -------------------------------------------------------------------------
    const pSupUln = palmarShift(pnkBase, 0.48);
    const pSupApex = palmarShift(lerp3(midBase, rngBase, 0.45), 0.62);
    const pSupRad = palmarShift(lerp3(inJ[0], inJ[1], 0.42), 0.56);
    const supArchPts = sampleQuadraticArc(pSupUln, pSupApex, pSupRad, 10);
    {
      const pos = [];
      const idx = [];
      // Rama palmar superficial desde arteria radial cerrando el arco
      appendVesselTube(pos, idx, [pRadWrist, frameToWorld(wf, s * 1.48, 1.35, 0.64), pSupRad], 0.085, 0.075, 5);
      appendVesselTube(pos, idx, supArchPts, 0.105, 0.080, 6);

      items.push({
        id: "hand_artery_palmar_arch_superficial",
        pickId: "hand_artery_palmar_arch_superficial",
        label: "Arco palmar arterial superficial",
        mesh: finalizeMesh(pos, idx),
        color3D: arteryColor,
        visible: true,
        noOutline: false,
        priority: 4.45,
        opacity: 1.0,
        shininess: 44,
        materialId: 3,
      });
    }

    // -------------------------------------------------------------------------
    // 4. ARCO PALMAR ARTERIAL PROFUNDO
    // -------------------------------------------------------------------------
    {
      const pos = [];
      const idx = [];
      const pDeepRad = palmarShift(lerp3(inJ[0], inJ[1], 0.34), 0.34);
      const pDeepMid = palmarShift(lerp3(miJ[0], miJ[1], 0.32), 0.36);
      const pDeepUln = palmarShift(lerp3(piJ[0], piJ[1], 0.30), 0.38);
      const deepPts = sampleQuadraticArc(pDeepRad, pDeepMid, pDeepUln, 8);
      appendVesselTube(pos, idx, deepPts, 0.088, 0.078, 5);
      // Anastomosis palmar profunda cubital
      appendVesselTube(pos, idx, [frameToWorld(wf, -s * 1.26, 0.85, 0.72), pDeepUln], 0.078, 0.072, 5);

      items.push({
        id: "hand_artery_palmar_arch_deep",
        pickId: "hand_artery_palmar_arch_deep",
        label: "Arco palmar arterial profundo",
        mesh: finalizeMesh(pos, idx),
        color3D: [arteryColor[0] * 0.88, arteryColor[1] * 0.85, arteryColor[2] * 0.90],
        visible: true,
        noOutline: false,
        priority: 4.44,
        opacity: 1.0,
        shininess: 40,
        materialId: 3,
      });
    }

    // -------------------------------------------------------------------------
    // 5. ARTERIAS DIGITALES PALMARES COMUNES Y PROPIAS (D2–D5)
    // -------------------------------------------------------------------------
    {
      const pos = [];
      const idx = [];
      const fList = [
        { id: "index", j: inJ, r: fingerMap.index.radii, archIdx: 8 },
        { id: "middle", j: miJ, r: fingerMap.middle.radii, archIdx: 6 },
        { id: "ring", j: riJ, r: fingerMap.ring.radii, archIdx: 3 },
        { id: "pinky", j: piJ, r: fingerMap.pinky.radii, archIdx: 1 },
      ];

      for (const f of fList) {
        const archAnchor = supArchPts[f.archIdx];
        const mcpPt = palmarShift(f.j[1], 0.42);
        // Rama digital palmar común desde el arco superficial hasta el nivel MCP
        appendVesselTube(pos, idx, [archAnchor, mcpPt], 0.072, 0.064, 5);

        // Dos arterias digitales palmares propias (borde radial y cubital de cada dedo)
        for (const side of [-1, 1]) {
          const pts = [mcpPt];
          for (let k = 1; k < f.j.length - 1; k++) {
            const segF = makeSegmentFrame(f.j[k], f.j[k + 1], wf.z);
            if (!segF) continue;
            const rad = (f.r[Math.min(k, f.r.length - 1)] || 0.30) + 0.07;
            const off = add3(scale3(segF.x, side * rad), scale3(segF.z, rad * 0.55));
            pts.push(add3(f.j[k], off));
            if (k === f.j.length - 2) {
              pts.push(add3(lerp3(f.j[k], f.j[k + 1], 0.78), scale3(off, 0.72)));
            }
          }
          appendVesselTube(pos, idx, pts, 0.052, 0.032, 4);
        }
      }

      items.push({
        id: "hand_artery_digital_palmar",
        pickId: "hand_artery_digital_palmar",
        label: "Arterias digitales palmares comunes y propias (D1–D5)",
        mesh: finalizeMesh(pos, idx),
        color3D: arteryColor,
        visible: true,
        noOutline: false,
        priority: 4.45,
        opacity: 1.0,
        shininess: 40,
        materialId: 3,
      });
    }

    // -------------------------------------------------------------------------
    // 6. ARCO Y RED VENOSA DORSAL DE LA MANO
    // -------------------------------------------------------------------------
    const pDorsRad = palmarShift(lerp3(inJ[0], inJ[1], 0.56), -0.52);
    const pDorsMid = palmarShift(lerp3(miJ[0], miJ[1], 0.62), -0.54);
    const pDorsUln = palmarShift(lerp3(piJ[0], piJ[1], 0.56), -0.50);
    const dorsalArchPts = sampleQuadraticArc(pDorsRad, pDorsMid, pDorsUln, 10);
    {
      const pos = [];
      const idx = [];
      appendVesselTube(pos, idx, dorsalArchPts, 0.105, 0.100, 6);

      // Venas metacarpianas dorsales y digitales dorsales
      const dFingers = [
        { j: inJ, r: fingerMap.index.radii, aIdx: 2 },
        { j: miJ, r: fingerMap.middle.radii, aIdx: 5 },
        { j: riJ, r: fingerMap.ring.radii, aIdx: 7 },
        { j: piJ, r: fingerMap.pinky.radii, aIdx: 9 },
      ];
      for (const df of dFingers) {
        const anchor = dorsalArchPts[df.aIdx];
        const mcpDors = palmarShift(df.j[1], -0.44);
        const pipDors = palmarShift(df.j[2], -0.34);
        appendVesselTube(pos, idx, [anchor, mcpDors, pipDors], 0.068, 0.042, 4);
      }

      items.push({
        id: "hand_vein_dorsal_arch",
        pickId: "hand_vein_dorsal_arch",
        label: "Arco y red venosa dorsal de la mano",
        mesh: finalizeMesh(pos, idx),
        color3D: veinColor,
        visible: true,
        noOutline: false,
        priority: 4.44,
        opacity: 1.0,
        shininess: 44,
        materialId: 3,
      });
    }

    // -------------------------------------------------------------------------
    // 7. VENA CEFÁLICA (BORDE RADIAL)
    // -------------------------------------------------------------------------
    {
      const pos = [];
      const idx = [];
      const pCephWrist = frameToWorld(wf, s * 1.92, -0.30, -0.35);
      const pCephMid = frameToWorld(fd, s * 1.88, forearmProxLen * 0.48, -0.15);
      const pCephProx = frameToWorld(fd, s * 1.72, forearmProxLen, 0.25);
      appendVesselTube(pos, idx, [pDorsRad, pCephWrist, pCephMid, pCephProx], 0.105, 0.145, 6);

      items.push({
        id: "hand_vein_cephalic",
        pickId: "hand_vein_cephalic",
        label: "Vena cefálica (borde radial distal)",
        mesh: finalizeMesh(pos, idx),
        color3D: veinColor,
        visible: true,
        noOutline: false,
        priority: 4.44,
        opacity: 1.0,
        shininess: 44,
        materialId: 3,
      });
    }

    // -------------------------------------------------------------------------
    // 8. VENA BASÍLICA (BORDE CUBITAL)
    // -------------------------------------------------------------------------
    {
      const pos = [];
      const idx = [];
      const pBasWrist = frameToWorld(wf, -s * 1.72, -0.30, -0.34);
      const pBasMid = frameToWorld(fd, -s * 1.70, forearmProxLen * 0.48, -0.20);
      const pBasProx = frameToWorld(fd, -s * 1.55, forearmProxLen, 0.15);
      appendVesselTube(pos, idx, [pDorsUln, pBasWrist, pBasMid, pBasProx], 0.100, 0.140, 6);

      items.push({
        id: "hand_vein_basilic",
        pickId: "hand_vein_basilic",
        label: "Vena basílica (borde cubital)",
        mesh: finalizeMesh(pos, idx),
        color3D: veinColor,
        visible: true,
        noOutline: false,
        priority: 4.44,
        opacity: 1.0,
        shininess: 44,
        materialId: 3,
      });
    }

    // M-PRO-39: Red arterial y venosa completa del antebrazo + arco dorsal del carpo (100% procedural)
    if (fullForearm && showArm) {
      // A. Bifurcación braquial distal (fosa cubital -> origen radial/cubital)
      {
        const pos = []; const idx = [];
        const pBrachTop = frameToWorld(fd, -s * 0.10, -24.5, 0.85);
        const pBrachBif = frameToWorld(fd, s * 0.08, -22.5, 0.78);
        const pRadStart = frameToWorld(fd, s * 1.48, forearmProxLen, 0.72);
        const pUlnStart = frameToWorld(fd, -s * 1.28, forearmProxLen, 0.68);
        appendVesselTube(pos, idx, [pBrachTop, pBrachBif], 0.20 * vScale, 0.18 * vScale, 6);
        appendVesselTube(pos, idx, [pBrachBif, pRadStart], 0.15 * vScale, 0.135 * vScale, 6);
        appendVesselTube(pos, idx, [pBrachBif, pUlnStart], 0.155 * vScale, 0.140 * vScale, 6);
        items.push({
          id: "forearm_artery_brachial_bifurcation",
          pickId: "forearm_artery_brachial_bifurcation",
          label: "Arteria braquial distal y bifurcación cubital/radial (A. brachialis)",
          mesh: finalizeMesh(pos, idx),
          color3D: arteryColor,
          visible: true,
          noOutline: false,
          priority: 4.45,
          opacity: 1.0,
          shininess: 44,
          materialId: 3,
        });
      }
      // B. Arteria interósea anterior (sobre membrana interósea volar hasta pronador cuadrado)
      {
        const pos = []; const idx = [];
        const pComInt = frameToWorld(fd, -s * 0.65, -20.5, 0.45);
        const pAntMid = frameToWorld(fd, -s * 0.05, -11.5, 0.18);
        const pAntDist = frameToWorld(fd, 0.0, -2.8, 0.16);
        appendVesselTube(pos, idx, [pComInt, pAntMid, pAntDist], 0.105 * vScale, 0.072 * vScale, 5);
        items.push({
          id: "forearm_artery_interosseous_anterior",
          pickId: "forearm_artery_interosseous_anterior",
          label: "Arteria interósea anterior (A. interossea anterior)",
          mesh: finalizeMesh(pos, idx),
          color3D: arteryColor,
          visible: true,
          noOutline: false,
          priority: 4.45,
          opacity: 1.0,
          shininess: 42,
          materialId: 3,
        });
      }
      // C. Arteria interósea posterior (cara dorsal de membrana interósea -> compartimento extensor)
      {
        const pos = []; const idx = [];
        const pPostTop = frameToWorld(fd, -s * 0.45, -19.8, -0.18);
        const pPostMid = frameToWorld(fd, -s * 0.12, -11.0, -0.42);
        const pPostDist = frameToWorld(fd, -s * 0.05, -1.8, -0.46);
        appendVesselTube(pos, idx, [pPostTop, pPostMid, pPostDist], 0.095 * vScale, 0.064 * vScale, 5);
        items.push({
          id: "forearm_artery_interosseous_posterior",
          pickId: "forearm_artery_interosseous_posterior",
          label: "Arteria interósea posterior (A. interossea posterior)",
          mesh: finalizeMesh(pos, idx),
          color3D: arteryColor,
          visible: true,
          noOutline: false,
          priority: 4.45,
          opacity: 1.0,
          shininess: 42,
          materialId: 3,
        });
      }
      // D. Arco arterial dorsal del carpo (anastomosis dorsal radial–cubital)
      {
        const pos = []; const idx = [];
        const pDcRad = frameToWorld(wf, s * 1.45, 0.55, -0.50);
        const pDcMid = frameToWorld(wf, 0.0, 0.85, -0.58);
        const pDcUln = frameToWorld(wf, -s * 1.25, 0.55, -0.48);
        const dcArc = sampleQuadraticArc(pDcRad, pDcMid, pDcUln, 8);
        appendVesselTube(pos, idx, dcArc, 0.076 * vScale, 0.072 * vScale, 5);
        items.push({
          id: "hand_artery_dorsal_carpal_arch",
          pickId: "hand_artery_dorsal_carpal_arch",
          label: "Arco arterial dorsal del carpo (Arcus carpalis dorsalis)",
          mesh: finalizeMesh(pos, idx),
          color3D: arteryColor,
          visible: true,
          noOutline: false,
          priority: 4.45,
          opacity: 1.0,
          shininess: 44,
          materialId: 3,
        });
      }
      // E. Vena mediana antebraquial (cara anterior subcutánea del antebrazo)
      {
        const pos = []; const idx = [];
        const pMedV0 = frameToWorld(wf, s * 0.15, 0.65, 0.92);
        const pMedV1 = frameToWorld(fd, s * 0.08, -10.5, 1.38);
        const pMedV2 = frameToWorld(fd, -s * 0.25, -21.8, 1.28);
        appendVesselTube(pos, idx, [pMedV0, pMedV1, pMedV2], 0.082 * vScale, 0.118 * vScale, 5);
        items.push({
          id: "forearm_vein_median_antebrachial",
          pickId: "forearm_vein_median_antebrachial",
          label: "Vena mediana antebraquial (V. mediana antebrachii)",
          mesh: finalizeMesh(pos, idx),
          color3D: veinColor,
          visible: true,
          noOutline: false,
          priority: 4.44,
          opacity: 1.0,
          shininess: 44,
          materialId: 3,
        });
      }
      // F. Vena mediana cubital (anastomosis oblicua en fosa cubital entre cefálica y basílica)
      {
        const pos = []; const idx = [];
        const pCephCub = frameToWorld(fd, s * 1.72, -22.2, 0.45);
        const pMidCub = frameToWorld(fd, s * 0.10, -21.5, 1.25);
        const pBasCub = frameToWorld(fd, -s * 1.55, -20.8, 0.35);
        appendVesselTube(pos, idx, sampleQuadraticArc(pCephCub, pMidCub, pBasCub, 8), 0.135 * vScale, 0.135 * vScale, 6);
        items.push({
          id: "forearm_vein_median_cubital",
          pickId: "forearm_vein_median_cubital",
          label: "Vena mediana cubital (V. mediana cubiti)",
          mesh: finalizeMesh(pos, idx),
          color3D: veinColor,
          visible: true,
          noOutline: false,
          priority: 4.44,
          opacity: 1.0,
          shininess: 44,
          materialId: 3,
        });
      }
    }
  }

  if (showNerves) {
    // -------------------------------------------------------------------------
    // 9. NERVIO MEDIANO (TÚNEL CARPIANO + RAMA TENAR + RAMOS D1–D4)
    // -------------------------------------------------------------------------
    {
      const pos = [];
      const idx = [];
      const pMedProx = frameToWorld(fd, s * 0.12, forearmProxLen, 0.62);
      const pMedMid = frameToWorld(fd, s * 0.10, forearmProxLen * 0.45, 0.60);
      const pMedTunnel = frameToWorld(wf, s * 0.08, 0.95, 0.54);
      const pMedSplit = palmarShift(lerp3(inJ[0], miJ[0], 0.45), 0.50);
      appendVesselTube(pos, idx, [pMedProx, pMedMid, pMidWrist, pMedTunnel, pMedSplit], 0.125, 0.095, 5);

      // Rama recurrente tenar
      appendVesselTube(pos, idx, [pMedTunnel, palmarShift(thJ[1], 0.36)], 0.062, 0.044, 4);
      // Ramos digitales palmares hacia pulgar, índice y medio
      appendVesselTube(pos, idx, [pMedSplit, palmarShift(inJ[1], 0.38), palmarShift(inJ[2], 0.30)], 0.062, 0.038, 4);
      appendVesselTube(pos, idx, [pMedSplit, palmarShift(miJ[1], 0.38), palmarShift(miJ[2], 0.30)], 0.062, 0.038, 4);

      items.push({
        id: "hand_nerve_median",
        pickId: "hand_nerve_median",
        label: "Nervio mediano (túnel carpiano y ramos D1–D4)",
        mesh: finalizeMesh(pos, idx),
        color3D: nerveColor,
        visible: true,
        noOutline: false,
        priority: 4.46,
        opacity: 1.0,
        shininess: 36,
        materialId: 5,
      });
    }

    // -------------------------------------------------------------------------
    // 10. NERVIO CUBITAL (CANAL DE GUYON + RAMOS D4–D5)
    // -------------------------------------------------------------------------
    {
      const pos = [];
      const idx = [];
      const pUlnNProx = frameToWorld(fd, -s * 1.48, forearmProxLen, 0.60);
      const pUlnNMid = frameToWorld(fd, -s * 1.50, forearmProxLen * 0.45, 0.62);
      const pUlnNGuyon = frameToWorld(wf, -s * 1.40, 0.82, 0.66);
      const pUlnNSplit = palmarShift(lerp3(riJ[0], piJ[0], 0.55), 0.44);
      appendVesselTube(pos, idx, [pUlnNProx, pUlnNMid, pUlnNGuyon, pUlnNSplit], 0.115, 0.085, 5);
      appendVesselTube(pos, idx, [pUlnNSplit, palmarShift(riJ[1], 0.36), palmarShift(riJ[2], 0.28)], 0.056, 0.036, 4);
      appendVesselTube(pos, idx, [pUlnNSplit, palmarShift(piJ[1], 0.34), palmarShift(piJ[2], 0.26)], 0.056, 0.036, 4);

      items.push({
        id: "hand_nerve_ulnar",
        pickId: "hand_nerve_ulnar",
        label: "Nervio cubital (canal de Guyon y ramos D4–D5)",
        mesh: finalizeMesh(pos, idx),
        color3D: nerveColor,
        visible: true,
        noOutline: false,
        priority: 4.46,
        opacity: 1.0,
        shininess: 36,
        materialId: 5,
      });
    }

    // -------------------------------------------------------------------------
    // 11. NERVIO RADIAL (RAMO SUPERFICIAL DORSAL)
    // -------------------------------------------------------------------------
    {
      const pos = [];
      const idx = [];
      const pRadNProx = frameToWorld(fd, s * 1.72, forearmProxLen * 0.65, 0.10);
      const pRadNWrist = frameToWorld(wf, s * 1.88, 0.20, -0.32);
      const pRadNSplit = palmarShift(lerp3(thJ[1], inJ[1], 0.50), -0.44);
      appendVesselTube(pos, idx, [pRadNProx, pRadNWrist, pRadNSplit], 0.085, 0.062, 4);
      appendVesselTube(pos, idx, [pRadNSplit, palmarShift(thJ[2], -0.28)], 0.048, 0.032, 4);
      appendVesselTube(pos, idx, [pRadNSplit, palmarShift(inJ[1], -0.40), palmarShift(inJ[2], -0.30)], 0.048, 0.032, 4);

      items.push({
        id: "hand_nerve_radial_superficial",
        pickId: "hand_nerve_radial_superficial",
        label: "Nervio radial (ramo superficial dorsal)",
        mesh: finalizeMesh(pos, idx),
        color3D: nerveColor,
        visible: true,
        noOutline: false,
        priority: 4.46,
        opacity: 1.0,
        shininess: 36,
        materialId: 5,
      });
    }

    // M-PRO-39: Nervios profundos y cutáneos completos del antebrazo
    if (fullForearm && showArm) {
      // 12. Nervio interóseo anterior (ramo motor profundo del mediano)
      {
        const pos = []; const idx = [];
        const pAin0 = frameToWorld(fd, s * 0.14, -18.5, 0.56);
        const pAin1 = frameToWorld(fd, s * 0.18, -10.5, 0.24);
        const pAin2 = frameToWorld(fd, s * 0.05, -2.5, 0.22);
        appendVesselTube(pos, idx, [pAin0, pAin1, pAin2], 0.072, 0.048, 4);
        items.push({
          id: "forearm_nerve_anterior_interosseous",
          pickId: "forearm_nerve_anterior_interosseous",
          label: "Nervio interóseo anterior (N. interosseus antebrachii anterior)",
          mesh: finalizeMesh(pos, idx),
          color3D: nerveColor,
          visible: true,
          noOutline: false,
          priority: 4.46,
          opacity: 1.0,
          shininess: 36,
          materialId: 5,
        });
      }
      // 13. Nervio interóseo posterior (ramo profundo del nervio radial atravesando el supinador)
      {
        const pos = []; const idx = [];
        const pPin0 = frameToWorld(fd, s * 1.45, -21.5, 0.25);
        const pPin1 = frameToWorld(fd, s * 1.15, -17.5, -0.45);
        const pPin2 = frameToWorld(fd, s * 0.12, -9.5, -0.58);
        const pPin3 = frameToWorld(fd, s * 0.04, -1.2, -0.54);
        appendVesselTube(pos, idx, [pPin0, pPin1, pPin2, pPin3], 0.088, 0.052, 5);
        items.push({
          id: "forearm_nerve_posterior_interosseous",
          pickId: "forearm_nerve_posterior_interosseous",
          label: "Nervio interóseo posterior · ramo profundo radial (N. interosseus posterior)",
          mesh: finalizeMesh(pos, idx),
          color3D: nerveColor,
          visible: true,
          noOutline: false,
          priority: 4.46,
          opacity: 1.0,
          shininess: 36,
          materialId: 5,
        });
      }
      // 14. Nervio cutáneo antebraquial lateral (continuación sensitiva del musculocutáneo)
      {
        const pos = []; const idx = [];
        const pLac0 = frameToWorld(fd, s * 1.85, -22.0, 0.65);
        const pLac1 = frameToWorld(fd, s * 1.98, -11.5, 0.55);
        const pLac2 = frameToWorld(wf, s * 1.80, -0.8, 0.42);
        appendVesselTube(pos, idx, [pLac0, pLac1, pLac2], 0.062, 0.040, 4);
        items.push({
          id: "forearm_nerve_lateral_cutaneous",
          pickId: "forearm_nerve_lateral_cutaneous",
          label: "Nervio cutáneo antebraquial lateral (N. cutaneus antebrachii lateralis)",
          mesh: finalizeMesh(pos, idx),
          color3D: nerveColor,
          visible: true,
          noOutline: false,
          priority: 4.46,
          opacity: 1.0,
          shininess: 36,
          materialId: 5,
        });
      }
    }
  }

  return items;
}

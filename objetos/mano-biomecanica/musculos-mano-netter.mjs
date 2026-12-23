/**
 * Músculos Intrínsecos de la Mano, Aponeurosis Palmar y Masas Musculares del Antebrazo
 * según Netter, Atlas de Anatomía Humana, 5a ed. (`objetos/mano-biomecanica/musculos-mano-netter.mjs`, M-PRO-20).
 *
 * Referencias gráficas (Netter 5a ed.):
 *   - Lám. 446: Aductor del pulgar (cabezas oblicua y transversa), primer espacio interóseo.
 *   - Lám. 448: Aponeurosis palmar, músculo palmar corto (palmaris brevis).
 *   - Lám. 449: Músculos intrínsecos de la mano (tenares, hipotenares, lumbricales).
 *   - Lám. 450–451: Músculos interóseos dorsales (4) y palmares (3).
 *   - Lám. 432–438: Masas flexoras y extensoras del antebrazo (solo si `showArm === true`).
 *
 * Nota: los radios, espesores y anchuras geométricas de cada vientre muscular son
 * aproximaciones visuales del simulador (PENDIENTE DE VERIFICAR contra mediciones
 * morfométricas cadavéricas / RM).
 *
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

import {
  probeHousingSignedDistance,
  projectPointToProbeSurface,
  worldToProbeLocal,
  probeLocalToWorld,
} from "./agarre-transductor-ik.mjs?v=20261221mpro27";
import { CARPAL_BONES_LOCAL } from "./anatomia-y-rom.mjs?v=20261221mpro10";

/** Catálogo declarativo de todos los músculos de la mano/antebrazo modelados en M-PRO-20. */
export const NETTER_MUSCLES_CATALOG = Object.freeze([
  // Eminencia tenar (Lám. 449)
  Object.freeze({ id: "abductor_pollicis_brevis", label: "Abductor corto del pulgar", group: "thenar", netterPlate: "449", materialId: 3 }),
  Object.freeze({ id: "flexor_pollicis_brevis", label: "Flexor corto del pulgar", group: "thenar", netterPlate: "449", materialId: 3 }),
  Object.freeze({ id: "opponens_pollicis", label: "Oponente del pulgar", group: "thenar", netterPlate: "449", materialId: 3 }),
  // Aductor del pulgar — sella el 1.er espacio interóseo (Lám. 446, 449, 450)
  Object.freeze({ id: "adductor_pollicis_oblique", label: "Aductor del pulgar (cabeza oblicua)", group: "thenar", netterPlate: "446, 449", materialId: 3 }),
  Object.freeze({ id: "adductor_pollicis_transverse", label: "Aductor del pulgar (cabeza transversa)", group: "thenar", netterPlate: "446, 449", materialId: 3 }),

  // Eminencia hipotenar (Lám. 448, 449)
  Object.freeze({ id: "abductor_digiti_minimi", label: "Abductor del meñique", group: "hypothenar", netterPlate: "449", materialId: 3 }),
  Object.freeze({ id: "flexor_digiti_minimi_brevis", label: "Flexor corto del meñique", group: "hypothenar", netterPlate: "449", materialId: 3 }),
  Object.freeze({ id: "opponens_digiti_minimi", label: "Oponente del meñique", group: "hypothenar", netterPlate: "449", materialId: 3 }),
  Object.freeze({ id: "palmaris_brevis", label: "Palmar corto (palmaris brevis)", group: "hypothenar", netterPlate: "448", materialId: 3 }),

  // Interóseos dorsales (4) y palmares (3) (Lám. 450–451)
  Object.freeze({ id: "dorsal_interosseous_1", label: "1.er interóseo dorsal (D1–D2)", group: "interossei", netterPlate: "450, 451", materialId: 3 }),
  Object.freeze({ id: "dorsal_interosseous_2", label: "2.º interóseo dorsal (D2–D3)", group: "interossei", netterPlate: "450, 451", materialId: 3 }),
  Object.freeze({ id: "dorsal_interosseous_3", label: "3.er interóseo dorsal (D3–D4)", group: "interossei", netterPlate: "450, 451", materialId: 3 }),
  Object.freeze({ id: "dorsal_interosseous_4", label: "4.º interóseo dorsal (D4–D5)", group: "interossei", netterPlate: "450, 451", materialId: 3 }),
  Object.freeze({ id: "palmar_interosseous_1", label: "1.er interóseo palmar (D2)", group: "interossei", netterPlate: "450", materialId: 3 }),
  Object.freeze({ id: "palmar_interosseous_2", label: "2.º interóseo palmar (D4)", group: "interossei", netterPlate: "450", materialId: 3 }),
  Object.freeze({ id: "palmar_interosseous_3", label: "3.er interóseo palmar (D5)", group: "interossei", netterPlate: "450", materialId: 3 }),

  // Lumbricales (4) (Lám. 449)
  Object.freeze({ id: "lumbrical_1", label: "1.er lumbrical (D2)", group: "interossei", netterPlate: "449", materialId: 3 }),
  Object.freeze({ id: "lumbrical_2", label: "2.º lumbrical (D3)", group: "interossei", netterPlate: "449", materialId: 3 }),
  Object.freeze({ id: "lumbrical_3", label: "3.er lumbrical (D4)", group: "interossei", netterPlate: "449", materialId: 3 }),
  Object.freeze({ id: "lumbrical_4", label: "4.º lumbrical (D5)", group: "interossei", netterPlate: "449", materialId: 3 }),

  // Aponeurosis palmar (Lám. 448)
  Object.freeze({ id: "palmar_aponeurosis", label: "Aponeurosis palmar (fascia triangular central)", group: "aponeurosis", netterPlate: "448", materialId: 5 }),

  // Antebrazo (solo si showArm === true; Lám. 432–438)
  Object.freeze({ id: "forearm_flexor_mass", label: "Masa flexora del antebrazo (pronador redondo, FCR/FCU/FDS/FDP)", group: "forearm", netterPlate: "432, 434", materialId: 3 }),
  Object.freeze({ id: "forearm_extensor_mass", label: "Masa extensora del antebrazo (braquiorradial, ECRL/ED/ECU)", group: "forearm", netterPlate: "436, 438", materialId: 3 }),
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

/**
 * Despeja un punto contra la carcasa de la sonda (`>= 0.08 cm`) y la superficie cutánea (`>= 0.16 cm`)
 * para garantizar que ningún vientre muscular atraviese la sonda ni salga por la piel.
 */
function makeClearanceFn(probePose, probeType, surfaceField) {
  const useProbe = Boolean(probePose && probeType);
  const useSurf = Boolean(surfaceField);
  if (!useProbe && !useSurf) return (p) => p;
  return (p) => {
    let wx = p[0];
    let wy = p[1];
    let wz = p[2];
    if (useProbe) {
      const loc = worldToProbeLocal([wx, wy, wz], probePose);
      const sd = probeHousingSignedDistance(probeType, loc);
      if (sd < 0.08) {
        const proj = projectPointToProbeSurface(probeType, loc);
        const wp = probeLocalToWorld([
          proj.localPoint[0] + proj.localNormal[0] * 0.08,
          proj.localPoint[1] + proj.localNormal[1] * 0.08,
          proj.localPoint[2] + proj.localNormal[2] * 0.08,
        ], probePose);
        wx = wp[0];
        wy = wp[1];
        wz = wp[2];
      }
    }
    if (useSurf) {
      const projS = surfaceField.projectPoint([wx, wy, wz]);
      if (projS.signedDistanceCm < 0.16) {
        const push = 0.16 - projS.signedDistanceCm;
        wx += projS.normal[0] * push;
        wy += projS.normal[1] * push;
        wz += projS.normal[2] * push;
      }
    }
    return [wx, wy, wz];
  };
}

/**
 * Genera un vientre muscular fusiforme elíptico suave entre `a` y `b` con curvatura orgánica
 * opcional (`archLift`) y extremos tendinosos suaves (M-PRO-29: sin puntas cónicas salientes).
 */
function appendMuscleBelly(pos, idx, a, b, rWid, rThick, flatAxis, clearFn, rings = 6, segs = 8, bellySkew = 0.45, archLift = 0.0) {
  const dir = sub3(b, a);
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  if (len < 1e-4) return;
  const t = scale3(dir, 1 / len);
  const fProj = sub3(flatAxis, scale3(t, dot3(flatAxis, t)));
  const fLen = Math.hypot(fProj[0], fProj[1], fProj[2]);
  let nAx;
  if (fLen > 1e-4) {
    nAx = scale3(fProj, 1 / fLen);
  } else {
    const alt = Math.abs(t[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
    nAx = norm3(cross3(t, alt));
  }
  const wAx = norm3(cross3(t, nAx));

  const base = pos.length / 3;
  const pA = clearFn(a);
  const pB = clearFn(b);
  pos.push(pA[0], pA[1], pA[2]);

  const skewExp = Math.log(0.5) / Math.log(Math.max(0.15, Math.min(0.85, bellySkew)));
  for (let r = 1; r <= rings; r++) {
    const u = r / (rings + 1);
    const lin = lerp3(a, b, u);
    const lift = archLift !== 0 ? archLift * Math.sin(Math.PI * u) : 0;
    const c = lift !== 0 ? add3(lin, scale3(nAx, lift)) : lin;
    // Perfil orgánico suave con transición blanda hacia las inserciones (sin forma de cono rígido)
    const sinU = Math.sin(Math.PI * Math.pow(u, skewExp));
    const s = Math.pow(Math.max(0, sinU), 0.64);
    const rw = rWid * s;
    const rt = rThick * s;
    for (let k = 0; k < segs; k++) {
      const ang = (k / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rawPt = [
        c[0] + wAx[0] * (ca * rw) + nAx[0] * (sa * rt),
        c[1] + wAx[1] * (ca * rw) + nAx[1] * (sa * rt),
        c[2] + wAx[2] * (ca * rw) + nAx[2] * (sa * rt),
      ];
      const pt = clearFn(rawPt);
      pos.push(pt[0], pt[1], pt[2]);
    }
  }
  pos.push(pB[0], pB[1], pB[2]);
  const endIdx = base + 1 + rings * segs;

  // Tapa proximal
  for (let k = 0; k < segs; k++) {
    const kn = (k + 1) % segs;
    idx.push(base, base + 1 + kn, base + 1 + k);
  }
  // Bandas intermedias
  for (let r = 0; r < rings - 1; r++) {
    const r0 = base + 1 + r * segs;
    const r1 = r0 + segs;
    for (let k = 0; k < segs; k++) {
      const kn = (k + 1) % segs;
      idx.push(r0 + k, r0 + kn, r1 + kn, r0 + k, r1 + kn, r1 + k);
    }
  }
  // Tapa distal
  const lastRing = base + 1 + (rings - 1) * segs;
  for (let k = 0; k < segs; k++) {
    const kn = (k + 1) % segs;
    idx.push(endIdx, lastRing + k, lastRing + kn);
  }
}

/**
 * Lámina fascial curva subdividida (M-PRO-29: aponeurosis palmar en abanico continuo que abraza el arco
 * palmar desde el retináculo flexor hasta las 4 bandas pretendinosas D2–D5, sin barra flotante).
 */
function appendCurvedAponeurosisFan(pos, idx, proxRow, distRow, normalDir, halfThick, clearFn, rows = 4) {
  const cols = proxRow.length;
  if (cols < 2 || distRow.length !== cols) return;
  const n = norm3(normalDir);
  const gridCount = (rows + 1) * cols;
  const topBase = pos.length / 3;

  const gridPts = [];
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    for (let c = 0; c < cols; c++) {
      const p = lerp3(proxRow[c], distRow[c], v);
      // Curvatura palmar sutil en abanico + abombamiento central mínimo
      const u = cols > 1 ? c / (cols - 1) : 0.5;
      const arch = 0.04 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      gridPts.push(add3(p, scale3(n, arch)));
    }
  }

  for (const p of gridPts) {
    const pt = clearFn(add3(p, scale3(n, halfThick)));
    pos.push(pt[0], pt[1], pt[2]);
  }
  const botBase = pos.length / 3;
  for (const p of gridPts) {
    const pt = clearFn(add3(p, scale3(n, -halfThick)));
    pos.push(pt[0], pt[1], pt[2]);
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const i0 = r * cols + c;
      const i1 = i0 + 1;
      const i2 = i0 + cols;
      const i3 = i2 + 1;
      idx.push(topBase + i0, topBase + i1, topBase + i3, topBase + i0, topBase + i3, topBase + i2);
      idx.push(botBase + i0, botBase + i3, botBase + i1, botBase + i0, botBase + i2, botBase + i3);
    }
  }
  // Bordes perimetrales cerrados
  for (let c = 0; c < cols - 1; c++) {
    idx.push(topBase + c, botBase + c, botBase + c + 1, topBase + c, botBase + c + 1, topBase + c + 1);
    const l0 = rows * cols + c;
    idx.push(topBase + l0, topBase + l0 + 1, botBase + l0 + 1, topBase + l0, botBase + l0 + 1, botBase + l0);
  }
  for (let r = 0; r < rows; r++) {
    const a0 = r * cols;
    const a1 = (r + 1) * cols;
    idx.push(topBase + a0, topBase + a1, botBase + a1, topBase + a0, botBase + a1, botBase + a0);
    const b0 = r * cols + (cols - 1);
    const b1 = (r + 1) * cols + (cols - 1);
    idx.push(topBase + b0, botBase + b0, botBase + b1, topBase + b0, botBase + b1, topBase + b1);
  }
  return gridCount;
}

function getActiveFingerJointLists(handResult, fcoSkel) {
  const out = {};
  for (const id of ["thumb", "index", "middle", "ring", "pinky"]) {
    if (fcoSkel && Array.isArray(fcoSkel.fingers)) {
      const f = fcoSkel.fingers.find((item) => item.id === id);
      if (f && Array.isArray(f.joints)) {
        out[id] = { joints: f.joints, radii: f.radii || [0.36, 0.32, 0.26, 0.22] };
      }
    } else {
      const f = handResult.fingers?.[id];
      if (f && Array.isArray(f.joints)) {
        out[id] = {
          joints: f.joints.map((j) => j.pos),
          radii: (f.radii || [0.5, 0.44, 0.38, 0.32]).map((r) => r * 0.62),
        };
      }
    }
  }
  return out;
}

function getActiveCarpalPos(handResult, fcoSkel, id, sideSign) {
  const wf = handResult.frames.wrist;
  const order = ["scaphoid", "lunate", "triquetrum", "pisiform", "trapezium", "trapezoid", "capitate", "hamate"];
  const idx = order.indexOf(id);
  if (fcoSkel && Array.isArray(fcoSkel.carpals) && idx >= 0 && fcoSkel.carpals[idx]) {
    return fcoSkel.carpals[idx];
  }
  const cb = CARPAL_BONES_LOCAL.find((c) => c.id === id) || CARPAL_BONES_LOCAL[6];
  return frameToWorld(wf, cb.pos[0] * sideSign, cb.pos[1], cb.pos[2]);
}

function getMusclePalette(theme = "atlas") {
  if (theme === "paper") {
    return {
      thenar: [0.70, 0.24, 0.21],
      hypothenar: [0.68, 0.25, 0.23],
      interossei: [0.62, 0.20, 0.19],
      aponeurosis: [0.84, 0.80, 0.72],
      forearm: [0.66, 0.24, 0.22],
    };
  }
  return {
    thenar: [0.74, 0.26, 0.23],
    hypothenar: [0.71, 0.25, 0.24],
    interossei: [0.66, 0.21, 0.20],
    aponeurosis: [0.90, 0.87, 0.80],
    forearm: [0.69, 0.24, 0.23],
  };
}

/**
 * Construye las masas musculares intrínsecas de la mano (Netter 5a ed., Lám. 446–451),
 * la aponeurosis palmar (Lám. 448) y, si `showArm === true`, las masas flexora y extensora
 * del antebrazo (Lám. 432–438).
 *
 * Presupuesto: <= 4,500 triángulos totales.
 */
export function buildNetterHandMuscles(handResult, opts = {}) {
  if (opts.visible === false || opts.skinOpaque) return [];

  const fcoSkel = opts.fcoSkel || null;
  const showArm = opts.showArm !== false;
  const theme = opts.theme === "paper" ? "paper" : "atlas";
  const ov = opts.colorOverrides || null;
  const basePal = getMusclePalette(theme);
  const pal = ov
    ? {
        thenar: ov.muscle || basePal.thenar,
        hypothenar: ov.muscle || basePal.hypothenar,
        interossei: ov.muscle || basePal.interossei,
        aponeurosis: ov.aponeurosis || ov.extensorTendon || basePal.aponeurosis,
        forearm: ov.muscle || basePal.forearm,
      }
    : basePal;

  const wf = handResult.frames.wrist;
  const fd = handResult.frames.forearmDistal || wf;
  const sideSign = handResult.handedness === "left" ? -1 : 1;
  const fingers = getActiveFingerJointLists(handResult, fcoSkel);
  const clearFn = makeClearanceFn(opts.probePose || null, opts.probeType || null, opts.surfaceField || null);
  const scaleTag = fcoSkel ? 0.86 : 1.0;

  // M-PRO-22 / M-PRO-28: factores procedurales vivos (conservación de volumen + acoplamiento óseo/antebrazo)
  const proc = opts.procedural || null;
  const thenarB = proc ? proc.thenarBulge : 1.0;
  const hypoB = proc ? proc.hypothenarBulge : 1.0;
  const interB = proc ? proc.interosseiBulge : 1.0;
  const armB = proc ? proc.forearmBulge : 1.0;
  const forearmScale = proc ? (proc.forearmScale ?? 1.0) : 1.0;
  const armEff = Math.min(1.55, Math.max(0.68, armB * 0.62 + forearmScale * 0.38));
  const interEff = Math.min(1.32, Math.max(0.65, interB));
  // M-PRO-27: limitar el tinte dinámico por esfuerzo para evitar cambios cromáticos al mover la mano
  const eTint = Math.min(0.035, (proc?.effortTint || 0) * 0.25);
  const tintRgb = (rgb) => [
    Math.min(1, rgb[0] + eTint * 0.55),
    Math.max(0, rgb[1] - eTint * 0.14),
    Math.max(0, rgb[2] - eTint * 0.10),
  ];

  const th = fingers.thumb;
  const ix = fingers.index;
  const md = fingers.middle;
  const rg = fingers.ring;
  const pk = fingers.pinky;

  const scaphPos = getActiveCarpalPos(handResult, fcoSkel, "scaphoid", sideSign);
  const trapPos = getActiveCarpalPos(handResult, fcoSkel, "trapezium", sideSign);
  const capPos = getActiveCarpalPos(handResult, fcoSkel, "capitate", sideSign);
  const pisPos = getActiveCarpalPos(handResult, fcoSkel, "pisiform", sideSign);
  const hamPos = getActiveCarpalPos(handResult, fcoSkel, "hamate", sideSign);
  const retCenter = frameToWorld(wf, 0.0, 1.0, 0.78 * scaleTag);

  const items = [];

  // =========================================================================
  // 1. EMINENCIA TENAR Y ADUCTOR DEL PULGAR (Netter Lám. 446, 449)
  // =========================================================================
  const individualPick = Boolean(opts.individualAnatomyPicking);
  const tendonColor = opts.colorOverrides?.extensorTendon || (theme === "paper" ? [0.78, 0.72, 0.62] : [0.90, 0.85, 0.76]);
  const pushMuscleItem = (id, label, pArr, iArr, color, prio = 4.16, matId = 3, noOutline = false) => {
    if (iArr.length === 0) return;
    items.push({
      id,
      pickId: id,
      label,
      mesh: finalizeMesh(pArr, iArr),
      color3D: color,
      materialId: matId,
      opacity: 1.0,
      noOutline,
      visible: true,
      shininess: matId === 5 ? 30 : 24,
      priority: prio,
    });
  };
  const emitPart = (grpPos, grpIdx, id, label, buildFn, color, prio = 4.16, matId = 3) => {
    if (individualPick) {
      const p = []; const ix = [];
      buildFn(p, ix);
      pushMuscleItem(id, label, p, ix, color, prio, matId);
    } else {
      buildFn(grpPos, grpIdx);
    }
  };

  if (th && md && th.joints.length >= 3 && md.joints.length >= 2) {
    const pos = [];
    const idx = [];
    const thCmc = th.joints[0];
    const thMcp = th.joints[1];
    const thRad = scale3(wf.x, sideSign);
    const colTh = tintRgb(pal.thenar);

    const apbOrig = add3(lerp3(scaphPos, trapPos, 0.52), add3(scale3(wf.z, 0.48 * scaleTag), scale3(thRad, 0.06 * scaleTag)));
    const apbIns = add3(thMcp, add3(scale3(thRad, 0.14 * scaleTag), scale3(wf.z, 0.18 * scaleTag)));
    emitPart(pos, idx, "muscle_abductor_pollicis_brevis", "Abductor corto del pulgar (M. abductor pollicis brevis)", (p, ix) => {
      appendMuscleBelly(p, ix, apbOrig, apbIns, 0.44 * scaleTag * thenarB, 0.28 * scaleTag * thenarB, wf.z, clearFn, 6, 8, 0.44, 0.12 * scaleTag);
    }, colTh, 4.18);

    const fpbOrig = add3(lerp3(retCenter, trapPos, 0.64), scale3(wf.z, 0.42 * scaleTag));
    const fpbIns = add3(thMcp, add3(scale3(thRad, -0.02 * scaleTag), scale3(wf.z, 0.28 * scaleTag)));
    emitPart(pos, idx, "muscle_flexor_pollicis_brevis", "Flexor corto del pulgar (M. flexor pollicis brevis)", (p, ix) => {
      appendMuscleBelly(p, ix, fpbOrig, fpbIns, 0.48 * scaleTag * thenarB, 0.30 * scaleTag * thenarB, wf.z, clearFn, 6, 8, 0.45, 0.10 * scaleTag);
    }, colTh, 4.18);

    const opOrig = add3(trapPos, add3(scale3(wf.z, 0.24 * scaleTag), scale3(thRad, 0.16 * scaleTag)));
    const opIns = add3(lerp3(thCmc, thMcp, 0.70), add3(scale3(thRad, 0.22 * scaleTag), scale3(wf.z, 0.08 * scaleTag)));
    emitPart(pos, idx, "muscle_opponens_pollicis", "Oponente del pulgar (M. opponens pollicis)", (p, ix) => {
      appendMuscleBelly(p, ix, opOrig, opIns, 0.46 * scaleTag * thenarB, 0.28 * scaleTag * thenarB, wf.z, clearFn, 5, 8, 0.48, 0.06 * scaleTag);
    }, colTh, 4.17);

    const addObOrig = add3(capPos, scale3(wf.z, 0.22 * scaleTag));
    const addObIns = add3(thMcp, add3(scale3(thRad, -0.22 * scaleTag), scale3(wf.z, 0.16 * scaleTag)));
    const mdProx = lerp3(md.joints[0], md.joints[1], 0.36);
    const mdMid = lerp3(md.joints[0], md.joints[1], 0.58);
    const mdDist = lerp3(md.joints[0], md.joints[1], 0.78);
    emitPart(pos, idx, "muscle_adductor_pollicis", "Aductor del pulgar · cabezas oblicua y transversa (M. adductor pollicis)", (p, ix) => {
      appendMuscleBelly(p, ix, addObOrig, addObIns, 0.50 * scaleTag * thenarB, 0.23 * scaleTag * thenarB, wf.z, clearFn, 6, 8, 0.42, 0.06 * scaleTag);
      appendMuscleBelly(p, ix, add3(mdProx, scale3(wf.z, 0.18 * scaleTag)), addObIns, 0.44 * scaleTag * thenarB, 0.20 * scaleTag * thenarB, wf.z, clearFn, 5, 8, 0.40, 0.04 * scaleTag);
      appendMuscleBelly(p, ix, add3(mdMid, scale3(wf.z, 0.18 * scaleTag)), addObIns, 0.44 * scaleTag * thenarB, 0.20 * scaleTag * thenarB, wf.z, clearFn, 5, 8, 0.38, 0.04 * scaleTag);
      appendMuscleBelly(p, ix, add3(mdDist, scale3(wf.z, 0.16 * scaleTag)), addObIns, 0.36 * scaleTag * thenarB, 0.18 * scaleTag * thenarB, wf.z, clearFn, 5, 7, 0.36, 0.03 * scaleTag);
    }, colTh, 4.17);

    if (!individualPick && idx.length > 0) {
      pushMuscleItem("netter_muscles_thenar", "Músculos tenares y aductor del pulgar (Netter Lám. 446, 449)", pos, idx, colTh, 4.18);
    }
  }

  // =========================================================================
  // 2. EMINENCIA HIPOTENAR + PALMAR CORTO
  // =========================================================================
  if (pk && pk.joints.length >= 3) {
    const pos = [];
    const idx = [];
    const pkCmc = pk.joints[0];
    const pkMcp = pk.joints[1];
    const ulnDir = scale3(wf.x, -sideSign);
    const colHy = tintRgb(pal.hypothenar);

    const admOrig = add3(pisPos, add3(scale3(ulnDir, 0.24 * scaleTag), scale3(wf.z, 0.24 * scaleTag)));
    const admIns = add3(pkMcp, add3(scale3(ulnDir, 0.20 * scaleTag), scale3(wf.z, 0.10 * scaleTag)));
    emitPart(pos, idx, "muscle_abductor_digiti_minimi", "Abductor del meñique (M. abductor digiti minimi)", (p, ix) => {
      appendMuscleBelly(p, ix, admOrig, admIns, 0.48 * scaleTag * hypoB, 0.30 * scaleTag * hypoB, wf.z, clearFn, 6, 8, 0.44, 0.08 * scaleTag);
    }, colHy, 4.16);

    const fdmOrig = add3(hamPos, add3(scale3(wf.z, 0.38 * scaleTag), scale3(ulnDir, 0.06 * scaleTag)));
    const fdmIns = add3(pkMcp, scale3(wf.z, 0.22 * scaleTag));
    emitPart(pos, idx, "muscle_flexor_digiti_minimi_brevis", "Flexor corto del meñique (M. flexor digiti minimi brevis)", (p, ix) => {
      appendMuscleBelly(p, ix, fdmOrig, fdmIns, 0.40 * scaleTag * hypoB, 0.26 * scaleTag * hypoB, wf.z, clearFn, 6, 8, 0.44, 0.08 * scaleTag);
    }, colHy, 4.16);

    const odmOrig = add3(hamPos, scale3(wf.z, 0.18 * scaleTag));
    const odmIns = add3(lerp3(pkCmc, pkMcp, 0.70), add3(scale3(ulnDir, 0.18 * scaleTag), scale3(wf.z, 0.06 * scaleTag)));
    emitPart(pos, idx, "muscle_opponens_digiti_minimi", "Oponente del meñique (M. opponens digiti minimi)", (p, ix) => {
      appendMuscleBelly(p, ix, odmOrig, odmIns, 0.42 * scaleTag * hypoB, 0.26 * scaleTag * hypoB, wf.z, clearFn, 5, 8, 0.50, 0.04 * scaleTag);
    }, colHy, 4.15);

    const pbA = add3(lerp3(retCenter, pisPos, 0.58), add3(scale3(wf.y, 0.85 * scaleTag), scale3(wf.z, 0.56 * scaleTag)));
    const pbB = add3(pbA, scale3(ulnDir, 1.25 * scaleTag));
    emitPart(pos, idx, "muscle_palmaris_brevis", "Palmar corto (M. palmaris brevis)", (p, ix) => {
      appendMuscleBelly(p, ix, pbA, pbB, 0.36 * scaleTag * hypoB, 0.11 * scaleTag * hypoB, wf.z, clearFn, 5, 7, 0.50, 0.04 * scaleTag);
    }, colHy, 4.16);

    if (!individualPick && idx.length > 0) {
      pushMuscleItem("netter_muscles_hypothenar", "Músculos hipotenares y palmar corto (Netter Lám. 448, 449)", pos, idx, colHy, 4.16);
    }
  }

  // =========================================================================
  // 3. INTERÓSEOS DORSALES (4), PALMARES (3) Y LUMBRICALES (4)
  // =========================================================================
  if (ix && md && rg && pk && ix.joints.length >= 3 && md.joints.length >= 3 && rg.joints.length >= 3 && pk.joints.length >= 3) {
    const pos = [];
    const idx = [];
    const fingerArr = [ix, md, rg, pk];
    const colIn = tintRgb(pal.interossei);

    if (th && th.joints.length >= 2) {
      const di1Orig = lerp3(th.joints[0], ix.joints[0], 0.45);
      const di1MidA = add3(lerp3(th.joints[0], th.joints[1], 0.55), scale3(wf.z, 0.04 * scaleTag));
      const di1Ins = add3(ix.joints[1], add3(scale3(wf.x, sideSign * 0.16 * scaleTag), scale3(wf.z, 0.04 * scaleTag)));
      emitPart(pos, idx, "muscle_dorsal_interosseous_1", "1.er interóseo dorsal (M. interosseus dorsalis I)", (p, ixA) => {
        appendMuscleBelly(p, ixA, di1MidA, di1Ins, 0.38 * scaleTag * interEff, 0.21 * scaleTag * interEff, wf.z, clearFn, 5, 7, 0.45);
        appendMuscleBelly(p, ixA, add3(di1Orig, scale3(wf.z, 0.04 * scaleTag)), di1Ins, 0.34 * scaleTag * interEff, 0.20 * scaleTag * interEff, wf.z, clearFn, 5, 7, 0.45);
      }, colIn, 4.14);
    }

    const diNames = [
      { id: "muscle_dorsal_interosseous_2", label: "2.º interóseo dorsal (M. interosseus dorsalis II · D2–D3)" },
      { id: "muscle_dorsal_interosseous_3", label: "3.er interóseo dorsal (M. interosseus dorsalis III · D3–D4)" },
      { id: "muscle_dorsal_interosseous_4", label: "4.º interóseo dorsal (M. interosseus dorsalis IV · D4–D5)" },
    ];
    for (let i = 0; i < 3; i++) {
      const fA = fingerArr[i];
      const fB = fingerArr[i + 1];
      const mOrig = add3(lerp3(fA.joints[0], fB.joints[0], 0.5), scale3(wf.z, 0.02 * scaleTag));
      const mDist = add3(lerp3(fA.joints[1], fB.joints[1], 0.5), scale3(wf.z, 0.02 * scaleTag));
      emitPart(pos, idx, diNames[i].id, diNames[i].label, (p, ixA) => {
        appendMuscleBelly(p, ixA, mOrig, mDist, 0.36 * scaleTag * interEff, 0.19 * scaleTag * interEff, wf.z, clearFn, 5, 7, 0.48);
      }, colIn, 4.14);
    }

    const piSpecs = [
      { f: ix, side: -1, id: "muscle_palmar_interosseous_1", label: "1.er interóseo palmar (M. interosseus palmaris I · D2)" },
      { f: rg, side: 1,  id: "muscle_palmar_interosseous_2", label: "2.º interóseo palmar (M. interosseus palmaris II · D4)" },
      { f: pk, side: 1,  id: "muscle_palmar_interosseous_3", label: "3.er interóseo palmar (M. interosseus palmaris III · D5)" },
    ];
    for (const sp of piSpecs) {
      const pOrig = add3(sp.f.joints[0], add3(scale3(wf.x, sideSign * sp.side * 0.20 * scaleTag), scale3(wf.z, 0.14 * scaleTag)));
      const pIns = add3(sp.f.joints[1], add3(scale3(wf.x, sideSign * sp.side * 0.18 * scaleTag), scale3(wf.z, 0.14 * scaleTag)));
      emitPart(pos, idx, sp.id, sp.label, (p, ixA) => {
        appendMuscleBelly(p, ixA, pOrig, pIns, 0.30 * scaleTag * interB, 0.22 * scaleTag * interB, wf.z, clearFn, 5, 6, 0.50);
      }, colIn, 4.13);
    }

    const lumbLabels = [
      "1.er lumbrical (M. lumbricalis I · D2)",
      "2.º lumbrical (M. lumbricalis II · D3)",
      "3.er lumbrical (M. lumbricalis III · D4)",
      "4.º lumbrical (M. lumbricalis IV · D5)",
    ];
    for (let i = 0; i < 4; i++) {
      const f = fingerArr[i];
      const lOrig = add3(lerp3(f.joints[0], f.joints[1], 0.34), add3(scale3(wf.x, sideSign * 0.22 * scaleTag), scale3(wf.z, 0.30 * scaleTag)));
      const lIns = add3(lerp3(f.joints[1], f.joints[2], 0.14), add3(scale3(wf.x, sideSign * 0.24 * scaleTag), scale3(wf.z, 0.10 * scaleTag)));
      emitPart(pos, idx, `muscle_lumbrical_${i + 1}`, lumbLabels[i], (p, ixA) => {
        appendMuscleBelly(p, ixA, lOrig, lIns, 0.19 * scaleTag * interB, 0.15 * scaleTag * interB, wf.z, clearFn, 5, 6, 0.42);
      }, colIn, 4.15);
    }

    if (!individualPick && idx.length > 0) {
      pushMuscleItem("netter_muscles_interossei", "Interóseos dorsales (4), palmares (3) y lumbricales (4) (Netter Lám. 449–451)", pos, idx, colIn, 4.14);
    }

    // =========================================================================
    // 4. APONEUROSIS PALMAR CONTINUA EN ABANICO CURVO (Lám. 448 · M-PRO-29 sin barra flotante)
    // =========================================================================
    const aPos = [];
    const aIdx = [];
    const apexCenter = add3(retCenter, add3(scale3(wf.y, 0.28 * scaleTag), scale3(wf.z, -0.06 * scaleTag)));
    const ixBase = add3(ix.joints[1], add3(scale3(wf.y, -0.42 * scaleTag), scale3(wf.z, 0.42 * scaleTag)));
    const mdBase = add3(md.joints[1], add3(scale3(wf.y, -0.42 * scaleTag), scale3(wf.z, 0.46 * scaleTag)));
    const rgBase = add3(rg.joints[1], add3(scale3(wf.y, -0.42 * scaleTag), scale3(wf.z, 0.44 * scaleTag)));
    const pkBase = add3(pk.joints[1], add3(scale3(wf.y, -0.42 * scaleTag), scale3(wf.z, 0.38 * scaleTag)));

    // Borde proximal anatómico en el margen distal del retináculo flexor (4 anclas en abanico suave)
    const proxRow = [
      add3(apexCenter, scale3(wf.x, sideSign * 0.32 * scaleTag)),
      add3(apexCenter, scale3(wf.x, sideSign * 0.11 * scaleTag)),
      add3(apexCenter, scale3(wf.x, sideSign * -0.11 * scaleTag)),
      add3(apexCenter, scale3(wf.x, sideSign * -0.32 * scaleTag)),
    ];
    const distBases = [ixBase, mdBase, rgBase, pkBase];
    const sheetDistRow = distBases.map((dPt, ci) => lerp3(proxRow[ci], dPt, 0.78));

    // Lámina fascial curva subdividida 4×4 abrazando el arco palmar (cero cuñas rígidas ni barra suelta)
    appendCurvedAponeurosisFan(aPos, aIdx, proxRow, sheetDistRow, wf.z, 0.022, clearFn, 4);

    // 4 bandas pretendinosas longitudinales integradas al ras hacia las poleas A1 de D2–D5
    for (let ci = 0; ci < 4; ci++) {
      appendMuscleBelly(aPos, aIdx, proxRow[ci], distBases[ci], 0.16 * scaleTag, 0.026, wf.z, clearFn, 4, 6, 0.56, 0.03 * scaleTag);
    }
    // Fascículos transversos cortos siguiendo el arco palmar entre bandas adyacentes (lig. natatorio proximal)
    for (let ci = 0; ci < 3; ci++) {
      const fA = lerp3(proxRow[ci], distBases[ci], 0.80);
      const fB = lerp3(proxRow[ci + 1], distBases[ci + 1], 0.80);
      appendMuscleBelly(aPos, aIdx, fA, fB, 0.08 * scaleTag, 0.022, wf.z, clearFn, 3, 5, 0.50);
    }

    items.push({
      id: "netter_palmar_aponeurosis",
      pickId: "netter_palmar_aponeurosis",
      label: "Aponeurosis palmar continua en abanico fibroso (Netter Lám. 448)",
      mesh: finalizeMesh(aPos, aIdx),
      color3D: pal.aponeurosis,
      materialId: 5,
      opacity: 0.88,
      transparentOrder: 4,
      noOutline: false,
      visible: true,
      shininess: 28,
      priority: 4.22,
    });
  }

  // =========================================================================
  // 5. MÚSCULOS Y TENDONES COMPLETOS DEL ANTEBRAZO (M-PRO-38 · Lám. 432–438)
  // Compartimento anterior (8 músculos) + posterior/lateral (8 músculos) 100% procedurales
  // =========================================================================
  const radBone = handResult.armBones?.radius;
  const ulnBone = handResult.armBones?.ulna;
  if (showArm && radBone && ulnBone) {
    const proxMid = lerp3(radBone.a, ulnBone.a, 0.5);
    const distMid = lerp3(radBone.b, ulnBone.b, 0.5);
    const radAx = scale3(fd.x, sideSign); // +radial (hacia pulgar)
    const ulnAx = scale3(fd.x, -sideSign); // +cubital (hacia meñique)
    const palmAx = fd.z; // +palmar/anterior
    const dorsAx = scale3(fd.z, -1); // +dorsal/posterior
    const colArm = tintRgb(pal.forearm);
    const colArmDeep = [colArm[0] * 0.88, colArm[1] * 0.85, colArm[2] * 0.86];
    const tRel = Math.min(1.3, Math.max(0.75, opts.procedural?.tendonRelief ?? 1.0));

    if (!individualPick) {
      const pos = [];
      const idx = [];
      const flexOrig = add3(lerp3(proxMid, distMid, 0.08), add3(scale3(fd.z, 0.56), scale3(fd.x, -sideSign * 0.36)));
      const flexIns = add3(lerp3(proxMid, distMid, 0.68), scale3(fd.z, 0.44));
      appendMuscleBelly(pos, idx, flexOrig, flexIns, 1.78 * armEff, 1.06 * armEff, fd.z, clearFn, 6, 8, 0.34);

      const brOrig = add3(lerp3(radBone.a, radBone.b, 0.06), add3(scale3(fd.x, sideSign * 0.56), scale3(fd.z, 0.14)));
      const brIns = add3(lerp3(radBone.a, radBone.b, 0.72), scale3(fd.x, sideSign * 0.38));
      appendMuscleBelly(pos, idx, brOrig, brIns, 0.86 * armEff, 0.76 * armEff, fd.z, clearFn, 5, 7, 0.32);

      const extOrig = add3(lerp3(proxMid, distMid, 0.08), add3(scale3(fd.z, -0.58), scale3(fd.x, sideSign * 0.14)));
      const extIns = add3(lerp3(proxMid, distMid, 0.70), scale3(fd.z, -0.44));
      appendMuscleBelly(pos, idx, extOrig, extIns, 1.62 * armEff, 0.94 * armEff, fd.z, clearFn, 6, 8, 0.35);

      if (idx.length > 0) {
        pushMuscleItem("netter_muscles_forearm", "Masas flexora y extensora del antebrazo (Netter Lám. 432–438)", pos, idx, colArm, 4.12);
      }
    } else {
      const ptArm = (t, rOff, pOff) =>
        add3(lerp3(proxMid, distMid, t), add3(scale3(radAx, rOff), scale3(palmAx, pOff)));
      const emitArmMuscle = (id, label, orig, midEnd, tendIns, rW, rT, col, peakFrac = 0.34) => {
        const p = []; const ixA = [];
        // M-PRO-41/44: vientres musculares con volumen anatómico continuo y tendón naciendo dentro del núcleo muscular (sin puntos negros)
        appendMuscleBelly(p, ixA, orig, midEnd, rW * 1.18 * armEff, rT * 1.18 * armEff, palmAx, clearFn, 7, 8, peakFrac);
        pushMuscleItem(id, label, p, ixA, col, 4.12, 3, false);
        if (tendIns) {
          const tp = []; const tix = [];
          const coreRef = lerp3(orig, midEnd, 0.64);
          const boneAxisPt = lerp3(proxMid, distMid, 0.55);
          const toCore = sub3(boneAxisPt, coreRef);
          const toCoreLen = Math.hypot(toCore[0], toCore[1], toCore[2]);
          const tStart = toCoreLen > 1e-4
            ? add3(coreRef, scale3(toCore, Math.min(0.24, toCoreLen * 0.25) / toCoreLen))
            : coreRef;
          appendMuscleBelly(tp, tix, tStart, tendIns, 0.20 * tRel, 0.15 * tRel, palmAx, clearFn, 6, 6, 0.42);
          pushMuscleItem(`${id}_tendon`, `Tendón · ${label}`, tp, tix, tendonColor, 4.15, 5, true);
        }
      };

      // --- COMPARTIMENTO ANTERIOR (8 músculos: superficial, intermedio y profundo) ---
      // 1. Pronador redondo (epicóndilo medial → tercio medio lateral del radio)
      emitArmMuscle(
        "muscle_pronator_teres",
        "Pronador redondo (M. pronator teres)",
        ptArm(0.05, -1.25, 0.75),
        add3(lerp3(radBone.a, radBone.b, 0.44), add3(scale3(radAx, 0.35), scale3(palmAx, 0.42))),
        null, 0.68, 0.46, colArm, 0.40
      );
      // 2. Flexor radial del carpo (FCR) + tendón a base 2.º MC
      emitArmMuscle(
        "muscle_flexor_carpi_radialis",
        "Flexor radial del carpo · FCR (M. flexor carpi radialis)",
        ptArm(0.06, -1.05, 0.95),
        ptArm(0.58, 0.68, 0.88),
        ix ? add3(ix.joints[0], scale3(wf.z, 0.28)) : ptArm(0.98, 0.78, 0.65),
        0.64, 0.42, colArm, 0.32
      );
      // 3. Palmar largo (PL) + tendón a aponeurosis palmar
      emitArmMuscle(
        "muscle_palmaris_longus",
        "Palmar largo · PL (M. palmaris longus)",
        ptArm(0.06, -0.70, 1.12),
        ptArm(0.46, -0.04, 1.08),
        add3(retCenter, scale3(wf.z, 0.12)),
        0.44, 0.30, colArm, 0.35
      );
      // 4. Flexor cubital del carpo (FCU) + tendón al pisiforme
      emitArmMuscle(
        "muscle_flexor_carpi_ulnaris",
        "Flexor cubital del carpo · FCU (M. flexor carpi ulnaris)",
        ptArm(0.06, -1.45, 0.65),
        ptArm(0.70, -1.18, 0.62),
        pisPos,
        0.66, 0.44, colArm, 0.34
      );
      // 5. Flexor superficial de los dedos (FDS)
      emitArmMuscle(
        "muscle_flexor_digitorum_superficialis",
        "Flexor superficial de los dedos · FDS (M. flexor digitorum superficialis)",
        ptArm(0.10, -0.55, 0.72),
        ptArm(0.76, -0.05, 0.72),
        add3(retCenter, scale3(wf.z, -0.08)),
        0.92, 0.56, colArm, 0.38
      );
      // 6. Flexor profundo de los dedos (FDP)
      emitArmMuscle(
        "muscle_flexor_digitorum_profundus",
        "Flexor profundo de los dedos · FDP (M. flexor digitorum profundus)",
        ptArm(0.14, -0.72, 0.30),
        ptArm(0.74, -0.22, 0.34),
        add3(retCenter, scale3(wf.z, -0.22)),
        0.86, 0.50, colArmDeep, 0.40
      );
      // 7. Flexor largo del pulgar (FPL)
      emitArmMuscle(
        "muscle_flexor_pollicis_longus",
        "Flexor largo del pulgar · FPL (M. flexor pollicis longus)",
        ptArm(0.20, 0.72, 0.32),
        ptArm(0.78, 0.66, 0.36),
        add3(trapPos, scale3(wf.z, 0.20)),
        0.58, 0.38, colArmDeep, 0.42
      );
      // 8. Pronador cuadrado (cuarto distal transversal cúbito → radio)
      emitArmMuscle(
        "muscle_pronator_quadratus",
        "Pronador cuadrado (M. pronator quadratus)",
        add3(lerp3(ulnBone.a, ulnBone.b, 0.85), scale3(palmAx, 0.24)),
        add3(lerp3(radBone.a, radBone.b, 0.85), scale3(palmAx, 0.24)),
        null, 0.62, 0.24, colArmDeep, 0.50
      );

      // --- COMPARTIMENTO POSTERIOR / LATERAL (8 músculos: extensor-supinador) ---
      // 9. Braquiorradial (borde lateral hacia estiloides radial)
      emitArmMuscle(
        "muscle_brachioradialis",
        "Braquiorradial (M. brachioradialis)",
        add3(lerp3(radBone.a, radBone.b, 0.04), add3(scale3(radAx, 0.92), scale3(palmAx, 0.28))),
        add3(lerp3(radBone.a, radBone.b, 0.64), add3(scale3(radAx, 0.62), scale3(palmAx, 0.12))),
        add3(radBone.b, scale3(radAx, 0.42)),
        0.82, 0.60, colArm, 0.30
      );
      // 10. Extensor radial largo del carpo (ECRL) + tendón a base 2.º MC dorsal
      emitArmMuscle(
        "muscle_extensor_carpi_radialis_longus",
        "Extensor radial largo del carpo · ECRL (M. extensor carpi radialis longus)",
        ptArm(0.05, 1.35, -0.25),
        ptArm(0.56, 1.08, -0.45),
        ix ? add3(ix.joints[0], scale3(wf.z, -0.26)) : ptArm(0.98, 0.85, -0.52),
        0.64, 0.44, colArm, 0.30
      );
      // 11. Extensor radial corto del carpo (ECRB) + tendón a base 3.er MC dorsal
      emitArmMuscle(
        "muscle_extensor_carpi_radialis_brevis",
        "Extensor radial corto del carpo · ECRB (M. extensor carpi radialis brevis)",
        ptArm(0.08, 1.02, -0.58),
        ptArm(0.60, 0.52, -0.68),
        md ? add3(md.joints[0], scale3(wf.z, -0.28)) : ptArm(0.98, 0.12, -0.60),
        0.58, 0.40, colArm, 0.34
      );
      // 12. Extensor de los dedos (EDC)
      emitArmMuscle(
        "muscle_extensor_digitorum",
        "Extensor de los dedos · EDC (M. extensor digitorum)",
        ptArm(0.07, 0.35, -0.96),
        ptArm(0.68, -0.05, -0.82),
        add3(capPos, scale3(wf.z, -0.42)),
        0.78, 0.48, colArm, 0.35
      );
      // 13. Extensor del meñique (EDM)
      emitArmMuscle(
        "muscle_extensor_digiti_minimi",
        "Extensor del meñique · EDM (M. extensor digiti minimi)",
        ptArm(0.10, -0.42, -0.90),
        ptArm(0.70, -0.62, -0.76),
        pk ? add3(pk.joints[0], scale3(wf.z, -0.26)) : ptArm(0.98, -0.82, -0.56),
        0.40, 0.28, colArm, 0.38
      );
      // 14. Extensor cubital del carpo (ECU) + tendón a base 5.º MC
      emitArmMuscle(
        "muscle_extensor_carpi_ulnaris",
        "Extensor cubital del carpo · ECU (M. extensor carpi ulnaris)",
        ptArm(0.08, -1.05, -0.66),
        ptArm(0.72, -1.12, -0.52),
        pk ? add3(pk.joints[0], add3(scale3(ulnAx, 0.16), scale3(wf.z, -0.20))) : ptArm(0.98, -1.15, -0.42),
        0.60, 0.40, colArm, 0.36
      );
      // 15. Supinador (profundo proximal abrazando cuello del radio)
      emitArmMuscle(
        "muscle_supinator",
        "Músculo supinador (M. supinator)",
        add3(lerp3(ulnBone.a, ulnBone.b, 0.12), scale3(dorsAx, 0.35)),
        add3(lerp3(radBone.a, radBone.b, 0.28), add3(scale3(radAx, 0.34), scale3(palmAx, 0.16))),
        null, 0.62, 0.36, colArmDeep, 0.50
      );
      // 16. Abductor largo del pulgar (APL) — 1.er compartimento extensor → base 1.er MC
      emitArmMuscle(
        "muscle_abductor_pollicis_longus",
        "Abductor largo del pulgar · APL (M. abductor pollicis longus)",
        ptArm(0.36, -0.18, -0.44),
        ptArm(0.80, 0.86, -0.26),
        th ? add3(th.joints[0], scale3(radAx, 0.20)) : ptArm(0.99, 1.15, -0.18),
        0.52, 0.30, colArmDeep, 0.42
      );
      // 17. Extensor corto del pulgar (EPB) — 1.er compartimento → falange proximal D1
      emitArmMuscle(
        "muscle_extensor_pollicis_brevis",
        "Extensor corto del pulgar · EPB (M. extensor pollicis brevis)",
        ptArm(0.48, 0.24, -0.46),
        ptArm(0.85, 0.92, -0.34),
        th && th.joints.length >= 2 ? add3(th.joints[1], scale3(wf.z, -0.22)) : ptArm(0.99, 1.18, -0.28),
        0.42, 0.24, colArmDeep, 0.44
      );
      // 18. Extensor largo del pulgar (EPL) — 3.er compartimento (tubérculo de Lister) → falange distal D1
      emitArmMuscle(
        "muscle_extensor_pollicis_longus",
        "Extensor largo del pulgar · EPL (M. extensor pollicis longus)",
        ptArm(0.38, -0.58, -0.48),
        ptArm(0.82, 0.28, -0.52),
        th && th.joints.length >= 3 ? add3(th.joints[2], scale3(wf.z, -0.24)) : ptArm(0.99, 0.95, -0.38),
        0.46, 0.26, colArmDeep, 0.40
      );
      // 19. Extensor propio del índice (EI) — 4.º compartimento → capuchón extensor D2
      emitArmMuscle(
        "muscle_extensor_indicis",
        "Extensor del índice · EI (M. extensor indicis)",
        ptArm(0.56, -0.56, -0.44),
        ptArm(0.88, 0.14, -0.54),
        ix ? add3(ix.joints[1], scale3(wf.z, -0.26)) : ptArm(0.99, 0.42, -0.46),
        0.38, 0.24, colArmDeep, 0.45
      );
      // 20. Ancóneo (epicóndilo lateral → cara posterolateral del olécranon/cúbito proximal)
      emitArmMuscle(
        "muscle_anconeus",
        "Músculo ancóneo (M. anconeus)",
        add3(lerp3(radBone.a, radBone.b, -0.04), add3(scale3(radAx, 0.55), scale3(dorsAx, 0.55))),
        add3(lerp3(ulnBone.a, ulnBone.b, 0.16), scale3(dorsAx, 0.52)),
        null, 0.56, 0.30, colArm, 0.44
      );
      // 21. Tendón distal del bíceps braquial + aponeurosis bicipital (lacertus fibrosus) en fosa cubital
      {
        const bp = []; const bix = [];
        const bTop = ptArm(-0.08, 0.18, 1.05);
        const bTub = add3(lerp3(radBone.a, radBone.b, 0.10), add3(scale3(radAx, -0.28), scale3(palmAx, 0.34)));
        const bLac = ptArm(0.14, -1.10, 0.98);
        appendMuscleBelly(bp, bix, bTop, bTub, 0.36 * tRel, 0.24 * tRel, palmAx, clearFn, 5, 7, 0.35);
        appendMuscleBelly(bp, bix, lerp3(bTop, bTub, 0.45), bLac, 0.42 * tRel, 0.10 * tRel, palmAx, clearFn, 4, 6, 0.50);
        pushMuscleItem(
          "muscle_biceps_brachii_distal",
          "Tendón distal del bíceps braquial y aponeurosis bicipital (Tendo m. bicipitis brachii)",
          bp, bix, tendonColor, 4.18, 5
        );
      }
    }
  }

  return items;
}

/**
 * Atlas Anatómico Netter 5a ed. — Piezas Articuladas de Mano, Dedos, Muñeca y Antebrazo
 * (`objetos/mano-biomecanica/piezas-anatomicas-netter.mjs`, M-PRO-9).
 *
 * Referencias gráficas: Netter, Atlas de Anatomía Humana, 5a edición:
 *   - Lám. 427: Huesos del antebrazo (radio, cúbito, membrana interósea, cuerda oblicua, tubérculo de Lister).
 *   - Lám. 440–441: Huesos del carpo, relieves palmares (gancho del ganchoso, tubérculos de escafoides/trapecio) y sesamoideos.
 *   - Lám. 442–443: Ligamentos del carpo, túnel carpiano (retináculo flexor), radiocarpianos, cubitocarpianos, colaterales y DRUJ.
 *   - Lám. 444–445: Huesos de carpo/mano y sesamoideos del pulgar.
 *   - Lám. 446: Ligamentos metacarpofalángicos e interfalángicos (placas palmares, colaterales, transverso profundo).
 *   - Lám. 448: Tendones flexores (FDS/FDP/FPL) y poleas anulares fibrosas (A1/A2/A4).
 *   - Lám. 452: Tendones extensores y capuchón/expansión dorsal en los dedos.
 *   - Lám. 456–457: Retináculo extensor dorsal y tendones extensores del pulgar (EPL/EPB).
 *
 * Nota: los espesores, radios y anchos de banda geométricos son aproximaciones visuales del simulador
 * (PENDIENTE DE VERIFICAR contra mediciones cadavéricas/RM morfométricas).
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

import { CARPAL_BONES_LOCAL } from "./anatomia-y-rom.mjs?v=20261223mpro46";

/** Catálogo declarativo de todas las piezas anatómicas del Netter modeladas en M-PRO-9. */
export const NETTER_ANATOMY_CATALOG = Object.freeze([
  // Antebrazo
  Object.freeze({ id: "lister_tubercle", label: "Tubérculo dorsal de Lister (Radio)", unit: "forearm", layer: "bones", netterPlate: "427" }),
  Object.freeze({ id: "coronoid_process", label: "Apófisis coronoides (Cúbito)", unit: "forearm", layer: "bones", netterPlate: "427" }),
  Object.freeze({ id: "interosseous_membrane", label: "Membrana interósea antebraquial", unit: "forearm", layer: "ligaments", netterPlate: "427, 442, 443" }),
  Object.freeze({ id: "oblique_cord", label: "Cuerda oblicua proximal", unit: "forearm", layer: "ligaments", netterPlate: "427" }),
  Object.freeze({ id: "druj_ligaments", label: "Ligamentos radiocubitales distales (DRUJ palmar y dorsal)", unit: "forearm", layer: "ligaments", netterPlate: "442, 443" }),

  // Muñeca / Carpo
  Object.freeze({ id: "hook_of_hamate", label: "Gancho del hueso ganchoso (hamulus)", unit: "wrist", layer: "bones", netterPlate: "440, 442" }),
  Object.freeze({ id: "scaphoid_trapezium_tubercles", label: "Tubérculos del escafoides y trapecio", unit: "wrist", layer: "bones", netterPlate: "440, 442" }),
  Object.freeze({ id: "flexor_retinaculum", label: "Retináculo flexor (techo del túnel carpiano)", unit: "wrist", layer: "ligaments", netterPlate: "442, 448" }),
  Object.freeze({ id: "extensor_retinaculum", label: "Retináculo extensor dorsal", unit: "wrist", layer: "ligaments", netterPlate: "456, 457" }),
  Object.freeze({ id: "palmar_radiocarpal_lig", label: "Ligamento radiocarpiano palmar (radiocapitado y radioescafosemilunar)", unit: "wrist", layer: "ligaments", netterPlate: "442" }),
  Object.freeze({ id: "palmar_ulnocarpal_lig", label: "Ligamento cubitocarpiano palmar", unit: "wrist", layer: "ligaments", netterPlate: "442" }),
  Object.freeze({ id: "dorsal_radiocarpal_lig", label: "Ligamento radiocarpiano dorsal", unit: "wrist", layer: "ligaments", netterPlate: "443" }),
  Object.freeze({ id: "wrist_collateral_ligs", label: "Ligamentos colaterales radial y cubital", unit: "wrist", layer: "ligaments", netterPlate: "442, 443" }),

  // Mano y dedos
  Object.freeze({ id: "thumb_sesamoids", label: "Huesos sesamoideos del pulgar (radial y cubital)", unit: "hand", layer: "bones", netterPlate: "441, 444" }),
  Object.freeze({ id: "cmc_intercarpal_ligaments", label: "Ligamentos carpometacarpianos (CMC 1–5) e intercarpianos", unit: "hand", layer: "ligaments", netterPlate: "442, 443" }),
  Object.freeze({ id: "deep_transverse_metacarpal", label: "Ligamentos metacarpianos transversos profundos", unit: "hand", layer: "ligaments", netterPlate: "446" }),
  Object.freeze({ id: "volar_plates", label: "Placas palmares redondeadas (ligamentos volares MCP/PIP/DIP)", unit: "hand", layer: "ligaments", netterPlate: "446" }),
  Object.freeze({ id: "digital_collaterals", label: "Ligamentos colaterales digitales (radial y cubital)", unit: "hand", layer: "ligaments", netterPlate: "446" }),
  Object.freeze({ id: "flexor_tendons", label: "Tendones flexores (FDS/FDP D2–D5 y FPL pulgar)", unit: "hand", layer: "tendons", netterPlate: "442, 446, 448" }),
  Object.freeze({ id: "flexor_pulleys", label: "Poleas anulares fibrosas (A1/A2/A3/A4 D2–D5 y A1 pulgar)", unit: "hand", layer: "tendons", netterPlate: "448" }),
  Object.freeze({ id: "extensor_tendons_hood", label: "Tendones extensores (ED/EPL/EPB/APL), capuchón dorsal y bandas sagitales", unit: "hand", layer: "tendons", netterPlate: "452, 457" }),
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

function appendEllipsoid(pos, idx, center, axX, axY, axZ, rx, ry, rz, lat = 3, lon = 5) {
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

/** Tubo fino (tendón o ligamento cordonal) entre dos puntos, con eje de referencia estable. */
function appendCord(pos, idx, a, b, rA, rB = rA, segs = 5, refAxis = null) {
  const dir = sub3(b, a);
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  if (len < 1e-4) return;
  const t = scale3(dir, 1 / len);
  let u = null;
  if (refAxis) {
    const rProj = sub3(refAxis, scale3(t, dot3(refAxis, t)));
    const rLen = Math.hypot(rProj[0], rProj[1], rProj[2]);
    if (rLen > 1e-3) u = norm3(cross3(t, scale3(rProj, 1 / rLen)));
  }
  if (!u) {
    const ref = Math.abs(t[1]) < 0.88 ? [0, 1, 0] : [1, 0, 0];
    u = norm3(cross3(t, ref));
  }
  const v = norm3(cross3(u, t));

  const base = pos.length / 3;
  for (let k = 0; k < 2; k++) {
    const c = k === 0 ? a : b;
    const r = k === 0 ? rA : rB;
    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      pos.push(
        c[0] + (u[0] * ca + v[0] * sa) * r,
        c[1] + (u[1] * ca + v[1] * sa) * r,
        c[2] + (u[2] * ca + v[2] * sa) * r
      );
    }
  }
  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    const p0 = base + s;
    const p1 = base + sn;
    const p2 = base + segs + s;
    const p3 = base + segs + sn;
    idx.push(p0, p1, p3, p0, p3, p2);
  }
}

/** Banda/cinta fibrosa sólida a lo largo de una polilínea de puntos centrales + vector ancho + espesor. */
function appendRibbonBox(pos, idx, a, b, widthDir, halfWidth, halfThick) {
  const dir = sub3(b, a);
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  if (len < 1e-4) return;
  const t = scale3(dir, 1 / len);
  // Ortogonalizar widthDir
  const proj = sub3(widthDir, scale3(t, dot3(widthDir, t)));
  const pLen = Math.hypot(proj[0], proj[1], proj[2]);
  const w = pLen > 1e-4 ? scale3(proj, 1 / pLen) : norm3(cross3(t, Math.abs(t[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0]));
  const n = norm3(cross3(t, w));

  const ringPts = (c) => [
    add3(add3(c, scale3(w, halfWidth)), scale3(n, halfThick)),
    add3(add3(c, scale3(w, -halfWidth)), scale3(n, halfThick)),
    add3(add3(c, scale3(w, -halfWidth)), scale3(n, -halfThick)),
    add3(add3(c, scale3(w, halfWidth)), scale3(n, -halfThick)),
  ];

  const base = pos.length / 3;
  for (const p of ringPts(a)) pos.push(p[0], p[1], p[2]);
  for (const p of ringPts(b)) pos.push(p[0], p[1], p[2]);
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    const p0 = base + s;
    const p1 = base + sn;
    const p2 = base + 4 + s;
    const p3 = base + 4 + sn;
    idx.push(p0, p1, p3, p0, p3, p2);
  }
  idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  idx.push(base + 4, base + 5, base + 6, base + 4, base + 6, base + 7);
}

/** Banda/cinta fibrosa sólida continua en arco con sección biselada suave (6 vértices, cero aristas cuadradas). */
function appendContinuousArchRibbon(pos, idx, pts, widthDir, halfWidth, halfThick) {
  if (!Array.isArray(pts) || pts.length < 2) return;
  const base = pos.length / 3;
  const ringSegs = 6;
  for (let i = 0; i < pts.length; i++) {
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(pts.length - 1, i + 1)];
    const dir = sub3(pNext, pPrev);
    const len = Math.hypot(dir[0], dir[1], dir[2]);
    const t = len > 1e-4 ? scale3(dir, 1 / len) : [1, 0, 0];
    const proj = sub3(widthDir, scale3(t, dot3(widthDir, t)));
    const pLen = Math.hypot(proj[0], proj[1], proj[2]);
    const w = pLen > 1e-4 ? scale3(proj, 1 / pLen) : norm3(cross3(t, Math.abs(t[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0]));
    const n = norm3(cross3(t, w));
    const c = pts[i];
    const edgeTaper = i === 0 || i === pts.length - 1 ? 0.82 : 1.0;
    const hw = halfWidth * edgeTaper;
    const ht = halfThick;
    // Perfil lenticular biselado en 6 puntos: bordes proximal/distal finos, centro suave
    const profile = [
      [hw, 0.0],
      [hw * 0.52, ht],
      [-hw * 0.52, ht],
      [-hw, 0.0],
      [-hw * 0.52, -ht],
      [hw * 0.52, -ht],
    ];
    for (const [pw, pn] of profile) {
      const p = add3(add3(c, scale3(w, pw)), scale3(n, pn));
      pos.push(p[0], p[1], p[2]);
    }
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const r0 = base + i * ringSegs;
    const r1 = r0 + ringSegs;
    for (let s = 0; s < ringSegs; s++) {
      const sn = (s + 1) % ringSegs;
      idx.push(r0 + s, r0 + sn, r1 + sn, r0 + s, r1 + sn, r1 + s);
    }
  }
  // Tapas solo en los 2 extremos del arco
  const capA = pos.length / 3;
  pos.push(pts[0][0], pts[0][1], pts[0][2]);
  const capB = pos.length / 3;
  const pLast = pts[pts.length - 1];
  pos.push(pLast[0], pLast[1], pLast[2]);
  const lastBase = base + (pts.length - 1) * ringSegs;
  for (let s = 0; s < ringSegs; s++) {
    const sn = (s + 1) % ringSegs;
    idx.push(capA, base + sn, base + s);
    idx.push(capB, lastBase + s, lastBase + sn);
  }
}

/**
 * Tubo continuo de sección suave por transporte paralelo a lo largo de una polilínea (M-PRO-29).
 * Comparte anillos entre segmentos (CERO tubos cortados ni "pajillas" salientes en articulaciones
 * flexionadas) y remata ambos extremos con tapas redondeadas ahusadas.
 */
function appendPolylineCord(pos, idx, pts, radii, segs = 7, refAxis = null) {
  if (!Array.isArray(pts) || pts.length < 2) return;
  // Filtrar puntos duplicados casi coincidentes para tangentes limpias
  const cleanPts = [];
  const cleanRad = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const r = Array.isArray(radii) ? radii[Math.min(i, radii.length - 1)] : radii;
    if (cleanPts.length === 0) {
      cleanPts.push(p);
      cleanRad.push(r);
    } else {
      const prev = cleanPts[cleanPts.length - 1];
      const d = Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]);
      if (d > 1e-3) {
        cleanPts.push(p);
        cleanRad.push(r);
      }
    }
  }
  const nPts = cleanPts.length;
  if (nPts < 2) return;

  // Tangentes suavizadas (bisectriz en puntos internos → pliegue limpio sin abultamiento ni cortes)
  const tangents = new Array(nPts);
  for (let i = 0; i < nPts; i++) {
    if (i === 0) {
      tangents[i] = norm3(sub3(cleanPts[1], cleanPts[0]));
    } else if (i === nPts - 1) {
      tangents[i] = norm3(sub3(cleanPts[nPts - 1], cleanPts[nPts - 2]));
    } else {
      const tIn = norm3(sub3(cleanPts[i], cleanPts[i - 1]));
      const tOut = norm3(sub3(cleanPts[i + 1], cleanPts[i]));
      const sum = add3(tIn, tOut);
      const sLen = Math.hypot(sum[0], sum[1], sum[2]);
      tangents[i] = sLen > 1e-3 ? scale3(sum, 1 / sLen) : tOut;
    }
  }

  // Marco inicial + transporte paralelo entre anillos consecutivos (evita torsión en flexión > 90°)
  const t0 = tangents[0];
  let u = null;
  if (refAxis) {
    const rProj = sub3(refAxis, scale3(t0, dot3(refAxis, t0)));
    const rLen = Math.hypot(rProj[0], rProj[1], rProj[2]);
    if (rLen > 1e-3) u = norm3(cross3(t0, scale3(rProj, 1 / rLen)));
  }
  if (!u) {
    const ref = Math.abs(t0[1]) < 0.88 ? [0, 1, 0] : [1, 0, 0];
    u = norm3(cross3(t0, ref));
  }

  const base = pos.length / 3;
  for (let i = 0; i < nPts; i++) {
    const ti = tangents[i];
    if (i > 0) {
      const uProj = sub3(u, scale3(ti, dot3(u, ti)));
      const uLen = Math.hypot(uProj[0], uProj[1], uProj[2]);
      if (uLen > 1e-3) {
        u = scale3(uProj, 1 / uLen);
      } else {
        const alt = Math.abs(ti[1]) < 0.88 ? [0, 1, 0] : [1, 0, 0];
        u = norm3(cross3(ti, alt));
      }
    }
    const v = norm3(cross3(u, ti));
    const c = cleanPts[i];
    // Extremos ligeramente ahusados para transición orgánica de inserción tendinosa
    const endScale = i === 0 ? 0.72 : i === nPts - 1 ? 0.62 : 1.0;
    const rU = cleanRad[i] * endScale;
    const rV = rU * 0.86;
    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      pos.push(
        c[0] + u[0] * ca * rU + v[0] * sa * rV,
        c[1] + u[1] * ca * rU + v[1] * sa * rV,
        c[2] + u[2] * ca * rU + v[2] * sa * rV
      );
    }
  }

  for (let i = 0; i < nPts - 1; i++) {
    const r0 = base + i * segs;
    const r1 = r0 + segs;
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      idx.push(r0 + s, r0 + sn, r1 + sn, r0 + s, r1 + sn, r1 + s);
    }
  }

  // Cúpulas cerradas suaves solo en los dos extremos (cero tubos huecos abiertos)
  const tipA = add3(cleanPts[0], scale3(tangents[0], -cleanRad[0] * 0.65));
  const tipB = add3(cleanPts[nPts - 1], scale3(tangents[nPts - 1], cleanRad[nPts - 1] * 0.55));
  const capA = pos.length / 3;
  pos.push(tipA[0], tipA[1], tipA[2]);
  const capB = pos.length / 3;
  pos.push(tipB[0], tipB[1], tipB[2]);
  const lastBase = base + (nPts - 1) * segs;
  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    idx.push(capA, base + sn, base + s);
    idx.push(capB, lastBase + s, lastBase + sn);
  }
}

/** Polea anular fibrosa biselada y ceñida (M-PRO-29: 10 lados, bordes redondeados, cero holgura poligonal). */
function appendAnnularPulley(pos, idx, center, axisDir, palmarDir, rx, rz, halfLen, segs = 10) {
  const t = norm3(axisDir);
  const pProj = sub3(palmarDir, scale3(t, dot3(palmarDir, t)));
  const pLen = Math.hypot(pProj[0], pProj[1], pProj[2]);
  const zAx = pLen > 1e-4 ? scale3(pProj, 1 / pLen) : norm3(cross3(t, Math.abs(t[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0]));
  const xAx = norm3(cross3(t, zAx));
  const thick = 0.036;
  const zShift = 0.055;

  const base = pos.length / 3;
  // 6 anillos con bisel suave en los labios proximal y distal (aspecto de banda fibrosa orgánica)
  const configs = [
    { off: -halfLen, dx: 0.0, dz: 0.0 },
    { off: -halfLen * 0.84, dx: thick, dz: thick },
    { off: 0.0, dx: thick * 1.12, dz: thick * 1.12 },
    { off: halfLen * 0.84, dx: thick, dz: thick },
    { off: halfLen, dx: 0.0, dz: 0.0 },
    { off: 0.0, dx: -0.004, dz: -0.004 },
  ];
  const nRings = configs.length;
  for (const cfg of configs) {
    const c = add3(center, scale3(t, cfg.off));
    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const p = add3(
        add3(c, scale3(xAx, ca * (rx + cfg.dx))),
        scale3(zAx, sa * (rz + cfg.dz) + zShift)
      );
      pos.push(p[0], p[1], p[2]);
    }
  }
  for (let r = 0; r < nRings; r++) {
    const rn = (r + 1) % nRings;
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      const p0 = base + r * segs + s;
      const p1 = base + r * segs + sn;
      const p2 = base + rn * segs + s;
      const p3 = base + rn * segs + sn;
      idx.push(p0, p1, p3, p0, p3, p2);
    }
  }
}

/** Construye un marco local seguro para un segmento óseo digital usando `wristZ` como referencia palmar. */
function makeSegmentFrame(a, b, refPalmar, refRadial) {
  const d = sub3(b, a);
  const len = Math.hypot(d[0], d[1], d[2]);
  const y = len > 1e-4 ? scale3(d, 1 / len) : [0, 1, 0];
  let x = sub3(refRadial, scale3(y, dot3(refRadial, y)));
  const xLen = Math.hypot(x[0], x[1], x[2]);
  if (xLen > 1e-4) {
    x = scale3(x, 1 / xLen);
  } else {
    x = norm3(cross3(y, refPalmar));
  }
  const z = norm3(cross3(x, y));
  // Asegurar que +Z apunta hacia la misma cara que refPalmar
  if (dot3(z, refPalmar) < 0) {
    return { x: scale3(x, -1), y, z: scale3(z, -1), len };
  }
  return { x, y, z, len };
}

/** Extrae las listas unificadas de articulaciones digitales desde el esqueleto activo (`fcoSkel` o `handResult`). */
function getActiveFingerJointLists(handResult, fcoSkel) {
  const out = {};
  const ids = ["thumb", "index", "middle", "ring", "pinky"];
  for (const id of ids) {
    if (fcoSkel && Array.isArray(fcoSkel.fingers)) {
      const f = fcoSkel.fingers.find((item) => item.id === id);
      if (f && Array.isArray(f.joints)) {
        out[id] = {
          joints: f.joints,
          radii: f.radii || [0.36, 0.32, 0.26, 0.22],
          source: "fco",
        };
      }
    } else {
      const f = handResult.fingers?.[id];
      if (f && Array.isArray(f.joints)) {
        out[id] = {
          joints: f.joints.map((j) => j.pos),
          radii: (f.radii || [0.5, 0.44, 0.38, 0.32]).map((r) => r * 0.62),
          source: "base",
        };
      }
    }
  }
  return out;
}

/** Obtiene posición mundial de un hueso carpiano según esqueleto activo. */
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

function getNetterPalette(theme = "atlas") {
  if (theme === "paper") {
    return {
      landmarkBone: [0.80, 0.72, 0.56],
      membrane: [0.68, 0.75, 0.80],
      retinaculum: [0.82, 0.86, 0.90],
      ligament: [0.58, 0.72, 0.80],
      handLigament: [0.54, 0.70, 0.76],
      flexorTendon: [0.88, 0.66, 0.42],
      extensorTendon: [0.86, 0.80, 0.68],
      pulley: [0.34, 0.58, 0.74],
    };
  }
  return {
    landmarkBone: [0.95, 0.88, 0.72],
    membrane: [0.70, 0.82, 0.90],
    retinaculum: [0.86, 0.92, 0.96],
    ligament: [0.62, 0.82, 0.90],
    handLigament: [0.56, 0.78, 0.86],
    flexorTendon: [0.94, 0.72, 0.46],
    extensorTendon: [0.92, 0.86, 0.74],
    pulley: [0.42, 0.70, 0.88],
  };
}

/**
 * Construye todas las piezas anatómicas del Netter 5a ed. (antebrazo, muñeca/carpo y mano/dedos).
 * Todas se articulan en tiempo real con `handResult` y `fcoSkel` (si está activo).
 */
export function buildNetterHandForearmPieces(handResult, opts = {}) {
  const fcoSkel = opts.fcoSkel || null;
  const showArm = opts.showArm !== false;
  const showBones = Boolean(opts.showBones);
  const showLigaments = Boolean(opts.showLigaments);
  const showTendons = Boolean(opts.showTendons);
  const skinOpaque = Boolean(opts.skinOpaque);
  const theme = opts.theme === "paper" ? "paper" : "atlas";
  const ov = opts.colorOverrides || null;
  const proc = opts.procedural || null;
  const tendonRelief = Math.max(0.72, Math.min(1.38, proc?.tendonRelief ?? 1.0));
  const boneCaliber = Math.max(0.80, Math.min(1.22, proc?.boneCaliber ?? 1.0));
  const basePal = getNetterPalette(theme);
  const pal = ov
    ? {
        landmarkBone: ov.landmarkBone || basePal.landmarkBone,
        membrane: ov.membrane || ov.ligament || basePal.membrane,
        retinaculum: ov.retinaculum || ov.ligament || basePal.retinaculum,
        ligament: ov.ligament || basePal.ligament,
        handLigament: ov.ligament || basePal.handLigament,
        flexorTendon: ov.flexorTendon || basePal.flexorTendon,
        extensorTendon: ov.extensorTendon || basePal.extensorTendon,
        pulley: ov.pulley || basePal.pulley,
      }
    : basePal;

  if ((!showBones && !showLigaments && !showTendons) || skinOpaque) return [];

  const wf = handResult.frames.wrist;
  const fd = handResult.frames.forearmDistal || wf;
  const rc = handResult.radiocarpalLandmarks || null;
  const sideSign = handResult.handedness === "left" ? -1 : 1;
  const fingers = getActiveFingerJointLists(handResult, fcoSkel);
  const radBone = handResult.armBones?.radius;
  const ulnBone = handResult.armBones?.ulna;
  const scaphPos = getActiveCarpalPos(handResult, fcoSkel, "scaphoid", sideSign);
  const lunPos = getActiveCarpalPos(handResult, fcoSkel, "lunate", sideSign);
  const triqPos = getActiveCarpalPos(handResult, fcoSkel, "triquetrum", sideSign);
  const pisPos = getActiveCarpalPos(handResult, fcoSkel, "pisiform", sideSign);
  const trapPos = getActiveCarpalPos(handResult, fcoSkel, "trapezium", sideSign);
  const capPos = getActiveCarpalPos(handResult, fcoSkel, "capitate", sideSign);
  const hamPos = getActiveCarpalPos(handResult, fcoSkel, "hamate", sideSign);

  // Pilares óseos del túnel carpiano (+Z palmar)
  const scaphTub = add3(scaphPos, scale3(wf.z, 0.42));
  const trapTub = add3(trapPos, scale3(wf.z, 0.46));
  const hamHook = add3(hamPos, scale3(wf.z, 0.56));
  const pisPalm = add3(pisPos, scale3(wf.z, 0.24));

  const items = [];
  const scaleTag = fcoSkel ? 0.78 : 1.0;
  const landmarkScale = scaleTag * boneCaliber;

  // =========================================================================
  // A. RELIEVES ÓSEOS Y SESAMOIDEOS (Netter Lám. 427, 440, 441, 444)
  // =========================================================================
  if (showBones) {
    const pos = [];
    const idx = [];

    if (showArm && radBone && ulnBone) {
      // Tubérculo dorsal de Lister (cara dorsal distal del radio)
      const lister = frameToWorld(fd, sideSign * 0.92, -0.45, -0.68);
      appendEllipsoid(pos, idx, lister, fd.x, fd.y, fd.z, 0.19, 0.34, 0.18, 3, 5);
      // Apófisis coronoides (cara anterior proximal del cúbito)
      const ulnDir = norm3(sub3(ulnBone.b, ulnBone.a));
      const coronoid = add3(add3(ulnBone.a, scale3(ulnDir, 0.95)), scale3(fd.z, 0.52));
      appendEllipsoid(pos, idx, coronoid, fd.x, ulnDir, fd.z, 0.38, 0.32, 0.34, 3, 5);
    }

    // Gancho del ganchoso (hamulus), tubérculo del escafoides y tubérculo del trapecio
    appendEllipsoid(pos, idx, hamHook, wf.x, wf.y, wf.z, 0.16 * landmarkScale, 0.24 * landmarkScale, 0.30 * landmarkScale, 3, 5);
    appendEllipsoid(pos, idx, scaphTub, wf.x, wf.y, wf.z, 0.18 * landmarkScale, 0.17 * landmarkScale, 0.18 * landmarkScale, 3, 5);
    appendEllipsoid(pos, idx, trapTub, wf.x, wf.y, wf.z, 0.17 * landmarkScale, 0.18 * landmarkScale, 0.18 * landmarkScale, 3, 5);

    // 2 huesos sesamoideos (radial y cubital) en la cara palmar de la MCF del pulgar
    const th = fingers.thumb;
    if (th && th.joints.length >= 3) {
      const thFrame = makeSegmentFrame(th.joints[0], th.joints[1], wf.z, scale3(wf.x, sideSign));
      const mcp = th.joints[1];
      const sesR = add3(add3(mcp, scale3(thFrame.z, 0.44 * scaleTag)), scale3(thFrame.x, 0.22 * scaleTag));
      const sesU = add3(add3(mcp, scale3(thFrame.z, 0.44 * scaleTag)), scale3(thFrame.x, -0.22 * scaleTag));
      appendEllipsoid(pos, idx, sesR, thFrame.x, thFrame.y, thFrame.z, 0.15, 0.19, 0.13, 3, 5);
      appendEllipsoid(pos, idx, sesU, thFrame.x, thFrame.y, thFrame.z, 0.15, 0.19, 0.13, 3, 5);
    }

    if (idx.length > 0) {
      items.push({
        id: "netter_bone_landmarks",
        pickId: "netter_bone_landmarks",
        label: "Relieves óseos Netter (Lister, Coronoides, Hamulus, Tubérculos, 2 Sesamoideos)",
        mesh: finalizeMesh(pos, idx),
        color3D: pal.landmarkBone,
        materialId: 1,
        opacity: 1.0,
        noOutline: false,
        visible: true,
        shininess: 38,
        priority: 4.55,
      });
    }
  }

  // =========================================================================
  // B. UNIDAD ANTEBRAZO: MEMBRANA INTERÓSEA Y CUERDA OBLICUA (Lám. 427, 442)
  // =========================================================================
  if (showLigaments && showArm && radBone && ulnBone) {
    const individualPick = Boolean(opts.individualAnatomyPicking);
    const bCal = Math.min(1.25, Math.max(0.78, opts.procedural?.boneCaliber ?? 1.0));
    const pos = [];
    const idx = [];
    const strips = 10;
    const tMin = 0.22;
    const tMax = 0.90;
    const halfThick = 0.04;

    const ringPts = [];
    for (let i = 0; i <= strips; i++) {
      const t = tMin + ((tMax - tMin) * i) / strips;
      const pR = lerp3(radBone.a, radBone.b, t);
      const pU = lerp3(ulnBone.a, ulnBone.b, t);
      const dirRU = sub3(pU, pR);
      const distRU = Math.hypot(dirRU[0], dirRU[1], dirRU[2]);
      const uVec = distRU > 1e-4 ? scale3(dirRU, 1 / distRU) : fd.x;
      const edgeR = add3(pR, scale3(uVec, Math.min(0.42, distRU * 0.22)));
      const edgeU = add3(pU, scale3(uVec, -Math.min(0.38, distRU * 0.22)));
      const boneAxis = norm3(sub3(ulnBone.b, ulnBone.a));
      const nVec = norm3(cross3(uVec, boneAxis));
      ringPts.push([
        add3(edgeR, scale3(nVec, halfThick)),
        add3(edgeU, scale3(nVec, halfThick)),
        add3(edgeU, scale3(nVec, -halfThick)),
        add3(edgeR, scale3(nVec, -halfThick)),
      ]);
    }
    for (const rp of ringPts) {
      for (const p of rp) pos.push(p[0], p[1], p[2]);
    }
    for (let i = 0; i < strips; i++) {
      const a = i * 4;
      const b = (i + 1) * 4;
      for (let s = 0; s < 4; s++) {
        const sn = (s + 1) % 4;
        idx.push(a + s, a + sn, b + sn, a + s, b + sn, b + s);
      }
    }
    idx.push(0, 2, 1, 0, 3, 2);
    const last = strips * 4;
    idx.push(last, last + 1, last + 2, last, last + 2, last + 3);

    const cordU = add3(lerp3(ulnBone.a, ulnBone.b, 0.08), scale3(fd.z, 0.28));
    const cordR = add3(lerp3(radBone.a, radBone.b, 0.19), scale3(fd.z, 0.22));
    if (!individualPick) {
      appendCord(pos, idx, cordU, cordR, 0.11, 0.10, 5, fd.z);
    }

    items.push({
      id: "netter_forearm_ligaments",
      pickId: "netter_forearm_ligaments",
      label: individualPick
        ? "Membrana interósea del antebrazo (Membrana interossea antebrachii)"
        : "Membrana interósea y cuerda oblicua (Netter Lám. 427)",
      mesh: finalizeMesh(pos, idx),
      color3D: pal.membrane,
      materialId: 5,
      opacity: 0.82,
      transparentOrder: 4,
      noOutline: true,
      visible: true,
      shininess: 22,
      priority: 4.2,
    });

    // M-PRO-40: Ligamentos proximales de codo/antebrazo con picking individual Netter (100% procedurales)
    if (individualPick) {
      // 1. Cuerda oblicua (Chorda obliqua)
      {
        const cp = []; const cix = [];
        appendCord(cp, cix, cordU, cordR, 0.12 * bCal, 0.11 * bCal, 6, fd.z);
        items.push({
          id: "ligament_oblique_cord",
          pickId: "ligament_oblique_cord",
          label: "Cuerda oblicua del antebrazo (Chorda obliqua)",
          mesh: finalizeMesh(cp, cix),
          color3D: pal.ligament,
          materialId: 5,
          opacity: 1.0,
          noOutline: false,
          visible: true,
          shininess: 30,
          priority: 4.30,
        });
      }
      // 2. Ligamento anular del radio (collar fibroso rodeando la cabeza del radio)
      {
        const ap = []; const aix = [];
        const radDir = norm3(sub3(radBone.b, radBone.a));
        const headCenter = add3(radBone.a, scale3(radDir, 0.22));
        const rRing = 0.88 * bCal;
        const uAx = norm3(sub3(fd.x, scale3(radDir, fd.x[0] * radDir[0] + fd.x[1] * radDir[1] + fd.x[2] * radDir[2])));
        const vAx = norm3(cross3(radDir, uAx));
        const ringPtsAnn = [];
        const segsAnn = 12;
        for (let k = 0; k <= segsAnn; k++) {
          const ang = (k / segsAnn) * Math.PI * 2;
          ringPtsAnn.push(add3(headCenter, add3(scale3(uAx, Math.cos(ang) * rRing), scale3(vAx, Math.sin(ang) * rRing))));
        }
        appendContinuousArchRibbon(ap, aix, ringPtsAnn, radDir, 0.36 * bCal, 0.08 * bCal);
        items.push({
          id: "ligament_annular_radius",
          pickId: "ligament_annular_radius",
          label: "Ligamento anular del radio (Lig. anulare radii)",
          mesh: finalizeMesh(ap, aix),
          color3D: pal.ligament,
          materialId: 5,
          opacity: 1.0,
          noOutline: false,
          visible: true,
          shininess: 32,
          priority: 4.34,
        });
      }
      // 3. Ligamento colateral radial del codo (inserción distal en ligamento anular)
      {
        const rp = []; const rix = [];
        const radDir = norm3(sub3(radBone.b, radBone.a));
        const rTop = add3(sub3(radBone.a, scale3(radDir, 1.35)), scale3(fd.x, sideSign * 0.65));
        const rBotAnt = add3(radBone.a, add3(scale3(fd.x, sideSign * 0.85), scale3(fd.z, 0.35)));
        const rBotPost = add3(radBone.a, add3(scale3(fd.x, sideSign * 0.85), scale3(fd.z, -0.35)));
        appendCord(rp, rix, rTop, rBotAnt, 0.16 * bCal, 0.14 * bCal, 5, fd.z);
        appendCord(rp, rix, rTop, rBotPost, 0.16 * bCal, 0.14 * bCal, 5, fd.z);
        items.push({
          id: "ligament_radial_collateral_elbow",
          pickId: "ligament_radial_collateral_elbow",
          label: "Ligamento colateral radial del codo (Lig. collaterale radiale)",
          mesh: finalizeMesh(rp, rix),
          color3D: pal.ligament,
          materialId: 5,
          opacity: 1.0,
          noOutline: false,
          visible: true,
          shininess: 30,
          priority: 4.32,
        });
      }
      // 4. Ligamento colateral cubital del codo (fascículos anterior y posterior)
      {
        const up = []; const uix = [];
        const ulnDir = norm3(sub3(ulnBone.b, ulnBone.a));
        const uTop = add3(sub3(ulnBone.a, scale3(ulnDir, 1.35)), scale3(fd.x, -sideSign * 0.65));
        const uCor = add3(add3(ulnBone.a, scale3(ulnDir, 0.85)), scale3(fd.z, 0.48));
        const uOle = add3(ulnBone.a, scale3(fd.z, -0.45));
        appendCord(up, uix, uTop, uCor, 0.17 * bCal, 0.15 * bCal, 5, fd.z);
        appendCord(up, uix, uTop, uOle, 0.15 * bCal, 0.13 * bCal, 5, fd.z);
        items.push({
          id: "ligament_ulnar_collateral_elbow",
          pickId: "ligament_ulnar_collateral_elbow",
          label: "Ligamento colateral cubital del codo (Lig. collaterale ulnare)",
          mesh: finalizeMesh(up, uix),
          color3D: pal.ligament,
          materialId: 5,
          opacity: 1.0,
          noOutline: false,
          visible: true,
          shininess: 30,
          priority: 4.32,
        });
      }
    }
  }

  // =========================================================================
  // C. UNIDAD MUÑECA / CARPO: RETINÁCULOS Y LIGAMENTOS (Lám. 442, 443, 456)
  // =========================================================================
  if (showLigaments) {
    // 1. Retináculo flexor (techo del túnel carpiano) + Retináculo extensor dorsal
    const rPos = [];
    const rIdx = [];
    const archSegs = 6;

    // Retináculo flexor: arco palmar continuo (z ≈ +0.86..+1.16 cm en wristFrame) de radial a cubital
    const flexPts = [];
    const archSteps = 10;
    for (let i = 0; i <= archSteps; i++) {
      const u = i / archSteps;
      const lx = sideSign * (1.44 - 2.74 * u);
      const ly = 0.88 + 0.08 * Math.sin(u * Math.PI);
      const lz = 0.78 + 0.26 * Math.sin(u * Math.PI);
      flexPts.push(frameToWorld(wf, lx, ly, lz));
    }
    // Retináculo extensor dorsal: banda dorsal continua cruzando radio distal → piramidal/estiloides cubital
    const extPts = [];
    for (let i = 0; i <= archSteps; i++) {
      const u = i / archSteps;
      const lx = sideSign * (1.48 - 2.74 * u);
      const ly = -0.32 + 0.22 * u;
      const lz = -0.58 - 0.12 * Math.sin(u * Math.PI);
      extPts.push(frameToWorld(fd, lx, ly, lz));
    }
    const individualPickRet = Boolean(opts.individualAnatomyPicking);
    if (individualPickRet) {
      const rfPos = []; const rfIdx = [];
      appendContinuousArchRibbon(rfPos, rfIdx, flexPts, wf.y, 0.52, 0.068);
      items.push({
        id: "ligament_flexor_retinaculum",
        pickId: "ligament_flexor_retinaculum",
        label: "Retináculo flexor · Ligamento transverso del carpo (Retinaculum flexorum)",
        mesh: finalizeMesh(rfPos, rfIdx),
        color3D: pal.retinaculum,
        materialId: 5,
        opacity: 0.86,
        transparentOrder: 4,
        noOutline: true,
        visible: true,
        shininess: 30,
        priority: 4.35,
      });
      const rePos = []; const reIdx = [];
      appendContinuousArchRibbon(rePos, reIdx, extPts, fd.y, 0.48, 0.056);
      items.push({
        id: "ligament_extensor_retinaculum",
        pickId: "ligament_extensor_retinaculum",
        label: "Retináculo extensor dorsal (Retinaculum extensorum)",
        mesh: finalizeMesh(rePos, reIdx),
        color3D: pal.retinaculum,
        materialId: 5,
        opacity: 0.86,
        transparentOrder: 4,
        noOutline: true,
        visible: true,
        shininess: 30,
        priority: 4.35,
      });
    } else {
      appendContinuousArchRibbon(rPos, rIdx, flexPts, wf.y, 0.52, 0.068);
      appendContinuousArchRibbon(rPos, rIdx, extPts, fd.y, 0.48, 0.056);
      items.push({
        id: "netter_carpal_retinacula",
        pickId: "netter_carpal_retinacula",
        label: "Retináculo flexor (túnel carpiano) y extensor dorsal (Netter Lám. 442, 456)",
        mesh: finalizeMesh(rPos, rIdx),
        color3D: pal.retinaculum,
        materialId: 5,
        opacity: 0.86,
        transparentOrder: 4,
        noOutline: true,
        visible: true,
        shininess: 30,
        priority: 4.35,
      });
    }

    // 2. Ligamentos estabilizadores radiocarpianos, cubitocarpianos, colaterales y DRUJ
    const wPos = [];
    const wIdx = [];
    const radPalmEdge = frameToWorld(fd, sideSign * 1.48, 0.08, 0.54);
    const radPalmMid = frameToWorld(fd, sideSign * 0.65, -0.06, 0.54);
    const radDorsEdge = frameToWorld(fd, sideSign * 1.05, -0.10, -0.58);
    const radStyl = rc?.radialStyloid || frameToWorld(fd, sideSign * 1.72, 0.56, 0.10);
    const ulnHead = rc?.ulnarHead || frameToWorld(fd, -sideSign * 1.15, 0.0, 0.0);
    const ulnStyl = add3(add3(ulnHead, scale3(fd.y, 0.28)), scale3(fd.x, -sideSign * 0.28));
    const ulnPalm = add3(ulnHead, scale3(fd.z, 0.44));
    const ulnDors = add3(ulnHead, scale3(fd.z, -0.44));
    const sigNotchPalm = frameToWorld(fd, -sideSign * 0.24, -0.18, 0.44);
    const sigNotchDors = frameToWorld(fd, -sideSign * 0.24, -0.18, -0.44);

    // Radiocarpiano palmar (radiocapitada + radioescafosemilunar)
    appendCord(wPos, wIdx, radPalmEdge, add3(capPos, scale3(wf.z, 0.44)), 0.14, 0.13, 5, wf.z);
    appendCord(wPos, wIdx, radPalmMid, add3(lunPos, scale3(wf.z, 0.40)), 0.13, 0.12, 5, wf.z);
    appendCord(wPos, wIdx, radPalmEdge, add3(scaphPos, scale3(wf.z, 0.36)), 0.12, 0.11, 5, wf.z);
    // Cubitocarpiano palmar
    appendCord(wPos, wIdx, ulnPalm, add3(lunPos, scale3(wf.z, 0.38)), 0.12, 0.11, 5, wf.z);
    appendCord(wPos, wIdx, ulnPalm, add3(triqPos, scale3(wf.z, 0.36)), 0.12, 0.11, 5, wf.z);
    // Radiocarpiano dorsal
    appendCord(wPos, wIdx, radDorsEdge, add3(lunPos, scale3(wf.z, -0.42)), 0.13, 0.12, 5, wf.z);
    appendCord(wPos, wIdx, radDorsEdge, add3(triqPos, scale3(wf.z, -0.38)), 0.12, 0.11, 5, wf.z);
    // Colaterales radial y cubital
    appendCord(wPos, wIdx, radStyl, add3(scaphPos, scale3(wf.x, sideSign * 0.46)), 0.14, 0.12, 5, wf.z);
    appendCord(wPos, wIdx, ulnStyl, add3(triqPos, scale3(wf.x, -sideSign * 0.38)), 0.13, 0.11, 5, wf.z);
    appendCord(wPos, wIdx, ulnStyl, pisPos, 0.10, 0.10, 5, wf.z);
    // DRUJ palmar y dorsal
    appendCord(wPos, wIdx, sigNotchPalm, ulnPalm, 0.11, 0.11, 5, wf.z);
    appendCord(wPos, wIdx, sigNotchDors, ulnDors, 0.11, 0.11, 5, wf.z);
    // Ligamentos intercarpianos palmares/dorsales (escafolunar, lunopiramidal, escafotrapecio, capitohamato)
    appendCord(wPos, wIdx, scaphPos, lunPos, 0.085, 0.085, 4, wf.z);
    appendCord(wPos, wIdx, lunPos, triqPos, 0.085, 0.085, 4, wf.z);
    appendCord(wPos, wIdx, scaphPos, trapPos, 0.080, 0.080, 4, wf.z);
    appendCord(wPos, wIdx, capPos, hamPos, 0.090, 0.090, 4, wf.z);

    items.push({
      id: "netter_wrist_ligaments",
      pickId: "netter_wrist_ligaments",
      label: "Ligamentos del carpo, intercarpianos y DRUJ (Netter Lám. 442–443)",
      mesh: finalizeMesh(wPos, wIdx),
      color3D: pal.ligament,
      materialId: 5,
      opacity: 1.0,
      noOutline: false,
      visible: true,
      shininess: 30,
      priority: 4.32,
    });

    // =========================================================================
    // D. UNIDAD MANO Y DEDOS: LIGAMENTOS DIGITALES (Lám. 446)
    // =========================================================================
    const hPos = [];
    const hIdx = [];
    const refRad = scale3(wf.x, sideSign);

    // Ligamentos metacarpianos transversos profundos (D2↔D3, D3↔D4, D4↔D5)
    const dKeys = ["index", "middle", "ring", "pinky"];
    for (let i = 0; i < dKeys.length - 1; i++) {
      const fA = fingers[dKeys[i]];
      const fB = fingers[dKeys[i + 1]];
      if (!fA || !fB || fA.joints.length < 2 || fB.joints.length < 2) continue;
      const frA = makeSegmentFrame(fA.joints[0], fA.joints[1], wf.z, refRad);
      const frB = makeSegmentFrame(fB.joints[0], fB.joints[1], wf.z, refRad);
      const pA = add3(fA.joints[1], scale3(frA.z, 0.34 * scaleTag));
      const pB = add3(fB.joints[1], scale3(frB.z, 0.34 * scaleTag));
      appendRibbonBox(hPos, hIdx, pA, pB, wf.y, 0.24 * scaleTag, 0.065);
    }

    // Ligamentos carpometacarpianos CMC 1–5 (palmares y dorsales compactos, Lám. 442–443)
    const cmcPairs = [
      { fk: "thumb", carp: trapPos },
      { fk: "index", carp: getActiveCarpalPos(handResult, fcoSkel, "trapezoid", sideSign) },
      { fk: "middle", carp: capPos },
      { fk: "ring", carp: hamPos },
      { fk: "pinky", carp: hamPos },
    ];
    for (const pair of cmcPairs) {
      const f = fingers[pair.fk];
      if (!f || f.joints.length < 2) continue;
      appendCord(hPos, hIdx, add3(pair.carp, scale3(wf.z, 0.24 * scaleTag)), add3(f.joints[0], scale3(wf.z, 0.22 * scaleTag)), 0.085, 0.080, 4, wf.z);
      appendCord(hPos, hIdx, add3(pair.carp, scale3(wf.z, -0.22 * scaleTag)), add3(f.joints[0], scale3(wf.z, -0.20 * scaleTag)), 0.075, 0.072, 4, wf.z);
    }

    // Placas palmares redondeadas (fibrocartílago volar liso, sin esquinas salientes) y colaterales en MCP/PIP/DIP
    for (const fk of ["thumb", "index", "middle", "ring", "pinky"]) {
      const f = fingers[fk];
      if (!f) continue;
      const lastArtic = fk === "thumb" ? 2 : 3;
      for (let j = 1; j <= lastArtic; j++) {
        if (j >= f.joints.length - 1) continue;
        const pPrev = f.joints[j - 1];
        const pJoint = f.joints[j];
        const pNext = f.joints[j + 1];
        const frP = makeSegmentFrame(pPrev, pJoint, wf.z, refRad);
        const frD = makeSegmentFrame(pJoint, pNext, wf.z, refRad);
        const rJ = (f.radii[Math.min(j, f.radii.length - 1)] || 0.30) * 0.90;

        // Placa palmar (elipsoide liso redondeado pegado a la cápsula volar)
        const vpCenter = add3(pJoint, scale3(norm3(add3(frP.z, frD.z)), rJ + 0.035));
        const vpAxisY = norm3(add3(frP.y, frD.y));
        const vpAxisZ = norm3(add3(frP.z, frD.z));
        const vpAxisX = norm3(cross3(vpAxisY, vpAxisZ));
        appendEllipsoid(hPos, hIdx, vpCenter, vpAxisX, vpAxisY, vpAxisZ, rJ * 0.68, rJ * 0.72, 0.065, 2, 4);

        // Colaterales radial y cubital (MCP y PIP en D2–D5; MCP e IP en pulgar)
        if (j <= 2) {
          for (const latSign of [-1, 1]) {
            const cA = add3(pJoint, add3(scale3(frP.y, -0.26), scale3(frP.x, latSign * (rJ + 0.04))));
            const cB = add3(pJoint, add3(scale3(frD.y, 0.22), add3(scale3(frD.x, latSign * (rJ + 0.03)), scale3(frD.z, rJ * 0.32))));
            appendCord(hPos, hIdx, cA, cB, 0.064, 0.058, 4, frP.z);
          }
        }
      }
    }

    if (hIdx.length > 0) {
      items.push({
        id: "netter_hand_ligaments",
        pickId: "netter_hand_ligaments",
        label: "Ligamentos de mano y dedos: CMC, transverso profundo, placas palmares y colaterales (Netter Lám. 446)",
        mesh: finalizeMesh(hPos, hIdx),
        color3D: pal.handLigament,
        materialId: 5,
        opacity: 1.0,
        noOutline: false,
        visible: true,
        shininess: 28,
        priority: 4.3,
      });
    }
  }

  // =========================================================================
  // E. TENDONES FLEXORES, POLEAS ANULARES Y EXTENSORES + CAPUCHÓN (Lám. 448, 452, 457)
  // =========================================================================
  if (showTendons) {
    const fPos = [];
    const fIdx = [];
    const pPos = [];
    const pIdx = [];
    const ePos = [];
    const eIdx = [];
    const refRad = scale3(wf.x, sideSign);

    const fingerPalmSlots = { thumb: 0.65, index: 0.35, middle: 0.05, ring: -0.28, pinky: -0.58 };
    const fingerDorsSlots = { thumb: 0.72, index: 0.38, middle: 0.04, ring: -0.30, pinky: -0.62 };

    for (const fk of ["thumb", "index", "middle", "ring", "pinky"]) {
      const f = fingers[fk];
      if (!f || f.joints.length < 4) continue;
      const isThumb = fk === "thumb";
      const nSegs = f.joints.length - 1;

      // Precalcular marcos locales de todos los segmentos para obtener bisectrices suaves en cada articulación flexionada
      const segFrames = [];
      for (let k = 0; k < nSegs; k++) {
        segFrames.push(makeSegmentFrame(f.joints[k], f.joints[k + 1], wf.z, refRad));
      }
      const jointBisectorZ = (jIdx) => {
        if (jIdx <= 0) return segFrames[0].z;
        if (jIdx >= nSegs) return segFrames[nSegs - 1].z;
        const zSum = add3(segFrames[jIdx - 1].z, segFrames[jIdx].z);
        const zLen = Math.hypot(zSum[0], zSum[1], zSum[2]);
        return zLen > 1e-3 ? scale3(zSum, 1 / zLen) : segFrames[jIdx].z;
      };

      // --- 1. TENDÓN FLEXOR (antebrazo distal -> interior túnel carpiano -> falange distal, M-PRO-29 continuo) ---
      const slotX = fingerPalmSlots[fk] * sideSign;
      const baseFlexR = (isThumb ? 0.105 : 0.092) * tendonRelief;
      const flexPts = [];
      const flexRads = [];
      if (showArm) {
        // M-PRO-43: unión músculo-tendinosa real — converge y afina dentro del núcleo de FDS/FDP/FPL (cero puntas cortadas)
        const flexTargetX = isThumb ? sideSign * 0.66 : slotX * 0.62 - sideSign * 0.14;
        const flexTargetZ = isThumb ? 0.34 : 0.44;
        flexPts.push(frameToWorld(fd, flexTargetX, -15.6, flexTargetZ));
        flexRads.push(0.015);
        flexPts.push(frameToWorld(fd, slotX * 0.96, -11.4, 0.50));
        flexRads.push(baseFlexR * 0.72);
        flexPts.push(frameToWorld(fd, slotX * 1.14, -6.2, 0.54));
        flexRads.push(baseFlexR * 1.04);
        flexPts.push(frameToWorld(fd, slotX * 1.06, -1.8, 0.52));
        flexRads.push(baseFlexR * 1.02);
      }
      // Interior del túnel carpiano (SIEMPRE debajo del retináculo flexor: z ≈ 0.52..0.54 cm < z_ret ≈ 0.86..1.16 cm)
      flexPts.push(frameToWorld(wf, slotX, 0.30, 0.52));
      flexRads.push(baseFlexR);
      flexPts.push(frameToWorld(wf, slotX, 1.35, 0.54));
      flexRads.push(baseFlexR);

      // Recorrido palmar abrazando cada articulación con bisectriz (cero salientes en flexión)
      const offBase = fcoSkel ? 0.23 : 0.34;
      for (let k = 0; k < nSegs; k++) {
        const a = f.joints[k];
        const b = f.joints[k + 1];
        const fr = segFrames[k];
        const r = f.radii[Math.min(k, f.radii.length - 1)] || 0.30;
        const zNextBis = jointBisectorZ(k + 1);
        const pOff = k === 0 ? offBase : r + 0.068;
        if (k === 0) {
          flexPts.push(add3(lerp3(a, b, 0.38), scale3(fr.z, pOff)));
          flexRads.push(baseFlexR);
          flexPts.push(add3(b, scale3(zNextBis, r + 0.072)));
          flexRads.push(baseFlexR * 0.96);
        } else if (k === nSegs - 1) {
          // Inserción FDP/FPL en la base palmar de la falange distal (nunca atraviesa la yema)
          flexPts.push(add3(lerp3(a, b, 0.28), scale3(fr.z, r + 0.048)));
          flexRads.push(baseFlexR * 0.72);
        } else {
          flexPts.push(add3(lerp3(a, b, 0.48), scale3(fr.z, r + 0.068)));
          flexRads.push(baseFlexR * (k === 1 ? 0.92 : 0.84));
          flexPts.push(add3(b, scale3(zNextBis, r + 0.056)));
          flexRads.push(baseFlexR * (k === 1 ? 0.86 : 0.78));
        }

        // --- 2. POLEAS ANULARES FIBROSAS CEÑIDAS (A1/A2/A3/A4 en D2–D5 y A1 en pulgar, Lám. 448 · M-PRO-29) ---
        if (!isThumb && k === 0) {
          appendAnnularPulley(pPos, pIdx, add3(b, scale3(fr.y, -0.16 * scaleTag)), fr.y, fr.z, r + 0.022, r + 0.076, 0.16 * scaleTag, 10);
        } else if (!isThumb && (k === 1 || k === 2)) {
          const frac = k === 1 ? 0.45 : 0.48;
          const hLen = k === 1 ? 0.35 * scaleTag : 0.21 * scaleTag;
          appendAnnularPulley(pPos, pIdx, lerp3(a, b, frac), fr.y, fr.z, r + 0.020, r + 0.078, hLen, 10);
          if (k === 1) {
            // Polea A3 suave sobre la articulación IFP alineada con la bisectriz
            appendAnnularPulley(pPos, pIdx, b, fr.y, zNextBis, r + 0.014, r + 0.064, 0.12 * scaleTag, 10);
          }
        } else if (isThumb && k === 1) {
          appendAnnularPulley(pPos, pIdx, lerp3(a, b, 0.36), fr.y, fr.z, r + 0.022, r + 0.078, 0.24 * scaleTag, 10);
        }
      }
      appendPolylineCord(fPos, fIdx, flexPts, flexRads, 7, wf.z);

      // --- 3. TENDÓN EXTENSOR (antebrazo dorsal -> bajo retináculo extensor -> capuchón -> distal, M-PRO-29 continuo) ---
      const eSlotX = fingerDorsSlots[fk] * sideSign;
      const baseExtR = (isThumb ? 0.084 : 0.074) * tendonRelief;
      const extPts = [];
      const extRads = [];
      if (showArm) {
        // M-PRO-43: unión músculo-tendinosa dorsal — converge y afina dentro del núcleo de EDC/EDM/EPL (cero puntas cortadas)
        const extTargetX = isThumb ? -sideSign * 0.12 : eSlotX * 0.58;
        const extTargetZ = isThumb ? -0.46 : -0.66;
        extPts.push(frameToWorld(fd, extTargetX, -15.0, extTargetZ));
        extRads.push(0.015);
        extPts.push(frameToWorld(fd, eSlotX * 0.94, -10.8, -0.60));
        extRads.push(baseExtR * 0.72);
        extPts.push(frameToWorld(fd, eSlotX * 1.14, -5.6, -0.52));
        extRads.push(baseExtR * 1.02);
        extPts.push(frameToWorld(fd, eSlotX * 1.08, -0.45, -0.48));
        extRads.push(baseExtR);
      }
      for (let k = 0; k < nSegs; k++) {
        const a = f.joints[k];
        const b = f.joints[k + 1];
        const fr = segFrames[k];
        const zNextBis = jointBisectorZ(k + 1);
        const r = f.radii[Math.min(k, f.radii.length - 1)] || 0.30;
        const dOff = isThumb && k === 0 ? 0.06 : k === 0 ? (fcoSkel ? 0.14 : 0.26) : r + 0.024;
        if (k === 0) {
          extPts.push(add3(a, scale3(fr.z, -dOff)));
          extRads.push(baseExtR);
          extPts.push(add3(b, scale3(zNextBis, -(r + 0.024))));
          extRads.push(baseExtR * 0.94);
          // Capuchón / expansión dorsal del extensor + bandas sagitales ceñidas (Lám. 452 · M-PRO-29)
          if (!isThumb) {
            const hoodC = add3(b, scale3(zNextBis, -(r + 0.022)));
            const hoodW = (r + 0.045) * Math.max(0.82, Math.min(1.18, tendonRelief));
            appendRibbonBox(ePos, eIdx, add3(hoodC, scale3(fr.y, -0.22)), add3(hoodC, scale3(fr.y, 0.22)), fr.x, hoodW, 0.024);
            appendCord(ePos, eIdx, add3(hoodC, scale3(fr.x, hoodW * 0.92)), add3(b, scale3(fr.z, r * 0.36)), 0.036, 0.032, 5, fr.z);
            appendCord(ePos, eIdx, add3(hoodC, scale3(fr.x, -hoodW * 0.92)), add3(b, scale3(fr.z, r * 0.36)), 0.036, 0.032, 5, fr.z);
          }
        } else if (k === nSegs - 1) {
          extPts.push(add3(lerp3(a, b, 0.26), scale3(fr.z, -(r + 0.018))));
          extRads.push(baseExtR * 0.66);
        } else {
          extPts.push(add3(lerp3(a, b, 0.48), scale3(fr.z, -(r + 0.026))));
          extRads.push(baseExtR * (k === 1 ? 0.88 : 0.78));
          extPts.push(add3(b, scale3(zNextBis, -(r + 0.022))));
          extRads.push(baseExtR * (k === 1 ? 0.82 : 0.72));
        }
      }
      appendPolylineCord(ePos, eIdx, extPts, extRads, 6, wf.z);
    }

    // Tendón APL (abductor largo del pulgar): estiloides radial → base 1.er metacarpiano (Lám. 457)
    if (fingers.thumb && fingers.thumb.joints.length >= 2) {
      const aplPts = [];
      const aplRads = [];
      if (showArm) {
        aplPts.push(frameToWorld(fd, sideSign * 0.35, -12.0, -0.38));
        aplRads.push(0.015);
        aplPts.push(frameToWorld(fd, sideSign * 0.92, -7.8, -0.22));
        aplRads.push(0.068);
        aplPts.push(frameToWorld(fd, sideSign * 1.24, -3.6, 0.10));
        aplRads.push(0.085);
      }
      aplPts.push(frameToWorld(fd, sideSign * 1.34, 0.25, 0.14));
      aplRads.push(0.085);
      aplPts.push(add3(fingers.thumb.joints[0], scale3(wf.x, sideSign * 0.10)));
      aplRads.push(0.075);
      appendPolylineCord(ePos, eIdx, aplPts, aplRads, 6, wf.z);
    }

    if (fIdx.length > 0) {
      items.push({
        id: "netter_flexor_tendons",
        pickId: "netter_flexor_tendons",
        label: "Tendones flexores (FDS/FDP y FPL · túnel carpiano) (Netter Lám. 442, 448)",
        mesh: finalizeMesh(fPos, fIdx),
        color3D: pal.flexorTendon,
        materialId: 5,
        opacity: 1.0,
        noOutline: false,
        visible: true,
        shininess: 32,
        priority: 4.38,
      });
    }
    if (pIdx.length > 0) {
      items.push({
        id: "netter_flexor_pulleys",
        pickId: "netter_flexor_pulleys",
        label: "Poleas anulares fibrosas (A1/A2/A3/A4 y A1 pulgar) (Netter Lám. 448)",
        mesh: finalizeMesh(pPos, pIdx),
        color3D: pal.pulley,
        materialId: 5,
        opacity: 1.0,
        noOutline: false,
        visible: true,
        shininess: 34,
        priority: 4.42,
      });
    }
    if (eIdx.length > 0) {
      items.push({
        id: "netter_extensor_tendons",
        pickId: "netter_extensor_tendons",
        label: "Tendones extensores (ED/EPL/EPB/APL), capuchón y bandas sagitales (Netter Lám. 452, 457)",
        mesh: finalizeMesh(ePos, eIdx),
        color3D: pal.extensorTendon,
        materialId: 5,
        opacity: 1.0,
        noOutline: false,
        visible: true,
        shininess: 28,
        priority: 4.34,
      });
    }
  }

  return items;
}

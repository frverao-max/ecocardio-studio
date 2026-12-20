/**
 * Generador 3D del Interruptor "Debug Físico" (`fisica/debug-visual/physics-debug-3d.mjs`).
 *
 * Dibuja directamente sobre `Viewport3D` a partir de un `ContactPacket`:
 *   1. Vectores unitarios en el pivote cutáneo:
 *      - Normal de superficie N_s (verde lima)
 *      - markDir / Notch (ámbar)
 *      - beamDir / Haz (cian)
 *      - planeNormal / Elevación (magenta)
 *   2. Perfil físico de 9 puntos a lo largo de la huella del lente:
 *      - Verde = contacto directo
 *      - Cian  = puenteado por gel (<= 3.5 mm)
 *      - Rojo  = dropout aéreo (R = 0.999)
 *      - Ámbar = sombra ósea cortical
 *   3. Arcos angulares reales desde 0° neutro (usando `neutralPose` y `afterRotatePose`,
 *      corrigiendo el bug histórico donde la cuña rotaba con la sonda).
 */

import { computeBounds, computeVertexNormals } from "../../lib/decode-atlas.mjs?v=20261220m";
import {
  DEG2RAD,
  add3,
  scale3,
  cross3,
  norm3,
  rotateAroundAxis,
} from "../../superficies-base/surface-contract.mjs?v=20261220m";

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

function appendSphere(pos, idx, c, r, lat = 6, lon = 8) {
  const base = pos.length / 3;
  for (let i = 0; i <= lat; i++) {
    const th = (i / lat) * Math.PI;
    const st = Math.sin(th);
    const ct = Math.cos(th);
    for (let j = 0; j <= lon; j++) {
      const ph = (j / lon) * Math.PI * 2;
      pos.push(
        c[0] + r * st * Math.cos(ph),
        c[1] + r * ct,
        c[2] + r * st * Math.sin(ph)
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

function buildArrowMesh(origin, dir, lengthCm, shaftR = 0.065) {
  const d = norm3(dir);
  const up = Math.abs(d[1]) < 0.88 ? [0, 1, 0] : [1, 0, 0];
  const u = norm3(cross3(d, up));
  const v = norm3(cross3(u, d));

  const shaftLen = Math.max(0.2, lengthCm - 0.52);
  const segs = 10;
  const pos = [];
  const idx = [];

  const pushRing = (dist, r) => {
    const c = add3(origin, scale3(d, dist));
    const base = pos.length / 3;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pos.push(
        c[0] + (u[0] * ca + v[0] * sa) * r,
        c[1] + (u[1] * ca + v[1] * sa) * r,
        c[2] + (u[2] * ca + v[2] * sa) * r
      );
    }
    return base;
  };

  const r0 = pushRing(0, shaftR);
  const r1 = pushRing(shaftLen, shaftR);
  const r2 = pushRing(shaftLen, shaftR * 2.4);
  const tipIdx = pos.length / 3;
  pos.push(...add3(origin, scale3(d, lengthCm)));

  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    idx.push(r0 + s, r0 + sn, r1 + sn, r0 + s, r1 + sn, r1 + s);
    idx.push(r2 + s, r2 + sn, tipIdx);
  }

  return finalizeMesh(pos, idx);
}

/** Construye una cuña angular real desde el vector `startVec` rotando `angleDeg` alrededor de `axis`. */
function buildTrueAngleArcMesh(center, startVec, axis, angleDeg, radiusCm = 2.6) {
  if (Math.abs(angleDeg) < 1.2) return null;
  const u = norm3(startVec);
  const k = norm3(axis);
  const steps = Math.max(6, Math.min(28, Math.ceil(Math.abs(angleDeg) / 5)));
  const pos = [...center];
  const idx = [];

  for (let i = 0; i <= steps; i++) {
    const rad = ((angleDeg * i) / steps) * DEG2RAD;
    const dir = rotateAroundAxis(u, k, rad);
    pos.push(...add3(center, scale3(dir, radiusCm)));
  }
  for (let i = 1; i <= steps; i++) {
    idx.push(0, i, i + 1, 0, i + 1, i);
  }
  return finalizeMesh(pos, idx);
}

/**
 * Convierte un `ContactPacket` del transductor en elementos 3D de Debug Físico.
 */
export function buildPhysicsDebug3DItems(contactPacket) {
  if (!contactPacket) return [];
  const items = [];
  const p = contactPacket.pose;
  const nSurf = contactPacket.surfaceSample.normal;
  const mv = contactPacket.maneuvers;

  // 1. Vectores del marco en el pivote cutáneo
  const vectors = [
    { id: "dbg_normal", dir: nSurf, len: 3.4, color: [0.32, 0.94, 0.42], label: "Normal Superficie N_s" },
    { id: "dbg_mark", dir: p.markDir, len: 3.0, color: [0.96, 0.72, 0.18], label: "Eje Notch (+markDir)" },
    { id: "dbg_beam", dir: p.beamDir, len: 3.2, color: [0.22, 0.92, 0.98], label: "Eje Haz (+beamDir)" },
    { id: "dbg_elev", dir: p.planeNormal, len: 2.6, color: [0.92, 0.36, 0.88], label: "Normal Plano (+planeNormal)" },
  ];
  for (const v of vectors) {
    items.push({
      id: v.id,
      pickId: null,
      label: v.label,
      mesh: buildArrowMesh(p.origin, v.dir, v.len, 0.058),
      color3D: v.color,
      emissive: 0.55,
      opacity: 0.96,
      noOutline: true,
      alwaysOnTop: false,
      visible: true,
      priority: 6.0,
    });
  }

  // 2. Perfil de 9 puntos de contacto físico de la huella (coloreados por estado)
  const buckets = {
    contact: { pos: [], idx: [], color: [0.22, 0.92, 0.52] },
    gel: { pos: [], idx: [], color: [0.24, 0.86, 0.98] },
    air_dropout: { pos: [], idx: [], color: [0.96, 0.24, 0.24] },
    bone_shadow: { pos: [], idx: [], color: [0.96, 0.62, 0.16] },
  };
  for (const fp of contactPacket.coupling.footprint) {
    const b = buckets[fp.status] || buckets.contact;
    appendSphere(b.pos, b.idx, fp.worldPt, 0.16, 6, 8);
  }
  for (const [status, b] of Object.entries(buckets)) {
    if (b.idx.length === 0) continue;
    items.push({
      id: `dbg_fp_${status}`,
      pickId: null,
      mesh: finalizeMesh(b.pos, b.idx),
      color3D: b.color,
      emissive: 0.65,
      opacity: 0.98,
      noOutline: true,
      visible: true,
      priority: 6.2,
    });
  }

  // 3. Arcos angulares reales desde 0° neutro (NO giran con la sonda!)
  const np = contactPacket.neutralPose;
  const rp = contactPacket.afterRotatePose;

  // Arco Rotate desde neutralPose.markDir alrededor de neutralPose.beamDir
  const rotArc = buildTrueAngleArcMesh(
    add3(p.origin, scale3(nSurf, 0.12)),
    np.markDir,
    np.beamDir,
    mv.rotateDeg,
    2.8
  );
  if (rotArc) {
    items.push({
      id: "dbg_arc_rotate",
      pickId: null,
      mesh: rotArc,
      color3D: [0.96, 0.72, 0.18],
      emissive: 0.45,
      opacity: 0.34,
      noOutline: true,
      visible: true,
      priority: 5.5,
    });
  }

  // Arco Tilt desde -afterRotatePose.beamDir (mango vertical) alrededor de afterRotatePose.markDir
  const tiltArc = buildTrueAngleArcMesh(
    p.origin,
    scale3(rp.beamDir, -1),
    rp.markDir,
    mv.tiltDeg,
    3.6
  );
  if (tiltArc) {
    items.push({
      id: "dbg_arc_tilt",
      pickId: null,
      mesh: tiltArc,
      color3D: [0.92, 0.36, 0.88],
      emissive: 0.45,
      opacity: 0.34,
      noOutline: true,
      visible: true,
      priority: 5.5,
    });
  }

  // Arco Rock desde -afterRotatePose.beamDir alrededor de planeNormal
  const rockArc = buildTrueAngleArcMesh(
    p.origin,
    scale3(rp.beamDir, -1),
    p.planeNormal,
    mv.rockDeg,
    3.2
  );
  if (rockArc) {
    items.push({
      id: "dbg_arc_rock",
      pickId: null,
      mesh: rockArc,
      color3D: [0.22, 0.92, 0.98],
      emissive: 0.45,
      opacity: 0.34,
      noOutline: true,
      visible: true,
      priority: 5.5,
    });
  }

  return items;
}

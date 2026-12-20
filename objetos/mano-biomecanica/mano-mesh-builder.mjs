/**
 * Constructor 3D Anatómico y Esquelético de la Mano Biomecánica
 * (`objetos/mano-biomecanica/mano-mesh-builder.mjs`).
 *
 * Genera drawItems compatibles con `Viewport3D` (WebGL2) en 3 modos educativos:
 *   - "skeleton" : Huesos anatómicos separados (Húmero, Cúbito azulado, Radio marfil-cian
 *                  para observar el cruce en pronosupinación, 5 Metacarpianos, 14 Falanges)
 *                  + esferas articulares coloreadas según semáforo ergonómico WRMSD.
 *   - "organic"  : Mano anatómica esculpida (palma, eminencias tenar/hipotenar, 5 dedos
 *                  articulados de 3 falanges, muñeca y antebrazo) + anillo de anclaje cutáneo.
 *   - "hybrid"   : Piel orgánica translúcida envolviendo el esqueleto articular vivo.
 */

import { computeBounds, computeVertexNormals } from "../../lib/decode-atlas.mjs?v=20261220m";
import {
  add3,
  sub3,
  scale3,
  dot3,
  cross3,
  norm3,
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

/** Cilindro anatómico con epífisis sutiles entre punto A y punto B. */
function appendBoneSegment(pos, idx, a, b, rA, rB, segs = 10) {
  const dir = sub3(b, a);
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  if (len < 1e-4) return;
  const t = scale3(dir, 1 / len);
  const up = Math.abs(t[1]) < 0.88 ? [0, 1, 0] : [1, 0, 0];
  const u = norm3(cross3(t, up));
  const v = norm3(cross3(u, t));

  const rings = [
    { frac: 0.0, r: rA * 1.05 },
    { frac: 0.16, r: rA * 0.86 },
    { frac: 0.50, r: (rA + rB) * 0.41 },
    { frac: 0.84, r: rB * 0.86 },
    { frac: 1.0, r: rB * 1.05 },
  ];

  const base = pos.length / 3;
  for (const ring of rings) {
    const c = add3(a, scale3(dir, ring.frac));
    for (let s = 0; s < segs; s++) {
      const ang = (s / segs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      pos.push(
        c[0] + (u[0] * ca + v[0] * sa) * ring.r,
        c[1] + (u[1] * ca + v[1] * sa) * ring.r,
        c[2] + (u[2] * ca + v[2] * sa) * ring.r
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
  // Tapas epifisarias cerradas (evita cilindros huecos en radio/cúbito/falanges)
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

function zoneToColor(zone) {
  if (zone === "risk") return [0.94, 0.28, 0.24];
  if (zone === "caution") return [0.95, 0.72, 0.20];
  return [0.18, 0.86, 0.72];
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
 * @param {{ visualMode?: "skeleton"|"organic"|"hybrid", showArm?: boolean }} opts
 */
export function buildHandBiomechanicsDrawItems(handResult, opts = {}) {
  const visualMode = opts.visualMode || "hybrid";
  const showArm = opts.showArm !== false;
  const items = [];
  const erg = handResult.ergonomics.perJoint;

  const includeSkeleton = visualMode === "skeleton" || visualMode === "hybrid";
  const includeOrganic = visualMode === "organic" || visualMode === "hybrid";

  // 1. ESQUELETO ARTICULAR (Húmero, Cúbito, Radio diferenciado, Carpo, Metacarpianos, Falanges)
  if (includeSkeleton) {
    const bonePos = [];
    const boneIdx = [];
    const radiusPos = [];
    const radiusIdx = [];
    const ulnaPos = [];
    const ulnaIdx = [];

    if (showArm) {
      const hum = handResult.armBones.humerus;
      appendBoneSegment(bonePos, boneIdx, hum.a, hum.b, hum.radius * 0.65, hum.radius * 0.62, 12);

      // Cúbito (fijo) y Radio (móvil en prono-supinación) en colores distintos para estudio inmediato!
      const uln = handResult.armBones.ulna;
      appendBoneSegment(ulnaPos, ulnaIdx, uln.a, uln.b, uln.radius * 0.85, uln.radius * 0.65, 10);

      const rad = handResult.armBones.radius;
      appendBoneSegment(radiusPos, radiusIdx, rad.a, rad.b, rad.radius * 0.72, rad.radius * 0.92, 10);
    }

    // Metacarpianos y 14 falanges
    for (const f of Object.values(handResult.fingers)) {
      for (const b of f.bones) {
        appendBoneSegment(bonePos, boneIdx, b.a, b.b, b.radius * 0.62, b.radius * 0.52, 9);
      }
    }

    if (boneIdx.length > 0) {
      items.push({
        id: "hand_bones_main",
        pickId: "hand_bones_main",
        label: "Esqueleto Mano (Metacarpianos y 14 Falanges)",
        mesh: finalizeMesh(bonePos, boneIdx),
        color3D: [0.92, 0.88, 0.78],
        opacity: 1.0,
        visible: true,
        shininess: 32,
        priority: 4.5,
      });
    }
    if (ulnaIdx.length > 0) {
      items.push({
        id: "hand_bone_ulna",
        pickId: "hand_bone_ulna",
        label: "Cúbito (Eje fijo en Prono-Supinación)",
        mesh: finalizeMesh(ulnaPos, ulnaIdx),
        color3D: [0.48, 0.66, 0.88],
        opacity: 1.0,
        visible: true,
        shininess: 36,
        priority: 4.5,
      });
    }
    if (radiusIdx.length > 0) {
      items.push({
        id: "hand_bone_radius",
        pickId: "hand_bone_radius",
        label: "Radio (Cruza sobre el Cúbito al Pronar)",
        mesh: finalizeMesh(radiusPos, radiusIdx),
        color3D: [0.24, 0.88, 0.82],
        opacity: 1.0,
        visible: true,
        shininess: 42,
        priority: 4.6,
      });
    }

    // Esferas articulares coloreadas según semáforo WRMSD
    const wristZone =
      erg.wristFlexExt.zone === "risk" || erg.wristRadUln.zone === "risk"
        ? "risk"
        : erg.wristFlexExt.zone === "caution" || erg.wristRadUln.zone === "caution"
          ? "caution"
          : "safe";
    const elbowZone =
      erg.elbowFlex.zone === "risk" || erg.forearmPronoSup.zone === "risk"
        ? "risk"
        : erg.elbowFlex.zone === "caution" || erg.forearmPronoSup.zone === "caution"
          ? "caution"
          : "safe";

    const wPos = [];
    const wIdx = [];
    appendSphere(wPos, wIdx, handResult.frames.wrist.origin, 0.92, 8, 12);
    items.push({
      id: "joint_wrist",
      pickId: "joint_wrist",
      label: `Muñeca (${erg.wristFlexExt.value}° Flex/Ext · ${erg.wristRadUln.value}° Rad/Cub)`,
      mesh: finalizeMesh(wPos, wIdx),
      color3D: zoneToColor(wristZone),
      emissive: 0.35,
      opacity: 0.96,
      visible: true,
      shininess: 48,
      priority: 5.0,
    });

    if (showArm) {
      const ePos = [];
      const eIdx = [];
      appendSphere(ePos, eIdx, handResult.frames.elbow.origin, 1.15, 8, 12);
      items.push({
        id: "joint_elbow",
        pickId: "joint_elbow",
        label: `Codo / Radiocubital (${erg.elbowFlex.value}° Flex · ${erg.forearmPronoSup.value}° Prono/Sup)`,
        mesh: finalizeMesh(ePos, eIdx),
        color3D: zoneToColor(elbowZone),
        emissive: 0.32,
        opacity: 0.96,
        visible: true,
        shininess: 48,
        priority: 5.0,
      });
    }

    // Nódulos de articulaciones digitales (CMC, MCP, PIP, DIP)
    const jPos = [];
    const jIdx = [];
    for (const f of Object.values(handResult.fingers)) {
      for (const j of f.joints) {
        if (j.name === "TIP") continue;
        const rad = j.name === "CMC" ? 0.42 : j.name === "MCP" ? 0.44 : 0.34;
        appendSphere(jPos, jIdx, j.pos, rad, 6, 8);
      }
    }
    items.push({
      id: "joints_fingers",
      pickId: "joints_fingers",
      label: "Articulaciones Digitales (CMC / MCP / PIP / DIP)",
      mesh: finalizeMesh(jPos, jIdx),
      color3D: [0.95, 0.68, 0.25],
      emissive: 0.28,
      opacity: 0.96,
      visible: true,
      shininess: 45,
      priority: 4.9,
    });
  }

  // 2. MALLA ORGÁNICA DE TEJIDOS BLANDOS (Palma + Tenar + Hipotenar + 5 Dedos + Antebrazo)
  if (includeOrganic) {
    const skinPos = [];
    const skinIdx = [];
    const wf = handResult.frames.wrist;
    const isTranslucent = visualMode === "hybrid";

    // Palma, eminencia tenar e hipotenar
    appendEllipsoid(skinPos, skinIdx, handResult.palmCenter, wf.x, wf.y, wf.z, 3.35, 3.65, 1.18, 8, 14);
    appendEllipsoid(skinPos, skinIdx, handResult.thenarCenter, wf.x, wf.y, wf.z, 1.55, 2.05, 1.12, 7, 10);
    appendEllipsoid(skinPos, skinIdx, handResult.hypothenarCenter, wf.x, wf.y, wf.z, 1.38, 2.25, 1.05, 7, 10);

    // Dedos orgánicos siguiendo exactamente las falanges reales
    for (const f of Object.values(handResult.fingers)) {
      for (let i = 0; i < f.bones.length; i++) {
        const b = f.bones[i];
        if (i === 0 && f.id !== "thumb") continue; // Metacarpianos 2–5 ya están dentro de la palma
        appendBoneSegment(skinPos, skinIdx, b.a, b.b, b.radius * 1.16, b.radius * 1.02, 10);
      }
      // Yema redondeada en la punta
      const tip = f.joints[f.joints.length - 1];
      appendSphere(skinPos, skinIdx, tip.pos, f.radii[3] * 1.02, 6, 8);
    }

    // Antebrazo blando envolviendo radio y cúbito
    if (showArm) {
      const midProx = scale3(add3(handResult.armBones.ulna.a, handResult.armBones.radius.a), 0.5);
      const midDist = scale3(add3(handResult.armBones.ulna.b, handResult.armBones.radius.b), 0.5);
      appendBoneSegment(skinPos, skinIdx, midProx, midDist, 3.25, 2.25, 14);
    }

    items.push({
      id: "hand_organic_skin",
      pickId: "hand_organic_skin",
      label: `Mano Anatómica (${handResult.handedness === "right" ? "Derecha" : "Izquierda"})`,
      mesh: finalizeMesh(skinPos, skinIdx),
      color3D: isTranslucent ? [0.88, 0.78, 0.70] : [0.89, 0.74, 0.63],
      opacity: isTranslucent ? 0.36 : 0.94,
      noOutline: isTranslucent,
      visible: true,
      shininess: 18,
      priority: isTranslucent ? 1.5 : 4.1,
    });
  }

  // 3. Anillos de anclaje cutáneo (Meñique / Anular apoyados en la superficie)
  for (let i = 0; i < handResult.skinAnchors.length; i++) {
    const a = handResult.skinAnchors[i];
    items.push({
      id: `hand_skin_anchor_${i}`,
      pickId: null,
      mesh: buildRingPad(a.point, a.normal, 0.68),
      color3D: [0.16, 0.92, 0.78],
      emissive: 0.52,
      opacity: 0.84,
      noOutline: true,
      visible: true,
      priority: 4.8,
    });
  }

  return items;
}

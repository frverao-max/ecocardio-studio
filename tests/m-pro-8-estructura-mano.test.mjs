/**
 * Pruebas estructurales anatómicas M-PRO-8 (`tests/m-pro-8-estructura-mano.test.mjs`).
 *
 * Verifica matemáticamente que los 4 defectos estructurales de M-PRO-7 quedaron corregidos:
 *   a) Cero metacarpianos flotantes: cada base CMC asienta sobre su hueso carpiano real (< 0.55 cm)
 *      y el 3er metacarpiano nace sobre el eje central del Grande (|x| < 0.05 cm).
 *   b) Epífisis distal radial sólida (sin horquilla Y hueca) y presupuestos de triángulos F2.
 *   c) Puño FCO y antebrazo concéntricos con radio/cúbito (|lx| < 0.45 cm, |lz| < 0.45 cm) y
 *      huesos contenidos dentro de la envolvente de piel del antebrazo distal.
 *   d) Tendones extensores dorsales pegados al esqueleto activo (< 0.65 cm), sin flotar.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  CARPAL_BONES_LOCAL,
  createNeutralHandJoints,
} from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { solveIsolatedArmHandFK } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
  computeFcoInternalSkeleton,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs";

const FCO_BIN_PATH = path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin");
const fcoParsed = parseFcoHandBinary(fs.readFileSync(FCO_BIN_PATH));

const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function worldToFrameLocal(pt, f) {
  const dx = pt[0] - f.origin[0];
  const dy = pt[1] - f.origin[1];
  const dz = pt[2] - f.origin[2];
  return [
    dx * f.x[0] + dy * f.x[1] + dz * f.x[2],
    dx * f.y[0] + dy * f.y[1] + dz * f.y[2],
    dx * f.z[0] + dy * f.z[1] + dz * f.z[2],
  ];
}

function pointToSegmentDist(p, a, b) {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const abz = b[2] - a[2];
  const len2 = abx * abx + aby * aby + abz * abz;
  if (len2 < 1e-10) return dist3(p, a);
  let t = ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby + (p[2] - a[2]) * abz) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(
    p[0] - (a[0] + abx * t),
    p[1] - (a[1] + aby * t),
    p[2] - (a[2] + abz * t)
  );
}

function countTriangles(items) {
  let total = 0;
  for (const it of items) {
    if (it.mesh?.indices) total += it.mesh.indices.length / 3;
  }
  return total;
}

test("M-PRO-8 a) Cero metacarpianos flotantes: cada base CMC asienta sobre su hueso carpiano (< 0.55 cm)", () => {
  const mapping = {
    thumb: "trapezium",
    index: "trapezoid",
    middle: "capitate",
    ring: "hamate",
    pinky: "hamate",
  };
  const carpalById = Object.fromEntries(CARPAL_BONES_LOCAL.map((c) => [c.id, c]));

  const cases = [
    createNeutralHandJoints({ handedness: "right" }),
    createNeutralHandJoints({ handedness: "right", wristFlexExt: 22, wristRadUln: 10, forearmPronoSup: -65 }),
    createNeutralHandJoints({ handedness: "left", wristFlexExt: -18, wristRadUln: -8, forearmPronoSup: 55 }),
  ];

  for (const joints of cases) {
    const res = solveIsolatedArmHandFK(joints);
    const wf = res.frames.wrist;
    const s = joints.handedness === "left" ? -1 : 1;

    for (const [fk, carpalId] of Object.entries(mapping)) {
      const cb = carpalById[carpalId];
      const carpalWorld = [
        wf.origin[0] + wf.x[0] * (cb.pos[0] * s) + wf.y[0] * cb.pos[1] + wf.z[0] * cb.pos[2],
        wf.origin[1] + wf.x[1] * (cb.pos[0] * s) + wf.y[1] * cb.pos[1] + wf.z[1] * cb.pos[2],
        wf.origin[2] + wf.x[2] * (cb.pos[0] * s) + wf.y[2] * cb.pos[1] + wf.z[2] * cb.pos[2],
      ];
      const cmcPos = res.fingers[fk].joints[0].pos;
      const d = dist3(cmcPos, carpalWorld);
      assert.ok(
        d < 0.55,
        `Base CMC de ${fk} (${joints.handedness}) separada ${d.toFixed(3)} cm de ${carpalId} (máx 0.55 cm)`
      );
    }

    const middleLocal = worldToFrameLocal(res.fingers.middle.joints[0].pos, wf);
    assert.ok(
      Math.abs(middleLocal[0]) < 0.05,
      `3er metacarpiano fuera del eje central del Grande: x=${middleLocal[0].toFixed(3)} cm`
    );
  }
});

test("M-PRO-8 b) Epífisis distal radial sólida (sin hueco entre fosas) y presupuestos F2", () => {
  const res = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness: "right" }));
  const rc = res.radiocarpalLandmarks;
  const midArticular = [
    (rc.lunateFossa[0] + rc.scaphoidFossa[0]) * 0.5,
    (rc.lunateFossa[1] + rc.scaphoidFossa[1]) * 0.5,
    (rc.lunateFossa[2] + rc.scaphoidFossa[2]) * 0.5,
  ];

  const skelItems = buildHandBiomechanicsDrawItems(res, { visualMode: "skeleton", showUpperArm: false });
  const radItem = skelItems.find((x) => x.id === "hand_bone_radius");
  assert.ok(radItem, "Falta malla hand_bone_radius");

  const pos = radItem.mesh.positions;
  let minMidDist = Infinity;
  for (let i = 0; i < pos.length; i += 3) {
    const d = dist3([pos[i], pos[i + 1], pos[i + 2]], midArticular);
    if (d < minMidDist) minMidDist = d;
  }
  assert.ok(
    minMidDist < 0.45,
    `Hueco detectado en epífisis distal radial: vértice más cercano al centro articular a ${minMidDist.toFixed(3)} cm (máx 0.45 cm)`
  );

  // Presupuestos F2 (skeleton ≤ 5200, organic ≤ 4200, hybrid ≤ 8500)
  const skelTris = countTriangles(buildHandBiomechanicsDrawItems(res, { visualMode: "skeleton" }));
  const orgTris = countTriangles(buildHandBiomechanicsDrawItems(res, { visualMode: "organic" }));
  const hybTris = countTriangles(buildHandBiomechanicsDrawItems(res, { visualMode: "hybrid" }));
  assert.ok(skelTris <= 5200, `skeleton tris=${skelTris} excede 5200`);
  assert.ok(orgTris <= 4200, `organic tris=${orgTris} excede 4200`);
  assert.ok(hybTris <= 8500, `hybrid tris=${hybTris} excede 8500`);
});

test("M-PRO-8 c) Puño FCO y antebrazo concéntricos con Radio/Cúbito (sin radio saliendo por el dorso)", () => {
  const skinInst = createFcoHandSkinInstance(fcoParsed);

  for (const prono of [0, -75]) {
    const res = solveIsolatedArmHandFK(
      createNeutralHandJoints({ handedness: "right", forearmPronoSup: prono })
    );
    const fd = res.frames.forearmDistal;
    const fcoMesh = skinInst.updatePose(res, { handedness: "right" });
    const cuffLocal = worldToFrameLocal(fcoMesh.cuffCenter, fd);

    assert.ok(
      Math.abs(cuffLocal[0]) < 0.45 && Math.abs(cuffLocal[2]) < 0.45,
      `Puño FCO descentrado en prono=${prono}°: lx=${cuffLocal[0].toFixed(3)}, lz=${cuffLocal[2].toFixed(3)} cm (máx 0.45 cm)`
    );

    const items = buildHandBiomechanicsDrawItems(res, {
      fcoHandSkin: skinInst,
      showUpperArm: false,
      layers: { bones: true, joints: true, softTissues: true, skin: true, skinTranslucent: true },
    });
    const forearm = items.find((x) => x.id === "hand_organic_forearm");
    const rad = items.find((x) => x.id === "hand_bone_radius");
    const uln = items.find((x) => x.id === "hand_bone_ulna");
    assert.ok(forearm && rad && uln, "Faltan mallas de antebrazo, radio o cúbito");

    // Agrupar vértices de los 5 anillos de la piel del antebrazo (omitir tapas de 1 vértice)
    const fPos = forearm.mesh.positions;
    const rings = [];
    for (let j = 0; j < fPos.length; j += 3) {
      const fl = worldToFrameLocal([fPos[j], fPos[j + 1], fPos[j + 2]], fd);
      let ring = rings.find((r) => Math.abs(r.yAvg - fl[1]) < 1.2);
      if (!ring) {
        ring = { yAvg: fl[1], pts: [] };
        rings.push(ring);
      }
      ring.pts.push(fl);
      ring.yAvg = ring.pts.reduce((s, q) => s + q[1], 0) / ring.pts.length;
    }
    const validRings = rings
      .filter((r) => r.pts.length >= 10)
      .map((r) => {
        const xs = r.pts.map((q) => q[0]);
        const zs = r.pts.map((q) => q[2]);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minZ = Math.min(...zs);
        const maxZ = Math.max(...zs);
        return {
          y: r.yAvg,
          cx: (minX + maxX) * 0.5,
          cz: (minZ + maxZ) * 0.5,
          rx: (maxX - minX) * 0.5,
          rz: (maxZ - minZ) * 0.5,
        };
      })
      .sort((a, b) => a.y - b.y);

    const envelopeAtY = (y) => {
      let lo = validRings[0];
      let hi = validRings[validRings.length - 1];
      for (let k = 0; k < validRings.length - 1; k++) {
        if (validRings[k].y <= y && y <= validRings[k + 1].y) {
          lo = validRings[k];
          hi = validRings[k + 1];
          break;
        }
      }
      const span = hi.y - lo.y;
      const t = span > 1e-4 ? Math.max(0, Math.min(1, (y - lo.y) / span)) : 0;
      return {
        cx: lo.cx + (hi.cx - lo.cx) * t,
        cz: lo.cz + (hi.cz - lo.cz) * t,
        rx: lo.rx + (hi.rx - lo.rx) * t,
        rz: lo.rz + (hi.rz - lo.rz) * t,
      };
    };

    // En la región distal del antebrazo (y ∈ [-8, -1] cm), verificar que radio y cúbito
    // quedan contenidos dentro de la envolvente elíptica interpolada de la piel del antebrazo
    const checkBoneInside = (name, bPos) => {
      let maxRatio = 0;
      let checked = 0;
      for (let i = 0; i < bPos.length; i += 3) {
        const bl = worldToFrameLocal([bPos[i], bPos[i + 1], bPos[i + 2]], fd);
        if (bl[1] < -8.0 || bl[1] > -1.0) continue;
        checked++;
        const env = envelopeAtY(bl[1]);
        assert.ok(env.rx > 1.5 && env.rz > 1.2, `Envolvente insuficiente para ${name} en y=${bl[1].toFixed(2)}`);
        const ellip = ((bl[0] - env.cx) / env.rx) ** 2 + ((bl[2] - env.cz) / env.rz) ** 2;
        if (ellip > maxRatio) maxRatio = ellip;
      }
      assert.ok(checked > 0, `Sin vértices de ${name} evaluados en y ∈ [-8, -1] cm`);
      assert.ok(
        maxRatio <= 1.0,
        `${name} sobresale de la piel del antebrazo en prono=${prono}°: radio elíptico²=${maxRatio.toFixed(3)}`
      );
    };

    checkBoneInside("radio", rad.mesh.positions);
    checkBoneInside("cúbito", uln.mesh.positions);
  }
});

test("M-PRO-8 d) Tendones extensores dorsales pegados al esqueleto activo (< 0.65 cm)", () => {
  const skinInst = createFcoHandSkinInstance(fcoParsed);
  const res = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness: "right" }));

  // Caso 1: Híbrido 4 capas (usa fcoSkel)
  const fcoSkel = computeFcoInternalSkeleton(res, { handedness: "right" });
  const hybItems = buildHandBiomechanicsDrawItems(res, {
    fcoHandSkin: skinInst,
    showUpperArm: false,
    layers: { bones: true, joints: true, softTissues: true, skin: true, skinTranslucent: true },
  });
  const hybTendons = hybItems.find((x) => x.id === "hand_soft_tissues");
  assert.ok(hybTendons, "Faltan tendones dorsales en modo Híbrido");

  const activeMcsHyb = ["index", "middle", "ring", "pinky"].map((id) => {
    const f = fcoSkel.fingers.find((x) => x.id === id);
    return [f.joints[0], f.joints[1]];
  });
  const hPos = hybTendons.mesh.positions;
  for (let i = 0; i < hPos.length; i += 3) {
    const p = [hPos[i], hPos[i + 1], hPos[i + 2]];
    const minD = Math.min(...activeMcsHyb.map(([a, b]) => pointToSegmentDist(p, a, b)));
    assert.ok(minD < 0.65, `Tendón flotando en Híbrido: distancia ${minD.toFixed(3)} cm al metacarpiano (máx 0.65 cm)`);
  }

  // Caso 2: Huesos + Tejidos blandos sin piel (usa handResult.fingers)
  const boneItems = buildHandBiomechanicsDrawItems(res, {
    showUpperArm: false,
    layers: { bones: true, joints: true, softTissues: true, skin: false },
  });
  const boneTendons = boneItems.find((x) => x.id === "hand_soft_tissues");
  assert.ok(boneTendons, "Faltan tendones dorsales en modo Huesos + Tejidos");

  const activeMcsBase = ["index", "middle", "ring", "pinky"].map((id) => {
    const f = res.fingers[id];
    return [f.joints[0].pos, f.joints[1].pos];
  });
  const bPos = boneTendons.mesh.positions;
  for (let i = 0; i < bPos.length; i += 3) {
    const p = [bPos[i], bPos[i + 1], bPos[i + 2]];
    const minD = Math.min(...activeMcsBase.map(([a, b]) => pointToSegmentDist(p, a, b)));
    assert.ok(minD < 0.65, `Tendón flotando en Huesos+Tejidos: distancia ${minD.toFixed(3)} cm al metacarpiano (máx 0.65 cm)`);
  }
});

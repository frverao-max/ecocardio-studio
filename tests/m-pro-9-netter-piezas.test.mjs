/**
 * Pruebas anatómicas y geométricas M-PRO-9 (`tests/m-pro-9-netter-piezas.test.mjs`).
 *
 * Verifica el módulo `objetos/mano-biomecanica/piezas-anatomicas-netter.mjs` basado en
 * Netter, Atlas de Anatomía Humana, 5a ed. (Lám. 427, 440–446, 448, 452, 456–457):
 *   a) Catálogo completo (antebrazo, muñeca, mano) y aislamiento estricto por capa.
 *   b) Membrana interósea sigue a radio y cúbito en toda la prono-supinación (-85°, 0°, +85°).
 *   c) Túnel carpiano: retináculo flexor palmar sobre los tendones flexores.
 *   d) Poleas anulares y 2 sesamoideos del pulgar acoplados en flexión extrema (MCP=70°, PIP=80°).
 *   e) Presupuestos de triángulos (Netter procedurales ≤ 14,000; F2 intacto) y normales válidas.
 */

import test from "node:test";
import assert from "node:assert/strict";

import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { solveIsolatedArmHandFK } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import { NETTER_ANATOMY_CATALOG } from "../objetos/mano-biomecanica/piezas-anatomicas-netter.mjs";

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
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby + (p[2] - a[2]) * abz) / len2));
  return Math.hypot(p[0] - (a[0] + abx * t), p[1] - (a[1] + aby * t), p[2] - (a[2] + abz * t));
}

function countTriangles(items) {
  return items.reduce((acc, it) => acc + (it.mesh?.indices ? it.mesh.indices.length / 3 : 0), 0);
}

test("M-PRO-9 a) Catálogo Netter completo (3 unidades) y aislamiento estricto por capa", () => {
  const units = new Set(NETTER_ANATOMY_CATALOG.map((p) => p.unit));
  assert.ok(units.has("forearm") && units.has("wrist") && units.has("hand"));
  assert.ok(NETTER_ANATOMY_CATALOG.length >= 18);
  for (const entry of NETTER_ANATOMY_CATALOG) {
    assert.ok(entry.netterPlate && entry.netterPlate.length >= 3, `Falta lámina Netter en ${entry.id}`);
  }

  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());

  const ligOnly = buildHandBiomechanicsDrawItems(fk, {
    showArm: true,
    showUpperArm: false,
    layers: { bones: false, joints: false, ligaments: true, tendons: false, softTissues: false, skin: false },
  }).map((x) => x.id);
  for (const id of ["netter_forearm_ligaments", "netter_carpal_retinacula", "netter_wrist_ligaments", "netter_hand_ligaments", "hand_tfcc"]) {
    assert.ok(ligOnly.includes(id), `Falta ${id} en capa Ligamentos`);
  }
  assert.ok(!ligOnly.includes("hand_bones_main") && !ligOnly.includes("netter_flexor_tendons") && !ligOnly.includes("hand_organic_skin"));

  const tenOnly = buildHandBiomechanicsDrawItems(fk, {
    showArm: true,
    showUpperArm: false,
    layers: { bones: false, joints: false, ligaments: false, tendons: true, softTissues: false, skin: false },
  }).map((x) => x.id);
  for (const id of ["netter_flexor_tendons", "netter_flexor_pulleys", "netter_extensor_tendons", "hand_soft_tissues"]) {
    assert.ok(tenOnly.includes(id), `Falta ${id} en capa Tendones`);
  }
  assert.ok(!tenOnly.includes("netter_wrist_ligaments") && !tenOnly.includes("hand_bone_radius") && !tenOnly.includes("hand_organic_skin"));
});

test("M-PRO-9 b) Membrana interósea sigue a Radio y Cúbito en toda la prono-supinación", () => {
  for (const prono of [-85, 0, 85]) {
    const fk = solveIsolatedArmHandFK(createNeutralHandJoints({ forearmPronoSup: prono }));
    const items = buildHandBiomechanicsDrawItems(fk, {
      showArm: true,
      showUpperArm: false,
      layers: { bones: true, joints: false, ligaments: true, tendons: false, softTissues: false, skin: false },
    });
    const mem = items.find((x) => x.id === "netter_forearm_ligaments");
    assert.ok(mem, `Falta membrana interósea en prono=${prono}°`);
    const rad = fk.armBones.radius;
    const uln = fk.armBones.ulna;
    const pos = mem.mesh.positions;
    let maxDist = 0;
    for (let i = 0; i < pos.length; i += 3) {
      const p = [pos[i], pos[i + 1], pos[i + 2]];
      const d = Math.min(pointToSegmentDist(p, rad.a, rad.b), pointToSegmentDist(p, uln.a, uln.b));
      if (d > maxDist) maxDist = d;
    }
    assert.ok(maxDist <= 2.6, `Membrana despegada en prono=${prono}°: distancia máx ${maxDist.toFixed(3)} cm`);
  }
});

test("M-PRO-9 c) Túnel carpiano: retináculo flexor palmar cubre a los tendones flexores", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const wf = fk.frames.wrist;
  const items = buildHandBiomechanicsDrawItems(fk, {
    showArm: true,
    showUpperArm: false,
    layers: { bones: false, joints: false, ligaments: true, tendons: true, softTissues: true, skin: false },
  });
  const ret = items.find((x) => x.id === "netter_carpal_retinacula");
  const flx = items.find((x) => x.id === "netter_flexor_tendons");
  assert.ok(ret && flx, "Faltan retináculo o tendones flexores");

  // Centroide palmar del retináculo flexor (vértices con z > 0 en wristFrame)
  let sumZ = 0;
  let nRet = 0;
  const rp = ret.mesh.positions;
  for (let i = 0; i < rp.length; i += 3) {
    const l = worldToFrameLocal([rp[i], rp[i + 1], rp[i + 2]], wf);
    if (l[2] > 0) {
      sumZ += l[2];
      nRet++;
    }
  }
  assert.ok(nRet > 0, "Sin vértices palmares en retináculo flexor");
  const retPalmarZ = sumZ / nRet;
  assert.ok(retPalmarZ > 0.6, `Retináculo flexor demasiado dorsal: z=${retPalmarZ.toFixed(3)} cm`);

  // Tendones flexores cruzando la región del túnel carpiano (y ∈ [0.1, 1.5] cm en wristFrame)
  let checked = 0;
  const fp = flx.mesh.positions;
  for (let i = 0; i < fp.length; i += 3) {
    const l = worldToFrameLocal([fp[i], fp[i + 1], fp[i + 2]], wf);
    if (l[1] >= 0.1 && l[1] <= 1.5) {
      checked++;
      assert.ok(
        l[2] > 0.15 && l[2] < retPalmarZ + 0.10,
        `Tendón flexor fuera del túnel carpiano: y=${l[1].toFixed(2)}, z=${l[2].toFixed(3)} (techo ${retPalmarZ.toFixed(3)})`
      );
    }
  }
  assert.ok(checked > 0, "No se encontraron vértices de tendones flexores dentro del túnel carpiano");
});

test("M-PRO-9 d) Poleas anulares y 2 sesamoideos del pulgar acoplados en flexión extrema", () => {
  const joints = createNeutralHandJoints({
    index: { mcpFlex: 70, mcpAbd: 0, pipFlex: 80, dipFlex: 61 },
    middle: { mcpFlex: 70, mcpAbd: 0, pipFlex: 80, dipFlex: 61 },
    ring: { mcpFlex: 70, mcpAbd: 0, pipFlex: 80, dipFlex: 61 },
    pinky: { mcpFlex: 70, mcpAbd: 0, pipFlex: 80, dipFlex: 61 },
  });
  const fk = solveIsolatedArmHandFK(joints);
  const items = buildHandBiomechanicsDrawItems(fk, {
    showArm: true,
    showUpperArm: false,
    layers: { bones: true, joints: true, ligaments: true, tendons: true, softTissues: true, skin: false },
  });
  const pulleys = items.find((x) => x.id === "netter_flexor_pulleys");
  const landmarks = items.find((x) => x.id === "netter_bone_landmarks");
  assert.ok(pulleys && landmarks, "Faltan poleas anulares o relieves óseos");

  // Cada vértice de polea debe estar pegado a alguna falange activa (< 0.75 cm)
  const phalanges = [];
  for (const f of Object.values(fk.fingers)) {
    for (let k = 1; k < f.joints.length - 1; k++) {
      phalanges.push([f.joints[k].pos, f.joints[k + 1].pos]);
    }
  }
  const pp = pulleys.mesh.positions;
  for (let i = 0; i < pp.length; i += 3) {
    const p = [pp[i], pp[i + 1], pp[i + 2]];
    const minD = Math.min(...phalanges.map(([a, b]) => pointToSegmentDist(p, a, b)));
    assert.ok(minD < 0.75, `Polea anular separada ${minD.toFixed(3)} cm en flexión extrema (máx 0.75 cm)`);
  }

  // Sesamoideos próximos a la articulación MCF del pulgar (< 1.1 cm)
  const thumbMcp = fk.fingers.thumb.joints[1].pos;
  let sesVerts = 0;
  const lp = landmarks.mesh.positions;
  for (let i = 0; i < lp.length; i += 3) {
    if (dist3([lp[i], lp[i + 1], lp[i + 2]], thumbMcp) < 1.1) sesVerts++;
  }
  assert.ok(sesVerts >= 20, `Sesamoideos del pulgar insuficientes cerca de MCF: ${sesVerts} vértices`);
});

test("M-PRO-9 e) Presupuesto de triángulos controlado y normales válidas sin NaN", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());

  // 5 capas Netter activas (sin malla FCO externa)
  const netterItems = buildHandBiomechanicsDrawItems(fk, {
    showArm: true,
    showUpperArm: false,
    layers: { bones: true, joints: true, ligaments: true, tendons: true, softTissues: true, skin: false },
  });
  const totalNetterTris = countTriangles(netterItems);
  assert.ok(totalNetterTris <= 14000, `Triángulos Netter=${totalNetterTris} exceden 14000`);

  for (const it of netterItems) {
    const nrm = it.mesh?.normals;
    assert.ok(nrm && nrm.length > 0, `Sin normales en ${it.id}`);
    for (let i = 0; i < nrm.length; i += 3) {
      const len = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]);
      assert.ok(Number.isFinite(len), `Normal NaN en ${it.id}`);
    }
  }

  // Presupuestos clásicos F2 intactos cuando no se pasa opts.layers
  assert.ok(countTriangles(buildHandBiomechanicsDrawItems(fk, { visualMode: "skeleton" })) <= 5200);
  assert.ok(countTriangles(buildHandBiomechanicsDrawItems(fk, { visualMode: "organic" })) <= 4200);
  assert.ok(countTriangles(buildHandBiomechanicsDrawItems(fk, { visualMode: "hybrid" })) <= 8500);
});

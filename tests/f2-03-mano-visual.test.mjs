/**
 * Pruebas F2-03/F2-04 · Integridad visual, semáforo, temas y presupuesto de la mano 3D.
 *
 * Verifica sobre `buildHandBiomechanicsDrawItems` (`objetos/mano-biomecanica/mano-mesh-builder.mjs`):
 *  a) Los 3 modos (`skeleton`, `hybrid`, `organic`) y 2 temas (`atlas`, `paper`) producen mallas
 *     válidas (finitas, índices en rango, normales unitarias, bounds, `ephemeral: true`).
 *  b) Esferas articulares (`joint_wrist`, `joint_elbow`, `joint_shoulder`) coinciden con los
 *     orígenes exactos de `handResult.frames` y reflejan colores WRMSD (safe vs risk).
 *  c) Contraste de temas: `atlas` y `paper` usan paletas distintas con canales en [0, 1].
 *  d) Presupuesto de triángulos: `skeleton ≤ 5.200`, `organic ≤ 4.200`, `hybrid ≤ 8.500`.
 */

import test from "node:test";
import assert from "node:assert/strict";

import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import { solveIsolatedArmHandFK, solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { createNeutralHandJoints, HAND_PRESETS } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { createTransducerState, solveTransducerOnSurface } from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";

const MODES = ["skeleton", "hybrid", "organic"];
const THEMES = ["atlas", "paper"];

function assertValidDrawItem(item, label) {
  const m = item.mesh;
  assert.ok(m && m.positions && m.normals && m.indices && m.bounds, `${label}: malla incompleta`);
  assert.equal(m.ephemeral, true, `${label}: mesh.ephemeral debe ser true`);
  const nVerts = m.positions.length / 3;
  assert.ok(nVerts > 0 && m.indices.length > 0 && m.indices.length % 3 === 0, `${label}: geometría vacía`);
  for (let i = 0; i < m.positions.length; i++) {
    assert.ok(Number.isFinite(m.positions[i]), `${label}: posición no finita en [${i}]`);
  }
  for (let i = 0; i < m.indices.length; i++) {
    const idx = m.indices[i];
    assert.ok(idx >= 0 && idx < nVerts, `${label}: índice fuera de rango (${idx} ≥ ${nVerts})`);
  }
  for (let i = 0; i < m.normals.length; i += 3) {
    const len = Math.hypot(m.normals[i], m.normals[i + 1], m.normals[i + 2]);
    assert.ok(Number.isFinite(len), `${label}: normal no finita`);
    assert.ok(Math.abs(len - 1) < 1e-3, `${label}: normal no unitaria (|n|=${len})`);
  }
  for (const c of item.color3D) {
    assert.ok(c >= 0 && c <= 1, `${label}: color3D fuera de [0,1] (${c})`);
  }
}

function boundsCenter(b) {
  return [
    (b.min[0] + b.max[0]) * 0.5,
    (b.min[1] + b.max[1]) * 0.5,
    (b.min[2] + b.max[2]) * 0.5,
  ];
}

const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test("a) Integridad de mallas en 3 modos × 2 temas (FK aislada y acoplada a transductor)", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const plane0 = new FlatPlaneSurfaceLevel0();
  const cp = solveTransducerOnSurface(plane0, createTransducerState({ probeType: "linear" }), PROBE_SPECS.linear);
  const coupled = solveHandCoupledToTransducer(cp, "pencil", plane0);

  for (const [srcName, res] of [["fk", fk], ["coupled", coupled]]) {
    for (const mode of MODES) {
      for (const theme of THEMES) {
        const items = buildHandBiomechanicsDrawItems(res, { visualMode: mode, showArm: true, theme });
        assert.ok(items.length >= 1, `${srcName}/${mode}/${theme}: sin drawItems`);
        for (const it of items) {
          assertValidDrawItem(it, `${srcName}/${mode}/${theme}/${it.id}`);
        }
      }
    }
  }
});

test("b) Esferas articulares coinciden con handResult.frames y cambian de color con WRMSD", () => {
  const safeRes = solveIsolatedArmHandFK(HAND_PRESETS.neutral.joints);
  const riskRes = solveIsolatedArmHandFK(HAND_PRESETS.grip_pinch_risk.joints);

  const safeItems = buildHandBiomechanicsDrawItems(safeRes, { visualMode: "skeleton", showArm: true, theme: "atlas" });
  const riskItems = buildHandBiomechanicsDrawItems(riskRes, { visualMode: "skeleton", showArm: true, theme: "atlas" });

  for (const [id, frameKey] of [["joint_wrist", "wrist"], ["joint_elbow", "elbow"], ["joint_shoulder", "shoulder"]]) {
    const it = safeItems.find((x) => x.id === id);
    assert.ok(it, `Falta drawItem ${id}`);
    const c = boundsCenter(it.mesh.bounds);
    const expected = safeRes.frames[frameKey].origin;
    assert.ok(dist3(c, expected) < 0.05, `${id}: centro desplazado (${dist3(c, expected).toFixed(4)} cm)`);
  }

  const safeWrist = safeItems.find((x) => x.id === "joint_wrist");
  const riskWrist = riskItems.find((x) => x.id === "joint_wrist");
  assert.notDeepEqual(safeWrist.color3D, riskWrist.color3D, "Muñeca en riesgo debe cambiar de color respecto a neutra");
  assert.ok(riskWrist.color3D[0] > riskWrist.color3D[1], "Muñeca en riesgo debe ser predominantemente roja");
});

test("c) Paletas distintas y válidas en temas 'atlas' y 'paper'", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const atlasItems = buildHandBiomechanicsDrawItems(fk, { visualMode: "hybrid", showArm: true, theme: "atlas" });
  const paperItems = buildHandBiomechanicsDrawItems(fk, { visualMode: "hybrid", showArm: true, theme: "paper" });

  const aSkin = atlasItems.find((x) => x.id === "hand_organic_skin");
  const pSkin = paperItems.find((x) => x.id === "hand_organic_skin");
  const aRadius = atlasItems.find((x) => x.id === "hand_bone_radius");
  const pRadius = paperItems.find((x) => x.id === "hand_bone_radius");

  assert.notDeepEqual(aSkin.color3D, pSkin.color3D, "Piel debe adaptar paleta entre atlas y paper");
  assert.notDeepEqual(aRadius.color3D, pRadius.color3D, "Radio debe adaptar contraste entre atlas y paper");
});

test("d) Presupuesto de triángulos por modo visual (skeleton ≤ 5.200, organic ≤ 4.200, hybrid ≤ 8.500)", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const limits = { skeleton: 5200, organic: 4200, hybrid: 8500 };

  for (const mode of MODES) {
    const items = buildHandBiomechanicsDrawItems(fk, { visualMode: mode, showArm: true, theme: "atlas" });
    const tris = items.reduce((acc, it) => acc + it.mesh.indices.length / 3, 0);
    assert.ok(tris <= limits[mode], `${mode}: ${tris} triángulos supera el límite de ${limits[mode]}`);
  }
});

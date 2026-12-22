/**
 * Pruebas M-PRO-27 · Estabilidad cromática/estructural y Capa de Piel de la Mano (epidermis + uñas)
 * (`tests/m-pro-27-estabilidad-y-capa-piel.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import { PROBE_SPECS } from "../transductor/transductor-model.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import {
  solveIsolatedArmHandFK,
  solveHandCoupledToTransducer,
} from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
  computeFcoInternalSkeleton,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import { buildNetterHandMuscles } from "../objetos/mano-biomecanica/musculos-mano-netter.mjs";
import { evaluateProceduralDynamics, createDefaultProceduralParams } from "../objetos/mano-biomecanica/motor-procedural.mjs";

const parsedFco = parseFcoHandBinary(
  fs.readFileSync(path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin"))
);

test("M-PRO-27 a: estabilidad cromática, transparentOrder estricto, cullBackFaces y uSkinEdgeFade", () => {
  const webgl = fs.readFileSync(path.resolve("src/webgl3d.js"), "utf8");
  assert.ok(webgl.includes("uniform float uSkinEdgeFade;"), "webgl3d.js debe declarar uSkinEdgeFade");
  assert.ok(webgl.includes("a.transparentOrder ?? 0"), "transparentInner debe ordenar por transparentOrder");
  assert.ok(webgl.includes("item.cullBackFaces"), "transparentInner debe respetar cullBackFaces");

  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const skin = createFcoHandSkinInstance(parsedFco);
  const all = buildHandBiomechanicsDrawItems(fk, {
    fcoHandSkin: skin,
    useFcoMesh: true,
    layers: {
      bones: true,
      joints: true,
      ligaments: true,
      tendons: true,
      muscles: true,
      softTissues: true,
      hypodermis: true,
      dermis: true,
      skin: true,
      skinTranslucent: true,
    },
  });
  const byId = new Map(all.map((i) => [i.id, i]));
  const hypo = byId.get("hand_skin_hypodermis");
  const derm = byId.get("hand_skin_dermis");
  const epi = byId.get("hand_fco_skin");
  const nails = byId.get("hand_fco_nails");
  assert.ok(hypo && derm && epi && nails, "Deben existir hipodermis, dermis, epidermis y uñas FCO");
  assert.ok(
    hypo.transparentOrder < derm.transparentOrder &&
      derm.transparentOrder < epi.transparentOrder &&
      epi.transparentOrder < nails.transparentOrder,
    "transparentOrder debe ser estrictamente creciente (hypo < derm < epi < nails)"
  );
  for (const it of [hypo, derm, epi, nails]) {
    assert.equal(it.cullBackFaces, true, `${it.id} debe activar cullBackFaces`);
  }

  // Verificar que el tinte dinámico muscular se mantiene estable (<= 0.05) entre reposo y compresión máxima
  const sf = new FlatPlaneSurfaceLevel0();
  const pkt0 = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", compressPct: 0 }), PROBE_SPECS.linear);
  const pkt1 = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", compressPct: 100, tiltDeg: -35 }), PROBE_SPECS.linear);
  const hr0 = solveHandCoupledToTransducer(pkt0, "pencil", sf, { probeType: "linear", useFcoRig: true });
  const hr1 = solveHandCoupledToTransducer(pkt1, "pencil", sf, { probeType: "linear", useFcoRig: true });
  const m0 = buildNetterHandMuscles(hr0, { procedural: evaluateProceduralDynamics(hr0, pkt0, createDefaultProceduralParams()) })
    .find((i) => i.id === "netter_muscles_thenar");
  const m1 = buildNetterHandMuscles(hr1, { procedural: evaluateProceduralDynamics(hr1, pkt1, createDefaultProceduralParams()) })
    .find((i) => i.id === "netter_muscles_thenar");
  const maxDrift = Math.max(
    Math.abs(m1.color3D[0] - m0.color3D[0]),
    Math.abs(m1.color3D[1] - m0.color3D[1]),
    Math.abs(m1.color3D[2] - m0.color3D[2])
  );
  assert.ok(maxDrift <= 0.05, `Color muscular varía demasiado al mover (${maxDrift.toFixed(4)})`);
});

test("M-PRO-27 b: continuidad estructural en barrido Tilt 2° y normales finitas en Rotate 0..360°", () => {
  const sf = new FlatPlaneSurfaceLevel0();
  let warm = null;
  let prev = null;
  let maxStepJump = 0;

  for (let tilt = 0; tilt >= -36; tilt -= 2) {
    const pkt = solveTransducerOnSurface(
      sf,
      createTransducerState({ probeType: "linear", tiltDeg: tilt, compressPct: 35 }),
      PROBE_SPECS.linear
    );
    const hr = solveHandCoupledToTransducer(pkt, "pencil", sf, {
      probeType: "linear",
      useFcoRig: true,
      fastInteractive: Boolean(warm),
      warmStartJoints: warm,
      preferInitialContinuity: Boolean(warm),
    });
    if (prev) {
      for (const fk of ["thumb", "index", "middle", "ring", "pinky"]) {
        for (const k of Object.keys(hr.joints[fk])) {
          const d = Math.abs((hr.joints[fk][k] ?? 0) - (prev[fk][k] ?? 0));
          if (d > maxStepJump) maxStepJump = d;
        }
      }
    }
    prev = hr.joints;
    warm = hr.joints;
  }
  assert.ok(maxStepJump <= 22, `Salto excesivo entre pasos de 2° en Tilt (${maxStepJump.toFixed(1)}°)`);

  const skin = createFcoHandSkinInstance(parsedFco);
  for (const rot of [0, 90, 180, 270, 355]) {
    const pkt = solveTransducerOnSurface(sf, createTransducerState({ probeType: "linear", rotateDeg: rot }), PROBE_SPECS.linear);
    const hr = solveHandCoupledToTransducer(pkt, "pencil", sf, { probeType: "linear", useFcoRig: true });
    const items = buildHandBiomechanicsDrawItems(hr, {
      fcoHandSkin: skin,
      useFcoMesh: true,
      layers: { bones: true, joints: true, ligaments: true, tendons: true, muscles: true, hypodermis: false, dermis: false, skin: true, skinTranslucent: true },
    });
    for (const it of items) {
      const p = it.mesh.positions;
      const n = it.mesh.normals;
      for (let i = 0; i < p.length; i += 17) {
        assert.ok(Number.isFinite(p[i]) && Number.isFinite(n[i]), `NaN/Inf en ${it.id} rot=${rot}°`);
      }
    }
  }
});

test("M-PRO-27 c: Capa de Piel de la Mano (epidermis + 5 uñas dorsales) y wiring UI mpro27", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const skin = createFcoHandSkinInstance(parsedFco);
  const fcoSkel = computeFcoInternalSkeleton(fk, { handedness: "right" });

  for (const [label, layers, expectSolid] of [
    ["organic", { bones: false, joints: false, ligaments: false, tendons: false, muscles: false, hypodermis: false, dermis: false, skin: true, skinTranslucent: false }, true],
    ["hybrid", { bones: true, joints: true, ligaments: true, tendons: true, muscles: true, hypodermis: false, dermis: false, skin: true, skinTranslucent: true }, false],
  ]) {
    const items = buildHandBiomechanicsDrawItems(fk, { fcoHandSkin: skin, useFcoMesh: true, layers });
    const epi = items.find((i) => i.id === "hand_fco_skin");
    const nails = items.find((i) => i.id === "hand_fco_nails");
    assert.ok(epi && nails, `${label}: debe emitir hand_fco_skin y hand_fco_nails`);
    if (expectSolid) {
      assert.ok(epi.opacity >= 0.94, "organic debe ser opaca >= 0.94");
      assert.ok(nails.opacity >= 0.95, "uñas en organic deben ser opacas");
    }
    const np = nails.mesh.positions;
    const nn = nails.mesh.normals;
    for (let i = 0; i < np.length; i++) assert.ok(Number.isFinite(np[i]) && Number.isFinite(nn[i]));
    // Comprobar que cada una de las 5 puntas distales tiene vértices de uña entre 0.15 y 1.0 cm
    for (const f of fcoSkel.fingers) {
      const tip = f.joints.at(-1);
      let best = Infinity;
      for (let i = 0; i < np.length; i += 3) {
        const d = Math.hypot(np[i] - tip[0], np[i + 1] - tip[1], np[i + 2] - tip[2]);
        if (d < best) best = d;
      }
      assert.ok(best >= 0.12 && best <= 1.05, `${label} ${f.id}: uña mal ubicada respecto a punta (${best.toFixed(3)} cm)`);
    }
  }

  const html = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  const js = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  const rootHtml = fs.readFileSync(path.resolve("index.html"), "utf8");
  assert.ok(html.includes('id="sl-hand-skin-layer-int"'), "index.html de laboratorio debe incluir #sl-hand-skin-layer-int");
  assert.match(html, /lab-basico\.js\?v=20261221mpro(?:27|28|\d+)/, "index.html de laboratorio debe cargar mpro27+");
  assert.ok(js.includes("const deferSubLayers = false;"), "lab-basico.js no debe ocultar subcapas durante el arrastre");
  assert.ok(js.includes("transparentOrder: -10"), "Superficie en laboratorio-basico debe llevar transparentOrder: -10");
  assert.match(rootHtml, /\.\/src\/main\.js\?v=20261221(?:mpro(?:27|28|\d+)|ec\d+)/, "index.html raíz debe cargar main.js actualizado (mpro27+/ec*)");
});

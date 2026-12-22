/**
 * Prueba unitaria M-PRO-36:
 *   1. Alineación 1:1 piel FCO LAB ↔ esqueleto interno al Abrir/Cerrar (0%, 35%, 70%, 100%) en Derecha e Izquierda.
 *   2. Abducción (+100%) y Aducción (-100%) anatómicas (abanico real sin cruces ni inversión) en piel y huesos.
 *   3. Simetría exacta de Mano Izquierda vs Mano Derecha (orientación mundo, pulgar arriba, prono-supinación, muñeca).
 *   4. Consistencia anti-caché (?v=) de `fco-hand-skin.mjs` entre todos los importadores.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { solveIsolatedArmHandFK } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
  computeFcoInternalSkeleton,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import {
  applyHandOpenClose,
  applyFingerAbductionAdduction,
} from "../objetos/mano-biomecanica/movimientos-globales-mano.mjs";

const rootDir = path.resolve(process.cwd());
const parsedFco = parseFcoHandBinary(
  fs.readFileSync(path.join(rootDir, "objetos", "mano-biomecanica", "assets", "fco-hand.bin"))
);

function dist3(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function skinFingerCentroid(mesh, regions, regId, restPositions, minY) {
  let sx = 0, sy = 0, sz = 0, n = 0;
  for (let i = 0; i < regions.length; i++) {
    if (regions[i] !== regId) continue;
    if (restPositions[i * 3 + 1] < minY) continue;
    sx += mesh.positions[i * 3];
    sy += mesh.positions[i * 3 + 1];
    sz += mesh.positions[i * 3 + 2];
    n++;
  }
  assert.ok(n > 10, `región ${regId} debe tener vértices distales`);
  return [sx / n, sy / n, sz / n];
}

test("M-PRO-36.1: Piel FCO y esqueleto interno alineados 1:1 en Abrir/Cerrar (0%, 35%, 70%, 100%) en Derecha e Izquierda", () => {
  const skinInst = createFcoHandSkinInstance(parsedFco);
  const tipMinY = { 1: 72, 2: 84, 3: 80, 4: 54 };

  for (const handedness of ["right", "left"]) {
    for (const pct of [0, 35, 70, 100]) {
      const joints = applyHandOpenClose(createNeutralHandJoints({ handedness }), pct);
      const fk = solveIsolatedArmHandFK(joints, { anchorAtWrist: true });
      const mesh = skinInst.updatePose(fk, { handedness });
      const skel = computeFcoInternalSkeleton(fk, { handedness });

      for (let reg = 1; reg <= 4; reg++) {
        const boneFinger = skel.fingers[reg]; // 0=thumb, 1=index..4=pinky
        const boneTip = boneFinger.joints[boneFinger.joints.length - 1];
        const skinTip = skinFingerCentroid(mesh, parsedFco.regions, reg, parsedFco.restPositions, tipMinY[reg]);
        const errCm = dist3(boneTip, skinTip);
        assert.ok(
          errCm < 1.15,
          `Desfase punta piel-hueso excesivo (${handedness}, openClose=${pct}%, dedo=${boneFinger.id}): ${errCm.toFixed(2)} cm`
        );
      }
    }
  }
});

test("M-PRO-36.2: Abducción (+100%) separa dedos en abanico y Aducción (-100%) los junta, sin cruces ni inversión (huesos + piel)", () => {
  const skinInst = createFcoHandSkinInstance(parsedFco);
  const tipMinY = { 1: 72, 2: 84, 3: 80, 4: 54 };

  for (const handedness of ["right", "left"]) {
    const baseOpen = applyHandOpenClose(createNeutralHandJoints({ handedness }), 0);
    const jNeut = applyFingerAbductionAdduction(baseOpen, 0);
    const jAbd = applyFingerAbductionAdduction(baseOpen, 100);
    const jAdd = applyFingerAbductionAdduction(baseOpen, -100);

    const evalPose = (j) => {
      const fk = solveIsolatedArmHandFK(j, { anchorAtWrist: true });
      const mesh = skinInst.updatePose(fk, { handedness });
      const skel = computeFcoInternalSkeleton(fk, { handedness });
      const boneTips = [1, 2, 3, 4].map((r) => skel.fingers[r].joints[skel.fingers[r].joints.length - 1]);
      const skinTips = [1, 2, 3, 4].map((r) => skinFingerCentroid(mesh, parsedFco.regions, r, parsedFco.restPositions, tipMinY[r]));
      return { boneTips, skinTips };
    };

    const neut = evalPose(jNeut);
    const abd = evalPose(jAbd);
    const add = evalPose(jAdd);

    // En abducción (+100%), cada par adyacente (D2-D3, D3-D4, D4-D5) debe separarse más que en neutro
    // En aducción (-100%), los dedos exteriores (D2-D3 y D4-D5) deben acercarse más que en neutro
    for (const kind of ["boneTips", "skinTips"]) {
      const d23N = dist3(neut[kind][0], neut[kind][1]);
      const d34N = dist3(neut[kind][1], neut[kind][2]);
      const d45N = dist3(neut[kind][2], neut[kind][3]);

      const d23A = dist3(abd[kind][0], abd[kind][1]);
      const d34A = dist3(abd[kind][1], abd[kind][2]);
      const d45A = dist3(abd[kind][2], abd[kind][3]);

      const d23C = dist3(add[kind][0], add[kind][1]);
      const d34C = dist3(add[kind][1], add[kind][2]);
      const d45C = dist3(add[kind][2], add[kind][3]);

      assert.ok(d23A > d23N + 0.8, `${handedness} ${kind} D2-D3 debe abrirse en abducción (${d23N.toFixed(2)} -> ${d23A.toFixed(2)})`);
      assert.ok(d34A > d34N + 0.6, `${handedness} ${kind} D3-D4 debe abrirse en abducción (${d34N.toFixed(2)} -> ${d34A.toFixed(2)})`);
      assert.ok(d45A > d45N + 0.2, `${handedness} ${kind} D4-D5 debe abrirse en abducción (${d45N.toFixed(2)} -> ${d45A.toFixed(2)})`);

      assert.ok(d23C < d23N - 0.3, `${handedness} ${kind} D2-D3 debe juntarse en aducción (${d23N.toFixed(2)} -> ${d23C.toFixed(2)})`);
      assert.ok(d34C < d34N - 0.3, `${handedness} ${kind} D3-D4 debe juntarse en aducción (${d34N.toFixed(2)} -> ${d34C.toFixed(2)})`);
      assert.ok(d45C < d45N - 0.05, `${handedness} ${kind} D4-D5 debe juntarse en aducción (${d45N.toFixed(2)} -> ${d45C.toFixed(2)})`);
    }
  }
});

test("M-PRO-36.3: Mano Izquierda es espejo sagital exacto de Mano Derecha (misma dirección frontal, pulgar arriba, prono-supinación correcta)", () => {
  const fkR = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness: "right" }), { anchorAtWrist: true });
  const fkL = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness: "left" }), { anchorAtWrist: true });

  // 1. Ambas manos apuntan hacia adelante (mismo signo en Y distal -> eje -Z mundo)
  assert.ok(fkR.frames.wrist.y[2] < -0.9, `Derecha distal debe apuntar a -Z (${fkR.frames.wrist.y[2].toFixed(2)})`);
  assert.ok(fkL.frames.wrist.y[2] < -0.9, `Izquierda distal debe apuntar a -Z (${fkL.frames.wrist.y[2].toFixed(2)})`);

  // 2. Pulgar arriba (+Y mundo) y meñique abajo (-Y mundo) en postura neutra (0°) en AMBAS manos
  const skR = computeFcoInternalSkeleton(fkR, { handedness: "right" });
  const skL = computeFcoInternalSkeleton(fkL, { handedness: "left" });
  const thumbYR = skR.fingers[0].joints[3][1];
  const pinkyYR = skR.fingers[4].joints[4][1];
  const thumbYL = skL.fingers[0].joints[3][1];
  const pinkyYL = skL.fingers[4].joints[4][1];
  assert.ok(thumbYR > pinkyYR + 3.0, `Derecha pulgar arriba del meñique (${thumbYR.toFixed(2)} vs ${pinkyYR.toFixed(2)})`);
  assert.ok(thumbYL > pinkyYL + 3.0, `Izquierda pulgar arriba del meñique (${thumbYL.toFixed(2)} vs ${pinkyYL.toFixed(2)})`);

  // 3. Palma derecha mira hacia medial (-X) y palma izquierda mira hacia medial (+X)
  assert.ok(fkR.frames.wrist.z[0] < -0.9, `Palma derecha hacia -X (${fkR.frames.wrist.z[0].toFixed(2)})`);
  assert.ok(fkL.frames.wrist.z[0] > 0.9, `Palma izquierda hacia +X (${fkL.frames.wrist.z[0].toFixed(2)})`);

  // 4. Supinación (+85°): palma mira HACIA ARRIBA (+Y mundo) en AMBAS manos
  const supR = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness: "right", forearmPronoSup: 85 }), { anchorAtWrist: true });
  const supL = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness: "left", forearmPronoSup: 85 }), { anchorAtWrist: true });
  assert.ok(supR.frames.wrist.z[1] > 0.9, `Supinación derecha palma arriba (+Y): ${supR.frames.wrist.z[1].toFixed(2)}`);
  assert.ok(supL.frames.wrist.z[1] > 0.9, `Supinación izquierda palma arriba (+Y): ${supL.frames.wrist.z[1].toFixed(2)}`);

  // 5. Pronación (-85°): palma mira HACIA ABAJO (-Y mundo) en AMBAS manos
  const proR = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness: "right", forearmPronoSup: -85 }), { anchorAtWrist: true });
  const proL = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness: "left", forearmPronoSup: -85 }), { anchorAtWrist: true });
  assert.ok(proR.frames.wrist.z[1] < -0.9, `Pronación derecha palma abajo (-Y): ${proR.frames.wrist.z[1].toFixed(2)}`);
  assert.ok(proL.frames.wrist.z[1] < -0.9, `Pronación izquierda palma abajo (-Y): ${proL.frames.wrist.z[1].toFixed(2)}`);
});

test("M-PRO-36.4: Todas las importaciones de fco-hand-skin.mjs usan exactamente la misma versión anti-caché (?v=)", () => {
  const files = [
    "laboratorio-basico/lab-basico.js",
    "objetos/mano-biomecanica/mano-mesh-builder.mjs",
    "objetos/mano-biomecanica/cinematica-mano.mjs",
    "objetos/mano-biomecanica/eco-corazon-hand-bridge.mjs",
  ];
  const versions = new Set();
  for (const rel of files) {
    const txt = fs.readFileSync(path.join(rootDir, rel), "utf8");
    const m = txt.match(/fco-hand-skin\.mjs\?v=([a-zA-Z0-9_-]+)/);
    assert.ok(m, `${rel} debe importar fco-hand-skin.mjs con ?v=...`);
    versions.add(m[1]);
  }
  assert.equal(versions.size, 1, `Versiones desincronizadas de fco-hand-skin.mjs: ${[...versions].join(", ")}`);
});

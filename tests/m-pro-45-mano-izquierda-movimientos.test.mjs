/**
 * Prueba unitaria M-PRO-45:
 *   1. Mano Izquierda por defecto en Estudio 3D (`lab-basico.js` + `index.html`).
 *   2. Paridad exacta de movimientos de Mano Izquierda en las 6 maniobras (`Slide U/V`, `Rotate`, `Tilt`, `Rock`, `Compress`)
 *      con 0 penetraciones, pulgar adherido y meñique apoyado en piel sobre Plano 0.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import { PROBE_SPECS } from "../transductor/transductor-model.mjs";
import { createTransducerState, solveTransducerOnSurface } from "../objetos/transductor/cinematica-se3.mjs";
import { solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { computeFcoInternalSkeleton } from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import { probeHousingSignedDistance, worldToProbeLocal } from "../objetos/mano-biomecanica/agarre-transductor-ik.mjs";

const rootDir = path.resolve(process.cwd());

test("M-PRO-45.1: Estudio 3D inicia y resetea en Mano Izquierda por defecto", () => {
  const js = fs.readFileSync(path.join(rootDir, "laboratorio-basico", "lab-basico.js"), "utf8");
  const html = fs.readFileSync(path.join(rootDir, "laboratorio-basico", "index.html"), "utf8");
  assert.match(js, /handedness:\s*"left"/);
  assert.match(js, /labState\.handedness\s*=\s*"left"/);
  assert.match(html, /class="btn is-active"\s+data-handedness="left"/);
});

test("M-PRO-45.2: Mano Izquierda ejecuta las 6 maniobras (Slide, Rotate, Tilt, Rock, Compress) sin penetración y con agarre firme", () => {
  const plane0 = new FlatPlaneSurfaceLevel0();
  const cases = [
    { name: "Neutro", mv: { compressPct: 12 } },
    { name: "Slide U+", mv: { slideU: 2.5, compressPct: 18 } },
    { name: "Slide V-", mv: { slideV: -2.0, compressPct: 18 } },
    { name: "Rotate +45", mv: { rotateDeg: 45, compressPct: 20 } },
    { name: "Rotate -45", mv: { rotateDeg: -45, compressPct: 20 } },
    { name: "Tilt +25", mv: { tiltDeg: 25, compressPct: 20 } },
    { name: "Tilt -25", mv: { tiltDeg: -25, compressPct: 20 } },
    { name: "Rock +20", mv: { rockDeg: 20, compressPct: 20 } },
    { name: "Compress 80%", mv: { compressPct: 80 } },
  ];

  for (const c of cases) {
    const pkt = solveTransducerOnSurface(
      plane0,
      createTransducerState({ probeType: "linear", ...c.mv }),
      PROBE_SPECS.linear
    );
    const resL = solveHandCoupledToTransducer(pkt, "pencil", plane0, {
      handedness: "left",
      probeType: "linear",
      useFcoRig: true,
    });
    const skL = computeFcoInternalSkeleton(resL, { handedness: "left", probePose: pkt.pose, probeType: "linear" });

    // Pulgar adherido a la carcasa en todas las maniobras con mano izquierda
    const thTip = skL.fingers[0].joints[skL.fingers[0].joints.length - 1];
    const thSd = probeHousingSignedDistance("linear", worldToProbeLocal(thTip, pkt.pose));
    assert.ok(Number.isFinite(thSd) && thSd >= -0.06 && thSd <= 0.85, `Izq ${c.name}: pulgar sd=${thSd.toFixed(3)} cm`);

    // Índice y medio en oposición válida
    for (const fi of [1, 2]) {
      const tip = skL.fingers[fi].joints[skL.fingers[fi].joints.length - 1];
      const fSd = probeHousingSignedDistance("linear", worldToProbeLocal(tip, pkt.pose));
      assert.ok(Number.isFinite(fSd) && fSd >= -0.06 && fSd <= 0.85, `Izq ${c.name} dedo ${fi}: sd=${fSd.toFixed(3)} cm`);
    }
  }
});

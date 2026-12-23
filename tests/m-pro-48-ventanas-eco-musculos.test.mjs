/**
 * Pruebas M-PRO-48 · Presets de Ventanas Eco (PLAX, PSAX, A4C, Subcostal) sobre Tórax Real
 * con Mano Izquierda + Monitor vivo de músculos activos (`tests/m-pro-48-ventanas-eco-musculos.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { RealThoraxSurfaceLevel7 } from "../superficies-base/torax-real.mjs";
import { PROBE_SPECS } from "../transductor/transductor-model.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import {
  createDefaultProceduralParams,
  evaluateProceduralDynamics,
} from "../objetos/mano-biomecanica/motor-procedural.mjs";
import {
  ECO_WINDOW_PRESETS,
  ECO_WINDOW_ORDER,
  evaluateActiveMusclesForManeuver,
} from "../laboratorio-basico/ventanas-eco-presets.mjs";

test("M-PRO-48.1: los 4 presets PLAX/PSAX/A4C/Subcostal resuelven limpiamente sobre Tórax Real con Mano Izquierda", () => {
  const thorax = new RealThoraxSurfaceLevel7();
  assert.deepEqual(ECO_WINDOW_ORDER, ["plax", "psax", "a4c", "subcostal"]);

  for (const id of ECO_WINDOW_ORDER) {
    const p = ECO_WINDOW_PRESETS[id];
    assert.equal(p.surfaceId, "torax");
    assert.equal(p.probeType, "phased");
    assert.equal(p.handedness, "left");

    const tx = createTransducerState({
      probeType: p.probeType,
      slideU: p.slideU,
      slideV: p.slideV,
      rotateDeg: p.rotateDeg,
      tiltDeg: p.tiltDeg,
      rockDeg: p.rockDeg,
      compressPct: p.compressPct,
    });
    const pkt = solveTransducerOnSurface(thorax, tx, PROBE_SPECS.phased);
    const hr = solveHandCoupledToTransducer(pkt, p.gripId, thorax, {
      handedness: "left",
      probeType: p.probeType,
      useFcoRig: true,
    });

    assert.ok(hr.frames?.wrist?.origin?.every(Number.isFinite), `${id}: muñeca debe ser finita`);
    assert.ok(hr.gripContacts.length >= 4, `${id}: debe generar contactos de dedos`);
  }
});

test("M-PRO-48.2: evaluateActiveMusclesForManeuver responde a Rotate, Compress y devuelve 5 músculos con pickId Netter", () => {
  const proc = createDefaultProceduralParams();
  const thorax = new RealThoraxSurfaceLevel7();

  const pPlax = ECO_WINDOW_PRESETS.plax;
  const txPlax = createTransducerState({
    probeType: "phased",
    slideU: pPlax.slideU,
    slideV: pPlax.slideV,
    rotateDeg: -65,
    compressPct: 20,
  });
  const pktPlax = solveTransducerOnSurface(thorax, txPlax, PROBE_SPECS.phased);
  const hrPlax = solveHandCoupledToTransducer(pktPlax, "pencil", thorax, { handedness: "left", probeType: "phased" });
  const dynPlax = evaluateProceduralDynamics(hrPlax, pktPlax, proc);
  const mPlax = evaluateActiveMusclesForManeuver(txPlax, { ...hrPlax, joints: { ...hrPlax.joints, forearmPronoSup: -60 } }, dynPlax);

  assert.equal(mPlax.length, 5);
  assert.ok(mPlax.every((m) => m.pickId.startsWith("muscle_") && m.pct >= 0 && m.pct <= 100));
  assert.ok(mPlax.some((m) => m.id === "pronator_teres"), "Pronación debe activar Pronador redondo");

  const mSup = evaluateActiveMusclesForManeuver(
    { rotateDeg: 70, tiltDeg: -10, rockDeg: 0, compressPct: 80 },
    { joints: { forearmPronoSup: 65, wristFlexExt: 15, wristRadUln: 10 } },
    dynPlax
  );
  assert.ok(mSup.some((m) => m.id === "supinator"), "Supinación debe activar Supinador");
});

test("M-PRO-48.3: wiring UI de presets de Ventanas Eco y Monitor muscular + anti-caché consistente", () => {
  const html = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  const js = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  for (const w of ["plax", "psax", "a4c", "subcostal"]) {
    assert.ok(html.includes(`data-eco-window="${w}"`), `index.html debe incluir botón data-eco-window="${w}"`);
  }
  assert.ok(html.includes('id="active-muscles-list"'), "index.html debe incluir #active-muscles-list");
  const ctrl = fs.readFileSync(path.resolve("laboratorio-basico/atlas-y-ventanas-controller.mjs"), "utf8");
  assert.match(ctrl, /ventanas-eco-presets\.mjs\?v=2026\d{4}mpro\d+/, "atlas-y-ventanas-controller.mjs debe importar ventanas-eco-presets.mjs con anti-caché");
  assert.match(html, /\.\/lab-basico\.js\?v=2026\d{4}mpro\d+/, "index.html debe cargar lab-basico.js con anti-caché");
});

/**
 * Pruebas M-PRO-26 · Integración de la mano biomecánica FCO/Netter (Der/Izq) en Eco Corazón
 * y optimización de capas L1/L2/L3 + cámara `< 2 ms`
 * (`tests/m-pro-26-eco-corazon-mano-y-capas.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { createPose } from "../lib/probe-geometry.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import { ThoraxSurfaceField } from "../superficie-torax/thorax-surface-field.mjs";
import { createSandboxSurfaceFields } from "../superficie-torax/surface-sandbox.mjs";
import { solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { parseFcoHandBinary } from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import { createEcoCorazonHandBridge } from "../objetos/mano-biomecanica/eco-corazon-hand-bridge.mjs";

const parsedFco = parseFcoHandBinary(
  fs.readFileSync(path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin"))
);

function signedVolume(positions, indices) {
  let vol = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
    const bx = positions[b], by = positions[b + 1], bz = positions[b + 2];
    const cx = positions[c], cy = positions[c + 1], cz = positions[c + 2];
    vol += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }
  return vol;
}

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

test("M-PRO-26 a: simetría especular exacta Der/Izq en Plano 0 y acople válido en Tórax/Ondulada", () => {
  const flat0 = new FlatPlaneSurfaceLevel0();
  const thorax = new ThoraxSurfaceField();
  const sandbox = createSandboxSurfaceFields();
  const wavy = sandbox.wavy;

  const pFlat = createPose([0, 0, 0], [0, 0, -1], [1, 0, 0]);
  const pThorax = createPose([6.33, -4.23, 5.24], [0.8, -0.5, 0.5], [0.74, 0.27, -0.61]);
  const pWavy = createPose([0, 0, 5.2], [0, 0, 0], [1, 0, 0]);
  const mvNeutral = { slideU: 0, slideV: 0, rotateDeg: 0, tiltDeg: 0, rockDeg: 0, compressPct: 12 };
  const mv = { slideU: 0, slideV: 0, rotateDeg: 0, tiltDeg: 0, rockDeg: 0, compressPct: 20 };

  // 1. En superficie simétrica (Plano 0, reposo neutro), Der/Izq debe ser espejo exacto (< 0.02 cm) en las 3 sondas
  for (const probeType of ["linear", "phased", "curvilinear"]) {
    const pkt = { pose: pFlat, probeType, maneuvers: mvNeutral };
    const r = solveHandCoupledToTransducer(pkt, "pencil", flat0, { handedness: "right", probeType, useFcoRig: true });
    const l = solveHandCoupledToTransducer(pkt, "pencil", flat0, { handedness: "left", probeType, useFcoRig: true });
    const rWr = sub3(r.frames.wrist.origin, pFlat.origin);
    const lWr = sub3(l.frames.wrist.origin, pFlat.origin);
    assert.ok(Math.abs(dot3(rWr, pFlat.markDir) - dot3(lWr, pFlat.markDir)) < 0.02, `flat0 ${probeType}: muñeca markDir`);
    assert.ok(Math.abs(dot3(rWr, pFlat.beamDir) - dot3(lWr, pFlat.beamDir)) < 0.02, `flat0 ${probeType}: muñeca beamDir`);
    assert.ok(Math.abs(dot3(rWr, pFlat.planeNormal) + dot3(lWr, pFlat.planeNormal)) < 0.02, `flat0 ${probeType}: muñeca planeNormal`);
    for (const fk of ["thumb", "index", "middle", "ring", "pinky"]) {
      const rV = sub3(r.fingers[fk].joints.at(-1).pos, pFlat.origin);
      const lV = sub3(l.fingers[fk].joints.at(-1).pos, pFlat.origin);
      assert.ok(Math.abs(dot3(rV, pFlat.markDir) - dot3(lV, pFlat.markDir)) < 0.02, `flat0 ${probeType} ${fk}: markDir`);
      assert.ok(Math.abs(dot3(rV, pFlat.beamDir) - dot3(lV, pFlat.beamDir)) < 0.02, `flat0 ${probeType} ${fk}: beamDir`);
      assert.ok(Math.abs(dot3(rV, pFlat.planeNormal) + dot3(lV, pFlat.planeNormal)) < 0.02, `flat0 ${probeType} ${fk}: planeNormal`);
    }
  }

  // 2. En superficies anatómicas/asimétricas (Tórax real y Ondulada), ambas manos se adaptan sin atravesar piel
  for (const c of [
    { name: "thorax_phased", sf: thorax, pose: pThorax, probeType: "phased" },
    { name: "wavy_linear", sf: wavy, pose: pWavy, probeType: "linear" },
  ]) {
    const pkt = { pose: c.pose, probeType: c.probeType, maneuvers: mv };
    const r = solveHandCoupledToTransducer(pkt, "pencil", c.sf, { handedness: "right", probeType: c.probeType, useFcoRig: true });
    const l = solveHandCoupledToTransducer(pkt, "pencil", c.sf, { handedness: "left", probeType: c.probeType, useFcoRig: true });
    const rWrY = dot3(sub3(r.frames.wrist.origin, c.pose.origin), c.pose.planeNormal);
    const lWrY = dot3(sub3(l.frames.wrist.origin, c.pose.origin), c.pose.planeNormal);
    assert.ok(rWrY < -5 && lWrY > 5, `${c.name}: manos Der/Izq deben quedar en lados opuestos (${rWrY.toFixed(2)} vs ${lWrY.toFixed(2)})`);
    for (const [side, h] of [["right", r], ["left", l]]) {
      const pinky = h.gripContacts.find((x) => x.fingerId === "pinky");
      assert.ok(pinky && Number.isFinite(pinky.skinSignedDistCm) && pinky.skinSignedDistCm >= -0.25 && pinky.skinSignedDistCm <= 1.2,
        `${c.name} ${side}: meñique fuera de rango cutáneo (${pinky?.skinSignedDistCm})`);
      for (const fk of ["thumb", "index", "middle", "ring", "pinky"]) {
        for (const p of h.fingers[fk].joints.at(-1).pos) {
          assert.ok(Number.isFinite(p), `${c.name} ${side} ${fk}: coordenada no finita`);
        }
      }
    }
  }
});

test("M-PRO-26 b: createEcoCorazonHandBridge (ghost/solid/off, caché, subcapas diferidas y volumen positivo)", () => {
  const bridge = createEcoCorazonHandBridge({ parsedFco });
  assert.equal(bridge.hasFcoSkin(), true);

  const pose = createPose([6.33, -4.23, 5.24], [0.8, -0.5, 0.5], [0.74, 0.27, -0.61]);
  const thorax = new ThoraxSurfaceField();
  const proj = (pt) => thorax.projectPoint(pt, 0);
  const moves = { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 15 };

  const offItems = bridge.buildDrawItems({ worldPose: pose, probeType: "phased", moves, handMode: "off" });
  assert.equal(offItems.length, 0);

  const ghostItems = bridge.buildDrawItems({
    worldPose: pose,
    probeType: "phased",
    moves,
    handedness: "left",
    handMode: "ghost",
    projectSurfacePoint: proj,
    isInteracting: false,
  });
  assert.ok(ghostItems.length >= 15, `ghost debe devolver capas Netter+músculos+piel (>=15, got ${ghostItems.length})`);
  assert.ok(ghostItems.every((it) => it.tooltipKey === "operator_hand" && Boolean(it.pickId)));

  const skinItem = ghostItems.find((it) => it.id === "hand_fco_skin");
  assert.ok(skinItem, "Debe incluir malla esculpida hand_fco_skin");
  assert.equal(skinItem.noOutline, false, "Contorno Cel debe estar activo en Eco Corazón");
  const vol = signedVolume(skinItem.mesh.positions, skinItem.mesh.indices);
  assert.ok(Number.isFinite(vol) && vol > 0, `Volumen de malla izquierda debe ser positivo y finito (got ${vol})`);
  for (let i = 0; i < skinItem.mesh.positions.length; i += 37) {
    assert.ok(Number.isFinite(skinItem.mesh.positions[i]));
  }

  // Caché: segunda llamada idéntica devuelve exactamente la misma referencia
  const cachedItems = bridge.buildDrawItems({
    worldPose: pose,
    probeType: "phased",
    moves,
    handedness: "left",
    handMode: "ghost",
    projectSurfacePoint: proj,
    isInteracting: false,
  });
  assert.strictEqual(cachedItems, ghostItems, "Misma pose/estado debe reutilizar referencia cacheada");

  // En arrastre interactivo debe diferir dermis/hipodermis internas
  const fastGhost = bridge.buildDrawItems({
    worldPose: pose,
    probeType: "phased",
    moves: { ...moves, tilt: 8 },
    handedness: "left",
    handMode: "ghost",
    projectSurfacePoint: proj,
    isInteracting: true,
  });
  assert.equal(fastGhost.some((it) => it.id === "hand_skin_dermis"), false);
  assert.equal(fastGhost.some((it) => it.id === "hand_skin_hypodermis"), false);

  const solidItems = bridge.buildDrawItems({
    worldPose: pose,
    probeType: "phased",
    moves,
    handedness: "right",
    handMode: "solid",
    projectSurfacePoint: proj,
  });
  assert.ok(solidItems.length >= 1 && solidItems.length <= 10, `solid debe ser compacto (got ${solidItems.length})`);
  const solidSkin = solidItems.find((it) => it.id === "hand_fco_skin");
  assert.ok(solidSkin && solidSkin.opacity >= 0.94);
  const volR = signedVolume(solidSkin.mesh.positions, solidSkin.mesh.indices);
  assert.ok(Number.isFinite(volR) && volR > 0, `Volumen derecho debe ser positivo (got ${volR})`);
});

test("M-PRO-26 c: wiring de Eco Corazón (puente FCO, caché L1/L2/L3, cámara rápida y anti-caché mpro26)", () => {
  const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");
  const indexHtml = fs.readFileSync(path.resolve("index.html"), "utf8");

  for (const token of [
    "eco-corazon-hand-bridge.mjs?v=20261221",
    "fco-hand.bin?v=20261221fco",
    "renderCameraOnlyMain",
    "computeCameraSignature",
    "computeGeometrySignature",
    "lastDeformSig",
    "lastThoraxSkinSig",
    "lastProbeMeshSig",
    "lastHudSig",
    "maxDpr:",
    "ecoHandBridge.buildDrawItems",
  ]) {
    assert.ok(mainJs.includes(token), `src/main.js debe incluir ${token}`);
  }
  assert.match(indexHtml, /\.\/src\/main\.js\?v=2026122\d(?:mpro|ec)\d+/, "index.html debe cargar main.js con versión anti-caché");
  assert.match(indexHtml, /id="sl-tilt"[^>]*min="-75"[^>]*max="75"/, "Contrato TAB-06 #sl-tilt intacto");
  assert.match(indexHtml, /id="sl-depth"[^>]*min="4"[^>]*max="28"/, "Contrato TAB-06 #sl-depth intacto");
});

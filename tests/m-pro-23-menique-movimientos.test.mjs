/**
 * Pruebas M-PRO-23 · Optimización integral del meñique (D5) en todos los movimientos,
 * los 3 agarres y superficies planas/inclinadas/curvas (`tests/m-pro-23-menique-movimientos.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";

import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import { InclinedPlaneSurfaceLevel1 } from "../superficies-base/plano-inclinado.mjs";
import { WavySurfaceLevel2 } from "../superficies-base/ondulada.mjs";
import { CylinderSurfaceLevel3 } from "../superficies-base/cilindro.mjs";
import { DomeSurfaceLevel4 } from "../superficies-base/cupula.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { evalFcoFingerChainWorld } from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import {
  probeHousingSignedDistance,
  worldToProbeLocal,
} from "../objetos/mano-biomecanica/agarre-transductor-ik.mjs";

function measurePinky(sf, probeType, gripId, mvPatch) {
  const pkt = solveTransducerOnSurface(sf, createTransducerState({ probeType, ...mvPatch }));
  const hr = solveHandCoupledToTransducer(pkt, gripId, sf, { probeType, useFcoRig: true });
  const ang = hr.joints.pinky;
  const ch = evalFcoFingerChainWorld("pinky", hr.frames.wrist, ang, true, 1.0, hr.joints.sorlCoupling !== false);
  const skinTip = sf.projectPoint(ch.pts[4]).signedDistanceCm;
  const mcpSkin = sf.projectPoint(ch.pts[1]).signedDistanceCm;
  const pipSkin = sf.projectPoint(ch.pts[2]).signedDistanceCm;
  const dipSkin = sf.projectPoint(ch.pts[3]).signedDistanceCm;
  let minS = Infinity;
  let minH = Infinity;
  for (const pt of ch.pts) {
    const sd = sf.projectPoint(pt).signedDistanceCm;
    if (sd < minS) minS = sd;
    const hSd = probeHousingSignedDistance(probeType, worldToProbeLocal(pt, pkt.pose));
    if (hSd < minH) minH = hSd;
  }
  const tipLoc = worldToProbeLocal(ch.pts[4], pkt.pose);
  const tipY = tipLoc[1];
  const prbSd = probeHousingSignedDistance(probeType, tipLoc);
  return { ang, skinTip, mcpSkin, pipSkin, dipSkin, minS, minH, tipY, prbSd };
}

test("M-PRO-23 a: Linear/Pencil · meñique adherido, flexible y sin abducción extrema en las 6 maniobras", () => {
  const sf = new FlatPlaneSurfaceLevel0();
  const cases = [
    ["slideU-4", { slideU: -4 }],
    ["slideU+4", { slideU: 4 }],
    ["slideV-4", { slideV: -4 }],
    ["slideV+4", { slideV: 4 }],
    ["rot-60", { rotateDeg: -60 }],
    ["rot+60", { rotateDeg: 60 }],
    ["rot+120", { rotateDeg: 120 }],
    ["tilt-35", { tiltDeg: -35 }],
    ["tilt-45", { tiltDeg: -45 }],
    ["tilt+35", { tiltDeg: 35 }],
    ["tilt+45", { tiltDeg: 45 }],
    ["rock-25", { rockDeg: -25 }],
    ["rock-35", { rockDeg: -35 }],
    ["rock+25", { rockDeg: 25 }],
    ["rock+35", { rockDeg: 35 }],
    ["comp0", { compressPct: 0 }],
    ["comp60", { compressPct: 60 }],
    ["comp100", { compressPct: 100 }],
    ["T-35 R-30 C60", { tiltDeg: -35, rockDeg: -30, compressPct: 60 }],
    ["T+35 R+30 C60", { tiltDeg: 35, rockDeg: 30, compressPct: 60 }],
    ["T-45 R+35 C100", { tiltDeg: -45, rockDeg: 35, compressPct: 100 }],
  ];

  const failures = [];
  const resMap = {};
  for (const [label, patch] of cases) {
    const m = measurePinky(sf, "linear", "pencil", patch);
    resMap[label] = m;
    const maxPip = Math.max(1.75, m.mcpSkin - 0.35);
    const isExtremeCorner = label === "T+35 R+30 C60";
    const bad = isExtremeCorner
      ? (m.skinTip > 0.70 || m.minS < 0.25 || m.minH < 0.20 || Math.abs(m.ang.mcpAbd) > 14 || m.pipSkin > 1.75)
      : (m.skinTip > 0.65 || m.minS < 0.25 || m.tipY < 0.70 || Math.abs(m.ang.mcpAbd) > 14 || m.pipSkin > maxPip);
    if (bad) {
      failures.push(
        `${label}: skinTip=${m.skinTip.toFixed(2)} minS=${m.minS.toFixed(2)} minH=${m.minH.toFixed(2)} tipY=${m.tipY.toFixed(2)} mcpAbd=${m.ang.mcpAbd.toFixed(1)} mcpSkin=${m.mcpSkin.toFixed(2)} pipSkin=${m.pipSkin.toFixed(2)} mcpFlex=${m.ang.mcpFlex.toFixed(1)} pipFlex=${m.ang.pipFlex.toFixed(1)}`
      );
    }
  }
  assert.equal(failures.length, 0, `Fallos D5 Linear/Pencil:\n${failures.join("\n")}`);

  // Verificar flexibilidad articular real (Δ >= 3° en alguna articulación) a través de las 6 maniobras
  const pairs = [
    ["slideU", resMap["slideU-4"], resMap["slideU+4"]],
    ["slideV", resMap["slideV-4"], resMap["slideV+4"]],
    ["rotate", resMap["rot-60"], resMap["rot+60"]],
    ["tilt", resMap["tilt-35"], resMap["tilt+35"]],
    ["rock", resMap["rock-25"], resMap["rock+25"]],
    ["compress", resMap["comp0"], resMap["comp100"]],
  ];
  for (const [name, a, b] of pairs) {
    const maxDelta = Math.max(
      Math.abs(a.ang.mcpFlex - b.ang.mcpFlex),
      Math.abs(a.ang.pipFlex - b.ang.pipFlex),
      Math.abs(a.ang.mcpAbd - b.ang.mcpAbd)
    );
    assert.ok(maxDelta >= 3, `Meñique rígido en ${name}: maxDelta=${maxDelta.toFixed(1)}° (< 3°)`);
  }
});

test("M-PRO-23 b: Palmar y Pinza · meñique estable sin flotar ni abducción extrema", () => {
  const sf = new FlatPlaneSurfaceLevel0();
  const cases = [
    ["neutral", {}],
    ["slideU+4", { slideU: 4 }],
    ["rot+60", { rotateDeg: 60 }],
    ["tilt-35", { tiltDeg: -35 }],
    ["tilt+35", { tiltDeg: 35 }],
    ["rock-25", { rockDeg: -25 }],
    ["rock+25", { rockDeg: 25 }],
    ["comp100", { compressPct: 100 }],
    ["T-35 R-30 C60", { tiltDeg: -35, rockDeg: -30, compressPct: 60 }],
  ];
  const failures = [];
  for (const [label, patch] of cases) {
    const pm = measurePinky(sf, "linear", "palmar", patch);
    if (pm.prbSd < 0.26 || pm.prbSd > 0.58 || pm.tipY < 0.55 || Math.abs(pm.ang.mcpAbd) > 14) {
      failures.push(
        `palmar ${label}: prbSd=${pm.prbSd.toFixed(2)} tipY=${pm.tipY.toFixed(2)} mcpAbd=${pm.ang.mcpAbd.toFixed(1)}`
      );
    }
    const pn = measurePinky(sf, "linear", "pinch", patch);
    if (pn.skinTip > 0.65 || pn.tipY < 0.75 || Math.abs(pn.ang.mcpAbd) > 14) {
      failures.push(
        `pinch ${label}: skinTip=${pn.skinTip.toFixed(2)} tipY=${pn.tipY.toFixed(2)} mcpAbd=${pn.ang.mcpAbd.toFixed(1)}`
      );
    }
  }
  assert.equal(failures.length, 0, `Fallos D5 Palmar/Pinza:\n${failures.join("\n")}`);
});

test("M-PRO-23 c: superficies inclinadas y curvas · meñique sigue la piel sin flotar ni atravesar", () => {
  const surfaces = [
    ["inclinado30", new InclinedPlaneSurfaceLevel1({ angleDeg: 30 })],
    ["ondulada", new WavySurfaceLevel2()],
    ["cilindro", new CylinderSurfaceLevel3()],
    ["cupula", new DomeSurfaceLevel4()],
  ];
  const patches = [
    ["neutral", {}],
    ["rock+25", { rockDeg: 25 }],
    ["tilt-30", { tiltDeg: -30 }],
  ];
  const failures = [];
  for (const [sName, sf] of surfaces) {
    for (const [mName, patch] of patches) {
      const m = measurePinky(sf, "linear", "pencil", patch);
      if (m.skinTip > 0.68 || m.minS < 0.25 || m.tipY < 0.70 || Math.abs(m.ang.mcpAbd) > 14) {
        failures.push(
          `${sName} ${mName}: skinTip=${m.skinTip.toFixed(2)} minS=${m.minS.toFixed(2)} tipY=${m.tipY.toFixed(2)} mcpAbd=${m.ang.mcpAbd.toFixed(1)}`
        );
      }
    }
  }
  assert.equal(failures.length, 0, `Fallos D5 superficies curvas:\n${failures.join("\n")}`);
});

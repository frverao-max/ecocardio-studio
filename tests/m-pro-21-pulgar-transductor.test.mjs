/**
 * Pruebas M-PRO-21 · 1.er Metacarpiano unido al Trapecio y Pulgar siempre pegado
 * al transductor en todas las maniobras simples y combinadas
 * (`tests/m-pro-21-pulgar-transductor.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import { createTransducerState, solveTransducerOnSurface } from "../objetos/transductor/cinematica-se3.mjs";
import { solveHandCoupledToTransducer, solveIsolatedArmHandFK } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
  computeFcoInternalSkeleton,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import {
  probeHousingSignedDistance,
  worldToProbeLocal,
} from "../objetos/mano-biomecanica/agarre-transductor-ik.mjs";

const FCO_BIN_PATH = path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin");
const parsedFco = parseFcoHandBinary(fs.readFileSync(FCO_BIN_PATH));

const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test("M-PRO-21 a: 1.er metacarpiano conectado al Trapecio (<= 0.65 cm, antes 5.01 cm)", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const skIso = computeFcoInternalSkeleton(fk, { handedness: "right" });
  const trapIso = skIso.carpals[4]; // Trapecio
  const cmcIso = skIso.fingers.find((f) => f.id === "thumb").joints[0];
  const dIso = dist3(trapIso, cmcIso);
  assert.ok(dIso <= 0.65, `brecha aislada trapecio->1.er MC excesiva: ${dIso.toFixed(3)} cm`);

  const sf = new FlatPlaneSurfaceLevel0();
  for (const probeType of ["linear", "phased", "curvilinear"]) {
    for (const grip of ["pencil", "palmar", "pinch"]) {
      const tx = createTransducerState({ probeType, compressPct: 12 });
      const pkt = solveTransducerOnSurface(sf, tx);
      const hr = solveHandCoupledToTransducer(pkt, grip, sf, { handedness: "right", probeType, useFcoRig: true });
      const sk = computeFcoInternalSkeleton(hr, { handedness: "right", probePose: pkt.pose, probeType, surfaceField: sf });
      const trap = sk.carpals[4];
      const th = sk.fingers.find((f) => f.id === "thumb");
      assert.equal(th.joints.length, 4, "pulgar debe conservar 4 articulaciones [CMC, MCP, IP, TIP]");
      const d = dist3(trap, th.joints[0]);
      assert.ok(d <= 0.65, `${probeType}/${grip}: brecha trapecio->1.er MC excesiva: ${d.toFixed(3)} cm`);
      const mcLen = dist3(th.joints[0], th.joints[1]);
      assert.ok(mcLen >= 3.8 && mcLen <= 5.4, `${probeType}/${grip}: longitud 1.er MC fuera de rango: ${mcLen.toFixed(2)} cm`);
    }
  }
});

test("M-PRO-21 b: piel real del pulgar pegada a la carcasa en neutro (<= 0.16 cm con push-out y <= 5 verts sin push-out)", () => {
  const sf = new FlatPlaneSurfaceLevel0();
  const skin = createFcoHandSkinInstance(parsedFco);

  for (const grip of ["pencil", "palmar", "pinch"]) {
    const tx = createTransducerState({ probeType: "linear", compressPct: 12 });
    const pkt = solveTransducerOnSurface(sf, tx);
    const hr = solveHandCoupledToTransducer(pkt, grip, sf, { handedness: "right", probeType: "linear", useFcoRig: true });

    const meshPush = skin.updatePose(hr, { handedness: "right", probePose: pkt.pose, probeType: "linear", surfaceField: sf });
    let minThSd = Infinity;
    for (let i = 0; i < parsedFco.regions.length; i++) {
      if (parsedFco.regions[i] !== 0) continue;
      const p = [meshPush.positions[i * 3], meshPush.positions[i * 3 + 1], meshPush.positions[i * 3 + 2]];
      const sd = probeHousingSignedDistance("linear", worldToProbeLocal(p, pkt.pose));
      if (sd < minThSd) minThSd = sd;
    }
    assert.ok(minThSd <= 0.16, `linear/${grip}: piel del pulgar separada (${minThSd.toFixed(3)} cm > 0.16)`);

    // Sin push-out
    const skinRaw = createFcoHandSkinInstance(parsedFco);
    const meshRaw = skinRaw.updatePose(hr, { handedness: "right" });
    let negVerts = 0;
    for (let i = 0; i < parsedFco.points; i++) {
      const p = [meshRaw.positions[i * 3], meshRaw.positions[i * 3 + 1], meshRaw.positions[i * 3 + 2]];
      if (probeHousingSignedDistance("linear", worldToProbeLocal(p, pkt.pose)) < 0) negVerts++;
    }
    assert.ok(negVerts <= 5, `linear/${grip}: ${negVerts} vértices penetran la sonda sin push-out`);
  }
});

test("M-PRO-21 c: barrido 162 combinaciones (3 sondas × 3 agarres × Tilt × Rock × Compress) — 0 pulgares despegados", () => {
  const sf = new FlatPlaneSurfaceLevel0();
  const failures = [];

  for (const probeType of ["linear", "phased", "curvilinear"]) {
    for (const grip of ["pencil", "palmar", "pinch"]) {
      for (const tiltDeg of [-45, 0, 45]) {
        for (const rockDeg of [-35, 0, 35]) {
          for (const compressPct of [12, 100]) {
            const tx = createTransducerState({ probeType, tiltDeg, rockDeg, compressPct });
            const pkt = solveTransducerOnSurface(sf, tx);
            const hr = solveHandCoupledToTransducer(pkt, grip, sf, { handedness: "right", probeType, useFcoRig: true });
            const sk = computeFcoInternalSkeleton(hr, { handedness: "right", probePose: pkt.pose, probeType, surfaceField: sf });
            const th = sk.fingers.find((f) => f.id === "thumb");
            const tipLoc = worldToProbeLocal(th.joints[3], pkt.pose);
            const thSd = probeHousingSignedDistance(probeType, tipLoc);
            const thC = hr.gripContacts.find((c) => c.fingerId === "thumb");
            const wfLoc = worldToProbeLocal(hr.frames.wrist.origin, pkt.pose);
            // Radio físico respecto del centro de agarre [0,0,-3.3]: evita comprobar wfLoc.z imposible bajo Tilt=-45°
            const pivotR = Math.hypot(wfLoc[0], wfLoc[1], wfLoc[2] - (-3.3));

            let minS = Infinity;
            for (const f of sk.fingers) {
              for (const p of f.joints) {
                const s = sf.projectPoint(p).signedDistanceCm;
                if (s < minS) minS = s;
              }
            }

            if (thSd > 0.68 || !thC?.touching || tipLoc[1] > -0.50 || pivotR > 11.5 || minS < 0.25) {
              failures.push(
                `${probeType.slice(0, 3)}/${grip.slice(0, 3)} T=${tiltDeg} R=${rockDeg} C=${compressPct}: thSd=${thSd.toFixed(2)} touch=${thC?.touching} tipY=${tipLoc[1].toFixed(2)} pivR=${pivotR.toFixed(2)} minS=${minS.toFixed(2)}`
              );
            }
          }
        }
      }
    }
  }

  assert.equal(
    failures.length,
    0,
    `${failures.length}/162 combinaciones con pulgar/muñeca fuera de tolerancia:\n` + failures.slice(0, 20).join("\n")
  );
});

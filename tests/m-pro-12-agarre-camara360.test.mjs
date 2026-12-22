/**
 * Pruebas M-PRO-12 (`tests/m-pro-12-agarre-camara360.test.mjs`).
 *
 * Verifica las 3 correcciones críticas de las Fotos 2 y 3:
 *   a) 0 penetraciones en palma, metacarpianos y TODAS las falanges en 3 sondas × 3 agarres.
 *   b) Orientación anatómica real de la palma mirando hacia la sonda (`palmDot > 0.35`),
 *      oposición real C-grip en lápiz (`D1, D2, D3` tocando carcasa) y `D4/D5` anclados en piel fuera de huella.
 *   c) Modo práctica sin antebrazo (`showArm: false`): 0 piezas de antebrazo/cúbito/radio/membrana/eje.
 *   d) Cámara orbital libre 360° por cuaterniones sin gimbal lock ni tope vertical.
 */

import test from "node:test";
import assert from "node:assert/strict";

import { solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import {
  probeHousingSignedDistance,
  worldToProbeLocal,
  probeLocalToWorld,
} from "../objetos/mano-biomecanica/agarre-transductor-ik.mjs";
import { createTransducerState, solveTransducerOnSurface } from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import { dot3, sub3, norm3 } from "../superficies-base/surface-contract.mjs";
import {
  quatFromYawPitch,
  orbitQuaternion,
  rotateVecByQuat,
} from "../laboratorio-basico/paletas-y-atajos.mjs";

test("M-PRO-12 a) 0 penetraciones en palma, metacarpianos y todas las falanges (3 sondas × 3 agarres)", () => {
  const plane0 = new FlatPlaneSurfaceLevel0();
  for (const probeType of ["linear", "phased", "curvilinear"]) {
    const cp = solveTransducerOnSurface(
      plane0,
      createTransducerState({ probeType, compressPct: 12 }),
      PROBE_SPECS[probeType]
    );
    for (const gripId of ["pencil", "palmar", "pinch"]) {
      const h = solveHandCoupledToTransducer(cp, gripId, plane0, { probeType });
      let minSkelSd = Infinity;
      let worstBone = "";
      let minSkinSd = Infinity;

      const check = (label, pt) => {
        const hSd = probeHousingSignedDistance(probeType, worldToProbeLocal(pt, cp.pose));
        if (hSd < minSkelSd) {
          minSkelSd = hSd;
          worstBone = label;
        }
        const sSd = plane0.projectPoint(pt).signedDistanceCm;
        if (sSd < minSkinSd) minSkinSd = sSd;
      };

      check("wrist", h.frames.wrist.origin);
      check("palmCenter", h.palmCenter);
      check("thenar", h.thenarCenter);
      check("hypothenar", h.hypothenarCenter);
      for (const [fk, f] of Object.entries(h.fingers)) {
        for (const j of f.joints) check(`${fk}.${j.name}`, j.pos);
        for (let bi = 0; bi < f.bones.length; bi++) {
          const b = f.bones[bi];
          for (const t of [0.25, 0.5, 0.75]) {
            check(`${fk}.b${bi}@${t}`, [
              b.a[0] + (b.b[0] - b.a[0]) * t,
              b.a[1] + (b.b[1] - b.a[1]) * t,
              b.a[2] + (b.b[2] - b.a[2]) * t,
            ]);
          }
        }
      }

      assert.ok(
        minSkelSd >= -0.05,
        `${probeType}/${gripId}: penetración ósea en ${worstBone} (${minSkelSd.toFixed(3)} cm)`
      );
      assert.ok(
        minSkinSd >= 0.25,
        `${probeType}/${gripId}: penetración cutánea (${minSkinSd.toFixed(3)} cm)`
      );
    }
  }
});

test("M-PRO-12 b) Palma mirando hacia la sonda, oposición C-grip en lápiz y D4/D5 anclados fuera de la huella", () => {
  const plane0 = new FlatPlaneSurfaceLevel0();
  for (const probeType of ["linear", "phased", "curvilinear"]) {
    const cp = solveTransducerOnSurface(
      plane0,
      createTransducerState({ probeType, compressPct: 12 }),
      PROBE_SPECS[probeType]
    );
    const h = solveHandCoupledToTransducer(cp, "pencil", plane0, { probeType });
    const toProbe = norm3(sub3(probeLocalToWorld([0, 0, -3.2], cp.pose), h.palmCenter));
    const palmDot = dot3(h.frames.wrist.z, toProbe);
    assert.ok(palmDot > 0.35, `${probeType}: palma no mira a la sonda (palmDot=${palmDot.toFixed(2)})`);

    for (const fk of ["thumb", "index", "middle"]) {
      const c = h.gripContacts.find((x) => x.fingerId === fk);
      assert.ok(c.touching, `${probeType}/pencil/${fk} debe tocar la carcasa (hSd=${c.housingSignedDistCm})`);
      assert.ok(c.housingSignedDistCm < 1.2, `${probeType}/pencil/${fk} lejos (${c.housingSignedDistCm} cm)`);
      assert.ok(c.minChainHousingSdCm >= -0.05, `${probeType}/pencil/${fk} atraviesa carcasa (${c.minChainHousingSdCm})`);
    }
    for (const fk of ["ring", "pinky"]) {
      const c = h.gripContacts.find((x) => x.fingerId === fk);
      assert.equal(c.role, "skin_anchor");
      assert.ok(c.housingSignedDistCm > 0.7, `${probeType}/pencil/${fk} debe quedar fuera de la huella (${c.housingSignedDistCm})`);
      assert.ok(c.skinSignedDistCm <= 1.2, `${probeType}/pencil/${fk} debe descansar sobre la piel (${c.skinSignedDistCm})`);
    }
  }
});

test("M-PRO-12 c) Modo práctica sin antebrazo (showArm: false) omite radio, cúbito, membrana y eje prono-sup", () => {
  const plane0 = new FlatPlaneSurfaceLevel0();
  const cp = solveTransducerOnSurface(
    plane0,
    createTransducerState({ probeType: "linear", compressPct: 12 }),
    PROBE_SPECS.linear
  );
  const h = solveHandCoupledToTransducer(cp, "pencil", plane0, { probeType: "linear" });
  const items = buildHandBiomechanicsDrawItems(h, {
    visualMode: "hybrid",
    showArm: false,
    showUpperArm: false,
    layers: { bones: true, joints: true, ligaments: true, tendons: true, softTissues: true, skin: true, skinTranslucent: true },
  });

  const ids = items.map((it) => it.id);
  for (const forbidden of [
    "hand_bone_radius",
    "hand_bone_ulna",
    "hand_organic_forearm",
    "hand_prono_axis",
    "joint_elbow",
    "joint_shoulder",
    "netter_interosseous_membrane",
  ]) {
    assert.ok(!ids.includes(forbidden), `No debería emitirse ${forbidden} cuando showArm=false`);
  }
  assert.ok(ids.includes("hand_bones_main"), "Debe conservar huesos de carpo/mano/dedos");
  assert.ok(ids.includes("joint_wrist"), "Debe conservar articulación de muñeca");
});

test("M-PRO-12 d) Cámara orbital libre 360° por cuaterniones (sin tope vertical ni gimbal lock)", () => {
  const yaw = 0.58;
  const pitch = 0.44;
  const d = 22.0;
  const q0 = quatFromYawPitch(yaw, pitch);
  const off0 = rotateVecByQuat([0, 0, d], q0);
  const expected = [
    d * Math.cos(pitch) * Math.sin(yaw),
    d * Math.sin(pitch),
    d * Math.cos(pitch) * Math.cos(yaw),
  ];
  assert.ok(Math.hypot(off0[0] - expected[0], off0[1] - expected[1], off0[2] - expected[2]) < 1e-4);

  // Arrastre vertical continuo pasando por 90°, 180°, 270° y 360° sin bloqueo ni NaN
  let q = quatFromYawPitch(0, 0);
  let sawUnderside = false;
  let sawInvertedUp = false;
  const stepDy = 25; // 0.2 rad ≈ 11.46° por paso -> 32 pasos ≈ 366°
  for (let i = 0; i < 36; i++) {
    q = orbitQuaternion(q, 0, stepDy, 0.008);
    const len = Math.hypot(q[0], q[1], q[2], q[3]);
    assert.ok(Number.isFinite(len) && Math.abs(len - 1) < 1e-5, `cuaternión no unitario en paso ${i}: ${len}`);
    const eye = rotateVecByQuat([0, 0, d], q);
    const up = rotateVecByQuat([0, 1, 0], q);
    if (eye[1] < -d * 0.5) sawUnderside = true;
    if (up[1] < -0.5) sawInvertedUp = true;
  }
  assert.ok(sawUnderside, "La cámara debe poder bajar por debajo del plano (eye.y < 0)");
  assert.ok(sawInvertedUp, "La cámara debe permitir giro libre 360° invertido (up.y < 0)");
});

test("M-PRO-12b) Teclas físicas Q/W/E/R/T/H/Y conectadas al dock táctil y sin recorte pitch en scrub", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const js = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  assert.ok(js.includes("DOCK_KEY_TO_MODE"), "Falta mapeo DOCK_KEY_TO_MODE para Q/W/E/R/T/H/Y");
  assert.ok(js.includes("TOUCH_MODE_TO_MECH_KEY"), "Falta mapeo TOUCH_MODE_TO_MECH_KEY para flechas");
  assert.ok(js.includes("setTouchMode(dockMode)"), "keydown debe llamar setTouchMode(dockMode)");
  assert.ok(!js.includes("Math.max(-1.42"), "No debe quedar recorte vertical de pitch en lab-basico.js");
});

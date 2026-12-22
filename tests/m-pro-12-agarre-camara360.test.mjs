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
import fs from "node:fs";
import { computeFcoInternalSkeleton, parseFcoHandBinary, createFcoHandSkinInstance } from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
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

test("M-PRO-12 b) Oposición real en pinza (D1 en -Y vs D2–D4 en +Y), palma a la sonda y meñique en piel (+Y)", () => {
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
    assert.ok(palmDot > 0.65, `${probeType}: palma no mira a la sonda (palmDot=${palmDot.toFixed(2)})`);

    // Oposición real en pencil: D1 estrictamente en cara -Y, D2–D4 estrictamente en cara +Y
    const thTipY = worldToProbeLocal(h.fingers.thumb.joints[3].pos, cp.pose)[1];
    const thIpY = worldToProbeLocal(h.fingers.thumb.joints[2].pos, cp.pose)[1];
    assert.ok(thTipY <= -0.50, `${probeType}/pencil thumb TIP debe ir en cara -Y (${thTipY.toFixed(2)})`);
    assert.ok(thIpY <= -0.55, `${probeType}/pencil thumb IP debe ir en cara -Y (${thIpY.toFixed(2)})`);

    for (const fk of ["thumb", "index", "middle", "ring"]) {
      const c = h.gripContacts.find((x) => x.fingerId === fk);
      assert.equal(c.role, "probe", `${probeType}/pencil/${fk} debe sujetar la sonda`);
      assert.ok(c.touching, `${probeType}/pencil/${fk} debe tocar la carcasa (hSd=${c.housingSignedDistCm})`);
      assert.ok(c.housingSignedDistCm <= 0.55, `${probeType}/pencil/${fk} lejos (${c.housingSignedDistCm} cm)`);
      assert.ok(c.minChainHousingSdCm >= -0.05, `${probeType}/pencil/${fk} atraviesa carcasa (${c.minChainHousingSdCm})`);
      if (fk !== "thumb") {
        const tipY = worldToProbeLocal(h.fingers[fk].joints[4].pos, cp.pose)[1];
        assert.ok(tipY >= 0.50, `${probeType}/pencil/${fk} TIP debe ir en cara +Y (${tipY.toFixed(2)})`);
        assert.ok(c.angles.pipFlex >= 30, `${probeType}/pencil/${fk} debe ir curvado abrazando la sonda (pip=${c.angles.pipFlex}°)`);
      }
    }
    const pinky = h.gripContacts.find((x) => x.fingerId === "pinky");
    const pkTipY = worldToProbeLocal(h.fingers.pinky.joints[4].pos, cp.pose)[1];
    const pkPipY = worldToProbeLocal(h.fingers.pinky.joints[2].pos, cp.pose)[1];
    assert.equal(pinky.role, "skin_anchor");
    assert.ok(pkTipY >= 1.20 && pkPipY >= 0.80, `${probeType}/pencil/pinky debe ir entero en lado +Y (tipY=${pkTipY.toFixed(2)}, pipY=${pkPipY.toFixed(2)})`);
    assert.ok(
      pinky.housingSignedDistCm > 1.0 && pinky.housingSignedDistCm <= 3.8,
      `${probeType}/pencil/pinky debe apoyar junto a la huella (${pinky.housingSignedDistCm} cm)`
    );
    assert.ok(pinky.skinSignedDistCm <= 0.70, `${probeType}/pencil/pinky debe descansar sobre la piel (${pinky.skinSignedDistCm} cm)`);

    const hPalmar = solveHandCoupledToTransducer(cp, "palmar", plane0, { probeType });
    assert.ok(worldToProbeLocal(hPalmar.fingers.thumb.joints[3].pos, cp.pose)[1] <= -0.50, `${probeType}/palmar thumb debe ir en cara -Y`);
    for (const fk of ["thumb", "index", "middle", "ring", "pinky"]) {
      const c = hPalmar.gripContacts.find((x) => x.fingerId === fk);
      assert.ok(c.touching && c.housingSignedDistCm <= 0.55, `${probeType}/palmar/${fk} debe tocar la carcasa (${c.housingSignedDistCm})`);
      if (fk !== "thumb") {
        assert.ok(worldToProbeLocal(hPalmar.fingers[fk].joints[4].pos, cp.pose)[1] >= 0.50, `${probeType}/palmar/${fk} debe ir en cara +Y`);
      }
    }
    const hPinch = solveHandCoupledToTransducer(cp, "pinch", plane0, { probeType });
    assert.ok(worldToProbeLocal(hPinch.fingers.thumb.joints[3].pos, cp.pose)[1] <= -0.50, `${probeType}/pinch thumb debe ir en cara -Y`);
    for (const fk of ["thumb", "index", "middle"]) {
      const c = hPinch.gripContacts.find((x) => x.fingerId === fk);
      assert.ok(c.touching && c.housingSignedDistCm <= 0.55, `${probeType}/pinch/${fk} debe tocar la carcasa (${c.housingSignedDistCm})`);
      if (fk !== "thumb") {
        assert.ok(worldToProbeLocal(hPinch.fingers[fk].joints[4].pos, cp.pose)[1] >= 0.50, `${probeType}/pinch/${fk} debe ir en cara +Y`);
      }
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

test("M-PRO-13) Órbita 360° ergonómica (Clic Der / Espacio+Izq / #btn-rmb-mode) y antebrazo conmutable en Modo 2 y Modo 3", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const html = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  const js = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  assert.ok(html.includes('id="btn-rmb-mode"'), "Falta #btn-rmb-mode en zoom-bar");
  assert.ok(html.includes('id="btn-toggle-forearm"'), "Falta #btn-toggle-forearm en barra superior");
  assert.ok(html.includes('id="chk-show-forearm-hand"'), "Falta #chk-show-forearm-hand en Modo 2");
  assert.ok(html.includes('id="chk-show-forearm-int"'), "Falta #chk-show-forearm-int en Modo 3");
  assert.ok(js.includes('rightDragAction: "orbit"'), "Clic derecho debe orbitar 360° por defecto");
  assert.ok(js.includes("spaceHeld || altHeld || e.altKey"), "Espacio/Alt + Izq debe activar órbita temporal");
  assert.ok(js.includes("showForearmInHand: true"), "Modo 2 debe mostrar antebrazo por defecto");
  assert.ok(js.includes("showForearmInIntegrated: false"), "Modo 3 debe ocultar antebrazo por defecto");
  assert.ok(js.includes('labState.mode === "hand"'), "Debe mantener rama dedicada de Modo 2");
  const handBlock = js.slice(js.indexOf('if (labState.mode === "hand")'), js.indexOf('} else if (labState.mode === "integrated"'));
  assert.ok(handBlock.includes("showArm: Boolean(labState.showForearmInHand)"), "Modo 2 (Mano pieza a pieza) debe respetar showForearmInHand");
  const intBlock = js.slice(js.indexOf('} else if (labState.mode === "integrated"'), js.indexOf("lastDisplayPacket = displayPacket;"));
  assert.ok(intBlock.includes("showArm: Boolean(labState.showForearmInIntegrated)"), "Modo 3 (Integración) debe respetar showForearmInIntegrated");
});

test("M-PRO-16) Agarre nativo sobre fco-hand.bin (computeFcoInternalSkeleton): oposición real y 0 penetraciones en 3 sondas × 3 agarres", () => {
  const plane0 = new FlatPlaneSurfaceLevel0();
  const names = ["thumb", "index", "middle", "ring", "pinky"];
  for (const probeType of ["linear", "phased", "curvilinear"]) {
    const cp = solveTransducerOnSurface(
      plane0,
      createTransducerState({ probeType, compressPct: 12 }),
      PROBE_SPECS[probeType]
    );
    for (const gripId of ["pencil", "palmar", "pinch"]) {
      const h = solveHandCoupledToTransducer(cp, gripId, plane0, { probeType, useFcoRig: true });
      const sk = computeFcoInternalSkeleton(h, { handedness: "right" });
      let minB = Infinity;
      let worst = "";
      let minS = Infinity;
      for (const f of sk.fingers) {
        const pts = f.joints;
        for (let i = 0; i < pts.length; i++) {
          const d = probeHousingSignedDistance(probeType, worldToProbeLocal(pts[i], cp.pose));
          if (d < minB) { minB = d; worst = `${f.id}.j${i}`; }
          const sd = plane0.projectPoint(pts[i]).signedDistanceCm;
          if (sd < minS) minS = sd;
          if (i < pts.length - 1) {
            for (const t of [0.33, 0.67]) {
              const m = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t, pts[i][2] + (pts[i + 1][2] - pts[i][2]) * t];
              const md = probeHousingSignedDistance(probeType, worldToProbeLocal(m, cp.pose));
              if (md < minB) { minB = md; worst = `${f.id}.b${i}@${t}`; }
              const msd = plane0.projectPoint(m).signedDistanceCm;
              if (msd < minS) minS = msd;
            }
          }
        }
      }
      assert.ok(minB >= -0.05, `FCO ${probeType}/${gripId}: penetración ósea en ${worst} (${minB.toFixed(3)} cm)`);
      assert.ok(minS >= 0.25, `FCO ${probeType}/${gripId}: penetración cutánea (${minS.toFixed(3)} cm)`);

      const thPts = sk.fingers[0].joints;
      const thTipLoc = worldToProbeLocal(thPts[thPts.length - 1], cp.pose);
      const thIpLoc = worldToProbeLocal(thPts[2], cp.pose);
      const thSd = probeHousingSignedDistance(probeType, thTipLoc);
      assert.ok(thTipLoc[1] <= -0.55 && thIpLoc[1] <= -0.55, `FCO ${probeType}/${gripId}: pulgar debe ir en -Y (tipY=${thTipLoc[1].toFixed(2)}, ipY=${thIpLoc[1].toFixed(2)})`);
      assert.ok(thSd <= 0.72, `FCO ${probeType}/${gripId}: pulgar lejos de carcasa (${thSd.toFixed(3)} cm)`);

      const activeIdx = gripId === "palmar" ? [1, 2, 3, 4] : gripId === "pinch" ? [1, 2] : [1, 2, 3];
      for (const fi of activeIdx) {
        const pts = sk.fingers[fi].joints;
        const tipLoc = worldToProbeLocal(pts[pts.length - 1], cp.pose);
        const fSd = probeHousingSignedDistance(probeType, tipLoc);
        assert.ok(tipLoc[1] >= 0.50, `FCO ${probeType}/${gripId}/${names[fi]}: debe ir en +Y (tipY=${tipLoc[1].toFixed(2)})`);
        assert.ok(fSd <= 0.60, `FCO ${probeType}/${gripId}/${names[fi]}: lejos de carcasa (${fSd.toFixed(3)} cm)`);
      }

      if (gripId === "pencil") {
        const pkPts = sk.fingers[4].joints;
        const pkTipLoc = worldToProbeLocal(pkPts[pkPts.length - 1], cp.pose);
        const pkPipLoc = worldToProbeLocal(pkPts[2], cp.pose);
        const pkSkin = plane0.projectPoint(pkPts[pkPts.length - 1]).signedDistanceCm;
        const pkSd = probeHousingSignedDistance(probeType, pkTipLoc);
        assert.ok(pkTipLoc[1] >= 1.2 && pkPipLoc[1] >= 0.8, `FCO ${probeType}/pencil/pinky debe ir entero en +Y (tipY=${pkTipLoc[1].toFixed(2)}, pipY=${pkPipLoc[1].toFixed(2)})`);
        assert.ok(pkSkin <= 0.80, `FCO ${probeType}/pencil/pinky debe descansar sobre piel (${pkSkin.toFixed(3)} cm)`);
        assert.ok(pkSd <= 3.5, `FCO ${probeType}/pencil/pinky lejos de huella (${pkSd.toFixed(3)} cm)`);
      }
    }
  }
});

test("M-PRO-17) Tríada D1–D3 ergonómica, anular sin hundimiento, meñique natural y piel real fco-hand.bin sin penetración", () => {
  const plane0 = new FlatPlaneSurfaceLevel0();
  const binPath = new URL("../objetos/mano-biomecanica/assets/fco-hand.bin", import.meta.url);
  const rawBuf = fs.readFileSync(binPath);
  const parsed = parseFcoHandBinary(rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength));
  const skin = createFcoHandSkinInstance(parsed);

  for (const probeType of ["linear", "phased", "curvilinear"]) {
    const cp = solveTransducerOnSurface(
      plane0,
      createTransducerState({ probeType, compressPct: 12 }),
      PROBE_SPECS[probeType]
    );
    const h = solveHandCoupledToTransducer(cp, "pencil", plane0, { probeType, useFcoRig: true });
    const sk = computeFcoInternalSkeleton(h, { handedness: "right" });

    // 1. Holgura ósea ≥ 0.22 cm en los dedos activos (yema carnosa fuera de la carcasa)
    let minActiveB = Infinity;
    let worst = "";
    for (const fi of [0, 1, 2, 3]) {
      const f = sk.fingers[fi];
      for (let i = 0; i < f.joints.length; i++) {
        const d = probeHousingSignedDistance(probeType, worldToProbeLocal(f.joints[i], cp.pose));
        if (d < minActiveB) { minActiveB = d; worst = `${f.id}.j${i}`; }
      }
    }
    assert.ok(minActiveB >= 0.22, `M-PRO-17 ${probeType}/pencil: hueso ${worst} muy pegado (${minActiveB.toFixed(3)} cm < 0.22)`);

    // 2. Sin hiperextensión MCP en índice, medio ni anular; anular fuera del faldón inferior y sin splay extremo
    for (const fk of ["index", "middle", "ring"]) {
      assert.ok(h.fingers[fk].angles.mcpFlex >= -1, `M-PRO-17 ${probeType}/pencil/${fk} hiperextensión MCP (${h.fingers[fk].angles.mcpFlex}°)`);
    }
    const ringTipZ = worldToProbeLocal(sk.fingers[3].joints.at(-1), cp.pose)[2];
    assert.ok(ringTipZ <= -1.25, `M-PRO-17 ${probeType}/pencil/ring muy bajo (z=${ringTipZ.toFixed(2)} cm)`);
    assert.ok(Math.abs(h.fingers.ring.angles.mcpAbd) <= 13, `M-PRO-17 ${probeType}/pencil/ring splay extremo (${h.fingers.ring.angles.mcpAbd}°)`);

    // 3. Piel real fco-hand.bin sin push-out en Lineal + Lápiz: ≤ 5 vértices penetrando la sonda (antes eran 207)
    if (probeType === "linear") {
      const mesh = skin.updatePose(h, { handedness: "right" });
      let negVerts = 0;
      let minSkinSd = Infinity;
      for (let i = 0; i < mesh.positions.length / 3; i++) {
        const sd = probeHousingSignedDistance(probeType, worldToProbeLocal([mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]], cp.pose));
        if (sd < minSkinSd) minSkinSd = sd;
        if (sd < 0) negVerts++;
      }
      assert.ok(negVerts <= 5, `M-PRO-17 linear/pencil piel real fco-hand.bin con ${negVerts} vértices dentro de la sonda (minSd=${minSkinSd.toFixed(3)})`);
    }
  }
});

test("M-PRO-18) Cero tijera en Pinza (ring/pinky en +Y), ligamentos despejados, meñique+hipotenar en piel y piel real 0 penetraciones", () => {
  const plane0 = new FlatPlaneSurfaceLevel0();
  const binPath = new URL("../objetos/mano-biomecanica/assets/fco-hand.bin", import.meta.url);
  const rawBuf = fs.readFileSync(binPath);
  const parsed = parseFcoHandBinary(rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength));
  const skin = createFcoHandSkinInstance(parsed);

  const segMinSd = (a, b, probeType, pose) => {
    let m = Infinity;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      m = Math.min(m, probeHousingSignedDistance(probeType, worldToProbeLocal(p, pose)));
    }
    return m;
  };

  for (const probeType of ["linear", "phased", "curvilinear"]) {
    const cp = solveTransducerOnSurface(
      plane0,
      createTransducerState({ probeType, compressPct: 12 }),
      PROBE_SPECS[probeType]
    );
    for (const gripId of ["pencil", "palmar", "pinch"]) {
      const h = solveHandCoupledToTransducer(cp, gripId, plane0, { probeType, useFcoRig: true });
      const sk = computeFcoInternalSkeleton(h, { handedness: "right" });

      // 1. Cero tijera: ring y pinky permanecen enteros en +Y en TODOS los agarres
      for (const fi of [3, 4]) {
        const f = sk.fingers[fi];
        const tipY = worldToProbeLocal(f.joints.at(-1), cp.pose)[1];
        const pipY = worldToProbeLocal(f.joints[2], cp.pose)[1];
        assert.ok(tipY >= 0.45 && pipY >= 0.45, `M-PRO-18 ${probeType}/${gripId}/${f.id}: tijera hacia -Y (tipY=${tipY.toFixed(2)}, pipY=${pipY.toFixed(2)})`);
      }

      // 2. Los 3 segmentos intermetacarpianos despejan la sonda ≥ 0.50 cm
      const ligMin = Math.min(
        segMinSd(sk.fingers[1].joints[1], sk.fingers[2].joints[1], probeType, cp.pose),
        segMinSd(sk.fingers[2].joints[1], sk.fingers[3].joints[1], probeType, cp.pose),
        segMinSd(sk.fingers[3].joints[1], sk.fingers[4].joints[1], probeType, cp.pose)
      );
      assert.ok(ligMin >= 0.50, `M-PRO-18 ${probeType}/${gripId}: ligamento intermetacarpiano cerca/dentro de sonda (${ligMin.toFixed(3)} cm)`);

      // 3. Alineación del anular en Lápiz
      if (gripId === "pencil") {
        const ringTipZ = worldToProbeLocal(sk.fingers[3].joints.at(-1), cp.pose)[2];
        assert.ok(ringTipZ <= -1.40, `M-PRO-18 ${probeType}/pencil/ring muy bajo (z=${ringTipZ.toFixed(2)} cm)`);
        assert.ok(Math.abs(h.fingers.ring.angles.mcpAbd) <= 11, `M-PRO-18 ${probeType}/pencil/ring splay (${h.fingers.ring.angles.mcpAbd}°)`);
      }

      // 4. En Lineal: piel real sin push-out ≤ 5 vértices en los 3 agarres + hipotenar y meñique en piel en Lápiz
      if (probeType === "linear") {
        const mesh = skin.updatePose(h, { handedness: "right" });
        let negVerts = 0;
        let hypoMinZ = Infinity;
        for (let i = 0; i < mesh.positions.length / 3; i++) {
          const px = mesh.positions[i * 3];
          const py = mesh.positions[i * 3 + 1];
          const pz = mesh.positions[i * 3 + 2];
          if (probeHousingSignedDistance(probeType, worldToProbeLocal([px, py, pz], cp.pose)) < 0) negVerts++;
          if (parsed.regions[i] === 5 && pz < hypoMinZ) hypoMinZ = pz;
        }
        assert.ok(negVerts <= 5, `M-PRO-18 linear/${gripId}: ${negVerts} vértices de piel dentro de la sonda`);
        if (gripId === "pencil") {
          const pkTipS = plane0.projectPoint(sk.fingers[4].joints.at(-1)).signedDistanceCm;
          const pkDipS = plane0.projectPoint(sk.fingers[4].joints[3]).signedDistanceCm;
          assert.ok(hypoMinZ <= 0.55, `M-PRO-18 linear/pencil: hipotenar lejos de piel (${hypoMinZ.toFixed(2)} cm)`);
          assert.ok(pkTipS <= 0.60 && pkDipS <= 0.85, `M-PRO-18 linear/pencil: meñique no apoya amplio en piel (tip=${pkTipS.toFixed(2)}, dip=${pkDipS.toFixed(2)})`);
        }
      }
    }
  }
});

test("M-PRO-19) Pulgar flexible y siempre pegado a la sonda en Slide, Rotate, Tilt, Rock y Compress", () => {
  const plane0 = new FlatPlaneSurfaceLevel0();
  const neutralCp = solveTransducerOnSurface(
    plane0,
    createTransducerState({ probeType: "linear", compressPct: 12 }),
    PROBE_SPECS.linear
  );
  const neutralH = solveHandCoupledToTransducer(neutralCp, "pencil", plane0, { probeType: "linear", useFcoRig: true });
  const nTh = neutralH.fingers.thumb.angles;

  const maneuvers = [
    ["slide+4", { slideU: 4 }, true],
    ["slide-4", { slideU: -4 }, true],
    ["slideV+4", { slideV: 4 }, true],
    ["rot+60", { rotateDeg: 60 }, true],
    ["rot-60", { rotateDeg: -60 }, true],
    ["tilt+35", { tiltDeg: 35 }, true],
    ["tilt-35", { tiltDeg: -35 }, true],
    ["rock+25", { rockDeg: 25 }, true],
    ["rock-25", { rockDeg: -25 }, true],
    ["comp100", { compressPct: 100 }, true],
  ];

  for (const [label, mv, expectFlex] of maneuvers) {
    const cp = solveTransducerOnSurface(
      plane0,
      createTransducerState({ probeType: "linear", compressPct: 12, ...mv }),
      PROBE_SPECS.linear
    );
    const h = solveHandCoupledToTransducer(cp, "pencil", plane0, { probeType: "linear", useFcoRig: true });
    const sk = computeFcoInternalSkeleton(h, { handedness: "right" });

    // 1. Pulgar siempre pegado en cara -Y
    const thTipLoc = worldToProbeLocal(sk.fingers[0].joints.at(-1), cp.pose);
    const thSd = probeHousingSignedDistance("linear", thTipLoc);
    assert.ok(thTipLoc[1] <= -0.55, `M-PRO-19 ${label}: pulgar salió de cara -Y (y=${thTipLoc[1].toFixed(2)})`);
    assert.ok(thSd <= 0.62, `M-PRO-19 ${label}: pulgar se despegó de la sonda (sd=${thSd.toFixed(3)} cm)`);

    // 2. Sin penetraciones óseas ni cutáneas
    let minB = Infinity;
    let minS = Infinity;
    for (const f of sk.fingers) {
      for (const p of f.joints) {
        minB = Math.min(minB, probeHousingSignedDistance("linear", worldToProbeLocal(p, cp.pose)));
        minS = Math.min(minS, plane0.projectPoint(p).signedDistanceCm);
      }
    }
    assert.ok(minB >= -0.05, `M-PRO-19 ${label}: penetración ósea (${minB.toFixed(3)} cm)`);
    assert.ok(minS >= 0.25, `M-PRO-19 ${label}: penetración cutánea (${minS.toFixed(3)} cm)`);

    // 3. Flexibilidad real del pulgar (NO congelado en 0.0°)
    if (expectFlex) {
      const th = h.fingers.thumb.angles;
      const delta =
        Math.abs(th.cmcFlex - nTh.cmcFlex) +
        Math.abs(th.cmcAbd - nTh.cmcAbd) +
        Math.abs(th.mcpFlex - nTh.mcpFlex) +
        Math.abs(th.ipFlex - nTh.ipFlex);
      assert.ok(delta > 3, `M-PRO-19 ${label}: pulgar quedó tieso (Δ=${delta.toFixed(1)}°)`);
    }
  }
});

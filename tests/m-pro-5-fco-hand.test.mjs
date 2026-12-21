import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
  computeSignedVolume,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import {
  solveIsolatedArmHandFK,
  solveHandCoupledToTransducer,
} from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN_PATH = path.resolve(__dirname, "../objetos/mano-biomecanica/assets/fco-hand.bin");
const parsed = parseFcoHandBinary(fs.readFileSync(BIN_PATH));

test("M-PRO-5 a) parseFcoHandBinary valida integridad, licencia CC-BY-4.0 y dimensiones", () => {
  assert.equal(parsed.points, 29489);
  assert.equal(parsed.faces, 58880);
  assert.match(String(parsed.header?.credit?.license || ""), /CC-BY-4\.0/i);

  let minX = Infinity; let minY = Infinity; let minZ = Infinity;
  let maxX = -Infinity; let maxY = -Infinity; let maxZ = -Infinity;
  for (let i = 0; i < parsed.points * 3; i += 3) {
    const x = parsed.restPositions[i];
    const y = parsed.restPositions[i + 1];
    const z = parsed.restPositions[i + 2];
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z));
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  for (let i = 0; i < parsed.indicesRight.length; i++) {
    assert.ok(parsed.indicesRight[i] < parsed.points);
    assert.ok(parsed.indicesLeft[i] < parsed.points);
  }
  const sizeXcm = (maxX - minX) / 10;
  const sizeYcm = (maxY - minY) / 10;
  const sizeZcm = (maxZ - minZ) / 10;
  assert.ok(sizeXcm > 7.5 && sizeXcm < 9.0, `ancho inesperado: ${sizeXcm}`);
  assert.ok(sizeYcm > 16.5 && sizeYcm < 18.5, `largo inesperado: ${sizeYcm}`);
  assert.ok(sizeZcm > 5.0 && sizeZcm < 6.5, `espesor inesperado: ${sizeZcm}`);
});

test("M-PRO-5 b) Quiralidad y volumen signado positivo para mano derecha e izquierda", () => {
  const skin = createFcoHandSkinInstance(parsed);

  for (const side of ["right", "left"]) {
    const hand = solveIsolatedArmHandFK({ handedness: side });
    const mesh = skin.updatePose(hand, { handedness: side });
    const vol = computeSignedVolume(mesh.positions, mesh.indices);
    assert.ok(vol > 50, `volumen signado inválido para ${side}: ${vol}`);

    const wf = hand.frames.wrist;
    let thumbDotX = 0; let thumbN = 0;
    let midTipDotY = -Infinity;
    for (let i = 0; i < parsed.points; i++) {
      const i3 = i * 3;
      const dx = mesh.positions[i3] - wf.origin[0];
      const dy = mesh.positions[i3 + 1] - wf.origin[1];
      const dz = mesh.positions[i3 + 2] - wf.origin[2];
      const projX = dx * wf.x[0] + dy * wf.x[1] + dz * wf.x[2];
      const projY = dx * wf.y[0] + dy * wf.y[1] + dz * wf.y[2];
      if (parsed.regions[i] === 0) {
        thumbDotX += projX;
        thumbN++;
      } else if (parsed.regions[i] === 2) {
        if (projY > midTipDotY) midTipDotY = projY;
      }
    }
    const meanThumbX = thumbDotX / thumbN;
    if (side === "right") {
      assert.ok(meanThumbX > 2.0, `pulgar derecho debe estar en +X, dio ${meanThumbX}`);
    } else {
      assert.ok(meanThumbX < -2.0, `pulgar izquierdo debe estar en -X, dio ${meanThumbX}`);
    }
    assert.ok(midTipDotY > 12.0, `punta del medio debe apuntar a +Y, dio ${midTipDotY}`);
  }
});

test("M-PRO-5 c) Flexión articula dedos hacia +Z palmar manteniendo fija la muñeca y normales unitarias", () => {
  const skin = createFcoHandSkinInstance(parsed);
  const restHand = solveIsolatedArmHandFK(
    {
      thumb: { cmcFlex: 0, cmcAbd: 20, mcpFlex: 0, ipFlex: 0 },
      index: { mcpFlex: 0, mcpAbd: 0, pipFlex: 0 },
      middle: { mcpFlex: 0, mcpAbd: 0, pipFlex: 0 },
      ring: { mcpFlex: 0, mcpAbd: 0, pipFlex: 0 },
      pinky: { mcpFlex: 0, mcpAbd: 0, pipFlex: 0 },
    },
    { handedness: "right" }
  );
  const restMesh = skin.updatePose(restHand, { handedness: "right" });
  const restPos = new Float32Array(restMesh.positions);

  const flexHand = solveIsolatedArmHandFK(
    {
      thumb: { cmcFlex: 35, cmcAbd: 35, mcpFlex: 25, ipFlex: 30 },
      index: { mcpFlex: 50, mcpAbd: 0, pipFlex: 45 },
      middle: { mcpFlex: 55, mcpAbd: 0, pipFlex: 50 },
      ring: { mcpFlex: 50, mcpAbd: 0, pipFlex: 45 },
      pinky: { mcpFlex: 45, mcpAbd: 0, pipFlex: 40 },
    },
    { handedness: "right" }
  );
  const flexMesh = skin.updatePose(flexHand, { handedness: "right" });
  const wf = restHand.frames.wrist;

  let maxTipPalmarDelta = 0;
  let maxWristDelta = 0;
  for (let i = 0; i < parsed.points; i++) {
    const i3 = i * 3;
    const dx = flexMesh.positions[i3] - restPos[i3];
    const dy = flexMesh.positions[i3 + 1] - restPos[i3 + 1];
    const dz = flexMesh.positions[i3 + 2] - restPos[i3 + 2];
    const dist = Math.hypot(dx, dy, dz);
    if (parsed.restPositions[i3 + 1] < -60) {
      if (dist > maxWristDelta) maxWristDelta = dist;
    } else if (parsed.regions[i] === 2) {
      const palmarDelta = dx * wf.z[0] + dy * wf.z[1] + dz * wf.z[2];
      if (palmarDelta > maxTipPalmarDelta) maxTipPalmarDelta = palmarDelta;
    }
  }
  assert.ok(maxTipPalmarDelta > 2.5, `punta debe desplazarse > 2.5 cm hacia +Z palmar, dio ${maxTipPalmarDelta}`);
  assert.ok(maxWristDelta < 0.05, `muñeca debe permanecer fija (< 0.05 cm), dio ${maxWristDelta}`);

  // Normales unitarias muestreadas
  for (let i = 0; i < parsed.points; i += 97) {
    const i3 = i * 3;
    const nLen = Math.hypot(flexMesh.normals[i3], flexMesh.normals[i3 + 1], flexMesh.normals[i3 + 2]);
    assert.ok(Math.abs(nLen - 1) < 0.01, `normal no unitaria en v=${i}: ${nLen}`);
  }
});

test("M-PRO-5 d) Acople completo 3 sondas × 3 agarres, caché de pose y rendimiento", () => {
  const skin = createFcoHandSkinInstance(parsed);
  const plane0 = new FlatPlaneSurfaceLevel0();
  let lastVer = -1;

  for (const probeType of ["linear", "phased", "curvilinear"]) {
    const cp = solveTransducerOnSurface(
      plane0,
      createTransducerState({ probeType, compressPct: 20, useGel: true }),
      PROBE_SPECS[probeType]
    );
    for (const gripId of ["palmar", "pencil", "pinch"]) {
      const hand = solveHandCoupledToTransducer(cp, gripId, plane0, { probeType });
      const t0 = performance.now();
      const items = buildHandBiomechanicsDrawItems(hand, {
        visualMode: "organic",
        fcoHandSkin: skin,
      });
      const dtMs = performance.now() - t0;
      const fcoItem = items.find((it) => it.id === "hand_fco_skin");
      assert.ok(fcoItem, `falta hand_fco_skin para ${probeType}/${gripId}`);
      assert.ok(fcoItem.mesh._gpuVersion > lastVer, "debe incrementar _gpuVersion al cambiar pose");
      lastVer = fcoItem.mesh._gpuVersion;
      assert.ok(Number.isFinite(fcoItem.mesh.bounds.radius) && fcoItem.mesh.bounds.radius > 5);
      assert.ok(dtMs < 400, `actualización demasiado lenta (${dtMs.toFixed(1)} ms)`);

      // Segunda llamada idéntica: caché debe evitar recálculo
      skin.updatePose(hand);
      assert.equal(fcoItem.mesh._gpuVersion, lastVer);
    }
  }
});

test("M-PRO-5 e) Alineación MCP/muñeca soldada y cero penetraciones en sonda y piel", async () => {
  const { probeHousingSignedDistance, worldToProbeLocal } = await import(
    "../objetos/mano-biomecanica/agarre-transductor-ik.mjs"
  );
  const skin = createFcoHandSkinInstance(parsed);

  // 1. Verificar alineación MCP (centroide volumétrico) y puño soldado al antebrazo incluso con flexión de muñeca +40°
  const fk40 = solveIsolatedArmHandFK({ wristFlexExt: 40 }, { anchorAtWrist: true });
  const fkMesh = skin.updatePose(fk40, { handedness: "right" });
  const skelMcp = fk40.fingers.middle.joints[1].pos;
  let mx = 0; let my = 0; let mz = 0; let mn = 0;
  for (let i = 0; i < parsed.points; i++) {
    const rx = parsed.restPositions[i * 3];
    const ry = parsed.restPositions[i * 3 + 1];
    if (rx > -10 && rx < 2 && ry > 14 && ry < 22) {
      mx += fkMesh.positions[i * 3];
      my += fkMesh.positions[i * 3 + 1];
      mz += fkMesh.positions[i * 3 + 2];
      mn++;
    }
  }
  const fcoMcp = [mx / mn, my / mn, mz / mn];
  const mcpErr = Math.hypot(skelMcp[0] - fcoMcp[0], skelMcp[1] - fcoMcp[1], skelMcp[2] - fcoMcp[2]);
  assert.ok(mcpErr < 1.0, `desalineación MCP FCO vs esqueleto: ${mcpErr.toFixed(2)} cm`);

  const midDist = fk40.armBones.ulna.b.map((v, i) => 0.5 * (v + fk40.armBones.radius.b[i]));
  let cx = 0; let cy = 0; let cz = 0; let cn = 0;
  for (let i = 0; i < parsed.points; i++) {
    if (parsed.restPositions[i * 3 + 1] < -72) {
      cx += fkMesh.positions[i * 3];
      cy += fkMesh.positions[i * 3 + 1];
      cz += fkMesh.positions[i * 3 + 2];
      cn++;
    }
  }
  const ef = fk40.frames.elbow;
  const cdx = cx / cn - midDist[0];
  const cdy = cy / cn - midDist[1];
  const cdz = cz / cn - midDist[2];
  const axial = cdx * ef.y[0] + cdy * ef.y[1] + cdz * ef.y[2];
  const radial = Math.sqrt(Math.max(0, cdx * cdx + cdy * cdy + cdz * cdz - axial * axial));
  assert.ok(radial < 1.2, `desalineación lateral puño FCO vs antebrazo en flex 40°: ${radial.toFixed(2)} cm`);
  assert.ok(axial > -2.0 && axial < 0.5, `solape axial inesperado del puño FCO: ${axial.toFixed(2)} cm`);

  const { computeFcoInternalSkeleton } = await import(
    "../objetos/mano-biomecanica/fco-hand-skin.mjs"
  );
  const hSkel = computeFcoInternalSkeleton(fk40, { handedness: "right" });
  assert.equal(hSkel.carpals.length, 8);
  assert.equal(hSkel.fingers.length, 5);
  for (let reg = 0; reg <= 4; reg++) {
    let bi = 0; let by = -Infinity;
    for (let i = 0; i < parsed.points; i++) {
      if (parsed.regions[i] === reg && parsed.restPositions[i * 3 + 1] > by) {
        by = parsed.restPositions[i * 3 + 1];
        bi = i;
      }
    }
    const fcoTip = [fkMesh.positions[bi * 3], fkMesh.positions[bi * 3 + 1], fkMesh.positions[bi * 3 + 2]];
    const skTip = hSkel.fingers[reg].joints[hSkel.fingers[reg].joints.length - 1];
    const tipDiff = Math.hypot(fcoTip[0] - skTip[0], fcoTip[1] - skTip[1], fcoTip[2] - skTip[2]);
    assert.ok(tipDiff < 0.8, `hueso híbrido ${hSkel.fingers[reg].id} sale de la mano FCO (${tipDiff.toFixed(2)} cm)`);
  }

  // 2. Verificar 0 penetraciones en carcasa y piel en 3 sondas × 3 agarres
  const plane0 = new FlatPlaneSurfaceLevel0();
  for (const probeType of ["linear", "phased", "curvilinear"]) {
    const cp = solveTransducerOnSurface(
      plane0,
      createTransducerState({ probeType, compressPct: 12 }),
      PROBE_SPECS[probeType]
    );
    for (const gripId of ["palmar", "pencil", "pinch"]) {
      const hand = solveHandCoupledToTransducer(cp, gripId, plane0, { probeType });
      const mesh = skin.updatePose(hand, {
        handedness: "right",
        probePose: cp.pose,
        probeType,
        surfaceField: plane0,
      });
      let skinPen = 0;
      let probePen = 0;
      for (let i = 0; i < parsed.points; i++) {
        const pt = [mesh.positions[i * 3], mesh.positions[i * 3 + 1], mesh.positions[i * 3 + 2]];
        if (plane0.projectPoint(pt).signedDistanceCm < -0.05) skinPen++;
        const sd = probeHousingSignedDistance(probeType, worldToProbeLocal(pt, cp.pose));
        if (sd < -0.05) probePen++;
      }
      assert.equal(skinPen, 0, `${probeType}/${gripId}: ${skinPen} vértices bajo piel`);
      assert.equal(probePen, 0, `${probeType}/${gripId}: ${probePen} vértices dentro de sonda`);
    }
  }
});

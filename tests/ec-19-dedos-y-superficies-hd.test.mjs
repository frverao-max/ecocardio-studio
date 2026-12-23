import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createSandboxSurfaceFields } from "../superficie-torax/surface-sandbox.mjs";
import { createEcoCorazonHandBridge } from "../objetos/mano-biomecanica/eco-corazon-hand-bridge.mjs";
import { computeGripTargets } from "../objetos/mano-biomecanica/agarre-transductor-ik.mjs";
import { ThoraxSurfaceField } from "../superficie-torax/thorax-surface-field.mjs";
import { PROBE_SPECS } from "../src/mesh-builders.js";
import { createPose, applyProbeControls } from "../lib/probe-geometry.mjs";

const fcoBinPath = path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin");
const fcoBuf = fs.readFileSync(fcoBinPath);
const fcoArrayBuffer = fcoBuf.buffer.slice(fcoBuf.byteOffset, fcoBuf.byteOffset + fcoBuf.byteLength);

console.log("=== EC-19: Mecánica de Dedos (Rotación Izq/Der) + Indentación Elástica HD en Superficies ===");

// 1. Verificar respuesta diferencial de dedos en computeGripTargets al rotar (W · Rotate)
const gNeg = computeGripTargets("phased", "pencil", "left", true, { rotateDeg: -45 });
const gZero = computeGripTargets("phased", "pencil", "left", true, { rotateDeg: 0 });
const gPos = computeGripTargets("phased", "pencil", "left", true, { rotateDeg: 45 });
const thumbShiftX = Math.abs(gPos.fingers.thumb.localPoint[0] - gNeg.fingers.thumb.localPoint[0]);
const indexShiftX = Math.abs(gPos.fingers.index.localPoint[0] - gNeg.fingers.index.localPoint[0]);
const middleShiftX = Math.abs(gPos.fingers.middle.localPoint[0] - gNeg.fingers.middle.localPoint[0]);
console.log(
  `  [1] Rodamiento de dedos (-45°→+45°): pulgar ΔX=${thumbShiftX.toFixed(3)} cm, índice ΔX=${indexShiftX.toFixed(3)} cm, medio ΔX=${middleShiftX.toFixed(3)} cm`
);
assert.ok(thumbShiftX > 0.15, "El pulgar debe desplazarse lateralmente al rotar el transductor");
assert.ok(indexShiftX > 0.08, "El índice debe rodar en oposición al pulgar al rotar");
assert.ok(middleShiftX > 0.08, "El dedo medio debe acompañar el rodamiento al rotar");
assert.ok(gZero.fingers.thumb && gZero.fingers.index, "computeGripTargets neutro válido");

// 2. Verificar indentación elástica en tiempo real y tope óseo rígido en 2. Superficies
const fields = createSandboxSurfaceFields();
{
  const flat = fields.flat;
  const structs = flat.buildSurfaceStructures();
  const skin = structs.find((s) => s.sandboxPhysicsManaged);
  assert.ok(skin, "flat debe exportar superficie con sandboxPhysicsManaged=true");
  assert.ok(skin._topLayerVerts > 0, "flat debe precalcular _topLayerVerts");

  const flatBase = flat.getDefaultBasePose();
  const solvedComp = flat.solveProbeOnSurface(
    flatBase,
    { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 80 },
    PROBE_SPECS.phased,
    { useGel: true }
  );
  assert.ok(solvedComp.contact.effectiveIndentCm > 0.25, "Compresión en Plano 0 debe producir indentación");
  flat.applySurfaceIndentation(skin, solvedComp.contact, { skipNormals: false });

  let maxDeltaZ = 0;
  for (let i = 0; i < skin._topLayerVerts; i++) {
    const dz = skin.restPositions[i * 3 + 2] - skin.mesh.positions[i * 3 + 2];
    if (dz > maxDeltaZ) maxDeltaZ = dz;
  }
  console.log(`  [2a] Plano 0 (compress 80%): depresión máxima = ${maxDeltaZ.toFixed(3)} cm`);
  assert.ok(maxDeltaZ > 0.2, `La depresión en Plano 0 debe ser visible (>0.20 cm), fue ${maxDeltaZ.toFixed(3)}`);

  // Restauración limpia al soltar compresión
  const solvedZero = flat.solveProbeOnSurface(
    flatBase,
    { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 0 },
    PROBE_SPECS.phased,
    { useGel: true }
  );
  flat.applySurfaceIndentation(skin, solvedZero.contact, { skipNormals: false });
  let maxResidual = 0;
  for (let i = 0; i < skin._topLayerVerts; i++) {
    const d = Math.abs(skin.restPositions[i * 3 + 2] - skin.mesh.positions[i * 3 + 2]);
    if (d > maxResidual) maxResidual = d;
  }
  console.log(`  [2b] Plano 0 (compress 0%): residuo tras soltar = ${maxResidual.toFixed(5)} cm`);
  assert.ok(maxResidual < 1e-4, "Al soltar compresión debe restaurar posiciones exactas");
}

{
  // Costillas: cresta ósea vs valle intercostal blando
  const ribs = fields.ribs;
  const structs = ribs.buildSurfaceStructures();
  const skin = structs.find((s) => s.sandboxPhysicsManaged);
  // Encontrar un punto en cresta ósea y uno en valle blando
  const ribsBase = ribs.getDefaultBasePose();
  let boneHit = null;
  let softHit = null;
  for (let y = -4; y <= 4; y += 0.25) {
    const s = ribs.solveProbeOnSurface(
      ribsBase,
      { slideX: 0, slideY: y, rotate: 0, tilt: 0, rock: 0, compress: 80 },
      PROBE_SPECS.phased,
      { useGel: true }
    );
    if (s.contact.boneBlocked && !boneHit) boneHit = s.contact;
    if (!s.contact.boneBlocked && !softHit) softHit = s.contact;
  }
  assert.ok(boneHit && softHit, "Costillas debe distinguir cresta ósea y valle blando");

  ribs.applySurfaceIndentation(skin, softHit, { skipNormals: false });
  let maxSoftDz = 0;
  for (let i = 0; i < skin._topLayerVerts; i++) {
    const dz = skin.restPositions[i * 3 + 2] - skin.mesh.positions[i * 3 + 2];
    if (dz > maxSoftDz) maxSoftDz = dz;
  }

  ribs.applySurfaceIndentation(skin, boneHit, { skipNormals: false });
  let maxBoneDz = 0;
  for (let i = 0; i < skin._topLayerVerts; i++) {
    const dz = skin.restPositions[i * 3 + 2] - skin.mesh.positions[i * 3 + 2];
    if (dz > maxBoneDz) maxBoneDz = dz;
  }
  console.log(
    `  [2c] Costillas (compress 80%): valle blando=${maxSoftDz.toFixed(3)} cm vs cresta ósea=${maxBoneDz.toFixed(3)} cm`
  );
  assert.ok(maxSoftDz > maxBoneDz * 1.4, "El valle intercostal debe ceder notablemente más que la cresta ósea");
}

// 3. Verificar mano Izquierda y Derecha en 4. Tórax (pulgar arriba +Y) y rodamiento en 2. Superficies
const bridge = createEcoCorazonHandBridge();
bridge.loadFcoArrayBuffer(fcoArrayBuffer);
const thoraxField = new ThoraxSurfaceField();

const plaxBase = createPose([1.8, 1.8, 8.7], [-0.12, -0.18, -0.97], [-0.71, 0.71, 0.0]);
for (const handedness of ["left", "right"]) {
  const solved = thoraxField.solveProbeOnThorax(
    plaxBase,
    { slideX: 0, slideY: 0, rotate: 20, tilt: 0, rock: 0, compress: 10 },
    PROBE_SPECS.phased,
    0,
    { useGel: true }
  );
  const items = bridge.buildDrawItems({
    worldPose: solved.pose,
    probeType: "phased",
    moves: { slideX: 0, slideY: 0, rotate: 20, tilt: 0, rock: 0, compress: 10 },
    handedness,
    handMode: "solid",
    showForearm: false,
    gripId: "pencil",
    operatorAnchorDir: [0, 1, 0],
  });
  const thumbContact = items.find((it) => it.id === "hand_grip_contact_0");
  const indexContact = items.find((it) => it.id === "hand_grip_contact_1");
  const ringContact = items.find((it) => it.id === "hand_grip_contact_3");
  const nailsItem = items.find((it) => it.id === "hand_fco_nails");
  assert.ok(items.length > 0 && nailsItem, `Debe generar mallas y uñas reales para mano ${handedness}`);
  assert.ok(thumbContact && indexContact && ringContact, `Debe generar contactos D1/D2/D4 para mano ${handedness}`);
  const indexY = indexContact.mesh.bounds.center[1];
  const ringY = ringContact.mesh.bounds.center[1];
  const thumbDistX = Math.abs(thumbContact.mesh.bounds.center[0] - indexContact.mesh.bounds.center[0]);
  const skinItem = items.find((it) => it.id === "hand_fco_skin");
  assert.ok(skinItem, `Debe generar hand_fco_skin para mano ${handedness}`);
  const handCenterX = skinItem.mesh.bounds.center[0];
  const handCenterY = skinItem.mesh.bounds.center[1];
  console.log(
    `  [3] 4. Tórax (${handedness}): índice.y=${indexY.toFixed(2)} > anular.y=${ringY.toFixed(2)}, centro mano=(${handCenterX.toFixed(2)}, ${handCenterY.toFixed(2)}), ΔX=${thumbDistX.toFixed(2)} cm`
  );
  assert.ok(
    indexY > ringY,
    `En 4. Tórax (${handedness}) los dedos superiores (índice) deben quedar arriba (+Y) respecto a los inferiores (anular)`
  );
  assert.ok(
    thumbDistX > 0.8,
    `En 4. Tórax (${handedness}) el pulgar debe oponerse al índice abrazando el transductor`
  );
  assert.ok(
    handCenterY < solved.pose.origin[1] + 2.0,
    `En 4. Tórax (${handedness}) la mano debe entrar desde abajo-lateral (no invertida desde arriba), y=${handCenterY.toFixed(2)}`
  );
  if (handedness === "left") {
    assert.ok(handCenterX > solved.pose.origin[0], `Mano izquierda debe entrar por +X (lado izq del paciente)`);
  } else {
    assert.ok(handCenterX < solved.pose.origin[0], `Mano derecha debe entrar por -X (lado der del paciente)`);
  }
}

// 4. Verificar rodamiento en 2. Superficies con W · Rotate = +90° (mano acotada, sin giro rígido excesivo)
{
  const flat = fields.flat;
  const flatBase = flat.getDefaultBasePose();
  const s0 = flat.solveProbeOnSurface(flatBase, { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 15 }, PROBE_SPECS.phased, { useGel: true });
  const s90 = flat.solveProbeOnSurface(flatBase, { slideX: 0, slideY: 0, rotate: 90, tilt: 0, rock: 0, compress: 15 }, PROBE_SPECS.phased, { useGel: true });
  const items0 = bridge.buildDrawItems({
    worldPose: s0.pose,
    probeType: "phased",
    moves: { slideX: 0, slideY: 0, rotate: 0, tilt: 0, rock: 0, compress: 15 },
    handedness: "left",
    handMode: "solid",
    showForearm: false,
    gripId: "pencil",
  });
  const skin0 = items0.find((it) => it.id === "hand_fco_skin");
  const c0 = [...skin0.mesh.bounds.center];
  const items90 = bridge.buildDrawItems({
    worldPose: s90.pose,
    probeType: "phased",
    moves: { slideX: 0, slideY: 0, rotate: 90, tilt: 0, rock: 0, compress: 15 },
    handedness: "left",
    handMode: "solid",
    showForearm: false,
    gripId: "pencil",
  });
  const skin90 = items90.find((it) => it.id === "hand_fco_skin");
  const c90 = skin90.mesh.bounds.center;
  const dCenter = Math.hypot(c90[0] - c0[0], c90[1] - c0[1], c90[2] - c0[2]);
  console.log(`  [4] 2. Superficies (Rotate 0°→90°): desplazamiento centro de mano = ${dCenter.toFixed(2)} cm`);
  assert.ok(dCenter < 5.5, `La mano debe mantenerse estable al rotar 90° con los dedos (<5.5 cm), fue ${dCenter.toFixed(2)}`);
}

// Sanity check createPose / applyProbeControls still clean
const pBase = createPose([0, 0, 0], [0, 0, -1], [1, 0, 0]);
const pRot = applyProbeControls(pBase, { rotate: 45 });
assert.ok(Number.isFinite(pRot.origin[0]));

console.log("ALL EC-19 TESTS PASSED.");

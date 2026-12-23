/**
 * Pruebas M-PRO-29 · Mejora Anatómica Macro de Mano, Tendones Continuos, Poleas Biseladas,
 * Falanges con Epífisis Redondeadas, Músculos Cohesivos y Aponeurosis Palmar Continua
 * (`tests/m-pro-29-mejora-anatomica-macro.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import {
  solveIsolatedArmHandFK,
  solveHandCoupledToTransducer,
} from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import { buildNetterHandForearmPieces } from "../objetos/mano-biomecanica/piezas-anatomicas-netter.mjs";
import { buildNetterHandMuscles } from "../objetos/mano-biomecanica/musculos-mano-netter.mjs";
import {
  parseFcoHandBinary,
  createFcoHandSkinInstance,
  computeFcoInternalSkeleton,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import {
  probeHousingSignedDistance,
  worldToProbeLocal,
} from "../objetos/mano-biomecanica/agarre-transductor-ik.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";

const FCO_BIN_PATH = path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin");
const parsedFco = parseFcoHandBinary(fs.readFileSync(FCO_BIN_PATH));

function assertValidMesh(item) {
  assert.ok(item?.mesh?.positions?.length > 0, `${item?.id}: sin posiciones`);
  assert.ok(item?.mesh?.indices?.length > 0, `${item?.id}: sin índices`);
  const p = item.mesh.positions;
  const n = item.mesh.normals;
  for (let i = 0; i < p.length; i++) {
    assert.ok(Number.isFinite(p[i]), `${item.id}: NaN en posición[${i}]`);
  }
  for (let i = 0; i < n.length; i += 3) {
    const len = Math.hypot(n[i], n[i + 1], n[i + 2]);
    assert.ok(Number.isFinite(len) && Math.abs(len - 1) < 0.08, `${item.id}: normal no unitaria (${len})`);
  }
}

test("M-PRO-29 a: tendones flexores y extensores continuos por transporte paralelo sin salientes en flexión extrema", () => {
  const sf = new FlatPlaneSurfaceLevel0();
  for (const probeType of ["linear", "phased", "curvilinear"]) {
    for (const grip of ["pencil", "palmar", "pinch"]) {
      const tx = createTransducerState({ probeType, compressPct: 12 });
      const pkt = solveTransducerOnSurface(sf, tx);
      const hr = solveHandCoupledToTransducer(pkt, grip, sf, {
        handedness: "right",
        probeType,
        useFcoRig: true,
      });
      const fcoSkel = computeFcoInternalSkeleton(hr, {
        handedness: "right",
        probePose: pkt.pose,
        probeType,
        surfaceField: sf,
      });
      const pieces = buildNetterHandForearmPieces(hr, {
        fcoSkel,
        showArm: true,
        showBones: false,
        showLigaments: true,
        showTendons: true,
      });
      const flex = pieces.find((x) => x.id === "netter_flexor_tendons");
      const ext = pieces.find((x) => x.id === "netter_extensor_tendons");
      assertValidMesh(flex);
      assertValidMesh(ext);

      // En tendones continuos cerrados por los 2 extremos, los vértices del flexor nunca deben proyectarse más allá del extremo distal del dedo
      const fPos = flex.mesh.positions;
      for (const f of fcoSkel.fingers) {
        const dip = f.joints[f.joints.length - 2];
        const tip = f.joints[f.joints.length - 1];
        const dVec = [tip[0] - dip[0], tip[1] - dip[1], tip[2] - dip[2]];
        const dLen = Math.hypot(dVec[0], dVec[1], dVec[2]);
        if (dLen < 0.2) continue;
        const dir = [dVec[0] / dLen, dVec[1] / dLen, dVec[2] / dLen];
        for (let i = 0; i < fPos.length; i += 3) {
          const rx = fPos[i] - tip[0];
          const ry = fPos[i + 1] - tip[1];
          const rz = fPos[i + 2] - tip[2];
          const dTip = Math.hypot(rx, ry, rz);
          if (dTip < 0.65) {
            const pastTip = rx * dir[0] + ry * dir[1] + rz * dir[2];
            assert.ok(
              pastTip <= 0.18,
              `${probeType}/${grip}/${f.id}: vértice de tendón flexor sobresale de la yema (${pastTip.toFixed(3)} cm)`
            );
          }
        }
      }
    }
  }
});

test("M-PRO-29 b: poleas anulares biseladas (10 lados) y retináculos lenticulares (6 vértices) dentro de presupuesto Netter", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness: "right" }));
  const fcoSkel = computeFcoInternalSkeleton(fk, { handedness: "right" });
  const pieces = buildNetterHandForearmPieces(fk, {
    fcoSkel,
    showArm: true,
    showBones: true,
    showLigaments: true,
    showTendons: true,
  });

  const pulleys = pieces.find((x) => x.id === "netter_flexor_pulleys");
  const ret = pieces.find((x) => x.id === "netter_carpal_retinacula");
  assertValidMesh(pulleys);
  assertValidMesh(ret);

  // 17 poleas × 6 anillos × 10 segs × 2 tris = 2040 tris (vs 888 de baja resolución previa)
  const pulleyTris = pulleys.mesh.indices.length / 3;
  assert.ok(pulleyTris >= 1800 && pulleyTris <= 3000, `poleas biseladas inesperadas: ${pulleyTris} tris`);

  // Retináculos con sección lenticular biselada de 6 vértices (>= 220 tris)
  const retTris = ret.mesh.indices.length / 3;
  assert.ok(retTris >= 220 && retTris <= 600, `retináculos biselados inesperados: ${retTris} tris`);

  const totalNetter = pieces.reduce((acc, it) => acc + it.mesh.indices.length / 3, 0);
  assert.ok(totalNetter <= 14000, `presupuesto Netter excedido: ${totalNetter} > 14000`);
});

test("M-PRO-29 c: falanges con epífisis bicondilares redondeadas, muñeca compacta y manguito distal de antebrazo sin disco interno", () => {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness: "right" }));
  const fcoSkin = createFcoHandSkinInstance(parsedFco);
  const items = buildHandBiomechanicsDrawItems(fk, {
    fcoHandSkin: fcoSkin,
    showArm: true,
    showUpperArm: false,
    layers: { bones: true, joints: true, ligaments: true, tendons: true, muscles: true, skin: true, skinTranslucent: true },
  });

  const bones = items.find((x) => x.id === "hand_bones_main");
  const wrist = items.find((x) => x.id === "joint_wrist");
  const forearmSkin = items.find((x) => x.id === "hand_organic_forearm");
  assertValidMesh(bones);
  assertValidMesh(wrist);
  assertValidMesh(forearmSkin);

  // Falanges 8-segs × 7 anillos con cúpulas redondeadas → más detalladas que versión hexagonal anterior (> 2200 tris en fcoSkel)
  const boneTris = bones.mesh.indices.length / 3;
  assert.ok(boneTris >= 2200 && boneTris <= 4500, `hand_bones_main tris inesperados: ${boneTris}`);

  // Esfera de muñeca compacta (diámetro <= 1.0 cm) para no crear burbuja naranja
  const wb = wrist.mesh.bounds;
  const wSpan = Math.max(wb.max[0] - wb.min[0], wb.max[1] - wb.min[1], wb.max[2] - wb.min[2]);
  assert.ok(wSpan <= 1.0, `joint_wrist demasiado grande: ${wSpan.toFixed(3)} cm`);

  // Antebrazo loft de 7 anillos × 18 segs con 1 sola tapa proximal (6*18*2 + 18 = 234 tris, sin disco distal interno de 18 tris extra)
  const forearmTris = forearmSkin.mesh.indices.length / 3;
  assert.equal(forearmTris, 234, `hand_organic_forearm debe omitir el disco distal interno (esperado 234 tris, obtuve ${forearmTris})`);
});

test("M-PRO-29 d: músculos tenares/aductores cohesivos, aponeurosis en abanico curvo sin penetración SDF y anti-caché ?v=20261221mpro29", () => {
  const sf = new FlatPlaneSurfaceLevel0();
  const tx = createTransducerState({ probeType: "phased", compressPct: 12 });
  const pkt = solveTransducerOnSurface(sf, tx);
  const hr = solveHandCoupledToTransducer(pkt, "pencil", sf, {
    handedness: "right",
    probeType: "phased",
    useFcoRig: true,
  });
  const fcoSkel = computeFcoInternalSkeleton(hr, {
    handedness: "right",
    probePose: pkt.pose,
    probeType: "phased",
    surfaceField: sf,
  });
  const musc = buildNetterHandMuscles(hr, {
    fcoSkel,
    showArm: true,
    probePose: pkt.pose,
    probeType: "phased",
    surfaceField: sf,
  });

  const thenar = musc.find((x) => x.id === "netter_muscles_thenar");
  const apon = musc.find((x) => x.id === "netter_palmar_aponeurosis");
  assertValidMesh(thenar);
  assertValidMesh(apon);

  // Aponeurosis palmar subdividida en abanico 4×4 (>= 280 tris vs 158 previos con barra suelta)
  const aponTris = apon.mesh.indices.length / 3;
  assert.ok(aponTris >= 280 && aponTris <= 700, `aponeurosis palmar curva inesperada: ${aponTris} tris`);

  // Presupuesto muscular <= 4500 tris y 0 penetraciones SDF
  const totalMuscTris = musc.reduce((acc, it) => acc + it.mesh.indices.length / 3, 0);
  assert.ok(totalMuscTris <= 4500, `presupuesto muscular excedido: ${totalMuscTris}`);
  for (const it of musc) {
    const p = it.mesh.positions;
    for (let i = 0; i < p.length; i += 3) {
      const w = [p[i], p[i + 1], p[i + 2]];
      const sdP = probeHousingSignedDistance("phased", worldToProbeLocal(w, pkt.pose));
      assert.ok(sdP >= 0.05, `${it.id} penetra sonda phased (${sdP.toFixed(3)})`);
    }
  }

  // Anti-caché ?v=20261221mpro29 propagado a Lab F1 y Eco Corazón
  const labHtml = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  const rootHtml = fs.readFileSync(path.resolve("index.html"), "utf8");
  const builderJs = fs.readFileSync(path.resolve("objetos/mano-biomecanica/mano-mesh-builder.mjs"), "utf8");
  assert.match(labHtml, /\.\/lab-basico\.js\?v=2026\d{4}mpro\d+/);
  assert.match(rootHtml, /\.\/src\/main\.js\?v=2026\d{4}(?:mpro\d+|ec\d+)/);
  assert.match(builderJs, /\.\/piezas-anatomicas-netter\.mjs\?v=2026\d{4}mpro\d+/);
  assert.match(builderJs, /\.\/musculos-mano-netter\.mjs\?v=2026\d{4}mpro\d+/);
});

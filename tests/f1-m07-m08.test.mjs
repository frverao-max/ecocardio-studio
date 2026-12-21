/**
 * Pruebas F1-M07 y F1-M08 · Agarres y mano que sigue a la sonda.
 *
 * Verifica sobre `solveHandCoupledToTransducer` (`objetos/mano-biomecanica/cinematica-mano.mjs`):
 *  - M07: los 3 agarres (palmar, lápiz, pinza) dejan todas las articulaciones dentro de rango.
 *  - M08a: con cada uno de los 6 movimientos sobre plano 0, inclinado, cúpula y costillas, todas las articulaciones siguen en rango.
 *  - M08b: ninguna parte de la mano atraviesa la superficie en plano 0, inclinado, cúpula y costillas.
 *  - M08c: postura extrema/imposible: llega al tope sin deformar huesos y reporta indicador de tope.
 */

import test from "node:test";
import assert from "node:assert/strict";

import { solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { JOINT_ROM_SPECS, HAND_PRESETS } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { solveTransducerOnSurface, createTransducerState } from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import { InclinedPlaneSurfaceLevel1 } from "../superficies-base/plano-inclinado.mjs";
import { DomeSurfaceLevel4 } from "../superficies-base/cupula.mjs";
import { RibsPlaneSurfaceLevel6 } from "../superficies-base/costillas.mjs";

const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const SCALAR_JOINTS = [
  "shoulderFlexExt",
  "shoulderAbdAdd",
  "shoulderRot",
  "elbowFlex",
  "forearmPronoSup",
  "wristFlexExt",
  "wristRadUln",
  "palmarArch",
];

const SURFACES = [
  ["plano0", new FlatPlaneSurfaceLevel0()],
  ["inclinado30", new InclinedPlaneSurfaceLevel1({ angleDeg: 30 })],
  ["cupula", new DomeSurfaceLevel4()],
  ["costillas", new RibsPlaneSurfaceLevel6()],
];

const GRIPS = ["palmar", "pencil", "pinch"];

const MOVEMENTS = [
  ["reposo", {}],
  ["slideU+", { slideU: 4 }],
  ["slideU-", { slideU: -4 }],
  ["slideV+", { slideV: 4 }],
  ["slideV-", { slideV: -4 }],
  ["rotate+", { rotateDeg: 180 }],
  ["rotate-", { rotateDeg: -180 }],
  ["tilt+", { tiltDeg: 45 }],
  ["tilt-", { tiltDeg: -45 }],
  ["rock+", { rockDeg: 35 }],
  ["rock-", { rockDeg: -35 }],
  ["compress100", { compressPct: 100 }],
];

function collectOutOfRange(joints, fingers) {
  const oob = [];
  for (const jk of SCALAR_JOINTS) {
    const sp = JOINT_ROM_SPECS[jk];
    const v = joints[jk];
    if (v < sp.min - 1e-6 || v > sp.max + 1e-6) {
      oob.push(`${jk}=${v} fuera de [${sp.min}, ${sp.max}]`);
    }
  }
  const t = fingers ? fingers.thumb.angles : joints.thumb;
  const thumbChecks = [
    ["thumbCmcFlex", t.cmcFlex, JOINT_ROM_SPECS.thumbCmcFlex],
    ["thumbCmcAbd", t.cmcAbd, JOINT_ROM_SPECS.thumbCmcAbd],
    ["thumbCmcPron", t.cmcPron, { min: 0, max: 60 }],
    ["thumbMcpFlex", t.mcpFlex, JOINT_ROM_SPECS.thumbMcpFlex],
    ["thumbIpFlex", t.ipFlex, JOINT_ROM_SPECS.thumbIpFlex],
  ];
  for (const [nm, v, sp] of thumbChecks) {
    if (v < sp.min - 1e-6 || v > sp.max + 1e-6) {
      oob.push(`${nm}=${v} fuera de [${sp.min}, ${sp.max}]`);
    }
  }
  for (const fk of ["index", "middle", "ring", "pinky"]) {
    const f = fingers ? fingers[fk].angles : joints[fk];
    const checks = [
      [`${fk}.mcpFlex`, f.mcpFlex, JOINT_ROM_SPECS.fingerMcpFlex],
      [`${fk}.mcpAbd`, f.mcpAbd, JOINT_ROM_SPECS.fingerMcpAbd],
      [`${fk}.pipFlex`, f.pipFlex, JOINT_ROM_SPECS.fingerPipFlex],
      [`${fk}.dipFlex`, f.dipFlex, JOINT_ROM_SPECS.fingerDipFlex],
    ];
    for (const [nm, v, sp] of checks) {
      if (v < sp.min - 1e-6 || v > sp.max + 1e-6) {
        oob.push(`${nm}=${v} fuera de [${sp.min}, ${sp.max}]`);
      }
    }
  }
  return oob;
}

test("F1-M07 · Los 3 agarres (palmar, lápiz, pinza) dejan todas las articulaciones dentro de rango", () => {
  const issues = [];
  for (const pk of ["grip_palmar", "grip_pencil", "grip_pinch_risk"]) {
    const oob = collectOutOfRange(HAND_PRESETS[pk].joints, null);
    if (oob.length) issues.push(`preset ${pk}: ${oob.join("; ")}`);
  }
  const plane0 = SURFACES[0][1];
  for (const grip of GRIPS) {
    const cp = solveTransducerOnSurface(plane0, createTransducerState({ probeType: "linear" }), PROBE_SPECS.linear);
    const h = solveHandCoupledToTransducer(cp, grip, plane0);
    const oob = collectOutOfRange(h.joints, h.fingers);
    if (oob.length) issues.push(`coupled ${grip}: ${oob.join("; ")}`);
  }
  assert.deepEqual(issues, [], `Articulaciones fuera de rango en agarres:\n${issues.join("\n")}`);
});

test("F1-M08a · Con cada uno de los 6 movimientos sobre plano 0, inclinado, cúpula y costillas, todas las articulaciones siguen en rango", () => {
  const issues = [];
  for (const [sName, surf] of SURFACES) {
    for (const grip of GRIPS) {
      for (const [mName, st] of MOVEMENTS) {
        const cp = solveTransducerOnSurface(surf, createTransducerState({ probeType: "linear", ...st }), PROBE_SPECS.linear);
        const h = solveHandCoupledToTransducer(cp, grip, surf);
        const oob = collectOutOfRange(h.joints, h.fingers);
        if (oob.length) issues.push(`${sName}/${grip}/${mName}: ${oob.join("; ")}`);
      }
    }
  }
  assert.deepEqual(issues, [], `Articulaciones fuera de rango en M08a:\n${issues.slice(0, 10).join("\n")}`);
});

test("F1-M08b · Ninguna parte de la mano atraviesa la superficie en plano 0, inclinado, cúpula y costillas", () => {
  const penetrations = [];
  let worst = null;
  for (const [sName, surf] of SURFACES) {
    for (const grip of GRIPS) {
      for (const [mName, st] of MOVEMENTS) {
        const cp = solveTransducerOnSurface(surf, createTransducerState({ probeType: "linear", ...st }), PROBE_SPECS.linear);
        const h = solveHandCoupledToTransducer(cp, grip, surf);
        const pts = [
          ["wrist", h.frames.wrist.origin],
          ["palmCenter", h.palmCenter],
          ["thenarCenter", h.thenarCenter],
          ["hypothenarCenter", h.hypothenarCenter],
          ...Object.values(h.fingers).flatMap((f) => f.joints.map((jt) => [`${f.id}:${jt.name}`, jt.pos])),
        ];
        let minD = Infinity;
        let worstPart = "";
        for (const [part, pt] of pts) {
          const d = surf.projectPoint(pt).signedDistanceCm;
          if (d < minD) {
            minD = d;
            worstPart = part;
          }
        }
        if (minD < -0.01) {
          const entry = `${sName}/${grip}/${mName} → ${worstPart} (${minD.toFixed(2)} cm)`;
          penetrations.push(entry);
          if (!worst || minD < worst.minD) worst = { entry, minD };
        }
      }
    }
  }
  assert.equal(
    penetrations.length,
    0,
    `${penetrations.length}/${SURFACES.length * GRIPS.length * MOVEMENTS.length} combinaciones penetran la superficie. Peor caso: ${worst?.entry}. Ejemplos: ${penetrations.slice(0, 6).join(" | ")}`
  );
});

test("F1-M08c · Postura extrema/imposible: llega al tope sin deformar huesos y reporta indicador de tope", () => {
  const plane0 = SURFACES[0][1];
  const baseCp = solveTransducerOnSurface(plane0, createTransducerState({ probeType: "linear" }), PROBE_SPECS.linear);
  const baseHand = solveHandCoupledToTransducer(baseCp, "pinch", plane0);

  const extremeCp = solveTransducerOnSurface(
    plane0,
    createTransducerState({
      probeType: "linear",
      slideU: 6.5,
      slideV: 5.5,
      rotateDeg: 180,
      tiltDeg: 45,
      rockDeg: 35,
      compressPct: 100,
    }),
    PROBE_SPECS.linear
  );
  const extHand = solveHandCoupledToTransducer(extremeCp, "pinch", plane0);

  // 1. Todas las articulaciones dentro de rango
  const oob = collectOutOfRange(extHand.joints, extHand.fingers);
  assert.deepEqual(oob, [], `Articulaciones fuera de rango en postura extrema: ${oob.join("; ")}`);

  // 2. Los 19 huesos de la mano no deben deformarse (tol 0.05 cm)
  const deformed = [];
  for (const fk of ["thumb", "index", "middle", "ring", "pinky"]) {
    baseHand.fingers[fk].bones.forEach((b, i) => {
      const l0 = dist3(b.a, b.b);
      const b1 = extHand.fingers[fk].bones[i];
      const l1 = dist3(b1.a, b1.b);
      if (Math.abs(l1 - l0) > 0.05) {
        deformed.push(`${b.name}: ${l0.toFixed(2)} → ${l1.toFixed(2)} cm (Δ=${(l1 - l0).toFixed(2)} cm)`);
      }
    });
  }
  assert.deepEqual(deformed, [], `Huesos deformados en postura extrema: ${deformed.join(" | ")}`);

  // 3. Debe existir indicador explícito de postura al tope
  assert.ok(
    Boolean(extHand.limitReached || extHand.clampedJoints?.length),
    "Falta indicador de tope alcanzado (limitReached / clampedJoints) en solveHandCoupledToTransducer"
  );
});

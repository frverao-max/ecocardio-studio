/**
 * Pruebas F1-I · Integración completa de la Fase 1.
 *
 * Recorre:
 *   8 superficies (S0–S7) × 3 sondas (linear, phased, curvilinear)
 *   × 3 agarres (palmar, pencil, pinch) × 6 movimientos (−tope, 0, +tope)
 *   = 1,296 combinaciones.
 *
 * Verifica en CADA combinación:
 *   1. Base ortonormal derecha del transductor (markDir, planeNormal, beamDir).
 *   2. Contacto informado coherente (contactRatio01 ∈ [0,1], airGapMm ≥ 0, 9 pts, sin flotar/penetrar).
 *   3. Todas las articulaciones de la mano dentro de `JOINT_ROM_SPECS`.
 *   4. Ninguna pieza de la mano atraviesa la superficie (`signedDistanceCm >= -0.01 cm`).
 *
 * Si alguna combinación falla, imprime la tabla completa de fallas sin ocultar ninguna.
 */

import test from "node:test";
import assert from "node:assert/strict";

import {
  MANEUVER_LIMITS,
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";
import { solveHandCoupledToTransducer } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { JOINT_ROM_SPECS } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { FlatPlaneSurfaceLevel0 } from "../superficies-base/plano-nivel0.mjs";
import { InclinedPlaneSurfaceLevel1 } from "../superficies-base/plano-inclinado.mjs";
import { WavySurfaceLevel2 } from "../superficies-base/ondulada.mjs";
import { CylinderSurfaceLevel3 } from "../superficies-base/cilindro.mjs";
import { DomeSurfaceLevel4 } from "../superficies-base/cupula.mjs";
import { DeformableSkinSurfaceLevel5 } from "../superficies-base/deformable.mjs";
import { RibsPlaneSurfaceLevel6 } from "../superficies-base/costillas.mjs";
import { RealThoraxSurfaceLevel7 } from "../superficies-base/torax-real.mjs";

const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normLen = (a) => Math.hypot(a[0], a[1], a[2]);
const cross3 = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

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

const PROBE_TYPES = ["linear", "phased", "curvilinear"];
const GRIPS = ["palmar", "pencil", "pinch"];

const MOVES = [
  ["slideU", -6.5, 0, 6.5],
  ["slideV", -5.5, 0, 5.5],
  ["rotateDeg", MANEUVER_LIMITS.rotateDeg[0], 0, MANEUVER_LIMITS.rotateDeg[1]],
  ["tiltDeg", MANEUVER_LIMITS.tiltDeg[0], 0, MANEUVER_LIMITS.tiltDeg[1]],
  ["rockDeg", MANEUVER_LIMITS.rockDeg[0], 0, MANEUVER_LIMITS.rockDeg[1]],
  ["compressPct", MANEUVER_LIMITS.compressPct[0], 50, MANEUVER_LIMITS.compressPct[1]],
];

const SURFACES = [
  ["S0-plano0", () => new FlatPlaneSurfaceLevel0()],
  ["S1-inclinado25", () => new InclinedPlaneSurfaceLevel1({ angleDeg: 25 })],
  ["S2-ondulada", () => new WavySurfaceLevel2()],
  ["S3-cilindro", () => new CylinderSurfaceLevel3()],
  ["S4-cupula", () => new DomeSurfaceLevel4()],
  ["S5-deformable", () => new DeformableSkinSurfaceLevel5()],
  ["S6-costillas", () => new RibsPlaneSurfaceLevel6()],
  ["S7-torax-real", () => { const s = new RealThoraxSurfaceLevel7(); s.setRespirationPhase(0.5); return s; }],
];

function checkOrthonormal(pose) {
  const { markDir: m, planeNormal: n, beamDir: b } = pose;
  if (Math.abs(normLen(m) - 1) > 1e-4) return "norm(markDir)≠1";
  if (Math.abs(normLen(n) - 1) > 1e-4) return "norm(planeNormal)≠1";
  if (Math.abs(normLen(b) - 1) > 1e-4) return "norm(beamDir)≠1";
  if (Math.abs(dot3(m, n)) > 1e-4 || Math.abs(dot3(m, b)) > 1e-4 || Math.abs(dot3(n, b)) > 1e-4) {
    return "base no ortogonal";
  }
  if (dot3(cross3(m, n), b) < 0.999) return "base no derecha";
  return null;
}

function checkJointsInRange(joints, fingers) {
  for (const jk of SCALAR_JOINTS) {
    const sp = JOINT_ROM_SPECS[jk];
    const v = joints[jk];
    if (v < sp.min - 1e-6 || v > sp.max + 1e-6) return `${jk}=${v}`;
  }
  const t = fingers.thumb.angles;
  const thumbChecks = [
    ["thumbCmcFlex", t.cmcFlex, JOINT_ROM_SPECS.thumbCmcFlex],
    ["thumbCmcAbd", t.cmcAbd, JOINT_ROM_SPECS.thumbCmcAbd],
    ["thumbCmcPron", t.cmcPron, { min: 0, max: 60 }],
    ["thumbMcpFlex", t.mcpFlex, JOINT_ROM_SPECS.thumbMcpFlex],
    ["thumbIpFlex", t.ipFlex, JOINT_ROM_SPECS.thumbIpFlex],
  ];
  for (const [nm, v, sp] of thumbChecks) {
    if (v < sp.min - 1e-6 || v > sp.max + 1e-6) return `${nm}=${v}`;
  }
  for (const fk of ["index", "middle", "ring", "pinky"]) {
    const f = fingers[fk].angles;
    const checks = [
      [`${fk}.mcpFlex`, f.mcpFlex, JOINT_ROM_SPECS.fingerMcpFlex],
      [`${fk}.mcpAbd`, f.mcpAbd, JOINT_ROM_SPECS.fingerMcpAbd],
      [`${fk}.pipFlex`, f.pipFlex, JOINT_ROM_SPECS.fingerPipFlex],
      [`${fk}.dipFlex`, f.dipFlex, JOINT_ROM_SPECS.fingerDipFlex],
    ];
    for (const [nm, v, sp] of checks) {
      if (v < sp.min - 1e-6 || v > sp.max + 1e-6) return `${nm}=${v}`;
    }
  }
  return null;
}

function formatFailureTable(failures) {
  const header = "| Superficie | Sonda | Agarre | Movimiento | Valor | Motivo |\n|---|---|---|---|---|---|";
  const rows = failures.map(
    (f) => `| ${f.surface} | ${f.probe} | ${f.grip} | ${f.move} | ${f.val} | ${f.reason} |`
  );
  return `${failures.length} combinaciones fallidas:\n${header}\n${rows.join("\n")}`;
}

for (const [surfaceName, makeSurface] of SURFACES) {
  test(`F1-I · ${surfaceName} (3 sondas × 3 agarres × 6 mov × 3 valores = 162 combinaciones)`, () => {
    const surf = makeSurface();
    const failures = [];
    let count = 0;

    for (const probeType of PROBE_TYPES) {
      const spec = PROBE_SPECS[probeType];
      for (const grip of GRIPS) {
        for (const [moveKey, vMin, vMid, vMax] of MOVES) {
          for (const val of [vMin, vMid, vMax]) {
            count++;
            if (typeof surf.applyCompression === "function") surf.applyCompression(0, 0, 0);

            const st = createTransducerState({ probeType, [moveKey]: val });
            const cp = solveTransducerOnSurface(surf, st, spec);
            const h = solveHandCoupledToTransducer(cp, grip, surf);

            const reasons = [];
            const orthoErr = checkOrthonormal(cp.pose);
            if (orthoErr) reasons.push(`pose:${orthoErr}`);

            const cr = cp.coupling?.contactRatio01;
            const ag = cp.coupling?.airGapMm;
            if (!Number.isFinite(cr) || cr < 0 || cr > 1) reasons.push(`contactRatio=${cr}`);
            if (!Number.isFinite(ag) || ag < 0) reasons.push(`airGap=${ag}`);
            if (cp.coupling?.footprint?.length !== 9) reasons.push(`footprint=${cp.coupling?.footprint?.length}`);

            const txSd = surf.projectPoint(cp.pose.origin).signedDistanceCm;
            const maxIndent = (cp.mechanics?.effectiveIndentCm ?? 0) + 0.10;
            // Bajo rock, la guardia de bordes del lente eleva el centro (W/2·sin|rock|) para evitar penetración ósea
            const rockLiftMax = (spec.footprintWidthCm * 0.5) * Math.sin(Math.abs(cp.maneuvers?.rockDeg ?? 0) * (Math.PI / 180)) + 0.15;
            if (txSd < -maxIndent || txSd > rockLiftMax) {
              reasons.push(`tx_sd=${txSd.toFixed(2)}cm`);
            }

            const romErr = checkJointsInRange(h.joints, h.fingers);
            if (romErr) reasons.push(`rom:${romErr}`);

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
              reasons.push(`mano_penetra:${worstPart}(${minD.toFixed(2)}cm)`);
            }

            if (reasons.length) {
              failures.push({
                surface: surfaceName,
                probe: probeType,
                grip,
                move: moveKey,
                val,
                reason: reasons.join("; "),
              });
            }
          }
        }
      }
    }

    assert.equal(count, 162, "Cada superficie debe probar exactamente 162 combinaciones");
    assert.equal(failures.length, 0, formatFailureTable(failures));
  });
}

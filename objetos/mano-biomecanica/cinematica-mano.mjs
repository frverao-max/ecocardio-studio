/**
 * Motor Biomecánico de Cinemática Articular de Extremidad Superior (Mano 200%)
 * (`objetos/mano-biomecanica/cinematica-mano.mjs`).
 *
 * CERO dependencias de DOM o WebGL.
 * Soporta dos modos exactos usando EL MISMO esqueleto anatómico:
 *   1. `solveIsolatedArmHandFK(jointState, opts)`
 *      -> Modo "Pieza por Pieza": cada articulación humana (Hombro 3-DoF, Codo 1-DoF,
 *         Prono-Supinación radiocubital con cruce real del Radio sobre el Cúbito,
 *         Muñeca 2-DoF, Arco Palmar, Pulgar CMC silla de montar + MCP + IP,
 *         Dedos 2–5 MCP 2-DoF + PIP + DIP con acoplamiento SORL) se mueve independientemente.
 *   2. `solveHandCoupledToTransducer(contactPacket, gripId, surfaceField, opts)`
 *      -> Modo Integrado: mapea las 5 maniobras del transductor (Slide, Rotate, Tilt, Rock,
 *         Compress) a las articulaciones humanas reales que las ejecutan, calcula el anclaje
 *         sin penetración del meñique/hipotenar en la `SurfaceField`, y devuelve el mismo
 *         esqueleto completo + diagnóstico ergonómico WRMSD en vivo.
 */

import {
  DEG2RAD,
  clamp,
  add3,
  sub3,
  scale3,
  dot3,
  cross3,
  norm3,
  rotateAroundAxis,
} from "../../superficies-base/surface-contract.mjs?v=20261220m";
import {
  DIP_PIP_COUPLING_RATIO,
  RADIOCARPAL_MORPHOMETRY,
  SEGMENT_LENGTHS_CM,
  JOINT_ROM_SPECS,
  GRIP_PROFILES,
  HAND_PRESETS,
  createNeutralHandJoints,
  getSegmentLengths,
} from "./anatomia-y-rom.mjs?v=20261223mpro46";
import { solveUpperLimbIK } from "./brazo-ik.mjs?v=20261223mpro46";
import {
  computeGripTargets,
  solveFingerIKToTarget,
  probeHousingSignedDistance,
  projectPointToProbeSurface,
  probeLocalToWorld,
  worldToProbeLocal,
} from "./agarre-transductor-ik.mjs?v=20261223mpro46";
import { evalFcoFingerChainWorld } from "./fco-hand-skin.mjs?v=20261223mpro46";
import { evaluateGripPhysics } from "./fisica-agarre.mjs?v=20261223mpro46";

/** Crea un marco ortonormal derecho `{ origin, x, y, z }`. */
function makeFrame(origin, x, y, z) {
  const xn = norm3(x);
  const zn = norm3(cross3(xn, y));
  const yn = norm3(cross3(zn, xn));
  return { origin: [...origin], x: xn, y: yn, z: zn };
}

/** Transforma un vector local `[lx, ly, lz]` en un marco `{ origin, x, y, z }` a coordenadas mundo. */
function frameToWorld(frame, localPt) {
  return [
    frame.origin[0] + frame.x[0] * localPt[0] + frame.y[0] * localPt[1] + frame.z[0] * localPt[2],
    frame.origin[1] + frame.x[1] * localPt[0] + frame.y[1] * localPt[1] + frame.z[1] * localPt[2],
    frame.origin[2] + frame.x[2] * localPt[0] + frame.y[2] * localPt[1] + frame.z[2] * localPt[2],
  ];
}

/** Rota un marco alrededor de uno de sus ejes locales (`"x" | "y" | "z"`) por `angleDeg`. */
function rotateFrameLocal(frame, axisKey, angleDeg) {
  if (Math.abs(angleDeg) < 1e-6) return frame;
  const rad = angleDeg * DEG2RAD;
  const ax = frame[axisKey];
  return makeFrame(
    frame.origin,
    axisKey === "x" ? frame.x : rotateAroundAxis(frame.x, ax, rad),
    axisKey === "y" ? frame.y : rotateAroundAxis(frame.y, ax, rad),
    axisKey === "z" ? frame.z : rotateAroundAxis(frame.z, ax, rad)
  );
}

/** Rota un marco alrededor de un pivote en mundo y un eje unitario `axis` por `angleDeg`. */
function pivotFrameAround(frame, pivot, axis, angleDeg) {
  if (Math.abs(angleDeg) < 1e-5) return frame;
  const rad = angleDeg * DEG2RAD;
  const rel = sub3(frame.origin, pivot);
  return makeFrame(
    add3(pivot, rotateAroundAxis(rel, axis, rad)),
    rotateAroundAxis(frame.x, axis, rad),
    rotateAroundAxis(frame.y, axis, rad),
    rotateAroundAxis(frame.z, axis, rad)
  );
}

/** Traslada el origen del marco a lo largo de un vector local `[lx, ly, lz]`. */
function translateFrameLocal(frame, localDelta) {
  return {
    origin: frameToWorld(frame, localDelta),
    x: [...frame.x],
    y: [...frame.y],
    z: [...frame.z],
  };
}

/** Evalúa si una articulación está en zona `safe`, `caution` o `risk` según WRMSD. */
function classifyErgonomicZone(value, spec) {
  if (!spec || spec.safeMin === undefined) return "safe";
  if (value >= spec.safeMin && value <= spec.safeMax) return "safe";
  if (value >= spec.cautionMin && value <= spec.cautionMax) return "caution";
  return "risk";
}

/**
 * Evalúa el riesgo ergonómico WRMSD combinando:
 *   - Componente parcial de RULA (McAtamney & Corlett 1993, PMID 15676903):
 *     SOLO Pasos 3 y 4 (postura de muñeca + giro/prono-supinación de antebrazo).
 *     No incluye Grupo B (cuello/tronco/piernas), Tabla C, carga externa ni frecuencia repetitiva.
 *   - Umbrales de presión del túnel carpiano de Keir et al. 2007 (PMID 17315846: 25 y 30 mmHg).
 *   - Abducción de hombro ≤ 30° de Coffin 2012 (PMID 22523026).
 *
 * @returns {{ scorePct: number, score01: number, level: "safe"|"caution"|"risk", perJoint: object, causes: Array<object>, alerts: string[], rula: object }}
 */
export function evaluateHandErgonomics(joints, extraPinchStress = 0) {
  const keys = [
    "shoulderFlexExt",
    "shoulderAbdAdd",
    "shoulderRot",
    "elbowFlex",
    "forearmPronoSup",
    "wristFlexExt",
    "wristRadUln",
  ];
  const perJoint = {};
  const causes = [];
  const alerts = [];
  let maxRank = 0; // 0 = safe, 1 = caution, 2 = risk
  let rawScore = 0;

  for (const k of keys) {
    const spec = JOINT_ROM_SPECS[k];
    const val = joints[k] ?? 0;
    const zone = classifyErgonomicZone(val, spec);
    perJoint[k] = { value: +val.toFixed(1), zone, label: spec.label };
    if (zone === "risk") {
      maxRank = Math.max(maxRank, 2);
      rawScore += 32;
      causes.push({ joint: k, label: spec.label, value: +val.toFixed(1), zone: "risk" });
      alerts.push(`RIESGO · ${spec.label} (${val.toFixed(1)}°): ${spec.riskNote}`);
    } else if (zone === "caution") {
      maxRank = Math.max(maxRank, 1);
      rawScore += 15;
      causes.push({ joint: k, label: spec.label, value: +val.toFixed(1), zone: "caution" });
      alerts.push(`PRECAUCIÓN · ${spec.label} (${val.toFixed(1)}°): ${spec.riskNote}`);
    }
  }

  // RULA Step 3 — Muñeca (McAtamney & Corlett 1993, PMID 15676903) + umbrales Keir 2007 (PMID 17315846)
  const wFE = joints.wristFlexExt ?? 0;
  const wRU = joints.wristRadUln ?? 0;
  const wSpecFE = JOINT_ROM_SPECS.wristFlexExt;
  const wSpecRU = JOINT_ROM_SPECS.wristRadUln;

  let rulaWrist = 1;
  if (Math.abs(wFE) <= 1) {
    rulaWrist = 1; // neutra
  } else if (Math.abs(wFE) <= 15 && wFE >= wSpecFE.safeMin && wFE <= wSpecFE.safeMax) {
    rulaWrist = 2; // 0–15° flex/ext dentro de zona segura
  } else {
    rulaWrist = 3; // > 15° flex/ext
  }
  // +1 si la desviación radial/cubital supera el umbral seguro de 25 mmHg (Keir 2007)
  if (wRU < wSpecRU.safeMin || wRU > wSpecRU.safeMax) {
    rulaWrist = Math.min(4, rulaWrist + 1);
  }

  // RULA Step 4 — Giro de muñeca / prono-supinación de antebrazo
  const prono = joints.forearmPronoSup ?? 0;
  const pSpec = JOINT_ROM_SPECS.forearmPronoSup;
  const rulaWristTwist = prono >= pSpec.safeMin && prono <= pSpec.safeMax ? 1 : 2;
  const rulaWristForearmTotal = rulaWrist + rulaWristTwist; // 2..6

  if (rulaWristForearmTotal >= 5) {
    if (maxRank < 2) {
      causes.push({
        joint: "rulaWristForearm",
        label: "RULA Muñeca + Giro (Steps 3–4)",
        value: rulaWristForearmTotal,
        zone: "risk",
      });
      alerts.push(
        `RIESGO · RULA Muñeca + Giro (${rulaWristForearmTotal}/6): postura combinada de muñeca y pronosupinación (McAtamney 1993, PMID 15676903)`
      );
    }
    maxRank = 2;
    rawScore += 20;
  }

  if (extraPinchStress >= 50) maxRank = Math.max(maxRank, 2);
  else if (extraPinchStress >= 25) maxRank = Math.max(maxRank, 1);
  rawScore += extraPinchStress;

  const level = maxRank === 2 ? "risk" : maxRank === 1 ? "caution" : "safe";
  const scorePct =
    level === "risk"
      ? clamp(Math.max(55, Math.round(rawScore)), 55, 100)
      : level === "caution"
        ? clamp(Math.max(25, Math.round(rawScore)), 25, 54)
        : clamp(Math.round(rawScore), 0, 24);

  return {
    scorePct,
    score01: +(scorePct / 100).toFixed(2),
    level,
    perJoint,
    causes,
    alerts,
    rula: {
      wristScore: rulaWrist,
      twistScore: rulaWristTwist,
      wristForearmTotal: rulaWristForearmTotal,
      reference: "McAtamney & Corlett 1993 (PMID 15676903) — solo Steps 3-4",
    },
  };
}

/**
 * Construye los 5 dedos (metacarpianos + falanges + articulaciones) a partir del marco del carpo/muñeca.
 * Marco local del carpo (`wristFrame`):
 *   +X = radial (lado pulgar; se invierte automáticamente para mano izquierda via `sideSign`)
 *   +Y = distal (hacia las puntas de los dedos)
 *   +Z = palmar (hacia el interior de la palma)
 */
function buildHandFromWristFrame(
  wristFrame,
  joints,
  sideSign = 1,
  surfaceField = null,
  anchorPinky = false,
  segmentLengths = SEGMENT_LENGTHS_CM
) {
  const S = segmentLengths;
  const palmarArchDeg = clamp(joints.palmarArch ?? 6, 0, 25);
  const sorl = joints.sorlCoupling !== false;
  const autoOpp = joints.cmcAutoOpposition !== false;

  const palmCenter = frameToWorld(wristFrame, [0, S.wristCarpiLen + 3.2, 0.25]);
  const thenarCenter = frameToWorld(wristFrame, [sideSign * 2.15, S.wristCarpiLen + 1.4, 0.85]);
  const hypothenarCenter = frameToWorld(wristFrame, [-sideSign * 2.25, S.wristCarpiLen + 1.5, 0.72]);

  const fingerKeys = ["thumb", "index", "middle", "ring", "pinky"];
  const fingers = {};

  for (const fk of fingerKeys) {
    const seg = S.fingers[fk];
    const jf = joints[fk] || {};
    const cmcLocal = [seg.cmcOffset[0] * sideSign, seg.cmcOffset[1], seg.cmcOffset[2]];

    // Marco base en la articulación carpometacarpiana (CMC)
    let cmcFrame = translateFrameLocal(wristFrame, cmcLocal);

    // Arco palmar cubital: 4º y 5º metacarpiano se flexionan suavemente hacia la palma
    if (fk === "ring") {
      cmcFrame = rotateFrameLocal(cmcFrame, "x", palmarArchDeg * 0.45);
      cmcFrame = rotateFrameLocal(cmcFrame, "y", -sideSign * palmarArchDeg * 0.35);
    } else if (fk === "pinky") {
      cmcFrame = rotateFrameLocal(cmcFrame, "x", palmarArchDeg * 0.95);
      cmcFrame = rotateFrameLocal(cmcFrame, "y", -sideSign * palmarArchDeg * 0.75);
    }

    if (fk === "thumb") {
      // PULGAR (D1): Articulación CMC en silla de montar (2 DoF activos + pronación axial conjunta!)
      const cmcFlex = clamp(jf.cmcFlex ?? 12, -15, 50);
      const cmcAbd = clamp(jf.cmcAbd ?? 24, 0, 60);
      const cmcPron = autoOpp
        ? clamp(0.55 * cmcAbd + 0.35 * cmcFlex, 0, 58)
        : clamp(jf.cmcPron ?? 18, 0, 60);
      const mcpFlex = clamp(jf.mcpFlex ?? 10, -5, 55);
      const ipFlex = clamp(jf.ipFlex ?? 8, -10, 80);

      // Orientación base anatómica del trapecio (~38° hacia radial y ~22° hacia palmar)
      let f = rotateFrameLocal(cmcFrame, "z", -sideSign * 34);
      f = rotateFrameLocal(f, "x", 18);
      // Aplicar silla de montar: Abducción palmar (+X), Flexión hacia palma (-Z*sideSign), Pronación conjunta (+Y*sideSign)
      f = rotateFrameLocal(f, "x", cmcAbd);
      f = rotateFrameLocal(f, "z", sideSign * cmcFlex * 0.85);
      f = rotateFrameLocal(f, "y", sideSign * cmcPron);

      const pCmc = [...f.origin];
      const mcpFrame0 = translateFrameLocal(f, [0, seg.metacarpal, 0]);
      const mcpFrame = rotateFrameLocal(mcpFrame0, "x", mcpFlex);
      const pMcp = [...mcpFrame.origin];

      const ipFrame0 = translateFrameLocal(mcpFrame, [0, seg.proximal, 0]);
      const ipFrame = rotateFrameLocal(ipFrame0, "x", ipFlex);
      const pIp = [...ipFrame.origin];

      const pTip = frameToWorld(ipFrame, [0, seg.distal, 0]);

      fingers.thumb = {
        id: "thumb",
        label: seg.label,
        radii: seg.radii,
        angles: { cmcFlex, cmcAbd, cmcPron: +cmcPron.toFixed(1), mcpFlex, ipFlex },
        joints: [
          { name: "CMC", pos: pCmc, frame: f },
          { name: "MCP", pos: pMcp, frame: mcpFrame },
          { name: "IP", pos: pIp, frame: ipFrame },
          { name: "TIP", pos: pTip, frame: ipFrame },
        ],
        bones: [
          { name: "Metacarpiano 1", a: pCmc, b: pMcp, radius: seg.radii[0] },
          { name: "Falange Proximal 1", a: pMcp, b: pIp, radius: seg.radii[1] },
          { name: "Falange Distal 1", a: pIp, b: pTip, radius: seg.radii[3] },
        ],
      };
    } else {
      // DEDOS 2–5: Metacarpiano + MCP (2 DoF) + PIP (1 DoF) + DIP (1 DoF, acoplamiento SORL opcional)
      const mcpFlex = clamp(
        jf.mcpFlex ?? 14,
        JOINT_ROM_SPECS.fingerMcpFlex.min, // -22° (B K MI et al. 2024, PMID 39345665)
        JOINT_ROM_SPECS.fingerMcpFlex.max
      );
      const mcpAbd = clamp(jf.mcpAbd ?? 0, -18, 18);
      const pipFlex = clamp(jf.pipFlex ?? 16, 0, 105);
      const dipFlex = sorl
        ? clamp(+(pipFlex * DIP_PIP_COUPLING_RATIO).toFixed(1), 0, 80) // Hahn 1995 (PMID 8543884): 0.76
        : clamp(jf.dipFlex ?? 10, 0, 80);

      // Divergencia anatómica suave de los metacarpianos en la palma
      const metaFan = fk === "index" ? -7.5 : fk === "middle" ? 0 : fk === "ring" ? 8.5 : 15.5;
      const metaFrame = rotateFrameLocal(cmcFrame, "z", sideSign * metaFan);
      const pCmc = [...metaFrame.origin];

      // MCP (2 DoF: flexión alrededor de +X palmar y abducción/aducción alrededor de +Z)
      let mcpFrame = translateFrameLocal(metaFrame, [0, seg.metacarpal, 0]);
      mcpFrame = rotateFrameLocal(mcpFrame, "z", -sideSign * mcpAbd);
      mcpFrame = rotateFrameLocal(mcpFrame, "x", mcpFlex);
      const pMcp = [...mcpFrame.origin];

      // PIP (1 DoF bisagra pura alrededor de +X)
      let pipFrame = translateFrameLocal(mcpFrame, [0, seg.proximal, 0]);
      pipFrame = rotateFrameLocal(pipFrame, "x", pipFlex);
      const pPip = [...pipFrame.origin];

      // DIP (1 DoF bisagra pura alrededor de +X)
      let dipFrame = translateFrameLocal(pipFrame, [0, seg.middle, 0]);
      dipFrame = rotateFrameLocal(dipFrame, "x", dipFlex);
      const pDip = [...dipFrame.origin];

      const pTip = frameToWorld(dipFrame, [0, seg.distal, 0]);
      let skinAnchor = null;

      // Detección no deformante de apoyo cutáneo (Meñique flexible en agarre lápiz; D1–D4 sujetan la sonda)
      if (surfaceField && anchorPinky && fk === "pinky") {
        const proj = surfaceField.projectPoint(pTip);
        const minClear = seg.radii[3] + 0.04;
        if (proj.signedDistanceCm <= minClear + 1.8) {
          skinAnchor = { point: proj.point, normal: proj.normal, finger: fk };
        }
      }

      fingers[fk] = {
        id: fk,
        label: seg.label,
        radii: seg.radii,
        angles: { mcpFlex, mcpAbd, pipFlex, dipFlex, sorlCoupled: sorl },
        skinAnchor,
        joints: [
          { name: "CMC", pos: pCmc, frame: metaFrame },
          { name: "MCP", pos: pMcp, frame: mcpFrame },
          { name: "PIP", pos: pPip, frame: pipFrame },
          { name: "DIP", pos: pDip, frame: dipFrame },
          { name: "TIP", pos: pTip, frame: dipFrame },
        ],
        bones: [
          { name: `Metacarpiano (${fk})`, a: pCmc, b: pMcp, radius: seg.radii[0] },
          { name: `Falange Proximal (${fk})`, a: pMcp, b: pPip, radius: seg.radii[1] },
          { name: `Falange Media (${fk})`, a: pPip, b: pDip, radius: seg.radii[2] },
          { name: `Falange Distal (${fk})`, a: pDip, b: pTip, radius: seg.radii[3] },
        ],
      };
    }
  }

  return { palmCenter, thenarCenter, hypothenarCenter, fingers };
}

/** Calcula puntos de referencia radiocarpianos en mundo para alinear epífisis radial, TFCC, escafoides, semilunar y piramidal. */
function buildRadiocarpalLandmarks(forearmDistalFrame, wristFrame, ulnaDist, radiusProx, s) {
  const ulnaVar = RADIOCARPAL_MORPHOMETRY.ulnarVarianceCm;
  return {
    lunateFossa: frameToWorld(forearmDistalFrame, [s * 0.18, 0.0, 0.0]),
    scaphoidFossa: frameToWorld(forearmDistalFrame, [s * 1.18, 0.12, 0.06]),
    radialStyloid: frameToWorld(forearmDistalFrame, [s * 1.78, 0.62, 0.12]),
    ulnarHead: [...ulnaDist],
    tfccCenter: frameToWorld(forearmDistalFrame, [-s * 1.05, 0.18 + ulnaVar, -0.03]),
    scaphoidCenter: frameToWorld(wristFrame, [s * 1.18, 0.44, 0.08]),
    lunateCenter: frameToWorld(wristFrame, [s * 0.16, 0.36, -0.02]),
    triquetrumCenter: frameToWorld(wristFrame, [-s * 0.92, 0.40, -0.05]),
    pronoAxisProx: [...radiusProx],
    pronoAxisDist: [...ulnaDist],
  };
}

/**
 * MODO 1 · CINEMÁTICA DIRECTA AISLADA PIEZA POR PIEZA (Antebrazo Radio/Cúbito -> Muñeca -> 5 Dedos).
 *
 * El carpo/muñeca se posiciona cerca del origen de estudio para inspeccionar claramente cada hueso,
 * mientras la cadena completa desde el hombro hasta la punta de los dedos respeta 100% los ángulos reales.
 */
export function solveIsolatedArmHandFK(rawJoints, opts = {}) {
  const joints = createNeutralHandJoints(rawJoints);
  joints.shoulderFlexExt = clamp(joints.shoulderFlexExt, JOINT_ROM_SPECS.shoulderFlexExt.min, JOINT_ROM_SPECS.shoulderFlexExt.max);
  joints.shoulderAbdAdd = clamp(joints.shoulderAbdAdd, JOINT_ROM_SPECS.shoulderAbdAdd.min, JOINT_ROM_SPECS.shoulderAbdAdd.max);
  joints.shoulderRot = clamp(joints.shoulderRot, JOINT_ROM_SPECS.shoulderRot.min, JOINT_ROM_SPECS.shoulderRot.max);
  joints.elbowFlex = clamp(joints.elbowFlex, JOINT_ROM_SPECS.elbowFlex.min, JOINT_ROM_SPECS.elbowFlex.max);
  joints.forearmPronoSup = clamp(joints.forearmPronoSup, JOINT_ROM_SPECS.forearmPronoSup.min, JOINT_ROM_SPECS.forearmPronoSup.max);
  joints.wristFlexExt = clamp(joints.wristFlexExt, JOINT_ROM_SPECS.wristFlexExt.min, JOINT_ROM_SPECS.wristFlexExt.max);
  joints.wristRadUln = clamp(joints.wristRadUln, JOINT_ROM_SPECS.wristRadUln.min, JOINT_ROM_SPECS.wristRadUln.max);
  joints.palmarArch = clamp(joints.palmarArch, JOINT_ROM_SPECS.palmarArch.min, JOINT_ROM_SPECS.palmarArch.max);
  const S = getSegmentLengths(opts.operatorProfile);
  const s = joints.handedness === "left" ? -1 : 1; // +1 derecha, -1 izquierda
  const anchorAtWrist = opts.anchorAtWrist !== false;

  // 1. Hombro (3 DoF) en origen provisional
  // Marco derecho consistente para ambas extremidades (+X derecha mundo, +Y abajo húmero, +Z anterior/adelante)
  // así el codo izquierdo flexiona hacia adelante igual que el derecho y la mano izquierda no queda invertida.
  let shoulderFrame = makeFrame([0, 0, 0], [1, 0, 0], [0, -1, 0], [0, 0, 1]);
  shoulderFrame = rotateFrameLocal(shoulderFrame, "x", joints.shoulderFlexExt);
  shoulderFrame = rotateFrameLocal(shoulderFrame, "z", -s * joints.shoulderAbdAdd);
  shoulderFrame = rotateFrameLocal(shoulderFrame, "y", s * joints.shoulderRot);

  // 2. Codo (1 DoF: flexión pura humerocubital alrededor de +X)
  let elbowFrame = translateFrameLocal(shoulderFrame, [0, S.humerus, 0]);
  elbowFrame = rotateFrameLocal(elbowFrame, "x", joints.elbowFlex);

  // 3. Antebrazo: CÚBITO fijo + RADIO unido rígidamente al escafoides/semilunar en Prono-Supinación (King 1986, Galik 2007)
  const uDistX = RADIOCARPAL_MORPHOMETRY.ulnaDistLocalX;     // -1.15 cm
  const rDistX = RADIOCARPAL_MORPHOMETRY.radiusDistLocalX;   // +0.78 cm
  const uProxX = RADIOCARPAL_MORPHOMETRY.ulnaProxLocalX;     // -1.15 cm
  const rProxX = RADIOCARPAL_MORPHOMETRY.radiusProxLocalX;   // +1.20 cm
  const ulnaVar = RADIOCARPAL_MORPHOMETRY.ulnarVarianceCm;   // -0.02 cm

  // Cúbito: lado cubital (-s*X) del codo hasta la cabeza cubital distal (estacionario al pronar/supinar)
  const ulnaProx = frameToWorld(elbowFrame, [s * uProxX, 0.0, 0.0]);
  const ulnaDist = frameToWorld(elbowFrame, [s * uDistX, S.ulna, 0.0]);

  // Marco DRUJ centrado en la cabeza cubital distal; gira +s*forearmPronoSup alrededor de +Y:
  //   0° = neutro (pulgar arriba +Y mundo, palma hacia medial -s*X mundo),
  //   +85° = supinación (palma arriba +Y mundo, radio paralelo), -85° = pronación (palma abajo, radio cruza por delante)
  let drujFrame = makeFrame(
    ulnaDist,
    scale3(elbowFrame.z, s),
    elbowFrame.y,
    scale3(elbowFrame.x, -s)
  );
  drujFrame = rotateFrameLocal(drujFrame, "y", s * joints.forearmPronoSup);

  // Centro distal del antebrazo/muñeca y centro articular distal del radio SIEMPRE bajo escafoides y semilunar
  const forearmDistalOrigin = frameToWorld(drujFrame, [-s * uDistX, 0.0, 0.0]);
  const forearmDistalFrame = {
    origin: forearmDistalOrigin,
    x: [...drujFrame.x],
    y: [...drujFrame.y],
    z: [...drujFrame.z],
  };
  const radiusDist = frameToWorld(forearmDistalFrame, [s * rDistX, ulnaVar, 0.02]);

  // Cabeza radial lateral en el codo: resolver coordenada axial para mantener longitud EXACTA S.radius
  const relRadDist = sub3(radiusDist, elbowFrame.origin);
  const rDistElX = dot3(relRadDist, elbowFrame.x);
  const rDistElY = dot3(relRadDist, elbowFrame.y);
  const rDistElZ = dot3(relRadDist, elbowFrame.z);
  const rProxElX = s * rProxX;
  const rProxElZ = 0.10;
  const dxR = rDistElX - rProxElX;
  const dzR = rDistElZ - rProxElZ;
  const rProxElY = rDistElY - Math.sqrt(Math.max(1, S.radius * S.radius - dxR * dxR - dzR * dzR));
  const radiusProx = frameToWorld(elbowFrame, [rProxElX, rProxElY, rProxElZ]);

  // 4. Muñeca (2 DoF: Flexión/Extensión alrededor de +X radial, Desviación Radial/Cubital alrededor de +Z palmar)
  let wristFrame = rotateFrameLocal(forearmDistalFrame, "x", joints.wristFlexExt);
  wristFrame = rotateFrameLocal(wristFrame, "z", s * joints.wristRadUln);

  // Si estamos en modo de inspección aislada, centramos la escena en la muñeca/palma para encuadre cómodo
  const shift = anchorAtWrist
    ? sub3([0, -2.5, 4.5], wristFrame.origin)
    : [0, 0, 0];

  const shiftPt = (p) => add3(p, shift);
  const shiftFrame = (f) => ({
    origin: shiftPt(f.origin),
    x: [...f.x],
    y: [...f.y],
    z: [...f.z],
  });

  const sWristFrame = shiftFrame(wristFrame);
  const sForearmDistalFrame = shiftFrame(forearmDistalFrame);
  const sElbowFrame = shiftFrame(elbowFrame);
  const sShoulderFrame = shiftFrame(shoulderFrame);
  const sUlnaDist = shiftPt(ulnaDist);
  const sRadiusProx = shiftPt(radiusProx);

  const handParts = buildHandFromWristFrame(sWristFrame, joints, s, opts.surfaceField || null, false, S);
  const ergonomics = evaluateHandErgonomics(joints, 0);
  const radiocarpalLandmarks = buildRadiocarpalLandmarks(sForearmDistalFrame, sWristFrame, sUlnaDist, sRadiusProx, s);

  return {
    mode: "isolated_fk",
    handedness: joints.handedness,
    joints,
    ergonomics,
    frames: {
      shoulder: sShoulderFrame,
      elbow: sElbowFrame,
      forearmDistal: sForearmDistalFrame,
      wrist: sWristFrame,
    },
    radiocarpalLandmarks,
    armBones: {
      humerus: { a: shiftPt(shoulderFrame.origin), b: shiftPt(elbowFrame.origin), radius: 1.55 },
      ulna: { a: shiftPt(ulnaProx), b: sUlnaDist, radius: 0.72 },
      radius: { a: sRadiusProx, b: shiftPt(radiusDist), radius: 0.76 },
    },
    palmCenter: handParts.palmCenter,
    thenarCenter: handParts.thenarCenter,
    hypothenarCenter: handParts.hypothenarCenter,
    fingers: handParts.fingers,
    skinAnchors: Object.values(handParts.fingers)
      .map((f) => f.skinAnchor)
      .filter(Boolean),
  };
}

/**
 * MODO 2 · MANO BIOMECÁNICA ACOPLADA AL TRANSDUCTOR Y A LA SUPERFICIE.
 *
 * Mapea fisiológicamente las 5 maniobras del `ContactPacket` del transductor a los ángulos reales
 * de Hombro, Codo, Prono-Supinación radiocubital, Muñeca y Dedos según el agarre seleccionado
 * (`palmar` | `pencil` | `pinch`), y calcula el contacto real del meñique/hipotenar sobre la superficie.
 */
export function solveHandCoupledToTransducer(contactPacket, gripId = "pencil", surfaceField = null, opts = {}) {
  const grip = GRIP_PROFILES[gripId] || GRIP_PROFILES.pencil;
  const handedness = opts.handedness || "right";
  const s = handedness === "left" ? -1 : 1;
  const pose = contactPacket.pose;
  const mv = contactPacket.maneuvers;
  const comp01 = clamp((mv.compressPct || 0) / 100, 0, 1);

  // 1. Mapeo biomecánico Maniobra -> Articulaciones reales con seguimiento de topes ROM
  const clampedJoints = [];
  const clampTracked = (key, requested) => {
    const spec = JOINT_ROM_SPECS[key];
    const clamped = clamp(requested, spec.min, spec.max);
    if (Math.abs(clamped - requested) > 1e-6) {
      clampedJoints.push({
        joint: key,
        label: spec.label,
        requested: +requested.toFixed(1),
        clamped,
        bound: requested < spec.min ? "min" : "max",
      });
    }
    return clamped;
  };

  //    - Rotate -> Prono-supinación radiocubital (primaria) + rotación interna de hombro
  //    - Tilt   -> Flexión/extensión de muñeca (75%) + flexión de codo
  //    - Rock   -> Desviación radial/cubital de muñeca (70% -> dispara alerta WRMSD si Rock es extremo!)
  //    - Slide  -> Abducción y flexión de hombro + ajuste de codo (sin doblar la muñeca!)
  //    - Compress -> Empuje axial + leve incremento de flexión digital de sujeción
  const forearmPronoSup = clampTracked("forearmPronoSup", grip.pronoBias - s * mv.rotateDeg * 0.55);
  const wristFlexExt = clampTracked("wristFlexExt", grip.wristBiasFlexExt + mv.tiltDeg * 0.68);
  const wristRadUln = clampTracked("wristRadUln", grip.wristBiasRadUln + s * mv.rockDeg * 0.72);
  const shoulderAbdAdd = clampTracked("shoulderAbdAdd", 14 + Math.max(0, -s * mv.slideU) * 3.8 + comp01 * 8);
  const shoulderFlexExt = clampTracked("shoulderFlexExt", 18 + mv.slideV * 3.2);
  const shoulderRot = clampTracked("shoulderRot", -s * mv.rotateDeg * 0.25);
  const elbowFlex = clampTracked("elbowFlex", 92 - mv.slideV * 2.4 - comp01 * 12);

  const presetKey =
    gripId === "palmar" ? "grip_palmar" : gripId === "pinch" ? "grip_pinch_risk" : "grip_pencil";
  const baseGripJoints = HAND_PRESETS[presetKey].joints;

  const squeeze = comp01 * 10;
  const thumbMcpReq = baseGripJoints.thumb.mcpFlex + squeeze;
  const thumbMcpClamped = clampTracked("thumbMcpFlex", thumbMcpReq);
  const idxPipReq = baseGripJoints.index.pipFlex + squeeze;
  const idxPipClamped = clampTracked("fingerPipFlex", idxPipReq);
  const midPipReq = baseGripJoints.middle.pipFlex + squeeze;
  const midPipClamped = clampTracked("fingerPipFlex", midPipReq);

  const limitReached = clampedJoints.length > 0;
  const limitWarnings = clampedJoints.map(
    (c) => `Tope articular alcanzado: ${c.label} (${c.requested}° → ${c.clamped}°)`
  );

  const joints = createNeutralHandJoints({
    ...baseGripJoints,
    handedness,
    shoulderFlexExt,
    shoulderAbdAdd,
    shoulderRot,
    elbowFlex,
    forearmPronoSup,
    wristFlexExt,
    wristRadUln,
    thumb: { ...baseGripJoints.thumb, mcpFlex: thumbMcpClamped },
    index: { ...baseGripJoints.index, pipFlex: idxPipClamped },
    middle: { ...baseGripJoints.middle, pipFlex: midPipClamped },
  });

  // 2. Anclar el marco del carpo/muñeca con la pose calibrada 6-DoF en lazo cerrado (M-PRO-14):
  //    Marco anatómico corregido para mano derecha (s = +1):
  //      +X_w = -beamDir      (eje radial/pulgar apunta hacia arriba/cintura alta de la sonda)
  //      +Y_w = +planeNormal  (eje distal cruza desde la cara del pulgar -planeNormal hacia D2–D4 +planeNormal)
  //      +Z_w = +markDir      (palma mira directamente hacia el borde estrecho -markDir / cuerpo de la sonda,
  //                            palmFacingDot = 0.97–1.00, 0 penetraciones en palma, metacarpianos y falanges)
  //    Espejado exacto para mano izquierda (s = -1).
  const probeType = opts.probeType || contactPacket.probeType || contactPacket.probeSpec?.id || "linear";
  const useFcoRig = Boolean(opts.useFcoRig);
  let gripTargets = computeGripTargets(
    probeType,
    grip.id,
    handedness,
    useFcoRig,
    useFcoRig ? mv : null,
    0
  );
  const wp = gripTargets.wristPose;
  const compDrop = useFcoRig && gripTargets.dynamicPivot
    ? gripTargets.dynamicPivot.compShaftShift
    : comp01 * 0.35;
  const wristOrigin = add3(
    add3(
      add3(pose.origin, scale3(pose.markDir, wp.wx)),
      scale3(pose.planeNormal, s * wp.wy)
    ),
    scale3(pose.beamDir, wp.wz + compDrop)
  );

  let wristFrame = makeFrame(
    wristOrigin,
    scale3(pose.beamDir, -s),
    scale3(pose.planeNormal, s),
    pose.markDir
  );
  wristFrame = rotateFrameLocal(wristFrame, "x", wp.rx);
  wristFrame = rotateFrameLocal(wristFrame, "y", wp.ry * s);
  wristFrame = rotateFrameLocal(wristFrame, "z", wp.rz * s);
  if (useFcoRig && gripTargets.dynamicPivot) {
    const dp = gripTargets.dynamicPivot;
    const gripPivot = probeLocalToWorld([0, 0, dp.pivotLocalZ], pose);
    wristFrame = pivotFrameAround(wristFrame, gripPivot, pose.markDir, dp.tiltCompDeg);
    wristFrame = pivotFrameAround(wristFrame, gripPivot, pose.planeNormal, dp.rockCompDeg);
    wristFrame = pivotFrameAround(wristFrame, gripPivot, pose.beamDir, dp.rotCompDeg);
  }

  const S = getSegmentLengths(opts.operatorProfile);
  const fcoProfileScale = clamp(S.fingers.middle.metacarpal / 6.5, 0.82, 1.22);
  const isRightHand = handedness !== "left";

  // 2b. IK de los 5 dedos sobre la carcasa real de la sonda + anclaje cutáneo (meñique/anular en lápiz)
  //     Cuando `useFcoRig = true`, resuelve DIRECTAMENTE sobre la cadena real de `fco-hand.bin` (0 mm desfase).
  //     M-PRO-24: en arrastre interactivo con `warmStartJoints`, refina desde la postura previa ([6,3,1]°).
  const fastInteractive = Boolean(opts.fastInteractive && opts.warmStartJoints && useFcoRig);
  if (fastInteractive) {
    for (const fk of ["thumb", "index", "middle", "ring", "pinky"]) {
      if (opts.warmStartJoints[fk]) {
        joints[fk] = { ...joints[fk], ...opts.warmStartJoints[fk] };
      }
    }
  }
  const enableGripIK = opts.enableGripIK !== false;
  const runFingerIKPass = (refineOnly = false) => {
    const contacts = [];
    const palmarArchDeg = clamp(joints.palmarArch ?? 6, 0, 25);
    for (const fk of ["thumb", "index", "middle", "ring", "pinky"]) {
      const seg = S.fingers[fk];
      const cmcLocal = [seg.cmcOffset[0] * s, seg.cmcOffset[1], seg.cmcOffset[2]];
      let cmcFrame = translateFrameLocal(wristFrame, cmcLocal);
      if (fk === "ring") {
        cmcFrame = rotateFrameLocal(cmcFrame, "x", palmarArchDeg * 0.45);
        cmcFrame = rotateFrameLocal(cmcFrame, "y", -s * palmarArchDeg * 0.35);
      } else if (fk === "pinky") {
        cmcFrame = rotateFrameLocal(cmcFrame, "x", palmarArchDeg * 0.95);
        cmcFrame = rotateFrameLocal(cmcFrame, "y", -s * palmarArchDeg * 0.75);
      }
      const tSpec = gripTargets.fingers[fk];
      const ikRes = solveFingerIKToTarget({
        fingerId: fk,
        cmcFrame,
        seg,
        sideSign: s,
        initialAngles: joints[fk],
        role: tSpec.role,
        targetLocal: tSpec.localPoint,
        targetNormalLocal: tSpec.localNormal,
        sorl: joints.sorlCoupling !== false,
        autoOpp: joints.cmcAutoOpposition !== false,
        probeType,
        probePose: pose,
        surfaceField,
        refineOnly,
        evalChainOverride: useFcoRig
          ? (candAng) => evalFcoFingerChainWorld(fk, wristFrame, candAng, isRightHand, fcoProfileScale, joints.sorlCoupling !== false)
          : null,
        pinkyBias: tSpec.pinkyBias || null,
        preferInitialContinuity: Boolean(opts.preferInitialContinuity || (opts.warmStartJoints && useFcoRig)),
      });
      joints[fk] = { ...joints[fk], ...ikRes.angles };
      contacts.push(ikRes);
    }
    return contacts;
  };
  let gripContacts = enableGripIK ? runFingerIKPass(fastInteractive) : [];

  // Elevación rígida iterativa anti-penetración (cero estiramiento de falanges sobre cualquier superficie)
  let handParts = buildHandFromWristFrame(
    wristFrame,
    joints,
    s,
    surfaceField,
    grip.usesPinkyAnchor,
    S
  );
  if (surfaceField) {
    const minClearCm = 0.36;
    const liftAboveSurface = (maxPasses = 4) => {
      let accumulatedAxial = 0;
      const maxAxial = 2.6;
      for (let pass = 0; pass < maxPasses; pass++) {
        const checkPts = useFcoRig
          ? [
              wristFrame.origin,
              frameToWorld(wristFrame, [0, 5.8 * fcoProfileScale, 0.3 * fcoProfileScale]),
              ...["thumb", "index", "middle", "ring", "pinky"].flatMap(
                (fk) => evalFcoFingerChainWorld(fk, wristFrame, joints[fk], isRightHand, fcoProfileScale, joints.sorlCoupling !== false).pts
              ),
            ]
          : [
              wristFrame.origin,
              handParts.palmCenter,
              handParts.thenarCenter,
              handParts.hypothenarCenter,
              ...Object.values(handParts.fingers).flatMap((f) => f.joints.map((jt) => jt.pos)),
            ];
        let minDist = Infinity;
        let liftNormal = scale3(pose.beamDir, -1);
        for (const pt of checkPts) {
          const proj = surfaceField.projectPoint(pt);
          if (proj.signedDistanceCm < minDist) {
            minDist = proj.signedDistanceCm;
            const nLen = Math.hypot(proj.normal[0], proj.normal[1], proj.normal[2]);
            if (nLen > 1e-4) liftNormal = scale3(proj.normal, 1 / nLen);
          }
        }
        if (minDist >= minClearCm) break;
        const lift = minClearCm - minDist + 0.04;
        if (useFcoRig) {
          const probeUp = scale3(pose.beamDir, -1);
          const cosUp = dot3(probeUp, liftNormal);
          const remAxial = Math.max(0, maxAxial - accumulatedAxial);
          if (cosUp > 0.45 && remAxial > 0.01) {
            const slide = Math.min(lift / cosUp, remAxial);
            accumulatedAxial += slide;
            wristFrame = {
              ...wristFrame,
              origin: add3(wristFrame.origin, scale3(probeUp, slide)),
            };
            const covered = slide * cosUp;
            if (covered < lift - 1e-3) {
              wristFrame = {
                ...wristFrame,
                origin: add3(wristFrame.origin, scale3(liftNormal, lift - covered)),
              };
            }
          } else {
            wristFrame = {
              ...wristFrame,
              origin: add3(wristFrame.origin, scale3(liftNormal, lift)),
            };
          }
        } else {
          accumulatedAxial += lift;
          wristFrame = {
            ...wristFrame,
            origin: add3(wristFrame.origin, scale3(liftNormal, lift)),
          };
        }
        handParts = buildHandFromWristFrame(
          wristFrame,
          joints,
          s,
          surfaceField,
          grip.usesPinkyAnchor,
          S
        );
      }
      return accumulatedAxial;
    };

    // M-PRO-21: ante maniobras activas (p. ej. Tilt -45° + Rock ±35°), pivotar la muñeca
    // hacia arriba alrededor del centro de agarre mantiene los dedos pegados al cuerpo de la sonda
    // sin alterar los presets neutros de M-PRO-16/17/18.
    let didPivotLift = false;
    let pivotLiftDeg = 0;
    const hasManeuver =
      Math.abs(mv.tiltDeg || 0) > 1 ||
      Math.abs(mv.rockDeg || 0) > 1 ||
      Math.abs(mv.rotateDeg || 0) > 1 ||
      Math.abs(mv.slideU || 0) > 0.1 ||
      Math.abs(mv.slideV || 0) > 0.1 ||
      Math.abs((mv.compressPct ?? 12) - 12) > 2;
    if (useFcoRig && hasManeuver) {
      const gripPivot = probeLocalToWorld([0, 0, -3.3], pose);
      const maxPivotIts = fastInteractive ? 14 : 28;
      for (let pIt = 0; pIt < maxPivotIts; pIt++) {
        const probePts = [
          wristFrame.origin,
          frameToWorld(wristFrame, [0, 5.8 * fcoProfileScale, 0.3 * fcoProfileScale]),
          ...["thumb", "index", "middle", "ring", "pinky"].flatMap(
            (fk) => evalFcoFingerChainWorld(fk, wristFrame, joints[fk], isRightHand, fcoProfileScale, joints.sorlCoupling !== false).pts
          ),
        ];
        let minD = Infinity;
        for (const pt of probePts) {
          const sd = surfaceField.projectPoint(pt).signedDistanceCm;
          if (sd < minD) minD = sd;
        }
        if (minD >= minClearCm) break;
        // Probar pequeño giro en markDir (+) y planeNormal (-) y aplicar el que más eleva respecto de piel
        const candA = pivotFrameAround(wristFrame, gripPivot, pose.markDir, 2.5 * s);
        const candB = pivotFrameAround(wristFrame, gripPivot, pose.planeNormal, -2.5);
        const minOf = (fr) => {
          let m = surfaceField.projectPoint(fr.origin).signedDistanceCm;
          for (const fk of ["thumb", "index", "middle", "ring", "pinky"]) {
            for (const pt of evalFcoFingerChainWorld(fk, fr, joints[fk], isRightHand, fcoProfileScale, joints.sorlCoupling !== false).pts) {
              const sd = surfaceField.projectPoint(pt).signedDistanceCm;
              if (sd < m) m = sd;
            }
          }
          return m;
        };
        const mA = minOf(candA);
        const mB = minOf(candB);
        if (Math.max(mA, mB) <= minD + 0.01) break;
        wristFrame = mA >= mB ? candA : candB;
        didPivotLift = true;
        pivotLiftDeg += 2.5;
      }
    }

    const totalLift = liftAboveSurface(4);
    // Si se deslizó/elevó la muñeca para despejar piel, actualizar objetivos axiales en FCO
    // para que el pulgar y los dedos permanezcan SIEMPRE pegados a la carcasa.
    if (enableGripIK && (totalLift > 0.02 || didPivotLift)) {
      if (useFcoRig) {
        gripTargets = computeGripTargets(probeType, grip.id, handedness, true, mv, totalLift);
        gripContacts = runFingerIKPass(fastInteractive);
      } else {
        gripContacts = runFingerIKPass(totalLift <= 0.25);
      }
      handParts = buildHandFromWristFrame(
        wristFrame,
        joints,
        s,
        surfaceField,
        grip.usesPinkyAnchor,
        S
      );
      liftAboveSurface(3);
    }
    // Actualizar distancias cutáneas, de carcasa y contacto real post-elevación
    for (const c of gripContacts) {
      const f = handParts.fingers[c.fingerId];
      const tipPos = useFcoRig
        ? evalFcoFingerChainWorld(c.fingerId, wristFrame, joints[c.fingerId], isRightHand, fcoProfileScale, joints.sorlCoupling !== false).tip
        : f?.joints?.[f.joints.length - 1]?.pos;
      if (tipPos) {
        const proj = surfaceField.projectPoint(tipPos);
        c.skinSignedDistCm = +proj.signedDistanceCm.toFixed(3);
        c.housingSignedDistCm = +probeHousingSignedDistance(
          probeType,
          worldToProbeLocal(tipPos, pose)
        ).toFixed(3);
        if (c.role === "probe") {
          const pProj = projectPointToProbeSurface(probeType, worldToProbeLocal(tipPos, pose));
          c.surfacePoint = probeLocalToWorld(pProj.localPoint, pose);
          const ln = pProj.localNormal;
          c.normalWorld = norm3([
            pose.markDir[0] * ln[0] + pose.planeNormal[0] * ln[1],
            pose.markDir[1] * ln[0] + pose.planeNormal[1] * ln[1],
            pose.markDir[2] * ln[0] + pose.planeNormal[2] * ln[1],
          ]);
          const tipR = S.fingers[c.fingerId]?.radii?.[3] ?? 0.35;
          c.touching = c.housingSignedDistCm >= -0.15 && c.housingSignedDistCm <= tipR + 0.55;
        }
      }
    }
  }

  // 3. Cinemática Inversa real hombro–codo–antebrazo–muñeca (M-PRO-2/M-PRO-6: longitudes exactas y coherencia sobre piel)
  const limbIK = solveUpperLimbIK({
    wristFrame,
    handedness,
    forearmPronoSup,
    wristFlexExt,
    wristRadUln,
    shoulderHint: opts.shoulderHint || null,
    segmentLengths: S,
    elbowFlexDeg: elbowFlex,
    surfaceUp: scale3(pose.beamDir, -1),
    surfaceField,
  });

  // Evaluar ergonomía WRMSD incluyendo estrés de pinza del agarre + presión aplicada
  const extraPinch = grip.pinchStressBase * (0.65 + 0.6 * comp01);
  const ergonomics = evaluateHandErgonomics(joints, extraPinch);

  // Evaluar físicas de agarre mano ↔ transductor ↔ piel (M-PRO-4)
  const gripPhysics = evaluateGripPhysics({
    contactPacket,
    gripContacts,
    gripId: grip.id,
    handFrames: limbIK.frames,
  });

  const radiocarpalLandmarks = buildRadiocarpalLandmarks(
    limbIK.frames.forearmDistal,
    limbIK.frames.wrist,
    limbIK.armBones.ulna.b,
    limbIK.armBones.radius.a,
    s
  );

  return {
    mode: "coupled_transducer",
    probeType,
    gripId: grip.id,
    gripLabel: grip.label,
    handedness,
    joints,
    gripContacts,
    gripPhysics,
    limitReached,
    clampedJoints,
    limitWarnings,
    ergonomics,
    wristKinematics: limbIK.wristKinematics,
    ikAngles: limbIK.ikAngles,
    torsoShiftCm: limbIK.torsoShiftCm,
    frames: limbIK.frames,
    radiocarpalLandmarks,
    armBones: limbIK.armBones,
    palmCenter: handParts.palmCenter,
    thenarCenter: handParts.thenarCenter,
    hypothenarCenter: handParts.hypothenarCenter,
    fingers: handParts.fingers,
    skinAnchors: Object.values(handParts.fingers)
      .map((f) => f.skinAnchor)
      .filter(Boolean),
  };
}

/**
 * Motor Cinemático Puro del Transductor Ecográfico en SE(3) + Solver de Huella 9 Puntos
 * (`objetos/transductor/cinematica-se3.mjs`).
 *
 * CERO dependencias de DOM, Canvas ni WebGL. 100% reutilizable y verificable en Node/Python.
 *
 * Mejoras clave respecto a `lib/probe-geometry.mjs`:
 *   1. Separa explícitamente el marco de deslizamiento (`slideFrame`: "local" vs "anatomical"):
 *      - "local": In-plane (a lo largo de markDir rotado) y Out-of-plane (a lo largo de planeNormal rotado).
 *      - "anatomical": Ejes fijos de la superficie (tangentU, tangentV).
 *   2. Integración geodésica con transporte paralelo sobre cualquier `SurfaceField` (Nivel 0..5).
 *   3. Orden intrínseco clínico con pivote exacto en la piel:
 *      Slide(u,v) -> Rotate(beamDir) -> Tilt(markDir') -> Rock(planeNormal'') -> Compress(-surfaceNormal).
 *   4. Devuelve tanto `pose` (final) como `neutralPose` (0° Rotate/Tilt/Rock en el punto de contacto),
 *      corrigiendo el bug donde los arcos angulares giraban junto con la sonda.
 *   5. Solver de contacto de huella de 9 puntos (`ContactPacket`):
 *      - Evalúa `airGapMm`, puenteo de gel (<= 0.35 cm, Z_gel = 1.48), dropout aéreo (R = 0.999)
 *        y tope rígido óseo en centro y bordes del lente.
 *   6. Matriz de factibilidad y sinergias entre maniobras simultáneas (cono polar máximo,
 *      compensación Rock+Compress, fricción gel vs seco).
 */

import {
  DEG2RAD,
  RAD2DEG,
  clamp,
  dot3,
  add3,
  sub3,
  scale3,
  cross3,
  norm3,
  rotateAroundAxis,
  parallelTransport,
} from "../../superficies-base/surface-contract.mjs?v=20261220m";

export const MANEUVER_LIMITS = Object.freeze({
  rotateDeg: [-180, 180],
  tiltDeg: [-45, 45],
  rockDeg: [-35, 35],
  compressPct: [0, 100],
  maxPolarAngleDeg: 72, // Límite físico combinado Tilt + Rock respecto a -surfaceNormal
  gelBridgeMaxCm: 0.35, // 3.5 mm (idéntico a sim_tx_torax_fisica.py)
  dryBridgeMaxCm: 0.04, // 0.4 mm sin gel -> aire inmediato
  periosteumGuardCm: 0.14,
});

export const CLINICAL_ROTATE_SNAPS_DEG = Object.freeze([-180, -90, -45, 0, 45, 90, 180]);

/** Crea un estado inicial limpio de las 5 maniobras del transductor. */
export function createTransducerState(overrides = {}) {
  return {
    probeType: overrides.probeType || "linear", // linear | phased | curvilinear
    slideU: overrides.slideU ?? 0, // cm (eje X / in-plane o anatómico)
    slideV: overrides.slideV ?? 0, // cm (eje Y / out-of-plane o anatómico)
    slideFrame: overrides.slideFrame || "local", // "local" (in-plane/out-of-plane) | "anatomical"
    rotateDeg: overrides.rotateDeg ?? 0, // [-180, 180]
    tiltDeg: overrides.tiltDeg ?? 0, // [-45, 45] fuera del plano (alrededor de markDir)
    rockDeg: overrides.rockDeg ?? 0, // [-35, 35] dentro del plano (alrededor de planeNormal)
    compressPct: overrides.compressPct ?? 12, // [0, 100] presión normal
    useGel: overrides.useGel ?? true,
    snapRotate: overrides.snapRotate ?? false,
  };
}

/** Aplica imán/snap suave en ángulos clínicos clave (0°, ±45°, ±90°, ±180°) si está activo. */
export function applyClinicalRotateSnap(deg, enabled = false, thresholdDeg = 4.0) {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a === -180 && deg > 0) a = 180;
  if (!enabled) return a;
  for (const snap of CLINICAL_ROTATE_SNAPS_DEG) {
    if (Math.abs(a - snap) <= thresholdDeg) return snap;
  }
  return a;
}

/**
 * Convierte un incremento de desplazamiento en marco local de la sonda (inPlane, outOfPlane)
 * a coordenadas superficiales (dU, dV) considerando la rotación axial actual `rotateDeg`.
 */
export function mapSlideDeltaToSurface(dInPlaneCm, dOutOfPlaneCm, rotateDeg, slideFrame = "local") {
  if (slideFrame === "anatomical") {
    return { dU: dInPlaneCm, dV: dOutOfPlaneCm };
  }
  const rad = rotateDeg * DEG2RAD;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  // En marco base: +markDir = +u, +planeNormal = -v (porque beamDir = -Z, beam x mark = [0,0,-1]x[1,0,0] = [0,-1,0])
  // Al rotar markDir alrededor de beamDir (-Z) por +rad:
  // markDir' = [cos(rad), -sin(rad), 0], planeNormal' = [-sin(rad), -cos(rad), 0]
  const dU = dInPlaneCm * c - dOutOfPlaneCm * s;
  const dV = -dInPlaneCm * s - dOutOfPlaneCm * c;
  return { dU, dV };
}

/**
 * Resuelve la pose exacta SE(3) del transductor y el paquete completo de contacto físico (`ContactPacket`)
 * sobre CUALQUIER superficie que cumpla `BaseSurfaceField`.
 *
 * @param {import('../../superficies-base/surface-contract.mjs').BaseSurfaceField} surfaceField
 * @param {object} txState - Estado creado con `createTransducerState()`
 * @param {object} probeSpec - Especificación geométrica (`footprintWidthCm`, `sectorType`, etc.)
 * @returns {object} ContactPacket inmutable para el frame
 */
export function solveTransducerOnSurface(surfaceField, txState, probeSpec) {
  const useGel = txState.useGel !== false;
  const rotateDeg = applyClinicalRotateSnap(
    clamp(txState.rotateDeg || 0, ...MANEUVER_LIMITS.rotateDeg),
    Boolean(txState.snapRotate)
  );
  const tiltDeg = clamp(txState.tiltDeg || 0, ...MANEUVER_LIMITS.tiltDeg);
  const rockDeg = clamp(txState.rockDeg || 0, ...MANEUVER_LIMITS.rockDeg);
  const compress01 = clamp((txState.compressPct || 0) / 100, 0, 1);

  const targetU = clamp(txState.slideU || 0, surfaceField.uMin, surfaceField.uMax);
  const targetV = clamp(txState.slideV || 0, surfaceField.vMin, surfaceField.vMax);

  // 1. Integración geodésica desde (0, 0) hasta (targetU, targetV) con transporte paralelo
  let curSample = surfaceField.sampleAt(0, 0);
  let basePose = surfaceField.getNeutralBasePose(0, 0);
  let curBeam = [...basePose.beamDir];
  let curMark = [...basePose.markDir];
  let curPlaneN = [...basePose.planeNormal];

  const distUV = Math.hypot(targetU, targetV);
  if (distUV > 1e-5) {
    const steps = Math.max(2, Math.min(32, Math.ceil(distUV / 0.4)));
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      const prevN = curSample.normal;
      const nextSample = surfaceField.sampleAt(targetU * f, targetV * f);
      const nextN = nextSample.normal;

      curBeam = norm3(parallelTransport(curBeam, prevN, nextN));
      curMark = norm3(parallelTransport(curMark, prevN, nextN));
      curMark = norm3(sub3(curMark, scale3(curBeam, dot3(curMark, curBeam))));
      curPlaneN = norm3(cross3(curBeam, curMark));
      curSample = nextSample;
    }
  }

  // Pose neutra (0° Rotate, 0° Tilt, 0° Rock) exactamente en el punto de contacto actual
  const neutralPose = {
    origin: [...curSample.point],
    beamDir: [...curBeam],
    markDir: [...curMark],
    planeNormal: [...curPlaneN],
    surfaceNormal: [...curSample.normal],
  };

  // 2. Composición intrínseca de rotaciones alrededor del pivote cutáneo:
  //    (a) Rotate alrededor de beamDir
  let beamDir = [...curBeam];
  let markDir = norm3(rotateAroundAxis(curMark, beamDir, rotateDeg * DEG2RAD));
  let planeNormal = norm3(cross3(beamDir, markDir));

  // Guardar marco tras Rotate (útil para dibujar arcos de Tilt y Rock desde su 0° real!)
  const afterRotatePose = {
    beamDir: [...beamDir],
    markDir: [...markDir],
    planeNormal: [...planeNormal],
  };

  //    (b) Tilt / Fan alrededor de markDir rotado (barrido fuera del plano)
  if (Math.abs(tiltDeg) > 1e-5) {
    beamDir = norm3(rotateAroundAxis(beamDir, markDir, tiltDeg * DEG2RAD));
    planeNormal = norm3(cross3(beamDir, markDir));
  }

  //    (c) Rock / Heel-Toe alrededor de planeNormal inclinado (balanceo en plano)
  if (Math.abs(rockDeg) > 1e-5) {
    const rRad = rockDeg * DEG2RAD;
    beamDir = norm3(rotateAroundAxis(beamDir, planeNormal, rRad));
    markDir = norm3(rotateAroundAxis(markDir, planeNormal, rRad));
  }

  // 3. Restricción de cono polar combinado (Tilt + Rock) respecto a -surfaceNormal
  const inwardDotRaw = dot3(beamDir, curSample.normal); // ideal = -1.0
  const polarAngleDegRaw = Math.acos(clamp(-inwardDotRaw, -1, 1)) * RAD2DEG;
  let polarClamped = false;
  const maxInwardDot = -Math.cos(MANEUVER_LIMITS.maxPolarAngleDeg * DEG2RAD);
  if (inwardDotRaw > maxInwardDot) {
    polarClamped = true;
    const clampedBeam = norm3(add3(beamDir, scale3(curSample.normal, maxInwardDot - inwardDotRaw)));
    markDir = norm3(parallelTransport(markDir, beamDir, clampedBeam));
    beamDir = clampedBeam;
    markDir = norm3(sub3(markDir, scale3(beamDir, dot3(markDir, beamDir))));
    planeNormal = norm3(cross3(beamDir, markDir));
  }
  const polarAngleDeg = Math.acos(clamp(-dot3(beamDir, curSample.normal), -1, 1)) * RAD2DEG;

  // 4. Física mecánica de compresión a lo largo de -surfaceNormal + tope óseo cortical
  const footprintW = probeSpec?.footprintWidthCm || 4.2;
  const halfFoot = footprintW * 0.5;
  const tissue = curSample.tissue;
  const requestedIndentCm = compress01 * tissue.maxCompressCm;
  const boneGuardMaxCm = Math.max(0.12, curSample.boneClearanceCm - MANEUVER_LIMITS.periosteumGuardCm);
  const maxAllowedIndentCm = Math.min(tissue.maxCompressCm, boneGuardMaxCm);
  const effectiveIndentCm = Math.min(requestedIndentCm, maxAllowedIndentCm);
  const hitBoneStop =
    compress01 > 0.2 &&
    requestedIndentCm > maxAllowedIndentCm + 0.025 &&
    tissue.boneCoverage > 0.35;

  let finalOrigin = add3(curSample.point, scale3(curSample.normal, 0.02 - effectiveIndentCm));

  // 5. Guardia anti-penetración en bordes del lente (si un extremo choca con hueso bajo Rock)
  const leftEdgeProj = surfaceField.projectPoint(add3(finalOrigin, scale3(markDir, -halfFoot)));
  const rightEdgeProj = surfaceField.projectPoint(add3(finalOrigin, scale3(markDir, halfFoot)));
  const leftMaxPen = -(leftEdgeProj.tissue.boneBlocked
    ? Math.max(0.14, leftEdgeProj.boneClearanceCm - MANEUVER_LIMITS.periosteumGuardCm)
    : tissue.maxCompressCm * 1.15);
  const rightMaxPen = -(rightEdgeProj.tissue.boneBlocked
    ? Math.max(0.14, rightEdgeProj.boneClearanceCm - MANEUVER_LIMITS.periosteumGuardCm)
    : tissue.maxCompressCm * 1.15);

  let liftOutCm = 0;
  if (leftEdgeProj.signedDistanceCm < leftMaxPen) {
    liftOutCm = Math.max(liftOutCm, leftMaxPen - leftEdgeProj.signedDistanceCm);
  }
  if (rightEdgeProj.signedDistanceCm < rightMaxPen) {
    liftOutCm = Math.max(liftOutCm, rightMaxPen - rightEdgeProj.signedDistanceCm);
  }
  if (liftOutCm > 0.002) {
    finalOrigin = add3(finalOrigin, scale3(curSample.normal, liftOutCm));
  }

  // 5b. M-PRO-54: Guardia anti-penetración de la carcasa superior del transductor contra paredes/rebordes/bultos
  let bodyLiftCm = 0;
  const bodyCheckPts = [
    [-halfFoot * 0.82, 0, -2.1],
    [halfFoot * 0.82, 0, -2.1],
    [0, -0.95, -2.1],
    [0, 0.95, -2.1],
    [-halfFoot * 0.88, 0, -4.5],
    [halfFoot * 0.88, 0, -4.5],
    [0, -1.05, -4.5],
    [0, 1.05, -4.5],
  ];
  for (let bIdx = 0; bIdx < bodyCheckPts.length; bIdx++) {
    const bp = bodyCheckPts[bIdx];
    const wp = add3(
      add3(add3(finalOrigin, scale3(markDir, bp[0])), scale3(planeNormal, bp[1])),
      scale3(beamDir, bp[2])
    );
    const sd = surfaceField.projectPoint(wp).signedDistanceCm;
    if (sd < 0.08) {
      const need = 0.08 - sd;
      if (need > bodyLiftCm) bodyLiftCm = need;
    }
  }
  if (bodyLiftCm > 0.002) {
    const safeLift = Math.min(2.4, bodyLiftCm);
    finalOrigin = add3(finalOrigin, scale3(curSample.normal, safeLift));
    liftOutCm += safeLift;
  }

  // 6. Perfil de contacto físico de la huella en 9 puntos (u in [-1, +1] a lo largo de markDir)
  //    Calibrado con sim_tx_torax_fisica.py: gel <= 0.35 cm (Z_gel = 1.48), aire -> R = 0.999 dropout
  const N_FP = 9;
  const maxBridgeCm = useGel ? MANEUVER_LIMITS.gelBridgeMaxCm : MANEUVER_LIMITS.dryBridgeMaxCm;
  const footprint = [];
  let maxGapCm = 0;
  let airDropCount = 0;
  let boneCount = 0;
  let transSum = 0;

  // Curvatura convexa del lente curvilíneo (si aplica)
  const curveZ = probeSpec?.sectorType === "curvilinear" ? 0.42 : 0.0;

  for (let k = 0; k < N_FP; k++) {
    const frac = (k / (N_FP - 1)) * 2 - 1; // -1 (extremo opuesto) .. +1 (lado Notch)
    const lensCurveBack = curveZ * frac * frac;
    const worldPt = add3(
      add3(finalOrigin, scale3(markDir, frac * halfFoot)),
      scale3(beamDir, -lensCurveBack)
    );
    const proj = surfaceField.projectPoint(worldPt);
    // Complianza local de la piel blanda: amortigua levemente micro-huecos cerca del centro comprimido
    const complianceRelief = effectiveIndentCm * (1 - 0.65 * frac * frac) * (1 - proj.tissue.stiffness01);
    const airGapCm = Math.max(0, proj.signedDistanceCm - 0.02 - complianceRelief * 0.25);

    let status = "contact"; // contact | gel | air_dropout | bone_shadow
    let transmission01 = 1.0;

    if (airGapCm > maxBridgeCm) {
      status = "air_dropout";
      transmission01 = 0.0;
      airDropCount++;
    } else if (airGapCm > 0.02) {
      status = useGel ? "gel" : "air_dropout";
      const ratio = airGapCm / maxBridgeCm;
      transmission01 = useGel ? 0.996 * (1 - 0.16 * ratio) : 0.55 * (1 - ratio);
      if (!useGel && ratio > 0.5) airDropCount++;
    }

    if (proj.tissue.boneCoverage > 0.45) {
      boneCount++;
      if (status !== "air_dropout") {
        status = "bone_shadow";
        transmission01 *= 1 - 0.88 * proj.tissue.boneCoverage;
      }
    }

    if (airGapCm > maxGapCm) maxGapCm = airGapCm;
    transSum += transmission01;

    footprint.push({
      index: k,
      uNorm: frac,
      worldPt,
      skinPt: proj.point,
      airGapCm,
      airGapMm: +(airGapCm * 10).toFixed(2),
      transmission01: +transmission01.toFixed(3),
      boneCoverage: proj.tissue.boneCoverage,
      status,
    });
  }

  // Fricción tangencial estimada (piel seca + alta presión frena el Slide; gel lubrica)
  const slideFriction01 = useGel
    ? clamp(0.12 + 0.18 * compress01, 0.1, 0.35)
    : clamp(0.55 + 0.42 * compress01, 0.5, 0.98);

  const rockHeelLiftCm = halfFoot * Math.sin(Math.abs(rockDeg) * DEG2RAD);
  const warnings = [];
  if (polarClamped) warnings.push(`Ángulo polar combinado limitado a ${MANEUVER_LIMITS.maxPolarAngleDeg}°`);
  if (hitBoneStop) warnings.push("Tope óseo cortical alcanzado al comprimir");
  if (airDropCount > 0) {
    warnings.push(
      useGel
        ? `Desacople aéreo en ${airDropCount}/9 puntos (aumenta Compress o reduce Rock)`
        : `Sin gel acústico: dropout aéreo en ${airDropCount}/9 puntos`
    );
  }

  return {
    pose: {
      origin: finalOrigin,
      beamDir,
      markDir,
      planeNormal,
    },
    neutralPose,
    afterRotatePose,
    surfaceSample: curSample,
    maneuvers: {
      slideU: curSample.u,
      slideV: curSample.v,
      slideFrame: txState.slideFrame || "local",
      rotateDeg,
      tiltDeg,
      rockDeg,
      compressPct: +(compress01 * 100).toFixed(1),
    },
    mechanics: {
      requestedIndentCm: +requestedIndentCm.toFixed(3),
      effectiveIndentCm: +effectiveIndentCm.toFixed(3),
      maxAllowedIndentCm: +maxAllowedIndentCm.toFixed(3),
      liftOutCm: +liftOutCm.toFixed(3),
      hitBoneStop,
      rockHeelLiftCm: +rockHeelLiftCm.toFixed(3),
      polarAngleDeg: +polarAngleDeg.toFixed(1),
      polarAngleRawDeg: +polarAngleDegRaw.toFixed(1),
      polarClamped,
      slideFriction01: +slideFriction01.toFixed(2),
      useGel,
    },
    coupling: {
      airGapMm: +(maxGapCm * 10).toFixed(2),
      contactRatio01: +(clamp(transSum / N_FP, 0, 1)).toFixed(3),
      airDropoutPct: Math.round((airDropCount / N_FP) * 100),
      boneShadowPct: Math.round((boneCount / N_FP) * 100),
      footprint,
    },
    warnings,
  };
}

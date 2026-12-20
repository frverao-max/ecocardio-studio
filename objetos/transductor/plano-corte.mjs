/**
 * Plano de Corte y Campo de Visión (FOV) del Haz Ecográfico (`objetos/transductor/plano-corte.mjs`).
 *
 * Pieza F1-T05 · CERO dependencias de DOM, Canvas ni WebGL. 100% verificable en Node.
 *
 * Recibe la pose ortonormal entregada por `solveTransducerOnSurface`
 * ({ origin, beamDir, markDir, planeNormal }) y una especificación de `PROBE_SPECS`.
 *
 * Geometría del campo de visión (modelo del simulador, PENDIENTE DE VERIFICAR contra física de ultrasonido):
 *   - `linear`: rectángulo de ancho `footprintWidthCm` desde `depth = 0` hasta `depthMaxCm`.
 *   - `phased` y `curvilinear`: abanico de apertura angular `apertureDeg` con vértice virtual
 *     detrás de la piel a `apexDistCm = (W / 2) / tan(apertureDeg / 2)`, limitado por el arco
 *     distal de radio `apexDistCm + depthMaxCm` y `0 <= depthCm <= depthMaxCm`.
 */

import { DEG2RAD, dot3, add3, sub3, scale3 } from "../../superficies-base/surface-contract.mjs?v=20261220n";

/**
 * Proyecta un punto 3D en mundo al marco del plano de corte del transductor.
 * @param {{ origin: number[], beamDir: number[], markDir: number[], planeNormal: number[] }} pose
 * @param {number[]} punto - Coordenadas [x, y, z] en cm
 * @returns {{ lateralCm: number, depthCm: number, elevationCm: number }}
 */
export function worldToScan(pose, punto) {
  const d = sub3(punto, pose.origin);
  return {
    lateralCm: dot3(d, pose.markDir),
    depthCm: dot3(d, pose.beamDir),
    elevationCm: dot3(d, pose.planeNormal),
  };
}

/**
 * Convierte coordenadas 2D del plano de corte (lateralCm, depthCm) a un punto 3D en mundo.
 * @param {{ origin: number[], beamDir: number[], markDir: number[], planeNormal: number[] }} pose
 * @param {number} lateralCm - Desplazamiento lateral a lo largo de `markDir` (cm)
 * @param {number} depthCm - Profundidad a lo largo de `beamDir` (cm)
 * @returns {number[]} Punto 3D [x, y, z] en cm
 */
export function scanToWorld(pose, lateralCm, depthCm) {
  return add3(
    add3(pose.origin, scale3(pose.markDir, lateralCm)),
    scale3(pose.beamDir, depthCm)
  );
}

/**
 * Distancia del vértice virtual detrás de la piel para sondas de abanico (`phased` / `curvilinear`):
 * `apexDistCm = (W / 2) / tan(apertureDeg / 2)`. Devuelve `Infinity` para sonda lineal.
 */
export function getVirtualApexDistanceCm(spec) {
  const widthCm = spec?.footprintWidthCm ?? 4.2;
  const halfW = widthCm * 0.5;
  const sectorType = spec?.sectorType || "linear";
  const apertureDeg = spec?.apertureDeg ?? 0;

  if (sectorType === "linear" || apertureDeg <= 0) {
    return Infinity;
  }
  const halfAngleRad = (apertureDeg * 0.5) * DEG2RAD;
  return halfW / Math.tan(halfAngleRad);
}

/**
 * Semi-ancho lateral máximo del campo de visión a una profundidad dada `depthCm` (>= 0).
 */
export function getFieldOfViewHalfWidthCm(spec, depthCm) {
  const widthCm = spec?.footprintWidthCm ?? 4.2;
  const halfW = widthCm * 0.5;
  const sectorType = spec?.sectorType || "linear";
  const apertureDeg = spec?.apertureDeg ?? 0;

  if (sectorType === "linear" || apertureDeg <= 0) {
    return halfW;
  }
  const halfAngleRad = (apertureDeg * 0.5) * DEG2RAD;
  const apexDistCm = halfW / Math.tan(halfAngleRad);
  return (apexDistCm + Math.max(0, depthCm)) * Math.tan(halfAngleRad);
}

/**
 * Determina si un punto `(lateralCm, depthCm)` del plano de corte está dentro del
 * campo de visión de la sonda `spec` hasta `depthMaxCm`.
 *
 * @param {object} spec - Especificación de sonda de `PROBE_SPECS`
 * @param {number} lateralCm
 * @param {number} depthCm
 * @param {number} [depthMaxCm] - Por defecto `spec.defaultDepthCm`
 * @returns {boolean}
 */
export function isInsideFieldOfView(spec, lateralCm, depthCm, depthMaxCm = spec?.defaultDepthCm) {
  if (
    !Number.isFinite(lateralCm) ||
    !Number.isFinite(depthCm) ||
    !Number.isFinite(depthMaxCm) ||
    depthMaxCm <= 0
  ) {
    return false;
  }
  const eps = 1e-6;
  if (depthCm < -eps || depthCm > depthMaxCm + eps) {
    return false;
  }

  const widthCm = spec?.footprintWidthCm ?? 4.2;
  const halfW = widthCm * 0.5;
  const sectorType = spec?.sectorType || "linear";
  const apertureDeg = spec?.apertureDeg ?? 0;

  if (sectorType === "linear" || apertureDeg <= 0) {
    return Math.abs(lateralCm) <= halfW + eps;
  }

  const halfAngleRad = (apertureDeg * 0.5) * DEG2RAD;
  const tanHalf = Math.tan(halfAngleRad);
  const apexDistCm = halfW / tanHalf;
  const maxHalfLat = (apexDistCm + depthCm) * tanHalf;
  if (Math.abs(lateralCm) > maxHalfLat + eps) {
    return false;
  }

  const rFromApex = Math.hypot(lateralCm, depthCm + apexDistCm);
  const rMax = apexDistCm + depthMaxCm;
  return rFromApex <= rMax + eps;
}

/**
 * Construye las mallas 3D puras (sin DOM/WebGL) para visualizar la lámina semitransparente
 * del plano de corte y su contorno en `Viewport3D`.
 *
 * @param {object} pose - Pose de `solveTransducerOnSurface`
 * @param {object} spec - Sonda de `PROBE_SPECS`
 * @param {object} [opts]
 * @param {number} [opts.depthMaxCm] - Profundidad máxima (por defecto `spec.defaultDepthCm`)
 * @param {string} [opts.theme] - "atlas" | "paper"
 * @returns {Array<object>} Draw items compatibles con `Viewport3D.render({ drawList })`
 */
export function buildCutPlaneDrawItems(pose, spec, opts = {}) {
  const depthMaxCm = opts.depthMaxCm ?? spec?.defaultDepthCm ?? 15.0;
  const isPaper = opts.theme === "paper";
  const widthCm = spec?.footprintWidthCm ?? 4.2;
  const halfW = widthCm * 0.5;
  const sectorType = spec?.sectorType || "linear";
  const apertureDeg = spec?.apertureDeg ?? 0;
  const isFan = sectorType !== "linear" && apertureDeg > 0;

  const nPos = pose.planeNormal;
  const nNeg = [-nPos[0], -nPos[1], -nPos[2]];

  const sPos = [];
  const sNorm = [];
  const sIdx = [];
  let sBase = 0;

  const pushDoubleSidedQuad = (p0, p1, p2, p3) => {
    // Cara frontal (+planeNormal)
    sPos.push(...p0, ...p1, ...p2, ...p3);
    sNorm.push(...nPos, ...nPos, ...nPos, ...nPos);
    sIdx.push(sBase, sBase + 1, sBase + 2, sBase, sBase + 2, sBase + 3);
    sBase += 4;
    // Cara posterior (-planeNormal) para visibilidad desde ambos lados del plano
    sPos.push(...p0, ...p3, ...p2, ...p1);
    sNorm.push(...nNeg, ...nNeg, ...nNeg, ...nNeg);
    sIdx.push(sBase, sBase + 1, sBase + 2, sBase, sBase + 2, sBase + 3);
    sBase += 4;
  };

  // Malla de contorno fino (cintas en el plano para bordes lateral, distal y lado Notch)
  const bPos = [];
  const bNorm = [];
  const bIdx = [];
  let bBase = 0;

  const nchPos = [];
  const nchNorm = [];
  const nchIdx = [];
  let nchBase = 0;

  const pushEdgeRibbon = (arrPos, arrNorm, arrIdx, baseRef, a, b, halfThickCm) => {
    const dir = sub3(b, a);
    const len = Math.hypot(dir[0], dir[1], dir[2]);
    if (len < 1e-5) return baseRef;
    // Vector perpendicular al segmento dentro del plano de corte: planeNormal × dir_unit
    const u = [dir[0] / len, dir[1] / len, dir[2] / len];
    const perp = [
      nPos[1] * u[2] - nPos[2] * u[1],
      nPos[2] * u[0] - nPos[0] * u[2],
      nPos[0] * u[1] - nPos[1] * u[0],
    ];
    const off = scale3(perp, halfThickCm);
    const q0 = sub3(a, off);
    const q1 = add3(a, off);
    const q2 = add3(b, off);
    const q3 = sub3(b, off);

    arrPos.push(...q0, ...q1, ...q2, ...q3);
    arrNorm.push(...nPos, ...nPos, ...nPos, ...nPos);
    arrIdx.push(baseRef, baseRef + 1, baseRef + 2, baseRef, baseRef + 2, baseRef + 3);
    baseRef += 4;

    arrPos.push(...q0, ...q3, ...q2, ...q1);
    arrNorm.push(...nNeg, ...nNeg, ...nNeg, ...nNeg);
    arrIdx.push(baseRef, baseRef + 1, baseRef + 2, baseRef, baseRef + 2, baseRef + 3);
    baseRef += 4;
    return baseRef;
  };

  const edgeHalfThick = depthMaxCm > 10 ? 0.06 : 0.045;

  if (!isFan) {
    // Forma rectangular (sonda lineal)
    const tl = scanToWorld(pose, -halfW, 0);
    const tr = scanToWorld(pose, halfW, 0);
    const br = scanToWorld(pose, halfW, depthMaxCm);
    const bl = scanToWorld(pose, -halfW, depthMaxCm);
    pushDoubleSidedQuad(tl, tr, br, bl);

    bBase = pushEdgeRibbon(bPos, bNorm, bIdx, bBase, tl, tr, edgeHalfThick);
    bBase = pushEdgeRibbon(bPos, bNorm, bIdx, bBase, tl, bl, edgeHalfThick);
    bBase = pushEdgeRibbon(bPos, bNorm, bIdx, bBase, bl, br, edgeHalfThick);
    nchBase = pushEdgeRibbon(nchPos, nchNorm, nchIdx, nchBase, tr, br, edgeHalfThick * 1.25);
  } else {
    // Forma abanico / sector (sondas phased y curvilinear)
    const segs = 28;
    const halfAngleRad = (apertureDeg * 0.5) * DEG2RAD;
    const apexDistCm = halfW / Math.tan(halfAngleRad);
    const rFar = apexDistCm + depthMaxCm;

    const nearPts = [];
    const farPts = [];
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const alpha = -halfAngleRad + f * (2 * halfAngleRad);
      const latNear = apexDistCm * Math.tan(alpha);
      const depNear = 0;
      const latFar = rFar * Math.sin(alpha);
      const depFar = rFar * Math.cos(alpha) - apexDistCm;
      nearPts.push(scanToWorld(pose, latNear, depNear));
      farPts.push(scanToWorld(pose, latFar, depFar));
    }

    for (let i = 0; i < segs; i++) {
      pushDoubleSidedQuad(nearPts[i], nearPts[i + 1], farPts[i + 1], farPts[i]);
      bBase = pushEdgeRibbon(bPos, bNorm, bIdx, bBase, nearPts[i], nearPts[i + 1], edgeHalfThick);
      bBase = pushEdgeRibbon(bPos, bNorm, bIdx, bBase, farPts[i], farPts[i + 1], edgeHalfThick);
    }
    bBase = pushEdgeRibbon(bPos, bNorm, bIdx, bBase, nearPts[0], farPts[0], edgeHalfThick);
    nchBase = pushEdgeRibbon(
      nchPos,
      nchNorm,
      nchIdx,
      nchBase,
      nearPts[segs],
      farPts[segs],
      edgeHalfThick * 1.25
    );
  }

  const centerPt = scanToWorld(pose, 0, depthMaxCm * 0.5);
  const makeBounds = () => ({ center: centerPt });

  return [
    {
      id: "cut_plane_sheet",
      pickId: "cut_plane_sheet",
      label: `Plano de corte (${spec?.name || "Sonda"})`,
      mesh: {
        positions: new Float32Array(sPos),
        normals: new Float32Array(sNorm),
        indices: new Uint32Array(sIdx),
        bounds: makeBounds(),
      },
      color3D: isPaper ? [0.06, 0.58, 0.72] : [0.18, 0.86, 0.96],
      opacity: isPaper ? 0.24 : 0.28,
      emissive: 0.45,
      noOutline: true,
      visible: true,
      shininess: 12,
      priority: 0.5,
    },
    {
      id: "cut_plane_border",
      pickId: "cut_plane_border",
      mesh: {
        positions: new Float32Array(bPos),
        normals: new Float32Array(bNorm),
        indices: new Uint32Array(bIdx),
        bounds: makeBounds(),
      },
      color3D: isPaper ? [0.04, 0.46, 0.60] : [0.45, 0.96, 1.0],
      opacity: 0.85,
      emissive: 0.75,
      noOutline: true,
      visible: true,
      shininess: 16,
      priority: 0.6,
    },
    {
      id: "cut_plane_notch_edge",
      pickId: "cut_plane_notch_edge",
      mesh: {
        positions: new Float32Array(nchPos),
        normals: new Float32Array(nchNorm),
        indices: new Uint32Array(nchIdx),
        bounds: makeBounds(),
      },
      color3D: [0.98, 0.68, 0.14],
      opacity: 0.95,
      emissive: 0.85,
      noOutline: true,
      visible: true,
      shininess: 18,
      priority: 0.7,
    },
  ];
}

/**
 * Pure 3D ultrasound transducer pose geometry and world <-> 2D sector plane projection.
 * Units: cm. Coordinate frame: +X patient left, +Y superior (head), +Z anterior (chest).
 */

const DEG2RAD = Math.PI / 180;

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (a) => {
  const len = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
};

/** Rodrigues rotation of vector v around unit axis k by angleRad. */
export function rotateAroundAxis(v, k, angleRad) {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const kxv = cross(k, v);
  const kdv = dot(k, v);
  return [
    v[0] * c + kxv[0] * s + k[0] * kdv * (1 - c),
    v[1] * c + kxv[1] * s + k[1] * kdv * (1 - c),
    v[2] * c + kxv[2] * s + k[2] * kdv * (1 - c),
  ];
}

/** Build an orthonormal probe pose from origin, target point, and index-mark hint vector. */
export function createPose(origin, target, markHint) {
  const beamDir = normalize(sub(target, origin));
  const markProj = sub(markHint, scale(beamDir, dot(markHint, beamDir)));
  const markDir = normalize(markProj);
  const planeNormal = normalize(cross(beamDir, markDir));
  return { origin, beamDir, markDir, planeNormal };
}

/**
 * Apply ergonomic probe maneuvers (slide, rotation, tilt/fan, rock/heel-toe) to a base pose.
 */
export function applyProbeControls(basePose, controls) {
  const origin = add(
    add(
      add(basePose.origin, scale(basePose.markDir, controls.slideMarkCm || 0)),
      scale(basePose.planeNormal, controls.slideElevCm || 0)
    ),
    scale(basePose.beamDir, controls.slideDepthCm || 0)
  );

  let beamDir = normalize(basePose.beamDir);
  const rawMark = sub(basePose.markDir, scale(beamDir, dot(basePose.markDir, beamDir)));
  let markDir = normalize(
    rotateAroundAxis(normalize(rawMark), beamDir, (controls.rotationDeg || 0) * DEG2RAD)
  );
  let planeNormal = normalize(cross(beamDir, markDir));

  if (Math.abs(controls.tiltDeg || 0) > 1e-4) {
    const tiltRad = controls.tiltDeg * DEG2RAD;
    beamDir = normalize(rotateAroundAxis(beamDir, markDir, tiltRad));
    planeNormal = normalize(cross(beamDir, markDir));
  }
  if (Math.abs(controls.rockDeg || 0) > 1e-4) {
    const rockRad = controls.rockDeg * DEG2RAD;
    beamDir = normalize(rotateAroundAxis(beamDir, planeNormal, rockRad));
    markDir = normalize(rotateAroundAxis(markDir, planeNormal, rockRad));
  }
  return { origin, beamDir, markDir, planeNormal };
}

/** Project a 3D world point onto the 2D scan plane: [lateralCm, depthCm]. */
export function worldToScanPlane(pose, worldPt) {
  const d = sub(worldPt, pose.origin);
  return [dot(d, pose.markDir), dot(d, pose.beamDir)];
}

/** Map 2D scan plane coordinates (lateralCm, depthCm) back into 3D world coordinates. */
export function scanPlaneToWorld(pose, lateralCm, depthCm) {
  return add(add(pose.origin, scale(pose.markDir, lateralCm)), scale(pose.beamDir, depthCm));
}

/** Convert a unit direction vector into human-readable Spanish anatomical orientation. */
export function describeAnatomicalDirection(vec) {
  const parts = [];
  if (vec[0] > 0.35) parts.push("izquierda");
  else if (vec[0] < -0.35) parts.push("derecha");
  if (vec[1] > 0.35) parts.push("cabeza");
  else if (vec[1] < -0.35) parts.push("pies");
  if (vec[2] > 0.35) parts.push("anterior");
  else if (vec[2] < -0.35) parts.push("posterior");
  return parts.length ? parts.join(" y ") : "oblicuo";
}

/**
 * Controlador de cámara estilo Blender — Pieza F4-V01 (puro, sin DOM).
 * Convención compatible con Viewport3D (src/webgl3d.js):
 *   eye = target + distance * [cos(pitch)*sin(yaw), sin(pitch), cos(pitch)*cos(yaw)]
 */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const norm3 = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross3 = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export class BlenderCameraController {
  constructor({
    target = [0, -1, 0],
    yawRad = 0.35,
    pitchRad = 0.22,
    distanceCm = 34,
    minDistanceCm = 8,
    maxDistanceCm = 95,
    minPitchRad = -1.48,
    maxPitchRad = 1.48,
  } = {}) {
    this.minDistanceCm = minDistanceCm;
    this.maxDistanceCm = maxDistanceCm;
    this.minPitchRad = minPitchRad;
    this.maxPitchRad = maxPitchRad;
    this.initialState = {
      target: [target[0], target[1], target[2]],
      yawRad,
      pitchRad: clamp(pitchRad, minPitchRad, maxPitchRad),
      distanceCm: clamp(distanceCm, minDistanceCm, maxDistanceCm),
    };
    this.target = [...this.initialState.target];
    this.yawRad = this.initialState.yawRad;
    this.pitchRad = this.initialState.pitchRad;
    this.distanceCm = this.initialState.distanceCm;
  }

  getEyePosition() {
    const cp = Math.cos(this.pitchRad);
    const sp = Math.sin(this.pitchRad);
    const cy = Math.cos(this.yawRad);
    const sy = Math.sin(this.yawRad);
    return [
      this.target[0] + this.distanceCm * cp * sy,
      this.target[1] + this.distanceCm * sp,
      this.target[2] + this.distanceCm * cp * cy,
    ];
  }

  getCameraBasis() {
    const eye = this.getEyePosition();
    const forward = norm3([
      this.target[0] - eye[0],
      this.target[1] - eye[1],
      this.target[2] - eye[2],
    ]);
    const worldUp = Math.abs(forward[1]) > 0.98 ? [0, 0, -1] : [0, 1, 0];
    const right = norm3(cross3(forward, worldUp));
    const up = norm3(cross3(right, forward));
    return { eye, target: [...this.target], forward, right, up };
  }

  orbit(deltaYawRad, deltaPitchRad = 0) {
    this.yawRad += deltaYawRad;
    this.pitchRad = clamp(this.pitchRad + deltaPitchRad, this.minPitchRad, this.maxPitchRad);
    return this.toViewport3DCamera();
  }

  pan(deltaRightCm, deltaUpCm = 0) {
    const { right, up } = this.getCameraBasis();
    for (let i = 0; i < 3; i++) {
      this.target[i] += right[i] * deltaRightCm + up[i] * deltaUpCm;
    }
    return this.toViewport3DCamera();
  }

  zoom(deltaCm) {
    this.distanceCm = clamp(this.distanceCm + deltaCm, this.minDistanceCm, this.maxDistanceCm);
    return this.toViewport3DCamera();
  }

  applyPinchZoom(scaleRatio) {
    if (!Number.isFinite(scaleRatio) || scaleRatio <= 0) return this.toViewport3DCamera();
    this.distanceCm = clamp(this.distanceCm / scaleRatio, this.minDistanceCm, this.maxDistanceCm);
    return this.toViewport3DCamera();
  }

  applyPointerDrag(mode, dxPx, dyPx) {
    if (mode === "pan") {
      const scale = this.distanceCm * 0.0022;
      return this.pan(-dxPx * scale, dyPx * scale);
    }
    return this.orbit(-dxPx * 0.008, dyPx * 0.007);
  }

  applyWheel(deltaY) {
    return this.zoom(deltaY * 0.03);
  }

  setPresetView(name, probePose = null) {
    switch (name) {
      case "frontal":
        this.yawRad = 0;
        this.pitchRad = 0.05;
        this.target = [...this.initialState.target];
        this.distanceCm = this.initialState.distanceCm;
        break;
      case "lateral":
        this.yawRad = Math.PI * 0.5;
        this.pitchRad = 0.05;
        this.target = [...this.initialState.target];
        this.distanceCm = this.initialState.distanceCm;
        break;
      case "superior":
        this.yawRad = 0;
        this.pitchRad = this.maxPitchRad;
        this.target = [...this.initialState.target];
        this.distanceCm = this.initialState.distanceCm * 1.05;
        break;
      case "eje_sonda": {
        const dir = probePose?.planeNormal || probePose?.beamDir || [0.75, 0.65, -0.14];
        const n = norm3(dir);
        this.pitchRad = clamp(Math.asin(clamp(n[1], -1, 1)), this.minPitchRad, this.maxPitchRad);
        this.yawRad = Math.atan2(n[0], n[2]);
        this.target = probePose?.origin ? [...probePose.origin] : [...this.initialState.target];
        this.distanceCm = clamp(24, this.minDistanceCm, this.maxDistanceCm);
        break;
      }
      case "inicial":
        return this.resetToInitialView();
      default:
        break;
    }
    return this.toViewport3DCamera();
  }

  applyKey(key) {
    switch (key) {
      case "1":
        return this.setPresetView("frontal");
      case "3":
        return this.setPresetView("lateral");
      case "7":
        return this.setPresetView("superior");
      case "0":
      case "r":
      case "R":
        return this.resetToInitialView();
      case "+":
      case "=":
        return this.zoom(-3);
      case "-":
        return this.zoom(3);
      case "ArrowLeft":
        return this.orbit(-0.12, 0);
      case "ArrowRight":
        return this.orbit(0.12, 0);
      case "ArrowUp":
        return this.orbit(0, 0.10);
      case "ArrowDown":
        return this.orbit(0, -0.10);
      default:
        return this.toViewport3DCamera();
    }
  }

  resetToInitialView() {
    this.target = [...this.initialState.target];
    this.yawRad = this.initialState.yawRad;
    this.pitchRad = this.initialState.pitchRad;
    this.distanceCm = this.initialState.distanceCm;
    return this.toViewport3DCamera();
  }

  toViewport3DCamera() {
    return {
      target: [...this.target],
      yaw: this.yawRad,
      pitch: this.pitchRad,
      distance: this.distanceCm,
    };
  }
}

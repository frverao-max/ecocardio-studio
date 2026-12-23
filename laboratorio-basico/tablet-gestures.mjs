/**
 * Motor puro de gestos táctiles, doble toque y movimientos SE(3) alineados a cámara
 * para Tablet y S-Pen (`laboratorio-basico/tablet-gestures.mjs` · TAB-03 + TAB-05).
 *
 * CERO dependencias de DOM o WebGL. Probado en Node (`tests/tab-03-lab-gestos.test.mjs`).
 * Unifica la interacción táctil / S-Pen de `laboratorio-basico/` con la app principal:
 *   - Pellizco simultáneo (zoom log-seguro 1.5–120 cm) + paneo por punto medio con 2 dedos
 *   - Detector de doble toque táctil fiable bajo `touch-action: none`
 *   - Curva suave de velocidad S-Pen/dedo (precisión fina sin rigidez ni saltos)
 *   - Proyección 3D alineada a pantalla (`cam.right * dx - cam.up * dy`) para:
 *       Q (Slide 1:1 en superficie con inversión exacta `local`/`anatomical`),
 *       W (Rotate 360° continuo + dial circular alrededor de la sonda),
 *       E (Tilt continuo a lo largo de `+planeNormal`),
 *       R (Rock continuo a lo largo de `-markDir`),
 *       T (Compress continuo a lo largo de `+beamDir`),
 *       H (Pan) y Y (Orbit).
 */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const dot3 = (ax, ay, az, b) => ax * b[0] + ay * b[1] + az * b[2];
const DEG2RAD = Math.PI / 180;

export const LAB_TOUCH_MODES = Object.freeze([
  Object.freeze({ id: "slide", key: "Q", label: "Slide", kind: "probe" }),
  Object.freeze({ id: "rotate", key: "W", label: "Rotate", kind: "probe" }),
  Object.freeze({ id: "tilt", key: "E", label: "Tilt", kind: "probe" }),
  Object.freeze({ id: "rock", key: "R", label: "Rock", kind: "probe" }),
  Object.freeze({ id: "compress", key: "T", label: "Compr.", kind: "probe" }),
  Object.freeze({ id: "pan", key: "H", label: "Pan", kind: "camera" }),
  Object.freeze({ id: "orbit", key: "Y", label: "Orbit", kind: "camera" }),
]);

export const LAB_TOUCH_MODE_MAP = Object.freeze(
  Object.fromEntries(LAB_TOUCH_MODES.map((m) => [m.id, m]))
);

/**
 * M-PRO-51: Cambia `state.tx.rotateDeg` manteniendo FIJO el punto de contacto `(u, v)`
 * sobre la superficie cuando `slideFrame === "local"`, evitando que la sonda orbite
 * alrededor de `(0, 0)` al rotar fuera del centro.
 */
export function setRotatePreservingSurfacePivot(state, nextRotateDeg) {
  if (!state?.tx) return 0;
  const oldRot = state.tx.rotateDeg ?? 0;
  const newRot = wrapDeg180(nextRotateDeg);
  const slideFrame = state.tx.slideFrame ?? "local";
  if (slideFrame !== "anatomical") {
    const a = state.slideSliderA ?? 0;
    const b = state.slideSliderB ?? 0;
    if (Math.hypot(a, b) > 1e-6) {
      const oldRad = oldRot * DEG2RAD;
      const co = Math.cos(oldRad);
      const so = Math.sin(oldRad);
      const u = a * co - b * so;
      const v = -a * so - b * co;
      const { dA, dB } = surfaceDeltaToSlideSliders(u, v, newRot, "local");
      state.slideSliderA = dA;
      state.slideSliderB = dB;
    }
  }
  state.tx.rotateDeg = newRot;
  return newRot;
}

/**
 * Envuelve un ángulo en grados de forma continua dentro de (-180, 180].
 */
export function wrapDeg180(deg) {
  let v = ((deg + 180) % 360 + 360) % 360 - 180;
  if (v === -180 && deg > 0) v = 180;
  return v;
}

/**
 * Suaviza la ganancia de movimiento para S-Pen y dedo (precisión fina en trazos cortos,
 * fluidez natural en barridos amplios; ratón 1:1 exacto).
 */
export function shapeTabletDelta(dx, dy, pointerType = "mouse") {
  if (pointerType === "mouse") return [dx, dy];
  const speed = Math.hypot(dx, dy);
  if (speed < 1e-4) return [0, 0];
  let gain;
  if (pointerType === "pen") {
    gain =
      speed < 3.0
        ? 0.85
        : speed < 14
          ? 0.85 + ((speed - 3.0) / 11.0) * 0.25
          : Math.min(1.28, 1.10 + (speed - 14) * 0.012);
  } else {
    gain =
      speed < 3.5
        ? 0.76
        : speed < 14
          ? 0.76 + ((speed - 3.5) / 10.5) * 0.34
          : Math.min(1.36, 1.10 + (speed - 14) * 0.016);
  }
  return [dx * gain, dy * gain];
}

/**
 * Inversa exacta de `mapSlideDeltaToSurface`:
 * convierte un incremento deseado en coordenadas superficiales `(dU, dV)` (cm)
 * en incrementos `(dSliderA, dSliderB)` respetando `slideFrame` ("local" | "anatomical")
 * y la rotación axial actual `rotateDeg`.
 *
 * En marco "local":
 *   dU = A*cos(r) - B*sin(r)
 *   dV = -A*sin(r) - B*cos(r)
 * Esta matriz ortogonal de reflexión es su propia inversa exacta (`M^-1 = M`):
 *   dA = dU*cos(r) - dV*sin(r)
 *   dB = -dU*sin(r) - dV*cos(r)
 */
export function surfaceDeltaToSlideSliders(dU, dV, rotateDeg = 0, slideFrame = "local") {
  if (slideFrame === "anatomical") {
    return { dA: dU, dB: dV };
  }
  const rad = rotateDeg * DEG2RAD;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    dA: dU * c - dV * s,
    dB: -dU * s - dV * c,
  };
}

/**
 * Calcula zoom simultáneo por pellizco + desplazamiento de paneo por punto medio entre 2 dedos.
 */
export function computeTwoFingerGesture(prevA, prevB, currA, currB, currentDistCm, opts = {}) {
  const minDistCm = opts.minDistCm ?? 1.5;
  const maxDistCm = opts.maxDistCm ?? 120;
  const prevDist = Math.hypot(prevA.x - prevB.x, prevA.y - prevB.y);
  const currDist = Math.hypot(currA.x - currB.x, currA.y - currB.y);

  let scaleRatio = 1.0;
  if (prevDist > 4 && currDist > 4) {
    scaleRatio = clamp(prevDist / currDist, 0.84, 1.18);
  }
  const nextDistCm = clamp(currentDistCm * scaleRatio, minDistCm, maxDistCm);

  const prevMidX = (prevA.x + prevB.x) * 0.5;
  const prevMidY = (prevA.y + prevB.y) * 0.5;
  const currMidX = (currA.x + currB.x) * 0.5;
  const currMidY = (currA.y + currB.y) * 0.5;

  return {
    nextDistCm,
    panDx: currMidX - prevMidX,
    panDy: currMidY - prevMidY,
    scaleRatio,
  };
}

/**
 * Detector puro de doble toque (independiente del evento nativo `dblclick`, que falla en tablets
 * cuando el lienzo usa `touch-action: none`).
 */
export function createDoubleTapDetector(opts = {}) {
  const maxDelayMs = opts.maxDelayMs ?? 320;
  const maxDistPx = opts.maxDistPx ?? 28;
  let lastTap = null;

  return {
    registerTap(x, y, nowMs) {
      if (
        lastTap &&
        nowMs - lastTap.t <= maxDelayMs &&
        Math.hypot(x - lastTap.x, y - lastTap.y) <= maxDistPx
      ) {
        lastTap = null;
        return true;
      }
      lastTap = { x, y, t: nowMs };
      return false;
    },
    reset() {
      lastTap = null;
    },
  };
}

/**
 * Aplica arrastrado continuo en pantalla (dedo / S-Pen / ratón) sobre la maniobra activa
 * del transductor en `labState`, alineado 1:1 con la cámara 3D y los ejes reales SE(3).
 *
 * @param {object} state
 * @param {string} mode "slide"|"rotate"|"tilt"|"rock"|"compress"
 * @param {number} dxRawPx
 * @param {number} dyRawPx
 * @param {object} [opts]
 * @returns {boolean}
 */
export function applyTactileProbeDrag(state, mode, dxRawPx, dyRawPx, opts = {}) {
  const pointerType = opts.pointerType || "mouse";
  const [dx, dy] = shapeTabletDelta(dxRawPx, dyRawPx, pointerType);
  const cam = opts.camBasis || null;
  const pose = opts.pose || null;
  const fromKeycap = Boolean(opts.fromKeycap);
  const useScreenAlign = !fromKeycap && Boolean(cam && cam.right && cam.up);

  // Vector de arrastre en coordenadas mundo (CSS +Y es hacia abajo -> -cam.up)
  let wx = 0;
  let wy = 0;
  let wz = 0;
  if (useScreenAlign) {
    wx = cam.right[0] * dx - cam.up[0] * dy;
    wy = cam.right[1] * dx - cam.up[1] * dy;
    wz = cam.right[2] * dx - cam.up[2] * dy;
  }

  if (mode === "slide") {
    const slideFrame = opts.slideFrame ?? state.tx?.slideFrame ?? "local";
    const rotDeg = opts.rotateDeg ?? state.tx?.rotateDeg ?? 0;

    let dU = 0;
    let dV = 0;
    if (useScreenAlign) {
      const fov = cam.fov || (42 * Math.PI) / 180;
      const dist = Math.max(1.5, opts.cameraDistance ?? 22);
      const canvasH = Math.max(200, opts.canvasHeightPx ?? 540);
      const worldPerPx = (2 * dist * Math.tan(fov * 0.5)) / canvasH;

      const tU = opts.surfaceSample?.tangentU || [1, 0, 0];
      const tV = opts.surfaceSample?.tangentV || [0, 1, 0];

      const projU = dot3(wx, wy, wz, tU);
      const projV = dot3(wx, wy, wz, tV);
      const visU = Math.hypot(
        dot3(cam.right[0], cam.right[1], cam.right[2], tU),
        dot3(cam.up[0], cam.up[1], cam.up[2], tU)
      );
      const visV = Math.hypot(
        dot3(cam.right[0], cam.right[1], cam.right[2], tV),
        dot3(cam.up[0], cam.up[1], cam.up[2], tV)
      );

      // Compensación suave por ángulo de visión (evita que la sonda se acelere al infinito en vista rasante)
      const scaleU = visU > 0.22 ? 1 / Math.max(0.45, visU) : 1.0;
      const scaleV = visV > 0.22 ? 1 / Math.max(0.45, visV) : 1.0;
      dU = projU * worldPerPx * scaleU;
      dV = projV * worldPerPx * scaleV;
    } else {
      // Fallback desde tecla virtual (scrubbing directo): +dx = derecha (+U), -dy = arriba (+V)
      const cmPerPx = 0.032;
      dU = dx * cmPerPx;
      dV = -dy * cmPerPx;
    }

    const { dA, dB } = surfaceDeltaToSlideSliders(dU, dV, rotDeg, slideFrame);
    state.slideSliderA = clamp((state.slideSliderA ?? 0) + dA, -6.5, 6.5);
    state.slideSliderB = clamp((state.slideSliderB ?? 0) + dB, -5.5, 5.5);
    return true;
  }

  if (mode === "rotate") {
    let dRot = dx * 0.50;
    // M-PRO-51: seguimiento circular suave solo cuando se orbita claramente alrededor de la sonda
    // (evita inversiones bruscas al arrastrar horizontalmente cerca del pivote o en vista de perfil)
    if (
      useScreenAlign &&
      pose?.beamDir &&
      opts.pivotCss &&
      opts.prevCss &&
      opts.curCss &&
      cam.forward
    ) {
      const px = opts.pivotCss.x;
      const py = opts.pivotCss.y;
      const r1 = Math.hypot(opts.prevCss.x - px, opts.prevCss.y - py);
      const r2 = Math.hypot(opts.curCss.x - px, opts.curCss.y - py);
      const faceDot = dot3(cam.forward[0], cam.forward[1], cam.forward[2], pose.beamDir);
      if (r1 > 34 && r2 > 34 && Math.abs(faceDot) > 0.45) {
        let dAng =
          Math.atan2(opts.curCss.y - py, opts.curCss.x - px) -
          Math.atan2(opts.prevCss.y - py, opts.prevCss.x - px);
        if (dAng > Math.PI) dAng -= Math.PI * 2;
        if (dAng < -Math.PI) dAng += Math.PI * 2;
        const sign = faceDot >= 0 ? 1 : -1;
        dRot = clamp(((dAng * 180) / Math.PI) * sign, -25, 25);
      }
    }
    setRotatePreservingSurfacePivot(state, (state.tx.rotateDeg ?? 0) + dRot);
    return true;
  }

  if (mode === "tilt") {
    // En SE(3): +tiltDeg inclina el mango (-beamDir) hacia +planeNormal
    let dTilt;
    if (useScreenAlign && pose?.planeNormal) {
      const n = pose.planeNormal;
      const vis = Math.hypot(
        dot3(cam.right[0], cam.right[1], cam.right[2], n),
        dot3(cam.up[0], cam.up[1], cam.up[2], n)
      );
      const proj = vis > 0.24 ? dot3(wx, wy, wz, n) / Math.max(0.45, vis) : dy;
      dTilt = proj * 0.28;
    } else {
      dTilt = dy * 0.26;
    }
    state.tx.tiltDeg = clamp((state.tx.tiltDeg ?? 0) + dTilt, -45, 45);
    return true;
  }

  if (mode === "rock") {
    // En SE(3): +rockDeg inclina el mango (-beamDir) hacia -markDir
    let dRock;
    if (useScreenAlign && pose?.markDir) {
      const m = pose.markDir;
      const vis = Math.hypot(
        dot3(cam.right[0], cam.right[1], cam.right[2], m),
        dot3(cam.up[0], cam.up[1], cam.up[2], m)
      );
      const proj = vis > 0.24 ? -dot3(wx, wy, wz, m) / Math.max(0.45, vis) : -dx;
      dRock = proj * 0.28;
    } else {
      dRock = -dx * 0.26;
    }
    state.tx.rockDeg = clamp((state.tx.rockDeg ?? 0) + dRock, -35, 35);
    return true;
  }

  if (mode === "compress") {
    // Empujar el mango a lo largo de +beamDir (hacia la piel) aumenta compresión
    let dComp;
    if (useScreenAlign && pose?.beamDir) {
      const b = pose.beamDir;
      const vis = Math.hypot(
        dot3(cam.right[0], cam.right[1], cam.right[2], b),
        dot3(cam.up[0], cam.up[1], cam.up[2], b)
      );
      const proj = vis > 0.34 ? dot3(wx, wy, wz, b) / Math.max(0.5, vis) : dy;
      dComp = proj * 0.45;
    } else {
      // Desde tecla inferior: arrastrar hacia arriba (-dy) da más recorrido para llegar a 100%
      dComp = (fromKeycap ? -dy : dy) * 0.45;
    }
    state.tx.compressPct = clamp((state.tx.compressPct ?? 0) + dComp, 0, 100);
    return true;
  }

  return false;
}

/**
 * Aplica un paso discreto (−, +, +90°, cero) sobre la maniobra activa del dock táctil.
 */
export function applyTactileMicroStep(state, mode, action) {
  if (action === "rot90") {
    setRotatePreservingSurfacePivot(state, Math.round((state.tx.rotateDeg ?? 0) + 90));
    return true;
  }

  const sign = action === "plus" ? 1 : action === "minus" ? -1 : 0;
  const isZero = action === "zero";

  if (mode === "slide") {
    if (isZero) {
      state.slideSliderA = 0;
      state.slideSliderB = 0;
    } else {
      state.slideSliderA = +clamp((state.slideSliderA ?? 0) + sign * 0.3, -6.5, 6.5).toFixed(2);
    }
    return true;
  }
  if (mode === "rotate") {
    setRotatePreservingSurfacePivot(state, isZero ? 0 : Math.round((state.tx.rotateDeg ?? 0) + sign * 5));
    return true;
  }
  if (mode === "tilt") {
    state.tx.tiltDeg = isZero ? 0 : clamp(Math.round((state.tx.tiltDeg ?? 0) + sign * 3), -45, 45);
    return true;
  }
  if (mode === "rock") {
    state.tx.rockDeg = isZero ? 0 : clamp(Math.round((state.tx.rockDeg ?? 0) + sign * 3), -35, 35);
    return true;
  }
  if (mode === "compress") {
    state.tx.compressPct = isZero ? 0 : clamp(Math.round((state.tx.compressPct ?? 0) + sign * 5), 0, 100);
    return true;
  }
  return false;
}

/**
 * Formatea la lectura compacta en vivo para el visor del dock táctil.
 */
export function formatTactileModeValue(state, mode) {
  if (mode === "slide") {
    return `Q · ${(state.slideSliderA ?? 0).toFixed(1)}, ${(state.slideSliderB ?? 0).toFixed(1)} cm`;
  }
  if (mode === "rotate") return `W · ${Math.round(state.tx.rotateDeg ?? 0)}°`;
  if (mode === "tilt") return `E · ${Math.round(state.tx.tiltDeg ?? 0)}°`;
  if (mode === "rock") return `R · ${Math.round(state.tx.rockDeg ?? 0)}°`;
  if (mode === "compress") return `T · ${Math.round(state.tx.compressPct ?? 0)}%`;
  if (mode === "pan") return "H · ✋ Pan";
  return "Y · ↻ Orbit";
}

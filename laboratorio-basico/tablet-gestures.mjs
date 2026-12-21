/**
 * Motor puro de gestos táctiles, doble toque y dock Q/W/E/R/T/H/Y para Laboratorio F1
 * (`laboratorio-basico/tablet-gestures.mjs` · TAB-03).
 *
 * CERO dependencias de DOM o WebGL. Probado en Node (`tests/tab-03-lab-gestos.test.mjs`).
 * Unifica la interacción táctil / S-Pen de `laboratorio-basico/` con la app principal:
 *   - Pellizco simultáneo (zoom log-seguro 1.5–120 cm) + paneo por punto medio con 2 dedos
 *   - Detector de doble toque táctil (reliable double-tap bajo `touch-action: none`)
 *   - Arrastrado directo en lienzo y pasos finos para Q(Slide), W(Rotate), E(Tilt),
 *     R(Rock), T(Compress), H(Pan) y Y(Orbit).
 */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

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
 * Calcula zoom simultáneo por pellizco + desplazamiento de paneo por punto medio entre 2 dedos.
 *
 * @param {{x:number,y:number}} prevA
 * @param {{x:number,y:number}} prevB
 * @param {{x:number,y:number}} currA
 * @param {{x:number,y:number}} currB
 * @param {number} currentDistCm
 * @param {{minDistCm?:number, maxDistCm?:number, maxRatioStep?:number}} [opts]
 * @returns {{nextDistCm:number, panDx:number, panDy:number, scaleRatio:number}}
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
 *
 * @param {{maxDelayMs?:number, maxDistPx?:number}} [opts]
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
 * del transductor en `labState`, respetando todos los límites SE(3).
 *
 * @param {object} state
 * @param {string} mode "slide"|"rotate"|"tilt"|"rock"|"compress"
 * @param {number} dxDeltaPx
 * @param {number} dyDeltaPx
 * @param {{pointerType?:string}} [opts]
 * @returns {boolean} true si modificó una maniobra del transductor
 */
export function applyTactileProbeDrag(state, mode, dxDeltaPx, dyDeltaPx, opts = {}) {
  const k = opts.pointerType === "pen" ? 0.85 : 1.0;
  const dx = dxDeltaPx * k;
  const dy = dyDeltaPx * k;

  if (mode === "slide") {
    state.slideSliderA = +clamp((state.slideSliderA ?? 0) + dx * 0.025, -6.5, 6.5).toFixed(2);
    state.slideSliderB = +clamp((state.slideSliderB ?? 0) - dy * 0.025, -5.5, 5.5).toFixed(2);
    return true;
  }
  if (mode === "rotate") {
    state.tx.rotateDeg = +clamp((state.tx.rotateDeg ?? 0) + dx * 0.55, -180, 180).toFixed(1);
    return true;
  }
  if (mode === "tilt") {
    const delta = Math.abs(dy) >= Math.abs(dx) ? -dy : dx;
    state.tx.tiltDeg = +clamp((state.tx.tiltDeg ?? 0) + delta * 0.25, -45, 45).toFixed(1);
    return true;
  }
  if (mode === "rock") {
    state.tx.rockDeg = +clamp((state.tx.rockDeg ?? 0) + dx * 0.22, -35, 35).toFixed(1);
    return true;
  }
  if (mode === "compress") {
    // Arrastrar hacia arriba o hacia la derecha aumenta compresión (cómodo cerca del borde inferior)
    const delta = Math.abs(dy) >= Math.abs(dx) ? -dy : dx;
    state.tx.compressPct = +clamp((state.tx.compressPct ?? 0) + delta * 0.35, 0, 100).toFixed(1);
    return true;
  }
  return false;
}

/**
 * Aplica un paso discreto (−, +, +90°, cero) sobre la maniobra activa del dock táctil.
 *
 * @param {object} state
 * @param {string} mode
 * @param {"minus"|"plus"|"rot90"|"zero"} action
 * @returns {boolean}
 */
export function applyTactileMicroStep(state, mode, action) {
  if (action === "rot90") {
    let next = Math.round((state.tx.rotateDeg ?? 0) + 90);
    if (next > 180) next -= 360;
    state.tx.rotateDeg = clamp(next, -180, 180);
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
    state.tx.rotateDeg = isZero ? 0 : clamp(Math.round((state.tx.rotateDeg ?? 0) + sign * 5), -180, 180);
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

/**
 * Widget portátil de Navegación 3D estilo Blender (`visor-3d/blender-gizmo-widget.js` · TAB-05).
 *
 * Reutiliza `src/axis-gizmo.js` (`MUNDO · ±X / ±Y / ±Z`) y añade:
 *   - Gizmo 3D interactivo (tocar polos +X/-X/+Y/-Y/+Z/-Z alinea cámara; arrastrar orbita 360°)
 *   - Barra compacta táctil (`✋ Pan`, `↻ Orbit`, `+`, `−`, `⌖ Centrar`)
 *   - Gestos unificados en el canvas 3D: 1 dedo/S-Pen (Orbit o Pan), 2 dedos (Pinch Zoom + Pan simultáneo)
 *     con guardia anti-salto al soltar un dedo.
 */

import { AxisGizmo } from "../src/axis-gizmo.js?v=20261221tab05";
import { computeTwoFingerGesture } from "../laboratorio-basico/tablet-gestures.mjs?v=20261221tab05";

/**
 * Monta el clúster Blender (`AxisGizmo` + botones táctiles + gestos en canvas)
 * sobre un contenedor padre con `position: relative` y un `BlenderCameraController`.
 *
 * @param {{
 *   container: HTMLElement,
 *   canvas: HTMLCanvasElement,
 *   cam: import('./camara-blender.mjs').BlenderCameraController,
 *   onRender: () => void,
 *   bindCanvasGestures?: boolean,
 *   position?: "bottom-right" | "top-right" | "top-left"
 * }} opts
 */
export function mountBlenderGizmoWidget({
  container,
  canvas,
  cam,
  onRender,
  bindCanvasGestures = true,
  position = "bottom-right",
}) {
  if (!container || !cam) return { update: () => {} };

  const cs = window.getComputedStyle(container);
  if (cs.position === "static") {
    container.style.position = "relative";
  }

  const cluster = document.createElement("div");
  cluster.className = "blender-mini-cluster";
  Object.assign(cluster.style, {
    position: "absolute",
    right: position.includes("right") ? "10px" : "auto",
    left: position.includes("left") ? "10px" : "auto",
    bottom: position.includes("bottom") ? "10px" : "auto",
    top: position.includes("top") ? "36px" : "auto",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "5px",
    zIndex: "24",
    touchAction: "manipulation",
    pointerEvents: "auto",
  });

  const gizmoCanvas = document.createElement("canvas");
  gizmoCanvas.width = 104;
  gizmoCanvas.height = 114;
  Object.assign(gizmoCanvas.style, {
    width: "100px",
    height: "110px",
    display: "block",
    touchAction: "none",
    cursor: "grab",
  });

  const btnBar = document.createElement("div");
  Object.assign(btnBar.style, {
    display: "flex",
    alignItems: "center",
    gap: "3px",
    padding: "4px",
    background: "rgba(16, 25, 38, 0.88)",
    border: "1px solid rgba(148, 163, 184, 0.32)",
    borderRadius: "9px",
    backdropFilter: "blur(8px)",
  });

  let activeMode = "orbit"; // "orbit" | "pan"

  const makeBtn = (label, title, onClick) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.title = title;
    Object.assign(b.style, {
      minWidth: "32px",
      minHeight: "32px",
      padding: "0 6px",
      borderRadius: "6px",
      border: "1px solid rgba(148, 163, 184, 0.28)",
      background: "#1a2638",
      color: "#e8f0fa",
      fontSize: "13px",
      fontWeight: "700",
      cursor: "pointer",
      touchAction: "manipulation",
    });
    b.addEventListener("click", onClick);
    return b;
  };

  const syncModeButtons = () => {
    const setAct = (el, on) => {
      el.style.background = on ? "rgba(56, 189, 248, 0.24)" : "#1a2638";
      el.style.borderColor = on ? "#38bdf8" : "rgba(148, 163, 184, 0.28)";
      el.style.color = on ? "#e0f2fe" : "#e8f0fa";
    };
    setAct(btnPan, activeMode === "pan");
    setAct(btnOrbit, activeMode === "orbit");
  };

  const btnPan = makeBtn("✋", "Modo Pan (mover encuadre)", () => {
    activeMode = "pan";
    syncModeButtons();
  });
  const btnOrbit = makeBtn("↻", "Modo Orbitar 360°", () => {
    activeMode = "orbit";
    syncModeButtons();
  });
  const btnZoomIn = makeBtn("+", "Acercar zoom", () => {
    cam.zoom(-4);
    onRender();
  });
  const btnZoomOut = makeBtn("−", "Alejar zoom", () => {
    cam.zoom(4);
    onRender();
  });
  const btnCenter = makeBtn("⌖", "Centrar vista inicial", () => {
    if (typeof cam.resetToInitialView === "function") {
      cam.resetToInitialView();
    } else if (typeof cam.reset === "function") {
      cam.reset();
    }
    lastAxisId = null;
    onRender();
  });

  btnBar.append(btnPan, btnOrbit, btnZoomIn, btnZoomOut, btnCenter);
  cluster.append(gizmoCanvas, btnBar);
  container.appendChild(cluster);
  syncModeButtons();

  let lastAxisId = null;
  const gizmo = new AxisGizmo(
    gizmoCanvas,
    (hit, allAxes) => {
      const target =
        lastAxisId === hit.id
          ? allAxes.find((a) => a.id === hit.opp) || hit
          : hit;
      lastAxisId = target.id;
      cam.yawRad = target.yaw;
      cam.pitchRad = target.pitch;
      onRender();
    },
    {
      onOrbitDrag: (dx, dy) => {
        lastAxisId = null;
        cam.applyPointerDrag("orbit", dx, dy);
        onRender();
      },
    }
  );

  if (bindCanvasGestures && canvas) {
    canvas.style.touchAction = "none";
    const activePointers = new Map();
    let prevTwo = null;
    let hadTwo = false;
    let dragMode = null;
    let lastX = 0;
    let lastY = 0;

    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("pointerdown", (e) => {
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        prevTwo = [{ ...pts[0] }, { ...pts[1] }];
        hadTwo = true;
        dragMode = null;
        return;
      }
      dragMode = e.button === 2 || e.shiftKey ? "pan" : activeMode;
      lastX = e.clientX;
      lastY = e.clientY;
    });

    canvas.addEventListener("pointermove", (e) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (activePointers.size >= 2) {
        const pts = Array.from(activePointers.values());
        if (prevTwo) {
          const g = computeTwoFingerGesture(
            prevTwo[0],
            prevTwo[1],
            pts[0],
            pts[1],
            cam.distanceCm,
            { minDistCm: cam.minDistanceCm, maxDistCm: cam.maxDistanceCm }
          );
          cam.distanceCm = g.nextDistCm;
          if (Math.abs(g.panDx) > 0.15 || Math.abs(g.panDy) > 0.15) {
            cam.applyPointerDrag("pan", g.panDx, g.panDy);
          }
          onRender();
        }
        prevTwo = [{ ...pts[0] }, { ...pts[1] }];
        hadTwo = true;
        return;
      }
      if (!dragMode || hadTwo) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      lastAxisId = null;
      cam.applyPointerDrag(dragMode, dx, dy);
      onRender();
    });

    const stop = (e) => {
      if (e && activePointers.has(e.pointerId)) activePointers.delete(e.pointerId);
      if (activePointers.size < 2) prevTwo = null;
      if (activePointers.size === 0) {
        dragMode = null;
        hadTwo = false;
      }
    };
    canvas.addEventListener("pointerup", stop);
    canvas.addEventListener("pointercancel", stop);
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        cam.applyWheel(e.deltaY);
        onRender();
      },
      { passive: false }
    );
  }

  return {
    update(camBasis) {
      gizmo.render(camBasis || cam.getCameraBasis());
    },
  };
}

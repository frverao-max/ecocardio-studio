/**
 * Interactive Blender 4.x World Navigation Gizmo (`MUNDO · ±X / ±Y / ±Z`).
 * - Visuals: pastel solid spheres for +X/+Y/+Z, dark slate spheres with colored rings for -X/-Y/-Z.
 * - Drag anywhere on the gizmo with S-Pen, finger, or mouse to orbit freely 360° in real time!
 * - Tap any axis sphere (+X, -X, +Y, -Y, +Z, -Z) to smoothly glide the camera to that orthogonal face
 *   (tapping the active face again smoothly flips to the opposite pole, just like Blender!).
 */

const AXES = [
  { id: "+x", opp: "-x", label: "+X", dir: [1, 0, 0], color: "#f28b82", yaw: Math.PI * 0.5, pitch: 0.0, primary: true },
  { id: "-x", opp: "+x", label: "-X", dir: [-1, 0, 0], color: "#f28b82", yaw: -Math.PI * 0.5, pitch: 0.0, primary: false },
  { id: "+y", opp: "-y", label: "+Y", dir: [0, 1, 0], color: "#a7e082", yaw: 0.0, pitch: 1.42, primary: true },
  { id: "-y", opp: "+y", label: "-Y", dir: [0, -1, 0], color: "#a7e082", yaw: 0.0, pitch: -1.42, primary: false },
  { id: "+z", opp: "-z", label: "+Z", dir: [0, 0, 1], color: "#93b8f8", yaw: 0.0, pitch: 0.0, primary: true },
  { id: "-z", opp: "+z", label: "-Z", dir: [0, 0, -1], color: "#93b8f8", yaw: Math.PI, pitch: 0.0, primary: false },
];

export class AxisGizmo {
  constructor(canvas, onSelectAxis, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onSelectAxis = onSelectAxis;
    this.onOrbitDrag = options.onOrbitDrag || null;
    this.onOrbitEnd = options.onOrbitEnd || null;
    this.projected = [];
    this.hoveredId = null;
    this.isDragging = false;
    this._lastCamBasis = null;

    let activePointerId = null;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let dragged = false;

    canvas.addEventListener("pointerdown", (e) => {
      if (e.button > 0 && e.pointerType === "mouse") return;
      e.preventDefault();
      activePointerId = e.pointerId;
      downX = lastX = e.clientX;
      downY = lastY = e.clientY;
      dragged = false;
      this.isDragging = false;
      try { canvas.setPointerCapture(e.pointerId); } catch {}
    });

    canvas.addEventListener("pointermove", (e) => {
      if (activePointerId === e.pointerId) {
        e.preventDefault();
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        if (!dragged && Math.hypot(e.clientX - downX, e.clientY - downY) > 5) {
          dragged = true;
          this.isDragging = true;
          canvas.style.cursor = "grabbing";
        }
        if (dragged && this.onOrbitDrag) {
          this.onOrbitDrag(dx, dy, e.pointerType);
        }
        return;
      }

      if (e.pointerType === "touch") return;
      const rect = canvas.getBoundingClientRect();
      const hit = this.hitTest(e.clientX - rect.left, e.clientY - rect.top);
      const nextHover = hit ? hit.id : null;
      if (nextHover !== this.hoveredId) {
        this.hoveredId = nextHover;
        if (this._lastCamBasis) this.render(this._lastCamBasis);
      }
      canvas.style.cursor = hit ? "pointer" : "grab";
    });

    const finishPointer = (e, allowClick) => {
      if (activePointerId !== e.pointerId) return;
      activePointerId = null;
      const wasDrag = dragged;
      dragged = false;
      this.isDragging = false;
      canvas.style.cursor = "grab";

      if (wasDrag) {
        if (this.onOrbitEnd) this.onOrbitEnd();
        if (this._lastCamBasis) this.render(this._lastCamBasis);
        return;
      }

      if (allowClick && this.onSelectAxis) {
        const rect = canvas.getBoundingClientRect();
        const hit = this.hitTest(e.clientX - rect.left, e.clientY - rect.top);
        if (hit) {
          this.onSelectAxis(hit, AXES);
        }
      }
    };

    canvas.addEventListener("pointerup", (e) => finishPointer(e, true));
    canvas.addEventListener("pointercancel", (e) => finishPointer(e, false));
    canvas.addEventListener("pointerleave", () => {
      if (activePointerId !== null) return;
      if (this.hoveredId !== null) {
        this.hoveredId = null;
        if (this._lastCamBasis) this.render(this._lastCamBasis);
      }
      canvas.style.cursor = "grab";
    });
  }

  hitTest(x, y) {
    // Check front-most projected spheres first
    for (let i = this.projected.length - 1; i >= 0; i--) {
      const p = this.projected[i];
      if (Math.hypot(x - p.sx, y - p.sy) <= p.r + 5) return p.axis;
    }
    return null;
  }

  render(camBasis) {
    if (!camBasis) return;
    this._lastCamBasis = camBasis;
    const canvas = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 112;
    const h = canvas.clientHeight || 124;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // Compact Blender-style dark slate backdrop with "MUNDO · ±X / ±Y / ±Z" caption
    const pad = 2;
    ctx.fillStyle = this.isDragging ? "rgba(22, 34, 46, 0.90)" : "rgba(20, 27, 36, 0.80)";
    ctx.strokeStyle = this.isDragging ? "rgba(73, 216, 190, 0.85)" : "rgba(148, 163, 184, 0.30)";
    ctx.lineWidth = this.isDragging ? 1.8 : 1.2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, 12);
    else ctx.rect(pad, pad, w - pad * 2, h - pad * 2);
    ctx.fill();
    ctx.stroke();

    // Header label matching reference ("MUNDO · ±X / ±Y / ±Z"), guaranteed unclipped on all widths
    const hdrFont = w < 104 ? 7.5 : w < 114 ? 8.1 : 8.8;
    ctx.font = `700 ${hdrFont}px "Inter", system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = this.isDragging ? "#6ee7d4" : "rgba(226, 232, 240, 0.90)";
    ctx.fillText("MUNDO · ±X / ±Y / ±Z", w * 0.5, 6, w - 10);

    const cx = w * 0.5;
    const cy = 18 + (h - 20) * 0.5;
    const arm = Math.min(w, h - 22) * 0.33;

    // Subtle interactive trackball circle inside gizmo
    ctx.fillStyle = this.isDragging ? "rgba(73, 216, 190, 0.12)" : "rgba(255, 255, 255, 0.04)";
    ctx.beginPath();
    ctx.arc(cx, cy, arm + (w < 100 ? 11 : 13), 0, Math.PI * 2);
    ctx.fill();

    const { right, up, forward } = camBasis;
    const basePrimaryR = w < 100 ? 10.5 : 12.2;
    const baseNegR = w < 100 ? 9.2 : 10.6;

    const items = AXES.map((axis) => {
      const [dx, dy, dz] = axis.dir;
      const rx = dx * right[0] + dy * right[1] + dz * right[2];
      const ry = dx * up[0] + dy * up[1] + dz * up[2];
      const depth = -(dx * forward[0] + dy * forward[1] + dz * forward[2]);
      const depthScale = 0.90 + 0.14 * ((depth + 1) * 0.5);
      return {
        axis,
        sx: cx + rx * arm,
        sy: cy - ry * arm,
        depth,
        r: (axis.primary ? basePrimaryR : baseNegR) * depthScale,
      };
    });

    // Sort back-to-front so nearer spheres naturally occlude farther ones
    items.sort((a, b) => a.depth - b.depth);
    this.projected = items;

    for (const item of items) {
      const { axis, sx, sy, r, depth } = item;
      const isHover = this.hoveredId === axis.id;
      const alpha = depth > -0.25 ? 0.98 : 0.62;

      // Axis stem from center to sphere (stronger for primary, soft for negative pole)
      ctx.save();
      ctx.strokeStyle = axis.color;
      ctx.globalAlpha = axis.primary ? alpha * 0.9 : alpha * 0.42;
      ctx.lineWidth = axis.primary ? (isHover ? 2.8 : 2.2) : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      ctx.restore();

      // Axis sphere
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = axis.primary ? axis.color : "#17202b";
      ctx.beginPath();
      ctx.arc(sx, sy, isHover ? r + 1.5 : r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isHover ? "#ffffff" : axis.color;
      ctx.lineWidth = axis.primary ? (isHover ? 2.0 : 1.2) : (isHover ? 2.2 : 1.7);
      ctx.stroke();

      // Axis label (+X, -X, +Y, -Y, +Z, -Z)
      ctx.globalAlpha = 1;
      ctx.font = `800 ${w < 100 ? 8.8 : 10}px "Inter", system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = axis.primary ? "#0d141c" : axis.color;
      ctx.fillText(axis.label, sx, sy + 0.5);
      ctx.restore();
    }

    ctx.restore();
  }
}

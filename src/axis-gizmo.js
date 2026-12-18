/**
 * Interactive Blender-style 3D World Axis Gizmo (+X, -X, +Y, -Y, +Z, -Z).
 * Synchronizes in real time with the 3D camera basis and snaps the camera
 * when any axis sphere is clicked or tapped.
 */

const AXES = [
  { id: "+x", label: "X", dir: [1, 0, 0], color: "#f87171", yaw: Math.PI * 0.5, pitch: 0, primary: true },
  { id: "-x", label: "-X", dir: [-1, 0, 0], color: "#991b1b", yaw: -Math.PI * 0.5, pitch: 0, primary: false },
  { id: "+y", label: "Y", dir: [0, 1, 0], color: "#4ade80", yaw: 0, pitch: 1.38, primary: true },
  { id: "-y", label: "-Y", dir: [0, -1, 0], color: "#166534", yaw: 0, pitch: -1.38, primary: false },
  { id: "+z", label: "Z", dir: [0, 0, 1], color: "#60a5fa", yaw: 0, pitch: 0, primary: true },
  { id: "-z", label: "-Z", dir: [0, 0, -1], color: "#1e40af", yaw: Math.PI, pitch: 0, primary: false },
];

export class AxisGizmo {
  constructor(canvas, onSelectAxis) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onSelectAxis = onSelectAxis;
    this.projected = [];
    this.hoveredId = null;

    canvas.addEventListener("pointermove", (e) => {
      const rect = canvas.getBoundingClientRect();
      const hit = this.hitTest(e.clientX - rect.left, e.clientY - rect.top);
      this.hoveredId = hit ? hit.id : null;
      canvas.style.cursor = hit ? "pointer" : "default";
    });
    canvas.addEventListener("pointerleave", () => {
      this.hoveredId = null;
      canvas.style.cursor = "default";
    });
    canvas.addEventListener("click", (e) => {
      const rect = canvas.getBoundingClientRect();
      const hit = this.hitTest(e.clientX - rect.left, e.clientY - rect.top);
      if (hit && this.onSelectAxis) {
        this.onSelectAxis(hit);
      }
    });
  }

  hitTest(x, y) {
    // Check front-most projected spheres first
    for (let i = this.projected.length - 1; i >= 0; i--) {
      const p = this.projected[i];
      if (Math.hypot(x - p.sx, y - p.sy) <= p.r + 4) return p.axis;
    }
    return null;
  }

  render(camBasis) {
    if (!camBasis) return;
    const canvas = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = canvas.clientWidth || 96;
    if (canvas.width !== Math.floor(size * dpr) || canvas.height !== Math.floor(size * dpr)) {
      canvas.width = Math.floor(size * dpr);
      canvas.height = Math.floor(size * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const cx = size * 0.5;
    const cy = size * 0.5;
    const arm = size * 0.34;

    // Subtle circular Blender-style gizmo backdrop
    ctx.fillStyle = "rgba(13, 20, 28, 0.72)";
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
    ctx.lineWidth = 1;
    ctx.stroke();

    const { right, up, forward } = camBasis;
    const items = AXES.map((axis) => {
      const [dx, dy, dz] = axis.dir;
      const rx = dx * right[0] + dy * right[1] + dz * right[2];
      const ry = dx * up[0] + dy * up[1] + dz * up[2];
      // depth toward camera = -dot(dir, forward)
      const depth = -(dx * forward[0] + dy * forward[1] + dz * forward[2]);
      return {
        axis,
        sx: cx + rx * arm,
        sy: cy - ry * arm,
        depth,
        r: axis.primary ? 9.5 : 6.5,
      };
    });

    // Sort back-to-front
    items.sort((a, b) => a.depth - b.depth);
    this.projected = items;

    for (const item of items) {
      const { axis, sx, sy, r, depth } = item;
      const isHover = this.hoveredId === axis.id;
      const alpha = depth > -0.25 ? 0.96 : 0.48;

      // Axis stem for primary axes
      if (axis.primary) {
        ctx.strokeStyle = axis.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = isHover ? 2.8 : 2.1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }

      // Axis sphere
      ctx.globalAlpha = alpha;
      ctx.fillStyle = axis.primary ? axis.color : "rgba(15, 23, 33, 0.9)";
      ctx.beginPath();
      ctx.arc(sx, sy, isHover ? r + 1.5 : r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isHover ? "#ffffff" : axis.color;
      ctx.lineWidth = isHover ? 1.8 : 1.4;
      ctx.stroke();

      // Label
      ctx.globalAlpha = 1;
      ctx.font = axis.primary ? '700 10px "Inter", system-ui, sans-serif' : '600 8px "Inter", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = axis.primary ? "#061016" : "#cbd5e1";
      ctx.fillText(axis.label, sx, sy + 0.5);
    }

    ctx.restore();
  }
}

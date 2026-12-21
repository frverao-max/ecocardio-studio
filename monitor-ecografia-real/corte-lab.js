import { Viewport3D } from "../src/webgl3d.js?v=20261221f5";
import { decodeAtlasGzip } from "../lib/decode-atlas.mjs?v=20261221f5";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs?v=20261221f5";
import { sliceAnatomyToBModeFrame } from "./corte-3d-a-2d.mjs?v=20261221f5";
import { BlenderCameraController } from "../visor-3d/camara-blender.mjs?v=20261221f5";
import { mountBlenderGizmoWidget } from "../visor-3d/blender-gizmo-widget.js?v=20261221tab05";

const COLORS = {
  lv: [0.85, 0.25, 0.25], rv: [0.25, 0.48, 0.85], la: [0.88, 0.42, 0.42], ra: [0.35, 0.56, 0.88],
  septum: [0.76, 0.28, 0.34], aorta: [0.92, 0.22, 0.22], desc_aorta: [0.82, 0.18, 0.2],
  pulmonary: [0.26, 0.62, 0.92], ivc: [0.2, 0.52, 0.86], svc: [0.22, 0.45, 0.78],
  mitral: [0.95, 0.88, 0.7], tricuspid: [0.92, 0.85, 0.68], aortic_valve: [0.96, 0.92, 0.72],
  liver: [0.58, 0.24, 0.22], sternum: [0.85, 0.8, 0.72], ribs: [0.82, 0.78, 0.68],
};

function rotVecAroundAxis(v, axis, deg) {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad), s = Math.sin(rad);
  const dot = v[0] * axis[0] + v[1] * axis[1] + v[2] * axis[2];
  const cr = [
    axis[1] * v[2] - axis[2] * v[1],
    axis[2] * v[0] - axis[0] * v[2],
    axis[0] * v[1] - axis[1] * v[0],
  ];
  return [
    v[0] * c + cr[0] * s + axis[0] * dot * (1 - c),
    v[1] * c + cr[1] * s + axis[1] * dot * (1 - c),
    v[2] * c + cr[2] * s + axis[2] * dot * (1 - c),
  ];
}

function applyTiltRock(basePose, tiltDeg, rockDeg) {
  let beam = [...basePose.beamDir];
  let mark = [...basePose.markDir];
  let norm = [...basePose.planeNormal];
  if (tiltDeg) {
    beam = rotVecAroundAxis(beam, mark, tiltDeg);
    norm = rotVecAroundAxis(norm, mark, tiltDeg);
  }
  if (rockDeg) {
    beam = rotVecAroundAxis(beam, norm, rockDeg);
    mark = rotVecAroundAxis(mark, norm, rockDeg);
  }
  return { origin: [...basePose.origin], beamDir: beam, markDir: mark, planeNormal: norm };
}

const glCanvas = document.getElementById("gl-canvas");
const bmodeCanvas = document.getElementById("bmode-canvas");
const bCtx = bmodeCanvas.getContext("2d");
const statusEl = document.getElementById("status");
const lbl3d = document.getElementById("lbl-3d");
const lblNotch = document.getElementById("lbl-notch");

const viewport = new Viewport3D(glCanvas);
const cam = new BlenderCameraController({ target: [-0.5, -2.5, -0.5], yawRad: 0.4, pitchRad: 0.2, distanceCm: 38 });

let allMeshes = [];
let windowsData = null;

async function fetchGzip(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} en ${url}`);
  return decodeAtlasGzip(new Uint8Array(await res.arrayBuffer()));
}

function draw2DBMode(frame) {
  const W = bmodeCanvas.width;
  const H = bmodeCanvas.height;
  bCtx.fillStyle = "#03070d";
  bCtx.fillRect(0, 0, W, H);

  // Sector fan backdrop
  const topY = 26;
  const botY = H - 24;
  const cx = W * 0.5;
  bCtx.save();
  bCtx.beginPath();
  bCtx.moveTo(cx - 18, topY);
  bCtx.lineTo(cx - W * 0.45, botY);
  bCtx.quadraticCurveTo(cx, botY + 18, cx + W * 0.45, botY);
  bCtx.lineTo(cx + 18, topY);
  bCtx.closePath();
  const g = bCtx.createRadialGradient(cx, topY, 10, cx, topY + (botY - topY) * 0.45, H);
  g.addColorStop(0, "#1c2530");
  g.addColorStop(1, "#060b12");
  bCtx.fillStyle = g;
  bCtx.fill();
  bCtx.strokeStyle = "#2b425a";
  bCtx.stroke();
  bCtx.clip();

  // Depth ticks
  const usableH = botY - topY;
  bCtx.font = "11px system-ui, sans-serif";
  bCtx.fillStyle = "#6c87a3";
  for (let d = 5; d <= frame.depthCm; d += 5) {
    const y = topY + (d / frame.depthCm) * usableH;
    bCtx.strokeStyle = "rgba(110,145,180,0.18)";
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(W, y);
    bCtx.stroke();
    bCtx.fillText(`${d} cm`, 10, y - 3);
  }

  // Draw real sliced anatomical segments mapped with notch convention
  const scaleX = (x) => cx + ((x - W * 0.5) / (W * 0.5)) * (W * 0.44);
  for (const id of frame.windowStructures) {
    const info = frame.contoursById[id];
    const col = COLORS[id] || [0.75, 0.85, 0.9];
    const isValve = /valve|mitral|tricuspid/.test(id);
    bCtx.strokeStyle = isValve
      ? "rgba(255,244,200,0.95)"
      : `rgba(${Math.round(col[0] * 255)}, ${Math.round(col[1] * 255)}, ${Math.round(col[2] * 255)}, 0.88)`;
    bCtx.lineWidth = isValve ? 2.4 : 1.7;
    bCtx.beginPath();
    for (const seg of info.segments) {
      const x0 = ((seg.ax / frame.halfSpanCm) * (frame.notchSide === "right" ? 1 : -1)) * (W * 0.44) + cx;
      const x1 = ((seg.bx / frame.halfSpanCm) * (frame.notchSide === "right" ? 1 : -1)) * (W * 0.44) + cx;
      const y0 = topY + (seg.ay / frame.depthCm) * usableH;
      const y1 = topY + (seg.by / frame.depthCm) * usableH;
      bCtx.moveTo(x0, y0);
      bCtx.lineTo(x1, y1);
    }
    bCtx.stroke();
  }
  bCtx.restore();

  // Notch orientation marker
  const notchX = frame.notchSide === "right" ? W - 28 : 28;
  bCtx.fillStyle = "#38bdf8";
  bCtx.beginPath();
  bCtx.arc(notchX, topY + 6, 7, 0, Math.PI * 2);
  bCtx.fill();
  bCtx.fillStyle = "#e8f0fa";
  bCtx.font = "bold 11px system-ui, sans-serif";
  bCtx.textAlign = "center";
  bCtx.fillText("N", notchX, topY + 10);
  bCtx.textAlign = "left";

  // Compact list of cut structures
  bCtx.fillStyle = "#9ec5e6";
  bCtx.font = "11px system-ui, sans-serif";
  bCtx.fillText(`Estructuras (${frame.windowStructures.length}): ${frame.windowStructures.slice(0, 8).join(", ")}`, 10, H - 6);
  void scaleX;
}

function update() {
  if (!windowsData || !allMeshes.length) return;
  const winId = document.getElementById("sel-window").value;
  const conv = document.getElementById("sel-conv").value;
  const tilt = Number(document.getElementById("sl-tilt").value);
  const rock = Number(document.getElementById("sl-rock").value);
  const depthCm = Number(document.getElementById("sl-depth").value);

  document.getElementById("val-tilt").textContent = `${tilt}°`;
  document.getElementById("val-rock").textContent = `${rock}°`;
  document.getElementById("val-depth").textContent = `${depthCm} cm`;

  const win = windowsData.windows.find((w) => w.id === winId) || windowsData.windows[0];
  const pose = applyTiltRock(win.basePose, tilt, rock);
  const frame = sliceAnatomyToBModeFrame({
    meshes: allMeshes,
    pose,
    probeSpec: PROBE_SPECS.phased,
    depthCm,
    convention: conv,
    canvasWidthPx: bmodeCanvas.width,
  });

  draw2DBMode(frame);

  const drawList = allMeshes.map((mesh) => ({
    id: mesh.id,
    pickId: mesh.id,
    mesh,
    color3D: COLORS[mesh.id] || [0.7, 0.72, 0.75],
    opacity: mesh.id === "ribs" || mesh.id === "sternum" || mesh.id === "costal_cartilage" ? 0.18 : 0.92,
    visible: mesh.id !== "ribs" || winId.startsWith("subx"),
    isAnatomy: true,
    isThoraxCage: mesh.id === "ribs" || mesh.id === "sternum" || mesh.id === "costal_cartilage",
    materialId: mesh.id === "liver" ? 2 : 1,
  }));

  viewport.render({
    camera: cam.toViewport3DCamera(),
    drawList,
    beamPose: pose,
    probeSpec: PROBE_SPECS.phased,
    depthCm,
    showBeam: true,
    showSliceContours3D: true,
    sliceContourSources: allMeshes.filter((m) => m.id !== "ribs"),
    showInk: true,
    visualStyle: "hyrule",
  });
  gizmoWidget.update(viewport.lastCamBasis);

  lbl3d.textContent = `${win.shortName} · ${frame.windowStructures.length} estructuras cortadas`;
  lblNotch.textContent = `Notch: ${frame.notchSide === "right" ? "derecha (cardio)" : "izquierda (radio)"}`;
  statusEl.textContent = `${frame.totalSegments} segmentos 2D en FOV`;
}

const gizmoWidget = mountBlenderGizmoWidget({
  container: glCanvas.parentElement,
  canvas: glCanvas,
  cam,
  onRender: update,
  bindCanvasGestures: true,
  position: "bottom-right",
});

async function init() {
  const [nih, thorax, winRes] = await Promise.all([
    fetchGzip("../assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz"),
    fetchGzip("../assets/thorax-angiotac/thorax-angiotac.bin.gz"),
    fetch("../data/acoustic-windows.json").then((r) => r.json()),
  ]);
  allMeshes = [...nih, ...thorax];
  windowsData = winRes;
  update();
}

["sel-window", "sel-conv", "sl-tilt", "sl-rock", "sl-depth"].forEach((id) => {
  document.getElementById(id).addEventListener("input", update);
  document.getElementById(id).addEventListener("change", update);
});
document.getElementById("btn-reset-lab")?.addEventListener("click", () => {
  document.getElementById("sel-window").value = "plax";
  document.getElementById("sel-conv").value = "cardio";
  document.getElementById("sl-tilt").value = "0";
  document.getElementById("sl-rock").value = "0";
  document.getElementById("sl-depth").value = "17";
  cam.resetToInitialView();
  update();
});
window.addEventListener("resize", update);

init().catch((err) => {
  statusEl.textContent = "Error: " + err.message;
  console.error(err);
});

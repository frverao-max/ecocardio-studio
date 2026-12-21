import { Viewport3D } from "../src/webgl3d.js?v=20261221f8";
import { decodeAtlasGzip } from "../lib/decode-atlas.mjs?v=20261221f8";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs?v=20261221f8";
import { sliceAnatomyToBModeFrame } from "../monitor-ecografia-real/corte-3d-a-2d.mjs?v=20261221f8";
import { BlenderCameraController } from "../visor-3d/camara-blender.mjs?v=20261221f8";
import { mountBlenderGizmoWidget } from "../visor-3d/blender-gizmo-widget.js?v=20261221tab05";
import { resolveStructureIdentity, IdentificationQuizSession } from "./modo-identificacion.mjs?v=20261221f8";

const glCanvas = document.getElementById("gl-canvas");
const bCanvas = document.getElementById("bmode-canvas");
const bCtx = bCanvas.getContext("2d");
const infoCard = document.getElementById("info-card");
const quizCard = document.getElementById("quiz-card");
const exploreList = document.getElementById("explore-list");
const scoreEl = document.getElementById("score");

const viewport = new Viewport3D(glCanvas);
const cam = new BlenderCameraController({ target: [-0.5, -2.5, -0.5], yawRad: 0.38, pitchRad: 0.2, distanceCm: 38 });

let meshes = [];
let windowsData = null;
let selectedId = "lv";
let quizMode = false;
let quiz = new IdentificationQuizSession([]);
let currentFrame = null;

async function fetchGzip(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} en ${url}`);
  return decodeAtlasGzip(new Uint8Array(await res.arrayBuffer()));
}

function draw2D(frame, highlightId) {
  const W = bCanvas.width, H = bCanvas.height;
  bCtx.fillStyle = "#03070d";
  bCtx.fillRect(0, 0, W, H);
  const topY = 24, botY = H - 22, cx = W * 0.5, usableH = botY - topY;

  for (const id of frame.windowStructures) {
    const isHi = id === highlightId;
    bCtx.strokeStyle = isHi ? "#fde047" : "rgba(148,185,220,0.42)";
    bCtx.lineWidth = isHi ? 3.2 : 1.2;
    bCtx.beginPath();
    for (const seg of frame.contoursById[id].segments) {
      const sign = frame.notchSide === "right" ? 1 : -1;
      bCtx.moveTo(cx + (seg.ax / frame.halfSpanCm) * sign * (W * 0.43), topY + (seg.ay / frame.depthCm) * usableH);
      bCtx.lineTo(cx + (seg.bx / frame.halfSpanCm) * sign * (W * 0.43), topY + (seg.by / frame.depthCm) * usableH);
    }
    bCtx.stroke();
  }
}

function renderAll() {
  if (!windowsData || !meshes.length) return;
  const winId = document.getElementById("sel-window").value;
  const win = windowsData.windows.find((w) => w.id === winId) || windowsData.windows[0];
  currentFrame = sliceAnatomyToBModeFrame({
    meshes,
    pose: win.basePose,
    probeSpec: PROBE_SPECS.phased,
    depthCm: win.defaultDepthCm,
    convention: "cardio",
    canvasWidthPx: bCanvas.width,
  });

  if (!currentFrame.windowStructures.includes(selectedId)) {
    selectedId = currentFrame.windowStructures[0] || "lv";
  }

  draw2D(currentFrame, selectedId);
  viewport.render({
    camera: cam.toViewport3DCamera(),
    drawList: meshes.map((m) => ({
      id: m.id,
      pickId: m.id,
      mesh: m,
      color3D: m.id === selectedId ? [0.98, 0.85, 0.25] : [0.55, 0.62, 0.72],
      opacity: m.id === selectedId ? 1.0 : m.id === "ribs" || m.id === "sternum" ? 0.12 : 0.35,
      visible: true,
      isAnatomy: true,
      isThoraxCage: m.id === "ribs" || m.id === "sternum",
    })),
    beamPose: win.basePose,
    probeSpec: PROBE_SPECS.phased,
    depthCm: win.defaultDepthCm,
    showBeam: true,
    showInk: true,
    visualStyle: "hyrule",
  });
  gizmoWidget.update(viewport.lastCamBasis);

  if (!quizMode) {
    const info = resolveStructureIdentity(selectedId);
    infoCard.innerHTML = `<strong>${info.name}</strong><div style="color:#94aac4;font-size:11px;">${info.category} · ID: <code>${info.id}</code></div><p style="margin:6px 0 0;">${info.summary}</p>`;
    exploreList.innerHTML = "";
    for (const id of currentFrame.windowStructures) {
      const b = document.createElement("button");
      b.className = "struct-btn" + (id === selectedId ? " active" : "");
      b.textContent = resolveStructureIdentity(id).name;
      b.onclick = () => { selectedId = id; renderAll(); };
      exploreList.appendChild(b);
    }
  }
}

const gizmoWidget = mountBlenderGizmoWidget({
  container: glCanvas.parentElement,
  canvas: glCanvas,
  cam,
  onRender: renderAll,
  bindCanvasGestures: true,
  position: "bottom-right",
});

function startQuiz() {
  quizMode = true;
  document.getElementById("btn-mode-quiz").classList.add("active");
  document.getElementById("btn-mode-explore").classList.remove("active");
  exploreList.hidden = true;
  quizCard.hidden = false;
  quiz = new IdentificationQuizSession(currentFrame?.windowStructures || ["lv", "rv", "la", "ra"]);
  showNextQuestion();
}

function showNextQuestion() {
  const q = quiz.nextQuestion();
  if (!q) return;
  selectedId = q.targetId;
  infoCard.textContent = "Modo pregunta activo: identifica la estructura resaltada en amarillo en 3D y 2D.";
  document.getElementById("quiz-feedback").textContent = "";
  const optsEl = document.getElementById("quiz-options");
  optsEl.innerHTML = "";
  for (const opt of q.options) {
    const b = document.createElement("button");
    b.textContent = opt.label;
    b.onclick = () => {
      const res = quiz.submitAnswer(opt.id);
      document.getElementById("quiz-feedback").textContent = res.isCorrect
        ? `✅ Correcto: ${res.correctName}`
        : `❌ Era ${res.correctName}`;
      scoreEl.textContent = `Puntaje: ${res.score.correct}/${res.score.total} (${res.score.pct}%)`;
    };
    optsEl.appendChild(b);
  }
  renderAll();
}

document.getElementById("btn-mode-explore").onclick = () => {
  quizMode = false;
  document.getElementById("btn-mode-explore").classList.add("active");
  document.getElementById("btn-mode-quiz").classList.remove("active");
  quizCard.hidden = true;
  exploreList.hidden = false;
  renderAll();
};
document.getElementById("btn-mode-quiz").onclick = startQuiz;
document.getElementById("btn-next-q").onclick = showNextQuestion;
document.getElementById("btn-reset-lab")?.addEventListener("click", () => {
  document.getElementById("sel-window").value = "plax";
  quiz?.reset();
  quiz = null;
  quizMode = false;
  selectedId = null;
  document.getElementById("btn-mode-explore").classList.add("active");
  document.getElementById("btn-mode-quiz").classList.remove("active");
  quizCard.hidden = true;
  exploreList.hidden = false;
  document.getElementById("quiz-feedback").textContent = "";
  scoreEl.textContent = "Puntaje: 0/0";
  cam.resetToInitialView();
  renderAll();
});
document.getElementById("sel-window").onchange = () => {
  if (quizMode) startQuiz(); else renderAll();
};
window.addEventListener("resize", renderAll);

Promise.all([
  fetchGzip("../assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz"),
  fetchGzip("../assets/thorax-angiotac/thorax-angiotac.bin.gz"),
  fetch("../data/acoustic-windows.json").then((r) => r.json()),
]).then(([nih, thorax, winRes]) => {
  meshes = [...nih, ...thorax];
  windowsData = winRes;
  renderAll();
}).catch((err) => {
  infoCard.textContent = "Error: " + err.message;
  console.error(err);
});

import { Viewport3D } from "../src/webgl3d.js?v=20261221f4";
import { decodeAtlasGzip } from "../lib/decode-atlas.mjs?v=20261221f4";
import { BlenderCameraController } from "./camara-blender.mjs?v=20261221f4";
import { StructureVisibilityManager } from "./aislar-estructuras.mjs?v=20261221f4";

const COLORS = {
  lv: [0.85, 0.25, 0.25],
  rv: [0.25, 0.48, 0.85],
  la: [0.88, 0.42, 0.42],
  ra: [0.35, 0.56, 0.88],
  septum: [0.76, 0.28, 0.34],
  papillary: [0.72, 0.22, 0.28],
  aorta: [0.92, 0.22, 0.22],
  desc_aorta: [0.82, 0.18, 0.2],
  pulmonary: [0.26, 0.62, 0.92],
  pulmonary_veins: [0.9, 0.44, 0.48],
  svc: [0.22, 0.45, 0.78],
  ivc: [0.2, 0.52, 0.86],
  mitral: [0.94, 0.88, 0.72],
  tricuspid: [0.9, 0.84, 0.68],
  aortic_valve: [0.96, 0.9, 0.74],
  pulmonary_valve: [0.9, 0.86, 0.74],
  coronaries: [0.96, 0.18, 0.18],
  cardiac_veins: [0.25, 0.42, 0.82],
  sternum: [0.86, 0.82, 0.72],
  costal_cartilage: [0.68, 0.78, 0.86],
  ribs: [0.84, 0.8, 0.7],
  liver: [0.58, 0.24, 0.22],
};

const LABELS = {
  lv: "VI", rv: "VD", la: "AI", ra: "AD", septum: "Septo IV", papillary: "Papilares",
  aorta: "Aorta", desc_aorta: "Ao desc.", pulmonary: "Art. pulm.", pulmonary_veins: "V. pulm.",
  svc: "VCS", ivc: "VCI", mitral: "V. mitral", tricuspid: "V. tricúspide",
  aortic_valve: "V. aórtica", pulmonary_valve: "V. pulmonar",
  coronaries: "Coronarias", cardiac_veins: "V. cardíacas",
  sternum: "Esternón", costal_cartilage: "Cart. costal", ribs: "Costillas", liver: "Hígado",
};

const canvas = document.getElementById("gl-canvas");
const statusEl = document.getElementById("status");
const listEl = document.getElementById("struct-list");

const viewport = new Viewport3D(canvas);
const cam = new BlenderCameraController({ target: [-0.5, -2.5, -0.5], yawRad: 0.35, pitchRad: 0.2, distanceCm: 42 });
const meshes = new Map();
let vis = new StructureVisibilityManager([]);
let plaxPose = null;
let rafId = 0;

async function fetchGzip(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} en ${url}`);
  return decodeAtlasGzip(new Uint8Array(await res.arrayBuffer()));
}

function renderFrame() {
  const drawList = [];
  for (const st of vis.getAllStates()) {
    if (!st.visible) continue;
    const mesh = meshes.get(st.id);
    if (!mesh) continue;
    drawList.push({
      id: st.id,
      pickId: st.id,
      mesh,
      color3D: COLORS[st.id] || [0.7, 0.7, 0.7],
      opacity: st.opacity,
      visible: true,
      isAnatomy: true,
      isThoraxCage: st.group === "thorax",
      materialId: st.group === "thorax" ? 4 : st.id === "liver" ? 2 : 1,
    });
  }
  viewport.render({
    camera: cam.toViewport3DCamera(),
    drawList,
    beamPose: plaxPose,
    showBeam: false,
    showInk: true,
    visualStyle: "hyrule",
  });
  statusEl.textContent = `${drawList.length}/${meshes.size} visibles · dist ${cam.distanceCm.toFixed(1)} cm`;
}

function scheduleRender() {
  if (rafId) return;
  rafId = requestAnimationFrame(() => {
    rafId = 0;
    renderFrame();
  });
}

function buildList() {
  listEl.innerHTML = "";
  for (const st of vis.getAllStates()) {
    const row = document.createElement("div");
    row.className = "row";
    const name = document.createElement("span");
    name.textContent = st.label;
    name.style.opacity = st.visible ? (st.opacity < 0.9 ? "0.65" : "1") : "0.35";

    const bIso = document.createElement("button");
    bIso.textContent = "Aislar";
    bIso.onclick = () => { vis.isolate(st.id); buildList(); scheduleRender(); };

    const bHide = document.createElement("button");
    bHide.textContent = st.visible ? "Ocult." : "Ver";
    bHide.onclick = () => { st.visible ? vis.hide(st.id) : vis.show(st.id); buildList(); scheduleRender(); };

    const bTrans = document.createElement("button");
    bTrans.textContent = st.opacity < 0.9 ? "100%" : "25%";
    bTrans.onclick = () => { vis.setTransparency(st.id, st.opacity < 0.9 ? 1.0 : 0.25); buildList(); scheduleRender(); };

    row.append(name, bIso, bHide, bTrans);
    listEl.appendChild(row);
  }
}

async function init() {
  const [nih, thorax, windowsRes] = await Promise.all([
    fetchGzip("../assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz"),
    fetchGzip("../assets/thorax-angiotac/thorax-angiotac.bin.gz"),
    fetch("../data/acoustic-windows.json").then((r) => r.json()),
  ]);
  plaxPose = windowsRes.windows.find((w) => w.id === "plax")?.basePose || null;

  const items = [];
  for (const mesh of nih) {
    const id = mesh.id;
    meshes.set(id, mesh);
    items.push({ id, label: LABELS[id] || id, group: "heart", visible: true, opacity: 1.0 });
  }
  for (const mesh of thorax) {
    const id = mesh.id;
    meshes.set(id, mesh);
    const isThorax = id !== "liver";
    items.push({ id, label: LABELS[id] || id, group: isThorax ? "thorax" : "liver", visible: true, opacity: isThorax ? 0.28 : 0.85 });
  }
  vis = new StructureVisibilityManager(items);
  buildList();
  scheduleRender();
}

document.querySelectorAll("[data-view]").forEach((btn) => {
  btn.addEventListener("click", () => {
    cam.setPresetView(btn.dataset.view, plaxPose);
    scheduleRender();
  });
});
document.getElementById("iso-heart").onclick = () => { vis.isolateGroup("heart"); buildList(); scheduleRender(); };
document.getElementById("iso-liver").onclick = () => { vis.isolate("liver"); buildList(); scheduleRender(); };
document.getElementById("iso-ivc").onclick = () => { vis.isolate("ivc"); buildList(); scheduleRender(); };
document.getElementById("btn-restore").onclick = () => { vis.restoreAll(); buildList(); scheduleRender(); };

let dragMode = null;
let lastX = 0, lastY = 0, lastPinch = 0;
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  dragMode = e.button === 2 || e.shiftKey ? "pan" : "orbit";
  lastX = e.clientX;
  lastY = e.clientY;
});
canvas.addEventListener("pointermove", (e) => {
  if (!dragMode) return;
  cam.applyPointerDrag(dragMode, e.clientX - lastX, e.clientY - lastY);
  lastX = e.clientX;
  lastY = e.clientY;
  scheduleRender();
});
canvas.addEventListener("pointerup", () => { dragMode = null; });
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  cam.applyWheel(e.deltaY);
  scheduleRender();
}, { passive: false });
canvas.addEventListener("touchmove", (e) => {
  if (e.touches.length === 2) {
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    if (lastPinch > 0) {
      cam.applyPinchZoom(d / lastPinch);
      scheduleRender();
    }
    lastPinch = d;
  }
}, { passive: true });
canvas.addEventListener("touchend", () => { lastPinch = 0; });
window.addEventListener("keydown", (e) => {
  cam.applyKey(e.key);
  scheduleRender();
});
window.addEventListener("resize", scheduleRender);

init().catch((err) => {
  statusEl.textContent = "Error: " + err.message;
  console.error(err);
});

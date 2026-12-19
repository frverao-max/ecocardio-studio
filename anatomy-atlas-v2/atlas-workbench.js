/**
 * Anatomy Atlas V2 — Isolated WebGL2 3D + 2D B-Mode Verification Workbench.
 *
 * Uses ecocardio-studio's existing:
 *   - Viewport3D (`../src/webgl3d.js`)
 *   - BModeUltrasoundEngine (`../monitor-ecografia-real/bmode-engine.mjs`)
 *   - Probe 3D models & pose math (`../transductor/transductor-model.mjs`, `../lib/probe-geometry.mjs`)
 *
 * Keeps all development strictly isolated inside `anatomy-atlas-v2/`.
 */

import { Viewport3D } from "../src/webgl3d.js?v=20261219v2c";
import { BModeUltrasoundEngine } from "../monitor-ecografia-real/bmode-engine.mjs?v=20261219v2c";
import { applyProbeControls } from "../lib/probe-geometry.mjs?v=20261219v2c";
import { PROBE_SPECS, buildProbeModel, transformLocalToWorldMesh } from "../transductor/transductor-model.mjs?v=20261219v2c";
import { loadAnatomyAtlasV2, cutToProbePose } from "./atlas-loader.mjs?v=20261219v2c";
import {
  REGION_DATASET_FILES,
  DOCUMENTED_DISCREPANCIES,
  MATERIAL_CONTRACT,
  getEffectiveDopplerFlow,
} from "./atlas-contract.mjs?v=20261219v2c";
import {
  auditParentAnchors,
  auditSharedNodes,
  auditHraUniones,
  auditScanPlane,
} from "./atlas-audit.mjs?v=20261219v2c";

const $ = (id) => document.getElementById(id);

const ENVELOPE_IDS = new Set([
  "skin",
  "subcutis",
  "brachial_fascia",
  "antebrachial_fascia",
  "cervical_fascia",
  "carotid_sheath",
  "pericardium",
  "serous_pericardium",
  "clavipectoral",
]);

const state = {
  atlas: null,
  anchorAudit: null,
  sharedAudit: null,
  unionesAudit: null,
  lastPlaneAudit: null,

  activePlaneId: "supraclavicular_oblique",
  frameMode: "native", // "native" | "unified"
  visualStyle: "atlas",

  showProvA: true,
  showProvExt: true,
  showProvB: true,
  showEnvelopes: false,
  showCouinaud: true,
  sliceCut3D: false,
  showContours3D: true,
  showProbe3D: true,

  visibleRegions: new Set(REGION_DATASET_FILES.map((r) => r.key)),

  // Live probe offsets
  slideX: 0,
  slideY: 0,
  rotate: 0,
  tilt: 0,
  rock: 0,
  depthCm: 10,
  gain: 1.0,
  colorDoppler: true,
  fixDoppler5Veins: true,
  showLabels2D: true,
  markerSide: "left",

  hoveredId: null,
  cyclePhase: 0.18,
  dirty3D: true,
  dirty2D: true,

  camera: {
    yaw: 0.42,
    pitch: 0.22,
    distance: 28,
    target: [-6, 12, 0],
  },
};

const probeCache = {
  linear: buildProbeModel("linear"),
  curvilinear: buildProbeModel("curvilinear"),
  phased: buildProbeModel("phased"),
};

let viewport3D = null;
let monitor2D = null;

function getActivePlane() {
  return state.atlas.scanPlanesById.get(state.activePlaneId) || state.atlas.scanPlanes[0];
}

function getEffectivePose(plane) {
  const base = cutToProbePose(plane);
  const adjusted = applyProbeControls(base, {
    slideMarkCm: state.slideX,
    slideElevCm: state.slideY,
    slideDepthCm: 0,
    rotationDeg: state.rotate,
    tiltDeg: state.tilt,
    rockDeg: state.rock,
  });
  // When in unified trunk mode and plane is an arm cut, shift pose origin to trunk frame (-13, -21, 0)
  if (state.frameMode === "unified" && plane.frame === "arm") {
    return {
      ...adjusted,
      origin: [adjusted.origin[0] - 13, adjusted.origin[1] - 21, adjusted.origin[2]],
    };
  }
  return adjusted;
}

function getProbeSpecForPlane(plane) {
  const type = plane.sectorType || (plane.depthCm >= 12 ? "curvilinear" : "linear");
  const base = PROBE_SPECS[type] || PROBE_SPECS.linear;
  if (type === "phased" && plane.apertureDeg) {
    return { ...base, apertureDeg: plane.apertureDeg };
  }
  return base;
}

function getActiveStructuresForFrame(plane) {
  const { structures, externalThorax } = state.atlas;
  const targetFrame = state.frameMode === "unified" ? "trunk" : plane.frame;
  const list = [];

  for (const s of structures) {
    if (s.provenance === "A" && !state.showProvA) continue;
    if (s.provenance === "B" && !state.showProvB) continue;
    if (!state.visibleRegions.has(s.region)) continue;
    if (!state.showCouinaud && s.couinaudSegment && s.group === "segment") continue;

    // In native frame mode, keep arm cuts strictly in arm frame & trunk cuts in trunk frame
    if (state.frameMode === "native" && s.frame !== targetFrame) continue;

    const isEnv = ENVELOPE_IDS.has(s.id);
    const visible3D = isEnv ? state.showEnvelopes : true;
    const mesh3D = state.frameMode === "unified" ? s.meshTrunk : s.meshNative;
    const meshDisplay3D = state.frameMode === "unified"
      ? (s.meshDisplayTrunk || s.meshTrunk)
      : (s.meshDisplayNative || s.meshNative);
    const mesh2D = state.frameMode === "unified" ? s.meshUltrasoundTrunk : s.meshUltrasoundNative;

    const opacity3D = isEnv
      ? Math.min(0.24, s.opacity3D)
      : s.group === "segment"
        ? 0.28
        : s.group === "parenchyma"
          ? 0.36
          : s.opacity3D;

    list.push({
      ...s,
      visible: visible3D,
      visible2D: isEnv ? (s.id === "skin" || s.id === "pericardium" || state.showEnvelopes) : true,
      mesh: mesh3D,
      meshDisplay: meshDisplay3D,
      meshUltrasound: mesh2D,
      opacity3D,
    });
  }

  if (state.showProvExt && (state.frameMode === "unified" || targetFrame === "trunk")) {
    for (const ext of externalThorax) {
      list.push({
        ...ext,
        visible: true,
        visible2D: true,
        mesh: ext.meshTrunk,
        meshUltrasound: ext.meshUltrasoundTrunk,
      });
    }
  }

  return list;
}

function buildProbeDrawItems(pose, probeSpec) {
  if (!state.showProbe3D) return [];
  const type = probeSpec.sectorType || "linear";
  const model = probeCache[type] || probeCache.linear;
  return [
    {
      id: "probe_body",
      pickId: "probe_body",
      mesh: transformLocalToWorldMesh(model.body, pose, 1.0),
      color3D: [0.25, 0.27, 0.35],
      opacity: 1.0,
      shininess: 52,
      visible: true,
      isAnatomy: false,
      noOutline: false,
      outlineScale: 0.65,
    },
    {
      id: "probe_lens",
      pickId: "probe_lens",
      mesh: transformLocalToWorldMesh(model.lens, pose, 1.0),
      color3D: [0.89, 0.85, 0.77],
      opacity: 1.0,
      shininess: 68,
      visible: true,
      isAnatomy: false,
      noOutline: true,
    },
    {
      id: "probe_notch",
      pickId: "probe_notch",
      mesh: transformLocalToWorldMesh(model.notch, pose, 1.0),
      color3D: [0.98, 0.68, 0.14],
      opacity: 1.0,
      emissive: 0.35,
      shininess: 90,
      visible: true,
      isAnatomy: false,
      noOutline: true,
    },
    {
      id: "probe_centerline",
      pickId: null,
      mesh: transformLocalToWorldMesh(model.centerLine, pose, 1.0),
      color3D: [0.15, 0.95, 0.88],
      opacity: 1.0,
      emissive: 0.45,
      shininess: 90,
      visible: true,
      isAnatomy: false,
      noOutline: true,
    },
    {
      id: "probe_cable",
      pickId: null,
      mesh: transformLocalToWorldMesh(model.cable, pose, 1.0),
      color3D: [0.24, 0.28, 0.34],
      opacity: 1.0,
      shininess: 40,
      visible: true,
      isAnatomy: false,
      noOutline: true,
    },
  ];
}

function focusCameraOnPlane(plane, pose) {
  const dHalf = Math.min(8, (plane.depthCm || 10) * 0.45);
  state.camera.target = [
    pose.origin[0] + pose.beamDir[0] * dHalf,
    pose.origin[1] + pose.beamDir[1] * dHalf,
    pose.origin[2] + pose.beamDir[2] * dHalf,
  ];
  state.camera.distance = plane.depthCm >= 16 ? 32 : 24;
  state.camera.yaw = plane.frame === "arm" ? 0.35 : 0.42;
  state.camera.pitch = 0.24;
  state.dirty3D = true;
}

function populatePlaneSelector() {
  const sel = $("plane-select");
  sel.innerHTML = "";
  const groups = [
    { key: "original_cut", label: "12 Cortes originales B (ultrasound-cross-sections.json)" },
    { key: "oblique_verified", label: "2 Variantes oblicuas verificadas (Sección 4 · 6/6 objetivos)" },
    { key: "cardiac_window", label: "8 Ventanas cardíacas de referencia (Lab 15 · HRA A)" },
    { key: "subcostal_lab", label: "2 Apoyos subcostales de reposo (Lab 15)" },
  ];
  for (const g of groups) {
    const og = document.createElement("optgroup");
    og.label = g.label;
    for (const p of state.atlas.scanPlanes.filter((x) => x.category === g.key)) {
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = `${p.id} — ${p.name}`;
      if (p.id === state.activePlaneId) opt.selected = true;
      og.appendChild(opt);
    }
    sel.appendChild(og);
  }
}

function populateRegionToggles() {
  const container = $("region-toggles");
  container.innerHTML = "";
  const counts = {};
  for (const s of state.atlas.structures) {
    counts[s.region] = (counts[s.region] || 0) + 1;
  }
  for (const r of REGION_DATASET_FILES) {
    const row = document.createElement("div");
    row.className = "region-item";
    row.innerHTML = `
      <label class="chk">
        <input type="checkbox" data-region="${r.key}" ${state.visibleRegions.has(r.key) ? "checked" : ""} />
        <span>${r.label}</span>
      </label>
      <span class="region-count">${counts[r.key] || 0}</span>
    `;
    container.appendChild(row);
  }
  container.querySelectorAll("input[data-region]").forEach((inp) => {
    inp.addEventListener("change", () => {
      if (inp.checked) state.visibleRegions.add(inp.dataset.region);
      else state.visibleRegions.delete(inp.dataset.region);
      markDirty();
    });
  });
}

function renderAuditPanels(plane, pose, auditResult) {
  // Plane header & targets
  $("plane-frame-tag").textContent = `${plane.frame} · ${plane.sectorType || "linear"}`;
  const noteParts = [];
  if (plane.placementGuide) noteParts.push(plane.placementGuide);
  else {
    noteParts.push(
      `Origen [${pose.origin.map((v) => v.toFixed(2)).join(", ")}] cm · Prof. ${state.depthCm.toFixed(1)} cm · ${auditResult.contours.length} contornos en campo`
    );
  }
  $("plane-notes").textContent = noteParts.join(" ");

  const targetEl = $("plane-targets");
  if (auditResult.targetsTotal > 0) {
    targetEl.innerHTML = auditResult.targets
      .map((t) => {
        const cls = t.hit ? "hit" : "miss";
        const suffix = t.hit ? ` (${(t.info.dMin * 10).toFixed(1)}–${(t.info.dMax * 10).toFixed(1)} mm)` : " (fuera)";
        return `<span class="target-pill ${cls}">${t.hit ? "✓" : "✗"} ${t.id}${suffix}</span>`;
      })
      .join("");
  } else {
    targetEl.innerHTML = `<span class="mini-note">Ventana de referencia · ${auditResult.contours.length} estructuras intersectadas</span>`;
  }

  // Tab 1: Contours in field
  const contoursHtml = `
    <table class="audit-table">
      <thead>
        <tr>
          <th>ID / Estructura</th>
          <th>Orig.</th>
          <th>u (cm)</th>
          <th>d (mm)</th>
        </tr>
      </thead>
      <tbody>
        ${auditResult.contours
          .map((c) => {
            const pCls = c.provenance === "A" ? "badge-a" : c.provenance === "A-external" ? "badge-ext" : "badge-b";
            const pLbl = c.provenance === "A-external" ? "A-ext" : c.provenance;
            const seg = c.couinaudSegment ? ` [${c.couinaudSegment}]` : "";
            return `<tr>
              <td><strong>${c.id}</strong>${seg}<br/><span class="mini-note">${c.name}</span></td>
              <td><span class="badge ${pCls}">${pLbl}</span></td>
              <td>${c.uMin.toFixed(2)}..${c.uMax.toFixed(2)}</td>
              <td>${(c.dMin * 10).toFixed(1)}..${(c.dMax * 10).toFixed(1)}</td>
            </tr>`;
          })
          .join("")}
      </tbody>
    </table>
  `;
  $("tab-contours").innerHTML = auditResult.contours.length
    ? contoursHtml
    : `<p class="mini-note">Sin intersecciones visibles en el plano actual (revisa filtros de marco o región).</p>`;

  // Tab 2: Live 3D Doppler BART projection
  const dopplerRows = auditResult.dopplerVessels;
  const dopplerHtml = `
    <p class="mini-note" style="margin-bottom:6px">
      Proyección axial exacta BART: <code>dot(vFlow, beamDir)</code>. Negativo = aproximación (<span class="badge badge-red">ROJO</span>), positivo = alejamiento (<span class="badge badge-blue">AZUL</span>).
      Corrección 5 venas (Sec. 3): <strong>${state.fixDoppler5Veins ? "ACTIVA" : "ORIGINAL JSON"}</strong>.
    </p>
    <table class="audit-table">
      <thead>
        <tr>
          <th>Vaso</th>
          <th>Patrón</th>
          <th>vAxial (cm/s)</th>
          <th>BART</th>
        </tr>
      </thead>
      <tbody>
        ${dopplerRows
          .map((v) => {
            const bCls = v.bart.bartColor === "red" ? "badge-red" : v.bart.bartColor === "blue" ? "badge-blue" : "badge-perp";
            const bTxt = v.bart.bartColor === "red" ? "ROJO" : v.bart.bartColor === "blue" ? "AZUL" : "PERP";
            const fixBadge = v.dopplerCorrected ? ` <span class="badge badge-fix">CORR</span>` : "";
            return `<tr>
              <td><strong>${v.id}</strong>${fixBadge}<br/><span class="mini-note">${v.name}</span></td>
              <td>${v.dopplerPattern} (${v.peakVelocityCmS})</td>
              <td>${v.bart.axialVelocityCmS >= 0 ? "+" : ""}${v.bart.axialVelocityCmS.toFixed(1)}</td>
              <td><span class="badge ${bCls}">${bTxt}</span></td>
            </tr>`;
          })
          .join("")}
      </tbody>
    </table>
  `;
  $("tab-doppler").innerHTML = dopplerRows.length
    ? dopplerHtml
    : `<p class="mini-note">Ningún vaso con perfil Doppler activo cruza el plano actual.</p>`;
}

function renderStaticAuditTab() {
  const { totals } = state.atlas;
  const aA = state.anchorAudit;
  const sA = state.sharedAudit;
  const uA = state.unionesAudit;

  const html = `
    <div class="summary-grid">
      <div class="summary-kpi">
        <div class="k">Inventario Contrato</div>
        <div class="v">${totals.totalContractStructures} IDs (18 A + 234 B)</div>
      </div>
      <div class="summary-kpi">
        <div class="k">Mallas Reales A + A-ext</div>
        <div class="v">${(totals.provenanceA.triangles + totals.provenanceAExternal.triangles).toLocaleString("es-ES")} tris</div>
      </div>
      <div class="summary-kpi">
        <div class="k">Anclajes parentAnchorId</div>
        <div class="v">${aA.totalLinks}/${aA.totalLinks} · máx ${aA.maxGapMm.toFixed(3)} mm</div>
      </div>
      <div class="summary-kpi">
        <div class="k">Uniones HRA GLB (5 pares)</div>
        <div class="v">${uA.pairsChecked}/5 · máx ${uA.maxGapMm.toFixed(3)} mm</div>
      </div>
      <div class="summary-kpi">
        <div class="k">Nodos Compartidos B</div>
        <div class="v">${sA.totalSharedNodes} nodos (${sA.crossSystemWarnings.length} alerta art/biliar)</div>
      </div>
      <div class="summary-kpi">
        <div class="k">Mallas B (mesh.mjs)</div>
        <div class="v">${totals.provenanceB.vertices.toLocaleString("es-ES")} v / ${totals.provenanceB.triangles.toLocaleString("es-ES")} t</div>
      </div>
    </div>
    ${DOCUMENTED_DISCREPANCIES.map(
      (d) => `
      <div class="disc-card ${d.severity}">
        <h3>[${d.category}] ${d.title}</h3>
        <p>${d.detail}</p>
      </div>
    `
    ).join("")}
  `;
  $("tab-discrepancies").innerHTML = html;
}

function markDirty() {
  state.dirty3D = true;
  state.dirty2D = true;
}

function renderFrame() {
  if (!state.atlas) return;
  const plane = getActivePlane();
  const pose = getEffectivePose(plane);
  const probeSpec = getProbeSpecForPlane(plane);
  const activeStructs = getActiveStructuresForFrame(plane);

  // 1. Render 2D B-Mode & Color Doppler BART using existing ecocardio-studio engine
  if (state.dirty2D) {
    state.dirty2D = false;
    const ultrasoundStructs = activeStructs
      .filter((s) => s.visible2D)
      .map((s) => ({
        id: s.id,
        name: s.displayName,
        shortLabel: s.shortLabel,
        layer: s.layer,
        group: s.groupForUltrasound || s.group,
        visible: true,
        mesh: s.meshUltrasound || s.mesh,
        acousticMaterial: s.acousticMaterial,
        echogenicity: s.isBiliary ? 0.04 : s.echogenicity,
        wallEchogenicity: s.wallEchogenicity,
        acousticImpedance: s.acousticImpedance,
        acousticShadow: s.acousticShadow,
        isAirArtifact: s.isAirArtifactEffective,
        hollowLumen: s.hollowLumen,
        pulsatileArtery: s.pulsatileArtery,
        compressibleVein: s.compressibleVein,
        isNerve: s.isNerve,
        isTendon: s.isTendon,
        isMuscle: s.isMuscle,
      }));

    monitor2D.render({
      structures: ultrasoundStructs,
      pose,
      probeSpec,
      depthCm: state.depthCm,
      gain: state.gain,
      markerSide: state.markerSide,
      showLabels: state.showLabels2D,
      labelMode: state.showLabels2D ? "margin" : "off",
      hoveredId: state.hoveredId,
      colorDoppler: state.colorDoppler,
      cyclePhase: state.cyclePhase,
      pulse01: 0.45 + 0.4 * Math.sin(state.cyclePhase * Math.PI * 2),
      tiltDeg: state.tilt,
      rockDeg: state.rock,
      rotateDeg: state.rotate,
      quality: "hd",
      showCenterLine: true,
    });

    const auditResult = auditScanPlane({
      scanPlane: { ...plane, depthCm: state.depthCm },
      pose,
      structures: activeStructs,
      applyDopplerCorrection: state.fixDoppler5Veins,
      frameMode: state.frameMode,
    });
    state.lastPlaneAudit = auditResult;
    renderAuditPanels(plane, pose, auditResult);
    $("monitor-meta").textContent = `${probeSpec.name || probeSpec.sectorType} · ${state.depthCm.toFixed(1)} cm · ${auditResult.contours.length} contornos`;
  }

  // 2. Render 3D WebGL2 scene using existing Viewport3D
  if (state.dirty3D) {
    state.dirty3D = false;
    const drawList = [];
    for (const s of activeStructs) {
      if (!s.visible || !s.mesh) continue;
      const isFineTube = s.materialId === 4 || s.materialId === 10 || s.isNerve || s.hollowLumen;
      drawList.push({
        id: s.id,
        pickId: s.id,
        mesh: s.meshDisplay || s.mesh,
        color3D: s.color3DRefined || s.color3D,
        opacity: s.opacity3D,
        materialId: s.materialId,
        shininess: s.materialId === 2 ? 62 : s.materialId === 4 ? 56 : s.materialId === 3 ? 42 : s.shininess,
        visible: true,
        isAnatomy: true,
        isThoraxCage: Boolean(s.isThoraxCage),
        noOutline: s.opacity3D < 0.75 || s.group === "segment" || isFineTube,
        outlineScale: s.isThoraxCage ? 0.50 : 0.48,
      });
    }
    const probeItems = buildProbeDrawItems(pose, probeSpec);
    for (const pi of probeItems) drawList.push(pi);

    const preSliced2D =
      state.showContours3D && monitor2D.lastSlices
        ? monitor2D.lastSlices.map((sl) => ({
            segs: sl.segs,
            contourGroup: sl.structure.pulsatileArtery
              ? "artery"
              : sl.structure.hollowLumen
                ? "vein"
                : sl.structure.isNerve
                  ? "nerve"
                  : sl.structure.acousticShadow
                    ? "bone"
                    : "heart",
          }))
        : null;

    viewport3D.render({
      camera: state.camera,
      drawList,
      beamPose: pose,
      probeSpec,
      depthCm: state.depthCm,
      showBeam: state.showProbe3D,
      showCenterLine: state.showProbe3D,
      sliceCut3D: state.sliceCut3D,
      showSliceContours3D: state.showContours3D,
      sliceContourColor: "gold",
      sliceContourMode: "xray",
      sliceContour2D: preSliced2D,
      hoveredId: state.hoveredId,
      visualStyle: state.visualStyle,
      showInk: true,
      inkWidthScale: 0.56,
      detailStrength: 0.90,
      lightPreset: "anatomical",
    });

    const visCount = activeStructs.filter((x) => x.visible).length;
    $("scene-stats").textContent = `${visCount} mallas visibles · Marco: ${state.frameMode === "unified" ? "trunk unificado" : plane.frame}`;
  }
}

function setupViewportInteraction(canvas) {
  let dragMode = null;
  let lastX = 0;
  let lastY = 0;

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    dragMode = e.button === 2 || e.shiftKey ? "pan" : "orbit";
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (dragMode) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (dragMode === "orbit") {
        state.camera.yaw -= dx * 0.007;
        state.camera.pitch = Math.max(-1.42, Math.min(1.42, state.camera.pitch + dy * 0.007));
      } else {
        const panScale = state.camera.distance * 0.0016;
        const cy = Math.cos(state.camera.yaw);
        const sy = Math.sin(state.camera.yaw);
        state.camera.target[0] -= dx * panScale * cy;
        state.camera.target[2] += dx * panScale * sy;
        state.camera.target[1] += dy * panScale;
      }
      state.dirty3D = true;
      return;
    }

    // Hover ray-picking
    if (!viewport3D || !state.atlas) return;
    const rect = canvas.getBoundingClientRect();
    const picked = viewport3D.pick(e.clientX - rect.left, e.clientY - rect.top, state.camera);
    const tip = $("hover-tooltip");
    if (picked && state.atlas.byId.has(picked)) {
      const s = state.atlas.byId.get(picked);
      if (state.hoveredId !== picked) {
        state.hoveredId = picked;
        markDirty();
      }
      const dop = getEffectiveDopplerFlow(s, state.fixDoppler5Veins);
      const matName = MATERIAL_CONTRACT[s.materialId]?.name || `mat ${s.materialId}`;
      const pCls = s.provenance === "A" ? "badge-a" : s.provenance === "A-external" ? "badge-ext" : "badge-b";
      tip.innerHTML = `
        <div><strong>${s.displayName}</strong> <span class="badge ${pCls}">${s.provenance}</span></div>
        <div class="mini-note">id: <code>${s.id}</code> · región: ${s.region} · marco: ${s.frame}</div>
        <div>Material ${s.materialId} (${matName})${s.couinaudSegment ? ` · Couinaud ${s.couinaudSegment}` : ""}</div>
        <div>Eco: ${s.echogenicity} · Pared: ${s.wallEchogenicity} · Z: ${s.acousticImpedance} MRayl</div>
        <div>Doppler: ${dop.pattern}${dop.peakVelocityCmS ? ` (${dop.peakVelocityCmS} cm/s${dop.corrected ? " · corregido" : ""})` : ""}</div>
      `;
      tip.style.left = `${Math.min(rect.width - 310, Math.max(10, e.clientX - rect.left + 14))}px`;
      tip.style.top = `${Math.min(rect.height - 130, Math.max(46, e.clientY - rect.top + 14))}px`;
      tip.classList.remove("hidden");
    } else {
      if (state.hoveredId !== null) {
        state.hoveredId = null;
        markDirty();
      }
      tip.classList.add("hidden");
    }
  });

  canvas.addEventListener("pointerup", () => {
    dragMode = null;
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.09 : 0.92;
      state.camera.distance = Math.max(6, Math.min(95, state.camera.distance * factor));
      state.dirty3D = true;
    },
    { passive: false }
  );
}

function wireControls() {
  $("plane-select").addEventListener("change", (e) => {
    state.activePlaneId = e.target.value;
    const plane = getActivePlane();
    state.depthCm = plane.depthCm || 10;
    state.slideX = 0;
    state.slideY = 0;
    state.rotate = 0;
    state.tilt = 0;
    state.rock = 0;
    syncSlidersFromState();
    focusCameraOnPlane(plane, getEffectivePose(plane));
    markDirty();
  });

  $("frame-mode").addEventListener("change", (e) => {
    state.frameMode = e.target.value;
    const plane = getActivePlane();
    focusCameraOnPlane(plane, getEffectivePose(plane));
    markDirty();
  });

  $("visual-style").addEventListener("change", (e) => {
    state.visualStyle = e.target.value;
    state.dirty3D = true;
  });

  const bindChk = (id, key) => {
    $(id).addEventListener("change", (e) => {
      state[key] = e.target.checked;
      markDirty();
    });
  };
  bindChk("chk-prov-a", "showProvA");
  bindChk("chk-prov-ext", "showProvExt");
  bindChk("chk-prov-b", "showProvB");
  bindChk("chk-envelopes", "showEnvelopes");
  bindChk("chk-couinaud", "showCouinaud");
  bindChk("chk-slice-cut", "sliceCut3D");
  bindChk("chk-contours-3d", "showContours3D");
  bindChk("chk-probe-3d", "showProbe3D");
  bindChk("chk-doppler", "colorDoppler");
  bindChk("chk-doppler-fix", "fixDoppler5Veins");
  bindChk("chk-labels-2d", "showLabels2D");

  $("chk-marker-right").addEventListener("change", (e) => {
    state.markerSide = e.target.checked ? "right" : "left";
    state.dirty2D = true;
  });

  $("btn-all-regions").addEventListener("click", () => {
    for (const r of REGION_DATASET_FILES) state.visibleRegions.add(r.key);
    $("region-toggles")
      .querySelectorAll("input[data-region]")
      .forEach((inp) => (inp.checked = true));
    markDirty();
  });

  $("btn-reset-probe").addEventListener("click", () => {
    const plane = getActivePlane();
    state.slideX = 0;
    state.slideY = 0;
    state.rotate = 0;
    state.tilt = 0;
    state.rock = 0;
    state.depthCm = plane.depthCm || 10;
    state.gain = 1.0;
    syncSlidersFromState();
    markDirty();
  });

  const bindSlider = (id, valId, key, fmt = (v) => v, scale = 1) => {
    $(id).addEventListener("input", (e) => {
      const num = parseFloat(e.target.value);
      state[key] = num * scale;
      $(valId).textContent = fmt(num);
      markDirty();
    });
  };
  bindSlider("sl-slideX", "val-slideX", "slideX", (v) => v.toFixed(1));
  bindSlider("sl-slideY", "val-slideY", "slideY", (v) => v.toFixed(1));
  bindSlider("sl-rotate", "val-rotate", "rotate", (v) => String(Math.round(v)));
  bindSlider("sl-tilt", "val-tilt", "tilt", (v) => String(Math.round(v)));
  bindSlider("sl-rock", "val-rock", "rock", (v) => String(Math.round(v)));
  bindSlider("sl-depth", "val-depth", "depthCm", (v) => v.toFixed(1));
  bindSlider("sl-gain", "val-gain", "gain", (v) => String(Math.round(v)), 0.01);

  // Camera presets
  document.querySelectorAll(".btn-cam").forEach((btn) => {
    btn.addEventListener("click", () => {
      const k = btn.dataset.cam;
      if (k === "cut") {
        const plane = getActivePlane();
        focusCameraOnPlane(plane, getEffectivePose(plane));
      } else if (k === "heart") {
        state.camera = { yaw: 0.35, pitch: 0.18, distance: 26, target: [0.5, 0.5, -1] };
      } else if (k === "liver") {
        state.camera = { yaw: -0.25, pitch: 0.16, distance: 28, target: [-4.5, -9, -0.5] };
      } else if (k === "neck") {
        state.camera = { yaw: -0.35, pitch: 0.14, distance: 24, target: [-6, 14, -0.5] };
      } else if (k === "arm") {
        if (state.frameMode === "unified") {
          state.camera = { yaw: 0.2, pitch: 0.18, distance: 46, target: [-13, -15, 0] };
        } else {
          state.camera = { yaw: 0.2, pitch: 0.18, distance: 44, target: [0, 4, 0] };
        }
      }
      state.dirty3D = true;
    });
  });

  // Tabs
  document.querySelectorAll(".tab").forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
      tabBtn.classList.add("active");
      const name = tabBtn.dataset.tab;
      ["contours", "doppler", "discrepancies"].forEach((t) => {
        $(`tab-${t}`).classList.toggle("hidden", t !== name);
      });
    });
  });
}

function syncSlidersFromState() {
  $("sl-slideX").value = state.slideX;
  $("val-slideX").textContent = state.slideX.toFixed(1);
  $("sl-slideY").value = state.slideY;
  $("val-slideY").textContent = state.slideY.toFixed(1);
  $("sl-rotate").value = state.rotate;
  $("val-rotate").textContent = String(Math.round(state.rotate));
  $("sl-tilt").value = state.tilt;
  $("val-tilt").textContent = String(Math.round(state.tilt));
  $("sl-rock").value = state.rock;
  $("val-rock").textContent = String(Math.round(state.rock));
  $("sl-depth").value = state.depthCm;
  $("val-depth").textContent = state.depthCm.toFixed(1);
  $("sl-gain").value = Math.round(state.gain * 100);
  $("val-gain").textContent = String(Math.round(state.gain * 100));
}

async function boot() {
  try {
    const canvas3D = $("canvas-3d");
    const canvas2D = $("canvas-2d");
    viewport3D = new Viewport3D(canvas3D);
    monitor2D = new BModeUltrasoundEngine(canvas2D);

    setupViewportInteraction(canvas3D);
    wireControls();

    const atlas = await loadAnatomyAtlasV2({ basePath: ".", ecocardioRoot: "..", ringSides: 24 });
    state.atlas = atlas;

    // Run live in-browser contract audit
    state.anchorAudit = auditParentAnchors(atlas.structures, 0.05);
    state.sharedAudit = auditSharedNodes(atlas.structures);
    state.unionesAudit = auditHraUniones(atlas.structures, atlas.uniones);

    const badge = $("audit-badge");
    const allOk =
      atlas.totals.totalContractStructures === 252 &&
      state.anchorAudit.failures.length === 0 &&
      state.unionesAudit.pairsChecked === 5;
    badge.className = `pill ${allOk ? "pill-pass" : "pill-warn"}`;
    badge.textContent = allOk
      ? `PASS · 252 IDs · 84/84 anclajes (${state.anchorAudit.maxGapMm.toFixed(2)} mm) · 5/5 HRA (≤${state.unionesAudit.maxGapMm.toFixed(2)} mm)`
      : "Revisión parcial · ver pestaña Auditoría";

    populatePlaneSelector();
    populateRegionToggles();
    renderStaticAuditTab();

    const plane = getActivePlane();
    state.depthCm = plane.depthCm || 10;
    syncSlidersFromState();
    focusCameraOnPlane(plane, getEffectivePose(plane));
    markDirty();

    // Expose live inspection handle on window for automated verification
    window.__ATLAS_V2__ = {
      state,
      atlas,
      selectPlane(id) {
        $("plane-select").value = id;
        $("plane-select").dispatchEvent(new Event("change"));
      },
      setFrameMode(mode) {
        $("frame-mode").value = mode;
        $("frame-mode").dispatchEvent(new Event("change"));
      },
    };

    window.addEventListener("resize", () => markDirty());

    let lastTs = performance.now();
    const tick = (ts) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      if (state.colorDoppler) {
        state.cyclePhase = (state.cyclePhase + dt * 1.15) % 1;
        state.dirty2D = true;
      }
      renderFrame();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  } catch (err) {
    console.error("[AnatomyAtlasV2]", err);
    const badge = $("audit-badge");
    badge.className = "pill pill-warn";
    badge.textContent = `Error: ${err.message}`;
  }
}

boot();

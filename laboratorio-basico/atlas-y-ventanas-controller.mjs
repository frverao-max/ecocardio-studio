/**
 * Controlador UI modular para Atlas Netter (Buscador + Aislar + Mini-Quiz 3D)
 * y Presets de Ventanas Eco + Monitor vivo de músculos activos (`M-PRO-49`).
 * (`laboratorio-basico/atlas-y-ventanas-controller.mjs`).
 */

import {
  ATLAS_CATEGORIES,
  buildAnatomyIndex,
  filterAnatomyIndex,
  createNetterQuizSession,
  getCurrentQuizQuestion,
  evaluateNetterQuizPick,
  nextNetterQuizQuestion,
} from "../objetos/mano-biomecanica/atlas-netter-ui.mjs?v=20261223mpro47";
import {
  ECO_WINDOW_PRESETS,
  evaluateActiveMusclesForManeuver,
} from "./ventanas-eco-presets.mjs?v=20261223mpro48";
import { surfaceDeltaToSlideSliders } from "./tablet-gestures.mjs?v=20261223mpro51";

export function createAtlasAndWindowsController({
  $,
  labState,
  resolveAnatomyInspectorCard,
  createTransducerState,
  selectAnatomyPieceById,
  clearSelectionVfx,
  setStatusHint,
  syncPanels,
  syncTransducerSliders,
  syncTouchDockUi,
  renderFrame,
  resetProbeMotionState,
}) {
  let atlasIndex = [];
  let atlasIndexSig = "";
  let atlasCategory = "all";
  let atlasQuery = "";
  let atlasQuizSession = null;

  function renderAtlasList() {
    const listEl = $("atlas-structure-list");
    if (!listEl) return;
    const filtered = filterAnatomyIndex(atlasIndex, atlasQuery, atlasCategory);
    if ($("lbl-atlas-count")) {
      $("lbl-atlas-count").textContent =
        atlasQuery || atlasCategory !== "all"
          ? `${filtered.length}/${atlasIndex.length}`
          : `${atlasIndex.length} piezas`;
    }
    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="sub-label" style="padding:6px 2px;">Sin coincidencias en las capas visibles. Activa más capas anatómicas arriba.</div>`;
      return;
    }
    const frag = document.createDocumentFragment();
    for (const entry of filtered) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `atlas-item-btn${entry.pickId === labState.selectedPickId ? " is-selected" : ""}`;
      btn.title = `${entry.title} · ${entry.netterPlate}`;
      btn.innerHTML = `<span class="atlas-item-title">${entry.title}</span><span class="atlas-item-tag">${entry.categoryId}</span>`;
      btn.addEventListener("click", () => {
        selectAnatomyPieceById(entry.pickId, entry.title, entry.bounds, {
          focusCamera: true,
          forcePopup: true,
        });
      });
      frag.appendChild(btn);
    }
    listEl.innerHTML = "";
    listEl.appendChild(frag);
  }

  function initAtlasCategoryButtons() {
    const row = $("atlas-cat-row");
    if (!row) return;
    row.innerHTML = "";
    for (const cat of ATLAS_CATEGORIES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `btn${cat.id === atlasCategory ? " is-active" : ""}`;
      btn.dataset.atlasCat = cat.id;
      btn.textContent = cat.label;
      btn.addEventListener("click", () => {
        atlasCategory = cat.id;
        row.querySelectorAll("[data-atlas-cat]").forEach((b) => {
          b.classList.toggle("is-active", b.dataset.atlasCat === atlasCategory);
        });
        renderAtlasList();
      });
      row.appendChild(btn);
    }
  }

  function refreshAtlasNetterIndex(drawList) {
    const nextIndex = buildAnatomyIndex(drawList, resolveAnatomyInspectorCard);
    const sig = `${nextIndex.length}|${nextIndex[0]?.pickId || ""}|${nextIndex[nextIndex.length - 1]?.pickId || ""}`;
    atlasIndex = nextIndex;
    if ($("lbl-atlas-count")) $("lbl-atlas-count").textContent = `${atlasIndex.length} piezas`;
    if (sig !== atlasIndexSig) {
      atlasIndexSig = sig;
      renderAtlasList();
    }
  }

  function renderAtlasQuizUi() {
    const box = $("atlas-quiz-box");
    if (!box) return;
    if (!atlasQuizSession) {
      box.hidden = true;
      $("btn-atlas-quiz")?.classList.remove("is-active");
      return;
    }
    box.hidden = false;
    $("btn-atlas-quiz")?.classList.add("is-active");
    const total = atlasQuizSession.questions.length;
    const q = getCurrentQuizQuestion(atlasQuizSession);
    if ($("atlas-quiz-score")) {
      $("atlas-quiz-score").textContent = `${atlasQuizSession.score}/${total} pts · Racha ${atlasQuizSession.streak}`;
    }
    const fbEl = $("atlas-quiz-feedback");
    const nextBtn = $("btn-quiz-next");

    if (!q || atlasQuizSession.finished) {
      if ($("atlas-quiz-progress")) $("atlas-quiz-progress").textContent = "Quiz completado";
      if ($("atlas-quiz-prompt")) $("atlas-quiz-prompt").textContent = `Resultado final: ${atlasQuizSession.score} de ${total} aciertos.`;
      if ($("atlas-quiz-clue")) $("atlas-quiz-clue").textContent = "Pulsa «🎯 Mini-Quiz» para empezar una ronda nueva.";
      if (fbEl) fbEl.hidden = true;
      if (nextBtn) nextBtn.hidden = true;
      return;
    }

    if ($("atlas-quiz-progress")) $("atlas-quiz-progress").textContent = `Pregunta ${atlasQuizSession.currentIndex + 1}/${total}`;
    if ($("atlas-quiz-prompt")) $("atlas-quiz-prompt").textContent = `Encuentra en el 3D: ${q.title}`;
    if ($("atlas-quiz-clue")) $("atlas-quiz-clue").textContent = `${q.categoryLabel} · ${q.netterPlate}`;

    if (atlasQuizSession.lastFeedback && fbEl) {
      fbEl.hidden = false;
      fbEl.className = `atlas-quiz-feedback ${atlasQuizSession.lastFeedback.correct ? "is-ok" : "is-err"}`;
      fbEl.textContent = atlasQuizSession.lastFeedback.message;
      if (nextBtn) nextBtn.hidden = !atlasQuizSession.lastFeedback.correct;
    } else {
      if (fbEl) fbEl.hidden = true;
      if (nextBtn) nextBtn.hidden = true;
    }
  }

  function handleCanvasPickForQuiz(pid, hit) {
    if (!atlasQuizSession?.active) return false;
    const card = resolveAnatomyInspectorCard(pid, hit.label);
    const res = evaluateNetterQuizPick(atlasQuizSession, pid, card.title);
    renderAtlasQuizUi();
    if (res.correct) {
      selectAnatomyPieceById(pid, hit.label, hit.mesh?.bounds || null, { forcePopup: false });
      setStatusHint(`✅ ${res.message}`);
    } else {
      setStatusHint(`❌ ${res.message}`);
    }
    return true;
  }

  function applyEcoWindowPreset(windowId) {
    const preset = ECO_WINDOW_PRESETS[windowId];
    if (!preset) return;
    labState.mode = "integrated";
    labState.surfaceId = preset.surfaceId;
    labState.handedness = preset.handedness;
    labState.handJoints.handedness = preset.handedness;
    labState.gripId = preset.gripId;
    labState.showForearmInIntegrated = true;
    if ($("chk-show-forearm-int")) $("chk-show-forearm-int").checked = true;
    labState.tx = createTransducerState({
      probeType: preset.probeType,
      rotateDeg: preset.rotateDeg,
      tiltDeg: preset.tiltDeg,
      rockDeg: preset.rockDeg,
      compressPct: preset.compressPct,
    });
    const { dA, dB } = surfaceDeltaToSlideSliders(
      preset.slideU,
      preset.slideV,
      preset.rotateDeg,
      labState.tx.slideFrame || "local"
    );
    labState.slideSliderA = dA;
    labState.slideSliderB = dB;
    resetProbeMotionState();

    document.querySelectorAll("[data-eco-window]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.ecoWindow === preset.id);
    });
    const tipEl = $("lbl-eco-window-tip");
    if (tipEl) {
      tipEl.textContent = preset.clinicalTip;
      tipEl.hidden = false;
    }

    syncPanels();
    syncTransducerSliders();
    syncTouchDockUi();
    renderFrame(0, { directInteract: true });
    setStatusHint(`Ventana ${preset.label} · Tórax Real (Mano Izquierda)`);
  }

  function updateActiveMusclesMonitor(handResult, procDyn) {
    const listEl = $("active-muscles-list");
    if (!listEl) return;
    const activeMuscles = evaluateActiveMusclesForManeuver(labState.tx, handResult, procDyn);
    const frag = document.createDocumentFragment();
    for (const m of activeMuscles) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "muscle-bar-btn";
      btn.title = `${m.label} (${m.pct}%) — Clic para enfocar en 3D`;
      btn.innerHTML = `
        <div class="muscle-bar-head">
          <span>${m.label}</span>
          <span class="mono">${m.pct}%</span>
        </div>
        <div class="muscle-bar-role">${m.role}</div>
        <div class="muscle-bar-track"><div class="muscle-bar-fill" style="width:${m.pct}%"></div></div>
      `;
      btn.addEventListener("click", () => {
        const entry = atlasIndex.find((e) => e.pickId === m.pickId);
        if (entry) {
          selectAnatomyPieceById(entry.pickId, entry.title, entry.bounds, {
            focusCamera: true,
            forcePopup: true,
          });
        } else {
          labState.handLayers.muscles = true;
          if (labState.mode === "integrated") labState.showForearmInIntegrated = true;
          syncPanels();
          renderFrame(0, { directInteract: true });
          const retry = atlasIndex.find((e) => e.pickId === m.pickId);
          if (retry) {
            selectAnatomyPieceById(retry.pickId, retry.title, retry.bounds, {
              focusCamera: true,
              forcePopup: true,
            });
          } else {
            setStatusHint(`Músculo activo: ${m.label} (${m.pct}%)`);
          }
        }
      });
      frag.appendChild(btn);
    }
    listEl.innerHTML = "";
    listEl.appendChild(frag);
  }

  // Bind DOM events
  $("inp-atlas-search")?.addEventListener("input", (e) => {
    atlasQuery = e.target.value || "";
    renderAtlasList();
  });

  $("btn-atlas-quiz")?.addEventListener("click", () => {
    if (atlasIndex.length === 0) {
      setStatusHint("Activa al menos una capa anatómica para iniciar el Mini-Quiz.");
      return;
    }
    clearSelectionVfx();
    atlasQuizSession = createNetterQuizSession(atlasIndex, {
      count: 5,
      categoryId: atlasCategory,
      seed: Date.now() % 100000,
    });
    renderAtlasQuizUi();
    const q = getCurrentQuizQuestion(atlasQuizSession);
    if (q) setStatusHint(`🎯 Mini-Quiz Netter: toca «${q.title}» en el visor 3D`);
  });

  $("btn-quiz-hint")?.addEventListener("click", () => {
    const q = getCurrentQuizQuestion(atlasQuizSession);
    if (!q) return;
    selectAnatomyPieceById(q.pickId, q.title, q.bounds, { focusCamera: true, forcePopup: false });
    setStatusHint(`Pista enfocada: ${q.title} (${q.netterPlate})`);
  });

  $("btn-quiz-next")?.addEventListener("click", () => {
    if (!atlasQuizSession) return;
    clearSelectionVfx();
    nextNetterQuizQuestion(atlasQuizSession);
    renderAtlasQuizUi();
  });

  $("btn-quiz-stop")?.addEventListener("click", () => {
    atlasQuizSession = null;
    renderAtlasQuizUi();
    clearSelectionVfx();
    setStatusHint("Mini-Quiz Netter finalizado");
  });

  document.querySelectorAll("[data-eco-window]").forEach((btn) => {
    btn.addEventListener("click", () => applyEcoWindowPreset(btn.dataset.ecoWindow));
  });

  initAtlasCategoryButtons();

  return {
    refreshAtlasNetterIndex,
    renderAtlasList,
    handleCanvasPickForQuiz,
    updateActiveMusclesMonitor,
    applyEcoWindowPreset,
  };
}

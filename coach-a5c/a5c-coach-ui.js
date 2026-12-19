/**
 * Coach Clínico ETT (3D Real) — Interactive Left-Docked Coach HUD over the REAL 3D Heart
 * and REAL ECO 2D · LIVE B-Mode Ultrasound Monitor (ZERO cartoon drawings).
 */

import {
  COACH_WINDOWS_META,
  A5C_COACH_STEPS,
  A5C_INFO_POPUPS,
  evaluateLiveWindowQuality,
} from "./a5c-coach-engine.mjs?v=20261220a";

export function initA5cCoach({ getSnapshot, actions }) {
  const panel = document.createElement("aside");
  panel.id = "a5c-coach-panel";
  panel.className = "a5c-coach-panel";
  panel.setAttribute("aria-label", "Coach Clínico ETT sobre Anatomía 3D Real");
  panel.hidden = true;

  panel.innerHTML = `
    <div class="a5c-coach-head">
      <div class="a5c-coach-title">
        <strong>🎯 Coach &amp; Mediciones (ECO 2D Real)</strong>
        <small>Arrastra el Gate [=] PW en vivo sobre ECO 2D (der.)</small>
      </div>
      <button id="a5c-coach-close" type="button" class="btn-sm" title="Cerrar Coach">✕</button>
    </div>

    <div class="a5c-coach-body">
      <!-- Real 3D Window Switcher (moves REAL 3D probe & slices REAL NIH heart) -->
      <div class="a5c-win-bar" id="a5c-win-bar" role="group" aria-label="Ventana Real 3D">
        <button type="button" class="btn-sm is-active" data-cwin="a5c">A5C</button>
        <button type="button" class="btn-sm" data-cwin="plax">PLAX</button>
        <button type="button" class="btn-sm" data-cwin="a4c">A4C</button>
        <button type="button" class="btn-sm" data-cwin="subx_ivc">Subx VCI</button>
      </div>

      <!-- Live Quality Verdict Meter -->
      <div id="a5c-verdict-box" class="a5c-verdict-box" data-level="ok">
        <div class="a5c-verdict-top">
          <span id="a5c-verdict-text">EXCELENTE IMAGEN A5C</span>
          <strong id="a5c-score-pill">100%</strong>
        </div>
        <div class="a5c-score-track"><div id="a5c-score-fill" class="a5c-score-fill" style="width:100%;"></div></div>
        <div id="a5c-next-fix" class="a5c-next-fix"></div>
        <div id="a5c-freeze-advice" class="a5c-freeze-advice" hidden></div>
      </div>

      <!-- Real Ultrasound Structure Identification Card + Exam Toggle -->
      <div class="a5c-struct-card">
        <div class="a5c-checklist-head">
          <strong id="a5c-struct-title">Qué identificar en ECO 2D · LIVE</strong>
          <button id="a5c-btn-exam-labels" type="button" class="btn-sm">👁 Ocultar Etiquetas</button>
        </div>
        <div id="a5c-probe-place" class="a5c-probe-place"></div>
        <ul id="a5c-struct-list" class="a5c-struct-list"></ul>
      </div>

      <!-- Info Popups Row -->
      <div class="a5c-popups-row" role="group" aria-label="Guías emergentes">
        <button type="button" class="btn-sm a5c-pop-btn" data-popup="perfect_image">? Imagen perfecta</button>
        <button type="button" class="btn-sm a5c-pop-btn" data-popup="freeze_cycle">? Freeze y ciclo</button>
        <button type="button" class="btn-sm a5c-pop-btn" data-popup="doppler_choice">? Qué Doppler</button>
        <button type="button" class="btn-sm a5c-pop-btn" data-popup="how_to_know">? Cómo saber</button>
      </div>

      <!-- 5-Step Guided Clinical Workflow -->
      <div class="a5c-steps-tabs" id="a5c-steps-tabs" role="tablist"></div>
      <div class="a5c-step-card">
        <div class="a5c-step-head">
          <strong id="a5c-step-title"></strong>
          <span id="a5c-step-freeze" class="a5c-step-pill"></span>
        </div>
        <p id="a5c-step-action" class="a5c-step-text"></p>
        <p id="a5c-step-why" class="a5c-step-why"></p>
        <div class="a5c-step-cta">
          <button id="a5c-step-btn" type="button" class="btn-sm is-active"></button>
          <button id="a5c-step-next" type="button" class="btn-sm">Siguiente paso →</button>
        </div>
      </div>

      <!-- 100% REAL-TIME 2D/3D PW & CW DOPPLER TELEMETRY & GATE CONTROLLER (COUPLED 1:1 TO ECO 2D · LIVE!) -->
      <div class="a5c-doppler-card">
        <div class="a5c-doppler-head">
          <div class="a5c-seg-mini">
            <button id="a5c-mode-pw" type="button" class="btn-sm is-active">PW TSVI</button>
            <button id="a5c-mode-cw" type="button" class="btn-sm">CW Aórtico</button>
            <button id="a5c-snap-gate" type="button" class="btn-sm" title="Centrar Gate real a -5 mm de la válvula aórtica">🎯 -5mm</button>
          </div>
          <span id="a5c-phase-badge" class="a5c-mono-pill">Mesosístole</span>
        </div>

        <label class="a5c-gate-slider">
          <div class="a5c-gate-head">
            <span>Caminar Gate [=] real en ECO 2D</span>
            <strong id="a5c-gate-val">-5.8 mm</strong>
          </div>
          <input id="a5c-sl-gate" type="range" min="-14" max="3" step="0.5" value="-5.5" />
          <small id="a5c-gate-status">Arrastra el Gate [=] amarillo/teal sobre ECO 2D · LIVE</small>
        </label>

        <div class="a5c-scen-row" id="a5c-scen-row" role="group" aria-label="Escenario Clínico Real">
          <button type="button" class="btn-sm is-active" data-cscen="normal">Normal</button>
          <button type="button" class="btn-sm" data-cscen="low_output">Bajo Gasto</button>
          <button type="button" class="btn-sm" data-cscen="aortic_stenosis">Estenosis Ao</button>
          <button type="button" class="btn-sm" data-cscen="afib">FA</button>
          <button type="button" class="btn-sm" data-cscen="aortic_regurg">IAo</button>
        </div>

        <div class="a5c-live-hemo">
          <span>Vmax: <strong id="a5c-h-vmax">1.12 m/s</strong></span>
          <span>VTI: <strong id="a5c-h-vti">20.0 cm</strong></span>
          <span>PG: <strong id="a5c-h-pg">5 mmHg</strong></span>
          <span>VS: <strong id="a5c-h-sv">65 mL</strong></span>
          <span>GC: <strong id="a5c-h-co">4.7 L/m</strong></span>
          <span>θ 3D: <strong id="a5c-h-ang">15°</strong></span>
        </div>
      </div>

      <!-- 6-Point Live ASE Checklist -->
      <div class="a5c-checklist-card">
        <div class="a5c-checklist-head">
          <strong>Requisitos en Vivo (Imagen Excelente)</strong>
          <small>Teclas Q/W/E/R</small>
        </div>
        <ul id="a5c-checklist" class="a5c-checklist"></ul>
      </div>
    </div>
  `;

  const modal = document.createElement("div");
  modal.id = "a5c-info-modal";
  modal.className = "a5c-info-backdrop";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.hidden = true;
  modal.innerHTML = `
    <div class="a5c-info-dialog">
      <div class="a5c-info-head">
        <div>
          <span id="a5c-pop-badge" class="a5c-step-pill"></span>
          <h3 id="a5c-pop-title"></h3>
        </div>
        <button id="a5c-pop-close" type="button" class="btn-sm">✕ Cerrar</button>
      </div>
      <div id="a5c-pop-content" class="a5c-info-content"></div>
    </div>
  `;

  document.body.appendChild(panel);
  document.body.appendChild(modal);

  const $p = (sel) => panel.querySelector(sel);

  let isOpen = false;
  let targetWindowId = "a5c";
  let stepId = 1;
  let sliderDragging = false;

  const tabsEl = $p("#a5c-steps-tabs");
  for (const st of A5C_COACH_STEPS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "a5c-step-tab";
    b.dataset.step = String(st.id);
    b.textContent = st.short;
    b.addEventListener("click", () => {
      stepId = st.id;
      renderStepCard();
    });
    tabsEl.appendChild(b);
  }

  function renderWindowMeta() {
    const meta = COACH_WINDOWS_META[targetWindowId] || COACH_WINDOWS_META.a5c;
    $p("#a5c-win-bar").querySelectorAll("[data-cwin]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.cwin === targetWindowId);
    });
    $p("#a5c-struct-title").textContent = `Qué ver en ${meta.short} (ECO 2D · LIVE)`;
    $p("#a5c-probe-place").innerHTML = `<strong>Dónde apoyar sonda:</strong> ${meta.probePlace}`;
    $p("#a5c-struct-list").innerHTML = meta.structures.map((s) => `<li>${s}</li>`).join("");
  }

  function renderStepCard() {
    const st = A5C_COACH_STEPS.find((s) => s.id === stepId) || A5C_COACH_STEPS[0];
    tabsEl.querySelectorAll(".a5c-step-tab").forEach((b) => {
      b.classList.toggle("is-active", Number(b.dataset.step) === stepId);
    });
    $p("#a5c-step-title").textContent = st.title;
    $p("#a5c-step-freeze").textContent = st.freezeRule;
    $p("#a5c-step-action").textContent = st.actionText;
    $p("#a5c-step-why").innerHTML = `<strong>Por qué:</strong> ${st.why}`;
    $p("#a5c-step-btn").textContent = st.actionBtnLabel;
    $p("#a5c-step-next").textContent = stepId < 5 ? "Siguiente paso →" : "Volver al Paso 1";
  }

  function openPopup(key) {
    const data = A5C_INFO_POPUPS[key];
    if (!data) return;
    modal.querySelector("#a5c-pop-badge").textContent = data.badge;
    modal.querySelector("#a5c-pop-title").textContent = data.title;
    modal.querySelector("#a5c-pop-content").innerHTML = data.sections
      .map(
        (sec) =>
          `<div class="a5c-pop-sec"><h4>${sec.heading}</h4><ul>${sec.items
            .map((it) => `<li>${it}</li>`)
            .join("")}</ul></div>`
      )
      .join("");
    modal.hidden = false;
  }

  function closePopup() {
    modal.hidden = true;
  }

  // Real 3D window switcher buttons
  $p("#a5c-win-bar").querySelectorAll("[data-cwin]").forEach((btn) => {
    btn.addEventListener("click", () => {
      targetWindowId = btn.dataset.cwin;
      renderWindowMeta();
      actions.snapToWindow?.(targetWindowId);
      frameCounter = 4;
      updateLive();
    });
  });

  // Exam mode: hide/show labels on the REAL ECO 2D · LIVE monitor
  $p("#a5c-btn-exam-labels").addEventListener("click", () => {
    actions.toggleLabels2D?.();
  });

  $p("#a5c-coach-close").addEventListener("click", () => setOpen(false));
  modal.querySelector("#a5c-pop-close").addEventListener("click", closePopup);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closePopup();
  });

  panel.querySelectorAll(".a5c-pop-btn").forEach((btn) => {
    btn.addEventListener("click", () => openPopup(btn.dataset.popup));
  });

  $p("#a5c-step-btn").addEventListener("click", () => {
    const st = A5C_COACH_STEPS.find((s) => s.id === stepId);
    if (!st) return;
    if (st.actionKey === "snap_window") {
      actions.snapToWindow?.(targetWindowId);
    } else if (st.actionKey === "enable_color") {
      const snapNow = getSnapshot();
      actions.setColorDoppler?.(!snapNow?.colorDoppler);
      actions.setFrozen?.(false);
    } else if (st.actionKey === "optimal_gate") {
      actions.snapOptimalLvotGate?.();
    } else if (st.actionKey === "toggle_freeze") {
      actions.toggleFreeze?.();
    } else if (st.actionKey === "misalign_practice") {
      actions.misalignForPractice?.(targetWindowId);
    }
    frameCounter = 4;
    updateLive();
  });

  $p("#a5c-step-next").addEventListener("click", () => {
    stepId = stepId < 5 ? stepId + 1 : 1;
    renderStepCard();
  });

  $p("#a5c-mode-pw").addEventListener("click", () => {
    actions.setPwMode?.("PW");
    frameCounter = 4;
    updateLive();
  });

  $p("#a5c-mode-cw").addEventListener("click", () => {
    actions.setPwMode?.("CW");
    frameCounter = 4;
    updateLive();
  });

  $p("#a5c-snap-gate").addEventListener("click", () => {
    actions.snapOptimalLvotGate?.();
    frameCounter = 4;
    updateLive();
  });

  const gateSlider = $p("#a5c-sl-gate");
  gateSlider.addEventListener("pointerdown", () => { sliderDragging = true; });
  gateSlider.addEventListener("pointerup", () => { sliderDragging = false; });
  gateSlider.addEventListener("input", (e) => {
    const mm = Number(e.target.value);
    $p("#a5c-gate-val").textContent = `${mm.toFixed(1)} mm`;
    actions.setGateOffsetFromAoMm?.(mm);
  });

  $p("#a5c-scen-row").querySelectorAll("[data-cscen]").forEach((btn) => {
    btn.addEventListener("click", () => {
      actions.setPwScenario?.(btn.dataset.cscen);
      frameCounter = 4;
      updateLive();
    });
  });

  let frameCounter = 0;
  let lastUiMs = 0;
  let lastCheckSig = "";
  function updateLive(force = false) {
    if (!isOpen) return;
    const snap = getSnapshot();
    if (!snap || (snap.activeLab !== "thorax" && snap.activeLab !== "tte")) {
      setOpen(false);
      return;
    }

    const now = performance.now();
    if (!force && now - lastUiMs < 180) return;
    lastUiMs = now;
    frameCounter++;

    const res = evaluateLiveWindowQuality({
      ...snap,
      targetWindowId,
      stepId,
    });

    const vBox = $p("#a5c-verdict-box");
    vBox.dataset.level = res.verdictLevel;
    $p("#a5c-verdict-text").textContent = res.verdict;
    $p("#a5c-score-pill").textContent = `${res.score}%`;
    $p("#a5c-score-fill").style.width = `${res.score}%`;
    $p("#a5c-next-fix").textContent = res.nextFix;

    const lblBtn = $p("#a5c-btn-exam-labels");
    lblBtn.textContent = snap.showLabels2D ? "👁 Ocultar Etiquetas" : "👁 Revelar Etiquetas";
    lblBtn.classList.toggle("is-amber", !snap.showLabels2D);

    if (stepId === 2) {
      $p("#a5c-step-btn").textContent = snap.colorDoppler
        ? "Doppler Color: ACTIVO (apagar)"
        : "Activar Doppler Color real";
    }

    const fAdv = $p("#a5c-freeze-advice");
    if (res.freezeAdvice) {
      fAdv.hidden = false;
      fAdv.textContent = res.freezeAdvice;
    } else {
      fAdv.hidden = true;
    }

    // Sync real PW/CW mode & scenario buttons with monitorConsole
    $p("#a5c-mode-pw").classList.toggle("is-active", snap.pwActive && snap.pwMode !== "CW");
    $p("#a5c-mode-cw").classList.toggle("is-active", snap.pwActive && snap.pwMode === "CW");
    $p("#a5c-scen-row").querySelectorAll("[data-cscen]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.cscen === (snap.pwScenario || "normal"));
    });

    if (!sliderDragging && snap.pwActive && snap.spectralMetrics) {
      const clampedMm = Math.max(-14, Math.min(3, res.gateMm));
      gateSlider.value = String(clampedMm.toFixed(1));
      $p("#a5c-gate-val").textContent = `${res.gateMm.toFixed(1)} mm`;
    }

    $p("#a5c-phase-badge").textContent = res.phaseInfo.label;
    $p("#a5c-gate-status").textContent = res.gateStatus;
    $p("#a5c-h-vmax").textContent = `${res.vMaxLive.toFixed(2)} m/s`;
    $p("#a5c-h-vti").textContent = `${res.vtiLive.toFixed(1)} cm`;
    $p("#a5c-h-pg").textContent = `${Math.round(res.pgMaxLive)} mmHg`;
    $p("#a5c-h-sv").textContent = `${Math.round(res.svLive)} mL`;
    $p("#a5c-h-co").textContent = `${res.coLive.toFixed(1)} L/m`;
    $p("#a5c-h-ang").textContent = `${res.effAngleDeg}°`;

    const checkSig = res.checks.map((c) => `${c.id}:${c.ok ? 1 : 0}:${c.label}`).join("|");
    if (checkSig !== lastCheckSig) {
      lastCheckSig = checkSig;
      $p("#a5c-checklist").innerHTML = res.checks
        .map(
          (c) =>
            `<li class="${c.ok ? "is-ok" : "is-fail"}"><span>${c.ok ? "✓" : "✗"}</span><div><strong>${c.label}</strong>${
              c.ok ? "" : `<small>${c.fix}</small>`
            }</div></li>`
        )
        .join("");
    }
  }

  function setOpen(open, initialWindow = null) {
    isOpen = Boolean(open);
    panel.hidden = !isOpen;
    if (!isOpen) closePopup();
    if (isOpen) {
      if (initialWindow && COACH_WINDOWS_META[initialWindow]) {
        targetWindowId = initialWindow;
      }
      renderWindowMeta();
      renderStepCard();
      updateLive(true);
    }
    actions.onCoachToggle?.(isOpen);
  }

  renderWindowMeta();
  renderStepCard();

  return {
    setOpen,
    isOpen: () => isOpen,
    openPopup,
    updateLive,
  };
}

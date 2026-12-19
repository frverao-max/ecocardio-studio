/**
 * Coach Clínico ETT (3D Real) — Interactive Left-Docked Coach HUD over the REAL 3D Heart
 * and REAL ECO 2D · LIVE B-Mode Ultrasound Monitor (ZERO cartoon drawings).
 */

import {
  COACH_WINDOWS_META,
  A5C_COACH_STEPS,
  A5C_INFO_POPUPS,
  evaluateLiveWindowQuality,
} from "./a5c-coach-engine.mjs?v=20261219z";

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
        <small>Identifica estructuras reales en ECO 2D · LIVE (der.)</small>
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

      <!-- Live Coupled PW/CW Mini-Monitor synchronized with 3D Heart & Real Probe Angle -->
      <div class="a5c-doppler-card">
        <div class="a5c-doppler-head">
          <div class="a5c-seg-mini">
            <button id="a5c-mode-pw" type="button" class="btn-sm is-active">PW TSVI</button>
            <button id="a5c-mode-cw" type="button" class="btn-sm">CW Aórtico</button>
          </div>
          <span id="a5c-phase-badge" class="a5c-mono-pill">Mesosístole</span>
        </div>
        <label class="a5c-gate-slider">
          <div class="a5c-gate-head">
            <span>Posición Señal/Gate en TSVI</span>
            <strong id="a5c-gate-val">-5.0 mm</strong>
          </div>
          <input id="a5c-sl-gate" type="range" min="-14" max="3" step="0.5" value="-5" />
          <small id="a5c-gate-status"></small>
        </label>
        <canvas id="a5c-pw-canvas" width="310" height="96"></canvas>
        <div class="a5c-live-hemo">
          <span>VTI: <strong id="a5c-h-vti">20.0 cm</strong></span>
          <span>VS: <strong id="a5c-h-sv">65 mL</strong></span>
          <span>GC: <strong id="a5c-h-co">4.7 L/m</strong></span>
          <span>Áng: <strong id="a5c-h-ang">5°</strong></span>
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
  const pwCanvas = $p("#a5c-pw-canvas");
  const pwCtx = pwCanvas.getContext("2d");

  let isOpen = false;
  let targetWindowId = "a5c";
  let stepId = 1;
  let dopplerMode = "PW";
  let gateMm = -5.0;

  const BUF_N = 180;
  const specBuf = new Float32Array(BUF_N);
  const ecgBuf = new Float32Array(BUF_N);
  const clickBuf = new Uint8Array(BUF_N);
  let bufHead = 0;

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
      frameCounter = 4; // instant repaint, zero lag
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
      frameCounter = 4;
      updateLive();
    } else if (st.actionKey === "optimal_gate") {
      dopplerMode = "PW";
      gateMm = -5.0;
      $p("#a5c-sl-gate").value = "-5";
      $p("#a5c-gate-val").textContent = "-5.0 mm";
      $p("#a5c-mode-pw").classList.add("is-active");
      $p("#a5c-mode-cw").classList.remove("is-active");
      actions.setFrozen?.(false);
    } else if (st.actionKey === "toggle_freeze") {
      actions.toggleFreeze?.();
    } else if (st.actionKey === "misalign_practice") {
      actions.misalignForPractice?.(targetWindowId);
    }
  });

  $p("#a5c-step-next").addEventListener("click", () => {
    stepId = stepId < 5 ? stepId + 1 : 1;
    renderStepCard();
  });

  $p("#a5c-mode-pw").addEventListener("click", () => {
    dopplerMode = "PW";
    $p("#a5c-mode-pw").classList.add("is-active");
    $p("#a5c-mode-cw").classList.remove("is-active");
  });

  $p("#a5c-mode-cw").addEventListener("click", () => {
    dopplerMode = "CW";
    $p("#a5c-mode-cw").classList.add("is-active");
    $p("#a5c-mode-pw").classList.remove("is-active");
  });

  $p("#a5c-sl-gate").addEventListener("input", (e) => {
    gateMm = Number(e.target.value);
    $p("#a5c-gate-val").textContent = `${gateMm.toFixed(1)} mm`;
  });

  function evalEcg(phi) {
    return (
      0.14 * Math.exp(-Math.pow((phi - 0.88) / 0.035, 2)) +
      1.0 * Math.exp(-Math.pow((phi - 0.015) / 0.013, 2)) -
      0.24 * Math.exp(-Math.pow((phi - 0.042) / 0.012, 2)) +
      0.28 * Math.exp(-Math.pow((phi - 0.27) / 0.055, 2))
    );
  }

  function drawMiniDoppler(res, phi) {
    const w = pwCanvas.width;
    const h = pwCanvas.height;

    if (!res.isFrozen) {
      let v = 0;
      let clk = 0;
      if (phi >= 0.06 && phi <= 0.34) {
        const s = (phi - 0.06) / 0.28;
        const env = Math.sin(Math.PI * Math.pow(s, 0.82));
        const peak = dopplerMode === "PW" ? 1.05 * (res.vtiLive / 20.2) : 1.38 * res.cosA;
        v = -peak * env;
        if (dopplerMode === "PW") {
          if (gateMm >= -8.0 && s > 0.93) clk |= 1;
          if (gateMm > -2.5 && s < 0.07) clk |= 2;
          if (gateMm >= 0.0 && Math.abs(v) > 1.0) clk |= 4;
        }
      }
      specBuf[bufHead] = v;
      ecgBuf[bufHead] = evalEcg(phi);
      clickBuf[bufHead] = clk;
      bufHead = (bufHead + 1) % BUF_N;
    }

    pwCtx.fillStyle = "#070b10";
    pwCtx.fillRect(0, 0, w, h);

    const baseY = 22;
    pwCtx.strokeStyle = "rgba(226,232,240,0.45)";
    pwCtx.lineWidth = 1;
    pwCtx.beginPath();
    pwCtx.moveTo(0, baseY);
    pwCtx.lineTo(w, baseY);
    pwCtx.stroke();

    const hollow = dopplerMode === "PW" && gateMm <= -2.5;
    for (let i = 0; i < BUF_N; i++) {
      const idx = (bufHead + i) % BUF_N;
      const x = (i / (BUF_N - 1)) * w;
      const v = specBuf[idx];
      const clk = clickBuf[idx];
      if (Math.abs(v) > 0.03) {
        const y = baseY - v * 38;
        if (hollow) {
          pwCtx.strokeStyle = "rgba(241,245,249,0.9)";
          pwCtx.lineWidth = 1.8;
          pwCtx.beginPath();
          pwCtx.moveTo(x, y);
          pwCtx.lineTo(x, Math.max(baseY, y - 8));
          pwCtx.stroke();
        } else {
          pwCtx.strokeStyle = "rgba(226,232,240,0.52)";
          pwCtx.lineWidth = 1.5;
          pwCtx.beginPath();
          pwCtx.moveTo(x, baseY);
          pwCtx.lineTo(x, y);
          pwCtx.stroke();
        }
        if (clk & 4) {
          pwCtx.fillStyle = "#fb7185";
          pwCtx.fillRect(x, 3, 2, 13);
        }
      }
      if (clk & 1) {
        pwCtx.strokeStyle = "#49d8be";
        pwCtx.beginPath();
        pwCtx.moveTo(x, baseY - 9);
        pwCtx.lineTo(x, baseY + 16);
        pwCtx.stroke();
      }
      if (clk & 2) {
        pwCtx.strokeStyle = "#fb7185";
        pwCtx.beginPath();
        pwCtx.moveTo(x, baseY - 9);
        pwCtx.lineTo(x, baseY + 16);
        pwCtx.stroke();
      }
    }

    pwCtx.strokeStyle = "#22c55e";
    pwCtx.lineWidth = 1.3;
    pwCtx.beginPath();
    for (let i = 0; i < BUF_N; i++) {
      const idx = (bufHead + i) % BUF_N;
      const x = (i / (BUF_N - 1)) * w;
      const y = h - 12 - ecgBuf[idx] * 10;
      if (i === 0) pwCtx.moveTo(x, y);
      else pwCtx.lineTo(x, y);
    }
    pwCtx.stroke();

    if (res.isFrozen) {
      pwCtx.fillStyle = "rgba(226,181,77,0.92)";
      pwCtx.font = "700 10px JetBrains Mono, monospace";
      pwCtx.fillText("FROZEN · LISTO PARA MEDIR", 8, 13);
    }
  }

  let frameCounter = 0;
  function updateLive() {
    if (!isOpen) return;
    const snap = getSnapshot();
    if (!snap || (snap.activeLab !== "thorax" && snap.activeLab !== "tte")) {
      setOpen(false);
      return;
    }

    const res = evaluateLiveWindowQuality({
      ...snap,
      targetWindowId,
      gateMm,
      dopplerMode,
      stepId,
    });
    drawMiniDoppler(res, snap.cyclePhase || 0);

    if (++frameCounter % 5 !== 0) return;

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

    $p("#a5c-phase-badge").textContent = res.phaseInfo.label;
    $p("#a5c-gate-status").textContent = res.gateStatus;
    $p("#a5c-h-vti").textContent = `${res.vtiLive.toFixed(1)} cm`;
    $p("#a5c-h-sv").textContent = `${Math.round(res.svLive)} mL`;
    $p("#a5c-h-co").textContent = `${res.coLive.toFixed(1)} L/m`;
    $p("#a5c-h-ang").textContent = `${res.effAngleDeg}°`;

    $p("#a5c-checklist").innerHTML = res.checks
      .map(
        (c) =>
          `<li class="${c.ok ? "is-ok" : "is-fail"}"><span>${c.ok ? "✓" : "✗"}</span><div><strong>${c.label}</strong>${
            c.ok ? "" : `<small>${c.fix}</small>`
          }</div></li>`
      )
      .join("");
  }

  function setOpen(open, initialWindow = null) {
    isOpen = Boolean(open);
    panel.hidden = !isOpen;
    if (!isOpen) closePopup();
    if (isOpen) {
      if (initialWindow && COACH_WINDOWS_META[initialWindow]) {
        targetWindowId = initialWindow;
      }
      frameCounter = 4;
      renderWindowMeta();
      renderStepCard();
      updateLive();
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

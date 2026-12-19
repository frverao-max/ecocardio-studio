/**
 * Mediciones ETT — Interactive Lab 6 View for Eco Corazón (ES Module).
 * Mounts into #tte-lab-workspace and runs at 60 FPS only when active.
 */

import {
  TTE_PROFILES,
  TTE_WINDOWS,
  TteMeasurementEngine,
} from "./tte-measurement-engine.mjs?v=20261219x";

export function initTteLabView(containerEl) {
  if (!containerEl) return null;

  const engine = new TteMeasurementEngine();
  let active = false;
  let rafId = 0;
  let lastTs = performance.now();
  let uiTick = 0;

  // Spectral / M-mode trace history ring buffer for right-hand canvas
  const TRACE_N = 320;
  const traceVal1 = new Float32Array(TRACE_N);
  const traceVal2 = new Float32Array(TRACE_N);
  const traceEcg = new Float32Array(TRACE_N);
  const traceFlag = new Uint8Array(TRACE_N); // bit0=closeClick, bit1=openClick, bit2=alias
  let traceHead = 0;

  containerEl.innerHTML = `
    <aside class="tte-sidebar" aria-label="Controles de Mediciones ETT">
      <div class="tte-card">
        <div class="tte-card-head">
          <h2>6. Mediciones ETT por Ventana</h2>
          <span class="tte-badge">ASE / EACVI</span>
        </div>
        <p class="tte-sub">Mueve el Gate Doppler y los calipers en vivo para probar cómo la física real cambia VTI, Gasto Cardíaco, AVA, E/e', TAPSE y VCI.</p>
        <div class="tte-prof-grid" id="tte-prof-grid" role="group" aria-label="Escenarios Hemodinámicos"></div>
        <div id="tte-prof-summary" class="tte-prof-summary"></div>
      </div>

      <div class="tte-card">
        <div class="tte-card-head">
          <h3>Ventana Ecocardiográfica</h3>
          <span id="tte-win-badge" class="tte-badge-amber">A5C</span>
        </div>
        <div class="tte-win-grid" id="tte-win-grid" role="group" aria-label="Ventanas ETT"></div>
      </div>

      <div class="tte-card" id="tte-win-controls-card">
        <div class="tte-card-head">
          <h3 id="tte-ctrl-title">Controles A5C (PW / CW)</h3>
          <button id="tte-btn-reset-win" type="button" class="btn-sm">Óptimo ASE</button>
        </div>

        <!-- A5C CONTROLS -->
        <div id="tte-ctrl-a5c" class="tte-ctrl-group">
          <div class="tte-seg-2">
            <button id="tte-a5c-pw" type="button" class="is-active">PW TSVI (VTI/GC)</button>
            <button id="tte-a5c-cw" type="button">CW Aórtico (EAo)</button>
          </div>
          <label class="tte-slider-item">
            <div class="tte-slider-head"><span>Posición Gate TSVI (walking)</span><strong id="tte-val-gate">-5.0 mm</strong></div>
            <input id="tte-sl-gate" type="range" min="-15" max="4" step="0.5" value="-5" />
          </label>
          <label class="tte-slider-item">
            <div class="tte-slider-head"><span>Ángulo del Haz (cos θ)</span><strong id="tte-val-angle">8°</strong></div>
            <input id="tte-sl-angle" type="range" min="0" max="40" step="1" value="8" />
          </label>
          <label class="tte-slider-item">
            <div class="tte-slider-head"><span>Ganancia Espectral</span><strong id="tte-val-gain">82%</strong></div>
            <input id="tte-sl-gain" type="range" min="45" max="148" step="2" value="82" />
          </label>
          <div class="tte-seg-2">
            <button id="tte-sweep-100" type="button" class="is-active">Barrido 100 mm/s</button>
            <button id="tte-sweep-25" type="button">Barrido 25 mm/s</button>
          </div>
          <button id="tte-btn-plr" type="button" class="tte-plr-btn">⚡ Prueba PLR (Elevación Pasiva de Piernas)</button>
        </div>

        <!-- PLAX CONTROLS -->
        <div id="tte-ctrl-plax" class="tte-ctrl-group" hidden>
          <div class="tte-seg-2">
            <button id="tte-plax-zoom" type="button" class="is-active">HD Zoom: ON</button>
            <button id="tte-plax-freeze" type="button">Congelar Cine</button>
          </div>
          <label class="tte-slider-item">
            <div class="tte-slider-head"><span>Cuadro ECG (Mesosístole 12–26%)</span><strong id="tte-val-frame">18% R-R</strong></div>
            <input id="tte-sl-frame" type="range" min="0" max="99" step="1" value="18" />
          </label>
          <p class="tte-hint">Arrastra los <strong>2 cursores amarillos (+)</strong> sobre el TSVI en el monitor 2D para medir borde interno a borde interno y ver el error cuadrático en GC.</p>
        </div>

        <!-- A4C CONTROLS -->
        <div id="tte-ctrl-a4c" class="tte-ctrl-group" hidden>
          <div class="tte-seg-3">
            <button id="tte-a4c-mitral" type="button" class="is-active">PW Mitral</button>
            <button id="tte-a4c-tdi" type="button">PW-TDI (e')</button>
            <button id="tte-a4c-tapse" type="button">TAPSE + IT</button>
          </div>
          <label class="tte-slider-item">
            <div class="tte-slider-head"><span>Ángulo de Alineación A4C</span><strong id="tte-val-angle-a4c">8°</strong></div>
            <input id="tte-sl-angle-a4c" type="range" min="0" max="40" step="1" value="8" />
          </label>
          <div class="tte-checks">
            <label class="check-pill">
              <input id="tte-chk-annulus" type="checkbox" />
              <span>Trampa: Gate Mitral en Anillo</span>
            </label>
            <label class="check-pill">
              <input id="tte-chk-foreshort" type="checkbox" />
              <span>Trampa: Escorzamiento Apical</span>
            </label>
          </div>
        </div>

        <!-- SUBCOSTAL VCI CONTROLS -->
        <div id="tte-ctrl-subcostal" class="tte-ctrl-group" hidden>
          <div class="tte-seg-2">
            <button id="tte-ivc-spont" type="button" class="is-active">Espontánea (Sniff)</button>
            <button id="tte-ivc-vm" type="button">Vent. Mecánica (P+)</button>
          </div>
          <div class="tte-checks">
            <label class="check-pill">
              <input id="tte-chk-tangent" type="checkbox" />
              <span>Trampa: Cylinder Tangent Effect</span>
            </label>
          </div>
          <p class="tte-hint">Observa el <strong>Eje Corto Transversal</strong> al lado de la VCI: revela si el colapso longitudinal es real o solo traslación lateral del vaso.</p>
        </div>
      </div>

      <div class="tte-card">
        <div class="tte-card-head">
          <h3>Auditoría de Calidad ASE en Vivo</h3>
          <span class="tte-badge">20 Reglas</span>
        </div>
        <div id="tte-alerts-list" class="tte-alerts-list"></div>
      </div>
    </aside>

    <section class="tte-stage" aria-label="Monitor Interactivo de Mediciones ETT">
      <div class="tte-metrics-strip">
        <div class="tte-metric"><small>D_TSVI (PLAX) / Área</small><strong id="tte-k-lvot">2.05 cm · 3.30 cm2</strong></div>
        <div class="tte-metric"><small>VTI TSVI (A5C)</small><strong id="tte-k-vti">20.0 cm</strong></div>
        <div class="tte-metric"><small>VS · Gasto Cardíaco · IC</small><strong id="tte-k-co">66 mL · 4.8 L/m · 2.6</strong></div>
        <div class="tte-metric"><small>AVA (Cont.) · DVI</small><strong id="tte-k-ava">2.59 cm2 · 0.78</strong></div>
        <div class="tte-metric"><small>Diástole (E/e' · PCP)</small><strong id="tte-k-ee">6.9 · Normal</strong></div>
        <div class="tte-metric"><small>VD (TAPSE · PSAP / PAD)</small><strong id="tte-k-rv">22 mm · 23 (PAD 3)</strong></div>
      </div>

      <div class="tte-monitors-grid">
        <div class="tte-screen-card">
          <div class="tte-screen-head">
            <span id="tte-2d-title"><strong>Vista 2D · Apical 5 Cámaras (A5C)</strong></span>
            <span id="tte-2d-hint" class="tte-mono">Arrastra el Gate verde en TSVI</span>
          </div>
          <div class="tte-canvas-wrap">
            <canvas id="tte-2d-canvas" width="460" height="360"></canvas>
          </div>
        </div>

        <div class="tte-screen-card">
          <div class="tte-screen-head">
            <span id="tte-spec-title"><strong>Doppler Espectral PW TSVI + ECG II</strong></span>
            <span id="tte-spec-meta" class="tte-mono">100 mm/s · Gate 4 mm · Ángulo 8°</span>
          </div>
          <div class="tte-canvas-wrap">
            <canvas id="tte-spec-canvas" width="480" height="360"></canvas>
          </div>
        </div>
      </div>

      <div class="tte-formula-bar" id="tte-formula-bar"></div>
    </section>
  `;

  const $q = (sel) => containerEl.querySelector(sel);
  const c2d = $q("#tte-2d-canvas");
  const ctx2d = c2d.getContext("2d");
  const cSpec = $q("#tte-spec-canvas");
  const ctxS = cSpec.getContext("2d");

  // Build Profile Buttons
  const profGrid = $q("#tte-prof-grid");
  for (const prof of Object.values(TTE_PROFILES)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tte-prof-btn";
    btn.dataset.prof = prof.id;
    btn.textContent = prof.short;
    btn.title = prof.label;
    btn.addEventListener("click", () => {
      engine.setProfile(prof.id);
      clearTraces();
      syncControlsUi();
    });
    profGrid.appendChild(btn);
  }

  // Build Window Buttons
  const winGrid = $q("#tte-win-grid");
  for (const win of Object.values(TTE_WINDOWS)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tte-win-btn";
    btn.dataset.win = win.id;
    btn.textContent = win.short;
    btn.addEventListener("click", () => {
      engine.windowId = win.id;
      clearTraces();
      syncControlsUi();
    });
    winGrid.appendChild(btn);
  }

  function clearTraces() {
    traceVal1.fill(0);
    traceVal2.fill(0);
    traceEcg.fill(0);
    traceFlag.fill(0);
    traceHead = 0;
  }

  function syncControlsUi() {
    const prof = engine.getProfile();
    profGrid.querySelectorAll(".tte-prof-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.prof === engine.profileId);
    });
    $q("#tte-prof-summary").textContent = prof.summary;

    winGrid.querySelectorAll(".tte-win-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.win === engine.windowId);
    });
    $q("#tte-win-badge").textContent = engine.windowId.toUpperCase();

    $q("#tte-ctrl-a5c").hidden = engine.windowId !== "a5c";
    $q("#tte-ctrl-plax").hidden = engine.windowId !== "plax";
    $q("#tte-ctrl-a4c").hidden = engine.windowId !== "a4c";
    $q("#tte-ctrl-subcostal").hidden = engine.windowId !== "subcostal";

    const titles = {
      a5c: "Controles A5C (PW / CW / PLR)",
      plax: "Controles PLAX (HD Zoom + Calipers)",
      a4c: "Controles A4C (Diástole + VD)",
      subcostal: "Controles Subcostal (VCI + PAD)",
    };
    $q("#tte-ctrl-title").textContent = titles[engine.windowId];

    // A5C states
    $q("#tte-a5c-pw").classList.toggle("is-active", engine.a5cDopplerMode === "PW");
    $q("#tte-a5c-cw").classList.toggle("is-active", engine.a5cDopplerMode === "CW");
    $q("#tte-sl-gate").value = String(engine.a5cGateMm);
    $q("#tte-val-gate").textContent = `${engine.a5cGateMm.toFixed(1)} mm`;
    $q("#tte-sl-angle").value = String(engine.beamAngleDeg);
    $q("#tte-val-angle").textContent = `${engine.beamAngleDeg}°`;
    $q("#tte-sl-gain").value = String(engine.spectralGain);
    $q("#tte-val-gain").textContent = `${engine.spectralGain}%`;
    $q("#tte-sweep-100").classList.toggle("is-active", engine.sweepSpeed === 100);
    $q("#tte-sweep-25").classList.toggle("is-active", engine.sweepSpeed === 25);
    $q("#tte-btn-plr").classList.toggle("is-amber", engine.plrActive);
    $q("#tte-btn-plr").textContent = engine.plrActive
      ? "⚡ PLR ACTIVO (Piernas a 45°) — Clic para bajar"
      : "⚡ Prueba PLR (Elevación Pasiva de Piernas)";

    // PLAX states
    $q("#tte-plax-zoom").classList.toggle("is-active", engine.plaxZoom);
    $q("#tte-plax-zoom").textContent = engine.plaxZoom ? "HD Zoom: ON" : "HD Zoom: OFF";
    $q("#tte-plax-freeze").classList.toggle("is-amber", engine.plaxFrozen);
    $q("#tte-plax-freeze").textContent = engine.plaxFrozen ? "Reanudar Cine" : "Congelar Cine";
    const fPct = Math.round((engine.plaxFrozen ? engine.plaxFramePhase : engine.cardiacPhase) * 100);
    $q("#tte-sl-frame").value = String(fPct);
    $q("#tte-val-frame").textContent = `${fPct}% R-R`;

    // A4C states
    $q("#tte-a4c-mitral").classList.toggle("is-active", engine.a4cSubMode === "mitral_pw");
    $q("#tte-a4c-tdi").classList.toggle("is-active", engine.a4cSubMode === "tdi");
    $q("#tte-a4c-tapse").classList.toggle("is-active", engine.a4cSubMode === "tapse_tr");
    $q("#tte-sl-angle-a4c").value = String(engine.beamAngleDeg);
    $q("#tte-val-angle-a4c").textContent = `${engine.beamAngleDeg}°`;
    $q("#tte-chk-annulus").checked = engine.mitralGateAtAnnulus;
    $q("#tte-chk-foreshort").checked = engine.a4cForeshortened;

    // Subcostal states
    $q("#tte-ivc-spont").classList.toggle("is-active", engine.ivcVentMode === "SPONTANEOUS");
    $q("#tte-ivc-vm").classList.toggle("is-active", engine.ivcVentMode === "MECHANICAL_VENT");
    $q("#tte-chk-tangent").checked = engine.ivcTangentTrap;

    // Headers
    if (engine.windowId === "a5c") {
      $q("#tte-2d-title").innerHTML = "<strong>Vista 2D · Apical 5 Cámaras (A5C)</strong>";
      $q("#tte-2d-hint").textContent = "Arrastra el Gate verde en TSVI";
      $q("#tte-spec-title").innerHTML =
        engine.a5cDopplerMode === "PW"
          ? "<strong>Doppler Pulsado (PW) en TSVI + ECG II</strong>"
          : "<strong>Doppler Continuo (CW) Transaórtico + ECG II</strong>";
      $q("#tte-spec-meta").textContent = `${engine.sweepSpeed} mm/s · Ángulo ${engine.beamAngleDeg}° · Gain ${engine.spectralGain}%`;
    } else if (engine.windowId === "plax") {
      $q("#tte-2d-title").innerHTML = `<strong>Vista 2D · PLAX (${engine.plaxZoom ? "HD Zoom TSVI" : "Campo Completo"})</strong>`;
      $q("#tte-2d-hint").textContent = "Arrastra los 2 calipers amarillos (+)";
      $q("#tte-spec-title").innerHTML = "<strong>Cuadro ECG + Error Cuadrático en Gasto Cardíaco</strong>";
      $q("#tte-spec-meta").textContent = "Inner-edge to inner-edge · Mesosístole";
    } else if (engine.windowId === "a4c") {
      $q("#tte-2d-title").innerHTML = "<strong>Vista 2D · Apical 4 Cámaras / VD Enfocado</strong>";
      $q("#tte-2d-hint").textContent = engine.a4cForeshortened ? "ESCORZAMIENTO ACTIVO" : "Ápex verdadero sin escorzamiento";
      const st = {
        mitral_pw: "Doppler Pulsado (PW) Llenado Mitral",
        tdi: "Doppler Tisular Pulsado (PW-TDI Anillo Mitral)",
        tapse_tr: "Modo M TAPSE + CW Insuficiencia Tricuspídea",
      };
      $q("#tte-spec-title").innerHTML = `<strong>${st[engine.a4cSubMode]}</strong>`;
      $q("#tte-spec-meta").textContent = `100 mm/s · Ángulo ${engine.beamAngleDeg}°`;
    } else {
      $q("#tte-2d-title").innerHTML = "<strong>Subcostal Longitudinal VCI + Eje Corto Real</strong>";
      $q("#tte-2d-hint").textContent = "Medición 1.5–2.0 cm caudal a unión VCI-AD";
      $q("#tte-spec-title").innerHTML = "<strong>Modo M VCI + PW Vena Suprahepática</strong>";
      $q("#tte-spec-meta").textContent = engine.ivcVentMode === "SPONTANEOUS" ? "Espontánea (Sniff)" : "VM Presión Positiva";
    }
  }

  // Wire controls
  $q("#tte-btn-reset-win").addEventListener("click", () => {
    engine.a5cGateMm = -5.0;
    engine.beamAngleDeg = 6;
    engine.spectralGain = 82;
    engine.sweepSpeed = 100;
    engine.plaxZoom = true;
    engine.plaxFramePhase = 0.18;
    engine.plaxCaliperMeasuredCm = engine.getProfile().lvotDiamCm;
    engine._syncCalipersFromCm(engine.plaxCaliperMeasuredCm);
    engine.mitralGateAtAnnulus = false;
    engine.a4cForeshortened = false;
    engine.ivcTangentTrap = false;
    syncControlsUi();
  });

  $q("#tte-a5c-pw").addEventListener("click", () => { engine.a5cDopplerMode = "PW"; clearTraces(); syncControlsUi(); });
  $q("#tte-a5c-cw").addEventListener("click", () => { engine.a5cDopplerMode = "CW"; clearTraces(); syncControlsUi(); });
  $q("#tte-sl-gate").addEventListener("input", (e) => { engine.a5cGateMm = Number(e.target.value); syncControlsUi(); });
  $q("#tte-sl-angle").addEventListener("input", (e) => { engine.beamAngleDeg = Number(e.target.value); syncControlsUi(); });
  $q("#tte-sl-gain").addEventListener("input", (e) => { engine.spectralGain = Number(e.target.value); syncControlsUi(); });
  $q("#tte-sweep-100").addEventListener("click", () => { engine.sweepSpeed = 100; syncControlsUi(); });
  $q("#tte-sweep-25").addEventListener("click", () => { engine.sweepSpeed = 25; syncControlsUi(); });
  $q("#tte-btn-plr").addEventListener("click", () => { engine.plrActive = !engine.plrActive; syncControlsUi(); });

  $q("#tte-plax-zoom").addEventListener("click", () => { engine.setPlaxZoom(!engine.plaxZoom); syncControlsUi(); });
  $q("#tte-plax-freeze").addEventListener("click", () => {
    engine.plaxFrozen = !engine.plaxFrozen;
    if (engine.plaxFrozen) engine.plaxFramePhase = engine.cardiacPhase;
    syncControlsUi();
  });
  $q("#tte-sl-frame").addEventListener("input", (e) => {
    engine.plaxFrozen = true;
    engine.plaxFramePhase = Number(e.target.value) / 100.0;
    syncControlsUi();
  });

  $q("#tte-a4c-mitral").addEventListener("click", () => { engine.a4cSubMode = "mitral_pw"; clearTraces(); syncControlsUi(); });
  $q("#tte-a4c-tdi").addEventListener("click", () => { engine.a4cSubMode = "tdi"; clearTraces(); syncControlsUi(); });
  $q("#tte-a4c-tapse").addEventListener("click", () => { engine.a4cSubMode = "tapse_tr"; clearTraces(); syncControlsUi(); });
  $q("#tte-sl-angle-a4c").addEventListener("input", (e) => { engine.beamAngleDeg = Number(e.target.value); syncControlsUi(); });
  $q("#tte-chk-annulus").addEventListener("change", (e) => { engine.mitralGateAtAnnulus = e.target.checked; syncControlsUi(); });
  $q("#tte-chk-foreshort").addEventListener("change", (e) => { engine.a4cForeshortened = e.target.checked; syncControlsUi(); });

  $q("#tte-ivc-spont").addEventListener("click", () => { engine.ivcVentMode = "SPONTANEOUS"; clearTraces(); syncControlsUi(); });
  $q("#tte-ivc-vm").addEventListener("click", () => { engine.ivcVentMode = "MECHANICAL_VENT"; clearTraces(); syncControlsUi(); });
  $q("#tte-chk-tangent").addEventListener("change", (e) => { engine.ivcTangentTrap = e.target.checked; syncControlsUi(); });

  // Pointer interaction on 2D canvas: drag A5C gate OR PLAX calipers
  let dragTarget = null; // "a5c_gate" | "plax_top" | "plax_bot"
  c2d.addEventListener("pointerdown", (e) => {
    const rect = c2d.getBoundingClientRect();
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    if (engine.windowId === "a5c") {
      dragTarget = "a5c_gate";
      c2d.setPointerCapture?.(e.pointerId);
      updateA5cGateFromY(ny);
    } else if (engine.windowId === "plax") {
      const dTop = Math.abs(ny - engine.plaxCaliperTopNorm);
      const dBot = Math.abs(ny - engine.plaxCaliperBotNorm);
      dragTarget = dTop <= dBot ? "plax_top" : "plax_bot";
      c2d.setPointerCapture?.(e.pointerId);
      updatePlaxCaliper(dragTarget, ny);
    }
  });
  c2d.addEventListener("pointermove", (e) => {
    if (!dragTarget) return;
    const rect = c2d.getBoundingClientRect();
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    if (dragTarget === "a5c_gate") updateA5cGateFromY(ny);
    else updatePlaxCaliper(dragTarget, ny);
  });
  c2d.addEventListener("pointerup", () => { dragTarget = null; });
  c2d.addEventListener("pointercancel", () => { dragTarget = null; });

  function updateA5cGateFromY(ny) {
    // Valve plane sits at ny = 0.61; -15 mm is at ny = 0.41; +4 mm is at ny = 0.66
    const mm = ((ny - 0.61) / 0.20) * 15.0;
    engine.a5cGateMm = Math.max(-15, Math.min(4, Math.round(mm * 2) / 2));
    syncControlsUi();
  }

  function updatePlaxCaliper(which, ny) {
    if (which === "plax_top") engine.setPlaxCalipersNorm(ny, engine.plaxCaliperBotNorm);
    else engine.setPlaxCalipersNorm(engine.plaxCaliperTopNorm, ny);
  }

  // ECG Lead II waveform synthesizer for phase phi in [0..1)
  function evalEcg(phi) {
    const pWave = 0.14 * Math.exp(-Math.pow((phi - 0.88) / 0.035, 2));
    const qWave = -0.14 * Math.exp(-Math.pow((phi - 0.985) / 0.008, 2));
    const rWave = 1.0 * Math.exp(-Math.pow((phi - 0.015) / 0.012, 2));
    const sWave = -0.26 * Math.exp(-Math.pow((phi - 0.042) / 0.011, 2));
    const tWave = 0.30 * Math.exp(-Math.pow((phi - 0.27) / 0.055, 2));
    return pWave + qWave + rWave + sWave + tWave;
  }

  // Push one sample to the live Doppler/M-mode buffer
  function sampleSpectralAndMMode(ev) {
    const phi = engine.cardiacPhase;
    const ecg = evalEcg(phi);
    let v1 = 0;
    let v2 = 0;
    let flags = 0;

    if (engine.windowId === "a5c") {
      // Systolic ejection runs from phi 0.06 to 0.34
      if (phi >= 0.06 && phi <= 0.34) {
        const s = (phi - 0.06) / 0.28;
        const env = Math.sin(Math.PI * Math.pow(s, 0.82));
        if (engine.a5cDopplerMode === "PW") {
          v1 = -ev.vmaxLvotMeasured * env;
          if (ev.hasPwAliasing && Math.abs(v1) > 1.35) flags |= 4;
        } else {
          v1 = -ev.vmaxAoMeasured * env;
        }
        if (ev.hasOpeningClick && s < 0.06) flags |= 2;
        if (ev.hasClosingClick && s > 0.94) flags |= 1;
      }
    } else if (engine.windowId === "a4c") {
      if (engine.a4cSubMode === "mitral_pw") {
        // E-wave (0.42..0.68) + A-wave (0.82..0.97)
        if (phi >= 0.42 && phi <= 0.68) {
          const s = (phi - 0.42) / 0.26;
          v1 = ev.eMeasured * (s < 0.28 ? Math.sin((Math.PI * s) / 0.56) : Math.max(0, 1 - (s - 0.28) / 0.72));
        } else if (phi >= 0.82 && phi <= 0.97) {
          const s = (phi - 0.82) / 0.15;
          v1 = ev.aMeasured * Math.sin(Math.PI * s);
        }
      } else if (engine.a4cSubMode === "tdi") {
        // s' positive in systole, e' and a' negative in diastole (cm/s)
        if (phi >= 0.07 && phi <= 0.34) {
          v1 = 9.5 * Math.sin(Math.PI * ((phi - 0.07) / 0.27));
        } else if (phi >= 0.43 && phi <= 0.65) {
          v1 = -ev.ePrimeAvg * Math.sin(Math.PI * ((phi - 0.43) / 0.22));
        } else if (phi >= 0.83 && phi <= 0.96) {
          v1 = -(ev.ePrimeAvg * 0.72) * Math.sin(Math.PI * ((phi - 0.83) / 0.13));
        }
      } else {
        // TAPSE displacement (mm) + TR velocity (m/s)
        const sys = phi >= 0.05 && phi <= 0.36 ? Math.sin(Math.PI * ((phi - 0.05) / 0.31)) : 0;
        v1 = ev.tapseMeasured * (phi < 0.36 ? sys : Math.max(0, 0.35 * Math.exp(-(phi - 0.36) * 5)));
        v2 = phi >= 0.05 && phi <= 0.37 ? -ev.vmaxTrMeasured * Math.sin(Math.PI * ((phi - 0.05) / 0.32)) : 0;
      }
    } else if (engine.windowId === "subcostal") {
      // v1 = displayed IVC diameter (mm), v2 = hepatic vein PW (S, D, A)
      v1 = ev.ivcDisplayedMm;
      const congested = ev.rapMmHg >= 15;
      if (phi >= 0.08 && phi <= 0.35) {
        const sAmp = congested ? 0.28 : -0.58; // systolic reversal if severe congestion
        v2 = sAmp * Math.sin(Math.PI * ((phi - 0.08) / 0.27));
      } else if (phi >= 0.44 && phi <= 0.72) {
        const dAmp = congested ? -0.52 : -0.38;
        v2 = dAmp * Math.sin(Math.PI * ((phi - 0.44) / 0.28));
      } else if (phi >= 0.84 && phi <= 0.96) {
        v2 = 0.22 * Math.sin(Math.PI * ((phi - 0.84) / 0.12));
      }
    }

    traceVal1[traceHead] = v1;
    traceVal2[traceHead] = v2;
    traceEcg[traceHead] = ecg;
    traceFlag[traceHead] = flags;
    traceHead = (traceHead + 1) % TRACE_N;
  }

  // =========================================================================
  // 2D ANATOMICAL VIEW RENDERERS
  // =========================================================================
  function drawSectorBackdrop(ctx, w, h) {
    ctx.fillStyle = "#070b10";
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 10);
    ctx.arc(w * 0.5, 10, h * 0.95, Math.PI * 0.26, Math.PI * 0.74);
    ctx.closePath();
    const grad = ctx.createRadialGradient(w * 0.5, 18, 12, w * 0.5, 18, h * 0.96);
    grad.addColorStop(0, "#141d26");
    grad.addColorStop(0.55, "#0d141c");
    grad.addColorStop(1, "#06090e");
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = "rgba(180,210,235,0.18)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  function drawA5c2D(ev) {
    const w = c2d.width;
    const h = c2d.height;
    drawSectorBackdrop(ctx2d, w, h);

    const phi = engine.cardiacPhase;
    const sys = phi >= 0.05 && phi <= 0.36 ? Math.sin(Math.PI * ((phi - 0.05) / 0.31)) : 0;
    const contract = 1.0 - 0.14 * sys * (engine.getProfile().efPct / 62);

    // LV cavity (right side) + RV (left side) + Aortic Root (center)
    ctx2d.save();
    // Myocardial walls
    ctx2d.strokeStyle = "rgba(210,224,238,0.85)";
    ctx2d.lineWidth = 9;
    ctx2d.lineCap = "round";

    // LV lateral wall
    ctx2d.beginPath();
    ctx2d.moveTo(w * 0.52, h * 0.14);
    ctx2d.quadraticCurveTo(w * (0.52 + 0.22 * contract), h * 0.42, w * 0.68, h * 0.78);
    ctx2d.stroke();

    // Septum
    ctx2d.beginPath();
    ctx2d.moveTo(w * 0.50, h * 0.14);
    ctx2d.quadraticCurveTo(w * (0.44 + 0.03 * sys), h * 0.42, w * 0.44, h * 0.64);
    ctx2d.stroke();

    // RV free wall
    ctx2d.lineWidth = 6;
    ctx2d.strokeStyle = "rgba(175,195,212,0.72)";
    ctx2d.beginPath();
    ctx2d.moveTo(w * 0.47, h * 0.18);
    ctx2d.quadraticCurveTo(w * 0.24, h * 0.46, w * 0.30, h * 0.78);
    ctx2d.stroke();

    // Aortic root walls (center)
    ctx2d.lineWidth = 5;
    ctx2d.strokeStyle = "rgba(225,238,248,0.92)";
    ctx2d.beginPath();
    ctx2d.moveTo(w * 0.44, h * 0.59);
    ctx2d.lineTo(w * 0.43, h * 0.88);
    ctx2d.moveTo(w * 0.56, h * 0.59);
    ctx2d.lineTo(w * 0.57, h * 0.88);
    ctx2d.stroke();

    // Color Doppler flow in LVOT during systole
    if (sys > 0.08) {
      const flowGrad = ctx2d.createLinearGradient(w * 0.50, h * 0.44, w * 0.50, h * 0.85);
      flowGrad.addColorStop(0, `rgba(14, 165, 233, ${0.25 * sys})`);
      flowGrad.addColorStop(0.55, engine.getProfile().aorticStenosis ? `rgba(250, 204, 21, ${0.72 * sys})` : `rgba(37, 99, 235, ${0.65 * sys})`);
      flowGrad.addColorStop(1, `rgba(29, 78, 216, ${0.35 * sys})`);
      ctx2d.fillStyle = flowGrad;
      ctx2d.beginPath();
      ctx2d.moveTo(w * 0.455, h * 0.46);
      ctx2d.lineTo(w * 0.545, h * 0.46);
      ctx2d.lineTo(w * 0.555, h * 0.86);
      ctx2d.lineTo(w * 0.445, h * 0.86);
      ctx2d.closePath();
      ctx2d.fill();
    }

    // Aortic valve leaflets opening/closing at h*0.61
    const valveY = h * 0.61;
    const openFrac = engine.getProfile().aorticStenosis ? sys * 0.32 : sys * 0.88;
    ctx2d.strokeStyle = "#f8fafc";
    ctx2d.lineWidth = 3;
    ctx2d.beginPath();
    ctx2d.moveTo(w * 0.445, valveY);
    ctx2d.lineTo(w * (0.498 - 0.042 * openFrac), valveY + 14 * openFrac);
    ctx2d.moveTo(w * 0.555, valveY);
    ctx2d.lineTo(w * (0.502 + 0.042 * openFrac), valveY + 14 * openFrac);
    ctx2d.stroke();

    // Doppler beam line rotated by beamAngleDeg
    const rad = (engine.beamAngleDeg * Math.PI) / 180;
    const gateY = valveY + (engine.a5cGateMm / 15.0) * (h * 0.20);
    const gateX = w * 0.50;
    const topX = gateX - Math.tan(rad) * (gateY - 14);
    const botX = gateX + Math.tan(rad) * (h * 0.92 - gateY);

    ctx2d.strokeStyle = "#00e676";
    ctx2d.lineWidth = 1.5;
    ctx2d.setLineDash([5, 4]);
    ctx2d.beginPath();
    ctx2d.moveTo(topX, 14);
    ctx2d.lineTo(botX, h * 0.92);
    ctx2d.stroke();
    ctx2d.setLineDash([]);

    // PW Gate (or CW focus diamond)
    if (engine.a5cDopplerMode === "PW") {
      const col = ev.gateZone === "OPTIMAL" ? "#00e676" : ev.gateZone === "TOO_DEEP" ? "#fbbf24" : "#fb7185";
      ctx2d.strokeStyle = col;
      ctx2d.lineWidth = 2.6;
      ctx2d.beginPath();
      ctx2d.moveTo(gateX - 9, gateY - 6);
      ctx2d.lineTo(gateX + 9, gateY - 6);
      ctx2d.moveTo(gateX - 9, gateY + 6);
      ctx2d.lineTo(gateX + 9, gateY + 6);
      ctx2d.stroke();
      ctx2d.fillStyle = col;
      ctx2d.font = "600 11px JetBrains Mono, monospace";
      ctx2d.fillText(`Gate ${engine.a5cGateMm.toFixed(1)}mm`, gateX + 14, gateY + 4);
    } else {
      ctx2d.fillStyle = "#38bdf8";
      ctx2d.beginPath();
      ctx2d.moveTo(gateX, valveY - 7);
      ctx2d.lineTo(gateX + 7, valveY);
      ctx2d.lineTo(gateX, valveY + 7);
      ctx2d.lineTo(gateX - 7, valveY);
      ctx2d.closePath();
      ctx2d.fill();
      ctx2d.font = "600 11px JetBrains Mono, monospace";
      ctx2d.fillText("CW Ao", gateX + 12, valveY + 4);
    }

    // Labels
    ctx2d.fillStyle = "rgba(215,232,245,0.85)";
    ctx2d.font = "600 11px Inter, sans-serif";
    ctx2d.fillText("VI", w * 0.58, h * 0.38);
    ctx2d.fillText("VD", w * 0.34, h * 0.42);
    ctx2d.fillText("TSVI", w * 0.48, h * 0.51);
    ctx2d.fillText("Ao", w * 0.485, h * 0.80);
    ctx2d.restore();
  }

  function drawPlax2D(ev) {
    const w = c2d.width;
    const h = c2d.height;
    ctx2d.fillStyle = "#070b10";
    ctx2d.fillRect(0, 0, w, h);

    const phi = engine.plaxFrozen ? engine.plaxFramePhase : engine.cardiacPhase;
    const sys = phi >= 0.06 && phi <= 0.34 ? Math.sin(Math.PI * ((phi - 0.06) / 0.28)) : 0;
    const p = engine.getProfile();
    const scale = engine.plaxZoom ? 0.125 : 0.068;
    const trueHalfPx = p.lvotDiamCm * scale * h * 0.5;
    const yMid = h * 0.50;
    const yTopTrue = yMid - trueHalfPx;
    const yBotTrue = yMid + trueHalfPx;

    // Subtle ultrasound tissue background
    const bgGrad = ctx2d.createRadialGradient(w * 0.5, 20, 20, w * 0.5, h * 0.5, h * 0.85);
    bgGrad.addColorStop(0, "#151f29");
    bgGrad.addColorStop(1, "#080c12");
    ctx2d.fillStyle = bgGrad;
    ctx2d.fillRect(0, 0, w, h);

    // Draw horizontal IVS (anterior LVOT wall) & AML/posterior aortic root
    ctx2d.save();
    const wallThick = engine.plaxZoom ? 22 : 13;

    // Anterior septum & anterior aortic root wall
    ctx2d.fillStyle = "rgba(186, 204, 220, 0.78)";
    ctx2d.beginPath();
    ctx2d.moveTo(24, yTopTrue - wallThick);
    ctx2d.lineTo(w * 0.62, yTopTrue - wallThick);
    ctx2d.quadraticCurveTo(w * 0.74, yTopTrue - wallThick - 14, w - 24, yTopTrue - wallThick + 2);
    ctx2d.lineTo(w - 24, yTopTrue + 2);
    ctx2d.quadraticCurveTo(w * 0.74, yTopTrue - 14, w * 0.62, yTopTrue);
    ctx2d.lineTo(24, yTopTrue);
    ctx2d.closePath();
    ctx2d.fill();

    // Posterior wall (AML continuity -> posterior aortic wall)
    ctx2d.fillStyle = "rgba(176, 196, 214, 0.74)";
    ctx2d.beginPath();
    ctx2d.moveTo(24, yBotTrue + 18 * (1 - sys));
    ctx2d.quadraticCurveTo(w * 0.36, yBotTrue, w * 0.62, yBotTrue);
    ctx2d.quadraticCurveTo(w * 0.74, yBotTrue + 14, w - 24, yBotTrue - 2);
    ctx2d.lineTo(w - 24, yBotTrue + wallThick * 0.75);
    ctx2d.quadraticCurveTo(w * 0.74, yBotTrue + wallThick + 12, w * 0.58, yBotTrue + wallThick * 0.75);
    ctx2d.lineTo(24, yBotTrue + wallThick + 18 * (1 - sys));
    ctx2d.closePath();
    ctx2d.fill();

    // Aortic cusps at x = w * 0.60
    const vx = w * 0.60;
    const open = p.aorticStenosis ? sys * 0.34 : sys * 0.90;
    ctx2d.strokeStyle = "#f8fafc";
    ctx2d.lineWidth = engine.plaxZoom ? 4 : 2.5;
    ctx2d.beginPath();
    ctx2d.moveTo(vx, yTopTrue + 2);
    ctx2d.lineTo(vx + 36, yMid - trueHalfPx * 0.85 * open);
    ctx2d.moveTo(vx, yBotTrue - 2);
    ctx2d.lineTo(vx + 36, yMid + trueHalfPx * 0.85 * open);
    ctx2d.stroke();

    // Draggable Inner-to-Inner Calipers at x = w * 0.50 (5 mm proximal to aortic cusps)
    const cx = w * 0.50;
    const cy1 = engine.plaxCaliperTopNorm * h;
    const cy2 = engine.plaxCaliperBotNorm * h;

    ctx2d.strokeStyle = "#fbbf24";
    ctx2d.lineWidth = 2;
    ctx2d.setLineDash([4, 3]);
    ctx2d.beginPath();
    ctx2d.moveTo(cx, cy1);
    ctx2d.lineTo(cx, cy2);
    ctx2d.stroke();
    ctx2d.setLineDash([]);

    const drawCross = (x, y) => {
      ctx2d.strokeStyle = "#fbbf24";
      ctx2d.lineWidth = 2.4;
      ctx2d.beginPath();
      ctx2d.moveTo(x - 8, y);
      ctx2d.lineTo(x + 8, y);
      ctx2d.moveTo(x, y - 8);
      ctx2d.lineTo(x, y + 8);
      ctx2d.stroke();
    };
    drawCross(cx, cy1);
    drawCross(cx, cy2);

    ctx2d.fillStyle = "rgba(10,16,22,0.82)";
    ctx2d.fillRect(cx - 125, yMid - 14, 112, 28);
    ctx2d.fillStyle = "#fbbf24";
    ctx2d.font = "700 12px JetBrains Mono, monospace";
    ctx2d.fillText(`D = ${ev.dMeas.toFixed(2)} cm`, cx - 118, yMid + 4);

    ctx2d.fillStyle = "rgba(215,232,245,0.85)";
    ctx2d.font = "600 11px Inter, sans-serif";
    ctx2d.fillText("Septum (SIV)", 32, yTopTrue - wallThick - 6);
    ctx2d.fillText("TSVI", 36, yMid + 4);
    ctx2d.fillText("Raíz Ao / Senos", w * 0.67, yTopTrue - wallThick - 10);
    ctx2d.fillText(engine.plaxZoom ? "HD ZOOM ACTIVO" : "SIN ZOOM (riesgo error píxel)", 14, 20);
    ctx2d.restore();
  }

  function drawA4c2D(ev) {
    const w = c2d.width;
    const h = c2d.height;
    drawSectorBackdrop(ctx2d, w, h);

    const phi = engine.cardiacPhase;
    const sys = phi >= 0.05 && phi <= 0.36 ? Math.sin(Math.PI * ((phi - 0.05) / 0.31)) : 0;
    const foreshort = engine.a4cForeshortened;
    const apexY = foreshort ? h * (0.22 + 0.07 * sys) : h * 0.14;
    const tapseShift = (ev.tapseMeasured / 24.0) * 18 * sys;

    ctx2d.save();
    ctx2d.lineCap = "round";
    // Septum
    ctx2d.strokeStyle = "rgba(212,226,240,0.88)";
    ctx2d.lineWidth = 8;
    ctx2d.beginPath();
    ctx2d.moveTo(w * 0.50, apexY);
    ctx2d.lineTo(w * 0.49, h * 0.62);
    ctx2d.stroke();

    // LV lateral wall
    ctx2d.beginPath();
    ctx2d.moveTo(w * 0.50, apexY);
    ctx2d.quadraticCurveTo(w * (0.76 - 0.05 * sys), h * 0.40, w * 0.69, h * (0.62 - 0.04 * sys));
    ctx2d.stroke();

    // RV free wall (dilated in cardiogenic_rv)
    const rvExpand = engine.profileId === "cardiogenic_rv" ? 0.08 : 0.0;
    ctx2d.lineWidth = 6;
    ctx2d.strokeStyle = "rgba(182,202,220,0.78)";
    ctx2d.beginPath();
    ctx2d.moveTo(w * 0.48, apexY + 12);
    ctx2d.quadraticCurveTo(w * (0.26 - rvExpand), h * 0.42, w * (0.29 - rvExpand), h * 0.62 - tapseShift);
    ctx2d.stroke();

    // Atria outlines
    ctx2d.lineWidth = 4;
    ctx2d.strokeStyle = "rgba(165,186,205,0.55)";
    ctx2d.beginPath();
    ctx2d.arc(w * 0.59, h * 0.74, w * 0.11, 0, Math.PI * 2);
    ctx2d.stroke();
    ctx2d.beginPath();
    ctx2d.arc(w * 0.39, h * 0.74, w * (0.10 + rvExpand * 0.4), 0, Math.PI * 2);
    ctx2d.stroke();

    // Mitral leaflets
    const openDiast = phi > 0.40 ? Math.sin(Math.PI * Math.min(1, (phi - 0.40) / 0.55)) : 0;
    ctx2d.strokeStyle = "#f8fafc";
    ctx2d.lineWidth = 3;
    ctx2d.beginPath();
    ctx2d.moveTo(w * 0.50, h * 0.62);
    ctx2d.lineTo(w * (0.55 - 0.03 * openDiast), h * (0.62 - 0.09 * openDiast));
    ctx2d.moveTo(w * 0.68, h * 0.62);
    ctx2d.lineTo(w * (0.62 + 0.03 * openDiast), h * (0.62 - 0.09 * openDiast));
    ctx2d.stroke();

    // Highlight active measurement site
    if (engine.a4cSubMode === "mitral_pw") {
      const gy = engine.mitralGateAtAnnulus ? h * 0.63 : h * 0.53;
      const col = engine.mitralGateAtAnnulus ? "#fb7185" : "#00e676";
      ctx2d.strokeStyle = col;
      ctx2d.lineWidth = 2.4;
      ctx2d.strokeRect(w * 0.56, gy - 6, 16, 12);
      ctx2d.fillStyle = col;
      ctx2d.font = "600 11px JetBrains Mono, monospace";
      ctx2d.fillText(engine.mitralGateAtAnnulus ? "Gate en Anillo (ERROR)" : "Gate Puntas Mitral", w * 0.61, gy + 4);
    } else if (engine.a4cSubMode === "tdi") {
      ctx2d.strokeStyle = "#38bdf8";
      ctx2d.lineWidth = 2.4;
      ctx2d.strokeRect(w * 0.46, h * 0.59, 14, 14);
      ctx2d.strokeRect(w * 0.66, h * 0.59, 14, 14);
      ctx2d.fillStyle = "#38bdf8";
      ctx2d.font = "600 11px JetBrains Mono, monospace";
      ctx2d.fillText("TDI Sept/Lat", w * 0.50, h * 0.56);
    } else {
      const tx = w * (0.29 - rvExpand);
      ctx2d.strokeStyle = "#fbbf24";
      ctx2d.lineWidth = 1.6;
      ctx2d.setLineDash([5, 4]);
      ctx2d.beginPath();
      ctx2d.moveTo(w * 0.46, 16);
      ctx2d.lineTo(tx, h * 0.88);
      ctx2d.stroke();
      ctx2d.setLineDash([]);
      ctx2d.fillStyle = "#fbbf24";
      ctx2d.font = "600 11px JetBrains Mono, monospace";
      ctx2d.fillText("Cursor TAPSE / CW IT", tx - 14, h * 0.56);
    }

    ctx2d.fillStyle = "rgba(215,232,245,0.85)";
    ctx2d.font = "600 11px Inter, sans-serif";
    ctx2d.fillText(`VI (FE ${ev.efDisplayed}%)`, w * 0.56, h * 0.36);
    ctx2d.fillText("VD", w * 0.35, h * 0.40);
    ctx2d.fillText("AI", w * 0.58, h * 0.76);
    ctx2d.fillText("AD", w * 0.38, h * 0.76);
    ctx2d.restore();
  }

  function drawSubcostal2D(ev) {
    const w = c2d.width;
    const h = c2d.height;
    ctx2d.fillStyle = "#080c12";
    ctx2d.fillRect(0, 0, w, h);

    const insp = engine.getInsp01();
    const yMid = h * 0.56;
    const halfPx = (ev.ivcDisplayedMm / 26.0) * 44;

    // Liver parenchyma above IVC
    ctx2d.fillStyle = "rgba(130, 152, 168, 0.34)";
    ctx2d.fillRect(14, 18, w * 0.66, yMid - halfPx - 18);

    // Right Atrium on left
    ctx2d.fillStyle = "#05070b";
    ctx2d.strokeStyle = "rgba(205,224,240,0.75)";
    ctx2d.lineWidth = 3;
    ctx2d.beginPath();
    ctx2d.arc(58, yMid, 42, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.stroke();

    // IVC longitudinal lumen
    ctx2d.fillStyle = "#04060a";
    ctx2d.fillRect(88, yMid - halfPx, w * 0.52, halfPx * 2);
    ctx2d.strokeStyle = "rgba(225,238,248,0.9)";
    ctx2d.lineWidth = 2.6;
    ctx2d.beginPath();
    ctx2d.moveTo(88, yMid - halfPx);
    ctx2d.lineTo(88 + w * 0.52, yMid - halfPx);
    ctx2d.moveTo(88, yMid + halfPx);
    ctx2d.lineTo(88 + w * 0.52, yMid + halfPx);
    ctx2d.stroke();

    // Hepatic vein branch entering IVC
    ctx2d.strokeStyle = "rgba(190,212,230,0.78)";
    ctx2d.lineWidth = 2;
    ctx2d.beginPath();
    ctx2d.moveTo(134, yMid - halfPx);
    ctx2d.lineTo(174, yMid - halfPx - 46);
    ctx2d.moveTo(148, yMid - halfPx);
    ctx2d.lineTo(188, yMid - halfPx - 44);
    ctx2d.stroke();

    // Measurement line 2 cm caudal to RA junction
    const mx = 162;
    ctx2d.strokeStyle = "#00e676";
    ctx2d.lineWidth = 2;
    ctx2d.beginPath();
    ctx2d.moveTo(mx, yMid - halfPx);
    ctx2d.lineTo(mx, yMid + halfPx);
    ctx2d.stroke();
    ctx2d.fillStyle = "#00e676";
    ctx2d.font = "700 11px JetBrains Mono, monospace";
    ctx2d.fillText(`${ev.ivcDisplayedMm.toFixed(1)} mm`, mx + 6, yMid + 4);

    // RIGHT INSET: Short-Axis Cross-Section proving real IVC diameter vs Tangent slice
    const ix = w * 0.72;
    const iy = 24;
    const iw = w * 0.25;
    const ih = h - 48;
    ctx2d.fillStyle = "#101720";
    ctx2d.strokeStyle = engine.ivcTangentTrap ? "#fb7185" : "rgba(148,163,184,0.35)";
    ctx2d.lineWidth = 1.5;
    ctx2d.fillRect(ix, iy, iw, ih);
    ctx2d.strokeRect(ix, iy, iw, ih);

    const cx = ix + iw * 0.5 + (engine.ivcTangentTrap ? insp * 18 : 0);
    const cy = iy + ih * 0.54;
    const trueRad = (ev.ivcTrueDiamMm / 26.0) * 24;

    ctx2d.fillStyle = "#05070b";
    ctx2d.strokeStyle = "#38bdf8";
    ctx2d.lineWidth = 2.4;
    ctx2d.beginPath();
    ctx2d.arc(cx, cy, trueRad, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.stroke();

    // Fixed longitudinal beam slice line on short-axis inset
    ctx2d.strokeStyle = "#fbbf24";
    ctx2d.setLineDash([4, 3]);
    ctx2d.beginPath();
    ctx2d.moveTo(ix + iw * 0.5, iy + 30);
    ctx2d.lineTo(ix + iw * 0.5, iy + ih - 24);
    ctx2d.stroke();
    ctx2d.setLineDash([]);

    ctx2d.fillStyle = "#e2e8f0";
    ctx2d.font = "600 10.5px Inter, sans-serif";
    ctx2d.fillText("Eje Corto VCI", ix + 10, iy + 18);
    ctx2d.fillStyle = "#38bdf8";
    ctx2d.font = "600 10.5px JetBrains Mono, monospace";
    ctx2d.fillText(`Real: ${ev.ivcTrueDiamMm.toFixed(1)}mm`, ix + 10, iy + ih - 8);

    ctx2d.fillStyle = "rgba(215,232,245,0.85)";
    ctx2d.font = "600 11px Inter, sans-serif";
    ctx2d.fillText("Hígado", 28, 38);
    ctx2d.fillText("AD", 50, yMid + 4);
    ctx2d.fillText("V. Suprahepática", 162, yMid - halfPx - 52);
  }

  // =========================================================================
  // RIGHT-HAND DOPPLER SPECTRAL / PLAX ERROR / M-MODE RENDERER
  // =========================================================================
  function drawRightPanel(ev) {
    const w = cSpec.width;
    const h = cSpec.height;
    ctxS.fillStyle = "#070b10";
    ctxS.fillRect(0, 0, w, h);

    if (engine.windowId === "plax") {
      drawPlaxAnalysisPanel(ev, w, h);
      return;
    }

    const baseY = engine.windowId === "a5c" ? h * 0.24 : engine.windowId === "subcostal" ? h * 0.48 : h * 0.52;
    const ecgY = h - 32;

    // Grid & baseline
    ctxS.strokeStyle = "rgba(148,163,184,0.16)";
    ctxS.lineWidth = 1;
    for (let k = 1; k <= 5; k++) {
      const y = (k / 6) * (h - 48);
      ctxS.beginPath();
      ctxS.moveTo(0, y);
      ctxS.lineTo(w, y);
      ctxS.stroke();
    }
    ctxS.strokeStyle = "rgba(226,232,240,0.55)";
    ctxS.beginPath();
    ctxS.moveTo(0, baseY);
    ctxS.lineTo(w, baseY);
    ctxS.stroke();

    // Scale selection
    let scalePx = 90;
    let unitLabel = "m/s";
    if (engine.windowId === "a5c") {
      scalePx = engine.a5cDopplerMode === "CW" ? 42 : 115;
    } else if (engine.windowId === "a4c") {
      scalePx = engine.a4cSubMode === "tdi" ? 7.5 : engine.a4cSubMode === "tapse_tr" ? 3.8 : 115;
      unitLabel = engine.a4cSubMode === "tdi" ? "cm/s" : engine.a4cSubMode === "tapse_tr" ? "mm (TAPSE)" : "m/s";
    } else if (engine.windowId === "subcostal") {
      scalePx = 3.2;
      unitLabel = "mm (VCI)";
    }

    const bloom = engine.spectralGain > 112 ? (engine.spectralGain - 112) * 0.22 : 0;
    const isHollow = engine.windowId === "a5c" && engine.a5cDopplerMode === "PW" && ev.hasHollowWindow;

    // Draw spectral envelope / M-mode trace
    for (let i = 0; i < TRACE_N; i++) {
      const idx = (traceHead + i) % TRACE_N;
      const x = (i / (TRACE_N - 1)) * w;
      const v1 = traceVal1[idx];
      const fl = traceFlag[idx];

      if (engine.windowId === "subcostal") {
        // M-Mode IVC walls top & bottom around h*0.26
        const mCenter = h * 0.24;
        const half = (v1 / 26.0) * 44;
        ctxS.fillStyle = "rgba(225,238,248,0.88)";
        ctxS.fillRect(x, mCenter - half - 2, 2, 3);
        ctxS.fillRect(x, mCenter + half, 2, 3);

        // Hepatic vein PW below
        const hvBase = h * 0.68;
        const hvY = hvBase - traceVal2[idx] * 70;
        ctxS.strokeStyle = "rgba(56,189,248,0.88)";
        ctxS.beginPath();
        ctxS.moveTo(x, hvBase);
        ctxS.lineTo(x, hvY);
        ctxS.stroke();
      } else if (engine.windowId === "a4c" && engine.a4cSubMode === "tapse_tr") {
        // Upper: Modo M TAPSE wave
        const tBase = h * 0.38;
        const ty = tBase - v1 * 3.8;
        ctxS.fillStyle = "#fbbf24";
        ctxS.fillRect(x, ty, 2.2, 2.6);

        // Lower: CW TR spectrum
        const trBase = h * 0.50;
        const trY = trBase - traceVal2[idx] * 26;
        if (Math.abs(traceVal2[idx]) > 0.05) {
          ctxS.strokeStyle = "rgba(248,250,252,0.55)";
          ctxS.beginPath();
          ctxS.moveTo(x, trBase);
          ctxS.lineTo(x, trY);
          ctxS.stroke();
        }
      } else {
        // PW / CW / TDI spectrum
        const y = baseY - v1 * scalePx;
        if (Math.abs(v1) > 0.03) {
          if (isHollow) {
            // Hollow dark spectral window (Mentón de Feigenbaum)
            const band = 11 + bloom;
            ctxS.strokeStyle = "rgba(241,245,249,0.88)";
            ctxS.lineWidth = 2;
            ctxS.beginPath();
            ctxS.moveTo(x, y);
            ctxS.lineTo(x, y < baseY ? Math.min(baseY, y + band) : Math.max(baseY, y - band));
            ctxS.stroke();
          } else {
            // Filled spectrum (CW or turbulent / valve acceleration)
            ctxS.strokeStyle = "rgba(226,232,240,0.48)";
            ctxS.lineWidth = 1.6;
            ctxS.beginPath();
            ctxS.moveTo(x, baseY);
            ctxS.lineTo(x, y);
            ctxS.stroke();
            ctxS.fillStyle = "#f8fafc";
            ctxS.fillRect(x, y - 1, 2, 2.5);
          }
          if (bloom > 0.5) {
            ctxS.fillStyle = "rgba(148,163,184,0.34)";
            ctxS.fillRect(x, y + (v1 < 0 ? bloom : -bloom), 2, 3);
          }
          if (fl & 4) {
            // PW Aliasing wrap-around at top of spectrum
            ctxS.fillStyle = "#fb7185";
            ctxS.fillRect(x, 12, 2.5, 22);
          }
        }
        // Valve opening / closing clicks
        if (fl & 1) {
          ctxS.strokeStyle = "#49d8be";
          ctxS.lineWidth = 1.8;
          ctxS.beginPath();
          ctxS.moveTo(x, baseY - 26);
          ctxS.lineTo(x, baseY + 34);
          ctxS.stroke();
        }
        if (fl & 2) {
          ctxS.strokeStyle = "#fb7185";
          ctxS.lineWidth = 1.8;
          ctxS.beginPath();
          ctxS.moveTo(x, baseY - 26);
          ctxS.lineTo(x, baseY + 34);
          ctxS.stroke();
        }
      }
    }

    // Draw live ECG Lead II strip at bottom
    ctxS.strokeStyle = "#22c55e";
    ctxS.lineWidth = 1.6;
    ctxS.beginPath();
    for (let i = 0; i < TRACE_N; i++) {
      const idx = (traceHead + i) % TRACE_N;
      const x = (i / (TRACE_N - 1)) * w;
      const y = ecgY - traceEcg[idx] * 22;
      if (i === 0) ctxS.moveTo(x, y);
      else ctxS.lineTo(x, y);
    }
    ctxS.stroke();

    // Overlay diagnostic readout
    ctxS.fillStyle = "rgba(10,16,22,0.80)";
    ctxS.fillRect(10, 8, w - 20, 22);
    ctxS.fillStyle = "#e2e8f0";
    ctxS.font = "600 11px JetBrains Mono, monospace";
    if (engine.windowId === "a5c") {
      if (engine.a5cDopplerMode === "PW") {
        ctxS.fillText(
          `PW TSVI: VTI ${ev.vtiLvotMeasured.toFixed(1)} cm · Vmax ${ev.vmaxLvotMeasured.toFixed(2)} m/s · PLR +${ev.plrDeltaPct.toFixed(0)}%`,
          16,
          23
        );
      } else {
        ctxS.fillText(
          `CW Ao: Vmax ${ev.vmaxAoMeasured.toFixed(2)} m/s · Gmed ${ev.gradMeanAo.toFixed(0)} mmHg · AVA ${ev.avaCm2.toFixed(2)} cm2`,
          16,
          23
        );
      }
    } else if (engine.windowId === "a4c") {
      if (engine.a4cSubMode === "mitral_pw") {
        ctxS.fillText(
          `PW Mitral: E ${ev.eMeasured.toFixed(2)} · A ${ev.aMeasured.toFixed(2)} m/s · E/A ${ev.eaRatio.toFixed(2)} · DT ${engine.getProfile().dtMs} ms`,
          16,
          23
        );
      } else if (engine.a4cSubMode === "tdi") {
        ctxS.fillText(
          `PW-TDI: e' prom ${ev.ePrimeAvg.toFixed(1)} cm/s · E/e' ${ev.eePrime.toFixed(1)} (${ev.eePrime > 14 ? "PCP ELEVADA" : ev.eePrime < 8 ? "PCP Normal" : "Zona Gris"})`,
          16,
          23
        );
      } else {
        ctxS.fillText(
          `TAPSE ${ev.tapseMeasured.toFixed(1)} mm · Vmax IT ${ev.vmaxTrMeasured.toFixed(2)} m/s · PSAP ${ev.psapMmHg.toFixed(0)} mmHg`,
          16,
          23
        );
      }
    } else if (engine.windowId === "subcostal") {
      ctxS.fillText(
        `VCI: ${ev.ivcDisplayedMm.toFixed(1)} mm · ${ev.ivcIndexLabel}: ${ev.ivcIndexVal.toFixed(0)}% · PAD est: ${ev.rapMmHg} mmHg`,
        16,
        23
      );
      ctxS.fillStyle = "#38bdf8";
      ctxS.fillText("PW Vena Suprahepática (S / D / A)", 14, h * 0.56);
    }

    ctxS.fillStyle = "rgba(148,163,184,0.75)";
    ctxS.font = "10.5px JetBrains Mono, monospace";
    ctxS.fillText(`Escala: ${unitLabel}`, w - 118, h - 8);
    ctxS.fillStyle = "#22c55e";
    ctxS.fillText("ECG II", 10, h - 8);
  }

  function drawPlaxAnalysisPanel(ev, w, h) {
    // Upper half: ECG cycle with green Mesosystole target window
    const midY = h * 0.28;
    const x1 = w * 0.10;
    const x2 = w * 0.28;
    ctxS.fillStyle = "rgba(0, 230, 118, 0.14)";
    ctxS.fillRect(x1, 24, x2 - x1, h * 0.34);
    ctxS.fillStyle = "#49d8be";
    ctxS.font = "600 11px Inter, sans-serif";
    ctxS.fillText("Mesosístole óptima (10–28%)", x1 + 4, 38);

    ctxS.strokeStyle = "#22c55e";
    ctxS.lineWidth = 2;
    ctxS.beginPath();
    for (let i = 0; i < 160; i++) {
      const phi = i / 159;
      const x = phi * w;
      const y = midY - evalEcg(phi) * 34;
      if (i === 0) ctxS.moveTo(x, y);
      else ctxS.lineTo(x, y);
    }
    ctxS.stroke();

    const activePhi = engine.plaxFrozen ? engine.plaxFramePhase : engine.cardiacPhase;
    const px = activePhi * w;
    ctxS.strokeStyle = ev.isMidSystole ? "#00e676" : "#fb7185";
    ctxS.lineWidth = 2.4;
    ctxS.beginPath();
    ctxS.moveTo(px, 24);
    ctxS.lineTo(px, h * 0.44);
    ctxS.stroke();

    // Lower half: Quadratic error bar chart (True vs Measured Area & CO)
    const bx = 28;
    const by = h * 0.56;
    const bw = w - 56;

    ctxS.fillStyle = "#e2e8f0";
    ctxS.font = "700 12px Inter, sans-serif";
    ctxS.fillText("Propagación Cuadrática del Error: Area_TSVI = 0.7854 x (D_TSVI al cuadrado)", bx, by - 12);

    const drawBar = (label, val, maxV, y, color) => {
      ctxS.fillStyle = "rgba(148,163,184,0.16)";
      ctxS.fillRect(bx, y, bw, 22);
      ctxS.fillStyle = color;
      ctxS.fillRect(bx, y, Math.min(bw, (val / maxV) * bw), 22);
      ctxS.fillStyle = "#f8fafc";
      ctxS.font = "600 11px JetBrains Mono, monospace";
      ctxS.fillText(label, bx + 8, y + 15);
    };

    const coTrue = (ev.areaTrue * engine.getProfile().vtiLvotTrue * engine.getProfile().hr) / 1000;
    const coWithMeasD = (ev.areaMeas * engine.getProfile().vtiLvotTrue * engine.getProfile().hr) / 1000;
    drawBar(`Área Real (${ev.dTrue.toFixed(2)} cm): ${ev.areaTrue.toFixed(2)} cm2  →  GC Real: ${coTrue.toFixed(2)} L/min`, ev.areaTrue, 5.5, by + 6, "#158774");
    drawBar(
      `Tu Medición (${ev.dMeas.toFixed(2)} cm): ${ev.areaMeas.toFixed(2)} cm2  →  GC: ${coWithMeasD.toFixed(2)} L/min (${ev.areaErrorPct >= 0 ? "+" : ""}${ev.areaErrorPct.toFixed(1)}%)`,
      ev.areaMeas,
      5.5,
      by + 38,
      Math.abs(ev.areaErrorPct) >= 8 ? "#cf5741" : "#c28d22"
    );
  }

  function updateReadouts(ev) {
    $q("#tte-k-lvot").textContent = `${ev.dMeas.toFixed(2)} cm · ${ev.areaMeas.toFixed(2)} cm2`;
    $q("#tte-k-vti").textContent = `${ev.vtiLvotMeasured.toFixed(1)} cm`;
    $q("#tte-k-co").textContent = `${Math.round(ev.svMl)} mL · ${ev.coLmin.toFixed(1)} L/m · IC ${ev.ciLminM2.toFixed(1)}`;
    $q("#tte-k-ava").textContent = `${ev.avaCm2.toFixed(2)} cm2 · DVI ${ev.dvi.toFixed(2)}`;
    const pcpTxt = ev.eePrime > 14 ? "PCP Alta" : ev.eePrime < 8 ? "Normal" : "Gris";
    $q("#tte-k-ee").textContent = `${ev.eePrime.toFixed(1)} · ${pcpTxt}`;
    $q("#tte-k-rv").textContent = `${ev.tapseMeasured.toFixed(0)} mm · ${ev.psapMmHg.toFixed(0)} (PAD ${ev.rapMmHg})`;

    const alertsEl = $q("#tte-alerts-list");
    alertsEl.innerHTML = ev.alerts
      .map((a) => `<div class="tte-alert tte-alert-${a.level}">${a.msg}</div>`)
      .join("");

    $q("#tte-formula-bar").innerHTML =
      `<span><strong>VS</strong> = ${ev.areaMeas.toFixed(2)} x ${ev.vtiLvotMeasured.toFixed(1)} = <strong>${Math.round(ev.svMl)} mL</strong></span>` +
      `<span><strong>GC</strong> = ${ev.coLmin.toFixed(2)} L/min (IC <strong>${ev.ciLminM2.toFixed(2)}</strong>)</span>` +
      `<span><strong>AVA</strong> = (${ev.areaMeas.toFixed(2)} x ${ev.vtiLvotMeasured.toFixed(1)}) / ${ev.vtiAoMeasured.toFixed(1)} = <strong>${ev.avaCm2.toFixed(2)} cm2</strong></span>` +
      `<span><strong>PSAP</strong> = 4 x (${ev.vmaxTrMeasured.toFixed(2)})^2 + ${ev.rapMmHg} = <strong>${ev.psapMmHg.toFixed(0)} mmHg</strong></span>`;
  }

  function tick(ts) {
    if (!active) return;
    const dt = Math.min(0.04, Math.max(0.008, (ts - lastTs) / 1000));
    lastTs = ts;

    // Advance physics (if sweep=25 mm/s, push 1 sample every 2 frames so more beats fit on screen)
    const subSteps = engine.sweepSpeed === 100 ? 2 : 1;
    let ev = null;
    for (let s = 0; s < subSteps; s++) {
      engine.step(dt / subSteps);
      ev = engine.evaluateAll();
      if (engine.sweepSpeed === 100 || uiTick % 2 === 0) {
        sampleSpectralAndMMode(ev);
      }
    }

    if (engine.windowId === "a5c") drawA5c2D(ev);
    else if (engine.windowId === "plax") drawPlax2D(ev);
    else if (engine.windowId === "a4c") drawA4c2D(ev);
    else drawSubcostal2D(ev);

    drawRightPanel(ev);
    if (++uiTick % 4 === 0) {
      updateReadouts(ev);
      if (engine.windowId === "plax" && !engine.plaxFrozen) {
        const pct = Math.round(engine.cardiacPhase * 100);
        $q("#tte-sl-frame").value = String(pct);
        $q("#tte-val-frame").textContent = `${pct}% R-R`;
      }
    }
    rafId = requestAnimationFrame(tick);
  }

  syncControlsUi();

  return {
    setActive(isOn) {
      active = Boolean(isOn);
      containerEl.hidden = !active;
      if (active) {
        lastTs = performance.now();
        // Prefill ~1.8s so spectral trace is visible immediately on open
        for (let k = 0; k < 110; k++) {
          engine.step(0.016);
          const ev = engine.evaluateAll();
          sampleSpectralAndMMode(ev);
        }
        updateReadouts(engine.evaluateAll());
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(rafId);
      }
    },
  };
}

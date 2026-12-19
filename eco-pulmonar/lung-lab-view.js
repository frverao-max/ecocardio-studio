/**
 * Eco Pulmonar — Interactive Lab 5 View for Eco Corazón (ES Module).
 * Mounts cleanly into #lung-lab-workspace and runs at 60 FPS only when active.
 */

import {
  LUNG_SCENARIOS,
  VENT_MODES,
  LUS_12_ZONES,
  LungUltrasoundSimulation,
} from "./lung-physics-engine.mjs?v=20261220b";

export function initLungLabView(containerEl) {
  if (!containerEl) return null;

  const sim = new LungUltrasoundSimulation();
  let active = false;
  let frozen = false;
  let showLabels = true;
  let rafId = 0;
  let lastTs = performance.now();
  let uiTick = 0;
  let selectedZoneIdx = 3; // R4 lateral-inferior by default
  const lusScores = [...LUNG_SCENARIOS.normal.lusDefault];

  containerEl.innerHTML = `
    <aside class="lung-sidebar" aria-label="Controles de Eco Pulmonar">
      <div class="lung-sidebar-top" data-tooltip="sidebar_accordion">
        <div class="lung-sidebar-title">
          <strong>5. Eco Pulmonar</strong>
          <span id="lung-blue-badge" class="lung-badge">Perfil A · LUS 0</span>
        </div>
        <div class="lung-sidebar-top-btns">
          <button id="lung-btn-freeze" type="button" class="btn-sm" data-tooltip="ctrl_freeze">Pausar</button>
          <button id="lung-btn-fold-all" type="button" class="btn-sm" title="Abrir o plegar todos los menús">▾ Todo</button>
        </div>
      </div>

      <details class="lung-drop" id="lung-drop-scenarios" open>
        <summary class="lung-drop-sum" data-tooltip="lung_scenario_normal">
          <span>Escenarios Clínicos UCI (6)</span>
          <span class="lung-drop-pill">BLUE</span>
        </summary>
        <div class="lung-drop-body">
          <p class="lung-sub">Simulación física real (presión pleural, Bat Sign, Líneas A/B y Modo M emergente).</p>
          <div class="lung-scenario-grid" id="lung-scenario-grid" role="group" aria-label="6 Escenarios Clínicos UCI"></div>
        </div>
      </details>

      <details class="lung-drop" id="lung-drop-console">
        <summary class="lung-drop-sum" data-tooltip="lung_vent_mode">
          <span>Mecánica Respiratoria &amp; Consola</span>
          <span class="lung-drop-pill">VMI / Gain</span>
        </summary>
        <div class="lung-drop-body">
          <div class="lung-vent-row" id="lung-vent-row" role="group" aria-label="Modo Ventilatorio" data-tooltip="lung_vent_mode"></div>
          <div class="lung-sliders">
            <label class="lung-slider-item" data-tooltip="lung_rr">
              <div class="lung-slider-head"><span>Frec. Respiratoria</span><strong id="lung-val-rr">16 rpm</strong></div>
              <input id="lung-sl-rr" type="range" min="10" max="34" step="1" value="16" />
            </label>
            <label class="lung-slider-item" data-tooltip="lung_depth">
              <div class="lung-slider-head"><span>Profundidad (Depth)</span><strong id="lung-val-depth">12.0 cm</strong></div>
              <input id="lung-sl-depth" type="range" min="6" max="16" step="1" value="12" />
            </label>
            <label class="lung-slider-item" data-tooltip="lung_gain">
              <div class="lung-slider-head"><span>Ganancia (Gain)</span><strong id="lung-val-gain">100%</strong></div>
              <input id="lung-sl-gain" type="range" min="65" max="145" step="5" value="100" />
            </label>
          </div>
          <div class="lung-toggles">
            <label class="check-pill" data-tooltip="lung_labels">
              <input id="lung-chk-labels" type="checkbox" checked />
              <span>Etiquetas Modo B/M</span>
            </label>
            <label class="check-pill" data-tooltip="lung_ibeam_trap" title="Activa la trampa de iBeam ON para ver cómo duplica falsamente las Líneas B">
              <input id="lung-chk-ibeam" type="checkbox" />
              <span>iBeam ON (trampa)</span>
            </label>
          </div>
        </div>
      </details>

      <details class="lung-drop" id="lung-drop-lus">
        <summary class="lung-drop-sum" data-tooltip="lung_lus_map">
          <span>Mapa 12 Zonas · LUS Score</span>
          <strong id="lung-lus-total" class="lung-lus-pill">0 / 36</strong>
        </summary>
        <div class="lung-drop-body">
          <div class="lung-zones-grid" id="lung-zones-grid" data-tooltip="lung_lus_map"></div>
          <div id="lung-zone-info" class="lung-zone-info"></div>
        </div>
      </details>

      <details class="lung-drop" id="lung-drop-guide" open>
        <summary class="lung-drop-sum" data-tooltip="lung_scenario_normal">
          <span>Guía Clínica del Caso</span>
          <span class="lung-badge-amber">BLUE / FALLS</span>
        </summary>
        <div class="lung-drop-body">
          <div class="lung-guide-row"><strong>Modo B:</strong> <span id="lung-guide-b"></span></div>
          <div class="lung-guide-row"><strong>Modo M:</strong> <span id="lung-guide-m"></span></div>
          <div class="lung-guide-row lung-pitfall"><strong>Trampa UCI:</strong> <span id="lung-guide-pitfall"></span></div>
        </div>
      </details>
    </aside>

    <section class="lung-stage" aria-label="Monitor de Ecografía Pulmonar">
      <div class="lung-telemetry-strip">
        <div class="lung-metric" data-tooltip="lung_metric_ppl"><small>Presión Pleural (P_pl)</small><strong id="lung-m-ppl">-5.0 cmH2O</strong></div>
        <div class="lung-metric" data-tooltip="lung_metric_ptp"><small>P. Transpulmonar (P_tp)</small><strong id="lung-m-ptp">+5.0 cmH2O</strong></div>
        <div class="lung-metric" data-tooltip="lung_metric_vol"><small>Volumen Corriente</small><strong id="lung-m-vol">0 mL</strong></div>
        <div class="lung-metric" data-tooltip="lung_metric_ivc"><small>VCI Acoplada</small><strong id="lung-m-ivc">18.5 mm</strong></div>
        <div class="lung-metric" data-tooltip="lung_metric_tfdi"><small>Diafragma (TFdi)</small><strong id="lung-m-tfdi">35%</strong></div>
        <div class="lung-metric" data-tooltip="lung_metric_blines"><small>Conteo Líneas B</small><strong id="lung-m-blines">0 (0%)</strong></div>
      </div>

      <div class="lung-monitors-grid">
        <div class="lung-screen-card">
          <div class="lung-screen-head" data-tooltip="lung_bmode_canvas">
            <span><strong>Modo B Pulmonar</strong> · Pasa el mouse para inspeccionar · Arrastra línea verde</span>
            <span id="lung-b-meta" class="lung-mono">12.0 cm · 5 MHz · Foco Pleura</span>
          </div>
          <div class="lung-canvas-wrap">
            <canvas id="lung-b-canvas" width="440" height="310"></canvas>
          </div>
        </div>

        <div class="lung-screen-card">
          <div class="lung-screen-head" data-tooltip="lung_mmode_canvas">
            <span><strong>Modo M Emergente</strong> · Pasa el mouse sobre olas/arena o código de barras</span>
            <span id="lung-m-meta" class="lung-mono">Orilla de Playa</span>
          </div>
          <div class="lung-canvas-wrap">
            <canvas id="lung-m-canvas" width="440" height="310"></canvas>
          </div>
        </div>
      </div>

      <div class="lung-screen-card lung-wave-card" data-tooltip="lung_phys_canvas">
        <div class="lung-screen-head">
          <span><strong>Curvas Fisiológicas Sincronizadas</strong> (<span id="lung-vent-desc">Espontánea Normal</span>)</span>
          <span class="lung-wave-legend">
            <span><i style="background:#00c8e8;"></i>P_pl (cmH2O)</span>
            <span><i style="background:#22c55e;"></i>Volumen (mL)</span>
            <span><i style="background:#f59e0b;"></i>VCI (mm)</span>
          </span>
        </div>
        <canvas id="lung-phys-canvas" width="900" height="112"></canvas>
      </div>
    </section>
  `;

  const $q = (sel) => containerEl.querySelector(sel);
  const bCanvas = $q("#lung-b-canvas");
  const bCtx = bCanvas.getContext("2d");
  const mCanvas = $q("#lung-m-canvas");
  const mCtx = mCanvas.getContext("2d");
  const physCanvas = $q("#lung-phys-canvas");
  const physCtx = physCanvas.getContext("2d");

  const bOff = document.createElement("canvas");
  bOff.width = sim.nx;
  bOff.height = sim.nz;
  const bOffCtx = bOff.getContext("2d");
  const bImgData = bOffCtx.createImageData(sim.nx, sim.nz);

  const mOff = document.createElement("canvas");
  mOff.width = sim.mCols;
  mOff.height = sim.nz;
  const mOffCtx = mOff.getContext("2d");
  const mImgData = mOffCtx.createImageData(sim.mCols, sim.nz);

  // Build Scenario Buttons
  const scenGrid = $q("#lung-scenario-grid");
  for (const sc of Object.values(LUNG_SCENARIOS)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lung-scen-btn";
    btn.dataset.scenario = sc.id;
    btn.dataset.tooltip = `lung_scenario_${sc.id}`;
    btn.textContent = sc.shortTitle;
    btn.addEventListener("click", () => selectScenario(sc.id));
    scenGrid.appendChild(btn);
  }

  // Accordion dropdowns for 1-screen fit + Fold/Unfold All button
  const lungDrops = [...containerEl.querySelectorAll(".lung-sidebar > details.lung-drop")];
  const foldAllBtn = $q("#lung-btn-fold-all");
  const syncLungFoldBtn = () => {
    if (!foldAllBtn) return;
    const anyClosed = lungDrops.some((d) => !d.open);
    foldAllBtn.textContent = anyClosed ? "▾ Todo" : "▸ Plegar";
  };
  for (const d of lungDrops) {
    d.addEventListener("toggle", () => {
      if (d.open) {
        for (const other of lungDrops) {
          if (other !== d && other.id !== "lung-drop-guide" && d.id !== "lung-drop-guide") {
            other.open = false;
          }
        }
      }
      syncLungFoldBtn();
    });
  }
  foldAllBtn?.addEventListener("click", () => {
    const anyClosed = lungDrops.some((d) => !d.open);
    for (const d of lungDrops) d.open = anyClosed;
    syncLungFoldBtn();
  });
  syncLungFoldBtn();

  // Build Vent Mode Buttons
  const ventRow = $q("#lung-vent-row");
  for (const vm of Object.values(VENT_MODES)) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lung-vent-btn";
    btn.dataset.vent = vm.id;
    btn.textContent = vm.short;
    btn.title = vm.desc;
    btn.addEventListener("click", () => {
      sim.setVentMode(vm.id);
      syncUi();
    });
    ventRow.appendChild(btn);
  }

  // Build 12-Zone LUS Map
  const zonesGrid = $q("#lung-zones-grid");
  LUS_12_ZONES.forEach((z, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "lung-zone-btn";
    btn.dataset.zidx = String(idx);
    btn.title = `${z.name} · ${z.lobe} (clic para cambiar puntaje 0-3)`;
    btn.addEventListener("click", () => {
      if (selectedZoneIdx === idx) {
        lusScores[idx] = (lusScores[idx] + 1) % 4;
      } else {
        selectedZoneIdx = idx;
      }
      sim.zoneGain = z.zoneGain;
      syncZonesUi();
    });
    zonesGrid.appendChild(btn);
  });

  function syncZonesUi() {
    let total = 0;
    zonesGrid.querySelectorAll(".lung-zone-btn").forEach((btn, idx) => {
      const score = lusScores[idx];
      total += score;
      btn.textContent = `${LUS_12_ZONES[idx].id}: ${score}`;
      btn.dataset.score = String(score);
      btn.classList.toggle("is-selected", idx === selectedZoneIdx);
    });
    const pill = $q("#lung-lus-total");
    let risk = "Bajo riesgo destete";
    if (total > 17) risk = "Alto riesgo fracaso (>17)";
    else if (total >= 13) risk = "Zona gris (13-17)";
    pill.textContent = `${total} / 36`;
    pill.dataset.level = total > 17 ? "high" : total >= 13 ? "mid" : "low";

    const z = LUS_12_ZONES[selectedZoneIdx];
    $q("#lung-zone-info").innerHTML =
      `<strong>${z.name}</strong> (${z.lobe}) · Ganancia deslizamiento <strong>${z.zoneGain.toFixed(1)}x</strong> · <span>${risk}</span>. <em>Clic repetido cambia puntaje (0–3).</em>`;
  }

  function selectScenario(id) {
    sim.setScenario(id);
    const sc = LUNG_SCENARIOS[id];
    sc.lusDefault.forEach((v, i) => {
      lusScores[i] = v;
    });
    $q("#lung-sl-rr").value = String(sc.rr);
    syncUi();
  }

  function syncUi() {
    const sc = LUNG_SCENARIOS[sim.scenarioId];
    const vm = VENT_MODES[sim.ventMode];

    scenGrid.querySelectorAll(".lung-scen-btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.scenario === sim.scenarioId);
    });
    ventRow.querySelectorAll(".lung-vent-btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.vent === sim.ventMode);
    });

    $q("#lung-blue-badge").textContent = sc.blueProfile;
    $q("#lung-m-meta").textContent = sc.mModeSign;
    $q("#lung-vent-desc").textContent = vm.desc;
    $q("#lung-guide-b").textContent = sc.guideB;
    $q("#lung-guide-m").textContent = sc.guideM;
    $q("#lung-guide-pitfall").textContent = sc.pitfall;

    const rrVal = sim.rrOverride ?? (sim.ventMode === "NEGATIVE_PRESSURE_DISTRESS" ? Math.max(sc.rr, 25) : sc.rr);
    $q("#lung-val-rr").textContent = `${rrVal} rpm`;
    $q("#lung-val-depth").textContent = `${sim.depthCm.toFixed(1)} cm`;
    $q("#lung-val-gain").textContent = `${Math.round(sim.gain * 100)}%`;
    $q("#lung-b-meta").textContent =
      `${sim.depthCm.toFixed(1)} cm · 5 MHz · ${sim.iBeamTrap ? "iBeam ON (TRAMPA)" : "Preset Lung (iBeam OFF)"}`;
    syncZonesUi();
  }

  // Controls listeners
  $q("#lung-btn-freeze").addEventListener("click", (e) => {
    frozen = !frozen;
    e.currentTarget.textContent = frozen ? "Reanudar" : "Pausar";
    e.currentTarget.classList.toggle("is-amber", frozen);
  });

  $q("#lung-sl-rr").addEventListener("input", (e) => {
    sim.rrOverride = Number(e.target.value);
    syncUi();
  });

  $q("#lung-sl-depth").addEventListener("input", (e) => {
    sim.setDepthCm(Number(e.target.value));
    syncUi();
  });

  $q("#lung-sl-gain").addEventListener("input", (e) => {
    sim.gain = Number(e.target.value) / 100.0;
    syncUi();
  });

  $q("#lung-chk-labels").addEventListener("change", (e) => {
    showLabels = e.target.checked;
  });

  $q("#lung-chk-ibeam").addEventListener("change", (e) => {
    sim.iBeamTrap = e.target.checked;
    syncUi();
  });

  // Drag M-mode cursor directly on B-mode canvas + Live Anatomical Hover Tooltips!
  let dragging = false;
  function updateCursor(ev) {
    const rect = bCanvas.getBoundingClientRect();
    const fracX = Math.max(0.05, Math.min(0.95, (ev.clientX - rect.left) / Math.max(1, rect.width)));
    sim.cursorCol = Math.round(fracX * (sim.nx - 1));
  }

  function buildBModeHoverInfo(ev) {
    const rect = bCanvas.getBoundingClientRect();
    const fx = (ev.clientX - rect.left) / Math.max(1, rect.width);
    const fz = (ev.clientY - rect.top) / Math.max(1, rect.height);
    const xCm = fx * sim.widthCm;
    const zCm = fz * sim.depthCm;
    const sc = LUNG_SCENARIOS[sim.scenarioId];
    const pDepth = sc.pleuralDepth;

    if (zCm < pDepth - 0.55) {
      return {
        term: `Pared Torácica (${zCm.toFixed(1)} cm)`,
        badge: "Modo B · Campo Cercano",
        summary: "Piel, tejido subcutáneo y músculos intercostales sobre las costillas.",
        screenEffect: "Capas lineales horizontales inmóviles que generan las «olas» paralelas en la parte superior del Modo M.",
      };
    }
    if (xCm < 1.15 || xCm > sim.widthCm - 1.15) {
      return {
        term: `Costilla & Sombra Acústica (${zCm.toFixed(1)} cm)`,
        badge: "Signo del Murciélago (Bat Sign)",
        summary: "La cortical ósea de la costilla refleja casi el 100% del ultrasonido proyectando una sombra negra posterior.",
        screenEffect: "Las dos costillas flanquean la línea pleural brillante como las alas de un murciélago (referencia obligatoria).",
      };
    }
    if (Math.abs(zCm - pDepth) <= 0.55) {
      const isPneumo = sim.scenarioId === "pneumothorax";
      const isAtel = sim.scenarioId === "atelectasis";
      return {
        term: `Línea Pleural (${pDepth.toFixed(1)} cm)`,
        badge: isPneumo ? "Sin Deslizamiento · Aire Pleural" : isAtel ? "Sin Sliding · Lung Pulse" : "Deslizamiento Pleural Activo",
        summary: isPneumo
          ? "En neumotórax el aire separa la pleura parietal de la visceral: la línea queda inmóvil hasta el Lung Point."
          : isAtel
          ? "Ambas pleuras siguen en contacto pero no ventilan; transmiten pequeños latidos cardíacos (Lung Pulse)."
          : "Interfase pleura parietal/visceral: el deslizamiento brillante («hormigas marchando») confirma contacto pleural.",
        screenEffect: "Arrastra la línea verde vertical por aquí para observar su huella temporal exacta en el Modo M de la derecha.",
      };
    }
    if (sim.scenarioId === "normal") {
      return {
        term: `Líneas A · Reverberación (${zCm.toFixed(1)} cm)`,
        badge: "Perfil A · Aireación Normal",
        summary: "Ecos horizontales equidistantes (múltiplos de la distancia piel-pleura) causados por rebote entre la sonda y el aire alveolar.",
        screenEffect: "Confirman pulmón bien aireado (o aire pleural si no hay deslizamiento).",
      };
    }
    if (sim.scenarioId === "edema") {
      return {
        term: `Líneas B Láser (${zCm.toFixed(1)} cm)`,
        badge: `Perfil B · ${sim.lastMetrics.bCount} líneas`,
        summary: "Artefactos verticales hiperecoicos en cola de cometa que nacen en la pleura, borran las Líneas A y se mueven con el sliding.",
        screenEffect: "Indican engrosamiento septal/líquido intersticial (edema pulmonar cardiogénico o SDRA).",
      };
    }
    if (sim.scenarioId === "pneumothorax") {
      const onAirSide = xCm >= sim.lastMetrics.xFrontCm;
      return {
        term: onAirSide ? `Zona de Neumotórax (${zCm.toFixed(1)} cm)` : `Pulmón Expandido · Antes del Lung Point (${zCm.toFixed(1)} cm)`,
        badge: onAirSide ? "Perfil A' · Código de Barras" : "Transición Lung Point (100% específico)",
        summary: onAirSide
          ? "Aire libre en cavidad pleural: abole el deslizamiento y proyecta solo reverberaciones horizontales inmóviles."
          : "En esta zona el pulmón vuelve a tocar la pared en inspiración. Mueve la línea verde justo al límite para ver el Lung Point.",
        screenEffect: onAirSide ? "En Modo M produce el Signo del Código de Barras / Estratósfera." : "En Modo M alterna Orilla de Playa con Código de Barras.",
      };
    }
    if (sim.scenarioId === "effusion") {
      const zVisc = sim.lastMetrics.zViscCm;
      if (zCm < zVisc) {
        return {
          term: `Derrame Pleural Anecoico (~${sim.lastMetrics.balikMl} mL)`,
          badge: "Signo del Cuadrado · Fórmula Balik",
          summary: "Espacio negro libre de ecos entre la pleura parietal y la pleura visceral del pulmón colapsado.",
          screenEffect: "En Modo M la aproximación inspiratoria del pulmón dibuja el Signo del Sinusoide.",
        };
      }
      return {
        term: `Pulmón Atelectásico Sumergido (${zCm.toFixed(1)} cm)`,
        badge: "Signo de la Medusa",
        summary: "Parénquima pulmonar comprimido por el líquido pleural flotando con cada ciclo respiratorio.",
        screenEffect: "Su borde superior brillante (pleura visceral) asciende y desciende rítmicamente.",
      };
    }
    if (sim.scenarioId === "pneumonia") {
      return {
        term: `Consolidación Alveolar (${zCm.toFixed(1)} cm)`,
        badge: "Perfil C · Hepatización + Shred Sign",
        summary: "Alvéolos llenos de exudado con ecogenicidad tisular parecida al hígado, puntos brillantes móviles (broncograma dinámico) y borde profundo irregular.",
        screenEffect: "El broncograma aéreo dinámico confirma neumonía permeable frente a atelectasia obstructiva.",
      };
    }
    return {
      term: `Campo Pulmonar · Lung Pulse (${zCm.toFixed(1)} cm)`,
      badge: "Atelectasia / Intubación Selectiva",
      summary: "Ausencia de ventilación sin aire interpuesto: el pulso cardíaco se transmite hasta la línea pleural.",
      screenEffect: "En Modo M verás bandas verticales rítmicas al latido cardíaco, descartando neumotórax.",
    };
  }

  function buildMModeHoverInfo(ev) {
    const rect = mCanvas.getBoundingClientRect();
    const fz = (ev.clientY - rect.top) / Math.max(1, rect.height);
    const zCm = fz * sim.depthCm;
    const sc = LUNG_SCENARIOS[sim.scenarioId];
    if (zCm < sc.pleuralDepth) {
      return {
        term: `Modo M · Pared Torácica (${zCm.toFixed(1)} cm)`,
        badge: "Líneas Paralelas («Olas»)",
        summary: "Tejidos superficiales inmóviles por encima de la línea pleural.",
        screenEffect: "Siempre se ven como trazos rectos horizontales porque la pared torácica apenas cambia de profundidad.",
      };
    }
    return {
      term: `Modo M · ${sc.mModeSign}`,
      badge: sc.blueProfile,
      summary: sc.guideM,
      screenEffect: `Corresponde en tiempo real a la columna verde que posicionaste en Modo B (${zCm.toFixed(1)} cm de profundidad).`,
    };
  }

  bCanvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    bCanvas.setPointerCapture?.(e.pointerId);
    updateCursor(e);
    window.__ecoTooltip?.hide(false);
  });
  bCanvas.addEventListener("pointermove", (e) => {
    if (dragging) {
      updateCursor(e);
      return;
    }
    if (e.pointerType !== "touch") {
      window.__ecoTooltip?.show(buildBModeHoverInfo(e), e.clientX, e.clientY, "2d", e.pointerType);
    }
  });
  bCanvas.addEventListener("pointerleave", () => {
    if (!dragging) window.__ecoTooltip?.hide(true);
  });
  bCanvas.addEventListener("pointerup", () => {
    dragging = false;
  });
  bCanvas.addEventListener("pointercancel", () => {
    dragging = false;
  });

  mCanvas.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "touch") {
      window.__ecoTooltip?.show(buildMModeHoverInfo(e), e.clientX, e.clientY, "2d", e.pointerType);
    }
  });
  mCanvas.addEventListener("pointerleave", () => {
    window.__ecoTooltip?.hide(true);
  });

  function drawBMode() {
    const d = bImgData.data;
    const total = sim.nx * sim.nz;
    for (let k = 0; k < total; k++) {
      const g = sim.bFrame[k];
      const p = k * 4;
      d[p] = g;
      d[p + 1] = g;
      d[p + 2] = g < 251 ? g + 4 : 255;
      d[p + 3] = 255;
    }
    bOffCtx.putImageData(bImgData, 0, 0);
    bCtx.imageSmoothingEnabled = true;
    bCtx.drawImage(bOff, 0, 0, bCanvas.width, bCanvas.height);

    const w = bCanvas.width;
    const h = bCanvas.height;
    const sc = LUNG_SCENARIOS[sim.scenarioId];

    // Depth scale ticks
    bCtx.fillStyle = "rgba(215, 230, 245, 0.80)";
    bCtx.font = "11px JetBrains Mono, monospace";
    for (let cm = 2; cm < sim.depthCm; cm += 2) {
      const y = (cm / sim.depthCm) * h;
      bCtx.fillRect(w - 8, y, 8, 1);
      bCtx.fillText(`${cm}cm`, w - 38, y + 3);
    }

    // Focus green triangle at pleural depth
    const fy = (sc.pleuralDepth / sim.depthCm) * h;
    bCtx.fillStyle = "#00e676";
    bCtx.beginPath();
    bCtx.moveTo(4, fy);
    bCtx.lineTo(12, fy - 4.5);
    bCtx.lineTo(12, fy + 4.5);
    bCtx.closePath();
    bCtx.fill();

    // Draggable M-Mode cursor
    const cx = (sim.cursorCol / (sim.nx - 1)) * w;
    bCtx.save();
    bCtx.strokeStyle = "#00e676";
    bCtx.lineWidth = 1.6;
    bCtx.setLineDash([6, 4]);
    bCtx.beginPath();
    bCtx.moveTo(cx, 0);
    bCtx.lineTo(cx, h);
    bCtx.stroke();
    bCtx.restore();

    if (showLabels) {
      bCtx.font = "600 11px Inter, system-ui, sans-serif";
      const tag = (text, x, y, color = "#e2f5ee") => {
        const pad = 4;
        const tw = bCtx.measureText(text).width;
        bCtx.fillStyle = "rgba(10, 16, 22, 0.72)";
        bCtx.fillRect(x - pad, y - 11, tw + pad * 2, 15);
        bCtx.fillStyle = color;
        bCtx.fillText(text, x, y);
      };

      tag("Costilla (sombra)", 18, Math.max(26, fy - 14), "#fbbf24");
      tag("Línea Pleural", w * 0.42, Math.max(28, fy - 8), "#49d8be");

      if (sim.scenarioId === "normal") {
        if (4.4 < sim.depthCm) tag("Línea A (2x)", w * 0.42, (4.4 / sim.depthCm) * h - 6, "#cbd5e1");
        if (6.6 < sim.depthCm) tag("Línea A (3x)", w * 0.42, (6.6 / sim.depthCm) * h - 6, "#cbd5e1");
      } else if (sim.scenarioId === "edema") {
        tag("Líneas B móviles (borran Líneas A)", w * 0.25, h * 0.72, "#38bdf8");
      } else if (sim.scenarioId === "pneumothorax") {
        const lx = Math.max(20, Math.min(w - 110, (sim.lastMetrics.xFrontCm / sim.widthCm) * w));
        tag("Lung Point →", lx - 28, fy + 22, "#fb7185");
      } else if (sim.scenarioId === "effusion") {
        const vy = (sim.lastMetrics.zViscCm / sim.depthCm) * h;
        tag(`Derrame anecoico (~${sim.lastMetrics.balikMl} mL)`, w * 0.26, (fy + vy) * 0.5 + 4, "#38bdf8");
        tag("Pleura visceral (Sinusoide)", w * 0.30, vy + 16, "#49d8be");
      } else if (sim.scenarioId === "pneumonia") {
        tag("Hepatización + Broncograma dinámico", w * 0.22, (4.0 / sim.depthCm) * h, "#fbbf24");
        tag("Shred Sign", w * 0.38, Math.min(h - 14, (6.1 / sim.depthCm) * h), "#fb7185");
      } else if (sim.scenarioId === "atelectasis") {
        tag("Sin sliding · Lung Pulse cardíaco", w * 0.25, fy + 26, "#f59e0b");
      }
    }
  }

  function drawMMode() {
    const d = mImgData.data;
    const total = sim.mCols * sim.nz;
    for (let k = 0; k < total; k++) {
      const g = sim.mBuffer[k];
      const p = k * 4;
      d[p] = g;
      d[p + 1] = g;
      d[p + 2] = g < 251 ? g + 4 : 255;
      d[p + 3] = 255;
    }
    mOffCtx.putImageData(mImgData, 0, 0);
    mCtx.imageSmoothingEnabled = false;
    mCtx.drawImage(mOff, 0, 0, mCanvas.width, mCanvas.height);

    const sc = LUNG_SCENARIOS[sim.scenarioId];
    const py = (sc.pleuralDepth / sim.depthCm) * mCanvas.height;
    mCtx.fillStyle = "rgba(0, 230, 118, 0.88)";
    mCtx.fillRect(0, py - 1, 10, 2);

    if (showLabels) {
      mCtx.font = "600 11px Inter, system-ui, sans-serif";
      mCtx.fillStyle = "rgba(10, 16, 22, 0.72)";
      mCtx.fillRect(14, 10, 138, 16);
      mCtx.fillStyle = "#cbd5e1";
      mCtx.fillText("Pared inmóvil (olas)", 18, 22);

      mCtx.fillStyle = "rgba(10, 16, 22, 0.72)";
      mCtx.fillRect(14, Math.min(mCanvas.height - 24, py + 12), 235, 16);
      mCtx.fillStyle = "#49d8be";
      mCtx.fillText(sc.mModeSign, 18, Math.min(mCanvas.height - 12, py + 24));
    }
  }

  function drawPhysiology() {
    const cs = getComputedStyle(document.documentElement);
    const bg = cs.getPropertyValue("--surface-inset").trim() || "#14181f";
    const border = cs.getPropertyValue("--border").trim() || "rgba(255,255,255,0.12)";
    const textDim = cs.getPropertyValue("--text-muted").trim() || "#9aa6b2";

    const w = physCanvas.width;
    const h = physCanvas.height;
    physCtx.clearRect(0, 0, w, h);
    physCtx.fillStyle = bg;
    physCtx.fillRect(0, 0, w, h);

    physCtx.strokeStyle = border;
    physCtx.lineWidth = 1;
    for (let r = 1; r <= 3; r++) {
      const y = (r / 4) * h;
      physCtx.beginPath();
      physCtx.moveTo(0, y);
      physCtx.lineTo(w, y);
      physCtx.stroke();
    }

    const plotSeries = (arr, minV, maxV, color) => {
      physCtx.strokeStyle = color;
      physCtx.lineWidth = 2.2;
      physCtx.beginPath();
      for (let i = 0; i < sim.physLen; i++) {
        const idx = (sim.histHead + i) % sim.physLen;
        const x = (i / (sim.physLen - 1)) * w;
        const norm = (arr[idx] - minV) / (maxV - minV);
        const y = h - 8 - Math.max(0, Math.min(1, norm)) * (h - 16);
        if (i === 0) physCtx.moveTo(x, y);
        else physCtx.lineTo(x, y);
      }
      physCtx.stroke();
    };

    plotSeries(sim.histPpl, -26, 8, "#00c8e8");
    plotSeries(sim.histVol, 0, 1400, "#22c55e");
    plotSeries(sim.histIvc, 4, 26, "#f59e0b");

    physCtx.fillStyle = textDim;
    physCtx.font = "11px JetBrains Mono, monospace";
    physCtx.fillText("P_pl [-26..+8 cmH2O]", 8, 15);
    physCtx.fillText("Barrido en tiempo real →", w - 162, 15);
  }

  function updateMetricsStrip() {
    const r = sim.lastResp;
    const m = sim.lastMetrics;
    if (!r) return;
    $q("#lung-m-ppl").textContent = `${r.pPl.toFixed(1)} cmH2O`;
    $q("#lung-m-ptp").textContent = `${r.pTp >= 0 ? "+" : ""}${r.pTp.toFixed(1)} cmH2O`;
    $q("#lung-m-vol").textContent = `${Math.round(r.volumeMl)} mL`;
    $q("#lung-m-ivc").textContent = `${r.ivcMm.toFixed(1)} mm`;
    $q("#lung-m-tfdi").textContent = `${Math.round(r.tfdiPct)}%`;
    $q("#lung-m-blines").textContent = `${m.bCount} (${m.bAreaPct.toFixed(0)}%)`;
  }

  function tick(ts) {
    if (!active) return;
    const dt = Math.min(0.038, Math.max(0.008, (ts - lastTs) / 1000));
    lastTs = ts;

    if (!frozen) {
      sim.step(dt);
      drawBMode();
      drawMMode();
      drawPhysiology();
      if (++uiTick % 4 === 0) updateMetricsStrip();
    } else {
      drawBMode();
      drawMMode();
    }
    rafId = requestAnimationFrame(tick);
  }

  syncUi();

  return {
    setActive(isOn) {
      active = Boolean(isOn);
      containerEl.hidden = !active;
      if (active) {
        lastTs = performance.now();
        drawBMode();
        drawMMode();
        drawPhysiology();
        updateMetricsStrip();
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(rafId);
      }
    },
    selectScenario,
  };
}

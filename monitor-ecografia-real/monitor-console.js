/**
 * Portable Clinical Ultrasound Monitor Console Controller (`monitor-ecografia-real/`).
 *
 * Manages real ultrasound machine controls:
 *   - Gain, Depth, 3-Band TGC (Near / Mid / Far), Dynamic Range (35-80 dB), Focus (cm)
 *   - Marker Orientation (LEFT / RIGHT), Freeze, Smart Labels
 *   - Clinical Chroma / Tint LUTs (Gray, Ámbar/Sepia, Ice Blue, Vascular Gold)
 *   - Color Doppler BART (Red Toward / Blue Away + Systolic Aliasing & Venous Compression Cutoff)
 *   - Interactive drag on the Focus Carat (◁) directly on the right depth ruler
 *
 * Zero dependencies on Eco Corazón — mounts into any container element with `#canvas-2d`.
 */

import {
  CHROMA_PRESETS,
  clamp,
  getTransducerProfile,
} from "./acoustic-physics.mjs?v=20261220c";
import { BModeUltrasoundEngine } from "./bmode-engine.mjs?v=20261220c";
import {
  TE7_PRESET_LIST,
  getTe7Preset,
} from "./mecanicas/01-telemetria-te7-mi-ti/te7-telemetry-engine.mjs?v=20261220c";
import {
  createFlatTgc8,
  tgc8To3Band,
} from "./mecanicas/03-tgc8-itouch-filtros/tgc8-itouch-filters.mjs?v=20261220c";
import { DOPPLER_SCENARIO_LIST } from "./mecanicas/05-doppler-espectral-pw-cw/spectral-doppler-engine.mjs?v=20261220c";

export const DEFAULT_CONSOLE_SETTINGS = {
  markerSide: "left",
  gain: 1.0,
  depthCm: 5.5,
  isFrozen: false,
  showLabels: true,
  labelMode: "margin", // "margin" (outer black margins) | "hover" (clean B-mode, pointer/pin only) | "off"
  tgcNear: 1.0,
  tgcMid: 1.0,
  tgcFar: 1.0,
  dynamicRangeDb: 55,
  focusRatio: 0.44, // stored as ratio 0.12..0.88 of depthCm so it adapts naturally on Depth changes
  focusCm: 2.4,
  chroma: "gray",
  colorDoppler: false,
  tourniquet: false,
  showCenterLine: true,
  quality: "hd", // "standard" | "hd" | "ultra"
  proOpen: false,
  // Flags modulares (activables/desactivables desde Personalizar)
  mechTelemetry: true,
  mechEcgCine: true,
  mechTgc8Filters: true,
  mechMMode: true,
  // Mecánica 01: Telemetría TE7 & Presets
  te7Preset: "vascular",
  acousticPowerPct: 90,
  // Mecánica 03: TGC 8 bandas + Filtros TE7
  tgcMode: "8band", // "3band" | "8band"
  tgc8Bands: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
  harmonicPSH: false,
  iBeamLevel: 0,
  iClearLevel: 2,
  persistenceLevel: 1,
  // Mecánica 04: Modo M + Free Xros M
  mModeActive: false,
  mModeFreeXros: false,
  mModeAngleDeg: 0,
  mModeCursorX: 0.5,
  mModeSweepMmS: 50,
  mModeSplit: "1:1",
  // Mecánica 05: Doppler Espectral PW / HPRF / CW en tiempo real con Gate móvil 2D/3D
  pwActive: false,
  pwMode: "PW", // "PW" | "CW"
  pwGateAngleDeg: 1.5,
  pwGateDepthCm: 16.5,
  pwGateLatNorm: 0.0,
  pwSvGateMm: 4.0,
  pwScaleCms: 100,
  pwBaselineShift: 0.28,
  pwSweepMmS: 100,
  pwWallFilterHz: 120,
  pwGain: 1.0,
  pwInvert: false,
  pwAutoTrace: true,
  pwSplit: "1:1",
  pwScenario: "normal",
  pwAudioEnabled: false,
};

export class UltrasoundMonitorConsole {
  constructor({
    canvas,
    controlsHost,
    initialSettings = {},
    onChange = null,
    onPinsChange = null,
    onRequestRender = null,
  }) {
    this.canvas = canvas;
    this.controlsHost = controlsHost;
    this.onChange = onChange;
    this.onPinsChange = onPinsChange;
    this.onRequestRender = onRequestRender;
    this.engine = new BModeUltrasoundEngine(canvas);

    this.settings = {
      ...DEFAULT_CONSOLE_SETTINGS,
      ...initialSettings,
      tgc8Bands: Array.isArray(initialSettings.tgc8Bands)
        ? [...initialSettings.tgc8Bands]
        : createFlatTgc8(),
    };
    if (!initialSettings.labelMode) {
      this.settings.labelMode = this.settings.showLabels ? "margin" : "off";
    }
    this.pinnedIds = new Set();
    this._minDepthCm = 3.5;
    this._maxDepthCm = 10.0;
    this._draggingFocus = false;
    this._draggingGate = false;
    this._hoveringGate = false;
    this._justDraggedGate = false;
    this._lastPose = null;
    this._lastSectorType = "linear";
    this._lastRenderResult = null;
    this._tgc8Drawing = false;
    this._lockTimer = null;
    this._lockRemainSec = 0;
    this._cinePlayTimer = null;
    this._els = {};

    if (this.controlsHost) {
      this._buildConsoleDom();
      this._bindControlEvents();
    }
    this._bindCanvasFocusDrag();
    this.syncUi();
  }

  _buildConsoleDom() {
    this.controlsHost.classList.add("usm-console");
    this.controlsHost.innerHTML = `
      <div class="usm-lock-overlay" id="usm-lock-overlay" hidden>
        <div class="usm-lock-card">
          <strong>🔒 Pantalla Bloqueada (Desinfección TE7)</strong>
          <span id="usm-lock-countdown">10 s</span>
          <small>Toca la superficie con toallita desinfectante sin alterar parámetros</small>
        </div>
      </div>

      <div class="usm-cine-bar" id="usm-cine-bar" data-tooltip="te7_cine" hidden>
        <button id="btn-usm-cine-prev" type="button" class="usm-mini-btn" title="Cuadro anterior">◀</button>
        <button id="btn-usm-cine-play" type="button" class="usm-mini-btn" title="Reproducir / Pausar Cine Loop">▶</button>
        <input id="sl-usm-cine" type="range" min="0" max="1" step="1" value="0" />
        <button id="btn-usm-cine-next" type="button" class="usm-mini-btn" title="Cuadro siguiente">▶|</button>
        <span id="val-usm-cine" class="usm-cine-counter">0/0</span>
      </div>

      <div class="usm-pro-drawer" id="usm-pro-drawer" hidden>
        <!-- MECÁNICA 01: PRESETS CLÍNICOS MINDRAY TE7 + POWER % -->
        <details class="usm-drop" id="usm-te7-presets-box" open>
          <summary class="usm-drop-sum" data-tooltip="te7_presets">
            <span>Presets Mindray TE7</span>
            <span id="val-usm-power-badge" class="usm-power-badge">Power 90%</span>
          </summary>
          <div class="usm-drop-body">
            <div class="usm-preset-pills" role="group" aria-label="Presets clínicos Mindray TE7" data-tooltip="te7_presets">
              ${TE7_PRESET_LIST.map(
                (p) =>
                  `<button type="button" class="usm-preset-btn" data-te7-preset="${p.id}" data-tooltip="te7_presets" title="${p.label}: ${p.note}">${p.shortLabel}</button>`
              ).join("")}
            </div>
            <div class="usm-tgc-row usm-power-row" data-tooltip="te7_power">
              <span>Power</span>
              <input id="sl-usm-power" type="range" min="5" max="100" step="1" value="90" />
              <em id="val-usm-power">90%</em>
            </div>
          </div>
        </details>

        <!-- TGC 8 BANDAS / DR / FOCUS / CHROMA -->
        <details class="usm-drop" id="usm-tgc-drop">
          <summary class="usm-drop-sum" data-tooltip="te7_tgc_mode">
            <span id="usm-tgc-title">TGC 8 Bandas · DR · Focus · Chroma</span>
            <span class="usm-drop-tag">B-Mode</span>
          </summary>
          <div class="usm-drop-body">
            <div class="usm-pro-grid">
              <div class="usm-tgc-box" data-tooltip="ctrl_tgc">
                <div class="usm-section-head">
                  <strong>Curva TGC</strong>
                  <div class="usm-tgc-head-btns">
                    <button id="btn-usm-tgc-mode" type="button" class="usm-mini-btn" data-tooltip="te7_tgc_mode" title="Alternar entre TGC 8 bandas Mindray TE7 y 3 bandas clásico">3B/8B</button>
                    <button id="btn-usm-tgc-flat" type="button" class="usm-mini-btn" data-tooltip="ctrl_tgc" title="Restaurar TGC plano">Flat</button>
                  </div>
                </div>
                <div class="usm-tgc-rows" id="usm-tgc3-rows">
                  <label class="usm-tgc-row">
                    <span>Near</span>
                    <input id="sl-usm-tgc-near" type="range" min="45" max="165" step="2" value="100" />
                    <em id="val-usm-tgc-near">0 dB</em>
                  </label>
                  <label class="usm-tgc-row">
                    <span>Mid</span>
                    <input id="sl-usm-tgc-mid" type="range" min="45" max="165" step="2" value="100" />
                    <em id="val-usm-tgc-mid">0 dB</em>
                  </label>
                  <label class="usm-tgc-row">
                    <span>Far</span>
                    <input id="sl-usm-tgc-far" type="range" min="45" max="165" step="2" value="100" />
                    <em id="val-usm-tgc-far">0 dB</em>
                  </label>
                </div>
                <div class="usm-tgc8-rows" id="usm-tgc8-rows" data-tooltip="te7_tgc_mode" title="Arrastra verticalmente con un dedo para dibujar la curva de 8 bandas">
                  ${Array.from({ length: 8 }, (_, idx) => `
                    <label class="usm-tgc-row usm-tgc8-row" data-tgc8-band="${idx}">
                      <span>Z${idx + 1}</span>
                      <input id="sl-usm-tgc8-${idx}" data-tgc8-idx="${idx}" type="range" min="45" max="165" step="2" value="100" />
                      <em id="val-usm-tgc8-${idx}">0</em>
                    </label>
                  `).join("")}
                </div>
              </div>

              <div class="usm-dr-focus-box">
                <div class="usm-knob-compact" data-tooltip="ctrl_dr">
                  <div class="usm-knob-head"><strong>Dyn. Range</strong><span id="val-usm-dr">55 dB</span></div>
                  <input id="sl-usm-dr" type="range" min="35" max="85" step="1" value="55" />
                </div>
                <div class="usm-knob-compact" data-tooltip="ctrl_focus">
                  <div class="usm-knob-head"><strong>Focus ◁</strong><span id="val-usm-focus">2.4 cm</span></div>
                  <input id="sl-usm-focus" type="range" min="0.6" max="5.0" step="0.1" value="2.4" class="range-amber" />
                </div>
                <div class="usm-chroma-box" data-tooltip="ctrl_chroma">
                  <div class="usm-section-head"><strong>Chroma / Tint</strong></div>
                  <div class="usm-chroma-pills" role="group" aria-label="Mapa de color ecográfico">
                    ${CHROMA_PRESETS.map(
                      (p) =>
                        `<button type="button" class="usm-chroma-btn" data-chroma="${p.id}" data-tooltip="ctrl_chroma" title="${p.desc}"><i class="usm-swatch usm-sw-${p.id}"></i>${p.shortLabel}</button>`
                    ).join("")}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </details>

        <!-- MECÁNICA 03: FILTROS MINDRAY TE7 (PSH, iBeam, iClear, Persistence, Lock 10s) -->
        <details class="usm-drop" id="usm-te7-filters-box">
          <summary class="usm-drop-sum" data-tooltip="te7_filters">
            <span>Filtros TE7 (PSH · iClear · iBeam · Persist)</span>
            <span class="usm-drop-tag">Filtros</span>
          </summary>
          <div class="usm-drop-body">
            <div class="usm-section-head">
              <strong>Procesado de imagen</strong>
              <div class="usm-tgc-head-btns">
                <button id="btn-usm-psh" type="button" class="usm-mini-btn" data-tooltip="te7_psh" title="Armónicos de Inversión de Fase (PSH): limpia campo cercano y mejora contraste">PSH</button>
                <button id="btn-usm-lock10" type="button" class="usm-mini-btn" data-tooltip="te7_lock10" title="Bloqueo táctil de 10 segundos para desinfección">🔒 10s</button>
              </div>
            </div>
            <div class="usm-filters-grid">
              <label class="usm-tgc-row" data-tooltip="te7_iclear">
                <span>iClear</span>
                <input id="sl-usm-iclear" type="range" min="0" max="7" step="1" value="2" />
                <em id="val-usm-iclear">2</em>
              </label>
              <label class="usm-tgc-row" data-tooltip="te7_ibeam">
                <span>iBeam</span>
                <input id="sl-usm-ibeam" type="range" min="0" max="3" step="1" value="0" />
                <em id="val-usm-ibeam">0</em>
              </label>
              <label class="usm-tgc-row" data-tooltip="te7_persist">
                <span>Persist</span>
                <input id="sl-usm-persist" type="range" min="0" max="7" step="1" value="1" />
                <em id="val-usm-persist">1</em>
              </label>
            </div>
          </div>
        </details>

        <!-- MECÁNICA 04: CONTROLES MODO M & FREE XROS M (0-360°) -->
        <details class="usm-drop" id="usm-mmode-box">
          <summary class="usm-drop-sum" data-tooltip="te7_mmode">
            <span>Modo M &amp; Free Xros M (0–360°)</span>
            <span class="usm-drop-tag">Modo M</span>
          </summary>
          <div class="usm-drop-body">
            <div class="usm-section-head">
              <strong>Cursor anatómico M</strong>
              <div class="usm-tgc-head-btns">
                <button id="btn-usm-freexros" type="button" class="usm-mini-btn" data-tooltip="te7_freexros" title="Rotación libre 0-360° (TAPSE / MAPSE / VI oblicuo)">Free Xros</button>
                <button id="btn-usm-mmode-clear" type="button" class="usm-mini-btn" data-tooltip="te7_mmode" title="Limpiar barrido Modo M">Clear</button>
              </div>
            </div>
            <div class="usm-filters-grid">
              <label class="usm-tgc-row" data-tooltip="te7_mmode">
                <span>Pos X</span>
                <input id="sl-usm-mx" type="range" min="15" max="85" step="1" value="50" />
                <em id="val-usm-mx">50%</em>
              </label>
              <label class="usm-tgc-row" id="usm-mangle-row" data-tooltip="te7_freexros">
                <span>Áng.</span>
                <input id="sl-usm-mangle" type="range" min="0" max="360" step="2" value="0" />
                <em id="val-usm-mangle">0°</em>
              </label>
            </div>
            <div class="usm-mmode-pills-row">
              <div class="usm-quality-pills" role="group" aria-label="Velocidad de barrido Modo M" data-tooltip="te7_msweep">
                <button type="button" class="usm-sweep-btn" data-msweep="25">25</button>
                <button type="button" class="usm-sweep-btn is-active" data-msweep="50">50</button>
                <button type="button" class="usm-sweep-btn" data-msweep="100">100</button>
                <button type="button" class="usm-sweep-btn" data-msweep="150">150</button>
              </div>
              <div class="usm-quality-pills" role="group" aria-label="Proporción Split B+M" data-tooltip="te7_msplit">
                <button type="button" class="usm-split-btn" data-msplit="2:1">2:1</button>
                <button type="button" class="usm-split-btn is-active" data-msplit="1:1">1:1</button>
                <button type="button" class="usm-split-btn" data-msplit="1:2">1:2</button>
              </div>
            </div>
          </div>
        </details>

        <!-- MECÁNICA 05: DOPPLER ESPECTRAL PW / HPRF / CW EN TIEMPO REAL CON GATE MÓVIL 2D/3D -->
        <details class="usm-drop" id="usm-pw-box">
          <summary class="usm-drop-sum" data-tooltip="te7_pw">
            <span>Doppler Espectral PW / CW (Gate Móvil 2D)</span>
            <span class="usm-drop-tag">PW/CW</span>
          </summary>
          <div class="usm-drop-body">
            <div class="usm-section-head">
              <strong>Controles espectrales</strong>
              <div class="usm-tgc-head-btns">
                <button id="btn-usm-pw-mode" type="button" class="usm-mini-btn is-active" data-tooltip="te7_pw" title="Alternar entre Doppler Pulsado (PW) y Continuo (CW sin aliasing)">PW/CW</button>
                <button id="btn-usm-pw-snap" type="button" class="usm-mini-btn" data-tooltip="te7_pw_snap" title="Colocar Gate automáticamente a -5 mm del plano valvular aórtico (TSVI óptimo)">🎯 TSVI</button>
                <button id="btn-usm-pw-invert" type="button" class="usm-mini-btn" data-tooltip="te7_pw_base" title="Invertir polaridad del espectro">Inv</button>
                <button id="btn-usm-pw-audio" type="button" class="usm-mini-btn" data-tooltip="te7_pw_audio" title="Activar/Silenciar audio Doppler estéreo en tiempo real">🔇</button>
              </div>
            </div>
            <div class="usm-filters-grid">
              <label class="usm-tgc-row" data-tooltip="te7_pw">
                <span>Áng.</span>
                <input id="sl-usm-pw-ang" type="range" min="-36" max="36" step="0.5" value="1.5" />
                <em id="val-usm-pw-ang">1.5°</em>
              </label>
              <label class="usm-tgc-row" data-tooltip="te7_pw">
                <span>Prof.</span>
                <input id="sl-usm-pw-dep" type="range" min="2.5" max="22" step="0.1" value="16.5" />
                <em id="val-usm-pw-dep">16.5cm</em>
              </label>
              <label class="usm-tgc-row" data-tooltip="te7_pw_sv">
                <span>Gate</span>
                <input id="sl-usm-pw-sv" type="range" min="2" max="12" step="1" value="4" />
                <em id="val-usm-pw-sv">4 mm</em>
              </label>
              <label class="usm-tgc-row" data-tooltip="te7_pw_scale">
                <span>Scale</span>
                <input id="sl-usm-pw-scale" type="range" min="50" max="440" step="10" value="140" />
                <em id="val-usm-pw-scale">140</em>
              </label>
              <label class="usm-tgc-row" data-tooltip="te7_pw_base">
                <span>Base</span>
                <input id="sl-usm-pw-base" type="range" min="-40" max="40" step="2" value="25" />
                <em id="val-usm-pw-base">+25%</em>
              </label>
              <label class="usm-tgc-row" data-tooltip="te7_pw_wf">
                <span>WF</span>
                <input id="sl-usm-pw-wf" type="range" min="40" max="400" step="20" value="120" />
                <em id="val-usm-pw-wf">120Hz</em>
              </label>
            </div>
            <div class="usm-mmode-pills-row">
              <div class="usm-quality-pills" role="group" aria-label="Barrido PW/CW" data-tooltip="te7_msweep">
                <button type="button" class="usm-pwsweep-btn" data-pwsweep="25">25</button>
                <button type="button" class="usm-pwsweep-btn" data-pwsweep="50">50</button>
                <button type="button" class="usm-pwsweep-btn is-active" data-pwsweep="100">100</button>
              </div>
              <div class="usm-quality-pills" role="group" aria-label="Split B+PW" data-tooltip="te7_msplit">
                <button type="button" class="usm-pwsplit-btn" data-pwsplit="2:1">2:1</button>
                <button type="button" class="usm-pwsplit-btn is-active" data-pwsplit="1:1">1:1</button>
                <button type="button" class="usm-pwsplit-btn" data-pwsplit="1:2">1:2</button>
              </div>
            </div>
            <div class="usm-preset-pills usm-pw-scenarios" role="group" aria-label="Escenario hemodinámico Doppler" data-tooltip="te7_pw_scenarios">
              ${DOPPLER_SCENARIO_LIST.map(
                (sc) =>
                  `<button type="button" class="usm-pwscen-btn" data-pwscen="${sc.id}" data-tooltip="te7_pw_scenarios" title="${sc.shortDesc}">${sc.label}</button>`
              ).join("")}
            </div>
          </div>
        </details>

        <!-- CALIDAD & TORNIQUETE -->
        <details class="usm-drop" id="usm-qual-drop">
          <summary class="usm-drop-sum" data-tooltip="ctrl_quality">
            <span>Calidad Escaneo &amp; Torniquete Venoso</span>
            <span class="usm-drop-tag">HD</span>
          </summary>
          <div class="usm-drop-body">
            <div class="usm-quality-row" data-tooltip="ctrl_quality">
              <span class="usm-quality-label">Calidad Escaneo</span>
              <div class="usm-quality-pills" role="group" aria-label="Calidad B-Mode">
                <button type="button" class="usm-qual-btn" data-quality="standard" title="Estándar (máx. FPS en tablets)">Std</button>
                <button type="button" class="usm-qual-btn is-active" data-quality="hd" title="Alta Definición clínica (recomendado)">HD</button>
                <button type="button" class="usm-qual-btn" data-quality="ultra" title="Ultra HD para monitor XL y 2.ª Pantalla">Ultra</button>
              </div>
            </div>
            <div class="usm-quality-row" data-tooltip="ctrl_tourniquet">
              <span class="usm-quality-label">Torniquete Venoso</span>
              <div class="usm-tourniquet-pills" role="group" aria-label="Torniquete venoso para acceso IV">
                <button type="button" class="usm-tourn-btn is-active" data-tourniquet="off" title="Presión venosa basal (~8 mmHg): venas superficiales colapsan con presión suave">Sin</button>
                <button type="button" class="usm-tourn-btn" data-tourniquet="on" title="Torniquete venoso (~45 mmHg): dilata venas superficiales +25–35% y aumenta resistencia al colapso">Activo</button>
              </div>
            </div>
          </div>
        </details>

        <div class="usm-telemetry-bar" id="usm-telemetry-bar" data-tooltip="te7_telemetry">
          Linear 11.0 MHz · PSF 0.18×0.52 mm · PRF 14.0 kHz · MI 0.72
        </div>
      </div>

      <!-- Barra rápida en vivo para mover/ajustar Doppler Pulsado (PW/CW) sin abrir Pro -->
      <div class="usm-pw-quickbar" id="usm-pw-quickbar" hidden>
        <div class="usm-pw-qgroup">
          <button id="btn-pwq-pw" type="button" class="usm-mini-btn is-active" data-tooltip="coach_pw" title="Doppler Pulsado (PW · selección espacial exacta)">PW</button>
          <button id="btn-pwq-cw" type="button" class="usm-mini-btn" data-tooltip="coach_cw" title="Doppler Continuo (CW · sin aliasing para altas velocidades)">CW</button>
        </div>
        <button id="btn-pwq-snap" type="button" class="usm-mini-btn usm-pwq-snap" data-tooltip="te7_pw_snap" title="Colocar Gate móvil a -5 mm de la válvula aórtica (TSVI óptimo)">🎯 TSVI</button>
        <button id="btn-pwq-sv" type="button" class="usm-mini-btn" data-tooltip="te7_pw_sv" title="Cambiar ancho de Gate SV (3 / 4 / 8 / 12 mm -> ventana hueca vs ensanchamiento)">SV 4mm</button>
        <button id="btn-pwq-scale-dn" type="button" class="usm-mini-btn" data-tooltip="te7_pw_scale" title="Bajar escala PRF (cm/s)">PRF−</button>
        <button id="btn-pwq-scale-up" type="button" class="usm-mini-btn" data-tooltip="te7_pw_scale" title="Subir escala PRF (cm/s)">PRF+</button>
        <button id="btn-pwq-base" type="button" class="usm-mini-btn" data-tooltip="te7_pw_base" title="Desplazar línea de base (Arriba / Centro / Abajo)">Base</button>
        <button id="btn-pwq-audio" type="button" class="usm-mini-btn" data-tooltip="te7_pw_audio" title="Audio Doppler estéreo en vivo">🔇</button>
        <span class="usm-pwq-hint" id="usm-pwq-hint" data-tooltip="te7_pw">Arrastra [=] en 2D</span>
      </div>

      <div class="monitor-row usm-main-row">
        <div class="segmented usm-marker-seg" data-tooltip="ctrl_marker_side">
          <button id="btn-marker-left" type="button" class="is-amber" title="Notch a la izquierda (Vascular / General)">L</button>
          <button id="btn-marker-right" type="button" title="Notch a la derecha (Cardiología)">R</button>
        </div>
        <button id="btn-usm-centerline" type="button" class="btn-sm usm-centerline-btn is-center-on" data-tooltip="probe_centerline" title="Mostrar/Ocultar línea central de orientación para centrar la imagen (Transductor 3D + Haz + Monitor 2D)">┼ Eje</button>
        <button id="btn-usm-mmode" type="button" class="btn-sm usm-mmode-btn" data-tooltip="te7_mmode" title="Activar/Desactivar Modo M / Free Xros M (Split B + M en tiempo real)">M</button>
        <button id="btn-usm-pw" type="button" class="btn-sm usm-pw-btn" data-tooltip="te7_pw" title="Activar/Desactivar Doppler Pulsado (PW/CW) en tiempo real con Gate [=] móvil sobre el 2D">PW</button>
        <button id="btn-usm-doppler" type="button" class="btn-sm usm-doppler-btn" data-tooltip="ctrl_doppler" title="Activar Color Doppler BART (Rojo arterial pulsátil / Azul venoso colapsable)">Color</button>
        <button id="btn-usm-itouch" type="button" class="btn-sm usm-itouch-btn" data-tooltip="te7_itouch" title="Mindray iTouch: auto-optimiza Ganancia B, TGC 8 bandas y Escala/Base en PW">iTouch</button>
        <button id="btn-usm-chroma" type="button" class="btn-sm usm-tint-cycle" data-tooltip="ctrl_chroma" title="Cambiar mapa Chroma/Tint (Gray · Ámbar · Ice · Gold)">Gray</button>
        <button id="btn-freeze" type="button" class="btn-sm" data-tooltip="ctrl_freeze">Freeze</button>
        <button id="btn-usm-labels" type="button" class="btn-sm is-active" data-tooltip="ctrl_labels_mode" title="Cambiar etiquetas 2D: Márgenes (fuera de imagen) → Puntero (solo al señalar/tocar) → Sin Etiq.">Márgenes</button>
        <button id="btn-usm-pro" type="button" class="btn-sm usm-pro-toggle" data-tooltip="te7_presets" title="Abrir/Cerrar Consola Ecográfica Pro (Presets TE7 · TGC 8 bandas · PSH/iClear/iBeam · Modo M · PW/CW · Focus · Chroma · Torniquete)">⚙ Pro</button>
      </div>

      <div class="knob-pair usm-knob-pair">
        <div class="knob-box" data-tooltip="ctrl_gain">
          <div class="knob-head"><strong>Gain</strong><span id="val-gain">100%</span></div>
          <input id="sl-gain" type="range" min="35" max="165" step="1" value="100" />
        </div>
        <div class="knob-box" data-tooltip="ctrl_depth">
          <div class="knob-head"><strong>Depth</strong><span id="val-depth">5.5 cm</span></div>
          <input id="sl-depth" type="range" min="3.5" max="10" step="0.5" value="5.5" />
        </div>
      </div>
    `;

    const q = (sel) => this.controlsHost.querySelector(sel);
    this._els = {
      lockOverlay: q("#usm-lock-overlay"),
      lockCountdown: q("#usm-lock-countdown"),
      cineBar: q("#usm-cine-bar"),
      cinePrevBtn: q("#btn-usm-cine-prev"),
      cinePlayBtn: q("#btn-usm-cine-play"),
      cineNextBtn: q("#btn-usm-cine-next"),
      cineSl: q("#sl-usm-cine"),
      cineVal: q("#val-usm-cine"),
      proDrawer: q("#usm-pro-drawer"),
      proToggle: q("#btn-usm-pro"),
      te7PresetsBox: q("#usm-te7-presets-box"),
      presetBtns: Array.from(this.controlsHost.querySelectorAll("[data-te7-preset]")),
      powerSl: q("#sl-usm-power"),
      powerVal: q("#val-usm-power"),
      powerBadge: q("#val-usm-power-badge"),
      markerLeft: q("#btn-marker-left"),
      markerRight: q("#btn-marker-right"),
      centerLineBtn: q("#btn-usm-centerline"),
      mModeBtn: q("#btn-usm-mmode"),
      pwBtn: q("#btn-usm-pw"),
      dopplerBtn: q("#btn-usm-doppler"),
      iTouchBtn: q("#btn-usm-itouch"),
      chromaCycleBtn: q("#btn-usm-chroma"),
      freezeBtn: q("#btn-freeze"),
      labelsModeBtn: q("#btn-usm-labels"),
      gainSl: q("#sl-gain"),
      gainVal: q("#val-gain"),
      depthSl: q("#sl-depth"),
      depthVal: q("#val-depth"),
      tgcTitle: q("#usm-tgc-title"),
      tgcModeBtn: q("#btn-usm-tgc-mode"),
      tgc3Rows: q("#usm-tgc3-rows"),
      tgc8Rows: q("#usm-tgc8-rows"),
      tgc8Sliders: Array.from({ length: 8 }, (_, i) => q(`#sl-usm-tgc8-${i}`)),
      tgc8Vals: Array.from({ length: 8 }, (_, i) => q(`#val-usm-tgc8-${i}`)),
      tgcNearSl: q("#sl-usm-tgc-near"),
      tgcNearVal: q("#val-usm-tgc-near"),
      tgcMidSl: q("#sl-usm-tgc-mid"),
      tgcMidVal: q("#val-usm-tgc-mid"),
      tgcFarSl: q("#sl-usm-tgc-far"),
      tgcFarVal: q("#val-usm-tgc-far"),
      tgcFlatBtn: q("#btn-usm-tgc-flat"),
      te7FiltersBox: q("#usm-te7-filters-box"),
      pshBtn: q("#btn-usm-psh"),
      lock10Btn: q("#btn-usm-lock10"),
      iClearSl: q("#sl-usm-iclear"),
      iClearVal: q("#val-usm-iclear"),
      iBeamSl: q("#sl-usm-ibeam"),
      iBeamVal: q("#val-usm-ibeam"),
      persistSl: q("#sl-usm-persist"),
      persistVal: q("#val-usm-persist"),
      mModeBox: q("#usm-mmode-box"),
      freeXrosBtn: q("#btn-usm-freexros"),
      mModeClearBtn: q("#btn-usm-mmode-clear"),
      mXSl: q("#sl-usm-mx"),
      mXVal: q("#val-usm-mx"),
      mAngleRow: q("#usm-mangle-row"),
      mAngleSl: q("#sl-usm-mangle"),
      mAngleVal: q("#val-usm-mangle"),
      mSweepBtns: Array.from(this.controlsHost.querySelectorAll("[data-msweep]")),
      mSplitBtns: Array.from(this.controlsHost.querySelectorAll("[data-msplit]")),
      // Mecánica 05: PW/CW controls
      pwBox: q("#usm-pw-box"),
      pwModeBtn: q("#btn-usm-pw-mode"),
      pwSnapBtn: q("#btn-usm-pw-snap"),
      pwInvertBtn: q("#btn-usm-pw-invert"),
      pwAudioBtn: q("#btn-usm-pw-audio"),
      pwAngSl: q("#sl-usm-pw-ang"),
      pwAngVal: q("#val-usm-pw-ang"),
      pwDepSl: q("#sl-usm-pw-dep"),
      pwDepVal: q("#val-usm-pw-dep"),
      pwSvSl: q("#sl-usm-pw-sv"),
      pwSvVal: q("#val-usm-pw-sv"),
      pwScaleSl: q("#sl-usm-pw-scale"),
      pwScaleVal: q("#val-usm-pw-scale"),
      pwBaseSl: q("#sl-usm-pw-base"),
      pwBaseVal: q("#val-usm-pw-base"),
      pwWfSl: q("#sl-usm-pw-wf"),
      pwWfVal: q("#val-usm-pw-wf"),
      pwSweepBtns: Array.from(this.controlsHost.querySelectorAll("[data-pwsweep]")),
      pwSplitBtns: Array.from(this.controlsHost.querySelectorAll("[data-pwsplit]")),
      pwScenBtns: Array.from(this.controlsHost.querySelectorAll("[data-pwscen]")),
      pwQuickBar: q("#usm-pw-quickbar"),
      pwqPwBtn: q("#btn-pwq-pw"),
      pwqCwBtn: q("#btn-pwq-cw"),
      pwqSnapBtn: q("#btn-pwq-snap"),
      pwqSvBtn: q("#btn-pwq-sv"),
      pwqScaleDnBtn: q("#btn-pwq-scale-dn"),
      pwqScaleUpBtn: q("#btn-pwq-scale-up"),
      pwqBaseBtn: q("#btn-pwq-base"),
      pwqAudioBtn: q("#btn-pwq-audio"),
      pwqHint: q("#usm-pwq-hint"),
      drSl: q("#sl-usm-dr"),
      drVal: q("#val-usm-dr"),
      focusSl: q("#sl-usm-focus"),
      focusVal: q("#val-usm-focus"),
      chromaBtns: Array.from(this.controlsHost.querySelectorAll("[data-chroma]")),
      qualityBtns: Array.from(this.controlsHost.querySelectorAll("[data-quality]")),
      tourniquetBtns: Array.from(this.controlsHost.querySelectorAll("[data-tourniquet]")),
      telemetryBar: q("#usm-telemetry-bar"),
    };
  }

  _emitChange(changedKey) {
    this.syncUi();
    this.onChange?.(this.getSettings(), changedKey);
    this.onRequestRender?.();
  }

  _bindControlEvents() {
    const e = this._els;
    e.markerLeft?.addEventListener("click", () => {
      this.settings.markerSide = "left";
      this._emitChange("markerSide");
    });
    e.markerRight?.addEventListener("click", () => {
      this.settings.markerSide = "right";
      this._emitChange("markerSide");
    });
    e.centerLineBtn?.addEventListener("click", () => {
      this.settings.showCenterLine = !this.settings.showCenterLine;
      this._emitChange("showCenterLine");
    });
    e.dopplerBtn?.addEventListener("click", () => {
      this.settings.colorDoppler = !this.settings.colorDoppler;
      this._emitChange("colorDoppler");
    });
    e.chromaCycleBtn?.addEventListener("click", () => {
      const idx = CHROMA_PRESETS.findIndex((p) => p.id === this.settings.chroma);
      const next = CHROMA_PRESETS[(idx + 1) % CHROMA_PRESETS.length];
      this.settings.chroma = next.id;
      this._emitChange("chroma");
    });
    e.freezeBtn?.addEventListener("click", () => {
      this.settings.isFrozen = !this.settings.isFrozen;
      this._emitChange("isFrozen");
    });
    e.labelsModeBtn?.addEventListener("click", () => {
      const order = ["margin", "hover", "off"];
      const idx = order.indexOf(this.settings.labelMode || "margin");
      const next = order[(idx + 1) % order.length];
      this.settings.labelMode = next;
      this.settings.showLabels = next !== "off";
      if (next === "off") this.pinnedIds.clear();
      this._emitChange("labelMode");
    });
    e.proToggle?.addEventListener("click", () => {
      this.settings.proOpen = !this.settings.proOpen;
      this.syncUi();
      this.onRequestRender?.();
    });
    // Accordion behavior inside Pro drawer so only 1 dropdown stays open at a time (1-screen fit)
    const proDrops = [...(this.controlsHost?.querySelectorAll(".usm-pro-drawer > details.usm-drop") || [])];
    for (const d of proDrops) {
      d.addEventListener("toggle", () => {
        if (!d.open) return;
        for (const other of proDrops) {
          if (other !== d && other.open) other.open = false;
        }
      });
    }
    e.gainSl?.addEventListener("input", (ev) => {
      this.settings.gain = Number(ev.target.value) / 100;
      this._emitChange("gain");
    });
    e.depthSl?.addEventListener("input", (ev) => {
      this.settings.depthCm = Number(ev.target.value);
      this.settings.focusCm = clamp(
        Number((this.settings.depthCm * this.settings.focusRatio).toFixed(1)),
        0.5,
        Math.max(0.8, this.settings.depthCm - 0.4)
      );
      this._emitChange("depthCm");
    });
    e.tgcNearSl?.addEventListener("input", (ev) => {
      this.settings.tgcNear = Number(ev.target.value) / 100;
      this._emitChange("tgc");
    });
    e.tgcMidSl?.addEventListener("input", (ev) => {
      this.settings.tgcMid = Number(ev.target.value) / 100;
      this._emitChange("tgc");
    });
    e.tgcFarSl?.addEventListener("input", (ev) => {
      this.settings.tgcFar = Number(ev.target.value) / 100;
      this._emitChange("tgc");
    });
    e.tgcFlatBtn?.addEventListener("click", () => {
      this.settings.tgcNear = 1.0;
      this.settings.tgcMid = 1.0;
      this.settings.tgcFar = 1.0;
      this._emitChange("tgc");
    });
    e.drSl?.addEventListener("input", (ev) => {
      this.settings.dynamicRangeDb = Number(ev.target.value);
      this._emitChange("dynamicRangeDb");
    });
    e.focusSl?.addEventListener("input", (ev) => {
      const f = Number(ev.target.value);
      this.settings.focusCm = clamp(f, 0.5, Math.max(0.8, this.settings.depthCm - 0.4));
      this.settings.focusRatio = clamp(this.settings.focusCm / Math.max(1, this.settings.depthCm), 0.1, 0.9);
      this._emitChange("focusCm");
    });
    for (const btn of e.chromaBtns) {
      btn.addEventListener("click", () => {
        this.settings.chroma = btn.dataset.chroma || "gray";
        this._emitChange("chroma");
      });
    }
    for (const btn of e.qualityBtns || []) {
      btn.addEventListener("click", () => {
        this.settings.quality = btn.dataset.quality || "hd";
        this._emitChange("quality");
      });
    }
    for (const btn of e.tourniquetBtns || []) {
      btn.addEventListener("click", () => {
        this.settings.tourniquet = btn.dataset.tourniquet === "on";
        this._emitChange("tourniquet");
      });
    }

    // --- MECÁNICA 01: Presets Mindray TE7 & Acoustic Power % ---
    for (const btn of e.presetBtns || []) {
      btn.addEventListener("click", () => {
        const preset = getTe7Preset(btn.dataset.te7Preset);
        this.settings.te7Preset = preset.id;
        this.settings.markerSide = preset.markerSide;
        this.settings.dynamicRangeDb = preset.dynamicRangeDb;
        this.settings.harmonicPSH = preset.harmonicPSH;
        this.settings.iBeamLevel = preset.iBeamLevel;
        this.settings.iClearLevel = preset.iClearLevel;
        this.settings.persistenceLevel = preset.persistence;
        this.settings.acousticPowerPct = preset.acousticPowerPct;
        this._emitChange("te7Preset");
      });
    }
    e.powerSl?.addEventListener("input", (ev) => {
      this.settings.acousticPowerPct = Number(ev.target.value);
      this._emitChange("acousticPowerPct");
    });

    // --- MECÁNICA 02: Cine Loop Scrubber en Freeze ---
    const stopCinePlay = () => {
      if (this._cinePlayTimer) {
        clearInterval(this._cinePlayTimer);
        this._cinePlayTimer = null;
      }
      this.engine.cineBuffer.isPlaying = false;
    };
    e.cinePrevBtn?.addEventListener("click", () => {
      stopCinePlay();
      this.engine.cineBuffer.step(-1);
      this.syncUi();
      this.onRequestRender?.();
    });
    e.cineNextBtn?.addEventListener("click", () => {
      stopCinePlay();
      this.engine.cineBuffer.step(1);
      this.syncUi();
      this.onRequestRender?.();
    });
    e.cineSl?.addEventListener("input", (ev) => {
      stopCinePlay();
      this.engine.cineBuffer.setIndex(Number(ev.target.value));
      this.syncUi();
      this.onRequestRender?.();
    });
    e.cinePlayBtn?.addEventListener("click", () => {
      if (this.engine.cineBuffer.count < 2) return;
      if (this._cinePlayTimer) {
        stopCinePlay();
      } else {
        this.engine.cineBuffer.isPlaying = true;
        this._cinePlayTimer = setInterval(() => {
          if (!this.settings.isFrozen) {
            stopCinePlay();
            return;
          }
          this.engine.cineBuffer.step(1);
          this.syncUi();
          this.onRequestRender?.();
        }, 55);
      }
      this.syncUi();
    });

    // --- MECÁNICA 03: TGC 8 Bandas (dibujable con 1 dedo) + iTouch + Filtros TE7 + Lock 10s ---
    e.tgcModeBtn?.addEventListener("click", () => {
      this.settings.tgcMode = this.settings.tgcMode === "8band" ? "3band" : "8band";
      this._emitChange("tgcMode");
    });
    const updateTgc8Band = (idx, mult) => {
      if (!Array.isArray(this.settings.tgc8Bands) || this.settings.tgc8Bands.length !== 8) {
        this.settings.tgc8Bands = createFlatTgc8();
      }
      this.settings.tgc8Bands[idx] = clamp(Number(mult.toFixed(2)), 0.45, 1.65);
      Object.assign(this.settings, tgc8To3Band(this.settings.tgc8Bands));
      this._emitChange("tgc");
    };
    (e.tgc8Sliders || []).forEach((sl, idx) => {
      sl?.addEventListener("input", (ev) => {
        updateTgc8Band(idx, Number(ev.target.value) / 100);
      });
    });
    // Gesto continuo de 1 dedo vertical sobre el banco TGC 8 bandas (estilo Mindray TE7)
    e.tgc8Rows?.addEventListener("pointerdown", (ev) => {
      if (ev.target?.tagName === "INPUT") this._tgc8Drawing = true;
    });
    e.tgc8Rows?.addEventListener("pointermove", (ev) => {
      if (!this._tgc8Drawing || ev.buttons === 0) return;
      const row = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.("[data-tgc8-band]");
      if (!row) return;
      const idx = Number(row.dataset.tgc8Band);
      const sl = e.tgc8Sliders[idx];
      if (!sl) return;
      const r = sl.getBoundingClientRect();
      if (r.width < 10) return;
      const frac = clamp((ev.clientX - r.left) / r.width, 0, 1);
      const mult = 0.45 + frac * (1.65 - 0.45);
      updateTgc8Band(idx, mult);
    });
    window.addEventListener("pointerup", () => {
      this._tgc8Drawing = false;
    });

    e.tgcFlatBtn?.addEventListener("click", () => {
      this.settings.tgc8Bands = createFlatTgc8();
      this._emitChange("tgc");
    });

    e.iTouchBtn?.addEventListener("click", () => {
      const opt = this.engine.computeITouch(this.settings.gain, this.settings.tgc8Bands);
      this.settings.gain = opt.gain;
      this.settings.tgc8Bands = opt.tgc8;
      this.settings.tgcNear = opt.tgcNear;
      this.settings.tgcMid = opt.tgcMid;
      this.settings.tgcFar = opt.tgcFar;
      if (this.settings.pwActive) {
        const pwOpt = this.engine.spectralEngine.computeITouchPW(this.settings.pwMode);
        this.settings.pwScaleCms = pwOpt.pwScaleCms;
        this.settings.pwBaselineShift = pwOpt.pwBaselineShift;
      }
      this._emitChange("iTouch");
    });

    e.pshBtn?.addEventListener("click", () => {
      this.settings.harmonicPSH = !this.settings.harmonicPSH;
      this._emitChange("harmonicPSH");
    });
    e.iClearSl?.addEventListener("input", (ev) => {
      this.settings.iClearLevel = Number(ev.target.value);
      this._emitChange("iClearLevel");
    });
    e.iBeamSl?.addEventListener("input", (ev) => {
      this.settings.iBeamLevel = Number(ev.target.value);
      this._emitChange("iBeamLevel");
    });
    e.persistSl?.addEventListener("input", (ev) => {
      this.settings.persistenceLevel = Number(ev.target.value);
      this._emitChange("persistenceLevel");
    });
    e.lock10Btn?.addEventListener("click", () => {
      this._startDisinfectionLock(10);
    });

    // --- MECÁNICA 04: Modo M & Free Xros M ---
    e.mModeBtn?.addEventListener("click", () => {
      this.settings.mModeActive = !this.settings.mModeActive;
      if (this.settings.mModeActive) {
        this.settings.pwActive = false;
        this.engine.mmodeEngine.reset();
      }
      this._emitChange("mModeActive");
    });
    e.freeXrosBtn?.addEventListener("click", () => {
      this.settings.mModeFreeXros = !this.settings.mModeFreeXros;
      this.engine.mmodeEngine.reset();
      this._emitChange("mModeFreeXros");
    });
    e.mModeClearBtn?.addEventListener("click", () => {
      this.engine.mmodeEngine.reset();
      this.onRequestRender?.();
    });
    e.mXSl?.addEventListener("input", (ev) => {
      this.settings.mModeCursorX = Number(ev.target.value) / 100;
      this._emitChange("mModeCursorX");
    });
    e.mAngleSl?.addEventListener("input", (ev) => {
      this.settings.mModeAngleDeg = Number(ev.target.value);
      this._emitChange("mModeAngleDeg");
    });
    for (const btn of e.mSweepBtns || []) {
      btn.addEventListener("click", () => {
        this.settings.mModeSweepMmS = Number(btn.dataset.msweep) || 50;
        this._emitChange("mModeSweepMmS");
      });
    }
    for (const btn of e.mSplitBtns || []) {
      btn.addEventListener("click", () => {
        this.settings.mModeSplit = btn.dataset.msplit || "1:1";
        this._emitChange("mModeSplit");
      });
    }

    // --- MECÁNICA 05: Doppler Espectral PW / HPRF / CW en tiempo real con Gate móvil ---
    const togglePwMode = (targetMode) => {
      this.settings.pwMode = targetMode;
      if (targetMode === "CW") {
        this.settings.pwScaleCms = Math.max(320, this.settings.pwScaleCms);
      } else if (this.settings.pwScaleCms > 220) {
        this.settings.pwScaleCms = 100;
      }
      this.engine.spectralEngine.reset();
      this._emitChange("pwMode");
    };
    const togglePwAudio = () => {
      this.settings.pwAudioEnabled = !this.settings.pwAudioEnabled;
      this.engine.spectralEngine.audio.setEnabled(this.settings.pwAudioEnabled);
      this._emitChange("pwAudioEnabled");
    };

    e.pwBtn?.addEventListener("click", () => {
      this.settings.pwActive = !this.settings.pwActive;
      if (this.settings.pwActive) {
        this.settings.mModeActive = false;
        this.snapGateToOptimalLvot(true);
        this.engine.spectralEngine.reset();
      } else {
        this.settings.pwAudioEnabled = false;
        this.engine.spectralEngine.audio.setEnabled(false);
      }
      this._emitChange("pwActive");
    });
    e.pwModeBtn?.addEventListener("click", () => togglePwMode(this.settings.pwMode === "PW" ? "CW" : "PW"));
    e.pwqPwBtn?.addEventListener("click", () => togglePwMode("PW"));
    e.pwqCwBtn?.addEventListener("click", () => togglePwMode("CW"));
    e.pwSnapBtn?.addEventListener("click", () => this.snapGateToOptimalLvot(false));
    e.pwqSnapBtn?.addEventListener("click", () => this.snapGateToOptimalLvot(false));
    e.pwInvertBtn?.addEventListener("click", () => {
      this.settings.pwInvert = !this.settings.pwInvert;
      this._emitChange("pwInvert");
    });
    e.pwAudioBtn?.addEventListener("click", togglePwAudio);
    e.pwqAudioBtn?.addEventListener("click", togglePwAudio);

    e.pwqSvBtn?.addEventListener("click", () => {
      const steps = [3, 4, 8, 12];
      const cur = Math.round(this.settings.pwSvGateMm || 4);
      const next = steps[(steps.indexOf(cur) + 1) % steps.length] || 4;
      this.settings.pwSvGateMm = next;
      this._emitChange("pwSvGateMm");
    });
    e.pwqScaleDnBtn?.addEventListener("click", () => {
      const step = this.settings.pwMode === "CW" ? 40 : 20;
      const minS = this.settings.pwMode === "CW" ? 200 : 50;
      this.settings.pwScaleCms = clamp((this.settings.pwScaleCms || 140) - step, minS, 440);
      this._emitChange("pwScaleCms");
    });
    e.pwqScaleUpBtn?.addEventListener("click", () => {
      const step = this.settings.pwMode === "CW" ? 40 : 20;
      const maxS = this.settings.pwMode === "CW" ? 440 : 240;
      this.settings.pwScaleCms = clamp((this.settings.pwScaleCms || 140) + step, 50, maxS);
      this._emitChange("pwScaleCms");
    });
    e.pwqBaseBtn?.addEventListener("click", () => {
      const stops = [0.28, 0.0, -0.28];
      const cur = this.settings.pwBaselineShift ?? 0.25;
      const next = cur > 0.12 ? 0.0 : cur > -0.12 ? -0.28 : 0.28;
      this.settings.pwBaselineShift = next;
      this._emitChange("pwBaselineShift");
    });

    e.pwAngSl?.addEventListener("input", (ev) => {
      this.settings.pwGateAngleDeg = Number(ev.target.value);
      this._emitChange("pwGate");
    });
    e.pwDepSl?.addEventListener("input", (ev) => {
      this.settings.pwGateDepthCm = Number(ev.target.value);
      this._emitChange("pwGate");
    });
    e.pwSvSl?.addEventListener("input", (ev) => {
      this.settings.pwSvGateMm = Number(ev.target.value);
      this._emitChange("pwSvGateMm");
    });
    e.pwScaleSl?.addEventListener("input", (ev) => {
      this.settings.pwScaleCms = Number(ev.target.value);
      this._emitChange("pwScaleCms");
    });
    e.pwBaseSl?.addEventListener("input", (ev) => {
      this.settings.pwBaselineShift = Number(ev.target.value) / 100;
      this._emitChange("pwBaselineShift");
    });
    e.pwWfSl?.addEventListener("input", (ev) => {
      this.settings.pwWallFilterHz = Number(ev.target.value);
      this._emitChange("pwWallFilterHz");
    });
    for (const btn of e.pwSweepBtns || []) {
      btn.addEventListener("click", () => {
        this.settings.pwSweepMmS = Number(btn.dataset.pwsweep) || 100;
        this._emitChange("pwSweepMmS");
      });
    }
    for (const btn of e.pwSplitBtns || []) {
      btn.addEventListener("click", () => {
        this.settings.pwSplit = btn.dataset.pwsplit || "1:1";
        this._emitChange("pwSplit");
      });
    }
    for (const btn of e.pwScenBtns || []) {
      btn.addEventListener("click", () => {
        this.settings.pwScenario = btn.dataset.pwscen || "normal";
        this.engine.spectralEngine.reset();
        this._emitChange("pwScenario");
      });
    }
  }

  /**
   * Snap movable 2D/3D PW sample volume gate cleanly onto the exact ASE LVOT spot (-5.5 mm proximal to Ao valve).
   */
  snapGateToOptimalLvot(silent = false) {
    const opt = this.engine.spectralEngine.computeOptimalLvotGate(
      this._lastPose,
      this.settings.depthCm,
      this._lastSectorType
    );
    this.settings.pwGateAngleDeg = opt.gateAngleDeg;
    this.settings.pwGateDepthCm = opt.gateDepthCm;
    if (!silent) {
      this._emitChange("pwGate");
    }
  }

  _startDisinfectionLock(seconds = 10) {
    if (this._lockTimer) clearInterval(this._lockTimer);
    this._lockRemainSec = seconds;
    const overlay = this._els.lockOverlay;
    const countEl = this._els.lockCountdown;
    if (!overlay || !countEl) return;
    overlay.hidden = false;
    countEl.textContent = `${this._lockRemainSec} s`;
    this._lockTimer = setInterval(() => {
      this._lockRemainSec -= 1;
      if (this._lockRemainSec <= 0) {
        clearInterval(this._lockTimer);
        this._lockTimer = null;
        overlay.hidden = true;
      } else {
        countEl.textContent = `${this._lockRemainSec} s`;
      }
    }, 1000);
  }

  _bindCanvasFocusDrag() {
    if (!this.canvas) return;
    const updateFocusFromEvent = (ev) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      const hitDepth = this.engine.hitTestFocusRuler(x, y);
      if (hitDepth == null) return false;
      this.settings.focusCm = Number(hitDepth.toFixed(1));
      this.settings.focusRatio = clamp(this.settings.focusCm / Math.max(1, this.settings.depthCm), 0.1, 0.9);
      this._emitChange("focusCm");
      return true;
    };

    const updateGateFromCss = (x, y) => {
      const t = this.engine.lastTransform;
      if (!t) return false;
      const next = this.engine.spectralEngine.pointerToGateParams(x, y, t, {
        sectorType: t.sectorType || this._lastSectorType,
        apertureDeg: t.apertureDeg || 84,
        halfSpanCm: t.halfSpanCm || 8.0,
        depthCm: this.settings.depthCm,
      });
      if (!next) return false;
      if (next.gateAngleDeg != null) this.settings.pwGateAngleDeg = next.gateAngleDeg;
      if (next.gateDepthCm != null) this.settings.pwGateDepthCm = next.gateDepthCm;
      if (next.gateLatNorm != null) this.settings.pwGateLatNorm = next.gateLatNorm;
      this._emitChange("pwGate");
      return true;
    };

    this.canvas.addEventListener("pointerdown", (ev) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;

      // 1. Movable PW/CW Sample Volume Gate & Beam Steering (highest priority inside 2D sector when PW/CW is active!)
      if (this.settings.pwActive) {
        const t = this.engine.lastTransform;
        const inUpper2D = t && y >= t.topY - 4 && y <= t.topY + t.fieldH + 6 && x < t.cssW - 30;
        const gateHit = this.engine.spectralEngine.hitTestGate(x, y);
        if (gateHit || inUpper2D) {
          this._draggingGate = true;
          this._justDraggedGate = true;
          this.canvas.style.cursor = "grabbing";
          this.canvas.setPointerCapture?.(ev.pointerId);
          updateGateFromCss(x, y);
          ev.stopPropagation();
          return;
        }
      }

      // 2. Right-edge Focus Carat drag
      if (updateFocusFromEvent(ev)) {
        this._draggingFocus = true;
        this.canvas.setPointerCapture?.(ev.pointerId);
        ev.stopPropagation();
      }
    });

    this.canvas.addEventListener("pointermove", (ev) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;

      if (this._draggingGate) {
        updateGateFromCss(x, y);
        ev.stopPropagation();
        return;
      }

      if (this._draggingFocus) {
        const t = this.engine.lastTransform;
        if (!t) return;
        const fCm = clamp((y - t.topY) / Math.max(1, t.scaleY), 0.5, Math.max(0.8, this.settings.depthCm - 0.4));
        this.settings.focusCm = Number(fCm.toFixed(1));
        this.settings.focusRatio = clamp(this.settings.focusCm / Math.max(1, this.settings.depthCm), 0.1, 0.9);
        this._emitChange("focusCm");
        return;
      }

      // Live hover cursor feedback over movable PW/CW Gate
      if (this.settings.pwActive) {
        const hit = this.engine.spectralEngine.hitTestGate(x, y);
        const nowHov = Boolean(hit);
        if (nowHov !== this._hoveringGate) {
          this._hoveringGate = nowHov;
          this.canvas.style.cursor = nowHov ? "grab" : "";
          this.onRequestRender?.();
        }
      } else if (this._hoveringGate) {
        this._hoveringGate = false;
        this.canvas.style.cursor = "";
      }
    });

    const endDrag = () => {
      if (this._draggingGate) {
        this._draggingGate = false;
        this.canvas.style.cursor = this._hoveringGate ? "grab" : "";
        setTimeout(() => { this._justDraggedGate = false; }, 60);
        this.onRequestRender?.();
      }
      this._draggingFocus = false;
    };
    this.canvas.addEventListener("pointerup", endDrag);
    this.canvas.addEventListener("pointercancel", endDrag);

    // Click/tap any structure or margin label in 2D to pin/unpin it (spotter spotlight!)
    this.canvas.addEventListener("click", (ev) => {
      if (this._draggingFocus || this._justDraggedGate || this.settings.labelMode === "off") return;
      const rect = this.canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      if (this.engine.hitTestFocusRuler(x, y) != null) return;
      if (this.settings.pwActive && this.engine.spectralEngine.hitTestGate(x, y)) return;
      const hit = this.engine.pickAtCss(x, y);
      if (!hit) {
        if (this.pinnedIds.size > 0) {
          this.pinnedIds.clear();
          this.syncUi();
          this.onPinsChange?.(this.pinnedIds);
          this.onRequestRender?.();
        }
        return;
      }
      if (this.pinnedIds.has(hit.id)) this.pinnedIds.delete(hit.id);
      else this.pinnedIds.add(hit.id);
      this.syncUi();
      this.onPinsChange?.(this.pinnedIds);
      this.onRequestRender?.();
    });
  }

  getSettings() {
    return { ...this.settings };
  }

  setSettings(partial, silent = true) {
    if (!partial) return;
    const prevDepth = this.settings.depthCm;
    Object.assign(this.settings, partial);
    if (partial.depthCm != null && partial.focusCm == null && Math.abs(partial.depthCm - prevDepth) > 0.01) {
      this.settings.focusCm = clamp(
        Number((this.settings.depthCm * this.settings.focusRatio).toFixed(1)),
        0.5,
        Math.max(0.8, this.settings.depthCm - 0.4)
      );
    }
    this.syncUi();
    if (!silent) {
      this.onChange?.(this.getSettings(), "batch");
      this.onRequestRender?.();
    }
  }

  syncProbeSpec(probeSpec, depthCm = null) {
    if (!probeSpec) return;
    this._minDepthCm = probeSpec.minDepthCm ?? 3.5;
    this._maxDepthCm = probeSpec.maxDepthCm ?? 24.0;
    const prof = getTransducerProfile(probeSpec);
    if (depthCm != null) {
      this.settings.depthCm = clamp(depthCm, this._minDepthCm, this._maxDepthCm);
      this.settings.focusRatio = prof.defaultFocusRatio;
      this.settings.focusCm = Number(
        clamp(this.settings.depthCm * this.settings.focusRatio, 0.5, this.settings.depthCm - 0.4).toFixed(1)
      );
    }
    this.syncUi();
  }

  syncUi() {
    const e = this._els;
    const s = this.settings;
    if (!e.markerLeft) return;

    const dbLabel = (mult) => {
      const db = Math.round(20 * Math.log10(Math.max(0.1, mult)));
      return `${db > 0 ? "+" : ""}${db} dB`;
    };

    e.markerLeft.classList.toggle("is-amber", s.markerSide === "left");
    e.markerRight.classList.toggle("is-amber", s.markerSide === "right");
    if (e.centerLineBtn) {
      e.centerLineBtn.classList.toggle("is-center-on", s.showCenterLine !== false);
    }
    e.dopplerBtn.classList.toggle("is-doppler-on", s.colorDoppler);
    const preset = CHROMA_PRESETS.find((p) => p.id === s.chroma) || CHROMA_PRESETS[0];
    e.chromaCycleBtn.textContent = preset.shortLabel;
    e.chromaCycleBtn.classList.toggle("is-amber", s.chroma !== "gray");

    e.freezeBtn.classList.toggle("is-active", s.isFrozen);
    e.freezeBtn.textContent = s.isFrozen ? "Unfreeze" : "Freeze";
    if (e.labelsModeBtn) {
      const lm = s.labelMode || (s.showLabels ? "margin" : "off");
      const pinBadge = this.pinnedIds.size > 0 ? ` (${this.pinnedIds.size})` : "";
      e.labelsModeBtn.textContent =
        lm === "margin" ? `Márgenes${pinBadge}`
        : lm === "hover" ? `Puntero${pinBadge}`
        : "Sin Etiq.";
      e.labelsModeBtn.classList.toggle("is-active", lm === "margin");
      e.labelsModeBtn.classList.toggle("is-amber", lm === "hover");
    }
    e.proToggle.classList.toggle("is-active", s.proOpen);
    e.proDrawer.hidden = !s.proOpen;

    e.gainSl.value = Math.round(s.gain * 100);
    e.gainVal.textContent = `${Math.round(s.gain * 100)}%`;

    e.depthSl.min = String(this._minDepthCm);
    e.depthSl.max = String(this._maxDepthCm);
    e.depthSl.value = String(s.depthCm);
    e.depthVal.textContent = `${s.depthCm.toFixed(1)} cm`;

    e.tgcNearSl.value = String(Math.round(s.tgcNear * 100));
    e.tgcNearVal.textContent = dbLabel(s.tgcNear);
    e.tgcMidSl.value = String(Math.round(s.tgcMid * 100));
    e.tgcMidVal.textContent = dbLabel(s.tgcMid);
    e.tgcFarSl.value = String(Math.round(s.tgcFar * 100));
    e.tgcFarVal.textContent = dbLabel(s.tgcFar);

    e.drSl.value = String(Math.round(s.dynamicRangeDb));
    e.drVal.textContent = `${Math.round(s.dynamicRangeDb)} dB`;

    const maxF = Math.max(0.8, Number((s.depthCm - 0.4).toFixed(1)));
    e.focusSl.min = "0.5";
    e.focusSl.max = String(maxF);
    e.focusSl.value = String(clamp(s.focusCm, 0.5, maxF).toFixed(1));
    e.focusVal.textContent = `${clamp(s.focusCm, 0.5, maxF).toFixed(1)} cm`;

    for (const btn of e.chromaBtns) {
      btn.classList.toggle("is-active", btn.dataset.chroma === s.chroma);
    }
    for (const btn of e.qualityBtns || []) {
      btn.classList.toggle("is-active", btn.dataset.quality === (s.quality || "hd"));
    }
    for (const btn of e.tourniquetBtns || []) {
      const isOnBtn = btn.dataset.tourniquet === "on";
      const match = isOnBtn === Boolean(s.tourniquet);
      btn.classList.toggle("is-active", match && !isOnBtn);
      btn.classList.toggle("is-tourn-on", match && isOnBtn);
    }

    // --- Sincronizar visibilidad y controles de las 4 Mecánicas Mindray TE7 ---
    const mTel = s.mechTelemetry !== false;
    const mEcg = s.mechEcgCine !== false;
    const mTgc8 = s.mechTgc8Filters !== false;
    const mMode = s.mechMMode !== false;

    if (e.te7PresetsBox) e.te7PresetsBox.hidden = !mTel;
    if (e.te7FiltersBox) e.te7FiltersBox.hidden = !mTgc8;
    if (e.iTouchBtn) e.iTouchBtn.hidden = !mTgc8;
    if (e.tgcModeBtn) e.tgcModeBtn.hidden = !mTgc8;
    if (e.mModeBtn) {
      e.mModeBtn.hidden = !mMode;
      e.mModeBtn.classList.toggle("is-active", Boolean(mMode && s.mModeActive));
    }
    if (e.mModeBox) e.mModeBox.hidden = !mMode;

    // Presets TE7 y Power %
    for (const btn of e.presetBtns || []) {
      btn.classList.toggle("is-active", btn.dataset.te7Preset === s.te7Preset);
    }
    const isOcular = s.te7Preset === "ophthalmic";
    if (e.powerSl) {
      e.powerSl.value = String(Math.round(s.acousticPowerPct ?? 90));
    }
    const effPwr = isOcular ? Math.min(15, Math.round(s.acousticPowerPct ?? 14)) : Math.round(s.acousticPowerPct ?? 90);
    if (e.powerVal) e.powerVal.textContent = `${effPwr}%`;
    if (e.powerBadge) {
      e.powerBadge.textContent = isOcular ? `FDA Ocular MI<=0.23 (${effPwr}%)` : `Power ${effPwr}%`;
      e.powerBadge.classList.toggle("is-safe-lock", isOcular);
    }

    // TGC 8 bandas vs 3 bandas
    const show8 = mTgc8 && s.tgcMode === "8band";
    if (e.tgc3Rows) e.tgc3Rows.hidden = show8;
    if (e.tgc8Rows) e.tgc8Rows.hidden = !show8;
    if (e.tgcTitle) e.tgcTitle.textContent = show8 ? "TGC (8 Bandas TE7)" : "TGC (3 Bandas)";
    if (e.tgcModeBtn) e.tgcModeBtn.textContent = show8 ? "3B" : "8B";
    const bands = Array.isArray(s.tgc8Bands) && s.tgc8Bands.length === 8 ? s.tgc8Bands : createFlatTgc8();
    (e.tgc8Sliders || []).forEach((sl, i) => {
      if (sl) sl.value = String(Math.round(bands[i] * 100));
      const vEl = e.tgc8Vals?.[i];
      if (vEl) {
        const db = Math.round(20 * Math.log10(Math.max(0.1, bands[i])));
        vEl.textContent = `${db > 0 ? "+" : ""}${db}`;
      }
    });

    // Filtros PSH / iClear / iBeam / Persist
    if (e.pshBtn) e.pshBtn.classList.toggle("is-active", Boolean(s.harmonicPSH));
    if (e.iClearSl) e.iClearSl.value = String(s.iClearLevel ?? 2);
    if (e.iClearVal) e.iClearVal.textContent = String(s.iClearLevel ?? 2);
    if (e.iBeamSl) e.iBeamSl.value = String(s.iBeamLevel ?? 0);
    if (e.iBeamVal) e.iBeamVal.textContent = String(s.iBeamLevel ?? 0);
    if (e.persistSl) e.persistSl.value = String(s.persistenceLevel ?? 1);
    if (e.persistVal) e.persistVal.textContent = String(s.persistenceLevel ?? 1);

    // Modo M / Free Xros M
    if (e.freeXrosBtn) e.freeXrosBtn.classList.toggle("is-active", Boolean(s.mModeFreeXros));
    if (e.mXSl) e.mXSl.value = String(Math.round((s.mModeCursorX ?? 0.5) * 100));
    if (e.mXVal) e.mXVal.textContent = `${Math.round((s.mModeCursorX ?? 0.5) * 100)}%`;
    if (e.mAngleRow) e.mAngleRow.style.opacity = s.mModeFreeXros ? "1" : "0.45";
    if (e.mAngleSl) e.mAngleSl.value = String(Math.round(s.mModeAngleDeg ?? 0));
    if (e.mAngleVal) e.mAngleVal.textContent = `${Math.round(s.mModeAngleDeg ?? 0)}°`;
    for (const btn of e.mSweepBtns || []) {
      btn.classList.toggle("is-active", Number(btn.dataset.msweep) === (s.mModeSweepMmS ?? 50));
    }
    for (const btn of e.mSplitBtns || []) {
      btn.classList.toggle("is-active", btn.dataset.msplit === (s.mModeSplit || "1:1"));
    }

    // Mecánica 05: Doppler Espectral PW / HPRF / CW
    const pwOn = Boolean(s.pwActive);
    const isCw = s.pwMode === "CW";
    if (e.pwBtn) {
      e.pwBtn.classList.toggle("is-pw-on", pwOn && !isCw);
      e.pwBtn.classList.toggle("is-cw-on", pwOn && isCw);
      e.pwBtn.textContent = pwOn ? (isCw ? "CW" : "PW") : "PW";
    }
    if (e.pwQuickBar) e.pwQuickBar.hidden = !pwOn;
    if (e.pwqPwBtn) e.pwqPwBtn.classList.toggle("is-active", !isCw);
    if (e.pwqCwBtn) e.pwqCwBtn.classList.toggle("is-active", isCw);
    if (e.pwModeBtn) {
      e.pwModeBtn.textContent = isCw ? "CW" : "PW";
      e.pwModeBtn.classList.toggle("is-active", true);
    }
    if (e.pwInvertBtn) e.pwInvertBtn.classList.toggle("is-active", Boolean(s.pwInvert));
    const audioIcon = s.pwAudioEnabled ? "🔊" : "🔇";
    if (e.pwAudioBtn) {
      e.pwAudioBtn.textContent = audioIcon;
      e.pwAudioBtn.classList.toggle("is-active", Boolean(s.pwAudioEnabled));
    }
    if (e.pwqAudioBtn) {
      e.pwqAudioBtn.textContent = audioIcon;
      e.pwqAudioBtn.classList.toggle("is-active", Boolean(s.pwAudioEnabled));
    }
    if (e.pwqSvBtn) e.pwqSvBtn.textContent = `SV ${Math.round(s.pwSvGateMm ?? 4)}mm`;
    const basePct = Math.round((s.pwBaselineShift ?? 0.25) * 100);
    if (e.pwqBaseBtn) e.pwqBaseBtn.textContent = basePct > 5 ? "Base ↑" : basePct < -5 ? "Base ↓" : "Base 0";
    if (e.pwAngSl) e.pwAngSl.value = String((s.pwGateAngleDeg ?? 1.5).toFixed(1));
    if (e.pwAngVal) e.pwAngVal.textContent = `${(s.pwGateAngleDeg ?? 1.5).toFixed(1)}°`;
    if (e.pwDepSl) {
      e.pwDepSl.max = String(Math.max(4, Number((s.depthCm - 0.5).toFixed(1))));
      e.pwDepSl.value = String(clamp(s.pwGateDepthCm ?? 16.5, 2.2, Math.max(3, s.depthCm - 0.5)).toFixed(1));
    }
    if (e.pwDepVal) e.pwDepVal.textContent = `${(s.pwGateDepthCm ?? 16.5).toFixed(1)}cm`;
    if (e.pwSvSl) e.pwSvSl.value = String(Math.round(s.pwSvGateMm ?? 4));
    if (e.pwSvVal) e.pwSvVal.textContent = `${Math.round(s.pwSvGateMm ?? 4)} mm`;
    if (e.pwScaleSl) e.pwScaleSl.value = String(Math.round(s.pwScaleCms ?? 140));
    if (e.pwScaleVal) e.pwScaleVal.textContent = `${Math.round(s.pwScaleCms ?? 140)}`;
    if (e.pwBaseSl) e.pwBaseSl.value = String(basePct);
    if (e.pwBaseVal) e.pwBaseVal.textContent = `${basePct > 0 ? "+" : ""}${basePct}%`;
    if (e.pwWfSl) e.pwWfSl.value = String(Math.round(s.pwWallFilterHz ?? 120));
    if (e.pwWfVal) e.pwWfVal.textContent = `${Math.round(s.pwWallFilterHz ?? 120)}Hz`;
    for (const btn of e.pwSweepBtns || []) {
      btn.classList.toggle("is-active", Number(btn.dataset.pwsweep) === (s.pwSweepMmS ?? 100));
    }
    for (const btn of e.pwSplitBtns || []) {
      btn.classList.toggle("is-active", btn.dataset.pwsplit === (s.pwSplit || "1:1"));
    }
    for (const btn of e.pwScenBtns || []) {
      btn.classList.toggle("is-active", btn.dataset.pwscen === (s.pwScenario || "normal"));
    }

    // Cine Loop bar (visible solo al congelar si mechEcgCine está activo)
    const cineCount = this.engine?.cineBuffer?.count || 0;
    const cineIdx = this.engine?.cineBuffer?.cursor || 0;
    if (e.cineBar) {
      e.cineBar.hidden = !(mEcg && s.isFrozen && cineCount > 1);
    }
    if (e.cineSl && cineCount > 1) {
      e.cineSl.max = String(cineCount - 1);
      e.cineSl.value = String(cineIdx);
    }
    if (e.cineVal) e.cineVal.textContent = `${cineIdx + 1}/${cineCount}`;
    if (e.cinePlayBtn) e.cinePlayBtn.textContent = this.engine?.cineBuffer?.isPlaying ? "⏸" : "▶";
  }

  /** Expose live spectral Doppler metrics (angle, distToAoMm, VTI, Vmax, SV, CO, region) for Coach HUD. */
  getLiveSpectralMetrics() {
    return this.engine?.spectralEngine ? { ...this.engine.spectralEngine.liveMetrics } : null;
  }

  /** Render live frame merging console settings with anatomical frame state. */
  render(frameParams) {
    const s = this.settings;
    if (frameParams?.pose) this._lastPose = frameParams.pose;
    if (frameParams?.probeSpec?.sectorType) this._lastSectorType = frameParams.probeSpec.sectorType;

    const res = this.engine.render({
      ...frameParams,
      depthCm: frameParams.depthCm ?? s.depthCm,
      gain: frameParams.gain ?? s.gain,
      markerSide: frameParams.markerSide ?? s.markerSide,
      showLabels: frameParams.showLabels ?? s.showLabels,
      labelMode: frameParams.labelMode ?? s.labelMode,
      pinnedIds: this.pinnedIds,
      isFrozen: frameParams.isFrozen ?? s.isFrozen,
      tgcNear: frameParams.tgcNear ?? s.tgcNear,
      tgcMid: frameParams.tgcMid ?? s.tgcMid,
      tgcFar: frameParams.tgcFar ?? s.tgcFar,
      dynamicRangeDb: frameParams.dynamicRangeDb ?? s.dynamicRangeDb,
      focusCm: frameParams.focusCm ?? s.focusCm,
      chroma: frameParams.chroma ?? s.chroma,
      colorDoppler: frameParams.colorDoppler ?? s.colorDoppler,
      tourniquet: frameParams.tourniquet ?? s.tourniquet,
      showCenterLine: frameParams.showCenterLine ?? (s.showCenterLine !== false),
      quality: frameParams.quality ?? s.quality ?? "hd",
      // Mecánicas modulares Mindray TE7
      mechTelemetry: frameParams.mechTelemetry ?? (s.mechTelemetry !== false),
      mechEcgCine: frameParams.mechEcgCine ?? (s.mechEcgCine !== false),
      mechTgc8Filters: frameParams.mechTgc8Filters ?? (s.mechTgc8Filters !== false),
      mechMMode: frameParams.mechMMode ?? (s.mechMMode !== false),
      te7Preset: frameParams.te7Preset ?? s.te7Preset,
      acousticPowerPct: frameParams.acousticPowerPct ?? s.acousticPowerPct,
      tgcMode: frameParams.tgcMode ?? s.tgcMode,
      tgc8Bands: frameParams.tgc8Bands ?? s.tgc8Bands,
      harmonicPSH: frameParams.harmonicPSH ?? s.harmonicPSH,
      iBeamLevel: frameParams.iBeamLevel ?? s.iBeamLevel,
      iClearLevel: frameParams.iClearLevel ?? s.iClearLevel,
      persistenceLevel: frameParams.persistenceLevel ?? s.persistenceLevel,
      mModeActive: frameParams.mModeActive ?? s.mModeActive,
      mModeFreeXros: frameParams.mModeFreeXros ?? s.mModeFreeXros,
      mModeAngleDeg: frameParams.mModeAngleDeg ?? s.mModeAngleDeg,
      mModeCursorX: frameParams.mModeCursorX ?? s.mModeCursorX,
      mModeSweepMmS: frameParams.mModeSweepMmS ?? s.mModeSweepMmS,
      mModeSplit: frameParams.mModeSplit ?? s.mModeSplit,
      // Mecánica 05: Doppler Espectral PW / HPRF / CW en tiempo real
      pwActive: frameParams.pwActive ?? s.pwActive,
      pwMode: frameParams.pwMode ?? s.pwMode,
      pwGateAngleDeg: frameParams.pwGateAngleDeg ?? s.pwGateAngleDeg,
      pwGateDepthCm: frameParams.pwGateDepthCm ?? s.pwGateDepthCm,
      pwGateLatNorm: frameParams.pwGateLatNorm ?? s.pwGateLatNorm,
      pwSvGateMm: frameParams.pwSvGateMm ?? s.pwSvGateMm,
      pwScaleCms: frameParams.pwScaleCms ?? s.pwScaleCms,
      pwBaselineShift: frameParams.pwBaselineShift ?? s.pwBaselineShift,
      pwSweepMmS: frameParams.pwSweepMmS ?? s.pwSweepMmS,
      pwWallFilterHz: frameParams.pwWallFilterHz ?? s.pwWallFilterHz,
      pwGain: frameParams.pwGain ?? s.pwGain,
      pwInvert: frameParams.pwInvert ?? s.pwInvert,
      pwAutoTrace: frameParams.pwAutoTrace ?? s.pwAutoTrace,
      pwSplit: frameParams.pwSplit ?? s.pwSplit,
      pwScenario: frameParams.pwScenario ?? s.pwScenario,
      pwDragging: this._draggingGate,
      pwHovered: this._hoveringGate,
      heartRateBpm: frameParams.heartRateBpm ?? 72,
    });
    this._lastRenderResult = res;

    if (res?.telemetry && this._els.telemetryBar) {
      const t = res.telemetry;
      const pName = frameParams.probeSpec?.name || "Linear";
      const tiPart = t.ti != null ? ` · ${t.tiType || "TIS"} ${t.ti}` : "";
      this._els.telemetryBar.textContent =
        `${pName} ${t.freqLabel} · PSF ${t.axialResMm}×${t.lateralResMm} mm · PRF ${t.prfKhz} kHz · ${t.fps} FPS · MI ${t.mi}${tiPart}`;
    }
    return res;
  }

  pickAtCss(cssX, cssY) {
    return this.engine.pickAtCss(cssX, cssY);
  }
}

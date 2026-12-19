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
} from "./acoustic-physics.mjs?v=20261219o";
import { BModeUltrasoundEngine } from "./bmode-engine.mjs?v=20261219o";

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

    this.settings = { ...DEFAULT_CONSOLE_SETTINGS, ...initialSettings };
    if (!initialSettings.labelMode) {
      this.settings.labelMode = this.settings.showLabels ? "margin" : "off";
    }
    this.pinnedIds = new Set();
    this._minDepthCm = 3.5;
    this._maxDepthCm = 10.0;
    this._draggingFocus = false;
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
      <div class="usm-pro-drawer" id="usm-pro-drawer" hidden>
        <div class="usm-pro-grid">
          <div class="usm-tgc-box" data-tooltip="ctrl_tgc">
            <div class="usm-section-head">
              <strong>TGC (3 Bandas)</strong>
              <button id="btn-usm-tgc-flat" type="button" class="usm-mini-btn" title="Restaurar TGC plano">Flat</button>
            </div>
            <div class="usm-tgc-rows">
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
          </div>

          <div class="usm-dr-focus-box">
            <div class="usm-knob-compact" data-tooltip="ctrl_dr">
              <div class="usm-knob-head"><strong>Dyn. Range</strong><span id="val-usm-dr">55 dB</span></div>
              <input id="sl-usm-dr" type="range" min="35" max="80" step="1" value="55" />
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
                    `<button type="button" class="usm-chroma-btn" data-chroma="${p.id}" title="${p.desc}"><i class="usm-swatch usm-sw-${p.id}"></i>${p.shortLabel}</button>`
                ).join("")}
              </div>
            </div>
          </div>
        </div>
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
        <div class="usm-telemetry-bar" id="usm-telemetry-bar">
          Linear 11.0 MHz · PSF 0.18×0.52 mm · PRF 14.0 kHz · MI 0.72
        </div>
      </div>

      <div class="monitor-row usm-main-row">
        <div class="segmented usm-marker-seg" data-tooltip="ctrl_marker_side">
          <button id="btn-marker-left" type="button" class="is-amber" title="Notch a la izquierda (Vascular / General)">L</button>
          <button id="btn-marker-right" type="button" title="Notch a la derecha (Cardiología)">R</button>
        </div>
        <button id="btn-usm-centerline" type="button" class="btn-sm usm-centerline-btn is-center-on" data-tooltip="probe_centerline" title="Mostrar/Ocultar línea central de orientación para centrar la imagen (Transductor 3D + Haz + Monitor 2D)">┼ Eje</button>
        <button id="btn-usm-doppler" type="button" class="btn-sm usm-doppler-btn" data-tooltip="ctrl_doppler" title="Activar Color Doppler BART (Rojo arterial pulsátil / Azul venoso colapsable)">Color</button>
        <button id="btn-usm-chroma" type="button" class="btn-sm usm-tint-cycle" data-tooltip="ctrl_chroma" title="Cambiar mapa Chroma/Tint (Gray · Ámbar · Ice · Gold)">Gray</button>
        <button id="btn-freeze" type="button" class="btn-sm" data-tooltip="ctrl_freeze">Freeze</button>
        <button id="btn-usm-labels" type="button" class="btn-sm is-active" data-tooltip="ctrl_labels_mode" title="Cambiar etiquetas 2D: Márgenes (fuera de imagen) → Puntero (solo al señalar/tocar) → Sin Etiq.">Márgenes</button>
        <button id="btn-usm-pro" type="button" class="btn-sm usm-pro-toggle" data-tooltip="ctrl_tgc" title="Abrir/Cerrar Consola Ecográfica Pro (TGC 3 bandas · Dynamic Range · Focus · Chroma · Calidad · Torniquete)">⚙ Pro</button>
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
      proDrawer: q("#usm-pro-drawer"),
      proToggle: q("#btn-usm-pro"),
      markerLeft: q("#btn-marker-left"),
      markerRight: q("#btn-marker-right"),
      centerLineBtn: q("#btn-usm-centerline"),
      dopplerBtn: q("#btn-usm-doppler"),
      chromaCycleBtn: q("#btn-usm-chroma"),
      freezeBtn: q("#btn-freeze"),
      labelsModeBtn: q("#btn-usm-labels"),
      gainSl: q("#sl-gain"),
      gainVal: q("#val-gain"),
      depthSl: q("#sl-depth"),
      depthVal: q("#val-depth"),
      tgcNearSl: q("#sl-usm-tgc-near"),
      tgcNearVal: q("#val-usm-tgc-near"),
      tgcMidSl: q("#sl-usm-tgc-mid"),
      tgcMidVal: q("#val-usm-tgc-mid"),
      tgcFarSl: q("#sl-usm-tgc-far"),
      tgcFarVal: q("#val-usm-tgc-far"),
      tgcFlatBtn: q("#btn-usm-tgc-flat"),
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

    this.canvas.addEventListener("pointerdown", (ev) => {
      if (updateFocusFromEvent(ev)) {
        this._draggingFocus = true;
        this.canvas.setPointerCapture?.(ev.pointerId);
        ev.stopPropagation();
      }
    });
    this.canvas.addEventListener("pointermove", (ev) => {
      if (!this._draggingFocus) return;
      const rect = this.canvas.getBoundingClientRect();
      const t = this.engine.lastTransform;
      if (!t) return;
      const y = ev.clientY - rect.top;
      const fCm = clamp((y - t.topY) / Math.max(1, t.scaleY), 0.5, Math.max(0.8, this.settings.depthCm - 0.4));
      this.settings.focusCm = Number(fCm.toFixed(1));
      this.settings.focusRatio = clamp(this.settings.focusCm / Math.max(1, this.settings.depthCm), 0.1, 0.9);
      this._emitChange("focusCm");
    });
    const endDrag = () => {
      this._draggingFocus = false;
    };
    this.canvas.addEventListener("pointerup", endDrag);
    this.canvas.addEventListener("pointercancel", endDrag);

    // Click/tap any structure or margin label in 2D to pin/unpin it (spotter spotlight!)
    this.canvas.addEventListener("click", (ev) => {
      if (this._draggingFocus || this.settings.labelMode === "off") return;
      const rect = this.canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      if (this.engine.hitTestFocusRuler(x, y) != null) return;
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
  }

  /** Render live frame merging console settings with anatomical frame state. */
  render(frameParams) {
    const s = this.settings;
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
    });

    if (res?.telemetry && this._els.telemetryBar) {
      const t = res.telemetry;
      const pName = frameParams.probeSpec?.name || "Linear";
      this._els.telemetryBar.textContent =
        `${pName} ${t.freqLabel} · PSF ${t.axialResMm}×${t.lateralResMm} mm · PRF ${t.prfKhz} kHz · ${t.fps} FPS · MI ${t.mi}`;
    }
    return res;
  }

  pickAtCss(cssX, cssY) {
    return this.engine.pickAtCss(cssX, cssY);
  }
}

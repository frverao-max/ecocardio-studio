/**
 * Portable Dual-Screen Pop-Out Ultrasound Monitor Bridge (`monitor-ecografia-real/`).
 *
 * Allows detaching the live 2D Ultrasound Monitor onto a second display
 * (external PC monitor or Samsung Galaxy Tab via Second Screen / SuperDisplay)
 * at full native DPR resolution with bidirectional real-time console sync!
 *
 * Zero dependencies on Eco Corazón — 100% static/offline/GitHub-Pages compatible.
 */

import { UltrasoundMonitorConsole } from "./monitor-console.js?v=20261219j";

const PREFS_KEY = "usm_dual_screen_prefs_v1";

export class DualScreenMonitorBridge {
  constructor({
    popupUrl = "./monitor-ecografia-real/dual-screen-monitor.html?v=20261219j",
    channelName = "ecocardio-usm-dual-v1",
    onControlChange = null,
    onHoverChange = null,
    onStatusChange = null,
    onRequestRender = null,
  } = {}) {
    this.popupUrl = popupUrl;
    this.channelName = channelName;
    this.onControlChange = onControlChange;
    this.onHoverChange = onHoverChange;
    this.onStatusChange = onStatusChange;
    this.onRequestRender = onRequestRender;

    this.popupWin = null;
    this.extConsole = null;
    this.extCanvas = null;
    this.isOpen = false;
    this._pollTimer = null;
    this._lastProbeSpec = null;
    this._lastSettings = null;
    this._lastContextLabel = "";

    this.prefs = {
      autoCollapseMain: true,
      extLayout: "bottom", // "bottom" | "side" | "cine"
      quality: "hd", // "standard" | "hd" | "ultra"
    };
    this._loadPrefs();

    this.channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(this.channelName) : null;
    if (this.channel) {
      this.channel.onmessage = (ev) => this._handleChannelMsg(ev.data);
    }

    // Close child popup cleanly if main window unloads
    window.addEventListener("beforeunload", () => {
      try {
        if (this.popupWin && !this.popupWin.closed) this.popupWin.close();
      } catch {
        // ignore
      }
    });
  }

  _loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.autoCollapseMain === "boolean") this.prefs.autoCollapseMain = parsed.autoCollapseMain;
        if (parsed.extLayout) this.prefs.extLayout = parsed.extLayout;
        if (parsed.quality) this.prefs.quality = parsed.quality;
      }
    } catch {
      // ignore storage restrictions
    }
  }

  _savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs));
    } catch {
      // ignore
    }
  }

  setPrefs(partial) {
    Object.assign(this.prefs, partial);
    this._savePrefs();
    this._applyExtLayout();
    this.onStatusChange?.(this.getStatus());
    this.onRequestRender?.();
  }

  getPrefs() {
    return { ...this.prefs };
  }

  getStatus() {
    return {
      isOpen: this.isOpen,
      autoCollapseMain: this.prefs.autoCollapseMain,
      extLayout: this.prefs.extLayout,
      quality: this.prefs.quality,
    };
  }

  _handleChannelMsg(msg) {
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "USM_EXT_READY") {
      // Re-attach if popup finished loading or reloaded
      if (this.popupWin && !this.popupWin.closed) {
        this._attachPopupDom();
      }
    } else if (msg.type === "USM_EXT_PREF") {
      this.setPrefs(msg.prefs || {});
    } else if (msg.type === "USM_EXT_CLOSE") {
      this.close();
    }
  }

  /** Open or focus the dedicated 2nd-screen Ultrasound Monitor window. */
  open({ settings = null, probeSpec = null, contextLabel = "" } = {}) {
    if (settings) this._lastSettings = { ...settings };
    if (probeSpec) this._lastProbeSpec = probeSpec;
    if (contextLabel) this._lastContextLabel = contextLabel;

    if (this.popupWin && !this.popupWin.closed) {
      this.popupWin.focus();
      if (!this.extConsole) this._attachPopupDom();
      return true;
    }

    const w = Math.min(1280, Math.max(880, Math.round(window.screen.availWidth * 0.72)));
    const h = Math.min(900, Math.max(660, Math.round(window.screen.availHeight * 0.80)));
    // Position toward right/secondary edge by default so it's effortless to drag onto Monitor 2
    const left = Math.max(40, (window.screenLeft ?? 0) + Math.round(window.outerWidth * 0.55));
    const top = Math.max(30, (window.screenTop ?? 0) + 32);

    const features = `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=no`;
    const win = window.open(this.popupUrl, "ecocardio_usm_dual_screen", features);
    if (!win) {
      return false; // Popup blocked by browser
    }

    this.popupWin = win;
    this.isOpen = true;
    this.onStatusChange?.(this.getStatus());

    const tryAttach = () => {
      if (!this.popupWin || this.popupWin.closed) return;
      if (this.popupWin.document?.getElementById("usm-ext-canvas")) {
        this._attachPopupDom();
      }
    };

    win.addEventListener("load", tryAttach, { once: true });
    win.addEventListener("beforeunload", () => this._handlePopupClosed(), { once: true });

    // Poll cleanly for load completion & unexpected close
    clearInterval(this._pollTimer);
    this._pollTimer = setInterval(() => {
      if (!this.popupWin || this.popupWin.closed) {
        this._handlePopupClosed();
        return;
      }
      if (!this.extConsole && this.popupWin.document?.getElementById("usm-ext-canvas")) {
        this._attachPopupDom();
      }
    }, 180);

    return true;
  }

  _attachPopupDom() {
    if (!this.popupWin || this.popupWin.closed) return;
    const doc = this.popupWin.document;
    const canvas = doc.getElementById("usm-ext-canvas");
    const controlsHost = doc.getElementById("usm-ext-controls");
    if (!canvas || !controlsHost) return;

    this.extCanvas = canvas;
    const waitOverlay = doc.getElementById("usm-ext-waiting");
    if (waitOverlay) waitOverlay.hidden = true;

    const statusBadge = doc.getElementById("usm-ext-status");
    if (statusBadge) {
      statusBadge.textContent = "CONECTADO · EN VIVO";
      statusBadge.classList.add("is-live");
    }

    this.extConsole = new UltrasoundMonitorConsole({
      canvas,
      controlsHost,
      initialSettings: {
        ...(this._lastSettings || {}),
        quality: this.prefs.quality,
      },
      onChange: (cfg, key) => {
        if (cfg.quality && cfg.quality !== this.prefs.quality) {
          this.prefs.quality = cfg.quality;
          this._savePrefs();
        }
        this.onControlChange?.(cfg, key);
        this.onRequestRender?.();
      },
      onRequestRender: () => {
        this.onRequestRender?.();
      },
    });

    if (this._lastProbeSpec) {
      this.extConsole.syncProbeSpec(this._lastProbeSpec);
    }

    // Interactive hover spotter on the giant 2nd screen!
    canvas.addEventListener("pointermove", (ev) => {
      const rect = canvas.getBoundingClientRect();
      const hit = this.extConsole?.pickAtCss(ev.clientX - rect.left, ev.clientY - rect.top);
      this.onHoverChange?.(hit ? hit.id : null, hit || null);
    });
    canvas.addEventListener("pointerleave", () => {
      this.onHoverChange?.(null, null);
    });

    // Wire 2nd-screen workstation customization bar (Layout, Quality, Auto-Collapse, Fullscreen, Move Display)
    const bindExtToolbar = () => {
      for (const btn of doc.querySelectorAll("[data-ext-layout]")) {
        btn.addEventListener("click", () => {
          this.setPrefs({ extLayout: btn.dataset.extLayout });
        });
      }
      for (const btn of doc.querySelectorAll("[data-ext-quality]")) {
        btn.addEventListener("click", () => {
          this.setPrefs({ quality: btn.dataset.extQuality });
          this.onControlChange?.({ quality: this.prefs.quality }, "quality");
        });
      }
      const chkCollapse = doc.getElementById("chk-ext-autocollapse");
      if (chkCollapse) {
        chkCollapse.checked = this.prefs.autoCollapseMain;
        chkCollapse.addEventListener("change", (ev) => {
          this.setPrefs({ autoCollapseMain: ev.target.checked });
        });
      }
      const fsBtn = doc.getElementById("btn-ext-fullscreen");
      if (fsBtn) {
        fsBtn.addEventListener("click", () => {
          if (doc.fullscreenElement) {
            doc.exitFullscreen?.().catch(() => {});
          } else {
            doc.documentElement.requestFullscreen?.().catch(() => {});
          }
        });
      }
      const closeBtn = doc.getElementById("btn-ext-close");
      if (closeBtn) {
        closeBtn.addEventListener("click", () => this.close());
      }
      // Keyboard shortcuts inside 2nd screen: F = Fullscreen, Space = Freeze
      this.popupWin.addEventListener("keydown", (ev) => {
        if (ev.key === "f" || ev.key === "F") {
          fsBtn?.click();
        } else if (ev.code === "Space") {
          ev.preventDefault();
          const cur = this.extConsole?.getSettings();
          if (cur) {
            this.extConsole.setSettings({ isFrozen: !cur.isFrozen }, false);
          }
        }
      });
      this.popupWin.addEventListener("resize", () => {
        this.onRequestRender?.();
      });
    };

    bindExtToolbar();
    this._applyExtLayout();
    this.updateContextLabel(this._lastContextLabel);
    this.onStatusChange?.(this.getStatus());
    this.onRequestRender?.();
  }

  _applyExtLayout() {
    if (!this.popupWin || this.popupWin.closed) return;
    const doc = this.popupWin.document;
    const root = doc.getElementById("usm-ext-app");
    if (root) {
      root.dataset.layout = this.prefs.extLayout;
    }
    for (const btn of doc.querySelectorAll("[data-ext-layout]")) {
      btn.classList.toggle("is-active", btn.dataset.extLayout === this.prefs.extLayout);
    }
    for (const btn of doc.querySelectorAll("[data-ext-quality]")) {
      btn.classList.toggle("is-active", btn.dataset.extQuality === this.prefs.quality);
    }
    const chkCollapse = doc.getElementById("chk-ext-autocollapse");
    if (chkCollapse) chkCollapse.checked = this.prefs.autoCollapseMain;
  }

  updateContextLabel(text) {
    this._lastContextLabel = text || "";
    if (!this.popupWin || this.popupWin.closed) return;
    const el = this.popupWin.document.getElementById("usm-ext-context");
    if (el) el.textContent = this._lastContextLabel || "Monitor Ecográfico Clínico";
  }

  syncFromMain({ settings, probeSpec, pinnedIds }) {
    if (settings) this._lastSettings = { ...settings };
    if (probeSpec) this._lastProbeSpec = probeSpec;
    if (!this.extConsole) return;
    if (probeSpec) this.extConsole.syncProbeSpec(probeSpec);
    if (settings) this.extConsole.setSettings(settings, true);
    if (pinnedIds) {
      this.extConsole.pinnedIds = new Set(pinnedIds);
      this.extConsole.syncUi();
    }
    const dot = this.popupWin?.document?.getElementById("usm-ext-live-dot");
    if (dot && settings) dot.classList.toggle("is-frozen", Boolean(settings.isFrozen));
  }

  renderFrame(frameParams) {
    if (!this.isOpen || !this.extConsole || !this.popupWin || this.popupWin.closed) return null;
    return this.extConsole.render({
      ...frameParams,
      quality: frameParams.quality ?? this.prefs.quality,
    });
  }

  _handlePopupClosed() {
    clearInterval(this._pollTimer);
    this._pollTimer = null;
    this.popupWin = null;
    this.extConsole = null;
    this.extCanvas = null;
    if (this.isOpen) {
      this.isOpen = false;
      this.onStatusChange?.(this.getStatus());
      this.onRequestRender?.();
    }
  }

  close() {
    try {
      if (this.popupWin && !this.popupWin.closed) this.popupWin.close();
    } catch {
      // ignore
    }
    this._handlePopupClosed();
  }

  toggle(opts = {}) {
    if (this.isOpen && this.popupWin && !this.popupWin.closed) {
      this.close();
      return false;
    }
    return this.open(opts);
  }
}

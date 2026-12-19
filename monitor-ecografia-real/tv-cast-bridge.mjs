/**
 * Portable Universal Smart TV Cast & Live Wireless Stream Controller (`monitor-ecografia-real/`).
 *
 * Streams `ECO 2D · LIVE` in real time to ANY Smart TV (Samsung Tizen, LG webOS, Android TV,
 * Google TV, Fire TV, Apple TV / iPad, another tablet, or projector):
 *
 *   1. Universal Wi-Fi Code + QR (WebRTC P2P via lazy-loaded PeerJS):
 *      - Dedicated offscreen HD/1080p/Ultra B-Mode engine renders native TV resolution even if
 *        Screen 1's floating monitor is small or collapsed!
 *      - Dual transport: Smooth WebRTC Video (`captureStream`) + Automatic/Manual Universal
 *        JPEG Frame Stream fallback over DataChannel (works even on strict Smart TV decoders).
 *      - Bidirectional TV remote controls (Freeze, Color Doppler, Torniquete) + live telemetry.
 *   2. Direct Browser Cast (`PresentationRequest` API for Chromecast / Google TV / Android TV).
 *   3. One-click Cine TV Pop-Out for Samsung Smart View / DeX, Windows Miracast (Win+K), AirPlay, or HDMI.
 *
 * Zero dependencies on Eco Corazón (`src/` or `lib/`).
 */

import { BModeUltrasoundEngine } from "./bmode-engine.mjs?v=20261219t";
import { renderQrSvg } from "./qr-svg.mjs?v=20261219t";

const PREFS_KEY = "ecocardio_tv_cast_prefs_v1";
const PEERJS_URLS = [
  "https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js",
  "https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js",
];

const TV_RES_SPECS = {
  "720p":  { w: 960,  h: 640,  quality: "standard", label: "720p HD" },
  "1080p": { w: 1280, h: 860,  quality: "hd",       label: "1080p Full HD" },
  "ultra": { w: 1536, h: 1024, quality: "ultra",    label: "Ultra HD" },
};

const DEFAULT_TV_PREFS = {
  resolution: "1080p",   // "720p" | "1080p" | "ultra"
  fps: 30,               // 20 | 30 | 60
  transport: "auto",     // "auto" (WebRTC video + auto fallback) | "frames" (DataChannel universal)
  autoCollapseMain: false,
  tab: "wifi",           // "wifi" | "cast"
};

let _peerJsPromise = null;
function loadPeerJs() {
  if (typeof window !== "undefined" && window.Peer) {
    return Promise.resolve(window.Peer);
  }
  if (_peerJsPromise) return _peerJsPromise;
  _peerJsPromise = new Promise((resolve, reject) => {
    const tryIdx = (idx) => {
      if (idx >= PEERJS_URLS.length) {
        _peerJsPromise = null;
        reject(new Error("No se pudo cargar el motor WebRTC (PeerJS). Verifica tu conexión a internet."));
        return;
      }
      const script = document.createElement("script");
      script.src = PEERJS_URLS[idx];
      script.async = true;
      script.onload = () => {
        if (window.Peer) resolve(window.Peer);
        else tryIdx(idx + 1);
      };
      script.onerror = () => {
        script.remove();
        tryIdx(idx + 1);
      };
      document.head.appendChild(script);
    };
    tryIdx(0);
  });
  return _peerJsPromise;
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_TV_PREFS };
    return { ...DEFAULT_TV_PREFS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_TV_PREFS };
  }
}

function savePrefs(p) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    // ignore storage errors
  }
}

const SAVED_TVS_KEY = "ecocardio_saved_tvs_v1";

function loadSavedTvs() {
  try {
    const raw = localStorage.getItem(SAVED_TVS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((t) => t && t.tvId) : [];
  } catch {
    return [];
  }
}

function saveSavedTvs(list) {
  try {
    localStorage.setItem(SAVED_TVS_KEY, JSON.stringify(list.slice(0, 8)));
  } catch {
    // ignore storage errors
  }
}

function getHostDeviceName() {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
  if (/SM-X|SM-T|Tab/i.test(ua)) return "Eco Corazón (Galaxy Tab)";
  if (/iPad/i.test(ua)) return "Eco Corazón (iPad)";
  if (/Android/i.test(ua)) return "Eco Corazón (Android)";
  if (/Mac/i.test(ua)) return "Eco Corazón (Mac)";
  if (/Win/i.test(ua)) return "Eco Corazón (PC Windows)";
  return "Eco Corazón";
}

function generateRoomCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export class UniversalTvCastBridge {
  constructor({
    receiverPath = "./tv.html",
    dualScreenUrl = "./monitor-ecografia-real/dual-screen-monitor.html?v=20261219t",
    onStatusChange = null,
    onRemoteControlChange = null,
    onRequestRender = null,
    onOpenDualCine = null,
  } = {}) {
    this.receiverPath = receiverPath;
    this.dualScreenUrl = dualScreenUrl;
    this.onStatusChange = onStatusChange;
    this.onRemoteControlChange = onRemoteControlChange;
    this.onRequestRender = onRequestRender;
    this.onOpenDualCine = onOpenDualCine;

    this.prefs = loadPrefs();
    this.savedTvs = loadSavedTvs();
    // Live wireless status per saved tvId: "idle" | "scanning" | "online" | "offline" | "inviting" | "connected" | "declined"
    this.tvStates = new Map();
    this._activeInvites = new Map();
    this.hostName = getHostDeviceName();

    this.roomCode = generateRoomCode();
    this.peer = null;
    this.peerReady = false;
    this.isStreaming = false;
    this.isModalOpen = false;
    this.statusText = "Desconectado";
    this.errorText = "";
    this.contextLabel = "ECO 2D · LIVE";
    this.lastSettings = {};

    // Connected TV clients: peerId -> { conn, call, mode: "video"|"frames", label, tvId }
    this.clients = new Map();
    this._mediaStream = null;
    this._lastFrameSendTs = 0;
    this._lastFrameParams = null;

    // Dedicated offscreen HD/1080p/Ultra TV rendering canvas & B-Mode engine
    this._tvCanvas = document.createElement("canvas");
    this._tvEngine = null;
    this._applyCanvasResolution();

    // Native Presentation API state (Chromecast / Google TV / Android TV)
    this._presentationReq = null;
    this._presentationConn = null;
    this._presentationAvailable = typeof window !== "undefined" && "PresentationRequest" in window;

    this._modalEl = null;
    this._els = {};
    this._buildModalDom();
    this._bindModalEvents();
  }

  get hasConnectedTvs() {
    return this.clients.size > 0;
  }

  get isActive() {
    return this.isStreaming && this.clients.size > 0;
  }

  getPrefs() {
    return { ...this.prefs };
  }

  getReceiverUrl(withRoom = true) {
    try {
      const url = new URL(this.receiverPath, window.location.href);
      if (withRoom) url.searchParams.set("room", this.roomCode);
      return url.toString();
    } catch {
      return withRoom ? `${this.receiverPath}?room=${this.roomCode}` : this.receiverPath;
    }
  }

  getShortDisplayUrl() {
    try {
      const url = new URL(this.receiverPath, window.location.href);
      return `${url.host}${url.pathname}`;
    } catch {
      return "tv.html";
    }
  }

  _applyCanvasResolution() {
    const spec = TV_RES_SPECS[this.prefs.resolution] || TV_RES_SPECS["1080p"];
    // Render at 2x retina DPR (e.g. 640x430 logical * 2 = crisp 1280x860 physical pixels)
    // so text, depth ruler, and margin callouts stay sharp AND legible from 3m on a Smart TV!
    this._tvCanvas._virtualDpr = 2;
    this._tvCanvas._virtualWidth = Math.round(spec.w / 2);
    this._tvCanvas._virtualHeight = Math.round(spec.h / 2);
    if (this._tvCanvas.width !== spec.w || this._tvCanvas.height !== spec.h) {
      this._tvCanvas.width = spec.w;
      this._tvCanvas.height = spec.h;
      this._tvCanvas.style.width = `${spec.w}px`;
      this._tvCanvas.style.height = `${spec.h}px`;
    }
  }

  _ensureTvEngine() {
    if (!this._tvEngine) {
      this._tvEngine = new BModeUltrasoundEngine(this._tvCanvas);
    }
    return this._tvEngine;
  }

  _emitStatus() {
    this._syncModalUi();
    this.onStatusChange?.({
      isStreaming: this.isStreaming,
      peerReady: this.peerReady,
      clientCount: this.clients.size,
      roomCode: this.roomCode,
      autoCollapseMain: this.prefs.autoCollapseMain,
      statusText: this.statusText,
    });
  }

  openModal() {
    this.isModalOpen = true;
    this._modalEl.hidden = false;
    this._syncModalUi();
    if (!this.isStreaming) {
      this.startSession();
    } else if (this.peerReady) {
      this.scanSavedTvs();
    }
  }

  closeModal() {
    this.isModalOpen = false;
    this._modalEl.hidden = true;
  }

  toggleModal() {
    if (this.isModalOpen) this.closeModal();
    else this.openModal();
  }

  rememberTv(tvId, tvName) {
    if (!tvId) return;
    const cleanId = String(tvId).replace(/[^a-z0-9_-]/gi, "").slice(0, 20);
    if (!cleanId) return;
    const label = String(tvName || "Smart TV").trim().slice(0, 36) || "Smart TV";
    const existing = this.savedTvs.find((t) => t.tvId === cleanId);
    if (existing) {
      existing.tvName = label;
      existing.lastSeen = Date.now();
    } else {
      this.savedTvs.unshift({ tvId: cleanId, tvName: label, lastSeen: Date.now() });
    }
    saveSavedTvs(this.savedTvs);
    this._syncModalUi();
  }

  forgetTv(tvId) {
    this.savedTvs = this.savedTvs.filter((t) => t.tvId !== tvId);
    this.tvStates.delete(tvId);
    saveSavedTvs(this.savedTvs);
    this._syncModalUi();
  }

  scanSavedTvs() {
    if (!this.peer || !this.peerReady || this.peer.destroyed || this.savedTvs.length === 0) {
      this._syncModalUi();
      return;
    }
    for (const tv of this.savedTvs) {
      const targetPeerId = `ecocardio-tvdev-${tv.tvId}`;
      // Skip if already actively streaming to this TV or waiting for user to click Accept
      const isAlreadyConnected = Array.from(this.clients.values()).some((c) => c.tvId === tv.tvId || c.conn?.peer === targetPeerId);
      if (isAlreadyConnected) {
        this.tvStates.set(tv.tvId, "connected");
        continue;
      }
      if (this._activeInvites.has(tv.tvId)) {
        this.tvStates.set(tv.tvId, "inviting");
        continue;
      }

      this.tvStates.set(tv.tvId, "scanning");
      try {
        const probeConn = this.peer.connect(targetPeerId, { reliable: true });
        let settled = false;
        const done = (state) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (this.tvStates.get(tv.tvId) === "scanning") {
            this.tvStates.set(tv.tvId, state);
          }
          try { probeConn.close(); } catch { /* ignore */ }
          this._syncModalUi();
        };
        const timer = setTimeout(() => done("offline"), 3400);
        probeConn.on("open", () => {
          try {
            probeConn.send({ type: "ping-tv", hostName: this.hostName });
          } catch {
            done("offline");
          }
        });
        probeConn.on("data", (msg) => {
          if (msg?.type === "pong-tv") {
            if (msg.tvName) this.rememberTv(tv.tvId, msg.tvName);
            done("online");
          }
        });
        probeConn.on("error", () => done("offline"));
        probeConn.on("close", () => done("offline"));
      } catch {
        this.tvStates.set(tv.tvId, "offline");
      }
    }
    this._syncModalUi();
  }

  sendWirelessInvite(tvId) {
    const tv = this.savedTvs.find((t) => t.tvId === tvId);
    if (!tv) return;
    if (!this.peer || !this.peerReady || this.peer.destroyed) {
      this.startSession(false);
      return;
    }

    // Cancel any stale pending invite for this TV
    const prev = this._activeInvites.get(tvId);
    if (prev) {
      try { prev.close(); } catch { /* ignore */ }
      this._activeInvites.delete(tvId);
    }

    const targetPeerId = `ecocardio-tvdev-${tv.tvId}`;
    this.tvStates.set(tvId, "inviting");
    this.errorText = "";
    this.statusText = `Enviando señal a ${tv.tvName} · Pulsa [Aceptar] en la TV…`;
    this._emitStatus();

    const conn = this.peer.connect(targetPeerId, { reliable: true });
    this._activeInvites.set(tvId, conn);

    const inviteTimeout = setTimeout(() => {
      if (this._activeInvites.get(tvId) === conn) {
        this._activeInvites.delete(tvId);
        this.tvStates.set(tvId, "offline");
        this.statusText = `${tv.tvName} no respondió. Verifica que tv.html esté abierta en la TV.`;
        try { conn.close(); } catch { /* ignore */ }
        this._emitStatus();
      }
    }, 35000);

    conn.on("open", () => {
      const spec = TV_RES_SPECS[this.prefs.resolution] || TV_RES_SPECS["1080p"];
      conn.send({
        type: "invite-stream",
        hostName: this.hostName,
        room: this.roomCode,
        resolution: this.prefs.resolution,
        resLabel: spec.label,
        fps: this.prefs.fps,
        transport: this.prefs.transport === "frames" ? "frames" : "video",
        contextLabel: this.contextLabel,
        settings: this.lastSettings,
      });
    });

    conn.on("data", (msg) => {
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "invite-accepted") {
        clearTimeout(inviteTimeout);
        this._activeInvites.delete(tvId);
        if (msg.tvName) this.rememberTv(tvId, msg.tvName);
        this.tvStates.set(tvId, "connected");
        // Promote accepted connection to active live TV client immediately!
        this._attachActiveClient(conn, {
          tvId,
          label: msg.tvName || tv.tvName,
          preferFrames: Boolean(msg.preferFrames),
          alreadyOpen: true,
        });
      } else if (msg.type === "invite-declined") {
        clearTimeout(inviteTimeout);
        this._activeInvites.delete(tvId);
        this.tvStates.set(tvId, "declined");
        this.statusText = `Solicitud rechazada en ${tv.tvName}`;
        try { conn.close(); } catch { /* ignore */ }
        this._emitStatus();
      }
    });

    conn.on("error", () => {
      if (this._activeInvites.get(tvId) === conn) {
        clearTimeout(inviteTimeout);
        this._activeInvites.delete(tvId);
        this.tvStates.set(tvId, "offline");
        this.statusText = `No se encontró señal de ${tv.tvName}.`;
        this._emitStatus();
      }
    });
  }

  async startSession(regenerateCode = false) {
    if (regenerateCode) {
      this.stopSession(true);
      this.roomCode = generateRoomCode();
    } else if (this.peer && !this.peer.destroyed) {
      this._syncModalUi();
      return;
    }

    this.errorText = "";
    this.isStreaming = true;
    this.peerReady = false;
    this.statusText = "Preparando señal inalámbrica…";
    this._emitStatus();

    try {
      const PeerCtor = await loadPeerJs();
      if (!this.isStreaming) return; // stopped while loading

      const peerId = `ecocardio-tv-${this.roomCode}`;
      const peer = new PeerCtor(peerId, {
        debug: 0,
        config: {
          iceServers: [
            { urls: "stun:stun.l.google.com:19302" },
            { urls: "stun:stun1.l.google.com:19302" },
            { urls: "stun:stun.cloudflare.com:3478" },
          ],
        },
      });
      this.peer = peer;

      peer.on("open", () => {
        if (this.peer !== peer) return;
        this.peerReady = true;
        this.errorText = "";
        this.statusText = `Señal lista · Código ${this.roomCode}`;
        this._emitStatus();
        // Automatically detect any remembered Smart TVs currently listening!
        this.scanSavedTvs();
      });

      peer.on("connection", (conn) => {
        if (this.peer !== peer) return;
        this._handleIncomingTv(conn);
      });

      peer.on("error", (err) => {
        if (this.peer !== peer) return;
        if (err?.type === "unavailable-id") {
          // Room code collided; auto-pick a fresh 4-digit room code
          this.roomCode = generateRoomCode();
          this.stopSession(true);
          this.startSession(false);
          return;
        }
        if (err?.type === "peer-unavailable") {
          // Expected while scanning offline saved TVs — handled per-probe cleanly
          return;
        }
        this.errorText =
          err?.type === "network" || err?.type === "server-error"
            ? "Sin conexión al servidor de emparejamiento. Puedes usar Cast directo o HDMI / Smart View."
            : `Aviso de conexión: ${err?.message || err?.type || "reintentando"}`;
        this.statusText = "Conexión en espera";
        this._emitStatus();
      });

      peer.on("disconnected", () => {
        if (this.peer !== peer || peer.destroyed) return;
        this.statusText = "Reconectando sala…";
        this._emitStatus();
        try {
          peer.reconnect();
        } catch {
          // ignore
        }
      });
    } catch (err) {
      this.peerReady = false;
      this.errorText = err?.message || "No se pudo iniciar la sala Wi-Fi.";
      this.statusText = "Solo modo local / HDMI disponible";
      this._emitStatus();
    }
  }

  _handleIncomingTv(conn) {
    this._attachActiveClient(conn, { alreadyOpen: false });
  }

  _attachActiveClient(conn, { tvId = null, label = "Smart TV", preferFrames = false, alreadyOpen = false } = {}) {
    const id = conn.peer;
    const entry = {
      conn,
      call: null,
      mode: preferFrames || this.prefs.transport === "frames" ? "frames" : "video",
      label,
      tvId,
    };
    this.clients.set(id, entry);

    const onReadyOpen = () => {
      this.statusText = `${this.clients.size} TV conectada${this.clients.size > 1 ? "s" : ""} en vivo`;
      if (entry.tvId) this.tvStates.set(entry.tvId, "connected");
      this._emitStatus();

      // Ensure at least one fresh frame is painted on the TV canvas before starting video stream
      this.onRequestRender?.();

      const spec = TV_RES_SPECS[this.prefs.resolution] || TV_RES_SPECS["1080p"];
      conn.send({
        type: "hello",
        room: this.roomCode,
        resolution: this.prefs.resolution,
        resLabel: spec.label,
        fps: this.prefs.fps,
        transport: entry.mode,
        contextLabel: this.contextLabel,
        settings: this.lastSettings,
      });

      if (entry.mode === "video") {
        this._startVideoCallForClient(entry);
      } else {
        this._sendSingleFrameToClient(entry, true);
      }
    };

    if (alreadyOpen && conn.open) onReadyOpen();
    else conn.on("open", onReadyOpen);

    conn.on("data", (msg) => {
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "tv-ready") {
        entry.label = msg.tvName || msg.deviceLabel || "Smart TV";
        if (msg.tvId) {
          entry.tvId = msg.tvId;
          this.rememberTv(msg.tvId, entry.label);
          this.tvStates.set(msg.tvId, "connected");
        }
        if (msg.preferFrames) {
          entry.mode = "frames";
          this._closeCall(entry);
          this._sendSingleFrameToClient(entry, true);
        }
        this._emitStatus();
      } else if (msg.type === "fallback-frames") {
        entry.mode = "frames";
        this._closeCall(entry);
        this._sendSingleFrameToClient(entry, true);
        this._emitStatus();
      } else if (msg.type === "remote-cmd" && msg.patch) {
        this.onRemoteControlChange?.(msg.patch);
      }
    });

    const cleanup = () => {
      this._closeCall(entry);
      this.clients.delete(id);
      if (entry.tvId) this.tvStates.set(entry.tvId, "online");
      if (this.clients.size === 0 && this.peerReady) {
        this.statusText = `Señal lista · Código ${this.roomCode}`;
      } else if (this.clients.size > 0) {
        this.statusText = `${this.clients.size} TV conectada${this.clients.size > 1 ? "s" : ""} en vivo`;
      }
      this._emitStatus();
    };

    conn.on("close", cleanup);
    conn.on("error", cleanup);
  }

  _ensureMediaStream() {
    if (this._mediaStream) return this._mediaStream;
    if (typeof this._tvCanvas.captureStream !== "function") return null;
    try {
      this._mediaStream = this._tvCanvas.captureStream(this.prefs.fps || 30);
      return this._mediaStream;
    } catch {
      return null;
    }
  }

  _resetMediaStream() {
    if (this._mediaStream) {
      for (const track of this._mediaStream.getTracks()) {
        try { track.stop(); } catch { /* ignore */ }
      }
      this._mediaStream = null;
    }
  }

  _closeCall(entry) {
    if (entry.call) {
      try { entry.call.close(); } catch { /* ignore */ }
      entry.call = null;
    }
  }

  _startVideoCallForClient(entry) {
    const stream = this._ensureMediaStream();
    if (!stream || !this.peer || this.peer.destroyed) {
      // Automatic fallback to universal DataChannel frames
      entry.mode = "frames";
      try {
        entry.conn.send({ type: "transport-mode", transport: "frames" });
      } catch { /* ignore */ }
      this._sendSingleFrameToClient(entry, true);
      return;
    }
    this._closeCall(entry);
    try {
      const call = this.peer.call(entry.conn.peer, stream);
      entry.call = call;
      call.on("error", () => {
        entry.mode = "frames";
        try {
          entry.conn.send({ type: "transport-mode", transport: "frames" });
        } catch { /* ignore */ }
        this._sendSingleFrameToClient(entry, true);
      });
    } catch {
      entry.mode = "frames";
      this._sendSingleFrameToClient(entry, true);
    }
  }

  _sendSingleFrameToClient(entry, force = false) {
    if (!entry.conn || !entry.conn.open) return;
    // Avoid backpressure flooding slow Wi-Fi TVs
    const buffered = entry.conn.dataChannel?.bufferedAmount || 0;
    if (!force && buffered > 280000) return;
    try {
      const dataUrl = this._tvCanvas.toDataURL("image/jpeg", 0.82);
      entry.conn.send({ type: "frame", dataUrl, ts: Date.now() });
    } catch {
      // ignore encode errors
    }
  }

  stopSession(silent = false) {
    for (const invConn of this._activeInvites.values()) {
      try { invConn.close(); } catch { /* ignore */ }
    }
    this._activeInvites.clear();
    for (const entry of this.clients.values()) {
      this._closeCall(entry);
      try { entry.conn.close(); } catch { /* ignore */ }
    }
    this.clients.clear();
    this.tvStates.clear();
    this._resetMediaStream();
    if (this.peer) {
      try { this.peer.destroy(); } catch { /* ignore */ }
      this.peer = null;
    }
    this.isStreaming = false;
    this.peerReady = false;
    this.statusText = "Transmisión detenida";
    if (!silent) this._emitStatus();
  }

  /**
   * Render a native TV-resolution B-Mode ultrasound frame whenever >= 1 TV is connected!
   * Zero CPU cost when no TV is connected.
   */
  renderFrame(frameParams) {
    this._lastFrameParams = frameParams;
    if (!this.isStreaming || this.clients.size === 0) return;

    const spec = TV_RES_SPECS[this.prefs.resolution] || TV_RES_SPECS["1080p"];
    this._applyCanvasResolution();
    const engine = this._ensureTvEngine();
    engine.render({
      ...frameParams,
      quality: spec.quality,
      interactive: false, // Always crisp HD on TV!
    });

    // Push JPEG frames to any TV client using Universal DataChannel fallback mode
    const now = performance.now();
    const minIntervalMs = Math.max(33, Math.round(1000 / Math.min(24, this.prefs.fps || 24)));
    if (now - this._lastFrameSendTs >= minIntervalMs) {
      let sent = false;
      for (const entry of this.clients.values()) {
        if (entry.mode === "frames" && entry.conn?.open) {
          this._sendSingleFrameToClient(entry, false);
          sent = true;
        }
      }
      if (sent) this._lastFrameSendTs = now;
    }
  }

  syncState({ settings, contextLabel } = {}) {
    if (settings) this.lastSettings = { ...this.lastSettings, ...settings };
    if (contextLabel) this.contextLabel = contextLabel;
    if (this.clients.size === 0) return;
    const payload = {
      type: "state-sync",
      contextLabel: this.contextLabel,
      settings: this.lastSettings,
    };
    for (const entry of this.clients.values()) {
      if (entry.conn?.open) {
        try { entry.conn.send(payload); } catch { /* ignore */ }
      }
    }
  }

  async startDirectCast() {
    if (!this._presentationAvailable) {
      this.errorText = "Tu navegador no soporta Cast directo (usa Chrome/Edge o conéctate por Código + QR).";
      this._syncModalUi();
      return false;
    }
    try {
      const castUrl = this.getReceiverUrl(true);
      if (!this.isStreaming) await this.startSession();
      const req = new window.PresentationRequest([castUrl]);
      this._presentationReq = req;
      const conn = await req.start();
      this._presentationConn = conn;
      this.errorText = "";
      this.statusText = "Cast directo iniciado en TV";
      this._emitStatus();
      conn.addEventListener("terminate", () => {
        this._presentationConn = null;
        this._emitStatus();
      });
      return true;
    } catch (err) {
      if (err?.name !== "AbortError" && err?.name !== "NotAllowedError") {
        this.errorText = "No se detectaron dispositivos Chromecast/Google TV activos. Usa el Código + QR (funciona en Samsung TV y cualquier Smart TV).";
      }
      this._syncModalUi();
      return false;
    }
  }

  _updatePref(patch) {
    const prevRes = this.prefs.resolution;
    const prevFps = this.prefs.fps;
    const prevTransport = this.prefs.transport;
    Object.assign(this.prefs, patch);
    savePrefs(this.prefs);

    if (prevRes !== this.prefs.resolution || prevFps !== this.prefs.fps) {
      this._applyCanvasResolution();
      this._resetMediaStream();
      if (this.clients.size > 0) {
        this.onRequestRender?.();
        const spec = TV_RES_SPECS[this.prefs.resolution] || TV_RES_SPECS["1080p"];
        for (const entry of this.clients.values()) {
          if (entry.conn?.open) {
            try {
              entry.conn.send({
                type: "hello",
                room: this.roomCode,
                resolution: this.prefs.resolution,
                resLabel: spec.label,
                fps: this.prefs.fps,
                transport: entry.mode,
                contextLabel: this.contextLabel,
                settings: this.lastSettings,
              });
            } catch { /* ignore */ }
          }
          if (entry.mode === "video") this._startVideoCallForClient(entry);
        }
      }
    }

    if (prevTransport !== this.prefs.transport && this.clients.size > 0) {
      const wantFrames = this.prefs.transport === "frames";
      for (const entry of this.clients.values()) {
        entry.mode = wantFrames ? "frames" : "video";
        if (entry.conn?.open) {
          try { entry.conn.send({ type: "transport-mode", transport: entry.mode }); } catch { /* ignore */ }
        }
        if (wantFrames) {
          this._closeCall(entry);
          this._sendSingleFrameToClient(entry, true);
        } else {
          this._startVideoCallForClient(entry);
        }
      }
    }

    this._emitStatus();
  }

  _buildModalDom() {
    const el = document.createElement("div");
    el.id = "usm-tv-modal";
    el.className = "usm-tv-backdrop";
    el.hidden = true;
    el.innerHTML = `
      <div class="usm-tv-dialog" role="dialog" aria-modal="true" aria-labelledby="usm-tv-title">
        <div class="usm-tv-head">
          <div class="usm-tv-title-wrap">
            <span class="usm-tv-dot" id="usm-tv-dot"></span>
            <div>
              <h3 id="usm-tv-title">Transmitir Monitor Ecográfico a Smart TV</h3>
              <p class="usm-tv-sub" id="usm-tv-status">Universal · Samsung TV · LG · Android TV · Chromecast · Tablet</p>
            </div>
          </div>
          <button type="button" class="usm-tv-close" id="btn-usm-tv-close" title="Cerrar ventana">✕</button>
        </div>

        <div class="usm-tv-tabs" role="tablist">
          <button type="button" class="usm-tv-tab is-active" data-tv-tab="wifi">📡 Código + QR (Samsung / Universal)</button>
          <button type="button" class="usm-tv-tab" data-tv-tab="cast">📺 Cast Directo / Smart View / HDMI</button>
        </div>

        <div class="usm-tv-body" id="usm-tv-pane-wifi">
          <div class="usm-tv-recognized-box">
            <div class="usm-tv-rec-head">
              <strong>📡 TVs Reconocidas (Señal inalámbrica → Aceptar en TV)</strong>
              <button type="button" id="btn-usm-tv-scan" class="usm-tv-btn-sm" title="Buscar nuevamente TVs vinculadas en línea">↻ Buscar TVs</button>
            </div>
            <div id="usm-tv-rec-list" class="usm-tv-rec-list"></div>
          </div>

          <div class="usm-tv-pair-grid">
            <div class="usm-tv-qr-card">
              <div id="usm-tv-qr" class="usm-tv-qr-box"></div>
              <span class="usm-tv-qr-hint">Escanea con celular/tablet o abre en el navegador de tu TV</span>
            </div>
            <div class="usm-tv-code-card">
              <div class="usm-tv-step">1. Primera vez en tu <strong>Samsung TV</strong> (o cualquier Smart TV): abre</div>
              <div class="usm-tv-url-row">
                <code id="usm-tv-short-url">tv.html</code>
                <button type="button" id="btn-usm-tv-copy" class="usm-tv-btn-sm">Copiar</button>
              </div>
              <div class="usm-tv-step">2. Ingresa este <strong>código</strong> 1 vez (después tu TV queda vinculada arriba):</div>
              <div class="usm-tv-code-row">
                <span class="usm-tv-code" id="usm-tv-code">----</span>
                <button type="button" id="btn-usm-tv-regen" class="usm-tv-btn-sm" title="Generar un nuevo código de 4 dígitos">↻ Nuevo</button>
              </div>
              <div class="usm-tv-live-pill" id="usm-tv-live-pill">Preparando señal…</div>
            </div>
          </div>

          <div class="usm-tv-error" id="usm-tv-error" hidden></div>

          <div class="usm-tv-options">
            <div class="usm-tv-opt-row">
              <span>Resolución TV</span>
              <div class="usm-tv-pills">
                <button type="button" data-tv-res="720p">720p</button>
                <button type="button" data-tv-res="1080p">1080p HD</button>
                <button type="button" data-tv-res="ultra">Ultra</button>
              </div>
            </div>
            <div class="usm-tv-opt-row">
              <span>Fluidez</span>
              <div class="usm-tv-pills">
                <button type="button" data-tv-fps="20">20 FPS</button>
                <button type="button" data-tv-fps="30">30 FPS</button>
                <button type="button" data-tv-fps="60">60 FPS</button>
              </div>
            </div>
            <div class="usm-tv-opt-row">
              <span>Compatibilidad TV</span>
              <div class="usm-tv-pills usm-tv-pills-2">
                <button type="button" data-tv-trans="auto" title="Video WebRTC fluido con respaldo automático">Video Fluido</button>
                <button type="button" data-tv-trans="frames" title="Envía fotogramas en vivo por DataChannel (ideal para navegadores de Smart TV antiguos)">Universal (Frames)</button>
              </div>
            </div>
            <label class="usm-tv-check">
              <input type="checkbox" id="chk-usm-tv-hide-p1" />
              <span>Ocultar monitor en Pantalla 1 cuando la TV esté conectada (solo 3D aquí)</span>
            </label>
          </div>
        </div>

        <div class="usm-tv-body" id="usm-tv-pane-cast" hidden>
          <div class="usm-tv-alt-cards">
            <div class="usm-tv-alt-card">
              <strong>📺 Chromecast / Google TV / Android TV</strong>
              <p>Envía la vista del ecógrafo directo desde Chrome/Edge a dispositivos Cast en tu Wi-Fi.</p>
              <button type="button" id="btn-usm-tv-cast-api" class="usm-tv-btn-primary">Buscar TV / Chromecast</button>
            </div>
            <div class="usm-tv-alt-card">
              <strong>🔌 Samsung Smart View · DeX · Windows Win+K · HDMI · AirPlay</strong>
              <p>Abre el monitor en <strong>Modo Cine TV</strong> (sin bordes) listo para proyectar directo a tu TV Samsung con su cartel nativo <em>Aceptar</em>.</p>
              <button type="button" id="btn-usm-tv-open-cine" class="usm-tv-btn-amber">Abrir Modo TV Cine (2.ª Pantalla)</button>
            </div>
          </div>
          <div class="usm-tv-tips">
            <strong>Señal inalámbrica con "Aceptar" en tu Samsung TV:</strong>
            <ul>
              <li><strong>Universal desde el navegador de la TV:</strong> guarda <code>tv.html</code> en favoritos de tu TV Samsung; al abrirlo, la TV escucha la señal inalámbrica automáticamente y al pulsar <em>Enviar señal</em> aquí, te muestra el cartel gigante <strong>[ ✓ Aceptar ]</strong> (solo aprietas OK en el control).</li>
              <li><strong>Señal inalámbrica nativa del sistema (sin abrir navegador en la TV):</strong> en Windows pulsa <code>Win + K</code> (o <em>Smart View</em> en Galaxy Tab) → elige tu TV Samsung → pulsa <strong>Aceptar</strong> en la TV → haz clic en <em>Abrir Modo TV Cine</em> arriba.</li>
            </ul>
          </div>
        </div>

        <div class="usm-tv-foot">
          <button type="button" id="btn-usm-tv-stop" class="usm-tv-btn-danger">Detener transmisión</button>
          <button type="button" id="btn-usm-tv-test-tab" class="usm-tv-btn-sm" title="Abre una pestaña local de vista previa de cómo se ve en la TV">Vista previa TV ↗</button>
          <button type="button" id="btn-usm-tv-done" class="usm-tv-btn-sm">Listo (mantener en vivo)</button>
        </div>
      </div>
    `;
    document.body.appendChild(el);
    this._modalEl = el;

    const q = (sel) => el.querySelector(sel);
    this._els = {
      dot: q("#usm-tv-dot"),
      status: q("#usm-tv-status"),
      closeBtn: q("#btn-usm-tv-close"),
      doneBtn: q("#btn-usm-tv-done"),
      stopBtn: q("#btn-usm-tv-stop"),
      testTabBtn: q("#btn-usm-tv-test-tab"),
      scanBtn: q("#btn-usm-tv-scan"),
      recList: q("#usm-tv-rec-list"),
      tabs: Array.from(el.querySelectorAll("[data-tv-tab]")),
      paneWifi: q("#usm-tv-pane-wifi"),
      paneCast: q("#usm-tv-pane-cast"),
      qrBox: q("#usm-tv-qr"),
      shortUrl: q("#usm-tv-short-url"),
      copyBtn: q("#btn-usm-tv-copy"),
      code: q("#usm-tv-code"),
      regenBtn: q("#btn-usm-tv-regen"),
      livePill: q("#usm-tv-live-pill"),
      errorBox: q("#usm-tv-error"),
      resBtns: Array.from(el.querySelectorAll("[data-tv-res]")),
      fpsBtns: Array.from(el.querySelectorAll("[data-tv-fps]")),
      transBtns: Array.from(el.querySelectorAll("[data-tv-trans]")),
      hideP1Chk: q("#chk-usm-tv-hide-p1"),
      castApiBtn: q("#btn-usm-tv-cast-api"),
      openCineBtn: q("#btn-usm-tv-open-cine"),
    };
  }

  _bindModalEvents() {
    const e = this._els;
    e.closeBtn.addEventListener("click", () => this.closeModal());
    e.doneBtn.addEventListener("click", () => this.closeModal());
    this._modalEl.addEventListener("click", (ev) => {
      if (ev.target === this._modalEl) this.closeModal();
    });
    window.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && this.isModalOpen) this.closeModal();
    });

    for (const tab of e.tabs) {
      tab.addEventListener("click", () => {
        this._updatePref({ tab: tab.dataset.tvTab || "wifi" });
      });
    }

    e.scanBtn.addEventListener("click", () => {
      if (!this.peerReady) this.startSession(false);
      else this.scanSavedTvs();
    });

    e.recList.addEventListener("click", (ev) => {
      const inviteBtn = ev.target.closest("[data-tv-invite]");
      if (inviteBtn) {
        this.sendWirelessInvite(inviteBtn.dataset.tvInvite);
        return;
      }
      const forgetBtn = ev.target.closest("[data-tv-forget]");
      if (forgetBtn) {
        this.forgetTv(forgetBtn.dataset.tvForget);
      }
    });

    e.copyBtn.addEventListener("click", async () => {
      const fullUrl = this.getReceiverUrl(true);
      try {
        await navigator.clipboard.writeText(fullUrl);
        e.copyBtn.textContent = "✓ Copiado";
        setTimeout(() => { e.copyBtn.textContent = "Copiar"; }, 1600);
      } catch {
        window.prompt("Copia este enlace para abrirlo en la TV:", fullUrl);
      }
    });

    e.regenBtn.addEventListener("click", () => {
      this.startSession(true);
    });

    for (const btn of e.resBtns) {
      btn.addEventListener("click", () => this._updatePref({ resolution: btn.dataset.tvRes }));
    }
    for (const btn of e.fpsBtns) {
      btn.addEventListener("click", () => this._updatePref({ fps: Number(btn.dataset.tvFps) }));
    }
    for (const btn of e.transBtns) {
      btn.addEventListener("click", () => this._updatePref({ transport: btn.dataset.tvTrans }));
    }
    e.hideP1Chk.addEventListener("change", () => {
      this._updatePref({ autoCollapseMain: e.hideP1Chk.checked });
    });

    e.castApiBtn.addEventListener("click", () => this.startDirectCast());
    e.openCineBtn.addEventListener("click", () => {
      this.closeModal();
      if (this.onOpenDualCine) this.onOpenDualCine();
      else window.open(this.dualScreenUrl, "ecocardio_dual_screen_monitor", "width=1280,height=800,resizable=yes");
    });

    e.testTabBtn.addEventListener("click", () => {
      window.open(this.getReceiverUrl(true), "_blank", "noopener");
    });

    e.stopBtn.addEventListener("click", () => {
      this.stopSession();
      this.closeModal();
    });
  }

  _renderRecognizedTvs() {
    const listEl = this._els.recList;
    if (!listEl) return;
    if (this.savedTvs.length === 0) {
      listEl.innerHTML =
        `<div class="usm-tv-rec-empty">Vincula tu <strong>Samsung TV</strong> 1 sola vez con el código o QR de abajo; después aparecerá aquí automáticamente para enviar señal con <strong>[ ✓ Aceptar ]</strong> en la TV.</div>`;
      return;
    }

    const esc = (str) => String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
    const statusLabel = {
      connected: "● Transmitiendo en vivo",
      online: "● Señal lista (disponible)",
      inviting: "Esperando [Aceptar] en la TV…",
      scanning: "Buscando señal…",
      declined: "Rechazada en la TV",
      offline: "Abre tv.html en la TV para recibir",
      idle: "Vinculada",
    };

    listEl.innerHTML = this.savedTvs
      .map((tv) => {
        const st = this.tvStates.get(tv.tvId) || "idle";
        const isLive = st === "connected";
        const isOnline = st === "online";
        const isInviting = st === "inviting";
        const btnText = isLive ? "En vivo ✓" : isInviting ? "Esperando TV…" : "Enviar señal";
        const btnDisabled = isLive || isInviting || !this.peerReady ? "disabled" : "";
        return `
          <div class="usm-tv-rec-item is-${st}">
            <div class="usm-tv-rec-info">
              <span class="usm-tv-rec-dot is-${st}"></span>
              <div class="usm-tv-rec-text">
                <strong>📺 ${esc(tv.tvName)}</strong>
                <span>${statusLabel[st] || "Vinculada"}</span>
              </div>
            </div>
            <div class="usm-tv-rec-actions">
              <button type="button" class="usm-tv-btn-primary ${isOnline ? "is-pulse" : ""}" data-tv-invite="${esc(tv.tvId)}" ${btnDisabled}>${btnText}</button>
              <button type="button" class="usm-tv-btn-sm" data-tv-forget="${esc(tv.tvId)}" title="Olvidar esta TV">✕</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  _syncModalUi() {
    const e = this._els;
    if (!e.code) return;

    this._renderRecognizedTvs();

    const fullUrl = this.getReceiverUrl(true);
    if (this._lastQrUrl !== fullUrl) {
      this._lastQrUrl = fullUrl;
      try {
        e.qrBox.innerHTML = renderQrSvg(fullUrl, { px: 164 });
      } catch {
        e.qrBox.textContent = fullUrl;
      }
    }

    e.shortUrl.textContent = this.getShortDisplayUrl();
    e.code.textContent = this.roomCode;
    e.dot.classList.toggle("is-live", this.clients.size > 0);
    e.dot.classList.toggle("is-ready", this.peerReady && this.clients.size === 0);
    e.status.textContent = this.statusText;

    e.livePill.textContent =
      this.clients.size > 0
        ? `● ${this.clients.size} TV conectada${this.clients.size > 1 ? "s" : ""} · ${(TV_RES_SPECS[this.prefs.resolution] || TV_RES_SPECS["1080p"]).label} · ${this.prefs.fps} FPS`
        : this.peerReady
          ? `● Sala ${this.roomCode} activa · Esperando TV…`
          : this.statusText;
    e.livePill.classList.toggle("is-connected", this.clients.size > 0);

    e.errorBox.hidden = !this.errorText;
    e.errorBox.textContent = this.errorText;

    for (const tab of e.tabs) {
      tab.classList.toggle("is-active", tab.dataset.tvTab === this.prefs.tab);
    }
    e.paneWifi.hidden = this.prefs.tab !== "wifi";
    e.paneCast.hidden = this.prefs.tab !== "cast";

    for (const btn of e.resBtns) {
      btn.classList.toggle("is-active", btn.dataset.tvRes === this.prefs.resolution);
    }
    for (const btn of e.fpsBtns) {
      btn.classList.toggle("is-active", Number(btn.dataset.tvFps) === this.prefs.fps);
    }
    for (const btn of e.transBtns) {
      btn.classList.toggle("is-active", btn.dataset.tvTrans === this.prefs.transport);
    }
    e.hideP1Chk.checked = Boolean(this.prefs.autoCollapseMain);

    e.castApiBtn.disabled = !this._presentationAvailable;
    e.castApiBtn.textContent = this._presentationAvailable
      ? "Buscar TV / Chromecast"
      : "Cast no disponible en este navegador (usa Código + QR)";
    e.stopBtn.hidden = !this.isStreaming;
  }
}

/**
 * Portable Capture / Crop / Color-Annotate Studio + Floating Study Notes Window (`notas-captura-spen`).
 * Zero external dependencies — drop into Eco Corazón, Ventilator Simulator, or any ICU web app.
 *
 * Workflow:
 * 1. 📸 Captura: snapshots live WebGL 3D + 2D monitor + badges immediately.
 * 2. ✂ Recortar + ✎ Lápiz / ➔ Flecha / 🖍 Resaltador / ⌫ Borrador (2-layer non-destructive ink over capture).
 * 3. 📋 Copiar (OS ClipboardItem image/png -> feeds Samsung Edge Clipboard) OR 📝 Enviar a Notas OR ⬇ PNG.
 * 4. 📝 Notas: floating draggable window with keyboard text + freehand S-Pen sketch pad + pasted/attached captures.
 * 5. Private persistence in IndexedDB (never uploaded) + Export .MD / .JSON / .PNG + Import .JSON.
 */

import {
  NotesStore,
  createEmptyNote,
  exportNotesToMarkdown,
  triggerFileDownload,
  copyCanvasToClipboard,
} from "./notes-store.mjs?v=20261219a";
import { captureWorkspaceSnapshot } from "./screen-capture.mjs?v=20261219a";

const CAP_SWATCHES = [
  { color: "#ef4444", label: "Rojo · Error / Señalar" },
  { color: "#22c55e", label: "Verde · Correcto / OK" },
  { color: "#f59e0b", label: "Ámbar · Duda / Revisar" },
  { color: "#38bdf8", label: "Azul · Referencia" },
  { color: "#ffffff", label: "Blanco · Destacar" },
  { color: "#18181b", label: "Grafito · Tinta oscura" },
];

const SKETCH_SWATCHES = [
  { color: "#18181b", label: "Grafito" },
  { color: "#ef4444", label: "Rojo · Error" },
  { color: "#16a34a", label: "Verde · Bien" },
  { color: "#d97706", label: "Ámbar · Duda" },
  { color: "#0284c7", label: "Azul · Anatomía" },
];

const TAG_BADGES = {
  aprendizaje: "Aprendizaje",
  duda: "Duda",
  error: "Error",
  idea: "Idea",
};

function formatShortDate(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    const pad2 = (n) => String(n).padStart(2, "0");
    return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  } catch {
    return "";
  }
}

function fileTimestamp() {
  const d = new Date();
  const pad2 = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("Read failed"));
    reader.readAsDataURL(blob);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image load failed"));
    img.src = src;
  });
}

function createCanvasOfSize(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function cloneCanvas(src) {
  const copy = createCanvasOfSize(src.width, src.height);
  copy.getContext("2d").drawImage(src, 0, 0);
  return copy;
}

function drawArrow(ctx, x1, y1, x2, y2, color, width) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;

  const angle = Math.atan2(dy, dx);
  const headLen = Math.max(12, width * 3.8);
  const headAngle = Math.PI / 6.5;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Shaft stops slightly before tip so arrowhead stays sharp
  const shaftEndX = x2 - Math.cos(angle) * (headLen * 0.65);
  const shaftEndY = y2 - Math.sin(angle) * (headLen * 0.65);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  // Filled triangular arrowhead
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLen * Math.cos(angle - headAngle), y2 - headLen * Math.sin(angle - headAngle));
  ctx.lineTo(x2 - headLen * Math.cos(angle + headAngle), y2 - headLen * Math.sin(angle + headAngle));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export class NotesCaptureStudio {
  constructor(options = {}) {
    this.captureBtn = options.captureBtn || null;
    this.notesBtn = options.notesBtn || null;
    this.getContextLabel = options.getContextLabel || (() => "");
    this.getCaptureTargets = options.getCaptureTargets || (() => ({}));
    this.onBeforeCapture = options.onBeforeCapture || null;
    this.spenLayer = options.spenLayer || null;
    this.appTitle = options.appTitle || "Eco Corazón · Apuntes S-Pen";

    this.store = new NotesStore();
    this.notes = [];
    this.activeNoteId = null;

    // Capture Studio state (non-destructive 2-layer compositing)
    this._capOpen = false;
    this._origSnapshot = null;
    this._baseCanvas = null;
    this._inkCanvas = null;
    this._capTool = "pen"; // crop | pen | arrow | highlight | eraser
    this._capColor = "#ef4444";
    this._capSize = 4; // 2.5 | 4 | 8
    this._capUndo = [];
    this._capDrawing = false;
    this._capPointerId = null;
    this._capLastPt = null;
    this._capArrowStart = null;
    this._capArrowCurrent = null;
    this._cropRect = null; // { x, y, w, h } in baseCanvas pixels
    this._cropStart = null;

    // Notes Floating Window + Sketch Pad state
    this._notesOpen = false;
    this._saveTimer = null;
    this._sketchTool = "pen"; // pen | eraser
    this._sketchColor = "#18181b";
    this._sketchDrawing = false;
    this._sketchPointerId = null;
    this._sketchLastPt = null;
    this._sketchUndo = [];
    this._sketchDirty = false;
    this._lastPenTs = 0;

    // Toast timer
    this._toastTimer = null;

    this._buildDom();
    this._bindButtons();
    this._bindCaptureCanvas();
    this._bindNotesWindow();
    this._bindSketchCanvas();
    this._loadNotesInitial();
  }

  _shouldRejectPalm(e) {
    if (e.pointerType === "pen") {
      this._lastPenTs = performance.now();
      return false;
    }
    if (e.pointerType !== "touch") return false;
    if (this.spenLayer && typeof this.spenLayer.shouldRejectCanvasTouch === "function") {
      const res = this.spenLayer.shouldRejectCanvasTouch(e);
      if (res && res.reject) return true;
    }
    // Standalone Palm Rejection fallback when portable module is used without spenLayer
    const major = Math.max(e.width || 0, e.height || 0);
    if (major >= 32) return true;
    if (performance.now() - this._lastPenTs <= 450) return true;
    return false;
  }

  _buildDom() {
    // 1. Toast notification
    const toast = document.createElement("div");
    toast.id = "ncs-toast";
    toast.className = "ncs-toast";
    toast.hidden = true;
    document.body.appendChild(toast);

    // 2. Fullscreen Capture -> Crop -> S-Pen Color Annotate Backdrop
    const capBackdrop = document.createElement("div");
    capBackdrop.id = "ncs-capture-backdrop";
    capBackdrop.className = "ncs-capture-backdrop";
    capBackdrop.hidden = true;
    capBackdrop.setAttribute("role", "dialog");
    capBackdrop.setAttribute("aria-label", "Estudio de Captura, Recorte y Dibujo S-Pen");
    capBackdrop.innerHTML = `
      <div class="ncs-cap-toolbar">
        <div class="ncs-cap-group">
          <span class="ncs-cap-title">📸 Captura S-Pen</span>
          <button type="button" class="ncs-tool-btn" data-cap-tool="crop" title="Recortar región de la captura">✂ Recortar</button>
          <button type="button" class="ncs-tool-btn is-amber" id="ncs-btn-apply-crop" hidden>✓ Aplicar recorte</button>
          <button type="button" class="ncs-tool-btn" id="ncs-btn-reset-crop" title="Restaurar captura completa" hidden>↺ Completo</button>
          <button type="button" class="ncs-tool-btn is-active" data-cap-tool="pen" title="Dibujar con S-Pen (sensible a presión)">✎ Lápiz</button>
          <button type="button" class="ncs-tool-btn" data-cap-tool="arrow" title="Flecha para señalar error o estructura">➔ Flecha</button>
          <button type="button" class="ncs-tool-btn" data-cap-tool="highlight" title="Resaltador translúcido">🖍 Resaltar</button>
          <button type="button" class="ncs-tool-btn" data-cap-tool="eraser" title="Borrar solo tus trazos (no borra la foto)">⌫ Borrar trazo</button>
        </div>

        <div class="ncs-cap-group" id="ncs-cap-swatches" role="group" aria-label="Colores de anotación">
          ${CAP_SWATCHES.map(
            (s, i) =>
              `<button type="button" class="ncs-swatch${i === 0 ? " is-active" : ""}" data-cap-color="${s.color}" title="${s.label}" aria-label="${s.label}" style="background:${s.color};"></button>`
          ).join("")}
        </div>

        <div class="ncs-cap-group">
          <button type="button" class="ncs-tool-btn" data-cap-size="2.5" title="Trazo fino">S</button>
          <button type="button" class="ncs-tool-btn is-active" data-cap-size="4.5" title="Trazo medio">M</button>
          <button type="button" class="ncs-tool-btn" data-cap-size="8.5" title="Trazo grueso">L</button>
          <button type="button" class="ncs-tool-btn" id="ncs-cap-undo" title="Deshacer último trazo o recorte">↶</button>
          <button type="button" class="ncs-tool-btn" id="ncs-cap-clear" title="Limpiar trazos">🗑</button>
          <button type="button" class="ncs-tool-btn" id="ncs-cap-close" title="Cerrar captura">✕</button>
        </div>
      </div>

      <div class="ncs-cap-stage">
        <div class="ncs-cap-canvas-wrap">
          <canvas id="ncs-cap-canvas" class="ncs-cap-canvas"></canvas>
        </div>
      </div>

      <div class="ncs-cap-footer">
        <span id="ncs-cap-hint" class="ncs-cap-hint">Dibuja encima con tu S-Pen o dedo · Rojo=Error · Verde=OK · Ámbar=Duda</span>
        <div class="ncs-cap-group">
          <button type="button" class="ncs-tool-btn" id="ncs-cap-copy" title="Copiar imagen PNG al portapapeles (barra lateral Samsung)">📋 Copiar al portapapeles</button>
          <button type="button" class="ncs-tool-btn is-active" id="ncs-cap-send-notes" title="Adjuntar imagen anotada a tu nota emergente">📝 Enviar a Notas</button>
          <button type="button" class="ncs-tool-btn" id="ncs-cap-download" title="Descargar imagen PNG a Descargas">⬇ PNG</button>
        </div>
      </div>
    `;
    document.body.appendChild(capBackdrop);

    // 3. Floating Emergent Notes Window
    const notesWin = document.createElement("section");
    notesWin.id = "ncs-notes-window";
    notesWin.className = "ncs-notes-window";
    notesWin.hidden = true;
    notesWin.setAttribute("aria-label", "Notas de Estudio S-Pen");
    notesWin.innerHTML = `
      <div class="ncs-notes-head" id="ncs-notes-head">
        <div class="ncs-notes-title">
          <span>📝 Notas de Estudio S-Pen</span>
        </div>
        <div class="ncs-notes-head-actions">
          <button type="button" class="ncs-tool-btn" id="ncs-notes-capture" title="Sacar nueva captura de pantalla y anotar">📸 Captura</button>
          <button type="button" class="ncs-tool-btn is-active" id="ncs-notes-save" title="Guardar nota ahora">💾 Guardar</button>
          <button type="button" class="ncs-tool-btn" id="ncs-notes-close" title="Cerrar ventana de notas">✕</button>
        </div>
      </div>

      <div class="ncs-notes-main">
        <aside class="ncs-notes-list-col" aria-label="Lista de notas guardadas">
          <div class="ncs-notes-list-top">
            <button type="button" class="ncs-tool-btn is-active" id="ncs-btn-new-note" style="flex:1;">+ Nueva nota</button>
          </div>
          <div class="ncs-notes-list" id="ncs-notes-list"></div>
        </aside>

        <div class="ncs-note-editor-col">
          <div class="ncs-meta-row">
            <input id="ncs-note-title" class="ncs-title-input" type="text" placeholder="Título del apunte..." autocomplete="off" />
            <select id="ncs-note-tag" class="ncs-tag-select" aria-label="Etiqueta de nota">
              <option value="aprendizaje">📘 Aprendizaje</option>
              <option value="duda">🟡 Duda</option>
              <option value="error">🔴 Error</option>
              <option value="idea">💡 Idea</option>
            </select>
            <button type="button" class="ncs-tool-btn" id="ncs-btn-delete-note" title="Eliminar esta nota">🗑</button>
          </div>

          <div id="ncs-note-context" class="ncs-cap-hint"></div>

          <textarea id="ncs-note-text" class="ncs-textarea" placeholder="Escribe con teclado o dictado... También puedes pegar una imagen copiada del portapapeles (Ctrl+V / Pegar)."></textarea>

          <div class="ncs-sketch-card">
            <div class="ncs-sketch-bar">
              <span>✍ Apunte a mano (S-Pen · Palma protegida)</span>
              <div class="ncs-cap-group">
                ${SKETCH_SWATCHES.map(
                  (s, i) =>
                    `<button type="button" class="ncs-swatch${i === 0 ? " is-active" : ""}" data-sketch-color="${s.color}" title="${s.label}" aria-label="${s.label}" style="background:${s.color};width:20px;height:20px;min-width:20px;"></button>`
                ).join("")}
                <button type="button" class="ncs-tool-btn is-active" data-sketch-tool="pen" style="min-height:26px;padding:2px 7px;font-size:10.5px;">✎</button>
                <button type="button" class="ncs-tool-btn" data-sketch-tool="eraser" style="min-height:26px;padding:2px 7px;font-size:10.5px;">⌫</button>
                <button type="button" class="ncs-tool-btn" id="ncs-sketch-undo" style="min-height:26px;padding:2px 7px;font-size:10.5px;" title="Deshacer trazo">↶</button>
                <button type="button" class="ncs-tool-btn" id="ncs-sketch-copy" style="min-height:26px;padding:2px 7px;font-size:10.5px;" title="Copiar dibujo S-Pen como imagen PNG al portapapeles">📋</button>
                <button type="button" class="ncs-tool-btn" id="ncs-sketch-clear" style="min-height:26px;padding:2px 7px;font-size:10.5px;" title="Limpiar dibujo">🗑</button>
              </div>
            </div>
            <canvas id="ncs-sketch-canvas" class="ncs-sketch-canvas"></canvas>
          </div>

          <div class="ncs-meta-row" style="justify-content:space-between;">
            <strong style="font-size:11.5px;color:var(--teal-text, #0c4d42);">📷 Capturas anotadas (<span id="ncs-attach-count">0</span>)</strong>
            <div class="ncs-cap-group">
              <button type="button" class="ncs-tool-btn" id="ncs-btn-paste-img" style="min-height:28px;padding:3px 8px;font-size:11px;" title="Pegar imagen desde el portapapeles de tu tablet">📋 Pegar imagen</button>
            </div>
          </div>
          <div class="ncs-attach-grid" id="ncs-attach-grid"></div>
        </div>
      </div>

      <div class="ncs-notes-foot">
        <span id="ncs-storage-badge" class="ncs-storage-badge">🔒 Privado en tu tablet (IndexedDB)</span>
        <div class="ncs-cap-group">
          <button type="button" class="ncs-tool-btn is-amber" id="ncs-copy-ai" style="min-height:28px;padding:3px 8px;font-size:11px;" title="Copiar esta nota en formato Markdown directo al portapapeles para pegarla en el chat con IA">📋 Copiar IA</button>
          <button type="button" class="ncs-tool-btn" id="ncs-export-md" style="min-height:28px;padding:3px 8px;font-size:11px;" title="Exportar notas en Markdown (.md) legible por IA">⬇ .MD</button>
          <button type="button" class="ncs-tool-btn" id="ncs-export-json" style="min-height:28px;padding:3px 8px;font-size:11px;" title="Respaldo completo (.json) con texto, dibujos y capturas">⬇ .JSON</button>
          <button type="button" class="ncs-tool-btn" id="ncs-import-json-btn" style="min-height:28px;padding:3px 8px;font-size:11px;" title="Restaurar respaldo .json">⬆ Importar</button>
          <input id="ncs-import-json-input" type="file" accept="application/json,.json" hidden />
        </div>
      </div>
    `;
    document.body.appendChild(notesWin);

    this.els = {
      toast,
      capBackdrop,
      capCanvas: capBackdrop.querySelector("#ncs-cap-canvas"),
      capHint: capBackdrop.querySelector("#ncs-cap-hint"),
      btnApplyCrop: capBackdrop.querySelector("#ncs-btn-apply-crop"),
      btnResetCrop: capBackdrop.querySelector("#ncs-btn-reset-crop"),
      btnCapUndo: capBackdrop.querySelector("#ncs-cap-undo"),
      btnCapClear: capBackdrop.querySelector("#ncs-cap-clear"),
      btnCapClose: capBackdrop.querySelector("#ncs-cap-close"),
      btnCapCopy: capBackdrop.querySelector("#ncs-cap-copy"),
      btnCapSendNotes: capBackdrop.querySelector("#ncs-cap-send-notes"),
      btnCapDownload: capBackdrop.querySelector("#ncs-cap-download"),
      capToolBtns: capBackdrop.querySelectorAll("[data-cap-tool]"),
      capSwatches: capBackdrop.querySelectorAll("[data-cap-color]"),
      capSizeBtns: capBackdrop.querySelectorAll("[data-cap-size]"),

      notesWin,
      notesHead: notesWin.querySelector("#ncs-notes-head"),
      btnNotesCapture: notesWin.querySelector("#ncs-notes-capture"),
      btnNotesSave: notesWin.querySelector("#ncs-notes-save"),
      btnNotesClose: notesWin.querySelector("#ncs-notes-close"),
      btnNewNote: notesWin.querySelector("#ncs-btn-new-note"),
      notesList: notesWin.querySelector("#ncs-notes-list"),
      noteTitle: notesWin.querySelector("#ncs-note-title"),
      noteTag: notesWin.querySelector("#ncs-note-tag"),
      noteContext: notesWin.querySelector("#ncs-note-context"),
      btnDeleteNote: notesWin.querySelector("#ncs-btn-delete-note"),
      noteText: notesWin.querySelector("#ncs-note-text"),
      sketchCanvas: notesWin.querySelector("#ncs-sketch-canvas"),
      sketchSwatches: notesWin.querySelectorAll("[data-sketch-color]"),
      sketchToolBtns: notesWin.querySelectorAll("[data-sketch-tool]"),
      btnSketchUndo: notesWin.querySelector("#ncs-sketch-undo"),
      btnSketchCopy: notesWin.querySelector("#ncs-sketch-copy"),
      btnSketchClear: notesWin.querySelector("#ncs-sketch-clear"),
      attachCount: notesWin.querySelector("#ncs-attach-count"),
      attachGrid: notesWin.querySelector("#ncs-attach-grid"),
      btnPasteImg: notesWin.querySelector("#ncs-btn-paste-img"),
      storageBadge: notesWin.querySelector("#ncs-storage-badge"),
      btnCopyAi: notesWin.querySelector("#ncs-copy-ai"),
      btnExportMd: notesWin.querySelector("#ncs-export-md"),
      btnExportJson: notesWin.querySelector("#ncs-export-json"),
      btnImportJson: notesWin.querySelector("#ncs-import-json-btn"),
      importJsonInput: notesWin.querySelector("#ncs-import-json-input"),
    };
  }

  _showToast(msg, durationMs = 2400) {
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this.els.toast.textContent = msg;
    this.els.toast.hidden = false;
    this._toastTimer = setTimeout(() => {
      this.els.toast.hidden = true;
    }, durationMs);
  }

  _bindButtons() {
    this.captureBtn?.addEventListener("click", () => this.openCapture());
    this.notesBtn?.addEventListener("click", () => this.toggleNotes());

    // Escape closes Capture Studio first, or Notes window
    window.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (this._capOpen) {
        e.stopPropagation();
        this.closeCapture();
      } else if (this._notesOpen) {
        e.stopPropagation();
        this.closeNotes();
      }
    });
  }

  // ===========================================================================
  // 1. LIVE CAPTURE -> CROP -> S-PEN COLOR ANNOTATE STUDIO
  // ===========================================================================

  openCapture(existingImageDataUrl = null) {
    // Temporarily hide notes window while capturing live workspace so screenshot is clean
    const wasNotesOpen = this._notesOpen;
    if (!existingImageDataUrl && wasNotesOpen) {
      this.els.notesWin.hidden = true;
    }

    const setupFromCanvas = (srcCanvas) => {
      this._origSnapshot = cloneCanvas(srcCanvas);
      this._baseCanvas = cloneCanvas(srcCanvas);
      this._inkCanvas = createCanvasOfSize(srcCanvas.width, srcCanvas.height);
      this._capUndo = [];
      this._cropRect = null;
      this._cropStart = null;
      this._capArrowStart = null;
      this._capArrowCurrent = null;
      this._setCapTool("pen");
      this.els.btnApplyCrop.hidden = true;
      this.els.btnResetCrop.hidden = true;

      this._capOpen = true;
      this.els.capBackdrop.hidden = false;
      this.captureBtn?.classList.add("is-active");
      this._renderCaptureComposite();
    };

    if (existingImageDataUrl) {
      loadImage(existingImageDataUrl)
        .then((img) => {
          const c = createCanvasOfSize(img.naturalWidth || 640, img.naturalHeight || 400);
          c.getContext("2d").drawImage(img, 0, 0);
          setupFromCanvas(c);
        })
        .catch(() => this._showToast("No se pudo abrir la imagen para editar."));
      return;
    }

    const targets = this.getCaptureTargets() || {};
    const snap = captureWorkspaceSnapshot({
      ...targets,
      onBeforeCapture: this.onBeforeCapture,
    });
    if (wasNotesOpen) {
      this.els.notesWin.hidden = false;
    }
    setupFromCanvas(snap);
  }

  closeCapture() {
    this._capOpen = false;
    this._capDrawing = false;
    this._capPointerId = null;
    this.els.capBackdrop.hidden = true;
    this.captureBtn?.classList.remove("is-active");
  }

  _setCapTool(tool) {
    this._capTool = tool;
    this.els.capToolBtns.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.capTool === tool);
    });
    if (tool !== "crop") {
      this._cropRect = null;
      this.els.btnApplyCrop.hidden = true;
    }
    const hints = {
      crop: "Arrastra un rectángulo con tu S-Pen o dedo y toca ✓ Aplicar recorte.",
      pen: "Dibuja encima con tu S-Pen (presión = grosor) · Rojo=Error · Verde=OK · Ámbar=Duda.",
      arrow: "Arrastra desde el origen hasta lo que quieres señalar con flecha.",
      highlight: "Resalta áreas clave sin tapar la imagen de fondo.",
      eraser: "Borra solo tus trazos de tinta — la foto capturada permanece intacta.",
    };
    this.els.capHint.textContent = hints[tool] || "";
    this._renderCaptureComposite();
  }

  _pushCapUndo() {
    if (!this._baseCanvas || !this._inkCanvas) return;
    this._capUndo.push({
      base: cloneCanvas(this._baseCanvas),
      ink: cloneCanvas(this._inkCanvas),
    });
    if (this._capUndo.length > 18) this._capUndo.shift();
  }

  _renderCaptureComposite() {
    if (!this._baseCanvas || !this._inkCanvas) return;
    const out = this.els.capCanvas;
    if (out.width !== this._baseCanvas.width || out.height !== this._baseCanvas.height) {
      out.width = this._baseCanvas.width;
      out.height = this._baseCanvas.height;
    }
    const ctx = out.getContext("2d");
    ctx.clearRect(0, 0, out.width, out.height);
    ctx.drawImage(this._baseCanvas, 0, 0);
    ctx.drawImage(this._inkCanvas, 0, 0);

    // Live Arrow preview while dragging
    if (this._capTool === "arrow" && this._capArrowStart && this._capArrowCurrent) {
      drawArrow(
        ctx,
        this._capArrowStart.x,
        this._capArrowStart.y,
        this._capArrowCurrent.x,
        this._capArrowCurrent.y,
        this._capColor,
        this._capSize * 1.15
      );
    }

    // Live Crop guide overlay
    if (this._capTool === "crop" && this._cropRect && this._cropRect.w > 4 && this._cropRect.h > 4) {
      const r = this._cropRect;
      ctx.save();
      ctx.fillStyle = "rgba(7, 11, 11, 0.56)";
      ctx.beginPath();
      ctx.rect(0, 0, out.width, out.height);
      ctx.rect(r.x, r.y, r.w, r.h);
      ctx.fill("evenodd");

      ctx.strokeStyle = "#49d8be";
      ctx.lineWidth = Math.max(2, Math.round(out.width / 420));
      ctx.setLineDash([8, 5]);
      ctx.strokeRect(r.x, r.y, r.w, r.h);

      // Corner handles
      ctx.setLineDash([]);
      ctx.fillStyle = "#e2b54d";
      const hs = Math.max(8, Math.round(out.width / 110));
      const corners = [
        [r.x, r.y],
        [r.x + r.w, r.y],
        [r.x, r.y + r.h],
        [r.x + r.w, r.y + r.h],
      ];
      for (const [cx, cy] of corners) {
        ctx.fillRect(cx - hs * 0.5, cy - hs * 0.5, hs, hs);
      }
      ctx.restore();
    }
  }

  _flattenCaptureCanvas() {
    const flat = createCanvasOfSize(this._baseCanvas.width, this._baseCanvas.height);
    const ctx = flat.getContext("2d");
    ctx.drawImage(this._baseCanvas, 0, 0);
    ctx.drawImage(this._inkCanvas, 0, 0);
    return flat;
  }

  _clientToCapPx(e) {
    const rect = this.els.capCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0, y: 0 };
    const sx = this.els.capCanvas.width / rect.width;
    const sy = this.els.capCanvas.height / rect.height;
    return {
      x: Math.max(0, Math.min(this.els.capCanvas.width, (e.clientX - rect.left) * sx)),
      y: Math.max(0, Math.min(this.els.capCanvas.height, (e.clientY - rect.top) * sy)),
    };
  }

  _applyCrop() {
    if (!this._cropRect || this._cropRect.w < 20 || this._cropRect.h < 20) {
      this._showToast("Selecciona un área más grande para recortar.");
      return;
    }
    this._pushCapUndo();
    const { x, y, w, h } = this._cropRect;
    const newBase = createCanvasOfSize(w, h);
    newBase.getContext("2d").drawImage(this._baseCanvas, x, y, w, h, 0, 0, w, h);
    const newInk = createCanvasOfSize(w, h);
    newInk.getContext("2d").drawImage(this._inkCanvas, x, y, w, h, 0, 0, w, h);
    this._baseCanvas = newBase;
    this._inkCanvas = newInk;
    this._cropRect = null;
    this.els.btnApplyCrop.hidden = true;
    this.els.btnResetCrop.hidden = false;
    this._setCapTool("pen");
    this._renderCaptureComposite();
    this._showToast("Recorte aplicado ✓ Ya puedes anotar o copiar.");
  }

  _bindCaptureCanvas() {
    this.els.capToolBtns.forEach((btn) => {
      btn.addEventListener("click", () => this._setCapTool(btn.dataset.capTool));
    });

    this.els.capSwatches.forEach((sw) => {
      sw.addEventListener("click", () => {
        this._capColor = sw.dataset.capColor;
        this.els.capSwatches.forEach((s) => s.classList.toggle("is-active", s === sw));
        if (this._capTool === "eraser" || this._capTool === "crop") {
          this._setCapTool("pen");
        }
      });
    });

    this.els.capSizeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        this._capSize = Number(btn.dataset.capSize) || 4.5;
        this.els.capSizeBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      });
    });

    this.els.btnApplyCrop.addEventListener("click", () => this._applyCrop());

    this.els.btnResetCrop.addEventListener("click", () => {
      if (!this._origSnapshot) return;
      this._pushCapUndo();
      this._baseCanvas = cloneCanvas(this._origSnapshot);
      this._inkCanvas = createCanvasOfSize(this._origSnapshot.width, this._origSnapshot.height);
      this._cropRect = null;
      this.els.btnApplyCrop.hidden = true;
      this.els.btnResetCrop.hidden = true;
      this._renderCaptureComposite();
      this._showToast("Captura completa restaurada.");
    });

    this.els.btnCapUndo.addEventListener("click", () => {
      const prev = this._capUndo.pop();
      if (!prev) {
        this._showToast("No hay más pasos para deshacer.");
        return;
      }
      this._baseCanvas = prev.base;
      this._inkCanvas = prev.ink;
      this._cropRect = null;
      this.els.btnApplyCrop.hidden = true;
      this._renderCaptureComposite();
    });

    this.els.btnCapClear.addEventListener("click", () => {
      if (!this._inkCanvas) return;
      this._pushCapUndo();
      this._inkCanvas.getContext("2d").clearRect(0, 0, this._inkCanvas.width, this._inkCanvas.height);
      this._renderCaptureComposite();
      this._showToast("Trazos limpiados ✓");
    });

    this.els.btnCapClose.addEventListener("click", () => this.closeCapture());

    // Copy to OS Clipboard (feeds Samsung Edge Clipboard sidebar!)
    this.els.btnCapCopy.addEventListener("click", async () => {
      const flat = this._flattenCaptureCanvas();
      const res = await copyCanvasToClipboard(flat);
      if (res.ok) {
        this._showToast("📋 Copiado al portapapeles Samsung ✓");
      } else {
        this._showToast("El navegador bloqueó el portapapeles; usa 📝 Enviar a Notas o ⬇ PNG.");
      }
    });

    // 1-tap Send to Floating Notes Window (attaches directly into IndexedDB note!)
    this.els.btnCapSendNotes.addEventListener("click", async () => {
      const flat = this._flattenCaptureCanvas();
      const dataUrl = flat.toDataURL("image/png");
      this.closeCapture();
      await this.attachImageToActiveNote(dataUrl, this.getContextLabel());
      this.openNotes();
      this._showToast("📝 Captura anotada agregada a tu nota ✓");
    });

    // Download PNG directly
    this.els.btnCapDownload.addEventListener("click", () => {
      const flat = this._flattenCaptureCanvas();
      flat.toBlob((blob) => {
        if (!blob) return;
        triggerFileDownload(blob, `captura-spen-${fileTimestamp()}.png`, "image/png");
        this._showToast("⬇ Imagen PNG descargada ✓");
      }, "image/png");
    });

    // Pointer events for Crop / Pen / Arrow / Highlighter / Eraser
    const canvas = this.els.capCanvas;
    canvas.addEventListener("pointerdown", (e) => {
      if (e.button > 0 && e.pointerType === "mouse") return;
      if (this._shouldRejectPalm(e)) return;
      e.preventDefault();
      canvas.setPointerCapture?.(e.pointerId);
      const pt = this._clientToCapPx(e);
      this._capDrawing = true;
      this._capPointerId = e.pointerId;
      this._capLastPt = pt;

      if (this._capTool === "crop") {
        this._cropStart = pt;
        this._cropRect = { x: pt.x, y: pt.y, w: 0, h: 0 };
        this.els.btnApplyCrop.hidden = true;
        this._renderCaptureComposite();
        return;
      }

      if (this._capTool === "arrow") {
        this._capArrowStart = pt;
        this._capArrowCurrent = pt;
        this._renderCaptureComposite();
        return;
      }

      this._pushCapUndo();
      this._drawCapSegment(pt, pt, e);
      this._renderCaptureComposite();
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!this._capDrawing || e.pointerId !== this._capPointerId) return;
      e.preventDefault();
      const pt = this._clientToCapPx(e);

      if (this._capTool === "crop" && this._cropStart) {
        this._cropRect = {
          x: Math.min(this._cropStart.x, pt.x),
          y: Math.min(this._cropStart.y, pt.y),
          w: Math.abs(pt.x - this._cropStart.x),
          h: Math.abs(pt.y - this._cropStart.y),
        };
        this._renderCaptureComposite();
        return;
      }

      if (this._capTool === "arrow" && this._capArrowStart) {
        this._capArrowCurrent = pt;
        this._renderCaptureComposite();
        return;
      }

      const events = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
      for (const ce of events) {
        const cpt = this._clientToCapPx(ce);
        this._drawCapSegment(this._capLastPt, cpt, ce);
        this._capLastPt = cpt;
      }
      this._renderCaptureComposite();
    });

    const endCapStroke = (e) => {
      if (!this._capDrawing || e.pointerId !== this._capPointerId) return;
      this._capDrawing = false;
      this._capPointerId = null;

      if (this._capTool === "crop") {
        if (this._cropRect && this._cropRect.w >= 20 && this._cropRect.h >= 20) {
          this.els.btnApplyCrop.hidden = false;
        } else {
          this._cropRect = null;
          this.els.btnApplyCrop.hidden = true;
        }
        this._renderCaptureComposite();
        return;
      }

      if (this._capTool === "arrow" && this._capArrowStart && this._capArrowCurrent) {
        const len = Math.hypot(
          this._capArrowCurrent.x - this._capArrowStart.x,
          this._capArrowCurrent.y - this._capArrowStart.y
        );
        if (len >= 6) {
          this._pushCapUndo();
          const ctx = this._inkCanvas.getContext("2d");
          drawArrow(
            ctx,
            this._capArrowStart.x,
            this._capArrowStart.y,
            this._capArrowCurrent.x,
            this._capArrowCurrent.y,
            this._capColor,
            this._capSize * 1.15
          );
        }
        this._capArrowStart = null;
        this._capArrowCurrent = null;
        this._renderCaptureComposite();
      }
    };

    canvas.addEventListener("pointerup", endCapStroke);
    canvas.addEventListener("pointercancel", endCapStroke);
  }

  _drawCapSegment(a, b, e) {
    const ctx = this._inkCanvas.getContext("2d");
    const pressure = e.pointerType === "pen" && e.pressure > 0 ? Math.max(0.25, Math.min(1.6, e.pressure * 1.45)) : 1.0;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (this._capTool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0,0,0,1)";
      ctx.lineWidth = this._capSize * 4.2;
    } else if (this._capTool === "highlight") {
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = this._capColor;
      ctx.lineWidth = this._capSize * 4.4;
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = this._capColor;
      ctx.lineWidth = Math.max(1.5, this._capSize * pressure);
    }

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }

  // ===========================================================================
  // 2. FLOATING EMERGENT NOTES WINDOW (KEYBOARD + S-PEN + ATTACHMENTS + INDEXEDDB)
  // ===========================================================================

  async _loadNotesInitial() {
    try {
      this.notes = await this.store.listNotes();
      if (this.notes.length > 0) {
        this.activeNoteId = this.notes[0].id;
      }
      this._renderNotesList();
      if (this.activeNoteId) {
        this._loadActiveNoteIntoEditor();
      }
    } catch {
      this.notes = [];
    }
  }

  async openNotes() {
    this._notesOpen = true;
    this.els.notesWin.hidden = false;
    this.notesBtn?.classList.add("is-active");
    this._clampNotesWindow();

    if (this.notes.length === 0) {
      await this._createNewNote();
    } else {
      if (!this.activeNoteId || !this.notes.some((n) => n.id === this.activeNoteId)) {
        this.activeNoteId = this.notes[0].id;
      }
      this._renderNotesList();
      await this._loadActiveNoteIntoEditor();
    }
    this._resizeSketchCanvasPreserve();
  }

  closeNotes() {
    this._flushSaveActiveNote();
    this._notesOpen = false;
    this.els.notesWin.hidden = true;
    this.notesBtn?.classList.remove("is-active");
  }

  toggleNotes() {
    if (this._notesOpen) this.closeNotes();
    else this.openNotes();
  }

  _getActiveNote() {
    return this.notes.find((n) => n.id === this.activeNoteId) || null;
  }

  async _createNewNote() {
    await this._flushSaveActiveNote();
    const note = createEmptyNote(this.getContextLabel());
    const saved = await this.store.saveNote(note);
    this.notes.unshift(saved);
    this.activeNoteId = saved.id;
    this._renderNotesList();
    await this._loadActiveNoteIntoEditor();
    this._showToast("Nueva nota creada ✓");
    return saved;
  }

  async attachImageToActiveNote(dataUrl, caption = "") {
    let note = this._getActiveNote();
    if (!note) {
      note = await this._createNewNote();
    }
    if (!Array.isArray(note.attachments)) note.attachments = [];
    note.attachments.unshift({
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      dataUrl,
      caption: caption || this.getContextLabel() || "Captura anotada",
      createdAt: new Date().toISOString(),
    });
    const saved = await this.store.saveNote(note);
    this._replaceNoteInArray(saved);
    this._renderNotesList();
    this._renderAttachments(saved);
  }

  _replaceNoteInArray(saved) {
    const idx = this.notes.findIndex((n) => n.id === saved.id);
    if (idx >= 0) this.notes[idx] = saved;
    else this.notes.unshift(saved);
    this.notes.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  }

  _scheduleSave() {
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this.els.storageBadge.textContent = "⏳ Guardando...";
    this._saveTimer = setTimeout(() => {
      this._flushSaveActiveNote();
    }, 380);
  }

  async _flushSaveActiveNote() {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    const note = this._getActiveNote();
    if (!note) return;

    note.title = this.els.noteTitle.value.trim() || "Sin título";
    note.tag = this.els.noteTag.value || "aprendizaje";
    note.text = this.els.noteText.value;
    if (this._sketchDirty) {
      note.sketchDataUrl = this._exportSketchDataUrl();
      this._sketchDirty = false;
    }

    const saved = await this.store.saveNote(note);
    this._replaceNoteInArray(saved);
    this._renderNotesList();
    this.els.storageBadge.textContent = `🔒 Guardado privado (IndexedDB) · ${this.notes.length} nota${this.notes.length === 1 ? "" : "s"}`;
  }

  _renderNotesList() {
    const listEl = this.els.notesList;
    listEl.innerHTML = "";
    for (const n of this.notes) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `ncs-note-item${n.id === this.activeNoteId ? " is-active" : ""}`;
      const tagLabel = TAG_BADGES[n.tag] || "Nota";
      const attCount = n.attachments?.length || 0;
      const meta = `${tagLabel} · ${formatShortDate(n.updatedAt)}${attCount ? ` · 📷${attCount}` : ""}`;
      btn.innerHTML = `<strong></strong><small></small>`;
      btn.querySelector("strong").textContent = n.title || "Sin título";
      btn.querySelector("small").textContent = meta;
      btn.addEventListener("click", async () => {
        if (n.id === this.activeNoteId) return;
        await this._flushSaveActiveNote();
        this.activeNoteId = n.id;
        this._renderNotesList();
        await this._loadActiveNoteIntoEditor();
      });
      listEl.appendChild(btn);
    }
  }

  async _loadActiveNoteIntoEditor() {
    const note = this._getActiveNote();
    if (!note) return;
    this.els.noteTitle.value = note.title || "";
    this.els.noteTag.value = note.tag || "aprendizaje";
    this.els.noteText.value = note.text || "";
    this.els.noteContext.textContent = note.context ? `Contexto: ${note.context}` : "Contexto libre";
    this._sketchUndo = [];
    this._sketchDirty = false;
    this._renderAttachments(note);
    await this._loadSketchFromDataUrl(note.sketchDataUrl || "");
    this.els.storageBadge.textContent = `🔒 Privado en tu tablet (IndexedDB) · ${this.notes.length} nota${this.notes.length === 1 ? "" : "s"}`;
  }

  _renderAttachments(note) {
    const grid = this.els.attachGrid;
    const atts = note?.attachments || [];
    this.els.attachCount.textContent = String(atts.length);
    grid.innerHTML = "";
    if (!atts.length) {
      const empty = document.createElement("div");
      empty.className = "ncs-cap-hint";
      empty.textContent = "Usa 📸 Captura para recortar/anotar y enviar aquí, o 📋 Pegar imagen del portapapeles.";
      grid.appendChild(empty);
      return;
    }

    for (const att of atts) {
      const card = document.createElement("div");
      card.className = "ncs-attach-card";
      card.innerHTML = `
        <img alt="Captura anotada" />
        <div class="ncs-attach-actions">
          <button type="button" class="ncs-tool-btn" data-act="edit" style="min-height:24px;padding:1px 5px;font-size:10.5px;" title="Volver a anotar">✎</button>
          <button type="button" class="ncs-tool-btn" data-act="copy" style="min-height:24px;padding:1px 5px;font-size:10.5px;" title="Copiar al portapapeles">📋</button>
          <button type="button" class="ncs-tool-btn" data-act="dl" style="min-height:24px;padding:1px 5px;font-size:10.5px;" title="Descargar PNG">⬇</button>
          <button type="button" class="ncs-tool-btn" data-act="del" style="min-height:24px;padding:1px 5px;font-size:10.5px;" title="Quitar de esta nota">✕</button>
        </div>
      `;
      const imgEl = card.querySelector("img");
      imgEl.src = att.dataUrl;
      imgEl.title = att.caption || "Toca ✎ para volver a dibujar encima";

      card.querySelector('[data-act="edit"]').addEventListener("click", () => {
        this.openCapture(att.dataUrl);
      });

      card.querySelector('[data-act="copy"]').addEventListener("click", async () => {
        try {
          const img = await loadImage(att.dataUrl);
          const c = createCanvasOfSize(img.naturalWidth || 640, img.naturalHeight || 400);
          c.getContext("2d").drawImage(img, 0, 0);
          const res = await copyCanvasToClipboard(c);
          this._showToast(res.ok ? "📋 Captura copiada al portapapeles ✓" : "Portapapeles no disponible; usa ⬇ PNG.");
        } catch {
          this._showToast("No se pudo copiar la imagen.");
        }
      });

      card.querySelector('[data-act="dl"]').addEventListener("click", async () => {
        try {
          const res = await fetch(att.dataUrl);
          const blob = await res.blob();
          triggerFileDownload(blob, `nota-captura-${fileTimestamp()}.png`, "image/png");
          this._showToast("⬇ Captura descargada ✓");
        } catch {
          this._showToast("No se pudo descargar la imagen.");
        }
      });

      card.querySelector('[data-act="del"]').addEventListener("click", async () => {
        note.attachments = (note.attachments || []).filter((x) => x.id !== att.id);
        const saved = await this.store.saveNote(note);
        this._replaceNoteInArray(saved);
        this._renderNotesList();
        this._renderAttachments(saved);
        this._showToast("Captura quitada de la nota.");
      });

      grid.appendChild(card);
    }
  }

  _clampNotesWindow() {
    const win = this.els.notesWin;
    if (win.hidden) return;
    if (window.innerWidth <= 760) {
      win.style.left = "";
      win.style.top = "";
      win.style.right = "";
      return;
    }
    const r = win.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - r.width - 8, r.left));
    const top = Math.max(52, Math.min(window.innerHeight - 120, r.top));
    if (win.style.left) {
      win.style.left = `${Math.round(left)}px`;
      win.style.top = `${Math.round(top)}px`;
    }
  }

  _bindNotesWindow() {
    this.els.btnNotesClose.addEventListener("click", () => this.closeNotes());
    this.els.btnNotesCapture.addEventListener("click", () => this.openCapture());
    this.els.btnNewNote.addEventListener("click", () => this._createNewNote());
    this.els.btnNotesSave.addEventListener("click", async () => {
      await this._flushSaveActiveNote();
      this._showToast("💾 Nota guardada en tu dispositivo ✓");
    });

    this.els.noteTitle.addEventListener("input", () => this._scheduleSave());
    this.els.noteTag.addEventListener("change", () => this._scheduleSave());
    this.els.noteText.addEventListener("input", () => this._scheduleSave());

    this.els.btnDeleteNote.addEventListener("click", async () => {
      const note = this._getActiveNote();
      if (!note) return;
      await this.store.deleteNote(note.id);
      this.notes = this.notes.filter((n) => n.id !== note.id);
      if (this.notes.length === 0) {
        await this._createNewNote();
      } else {
        this.activeNoteId = this.notes[0].id;
        this._renderNotesList();
        await this._loadActiveNoteIntoEditor();
      }
      this._showToast("Nota eliminada.");
    });

    // Paste image from OS Clipboard via button (Samsung Clipboard / Chrome)
    this.els.btnPasteImg.addEventListener("click", async () => {
      if (!navigator.clipboard || typeof navigator.clipboard.read !== "function") {
        this._showToast("Usa Ctrl+V / Pegar dentro del cuadro de texto o 📸 Captura.");
        return;
      }
      try {
        const items = await navigator.clipboard.read();
        let attached = 0;
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith("image/"));
          if (!imgType) continue;
          const blob = await item.getType(imgType);
          const dataUrl = await blobToDataUrl(blob);
          await this.attachImageToActiveNote(dataUrl, "Pegada del portapapeles");
          attached++;
        }
        this._showToast(
          attached > 0 ? `📋 ${attached} imagen pegada en tu nota ✓` : "No hay imagen en el portapapeles."
        );
      } catch {
        this._showToast("Permite acceso al portapapeles o usa Ctrl+V en la nota.");
      }
    });

    // Native paste event (works across Android Samsung Clipboard & Desktop Ctrl+V)
    document.addEventListener("paste", async (e) => {
      if (!this._notesOpen) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (!file) continue;
          e.preventDefault();
          const dataUrl = await blobToDataUrl(file);
          await this.attachImageToActiveNote(dataUrl, "Pegada del portapapeles");
          this._showToast("📋 Imagen pegada en tu nota ✓");
        }
      }
    });

    // Copy active note as clean AI-ready Markdown directly to OS clipboard (1-tap paste into chat!)
    this.els.btnCopyAi.addEventListener("click", async () => {
      await this._flushSaveActiveNote();
      const active = this._getActiveNote();
      const targetNotes = active ? [active] : this.notes;
      const md = exportNotesToMarkdown(targetNotes, this.appTitle);
      let copied = false;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        try {
          await navigator.clipboard.writeText(md);
          copied = true;
        } catch {
          copied = false;
        }
      }
      if (!copied) {
        try {
          const ta = document.createElement("textarea");
          ta.value = md;
          ta.setAttribute("readonly", "");
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          copied = document.execCommand("copy");
          ta.remove();
        } catch {
          copied = false;
        }
      }
      this._showToast(
        copied
          ? "📋 Nota copiada para pegar en IA ✓"
          : "No se pudo copiar automático; usa ⬇ .MD."
      );
    });

    // Export Markdown (.md) — AI-readable
    this.els.btnExportMd.addEventListener("click", async () => {
      await this._flushSaveActiveNote();
      const md = exportNotesToMarkdown(this.notes, this.appTitle);
      triggerFileDownload(md, `apuntes-spen-${fileTimestamp()}.md`, "text/markdown;charset=utf-8");
      this._showToast("⬇ Apuntes exportados en .MD ✓");
    });

    // Export JSON (.json) — full lossless backup
    this.els.btnExportJson.addEventListener("click", async () => {
      await this._flushSaveActiveNote();
      const payload = JSON.stringify(
        {
          schema: "notas-captura-spen-v1",
          appTitle: this.appTitle,
          exportedAt: new Date().toISOString(),
          notes: this.notes,
        },
        null,
        2
      );
      triggerFileDownload(payload, `respaldo-notas-spen-${fileTimestamp()}.json`, "application/json;charset=utf-8");
      this._showToast("⬇ Respaldo completo .JSON descargado ✓");
    });

    // Import JSON (.json)
    this.els.btnImportJson.addEventListener("click", () => {
      this.els.importJsonInput.value = "";
      this.els.importJsonInput.click();
    });

    this.els.importJsonInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const arr = Array.isArray(parsed) ? parsed : parsed?.notes;
        const count = await this.store.importNotesArray(arr);
        this.notes = await this.store.listNotes();
        if (this.notes.length) this.activeNoteId = this.notes[0].id;
        this._renderNotesList();
        await this._loadActiveNoteIntoEditor();
        this._showToast(`⬆ ${count} nota${count === 1 ? "" : "s"} importada${count === 1 ? "" : "s"} ✓`);
      } catch {
        this._showToast("Archivo JSON no válido.");
      }
    });

    // Drag floating Notes window by its header (desktop & tablet landscape)
    let drag = null;
    this.els.notesHead.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      if (window.innerWidth <= 760) return;
      const r = this.els.notesWin.getBoundingClientRect();
      drag = {
        id: e.pointerId,
        dx: e.clientX - r.left,
        dy: e.clientY - r.top,
      };
      this.els.notesHead.setPointerCapture?.(e.pointerId);
    });

    this.els.notesHead.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const w = this.els.notesWin.offsetWidth;
      const left = Math.max(8, Math.min(window.innerWidth - w - 8, e.clientX - drag.dx));
      const top = Math.max(52, Math.min(window.innerHeight - 120, e.clientY - drag.dy));
      this.els.notesWin.style.left = `${Math.round(left)}px`;
      this.els.notesWin.style.top = `${Math.round(top)}px`;
      this.els.notesWin.style.right = "auto";
    });

    const endDrag = (e) => {
      if (drag && e.pointerId === drag.id) drag = null;
    };
    this.els.notesHead.addEventListener("pointerup", endDrag);
    this.els.notesHead.addEventListener("pointercancel", endDrag);
    window.addEventListener("resize", () => {
      this._clampNotesWindow();
      if (this._notesOpen) this._resizeSketchCanvasPreserve();
    });
  }

  // ===========================================================================
  // 3. FREEHAND S-PEN SKETCH PAD INSIDE NOTES WINDOW
  // ===========================================================================

  _resizeSketchCanvasPreserve() {
    const c = this.els.sketchCanvas;
    const rect = c.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (c.width === targetW && c.height === targetH) return;

    let backup = null;
    if (c.width > 0 && c.height > 0) {
      backup = cloneCanvas(c);
    }
    c.width = targetW;
    c.height = targetH;
    if (backup) {
      c.getContext("2d").drawImage(backup, 0, 0, targetW, targetH);
    }
  }

  async _loadSketchFromDataUrl(dataUrl) {
    this._resizeSketchCanvasPreserve();
    const c = this.els.sketchCanvas;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    if (!dataUrl) return;
    try {
      const img = await loadImage(dataUrl);
      ctx.drawImage(img, 0, 0, c.width, c.height);
    } catch {
      // ignore corrupted data url
    }
  }

  _exportSketchDataUrl() {
    const c = this.els.sketchCanvas;
    if (!c.width || !c.height) return "";
    // Check if completely empty to avoid bloating IndexedDB with blank PNGs
    try {
      const data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let hasInk = false;
      for (let i = 3; i < data.length; i += 16) {
        if (data[i] > 8) {
          hasInk = true;
          break;
        }
      }
      return hasInk ? c.toDataURL("image/png") : "";
    } catch {
      return c.toDataURL("image/png");
    }
  }

  _clientToSketchPx(e) {
    const c = this.els.sketchCanvas;
    const rect = c.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0, y: 0 };
    return {
      x: ((e.clientX - rect.left) / rect.width) * c.width,
      y: ((e.clientY - rect.top) / rect.height) * c.height,
    };
  }

  _drawSketchSegment(a, b, e) {
    const c = this.els.sketchCanvas;
    const ctx = c.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pressure = e.pointerType === "pen" && e.pressure > 0 ? Math.max(0.3, Math.min(1.65, e.pressure * 1.45)) : 1.0;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (this._sketchTool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0,0,0,1)";
      ctx.lineWidth = 14 * dpr;
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = this._sketchColor;
      ctx.lineWidth = 2.3 * dpr * pressure;
    }
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }

  _bindSketchCanvas() {
    this.els.sketchSwatches.forEach((sw) => {
      sw.addEventListener("click", () => {
        this._sketchColor = sw.dataset.sketchColor;
        this._sketchTool = "pen";
        this.els.sketchSwatches.forEach((s) => s.classList.toggle("is-active", s === sw));
        this.els.sketchToolBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.sketchTool === "pen"));
      });
    });

    this.els.sketchToolBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        this._sketchTool = btn.dataset.sketchTool;
        this.els.sketchToolBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      });
    });

    this.els.btnSketchUndo.addEventListener("click", () => {
      const prev = this._sketchUndo.pop();
      if (!prev) return;
      const c = this.els.sketchCanvas;
      const ctx = c.getContext("2d");
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(prev, 0, 0, c.width, c.height);
      this._sketchDirty = true;
      this._scheduleSave();
    });

    this.els.btnSketchCopy.addEventListener("click", async () => {
      const c = this.els.sketchCanvas;
      if (!c.width || !c.height) return;
      const flat = createCanvasOfSize(c.width, c.height);
      const fctx = flat.getContext("2d");
      fctx.fillStyle = "#fffdf8";
      fctx.fillRect(0, 0, flat.width, flat.height);
      fctx.drawImage(c, 0, 0);
      const res = await copyCanvasToClipboard(flat);
      if (res.ok) {
        this._showToast("📋 Dibujo S-Pen copiado al portapapeles ✓");
      } else if (res.blob) {
        triggerFileDownload(res.blob, `apunte-spen-${fileTimestamp()}.png`, "image/png");
        this._showToast("⬇ Dibujo descargado en PNG ✓");
      }
    });

    this.els.btnSketchClear.addEventListener("click", () => {
      const c = this.els.sketchCanvas;
      if (!c.width || !c.height) return;
      this._sketchUndo.push(cloneCanvas(c));
      if (this._sketchUndo.length > 12) this._sketchUndo.shift();
      c.getContext("2d").clearRect(0, 0, c.width, c.height);
      this._sketchDirty = true;
      this._scheduleSave();
    });

    const c = this.els.sketchCanvas;
    c.addEventListener("pointerdown", (e) => {
      if (e.button > 0 && e.pointerType === "mouse") return;
      if (this._shouldRejectPalm(e)) return;
      e.preventDefault();
      this._resizeSketchCanvasPreserve();
      c.setPointerCapture?.(e.pointerId);

      this._sketchUndo.push(cloneCanvas(c));
      if (this._sketchUndo.length > 12) this._sketchUndo.shift();

      const pt = this._clientToSketchPx(e);
      this._sketchDrawing = true;
      this._sketchPointerId = e.pointerId;
      this._sketchLastPt = pt;
      this._drawSketchSegment(pt, pt, e);
      this._sketchDirty = true;
    });

    c.addEventListener("pointermove", (e) => {
      if (!this._sketchDrawing || e.pointerId !== this._sketchPointerId) return;
      e.preventDefault();
      const events = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
      for (const ce of events) {
        const pt = this._clientToSketchPx(ce);
        this._drawSketchSegment(this._sketchLastPt, pt, ce);
        this._sketchLastPt = pt;
      }
      this._sketchDirty = true;
    });

    const endSketch = (e) => {
      if (!this._sketchDrawing || e.pointerId !== this._sketchPointerId) return;
      this._sketchDrawing = false;
      this._sketchPointerId = null;
      this._scheduleSave();
    };

    c.addEventListener("pointerup", endSketch);
    c.addEventListener("pointercancel", endSketch);
  }
}

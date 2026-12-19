/**
 * Mecánica Modular 02 — Trazo ECG Verde Sincronizado + Búfer Circular Cine Loop en Freeze.
 * Subcarpeta aislada: `monitor-ecografia-real/mecanicas/02-ecg-cineloop/`
 * Basada en: `docs/02-MOTOR-GPU-CORAZON-3D-SHADERS-TE7.md` (Bloque 6.2-6.3) y `docs/03-ANATOMIA-CARDIACA-120-Y-CORRELACION-MONITOR.md` (Bloque 3).
 */

function gauss(x, mu, sigma) {
  const d = (x - mu) / Math.max(0.001, sigma);
  return Math.exp(-0.5 * d * d);
}

/**
 * Evalua onda ECG Derivacion II en mV a partir de fase cardiaca normalizada [0..1)
 * con retardo electromecanico real (~40 ms: pico R en 0.955 precede al cierre mitral/CIV en 0.00).
 */
export function evaluateClinicalEcgMv(phase01, hrBpm = 72) {
  const p = ((phase01 % 1) + 1) % 1;
  // La duracion relativa sistolica aumenta con FC (acortandose la diastasis)
  const rrSec = 60 / Math.max(40, Math.min(180, hrBpm || 72));
  const sysFrac = Math.min(0.52, Math.max(0.28, (0.38 * Math.sqrt(60 / Math.max(40, hrBpm || 72))) / rrSec));

  // Onda P (contraccion auricular previa al QRS)
  const pCenter = 0.84;
  const pWave = 0.16 * gauss(p, pCenter, 0.028);

  // Complejo QRS centrado ~40 ms antes de fase 0.00 (wrapping circular en 0.96 / -0.04)
  let dp = p - 0.96;
  if (dp < -0.5) dp += 1.0;
  if (dp > 0.5) dp -= 1.0;
  const qWave = -0.14 * gauss(dp, -0.022, 0.009);
  const rWave = 1.15 * gauss(dp, 0.0, 0.011);
  const sWave = -0.24 * gauss(dp, 0.022, 0.010);

  // Onda T cerrando justo al final de la eyeccion (sysFrac)
  const tCenter = sysFrac * 0.78;
  const tWave = 0.30 * gauss(p, tCenter, 0.048);

  return pWave + qWave + rWave + sWave + tWave;
}

export function describeCardiacPhaseTag(phase01) {
  const p = ((phase01 % 1) + 1) % 1;
  if (p < 0.06) return "CIV · ED";
  if (p < 0.34) return "EYECCIÓN";
  if (p < 0.43) return "TRIV · ES";
  if (p < 0.64) return "ONDA E";
  if (p < 0.84) return "DIÁSTASIS";
  return "ONDA A";
}

/**
 * Grabador circular de Cine Loop para el monitor ecográfico.
 * Almacena snapshots livianos del canvas B-Mode + fase cardíaca/ECG para recorrer cuadro a cuadro al congelar.
 */
export class CineLoopBuffer {
  constructor(maxFrames = 48) {
    this.maxFrames = Math.min(48, maxFrames);
    this.frames = [];
    this.cursor = 0;
    this.isPlaying = false;
    this._lastCaptureMs = 0;
  }

  clear() {
    this.frames.length = 0;
    this.cursor = 0;
    this.isPlaying = false;
  }

  capture(sourceCanvas, { cyclePhase = 0, hrBpm = 72, depthCm = 6, nowMs = performance.now() } = {}) {
    if (!sourceCanvas || sourceCanvas.width < 16 || sourceCanvas.height < 16) return;
    // Capturar aprox. a 15 fps (48 cuadros = ~3.1 segundos / 3-4 ciclos R-R) con bajo consumo de VRAM
    if (nowMs - this._lastCaptureMs < 65) return;
    this._lastCaptureMs = nowMs;

    const maxW = 256;
    const maxH = 192;
    const scale = Math.min(1, maxW / sourceCanvas.width, maxH / sourceCanvas.height);
    const w = Math.max(32, Math.round(sourceCanvas.width * scale));
    const h = Math.max(24, Math.round(sourceCanvas.height * scale));
    let slot;
    if (this.frames.length < this.maxFrames) {
      const snapCanvas = document.createElement("canvas");
      snapCanvas.width = w;
      snapCanvas.height = h;
      slot = {
        canvas: snapCanvas,
        ctx: snapCanvas.getContext("2d"),
        cyclePhase,
        hrBpm,
        depthCm,
        ecgMv: evaluateClinicalEcgMv(cyclePhase, hrBpm),
      };
      this.frames.push(slot);
    } else {
      slot = this.frames.shift();
      if (slot.canvas.width !== w || slot.canvas.height !== h) {
        slot.canvas.width = w;
        slot.canvas.height = h;
      }
      slot.cyclePhase = cyclePhase;
      slot.hrBpm = hrBpm;
      slot.depthCm = depthCm;
      slot.ecgMv = evaluateClinicalEcgMv(cyclePhase, hrBpm);
      this.frames.push(slot);
    }
    slot.ctx.clearRect(0, 0, w, h);
    slot.ctx.drawImage(sourceCanvas, 0, 0, w, h);
    this.cursor = this.frames.length - 1;
  }

  get count() {
    return this.frames.length;
  }

  getCurrentFrame() {
    if (!this.frames.length) return null;
    const idx = Math.max(0, Math.min(this.frames.length - 1, this.cursor));
    return this.frames[idx];
  }

  setIndex(idx) {
    if (!this.frames.length) return;
    this.cursor = Math.max(0, Math.min(this.frames.length - 1, Math.round(idx)));
  }

  step(delta) {
    if (!this.frames.length) return;
    this.cursor = (this.cursor + delta + this.frames.length) % this.frames.length;
  }
}

/**
 * Dibuja la franja clínica de ECG Derivación II verde (#22e58b) en la base del monitor ecográfico.
 */
export function drawClinicalEcgStrip(ctx, { cssW, cssH, cyclePhase = 0, hrBpm = 72, isFrozen = false, cineIndex = -1, cineCount = 0 }) {
  const stripH = 26;
  const y0 = cssH - stripH - 2;
  const x0 = 6;
  const w = Math.max(120, cssW - 12);
  const baseY = y0 + stripH * 0.66;
  const ampPx = stripH * 0.44;

  ctx.save();
  // Fondo sutil translúcido para máxima legibilidad sobre el borde inferior del sector
  ctx.fillStyle = "rgba(3, 7, 14, 0.72)";
  ctx.fillRect(x0, y0, w, stripH);

  // Línea base isoeléctrica sutil
  ctx.strokeStyle = "rgba(34, 229, 139, 0.16)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x0, baseY);
  ctx.lineTo(x0 + w, baseY);
  ctx.stroke();

  // Dibujar 2.2 ciclos R-R continuos con el cursor activo desplazándose en tiempo real
  const cyclesVisible = 2.2;
  const plotX0 = x0 + 54;
  const plotW = Math.max(60, w - 118);
  const samples = Math.min(220, Math.max(90, Math.floor(plotW)));

  ctx.strokeStyle = "#22e58b";
  ctx.lineWidth = 1.45;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const ph = ((t * cyclesVisible) % 1 + 1) % 1;
    const mv = evaluateClinicalEcgMv(ph, hrBpm);
    const px = plotX0 + t * plotW;
    const py = baseY - mv * ampPx;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Punto fósforo brillante sincronizado a la fase actual del corazón
  const activeT = ((((cyclePhase % 1) + 1) % 1) + 1.0) / cyclesVisible;
  const clampedT = Math.max(0.02, Math.min(0.98, activeT));
  const dotX = plotX0 + clampedT * plotW;
  const dotY = baseY - evaluateClinicalEcgMv(cyclePhase, hrBpm) * ampPx;

  // Línea vertical de referencia de fase en Freeze
  if (isFrozen) {
    ctx.strokeStyle = "rgba(250, 204, 21, 0.72)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(dotX, y0 + 2);
    ctx.lineTo(dotX, y0 + stripH - 2);
    ctx.stroke();
  }

  ctx.fillStyle = isFrozen ? "#facc15" : "#4ade80";
  ctx.beginPath();
  ctx.arc(dotX, dotY, 3.0, 0, Math.PI * 2);
  ctx.fill();

  // Etiqueta izquierda: HR en bpm
  ctx.font = '700 9.5px ui-monospace, "JetBrains Mono", monospace';
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = "#22e58b";
  ctx.fillText(`♥ ${Math.round(hrBpm || 72)}`, x0 + 4, y0 + stripH * 0.52);

  // Etiqueta derecha: fase cardíaca o contador de Cine Loop
  ctx.textAlign = "right";
  ctx.fillStyle = isFrozen ? "#facc15" : "rgba(148, 163, 184, 0.92)";
  const rightLabel =
    isFrozen && cineCount > 0
      ? `CINE ${cineIndex + 1}/${cineCount}`
      : describeCardiacPhaseTag(cyclePhase);
  ctx.fillText(rightLabel, x0 + w - 4, y0 + stripH * 0.52);

  ctx.restore();
}

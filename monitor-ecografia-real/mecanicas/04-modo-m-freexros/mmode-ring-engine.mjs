/**
 * Mecánica Modular 04 — Modo M Real, Modo M Anatómico (Free Xros M 0-360°) y Color M en Ring Buffer.
 * Subcarpeta aislada: `monitor-ecografia-real/mecanicas/04-modo-m-freexros/`
 * Basada en: `docs/02-MOTOR-GPU-CORAZON-3D-SHADERS-TE7.md` (Bloque 4) y `docs/03-ANATOMIA-CARDIACA-120-Y-CORRELACION-MONITOR.md` (Bloque 5).
 *
 * Muestrea directamente la señal acústica B-Mode (+ Color Doppler cuando está activo -> Color M)
 * sin curvas falsas preprogramadas, con barra de borrado móvil Mindray y regla reescalada en cm reales.
 */

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export class MModeRingEngine {
  constructor(cols = 320, rows = 160) {
    this.cols = cols;
    this.rows = rows;
    this.ringCanvas = document.createElement("canvas");
    this.ringCanvas.width = cols;
    this.ringCanvas.height = rows;
    this.ringCtx = this.ringCanvas.getContext("2d", { alpha: false });
    this.colImg = this.ringCtx.createImageData(1, rows);
    this.writeCol = 0;
    this._lastSampleMs = 0;
    this._fracCols = 0;
    this.reset();
  }

  reset() {
    this.writeCol = 0;
    this._fracCols = 0;
    this._lastSampleMs = 0;
    this.ringCtx.fillStyle = "#030508";
    this.ringCtx.fillRect(0, 0, this.cols, this.rows);
  }

  /**
   * Calcula los puntos extremos normalizados [u0,v0] -> [u1,v1] en la imagen B-mode [0..1]x[0..1]
   * y la longitud real en cm a lo largo del cursor (recalibrada automaticamente en Free Xros M).
   */
  getCursorGeometry({
    cursorXNorm = 0.5,
    freeXros = false,
    freeAngleDeg = 0,
    depthCm = 6.0,
    fieldWidthCm = 6.0,
  }) {
    const cx = clamp(cursorXNorm, 0.12, 0.88);
    if (!freeXros) {
      return {
        u0: cx,
        v0: 0.0,
        u1: cx,
        v1: 1.0,
        lengthCm: depthCm,
      };
    }
    // Segmento anatomico libre rotado 0..360 deg alrededor del punto (cx, 0.50)
    const rad = (freeAngleDeg * Math.PI) / 180;
    // Angulo 0 deg = vertical hacia abajo (identico al M clasico)
    const dxNorm = Math.sin(rad) * 0.44;
    const dyNorm = Math.cos(rad) * 0.46;
    const u0 = clamp(cx - dxNorm, 0.04, 0.96);
    const v0 = clamp(0.5 - dyNorm, 0.03, 0.97);
    const u1 = clamp(cx + dxNorm, 0.04, 0.96);
    const v1 = clamp(0.5 + dyNorm, 0.03, 0.97);

    const distXCm = (u1 - u0) * Math.max(2.0, fieldWidthCm);
    const distYCm = (v1 - v0) * Math.max(1.5, depthCm);
    const lengthCm = Math.max(1.0, Math.hypot(distXCm, distYCm));
    return { u0, v0, u1, v1, lengthCm };
  }

  /**
   * Muestrea una o varias columnas desde el ImageData B-Mode+Color actual segun la velocidad de barrido.
   */
  sampleFromOffscreen(offImg, geom, { sweepSpeedMmS = 50, isFrozen = false, nowMs = performance.now() } = {}) {
    if (isFrozen || !offImg || !offImg.data) return;

    const dtSec = this._lastSampleMs > 0 ? clamp((nowMs - this._lastSampleMs) / 1000, 0.004, 0.08) : 0.016;
    this._lastSampleMs = nowMs;

    // Velocidad de barrido: 25 mm/s (~6.4 s pantalla) a 150 mm/s (~1.1 s pantalla)
    const screenSeconds = clamp(160 / Math.max(20, sweepSpeedMmS), 1.0, 8.0);
    const colsPerSec = this.cols / screenSeconds;
    this._fracCols += colsPerSec * dtSec;
    const colsToWrite = Math.min(8, Math.floor(this._fracCols));
    if (colsToWrite <= 0) return;
    this._fracCols -= colsToWrite;

    const srcW = offImg.width;
    const srcH = offImg.height;
    const src = offImg.data;
    const dst = this.colImg.data;
    const rows = this.rows;

    for (let j = 0; j < rows; j++) {
      const t = j / Math.max(1, rows - 1);
      const u = geom.u0 + (geom.u1 - geom.u0) * t;
      const v = geom.v0 + (geom.v1 - geom.v0) * t;
      const sx = clamp(Math.round(u * (srcW - 1)), 0, srcW - 1);
      const sy = clamp(Math.round(v * (srcH - 1)), 0, srcH - 1);
      const sOff = (sy * srcW + sx) << 2;
      const dOff = j << 2;
      dst[dOff] = src[sOff];
      dst[dOff + 1] = src[sOff + 1];
      dst[dOff + 2] = src[sOff + 2];
      dst[dOff + 3] = 255;
    }

    for (let c = 0; c < colsToWrite; c++) {
      this.ringCtx.putImageData(this.colImg, this.writeCol, 0);
      this.writeCol = (this.writeCol + 1) % this.cols;
    }
  }

  /**
   * Dibuja la linea de cursor M (o Free Xros M rotada) directamente sobre el corte 2D superior.
   */
  drawCursorOn2D(ctx, { fieldX0, topY, fieldW, fieldH }, geom, { freeXros = false, freeAngleDeg = 0 } = {}) {
    const x0 = fieldX0 + geom.u0 * fieldW;
    const y0 = topY + geom.v0 * fieldH;
    const x1 = fieldX0 + geom.u1 * fieldW;
    const y1 = topY + geom.v1 * fieldH;

    ctx.save();
    ctx.strokeStyle = freeXros ? "rgba(56, 189, 248, 0.92)" : "rgba(250, 204, 21, 0.90)";
    ctx.lineWidth = 1.35;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.setLineDash([]);

    // Marca de inicio (arriba del trazo M) y flecha direccional
    ctx.fillStyle = freeXros ? "#38bdf8" : "#facc15";
    ctx.beginPath();
    ctx.arc(x0, y0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Etiqueta compacta del modo M
    ctx.font = '700 8.5px ui-monospace, "JetBrains Mono", monospace';
    ctx.textBaseline = "bottom";
    ctx.textAlign = "left";
    ctx.fillText(
      freeXros ? `FXM ${Math.round(freeAngleDeg)}°` : "M-LINE",
      Math.min(fieldX0 + fieldW - 44, x0 + 5),
      Math.max(topY + 11, y0 + 2)
    );
    ctx.restore();
  }

  /**
   * Dibuja el panel inferior de trazado Modo M (con barra de borrado movil Mindray y regla en cm reales).
   */
  drawMModePanel(
    ctx,
    { x, y, w, h, lengthCm = 6.0, sweepSpeedMmS = 50, freeXros = false, colorDoppler = false }
  ) {
    if (w < 60 || h < 40) return;
    const rulerW = 30;
    const plotW = Math.max(40, w - rulerW - 4);
    const plotX = x + 4;

    ctx.save();
    // Marco separador superior
    ctx.fillStyle = "#030508";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y + 0.5);
    ctx.lineTo(x + w, y + 0.5);
    ctx.stroke();

    // Dibujar textura del Ring Buffer
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.ringCanvas, plotX, y + 2, plotW, h - 4);

    // Barra de borrado movil estilo Mindray TE7 (franja negra de 5 px delante del puntero)
    const eraseX = plotX + (this.writeCol / this.cols) * plotW;
    ctx.fillStyle = "#030508";
    ctx.fillRect(eraseX, y + 2, 5, h - 4);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(eraseX, y + 2);
    ctx.lineTo(eraseX, y + h - 2);
    ctx.stroke();

    // Etiqueta del modo en esquina superior izquierda del panel M
    ctx.font = '700 8.5px ui-monospace, "JetBrains Mono", monospace';
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillStyle = colorDoppler ? "#38bdf8" : freeXros ? "#38bdf8" : "#facc15";
    const modeTag = colorDoppler
      ? freeXros ? "FREE XROS CM" : "COLOR M"
      : freeXros ? "FREE XROS M" : "M-MODE";
    ctx.fillText(`${modeTag} · ${sweepSpeedMmS} mm/s`, plotX + 4, y + 4);

    // Regla vertical derecha recalibrada en cm reales a lo largo de la linea M
    const rx = plotX + plotW + 2;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.5)";
    ctx.fillStyle = "rgba(203, 213, 225, 0.88)";
    ctx.lineWidth = 0.9;
    ctx.font = '600 8px ui-monospace, "JetBrains Mono", monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    const stepCm = lengthCm > 10 ? 2 : 1;
    const maxTicks = Math.floor(lengthCm);
    for (let cm = 0; cm <= maxTicks; cm += stepCm) {
      const py = y + 3 + (cm / Math.max(0.5, lengthCm)) * (h - 6);
      ctx.beginPath();
      ctx.moveTo(rx, py);
      ctx.lineTo(rx + 5, py);
      ctx.stroke();
      ctx.fillText(`${cm}`, rx + 7, py);
    }

    ctx.restore();
  }
}

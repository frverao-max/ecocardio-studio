import { evaluateCardiacCycle } from "../lib/cardiac-cycle.mjs?v=20261221f7";
import { evaluateRespirationMechanics, RESP_MODES } from "./respiracion-motor.mjs?v=20261221f7";
import { evaluateVascularFlows } from "./flujos-vasculares.mjs?v=20261221f7";

const cvW = document.getElementById("cv-wiggers").getContext("2d");
const cvR = document.getElementById("cv-resp").getContext("2d");
const cvF = document.getElementById("cv-flow").getContext("2d");
const selResp = document.getElementById("sel-resp");
const slBpm = document.getElementById("sl-bpm");
const valBpm = document.getElementById("val-bpm");
const btnPause = document.getElementById("btn-pause");

let tSec = 0;
let paused = false;
let last = performance.now();

function drawCurves(bpm, respMode, cPhase, rPhase) {
  // 1. Wiggers
  const W = 520, H = 220;
  cvW.fillStyle = "#050a11";
  cvW.fillRect(0, 0, W, H);
  const plot = (ctx, color, fn) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 140; i++) {
      const p = i / 140;
      const x = p * W;
      const y = fn(p);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  plot(cvW, "#ef4444", (p) => H - 15 - (evaluateCardiacCycle(p, bpm).pLvMmHg / 140) * (H - 35));
  plot(cvW, "#f59e0b", (p) => H - 15 - (evaluateCardiacCycle(p, bpm).pAoMmHg / 140) * (H - 35));
  plot(cvW, "#22c55e", (p) => H - 45 - evaluateCardiacCycle(p, bpm).ecgMv * 28);
  cvW.strokeStyle = "#38bdf8";
  cvW.beginPath(); cvW.moveTo(cPhase * W, 0); cvW.lineTo(cPhase * W, H); cvW.stroke();

  // 2. Respiration
  cvR.fillStyle = "#050a11";
  cvR.fillRect(0, 0, W, H);
  plot(cvR, "#38bdf8", (p) => H - 30 - (evaluateRespirationMechanics({ respPhase01: p, mode: respMode }).ivcDiameterCm / 2.8) * (H - 60));
  plot(cvR, "#a78bfa", (p) => 40 - evaluateRespirationMechanics({ respPhase01: p, mode: respMode }).diaphragmDisplacementYCm * 45);
  cvR.strokeStyle = "#38bdf8";
  cvR.beginPath(); cvR.moveTo(rPhase * W, 0); cvR.lineTo(rPhase * W, H); cvR.stroke();

  // 3. Vascular flows
  const WF = 1060;
  cvF.fillStyle = "#050a11";
  cvF.fillRect(0, 0, WF, H);
  plot(cvF, "#ef4444", (p) => {
    const fl = evaluateVascularFlows({ cardiacPhase01: p, respPhase01: rPhase, bpm, respMode });
    return H - 35 - fl.arterial.lvotMs * 95;
  });
  plot(cvF, "#38bdf8", (p) => {
    const fl = evaluateVascularFlows({ cardiacPhase01: cPhase, respPhase01: p, bpm, respMode });
    return H - 35 - (fl.venous.ivcCmS / 40) * 110;
  });
  cvF.strokeStyle = "rgba(248,113,113,0.6)";
  cvF.beginPath(); cvF.moveTo(cPhase * WF, 0); cvF.lineTo(cPhase * WF, H); cvF.stroke();

  const cNow = evaluateCardiacCycle(cPhase, bpm);
  const rNow = evaluateRespirationMechanics({ respPhase01: rPhase, mode: respMode });
  const fNow = evaluateVascularFlows({ cardiacPhase01: cPhase, respPhase01: rPhase, bpm, respMode });

  document.getElementById("st-card").textContent = `P_VI: ${cNow.pLvMmHg.toFixed(0)} mmHg · P_Ao: ${cNow.pAoMmHg.toFixed(0)} mmHg · V_VI: ${cNow.vLvMl.toFixed(0)} mL · Ao: ${cNow.valves.aorticStatus}`;
  document.getElementById("st-resp").textContent = `Modo: ${respMode === RESP_MODES.MECHANICAL_PPV ? "PPV" : "Espontánea"} · Diafragma: ${rNow.diaphragmDisplacementYCm.toFixed(2)} cm · VCI: ${rNow.ivcDiameterCm.toFixed(2)} cm`;
  document.getElementById("st-flow").textContent = `TSVI: ${fNow.arterial.lvotMs.toFixed(2)} m/s · Carótida: ${fNow.arterial.carotidCmS.toFixed(0)} cm/s · VCI: ${fNow.venous.ivcCmS.toFixed(1)} cm/s · Suprahepática: ${fNow.venous.hepaticVeinCmS.toFixed(1)} cm/s`;
}

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const bpm = Number(slBpm.value);
  valBpm.textContent = `${bpm} lpm`;
  if (!paused) tSec += dt;
  const cPhase = (tSec * (bpm / 60)) % 1;
  const rPhase = (tSec * (14 / 60)) % 1;
  drawCurves(bpm, selResp.value, cPhase, rPhase);
  requestAnimationFrame(tick);
}

btnPause.onclick = () => { paused = !paused; btnPause.textContent = paused ? "Reanudar" : "Pausar"; };
document.getElementById("btn-reset-lab")?.addEventListener("click", () => {
  selResp.value = "spontaneous";
  slBpm.value = "70";
  valBpm.textContent = "70 lpm";
  tSec = 0;
  paused = false;
  btnPause.textContent = "Pausar";
  last = performance.now();
});
requestAnimationFrame(tick);

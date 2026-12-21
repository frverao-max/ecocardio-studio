import { MasterPhysiologyClock } from "./reloj-maestro.mjs?v=20261221f9";

const clock = new MasterPhysiologyClock({ bpm: 70, respRateRpm: 14, scenarioId: "normal" });
const c3 = document.getElementById("cv-3d").getContext("2d");
const c2 = document.getElementById("cv-2d").getContext("2d");
const cm = document.getElementById("cv-mm").getContext("2d");
const cd = document.getElementById("cv-dp").getContext("2d");
const btnFreeze = document.getElementById("btn-freeze");

const mmHist = [];
const dpHist = [];
let last = performance.now();

function draw(snap) {
  const { view3D, view2DBMode, viewMMode, viewDoppler } = snap.views;
  const tag = `φ=${snap.cardiacPhase01.toFixed(2)} · r=${snap.respPhase01.toFixed(2)}`;
  document.getElementById("clk-read").textContent = `t=${snap.timestampSec.toFixed(2)} s · ${tag} · latido #${snap.beatIndex}`;
  document.getElementById("ph-3d").textContent = tag;
  document.getElementById("ph-2d").textContent = tag;
  document.getElementById("ph-mm").textContent = tag;
  document.getElementById("ph-dp").textContent = tag;

  // 1. 3D schematic synchronized LV + aortic valve + diaphragm + IVC
  c3.fillStyle = "#04080e"; c3.fillRect(0, 0, 520, 210);
  const lvR = 38 * view3D.lvScaleFactor;
  const wallW = 8 * view3D.wallHypertrophyScale * (1 + 0.3 * view3D.wallThickening);
  c3.fillStyle = "#7f1d1d";
  c3.beginPath(); c3.ellipse(190, 95, lvR + wallW, (lvR + wallW) * 1.15, 0.25, 0, Math.PI * 2); c3.fill();
  c3.fillStyle = "#172554";
  c3.beginPath(); c3.ellipse(190, 95, lvR, lvR * 1.15, 0.25, 0, Math.PI * 2); c3.fill();
  // Aortic valve gate
  const aoGap = view3D.aorticValveOpen * 16;
  c3.strokeStyle = "#fde047"; c3.lineWidth = 3;
  c3.beginPath(); c3.moveTo(222, 50 - aoGap * 0.5); c3.lineTo(240, 50 - aoGap); c3.moveTo(222, 50 + aoGap * 0.5); c3.lineTo(240, 50 + aoGap); c3.stroke();
  // Diaphragm & IVC
  const dY = 175 - view3D.diaphragmOffsetYCm * 10;
  c3.strokeStyle = "#a78bfa"; c3.lineWidth = 3;
  c3.beginPath(); c3.moveTo(70, dY); c3.quadraticCurveTo(260, dY - 22, 460, dY); c3.stroke();
  c3.fillStyle = "#0284c7";
  const ivcH = view3D.ivcDiameterCm * 12;
  c3.fillRect(360, dY - ivcH * 0.5, 90, ivcH);

  // 2. 2D B-mode synchronized chamber & valves
  c2.fillStyle = "#04080e"; c2.fillRect(0, 0, 520, 210);
  c2.fillStyle = "#1e293b";
  c2.beginPath(); c2.moveTo(260, 12); c2.lineTo(75, 195); c2.quadraticCurveTo(260, 212, 445, 195); c2.closePath(); c2.fill();
  c2.fillStyle = "#050911";
  c2.beginPath(); c2.ellipse(260, 118, lvR * 0.9, lvR * 1.15, 0, 0, Math.PI * 2); c2.fill();
  c2.strokeStyle = "#e2e8f0"; c2.lineWidth = wallW * 0.6; c2.stroke();
  const mvGap = view2DBMode.mitralValveOpen * 14;
  c2.strokeStyle = "#fef08a"; c2.lineWidth = 2.5;
  c2.beginPath(); c2.moveTo(238, 152); c2.lineTo(260 - mvGap, 136); c2.moveTo(282, 152); c2.lineTo(260 + mvGap, 136); c2.stroke();

  // 3. M-mode rolling history
  if (!snap.frozen || mmHist.length === 0) {
    mmHist.push({ d: viewMMode.lvDiameterCm, ivs: viewMMode.ivsThicknessCm, ecg: view2DBMode.ecgMv });
    if (mmHist.length > 260) mmHist.shift();
  }
  cm.fillStyle = "#04080e"; cm.fillRect(0, 0, 520, 210);
  cm.strokeStyle = "#f8fafc"; cm.lineWidth = 2; cm.beginPath();
  mmHist.forEach((pt, i) => {
    const x = i * 2;
    const y = 95 - pt.d * 9;
    if (i === 0) cm.moveTo(x, y); else cm.lineTo(x, y);
  });
  cm.stroke();
  cm.strokeStyle = "#22c55e"; cm.lineWidth = 1.6; cm.beginPath();
  mmHist.forEach((pt, i) => {
    const x = i * 2;
    const y = 175 - pt.ecg * 24;
    if (i === 0) cm.moveTo(x, y); else cm.lineTo(x, y);
  });
  cm.stroke();

  // 4. Spectral Doppler rolling history
  if (!snap.frozen || dpHist.length === 0) {
    dpHist.push({ ao: viewDoppler.aorticVelocityMs, mv: viewDoppler.mitralVelocityMs });
    if (dpHist.length > 260) dpHist.shift();
  }
  cd.fillStyle = "#04080e"; cd.fillRect(0, 0, 520, 210);
  cd.strokeStyle = "rgba(148,163,184,0.3)"; cd.beginPath(); cd.moveTo(0, 120); cd.lineTo(520, 120); cd.stroke();
  cd.strokeStyle = viewDoppler.aliasingRisk ? "#fb7185" : "#38bdf8"; cd.lineWidth = 2; cd.beginPath();
  dpHist.forEach((pt, i) => {
    const x = i * 2;
    const y = 120 - Math.min(4.2, pt.ao) * 24 + pt.mv * 30;
    if (i === 0) cd.moveTo(x, y); else cd.lineTo(x, y);
  });
  cd.stroke();

  document.getElementById("st-3d").textContent = `Escala VI: ${view3D.lvScaleFactor.toFixed(2)} · Hipertrofia: ${view3D.wallHypertrophyScale.toFixed(2)}× · V.Ao: ${(view3D.aorticValveOpen * 100).toFixed(0)}% · VCI: ${view3D.ivcDiameterCm.toFixed(2)} cm`;
  document.getElementById("st-2d").textContent = `Mitral: ${(view2DBMode.mitralValveOpen * 100).toFixed(0)}% · Onda A/patada aur.: ${(view2DBMode.atrialKick * 100).toFixed(0)}%`;
  document.getElementById("st-mm").textContent = `D_VI: ${viewMMode.lvDiameterCm.toFixed(2)} cm · SIV: ${viewMMode.ivsThicknessCm.toFixed(2)} cm · PP: ${viewMMode.lvpwdThicknessCm.toFixed(2)} cm`;
  document.getElementById("st-dp").textContent = `Ao Vmax: ${viewDoppler.aorticVelocityMs.toFixed(2)} m/s (ΔP ${viewDoppler.peakGradientMmHg.toFixed(0)} mmHg) · Mitral E/A: ${viewDoppler.mitralEWaveMs.toFixed(2)}/${viewDoppler.mitralAWaveMs.toFixed(2)} m/s`;
}

document.getElementById("sel-scen").onchange = (e) => { clock.setScenario(e.target.value); draw(clock.getSnapshot()); };
document.getElementById("sel-resp").onchange = (e) => { clock.setRespMode(e.target.value); draw(clock.getSnapshot()); };
btnFreeze.onclick = () => {
  if (clock.frozen) { clock.unfreeze(); btnFreeze.textContent = "Congelar"; btnFreeze.classList.remove("active"); }
  else { clock.freeze(); btnFreeze.textContent = "Reanudar"; btnFreeze.classList.add("active"); }
  draw(clock.getSnapshot());
};
document.getElementById("btn-ed").onclick = () => { clock.freeze(); btnFreeze.textContent = "Reanudar"; btnFreeze.classList.add("active"); draw(clock.seekToCardiacPhase(0.0)); };
document.getElementById("btn-ms").onclick = () => { clock.freeze(); btnFreeze.textContent = "Reanudar"; btnFreeze.classList.add("active"); draw(clock.seekToCardiacPhase(0.18)); };
document.getElementById("btn-ivrt").onclick = () => { clock.freeze(); btnFreeze.textContent = "Reanudar"; btnFreeze.classList.add("active"); draw(clock.seekToCardiacPhase(0.38)); };
document.getElementById("btn-reset-lab")?.addEventListener("click", () => {
  document.getElementById("sel-scen").value = "normal";
  document.getElementById("sel-resp").value = "spontaneous";
  clock.setScenario("normal");
  clock.setRespMode("spontaneous");
  clock.unfreeze();
  btnFreeze.textContent = "Congelar";
  btnFreeze.classList.remove("active");
  mmHist.length = 0;
  dpHist.length = 0;
  last = performance.now();
  draw(clock.setTime(0));
});

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  draw(clock.step(dt));
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

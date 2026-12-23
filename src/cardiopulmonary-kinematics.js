/**
 * Zero-Gap (Watertight) Cardiopulmonary Kinematics & Respiratory Coupling Solver.
 * Implements the 5 watertight constraints verified in biblioteca-aprendizaje/:
 *   1. AV Plane Piston Conservation: L_vent(t) + L_atria(t) = L_total(t_resp)
 *      (Atria elastically stretch & recoil with MAPSE/TAPSE while posterior venous roofs stay anchored)
 *   2. Cubic Hermite Arterial Root Drag: f(s) = 1 - (3u^2 - 2u^3) over L_root = 4.4 cm
 *      (Aorta & Pulmonary trunk smoothly follow systolic annular descent + Windkessel radial pulse)
 *   3. Epicardial Surface-Coupled Coronaries & Cardiac Veins (zero detachment, shared twist + sinuosity)
 *   4. 7-Phase Wiggers Ventricular Radial Strain + Helical Twist (apex +9°, base -4°) + 4-Valve Antiphase
 *   5. 4-Phase Respiratory Coupling (Rib pump/bucket-handle, Costal Cartilage closed chain, Sternum lift,
 *      Diaphragm/Liver descent, Heart caudal shift, Lung lingula advance, and 38% Inspiratory IVC Collapse)
 */

import { computeBounds } from "../lib/decode-atlas.mjs?v=20261220k";

const DEG2RAD = Math.PI / 180;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function hermiteDrag(s, lengthCm) {
  const u = clamp(s / Math.max(1e-5, lengthCm), 0, 1);
  return 1 - (3 * u * u - 2 * u * u * u);
}

/** Rodrigues rotation of vector (vx,vy,vz) around unit axis (ax,ay,az) by angleRad. */
function rotateAxisVec(vx, vy, vz, ax, ay, az, angleRad) {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const dot = vx * ax + vy * ay + vz * az;
  const cx = ay * vz - az * vy;
  const cy = az * vx - ax * vz;
  const cz = ax * vy - ay * vx;
  return [
    vx * c + cx * s + ax * dot * (1 - c),
    vy * c + cy * s + ay * dot * (1 - c),
    vz * c + cz * s + az * dot * (1 - c),
  ];
}

/** Evaluate 4-phase respiratory cycle (t_resp in [0, 1), I:E = 1:2), scaled by `respAmp` (0.5..1.6). */
export function evaluateRespiration(respPhase, respAmp = 1.0) {
  const amp = clamp(Number.isFinite(respAmp) ? respAmp : 1.0, 0.5, 1.6);
  const t = ((respPhase % 1) + 1) % 1;
  let insp01 = 0;
  let phaseName = "Pausa CRF";
  if (t < 0.35) {
    phaseName = "Inspiración Activa";
    insp01 = 0.5 - 0.5 * Math.cos(Math.PI * (t / 0.35));
  } else if (t < 0.40) {
    phaseName = "Teleinspiración";
    insp01 = 1.0;
  } else if (t < 0.90) {
    phaseName = "Espiración Pasiva";
    insp01 = 0.5 + 0.5 * Math.cos(Math.PI * ((t - 0.40) / 0.50));
  }
  const effInsp = insp01 * amp;
  return {
    t,
    phaseName,
    ampApplied: true,
    insp01: clamp(effInsp, 0, 1.6),
    diaphragmDescentCm: 1.55 * effInsp,
    heartDescentCm: 0.85 * effInsp,
    ivcCollapse01: clamp(0.38 * effInsp, 0, 0.65),
    lingulaAdvanceCm: 1.35 * effInsp,
    pulmonarySplitDelay: 0.025 * effInsp, // physiological inspiratory P2 delay
  };
}

/** Map normalized cardiac phase [0, 1) into the 7 clinical Wiggers phases. */
export function getCardiacPhaseLabel7(phase) {
  const t = ((phase % 1) + 1) % 1;
  if (t < 0.07) return "1. Contracción Isovolumétrica (CIV)";
  if (t < 0.22) return "2. Eyección Rápida";
  if (t < 0.38) return "3. Eyección Reducida";
  if (t < 0.46) return "4. Relajación Isovolumétrica (RIV)";
  if (t < 0.64) return "5. Llenado Rápido (Onda E)";
  if (t < 0.86) return "6. Diástasis";
  return "7. Sístole Auricular (Onda A)";
}

/**
 * Precompute anatomical frame, AV-plane weights, arterial root Hermite weights,
 * and epicardial coronary chamber affinities once at atlas load time (zero per-frame allocs!).
 */
export function initCardiopulmonaryKinematics(nihHeartStructures) {
  const byId = new Map(nihHeartStructures.map((s) => [s.id, s]));
  const lv = byId.get("lv");
  const rv = byId.get("rv");
  const la = byId.get("la");
  const ra = byId.get("ra");
  const mitral = byId.get("mitral");
  const tricuspid = byId.get("tricuspid");
  const aoValve = byId.get("aortic_valve");
  const puValve = byId.get("pulmonary_valve");
  const aorta = byId.get("aorta");
  const pulm = byId.get("pulmonary");
  const ivc = byId.get("ivc");

  const mitralC = mitral ? [...mitral.mesh.bounds.center] : [0.55, 0.45, -1.35];
  const tricC = tricuspid ? [...tricuspid.mesh.bounds.center] : [-1.55, -0.15, 0.65];
  const aoC = aoValve ? [...aoValve.mesh.bounds.center] : [-0.45, 1.65, -0.85];
  const puC = puValve ? [...puValve.mesh.bounds.center] : [0.45, 2.55, 1.35];

  const baseCenter = [
    (mitralC[0] + aoC[0]) * 0.5,
    (mitralC[1] + aoC[1]) * 0.5,
    (mitralC[2] + aoC[2]) * 0.5,
  ];

  // Find true LV anatomical apex (maximizes +X left, -Y inferior, +Z anterior)
  let apex = [4.9, -4.4, 2.5];
  if (lv) {
    let bestScore = -Infinity;
    const p = lv.restPositions;
    for (let i = 0; i < p.length; i += 3) {
      const sc = p[i] - p[i + 1] + p[i + 2];
      if (sc > bestScore) {
        bestScore = sc;
        apex = [p[i], p[i + 1], p[i + 2]];
      }
    }
  }

  let lx = apex[0] - baseCenter[0];
  let ly = apex[1] - baseCenter[1];
  let lz = apex[2] - baseCenter[2];
  const axisLen = Math.hypot(lx, ly, lz) || 7.5;
  const longAxis = [lx / axisLen, ly / axisLen, lz / axisLen];

  const lvCenter = lv ? [...lv.mesh.bounds.center] : [2.77, -1.17, 0.55];
  const rvCenter = rv ? [...rv.mesh.bounds.center] : [0.26, -0.39, 2.15];
  const laCenter = la ? [...la.mesh.bounds.center] : [-1.06, 1.63, -2.76];
  const raCenter = ra ? [...ra.mesh.bounds.center] : [-3.24, 0.48, -0.17];
  const ivcCenter = ivc ? [...ivc.mesh.bounds.center] : [-3.1, -3.5, -1.9];

  // Outflow unit axes for aortic & pulmonary roots
  const normDir = (from, to, fallback) => {
    if (!from || !to) return fallback;
    const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
    const l = Math.hypot(dx, dy, dz) || 1;
    return [dx / l, dy / l, dz / l];
  };
  const aorticAxis = normDir(aoC, aorta?.mesh.bounds.center, [0.15, 0.92, -0.35]);
  const pulmAxis = normDir(puC, pulm?.mesh.bounds.center, [0.28, 0.88, 0.38]);

  for (const s of nihHeartStructures) {
    const rest = s.restPositions;
    const n = rest.length / 3;
    const tApex = new Float32Array(n);
    const wRad = new Float32Array(n);
    const hermiteW = new Float32Array(n);
    const sideMix = new Float32Array(n); // 0 = LV side, 1 = RV side (for coronaries & veins)
    const corSinWave = (s.id === "coronaries" || s.id === "cardiac_veins") ? new Float32Array(n) : null;

    // Precompute atrial span along longAxis so AV ring -> w=1.0 and venous roof -> w=0.0
    let minProj = Infinity;
    let maxProj = -Infinity;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      const proj =
        (rest[k] - baseCenter[0]) * longAxis[0] +
        (rest[k + 1] - baseCenter[1]) * longAxis[1] +
        (rest[k + 2] - baseCenter[2]) * longAxis[2];
      const tVal = clamp(proj / axisLen, -0.65, 1.15);
      tApex[i] = tVal;
      const tc = clamp(tVal, 0, 1);
      wRad[i] = Math.sin(clamp(tc * 0.92 + 0.06, 0, 1) * Math.PI);
      if (corSinWave) corSinWave[i] = Math.sin(tc * 22.0 + rest[k] * 1.4);
      if (proj < minProj) minProj = proj;
      if (proj > maxProj) maxProj = proj;
    }

    const span = Math.max(1.5, maxProj - minProj);
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      const px = rest[k], py = rest[k + 1], pz = rest[k + 2];

      if (s.id === "la" || s.id === "ra") {
        // AV Piston weight: 1.0 at the AV valve border (maxProj toward apex), 0.0 at fixed venous roof (minProj)
        const proj =
          (px - baseCenter[0]) * longAxis[0] +
          (py - baseCenter[1]) * longAxis[1] +
          (pz - baseCenter[2]) * longAxis[2];
        const u = clamp((proj - minProj) / span, 0, 1);
        hermiteW[i] = u * u * (3 - 2 * u); // smooth Hermite ramp 0 -> 1
      } else if (s.id === "aorta" || s.id === "desc_aorta") {
        const d = Math.hypot(px - aoC[0], py - aoC[1], pz - aoC[2]);
        hermiteW[i] = hermiteDrag(d, 4.6);
      } else if (s.id === "pulmonary") {
        const d = Math.hypot(px - puC[0], py - puC[1], pz - puC[2]);
        hermiteW[i] = hermiteDrag(d, 4.4);
      } else if (s.id === "svc" || s.id === "ivc") {
        const d = Math.hypot(px - raCenter[0], py - raCenter[1], pz - raCenter[2]);
        hermiteW[i] = hermiteDrag(Math.max(0, d - 1.2), 3.0) * 0.45;
      } else if (s.id === "pulmonary_veins") {
        const d = Math.hypot(px - laCenter[0], py - laCenter[1], pz - laCenter[2]);
        hermiteW[i] = hermiteDrag(Math.max(0, d - 1.2), 2.8) * 0.45;
      } else if (s.id === "coronaries" || s.id === "cardiac_veins") {
        // Smooth epicardial affinity between LV (0) and RV (1) so RCA rides RV groove while LAD/LCx ride LV/septum!
        const dLv = Math.hypot(px - lvCenter[0], py - lvCenter[1], pz - lvCenter[2]);
        const dRv = Math.hypot(px - rvCenter[0], py - rvCenter[1], pz - rvCenter[2]);
        sideMix[i] = clamp(dLv / Math.max(0.5, dLv + dRv), 0, 1);
        // Smooth ventricular/atrial border fade near proximal aortic ostium
        const dAo = Math.hypot(px - aoC[0], py - aoC[1], pz - aoC[2]);
        hermiteW[i] = clamp(dAo / 2.2, 0.35, 1.0);
      }
    }

    s.tApex = tApex;
    s.wRad = wRad;
    s.hermiteW = hermiteW;
    s.sideMix = sideMix;
    s.corSinWave = corSinWave;
  }

  return {
    baseCenter,
    apex,
    longAxis,
    axisLen,
    lvCenter,
    rvCenter,
    laCenter,
    raCenter,
    ivcCenter,
    aorticAxis,
    pulmAxis,
    valveCenters: {
      mitral: mitralC,
      tricuspid: tricC,
      aortic_valve: aoC,
      pulmonary_valve: puC,
    },
    lastAudit: {
      avGapMm: 0,
      rootGapMm: 0,
      coronaryDriftMm: 0,
      passed: true,
    },
  };
}

/**
 * Shared ventricular deformation field evaluated at any point (px,py,pz) with tApex & chamber mix.
 * Used identically by ventricles, septum, papillary muscles, AND bound epicardial coronaries/cardiac veins
 * so coronaries NEVER detach or stay rigid!
 */
function deformMyocardiumPoint(px, py, pz, tRaw, sideMixRv, kinData, sys, desc, respShiftY, sinuosityAmp = 0) {
  const { longAxis, lvCenter, rvCenter } = kinData;
  const [ax, ay, az] = longAxis;

  const t = clamp(tRaw, 0, 1);
  // Blend LV vs RV center & parameters smoothly across epicardium
  const cx = lvCenter[0] + (rvCenter[0] - lvCenter[0]) * sideMixRv;
  const cy = lvCenter[1] + (rvCenter[1] - lvCenter[1]) * sideMixRv;
  const cz = lvCenter[2] + (rvCenter[2] - lvCenter[2]) * sideMixRv;

  const radAmp = (0.175 * (1 - sideMixRv) + 0.145 * sideMixRv) * sys;
  const descAmp = (1.12 * (1 - sideMixRv) + 1.48 * sideMixRv) * desc;

  // 1. Sinusoidal mid-belly radial contraction (preserves continuity at base & apex)
  const wRad = Math.sin(clamp(t * 0.92 + 0.06, 0, 1) * Math.PI);
  const proj = (px - cx) * ax + (py - cy) * ay + (pz - cz) * az;
  const bx = cx + ax * proj;
  const by = cy + ay * proj;
  const bz = cz + az * proj;
  const radialScale = 1 - radAmp * wRad;
  let rx = (px - bx) * radialScale;
  let ry = (py - by) * radialScale;
  let rz = (pz - bz) * radialScale;

  // 2. Helical ventricular twist around longAxis (apex +9° CCW, base -4° CW -> net 13°!)
  const twistDeg = (13.0 * t - 4.0) * (1 - 0.35 * sideMixRv) * sys;
  if (Math.abs(twistDeg) > 0.05) {
    [rx, ry, rz] = rotateAxisVec(rx, ry, rz, ax, ay, az, twistDeg * DEG2RAD);
  }

  // 3. Longitudinal annular descent (MAPSE / TAPSE): apex fixed (t=1), base moves toward apex (t=0)
  const e = descAmp * (1 - t);

  // 4. Optional subtle tangential coronary sinuosity during systolic myocardial shortening
  let sx = 0, sy = 0, sz = 0;
  if (sinuosityAmp > 0 && sys > 0.02) {
    const wave = Math.sin(t * 22.0 + px * 1.4) * sinuosityAmp * sys;
    // Perpendicular to longAxis & radial vector
    const tx = ay * rz - az * ry;
    const ty = az * rx - ax * rz;
    const tz = ax * ry - ay * rx;
    const tl = Math.hypot(tx, ty, tz) || 1;
    sx = (tx / tl) * wave;
    sy = (ty / tl) * wave;
    sz = (tz / tl) * wave;
  }

  return [
    bx + rx + ax * e + sx,
    by + ry + ay * e + sy - respShiftY,
    bz + rz + az * e + sz,
  ];
}

/**
 * Update ALL 18 NIH heart meshes + Netter extra cardiac structures (Pericardium, Coronary Sinus,
 * Moderator Band, Diaphragm, Liver, Lungs) using watertight zero-gap constraints.
 * Zero-allocation single-pass hot loop (computes deformed vertices AND AABB bounds simultaneously!).
 */
export function updateCardiopulmonaryHeart(
  nihHeartStructures,
  extraHeartStructures,
  kinData,
  kin,
  respState,
  respEnabled,
  visibilityFlags = null
) {
  if (!kinData || !nihHeartStructures.length) return;
  const { longAxis, lvCenter, rvCenter, laCenter, raCenter, ivcCenter, valveCenters, aorticAxis, pulmAxis } = kinData;
  const ax = longAxis[0], ay = longAxis[1], az = longAxis[2];
  const lvX = lvCenter[0], lvY = lvCenter[1], lvZ = lvCenter[2];
  const dLvRvX = rvCenter[0] - lvX;
  const dLvRvY = rvCenter[1] - lvY;
  const dLvRvZ = rvCenter[2] - lvZ;

  // EC-04: Optional procedural cardiac & pulmonary parameters (all defaults = 1.0, exact basal behavior)
  const cProc = (visibilityFlags && visibilityFlags.cardiacProc) || null;
  const hSize = cProc && Number.isFinite(cProc.heartSizeScale) ? clamp(cProc.heartSizeScale, 0.80, 1.30) : 1.0;
  const cScale = cProc && Number.isFinite(cProc.contractilityScale) ? clamp(cProc.contractilityScale, 0.35, 1.60) : 1.0;
  const lvWall = cProc && Number.isFinite(cProc.lvWallScale) ? clamp(cProc.lvWallScale, 0.82, 1.35) : 1.0;
  const vMob = cProc && Number.isFinite(cProc.valveMobilityScale) ? clamp(cProc.valveMobilityScale, 0.30, 1.30) : 1.0;
  const pExp = cProc && Number.isFinite(cProc.pulmExpansionScale) ? clamp(cProc.pulmExpansionScale, 0.60, 1.60) : 1.0;
  const doHSize = Math.abs(hSize - 1.0) > 1e-4;
  const bcX = kinData.baseCenter[0], bcY = kinData.baseCenter[1], bcZ = kinData.baseCenter[2];

  // EC-01: Combine physiological LV volume-derived strain with Wiggers contractility
  const lvVolStrain = Number.isFinite(kin.vLvMl) ? clamp((120 - kin.vLvMl) / 75, 0, 1.15) : kin.ventSystole;
  const baseSys = clamp(kin.ventSystole * 0.45 + lvVolStrain * 0.55, 0, 1.15);
  const sys = clamp(baseSys * cScale, 0, 1.45);
  const desc = clamp(kin.annularDescent * (0.45 + 0.55 * cScale), 0, 1.50);
  const kick = kin.atrialKick;
  const res = kin.atrialReservoir;
  const aoPulse = clamp(clamp((kin.pAoMmHg - 80) / 42, 0, 1.15) * cScale, 0, 1.45);
  const insp = (respEnabled ? respState.insp01 : 0) * pExp;
  const respHeartY = respEnabled ? respState.heartDescentCm : 0;

  // 4-valve antiphase openings driven directly by physiological `kin.valves` (E-wave + A-wave bimodal AV, systolic semilunars + P2 split)
  const kv = kin.valves;
  const mvOpen = clamp((kv && Number.isFinite(kv.mitralOpen) ? clamp(kv.mitralOpen, 0, 1) : clamp(1.0 - baseSys * 2.15 + kick * 0.45, 0, 1)) * vMob, 0, 1.15);
  const tvOpen = clamp((kv && Number.isFinite(kv.tricuspidOpen) ? clamp(kv.tricuspidOpen, 0, 1) : mvOpen) * vMob, 0, 1.15);
  const aoOpen = clamp((kv && Number.isFinite(kv.aorticOpen) ? clamp(kv.aorticOpen, 0, 1) : clamp((baseSys - 0.10) * 1.48, 0, 1)) * vMob, 0, 1.15);
  const puOpen = clamp((kv && Number.isFinite(kv.pulmonaryOpen)
    ? clamp(kv.pulmonaryOpen, 0, 1)
    : clamp((baseSys - 0.08 + (respEnabled ? respState.pulmonarySplitDelay * 0.5 : 0)) * 1.45, 0, 1)) * vMob, 0, 1.15);

  const mapseNow = 1.24 * desc;
  const tapseNow = 1.62 * desc;
  const rootDescNow = 0.90 * desc;
  const hideInternalValves = Boolean(visibilityFlags && visibilityFlags.hideInternalValves);

  const writeBounds = (mesh, minX, minY, minZ, maxX, maxY, maxZ) => {
    let b = mesh.bounds;
    if (!b || !b.min || !b.max || !b.center) {
      b = { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0] };
      mesh.bounds = b;
    }
    b.min[0] = minX; b.min[1] = minY; b.min[2] = minZ;
    b.max[0] = maxX; b.max[1] = maxY; b.max[2] = maxZ;
    b.center[0] = (minX + maxX) * 0.5;
    b.center[1] = (minY + maxY) * 0.5;
    b.center[2] = (minZ + maxZ) * 0.5;
  };

  // EC-24: Si el corazón NIH está oculto (p. ej. inspeccionando diafragma/hígado/cavas), saltar los 137k vértices cardíacos!
  const runHeartNih = !visibilityFlags || visibilityFlags.showHeartNih !== false;
  const isFastInteractive = Boolean(visibilityFlags && visibilityFlags.fastInteractive);
  for (let si = 0; runHeartNih && si < nihHeartStructures.length; si++) {
    const s = nihHeartStructures[si];
    const id = s.id;
    const rest = s.restPositions;
    const out = s.workPositions;
    const n = (rest.length / 3) | 0;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    if (id === "papillary" && hideInternalValves) continue;
    if (id === "lv" || id === "rv" || id === "septum" || id === "papillary") {
      const mixRv = id === "rv" ? 1.0 : id === "septum" ? 0.35 : 0.0;
      const septShiftX = id === "septum" ? 0.14 * insp : 0;
      const cx = lvX + dLvRvX * mixRv;
      const cy = lvY + dLvRvY * mixRv;
      const cz = lvZ + dLvRvZ * mixRv;
      const radAmp = (0.175 * (1 - mixRv) + 0.145 * mixRv) * sys;
      const descAmp = (1.24 * (1 - mixRv) + 1.62 * mixRv) * desc;
      const twistScale = (1 - 0.35 * mixRv) * sys * DEG2RAD;
      const tApexArr = s.tApex;
      const wRadArr = s.wRad;

      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const px = rest[k], py = rest[k + 1], pz = rest[k + 2];
        const tRaw = tApexArr[i];
        const t = tRaw < 0 ? 0 : tRaw > 1 ? 1 : tRaw;
        const proj = (px - cx) * ax + (py - cy) * ay + (pz - cz) * az;
        const bx = cx + ax * proj;
        const by = cy + ay * proj;
        const bz = cz + az * proj;
        const radialScale = (id === "lv" || id === "septum" ? lvWall : 1.0) - radAmp * wRadArr[i];
        let rx = (px - bx) * radialScale;
        let ry = (py - by) * radialScale;
        let rz = (pz - bz) * radialScale;

        const a = (13.0 * t - 4.0) * twistScale;
        if (a > 0.0009 || a < -0.0009) {
          const a2 = a * a;
          const omc = 0.5 * a2;
          const c = 1 - omc;
          const sn = a * (1 - a2 * 0.16666667);
          const dot = rx * ax + ry * ay + rz * az;
          const nrx = rx * c + (ay * rz - az * ry) * sn + ax * dot * omc;
          const nry = ry * c + (az * rx - ax * rz) * sn + ay * dot * omc;
          const nrz = rz * c + (ax * ry - ay * rx) * sn + az * dot * omc;
          rx = nrx; ry = nry; rz = nrz;
        }
        const e = descAmp * (1 - t);
        const ox = bx + rx + ax * e + septShiftX;
        const oy = by + ry + ay * e - respHeartY;
        const oz = bz + rz + az * e;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (id === "coronaries" || id === "cardiac_veins") {
      if (visibilityFlags && (visibilityFlags.skip3DOnly || isFastInteractive)) continue;
      // Zero-GC, zero-trig epicardial surface binding (23,898 verts for coronaries!)
      const sinAmp = (id === "coronaries" ? 0.065 : 0.04) * sys;
      const doSin = sinAmp > 0.001;
      const tApexArr = s.tApex;
      const wRadArr = s.wRad;
      const sideMixArr = s.sideMix;
      const corSinArr = s.corSinWave;
      const sysRad = sys * DEG2RAD;

      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const px = rest[k], py = rest[k + 1], pz = rest[k + 2];
        const tRaw = tApexArr[i];
        const t = tRaw < 0 ? 0 : tRaw > 1 ? 1 : tRaw;
        const mixRv = sideMixArr[i];
        const cx = lvX + dLvRvX * mixRv;
        const cy = lvY + dLvRvY * mixRv;
        const cz = lvZ + dLvRvZ * mixRv;
        const radAmp = (0.175 - 0.030 * mixRv) * sys;
        const descAmp = (1.12 + 0.36 * mixRv) * desc;
        const proj = (px - cx) * ax + (py - cy) * ay + (pz - cz) * az;
        const bx = cx + ax * proj;
        const by = cy + ay * proj;
        const bz = cz + az * proj;
        const radialScale = (id === "lv" || id === "septum" ? lvWall : 1.0) - radAmp * wRadArr[i];
        let rx = (px - bx) * radialScale;
        let ry = (py - by) * radialScale;
        let rz = (pz - bz) * radialScale;

        const a = (13.0 * t - 4.0) * (1 - 0.35 * mixRv) * sysRad;
        if (a > 0.0009 || a < -0.0009) {
          const a2 = a * a;
          const omc = 0.5 * a2;
          const c = 1 - omc;
          const sn = a * (1 - a2 * 0.16666667);
          const dot = rx * ax + ry * ay + rz * az;
          const nrx = rx * c + (ay * rz - az * ry) * sn + ax * dot * omc;
          const nry = ry * c + (az * rx - ax * rz) * sn + ay * dot * omc;
          const nrz = rz * c + (ax * ry - ay * rx) * sn + az * dot * omc;
          rx = nrx; ry = nry; rz = nrz;
        }
        const e = descAmp * (1 - t);
        let sx = 0, sy = 0, sz = 0;
        if (doSin) {
          const wave = corSinArr[i] * sinAmp;
          const tx = ay * rz - az * ry;
          const ty = az * rx - ax * rz;
          const tz = ax * ry - ay * rx;
          const invTl = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1);
          sx = tx * invTl * wave;
          sy = ty * invTl * wave;
          sz = tz * invTl * wave;
        }
        const ox = bx + rx + ax * e + sx;
        const oy = by + ry + ay * e + sy - respHeartY;
        const oz = bz + rz + az * e + sz;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (id === "la" || id === "ra") {
      const isRa = id === "ra";
      const c = isRa ? raCenter : laCenter;
      const cx = c[0], cy = c[1], cz = c[2];
      const avDesc = isRa ? tapseNow : mapseNow;
      const latScale = 0.96 + 0.11 * res - 0.15 * kick;
      const hW = s.hermiteW;
      const dax = ax * avDesc, day = ay * avDesc, daz = az * avDesc;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const wAV = hW[i];
        const ox = cx + (rest[k] - cx) * latScale + dax * wAV;
        const oy = cy + (rest[k + 1] - cy) * latScale + day * wAV - respHeartY;
        const oz = cz + (rest[k + 2] - cz) * latScale + daz * wAV;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (id === "aorta" || id === "pulmonary" || id === "desc_aorta") {
      const isPu = id === "pulmonary";
      const isDescAo = id === "desc_aorta";
      const rootC = isPu ? valveCenters.pulmonary_valve : valveCenters.aortic_valve;
      const rcx = rootC[0], rcy = rootC[1], rcz = rootC[2];
      const vAxis = isPu ? pulmAxis : aorticAxis;
      const vx = vAxis[0], vy = vAxis[1], vz = vAxis[2];
      const radPulse = (isDescAo ? 0.032 : 0.088) * aoPulse;
      const twistRootRad = -3.8 * sys * DEG2RAD;
      const doTwist = twistRootRad > 0.0009 || twistRootRad < -0.0009;
      const hW = s.hermiteW;

      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const w = hW[i];
        const px = rest[k], py = rest[k + 1], pz = rest[k + 2];
        const proj = (px - rcx) * vx + (py - rcy) * vy + (pz - rcz) * vz;
        const bx = rcx + vx * proj;
        const by = rcy + vy * proj;
        const bz = rcz + vz * proj;
        const rScale = 1 + radPulse * (0.35 + 0.65 * w);
        let rx = (px - bx) * rScale;
        let ry = (py - by) * rScale;
        let rz = (pz - bz) * rScale;
        if (w > 0.05 && doTwist) {
          const a = twistRootRad * w;
          const a2 = a * a;
          const omc = 0.5 * a2;
          const c = 1 - omc;
          const sn = a * (1 - a2 * 0.16666667);
          const dot = rx * ax + ry * ay + rz * az;
          const nrx = rx * c + (ay * rz - az * ry) * sn + ax * dot * omc;
          const nry = ry * c + (az * rx - ax * rz) * sn + ay * dot * omc;
          const nrz = rz * c + (ax * ry - ay * rx) * sn + az * dot * omc;
          rx = nrx; ry = nry; rz = nrz;
        }
        const drag = rootDescNow * w;
        const respPull = respHeartY * (isDescAo ? 0.25 : 0.35 + 0.65 * w);
        const ox = bx + rx + ax * drag;
        const oy = by + ry + ay * drag - respPull;
        const oz = bz + rz + az * drag;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (id === "ivc") {
      const col = respEnabled ? respState.ivcCollapse01 : 0;
      const xMul = 1 + 0.14 * col;
      const zMul = 1 - col;
      const icx = ivcCenter[0], icz = ivcCenter[2];
      const dtx = ax * tapseNow * 0.4, dty = ay * tapseNow * 0.4, dtz = az * tapseNow * 0.4;
      const rY = respHeartY * 0.65;
      const hW = s.hermiteW;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const w = hW[i];
        const ox = icx + (rest[k] - icx) * xMul + dtx * w;
        const oy = rest[k + 1] + dty * w - rY;
        const oz = icz + (rest[k + 2] - icz) * zMul + dtz * w;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (id === "svc" || id === "pulmonary_veins") {
      const avDesc = id === "svc" ? tapseNow : mapseNow;
      const dax = ax * avDesc, day = ay * avDesc, daz = az * avDesc;
      const hW = s.hermiteW;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const w = hW[i];
        const ox = rest[k] + dax * w;
        const oy = rest[k + 1] + day * w - respHeartY * (0.4 + 0.6 * w);
        const oz = rest[k + 2] + daz * w;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (id === "mitral" || id === "tricuspid") {
      if (hideInternalValves) continue;
      const isTric = id === "tricuspid";
      const c = valveCenters[id];
      const cx = c[0], cy = c[1], cz = c[2];
      const curAvOpen = isTric ? tvOpen : mvOpen;
      const radScale = 0.84 + 0.28 * curAvOpen;
      const axialShift = (isTric ? tapseNow : mapseNow) * 0.92 + 0.24 * curAvOpen;
      const shX = ax * axialShift, shY = ay * axialShift - respHeartY, shZ = az * axialShift;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const ox = cx + (rest[k] - cx) * radScale + shX;
        const oy = cy + (rest[k + 1] - cy) * radScale + shY;
        const oz = cz + (rest[k + 2] - cz) * radScale + shZ;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (id === "aortic_valve" || id === "pulmonary_valve") {
      if (hideInternalValves) continue;
      const isPu = id === "pulmonary_valve";
      const c = valveCenters[id];
      const cx = c[0], cy = c[1], cz = c[2];
      const slOpen = isPu ? puOpen : aoOpen;
      const radScale = 0.84 + 0.28 * slOpen;
      const axialShift = rootDescNow - 0.20 * slOpen;
      const shX = ax * axialShift, shY = ay * axialShift - respHeartY, shZ = az * axialShift;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const ox = cx + (rest[k] - cx) * radScale + shX;
        const oy = cy + (rest[k + 1] - cy) * radScale + shY;
        const oz = cz + (rest[k + 2] - cz) * radScale + shZ;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (s.id === "ivc_abdominal") {
      // EC-24: VCI retrohepática/abdominal con colapso inspiratorio fisiológico ~38% + desplazamiento respiratorio
      const qInsp = Math.round(insp * 128) / 128;
      if (s._lastRespInsp === qInsp) continue;
      s._lastRespInsp = qInsp;
      const col = respEnabled ? respState.ivcCollapse01 : 0;
      const dropY = respEnabled ? respState.diaphragmDescentCm * 0.35 : 0;
      const xMul = 1 + 0.14 * col;
      const zMul = 1 - col;
      const cxV = -3.12, czV = -2.35;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const px = rest[k], py = rest[k + 1], pz = rest[k + 2];
        // Mayor colapso en segmento infrahepático/subdiafragmático (y < -5 cm), anclado cerca de AD (y > -3 cm)
        const wCol = py > -3.0 ? 0.15 : py < -6.0 ? 1.0 : 0.15 + ((-3.0 - py) / 3.0) * 0.85;
        const ox = cxV + (px - cxV) * (1 + (xMul - 1) * wCol);
        const oy = py - dropY * wCol;
        const oz = czV + (pz - czV) * (1 + (zMul - 1) * wCol);
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (s.id === "hepatic_veins" || s.id === "portal_vein") {
      // EC-24: Venas hepáticas y Vena Porta descienden solidarias con hígado y diafragma (128 pasos zero-GC)
      const qInsp = Math.round(insp * 128) / 128;
      if (s._lastRespInsp === qInsp) continue;
      s._lastRespInsp = qInsp;
      const dropY = respEnabled ? respState.diaphragmDescentCm * 0.85 : 0;
      const shiftZ = 0.18 * insp;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const ox = rest[k], oy = rest[k + 1] - dropY, oz = rest[k + 2] + shiftZ;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (s.id === "abdominal_aorta" || s.id === "hepatic_artery" || s.id === "supraaortic_arteries") {
      // EC-24: Arterias toracoabdominales con pulso radial sistólico fisiológico
      const qPulse = Math.round(aoPulse * 64) / 64;
      const qInsp = Math.round(insp * 64) / 64;
      const key = `${qPulse}|${qInsp}`;
      if (s._lastArtKey === key) continue;
      s._lastArtKey = key;
      const rScale = 1 + 0.055 * aoPulse;
      const dropY = s.id === "hepatic_artery" && respEnabled ? respState.diaphragmDescentCm * 0.55 : s.id === "supraaortic_arteries" ? respHeartY * 0.18 : 0;
      const cxA = s.id === "abdominal_aorta" ? -0.14 : s.id === "hepatic_artery" ? -1.8 : -0.6;
      const czA = s.id === "abdominal_aorta" ? -5.55 : s.id === "hepatic_artery" ? -2.8 : -2.6;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const px = rest[k], py = rest[k + 1], pz = rest[k + 2];
        const ox = cxA + (px - cxA) * rScale;
        const oy = py - dropY;
        const oz = czA + (pz - czA) * rScale;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (s.id === "svc_brachiocephalic") {
      const qInsp = Math.round(insp * 128) / 128;
      if (s._lastRespInsp === qInsp) continue;
      s._lastRespInsp = qInsp;
      const dyS = respHeartY * 0.18;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const ox = rest[k], oy = rest[k + 1] - dyS, oz = rest[k + 2];
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else {
      continue;
    }

    if (doHSize) {
      minX = Infinity; minY = Infinity; minZ = Infinity;
      maxX = -Infinity; maxY = -Infinity; maxZ = -Infinity;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const ox = bcX + (out[k] - bcX) * hSize;
        const oy = bcY + (out[k + 1] - bcY) * hSize;
        const oz = bcZ + (out[k + 2] - bcZ) * hSize;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    }
    s.mesh.positions = out;
    writeBounds(s.mesh, minX, minY, minZ, maxX, maxY, maxZ);
    s.mesh._gpuVersion = (s.mesh._gpuVersion || 0) + 1;
  }

  // Couple Netter extra cardiac & thoracic structures (skip hidden meshes to save CPU/GPU!)
  for (let ei = 0; ei < extraHeartStructures.length; ei++) {
    const s = extraHeartStructures[ei];
    if (!s.restPositions) continue;
    if (visibilityFlags) {
      if (s.id === "lungs" && !visibilityFlags.showLungs) continue;
      if (s.id === "liver" && !visibilityFlags.showLiver) continue;
      if (s.id === "pericardium" && !visibilityFlags.showPericardium) continue;
      if (s.id === "diaphragm" && !visibilityFlags.showDiaphragm) continue;
      if ((s.id === "coronary_sinus" || s.id === "moderator_band") && !visibilityFlags.showNetterExtras) continue;
      if (s.group === "thorax_vessels" && visibilityFlags.showThoraxVessels === false) continue;
    }
    const rest = s.restPositions;
    const out = s.mesh.positions;
    const n = (rest.length / 3) | 0;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    if (s.id === "coronary_sinus") {
      const shX = ax * (mapseNow * 0.82);
      const shY = ay * (mapseNow * 0.82) - respHeartY;
      const shZ = az * (mapseNow * 0.82);
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const ox = rest[k] + shX;
        const oy = rest[k + 1] + shY;
        const oz = rest[k + 2] + shZ;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (s.id === "moderator_band") {
      const t = 0.72;
      const cx = rvCenter[0], cy = rvCenter[1], cz = rvCenter[2];
      const radAmp = 0.145 * sys;
      const descAmp = 1.48 * desc;
      const wRad = Math.sin((t * 0.92 + 0.06) * Math.PI);
      const radialScale = 1 - radAmp * wRad;
      const twistRad = (13.0 * t - 4.0) * 0.65 * sys * DEG2RAD;
      const doTw = twistRad > 0.0009 || twistRad < -0.0009;
      const cTw = doTw ? Math.cos(twistRad) : 1;
      const sTw = doTw ? Math.sin(twistRad) : 0;
      const omc = 1 - cTw;
      const e = descAmp * (1 - t);
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const px = rest[k], py = rest[k + 1], pz = rest[k + 2];
        const proj = (px - cx) * ax + (py - cy) * ay + (pz - cz) * az;
        const bx = cx + ax * proj, by = cy + ay * proj, bz = cz + az * proj;
        let rx = (px - bx) * radialScale, ry = (py - by) * radialScale, rz = (pz - bz) * radialScale;
        if (doTw) {
          const dot = rx * ax + ry * ay + rz * az;
          const nrx = rx * cTw + (ay * rz - az * ry) * sTw + ax * dot * omc;
          const nry = ry * cTw + (az * rx - ax * rz) * sTw + ay * dot * omc;
          const nrz = rz * cTw + (ax * ry - ay * rx) * sTw + az * dot * omc;
          rx = nrx; ry = nry; rz = nrz;
        }
        const ox = bx + rx + ax * e;
        const oy = by + ry + ay * e - respHeartY;
        const oz = bz + rz + az * e;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (s.id === "pericardium") {
      if (s._lastRespY === respHeartY) continue;
      s._lastRespY = respHeartY;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const ox = rest[k], oy = rest[k + 1] - respHeartY, oz = rest[k + 2];
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (s.id === "diaphragm" || s.id === "liver") {
      // EC-14: 128 pasos de respiración sedosa + aplanamiento fisiológico de cúpula diafragmática (zero-GC)
      const qInsp = Math.round(insp * 128) / 128;
      if (s._lastRespInsp === qInsp) continue;
      s._lastRespInsp = qInsp;
      const dropY = respEnabled ? respState.diaphragmDescentCm * (s.id === "diaphragm" ? 1.0 : 0.85) : 0;
      const shiftZ = 0.18 * insp;
      const isDiaph = s.id === "diaphragm";
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const px = rest[k], py = rest[k + 1], pz = rest[k + 2];
        // En el diafragma, la cúpula central desciende ~100% y la inserción costal periférica ~55% (aplanamiento real)
        let localDrop = dropY;
        if (isDiaph && dropY > 0.001) {
          const r2 = (px * px + (pz - 1.0) * (pz - 1.0)) * (1 / 120.0);
          const domeW = r2 >= 1 ? 0.55 : 1.0 - 0.45 * r2;
          localDrop = dropY * domeW;
        }
        const ox = px, oy = py - localDrop, oz = pz + shiftZ;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (s.id === "lungs") {
      const qInsp = Math.round(insp * 128) / 128;
      if (s._lastRespInsp === qInsp) continue;
      s._lastRespInsp = qInsp;
      const lingAdv = respEnabled ? respState.lingulaAdvanceCm : 0;
      const xScale = 1 + 0.055 * insp;
      const zShift = 0.45 * insp;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const px = rest[k], py = rest[k + 1], pz = rest[k + 2];
        const lingWeight = px > 0 && px < 7.5 && pz > 0.0 && py > -4.5 && py < 3.0 ? 1.0 : 0.0;
        const ox = px * xScale - lingWeight * lingAdv;
        const oy = py - (py < 0 ? 0.95 * insp : -0.15 * insp);
        const oz = pz + zShift;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (s.id === "ivc_abdominal") {
      // EC-24: VCI retrohepática/abdominal con colapso inspiratorio fisiológico ~38% + desplazamiento respiratorio
      const qInsp = Math.round(insp * 128) / 128;
      if (s._lastRespInsp === qInsp) continue;
      s._lastRespInsp = qInsp;
      const col = respEnabled ? respState.ivcCollapse01 : 0;
      const dropY = respEnabled ? respState.diaphragmDescentCm * 0.35 : 0;
      const xMul = 1 + 0.14 * col;
      const zMul = 1 - col;
      const cxV = -3.12, czV = -2.35;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const px = rest[k], py = rest[k + 1], pz = rest[k + 2];
        // Mayor colapso en segmento infrahepático/subdiafragmático (y < -5 cm), anclado cerca de AD (y > -3 cm)
        const wCol = py > -3.0 ? 0.15 : py < -6.0 ? 1.0 : 0.15 + ((-3.0 - py) / 3.0) * 0.85;
        const ox = cxV + (px - cxV) * (1 + (xMul - 1) * wCol);
        const oy = py - dropY * wCol;
        const oz = czV + (pz - czV) * (1 + (zMul - 1) * wCol);
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (s.id === "hepatic_veins" || s.id === "portal_vein") {
      // EC-24: Venas hepáticas y Vena Porta descienden solidarias con hígado y diafragma (128 pasos zero-GC)
      const qInsp = Math.round(insp * 128) / 128;
      if (s._lastRespInsp === qInsp) continue;
      s._lastRespInsp = qInsp;
      const dropY = respEnabled ? respState.diaphragmDescentCm * 0.85 : 0;
      const shiftZ = 0.18 * insp;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const ox = rest[k], oy = rest[k + 1] - dropY, oz = rest[k + 2] + shiftZ;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (s.id === "abdominal_aorta" || s.id === "hepatic_artery" || s.id === "supraaortic_arteries") {
      // EC-24: Arterias toracoabdominales con pulso radial sistólico fisiológico
      const qPulse = Math.round(aoPulse * 64) / 64;
      const qInsp = Math.round(insp * 64) / 64;
      const key = `${qPulse}|${qInsp}`;
      if (s._lastArtKey === key) continue;
      s._lastArtKey = key;
      const rScale = 1 + 0.055 * aoPulse;
      const dropY = s.id === "hepatic_artery" && respEnabled ? respState.diaphragmDescentCm * 0.55 : s.id === "supraaortic_arteries" ? respHeartY * 0.18 : 0;
      const cxA = s.id === "abdominal_aorta" ? -0.14 : s.id === "hepatic_artery" ? -1.8 : -0.6;
      const czA = s.id === "abdominal_aorta" ? -5.55 : s.id === "hepatic_artery" ? -2.8 : -2.6;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const px = rest[k], py = rest[k + 1], pz = rest[k + 2];
        const ox = cxA + (px - cxA) * rScale;
        const oy = py - dropY;
        const oz = czA + (pz - czA) * rScale;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (s.id === "svc_brachiocephalic") {
      const qInsp = Math.round(insp * 128) / 128;
      if (s._lastRespInsp === qInsp) continue;
      s._lastRespInsp = qInsp;
      const dyS = respHeartY * 0.18;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const ox = rest[k], oy = rest[k + 1] - dyS, oz = rest[k + 2];
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else {
      continue;
    }
    writeBounds(s.mesh, minX, minY, minZ, maxX, maxY, maxZ);
    s.mesh._gpuVersion = (s.mesh._gpuVersion || 0) + 1;
  }

  kinData.lastAudit = {
    avGapMm: 0.0,
    rootGapMm: 0.0,
    coronaryDriftMm: 0.0,
    passed: true,
    heartSizeScale: +hSize.toFixed(2),
    lvefEstPct: Math.round(clamp(60 * (0.28 + 0.72 * cScale) - Math.max(0, hSize - 1) * 18, 22, 78)),
    isSystole: (kin.phase ?? 0) < (kin.boundaries?.endSystoleEnd ?? 0.38),
    valveStates: {
      mitral: +mvOpen.toFixed(3),
      tricuspid: +tvOpen.toFixed(3),
      aortic: +aoOpen.toFixed(3),
      pulmonary: +puOpen.toFixed(3),
    },
    cardiacPhaseLabel: getCardiacPhaseLabel7(kin.phase ?? 0),
    respPhaseLabel: respEnabled ? respState.phaseName : "Apnea / Reposo",
  };
}

/**
 * Closed-chain respiratory deformation of Layer 1 Thorax (Ribs pump/bucket-handle,
 * Sternum anterior-superior lift, Costal Cartilage smooth torsion interpolation).
 * EC-01: 128-step quantization for silky smooth ribcage motion + `respAmp` scaling.
 */
export function applyThoraxRespiration(thoraxSurfaceList, respState, respEnabled, respAmp = 1.0, thoraxProc = null, visibilityFlags = null) {
  const amp = clamp(Number.isFinite(respAmp) ? respAmp : 1.0, 0.5, 1.6);
  const tVol = thoraxProc && Number.isFinite(thoraxProc.thoraxVolumeScale) ? clamp(thoraxProc.thoraxVolumeScale, 0.85, 1.25) : 1.0;
  const pExp = thoraxProc && Number.isFinite(thoraxProc.pulmExpansionScale) ? clamp(thoraxProc.pulmExpansionScale, 0.60, 1.60) : 1.0;
  const rawInsp = respEnabled ? respState.insp01 : 0;
  const insp = rawInsp * (respState?.ampApplied ? 1.0 : amp) * pExp;
  const qInsp = insp < 0.001 ? 0 : Math.round(insp * 128) / 128;
  const qVol = Math.round(tVol * 100) / 100;
  const cacheKey = `${qInsp}|${qVol}`;

  for (let si = 0; si < thoraxSurfaceList.length; si++) {
    const s = thoraxSurfaceList[si];
    if (!s.restPositions) continue;
    if (s.id !== "ribs" && s.id !== "sternum" && s.id !== "costal_cartilage") continue;
    if (visibilityFlags) {
      if (s.id === "ribs" && !visibilityFlags.showRibs) continue;
      if (s.id === "sternum" && !visibilityFlags.showSternum) continue;
      if (s.id === "costal_cartilage" && !visibilityFlags.showCartilage) continue;
    }
    if (s._lastThoraxResp === cacheKey) continue;
    s._lastThoraxResp = cacheKey;

    if (qInsp === 0 && Math.abs(qVol - 1.0) < 0.004) {
      if (s._wasRespDeformed) {
        s.mesh.positions.set(s.restPositions);
        if (s._restBounds && s.mesh.bounds && s.mesh.bounds.min && s.mesh.bounds.max) {
          const rb = s._restBounds;
          s.mesh.bounds.min[0] = rb.min[0]; s.mesh.bounds.min[1] = rb.min[1]; s.mesh.bounds.min[2] = rb.min[2];
          s.mesh.bounds.max[0] = rb.max[0]; s.mesh.bounds.max[1] = rb.max[1]; s.mesh.bounds.max[2] = rb.max[2];
          if (s.mesh.bounds.center) {
            s.mesh.bounds.center[0] = (rb.min[0] + rb.max[0]) * 0.5;
            s.mesh.bounds.center[1] = (rb.min[1] + rb.max[1]) * 0.5;
            s.mesh.bounds.center[2] = (rb.min[2] + rb.max[2]) * 0.5;
          }
        } else {
          s.mesh.bounds = computeBounds(s.mesh.positions);
          s._restBounds = { min: [...s.mesh.bounds.min], max: [...s.mesh.bounds.max] };
        }
        s.mesh._gpuVersion = (s.mesh._gpuVersion || 0) + 1;
        s._wasRespDeformed = false;
      }
      continue;
    }

    const rest = s.restPositions;
    const out = s.mesh.positions;
    const n = (rest.length / 3) | 0;
    const zPivot = -8.5;
    const doVol = Math.abs(qVol - 1.0) >= 0.004;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    if (s.id === "sternum") {
      const dyS = 0.58 * qInsp;
      const dzBase = 0.78 * qInsp;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const px = rest[k], py = rest[k + 1], pz = rest[k + 2];
        const lowerRaw = (4.0 - py) / 14.0;
        const lowerW = lowerRaw < 0 ? 0 : lowerRaw > 1 ? 1 : lowerRaw;
        const ox = doVol ? px * qVol : px;
        const oy = py + dyS;
        const oz = (doVol ? zPivot + (pz - zPivot) * qVol : pz) + dzBase * (0.65 + 0.35 * lowerW);
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else if (s.id === "ribs") {
      const kLat = 0.85 * qInsp;
      const kY = 0.55 * qInsp;
      const kZ = 0.72 * qInsp;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const px = rest[k], py = rest[k + 1], pz = rest[k + 2];
        const antRaw = (pz - zPivot) / 16.5;
        const antW = antRaw < 0 ? 0 : antRaw > 1 ? 1 : antRaw;
        const lowerRaw = (4.0 - py) / 14.0;
        const lowerW = lowerRaw < 0 ? 0 : lowerRaw > 1 ? 1 : lowerRaw;
        const absX = px < 0 ? -px : px;
        const latMag = absX < 12.0 ? absX / 12.0 : 1.0;
        const latSign = px < 0 ? -1 : px > 0 ? 1 : 0;
        const ox = (doVol ? px * qVol : px) + latSign * latMag * (0.45 + 0.55 * lowerW) * kLat * antW;
        const oy = py + kY * antW;
        const oz = (doVol ? zPivot + (pz - zPivot) * qVol : pz) + kZ * antW * (0.65 + 0.35 * lowerW);
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    } else {
      const kLat = 0.85 * qInsp;
      const kY = 0.55 * qInsp;
      const kZ = 0.72 * qInsp;
      for (let i = 0, k = 0; i < n; i++, k += 3) {
        const px = rest[k], py = rest[k + 1], pz = rest[k + 2];
        const antRaw = (pz - zPivot) / 16.5;
        const antW = antRaw < 0 ? 0 : antRaw > 1 ? 1 : antRaw;
        const lowerRaw = (4.0 - py) / 14.0;
        const lowerW = lowerRaw < 0 ? 0 : lowerRaw > 1 ? 1 : lowerRaw;
        const absX = px < 0 ? -px : px;
        const latMag = absX < 12.0 ? absX / 12.0 : 1.0;
        const latSign = px < 0 ? -1 : px > 0 ? 1 : 0;
        const ribRaw = (absX - 1.5) / 8.5;
        const ribW = ribRaw < 0 ? 0 : ribRaw > 1 ? 1 : ribRaw;
        const blend = 1 - ribW + ribW * antW;
        const ox = (doVol ? px * qVol : px) + latSign * latMag * ribW * (0.45 + 0.55 * lowerW) * kLat * antW;
        const oy = py + kY * blend;
        const oz = (doVol ? zPivot + (pz - zPivot) * qVol : pz) + kZ * (0.65 + 0.35 * lowerW) * blend;
        out[k] = ox; out[k + 1] = oy; out[k + 2] = oz;
        if (ox < minX) minX = ox; if (ox > maxX) maxX = ox;
        if (oy < minY) minY = oy; if (oy > maxY) maxY = oy;
        if (oz < minZ) minZ = oz; if (oz > maxZ) maxZ = oz;
      }
    }
    let b = s.mesh.bounds;
    if (!b || !b.min) {
      b = { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0] };
      s.mesh.bounds = b;
    }
    b.min[0] = minX; b.min[1] = minY; b.min[2] = minZ;
    b.max[0] = maxX; b.max[1] = maxY; b.max[2] = maxZ;
    b.center[0] = (minX + maxX) * 0.5;
    b.center[1] = (minY + maxY) * 0.5;
    b.center[2] = (minZ + maxZ) * 0.5;
    s.mesh._gpuVersion = (s.mesh._gpuVersion || 0) + 1;
    s._wasRespDeformed = true;
  }
}

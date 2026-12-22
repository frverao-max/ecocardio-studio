/**
 * Movimientos Globales Biomecánicos de Mano y Dedos (`M-PRO-32`).
 * (`objetos/mano-biomecanica/movimientos-globales-mano.mjs`).
 *
 * Módulo puro: CERO dependencias de DOM o WebGL.
 * Provee 3 controles globales continuos sobre `handJoints`:
 *   1. `applyHandOpenClose(joints, pct)` — Abrir mano (0%) ↔ Cerrar en puño (100%).
 *   2. `applyFingerAbductionAdduction(joints, pct)` — Aducción/juntar (-100%) ↔ Abducción/separar (+100%).
 *   3. `applyAllFingersFlexExt(joints, pct, chain)` — Extensión (-100%) ↔ Flexión (+100%) de los 5 dedos
 *      con selector de cadena: `"all"` (MCP+PIP+DIP), `"mcp"` (solo MCP), `"if"` (solo IF media+distal).
 *
 * Referencias fisiológicas:
 *   - Acople tendinoso IFD = 0.76 · IFP: Hahn et al. 1995 (PMID 8543884).
 *   - Extensión activa MCF hasta -22°: B K MI et al. 2024 (PMID 39345665).
 *   - Abducción CMC pulgar 0–60°: Dinh et al. 2025 (PMID 40807797).
 */

import { DIP_PIP_COUPLING_RATIO, JOINT_ROM_SPECS } from "./anatomia-y-rom.mjs?v=20261221mpro10";

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const round1 = (v) => Math.round(v * 10) / 10;

export const GLOBAL_HAND_MOTIONS_CATALOG = Object.freeze([
  Object.freeze({
    id: "open_close",
    label: "Abrir / Cerrar mano",
    min: 0,
    max: 100,
    defaultValue: 22,
    unit: "%",
    description: "Extensión completa de mano abierta (0%) hasta cierre en puño fisiológico (100%) con cascada palmar y pulgar.",
  }),
  Object.freeze({
    id: "abd_add",
    label: "Abducción / Aducción de dedos",
    min: -100,
    max: 100,
    defaultValue: 0,
    unit: "%",
    description: "Separar los dedos en abanico (+100%, interóseos dorsales) o juntarlos al eje del dedo medio (-100%, interóseos palmares).",
  }),
  Object.freeze({
    id: "all_flex_ext",
    label: "Flexión / Extensión global dedos",
    min: -100,
    max: 100,
    defaultValue: 18,
    unit: "%",
    description: "Extensión (-100%) a flexión (+100%) simultánea de los 5 dedos, seleccionable por cadena (Todos / MCP / IF media+distal).",
  }),
]);

function cloneJoints(joints) {
  return {
    ...joints,
    thumb: { ...(joints.thumb || {}) },
    index: { ...(joints.index || {}) },
    middle: { ...(joints.middle || {}) },
    ring: { ...(joints.ring || {}) },
    pinky: { ...(joints.pinky || {}) },
  };
}

/**
 * 1. Abrir y cerrar la mano (0% = totalmente abierta, 100% = puño cerrado).
 * Preserva prono-supinación, muñeca, lateralidad y flags de acople.
 */
export function applyHandOpenClose(joints, openClosePct) {
  const out = cloneJoints(joints);
  const t = clamp(Number(openClosePct) || 0, 0, 100) / 100;
  const sorl = out.sorlCoupling !== false;

  // Cascada fisiológica: los dedos cubitales cierran ligeramente más en el puño
  const fingerProfiles = {
    index:  { mcp: [-10, 86], pip: [0, 98],  dip: [0, 74], abd: [8, -2] },
    middle: { mcp: [-10, 89], pip: [0, 101], dip: [0, 77], abd: [0, 0] },
    ring:   { mcp: [-9,  91], pip: [0, 103], dip: [0, 78], abd: [-6, 2] },
    pinky:  { mcp: [-8,  93], pip: [0, 104], dip: [0, 79], abd: [-10, 4] },
  };

  for (const fk of ["index", "middle", "ring", "pinky"]) {
    const p = fingerProfiles[fk];
    // Curva suave no lineal: PIP/DIP inician un poco antes que MCP al cerrar (patrón flexor natural)
    const tMcp = Math.pow(t, 1.08);
    const tPip = Math.pow(t, 0.92);
    const mcpFlex = round1(clamp(lerp(p.mcp[0], p.mcp[1], tMcp), JOINT_ROM_SPECS.fingerMcpFlex.min, JOINT_ROM_SPECS.fingerMcpFlex.max));
    const pipFlex = round1(clamp(lerp(p.pip[0], p.pip[1], tPip), JOINT_ROM_SPECS.fingerPipFlex.min, JOINT_ROM_SPECS.fingerPipFlex.max));
    const dipRaw = lerp(p.dip[0], p.dip[1], tPip);
    const dipFlex = sorl
      ? round1(clamp(pipFlex * DIP_PIP_COUPLING_RATIO, 0, JOINT_ROM_SPECS.fingerDipFlex.max))
      : round1(clamp(dipRaw, 0, JOINT_ROM_SPECS.fingerDipFlex.max));
    const mcpAbd = round1(lerp(p.abd[0], p.abd[1], t));
    out[fk] = { ...out[fk], mcpFlex, mcpAbd, pipFlex, dipFlex };
  }

  // Pulgar: abierto radialmente en 0%, envuelve hacia oposición sobre dedos en 100%
  const tThumb = Math.pow(t, 1.15);
  const cmcFlex = round1(lerp(-8, 42, tThumb));
  const cmcAbd = round1(lerp(42, 34, tThumb));
  const cmcPron = out.cmcAutoOpposition !== false
    ? round1(clamp(0.55 * cmcAbd + 0.35 * cmcFlex, 0, 58))
    : round1(lerp(12, 46, tThumb));
  out.thumb = {
    ...out.thumb,
    cmcFlex,
    cmcAbd,
    cmcPron,
    mcpFlex: round1(lerp(-2, 46, tThumb)),
    ipFlex: round1(lerp(-4, 62, tThumb)),
  };

  out.palmarArch = round1(lerp(2, 22, t));
  return out;
}

/**
 * 2. Abducción / Aducción lateral de los dedos (-100% = dedos juntos, +100% = abanico abierto).
 * Eje anatómico de referencia: dedo medio (D3).
 * Signo en cinematica-mano / fco-hand-skin: + = radial (hacia pulgar), - = cubital (hacia meñique).
 */
export function applyFingerAbductionAdduction(joints, abdAddPct) {
  const out = cloneJoints(joints);
  const v = clamp(Number(abdAddPct) || 0, -100, 100) / 100;

  // En abducción (+v), D2 va radial (+), D3 permanece eje (~0), D4/D5 van cubital (-).
  // En aducción (-v), D2 va cubital (-), D4/D5 convergen radial (+) hacia D3.
  const indexAbd  = v >= 0 ? lerp(0, 17, v)   : lerp(0, -6.5, -v);
  const middleAbd = v >= 0 ? lerp(0, 0.5, v)  : 0;
  const ringAbd   = v >= 0 ? lerp(0, -8.5, v) : lerp(0, 4.5, -v);
  const pinkyAbd  = v >= 0 ? lerp(0, -18, v)  : lerp(0, 11.5, -v);

  out.index.mcpAbd  = round1(clamp(indexAbd,  JOINT_ROM_SPECS.fingerMcpAbd.min, JOINT_ROM_SPECS.fingerMcpAbd.max));
  out.middle.mcpAbd = round1(clamp(middleAbd, JOINT_ROM_SPECS.fingerMcpAbd.min, JOINT_ROM_SPECS.fingerMcpAbd.max));
  out.ring.mcpAbd   = round1(clamp(ringAbd,   JOINT_ROM_SPECS.fingerMcpAbd.min, JOINT_ROM_SPECS.fingerMcpAbd.max));
  out.pinky.mcpAbd  = round1(clamp(pinkyAbd,  JOINT_ROM_SPECS.fingerMcpAbd.min, JOINT_ROM_SPECS.fingerMcpAbd.max));

  // El pulgar acompaña suavemente la abducción/aducción global
  out.thumb.cmcAbd = round1(clamp(v >= 0 ? lerp(24, 56, v) : lerp(24, 8, -v), 0, 60));
  if (out.cmcAutoOpposition !== false) {
    out.thumb.cmcPron = round1(clamp(0.55 * out.thumb.cmcAbd + 0.35 * (out.thumb.cmcFlex ?? 12), 0, 58));
  }
  return out;
}

/**
 * 3. Flexión / Extensión global de todos los dedos (-100% = extensión, +100% = flexión).
 * @param {object} joints
 * @param {number} flexExtPct - [-100..100]
 * @param {"all"|"mcp"|"if"} chain - "all" (MCP+PIP+DIP), "mcp" (solo MCP), "if" (solo PIP+DIP e IP pulgar)
 */
export function applyAllFingersFlexExt(joints, flexExtPct, chain = "all") {
  const out = cloneJoints(joints);
  const v = clamp(Number(flexExtPct) || 0, -100, 100) / 100;
  const sorl = out.sorlCoupling !== false;
  const doMcp = chain === "all" || chain === "mcp";
  const doIf  = chain === "all" || chain === "if";

  for (const fk of ["index", "middle", "ring", "pinky"]) {
    if (doMcp) {
      const mcp = v >= 0 ? lerp(0, 92, v) : lerp(0, -22, -v);
      out[fk].mcpFlex = round1(clamp(mcp, JOINT_ROM_SPECS.fingerMcpFlex.min, JOINT_ROM_SPECS.fingerMcpFlex.max));
    }
    if (doIf) {
      const pip = v >= 0 ? lerp(0, 104, v) : 0;
      const dip = sorl
        ? clamp(pip * DIP_PIP_COUPLING_RATIO, 0, JOINT_ROM_SPECS.fingerDipFlex.max)
        : (v >= 0 ? lerp(0, 79, v) : 0);
      out[fk].pipFlex = round1(clamp(pip, JOINT_ROM_SPECS.fingerPipFlex.min, JOINT_ROM_SPECS.fingerPipFlex.max));
      out[fk].dipFlex = round1(clamp(dip, JOINT_ROM_SPECS.fingerDipFlex.min, JOINT_ROM_SPECS.fingerDipFlex.max));
    }
  }

  // Pulgar
  if (doMcp) {
    out.thumb.mcpFlex = round1(clamp(v >= 0 ? lerp(0, 52, v) : lerp(0, -5, -v), -5, 55));
  }
  if (doIf) {
    out.thumb.ipFlex = round1(clamp(v >= 0 ? lerp(0, 78, v) : lerp(0, -10, -v), -10, 80));
  }
  return out;
}

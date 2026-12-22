/**
 * Motor puro de Paletas Editoriales, Personalización por Estructura, Zoom Logarítmico
 * y Atajos de Teclado Lógicos (`laboratorio-basico/paletas-y-atajos.mjs`, M-PRO-10).
 *
 * CERO dependencias de DOM o WebGL. Probado en Node (`tests/m-pro-10-estudio-ui-zoom-paletas.test.mjs`).
 */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Lista de las 14 estructuras personalizables individualmente (Nivel 2). */
export const CUSTOMIZABLE_STRUCTURES = Object.freeze([
  Object.freeze({ id: "canvasBg", label: "Fondo 3D", group: "Escena" }),
  Object.freeze({ id: "surface", label: "Superficie / piel paciente", group: "Escena" }),
  Object.freeze({ id: "probeBody", label: "Carcasa del transductor", group: "Transductor" }),
  Object.freeze({ id: "bone", label: "Huesos (carpo, meta., falanges)", group: "Huesos" }),
  Object.freeze({ id: "radius", label: "Radio", group: "Huesos" }),
  Object.freeze({ id: "ulna", label: "Cúbito", group: "Huesos" }),
  Object.freeze({ id: "landmarkBone", label: "Relieves óseos y sesamoideos", group: "Huesos" }),
  Object.freeze({ id: "fingerJoints", label: "Articulaciones digitales", group: "Articulaciones" }),
  Object.freeze({ id: "ligament", label: "Ligamentos, retináculos y membrana", group: "Ligamentos" }),
  Object.freeze({ id: "tfcc", label: "TFCC (fibrocartílago)", group: "Ligamentos" }),
  Object.freeze({ id: "flexorTendon", label: "Tendones flexores (FDS/FDP/FPL)", group: "Tendones" }),
  Object.freeze({ id: "extensorTendon", label: "Tendones extensores y capuchón", group: "Tendones" }),
  Object.freeze({ id: "pulley", label: "Poleas anulares (A1/A2/A4)", group: "Tendones" }),
  Object.freeze({ id: "skin", label: "Piel 3D (mano y antebrazo)", group: "Piel" }),
]);

/** Paleta por defecto descansada (oscuro editorial Cel-Shading · M-PRO-25). */
export const DEFAULT_PALETTE_ID = "obsidiana_cel";

/** 5 acabados curados de piel no-pálida para mano en Cel-Shading (M-PRO-25). */
export const HAND_SKIN_TONES = Object.freeze([
  Object.freeze({ id: "terracota_cel", label: "Terracota Cel", hex: "#b57f61" }),
  Object.freeze({ id: "calida_natural", label: "Natural Cálida", hex: "#c48e6f" }),
  Object.freeze({ id: "oliva_clinica", label: "Oliva Clínica", hex: "#a88262" }),
  Object.freeze({ id: "bronce_mate", label: "Bronce Mate", hex: "#96664a" }),
  Object.freeze({ id: "ebano_estudio", label: "Oscura Estudio", hex: "#734c38" }),
]);

/** Aplica ganancia de luminancia global a un color RGB [0..1] (para atenuador anti-deslumbramiento). */
export function applyToneGain(rgb, gain = 1.0) {
  if (!Array.isArray(rgb) || rgb.length < 3) return [0.5, 0.5, 0.5];
  const g = Number.isFinite(gain) ? clamp(gain, 0.55, 1.30) : 1.0;
  return [clamp(rgb[0] * g, 0, 1), clamp(rgb[1] * g, 0, 1), clamp(rgb[2] * g, 0, 1)];
}

function mixRgb(a, b, t) {
  const k = clamp(t, 0, 1);
  return [
    clamp(a[0] + (b[0] - a[0]) * k, 0, 1),
    clamp(a[1] + (b[1] - a[1]) * k, 0, 1),
    clamp(a[2] + (b[2] - a[2]) * k, 0, 1),
  ];
}

function shiftWarmth(rgb, warmth = 0) {
  const w = clamp(Number(warmth) || 0, -30, 30) / 30 * 0.085;
  return [
    clamp(rgb[0] + w, 0, 1),
    clamp(rgb[1] + w * 0.25, 0, 1),
    clamp(rgb[2] - w * 0.65, 0, 1),
  ];
}

/**
 * Motor de acoplamiento cromático procedural (M-PRO-28):
 * Propaga los cambios hechos individualmente en `skin`, `bone`, `ligament`, `radius`, `extensorTendon`
 * hacia todas las estructuras asociadas (`forearmSkin`, `dermis`, `hypodermis`, `nail`, `muscle`,
 * `retinaculum`, `aponeurosis`, `membrane`, `cartilage`, y opcionalmente `landmarkBone`).
 */
export function deriveCoupledHandColors(rgbByStructure, opts = {}) {
  const base = rgbByStructure || {};
  const skinWarmth = Number(opts.skinWarmth ?? 0);
  const vasc = clamp(Number(opts.vascularity ?? 0.35), 0, 1);
  const couplingEnabled = opts.couplingEnabled !== false;
  const customKeys = new Set(Array.isArray(opts.customKeys) ? opts.customKeys : []);
  const isLight = Boolean(opts.isLight);

  const skinBase = base.skin || [0.71, 0.50, 0.38];
  const boneBase = base.bone || [0.87, 0.82, 0.74];
  const ligBase = base.ligament || [0.53, 0.62, 0.68];
  const radBase = base.radius || [0.30, 0.59, 0.56];
  const extBase = base.extensorTendon || [0.79, 0.75, 0.67];
  const landBase = base.landmarkBone || boneBase;

  const skin = shiftWarmth(skinBase, skinWarmth);
  const skinLum = skin[0] * 0.299 + skin[1] * 0.587 + skin[2] * 0.114;

  const dermis = couplingEnabled
    ? mixRgb(skin, [0.84, 0.42, 0.38], 0.42 + 0.25 * vasc)
    : (isLight ? [0.78, 0.45, 0.39] : [0.85, 0.51, 0.44]);
  const hypodermis = couplingEnabled
    ? mixRgb(skin, [0.90, 0.75, 0.38], 0.58)
    : (isLight ? [0.82, 0.68, 0.34] : [0.90, 0.76, 0.40]);
  const nailBase = mixRgb(skin, [0.93, 0.85, 0.82], 0.56);
  const nail = couplingEnabled
    ? mixRgb(nailBase, [0.86, 0.60, 0.58], 0.08 + 0.14 * vasc)
    : (isLight ? [0.92, 0.80, 0.74] : [0.96, 0.87, 0.83]);

  const muscleBase = isLight ? [0.66, 0.22, 0.20] : [0.72, 0.24, 0.22];
  const muscle = couplingEnabled
    ? [
        clamp(muscleBase[0] + (skinLum - 0.52) * 0.10 + (vasc - 0.35) * 0.09, 0.54, 0.82),
        clamp(muscleBase[1] + (skinLum - 0.52) * 0.05 - (vasc - 0.35) * 0.04, 0.16, 0.32),
        clamp(muscleBase[2] + (skinLum - 0.52) * 0.04 - (vasc - 0.35) * 0.03, 0.15, 0.30),
      ]
    : muscleBase;

  const retinaculum = couplingEnabled
    ? mixRgb(ligBase, boneBase, 0.42)
    : ligBase;
  const aponeurosis = couplingEnabled
    ? mixRgb(mixRgb(ligBase, boneBase, 0.56), extBase, 0.30)
    : extBase;
  const membrane = couplingEnabled
    ? mixRgb(ligBase, radBase, 0.18)
    : ligBase;
  const cartilage = couplingEnabled
    ? mixRgb(boneBase, [0.74, 0.88, 0.94], 0.62)
    : (isLight ? [0.70, 0.84, 0.90] : [0.78, 0.89, 0.96]);
  const landmarkBone = couplingEnabled && !customKeys.has("landmarkBone")
    ? mixRgb(landBase, boneBase, 0.40)
    : landBase;

  return {
    ...base,
    skin,
    forearmSkin: skin,
    dermis,
    hypodermis,
    nail,
    muscle,
    retinaculum,
    aponeurosis,
    membrane,
    cartilage,
    landmarkBone,
  };
}

/** 12 paletas completas sobrias de estudio / atlas médico (Nivel 1, oscuras primero, cero estética neón IA). */
export const LAB_PALETTES = Object.freeze({
  obsidiana_cel: Object.freeze({
    id: "obsidiana_cel",
    label: "Obsidiana Cel · Oscuro",
    desc: "Carbón cálido profundo, bajo deslumbramiento y piel terracota Cel-Shading",
    isLight: false,
    visualStyle: "atlas",
    ui: Object.freeze({
      bgApp: "#16181c",
      surfacePanel: "#1c1f25",
      surfaceCard: "#242830",
      surfaceElev: "#2e333d",
      borderSubtle: "rgba(226, 218, 206, 0.13)",
      borderStrong: "rgba(202, 146, 98, 0.54)",
      textPrimary: "#e8e3da",
      textSecondary: "#b8b1a5",
      textMuted: "#868077",
      accent: "#ca9262",
      accentSoft: "rgba(202, 146, 98, 0.18)",
    }),
    colors: Object.freeze({
      canvasBg: "#1b1e24",
      surface: "#584d46",
      probeBody: "#bcc4cc",
      bone: "#ded2bc",
      radius: "#4b9690",
      ulna: "#6183a8",
      landmarkBone: "#cbb58e",
      fingerJoints: "#c98b4e",
      ligament: "#869ead",
      tfcc: "#4d9599",
      flexorTendon: "#c4844f",
      extensorTendon: "#c9beaa",
      pulley: "#5a7f9e",
      skin: "#b57f61",
    }),
  }),
  tinta_nocturna: Object.freeze({
    id: "tinta_nocturna",
    label: "Tinta Nocturna",
    desc: "Pizarra azul profunda de descanso ocular con alto contraste Cel",
    isLight: false,
    visualStyle: "atlas",
    ui: Object.freeze({
      bgApp: "#12161d",
      surfacePanel: "#171c25",
      surfaceCard: "#1e2531",
      surfaceElev: "#273040",
      borderSubtle: "rgba(204, 216, 232, 0.13)",
      borderStrong: "rgba(130, 168, 202, 0.52)",
      textPrimary: "#e4ebf3",
      textSecondary: "#aab8c8",
      textMuted: "#768598",
      accent: "#82a8ca",
      accentSoft: "rgba(130, 168, 202, 0.18)",
    }),
    colors: Object.freeze({
      canvasBg: "#171c26",
      surface: "#4f5561",
      probeBody: "#b8c3ce",
      bone: "#e1d7c6",
      radius: "#529ca3",
      ulna: "#6a8db8",
      landmarkBone: "#ccb998",
      fingerJoints: "#cc8c54",
      ligament: "#899eb2",
      tfcc: "#5098a3",
      flexorTendon: "#c48554",
      extensorTendon: "#c8bfae",
      pulley: "#587fa6",
      skin: "#ba8266",
    }),
  }),
  madera_estudio: Object.freeze({
    id: "madera_estudio",
    label: "Sepia Nocturno",
    desc: "Nogal oscuro cálido con arcilla suave y piel bronce mate",
    isLight: false,
    visualStyle: "atlas",
    ui: Object.freeze({
      bgApp: "#1c1815",
      surfacePanel: "#231e1a",
      surfaceCard: "#2c2520",
      surfaceElev: "#362e28",
      borderSubtle: "rgba(230, 214, 196, 0.14)",
      borderStrong: "rgba(196, 144, 92, 0.52)",
      textPrimary: "#ebe3d8",
      textSecondary: "#bfb2a2",
      textMuted: "#8d8070",
      accent: "#c4905c",
      accentSoft: "rgba(196, 144, 92, 0.18)",
    }),
    colors: Object.freeze({
      canvasBg: "#221d19",
      surface: "#645448",
      probeBody: "#c4beb7",
      bone: "#e2d4bc",
      radius: "#589488",
      ulna: "#6b829e",
      landmarkBone: "#cfb68c",
      fingerJoints: "#cf8f4a",
      ligament: "#969e98",
      tfcc: "#58968f",
      flexorTendon: "#c9854c",
      extensorTendon: "#ccbea5",
      pulley: "#657d8f",
      skin: "#ad7759",
    }),
  }),
  netter: Object.freeze({
    id: "netter",
    label: "Lámina Netter",
    desc: "Papel marfil cálido, tinta carbón y terracota editorial",
    isLight: true,
    visualStyle: "paper",
    ui: Object.freeze({
      bgApp: "#ece5d6",
      surfacePanel: "#f5f0e6",
      surfaceCard: "#fcf9f2",
      surfaceElev: "#eae2d2",
      borderSubtle: "rgba(48, 38, 30, 0.16)",
      borderStrong: "rgba(140, 59, 43, 0.50)",
      textPrimary: "#231f1b",
      textSecondary: "#544a40",
      textMuted: "#7a6f62",
      accent: "#8c3b2b",
      accentSoft: "rgba(140, 59, 43, 0.12)",
    }),
    colors: Object.freeze({
      canvasBg: "#f2ece0",
      surface: "#d9c2ac",
      probeBody: "#d8dee3",
      bone: "#e8dcc4",
      radius: "#2a7f78",
      ulna: "#46688f",
      landmarkBone: "#d8c49a",
      fingerJoints: "#c47d38",
      ligament: "#8fa8ba",
      tfcc: "#3b8c8e",
      flexorTendon: "#c9854a",
      extensorTendon: "#d6c8ad",
      pulley: "#4c7291",
      skin: "#d8ae91",
    }),
  }),
  estudio_claro: Object.freeze({
    id: "estudio_claro",
    label: "Estudio Claro",
    desc: "Gris galería neutro con acento azul quirúrgico",
    isLight: true,
    visualStyle: "paper",
    ui: Object.freeze({
      bgApp: "#e4e7ea",
      surfacePanel: "#f2f3f5",
      surfaceCard: "#ffffff",
      surfaceElev: "#e7eaee",
      borderSubtle: "rgba(28, 32, 36, 0.14)",
      borderStrong: "rgba(41, 93, 122, 0.48)",
      textPrimary: "#1c2024",
      textSecondary: "#4b535b",
      textMuted: "#6f7780",
      accent: "#295d7a",
      accentSoft: "rgba(41, 93, 122, 0.11)",
    }),
    colors: Object.freeze({
      canvasBg: "#eef0f2",
      surface: "#cfd6dc",
      probeBody: "#dce2e7",
      bone: "#e2d9c6",
      radius: "#2b7a80",
      ulna: "#4c6a8d",
      landmarkBone: "#cfc0a2",
      fingerJoints: "#ba7a3a",
      ligament: "#869eb0",
      tfcc: "#35808a",
      flexorTendon: "#bf7d47",
      extensorTendon: "#cfc5b2",
      pulley: "#3f6582",
      skin: "#d5ad92",
    }),
  }),
  grafito: Object.freeze({
    id: "grafito",
    label: "Grafito Editorial",
    desc: "Carbón mate cálido con acento latón y ocre",
    isLight: false,
    visualStyle: "atlas",
    ui: Object.freeze({
      bgApp: "#1a1c1f",
      surfacePanel: "#222529",
      surfaceCard: "#2a2d32",
      surfaceElev: "#34383e",
      borderSubtle: "rgba(232, 226, 214, 0.13)",
      borderStrong: "rgba(200, 155, 90, 0.50)",
      textPrimary: "#ece8e1",
      textSecondary: "#beb8ad",
      textMuted: "#8d877d",
      accent: "#c89b5a",
      accentSoft: "rgba(200, 155, 90, 0.16)",
    }),
    colors: Object.freeze({
      canvasBg: "#1f2124",
      surface: "#6d5b50",
      probeBody: "#d2d6da",
      bone: "#e6dcc8",
      radius: "#5ba49c",
      ulna: "#7492b8",
      landmarkBone: "#dec89f",
      fingerJoints: "#d99d55",
      ligament: "#9db4c4",
      tfcc: "#5da6a8",
      flexorTendon: "#d4955e",
      extensorTendon: "#d9cfb8",
      pulley: "#6e92b0",
      skin: "#cda88d",
    }),
  }),
  negatoscopio: Object.freeze({
    id: "negatoscopio",
    label: "Negatoscopio Rx",
    desc: "Película radiográfica clínica con alto contraste óseo",
    isLight: false,
    visualStyle: "atlas",
    ui: Object.freeze({
      bgApp: "#0f1419",
      surfacePanel: "#141b22",
      surfaceCard: "#1b242e",
      surfaceElev: "#232e3b",
      borderSubtle: "rgba(182, 204, 224, 0.14)",
      borderStrong: "rgba(125, 166, 196, 0.50)",
      textPrimary: "#e8eff5",
      textSecondary: "#a7b8c9",
      textMuted: "#74879a",
      accent: "#7da6c4",
      accentSoft: "rgba(125, 166, 196, 0.16)",
    }),
    colors: Object.freeze({
      canvasBg: "#11161c",
      surface: "#3a4856",
      probeBody: "#cad4de",
      bone: "#eceef0",
      radius: "#8ab8d0",
      ulna: "#6e8eab",
      landmarkBone: "#d8e0e6",
      fingerJoints: "#c99c68",
      ligament: "#7c94a8",
      tfcc: "#649cb0",
      flexorTendon: "#bf8c5f",
      extensorTendon: "#b9c4cf",
      pulley: "#5a7f9e",
      skin: "#9baab8",
    }),
  }),
  tejido_natural: Object.freeze({
    id: "tejido_natural",
    label: "Museo Anatómico",
    desc: "Lino antiguo y tonos orgánicos de hueso, colágeno y piel",
    isLight: true,
    visualStyle: "paper",
    ui: Object.freeze({
      bgApp: "#e1dad0",
      surfacePanel: "#ebe5da",
      surfaceCard: "#f5f1e8",
      surfaceElev: "#e2dacb",
      borderSubtle: "rgba(62, 50, 38, 0.16)",
      borderStrong: "rgba(115, 78, 52, 0.48)",
      textPrimary: "#2b241d",
      textSecondary: "#5d5043",
      textMuted: "#807263",
      accent: "#734e34",
      accentSoft: "rgba(115, 78, 52, 0.13)",
    }),
    colors: Object.freeze({
      canvasBg: "#e8e1d4",
      surface: "#c9b39d",
      probeBody: "#cfd3d6",
      bone: "#dfd2b7",
      radius: "#5c7d74",
      ulna: "#5e6c7e",
      landmarkBone: "#ccb691",
      fingerJoints: "#a66d3f",
      ligament: "#a3a89d",
      tfcc: "#698f88",
      flexorTendon: "#b88255",
      extensorTendon: "#cbbca2",
      pulley: "#6a7b8a",
      skin: "#cfa588",
    }),
  }),
  acuarela: Object.freeze({
    id: "acuarela",
    label: "Ilustración Científica",
    desc: "Papel algodón claro con acento índigo suave",
    isLight: true,
    visualStyle: "paper",
    ui: Object.freeze({
      bgApp: "#ecebe6",
      surfacePanel: "#f7f5f0",
      surfaceCard: "#fffefc",
      surfaceElev: "#eae7de",
      borderSubtle: "rgba(44, 54, 70, 0.15)",
      borderStrong: "rgba(56, 82, 115, 0.48)",
      textPrimary: "#202733",
      textSecondary: "#4e5868",
      textMuted: "#747f90",
      accent: "#385273",
      accentSoft: "rgba(56, 82, 115, 0.12)",
    }),
    colors: Object.freeze({
      canvasBg: "#f5f3ed",
      surface: "#d7c9bd",
      probeBody: "#dce0e6",
      bone: "#eadec8",
      radius: "#4f8d8c",
      ulna: "#5c7499",
      landmarkBone: "#d8c6a3",
      fingerJoints: "#c98b52",
      ligament: "#99aebd",
      tfcc: "#599899",
      flexorTendon: "#c78e5c",
      extensorTendon: "#d6cab5",
      pulley: "#527191",
      skin: "#dcb69c",
    }),
  }),
  alto_contraste: Object.freeze({
    id: "alto_contraste",
    label: "Alto Contraste Docente",
    desc: "Pensada para proyector y clase con máxima distinción",
    isLight: true,
    visualStyle: "paper",
    ui: Object.freeze({
      bgApp: "#eaeae6",
      surfacePanel: "#fafaf8",
      surfaceCard: "#ffffff",
      surfaceElev: "#efefe9",
      borderSubtle: "rgba(18, 20, 22, 0.20)",
      borderStrong: "rgba(154, 52, 18, 0.55)",
      textPrimary: "#111315",
      textSecondary: "#383d42",
      textMuted: "#5e656c",
      accent: "#9a3412",
      accentSoft: "rgba(154, 52, 18, 0.11)",
    }),
    colors: Object.freeze({
      canvasBg: "#f8f8f5",
      surface: "#c4b9ae",
      probeBody: "#d4d8dc",
      bone: "#e8d8b4",
      radius: "#0f766e",
      ulna: "#1d4ed8",
      landmarkBone: "#d4b06a",
      fingerJoints: "#c2410c",
      ligament: "#475569",
      tfcc: "#0d9488",
      flexorTendon: "#b45309",
      extensorTendon: "#78716c",
      pulley: "#1e40af",
      skin: "#d19d7d",
    }),
  }),
  pizarra: Object.freeze({
    id: "pizarra",
    label: "Pizarra Sobria",
    desc: "Verde pizarra mate con tiza crema y salvia",
    isLight: false,
    visualStyle: "atlas",
    ui: Object.freeze({
      bgApp: "#171c1b",
      surfacePanel: "#1f2624",
      surfaceCard: "#262f2c",
      surfaceElev: "#303b38",
      borderSubtle: "rgba(218, 226, 214, 0.14)",
      borderStrong: "rgba(143, 181, 146, 0.50)",
      textPrimary: "#e8ece6",
      textSecondary: "#b8c2b7",
      textMuted: "#869185",
      accent: "#8fb592",
      accentSoft: "rgba(143, 181, 146, 0.16)",
    }),
    colors: Object.freeze({
      canvasBg: "#1b2120",
      surface: "#5a6258",
      probeBody: "#d4dad6",
      bone: "#ebe4d2",
      radius: "#6ca89c",
      ulna: "#7c98b5",
      landmarkBone: "#d9c89f",
      fingerJoints: "#d19d5e",
      ligament: "#9fb5aa",
      tfcc: "#6ea8a2",
      flexorTendon: "#cf935d",
      extensorTendon: "#d4cdb9",
      pulley: "#6c8ea3",
      skin: "#c9a78e",
    }),
  }),
  clinico_neutro: Object.freeze({
    id: "clinico_neutro",
    label: "Clínico Neutro",
    desc: "Gris hospitalario sereno, sobrio y sin distracciones",
    isLight: true,
    visualStyle: "paper",
    ui: Object.freeze({
      bgApp: "#dde2e7",
      surfacePanel: "#e9edf0",
      surfaceCard: "#f7f9fa",
      surfaceElev: "#dfe5ea",
      borderSubtle: "rgba(32, 42, 52, 0.15)",
      borderStrong: "rgba(52, 82, 105, 0.48)",
      textPrimary: "#1d2730",
      textSecondary: "#4b5864",
      textMuted: "#6c7a87",
      accent: "#345269",
      accentSoft: "rgba(52, 82, 105, 0.12)",
    }),
    colors: Object.freeze({
      canvasBg: "#edf0f3",
      surface: "#c8ced4",
      probeBody: "#d8dee4",
      bone: "#e3dac8",
      radius: "#3b7c7e",
      ulna: "#4b6987",
      landmarkBone: "#d2c1a1",
      fingerJoints: "#bf8141",
      ligament: "#899eae",
      tfcc: "#428588",
      flexorTendon: "#bd7f4c",
      extensorTendon: "#cfc6b4",
      pulley: "#446582",
      skin: "#d2ac91",
    }),
  }),
});

/** Convierte `#rrggbb` a `[r, g, b]` en `[0..1]`. */
export function hexToRgb01(hex) {
  if (typeof hex !== "string") return null;
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

/** Convierte `[r, g, b]` (`[0..1]`) a `#rrggbb`. */
export function rgb01ToHex(rgb) {
  if (!Array.isArray(rgb) || rgb.length < 3) return "#808080";
  const toByte = (v) => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, "0");
  return `#${toByte(rgb[0])}${toByte(rgb[1])}${toByte(rgb[2])}`;
}

/**
 * Resuelve la paleta combinando Nivel 1 (`paletteId`) + Nivel 2 (`customOverrides`) + atenuador opcional.
 */
export function resolveLabPalette(paletteId = DEFAULT_PALETTE_ID, customOverrides = {}, opts = {}) {
  const base = LAB_PALETTES[paletteId] || LAB_PALETTES[DEFAULT_PALETTE_ID];
  const brightnessScale = Number.isFinite(opts?.brightnessScale) ? clamp(opts.brightnessScale, 0.55, 1.30) : 1.0;
  const hexByStructure = {};
  const rgbByStructure = {};
  for (const s of CUSTOMIZABLE_STRUCTURES) {
    const ov = customOverrides?.[s.id];
    const validOv = hexToRgb01(ov) ? ov.toLowerCase() : null;
    const hex = validOv || base.colors[s.id];
    hexByStructure[s.id] = hex;
    const rawRgb = hexToRgb01(hex) || [0.5, 0.5, 0.5];
    rgbByStructure[s.id] = brightnessScale === 1.0 ? rawRgb : applyToneGain(rawRgb, brightnessScale);
  }
  const bg = rgbByStructure.canvasBg;
  return {
    id: base.id,
    label: base.label,
    desc: base.desc,
    isLight: base.isLight,
    visualStyle: base.visualStyle,
    uiTokens: base.ui,
    hexByStructure,
    rgbByStructure,
    clearColor: [bg[0], bg[1], bg[2], 1.0],
  };
}

/** Zoom logarítmico multiplicativo (`1.5 cm` macro a `120 cm` panorámico). */
export function computeLogZoomDistance(currentDistance, deltaY, minCm = 1.5, maxCm = 120) {
  const d = Number.isFinite(currentDistance) ? currentDistance : 22.5;
  const factor = Math.exp(deltaY * 0.00125);
  return clamp(d * factor, minCm, maxCm);
}

/** Catálogo de atajos lógicos de teclado para la vista y la tabla de ayuda. */
export const KEYBOARD_SHORTCUTS = Object.freeze([
  Object.freeze({ key: "S", label: "Slide (U/V)", scope: "Transductor", detail: "Mantener + ←/→/↑/↓" }),
  Object.freeze({ key: "R", label: "Rotate (axial)", scope: "Transductor", detail: "Mantener + ←/→" }),
  Object.freeze({ key: "T", label: "Tilt (fuera de plano)", scope: "Transductor", detail: "Mantener + ←/→" }),
  Object.freeze({ key: "K", label: "Rock (en plano)", scope: "Transductor", detail: "Mantener + ←/→" }),
  Object.freeze({ key: "C", label: "Compress (presión)", scope: "Transductor", detail: "Mantener + ↑/↓" }),
  Object.freeze({ key: "G", label: "Gel sí/no", scope: "Transductor", detail: "Pulsar" }),
  Object.freeze({ key: "P", label: "Plano de corte sí/no", scope: "Transductor", detail: "Pulsar" }),
  Object.freeze({ key: "N", label: "Convención Notch", scope: "Transductor", detail: "Pulsar" }),
  Object.freeze({ key: "Q / E", label: "Pronación / Supinación", scope: "Antebrazo", detail: "Pulsar" }),
  Object.freeze({ key: "W", label: "Muñeca Flex/Ext", scope: "Muñeca", detail: "Mantener + ↑/↓" }),
  Object.freeze({ key: "U", label: "Muñeca Radial/Ulnar", scope: "Muñeca", detail: "Mantener + ←/→" }),
  Object.freeze({ key: "A", label: "Arco palmar", scope: "Mano", detail: "Mantener + ↑/↓" }),
  Object.freeze({ key: "1 – 5", label: "Capas anatómicas", scope: "Netter", detail: "Pulsar" }),
  Object.freeze({ key: "+ / -", label: "Zoom macro/panorámico", scope: "Cámara", detail: "1,5–120 cm" }),
  Object.freeze({ key: "F", label: "Focus (reencuadrar)", scope: "Cámara", detail: "Pulsar" }),
  Object.freeze({ key: "H", label: "Ocultar / mostrar panel", scope: "Interfaz", detail: "Pantalla limpia" }),
  Object.freeze({ key: "0", label: "Volver a cero la mecánica activa", scope: "General", detail: "Con tecla activa" }),
]);

/**
 * Aplica un paso de teclado (o reset con `activeKey === "0"` / `reset = true`) sobre el estado
 * lógico del laboratorio, respetando todos los límites fisiológicos y SE(3).
 */
export function applyKeyboardMechanicStep(state, activeKey, stepX = 0, stepY = 0, opts = {}) {
  const k = String(activeKey || "").toLowerCase();
  const fine = Boolean(opts.fine);
  const reset = Boolean(opts.reset);
  const mult = fine ? 0.25 : 1.0;

  if (k === "s") {
    if (reset) {
      state.slideSliderA = 0;
      state.slideSliderB = 0;
      return "Slide → 0.0 / 0.0 cm";
    }
    state.slideSliderA = +clamp((state.slideSliderA ?? 0) + stepX * 0.4 * mult, -6.5, 6.5).toFixed(2);
    state.slideSliderB = +clamp((state.slideSliderB ?? 0) + stepY * 0.4 * mult, -5.5, 5.5).toFixed(2);
    return `Slide: ${state.slideSliderA.toFixed(1)} / ${state.slideSliderB.toFixed(1)} cm`;
  }
  if (k === "r") {
    if (reset) {
      state.tx.rotateDeg = 0;
      return "Rotate → 0°";
    }
    state.tx.rotateDeg = clamp(Math.round((state.tx.rotateDeg ?? 0) + stepX * 5 * mult), -180, 180);
    return `Rotate: ${state.tx.rotateDeg}°`;
  }
  if (k === "t") {
    if (reset) {
      state.tx.tiltDeg = 0;
      return "Tilt → 0°";
    }
    state.tx.tiltDeg = clamp(Math.round((state.tx.tiltDeg ?? 0) + (stepX || stepY) * 4 * mult), -45, 45);
    return `Tilt: ${state.tx.tiltDeg}°`;
  }
  if (k === "k") {
    if (reset) {
      state.tx.rockDeg = 0;
      return "Rock → 0°";
    }
    state.tx.rockDeg = clamp(Math.round((state.tx.rockDeg ?? 0) + (stepX || stepY) * 4 * mult), -35, 35);
    return `Rock: ${state.tx.rockDeg}°`;
  }
  if (k === "c") {
    if (reset) {
      state.tx.compressPct = 0;
      return "Compress → 0%";
    }
    state.tx.compressPct = clamp(Math.round((state.tx.compressPct ?? 0) + (stepY || stepX) * 5 * mult), 0, 100);
    return `Compress: ${state.tx.compressPct}%`;
  }
  if (k === "q") {
    state.handJoints.forearmPronoSup = clamp(Math.round((state.handJoints.forearmPronoSup ?? 0) - 5 * mult), -85, 85);
    return `Prono-Sup: ${state.handJoints.forearmPronoSup}°`;
  }
  if (k === "e") {
    state.handJoints.forearmPronoSup = clamp(Math.round((state.handJoints.forearmPronoSup ?? 0) + 5 * mult), -85, 85);
    return `Prono-Sup: ${state.handJoints.forearmPronoSup}°`;
  }
  if (k === "w") {
    if (reset) {
      state.handJoints.wristFlexExt = 0;
      return "Muñeca F/E → 0°";
    }
    state.handJoints.wristFlexExt = clamp(Math.round((state.handJoints.wristFlexExt ?? 0) + (stepY || stepX) * 4 * mult), -70, 80);
    return `Muñeca F/E: ${state.handJoints.wristFlexExt}°`;
  }
  if (k === "u") {
    if (reset) {
      state.handJoints.wristRadUln = 0;
      return "Muñeca R/U → 0°";
    }
    state.handJoints.wristRadUln = clamp(Math.round((state.handJoints.wristRadUln ?? 0) + (stepX || stepY) * 3 * mult), -20, 40);
    return `Muñeca R/U: ${state.handJoints.wristRadUln}°`;
  }
  if (k === "a") {
    if (reset) {
      state.handJoints.palmarArch = 0;
      return "Arco palmar → 0°";
    }
    state.handJoints.palmarArch = clamp(Math.round((state.handJoints.palmarArch ?? 0) + (stepY || stepX) * 2 * mult), 0, 25);
    return `Arco palmar: ${state.handJoints.palmarArch}°`;
  }
  if (["1", "2", "3", "4", "5"].includes(k)) {
    const map = { 1: "bones", 2: "joints", 3: "ligaments", 4: "tendons", 5: "skin" };
    const layer = map[k];
    state.handLayers[layer] = !state.handLayers[layer];
    state.handLayers.softTissues = Boolean(state.handLayers.ligaments || state.handLayers.tendons);
    state.handLayers.skinTranslucent = Boolean(
      state.handLayers.skin &&
      (state.handLayers.bones || state.handLayers.joints || state.handLayers.ligaments || state.handLayers.tendons)
    );
    return `Capa ${k} (${layer}): ${state.handLayers[layer] ? "ON" : "OFF"}`;
  }
  if (k === "g") {
    state.tx.useGel = !state.tx.useGel;
    return `Gel: ${state.tx.useGel ? "ON" : "OFF"}`;
  }
  if (k === "p") {
    state.showCutPlane = !state.showCutPlane;
    return `Plano de corte: ${state.showCutPlane ? "ON" : "OFF"}`;
  }
  return null;
}

// =============================================================================
// CÁMARA ORBITAL LIBRE 360° POR CUATERNIONES (M-PRO-12 · SIN GIMBAL LOCK)
// =============================================================================

export function quatNormalize(q) {
  const len = Math.hypot(q[0], q[1], q[2], q[3]);
  if (len < 1e-8) return [0, 0, 0, 1];
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}

export function quatMul(a, b) {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

export function quatFromAxisAngle(axis, angleRad) {
  const len = Math.hypot(axis[0], axis[1], axis[2]);
  if (len < 1e-8) return [0, 0, 0, 1];
  const half = angleRad * 0.5;
  const s = Math.sin(half) / len;
  return quatNormalize([axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(half)]);
}

export function rotateVecByQuat(v, q) {
  const [vx, vy, vz] = v;
  const [qx, qy, qz, qw] = q;
  // t = 2 * cross(q.xyz, v)
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  // v' = v + qw * t + cross(q.xyz, t)
  return [
    vx + qw * tx + (qy * tz - qz * ty),
    vy + qw * ty + (qz * tx - qx * tz),
    vz + qw * tz + (qx * ty - qy * tx),
  ];
}

export function quatFromYawPitch(yaw, pitch) {
  const qYaw = quatFromAxisAngle([0, 1, 0], yaw);
  const qPitch = quatFromAxisAngle([1, 0, 0], -pitch);
  return quatNormalize(quatMul(qYaw, qPitch));
}

export function orbitQuaternion(q, dx, dy, speed = 0.008) {
  const cur = quatNormalize(q);
  const localUp = rotateVecByQuat([0, 1, 0], cur);
  const localRight = rotateVecByQuat([1, 0, 0], cur);
  const qYaw = quatFromAxisAngle(localUp, -dx * speed);
  const qPitch = quatFromAxisAngle(localRight, -dy * speed);
  return quatNormalize(quatMul(qPitch, quatMul(qYaw, cur)));
}

/**
 * Escenarios clínicos sincronizados 3D + 2D + Modo M + Doppler — Pieza F9-S02 (puro, sin DOM).
 * Sincronizado con `data/clinical-scenarios.json` (`normal`, `low_output`, `aortic_stenosis`, `afib`).
 *
 * NOTA BIBLIOGRÁFICA: los factores geométricos 3D/2D (ej. `lvEdvScale`, `wallHypertrophyScale`,
 * `aorticValveMaxOpen`, `ivcCollapsibility`) son parámetros educativos del simulador marcados
 * `PENDIENTE DE VERIFICAR` en `docs/PENDIENTES.md`.
 */

export const CLINICAL_SYNC_SCENARIOS = Object.freeze({
  normal: Object.freeze({
    id: "normal",
    label: "Fisiología normal",
    lvEdvScale: 1.0,
    wallHypertrophyScale: 1.0,
    aorticValveMaxOpen: 1.0,
    atrialKickScale: 1.0,
    ivcCollapsibility: 0.42,
    lvotScale: 1.0,
    aoJetScale: 1.24,
    mitralScale: 1.0,
    aoTurbulence: 0.08,
    plrResponsePct: 7,
    beatVariation: Object.freeze([1.0, 1.0]),
  }),
  low_output: Object.freeze({
    id: "low_output",
    label: "Bajo gasto / Hipovolemia (Respondedor PLR)",
    lvEdvScale: 0.78,
    wallHypertrophyScale: 1.0,
    aorticValveMaxOpen: 0.92,
    atrialKickScale: 1.0,
    ivcCollapsibility: 0.68,
    lvotScale: 0.64,
    aoJetScale: 0.8,
    mitralScale: 0.72,
    aoTurbulence: 0.05,
    plrResponsePct: 18,
    beatVariation: Object.freeze([1.0, 1.0]),
  }),
  aortic_stenosis: Object.freeze({
    id: "aortic_stenosis",
    label: "Estenosis aórtica (jet rápido · No respondedor)",
    lvEdvScale: 0.94,
    wallHypertrophyScale: 1.42,
    aorticValveMaxOpen: 0.30,
    atrialKickScale: 1.15,
    ivcCollapsibility: 0.35,
    lvotScale: 0.92,
    aoJetScale: 3.15,
    mitralScale: 0.95,
    aoTurbulence: 0.88,
    plrResponsePct: 4,
    beatVariation: Object.freeze([1.0, 1.0]),
  }),
  afib: Object.freeze({
    id: "afib",
    label: "Fibrilación auricular (Arritmia · promediar 3–5 latidos)",
    lvEdvScale: 0.96,
    wallHypertrophyScale: 1.0,
    aorticValveMaxOpen: 0.95,
    atrialKickScale: 0.0, // sin onda A auricular
    ivcCollapsibility: 0.45,
    lvotScale: 0.9,
    aoJetScale: 1.12,
    mitralScale: 0.82,
    aoTurbulence: 0.1,
    plrResponsePct: 14,
    beatVariation: Object.freeze([0.82, 1.15]),
  }),
});

export function getClinicalScenario(id = "normal") {
  return CLINICAL_SYNC_SCENARIOS[id] || CLINICAL_SYNC_SCENARIOS.normal;
}

export function listClinicalScenarios() {
  return Object.values(CLINICAL_SYNC_SCENARIOS);
}

/**
 * Deterministic beat-to-beat variation factor (1.0 for sinus rhythm; [min..max] for AFib).
 */
export function getBeatFactor(scenario, beatIndex = 0) {
  const [lo, hi] = scenario?.beatVariation || [1, 1];
  if (Math.abs(hi - lo) < 1e-6) return 1.0;
  // Deterministic pseudo-periodic sequence inside [lo, hi]
  const u = 0.5 + 0.5 * Math.sin(beatIndex * 2.39996 + 0.7);
  return lo + u * (hi - lo);
}

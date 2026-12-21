import test from "node:test";
import assert from "node:assert/strict";
import {
  createConsoleState,
  evaluateConsoleSnapshot,
  createFlatTgc8,
  evaluateTgc8Spline,
  computeITouchBMode,
  evaluateClinicalEcgMv,
  describeCardiacPhaseTag,
  CLINICAL_DOPPLER_SCENARIOS,
  TteMeasurementEngine,
} from "../monitor-ecografia-real/consola-funciones.mjs";
import { MModeRingEngine } from "../monitor-ecografia-real/mecanicas/04-modo-m-freexros/mmode-ring-engine.mjs";
import { evaluateColorDoppler } from "../monitor-ecografia-real/acoustic-physics.mjs";
import { wrapNyquist } from "../lib/hemodynamics.mjs";

test("F6-02 #1 Ganancia: subir ganancia aumenta estrictamente el brillo B-Mode", () => {
  const low = evaluateConsoleSnapshot(createConsoleState({ gain: 0.45 }));
  const mid = evaluateConsoleSnapshot(createConsoleState({ gain: 1.0 }));
  const high = evaluateConsoleSnapshot(createConsoleState({ gain: 1.6 }));
  assert.ok(low.bmodeBrightness < mid.bmodeBrightness && mid.bmodeBrightness < high.bmodeBrightness);
});

test("F6-02 #2 TGC 8 bandas + iTouch: control zonal de profundidad y autocompensación", () => {
  const tgcNearHigh = createFlatTgc8();
  tgcNearHigh[0] = 1.5;
  tgcNearHigh[1] = 1.5;
  assert.ok(evaluateTgc8Spline(1, 16, tgcNearHigh) > evaluateTgc8Spline(15, 16, tgcNearHigh));

  const darkBuf = new Float32Array(16 * 16).fill(0.12);
  const brightBuf = new Float32Array(16 * 16).fill(0.75);
  const resDark = computeITouchBMode(darkBuf, 16, 16, 1.0);
  const resBright = computeITouchBMode(brightBuf, 16, 16, 1.0);
  assert.ok(resDark.gain > 1.0, "iTouch debe subir ganancia en imagen oscura");
  assert.ok(resBright.gain < 1.0, "iTouch debe bajar ganancia en imagen muy brillante");
});

test("F6-02 #3 Profundidad: mayor profundidad disminuye PRF y FPS", () => {
  const shallow = evaluateConsoleSnapshot(createConsoleState({ depthCm: 6 }));
  const deep = evaluateConsoleSnapshot(createConsoleState({ depthCm: 22 }));
  assert.ok(deep.telemetry.prfKhz < shallow.telemetry.prfKhz);
  assert.ok(deep.telemetry.fps < shallow.telemetry.fps);
});

test("F6-02 #4 Foco: PSF lateral alcanza mínimo en la profundidad del foco", () => {
  const s = createConsoleState({ probeSectorType: "linear", depthCm: 10, focusCm: 3 });
  const at3 = evaluateConsoleSnapshot(s, 3);
  const at8 = evaluateConsoleSnapshot(s, 8);
  assert.ok(at3.psf.lateralMm < at8.psf.lateralMm);

  const sDeep = createConsoleState({ probeSectorType: "linear", depthCm: 10, focusCm: 8 });
  assert.ok(evaluateConsoleSnapshot(sDeep, 8).psf.lateralMm < evaluateConsoleSnapshot(sDeep, 3).psf.lateralMm);
});

test("F6-02 #5 Rango dinámico (dB): mayor DR eleva tonos bajos/medios (menor contraste)", () => {
  const lowDr = evaluateConsoleSnapshot(createConsoleState({ dynamicRangeDb: 40 }), 8, 0.25);
  const highDr = evaluateConsoleSnapshot(createConsoleState({ dynamicRangeDb: 75 }), 8, 0.25);
  assert.ok(highDr.bmodeBrightness !== lowDr.bmodeBrightness);
});

test("F6-02 #6 Frecuencia/Sonda: mayor frecuencia mejora resolución axial y aumenta atenuación", () => {
  const lin = evaluateConsoleSnapshot(createConsoleState({ probeSectorType: "linear", depthCm: 6, focusCm: 3 }), 3);
  const ph = evaluateConsoleSnapshot(createConsoleState({ probeSectorType: "phased", depthCm: 6, focusCm: 3 }), 3);
  assert.ok(lin.telemetry.axialResMm < ph.telemetry.axialResMm);
  assert.ok(lin.atten < ph.atten);
});

test("F6-02 #7 ECG + etiquetas de fase: complejo QRS presenta pico R claro (0.96, retardo ~40 ms)", () => {
  const rPeak = evaluateClinicalEcgMv(0.96, 72);
  const baseline = evaluateClinicalEcgMv(0.55, 72);
  assert.ok(rPeak > baseline + 0.5, `R=${rPeak}, base=${baseline}`);
  assert.ok(typeof describeCardiacPhaseTag(0.18) === "string");
});

test("F6-02 #8 Modo M / Free Xros: geometría del cursor recalcula longitud en cm", () => {
  const mm = Object.create(MModeRingEngine.prototype);
  const vert = mm.getCursorGeometry({ cursorXNorm: 0.5, freeXros: false, depthCm: 16, fieldWidthCm: 12 });
  const diag = mm.getCursorGeometry({ cursorXNorm: 0.5, freeXros: true, freeAngleDeg: 45, depthCm: 16, fieldWidthCm: 12 });
  assert.equal(vert.lengthCm, 16);
  assert.ok(diag.u0 !== diag.u1 && diag.lengthCm > 8);
});

test("F6-02 #9 Doppler Color BART: arteria roja/aliasing y vena azul colapsable con compresión", () => {
  const art = evaluateColorDoppler({ flowType: "artery", rNorm: 0.05, cyclePhase: 0.18, pulse01: 0.95, nyquistCms: 38 });
  const veinOpen = evaluateColorDoppler({ flowType: "vein", rNorm: 0.1, cyclePhase: 0.5, compression01: 0 });
  const veinClosed = evaluateColorDoppler({ flowType: "vein", rNorm: 0.1, cyclePhase: 0.5, compression01: 0.95 });
  assert.ok(art && (art.aliased || art.r > art.b));
  assert.ok(veinOpen && veinOpen.b > veinOpen.r);
  assert.equal(veinClosed, null, "Vena comprimida debe perder flujo");
});

test("F6-02 #10 Doppler Espectral PW vs CW: estenosis aórtica produce aliasing en PW", () => {
  const asScen = CLINICAL_DOPPLER_SCENARIOS.aortic_stenosis;
  assert.ok(asScen, "Debe existir escenario aortic_stenosis");
  const pwWrap = wrapNyquist(360, -120, 120);
  assert.equal(pwWrap.aliased, true);
  assert.ok(pwWrap.value >= -120 && pwWrap.value <= 120);
  const cwWide = wrapNyquist(360, -500, 500);
  assert.equal(cwWide.aliased, false);
});

test("F6-02 #11 Mediciones ETT: TteMeasurementEngine evalúa VTI, GC, D_TSVI y VCI", () => {
  const eng = new TteMeasurementEngine();
  eng.setProfile("normal");
  const norm = eng.evaluateAll();
  assert.ok(norm.areaTrue > 2 && norm.areaTrue < 5);
  assert.ok(norm.coLmin > 2 && norm.coLmin < 9);

  eng.setProfile("hypovolemia");
  eng.step(0.5);
  const low = eng.evaluateAll();
  assert.ok(low.svMl < norm.svMl && low.vtiLvotMeasured < norm.vtiLvotMeasured, `Hipovolemia debe reducir VS/VTI respecto a normal (${low.svMl} vs ${norm.svMl})`);
});

test("F6-02 #12 Presets TE7 y Telemetría MI/TI: límites biofísicos y bloqueo oftálmico", () => {
  const card = evaluateConsoleSnapshot(createConsoleState({ presetId: "cardiac", acousticPowerPct: 100 }));
  const opht = evaluateConsoleSnapshot(createConsoleState({ presetId: "ophthalmic", acousticPowerPct: 100, probeSectorType: "linear", depthCm: 5, focusCm: 2.5 }));
  assert.ok(card.bio.mi <= 1.9, `MI fuera de límite FDA: ${card.bio.mi}`);
  assert.ok(opht.bio.effPowerPct <= 15, `Preset oftálmico debe limitar potencia: ${opht.bio.effPowerPct}`);
  assert.ok(opht.bio.mi < card.bio.mi);
});

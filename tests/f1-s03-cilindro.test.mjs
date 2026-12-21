/**
 * F1-S03 · Superficie Nivel 3: Cilíndrica (migrada de `surface-sandbox.mjs`) (Node `node:test`).
 *
 * Compara `superficies-base/cilindro.mjs` contra `ParametricSurfaceField("cylinder")`
 * y valida la parametrización por longitud de arco, proyección/raycast exactos y
 * comportamiento del transductor (`solveTransducerOnSurface`) sobre la curva.
 *
 * Ejecutar: node --test "tests/*.test.mjs"
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  RAD2DEG,
  clamp,
  dot3,
  add3,
  sub3,
  scale3,
  len3,
  norm3,
} from "../superficies-base/surface-contract.mjs";
import { ParametricSurfaceField } from "../superficie-torax/surface-sandbox.mjs";
import {
  CYLINDER_RADIUS_CM,
  CYLINDER_MAX_THETA_RAD,
  CYLINDER_DEFAULT_Z_OFFSET_CM,
  CylinderSurfaceLevel3,
} from "../superficies-base/cilindro.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";

const legacyCyl = new ParametricSurfaceField("cylinder");
const cyl = new CylinderSurfaceLevel3();
const linearSpec = PROBE_SPECS.linear;

function zeroState(overrides = {}) {
  return createTransducerState({
    probeType: "linear",
    slideU: 0,
    slideV: 0,
    slideFrame: "anatomical",
    rotateDeg: 0,
    tiltDeg: 0,
    rockDeg: 0,
    compressPct: 0,
    useGel: true,
    snapRotate: false,
    ...overrides,
  });
}

const SAMPLE_POINTS_20 = [
  [0.0, 0.0],     // Centro exacto (ápice)
  [0.0, 4.0],     // Centro superior
  [0.0, -4.0],    // Centro inferior
  [0.0, 8.6],     // Borde vMax centro
  [0.0, -8.6],    // Borde vMin centro
  [-1.0, 0.0],    // Lateral suave izq
  [1.0, 0.0],     // Lateral suave der
  [-2.5, 2.5],    // Transición izq superior
  [2.5, -2.5],    // Transición der inferior
  [-4.0, 1.5],    // Flanco medio izq
  [4.0, -1.5],    // Flanco medio der
  [-5.5, 3.0],    // Flanco pronunciado izq
  [5.5, -3.0],    // Flanco pronunciado der
  [-5.5, 8.6],    // Borde vMax izq
  [5.5, -8.6],    // Borde vMin der
  [-6.86, 0.0],   // Cerca borde uMin (interior exacto para df du=0.14)
  [6.86, 0.0],    // Cerca borde uMax (interior exacto para df du=0.14)
  [-6.91, 2.0],   // Borde uMin (sesgo df legacy ≈ 0.265° ≤ 0.5°)
  [6.91, -2.0],   // Borde uMax (sesgo df legacy ≈ 0.265° ≤ 0.5°)
  [6.86, 8.6],    // Esquina superior derecha
];

// Extremos saturados (u = ±7.0 y ±1.34 * R = ±7.236).
// En surface-sandbox.mjs, du = 0.14 queda truncado en el borde y genera un sesgo
// de cuerda de ~0.743° en la normal; cilindro.mjs usa la normal radial analítica exacta.
const CLAMPED_EDGES = [
  [-7.0, 0.0],
  [7.0, 0.0],
  [-CYLINDER_MAX_THETA_RAD * CYLINDER_RADIUS_CM, 3.0],
  [CYLINDER_MAX_THETA_RAD * CYLINDER_RADIUS_CM, -3.0],
];

test("a) Igual a ParametricSurfaceField('cylinder') en 20 puntos (punto, normal ±0.5° y tejido) + bordes saturados", () => {
  assert.equal(SAMPLE_POINTS_20.length, 20);
  assert.equal(cyl.zOffsetCm, CYLINDER_DEFAULT_Z_OFFSET_CM);

  for (const [u, v] of SAMPLE_POINTS_20) {
    const oldS = legacyCyl.evaluateAt(u, v);
    const newS = cyl.sampleAt(u, v);

    assert.ok(
      Math.abs(newS.point[0] - oldS.point[0]) <= 0.01,
      `(${u},${v}) x: ${newS.point[0]} vs ${oldS.point[0]}`
    );
    assert.ok(
      Math.abs(newS.point[1] - oldS.point[1]) <= 0.01,
      `(${u},${v}) y: ${newS.point[1]} vs ${oldS.point[1]}`
    );
    assert.ok(
      Math.abs((newS.point[2] - cyl.zOffsetCm) - oldS.point[2]) <= 0.01,
      `(${u},${v}) z sin offset: ${newS.point[2] - cyl.zOffsetCm} vs ${oldS.point[2]}`
    );

    const angleDeg = Math.acos(clamp(dot3(newS.normal, oldS.normal), -1, 1)) * RAD2DEG;
    assert.ok(
      angleDeg <= 0.5,
      `(${u},${v}) ángulo de normal demasiado alto: ${angleDeg.toFixed(3)}° (> 0.5°)`
    );

    assert.equal(newS.tissue.type, oldS.tissue.type, `(${u},${v}) tissue.type distinto`);
    assert.equal(
      newS.tissue.boneBlocked,
      oldS.tissue.boneBlocked,
      `(${u},${v}) tissue.boneBlocked distinto`
    );
  }

  for (const [u, v] of CLAMPED_EDGES) {
    const oldS = legacyCyl.evaluateAt(u, v);
    const newS = cyl.sampleAt(u, v);

    assert.ok(Math.abs(newS.point[0] - oldS.point[0]) <= 0.01);
    assert.ok(Math.abs(newS.point[1] - oldS.point[1]) <= 0.01);
    assert.ok(Math.abs((newS.point[2] - cyl.zOffsetCm) - oldS.point[2]) <= 0.01);
    assert.equal(newS.tissue.type, oldS.tissue.type);
    assert.equal(newS.tissue.boneBlocked, oldS.tissue.boneBlocked);

    const theta = clamp(newS.u / CYLINDER_RADIUS_CM, -CYLINDER_MAX_THETA_RAD, CYLINDER_MAX_THETA_RAD);
    const exactRadial = [Math.sin(theta), 0, Math.cos(theta)];
    const errDeg = Math.acos(clamp(dot3(newS.normal, exactRadial), -1, 1)) * RAD2DEG;
    assert.ok(errDeg < 1e-6, `Borde saturado (${u},${v}): normal analítica err=${errDeg}°`);
  }
});

test("b) Normal unitaria y saliente radialmente desde el eje del cilindro en todos los puntos", () => {
  for (const [u, v] of [...SAMPLE_POINTS_20, ...CLAMPED_EDGES]) {
    const s = cyl.sampleAt(u, v);
    const nLen = len3(s.normal);
    assert.ok(Math.abs(nLen - 1) < 1e-6, `(${u},${v}): |normal| debe ser 1 (fue ${nLen})`);

    const axisPt = [0, s.v, cyl.centerZCm];
    const radialOut = norm3(sub3(s.point, axisPt));
    const align = dot3(s.normal, radialOut);
    assert.ok(
      align > 1 - 1e-6,
      `(${u},${v}): normal debe coincidir con dirección radial saliente (dot=${align})`
    );
  }
});

test("c) Parametrización por longitud de arco: avanzar 1 cm en u recorre 1 cm de arco (±0.01 cm)", () => {
  const starts = [-5.0, -2.5, 0.0, 2.0, 5.0];
  const N = 100;

  for (const u0 of starts) {
    const u1 = u0 + 1.0;
    let arcLen = 0;
    let prevPt = cyl.sampleAt(u0, 1.5).point;
    for (let i = 1; i <= N; i++) {
      const u = u0 + (i / N);
      const pt = cyl.sampleAt(u, 1.5).point;
      arcLen += len3(sub3(pt, prevPt));
      prevPt = pt;
    }
    const exactArc = cyl.radiusCm * Math.abs(u1 / cyl.radiusCm - u0 / cyl.radiusCm);

    assert.ok(
      Math.abs(arcLen - 1.0) <= 0.01,
      `u0=${u0}: longitud de arco poligonal=${arcLen.toFixed(5)} cm (esperado 1.00 ± 0.01)`
    );
    assert.ok(
      Math.abs(exactArc - 1.0) < 1e-9,
      `u0=${u0}: R·Δθ=${exactArc} cm`
    );
  }
});

test("d) projectPoint y raycast exactos (±0.01 cm) y rayos fuera de rango devuelven null", () => {
  const uList = [0.0, -2.5, 2.5, -5.0, 5.0];
  const heights = [0.0, 2.2, -1.4];

  for (const u of uList) {
    const v = u * 0.4;
    const base = cyl.sampleAt(u, v);

    for (const h of heights) {
      const worldPt = add3(base.point, scale3(base.normal, h));
      const proj = cyl.projectPoint(worldPt);
      assert.ok(
        Math.abs(proj.signedDistanceCm - h) <= 0.01,
        `u=${u} h=${h}: signedDistanceCm=${proj.signedDistanceCm.toFixed(4)} (esperada ${h} ± 0.01)`
      );
      assert.ok(Math.abs(proj.u - u) <= 0.01, `u=${u} h=${h}: proj.u=${proj.u}`);
      assert.ok(Math.abs(proj.v - v) <= 0.01, `u=${u} h=${h}: proj.v=${proj.v}`);
    }

    const rayOrigin = add3(base.point, scale3(base.normal, 5.0));
    const rayDir = scale3(base.normal, -1);
    const hit = cyl.raycast(rayOrigin, rayDir);
    assert.ok(hit !== null, `u=${u}: raycast perpendicular debe intersectar`);
    assert.ok(Math.abs(hit.t - 5.0) <= 0.01, `u=${u}: t=${hit.t} (esperado 5.0 ± 0.01)`);
    assert.ok(Math.abs(hit.u - u) <= 0.01, `u=${u}: hit.u=${hit.u}`);
    assert.ok(Math.abs(hit.v - v) <= 0.01, `u=${u}: hit.v=${hit.v}`);
  }

  // Rayos que pasan por el costado o por fuera de vMax sin tocar el cilindro
  assert.equal(cyl.raycast([7.5, 0, 8.0], [0, 0, -1]), null, "Rayo lateral en x=7.5 debe ser null");
  assert.equal(cyl.raycast([0, 11.0, 8.0], [0, 0, -1]), null, "Rayo sobre vMax (y=11.0) debe ser null");
  assert.equal(cyl.raycast([0, 0, 8.0], [0, 1, 0]), null, "Rayo paralelo al eje Y debe ser null");
});

test("e) Sonda lineal (4.2 cm) en reposo: contacto < 100%, airGap en bordes > 0 sin gel y puenteado con gel ≤ 3.5 mm", () => {
  // Valores medidos en reposo (compressPct=0, rock=0, tilt=0, R=5.4 cm, huella=4.2 cm):
  //   - Sin gel (useGel=false): contactRatio01 = 0.156, airGap máx = 3.93 mm, airDropoutPct = 89%
  //     (pt 4 contacto; pt 3/5 gap 0.25 mm t=0.201; pt 2/6 1.01 mm; pt 1/7 2.24 mm; pt 0/8 3.93 mm).
  //   - Con gel (useGel=true):  contactRatio01 = 0.740, airGap máx = 3.93 mm, airDropoutPct = 22%
  //     (pt 1..3 y 5..7 puenteados por gel ≤ 3.5 mm; pt 0 y 8 siguen en air_dropout por 3.93 mm > 3.5 mm).
  assert.equal(linearSpec.footprintWidthCm, 4.2);

  const dry = solveTransducerOnSurface(cyl, zeroState({ useGel: false, compressPct: 0 }), linearSpec);
  const wet = solveTransducerOnSurface(cyl, zeroState({ useGel: true, compressPct: 0 }), linearSpec);

  // Sin gel: contacto < 100%, bordes exteriores desacoplados con airGap > 0 mm
  assert.ok(dry.coupling.contactRatio01 < 1.0, `Sin gel: contactRatio01=${dry.coupling.contactRatio01}`);
  assert.ok(dry.coupling.footprint[0].airGapMm > 0, `Sin gel borde izq: ${dry.coupling.footprint[0].airGapMm} mm`);
  assert.ok(dry.coupling.footprint[8].airGapMm > 0, `Sin gel borde der: ${dry.coupling.footprint[8].airGapMm} mm`);
  assert.ok(dry.coupling.airDropoutPct > 0, `Sin gel: airDropoutPct=${dry.coupling.airDropoutPct}%`);

  // Con gel: mejora el contacto pero permanece < 100% si los extremos superan 3.5 mm
  assert.ok(wet.coupling.contactRatio01 < 1.0, `Con gel: contactRatio01=${wet.coupling.contactRatio01}`);
  assert.ok(
    wet.coupling.contactRatio01 > dry.coupling.contactRatio01,
    `Con gel (${wet.coupling.contactRatio01}) debe superar a sin gel (${dry.coupling.contactRatio01})`
  );

  // Cada punto con 0.2 mm < gap ≤ 3.5 mm queda puenteado por gel; > 3.5 mm sigue en air_dropout
  let bridgedCount = 0;
  for (const fp of wet.coupling.footprint) {
    if (fp.airGapCm > 0.02 && fp.airGapCm <= 0.35) {
      assert.equal(fp.status, "gel", `Pt ${fp.index} (gap=${fp.airGapMm} mm) debe ser puenteado por gel`);
      bridgedCount++;
    } else if (fp.airGapCm > 0.35) {
      assert.equal(fp.status, "air_dropout", `Pt ${fp.index} (gap=${fp.airGapMm} mm) debe seguir en air_dropout`);
    }
  }
  assert.ok(bridgedCount > 0, "Con gel debe puentear al menos los puntos intermedios (gap ≤ 3.5 mm)");
});

test("f) Slide en u de un lado al otro (-6.5 a +6.5 cm): sigue la curva sin flotar ni penetrar", () => {
  for (const compressPct of [0, 30]) {
    for (let i = 0; i <= 13; i++) {
      const u = -6.5 + i;
      const cp = solveTransducerOnSurface(cyl, zeroState({ slideU: u, compressPct }), linearSpec);

      // El haz sigue a -normal superficial (±0.5°)
      const negN = scale3(cp.surfaceSample.normal, -1);
      const beamErrDeg = Math.acos(clamp(dot3(cp.pose.beamDir, negN), -1, 1)) * RAD2DEG;
      assert.ok(
        beamErrDeg <= 0.5,
        `compress=${compressPct}% u=${u}: beamDir desviado ${beamErrDeg.toFixed(3)}° de -normal`
      );

      // Base ortonormal
      assert.ok(Math.abs(len3(cp.pose.beamDir) - 1) < 1e-6);
      assert.ok(Math.abs(len3(cp.pose.markDir) - 1) < 1e-6);
      assert.ok(Math.abs(len3(cp.pose.planeNormal) - 1) < 1e-6);
      assert.ok(Math.abs(dot3(cp.pose.beamDir, cp.pose.markDir)) < 1e-6);

      // Sin flotar ni penetrar más allá de la indentación permitida
      const proj = cyl.projectPoint(cp.pose.origin);
      const maxAllowed = Math.max(0.03, cp.mechanics.maxAllowedIndentCm + 0.03);
      assert.ok(
        Math.abs(proj.signedDistanceCm) <= maxAllowed,
        `compress=${compressPct}% u=${u}: |signedDistance|=${Math.abs(proj.signedDistanceCm).toFixed(4)} cm > ${maxAllowed.toFixed(3)} cm`
      );
    }
  }
});

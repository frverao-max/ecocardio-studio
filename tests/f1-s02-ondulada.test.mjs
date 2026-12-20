/**
 * F1-S02 · Superficie Nivel 2: Ondulada (migrada de `surface-sandbox.mjs`) (Node `node:test`).
 *
 * Compara `superficies-base/ondulada.mjs` contra `ParametricSurfaceField("wavy")`
 * y valida el comportamiento del transductor (`solveTransducerOnSurface`) sobre crestas y surco.
 *
 * Ejecutar: node --test "tests/*.test.mjs"
 */

import test from "node:test";
import assert from "node:assert/strict";
import { RAD2DEG, clamp, dot3, add3, scale3, len3 } from "../superficies-base/surface-contract.mjs";
import { ParametricSurfaceField } from "../superficie-torax/surface-sandbox.mjs";
import {
  WAVY_DEFAULT_Z_OFFSET_CM,
  WavySurfaceLevel2,
} from "../superficies-base/ondulada.mjs";
import {
  createTransducerState,
  solveTransducerOnSurface,
} from "../objetos/transductor/cinematica-se3.mjs";
import { PROBE_SPECS } from "../transductor/transductor-specs.mjs";

const legacyWavy = new ParametricSurfaceField("wavy");
const wavy = new WavySurfaceLevel2();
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
  [-2.9, 0.0],    // Cresta izquierda centro
  [-2.9, 3.0],    // Cresta izquierda superior
  [-2.9, -3.5],   // Cresta izquierda inferior
  [2.9, 0.0],     // Cresta derecha centro
  [2.9, 2.5],     // Cresta derecha superior
  [2.9, -4.0],    // Cresta derecha inferior
  [0.0, 0.0],     // Surco central
  [0.0, 3.2],     // Surco central superior
  [0.0, -3.2],    // Surco central inferior
  [-1.2, 1.0],    // Pendiente interna izquierda
  [1.2, -1.0],    // Pendiente interna derecha
  [-4.2, 0.5],    // Flanco externo izquierdo
  [4.2, -0.5],    // Flanco externo derecho
  [-6.0, 2.0],    // Tejido blando lateral izq
  [6.0, -2.0],    // Tejido blando lateral der
  [-8.4, 0.0],    // Borde uMin
  [8.4, 0.0],     // Borde uMax
  [0.0, -7.4],    // Borde vMin
  [0.0, 7.4],     // Borde vMax
  [8.4, 7.4],     // Esquina
];

test("a) Igual a ParametricSurfaceField('wavy') en 20 puntos (punto, normal ±0.5° y tejido)", () => {
  assert.equal(SAMPLE_POINTS_20.length, 20);
  assert.equal(wavy.zOffsetCm, WAVY_DEFAULT_Z_OFFSET_CM);

  for (const [u, v] of SAMPLE_POINTS_20) {
    const oldS = legacyWavy.evaluateAt(u, v);
    const newS = wavy.sampleAt(u, v);

    // Mismo punto descontando el desplazamiento zOffsetCm (±0.01 cm)
    assert.ok(
      Math.abs(newS.point[0] - oldS.point[0]) <= 0.01,
      `(${u},${v}) x: ${newS.point[0]} vs ${oldS.point[0]}`
    );
    assert.ok(
      Math.abs(newS.point[1] - oldS.point[1]) <= 0.01,
      `(${u},${v}) y: ${newS.point[1]} vs ${oldS.point[1]}`
    );
    assert.ok(
      Math.abs((newS.point[2] - wavy.zOffsetCm) - oldS.point[2]) <= 0.01,
      `(${u},${v}) z sin offset: ${newS.point[2] - wavy.zOffsetCm} vs ${oldS.point[2]}`
    );

    // Misma normal (±0.5°)
    const angleDeg = Math.acos(clamp(dot3(newS.normal, oldS.normal), -1, 1)) * RAD2DEG;
    assert.ok(
      angleDeg <= 0.5,
      `(${u},${v}) ángulo de normal demasiado alto: ${angleDeg.toFixed(3)}° (> 0.5°)`
    );

    // Mismo tipo y bloqueo tisular
    assert.equal(newS.tissue.type, oldS.tissue.type, `(${u},${v}) tissue.type distinto`);
    assert.equal(
      newS.tissue.boneBlocked,
      oldS.tissue.boneBlocked,
      `(${u},${v}) tissue.boneBlocked distinto`
    );
  }
});

test("b) Normal unitaria y saliente (+Z) en todos los puntos de muestra", () => {
  for (const [u, v] of SAMPLE_POINTS_20) {
    const s = wavy.sampleAt(u, v);
    const nLen = len3(s.normal);
    assert.ok(Math.abs(nLen - 1) < 1e-6, `(${u},${v}): |normal| debe ser 1 (fue ${nLen})`);
    assert.ok(s.normal[2] > 0, `(${u},${v}): normal debe apuntar hacia +Z (fue ${s.normal[2]})`);
  }
});

test("c) projectPoint y raycast exactos (±0.01 cm) sobre cresta y surco", () => {
  // En las crestas (u = ±2.9), el radio de curvatura es R_curv = 1/|d²z/du²| ≈ 1.06 cm.
  // Para mantener el punto interior dentro del entorno tubular único (|h| < R_curv),
  // se evalúa h = -0.8 cm en crestas y h = -1.4 cm en el surco central (R_curv ≈ 6.6 cm).
  const targets = [
    { label: "cresta der", u: 2.9, v: 0.0, heights: [0.0, 2.2, -0.8] },
    { label: "cresta izq", u: -2.9, v: 1.0, heights: [0.0, 2.2, -0.8] },
    { label: "surco centro", u: 0.0, v: 0.0, heights: [0.0, 2.2, -1.4] },
    { label: "surco v=-2", u: 0.0, v: -2.0, heights: [0.0, 2.2, -1.4] },
  ];

  for (const { label, u, v, heights } of targets) {
    const base = wavy.sampleAt(u, v);

    // projectPoint arriba (+h), sobre (0) y abajo (-h)
    for (const h of heights) {
      const worldPt = add3(base.point, scale3(base.normal, h));
      const proj = wavy.projectPoint(worldPt);
      assert.ok(
        Math.abs(proj.signedDistanceCm - h) <= 0.01,
        `${label} h=${h}: signedDistanceCm esperada ${h} ± 0.01 (fue ${proj.signedDistanceCm.toFixed(4)})`
      );
      assert.ok(Math.abs(proj.u - u) <= 0.01, `${label}: u esperada ${u} (fue ${proj.u})`);
      assert.ok(Math.abs(proj.v - v) <= 0.01, `${label}: v esperada ${v} (fue ${proj.v})`);
    }

    // raycast perpendicular desde h = 5.0 cm
    const rayOrigin = add3(base.point, scale3(base.normal, 5.0));
    const rayDir = scale3(base.normal, -1);
    const hit = wavy.raycast(rayOrigin, rayDir);
    assert.ok(hit !== null, `${label}: raycast debe intersectar`);
    assert.ok(Math.abs(hit.t - 5.0) <= 0.01, `${label}: t esperado 5.0 ± 0.01 (fue ${hit.t})`);
    assert.ok(Math.abs(hit.u - u) <= 0.01, `${label}: u esperada ${u} ± 0.01 (fue ${hit.u})`);
    assert.ok(Math.abs(hit.v - v) <= 0.01, `${label}: v esperada ${v} ± 0.01 (fue ${hit.v})`);
  }
});

test("d) Sobre una cresta: boneBlocked=true y la compresión no hunde la sonda; en el surco sí se hunde", () => {
  for (const ridgeU of [-2.9, 2.9]) {
    const sRidge = wavy.sampleAt(ridgeU, 0);
    assert.equal(sRidge.tissue.boneBlocked, true, `Cresta u=${ridgeU} debe tener boneBlocked=true`);

    const cpRidge = solveTransducerOnSurface(
      wavy,
      zeroState({ slideU: ridgeU, compressPct: 100 }),
      linearSpec
    );
    assert.ok(
      cpRidge.mechanics.effectiveIndentCm <= 0.20 + 1e-4,
      `Cresta u=${ridgeU}: indentación (${cpRidge.mechanics.effectiveIndentCm}) debe quedar contenida en ≤ 0.20 cm`
    );
    assert.ok(
      cpRidge.coupling.boneShadowPct > 0,
      `Cresta u=${ridgeU}: debe informar sombra ósea (fue ${cpRidge.coupling.boneShadowPct}%)`
    );
  }

  const sValley = wavy.sampleAt(0, 0);
  assert.equal(sValley.tissue.boneBlocked, false, "Surco u=0 debe tener boneBlocked=false");

  const cpValley = solveTransducerOnSurface(
    wavy,
    zeroState({ slideU: 0, compressPct: 100 }),
    linearSpec
  );
  assert.ok(
    cpValley.mechanics.effectiveIndentCm >= 0.80,
    `Surco u=0: debe hundirse ≥ 0.80 cm con 100% compresión (fue ${cpValley.mechanics.effectiveIndentCm} cm)`
  );
});

test("e) Transductor en reposo sobre surco + slide de una cresta a la otra sin flotar ni penetrar", () => {
  const rest = solveTransducerOnSurface(wavy, zeroState({ slideU: 0, compressPct: 0 }), linearSpec);
  assert.ok(
    Number.isFinite(rest.coupling.contactRatio01) &&
      rest.coupling.contactRatio01 >= 0 &&
      rest.coupling.contactRatio01 <= 1,
    `contactRatio01 debe estar en [0, 1] (fue ${rest.coupling.contactRatio01})`
  );

  for (const compressPct of [0, 30]) {
    for (let i = 0; i <= 10; i++) {
      const u = -2.9 + (i / 10) * 5.8;
      const cp = solveTransducerOnSurface(
        wavy,
        zeroState({ slideU: u, compressPct }),
        linearSpec
      );
      const proj = wavy.projectPoint(cp.pose.origin);
      const maxAllowed = Math.max(0.03, cp.mechanics.maxAllowedIndentCm + 0.03);
      assert.ok(
        Math.abs(proj.signedDistanceCm) <= maxAllowed,
        `compress=${compressPct}% u=${u.toFixed(2)}: |signedDistance|=${Math.abs(proj.signedDistanceCm).toFixed(4)} cm > límite ${maxAllowed.toFixed(3)} cm`
      );
    }
  }
});

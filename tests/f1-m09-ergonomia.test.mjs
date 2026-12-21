/**
 * Pruebas F1-M09 · Semáforo ergonómico WRMSD (Keir 2007 + RULA Pasos 3–4 + Coffin 2012).
 *
 * Comprueba que:
 *  a) La postura neutra da verde ("safe") con 0% y sin alertas.
 *  b) Cada umbral de muñeca flexo-extensión (Keir 2007, PMID 17315846: 25/30 mmHg)
 *     cambia exactamente de color y nombra la articulación causante.
 *  c) Cada umbral de muñeca desviación radial/cubital (Keir 2007, PMID 17315846)
 *     cambia exactamente de color y nombra la articulación causante.
 *  d) Los umbrales de abducción de hombro (Coffin 2012, PMID 22523026) y prono-supinación
 *     cambian exactamente en sus límites.
 *  e) El componente RULA Pasos 3–4 (McAtamney 1993, PMID 15676903) escala a riesgo combinado.
 */

import test from "node:test";
import assert from "node:assert/strict";

import { evaluateHandErgonomics } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";

test("a) Postura neutra da verde (safe) con 0% y sin alertas", () => {
  const erg = evaluateHandErgonomics(createNeutralHandJoints());
  assert.equal(erg.level, "safe");
  assert.equal(erg.scorePct, 0);
  assert.equal(erg.alerts.length, 0);
  assert.equal(erg.causes.length, 0);
  assert.equal(erg.rula.wristForearmTotal, 2);
});

test("b) Umbrales exactos de muñeca flexo-extensión (Keir 2007, PMID 17315846)", () => {
  const cases = [
    [37.7, "safe"],
    [37.8, "caution"],
    [48.6, "caution"],
    [48.7, "risk"],
    [-26.6, "safe"],
    [-26.7, "caution"],
    [-32.7, "caution"],
    [-32.8, "risk"],
  ];
  for (const [val, expected] of cases) {
    const erg = evaluateHandErgonomics(createNeutralHandJoints({ wristFlexExt: val }));
    assert.equal(erg.perJoint.wristFlexExt.zone, expected, `wristFlexExt=${val}° perJoint debe ser ${expected}`);
    assert.equal(erg.level, expected, `wristFlexExt=${val}° level global debe ser ${expected}`);
    if (expected !== "safe") {
      assert.ok(erg.causes.some((c) => c.joint === "wristFlexExt"), `Debe señalar wristFlexExt en ${val}°`);
      assert.ok(erg.alerts.some((a) => a.includes("Muñeca Flex/Ext")), `Alerta debe nombrar Muñeca Flex/Ext en ${val}°`);
    }
  }
});

test("c) Umbrales exactos de muñeca desviación radial/cubital (Keir 2007, PMID 17315846)", () => {
  const cases = [
    [12.1, "safe"],
    [12.2, "caution"],
    [14.5, "caution"],
    [14.6, "risk"],
    [-17.8, "safe"],
    [-17.9, "caution"],
    [-21.8, "caution"],
    [-21.9, "risk"],
  ];
  for (const [val, expected] of cases) {
    const erg = evaluateHandErgonomics(createNeutralHandJoints({ wristRadUln: val }));
    assert.equal(erg.perJoint.wristRadUln.zone, expected, `wristRadUln=${val}° perJoint debe ser ${expected}`);
    assert.equal(erg.level, expected, `wristRadUln=${val}° level global debe ser ${expected}`);
    if (expected !== "safe") {
      assert.ok(erg.causes.some((c) => c.joint === "wristRadUln"), `Debe señalar wristRadUln en ${val}°`);
      assert.ok(
        erg.alerts.some((a) => a.includes("Muñeca Desv. Radial/Cubital")),
        `Alerta debe nombrar Muñeca Desv. Radial/Cubital en ${val}°`
      );
    }
  }
});

test("d) Umbrales de abducción de hombro (Coffin 2012, PMID 22523026) y prono-supinación", () => {
  const abdCases = [
    [30.0, "safe"],
    [30.1, "caution"],
    [45.0, "caution"],
    [45.1, "risk"],
  ];
  for (const [val, expected] of abdCases) {
    const erg = evaluateHandErgonomics(createNeutralHandJoints({ shoulderAbdAdd: val }));
    assert.equal(erg.perJoint.shoulderAbdAdd.zone, expected, `shoulderAbdAdd=${val}° perJoint debe ser ${expected}`);
    assert.equal(erg.level, expected, `shoulderAbdAdd=${val}° level global debe ser ${expected}`);
    if (expected !== "safe") {
      assert.ok(erg.causes.some((c) => c.joint === "shoulderAbdAdd"));
      assert.ok(erg.alerts.some((a) => a.includes("Hombro Abducción")));
    }
  }

  const pronoCases = [
    [-55.0, "safe"],
    [-55.1, "caution"],
    [-72.0, "caution"],
    [-72.1, "risk"],
    [45.0, "safe"],
    [45.1, "caution"],
    [65.0, "caution"],
    [65.1, "risk"],
  ];
  for (const [val, expected] of pronoCases) {
    const erg = evaluateHandErgonomics(createNeutralHandJoints({ forearmPronoSup: val }));
    assert.equal(erg.perJoint.forearmPronoSup.zone, expected, `forearmPronoSup=${val}° perJoint debe ser ${expected}`);
    assert.equal(erg.level, expected, `forearmPronoSup=${val}° level global debe ser ${expected}`);
    if (expected !== "safe") {
      assert.ok(erg.causes.some((c) => c.joint === "forearmPronoSup"));
      assert.ok(erg.alerts.some((a) => a.includes("Prono-Supinación")));
    }
  }
});

test("e) Componente RULA Pasos 3–4 (McAtamney 1993, PMID 15676903) escala a riesgo combinado", () => {
  const erg = evaluateHandErgonomics(
    createNeutralHandJoints({
      wristFlexExt: 20, // safe aislada (≤37.7°), pero >15° en RULA
      wristRadUln: 13, // caution aislada (12.1–14.5°)
      forearmPronoSup: -60, // caution aislada (-55 a -72°)
    })
  );
  assert.equal(erg.rula.wristScore, 4);
  assert.equal(erg.rula.twistScore, 2);
  assert.equal(erg.rula.wristForearmTotal, 6);
  assert.equal(erg.level, "risk");
  assert.ok(erg.scorePct >= 55);
  assert.ok(erg.causes.some((c) => c.joint === "rulaWristForearm"));
  assert.ok(erg.alerts.some((a) => a.includes("RULA Muñeca + Giro")));
});

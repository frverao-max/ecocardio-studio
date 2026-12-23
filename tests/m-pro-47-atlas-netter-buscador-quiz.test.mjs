/**
 * Pruebas M-PRO-47 · Atlas Netter Interactivo (Buscador, Aislar pieza y Mini-Quiz 3D)
 * (`tests/m-pro-47-atlas-netter-buscador-quiz.test.mjs`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { solveIsolatedArmHandFK } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import { resolveAnatomyInspectorCard } from "../objetos/mano-biomecanica/inspector-y-vfx-mano.mjs";
import {
  ATLAS_CATEGORIES,
  buildAnatomyIndex,
  filterAnatomyIndex,
  createNetterQuizSession,
  getCurrentQuizQuestion,
  evaluateNetterQuizPick,
  nextNetterQuizQuestion,
} from "../objetos/mano-biomecanica/atlas-netter-ui.mjs";

function buildFullAnatomyDrawList() {
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints({ handedness: "left" }), { anchorAtWrist: true });
  return buildHandBiomechanicsDrawItems(fk, {
    handedness: "left",
    showArm: true,
    showUpperArm: false,
    individualAnatomyPicking: true,
    layers: {
      bones: true,
      joints: true,
      ligaments: true,
      tendons: true,
      muscles: true,
      vessels: true,
      nerves: true,
      softTissues: true,
      hypodermis: true,
      dermis: true,
      skin: true,
      skinTranslucent: true,
    },
  });
}

test("M-PRO-47.1: buildAnatomyIndex indexa >= 70 estructuras Netter únicas en todas las categorías", () => {
  const drawList = buildFullAnatomyDrawList();
  const index = buildAnatomyIndex(drawList, resolveAnatomyInspectorCard);
  assert.ok(index.length >= 70, `Se esperaban >= 70 estructuras únicas, se obtuvieron ${index.length}`);

  const byCat = new Map();
  for (const e of index) {
    byCat.set(e.categoryId, (byCat.get(e.categoryId) || 0) + 1);
  }
  for (const req of ["bones", "muscles", "tendons", "vessels", "nerves", "ligaments", "skin"]) {
    assert.ok((byCat.get(req) || 0) >= 1, `Categoría '${req}' debe tener al menos 1 estructura`);
  }
  assert.equal(ATLAS_CATEGORIES.length, 8);
});

test("M-PRO-47.2: filterAnatomyIndex busca sin sensibilidad a tildes/mayúsculas y filtra por categoría", () => {
  const index = buildAnatomyIndex(buildFullAnatomyDrawList(), resolveAnatomyInspectorCard);

  const med = filterAnatomyIndex(index, "nervio mediano", "all");
  assert.ok(med.length >= 1, "Debe encontrar el nervio mediano");
  assert.ok(med.some((e) => e.categoryId === "nerves"), "El resultado debe incluir categoría nerves");

  const rad = filterAnatomyIndex(index, "arteria radial", "vessels");
  assert.ok(rad.length >= 1, "Debe encontrar la arteria radial filtrando por vessels");

  const esc = filterAnatomyIndex(index, "escafoides", "bones");
  assert.ok(esc.length >= 1, "Debe encontrar el escafoides en bones");

  const none = filterAnatomyIndex(index, "escafoides", "nerves");
  assert.equal(none.length, 0, "Escafoides no debe aparecer en nerves");
});

test("M-PRO-47.3: Mini-Quiz Netter evalúa aciertos, errores, racha y finalización determinista", () => {
  const index = buildAnatomyIndex(buildFullAnatomyDrawList(), resolveAnatomyInspectorCard);
  const session = createNetterQuizSession(index, { count: 3, seed: 47 });
  assert.equal(session.active, true);
  assert.equal(session.questions.length, 3);

  const q0 = getCurrentQuizQuestion(session);
  assert.ok(q0 && q0.pickId && q0.bounds?.center);

  // Respuesta incorrecta
  const miss = evaluateNetterQuizPick(session, "wrong_id", "Estructura incorrecta");
  assert.equal(miss.correct, false);
  assert.equal(session.score, 0);
  assert.equal(session.streak, 0);

  // Respuesta correcta
  const hit = evaluateNetterQuizPick(session, q0.pickId, q0.title);
  assert.equal(hit.correct, true);
  assert.equal(session.score, 1);
  assert.equal(session.streak, 1);

  // Avanzar hasta finalizar
  const q1 = nextNetterQuizQuestion(session);
  assert.ok(q1 && q1.pickId !== q0.pickId);
  evaluateNetterQuizPick(session, q1.pickId, q1.title);
  const q2 = nextNetterQuizQuestion(session);
  assert.ok(q2);
  evaluateNetterQuizPick(session, q2.pickId, q2.title);
  const qEnd = nextNetterQuizQuestion(session);
  assert.equal(qEnd, null);
  assert.equal(session.finished, true);
  assert.equal(session.score, 3);
  assert.equal(session.streak, 3);
});

test("M-PRO-47.4: wiring UI de Atlas Netter (buscador, aislar y quiz) y anti-caché consistente", () => {
  const html = fs.readFileSync(path.resolve("laboratorio-basico/index.html"), "utf8");
  const js = fs.readFileSync(path.resolve("laboratorio-basico/lab-basico.js"), "utf8");
  for (const id of ["panel-atlas-netter", "inp-atlas-search", "atlas-cat-row", "btn-atlas-isolate", "btn-atlas-quiz", "atlas-quiz-box", "atlas-structure-list"]) {
    assert.ok(html.includes(`id="${id}"`), `index.html debe incluir #${id}`);
  }
  const ctrl = fs.readFileSync(path.resolve("laboratorio-basico/atlas-y-ventanas-controller.mjs"), "utf8");
  assert.match(ctrl, /atlas-netter-ui\.mjs\?v=2026\d{4}mpro\d+/, "atlas-y-ventanas-controller.mjs debe importar atlas-netter-ui.mjs con anti-caché");
  assert.match(html, /\.\/lab-basico\.js\?v=2026\d{4}mpro\d+/, "index.html debe cargar lab-basico.js con anti-caché");
});

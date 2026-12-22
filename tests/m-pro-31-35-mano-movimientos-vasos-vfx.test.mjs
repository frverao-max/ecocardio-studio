/**
 * Pruebas unitarias integrales M-PRO-31 a M-PRO-35:
 *   - M-PRO-31: Cinemática/skinning procedural IF media (PIP) e IF distal (DIP) + abducción simétrica.
 *   - M-PRO-32: Movimientos globales de mano (Abrir/Cerrar, Abducción/Aducción, Flexión/Extensión global).
 *   - M-PRO-33: Red vascular arterial/venosa y nerviosa de mano/muñeca/antebrazo (Netter Lám. 449–455).
 *   - M-PRO-34 / M-PRO-35: Inspector anatómico emergente y motor de realce VFX gamer (Ragnarök/Persona/Cyber-HIT/Clínico).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { createNeutralHandJoints } from "../objetos/mano-biomecanica/anatomia-y-rom.mjs";
import { solveIsolatedArmHandFK } from "../objetos/mano-biomecanica/cinematica-mano.mjs";
import {
  FCO_REST_PREFLEX_PIP_DEG,
  FCO_REST_PREFLEX_DIP_DEG,
  parseFcoHandBinary,
  createFcoHandSkinInstance,
  computeFcoInternalSkeleton,
} from "../objetos/mano-biomecanica/fco-hand-skin.mjs";
import {
  applyHandOpenClose,
  applyFingerAbductionAdduction,
  applyAllFingersFlexExt,
} from "../objetos/mano-biomecanica/movimientos-globales-mano.mjs";
import {
  NETTER_VASCULAR_NERVE_CATALOG,
  buildNetterHandVesselsAndNerves,
} from "../objetos/mano-biomecanica/vasos-mano-netter.mjs";
import { buildHandBiomechanicsDrawItems } from "../objetos/mano-biomecanica/mano-mesh-builder.mjs";
import {
  VFX_HIGHLIGHT_STYLES,
  resolveAnatomyInspectorCard,
  applySelectionVfxToDrawItems,
} from "../objetos/mano-biomecanica/inspector-y-vfx-mano.mjs";

const rootDir = path.resolve(process.cwd());
const fcoBinPath = path.join(rootDir, "objetos", "mano-biomecanica", "assets", "fco-hand.bin");
const parsedFco = parseFcoHandBinary(fs.readFileSync(fcoBinPath));

function angleBetweenDeg(a, b, c) {
  const v1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v2 = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
  const l1 = Math.hypot(v1[0], v1[1], v1[2]);
  const l2 = Math.hypot(v2[0], v2[1], v2[2]);
  const cos = Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2]) / (l1 * l2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

test("M-PRO-31: PIP (IF media) y DIP (IF distal) enderezan a ~0° en mano abierta y flexionan sin NaN hasta 105°/80°", () => {
  assert.equal(FCO_REST_PREFLEX_PIP_DEG.length, 5);
  assert.equal(FCO_REST_PREFLEX_DIP_DEG.length, 5);

  const straightJoints = createNeutralHandJoints({
    sorlCoupling: false,
    index: { mcpFlex: 0, mcpAbd: 0, pipFlex: 0, dipFlex: 0 },
    middle: { mcpFlex: 0, mcpAbd: 0, pipFlex: 0, dipFlex: 0 },
    ring: { mcpFlex: 0, mcpAbd: 0, pipFlex: 0, dipFlex: 0 },
    pinky: { mcpFlex: 0, mcpAbd: 0, pipFlex: 0, dipFlex: 0 },
  });
  const fkStraight = solveIsolatedArmHandFK(straightJoints);
  const skStraight = computeFcoInternalSkeleton(fkStraight, { handedness: "right" });

  // Con la compensación procedural de pre-flexión, PIP y DIP en 0° deben quedar prácticamente rectos (< 5°)
  for (const f of skStraight.fingers) {
    if (f.id === "thumb") continue;
    const pipBend = angleBetweenDeg(f.joints[1], f.joints[2], f.joints[3]);
    const dipBend = angleBetweenDeg(f.joints[2], f.joints[3], f.joints[4]);
    assert.ok(pipBend < 6, `${f.id} PIP recto esperado <6°, got ${pipBend.toFixed(1)}°`);
    assert.ok(dipBend < 6, `${f.id} DIP recto esperado <6°, got ${dipBend.toFixed(1)}°`);
  }

  // Flexión profunda PIP=105°, DIP=80° con piel FCO sin NaN
  const deepJoints = createNeutralHandJoints({
    sorlCoupling: false,
    index: { mcpFlex: 90, mcpAbd: 12, pipFlex: 105, dipFlex: 80 },
    middle: { mcpFlex: 90, mcpAbd: 0, pipFlex: 105, dipFlex: 80 },
    ring: { mcpFlex: 90, mcpAbd: -10, pipFlex: 105, dipFlex: 80 },
    pinky: { mcpFlex: 90, mcpAbd: -15, pipFlex: 105, dipFlex: 80 },
  });
  const fkDeep = solveIsolatedArmHandFK(deepJoints);
  const skinInst = createFcoHandSkinInstance(parsedFco);
  const meshDeep = skinInst.updatePose(fkDeep, { handedness: "right" });
  for (let i = 0; i < meshDeep.positions.length; i += 31) {
    assert.ok(Number.isFinite(meshDeep.positions[i]), "Posición FCO debe ser finita en flexión profunda");
  }
});

test("M-PRO-32: Movimientos globales Abrir/Cerrar, Abducción/Aducción y Flexión/Extensión (all/mcp/if)", () => {
  const base = createNeutralHandJoints();

  const open0 = applyHandOpenClose(base, 0);
  const fist100 = applyHandOpenClose(base, 100);
  assert.ok(open0.index.pipFlex === 0 && open0.middle.dipFlex === 0, "Abrir 0% deja PIP/DIP en 0°");
  assert.ok(fist100.index.pipFlex >= 95 && fist100.pinky.mcpFlex >= 88, "Puño 100% flexiona todos los dedos");
  assert.ok(fist100.palmarArch > open0.palmarArch, "Puño cierra el arco palmar");

  const spread = applyFingerAbductionAdduction(base, 100);
  const adduct = applyFingerAbductionAdduction(base, -100);
  assert.ok(spread.index.mcpAbd > 12 && spread.pinky.mcpAbd < -12, "Abducción +100% separa D2 radial y D5 cubital");
  assert.ok(adduct.index.mcpAbd < 0 && adduct.pinky.mcpAbd > 5, "Aducción -100% junta dedos hacia D3");

  const ifOnly = applyAllFingersFlexExt(open0, 100, "if");
  assert.equal(ifOnly.index.mcpFlex, open0.index.mcpFlex, "Cadena 'if' no altera MCP");
  assert.ok(ifOnly.index.pipFlex >= 100 && ifOnly.index.dipFlex >= 75, "Cadena 'if' flexiona PIP y DIP completos");

  const mcpExt = applyAllFingersFlexExt(base, -100, "mcp");
  assert.ok(mcpExt.index.mcpFlex <= -20 && mcpExt.ring.mcpFlex <= -20, "Extensión global MCP alcanza -22°");
});

test("M-PRO-33: Red vascular (arterias + venas) y nerviosa articulada de mano/muñeca/antebrazo", () => {
  assert.equal(NETTER_VASCULAR_NERVE_CATALOG.length, 11);
  const fk = solveIsolatedArmHandFK(createNeutralHandJoints());
  const sk = computeFcoInternalSkeleton(fk, { handedness: "right" });

  const items = buildNetterHandVesselsAndNerves(fk, {
    layers: { vessels: true, nerves: true },
    fcoSkel: sk,
    showArm: true,
  });
  assert.equal(items.length, 11, "Debe generar 8 piezas vasculares + 3 nervios principales");
  for (const it of items) {
    assert.ok(it.pickId && it.label, `Pieza ${it.id} debe ser identificable`);
    assert.ok(it.mesh.positions.length > 30 && it.mesh.indices.length > 30, `Malla ${it.id} válida`);
    for (let i = 0; i < it.mesh.positions.length; i += 17) {
      assert.ok(Number.isFinite(it.mesh.positions[i]), `Coordenada finita en ${it.id}`);
    }
  }

  // Integrado dentro de buildHandBiomechanicsDrawItems
  const fullItems = buildHandBiomechanicsDrawItems(fk, {
    layers: { bones: true, joints: true, ligaments: true, tendons: true, muscles: true, vessels: true, nerves: true, skin: false },
    fcoSkel: sk,
    showArm: true,
  });
  assert.ok(fullItems.some((x) => x.id === "hand_artery_palmar_arch_superficial"), "Incluye arco palmar superficial");
  assert.ok(fullItems.some((x) => x.id === "hand_vein_dorsal_arch"), "Incluye arco venoso dorsal");
  assert.ok(fullItems.some((x) => x.id === "hand_nerve_median"), "Incluye nervio mediano");
});

test("M-PRO-34 / M-PRO-35: Inspector anatómico emergente y realce VFX gamer (4 estilos)", () => {
  assert.deepEqual(Object.keys(VFX_HIGHLIGHT_STYLES), ["ragnarok", "persona", "cyber_hit", "clinico"]);

  const cardArt = resolveAnatomyInspectorCard("hand_artery_radial", "Arteria radial");
  assert.match(cardArt.title, /Arteria radial/i);
  assert.match(cardArt.netterPlate, /449/);
  assert.ok(cardArt.biomechanics.length > 20);

  const cardNerve = resolveAnatomyInspectorCard("hand_nerve_median", "Nervio mediano");
  assert.match(cardNerve.clinicalNote, /Keir 2007/i);

  const mockItems = [
    { id: "hand_artery_radial", pickId: "hand_artery_radial", color: [0.85, 0.16, 0.2], opacity: 1.0 },
    { id: "hand_vein_cephalic", pickId: "hand_vein_cephalic", color: [0.18, 0.44, 0.8], opacity: 1.0 },
  ];

  for (const styleId of ["ragnarok", "persona", "cyber_hit", "clinico"]) {
    const out = applySelectionVfxToDrawItems(mockItems, "hand_artery_radial", styleId, 0.4, { isolateMode: true });
    assert.ok(out[0].emissive > 0.15, `${styleId} debe aplicar emissive al seleccionado`);
    assert.ok(out[0].highlight > 0.4, `${styleId} debe aplicar highlight al seleccionado`);
    assert.ok(Array.isArray(out[0].outlineColor) && out[0].outlineColor.length === 3, `${styleId} asigna outlineColor`);
    assert.ok(out[1].opacity <= 0.25, `${styleId} atenúa no seleccionados en modo aislar`);
  }
});

test("Contrato DOM de Estudio 3D para M-PRO-31..35", () => {
  const html = fs.readFileSync(path.join(rootDir, "laboratorio-basico", "index.html"), "utf8");
  for (const id of [
    "panel-hand-global-motions",
    "sl-hand-open-close",
    "sl-hand-abd-add",
    "sl-hand-all-flex",
    "chk-layer-vessels",
    "chk-layer-nerves",
    "chk-inspector-popup",
    "anatomy-inspector-popup",
    "vfx-ping-layer",
  ]) {
    assert.ok(html.includes(`id="${id}"`), `index.html debe incluir #${id}`);
  }
});

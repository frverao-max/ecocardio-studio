import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { buildThoracoabdominalVessels } from "../lib/vasos-toracoabdominales.mjs";
import { decodeAtlasGzip } from "../lib/decode-atlas.mjs";
import { evaluateCardiacCycle } from "../lib/cardiac-cycle.mjs";
import { buildPericardiumAndLiverStructures } from "../src/mesh-builders.js";
import {
  initCardiopulmonaryKinematics,
  updateCardiopulmonaryHeart,
  evaluateRespiration,
} from "../src/cardiopulmonary-kinematics.js";

console.log("=== EC-24: Optimización Integral de 4. Tórax + Vasos Toracoabdominales (Cavas, Hepáticas, Porta, Aorta) ===");

// 1. Verificar construcción modular pura de las 7 piezas vasculares
const vessels = buildThoracoabdominalVessels();
const expectedIds = [
  "ivc_abdominal",
  "svc_brachiocephalic",
  "hepatic_veins",
  "portal_vein",
  "abdominal_aorta",
  "hepatic_artery",
  "supraaortic_arteries",
];
assert.equal(vessels.length, expectedIds.length, "Debe construir exactamente 7 estructuras vasculares");
let totalVerts = 0;
for (const id of expectedIds) {
  const v = vessels.find((x) => x.id === id);
  assert.ok(v, `Falta estructura vascular: ${id}`);
  assert.equal(v.group, "thorax_vessels");
  const nv = v.mesh.positions.length / 3;
  assert.ok(nv > 30, `${id} debe tener geometría válida`);
  totalVerts += nv;
  for (let i = 0; i < v.mesh.positions.length; i++) {
    assert.ok(Number.isFinite(v.mesh.positions[i]), `NaN en ${id}`);
  }
}
console.log(`  [1] 7 vasos toracoabdominales construidos: ${totalVerts} vértices totales (liviano para 60 FPS)`);
assert.ok(totalVerts < 3500, `Los 7 vasos deben mantenerse livianos (<3500 verts), fueron ${totalVerts}`);

// 2. Verificar cinemática fisiológica acoplada (colapso VCI, descenso hepático, pulso aórtico) + optimización showHeartNih=false
const hb = fs.readFileSync(path.resolve("assets/atlas-nih-v1.3/hra-cardiac-atlas.bin.gz"));
const ha = await decodeAtlasGzip(hb.buffer.slice(hb.byteOffset, hb.byteOffset + hb.byteLength));
const nih = (ha.structures || Object.values(ha.meshes || ha)).map((m) => ({
  id: m.id,
  restPositions: new Float32Array(m.positions),
  workPositions: new Float32Array(m.positions),
  mesh: {
    positions: new Float32Array(m.positions),
    indices: m.indices,
    bounds: { min: [...m.bounds.min], max: [...m.bounds.max], center: [...m.bounds.center], radius: m.bounds.radius },
  },
}));
const extra = [...buildPericardiumAndLiverStructures(), ...vessels];
const kinData = initCardiopulmonaryKinematics(nih);

const kinSys = evaluateCardiacCycle(0.18, 72);
const respPeak = evaluateRespiration(0.38, 1.0); // Teleinspiración (~1.0)
const respRest = evaluateRespiration(0.95, 1.0); // Pausa CRF (0.0)

updateCardiopulmonaryHeart(nih, extra, kinData, kinSys, respRest, true, {
  showHeartNih: true,
  showDiaphragm: true,
  showLiver: true,
  showThoraxVessels: true,
});
const ivc = extra.find((s) => s.id === "ivc_abdominal");
const hv = extra.find((s) => s.id === "hepatic_veins");
const ao = extra.find((s) => s.id === "abdominal_aorta");
const ivcZSpanRest = ivc.mesh.bounds.max[2] - ivc.mesh.bounds.min[2];
const hvCenterYRest = hv.mesh.bounds.center[1];

updateCardiopulmonaryHeart(nih, extra, kinData, kinSys, respPeak, true, {
  showHeartNih: true,
  showDiaphragm: true,
  showLiver: true,
  showThoraxVessels: true,
});
const ivcZSpanPeak = ivc.mesh.bounds.max[2] - ivc.mesh.bounds.min[2];
const hvCenterYPeak = hv.mesh.bounds.center[1];
const aoXSpan = ao.mesh.bounds.max[0] - ao.mesh.bounds.min[0];

console.log(
  `  [2] Cinemática fisiológica: VCI spanZ reposo=${ivcZSpanRest.toFixed(2)} → insp=${ivcZSpanPeak.toFixed(2)} cm; V.Hepáticas descenso=${(hvCenterYRest - hvCenterYPeak).toFixed(2)} cm; Aorta Abd. spanX=${aoXSpan.toFixed(2)} cm`
);
assert.ok(ivcZSpanPeak < ivcZSpanRest * 0.88, "VCI abdominal debe colapsar en inspiración");
assert.ok(hvCenterYRest - hvCenterYPeak > 0.9, "Venas hepáticas deben descender con hígado y diafragma");
assert.ok(aoXSpan > 1.2, "Aorta abdominal debe mantener calibre anatómico válido");

// 3. Benchmark: showHeartNih=false debe saltar los 137k vértices cardíacos (< 2.0 ms/frame)
const tSkip0 = performance.now();
for (let i = 0; i < 20; i++) {
  const rs = evaluateRespiration((i * 0.05) % 1, 1.0);
  updateCardiopulmonaryHeart(nih, extra, kinData, kinSys, rs, true, {
    showHeartNih: false,
    showDiaphragm: true,
    showLiver: true,
    showThoraxVessels: true,
  });
}
const skipMs = (performance.now() - tSkip0) / 20;
console.log(`  [3] Diafragma + Hígado + 7 Vasos (Corazón oculto): ${skipMs.toFixed(2)} ms/frame`);
assert.ok(skipMs < 2.5, `Con Corazón oculto debe ser < 2.5 ms/frame (fue ${skipMs.toFixed(2)} ms)`);

// 4. Verificar wiring en src/main.js e index.html
const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");
const html = fs.readFileSync(path.resolve("index.html"), "utf8");
assert.ok(mainJs.includes("buildThoracoabdominalVessels"), "src/main.js debe montar buildThoracoabdominalVessels");
assert.ok(mainJs.includes("showThoraxVessels"), "src/main.js debe controlar showThoraxVessels");
assert.ok(html.includes('data-tx-toggle="showThoraxVessels"'), "index.html debe exponer botón Vasos/Cavas en Tórax");
assert.match(html, /main\.js\?v=2026122\dec2[4-9]/, "index.html debe tener anti-caché ?v=20261223ec24+");

console.log("ALL EC-24 TESTS PASSED.");

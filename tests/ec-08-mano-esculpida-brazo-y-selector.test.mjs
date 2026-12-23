/**
 * Pruebas EC-08 · Mano distal anatómica esculpida (`fco-hand.bin`) en `3. Brazo`
 * y selector visible de Mano Izquierda / Mano Derecha en la barra superior.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createEcoCorazonHandBridge } from "../objetos/mano-biomecanica/eco-corazon-hand-bridge.mjs";
import { computeSignedVolume, parseFcoHandBinary } from "../objetos/mano-biomecanica/fco-hand-skin.mjs";

test("EC-08 a: buildPatientRightHandMesh genera mano esculpida (29.489 vértices) en supinación acoplada a muñeca", () => {
  const binPath = path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin");
  const buf = fs.readFileSync(binPath);
  const parsed = parseFcoHandBinary(buf);
  const bridge = createEcoCorazonHandBridge();
  bridge.loadFcoArrayBuffer(buf);

  const mesh = bridge.buildPatientRightHandMesh();
  assert.ok(mesh, "Debe generar la malla esculpida del paciente");
  assert.equal(mesh.positions.length, 29489 * 3, "Debe tener los 29.489 vértices de fco-hand.bin");
  assert.equal(mesh.normals.length, 29489 * 3, "Debe tener normales válidas para cada vértice");
  assert.ok(mesh.indices.length > 100000, "Debe conservar la triangulación completa");

  let minY = Infinity, maxY = -Infinity, maxZ = -Infinity;
  const regSum = new Map();
  for (let i = 0; i < parsed.regions.length; i++) {
    const x = mesh.positions[i * 3], y = mesh.positions[i * 3 + 1], z = mesh.positions[i * 3 + 2];
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), "Sin NaN en vértices");
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
    const r = parsed.regions[i];
    const acc = regSum.get(r) || [0, 0, 0, 0];
    acc[0] += x; acc[1] += y; acc[2] += z; acc[3] += 1;
    regSum.set(r, acc);
  }
  const avg = (r) => {
    const a = regSum.get(r);
    return [a[0] / a[3], a[1] / a[3], a[2] / a[3]];
  };
  const thumb = avg(0);
  const index = avg(1);
  const pinky = avg(4);
  const wrist = avg(6);

  // Supinación anatómica en brazo derecho:
  assert.ok(maxY > -13.0 && maxY < -8.0, `Puño de muñeca debe solaparse con antebrazo (maxY=${maxY.toFixed(2)})`);
  assert.ok(minY < -24.0 && minY > -36.0, `Dedos deben extenderse distalmente hacia -Y (minY=${minY.toFixed(2)})`);
  assert.ok(thumb[0] < index[0] && index[0] < 0 && pinky[0] > 2.0, `Pulgar (-X radial) < Índice < 0 < Meñique (+X ulnar): ${thumb[0].toFixed(2)}, ${index[0].toFixed(2)}, ${pinky[0].toFixed(2)}`);
  assert.ok(thumb[2] > index[2] && maxZ > 4.5, `Palma y pulgar deben proyectarse hacia +Z anterior (thumbZ=${thumb[2].toFixed(2)})`);
  assert.ok(Math.abs(wrist[0]) < 0.8 && Math.abs(wrist[1] + 12.55) < 1.5, `Muñeca centrada al antebrazo (${wrist.map((v) => v.toFixed(2)).join(", ")})`);
  // EC-11 + EC-13: Uñas dorsales reales 1:1 extraídas de fco-hand.bin (D1–D5, >1000 vértices reales) + respuesta procedural armAdiposeMm
  assert.ok(mesh.nailsMesh && mesh.nailsMesh.positions.length > 1000 * 3, "Debe extraer las 5 uñas reales 1:1 de fco-hand.bin");
  const meshAdip = bridge.buildPatientRightHandMesh({ armAdiposeMm: 4 });
  assert.ok(meshAdip.bounds.max[0] > mesh.bounds.max[0] + 0.15, "Empalme procedural debe responder a armAdiposeMm");
  // Volumen positivo (normales exteriores intactas, sin reflexión invertida)
  const vol = computeSignedVolume(mesh.positions, mesh.indices);
  assert.ok(vol > 100, `Volumen con signo debe ser positivo (vol=${vol.toFixed(1)} cm³)`);
});

test("EC-08 b: selector visible Mano Izq / Der en topbar y wiring completo en index.html y src/main.js", () => {
  const html = fs.readFileSync(path.resolve("index.html"), "utf8");
  const css = fs.readFileSync(path.resolve("styles.css"), "utf8");
  const mainJs = fs.readFileSync(path.resolve("src/main.js"), "utf8");

  assert.ok(html.includes('class="top-hand-switches"'), "index.html debe incluir .top-hand-switches en la barra superior");
  assert.ok(html.includes('id="top-hand-left"') && html.includes('data-hand-side="left"'), "Botón Mano Izquierda visible en topbar");
  assert.ok(html.includes('id="top-hand-right"') && html.includes('data-hand-side="right"'), "Botón Mano Derecha visible en topbar");
  assert.ok(css.includes(".top-hand-switches"), "styles.css debe estilizar .top-hand-switches");
  assert.ok(mainJs.includes("buildPatientRightHandMesh"), "src/main.js debe montar la mano esculpida en 3. Brazo");
  assert.ok(mainJs.includes('$("#top-hand-left")') || mainJs.includes('$("top-hand-left")'), "src/main.js debe sincronizar #top-hand-left");
  assert.ok(html.includes('id="card-hand-quick"'), "Debe existir la tarjeta rápida Mano arriba del panel izquierdo");
  assert.ok(html.includes("Mano Derecha") && html.includes("Mano Izquierda"), "Botones con nombre completo Mano Derecha / Mano Izquierda igual a Estudio 3D");
  assert.match(html, /\.\/styles\.css\?v=2026122\d(?:ec\d+|mpro\d+)/, "index.html debe cargar styles.css actualizado");
  assert.match(html, /\.\/src\/main\.js\?v=2026122\d(?:ec\d+|mpro\d+)/, "index.html debe cargar src/main.js actualizado");
});

test("EC-10: Mano Izquierda del operador entra desde abajo-izquierda (-X, -Y) en espejo sagital exacto de Mano Derecha (+X, -Y)", () => {
  const binPath = path.resolve("objetos/mano-biomecanica/assets/fco-hand.bin");
  const buf = fs.readFileSync(binPath);
  const bridge = createEcoCorazonHandBridge();
  bridge.loadFcoArrayBuffer(buf);

  // Pose frontal estándar sobre paciente acostado: markDir = -X (Notch a izquierda pantalla), planeNormal = +Y (cabeza), beamDir = -Z
  const worldPose = {
    origin: [0, 0, 5.5],
    beamDir: [0, 0, -1],
    markDir: [-1, 0, 0],
    planeNormal: [0, 1, 0],
  };

  const rightItems = bridge.buildDrawItems({ worldPose, probeType: "linear", handedness: "right", handMode: "solid" });
  const skinR = rightItems.find((it) => it.id === "hand_fco_skin");
  assert.ok(skinR, "Mano Derecha debe generar hand_fco_skin");
  const cR = [...skinR.mesh.bounds.center];

  const leftItems = bridge.buildDrawItems({ worldPose, probeType: "linear", handedness: "left", handMode: "solid" });
  const skinL = leftItems.find((it) => it.id === "hand_fco_skin");
  assert.ok(skinL, "Mano Izquierda debe generar hand_fco_skin");
  const cL = [...skinL.mesh.bounds.center];
  assert.ok(cR[0] > 0.5 && cR[1] < -0.5, `Mano Derecha debe estar en abajo-derecha (+X, -Y), got [${cR.map((v) => v.toFixed(2))}]`);
  assert.ok(cL[0] < -0.5 && cL[1] < -0.5, `Mano Izquierda debe estar en abajo-izquierda (-X, -Y), got [${cL.map((v) => v.toFixed(2))}]`);
  assert.ok(Math.abs(cR[0] + cL[0]) < 0.25, `Simetría izquierda-derecha exacta en X (cR.x=${cR[0].toFixed(2)}, cL.x=${cL[0].toFixed(2)})`);
  assert.ok(Math.abs(cR[1] - cL[1]) < 0.25, `Misma posición anteroposterior/inferior Y hacia el operador (cR.y=${cR[1].toFixed(2)}, cL.y=${cL[1].toFixed(2)})`);
});

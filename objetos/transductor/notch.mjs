/**
 * Marcador de Orientación (Notch) y Convención de Pantalla 2D (`objetos/transductor/notch.mjs`).
 *
 * Pieza F1-T06 · CERO dependencias de DOM, Canvas ni WebGL. 100% verificable en Node.
 *
 * Funciones principales:
 *   - `notchWorldDir(pose)` → siempre `+markDir` de la pose (copia inmutable).
 *   - `notchScreenSide(spec, convencion)` → `"left"` | `"right"` según convención clínica:
 *       * cardiológica → `"right"` (Anstey et al., 2026, PMC12865264; Goyal et al., 2021, PMC8675608)
 *       * radiológica / general → `"left"` (Anstey et al., 2026, PMC12865264)
 *       * sin convención explícita → `spec.defaultMarkerSide`
 *   - `lateralToScreenX(lateralCm, spec, convencion, anchoPantallaPx, opts)` → coordenada X
 *     horizontal en pantalla de modo que `+lateralCm` (lado del notch) aparezca siempre
 *     del lado del marcador en pantalla.
 */

import {
  dot3,
  add3,
  sub3,
  scale3,
  cross3,
  norm3,
} from "../../superficies-base/surface-contract.mjs?v=20261220p";
import { computeBounds, computeVertexNormals } from "../../lib/decode-atlas.mjs?v=20261220p";
import { getFieldOfViewHalfWidthCm } from "./plano-corte.mjs?v=20261220p";

export const SCREEN_CONVENTIONS = Object.freeze({
  CARDIOLOGICA: "cardiologica",
  RADIOLOGICA: "radiologica",
});

/**
 * Dirección 3D del marcador físico (notch) en coordenadas de mundo.
 * Siempre coincide con `+markDir` de la pose entregada por `solveTransducerOnSurface`.
 * @param {{ markDir: number[] }} pose
 * @returns {number[]}
 */
export function notchWorldDir(pose) {
  return [pose.markDir[0], pose.markDir[1], pose.markDir[2]];
}

/**
 * Determina el lado de la pantalla donde se ubica el marcador de orientación.
 * @param {object} spec - Especificación de sonda (`PROBE_SPECS`)
 * @param {string} [convencion] - `"cardiologica"` | `"radiologica"` (o alias `"cardio"`, `"radio"`, `"general"`, `"left"`, `"right"`, `"auto"`)
 * @returns {"left" | "right"}
 */
export function notchScreenSide(spec, convencion) {
  if (typeof convencion === "string") {
    const key = convencion.trim().toLowerCase();
    if (
      key === "cardiologica" ||
      key === "cardiológica" ||
      key === "cardiology" ||
      key === "cardiac" ||
      key === "cardio" ||
      key === "right"
    ) {
      return "right";
    }
    if (
      key === "radiologica" ||
      key === "radiológica" ||
      key === "radiology" ||
      key === "general" ||
      key === "radio" ||
      key === "left"
    ) {
      return "left";
    }
  }
  return spec?.defaultMarkerSide === "right" ? "right" : "left";
}

/**
 * Convierte una posición lateral en el plano de corte (`lateralCm`, positiva hacia `+markDir` / notch)
 * en coordenada horizontal en píxeles de pantalla (`[0, anchoPantallaPx]`), respetando la convención.
 *
 * @param {number} lateralCm
 * @param {object} spec
 * @param {string} [convencion]
 * @param {number} anchoPantallaPx
 * @param {object} [opts]
 * @param {number} [opts.halfSpanCm] - Semi-ancho lateral de referencia (cm)
 * @param {number} [opts.depthCm] - Profundidad usada para calcular el semi-ancho si no se pasa `halfSpanCm`
 * @returns {number}
 */
export function lateralToScreenX(lateralCm, spec, convencion, anchoPantallaPx, opts = {}) {
  const side = notchScreenSide(spec, convencion);
  const sign = side === "right" ? 1 : -1;
  const halfSpanCm = Math.max(
    1e-6,
    opts.halfSpanCm ?? getFieldOfViewHalfWidthCm(spec, opts.depthCm ?? spec?.defaultDepthCm ?? 6.5)
  );
  const halfPx = anchoPantallaPx * 0.5;
  return halfPx + sign * (lateralCm / halfSpanCm) * halfPx;
}

/**
 * Construye una flecha ámbar plana sobre la superficie indicando la proyección tangencial
 * del notch (`+markDir`), visible desde ambos lados y sin modificar `cinematica-se3.mjs`.
 *
 * @param {object} contactPacket - Salida de `solveTransducerOnSurface`
 * @param {object} [opts]
 * @param {number} [opts.lengthCm=4.6]
 * @param {number} [opts.liftCm=0.08]
 * @returns {Array<object>}
 */
export function buildNotchSurfaceArrowDrawItems(contactPacket, opts = {}) {
  if (!contactPacket?.pose || !contactPacket?.surfaceSample) return [];

  const lengthCm = opts.lengthCm ?? 4.6;
  const liftCm = opts.liftCm ?? 0.08;
  const nSurf = norm3(contactPacket.surfaceSample.normal);
  const markDir = notchWorldDir(contactPacket.pose);

  // Proyectar +markDir sobre el plano tangente de la superficie
  let tangent = sub3(markDir, scale3(nSurf, dot3(markDir, nSurf)));
  const tLen = Math.hypot(tangent[0], tangent[1], tangent[2]);
  if (tLen < 1e-4) {
    // Fallback si markDir fuese casi colineal con la normal
    tangent = norm3(cross3(nSurf, [0, 1, 0]));
  } else {
    tangent = [tangent[0] / tLen, tangent[1] / tLen, tangent[2] / tLen];
  }
  const side = norm3(cross3(nSurf, tangent));

  const start = add3(contactPacket.surfaceSample.point, scale3(nSurf, liftCm));
  const shaftEndLen = Math.max(0.8, lengthCm - 1.15);
  const shaftHalfW = 0.20;
  const headHalfW = 0.58;

  const p0 = add3(start, scale3(side, -shaftHalfW));
  const p1 = add3(start, scale3(side, shaftHalfW));
  const p2 = add3(add3(start, scale3(tangent, shaftEndLen)), scale3(side, shaftHalfW));
  const p3 = add3(add3(start, scale3(tangent, shaftEndLen)), scale3(side, -shaftHalfW));

  const h0 = add3(add3(start, scale3(tangent, shaftEndLen)), scale3(side, -headHalfW));
  const h1 = add3(add3(start, scale3(tangent, shaftEndLen)), scale3(side, headHalfW));
  const tip = add3(start, scale3(tangent, lengthCm));

  const pos = [];
  const idx = [];
  let base = 0;

  const pushDoubleQuad = (a, b, c, d) => {
    pos.push(...a, ...b, ...c, ...d);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    base += 4;
  };
  const pushDoubleTri = (a, b, c) => {
    pos.push(...a, ...b, ...c);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 1);
    base += 3;
  };

  pushDoubleQuad(p0, p1, p2, p3);
  pushDoubleTri(h0, h1, tip);

  // Pequeño pedestal vertical fino en el punto de inicio para resaltar la dirección desde ángulos rasantes
  const positions = new Float32Array(pos);
  const indices = new Uint32Array(idx);

  return [
    {
      id: "notch_surface_arrow",
      pickId: "probe_notch",
      label: "Dirección del Notch en superficie (+markDir)",
      mesh: {
        positions,
        indices,
        normals: computeVertexNormals(positions, indices),
        bounds: computeBounds(positions),
        ephemeral: true,
      },
      color3D: [0.98, 0.72, 0.14],
      opacity: 0.96,
      emissive: 0.75,
      noOutline: true,
      visible: true,
      shininess: 22,
      priority: 5.5,
    },
  ];
}

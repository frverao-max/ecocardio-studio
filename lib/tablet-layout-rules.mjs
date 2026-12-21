/**
 * Motor puro de ergonomía y zonas anti-colisión para Tablet (`lib/tablet-layout-rules.mjs` · TAB-01).
 *
 * CERO dependencias de DOM o navegador.
 * Define los estándares ergonómicos táctiles (Apple HIG 44 pt / W3C WCAG 2.2 AAA 44×44 px /
 * Android Material 48 dp), verifica solapamientos AABB entre regiones flotantes y calcula
 * la disposición libre de colisiones para Galaxy Tab en horizontal (1138×640, 1024×600)
 * y vertical (800×1120).
 */

export const TABLET_ERGONOMIC_STANDARDS = Object.freeze({
  /** W3C WCAG 2.2 SC 2.5.5 (AAA) & Apple HIG: objetivo táctil primario recomendado (px CSS). */
  RECOMMENDED_TOUCH_TARGET_PX: 44,
  /** Umbral mínimo compacto para controles secundarios en HUD horizontal corto (<=660 px alto). */
  COMPACT_TOUCH_TARGET_PX: 38,
  /** Margen de seguridad mínimo entre regiones flotantes (px CSS). */
  SAFE_GAP_PX: 6,
});

export const TABLET_VIEWPORTS = Object.freeze({
  galaxyTabLandscape: Object.freeze({ id: "landscape", width: 1138, height: 640 }),
  galaxyTabCompactLandscape: Object.freeze({ id: "compact-landscape", width: 1024, height: 600 }),
  galaxyTabPortrait: Object.freeze({ id: "portrait", width: 800, height: 1120 }),
});

/**
 * Calcula el área de solapamiento (px²) entre dos rectángulos `{ x, y, width, height }`.
 * @param {{x:number,y:number,width:number,height:number}} a
 * @param {{x:number,y:number,width:number,height:number}} b
 * @param {number} [tolerancePx=0]
 * @returns {number}
 */
export function overlapArea(a, b, tolerancePx = 0) {
  if (!a || !b || a.width <= 0 || a.height <= 0 || b.width <= 0 || b.height <= 0) return 0;
  const xOverlap = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) - tolerancePx;
  const yOverlap = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) - tolerancePx;
  if (xOverlap <= 0 || yOverlap <= 0) return 0;
  return xOverlap * yOverlap;
}

/**
 * Determina si dos rectángulos se solapan por encima de una tolerancia.
 */
export function rectsOverlap(a, b, tolerancePx = 0) {
  return overlapArea(a, b, tolerancePx) > 0;
}

/**
 * Calcula la geometría esperada (modelo de referencia CSS) de las regiones flotantes
 * de la app principal en un viewport de tablet dado.
 *
 * @param {{width:number, height:number}} viewport
 * @param {{padLayout?:"bottom"|"left"|"right", spenOpen?:boolean}} [opts]
 */
export function computeTabletZones(viewport, opts = {}) {
  const w = viewport.width;
  const h = viewport.height;
  const padLayout = opts.padLayout || "bottom";
  const spenOpen = Boolean(opts.spenOpen);
  const isPortrait = w <= 900;
  const isShort = h <= 660;

  // Topbar: 1 fila en horizontal (46px), 2 filas limpias en vertical (<= 90px con 4 botones en grid 4 cols)
  const topbarH = isPortrait ? 88 : 46;
  const stageH = h - topbarH;

  const topbar = { x: 0, y: 0, width: w, height: topbarH };

  // Bottom 1-line inspector
  const hudBottomH = 34;
  const hudBottomY = stageH - 8 - hudBottomH;
  const blenderW = isPortrait ? 174 : 182;
  const blenderH = isPortrait ? 166 : isShort ? 158 : 168;
  const blenderNav = {
    x: w - 10 - blenderW,
    y: stageH - 10 - blenderH,
    width: blenderW,
    height: blenderH,
  };

  // Left floating icon rail:
  // - En horizontal: centrado verticalmente a la izquierda (x:10, w:54, h:206)
  // - En vertical: anclado arriba-izquierda (y:10, w:46, h:172) para liberar completamente
  //   el cuadrante inferior izquierdo donde viven .touch-dock (bottom y left-thumb)!
  const dockRail = isPortrait
    ? { x: 8, y: 10, width: 46, height: 172 }
    : { x: 10, y: Math.round((stageH - 206) / 2), width: 54, height: 206 };

  // Stage HUD Top (despejado del rail izquierdo)
  const hudTopX = isPortrait ? 62 : 72;
  const stageHudTop = {
    x: hudTopX,
    y: 10,
    width: Math.min(w - hudTopX - 10, 820),
    height: isPortrait ? 78 : 64,
  };

  // Stage HUD Bottom (despejado de blender-nav-cluster a la derecha)
  const hudBottomX = isPortrait ? 8 : 72;
  const hudBottomRight = blenderNav.x - 10;
  const stageHudBottom = {
    x: hudBottomX,
    y: hudBottomY,
    width: Math.max(160, hudBottomRight - hudBottomX),
    height: hudBottomH,
  };

  // Touch Dock según layout ("bottom" | "left" | "right")
  let touchDock;
  if (padLayout === "bottom") {
    const dockH = isPortrait ? 104 : 84;
    const dockX = isPortrait ? 10 : 72;
    const dockW = Math.min(isPortrait ? w - blenderW - 30 : 590, w - dockX - blenderW - 22);
    touchDock = {
      x: dockX,
      y: stageHudBottom.y - 8 - dockH,
      width: dockW,
      height: dockH,
    };
  } else if (padLayout === "left") {
    // Pulgar izquierdo: se eleva sobre stageHudBottom y evita dockRail
    const dockW = 146;
    const dockH = 344;
    touchDock = {
      x: isPortrait ? 10 : 72,
      y: stageHudBottom.y - 8 - dockH,
      width: dockW,
      height: dockH,
    };
  } else {
    // Pulgar derecho: despejado encima de blender-nav-cluster (bottom >= blenderH + 22)
    const dockW = 146;
    const dockH = 344;
    touchDock = {
      x: w - 12 - dockW,
      y: blenderNav.y - 12 - dockH,
      width: dockW,
      height: dockH,
    };
  }

  // S-Pen Console (posición fixed en viewport, convertida a coords del stage para comprobar colisión)
  // Anclada arriba a la derecha (right: 12px, top: topbarH + 10px) para NO tapar dock-icon-rail ni touch-dock!
  const spenConsole = spenOpen
    ? {
        x: w - 12 - 244,
        y: 10,
        width: 244,
        height: 360,
      }
    : null;

  return {
    topbar,
    dockRail,
    stageHudTop,
    touchDock,
    blenderNav,
    stageHudBottom,
    spenConsole,
  };
}

/**
 * Audita un conjunto de rectángulos nombrados contra una lista de pares que NO pueden solaparse,
 * y una lista de objetivos táctiles contra un mínimo de píxeles.
 *
 * @param {Record<string, {x:number,y:number,width:number,height:number}|null>} rects
 * @param {Array<[string, string]>} forbiddenPairs
 * @param {Array<{name:string, width:number, height:number, minPx?:number}>} [touchTargets]
 */
export function auditTabletRects(rects, forbiddenPairs, touchTargets = []) {
  const collisions = [];
  for (const [aName, bName] of forbiddenPairs) {
    const a = rects[aName];
    const b = rects[bName];
    if (!a || !b) continue;
    const area = overlapArea(a, b, 0.5);
    if (area > 0) {
      collisions.push({ a: aName, b: bName, areaPx2: Math.round(area) });
    }
  }

  const undersizedTargets = [];
  for (const t of touchTargets) {
    const minPx = t.minPx ?? TABLET_ERGONOMIC_STANDARDS.COMPACT_TOUCH_TARGET_PX;
    if (t.width < minPx || t.height < minPx) {
      undersizedTargets.push({
        name: t.name,
        width: t.width,
        height: t.height,
        minPx,
      });
    }
  }

  return {
    ok: collisions.length === 0 && undersizedTargets.length === 0,
    collisions,
    undersizedTargets,
  };
}

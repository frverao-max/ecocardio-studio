/**
 * Floating, collapsible, draggable, and resizable Ultrasound Monitor Window controller.
 * Responsive across Desktop, Samsung Galaxy Tab (Landscape & Portrait), and Split-Screen viewports.
 */

export function initFloatingMonitor({
  windowEl,
  headerEl,
  resizeHandleEl,
  collapseBtn,
  sizeBtns,
  onResize,
}) {
  let collapsed = false;
  let dragging = false;
  let resizing = false;
  let userCustomized = false;
  let startX = 0;
  let startY = 0;
  let startLeft = 0;
  let startTop = 0;
  let startW = 0;
  let startH = 0;

  const getViewportMetrics = () => {
    const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const topbar = document.querySelector(".topbar");
    const topSafe = topbar ? Math.ceil(topbar.getBoundingClientRect().bottom) + 8 : 58;
    return { vw, vh, topSafe };
  };

  const clampToViewport = () => {
    const { vw, vh, topSafe } = getViewportMetrics();
    const pad = vw <= 900 ? 10 : 12;
    const minW = vw <= 900 ? 248 : 268;
    const minH = collapsed ? 36 : (vw <= 900 || vh <= 680 ? 228 : 260);
    const maxW = Math.max(minW, vw - pad * 2);
    const maxH = Math.max(minH, vh - topSafe - pad);

    let rect = windowEl.getBoundingClientRect();
    if (!collapsed) {
      let w = Math.max(minW, Math.min(maxW, rect.width || minW));
      let h = Math.max(minH, Math.min(maxH, rect.height || minH));
      windowEl.style.width = `${Math.round(w)}px`;
      windowEl.style.height = `${Math.round(h)}px`;
      rect = windowEl.getBoundingClientRect();
    } else if (rect.width > maxW) {
      windowEl.style.width = `${Math.round(maxW)}px`;
      rect = windowEl.getBoundingClientRect();
    }

    const maxL = Math.max(pad, vw - rect.width - pad);
    const maxT = Math.max(topSafe, vh - rect.height - pad);
    const left = Math.max(pad, Math.min(maxL, rect.left));
    const top = Math.max(topSafe, Math.min(maxT, rect.top));
    windowEl.style.left = `${Math.round(left)}px`;
    windowEl.style.top = `${Math.round(top)}px`;
    windowEl.style.right = "auto";
    windowEl.style.bottom = "auto";
  };

  // Adaptive default placement: zero-collision across Desktop, Tablet Landscape, and Tablet Portrait
  const placeDefault = () => {
    userCustomized = false;
    const { vw, vh, topSafe } = getViewportMetrics();
    const availH = Math.max(240, vh - topSafe - 16);
    let w, h, left, top;

    if (vw <= 900) {
      // Tablet Portrait / narrow split: dock cleanly top-right BELOW stage-hud-top so HUD & 3D center stay unobstructed
      const hudTop = document.querySelector(".stage-hud-top");
      const hudBottom = hudTop ? Math.ceil(hudTop.getBoundingClientRect().bottom) + 8 : topSafe + 82;
      w = Math.min(340, Math.max(256, Math.round(vw * 0.44)));
      h = Math.min(310, Math.max(236, Math.round(availH * 0.30)));
      left = Math.max(10, vw - w - 12);
      top = Math.min(Math.max(topSafe, hudBottom), Math.max(topSafe, vh - h - 148));
    } else if (vw <= 1220 || vh <= 700) {
      // Samsung Galaxy Tab Landscape (e.g. 1138x640, 1024x600, 1280x720)
      // Reserve bottom ~158px for Blender nav cluster & touch keypad so ZERO overlap ever happens!
      const maxSafeH = Math.max(232, vh - topSafe - 164);
      w = Math.min(352, Math.max(276, Math.round(vw * 0.30)));
      h = Math.min(324, Math.min(maxSafeH, Math.round(vh * 0.48)));
      left = Math.max(12, vw - w - 14);
      top = topSafe;
    } else {
      // Desktop widescreen
      w = Math.min(450, Math.max(340, Math.round(vw * 0.31)));
      h = Math.min(430, Math.max(330, Math.round(vh * 0.52)));
      left = Math.max(16, vw - w - 20);
      top = topSafe + 6;
    }

    windowEl.style.width = `${Math.round(w)}px`;
    windowEl.style.height = `${Math.round(h)}px`;
    windowEl.style.left = `${Math.round(left)}px`;
    windowEl.style.top = `${Math.round(top)}px`;
    windowEl.style.right = "auto";
    windowEl.style.bottom = "auto";
    clampToViewport();
    onResize?.();
  };

  // Run after initial layout settles so topbar/hud bounding rects are exact
  placeDefault();
  requestAnimationFrame(() => {
    if (!userCustomized) placeDefault();
  });

  headerEl.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    dragging = true;
    userCustomized = true;
    const rect = windowEl.getBoundingClientRect();
    startX = e.clientX;
    startY = e.clientY;
    startLeft = rect.left;
    startTop = rect.top;
    windowEl.classList.add("is-dragging");
    headerEl.setPointerCapture(e.pointerId);
  });

  headerEl.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const { vw, vh, topSafe } = getViewportMetrics();
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    const rect = windowEl.getBoundingClientRect();
    const pad = 10;
    const maxL = Math.max(pad, vw - rect.width - pad);
    const maxT = Math.max(topSafe - 2, vh - rect.height - pad);
    windowEl.style.left = `${Math.round(Math.max(pad, Math.min(maxL, startLeft + dx)))}px`;
    windowEl.style.top = `${Math.round(Math.max(topSafe - 2, Math.min(maxT, startTop + dy)))}px`;
    windowEl.style.right = "auto";
  });

  const endDrag = () => {
    dragging = false;
    windowEl.classList.remove("is-dragging");
  };
  headerEl.addEventListener("pointerup", endDrag);
  headerEl.addEventListener("pointercancel", endDrag);

  resizeHandleEl.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    resizing = true;
    userCustomized = true;
    const rect = windowEl.getBoundingClientRect();
    startX = e.clientX;
    startY = e.clientY;
    startW = rect.width;
    startH = rect.height;
    resizeHandleEl.setPointerCapture(e.pointerId);
  });

  resizeHandleEl.addEventListener("pointermove", (e) => {
    if (!resizing) return;
    const { vw, vh, topSafe } = getViewportMetrics();
    const minW = vw <= 900 ? 248 : 268;
    const minH = vw <= 900 || vh <= 680 ? 228 : 260;
    const maxW = Math.min(820, vw - 24);
    const maxH = Math.min(760, vh - topSafe - 16);
    const newW = Math.max(minW, Math.min(maxW, startW + (e.clientX - startX)));
    const newH = Math.max(minH, Math.min(maxH, startH + (e.clientY - startY)));
    windowEl.style.width = `${Math.round(newW)}px`;
    windowEl.style.height = `${Math.round(newH)}px`;
    clampToViewport();
    onResize?.();
  });

  const endResize = () => {
    resizing = false;
  };
  resizeHandleEl.addEventListener("pointerup", endResize);
  resizeHandleEl.addEventListener("pointercancel", endResize);

  collapseBtn.addEventListener("click", () => {
    collapsed = !collapsed;
    windowEl.classList.toggle("is-collapsed", collapsed);
    collapseBtn.textContent = collapsed ? "Expand" : "Collapse";
    if (!collapsed) {
      clampToViewport();
      onResize?.();
    }
  });

  for (const btn of sizeBtns) {
    btn.addEventListener("click", () => {
      userCustomized = true;
      collapsed = false;
      windowEl.classList.remove("is-collapsed");
      collapseBtn.textContent = "Collapse";
      const { vw, vh, topSafe } = getViewportMetrics();
      const preset = btn.dataset.size;
      const isCompact = vw <= 1180 || vh <= 700;
      const sizes = isCompact
        ? { sm: [268, 242], md: [340, 310], lg: [460, 410] }
        : { sm: [320, 310], md: [440, 420], lg: [620, 540] };
      const [w, h] = sizes[preset] || sizes.md;
      windowEl.style.width = `${Math.round(Math.min(w, vw - 24))}px`;
      windowEl.style.height = `${Math.round(Math.min(h, vh - topSafe - 24))}px`;
      clampToViewport();
      onResize?.();
    });
  }

  let resizeTimer = null;
  const handleViewportChange = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!userCustomized) {
        placeDefault();
      } else {
        clampToViewport();
        onResize?.();
      }
    }, 60);
  };

  window.addEventListener("resize", handleViewportChange);
  window.addEventListener("orientationchange", () => {
    userCustomized = false;
    setTimeout(placeDefault, 140);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", handleViewportChange);
  }

  return { placeDefault, clampToViewport };
}

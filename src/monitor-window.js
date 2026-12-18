/**
 * Floating, collapsible, draggable, and resizable Ultrasound Monitor Window controller.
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
  let startX = 0;
  let startY = 0;
  let startLeft = 0;
  let startTop = 0;
  let startW = 0;
  let startH = 0;

  const clampToViewport = () => {
    const rect = windowEl.getBoundingClientRect();
    const maxL = Math.max(12, window.innerWidth - rect.width - 12);
    const maxT = Math.max(58, window.innerHeight - rect.height - 12);
    const left = Math.max(12, Math.min(maxL, rect.left));
    const top = Math.max(58, Math.min(maxT, rect.top));
    windowEl.style.left = `${left}px`;
    windowEl.style.top = `${top}px`;
    windowEl.style.right = "auto";
    windowEl.style.bottom = "auto";
  };

  // Initial placement: top-right of the 3D stage, clear of sidebars
  const placeDefault = () => {
    const w = Math.min(460, Math.max(330, Math.round(window.innerWidth * 0.34)));
    const h = Math.min(450, Math.max(340, Math.round(window.innerHeight * 0.56)));
    windowEl.style.width = `${w}px`;
    windowEl.style.height = `${h}px`;
    const left = Math.max(16, window.innerWidth - w - 24);
    const top = 66;
    windowEl.style.left = `${left}px`;
    windowEl.style.top = `${top}px`;
    windowEl.style.right = "auto";
    onResize?.();
  };

  placeDefault();

  headerEl.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    dragging = true;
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
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    const rect = windowEl.getBoundingClientRect();
    const maxL = Math.max(12, window.innerWidth - rect.width - 12);
    const maxT = Math.max(56, window.innerHeight - rect.height - 12);
    windowEl.style.left = `${Math.max(12, Math.min(maxL, startLeft + dx))}px`;
    windowEl.style.top = `${Math.max(56, Math.min(maxT, startTop + dy))}px`;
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
    const rect = windowEl.getBoundingClientRect();
    startX = e.clientX;
    startY = e.clientY;
    startW = rect.width;
    startH = rect.height;
    resizeHandleEl.setPointerCapture(e.pointerId);
  });

  resizeHandleEl.addEventListener("pointermove", (e) => {
    if (!resizing) return;
    const maxW = Math.min(820, window.innerWidth - 32);
    const maxH = Math.min(760, window.innerHeight - 76);
    const newW = Math.max(300, Math.min(maxW, startW + (e.clientX - startX)));
    const newH = Math.max(290, Math.min(maxH, startH + (e.clientY - startY)));
    windowEl.style.width = `${newW}px`;
    windowEl.style.height = `${newH}px`;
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
    if (!collapsed) onResize?.();
  });

  for (const btn of sizeBtns) {
    btn.addEventListener("click", () => {
      collapsed = false;
      windowEl.classList.remove("is-collapsed");
      collapseBtn.textContent = "Collapse";
      const preset = btn.dataset.size;
      const sizes = {
        sm: [340, 340],
        md: [460, 440],
        lg: [640, 560],
      };
      const [w, h] = sizes[preset] || sizes.md;
      windowEl.style.width = `${Math.min(w, window.innerWidth - 28)}px`;
      windowEl.style.height = `${Math.min(h, window.innerHeight - 80)}px`;
      clampToViewport();
      onResize?.();
    });
  }

  window.addEventListener("resize", () => {
    clampToViewport();
    onResize?.();
  });

  return { placeDefault };
}

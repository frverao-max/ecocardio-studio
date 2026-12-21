/**
 * Gestor de visibilidad, aislamiento y transparencia — Pieza F4-V02 (puro, sin DOM).
 */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class StructureVisibilityManager {
  constructor(items = []) {
    this.states = new Map();
    this.initialSnapshot = [];
    for (const item of items) {
      const state = {
        id: item.id,
        label: item.label || item.id,
        group: item.group || "general",
        visible: item.visible !== false,
        opacity: clamp(Number.isFinite(item.opacity) ? item.opacity : 1.0, 0, 1),
      };
      this.states.set(state.id, state);
      this.initialSnapshot.push({ ...state });
    }
  }

  isolate(id) {
    if (!this.states.has(id)) return false;
    for (const [key, st] of this.states.entries()) {
      if (key === id) {
        st.visible = true;
        st.opacity = 1.0;
      } else {
        st.visible = false;
      }
    }
    return true;
  }

  isolateGroup(groupName) {
    let matched = false;
    for (const st of this.states.values()) {
      if (st.group === groupName) {
        st.visible = true;
        st.opacity = 1.0;
        matched = true;
      } else {
        st.visible = false;
      }
    }
    return matched;
  }

  hide(id) {
    const st = this.states.get(id);
    if (!st) return false;
    st.visible = false;
    return true;
  }

  show(id) {
    const st = this.states.get(id);
    if (!st) return false;
    st.visible = true;
    return true;
  }

  setTransparency(id, opacity = 0.25) {
    const st = this.states.get(id);
    if (!st) return false;
    st.visible = true;
    st.opacity = clamp(opacity, 0.05, 1.0);
    return true;
  }

  restoreAll() {
    for (const snap of this.initialSnapshot) {
      this.states.set(snap.id, { ...snap });
    }
  }

  getState(id) {
    const st = this.states.get(id);
    return st ? { ...st } : null;
  }

  getVisibleIds() {
    const out = [];
    for (const st of this.states.values()) {
      if (st.visible) out.push(st.id);
    }
    return out;
  }

  getAllStates() {
    return [...this.states.values()].map((s) => ({ ...s }));
  }
}

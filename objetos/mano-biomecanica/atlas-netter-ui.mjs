/**
 * Motor puro (sin DOM ni WebGL) del Atlas Interactivo Netter (`M-PRO-47`).
 * (`objetos/mano-biomecanica/atlas-netter-ui.mjs`).
 *
 * Provee:
 *   - `ATLAS_CATEGORIES`: categorías anatómicas filtrables.
 *   - `normalizeSearchText(str)`: normalización insensible a tildes y mayúsculas.
 *   - `classifyAnatomyCategory(pickId, cardCategory)`: clasifica cada estructura.
 *   - `buildAnatomyIndex(drawList, resolveCardFn)`: índice único ordenado de estructuras 3D.
 *   - `filterAnatomyIndex(index, query, categoryId)`: filtrado instantáneo por texto y categoría.
 *   - `createNetterQuizSession(index, opts)` / `getCurrentQuizQuestion` / `evaluateNetterQuizPick` / `nextNetterQuizQuestion`.
 */

export const ATLAS_CATEGORIES = Object.freeze([
  { id: "all", label: "Todo" },
  { id: "bones", label: "Huesos" },
  { id: "muscles", label: "Músculos" },
  { id: "tendons", label: "Tendones" },
  { id: "vessels", label: "Vasos" },
  { id: "nerves", label: "Nervios" },
  { id: "ligaments", label: "Ligamentos" },
  { id: "skin", label: "Piel/Uñas" },
]);

export function normalizeSearchText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function classifyAnatomyCategory(pickId, cardCategory = "") {
  const pid = normalizeSearchText(pickId);
  const cat = normalizeSearchText(cardCategory);

  if (pid.includes("nerve") || cat.includes("nervio")) return "nerves";
  if (pid.includes("artery") || pid.includes("vein") || cat.includes("vascular")) return "vessels";
  if (pid.includes("ligament") || pid.includes("retinaculum") || pid.includes("membrane") || pid.includes("tfcc") || cat.includes("ligament")) return "ligaments";
  if (pid.includes("tendon") || pid.includes("pulley") || pid.includes("hood") || pid.includes("aponeurosis") || cat.includes("tendon")) return "tendons";
  if (pid.includes("muscle") || pid.includes("thenar") || pid.includes("hypothenar") || pid.includes("inteross") || pid.includes("lumbrical") || cat.includes("musculo")) return "muscles";
  if (pid.includes("nail") || pid.includes("skin") || pid.includes("dermis") || pid.includes("hypodermis") || pid.includes("fascia") || pid.includes("forearm_skin") || pid.includes("organic_forearm") || cat.includes("piel") || cat.includes("una") || cat.includes("histolog") || cat.includes("fascia")) return "skin";
  if (
    pid.includes("bone") ||
    pid.includes("carpal") ||
    pid.includes("scaphoid") ||
    pid.includes("lunate") ||
    pid.includes("triquetrum") ||
    pid.includes("pisiform") ||
    pid.includes("trapez") ||
    pid.includes("capitate") ||
    pid.includes("hamate") ||
    pid.includes("meta") ||
    pid.includes("phalan") ||
    pid.includes("radius") ||
    pid.includes("ulna") ||
    pid.includes("humerus") ||
    pid.includes("sesamoid") ||
    pid.includes("joint") ||
    cat.includes("esqueleto") ||
    cat.includes("articulacion")
  ) {
    return "bones";
  }
  return "other";
}

function isHandForearmAnatomyId(pickId) {
  const pid = String(pickId || "").toLowerCase();
  if (!pid) return false;
  if (
    pid.startsWith("probe_") ||
    pid.startsWith("surface_") ||
    pid.startsWith("plano") ||
    pid.startsWith("gizmo_") ||
    pid.startsWith("beam_") ||
    pid.startsWith("cut_") ||
    pid.startsWith("notch_") ||
    pid.startsWith("phys_") ||
    pid.startsWith("sub_rib") ||
    pid.startsWith("sub_bone") ||
    pid.startsWith("sub_core")
  ) {
    return false;
  }
  return true;
}

/**
 * Construye un índice único y buscable de las estructuras anatómicas visibles en `drawList`.
 * @param {Array<object>} drawList
 * @param {(pickId: string, label?: string) => object} resolveCardFn
 */
export function buildAnatomyIndex(drawList, resolveCardFn) {
  if (!Array.isArray(drawList)) return [];
  const seen = new Map();

  for (const item of drawList) {
    if (!item || item.visible === false) continue;
    const pid = item.pickId || item.id || "";
    if (!isHandForearmAnatomyId(pid)) continue;
    if (seen.has(pid)) continue;

    const card = typeof resolveCardFn === "function"
      ? resolveCardFn(pid, item.label)
      : { id: pid, title: item.label || pid, category: "Estructura 3D", netterPlate: "Netter", biomechanics: "", clinicalNote: "" };

    const categoryId = classifyAnatomyCategory(pid, card.category);
    if (categoryId === "other") continue;

    const title = card.title || item.label || pid;
    const netterPlate = card.netterPlate || "Netter";
    const searchBlob = normalizeSearchText(`${title} ${item.label || ""} ${pid} ${card.category || ""} ${netterPlate}`);

    seen.set(pid, {
      pickId: pid,
      title,
      categoryId,
      categoryLabel: card.category || categoryId,
      netterPlate,
      biomechanics: card.biomechanics || "",
      clinicalNote: card.clinicalNote || "",
      bounds: item.mesh?.bounds || null,
      searchBlob,
    });
  }

  const orderMap = new Map(ATLAS_CATEGORIES.map((c, idx) => [c.id, idx]));
  return Array.from(seen.values()).sort((a, b) => {
    const oa = orderMap.get(a.categoryId) ?? 99;
    const ob = orderMap.get(b.categoryId) ?? 99;
    if (oa !== ob) return oa - ob;
    return a.title.localeCompare(b.title, "es");
  });
}

/**
 * Filtra el índice anatómico por texto libre (insensible a tildes) y categoría.
 */
export function filterAnatomyIndex(index, query = "", categoryId = "all") {
  if (!Array.isArray(index)) return [];
  const q = normalizeSearchText(query);
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  const cat = categoryId || "all";

  return index.filter((entry) => {
    if (cat !== "all" && entry.categoryId !== cat) return false;
    if (tokens.length === 0) return true;
    return tokens.every((tk) => entry.searchBlob.includes(tk));
  });
}

function seededShuffle(arr, seed = 47) {
  const out = arr.slice();
  let s = (Math.abs(Math.floor(seed)) || 1) % 2147483647;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * Crea una sesión de Mini-Quiz Netter interactivo en el visor 3D.
 * Prioriza estructuras con ficha clara y bounds válidos (evita duplicados).
 */
export function createNetterQuizSession(index, opts = {}) {
  const count = Math.max(1, Math.min(10, Number(opts.count) || 5));
  const seed = Number.isFinite(opts.seed) ? opts.seed : 20261223;
  const categoryId = opts.categoryId || "all";

  const pool = (Array.isArray(index) ? index : []).filter(
    (e) => (categoryId === "all" || e.categoryId === categoryId) && e.bounds?.center
  );
  const shuffled = seededShuffle(pool, seed);
  const questions = shuffled.slice(0, Math.min(count, shuffled.length));

  return {
    active: questions.length > 0,
    questions,
    currentIndex: 0,
    score: 0,
    streak: 0,
    attemptsOnCurrent: 0,
    finished: questions.length === 0,
    lastFeedback: null,
  };
}

export function getCurrentQuizQuestion(session) {
  if (!session || !session.active || session.finished) return null;
  return session.questions[session.currentIndex] || null;
}

export function evaluateNetterQuizPick(session, pickedId, pickedTitle = "") {
  const current = getCurrentQuizQuestion(session);
  if (!current) {
    return { correct: false, finished: true, message: "Quiz finalizado." };
  }
  session.attemptsOnCurrent += 1;
  const isCorrect = pickedId === current.pickId;
  if (isCorrect) {
    session.score += 1;
    session.streak += 1;
    const msg = `¡Correcto! ${current.title} (${current.netterPlate})`;
    session.lastFeedback = { correct: true, message: msg, pickedId };
    return { correct: true, finished: session.currentIndex >= session.questions.length - 1, message: msg };
  }
  session.streak = 0;
  const wrongLabel = pickedTitle || pickedId || "otra estructura";
  const msg = `Tocaste «${wrongLabel}». Buscas: ${current.title} · Pista: ${current.categoryLabel} (${current.netterPlate}).`;
  session.lastFeedback = { correct: false, message: msg, pickedId };
  return { correct: false, finished: false, message: msg };
}

export function nextNetterQuizQuestion(session) {
  if (!session || !session.active) return null;
  session.attemptsOnCurrent = 0;
  session.lastFeedback = null;
  if (session.currentIndex + 1 >= session.questions.length) {
    session.finished = true;
    session.active = false;
    return null;
  }
  session.currentIndex += 1;
  return session.questions[session.currentIndex];
}

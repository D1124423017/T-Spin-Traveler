import { storyProloguePanels, chapterPanels as art } from "../data/assets.js";
import { CHAPTERS, LAST_TABLE } from "../data/expeditions.js";
import { CHRONICLES, homecoming } from "../data/chronicle.js";
import { bonusAvailable, codaAvailable } from "../core/voyageJournal.js";

const pages = Object.fromEntries(Object.entries(CHRONICLES).map(([id, book]) => {
  const opening = id === "egypt" ? Object.values(storyProloguePanels) : book.panels.map(key => art[key]);
  return [id, [...opening, art[book.ending]]];
}));

// Only replay completed chapters. An opening scene can be viewed without
// captions, but the rest of the story stays sealed until the battle is won.
export function chapterArt({ panel, answer, page, chapter, result, state, leaf, journal }) {
  if (panel === "finale") {
    const picture = art[homecoming(answer, bonusAvailable(journal))[page]];
    return { picture, plates: [picture] };
  }
  if (panel === "fork" && CHRONICLES[chapter.id].fork) {
    return { picture: art[CHRONICLES[chapter.id].fork], plates: [] };
  }
  if (panel === "intro") {
    const picture = pages[chapter.id]?.[page];
    return { picture, plates: [picture] };
  }
  if (panel === "result" && state.runMode !== "daily" && result.row.victory) {
    const plates = pages[chapter.id];
    return { picture: plates.at(-1), plates };
  }
  if (panel === "folio") {
    const id = CHAPTERS[leaf]?.id;
    if (id && journal.wins.includes(id)) return { plates: pages[id] };
    if (leaf === CHAPTERS.length && codaAvailable(journal)) {
      const bonus = journal.wins.includes(LAST_TABLE.id) ? pages.casino : [];
      return { picture: art.mapCoda, plates: [art.mapCoda, ...bonus] };
    }
  }
  return { plates: [] };
}

// Keep the currently selected card, text and keyboard focus intact under
// the viewer. No clock resumes while the player is leafing through a folio.
export function createPlateViewer({ layer, button, txt, box, art, v }) {
  let view, stage, previousFocus, items = [], cursor = 0;

  function close() {
    if (!view) return;
    view.remove();
    stage.inert = false;
    view = null;
    previousFocus?.focus({ preventScroll: true });
  }

  function turn(step) {
    cursor = (cursor + step + items.length) % items.length;
    const image = art(items[cursor], "v-print");
    const controls = box("v-plate-tools");
    if (items.length > 1) {
      const prev = button("print-prev", "v-plate-turn", "‹");
      const next = button("print-next", "v-plate-turn", "›");
      prev.setAttribute("aria-label", v("prev"));
      next.setAttribute("aria-label", v("next"));
      prev.onclick = () => turn(-1);
      next.onclick = () => turn(1);
      controls.append(prev, txt("", (cursor + 1) + " / " + items.length), next);
    }
    const exit = button("print-close", "", "Esc　" + v("back"));
    exit.onclick = close;
    controls.append(exit);
    view.replaceChildren(image, controls);
    exit.focus({ preventScroll: true });
  }

  function open() {
    if (!items.length || view) return;
    previousFocus = document.activeElement;
    stage.inert = true;
    view = box("v-plates");
    view.setAttribute("role", "dialog");
    view.setAttribute("aria-modal", "true");
    view.setAttribute("aria-label", v("gallery"));
    view.onclick = e => {
      if (e.target !== view) return;
      const bounds = view.getBoundingClientRect();
      const x = (e.clientX - bounds.left) / bounds.width;
      if (items.length > 1 && (x < .3 || x > .7)) turn(x < .3 ? -1 : 1);
      else close();
    };
    layer.append(view);
    turn(0);
  }

  function key(event) {
    const k = event.key.toLowerCase();
    if (!view && (k !== "h" || !items.length)) return false;
    event.preventDefault();
    if (event.repeat) return true;
    if (!view) open();
    else if (k === "arrowleft" || k === "arrowright") turn(k === "arrowleft" ? -1 : 1);
    else if (k === "tab") {
      const options = [...view.querySelectorAll("button")];
      options[(options.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1) + options.length) % options.length].focus();
    } else if (k === " " || k === "enter") document.activeElement?.click();
    else if (k === "escape" || k === "h") close();
    return true;
  }

  function bind(shell, plates, picture) {
    close();
    stage = shell;
    items = plates;
    cursor = Math.max(0, items.indexOf(picture));
    return items.length ? button("gallery", "v-back v-gallery", txt("", "H"), v("gallery") + (items.length > 1 ? "  × " + items.length : "")) : null;
  }

  return { bind, open, close, key };
}

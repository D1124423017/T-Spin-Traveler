import { awakenedForm } from "../data/bossForms.js";
import { CHAPTERS, FIELD_GUIDE, GUIDE_COLUMNS, GUIDE_PAGE_SIZE, LAST_TABLE, VOYAGE_TABS as TABS } from "../data/expeditions.js";
import { CHRONICLES, ANSWERS, DECISION_PAGE, homecoming } from "../data/chronicle.js";
import { dailyPlan, localDay, nextStop, travel } from "./expedition.js";
import { bonusAvailable, codaAvailable, finaleAvailable, createVoyageJournal } from "./voyageJournal.js";

import { completeDailyReplay, createReplayArchive } from "./dailyReplay.js";

const STOPS = ["fork", "gate", "relic"];
// A last nudge or rotation intended for the board can arrive just after a
// delayed attack resolves. Enter, pointer selection and Tab stay responsive.
const HANDOFF_MS = 200;

export function createVoyageController({
  state, setGameMode, ui, startStoryScene, resetGame, advanceBattleWave,
  resetInputRepeat, grantGuard, loadMetaProgress, playSfx, toggleMute,
  journal = createVoyageJournal(), today = localDay, archive = createReplayArchive(),
  now = () => performance.now(),
}) {
  let panel = "atlas";
  let chapter = CHAPTERS[0];
  let page = 0;
  let category;
  let result;
  let previous;
  let shownDay;
  let latest = null;
  let origin;
  let leaf = 0;
  let specimen = 0;
  let secondForm = false;
  let answer;
  let returnTo;
  let arrowsFrom = 0;

  function trailhead({ wins }) {
    return CHAPTERS.find(c => !wins.includes(c.id)) || CHAPTERS[0];
  }

  function show(next, focus) {
    panel = next;
    if (panel !== "fieldbook") secondForm = false;
    shownDay = today();
    if (state.mode !== "expedition") {
      arrowsFrom = STOPS.includes(panel) || panel === "result" ? now() + HANDOFF_MS : 0;
      resetInputRepeat();
      setGameMode("expedition");
    }
    const data = journal.read();
    const board = panel === "daily" ? shownDay : panel === "records" ? category : "";
    const replay = panel === "result" ? latest
      : /^\d{4}-\d{2}-\d{2}$/.test(board) ? archive.best(data.boards[board]?.[0]) : null;
    ui.show({
      replay, answer,
      panel, chapter, page, leaf, specimen, secondForm, category, result, state, journal: data,
      daily: dailyPlan(shownDay), temporary: journal.temporary, focus: focus || (panel === "atlas" ? "chapter:" + trailhead(data).id : null),
    }, choose);
  }

  function open() {
    result = null;
    latest = null;
    chapter = trailhead(journal.read());
    category = today();
    show("atlas");
    playSfx("uiConfirm");
    return true;
  }

  function leave() {
    ui.hide();
    state.expedition = null;
    state.bossEncounter = null;
    state.pendingHits = [];
    state.runMode = "endless";
    state.metaProgress = loadMetaProgress();
    setGameMode("start");
  }

  function launch(mode) {
    ui.hide();
    resetGame(mode);
  }

  function intro(id) {
    if (id === LAST_TABLE.id && !codaAvailable(journal.read())) return;
    const target = [...CHAPTERS, LAST_TABLE].find(item => item.id === id);
    if (!target) return;
    chapter = target;
    page = 0;
    if (id === "egypt") {
      ui.hide();
      startStoryScene("prologue", chapter.mode);
    } else show("intro");
  }

  function back() {
    if (STOPS.includes(panel)) {
      previous = panel;
      show("abort");
    } else if (panel === "abort") show(previous);
    else if (panel === "folio") show(origin, "folio");
    else if (panel === "finale") show(returnTo, "finale");
    else if (panel === "intro" && chapter === LAST_TABLE) {
      chapter = state.expedition?.chapter || CHAPTERS[0];
      show("folio", "lastDeal");
    }
    else if (panel === "rename") show("records", "rename");
    else if (panel === "atlas") leave();
    else if (panel === "result" && state.runMode === "daily") show("daily");
    else show("atlas", CHAPTERS.includes(chapter) ? "chapter:" + chapter.id : null);
  }

  function choose(action, value) {
    if (state.mode !== "expedition") return;
    const [name, id] = action.split(":");
    const hearKnock = (name === "answer" && id === "knock")
      || (name === "next" && panel === "intro" && (
        (chapter.id === "atlantis" && [0, 5, 12, 14].includes(page))
        || (chapter.id === "rapa" && page === 8)));
    playSfx(hearKnock ? "signal" : name === "back" ? "uiCancel" : "uiConfirm");
    if (name === "back") return back();
    if (name === "exit") return leave();
    if (name === "finale" && (panel === "atlas" || panel === "result") && finaleAvailable(journal.read())) {
      returnTo = panel;
      page = 0;
      answer = null;
      return show("finale");
    }
    if (panel === "finale") {
      if (name === "prev" && page > 0) {
        page -= 1;
        return show(panel, page === DECISION_PAGE && answer ? "answer:" + answer : undefined);
      }
      if (page === DECISION_PAGE) {
        if (name !== "answer" || !ANSWERS.includes(id)) return;
        answer = id;
      } else if (name !== "next") return;
      if (page + 1 === homecoming(answer, bonusAvailable(journal.read())).length) return back();
      page += 1;
      return show(panel);
    }
    if (name === "tab") {
      if (id === "records") category = panel === "result" ? result.category : today();
      return show(id);
    }
    if (name === "chapter") return intro(id);
    if (name === "lastDeal" && panel === "folio" && leaf === CHAPTERS.length) return intro(LAST_TABLE.id);
    if (name === "specimen" && panel === "fieldbook" && FIELD_GUIDE[id]) {
      specimen = Number(id);
      secondForm = false;
      return show("fieldbook", action);
    }
    if (name === "form" && panel === "fieldbook") {
      const entry = FIELD_GUIDE[specimen];
      if (!awakenedForm(entry.id, 3) || !journal.read().wins.includes(entry.region)) return;
      secondForm = !secondForm;
      return show("fieldbook", action);
    }
    if (name === "folio") {
      if (panel !== "folio") origin = panel;
      const data = journal.read();
      if (id != null) {
        const target = Number(id);
        if (!Number.isInteger(target) || target < 0 || target > CHAPTERS.length) return;
        leaf = target;
      } else if (origin === "result" && CHAPTERS.includes(chapter)) leaf = CHAPTERS.indexOf(chapter);
      else if (codaAvailable(data)) leaf = CHAPTERS.length;
      else leaf = Math.max(0, CHAPTERS.findIndex(c => data.rooms.includes(c.id)));
      return show("folio", leaf === CHAPTERS.length && codaAvailable(data) ? "lastDeal" : "folio:" + leaf);
    }
    if (name === "prev" && panel === "intro") {
      page = Math.max(0, page - 1);
      return show("intro");
    }
    if (name === "next" && panel === "intro" && page + 1 < CHRONICLES[chapter.id].panels.length) {
      page += 1;
      return show("intro");
    }
    if (panel === "intro" && (name === "next" || name === "skip")) return launch(chapter.mode);
    if (name === "daily") {
      if (shownDay !== today()) return show("daily");
      return launch("daily");
    }
    if (name === "retry") {
      if (state.runMode === "daily" && result.row.day !== today()) return show("daily");
      return launch(state.runMode);
    }
    if (name === "travel" && STOPS.includes(panel) && travel(state, id, grantGuard)) {
      ui.hide();
      state.dropTimer = 0;
      state.lockTimer = null;
      advanceBattleWave();
      return;
    }
    if (name === "board") {
      category = id;
      return show("records", action);
    }
    if (name === "rename") return show("rename");
    if (name === "save") {
      journal.rename(value);
      return show("records", "rename");
    }
  }

  function handleKey(event) {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (ui.plateKey?.(event)) return;
    // A queued attack can defeat a foe between the last move and hard drop.
    // Route and result screens require an explicit confirmation, never a drop.
    const arriving = STOPS.includes(panel) || panel === "result";
    const leftoverMove = arriving && key.startsWith("arrow") && (event.repeat || now() < arrowsFrom);
    if (leftoverMove || ((arriving || panel === "abort") && (key === " " || event.code === "Space"))) {
      event.preventDefault();
      return;
    }
    if (key === "escape") {
      event.preventDefault();
      if (!event.repeat) choose("back");
      return;
    }
    if (event.target?.tagName === "INPUT") {
      if (key === "enter") {
        event.preventDefault();
        choose("save", event.target.value);
      }
      return;
    }
    let action;
    if (panel === "fieldbook" && (key === "pagedown" || key === "pageup")) {
      const count = Math.ceil(FIELD_GUIDE.length / GUIDE_PAGE_SIZE);
      const target = (Math.floor(specimen / GUIDE_PAGE_SIZE) + (key === "pagedown" ? 1 : -1) + count) % count;
      action = "specimen:" + Math.min(FIELD_GUIDE.length - 1, target * GUIDE_PAGE_SIZE + specimen % GUIDE_PAGE_SIZE);
    } else if ((panel === "intro" || panel === "finale") && (key === "arrowleft" || key === "arrowright")
        && !(panel === "finale" && page === DECISION_PAGE)) {
      action = key === "arrowleft" ? "prev" : "next";
    } else if (panel === "fieldbook" && key === "f") action = "form";
    else if (panel === "fieldbook" && key.startsWith("arrow")) {
      const step = { arrowright: 1, arrowleft: -1, arrowdown: GUIDE_COLUMNS, arrowup: -GUIDE_COLUMNS }[key];
      action = "specimen:" + ((specimen + step + FIELD_GUIDE.length) % FIELD_GUIDE.length);
    } else if (panel === "folio" && (key === "arrowleft" || key === "arrowright")) {
      const count = CHAPTERS.length + 1;
      action = "folio:" + ((leaf + (key === "arrowleft" ? -1 : 1) + count) % count);
    } else if (TABS.includes(panel) && (key === "q" || key === "e")) {
      const index = (TABS.indexOf(panel) + (key === "q" ? -1 : 1) + TABS.length) % TABS.length;
      action = "tab:" + TABS[index];
    } else if (key === "s" && panel === "intro") action = "skip";
    else if (key === "v" && panel === "atlas") action = "finale";
    else if (key === "r" && panel === "result") action = "retry";
    else if (key === "m") {
      if (!event.repeat) toggleMute();
      event.preventDefault();
      return;
    }
    if (action) {
      event.preventDefault();
      if (!event.repeat) choose(action);
      return;
    }
    ui.key(event);
  }

  function stopAfterVictory() {
    const stop = nextStop(state.expedition, state.defeated);
    if (!stop) return false;
    chapter = state.expedition.chapter;
    show(stop);
    playSfx("waveVictory");
    return true;
  }

  function finish(outcome) {
    result = journal.finish(state, outcome);
    latest = state.expedition?.daily ? completeDailyReplay(state, result.row) : null;
    if (latest && !journal.temporary) archive.remember(latest, result.rank);
    if (state.expedition) {
      chapter = state.expedition.chapter;
      if (state.expedition.daily) state.metaProgress = loadMetaProgress();
      show("result");
      if (outcome === "victory" && !state.expedition.daily
          && (chapter.id === "maya" || chapter.id === "henge")) playSfx("signal");
    }
    return result;
  }

  return { open, handleKey, stopAfterVictory, finish };
}

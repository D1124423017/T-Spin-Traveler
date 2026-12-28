import { describe, it, expect, vi } from "vitest";
import { CHAPTERS, ORIGINAL_SITES, DAY_RULES, ROAD_EVENTS } from "../src/data/expeditions.js";
import {
  dailyPlan, drawFork, encounterEnemy, getVoyageTarget, isFinalEncounter, localDay,
  makeRunRandom, nextStop, startExpedition, travel,
} from "../src/core/expedition.js";
import { createSevenBag } from "../src/tetris/pieces.js";
import { createVoyageController } from "../src/core/voyageController.js";
import { createVoyageJournal } from "../src/core/voyageJournal.js";

function prepare(run) {
  const state = {
    expedition: run, playerHp: 65, playerMaxHp: 100, guard: 0, garbageGrace: 0,
    pendingGarbage: 1, mode: "playing", wave: 5, placed: 55, defeated: 5,
    stats: { damage: 60, maxCombo: 2, spins: 0 },
  };
  function give(n) { state.guard += n; }
  return { state, give };
}

describe("branching journeys", () => {
  it("keeps unrelated modes out of story logic", () => {
    for (const mode of ["ascension", "endless", "unknown"]) {
      expect(startExpedition(mode)).toBeNull();
      expect(nextStop(null, 1)).toBeNull();
      expect(encounterEnemy(null, 1)).toBeNull();
      expect(isFinalEncounter({ defeated: 100 }, Infinity)).toBe(false);
    }
  });

  it("draws both types of event, varies the order and reaches all six events", () => {
    const random = makeRunRandom(32);
    const all = Array.from({ length: 100 }, () => drawFork(random));
    for (const pair of all) {
      expect(pair).toHaveLength(2);
      expect(pair.filter(id => ROAD_EVENTS[id].key)).toHaveLength(1);
    }
    expect([...new Set(all.flat())].sort()).toEqual(Object.keys(ROAD_EVENTS).sort());
    expect(new Set(all.map(pair => pair.join("/"))).size).toBe(18);
  });

  it.each(Object.keys(ROAD_EVENTS))("applies %s once and rejects stale choices", event => {
    const run = startExpedition("storyAtlantis");
    run.choices = [event];
    const { state, give } = prepare(run);
    const effect = ROAD_EVENTS[event];
    expect(travel(state, "boss", give)).toBe(false);
    expect(travel(state, event, give)).toBe(true);
    expect(travel(state, event, give)).toBe(false);
    expect(state.playerHp).toBe(65 + (effect.hp || 0));
    expect(state.guard).toBe(effect.guard || 0);
    expect(state.pendingGarbage).toBe(effect.purge ? 0 : 1 + (effect.garbage || 0));
    expect(run.key).toBe(Boolean(effect.key));
    const foe = encounterEnemy(run, 6);
    expect(foe.id).toBe(effect.key ? "ray" : "thorn");
    expect(foe.countdown).toBe(7 + (effect.delay || 0) - (effect.speed || 0));
    expect(run.power).toBe(effect.power || 1);
  });

  it("reserves a distinct guardian and original art for each secret room", () => {
    const ids = CHAPTERS.map(chapter => {
      const run = startExpedition(chapter.mode);
      run.stage = "secret";
      const foe = encounterEnemy(run, 11);
      expect(foe.secret).toBe(true);
      expect(foe.filter).toBe("none");
      expect(foe.battleArt).toBe(foe.id);
      return foe.id;
    });
    expect(ids).toEqual(["keeper", "wisp", "mirror", "jarDjinn", "mercury", "echoShell", "umbra"]);
  });

  it("bounds the oath cost, spring, and optional challenge safely", () => {
    const run = startExpedition("storyMaya");
    const { state, give } = prepare(run);
    state.playerHp = 4;
    run.choices = ["blood"];
    travel(state, "blood", give);
    expect(state.playerHp).toBe(1);
    state.playerHp = 95;
    run.choices = ["well"];
    travel(state, "well", give);
    expect(state.playerHp).toBe(100);
    expect(nextStop(run, 2)).toBeNull();
    expect(nextStop(run, 3)).toBeNull();
    expect(nextStop(run, 10)).toBe("gate");
    expect(run.choices).toContain("secret");
  });

  for (const chapter of CHAPTERS) {
    it.each([true, false])(chapter.id + " follows the expected encounter count, secret = %s", secret => {
      const run = startExpedition(chapter.mode);
      const { state, give } = prepare(run);
      const fork = 5;
      expect(chapter.waves).toBe(11);
      for (let n = 1; n < fork; n++) expect(nextStop(run, n)).toBeNull();
      expect(nextStop(run, fork)).toBe("fork");
      const choice = run.choices.find(id => Boolean(ROAD_EVENTS[id].key) === secret);
      expect(travel(state, choice, give)).toBe(true);
      expect(getVoyageTarget(run)).toBe(chapter.waves);
      for (let n = fork + 1; n < chapter.waves - 1; n++) expect(nextStop(run, n)).toBeNull();
      expect(nextStop(run, chapter.waves - 1)).toBe("gate");
      expect(travel(state, "secret", give)).toBe(secret);
      if (secret) {
        expect(encounterEnemy(run, chapter.waves).secret).toBe(true);
        expect(isFinalEncounter(state, chapter.waves)).toBe(false);
        expect(nextStop(run, chapter.waves)).toBe("relic");
        expect(run.clearedSecret).toBe(true);
      }
      expect(travel(state, "boss", give)).toBe(true);
      if (secret) expect(state.pendingGarbage).toBe(0);
      expect(getVoyageTarget(run)).toBe(chapter.waves + Number(secret));
      expect(encounterEnemy(run, getVoyageTarget(run)).id).toBe(chapter.boss);
      expect(isFinalEncounter(state, chapter.waves)).toBe(true);
    });
  }
});

describe("daily rotation", () => {
  it("uses midnight on the player's calendar, including year boundaries", () => {
    expect(localDay(new Date(2026, 11, 31, 23, 59, 59))).toBe("2026-12-31");
    expect(localDay(new Date(2027, 0, 1, 0, 0, 0))).toBe("2027-01-01");
  });

  it("visits every original daily boss and modifier pair in a twelve-day cycle", () => {
    const plans = Array.from({ length: 12 }, (_, i) => dailyPlan(localDay(new Date(2026, 11, 25 + i))));
    expect(new Set(plans.map(p => p.boss + p.rule.id)).size).toBe(ORIGINAL_SITES.length * DAY_RULES.length);
    const actual = plans.map(p => encounterEnemy(startExpedition("daily", { day: p.day }), 1));
    expect(actual.every(e => e.id === "king" || e.boss)).toBe(true);
    expect(new Set(actual.map(e => e.hp)).size).toBe(3);
    expect(actual.some(e => e.garbage === 2)).toBe(true);
  });

  it("retries exactly even if garbage consumes hundreds of rolls", () => {
    const day = "2027-01-01";
    const a = startExpedition("daily", { day });
    const b = startExpedition("daily", { day });
    expect(a.battleRandom()).toBe(b.battleRandom());
    for (let n = 0; n < 200; n++) a.battleRandom();
    for (let n = 0; n < 100; n++) expect(createSevenBag(a.bagRandom)).toEqual(createSevenBag(b.bagRandom));
    expect(a.seed).not.toBe(startExpedition("daily", { day: "2027-01-02" }).seed);
    expect(nextStop(a, 1)).toBeNull();
  });
});

describe("voyage lifecycle", () => {
  function controller(run, now) {
    const { state, give } = prepare(run);
    const ui = { show: vi.fn(), key: vi.fn(), hide: vi.fn() };
    const advanceBattleWave = vi.fn();
    const resetGame = vi.fn();
    const setGameMode = mode => { state.mode = mode; };
    let date = "2026-12-27";
    const ctrl = createVoyageController({
      state, ui, advanceBattleWave, resetGame, grantGuard: give, setGameMode, now,
      resetInputRepeat: vi.fn(), playSfx: vi.fn(), loadMetaProgress: () => ({}),
      journal: createVoyageJournal(() => { throw Error("denied"); }), today: () => date,
    });
    return { ctrl, state, ui, advanceBattleWave, resetGame, nextDay: () => { date = "2026-12-28"; } };
  }

  it("does not mistake a hard drop in flight for a route confirmation", () => {
    const { ctrl, ui, advanceBattleWave, state } = controller(startExpedition("storyMaya"));
    expect(ctrl.stopAfterVictory()).toBe(true);
    const preventDefault = vi.fn();
    ctrl.handleKey({ key: " ", code: "Space", preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(ui.key).not.toHaveBeenCalled();
    expect(advanceBattleWave).not.toHaveBeenCalled();
    const choose = ui.show.mock.calls[0][1];
    choose("back");
    expect(ui.show.mock.calls.at(-1)[0].panel).toBe("abort");
    const oldChoices = [...state.expedition.choices];
    choose("back");
    expect(state.expedition.choices).toEqual(oldChoices);
    choose("travel:" + oldChoices[0]);
    choose("travel:" + oldChoices[1]);
    expect(advanceBattleWave).toHaveBeenCalledOnce();
  });

  it.each(["fork", "result"])("keeps combat arrows out of the %s until the player can see it", panel => {
    let time = 1000;
    const { ctrl, ui, state } = controller(startExpedition("storyHenge"), () => time);
    if (panel === "fork") ctrl.stopAfterVictory();
    else {
      Object.assign(state, { stats: {}, runMode: "storyHenge", runStats: {}, wave: 11 });
      ctrl.finish("victory");
    }
    expect(ui.show.mock.calls.at(-1)[0].panel).toBe(panel);
    const press = (key, repeat = false) => ctrl.handleKey({ key, repeat, preventDefault: vi.fn() });
    press("ArrowLeft");
    time += 135;
    press("ArrowUp");
    expect(ui.key).not.toHaveBeenCalled();
    press("Enter");
    expect(ui.key).toHaveBeenCalledOnce();
    time += 120;
    press("ArrowLeft", true);
    expect(ui.key).toHaveBeenCalledOnce();
    press("ArrowLeft");
    expect(ui.key).toHaveBeenCalledTimes(2);
  });

  it("refreshes a stale daily preview before starting a new date", () => {
    const { ctrl, ui, nextDay, resetGame } = controller(null);
    ctrl.open();
    const choose = ui.show.mock.calls[0][1];
    choose("tab:daily");
    nextDay();
    choose("daily");
    expect(resetGame).not.toHaveBeenCalled();
    expect(ui.show.mock.calls.at(-1)[0].daily.day).toBe("2026-12-28");
    choose("daily");
    expect(resetGame).toHaveBeenCalledWith("daily");
  });
});

import { describe, expect, it, vi } from "vitest";
import {
  beginBoss, bossIntent, enterPhase, resolveEnemyHealth, strikeWard, wardType,
} from "../src/combat/bossEncounter.js";
import { CHAPTERS, FIELD_GUIDE, ORIGINAL_SITES, LAST_TABLE, getVoyageEnemy } from "../src/data/expeditions.js";
import {
  encounterEnemy, getVoyageTarget, nextStop, startExpedition,
} from "../src/core/expedition.js";
import { createVoyageController } from "../src/core/voyageController.js";
import { codaAvailable, normalizeJournal, recordVoyage } from "../src/core/voyageJournal.js";

const specimen = id => "specimen:" + FIELD_GUIDE.findIndex(foe => foe.id === id);
const regions = ORIGINAL_SITES.map(chapter => chapter.id);
const recovered = { wins: ["maya"], rooms: regions };
const entry = { stats: {}, expedition: startExpedition(LAST_TABLE.mode), defeated: 1, wardBreaks: 0 };
const dealer = getVoyageEnemy("dealer");

function makeGame(journal) {
  const ui = { show: vi.fn(), hide: vi.fn(), key: vi.fn() };
  const state = {};
  const resetGame = vi.fn();
  const playSfx = vi.fn();
  const ctrl = createVoyageController({
    state, ui, resetGame, playSfx, setGameMode: mode => { state.mode = mode; },
    resetInputRepeat: vi.fn(), journal: { read: () => normalizeJournal(journal) },
  });
  ctrl.open();
  const choose = ui.show.mock.calls[0][1];
  const view = () => ui.show.mock.calls.at(-1)[0];
  return { ctrl, state, choose, view, resetGame, playSfx };
}

describe("the last deal", () => {
  it("gates second forms by individual chapter wins and resets on page change", () => {
    const { choose, view, ctrl } = makeGame(recovered);
    const flip = () => ctrl.handleKey({ key: "f", preventDefault: vi.fn() });
    choose("tab:fieldbook");
    choose(specimen("king"));
    flip();
    expect(view().secondForm).toBe(false);
    choose(specimen("dealer"));
    choose("form");
    expect(view().secondForm).toBe(false);
    choose(specimen("eclipsePriest"));
    flip();
    expect(view().secondForm).toBe(true);
    choose("form");
    expect(view().secondForm).toBe(false);
    flip();
    choose(specimen("mirror"));
    expect(view().secondForm).toBe(false);
    choose(specimen("eclipsePriest"));
    flip();
    choose("tab:medals");
    choose("tab:fieldbook");
    expect(view().secondForm).toBe(false);
  });

  it.each([null, { wins: regions }, { rooms: regions }, { wins: ["maya"], rooms: ["maya", "atlantis"] }])(
    "blocks premature entry from %j", data => {
      expect(codaAvailable(normalizeJournal(data))).toBe(false);
      const { choose, view, resetGame } = makeGame(data);
      choose("tab:medals");
      choose("folio:" + CHAPTERS.length);
      choose("lastDeal");
      expect(view().panel).toBe("folio");
      choose("chapter:casino");
      expect(view().panel).toBe("folio");
      expect(resetGame).not.toHaveBeenCalled();
    },
  );

  it("remembers a Maya-first ending, returns to the correct leaf and launches once", () => {
    const { choose, view, resetGame } = makeGame(recovered);
    choose("tab:medals");
    choose("folio");
    expect(view()).toMatchObject({ leaf: CHAPTERS.length, focus: "lastDeal" });
    choose("lastDeal");
    expect(view()).toMatchObject({ panel: "intro", chapter: LAST_TABLE, page: 0 });
    choose("back");
    expect(view()).toMatchObject({ panel: "folio", leaf: CHAPTERS.length });
    choose("back");
    expect(view().panel).toBe("medals");
    choose("folio");
    choose("lastDeal");
    for (let i = 0; i < 3; i += 1) choose("next");
    expect(resetGame).toHaveBeenCalledOnce();
    expect(resetGame).toHaveBeenCalledWith(LAST_TABLE.mode);
  });

  it("plays the miners' knock when the crystal speaks", () => {
    const { choose, playSfx } = makeGame({});
    choose("chapter:atlantis");
    choose("next");
    expect(playSfx).toHaveBeenLastCalledWith("signal");
    choose("next");
    expect(playSfx).toHaveBeenLastCalledWith("uiConfirm");
  });

  it("adds a one-battle board outside the regular atlas and daily pool", () => {
    const run = entry.expedition;
    expect(getVoyageTarget(run)).toBe(1);
    expect(encounterEnemy(run, 1)).toBe(dealer);
    expect(nextStop(run, 1)).toBeNull();
    expect(run.daily).toBeNull();
    const result = recordVoyage({ ...recovered, wins: ["maya", "egypt"] }, entry, "victory");
    expect(result.category).toBe("casino");
    expect(result.journal.boards.casino).toHaveLength(1);
    expect(result.journal.wins).toEqual(expect.arrayContaining(["maya", "egypt", "casino"]));
    expect(result.earned).not.toContain("atlas");
    expect(result.earned).not.toContain("daily");
    expect(result.journal.totals.dailyWins).toBe(0);
  });

  it.each([
    [1, "king", "firstDeal", { lines: 1, spinType: "T" }],
    [2, "tideKeeper", "lowTide", { lines: 2 }],
    [3, "eclipsePriest", "sunrise", { lines: 1, combo: 2 }],
    [4, "dealer", "dealer", { lines: 1 }],
  ])("changes both windup and weakness on card %i", (phase, type, intent, clear) => {
    const boss = enterPhase(beginBoss(dealer), phase);
    expect(wardType(boss)).toBe(type);
    expect(bossIntent(boss, 13, 1).intent).toBe(intent);
    const result = strikeWard(boss, clear);
    expect(result).toMatchObject({ factor: 1.35, delay: 2, break: true, boss: { breaks: 1 } });
    if (phase < 4) expect(strikeWard(boss, { lines: 1 }).factor).toBe(.65);
    else expect(bossIntent(boss, 13, 1)).toMatchObject({ damage: 20, garbage: 4, faster: 2 });
  });

  it("requires each card to be shown even after a huge hit, with no leftover charge", () => {
    let boss = beginBoss(dealer), hp = dealer.hp;
    for (let i = 0; i < 4; i++) {
      expect(boss.phase).toBe(i + 1);
      expect(boss.charge).toBe(0);
      ({ boss, hp } = resolveEnemyHealth(hp, dealer.hp, i ? 1 : 4000, { ...boss, charge: 1 }));
      if (i < 3) expect(boss.stored).toBe(hp);
    }
    expect(hp).toBe(0);
    expect(boss.stored).toBe(0);
  });
});

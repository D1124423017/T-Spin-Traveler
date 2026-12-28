import { describe, expect, it, vi } from "vitest";
import { CHAPTERS, FIELD_GUIDE, ORIGINAL_SITES, getVoyageEnemy } from "../src/data/expeditions.js";
import { ANSWERS, CHRONICLES, DECISION_PAGE, homecoming } from "../src/data/chronicle.js";
import { translations } from "../src/data/i18n.js";
import { startExpedition } from "../src/core/expedition.js";
import { createVoyageController } from "../src/core/voyageController.js";
import { bonusAvailable, codaAvailable, finaleAvailable, normalizeJournal, recordVoyage } from "../src/core/voyageJournal.js";
import { beginBoss, bossIntent, enterPhase, strikeWard, wardRule } from "../src/combat/bossEncounter.js";
import { createEncounterEffects } from "../src/combat/encounterEffects.js";
import { nextIsSealed } from "../src/combat/counter.js";

const ids = CHAPTERS.map(c => c.id);
const early = ORIGINAL_SITES.map(c => c.id);
const start = id => beginBoss(getVoyageEnemy(id));
const hit = (ward, lines, extra) => strikeWard(ward, { lines, combo: 1, ...extra });

function game(data) {
  const state = {};
  const journal = { read: () => normalizeJournal(data), finish: vi.fn() };
  const resetGame = vi.fn();
  const ui = { show: vi.fn(), key: vi.fn(), hide: vi.fn() };
  const controller = createVoyageController({
    state, ui, journal, resetGame, setGameMode(mode) { state.mode = mode; },
    resetInputRepeat: vi.fn(), playSfx: vi.fn(),
  });
  controller.open();
  return {
    journal, resetGame, choose: ui.show.mock.calls[0][1],
    screen: () => ui.show.mock.calls.at(-1)[0],
    press(key) { controller.handleKey({ key, preventDefault: vi.fn() }); },
  };
}

describe("seven sites and the return to the kingdom", () => {
  it("respects three-chapter saves and keeps the dealer independent of the last four chapters", () => {
    const old = { version: 1, name: "K", wins: [...early, "casino"], rooms: early,
      boards: { atlantis: [{ day: "2026-12-27", victory: true, wave: 4, score: 3910 }] },
      earned: { master: "2026-12-27" } };
    const before = JSON.stringify(old);
    const { screen, choose } = game(old);
    expect(screen().focus).toBe("chapter:babylon");
    expect(screen().journal).toMatchObject(old);
    expect(codaAvailable(screen().journal)).toBe(true);
    expect(finaleAvailable(screen().journal)).toBe(false);
    choose("finale");
    expect(screen().panel).toBe("atlas");
    expect(JSON.stringify(old)).toBe(before);
  });

  it("counts a win on every site in any order and never substitutes a vault, loss or daily victory", () => {
    expect(ids).toEqual(["egypt","atlantis","maya","babylon","qin","rapa","henge"]);
    let data = normalizeJournal({ wins: ["casino"] });
    const finish = (runMode, outcome = "victory") => {
      const expedition = startExpedition(runMode, { day: "2026-12-26" });
      const state = { expedition, runMode, defeated: 11, stats: {}, playerHp: 3, placed: 64 };
      data = recordVoyage(data, state, outcome, "2026-12-26").journal;
    };
    for (const ch of CHAPTERS.slice(1).reverse()) finish(ch.mode);
    finish("storyEgypt", "defeat");
    finish("daily");
    expect(finaleAvailable(data)).toBe(false);
    finish("storyEgypt");
    expect(finaleAvailable(data)).toBe(true);
    expect(bonusAvailable(data)).toBe(false);
    expect(codaAvailable(data)).toBe(false);
    expect(bonusAvailable({ ...data, rooms: ids.slice(1) })).toBe(false);
    expect(bonusAvailable({ ...data, rooms: ids })).toBe(true);
  });

  it.each(CHAPTERS.slice(1).map(c => [c.id,c.mode]))("reads all sixteen %s plates before a single launch", (id, mode) => {
    const { screen, choose, press, resetGame } = game({});
    choose("chapter:" + id);
    expect(new Set(CHRONICLES[id].panels).size).toBe(16);
    for (let i = 0; i < 16; i++) {
      expect(screen()).toMatchObject({ panel: "intro", page: i, chapter: { id } });
      for (const locale of Object.values(translations)) {
        const key = "voy." + id + ".p" + i;
        expect(locale[key]).toBeTruthy();
        expect(locale[key + ".voice"]).toBeTruthy();
      }
      if (i === 10) {
        press("ArrowLeft");
        expect(screen().page).toBe(9);
        press("ArrowRight");
      }
      expect(resetGame).not.toHaveBeenCalled();
      choose("next");
    }
    expect(resetGame).toHaveBeenCalledExactlyOnceWith(mode);
  });

  it.each([false,true])("lets the player backtrack at the trial without awarding progress (afterword %s)", bonus => {
    const { choose, screen, press, journal, resetGame } = game({ wins: ids, rooms: bonus ? ids : [] });
    press("v");
    for (let i = 0; i < DECISION_PAGE; i++) press("ArrowRight");
    choose("answer:invalid");
    choose("next");
    expect(screen().page).toBe(DECISION_PAGE);
    for (const answer of ANSWERS) {
      choose("answer:" + answer);
      expect(screen()).toMatchObject({ page: DECISION_PAGE + 1, answer });
      press("ArrowLeft");
      expect(screen().page).toBe(DECISION_PAGE);
    }
    choose("answer:knock");
    const pages = homecoming("knock", bonus);
    expect(pages).toHaveLength(bonus ? 14 : 12);
    expect(pages).not.toContain("fin07");
    expect(homecoming("card", bonus)).not.toContain("fin05");
    for (let i = DECISION_PAGE + 1; i < pages.length; i++) {
      expect(screen()).toMatchObject({ panel: "finale", page: i });
      choose("next");
    }
    expect(screen()).toMatchObject({ panel: "atlas", focus: "finale" });
    expect(journal.finish).not.toHaveBeenCalled();
    expect(resetGame).not.toHaveBeenCalled();
  });

  it("shows both branches, the bonus pages and the witnesses in both languages", () => {
    const all = new Set(ANSWERS.flatMap(a => homecoming(a,true)));
    expect(all.size).toBe(16);
    for (const locale of Object.values(translations)) {
      for (const key of all) {
        expect(locale["voy." + key]).toBeTruthy();
        expect(locale["voy." + key + ".voice"]).toBeTruthy();
      }
      for (const key of ["fin06", "fin12"]) expect(locale["voy." + key + ".saved"]).toBeTruthy();
      for (const { id } of FIELD_GUIDE) {
        const enemy = getVoyageEnemy(id);
        if (enemy.counter) expect(locale["voy.intent." + id]).toBeTruthy();
      }
    }
  });

  it("turns all three guide pages and wraps from the last secret opponent", () => {
    const { screen, choose, press } = game({ wins: ids, rooms: ids });
    choose("tab:fieldbook");
    press("PageDown");
    expect(screen().specimen).toBe(20);
    press("PageDown");
    expect(screen().specimen).toBe(40);
    press("PageDown");
    expect(screen().specimen).toBe(0);
    press("ArrowLeft");
    expect(FIELD_GUIDE[screen().specimen].id).toBe("dealer");
    press("ArrowRight");
    expect(screen().specimen).toBe(0);
  });
});

describe("anomalies at the last four sites", () => {
  it("alternates irrigation and flood, and drains a row only on a break", () => {
    const bull = start("wingBull");
    expect(bossIntent(bull,13,1)).toMatchObject({ intent: "lift", nextCharge: 1, damage: 9 });
    const charged = { ...bull, charge: 1 };
    expect(bossIntent(charged,13,1)).toMatchObject({ intent: "spill", nextCharge: 0, garbage: 3, drift: 2 });
    for (const n of [1,3]) expect(hit(charged,n)).toMatchObject({ break: true, drain: 1, boss: { charge: 0 } });
    for (const n of [2,4]) expect(hit(charged,n)).toMatchObject({ factor: .65, boss: { charge: 1 } });
    expect(bossIntent(enterPhase(charged,3),13,1).garbage).toBe(4);
  });

  it("turns the Qin flank when the attack launches, with a two or three drop seal", () => {
    const enemyType = getVoyageEnemy("tigerMarshal");
    const state = { enemyType, bossEncounter: start(enemyType.id), enemyAttackDamage: 13, queueHex: 0, upgrades: { defense: 0 } };
    const effects = createEncounterEffects({ state });
    expect(hit(state.bossEncounter,2).break).toBe(true);
    expect(hit(state.bossEncounter,1).factor).toBe(.65);
    const front = effects.launchEnemyAttack(7);
    expect(front.intent.intent).toBe("ranks");
    expect(wardRule(state.bossEncounter)).toBe("flank");
    expect(hit(state.bossEncounter,1).break).toBe(true);
    expect(hit(state.bossEncounter,2).factor).toBe(.65);
    const flank = effects.launchEnemyAttack(7);
    expect(flank.intent).toMatchObject({ intent: "flank", seal: 2 });
    expect(nextIsSealed(state)).toBe(false);
    effects.applyEnemyBoardEffect(enemyType,flank.intent);
    expect(nextIsSealed(state)).toBe(true);
    expect(state.queueHex).toBe(2);
    expect(bossIntent({ ...enterPhase(state.bossEncounter,3), charge: 1 }, 13, 1).seal).toBe(3);
  });

  it("only accepts a Single as a direct reply after three short calls", () => {
    let boss = start("breaker");
    for (let call = 1; call <= 3; call++) {
      expect(wardRule(boss)).toBe("breaker");
      expect(hit(boss,1).factor).toBe(.65);
      expect(hit(boss,3).break).toBe(true);
      expect(hit(boss,1,{ spinType: "tspin" }).break).toBe(true);
      const intent = bossIntent(boss,13,1);
      expect(intent).toMatchObject({ intent: "call" + call, garbage: 0, nextCharge: call });
      boss.charge = intent.nextCharge;
    }
    expect(bossIntent(boss,13,1)).toMatchObject({ intent: "swell", garbage: 4, nextCharge: 0 });
    expect(wardRule(boss)).toBe("answer");
    expect(hit(boss,2).factor).toBe(.65);
    expect(hit(boss,1)).toMatchObject({ break: true, boss: { charge: 0 } });
  });

  it("changes rules on the royal projection and shows each tell before the strike", () => {
    let boss = start("regent");
    for (const [index, rule] of ["wingBull","tigerMarshal","breaker","regent"].entries()) {
      boss = enterPhase(boss, index + 1);
      expect(boss.charge).toBe(0);
      expect(wardRule(boss)).toBe(rule);
      for (const locale of Object.values(translations)) {
        expect(locale["voy." + rule + ".weak"]).toBeTruthy();
        for (const charge of [0,1,2,3]) {
          const test = { ...boss, charge };
          expect(locale["voy.intent." + bossIntent(test,14,1).intent]).toBeTruthy();
          expect(locale["voy." + wardRule(test) + ".weak"]).toBeTruthy();
        }
      }
      boss.charge = 1;
    }
    expect(bossIntent(boss,14,1)).toMatchObject({ intent: "verdict", damage: 22, garbage: 3 });
    expect(hit(boss,4).factor).toBe(.65);
    expect(hit(boss,2,{ combo: 2 }).break).toBe(true);
    expect(hit(boss,1,{ spinType: "tspin" }).break).toBe(true);
  });
});

import { describe, it, expect, vi } from "vitest";
import {
  ACHIEVEMENTS, JOURNAL_KEY, achievementStatus, createVoyageJournal, makeEntry,
  normalizeJournal, playerName, recordVoyage,
} from "../src/core/voyageJournal.js";
import { startExpedition, localDay } from "../src/core/expedition.js";
import { META_PROGRESS_STORAGE_KEY } from "../src/core/metaProgress.js";
import { translations } from "../src/data/i18n.js";
import { CHAPTERS, REGION_ENEMIES } from "../src/data/expeditions.js";
import { EQUIPMENT_STYLES } from "../src/data/equipment.js";

const day = "2026-12-27";
function battle(mode, tweaks = {}) {
  return {
    expedition: startExpedition(mode, { day }), runMode: mode,
    stats: { damage: 325, maxCombo: 4, spins: 2 }, playerHp: 100,
    wardBreaks: 1, enemyHp: 0, enemyMaxHp: 300, defeated: 1,
    wave: 1, placed: 40, ...tweaks,
  };
}

describe("journey records", () => {
  it("separates daily data and locks the leaderboard date at departure", () => {
    const s = battle("daily");
    const x = recordVoyage(null, s, "victory", "2026-12-28");
    expect(x.category).toBe(day);
    expect(x.row.day).toBe(day);
    expect(x.rank).toBe(1);
    expect(x.journal.wins).toEqual([]);
    expect(x.journal.rooms).toEqual([]);
    expect(x.earned).toContain("daily");
    expect(recordVoyage(x.journal, s, "victory", day).earned).toEqual([]);
    expect(x.journal.totals.dailyWins).toBe(1);
    const other = recordVoyage(x.journal, battle("endless"), "defeat");
    expect(other.category).toBe("endless");
    expect(other.journal.boards[day]).toEqual([x.row]);
  });

  it("uses actual daily damage, fewer pieces and more HP instead of overkill", () => {
    const score = (changes, outcome = "victory") =>
      makeEntry(battle("daily", changes), outcome, normalizeJournal()).row.score;
    expect(score({})).toBeGreaterThan(score({ placed: 50 }));
    expect(score({})).toBeGreaterThan(score({ playerHp: 99 }));
    expect(score({})).toEqual(score({ stats: { damage: 50000 } }));
    expect(score({ enemyHp: 280 }, "defeat")).toBeLessThan(score({ enemyHp: 240 }, "defeat"));
    expect(score({ enemyHp: 1 }, "defeat")).toBeLessThan(score({ playerHp: 1, placed: 999 }));
  });

  it("tracks all twelve badges, including distinct chapters, rooms and styles", () => {
    let journal = normalizeJournal();
    for (const [i, c] of CHAPTERS.entries()) {
      const s = battle(c.mode, { metaProgress: { equipment: { styleId: EQUIPMENT_STYLES[i % 3].id } } });
      s.expedition.clearedSecret = true;
      journal = recordVoyage(journal, s, "victory", day).journal;
    }
    journal = recordVoyage(journal, battle("daily"), "victory", day).journal;
    expect(journal.wins).toEqual(CHAPTERS.map(c => c.id));
    expect(Object.keys(journal.earned)).toHaveLength(11);
    journal = recordVoyage(journal, battle("storyDealer"), "victory", day).journal;
    expect(journal.rooms).toHaveLength(7);
    expect(journal.styles).toHaveLength(3);
    expect(Object.keys(journal.earned)).toHaveLength(12);
    expect(achievementStatus(journal).every(item => item.progress === item.goal && item.date === day)).toBe(true);
  });

  it("keeps only the best ten and uses stable ties", () => {
    let journal = normalizeJournal();
    for (let pieces = 30; pieces < 45; pieces++) {
      journal = recordVoyage(journal, battle("daily", { placed: pieces }), "victory", day).journal;
    }
    const x = recordVoyage(journal, battle("daily", { placed: 30 }), "victory", day);
    expect(x.rank).toBe(2);
    const y = recordVoyage(x.journal, battle("daily", { placed: 100 }), "victory", day);
    expect(y.rank).toBeNull();
    expect(y.journal.boards[day].map(r => r.pieces)).toEqual([30, 30, 31, 32, 33, 34, 35, 36, 37, 38]);
  });

  it("retains 30 played dates without trimming story or earned progress", () => {
    let journal = recordVoyage(null, battle("storyMaya"), "victory", day).journal;
    for (let i = 1; i <= 40; i++) {
      const date = localDay(new Date(2026, 0, i));
      journal = recordVoyage(journal, battle("daily", { expedition: startExpedition("daily", { day: date }) }), "victory", date).journal;
    }
    expect(Object.keys(journal.boards)).toHaveLength(31);
    expect(journal.boards["2026-01-10"]).toBeUndefined();
    expect(journal.boards["2026-01-11"]).toHaveLength(1);
    expect(journal.boards.maya).toHaveLength(1);
    expect(journal.totals.dailyWins).toBe(40);
  });

  it("bounds display names and rejects malformed rows and dates", () => {
    expect(playerName("  \n<旅人>  ")).toBe("旅人");
    expect(playerName("")).toBe("NOA");
    expect([...playerName("✦旅人的星圖測試資料超出12字限制")]).toHaveLength(12);
    const j = normalizeJournal({
      rooms: ["fake", "egypt", "egypt"], boards: { bad: [{}], "2027-02-30": [{}], maya: [null, { day, score: -1 }] },
      totals: { kills: -1, combo: Infinity }, earned: { first: "tomorrow" },
    });
    expect(j.rooms).toEqual(["egypt"]);
    expect(Object.keys(j.boards)).toEqual(["maya"]);
    expect(j.boards.maya[0].score).toBe(0);
    expect(j.earned.first).toBeUndefined();
    expect(j.totals.kills + j.totals.combo).toBe(0);
  });

  it("is local-only and preserves the original save, meta progression and trials", () => {
    const values = new Map([
      ["tspin-traveler-save-v1", "old"], [META_PROGRESS_STORAGE_KEY, "loadout"],
      ["tst.riftTrials.v1", "trials"], ["tst.riftTrials.mirror.v1", "mirror"],
    ]);
    const original = [...values.entries()];
    const storage = () => ({ getItem: k => values.get(k) ?? null, setItem: (k,v) => values.set(k, v) });
    const log = createVoyageJournal(storage);
    log.rename("Sky");
    log.finish(battle("daily"), "victory");
    log.rename("Nova");
    expect(createVoyageJournal(storage).read().boards[day][0].name).toBe("Sky");
    expect(createVoyageJournal(storage).read().name).toBe("Nova");
    expect(values.delete(JOURNAL_KEY)).toBe(true);
    expect([...values.entries()]).toEqual(original);
  });

  it.each(["corrupt", '{"version":9}'])("leaves unrecognized storage intact and works in memory", text => {
    const setItem = vi.fn();
    const log = createVoyageJournal(() => ({ getItem: () => text, setItem }));
    log.rename("客人");
    log.finish(battle("daily"), "victory");
    expect(log.temporary).toBe(true);
    expect(log.read().boards[day][0].name).toBe("客人");
    expect(setItem).not.toHaveBeenCalled();
  });

  it("keeps the last score on quota failure", () => {
    const log = createVoyageJournal(() => ({ getItem: () => null, setItem: () => { throw Error("quota"); } }));
    log.finish(battle("storyEgypt"), "defeat");
    expect(log.temporary).toBe(true);
    expect(log.read().boards.egypt).toHaveLength(1);
  });

  it("localizes enemies, all journal badges, boss phases and format variables", () => {
    const keys = Object.keys(translations.zh).filter(key => /^(voy|style)\./.test(key));
    for (const id of Object.keys(REGION_ENEMIES)) {
      keys.push("enemy." + id + ".name", "enemy." + id + ".trait", "special." + id);
    }
    for (const a of ACHIEVEMENTS) keys.push("voy." + a.id + ".title", "voy." + a.id + ".goal");
    for (const c of CHAPTERS) for (const phase of [2,3,4]) keys.push("voy." + c.boss + ".p" + phase);
    for (const k of keys) {
      expect(translations.zh[k], k).toBeTruthy();
      expect(translations.en[k], k).toBeTruthy();
      const placeholders = text => (text.match(/\{\w+\}/g) || []).sort();
      expect(placeholders(translations.zh[k]), k).toEqual(placeholders(translations.en[k]));
    }
  });
});

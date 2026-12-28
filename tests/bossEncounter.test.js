import { describe, expect, it, vi } from "vitest";
import {
  beginBoss, bossIntent, currentIntent, enterPhase, phaseForHealth,
  dealEnemyDamage, resolveEnemyHealth, resolveEncounterStrike, strikeWard,
} from "../src/combat/bossEncounter.js";
import { CHAPTERS, getVoyageEnemy } from "../src/data/expeditions.js";

const single = { lines: 1, combo: 1 };
const start = id => beginBoss(getVoyageEnemy(id));

describe("boss encounters", () => {
  it("keeps non-boss enemies outside the ward system", () => {
    expect(beginBoss(getVoyageEnemy("thorn"))).toBeNull();
    expect(currentIntent({})).toBeNull();
    expect(strikeWard(null, single).factor).toBe(1);
  });

  it.each([
    ["king", { lines: 1, spinType: "full" }],
    ["king", { lines: 1, spinType: "all-mini" }],
    ["king", { lines: 4 }],
    ["tideKeeper", { lines: 2 }],
    ["eclipsePriest", { lines: 1, combo: 2 }],
  ])("%s can be broken by its own counter", (id, clear) => {
    const old = { ...start(id), charge: 1 };
    const hit = strikeWard(old, clear);
    expect(hit).toMatchObject({ break: true, factor: 1.35, delay: 2 });
    expect(hit.boss).toMatchObject({ charge: 0, shield: 0, breaks: 1, exposed: 2 });
    expect(old).toMatchObject({ charge: 1, shield: 3, breaks: 0 });
    expect(hit.drain).toBe(id === "tideKeeper" ? 2 : 0);
  });

  it.each(CHAPTERS.map(c => [c.boss]))("ordinary clears also crack %s and allow two follow-ups", id => {
    let boss = start(id);
    const ordinary = id === "wingBull" || id === "regent" ? { lines: 2, combo: 1 } : single;
    expect(strikeWard(boss, { lines: 0, spinType: "full", combo: 9 }).boss).toBe(boss);
    for (const shield of [2, 1]) {
      const hit = strikeWard(boss, ordinary);
      expect(hit.factor).toBe(.65);
      boss = hit.boss;
      expect(boss.shield).toBe(shield);
    }
    const opened = strikeWard(boss, ordinary);
    expect(opened.break).toBe(true);
    boss = enterPhase(opened.boss, 3);
    expect(boss.capacity).toBe(4);
    expect(boss.shield).toBe(0);
    for (let i = 1; i <= 2; i++) {
      const next = strikeWard(boss, single);
      expect(next.delay).toBe(0);
      expect(next.factor).toBe(1.35);
      boss = next.boss;
    }
    expect(boss).toMatchObject({ shield: 4, breaks: 1, exposed: 0 });
    expect(strikeWard(boss, ordinary).factor).toBe(.65);
  });

  it("keeps skipped thresholds, renewed wards and secret rewards consistent", () => {
    expect([100, 71, 70, 41, 40, 21, 20].map(hp => phaseForHealth(hp, 100))).toEqual([1, 1, 2, 2, 3, 3, 4]);
    const boss = beginBoss(getVoyageEnemy("king"), true);
    expect(boss.capacity).toBe(2);
    const final = enterPhase(boss, 4);
    expect(final.capacity).toBe(3);
    expect(enterPhase(final, 2)).toBe(final);
  });

  it("does not skip late phases, even with a lethal hit or a reflect", () => {
    const state = {
      bossEncounter: start("king"), enemyHp: 275, enemyMaxHp: 275, lastBossPhase: 1,
    };
    const phases = [];
    function signal(phase) {
      state.lastBossPhase = phase;
      phases.push(phase);
    }
    expect(dealEnemyDamage(state, 999, signal)).toBe(83);
    expect(state.enemyHp).toBe(192);
    expect(state.bossEncounter.stored).toBe(192);
    for (const expected of [110, 55, 0]) {
      dealEnemyDamage(state, 1, signal);
      expect(state.enemyHp).toBe(expected);
    }
    expect(phases).toEqual([2, 3, 4]);
    expect(state.bossEncounter.stored).toBe(0);
  });

  it.each(CHAPTERS)("keeps chained impacts on one drop from hiding a form in $id", chapter => {
    const state = {
      bossEncounter: start(chapter.boss), expedition: { chapter }, placed: 33,
      enemyHp: 100, enemyMaxHp: 100, lastBossPhase: 1,
    };
    const signal = vi.fn(phase => { state.lastBossPhase = phase; });
    const hit = amount => dealEnemyDamage(state, amount, signal);
    expect(hit(40)).toBe(30);
    expect(hit(37)).toBe(29);
    expect(state.bossEncounter).toMatchObject({ phase: 2, stored: 18, enteredOn: 33 });
    expect(state.enemyHp).toBe(41);
    state.placed++;
    expect(hit(11)).toBe(1);
    expect(hit(9)).toBe(19);
    expect(state.bossEncounter).toMatchObject({ phase: 3, stored: 18, enteredOn: 34 });
    state.placed++;
    expect(hit(20)).toBe(1);
    expect(hit(10)).toBe(19);
    expect(state.enemyHp).toBe(1);
    expect(state.bossEncounter).toMatchObject({ phase: 4, stored: 1 });
    state.placed++;
    expect(hit(1)).toBe(1);
    expect(state.enemyHp).toBe(0);
    expect(signal.mock.calls.flat()).toEqual([2, 3, 4]);
  });

  it("retains daily damage timing even for the same piece", () => {
    const state = {
      bossEncounter: start("king"), expedition: { chapter: CHAPTERS[0], daily: {} },
      placed: 3, enemyHp: 100, enemyMaxHp: 100, lastBossPhase: 1,
    };
    const signal = phase => { state.lastBossPhase = phase; };
    dealEnemyDamage(state, 85, signal);
    dealEnemyDamage(state, 8, signal);
    expect(state.enemyHp).toBe(40);
    expect(state.bossEncounter.phase).toBe(3);
  });

  it("carries the exact surplus once, without reapplying the ward multiplier", () => {
    const first = resolveEnemyHealth(100, 100, 49, start("tideKeeper"));
    expect(first).toMatchObject({ hp: 70, boss: { phase: 2, stored: 19 } });
    const second = resolveEnemyHealth(first.hp, 100, 7, first.boss);
    expect(second).toMatchObject({ hp: 44, boss: { phase: 2, stored: 0 } });
    expect(resolveEnemyHealth(100, 100, 120, null)).toEqual({ hp: 0, boss: null });
  });

  it("preserves royal pressure and speeds up with each late phase", () => {
    const attacks = [1, 2, 3, 4].map(phase => bossIntent(enterPhase(start("king"), phase), 14, 1, 11));
    expect(attacks.map(a => a.faster)).toEqual([0, 0, 1, 2]);
    expect(attacks.map(a => a.garbage)).toEqual([1, 2, 3, 4]);
    expect(attacks.map(a => a.intent)).toEqual(["king", "sandstorm", "royalHex", "royalHex"]);
  });

  it("alternates a surge with low tide and adds moving holes at phase two", () => {
    const boss = enterPhase(start("tideKeeper"), 2);
    const ebb = bossIntent(boss, 11, 1);
    const high = bossIntent({ ...boss, charge: ebb.nextCharge }, 11, 1);
    expect(ebb).toMatchObject({ intent: "lowTide", nextCharge: 1, garbage: 1, drift: 3 });
    expect(high).toMatchObject({ intent: "highTide", nextCharge: 0, garbage: 2 });
    expect(bossIntent({ ...boss, charge: 1, phase: 4 }, 11, 1)).toMatchObject({ damage: 14, garbage: 3 });
  });

  it("charges an interruptible eclipse faster at phase three", () => {
    const boss = start("eclipsePriest");
    expect(bossIntent(boss, 12, 0)).toMatchObject({ nextCharge: 1, damage: 9 });
    expect(bossIntent({ ...boss, charge: 1 }, 12, 0).intent).toBe("sunrise");
    const charged = { ...boss, phase: 3, charge: 1 };
    expect(bossIntent(charged, 12, 0)).toMatchObject({ intent: "totality", damage: 24, garbage: 2 });
    const interruption = strikeWard(charged, { lines: 1, combo: 2 });
    expect(bossIntent(interruption.boss, 12, 0).intent).toBe("sunrise");
  });

  it("applies break, delay, drain and road multiplier only once", () => {
    const state = {
      expedition: { power: 1.1 }, bossEncounter: start("tideKeeper"),
      pendingGarbage: 1, wardBreaks: 0, enemyCountdown: 2, floaters: [], bursts: [],
    };
    const playSfx = vi.fn();
    const ops = [], sources = { base: 100, weakness: 0 };
    const damage = resolveEncounterStrike(state, { lines: 4 }, 100, ops, sources, { t: s => s, playSfx });
    expect(damage).toBe(148);
    expect(sources.weakness).toBe(48);
    expect(ops).toHaveLength(2);
    expect(state).toMatchObject({ wardBreaks: 1, pendingGarbage: 0, enemyCountdown: 4, expedition: { key: true } });
    expect(playSfx).toHaveBeenCalledExactlyOnceWith("shieldBreak");
  });
});

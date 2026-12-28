import { describe, expect, it, vi } from "vitest";
import { counterAvailable, matchesCounter, tryCounter } from "../src/combat/counter.js";
import { encounterAudioEvent, FILE_SFX_EVENTS } from "../src/audio/audioEvents.js";
import { CHAPTERS, FIELD_GUIDE, getVoyageEnemy } from "../src/data/expeditions.js";
import { startExpedition, crossingEnemy, encounterEnemy } from "../src/core/expedition.js";
import { translations } from "../src/data/i18n.js";

describe("the last three locks", () => {
  it.each([
    ["ray", "undertow", { lines: 2 }, { lines: 1 }],
    ["eel", "discharge", { lines: 1 }, { lines: 2 }],
    ["macaw", "whistle", { lines: 1, combo: 2 }, { lines: 1, combo: 1 }],
    ["armadillo", "rubble", { lines: 3 }, { lines: 2 }],
  ])("advertises a cue and lets a skillful player interrupt %s before it attacks", (id, cue, good, bad) => {
    const enemy = getVoyageEnemy(id);
    expect(encounterAudioEvent("enemyWarn", null, id)).toBe(cue);
    expect(FILE_SFX_EVENTS[cue]).toHaveLength(1);
    for (const locale of ["zh", "en"]) {
      const t = translations[locale];
      for (const k of ["voy.counter", "voy.counterNow", "voy.countered", "voy.intent." + id, "voy.parry." + enemy.counter]) {
        expect(t[k], k).toBeTruthy();
      }
    }
    expect([0, 1, 2, 3, 4].map(n => counterAvailable(enemy, n))).toEqual([false, true, true, true, false]);
    const playSfx = vi.fn();
    const deps = { t: k => k, playSfx };
    const state = { enemyType: enemy, enemyCountdown: 4, pendingHits: [{ type: "enemy" }], floaters: [], bursts: [] };
    expect(tryCounter(state, good, 6, deps)).toBe(false);
    state.enemyCountdown = 2;
    expect(tryCounter(state, bad, 6, deps)).toBe(false);
    expect(state.enemyCountdown).toBe(2);
    expect(tryCounter(state, good, 6, deps)).toBe(true);
    expect(state.enemyCountdown).toBe(6);
    expect(state.pendingHits).toEqual([{ type: "enemy" }]);
    expect(tryCounter(state, good, 6, deps)).toBe(false);
    expect(playSfx).toHaveBeenCalledOnce();
    expect(playSfx).toHaveBeenCalledWith("parry");
    expect(state.floaters).toHaveLength(1);
    expect(matchesCounter(enemy.counter, { lines: 0, perfect: true })).toBe(false);
    expect(matchesCounter(enemy.counter, { lines: 4, perfect: true })).toBe(true);
  });
  it("admits a spin clear against jade armor and does not apply to bosses", () => {
    expect(matchesCounter("surge", { lines: 1, spinType: "tspin" })).toBe(true);
    for (const chapter of CHAPTERS) {
      expect(counterAvailable(getVoyageEnemy(chapter.boss), 1)).toBe(false);
    }
  });
});

describe("crossing routes", () => {
  it("has an independent encounter for every field guide entry", () => {
    const ids = FIELD_GUIDE.map(entry => entry.id);
    expect(new Set(ids).size).toBe(50);
    for (const id of ids) expect(getVoyageEnemy(id)).toMatchObject({ id });
  });
  it.each([
    ["storyEgypt", 6, "blue_slime", "beetle", null],
    ["storyAtlantis", 6, "thorn", "ray", "eel"],
    ["storyMaya", 6, "sentinel", "macaw", "armadillo"],
    ["storyBabylon", 6, "copperIbex", "inkSwift", "gateScorpion"],
    ["storyQin", 6, "clayBow", "chime", "halberd"],
    ["storyRapa", 6, "waveTurtle", "frigate", "stormPetrel"],
    ["storyHenge", 6, "glintOwl", "mossOx", "antler"],
  ])("%s displays the correct opponent and does not leak event penalties into the next wave", (mode, wave, easy, risky, elite) => {
    const run = startExpedition(mode);
    run.stage = "crossing";
    for (const event of ["camp", "well", "shrine", "blood", "debt", "chase"]) {
      const expected = ["camp", "well", "shrine"].includes(event) ? easy : risky;
      expect(crossingEnemy(run, event)).toBe(expected);
      run.event = event;
      expect(encounterEnemy(run, wave).id).toBe(expected);
      if (!elite) expect(encounterEnemy(run, wave + 1)).toBeNull();
      else {
        const foes = Array.from({ length: 5 }, (_, index) => encounterEnemy(run, wave + index));
        expect(foes.at(-1).id).toBe(elite);
        expect(new Set(foes.map(x => x.id))).toEqual(new Set(run.chapter.patrol));
        for (const [i, foe] of foes.entries()) {
          if (i === 0) continue;
          const original = getVoyageEnemy(foe.id);
          expect(foe).toEqual({ ...original, hp: Math.max(115, original.hp) + 10 * (wave + i - 1) });
        }
      }
    }
  });
});

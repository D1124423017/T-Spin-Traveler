import { describe, expect, it, vi } from "vitest";
import { createEncounterEffects } from "../src/combat/encounterEffects.js";
import { beginBoss, enterPhase } from "../src/combat/bossEncounter.js";
import { makeRunRandom } from "../src/core/expedition.js";
import { getVoyageEnemy } from "../src/data/expeditions.js";

function setup(id, phase = 1, daily = false, rng = vi.fn(() => 0.04)) {
  const enemy = { ...getVoyageEnemy(id), id, garbage: 2 };
  const state = {
    enemyType: enemy, enemyAttackDamage: 12, upgrades: { defense: 1 },
    board: [], wave: 1, guard: 0, lastGarbageHole: null, garbageHoleRun: 0,
    pendingGarbage: 0, mistGarbage: 0, garbageGrace: 0,
    queue: ["I", "J", "T", "L", "O", "Z", "S"], queueHex: 0, floaters: [],
    bossEncounter: enterPhase(beginBoss(enemy), phase),
    expedition: { daily, battleRandom: rng },
  };
  const effects = createEncounterEffects({
    state, t: x => x, getGarbageDelayForWave: () => 2,
    boardRight: 766, boardTop: 72, nextX: 800, nextY: 120,
  });
  const strike = (base = 5) => {
    const payload = effects.launchEnemyAttack(base);
    effects.applyEnemyBoardEffect(payload.enemy, payload.intent);
    return payload;
  };
  return { state, enemy, effects, strike, rng };
}

describe("enemy windup and board effects", () => {
  it("does not consume the battle RNG for HUD redraws or other non-random intents", () => {
    const { effects, enemy, state, rng, strike } = setup("mushroom");
    for (let i = 0; i < 50; i++) expect(effects.getEnemyAttackGarbagePreview(enemy)).toBe(3);
    expect(rng).not.toHaveBeenCalled();
    const old = state.queue.slice();
    expect(strike().garbageAdded).toBe(3);
    expect(state.queue).not.toEqual(old);
    expect(state.queue.slice(5)).toEqual(old.slice(5));
    expect(state.queue.slice().sort()).toEqual(old.sort());
    expect(state.queueHex).toBe(3);
  });
  it("honours a keeper's guard discount in both the forecast and the strike", () => {
    const { effects, state, enemy, strike, rng } = setup("keeper");
    for (const guard of [0, 3]) {
      state.guard = guard;
      const warned = effects.getEnemyAttackGarbagePreview(enemy);
      expect(warned).toBe(guard ? 1 : 2);
      expect(strike().garbageAdded).toBe(warned);
    }
    expect(rng).not.toHaveBeenCalled();
  });
  it("snapshots a sandstorm even when the king enters phase 3 during the attack", () => {
    const { enemy, effects, state } = setup("king", 2);
    const preview = effects.getEnemyAttackGarbagePreview(enemy);
    const shot = effects.launchEnemyAttack(5);
    state.bossEncounter = enterPhase(state.bossEncounter, 3);
    effects.applyEnemyBoardEffect(enemy, shot.intent);
    expect(shot.garbageAdded + state.pendingGarbage).toBe(preview);
    expect(state.queueHex).toBe(0);
    expect(state.garbageGrace).toBe(2);
  });
  it.each([false, true])("uses the daily seal instead of reordering a seeded bag, daily=%s", daily => {
    const { enemy, effects, state, strike } = setup("king", 4, daily);
    const queue = state.queue.slice();
    const warned = effects.getEnemyAttackGarbagePreview(enemy);
    const shot = strike();
    expect(shot.intent.intent).toBe(daily ? "royalSeal" : "royalHex");
    expect(state.queue.join("") === queue.join("")).toBe(daily);
    expect(state.queueHex).toBe(4);
    expect(state.enemyCountdown).toBe(3);
    expect(shot.garbageAdded + state.pendingGarbage).toBe(warned);
    expect(shot.damageTaken).toBe(11);
  });
  it("alternates tides, drifts only at impact and accelerates late attacks", () => {
    const { effects, state, strike } = setup("tideKeeper", 3);
    const low = effects.launchEnemyAttack(6);
    expect(state.mistGarbage).toBe(0);
    effects.applyEnemyBoardEffect(low.enemy, low.intent);
    expect(state.mistGarbage).toBe(4);
    expect(state.enemyCountdown).toBe(5);
    expect(strike(6).garbageAdded).toBe(low.garbageAdded + 2);
    expect(strike().garbageAdded).toBe(low.garbageAdded);
  });
  it.each([["mirror", 2], ["macaw", 3]])("hides %s's preview without changing its order", (id, duration) => {
    const { state, strike } = setup(id);
    const queue = state.queue.slice();
    strike();
    expect(state.queueHex).toBe(duration);
    expect(state.queue).toEqual(queue);
    state.queueHex = 4;
    strike();
    expect(state.queueHex).toBe(4);
  });
  it.each(["wisp", "mist", "eel"])("%s causes bounded drift on subsequent garbage", id => {
    const { state, effects, strike } = setup(id);
    strike();
    expect(state.mistGarbage).toBe(4);
    state.lastGarbageHole = 0;
    expect(effects.chooseGarbageHole(0, 9)).toBeGreaterThan(0);
    expect(state.mistGarbage).toBe(3);
    expect(effects.chooseGarbageHole(4, 4)).toBe(4);
  });
  it("replays clean and drifting rows within the active well", () => {
    function replay(seed) {
      const { effects, state } = setup("eel", 1, true, makeRunRandom(seed));
      const holes = [];
      for (let i = 0; i < 200; i++) {
        if (i % 13 === 0) state.mistGarbage = 4;
        state.lastGarbageHole = effects.chooseGarbageHole(3, 6);
        holes.push(state.lastGarbageHole);
      }
      expect(holes.every(x => x >= 3 && x <= 6)).toBe(true);
      return holes;
    }
    expect(replay(42)).toEqual(replay(42));
    expect(replay(43)).not.toEqual(replay(42));
  });
});

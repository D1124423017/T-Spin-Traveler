import { describe, expect, it, vi } from "vitest";
import { MIRROR_TRIALS, RIFT_TRIALS } from "../src/data/riftTrials.js";
import { translations } from "../src/data/i18n.js";
import { DEFAULT_CONTROLS } from "../src/input/controlSettingsConfig.js";
import { createTrialInputRouter } from "../src/input/trialInputRouter.js";
import { createRiftTrials, TRIAL_RECORD_KEY, MIRROR_RECORD_KEY } from "../src/core/riftTrials.js";
import { applyTrialMove, findTrialRoute, startTrialBoard } from "../src/tetris/trialBoard.js";
import { TRIAL_LAYOUT } from "../src/ui/trialLayout.js";

function session(initial = {}) {
  const store = new Map([[TRIAL_RECORD_KEY, JSON.stringify(initial)]]);
  const getStorage = () => ({ getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) });
  return { ...createRiftTrials({ getStorage }), store, getStorage };
}
const double = ["rotateCW", "softDrop", "rotateCW", "hardDrop"];

describe("rift puzzles", () => {
  it.each(MIRROR_TRIALS)("solves the mirrored $id within its displayed budget", level => {
    const { store, getStorage } = session();
    const trials = createRiftTrials({ getStorage });
    trials.act(MIRROR_TRIALS.indexOf(level));
    trials.act("mirror");
    const { trial, act } = trials;
    expect(trial.level).toBe(level);
    act("hint");
    expect(trial.route).toBeNull();
    const route = findTrialRoute(level, trial.position);
    expect(route.length).toBeLessThanOrEqual(level.limit);
    route.forEach(act);
    expect(trial.position.result).toBe("won");
    expect(JSON.parse(store.get(MIRROR_RECORD_KEY))[level.id]).toBe(route.length);
    expect(JSON.parse(store.get(TRIAL_RECORD_KEY))).toEqual({});
  });

  it("restores the original trial after spending the mirror budget and supports undo", () => {
    const trials = createRiftTrials({ getStorage: session().getStorage });
    trials.act("rotateCW");
    const original = trials.trial.position;
    trials.act("mirror");
    ["left", "right", "left", "right", "left"].forEach(trials.act);
    expect(trials.trial.position.result).toBe("limit");
    trials.act("undo");
    expect(trials.trial.position.result).toBeUndefined();
    expect(trials.trial.position.moves).toBe(4);
    trials.act("left");
    trials.act("continue");
    expect(trials.trial.position.moves).toBe(0);
    trials.act("mirror");
    expect(trials.trial.position).toBe(original);
  });

  it.each(RIFT_TRIALS)("has a legal solution for $id using only playable inputs", level => {
    let position = startTrialBoard(level);
    const original = JSON.stringify(position);
    const route = findTrialRoute(level, position);
    expect(JSON.stringify(position)).toBe(original);
    expect(route.length).toBeGreaterThan(1);
    for (const action of route) {
      const goal = level.goals[position.step];
      position = applyTrialMove(level, position, action);
      if (action === "hardDrop") {
        if (goal.lines) expect(position.last.cleared).toBe(goal.lines);
        if (goal.spin) expect(position.last.spin).toBe(goal.spin);
        if (goal.perfect) expect(position.last.perfect).toBe(true);
      }
    }
    expect(position.result).toBe("won");
    for (const lang of Object.values(translations)) {
      for (const key of ["trial", "goal", "tip"]) expect(lang[key + "." + level.id]).toBeTruthy();
    }
  });

  it("can follow a fresh hint after every move in all seven stages", () => {
    const { trial, act } = session();
    for (const level of RIFT_TRIALS) {
      expect(trial.level).toBe(level);
      act("hint");
      for (let i = 0; i < 20 && !trial.position.result; i++) act(trial.route[0]);
      expect(trial.position.result).toBe("won");
      act("continue");
    }
    expect(Object.keys(trial.records)).toHaveLength(7);
    expect(trial.index).toBe(0);
  });

  it("allows a floor rotation and preserves the exact pose through a zero-distance hard drop", () => {
    const { trial, act } = session();
    act("rotateCW");
    act("softDrop");
    const bottom = trial.position;
    act("softDrop");
    expect(trial.position).toBe(bottom);
    act("rotateCW");
    const pose = trial.position;
    act("hardDrop");
    expect(trial.position.last).toMatchObject({ cleared: 2, spin: "full", piece: pose.piece });
    act("undo");
    expect(trial.position).toBe(pose);
  });

  it("can back out of an impossible perfect clear and replan from a different position", () => {
    const { trial, act } = session();
    act(4);
    act("hardDrop");
    act("hint");
    expect(trial.route).toBeNull();
    act("undo");
    expect(trial.position.step).toBe(0);
    expect(trial.route[0]).toBe("right");
    act("right");
    expect(trial.route).toHaveLength(7);
    act("retry");
    expect(trial.position.moves).toBe(0);
    expect(trial.canUndo).toBe(false);
  });

  it("keeps misses out of the save and restores the best score across sessions", () => {
    const { trial, act, store, getStorage } = session();
    act("hardDrop");
    expect(trial.position.result).toBe("miss");
    expect(trial.records).toEqual({});
    act("continue");
    double.forEach(act);
    act("retry");
    ["right", "left", ...double].forEach(act);
    expect(trial.records.gate).toBe(4);
    expect([...store.keys()]).toEqual([TRIAL_RECORD_KEY]);
    const reloaded = createRiftTrials({ getStorage });
    expect(reloaded.trial.records).toEqual({ gate: 4 });
    expect(reloaded.trial.index).toBe(1);
  });

  it("supports restricted storage without interrupting play or saving invalid keys", () => {
    const { trial, act } = createRiftTrials({ getStorage: () => { throw new Error("disabled"); } });
    double.forEach(act);
    expect(trial.records).toEqual({ gate: 4 });
    expect(trial.offline).toBe(true);
    expect(session({ gate: 0, mirror: "bad", spire: 3, fake: 9 }).trial.records).toEqual({ spire: 3 });
  });

  it("uses custom keys, ignores repeat drops and keeps the guide separate from the board", () => {
    const trials = session();
    const setGameMode = vi.fn();
    const router = createTrialInputRouter({
      trials, setGameMode, playSfx: vi.fn(), toggleMute: vi.fn(),
      getControlKeys: action => action === "rotateCW" ? ["h"] : DEFAULT_CONTROLS[action],
    });
    const key = (key, repeat = false) => router.handleKeyDown({ key, repeat, preventDefault: vi.fn() });
    key("h");
    expect(trials.trial.position.piece.rotation).toBe(1);
    key("Tab");
    key(" ");
    key("Escape");
    expect(trials.trial.position.moves).toBe(1);
    expect(setGameMode).not.toHaveBeenCalled();
    key("ArrowDown");
    key("h");
    key(" ", true);
    expect(trials.trial.position.result).toBeUndefined();
    const lock = TRIAL_LAYOUT.controls.at(-1);
    router.handlePointerDown(lock.x + 5, lock.y + 5);
    expect(trials.trial.position.result).toBe("won");
    key("Escape");
    expect(setGameMode).toHaveBeenCalledWith("start");
  });
});

import { MIRROR_TRIALS, RIFT_TRIALS } from "../data/riftTrials.js";
import { applyTrialMove, findTrialRoute, startTrialBoard } from "../tetris/trialBoard.js";

export const TRIAL_RECORD_KEY = "tst.riftTrials.v1";
export const MIRROR_RECORD_KEY = "tst.riftTrials.mirror.v1";

function readRecords(storage, key) {
  const data = JSON.parse(storage.getItem(key) || "{}");
  const records = {};
  for (const { id } of RIFT_TRIALS) {
    const moves = data?.[id];
    if (Number.isSafeInteger(moves) && moves > 0) records[id] = moves;
  }
  return records;
}

export function createRiftTrials({ getStorage = () => globalThis.localStorage, now = () => performance.now() } = {}) {
  const practice = createSession(RIFT_TRIALS, TRIAL_RECORD_KEY, getStorage, now);
  const mirror = createSession(MIRROR_TRIALS, MIRROR_RECORD_KEY, getStorage, now);
  let current = practice;
  return {
    get trial() { return current.trial; },
    act(action) {
      if (action === "mirror" && !current.trial.guide) {
        const index = current.trial.index;
        current = current === practice ? mirror : practice;
        if (current.trial.index !== index) current.act(index);
        return "uiConfirm";
      }
      return current.act(action);
    },
  };
}

function createSession(levels, recordKey, getStorage, now) {
  let records = {};
  let offline = false;
  try {
    records = readRecords(getStorage(), recordKey);
  } catch {
    offline = true;
  }
  const trial = { records, offline, guide: false };
  const undo = [];

  function updateHint() {
    trial.route = trial.hints && !trial.position.result ? findTrialRoute(trial.level, trial.position) : null;
  }

  function select(index) {
    if (!Number.isInteger(index) || !levels[index]) return;
    undo.length = 0;
    trial.index = index;
    trial.level = levels[index];
    trial.position = startTrialBoard(trial.level);
    trial.hints = false;
    trial.canUndo = false;
    trial.route = null;
    trial.lockedAt = null;
  }

  function recordWin() {
    const id = trial.level.id;
    records[id] = Math.min(records[id] ?? Infinity, trial.position.moves);
    try {
      const storage = getStorage();
      for (const [key, count] of Object.entries(readRecords(storage, recordKey))) {
        records[key] = Math.min(records[key] ?? Infinity, count);
      }
      storage.setItem(recordKey, JSON.stringify(records));
      trial.offline = false;
    } catch {
      trial.offline = true;
    }
  }

  function act(action) {
    if (action === "guide") {
      trial.guide = !trial.guide;
      return trial.guide ? "uiConfirm" : "uiCancel";
    }
    if (trial.guide) return;
    if (typeof action === "number" && levels[action]) {
      if (action !== trial.index) select(action);
      return "uiConfirm";
    }
    if (action === "retry") {
      select(trial.index);
      return "uiConfirm";
    }
    if (action === "undo" && undo.length) {
      trial.position = undo.pop();
      trial.canUndo = undo.length > 0;
      trial.lockedAt = null;
      updateHint();
      return "uiCancel";
    }
    if (trial.position.result) {
      if (action !== "continue") return;
      if (trial.position.result !== "won") return act("retry");
      const next = levels.findIndex(level => !records[level.id]);
      select(trial.index + 1 < levels.length ? trial.index + 1 : Math.max(next, 0));
      return "uiConfirm";
    }
    if (action === "hint") {
      if (trial.level.limit) return;
      trial.hints = !trial.hints;
      updateHint();
      return trial.hints ? "spinReady" : "uiCancel";
    }
    if (action === "undo") return;
    const before = trial.position;
    const after = applyTrialMove(trial.level, before, action);
    if (before === after) return "invalidMove";
    undo.push(before);
    if (undo.length > 128) undo.shift();
    trial.canUndo = true;
    trial.position = after;
    if (trial.level.limit && !after.result && after.moves >= trial.level.limit) {
      trial.position = { ...after, result: "limit" };
      return "invalidRotate";
    }
    updateHint();
    if (action === "hardDrop") {
      trial.lockedAt = now();
      if (after.result === "won") {
        recordWin();
        return after.last.perfect ? "perfect" : "tspin";
      }
      if (after.result === "miss") return "invalidRotate";
      return after.last.cleared ? "bigClear" : "drop";
    }
    return action.startsWith("rotate") ? (after.piece.type === "T" ? "rotateT" : "rotate")
      : action === "softDrop" ? "softDrop" : "move";
  }

  select(Math.max(0, levels.findIndex(level => !records[level.id])));
  return { trial, act };
}

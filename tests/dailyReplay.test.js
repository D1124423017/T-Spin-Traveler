import { describe, expect, it, vi } from "vitest";
import {
  recordDailyLanding, completeDailyReplay, createReplayArchive,
  findReplayEvent, replayMoment, REPLAY_LIMIT, REPLAY_KEY,
} from "../src/core/dailyReplay.js";

function setup() {
  const state = {
    board: Array.from({ length: 25 }, () => Array(10).fill(null)),
    expedition: { region: "atlantis", daily: { day: "2026-12-28" } },
    playerHp: 92, guard: 3, enemyHp: 200, enemyMaxHp: 290,
    bossEncounter: { phase: 2 }, wardBreaks: 1, enemyCountdown: 2,
  };
  const piece = { type: "I", shape: [[1, 1, 1, 1]], x: 6, y: 24 };
  const row = { day: state.expedition.daily.day, name: "NOA", score: 19545, pieces: 3, victory: true };
  return { state, piece, row };
}

function record() {
  const { state, piece, row } = setup();
  state.board[24].fill("I", 6);
  recordDailyLanding(state, piece);
  state.board[24].fill("G", 0, 6);
  recordDailyLanding(state, piece, "all-mini");
  state.board[24].fill(null, 0, 6);
  state.enemyHp = 12;
  state.playerHp -= 12;
  state.wardBreaks++;
  state.bossEncounter.phase = 4;
  recordDailyLanding(state, piece);
  state.enemyHp = 0;
  return completeDailyReplay(state, row);
}

function memory(raw = null) {
  return {
    getItem: vi.fn(() => raw),
    setItem: vi.fn((k, text) => {
      expect(k).toBe(REPLAY_KEY);
      raw = text;
    }),
  };
}

describe("daily move record", () => {
  it("shows the new piece as it landed before rows disappear and adds a separate result", () => {
    const clip = record();
    expect(clip.frames).toHaveLength(4);
    const start = replayMoment(clip, 0);
    expect(start.board).toBe(".".repeat(196) + "iiii");
    const hit = replayMoment(clip, 1);
    expect(hit).toMatchObject({ move: 2, lines: 1, broken: true, spin: true, hurt: 0 });
    expect(hit.grid).toBe("GGGGGGiiii");
    expect(replayMoment(clip, 2)).toMatchObject({ shifted: true, hurt: 12, hp: 80 });
    expect(replayMoment(clip, 3)).toMatchObject({ last: true, foe: 0, move: 3, grid: "IIII" });
    expect(findReplayEvent(clip, 0, 1)).toBe(1);
    expect(findReplayEvent(clip, 0, 0)).toBe(1);
    expect(findReplayEvent(clip, 3, -1)).toBe(2);
    expect(findReplayEvent(clip, 1, -1)).toBe(0);
    expect(findReplayEvent(clip, 2, 1)).toBe(3);
  });
  it("does not alter play, serialize live frames in game state, or mix retries", () => {
    const { state, piece, row } = setup();
    const before = JSON.stringify(state);
    recordDailyLanding(state, piece);
    expect(JSON.stringify(state)).toBe(before);
    expect(completeDailyReplay(structuredClone(state), row)).toBeNull();
    expect(completeDailyReplay(state, row).frames).toHaveLength(2);
    expect(completeDailyReplay(state, row)).toBeNull();
    state.expedition.daily = null;
    recordDailyLanding(state, piece);
    expect(completeDailyReplay(state, row)).toBeNull();
    state.expedition = null;
    recordDailyLanding(state, piece);
    expect(completeDailyReplay(state, row)).toBeNull();
  });
  it("handles a top out, invisible landing cells and the four-wide walls", () => {
    const { state, piece, row } = setup();
    state.board[0].fill("S");
    state.board[24] = [..."UUUJJJJUUU"];
    recordDailyLanding(state, { ...piece, y: 0 });
    const clip = completeDailyReplay(state, row);
    expect(clip.frames[0]).toMatchObject({ lines: 1, grid: "UUUJJJJUUU" });
    expect(replayMoment(clip, 0).board).not.toContain("S");
  });
  it("caps marathon runs and preserves the actual placement numbers", () => {
    const { state, piece, row } = setup();
    row.pieces = REPLAY_LIMIT + 52;
    for (let i = 0; i < row.pieces; i++) recordDailyLanding(state, piece);
    const clip = completeDailyReplay(state, row);
    expect(clip.frames).toHaveLength(REPLAY_LIMIT + 1);
    expect(replayMoment(clip, 0).move).toBe(53);
    expect(replayMoment(clip, REPLAY_LIMIT).move).toBe(row.pieces);
  });
});

describe("archiving the best daily", () => {
  it("keeps the first place run after a less successful retry and reload", () => {
    const storage = memory();
    const archive = createReplayArchive(() => storage);
    const clip = record();
    expect(archive.remember(clip, 1)).toBe(true);
    expect(archive.remember({ ...clip, row: { ...clip.row, score: 2 } }, 2)).toBe(false);
    expect(archive.remember(clip, null)).toBe(false);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
    const reload = createReplayArchive(() => storage);
    expect(reload.best(clip.row)).toEqual(clip);
    expect(reload.best({ ...clip.row, name: "another" })).toBeNull();
    expect(reload.best({ ...clip.row, score: 2 })).toBeNull();
    const faster = { ...clip, row: { ...clip.row, score: 19999 } };
    expect(reload.remember(faster, 1)).toBe(true);
    expect(reload.best(clip.row)).toBeNull();
    expect(reload.best(faster.row)).toEqual(faster);
  });
  it("keeps up to 30 play dates, independent of ordering", () => {
    const storage = memory();
    const archive = createReplayArchive(() => storage);
    const clip = record();
    for (let n = 31; n > 0; n--) {
      const day = "2026-12-" + String(n).padStart(2, "0");
      archive.remember({ ...clip, row: { ...clip.row, day } }, 1);
    }
    expect(JSON.parse(storage.getItem()).clips).toHaveLength(30);
    expect(archive.best({ ...clip.row, day: "2026-12-01" })).toBeNull();
    expect(archive.best(clip.row)).toEqual(clip);
  });
  it.each(["{", '{"version":2}', '{"version":1,"clips":[{}]}'])("never overwrites unreadable or future archives", raw => {
    const storage = memory(raw);
    const archive = createReplayArchive(() => storage);
    const clip = record();
    expect(archive.best(clip.row)).toBeNull();
    expect(archive.remember(clip, 1)).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(archive.best(clip.row)).toEqual(clip);
  });
  it("refuses invalid tile data and keeps the best of this session if storage is full", () => {
    const storage = memory();
    storage.setItem.mockImplementation(() => { throw new Error("quota"); });
    const archive = createReplayArchive(() => storage);
    const clip = record();
    const broken = structuredClone(clip);
    broken.frames[0].grid = "<img>";
    expect(archive.remember(broken, 1)).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(archive.remember(clip, 1)).toBe(false);
    expect(archive.best(clip.row)).toEqual(clip);
  });
});

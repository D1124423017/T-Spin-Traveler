import { describe, expect, it, vi } from "vitest";
import { clearHeldInput, createPieceHandling, enterBoard } from "../src/input/pieceHandling.js";
import { createGameModeSetter } from "../src/core/gameModeHelpers.js";
import { collides, getVisiblePieceCells, makeBoard } from "../src/tetris/board.js";
import { createPiece, PIECE_TYPES } from "../src/tetris/pieces.js";

const hidden = 5;
function round(type = "T", arr = 28) {
  const state = {
    active: createPiece(type), board: makeBoard({ hidden }), input: {}, mode: "playing",
    countdownMs: 0, tuning: { das: 128, arr, softDrop: 12 }, dropTimer: 620, lockTimer: 507,
  };
  clearHeldInput(state.input);
  const move = (dx, dy) => {
    const p = state.active;
    if (collides(state.board, p, p.x + dx, p.y + dy, p.shape, { hidden })) return false;
    p.x += dx;
    p.y += dy;
    return true;
  };
  const playSfx = vi.fn();
  return { state, playSfx, ...createPieceHandling({ state, move, playSfx,
    isBattleCountdownActive: () => state.countdownMs > 0 }) };
}

describe("piece entry", () => {
  it.each(PIECE_TYPES)("shows all four %s cells immediately without starting midway through gravity", type => {
    const { state } = round(type);
    enterBoard(state, hidden, "U");
    const cells = getVisiblePieceCells(state.active, { hidden });
    expect(cells).toHaveLength(4);
    expect(Math.min(...cells.map(c => c.y))).toBe(0);
    expect(state.dropTimer).toBe(0);
    expect(state.lockTimer).toBeNull();
  });
  it.each([1, 4, 5, 7])("keeps normal rescue room if row %i of the upper board is occupied", row => {
    const { state } = round();
    state.board[row][4] = "G";
    enterBoard(state, hidden, "U");
    expect(state.active.y).toBe(0);
    expect(state.board[row][4]).toBe("G");
  });
  it("ignores permanent four-wide walls and leaves their cells untouched", () => {
    const { state } = round("I");
    state.board.forEach(r => r.forEach((_, i) => { if (i < 3 || i > 6) r[i] = "U"; }));
    enterBoard(state, hidden, "U");
    expect(state.active.y).toBe(4);
    expect(collides(state.board, state.active, 3, 4, state.active.shape, { hidden })).toBe(false);
    expect(state.board[5][2]).toBe("U");
  });
});

describe("keyboard continuity", () => {
  it("applies only the last still-held direction at GO and ignores released keys", () => {
    const c = round();
    c.state.countdownMs = 421;
    c.pressHorizontal(-1);
    c.pressHorizontal(1);
    c.releaseHorizontal(1);
    expect(c.state.active.x).toBe(3);
    expect(c.playSfx).not.toHaveBeenCalled();
    c.state.countdownMs = 0;
    c.startHeldInput();
    expect(c.state.active.x).toBe(2);
    c.releaseHorizontal(-1);
    c.updateHorizontalInput(400);
    expect(c.state.active.x).toBe(2);
  });
  it.each([1, 6, 16, 33])("repeats at the selected DAS and ARR with %i ms frames", interval => {
    const c = round();
    c.pressHorizontal(-1);
    let elapsed = 0;
    for (const [total, x] of [[127, 2], [128, 1], [155, 1], [156, 0]]) {
      while (elapsed < total) {
        const step = Math.min(total - elapsed, interval);
        c.updateHorizontalInput(step);
        elapsed += step;
      }
      expect(c.state.active.x).toBe(x);
    }
  });
  it("does not count time before the threshold twice", () => {
    const c = round("T", 16);
    c.pressHorizontal(-1);
    c.updateHorizontalInput(120);
    c.updateHorizontalInput(21);
    expect(c.state.active.x).toBe(1);
    c.updateHorizontalInput(3);
    expect(c.state.active.x).toBe(0);
  });
  it("keeps instant ARR charged after a hold or a placement", () => {
    const c = round("L", 0);
    c.pressHorizontal(-1);
    c.updateHorizontalInput(128);
    expect(c.state.active.x).toBe(0);
    c.state.active = createPiece("J");
    enterBoard(c.state, hidden, "U");
    c.updateHorizontalInput(6);
    expect(c.state.active.x).toBe(0);
    c.releaseHorizontal(-1);
    c.pressHorizontal(1);
    expect(c.state.active.x).toBe(1);
  });
  it("resets held keys on pause and prevents stale movement on resume", () => {
    const c = round();
    c.pressHorizontal(1);
    c.state.input.softDrop = true;
    const setMode = createGameModeSetter({ state: c.state, setDomOverlayMode() {}, setFeedbackMode() {} });
    setMode("paused");
    setMode("playing");
    c.updateHorizontalInput(500);
    expect(c.state.active.x).toBe(4);
    expect(c.state.input.softDrop).toBe(false);
    expect(c.state.input.right).toBe(false);
  });
  it("does not stack short soft-drop audio for every cell of a single frame", () => {
    const c = round();
    c.state.tuning.softDrop = 1;
    c.updateSoftDrop(13);
    expect(c.state.active.y).toBe(13);
    expect(c.playSfx).toHaveBeenCalledTimes(1);
  });
});

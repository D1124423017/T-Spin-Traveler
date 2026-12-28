import { describe, expect, it } from "vitest";
import { practiceMove, practicePath, practicePicture, practiceStart } from "../src/core/replayPractice.js";
import { applyTrialMove, startTrialBoard } from "../src/tetris/trialBoard.js";

const slot = Object.freeze({
  board: "OO.tZZ...LOOtttZZLLL".padStart(200, "."), type: "T",
  lines: 1, spin: true, last: false,
});
const replay = (start, actions) => actions.reduce(practiceMove, start);

describe("daily landing rehearsal", () => {
  it("recovers the December 28 T-Spin Single and keeps the source board untouched", () => {
    const start = practiceStart(slot);
    expect(start.target).toEqual([183,192,193,194]);
    expect(start.position.board).toHaveLength(20);
    expect(start.position.board.flat().filter(Boolean)).toHaveLength(12);
    const saved = structuredClone(start);
    const finished = replay(start, ["rotateCW", "left", "left", "softDrop", "rotateCCW", "hardDrop"]);
    expect(finished.position.result).toBe("won");
    expect(finished.position.last).toMatchObject({ cleared: 1, spin: "full" });
    expect(practicePicture(finished).board).toBe(slot.board);
    expect(practiceMove(finished, "left")).toBe(finished);
    expect(practiceMove(finished, "retry")).toEqual(start);
    expect(start).toEqual(saved);
  });

  it("accepts an alternate landing for comparison and can hint a reproducible route", () => {
    const start = practiceStart(slot);
    const different = practiceMove(start, "hardDrop");
    expect(different.position.result).toBe("miss");
    expect(practicePicture(different).board).not.toBe(slot.board);
    expect(practicePath(different)).toBeNull();
    let cursor = practiceMove(practiceMove(different, "retry"), "hint");
    for (let i = 0; !cursor.position.result && i < 15; i++) {
      cursor = practiceMove(cursor, practicePath(cursor)[0]);
    }
    expect(cursor.position.result).toBe("won");
    expect(cursor.hints).toBe(true);
    expect(practiceMove(cursor, "hint").hints).toBe(false);
  });

  it("does not count another equally good landing as the recorded one", () => {
    const f = { board: "oo........oo........".padStart(200, "."), type: "O", lines: 0 };
    const start = practiceStart(f);
    expect(practicePicture(start).ghost).toEqual([184,185,194,195]);
    expect(practiceMove(start, "hardDrop").position.result).toBe("miss");
    expect(replay(start, practicePath(start)).position.result).toBe("won");
  });

  it("keeps wall columns during a four-wide rehearsal and detects the actual floor", () => {
    const f = { board: "UUU....UUU".repeat(19) + "UUUiiiiUUU", type: "I", lines: 1 };
    const start = practiceStart(f);
    expect(practiceMove(start, "right")).toBe(start);
    expect(practicePicture(start).ghost).toEqual([193,194,195,196]);
    expect(practiceMove(start, "hardDrop").position).toMatchObject({ result: "won", last: { cleared: 1 } });
    const level = { rows: [], pieces: ["I"], goals: [{}] };
    expect(applyTrialMove(level, startTrialBoard(level), "hardDrop").board).toHaveLength(11);
  });

  it.each([
    null, { ...slot, last: true }, { ...slot, type: "Z" }, { ...slot, type: "TT" },
    { ...slot, board: slot.board.slice(1) }, { ...slot, board: slot.board.replace("t", ".") },
    { ...slot, board: "X" + slot.board.slice(1) }, { ...slot, board: "GGGGGGGGGG" + slot.board.slice(10) },
  ])("declines an incomplete, invalid, blocked or terminal frame", frame => {
    expect(practiceStart(frame)).toBeNull();
  });
});

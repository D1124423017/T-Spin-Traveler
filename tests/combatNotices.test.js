import { describe, it, expect, vi } from "vitest";
import { createCombatFeedbackRenderer } from "../src/ui/combatFeedbackRenderer.js";

function feedback({ floaters = [], combatPopups = [], ...options } = {}) {
  const state = { floaters, combatPopups, ...options };
  const ctx = {
    canvas: { height: 720 },
    measureText: text => ({ width: text.length * 19 }),
    createLinearGradient: () => ({ addColorStop: vi.fn() }),
  };
  for (const method of [
    "save", "restore", "strokeText", "fillText", "beginPath", "rect", "clip", "translate",
    "rotate", "scale", "moveTo", "lineTo", "closePath", "fill", "stroke", "quadraticCurveTo",
    "arc", "fillRect",
  ]) ctx[method] = vi.fn();
  const label = vi.fn();
  const draw = createCombatFeedbackRenderer({
    ctx, state, boardX: 476, label, canvasFont: (_, n) => n + "px serif", hexToRgba: color => color,
    clamp: (n, min, max) => Math.max(min, Math.min(max, n)),
  });
  return { ...draw, ctx, state, label };
}

function note(text, x = 621, life = 900) {
  return { text, life, color: "#fff", x, y: 150 };
}

describe("battle notices", () => {
  it.each([{}, { expedition: {} }, { bossEncounter: {} }])("groups simultaneous text away from both the well and the queue in %j", mode => {
    const floaters = [
      note("older"), note("guard", 86), note("first"), note("second"), note("first"),
      note("4-WIDE"), note("-45", 930), note("expired", 86, 10),
    ];
    const { ctx, drawFloaters, label } = feedback({ ...mode, floaters });
    drawFloaters();
    expect(label).not.toHaveBeenCalled();
    expect(ctx.fillText.mock.calls).toEqual([
      ["guard", 194, 258, 285], ["4-WIDE", 1060, 645, 336],
      ["first", 1060, 622, 336], ["second", 1060, 599, 336],
    ]);
    expect(ctx.save.mock.calls.length).toBe(ctx.restore.mock.calls.length);
    expect(floaters).toHaveLength(8);
  });

  it("preserves the dedicated tutorial prompts", () => {
    const { label, drawFloaters } = feedback({ tutorial: { active: true }, floaters: [note("step")] });
    drawFloaters();
    expect(label).toHaveBeenCalledWith("step", 621, 150, 28, "#fff");
  });

  it("fits only the newest long combo in the space before the board and restores the clip", () => {
    const popup = {
      type: "tspin", text: "T-SPIN + COMBO + B2B", subText: "125 DMG", x: 372, y: 420,
      seed: 10, life: 850, maxLife: 1000, scale: 1.13,
    };
    const { state, drawCombatPopups, ctx } = feedback({ combatPopups: [popup, { ...popup, text: "old" }] });
    drawCombatPopups();
    expect(ctx.rect).toHaveBeenCalledWith(0, 0, 458, 720);
    expect(ctx.fillText.mock.calls.map(([text]) => text)).toEqual([popup.text, popup.subText]);
    const x = ctx.translate.mock.calls[0][0];
    const scale = ctx.scale.mock.calls[0][0];
    const width = ctx.fillText.mock.calls[0][3];
    expect(x).toBeGreaterThan(0);
    expect(x + scale * width).toBeLessThan(458);
    expect(ctx.save.mock.calls.length).toBe(ctx.restore.mock.calls.length);
    state.expedition = {};
    drawCombatPopups();
    expect(ctx.fillText).toHaveBeenCalledTimes(2);
  });
});

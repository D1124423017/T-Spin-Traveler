import { afterEach, describe, expect, it, vi } from "vitest";
import { drawDistantScene, recoilDistance } from "../src/render/battleDepth.js";
import { drawLandingFeedback, landingStamp } from "../src/render/landingFeedback.js";
import { drawGameplayFrame } from "../src/render/gameplayRenderer.js";

import { getEntryGuide } from "../src/render/battleBoardRenderer.js";
import { createPiece, PIECE_TYPES } from "../src/tetris/pieces.js";

describe("high stacks", () => {
  it.each(PIECE_TYPES)("tracks %s until it enters the board without moving or rotating the piece", type => {
    const piece = createPiece(type);
    const guide = getEntryGuide(piece, 5, 29);
    expect(guide).toHaveLength(4);
    expect(guide.every(c => c.y >= -20 && c.y + c.size <= -2)).toBe(true);
    const shifted = getEntryGuide({ ...piece, x: piece.x + 1 }, 5, 29);
    expect(shifted[0].x - guide[0].x).toBe(29);
    expect(getEntryGuide({ ...piece, y: 5 }, 5, 29)).toHaveLength(0);
    expect(piece).toEqual(createPiece(type));
  });
  it("aligns a rotated I with the rightmost column inside the HUD gap", () => {
    const cells = getEntryGuide({ x: 7, y: 0, shape: Array(4).fill([0, 0, 1, 0]) }, 5, 29);
    expect(cells).toHaveLength(4);
    expect(cells.every(c => c.x >= 9 * 29 && c.x + c.size < 10 * 29 && c.y >= -20)).toBe(true);
    expect(new Set(cells.map(c => c.y)).size).toBe(4);
  });
});

const gradient = () => ({ addColorStop: vi.fn() });
function painter() {
  return {
    drawImage: vi.fn(), save: vi.fn(), restore: vi.fn(), fillRect: vi.fn(), clearRect: vi.fn(),
    translate: vi.fn(), scale: vi.fn(), createLinearGradient: vi.fn(gradient), createRadialGradient: vi.fn(gradient),
  };
}
afterEach(() => vi.unstubAllGlobals());

describe("visual depth", () => {
  it("softens each backdrop once and replaces the cache after a stage or size change", () => {
    const ctx = painter(), layer = painter(), image = { naturalWidth: 1600, naturalHeight: 900 };
    const createElement = vi.fn(() => ({ getContext: () => layer }));
    vi.stubGlobal("document", { createElement });
    for (const region of ["egypt", "egypt", "maya"]) drawDistantScene(ctx, image, 1280, 720, region, vi.fn());
    drawDistantScene(ctx, image, 960, 540, "maya", vi.fn());
    expect(createElement).toHaveBeenCalledTimes(3);
    expect(layer.drawImage).toHaveBeenCalledTimes(3);
    expect(layer.filter).toContain("blur");
    expect(ctx.filter).toBeUndefined();
    expect(ctx.drawImage).toHaveBeenCalledTimes(4);
    expect(ctx.drawImage.mock.calls[0][0]).toBe(ctx.drawImage.mock.calls[1][0]);
    expect(ctx.drawImage.mock.calls[2][0]).not.toBe(ctx.drawImage.mock.calls[3][0]);
  });

  it("keeps the image visible if the offscreen canvas cannot be allocated", () => {
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
    const cover = vi.fn(), image = {};
    drawDistantScene(painter(), image, 1280, 720, "maya", cover);
    expect(cover).toHaveBeenCalledWith(image, 0, 0, 1280, 720);
  });

  it("gives a stronger hit more recoil and settles within 215 ms", () => {
    expect(recoilDistance(-1, 1)).toBe(0);
    expect(recoilDistance(0, 1)).toBe(0);
    expect(recoilDistance(44, 2)).toBeGreaterThan(recoilDistance(44, 1));
    expect(recoilDistance(44, 2)).toBeGreaterThan(10);
    expect(recoilDistance(215, 2)).toBe(0);
  });

  it.each([true, false])("isolates all camera motion from the board and HUD (reduced = %s)", reduced => {
    vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
    const ctx = painter(), stack = [];
    let moving = false;
    ctx.save = () => stack.push(moving);
    ctx.restore = () => { moving = stack.pop() || false; };
    ctx.translate = () => { moving = true; };
    const frame = {ctx, width:1280, height:720, state:{debug:{}, mode:"playing", shake:11}, now:98,
      drawBackground: () => expect(moving).toBe(!reduced) };
    for (const name of ["Panels","Player","TraitList","Enemy","Board","SidePieces","AttackEffects","Bursts",
      "Particles","Floaters","CombatPopups","BossPhaseWarning","BattleCountdown","FirstWaveCombatHint",
      "TutorialPrompt","PerfectClearFx","Overlay","Settings"]) frame["draw" + name] = () => expect(moving).toBe(false);
    drawGameplayFrame(frame);
    expect(stack).toHaveLength(0);
  });
});

describe("landings", () => {
  const cells = [
    { x: 3, y: 18, row: 0, boardY: 23 }, { x: 3, y: 19, row: 1, boardY: 24 },
    { x: 4, y: 19, row: 1, boardY: 24 }, { x: 5, y: 19, row: 1, boardY: 24 },
  ];
  it("draws a single short streak per occupied column and fades away without delaying play", () => {
    const stamp = landingStamp(cells, 5, 0, "#ffad30", 10);
    expect(stamp.columns).toHaveLength(3);
    expect(stamp.columns[0]).toEqual({ x: 3, start: 0, end: 20 });
    const ctx = painter();
    drawLandingFeedback(ctx, stamp, 29, 22, false);
    expect(ctx.createLinearGradient).toHaveBeenCalledTimes(3);
    expect(ctx.restore).toHaveBeenCalledOnce();
    drawLandingFeedback(ctx, stamp, 29, 154, false);
    expect(ctx.restore).toHaveBeenCalledOnce();
  });
  it("keeps cleared cells empty and omits trails in reduced motion", () => {
    const ctx = painter();
    drawLandingFeedback(ctx, landingStamp(cells, 5, 1, "#ffad30", 0), 29, 18, true);
    expect(ctx.createLinearGradient).not.toHaveBeenCalled();
    expect(ctx.fillRect).toHaveBeenCalledTimes(3);
  });
  it("uses a shorter contact without a flight trail for a natural lock", () => {
    const ctx = painter(), stamp = landingStamp(cells, null, 0, "#ffad30", 0);
    drawLandingFeedback(ctx, stamp, 29, 8, false);
    drawLandingFeedback(ctx, stamp, 29, 98, false);
    expect(ctx.createLinearGradient).not.toHaveBeenCalled();
    expect(ctx.fillRect).toHaveBeenCalledTimes(7);
  });
});

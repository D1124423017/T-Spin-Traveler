import { describe, expect, it, vi } from "vitest";
import { createAttackEffectRenderer } from "../src/render/attackEffectRenderer.js";
import { createEffectStateUpdater } from "../src/render/effectStateUpdater.js";
import { createBattleParticleRenderer } from "../src/render/battleParticleRenderer.js";
import { createHudLayout } from "../src/ui/hudLayout.js";

const layout = createHudLayout({ boardX: 475, boardY: 65, cols: 10, rows: 20, tile: 30 });
function pen() {
  const ctx = {
    canvas: { width: 1280, height: 720 },
    globalAlpha: 1, globalCompositeOperation: "source-over",
  };
  const stack = [];
  for (const f of ["rect", "beginPath", "clip", "translate", "arc", "fill", "stroke", "moveTo", "quadraticCurveTo"]) {
    ctx[f] = vi.fn();
  }
  ctx.save = () => stack.push([ctx.globalAlpha, ctx.globalCompositeOperation]);
  ctx.restore = () => { [ctx.globalAlpha, ctx.globalCompositeOperation] = stack.pop() };
  return ctx;
}

describe("painted attack choreography", () => {
  it("keeps clocked attacks in sync with poses and contact after a slow frame", () => {
    const state = {
      enemyHp: 50, enemyHpDisplay: 50, enemyHpTrail: 50, shake: 0, b2bBrokenFlash: 0,
      enemyHit: 0, enemyHitIntensity: 0, playerHit: 0, lineFlash: [], floaters: [],
      operationReadouts: [], combatPopups: [], particles: [], bursts: [],
      attacks: [
        { type: "player", startedAt: 0, life: 680, duration: 680 },
        { type: "enemy", startedAt: 120, life: 400, duration: 400 },
        { type: "wave", life: 200 },
      ],
    };
    const { tickEffects } = createEffectStateUpdater({ state, now: () => 540, processPendingHits: vi.fn() });
    tickEffects(34);
    expect(state.attacks.map(({ type, life }) => [type, life])).toEqual([["player", 140], ["wave", 166]]);
  });

  it.each(["player", "enemy"])("protects the meters and fades the %s wave across the well", (type) => {
    const ctx = pen();
    const state = { attacks: [] };
    const painted = [];
    const art = { image: {}, durationMs: 500, alpha: 1, scale: 1.5 };
    const config = {
      intensity: 1, projectile: { ...art, startMs: 0 }, impact: { ...art, startMs: 500 },
    };
    const renderer = createAttackEffectRenderer({
      ctx, state, uiLayout: layout, isImageReady: () => true,
      resolvePlayerAttackVfx: () => config, resolveEnemyAttackVfx: () => config,
      drawSpriteAnimationFrame: () => painted.push([ctx.globalAlpha, ctx.globalCompositeOperation]),
    });
    for (const x of [625, 1050]) {
      state.attacks = [{ type, x0: x, x1: x, y0: 453, y1: 453, duration: 1000, life: 750 }];
      renderer.drawAttackEffects();
    }
    expect(painted[0][0]).toBeLessThan(painted[1][0] / 3);
    expect(painted[1][1]).toBe("source-over");
    expect(ctx.clip).toHaveBeenCalledWith("evenodd");
    for (const box of [layout.playerPanel, layout.enemyPanel]) {
      expect(ctx.rect).toHaveBeenCalledWith(box.x - 1, box.y - 1, box.w + 2, box.h + 2);
    }
    expect(ctx.globalAlpha).toBe(1);
  });

  it("keeps clear bursts and death particles below both readouts", () => {
    const ctx = pen();
    const state = {
      bursts: [{ life: 50, duration: 90, x: 994, y: 346, intensity: 1, radius: 100 }],
      particles: [{ life: 60, x: 244, y: 300, size: 2 }],
    };
    const fx = createBattleParticleRenderer({ state, ctx, uiLayout: layout });
    fx.drawBursts();
    fx.drawParticles();
    expect(ctx.clip.mock.calls).toEqual([["evenodd"], ["evenodd"]]);
    expect(ctx.fill).toHaveBeenCalledTimes(2);
    expect(ctx.globalCompositeOperation).toBe("source-over");
  });
});

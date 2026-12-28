import {
  resetCanvasFrame,
  resetCanvasTransform,
} from "./renderStyles.js";

export function drawGameplayFrame({
  ctx,
  width,
  height,
  state,
  now = performance.now(),
  drawBackground,
  drawPanels,
  drawPlayer,
  drawTraitList,
  drawEnemy,
  drawBoard,
  drawSidePieces,
  drawAttackEffects,
  drawBursts,
  drawParticles,
  drawFloaters,
  drawCombatPopups,
  drawBossPhaseWarning,
  drawBattleCountdown,
  drawFirstWaveCombatHint,
  drawTutorialPrompt,
  drawPerfectClearFx,
  drawOverlay,
  drawSettings,
} = {}) {
  state.debug.lastDrawAt = now;
  resetCanvasFrame(ctx, width, height);
  ctx.save();
  try {
    // The board is the reticle. Give only the scenery a little impact drift.
    ctx.save();
    try {
      if (state.shake && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        const drift = Math.sin(now * .046) * Math.min(3, state.shake * .29);
        ctx.translate(-4 + drift, -2);
        ctx.scale((width + 8) / width, (height + 4) / height);
      }
      drawBackground();
    } finally {
      ctx.restore();
    }
    drawPanels();
    drawPlayer();
    drawTraitList();
    drawEnemy();
    drawBoard();
    drawSidePieces();
    drawAttackEffects();
    drawBursts();
    drawParticles();
    drawFloaters();
    drawCombatPopups();
    drawBossPhaseWarning();
    drawBattleCountdown();
    drawFirstWaveCombatHint();
    drawTutorialPrompt();
    drawPerfectClearFx();
    drawOverlay();
    if (!["start", "guide", "upgrade", "equipment", "metaUpgrade", "victory", "defeat"].includes(state.mode)) {
      drawSettings();
    }
  } finally {
    ctx.restore();
    resetCanvasTransform(ctx);
  }
}

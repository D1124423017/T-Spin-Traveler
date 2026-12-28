import { getAnimationFrameInfo } from "./animationTiming.js";
import { clamp } from "./drawUtils.js";

export function createPlayerStageRenderer({
  ctx,
  state,
  uiLayout,
  characterBaselines,
  heroAnimations,
  heroLevelUpEffect,
  playerHitAnimation,
  heroHitDurationMs,
  debugHudEnabled,
  getDebugArtTuning,
  getBaselineAnchorY,
  alignDrawBoxToBaseline,
  drawHpBar,
  drawGuardMeter,
  drawStageGlow,
  drawPresentationSigil,
  drawCharacterShadow,
  drawHeroIdleBase,
  drawFallbackHeroAttackAnimation,
  drawPlayerRelicProgress,
  drawSpriteAnimationFrame,
  isImageReady,
  t,
  now = () => performance.now(),
} = {}) {
  function drawPlayer() {
    const hit = state.playerHit > 0;
    const panel = uiLayout.playerPanel;
    const stage = uiLayout.playerStage;
    const pad = uiLayout.panelPadding;
    const left = panel.x + pad;
    const innerW = panel.w - pad * 2;
    drawHpBar(
      left,
      panel.y + 84,
      innerW,
      20,
      state.playerHp,
      state.playerMaxHp,
      hit ? "#ff7771" : "#5ecabd",
      t("hp"),
    );
    drawGuardMeter(left, panel.y + 122, innerW);
    ctx.save();
    const pose = characterBaselines.player;
    const artTuning = getDebugArtTuning({ enabled: debugHudEnabled });
    const playerScale = pose.scale * artTuning.playerScale;
    const centerX = stage.x + stage.w / 2 + pose.centerOffsetX;
    const anchorY = getBaselineAnchorY(pose.groundY, pose.localY, playerScale);
    drawStageGlow(centerX, pose.groundY, pose.glowRadius, "#eabe79");
    drawPresentationSigil(centerX, pose.groundY + pose.sigilYOffset, pose.sigilRadius, "#eabe79");
    ctx.translate(centerX, anchorY);
    ctx.scale(playerScale, playerScale);
    drawCharacterShadow(0, pose.localY, pose.shadowW, "#eabe79");

    ctx.save();
    const bob = hit ? 0 : Math.sin(now() * 0.0025) * 1.2;
    ctx.translate(0, bob);
    drawHeroSprite(hit);
    ctx.restore();
    ctx.restore();
    drawPlayerRelicProgress();
  }

  function drawHeroSprite(hit) {
    ctx.save();
    ctx.shadowColor = "rgba(5, 14, 24, 0.8)";
    ctx.shadowBlur = 9;

    if (drawPlayerHitAnimationFrame()) {
      ctx.restore();
      return;
    }

    if (hit) {
      ctx.shadowColor = "rgba(255,154,116,.94)";
      ctx.shadowBlur = 14;
    }

    if (drawHeroAnimationFrame()) {
      ctx.restore();
      return;
    }

    drawHeroIdleBase();
    drawHeroLevelUpEffect();
    ctx.restore();
  }

  function drawPlayerHitAnimationFrame() {
    if (state.playerHit <= 0 || !isImageReady(playerHitAnimation.image)) return false;
    const elapsed = clamp(heroHitDurationMs - state.playerHit, 0, heroHitDurationMs);
    const artTuning = getDebugArtTuning({ enabled: debugHudEnabled });
    const draw = alignDrawBoxToBaseline(
      playerHitAnimation.draw,
      characterBaselines.player.localY,
      {
        scale: characterBaselines.player.animationScale * artTuning.heroAttackScale,
        bottomOffset: playerHitAnimation.bottomOffset,
      },
    );
    drawSpriteAnimationFrame(
      playerHitAnimation,
      elapsed,
      draw.x,
      draw.y,
      draw.w,
      draw.h,
    );
    return true;
  }

  function drawHeroAnimationFrame() {
    if (!state.heroAnimation) return false;
    const config = heroAnimations[state.heroAnimation.kind];
    if (!config) return false;

    const elapsed = now() - state.heroAnimation.startedAt;
    if (elapsed >= state.heroAnimation.duration) {
      state.heroAnimation = null;
      return false;
    }
    const frameIndex = getAnimationFrameInfo(config, elapsed).frameIndex;
    if (isImageReady(config.image)) {
      const artTuning = getDebugArtTuning({ enabled: debugHudEnabled });
      const draw = alignDrawBoxToBaseline(
        config.draw,
        characterBaselines.player.localY,
        {
          scale: characterBaselines.player.animationScale * artTuning.heroAttackScale,
          bottomOffset: config.bottomOffset,
        },
      );
      drawSpriteAnimationFrame(config, elapsed, draw.x, draw.y, draw.w, draw.h);
    } else {
      drawFallbackHeroAttackAnimation(
        state.heroAnimation.kind,
        elapsed / state.heroAnimation.duration,
        frameIndex,
      );
    }
    return true;
  }

  function drawHeroLevelUpEffect() {
    if (!state.heroLevelUpFx) return false;
    const elapsed = now() - state.heroLevelUpFx.startedAt;
    if (elapsed >= state.heroLevelUpFx.duration) {
      state.heroLevelUpFx = null;
      return false;
    }
    if (!isImageReady(heroLevelUpEffect.image)) return true;
    const draw = heroLevelUpEffect.draw;
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    drawSpriteAnimationFrame(
      heroLevelUpEffect,
      elapsed,
      draw.x,
      draw.y,
      draw.w,
      draw.h,
    );
    ctx.restore();
    return true;
  }

  return {
    drawPlayer,
  };
}

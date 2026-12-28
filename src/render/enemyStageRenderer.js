import { awakenedForm } from "../data/bossForms.js";
import { hexToRgba } from "./drawUtils.js";
import { recoilDistance } from "./battleDepth.js";

export function createEnemyStageRenderer({
  ctx,
  state,
  uiLayout,
  characterBaselines,
  enemyBattlePortraits,
  slimeArt,
  enemyDeathAnimation,
  enemyAttackAnimations,
  getEnemyDeathTransitionState,
  debugHudEnabled,
  getDebugArtTuning,
  getBaselineAnchorY,
  alignDrawBoxToBaseline,
  drawHpBar,
  drawStageGlow,
  drawPresentationSigil,
  drawCharacterShadow,
  scaleAroundBaseline,
  drawEnemyOverlay,
  drawEnemySilhouette,
  drawSlimeFallback,
  drawImageContain,
  drawSpriteAnimationFrame,
  isImageReady,
  enemyPanelRenderer,
  t,
  now = () => performance.now(),
} = {}) {
  function bodyBox(enemy, striking) {
    // The die-cut portraits and hand-drawn windups share the same foot line.
    // Give the windup room to extend an arm, blade or wing, including its gutter.
    const size = Math.min(336, Math.max(enemy.artDraw?.w || 266, enemy.artDraw?.h || 266));
    const side = size * (striking ? 1.14 : 1);
    return { x: -side / 2, y: -side, w: side, h: side };
  }

  let lastHit = 0;
  let struckAt = -Infinity;
  function drawEnemy() {
    const hit = state.enemyHit > 0;
    const hitIntensity = state.enemyHitIntensity || (hit ? 0.8 : 0);
    const enemy = state.enemyType;
    const panel = uiLayout.enemyPanel;
    const stage = uiLayout.enemyStage;
    const pad = uiLayout.panelPadding;
    const left = panel.x + pad;
    const innerW = panel.w - pad * 2;
    ctx.save();
    const pose = characterBaselines.enemy;
    const artTuning = getDebugArtTuning({ enabled: debugHudEnabled });
    // Keep the portrait between the intent readout and the ground sigil.
    const space = pose.groundY - (panel.y + panel.h) - 8;
    const fit = Math.min(pose.scale, space / bodyBox(enemy, false).h);
    const enemyScale = fit * artTuning.enemyScale;
    const centerX = stage.x + stage.w / 2 + pose.centerOffsetX;
    const anchorY = getBaselineAnchorY(pose.groundY, pose.localY, enemyScale);
    drawStageGlow(centerX, pose.groundY, pose.glowRadius, enemy.color);
    drawPresentationSigil(centerX, pose.groundY + pose.sigilYOffset, pose.sigilRadius, enemy.color);
    ctx.translate(centerX, anchorY);
    ctx.scale(enemyScale, enemyScale);
    drawCharacterShadow(0, pose.localY, pose.shadowW, enemy.color);

    ctx.save();
    if (state.enemyHit > lastHit) struckAt = now();
    lastHit = state.enemyHit;
    if (hit && !globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      const recoil = recoilDistance(now() - struckAt, hitIntensity);
      ctx.translate(recoil, -Math.max(0, recoil) * .26);
    }
    if (awakenedForm(enemy.id, state.bossEncounter?.phase) === "redCourt"
        || ["ray", "eel", "macaw", "slime", "king", "mist", "wisp", "mirror", "keeper", "sentinel"].includes(enemy.id)) {
      ctx.translate(0, -6 - 5 * Math.sin(now() * 0.0028));
    }
    if (drawEnemyDeathTransitionFrame(enemy)) {
      // Keep the defeated enemy visible while the next enemy fades in.
    } else if (drawEnemyAttackAnimationFrame(enemy, hit)) {
      // Enemy attack animations use the standardized frame sheets.
    } else if (drawEnemyConceptArt(enemy, hit)) {
      // Project-local concept sheets are the primary idle enemy source.
    } else if (enemy.id !== "slime") {
      drawEnemySilhouette(enemy, hit);
    } else if (isImageReady(slimeArt)) {
      ctx.save();
      ctx.shadowColor = hexToRgba(enemy.color, 0.55);
      ctx.shadowBlur = hit ? 34 : 22;
      ctx.filter = enemy.filter;
      const draw = alignDrawBoxToBaseline(
        { x: -122, y: -126, w: 244, h: 206 },
        characterBaselines.enemy.localY,
      );
      drawImageContain(slimeArt, draw.x, draw.y, draw.w, draw.h);
      ctx.restore();
      drawEnemyOverlay(enemy);
    } else {
      drawSlimeFallback(hit);
    }
    if (hit) drawEnemyHitFlash(enemy, hitIntensity);
    ctx.restore();
    ctx.restore();
    // An attack frame can extend beyond the idle pose. Keep the readout on top.
    drawHpBar(
      left,
      panel.y + 84,
      innerW,
      20,
      Math.round(state.enemyHpDisplay),
      state.enemyMaxHp,
      hit ? "#fff2ad" : "#cd604d",
      t("hp"),
      {
        textValue: state.enemyHp,
        trailValue: state.enemyHpTrail,
        trailColor: "rgba(255, 119, 130, 0.38)",
      },
    );
    if (state.bossEncounter) enemyPanelRenderer.drawBossPhaseBar(left, panel.y + 123, innerW);
    const intentY = panel.y + (state.bossEncounter ? 132 : 118);
    const intent = enemyPanelRenderer.getEnemyIntent(enemy);
    enemyPanelRenderer.drawEnemyIntent(left, intentY, intent, innerW);
    enemyPanelRenderer.drawEnemyBehaviorChips(left, intentY + (state.bossEncounter ? 82 : 92), enemy, innerW);
  }

  function drawEnemyHitFlash(enemy, intensity = 1) {
    const alpha = Math.max(0, Math.min(1, state.enemyHit / 300));
    const strength = Math.min(1, alpha * (0.32 + intensity * 0.18));
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.shadowColor = enemy.color || "#ffe5ae";
    ctx.shadowBlur = 7 + intensity * 4;
    ctx.fillStyle = `rgba(255, 223, 158, ${0.09 * strength})`;
    ctx.beginPath();
    ctx.ellipse(0, -8, 118 + intensity * 16, 138 + intensity * 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(enemy.color || "#d7c2ff", 0.42 * strength);
    ctx.lineWidth = 3 + intensity;
    ctx.beginPath();
    ctx.ellipse(0, 14, 136 + intensity * 24, 54 + intensity * 12, -0.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawEnemyConceptArt(enemy, hit) {
    const form = enemy === state.enemyType && awakenedForm(enemy.id, state.bossEncounter?.phase);
    const finalArt = form && enemyBattlePortraits[form];
    const battlePortrait = finalArt && isImageReady(finalArt)
      ? finalArt : enemyBattlePortraits[enemy.battleArt || enemy.id];
    if (!isImageReady(battlePortrait)) return false;
    const draw = alignDrawBoxToBaseline(
      bodyBox(enemy, false),
      characterBaselines.enemy.localY,
    );
    ctx.save();
    // Use the shadow as the rim light. Additive blending also brightens the paper inside the silhouette.
    ctx.shadowColor = hit ? "rgba(255,231,170,.92)" : "rgba(2,6,17,.96)";
    ctx.shadowOffsetY = hit ? 0 : 6;
    ctx.shadowBlur = hit ? 13 : 10;
    ctx.filter = enemy.filter;
    drawImageContain(battlePortrait, draw.x, draw.y, draw.w, draw.h);
    ctx.restore();
    return true;
  }

  function drawEnemyDeathTransitionFrame(enemy) {
    const transition = state.enemyDeathVfx;
    if (!transition) return false;
    const elapsed = now() - transition.startedAt;
    if (elapsed >= transition.duration) {
      state.enemyDeathVfx = null;
      return false;
    }

    const phase = getEnemyDeathTransitionState(elapsed, transition.revealNext);
    if (phase.oldAlpha > 0) {
      ctx.save();
      ctx.globalAlpha *= phase.oldAlpha;
      ctx.translate(0, -phase.oldLift);
      scaleAroundBaseline(
        phase.oldScale,
        phase.oldScale,
        characterBaselines.enemy.localY,
      );
      drawEnemyConceptArt(transition.enemy, false);
      ctx.restore();
    }

    if (isImageReady(enemyDeathAnimation.image) && phase.effectAlpha > 0) {
      const draw = enemyDeathAnimation.draw;
      ctx.save();
      ctx.globalAlpha *= phase.effectAlpha * 0.76;
      ctx.globalCompositeOperation = "screen";
      ctx.shadowColor = "#8f7cff";
      ctx.shadowBlur = 22;
      drawSpriteAnimationFrame(
        enemyDeathAnimation,
        phase.elapsed,
        draw.x,
        draw.y,
        draw.w,
        draw.h,
      );
      ctx.restore();
    }

    if (phase.nextAlpha > 0) {
      ctx.save();
      ctx.globalAlpha *= phase.nextAlpha;
      ctx.translate(0, phase.nextLift);
      drawEnemyConceptArt(enemy, false);
      ctx.restore();
    }
    return true;
  }

  function drawEnemyAttackAnimationFrame(enemy, hit) {
    if (!state.enemyAnimation || state.enemyAnimation.kind !== enemy.id) return false;
    const config = state.enemyAnimation.config || enemyAttackAnimations[enemy.id];
    if (!config) return false;
    const elapsed = now() - state.enemyAnimation.startedAt;
    if (elapsed >= state.enemyAnimation.duration) {
      state.enemyAnimation = null;
      return false;
    }
    const artTuning = getDebugArtTuning({ enabled: debugHudEnabled });
    const draw = alignDrawBoxToBaseline(
      bodyBox(enemy, true),
      characterBaselines.enemy.localY,
      {
        scale: artTuning.enemyAttackScale * (config.renderScale || 1),
        bottomOffset: 8,
      },
    );
    ctx.save();
    ctx.shadowColor = hit ? "#ffefc1" : "rgba(6,15,24,.9)";
    if (config.form === "inkJaguar") {
      const lunge = Math.max(0, 1 - Math.abs(elapsed - config.hitTimeMs) / 320);
      ctx.translate(-44 * lunge * lunge, 0);
    }
    ctx.shadowBlur = (hit ? 13 : 8) * (config.intensity || 1);
    ctx.filter = config.noKeying ? "none" : enemy.filter;
    if (config.image) {
      if (!isImageReady(config.image)) {
        ctx.restore();
        return false;
      }
      drawSpriteAnimationFrame(config, elapsed, draw.x, draw.y, draw.w, draw.h);
      ctx.restore();
      return true;
    }
    ctx.restore();
    return false;
  }

  return {
    drawEnemy,
  };
}

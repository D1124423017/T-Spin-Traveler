import { RIFT_TRIALS } from "../data/riftTrials.js";
import { getTrialKeys } from "../input/trialInputRouter.js";
import { pointInRect } from "../render/drawUtils.js";
import { TRIAL_MOVES, TRIAL_SIZE, landing } from "../tetris/trialBoard.js";
import { formatControlKey } from "./formatters.js";
import { drawOverlayGlassPanel, drawOverlayGlassSection, drawOverlayTitleRule } from "./overlayGlassSkin.js";
import { TRIAL_LAYOUT as layout } from "./trialLayout.js";

const GOLD = "#ffe39b", WHITE = "#f5f4ff", CYAN = "#89f2ec", MUTED = "#b9c9e7", RED = "#ffaba5";
const CELL = 40;
const boardX = 440;
const boardY = 148;

export function createTrialRenderer({
  trials, state, ctx, t, fmt, roundedRect, wrapText, drawBlock, colors, getControlKeys,
  drawImageContain, drawImageCoverRaw, isImageReady, heroIdleArt, riftEnergyIcon,
  backgrounds, fallbackBackground,
}) {
  const skin = { ctx, state, roundedRect };
  const reduced = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const keyName = action => getTrialKeys(action, getControlKeys).map(formatControlKey).join(" / ");
  const moveName = action => t(action === "softDrop" ? "trialSoft" : action === "hardDrop" ? "trialLock" : "control." + action);

  function text(value, x, y, size, color = WHITE, align = "left", max = 360, weight = 700) {
    ctx.save();
    ctx.font = `${weight} ${size}px "Trebuchet MS","Microsoft JhengHei",system-ui,sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.fillText(value, x, y, max);
    ctx.restore();
  }

  function button(box, title, key, active = false, enabled = true) {
    const { x, y, w, h } = box;
    ctx.save();
    if (!enabled) ctx.globalAlpha *= 0.4;
    drawOverlayGlassSection(skin, box, {
      color: active ? GOLD : CYAN, selected: active, accent: active, sheen: false,
      hovered: enabled && pointInRect(state.pointer.x, state.pointer.y, x, y, w, h),
    });
    const keyWidth = key ? Math.min(w * 0.42, key.length * 9 + 10) : 0;
    text(title, x + 16, y + h / 2, active ? 21 : 17, active ? GOLD : WHITE, "left", w - keyWidth - 32);
    if (key) text(key, x + w - 14, y + h / 2, 14, MUTED, "right", keyWidth);
    ctx.restore();
  }

  function drawStages() {
    const { trial } = trials;
    drawOverlayGlassPanel(skin, { x: 28, y: 103, w: 345, h: 501 });
    text(t(trial.level.limit ? "trialMirror" : "trialStages"), 55, 140, 20, CYAN);
    text(fmt("trialCount", { count: Object.keys(trial.records).length }), 335, 140, 22, GOLD, "right");
    drawOverlayTitleRule(skin, 48, 157, 300);
    layout.stages.forEach((box, index) => {
      const { x, y, w, h } = box;
      const active = trial.index === index;
      const { id } = RIFT_TRIALS[index];
      const best = trial.records[id];
      const hover = pointInRect(state.pointer.x, state.pointer.y, x, y, w, h);
      if (active || hover) drawOverlayGlassSection(skin, box, { color: active ? GOLD : CYAN, selected: active, sheen: false });
      const middle = y + h / 2;
      text(String(index + 1).padStart(2, "0"), x + 18, middle, 16, active ? GOLD : CYAN);
      text(t(trial.level.limit && id === "hook" ? "mirror.hook" : "trial." + id), x + 55, middle, 19, active ? GOLD : WHITE, "left", best ? 144 : 240);
      if (best) {
        if (isImageReady(riftEnergyIcon)) drawImageContain(riftEnergyIcon, x + 203, middle - 15, 30, 30);
        text(fmt("trialBest", { best }), x + w - 12, middle, 14, GOLD, "right", 68);
      }
    });
  }

  function drawShape(piece, ghost) {
    piece.shape.forEach((row, r) => row.forEach((cell, c) => {
      if (cell) drawBlock((piece.x + c) * CELL, (piece.y + r) * CELL,
        ghost ? "rgba(201,188,255,0.23)" : colors[piece.type], ghost, CELL);
    }));
  }

  function drawBoard(now) {
    const { trial } = trials;
    const { position: pos, level, lockedAt } = trial;
    const { result, piece, last, step } = pos;
    const frame = { x: 420, y: 90, w: 440, h: 518 };
    const edge = result === "won" ? GOLD : result ? RED : CYAN;
    drawOverlayGlassPanel(skin, frame, {
      selectedIntensity: 0.4, strokeStyle: edge, middleFill: "rgba(9,12,29,0.97)", glowRadius: 28,
    });
    text(fmt("trialPiece", { step: step + 1, count: level.pieces.length }), boardX + 3, 120, 16, MUTED);
    [...level.pieces].forEach((type, i) => {
      text(type, boardX + 126 + i * 25, 120, 22, step === i ? colors[type] : MUTED, "center");
    });
    text(fmt("trialMoves", { moves: pos.moves }), 835, 120, 18, GOLD, "right");
    ctx.save();
    ctx.translate(boardX, boardY);
    ctx.fillStyle = "rgba(4,7,16,0.79)";
    ctx.fillRect(0, 0, 400, 440);
    ctx.fillStyle = "rgba(159,204,255,0.12)";
    for (let i = 0; i <= TRIAL_SIZE.rows; i++) ctx.fillRect(0, i * CELL, 400, 1);
    for (let i = 0; i <= TRIAL_SIZE.cols; i++) ctx.fillRect(i * CELL, 0, 1, 440);
    // Leave the final pose visible so the player can study (or undo) the exact placement.
    const visible = piece ? pos.board : last.merged;
    visible.forEach((row, r) => row.forEach((type, c) => {
      if (type) drawBlock(c * CELL, r * CELL, type === "G" ? "#526686" : colors[type], false, CELL);
    }));
    if (piece) {
      drawShape(landing(pos.board, piece), true);
      ctx.shadowBlur = reduced?.matches ? 0 : 9 + 3 * Math.sin(now * 0.004);
      ctx.shadowColor = colors[piece.type];
      drawShape(piece, false);
    } else {
      const progress = reduced?.matches ? 1 : Math.min(1, (now - lockedAt) / 480);
      for (const row of last.lines) {
        ctx.globalAlpha = 0.14 + 0.3 * (1 - progress);
        ctx.fillStyle = edge;
        ctx.fillRect(0, row * CELL, 400, CELL);
        ctx.globalAlpha = 0.85;
        ctx.fillRect(0, row * CELL + CELL - 3, 400 * progress, 2);
      }
    }
    ctx.restore();
  }

  function drawCoach(now) {
    const { trial } = trials;
    const { position: pos, level, records, hints, route } = trial;
    const { result, last } = pos;
    const won = result === "won";
    const complete = Object.keys(records).length === RIFT_TRIALS.length;
    const final = trial.index === RIFT_TRIALS.length - 1;
    if (isImageReady(heroIdleArt)) {
      const lift = reduced?.matches ? 0 : Math.sin(now / 630) * 3;
      drawImageContain(heroIdleArt, 936, 87 + lift, 275, 242);
    }
    drawOverlayGlassPanel(skin, { x: 899, y: 286, w: 344, h: 318 });
    let heading = t("trialCoach");
    let body = t("tip." + (pos.step ? (level.id === "twins" ? "secondJ" : "secondT") : level.id));
    let action = hints ? "trialHideHint" : "trialHint";
    if (won) {
      heading = t(complete && final ? "trialComplete" : "trialWon");
      body = fmt("trialDoneText", { moves: pos.moves, best: records[level.id] });
      action = final ? (complete ? "trialFirst" : "trialUnfinished") : "trialNext";
    } else if (result === "limit") {
      heading = t("trialOutOfMoves");
      body = t("trialLimitRetry");
      action = "trialMiss";
    } else if (result) {
      heading = t("trialMiss");
      body = last.cleared && level.goals[pos.step].spin && !last.spin
        ? t("trialMissSpin") : fmt("trialFailedText", { lines: last.cleared });
      action = "trialMiss";
    } else if (level.limit) {
      heading = fmt("trialLimit", { limit: level.limit });
      body = t("trialMirrorRule");
    } else if (hints) {
      heading = t("trialNextMove");
      body = route ? fmt("trialKeyHint", { key: keyName(route[0]) || t("trialClick"), move: moveName(route[0]) })
        : t("trialBlocked");
    }
    text(heading, 925, 322, 24, won ? GOLD : result ? RED : CYAN, "left", 290);
    drawOverlayTitleRule(skin, 920, 343, 296);
    wrapText(body, 925, 373, 292, 24, WHITE, hints && route ? 21 : 17);
    if (trial.offline) text(t("trialOffline"), 925, 454, 14, RED, "left", 285);
    button(layout.retry, t("trialRetry"), keyName("retry"));
    button(layout.undo, t("trialUndo"), keyName("undo"), false, trial.canUndo);
    if (level.limit && !result) {
      const left = level.limit - pos.moves;
      text(fmt("trialRemaining", { left }), 1070, 548, 20, left === 1 ? RED : GOLD, "center");
      for (let i = 0; i < level.limit; i++) {
        ctx.fillStyle = i < left ? GOLD : "#394465";
        roundedRect(927 + i * 290 / level.limit, 572, 290 / level.limit - 6, 7, 3, true, false);
      }
    } else button(layout.action, t(action), result ? "ENTER" : keyName("hint"), true);
  }

  function drawControls() {
    const { trial } = trials;
    layout.controls.forEach((box, i) => {
      const move = TRIAL_MOVES[i];
      const highlight = trial.route?.[0] === move;
      ctx.save();
      if (trial.position.result) ctx.globalAlpha *= 0.45;
      drawOverlayGlassSection(skin, box, { color: highlight ? GOLD : CYAN, selected: highlight, accent: false, sheen: false });
      const center = box.x + box.w / 2;
      text(keyName(move) || t("trialClick"), center, box.y + 21, 21, highlight ? GOLD : CYAN, "center", box.w - 14);
      text(moveName(move), center, box.y + 47, 16, WHITE, "center", box.w - 14);
      ctx.restore();
    });
  }

  return function drawTrials() {
    const { trial } = trials;
    const now = performance.now();
    ctx.save();
    const scene = backgrounds[Math.floor(trial.index * backgrounds.length / RIFT_TRIALS.length)];
    const background = isImageReady(scene) ? scene : fallbackBackground;
    ctx.fillStyle = "#080d1a";
    ctx.fillRect(0, 0, 1280, 720);
    if (isImageReady(background)) drawImageCoverRaw(background, 0, 0, 1280, 720);
    const shade = ctx.createLinearGradient(0, 0, 0, 720);
    shade.addColorStop(0, "rgba(3,5,14,0.88)");
    shade.addColorStop(0.3, "rgba(3,5,14,0.16)");
    shade.addColorStop(1, "rgba(3,5,14,0.75)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1280, 720);
    text(t("trialTitle"), 44, 42, 34, GOLD, "left", 156, 900);
    text(t("trialHeader"), 46, 77, 15, MUTED, "left", 155);
    const { id, limit } = trial.level;
    const goal = limit && (id === "hook" || id === "twins") ? "mirrorGoal." + id : "goal." + id;
    text(t(goal), 598, 54, 24, WHITE, "center", 392);
    button(layout.mirror, t(limit ? "trialPractice" : "trialMirror"), keyName("mirror"), Boolean(limit));
    button(layout.guide, t("moveGuide"), keyName("guide"));
    button(layout.back, t("menu"), "ESC");
    drawStages();
    drawBoard(now);
    drawCoach(now);
    drawControls();
    ctx.restore();
  };
}

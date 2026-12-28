import { awakenedForm } from "../data/bossForms.js";
import { hexToRgba } from "./drawUtils.js";

export function createBattleSceneRenderer({
  ctx,
  state,
  uiLayout,
  frames,
  baselines,
  t,
  canvasFont,
  fitLabel,
  roundedRect,
  drawTopQuestBar,
  enemyName,
} = {}) {
function drawPanels() {
  drawTitle();
  const dais = frames?.[state.expedition?.region || "egypt"];
  if (dais?.naturalWidth && dais.complete && baselines) {
    drawLanding(dais, uiLayout.playerStage, baselines.player, 262);
    drawLanding(dais, uiLayout.enemyStage, baselines.enemy, 328);
  }
  const player = uiLayout.playerPanel;
  const enemy = uiLayout.enemyPanel;
  const board = uiLayout.boardFrame;
  drawHudPanel(player.x, player.y, player.w, player.h, t("ally").toUpperCase(), "NOA");
  const form = awakenedForm(state.enemyType?.id, state.bossEncounter?.phase);
  drawHudPanel(enemy.x, enemy.y, enemy.w, enemy.h,
    form ? t("voy.awakened") + "  ·  " + enemyName(state.enemyType) : t("enemy").toUpperCase(),
    form ? t("enemy." + form + ".name") : enemyName(state.enemyType));
  drawBoardFrame(board.x, board.y, board.w, board.h);
  drawTopQuestBar();
}

// Align the painted top plane with the actor's contact shadow.
function drawLanding(image, stage, pose, width) {
  const x = stage.x + stage.w / 2 + pose.centerOffsetX;
  const height = width * 168 / 868;
  ctx.save();
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 11;
  ctx.shadowColor = "#010814eb";
  ctx.drawImage(image, x - width / 2, pose.groundY - height * .29, width, height);
  ctx.restore();
}

function drawTitle() {
  ctx.save();
  ctx.font = canvasFont("900", 28, t("startTitle"), true);
  ctx.shadowColor = "rgba(7, 12, 19, .9)";
  ctx.shadowBlur = 6;
  ctx.fillStyle = "#ffdf99";
  ctx.fillText(t("startTitle"), 48, 40);
  ctx.font = canvasFont("700", 13, t("navigationCore"));
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255, 239, 206, .89)";
  ctx.fillText(t("navigationCore"), 50, 58);
  ctx.restore();
}

function plate(image, x, y, w, h, accent) {
  ctx.save();
  ctx.shadowColor = "#00091691";
  ctx.shadowOffsetY = 4;
  ctx.shadowBlur = 10;
  if (image?.naturalWidth && image.complete) {
    ctx.drawImage(image, x, y, w, h);
  } else {
    ctx.fillStyle = "#081932ec";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    roundedRect(x, y, w, h, 4, true, true);
  }
  ctx.restore();
}

function drawHudPanel(x, y, w, h, tag, name) {
  const isAlly = name === "NOA";
  const accent = isAlly ? "#94e1da" : "#ffbc8b";
  ctx.save();
  plate(isAlly ? frames?.ally : frames?.foe, x, y, w, h, accent);
  ctx.font = canvasFont("800", 12, tag, true);
  ctx.fillStyle = hexToRgba(accent, 0.76);
  ctx.fillText(tag, x + 34, y + 39);
  fitLabel(name, x + 34, y + 63, w - 64, 24, "#fff2d7", 16, "900");
  ctx.restore();
}

function drawBoardFrame(x, y, w, h) {
  plate(frames?.board, x - 2, y - 1, w + 4, h + 2, "#e7c281");
}

  return {
    drawPanels,
  };
}

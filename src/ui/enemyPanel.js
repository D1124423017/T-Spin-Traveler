import { hexToRgba } from "../render/drawUtils.js";
import { currentIntent, wardRule } from "../combat/bossEncounter.js";
import { counterAvailable } from "../combat/counter.js";

export function createEnemyPanelRenderer({
  ctx,
  state,
  t,
  fmt,
  canvasFont,
  label,
  fitLabel,
  roundedRect,
  getEnemyAttackGarbagePreview,
  getBossPhase,
  enemyWeaknessToken,
} = {}) {
function drawEnemyBehaviorChips(x, y, enemy, w = 294) {
  const boss = state.bossEncounter;
  const chips = boss ? [
    { label: t("voy.breakRule"), value: t("voy." + wardRule(boss) + ".weak"), color: "#9de6d9" },
    boss.stored ? { label: t("voy.overflow"), value: fmt("voy.stored", { n: boss.stored }), color: "#ffd795" }
      : { label: t("voy.breaks"), value: t("voy.breakEffect"), color: "#ffde9e" },
  ] : enemy.counter ? [
    { label: t("voy.counter"), value: t("voy.parry." + enemy.counter), color: "#98ffc8" },
    { label: t("weakShort"), value: enemyWeaknessToken(enemy), color: "#ffefae" },
  ] : [
    { label: t("boardEffectShort"), value: t(`special.${enemy.id}`), color: enemy.color },
    { label: t("weakShort"), value: enemyWeaknessToken(enemy), color: "#fff0a6" },
  ];
  ctx.save();
  const gap = 8;
  const chipW = (w - gap) / 2;
  for (let i = 0; i < chips.length; i += 1) {
    const chip = chips[i];
    const cy = y;
    const cx = x + i * (chipW + gap);
    ctx.fillStyle = "rgba(7, 10, 16, 0.5)";
    roundedRect(cx, cy, chipW, 27, 3, true, false);
    ctx.strokeStyle = hexToRgba(chip.color.startsWith("#") ? chip.color : "#8fe8dc", 0.22);
    roundedRect(cx, cy, chipW, 27, 3, false, true);
    label(String(chip.label).toUpperCase(), cx + 9, cy + 10, 9, "rgba(244,226,196,0.85)");
    fitLabel(String(chip.value), cx + 9, cy + 23, chipW - 18, 12, chip.color, 9, "800");
  }
  ctx.restore();
}

function drawBossPhaseBar(x, y, w = 294) {
  const boss = state.bossEncounter;
  if (!boss) return;
  const color = boss.exposed ? "#96ffd3" : "#88d8d0";
  ctx.save();
  label(fmt("voy.phase", { phase: boss.phase }), x, y, 12, "#ffe5a2");
  if (boss.exposed) {
    fitLabel(fmt("voy.open", { n: boss.exposed }), x + 86, y, w - 86, 13, color, 10, "900");
  } else {
    fitLabel(t("voy.ward"), x + 78, y, 72, 12, color, 10, "800");
    const step = (w - 154) / boss.capacity;
    for (let i = 0; i < boss.capacity; i += 1) {
      ctx.fillStyle = i < boss.shield ? color : "#314764";
      roundedRect(x + 154 + i * step, y - 10, step - 4, 9, 2, true, false);
    }
  }
  ctx.restore();
}

function getEnemyIntent(enemy) {
  const power = currentIntent(state);
  if (power) {
    return { icon: "P" + power.phase, title: t("voy.intent." + power.intent), color: enemy.color };
  }
  if (counterAvailable(enemy, state.enemyCountdown)) {
    return { icon: "!", title: t("voy.counterNow") + "  " + t("voy.parry." + enemy.counter), color: "#8cffd3" };
  }
  if (enemy.counter || enemy.secret || enemy.id === "stoneBeast" || enemy.id === "mist" || enemy.id === "wisp"
      || enemy.id === "thorn" || enemy.id === "sentinel") {
    return { icon: enemy.secret ? "✦" : "!", title: t("voy.intent." + enemy.id), color: enemy.color };
  }
  const garbage = getEnemyAttackGarbagePreview(enemy);
  const cancelText = garbage > 0 ? t("enemyCancelable") : "-";
  const icon = {
    slime: "!",
    vine: "G",
    mushroom: "N",
    beetle: "A",
    mist: "?",
    thorn: "X",
    wisp: "*",
    sentinel: "S",
    king: "B",
  }[enemy.id] || "!";
  if (enemy.id === "mushroom") {
    return { icon, title: t("intentSporeHex"), detail: `${fmt("intentSporeHexDetail", { damage: state.enemyAttackDamage })} / ${cancelText}`, color: "#77e8ff" };
  }
  if (enemy.id === "beetle") {
    return { icon, title: t("intentArmorCrush"), detail: `${fmt("intentArmorCrushDetail", { damage: state.enemyAttackDamage, garbage })} / ${cancelText}`, color: "#c6b38a" };
  }
  if (enemy.id === "king") {
    return { icon, title: fmt("intentBossPhase", { phase: getBossPhase() }), detail: `${fmt("intentBossPhaseDetail", { damage: state.enemyAttackDamage })} / +${garbage}`, color: "#f1d36b" };
  }
  if (garbage > 0) {
    return { icon, title: t("intentGarbageSurge"), detail: `${fmt("intentGarbageSurgeDetail", { damage: state.enemyAttackDamage, garbage })} / ${cancelText}`, color: "#c9d4da" };
  }
  return { icon, title: t("intentStrike"), detail: fmt("intentStrikeDetail", { damage: state.enemyAttackDamage }), color: "#ace4b4" };
}

function drawEnemyIntent(x, y, intent, w = 294) {
  const enemy = state.enemyType;
  const garbage = getEnemyAttackGarbagePreview(enemy);
  const trim = state.bossEncounter ? 10 : 0;
  const h = 92 - trim;
  const danger = state.enemyCountdown <= 1;
  ctx.save();
  ctx.fillStyle = "rgba(7, 10, 16, 0.44)";
  roundedRect(x, y, w, h, 3, true, false);
  ctx.strokeStyle = hexToRgba(intent.color, 0.36);
  ctx.lineWidth = 1.5;
  roundedRect(x, y, w, h, 3, false, true);
  ctx.fillStyle = hexToRgba(intent.color, 0.22);
  roundedRect(x + 12, y + 14 - trim / 2, 34, 38, 7, true, false);
  ctx.strokeStyle = hexToRgba(intent.color, 0.48);
  roundedRect(x + 12, y + 14 - trim / 2, 34, 38, 7, false, true);
  ctx.font = canvasFont("900", 18, intent.icon || "!");
  ctx.fillStyle = intent.color;
  ctx.textAlign = "center";
  ctx.fillText(intent.icon || "!", x + 29, y + 39 - trim / 2);
  ctx.textAlign = "left";
  label(t("enemyIntent").toUpperCase(), x + 58, y + 25 - trim * .8, 10, "rgba(244,226,196,0.85)");
  fitLabel(intent.title, x + 58, y + 45 - trim * .8, w - 74, 15, intent.color, 11, "900");

  const gap = 6;
  const pillW = (w - 24 - gap * 2) / 3;
  const pillY = y + 60 - trim;
  drawIntentPill(x + 12, pillY, pillW, `${t("intentAttackLabel")} ${currentIntent(state)?.damage ?? state.enemyAttackDamage}`, "#ffb7bd", true);
  drawIntentPill(x + 12 + pillW + gap, pillY, pillW, fmt("turnsLater", { count: state.enemyCountdown }), danger ? "#ff7782" : "#98f07e", danger);
  drawIntentPill(x + 12 + (pillW + gap) * 2, pillY, pillW, `${t("intentGarbageLabel")} +${garbage}`, garbage > 0 ? "#c9d4da" : "rgba(238,244,252,0.56)");
  ctx.restore();
}

function drawIntentPill(x, y, w, text, color, emphasis = false) {
  const accent = color.startsWith("#") ? color : "#dce8ee";
  ctx.save();
  ctx.fillStyle = hexToRgba(accent, emphasis ? 0.16 : 0.09);
  roundedRect(x, y, w, 22, 3, true, false);
  ctx.strokeStyle = hexToRgba(accent, emphasis ? 0.32 : 0.16);
  roundedRect(x, y, w, 22, 3, false, true);
  ctx.textBaseline = "middle";
  fitLabel(String(text), x + 8, y + 12, w - 16, 12, color, 9, "800");
  ctx.textBaseline = "alphabetic";
  ctx.restore();
}

  return {
    drawBossPhaseBar,
    drawEnemyBehaviorChips,
    drawEnemyIntent,
    getEnemyIntent,
  };
}

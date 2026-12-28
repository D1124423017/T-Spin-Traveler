export function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function createCombatFeedbackRenderer({
  ctx,
  state,
  boardX,
  clamp,
  hexToRgba,
  canvasFont,
  label,
}) {
  function drawFloaters() {
    if (!state.floaters.length) return;
    // The guided tutorial needs the full-width prompts. Combat messages live
    // beside the actors, including in endless and between boss encounters.
    if (state.tutorial?.active && !state.expedition && !state.bossEncounter) {
      ctx.save();
      for (const floater of state.floaters) {
        ctx.globalAlpha = Math.min(1, floater.life / 260);
        label(floater.text, floater.x, floater.y, 28, floater.color);
      }
      ctx.restore();
      return;
    }
    const lines = new Map();
    let player = null;
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      if (f.life <= 50) continue;
      if (f.x < 350) {
        player ||= f;
        continue;
      }
      if (lines.size >= 3 || /^-\d+$/.test(f.text) || lines.has(f.text)) continue;
      lines.set(f.text, f);
    }
    ctx.save();
    ctx.textAlign = "center";
    const notice = (f, x, y, width) => {
      ctx.globalAlpha = Math.min(1, f.life / 180);
      ctx.font = canvasFont("900", 16, f.text);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(3, 8, 18, .95)";
      ctx.strokeText(f.text, x, y, width);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, x, y, width);
    };
    if (player) notice(player, 194, 258, 285);
    let y = 645;
    for (const f of lines.values()) {
      notice(f, 1060, y, 336);
      y -= 23;
    }
    ctx.restore();
  }

  function drawCombatPopups() {
    if (!state.combatPopups.length) return;
    if (state.expedition || state.bossEncounter) return;
    // Multiple quick clears update a single callout. Painting older titles on top
    // makes the new combo impossible to read and can hide falling pieces.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, boardX - 18, ctx.canvas.height);
    ctx.clip();
    ctx.textAlign = "left";
    drawCombatPopup(state.combatPopups[0]);
    ctx.restore();
  }

  function drawCombatPopup(popup) {
    const progress = clamp(1 - popup.life / popup.maxLife, 0, 1);
    const appear = clamp(progress / 0.12, 0, 1);
    const hold = progress < 0.62 ? 1 : clamp(1 - (progress - 0.62) / 0.38, 0, 1);
    const alpha = Math.min(1, appear) * hold;
    if (alpha <= 0) return;

    const baseScale = popup.scale || 1;
    const scale = baseScale * easeOutBack(appear);
    const drift = progress > 0.45 ? (progress - 0.45) * 54 : 0;
    const wobble = Math.sin((progress + popup.seed) * Math.PI * 5) * 3 * (1 - progress);
    const y = popup.y - drift;
    const primary = popup.color || "#d7c2ff";
    const accent = popup.accent || "#8ff7ff";
    const perfect = popup.type === "perfect";
    const big = popup.type === "tspin" || popup.type === "perfect";
    const titleSize = perfect ? 36 : big ? 34 : popup.type === "b2b" ? 31 : 30;
    const subSize = perfect ? 17 : 22;

    const titleFont = canvasFont("900", titleSize, popup.text, true);
    const subFont = popup.subText && canvasFont("900", subSize, popup.subText, true);
    const titleLimit = 224;
    ctx.save();
    ctx.font = titleFont;
    let extent = Math.min(titleLimit, ctx.measureText(popup.text).width);
    if (popup.subText) {
      ctx.font = subFont;
      extent = Math.max(extent, Math.min(titleLimit, ctx.measureText(popup.subText).width) + 4);
    }
    const right = boardX - 30;
    const x = Math.min(popup.x + wobble, right - (extent + 5) * scale);
    ctx.globalAlpha = alpha * (perfect ? 0.88 : 0.78);
    ctx.translate(x, y);
    ctx.rotate(perfect ? 0 : -0.08);
    ctx.scale(scale, scale);
    ctx.globalCompositeOperation = "source-over";

    drawCombatPopupGlyphs(popup, progress, primary, accent);
    drawCombatPopupTrail(popup, primary, accent, progress);

    ctx.shadowColor = primary;
    ctx.shadowBlur = perfect ? 18 : big ? 15 : 10;
    ctx.lineWidth = perfect ? 4 : big ? 3 : 2.4;
    ctx.strokeStyle = hexToRgba(accent, perfect ? 0.46 : 0.34);
    ctx.font = titleFont;
    ctx.strokeText(popup.text, 0, 0, titleLimit);

    const gradient = ctx.createLinearGradient(0, -titleSize, 220, 8);
    gradient.addColorStop(0, perfect ? "rgba(255, 248, 214, 0.94)" : "rgba(239, 246, 255, 0.9)");
    gradient.addColorStop(0.55, hexToRgba(primary, 0.9));
    gradient.addColorStop(1, hexToRgba(accent, 0.72));
    ctx.fillStyle = gradient;
    ctx.fillText(popup.text, 0, 0, titleLimit);

    if (popup.subText) {
      ctx.shadowBlur = 8;
      ctx.font = subFont;
      ctx.strokeStyle = "rgba(10, 8, 24, 0.72)";
      ctx.lineWidth = 2.2;
      ctx.strokeText(popup.subText, 4, subSize + 14, titleLimit);
      ctx.fillStyle = popup.type === "b2b"
        ? "rgba(255, 240, 166, 0.82)"
        : "rgba(235, 224, 255, 0.82)";
      ctx.fillText(popup.subText, 4, subSize + 14, titleLimit);
    }
    ctx.restore();
  }

  function drawCombatPopupTrail(popup, primary, accent, progress) {
    const lineCount = popup.type === "perfect" ? 5 : popup.type === "lineClear" ? 2 : 4;
    for (let i = 0; i < lineCount; i += 1) {
      const offset = i * 12;
      ctx.strokeStyle = hexToRgba(
        i % 2 ? accent : primary,
        (popup.type === "perfect" ? 0.28 : 0.18) * (1 - progress),
      );
      ctx.lineWidth = popup.type === "perfect" ? 1.9 : 1.35;
      ctx.beginPath();
      ctx.moveTo(-72 - offset, 10 + i * 8);
      ctx.quadraticCurveTo(-30 - offset * 0.4, -8 - i * 4, 142 + offset * 0.2, -28 + i * 10);
      ctx.stroke();
    }
  }

  function drawCombatPopupGlyphs(popup, progress, primary, accent) {
    const sparkCount = popup.type === "perfect" ? 16 : popup.type === "lineClear" ? 6 : 10;
    const orbit = popup.type === "perfect" ? 86 : 58;
    if (popup.type === "tspin" || popup.type === "spin") {
      drawSpinPopupSigil(progress, primary, accent);
    }
    for (let i = 0; i < sparkCount; i += 1) {
      const angle = popup.seed + i * 2.399 + progress * 1.6;
      const radius = orbit + Math.sin(progress * Math.PI + i) * 12;
      const sx = Math.cos(angle) * radius + 64;
      const sy = Math.sin(angle) * radius * 0.44 - 18;
      const size = (popup.type === "perfect" ? 4.2 : 3.2) * (0.35 + (1 - progress) * 0.65);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(angle);
      ctx.fillStyle = hexToRgba(i % 3 === 0 ? accent : primary, popup.type === "perfect" ? 0.72 : 0.48);
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = popup.type === "perfect" ? 8 : 5;
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.lineTo(size, 0);
      ctx.lineTo(0, size);
      ctx.lineTo(-size, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSpinPopupSigil(progress, primary, accent) {
    const rotation = progress * Math.PI * 2.4;
    ctx.save();
    ctx.translate(88, -30);
    ctx.rotate(rotation);
    ctx.strokeStyle = hexToRgba(accent, 0.24 * (1 - progress * 0.35));
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 32, -0.85, Math.PI * 1.45);
    ctx.stroke();
    for (let i = 0; i < 4; i += 1) {
      const angle = i * Math.PI * 0.5;
      ctx.fillStyle = hexToRgba(i % 2 ? accent : primary, 0.56);
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 5;
      ctx.fillRect(Math.cos(angle) * 32 - 4, Math.sin(angle) * 32 - 4, 8, 8);
    }
    ctx.restore();
  }

  return {
    drawCombatPopups,
    drawFloaters,
  };
}

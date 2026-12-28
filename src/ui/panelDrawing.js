import {
  clamp,
  pointInRect,
} from "../render/drawUtils.js";

export function getMenuButtonVisualState({ pointer = {}, rect = {}, variant = "secondary" } = {}) {
  const hovered = pointInRect(pointer.x, pointer.y, rect.x, rect.y, rect.w, rect.h);
  return {
    hovered,
    primary: variant === "primary",
  };
}

export function drawMenuButtonPanel(ctx, {
  x,
  y,
  w,
  h,
  text,
  hint,
  variant = "secondary",
  pointer = {},
  now = getNow(),
  motion = null,
}, {
  canvasFont,
  fitLabel,
  roundedRect,
}) {
  const { hovered, primary } = getMenuButtonVisualState({
    pointer,
    rect: { x, y, w, h },
    variant,
  });
  const revealAlpha = clamp(motion?.alpha ?? 1, 0, 1);
  const motionGlow = clamp(motion?.glow ?? 0, 0, 1);
  ctx.save();
  ctx.globalAlpha *= revealAlpha;
  if (primary) {
    const fill = ctx.createLinearGradient(x, y, x + w, y + h);
    fill.addColorStop(0, hovered ? "#d14f35" : "#a02c24");
    fill.addColorStop(1, hovered ? "#922619" : "#651e1f");
    ctx.fillStyle = fill;
    ctx.shadowColor = "#07131c99";
    ctx.shadowBlur = hovered ? 9 : 4;
  } else {
    ctx.fillStyle = hovered ? "#1c484d" : "#09192eed";
  }
  roundedRect(x, y, w, h, 3, true, false);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = primary
    ? (hovered ? "#ffeebc" : "#e7b875")
    : (hovered ? "rgba(255, 244, 168, 0.5)" : "rgba(243, 204, 128, .54)");
  ctx.lineWidth = primary ? 2.5 : 2;
  roundedRect(x, y, w, h, 3, false, true);
  if (motionGlow > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha *= 0.24 * motionGlow;
    ctx.shadowColor = primary ? "rgba(255, 240, 166, 0.84)" : "rgba(235, 193, 119, 0.64)";
    ctx.shadowBlur = primary ? 22 : 15;
    ctx.strokeStyle = primary ? "rgba(255, 240, 166, 0.72)" : "rgba(235, 193, 119, 0.48)";
    ctx.lineWidth = primary ? 3 : 2;
    roundedRect(x - 3, y - 3, w + 6, h + 6, 10, false, true);
    ctx.restore();
  }
  if (primary) {
    ctx.fillStyle = hovered ? "rgba(255, 240, 166, 0.78)" : "rgba(255, 240, 166, 0.58)";
    roundedRect(x + 14, y + 14, 5, h - 28, 4, true, false);
    const shimmer = ((now * 0.00022) % 1) * (w + 130) - 110;
    const sheen = ctx.createLinearGradient(x + shimmer, y, x + shimmer + 90, y + h);
    sheen.addColorStop(0, "rgba(255,255,255,0)");
    sheen.addColorStop(0.5, "rgba(255,255,255,0.18)");
    sheen.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sheen;
    roundedRect(x + 4, y + 4, w - 8, h - 8, 7, true, false);
  } else if (motionGlow > 0 || hovered) {
    const shimmer = ((now * 0.00016) % 1) * (w + 110) - 92;
    const sheen = ctx.createLinearGradient(x + shimmer, y, x + shimmer + 82, y + h);
    sheen.addColorStop(0, "rgba(235, 193, 119, 0)");
    sheen.addColorStop(0.5, `rgba(235, 193, 119, ${hovered ? 0.14 : 0.08 * motionGlow})`);
    sheen.addColorStop(1, "rgba(228, 173, 104, 0)");
    ctx.fillStyle = sheen;
    roundedRect(x + 4, y + 4, w - 8, h - 8, 7, true, false);
  }
  ctx.font = canvasFont("800", primary ? 21 : 17, text, true);
  ctx.fillStyle = primary ? "#fff7d2" : "#f3f2ea";
  ctx.textBaseline = "middle";
  const pad = primary ? 24 : w < 180 ? 12 : 19;
  ctx.textAlign = "left";
  ctx.font = canvasFont("800", 12, hint || "");
  const roomForKey = hint ? ctx.measureText(hint).width + 13 : 0;
  fitLabel(text, x + pad, y + h / 2 + 1, w - pad - 18 - roomForKey,
    primary ? 21 : 17, primary ? "#fff7d2" : "#f3f2ea", 10, "800", true);
  if (hint) {
    ctx.font = canvasFont("800", 12, hint);
    ctx.fillStyle = "rgba(254,230,184,0.88)";
    ctx.textAlign = "right";
    ctx.fillText(hint, x + w - 18, y + h / 2 + 1);
    ctx.textAlign = "left";
  }
  ctx.textBaseline = "alphabetic";
  ctx.restore();
}

function getNow() {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

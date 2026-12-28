export function createScreenPrimitives({
  ctx,
  roundedRect,
  overlayReadability,
}) {
  function drawCard(x, y, w, h) {
    ctx.save();
    const gradient = ctx.createLinearGradient(x, y, x + w, y + h);
    gradient.addColorStop(0, overlayReadability.panel.top);
    gradient.addColorStop(0.52, overlayReadability.panel.middle);
    gradient.addColorStop(1, overlayReadability.panel.bottom);
    ctx.fillStyle = gradient;
    ctx.shadowColor = "rgba(1, 8, 17, 0.6)";
    ctx.shadowBlur = 10;
    ctx.strokeStyle = "rgba(226, 179, 106, 0.57)";
    ctx.lineWidth = 1.5;
    roundedRect(x, y, w, h, 3, true, true);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(228, 189, 125, 0.22)";
    ctx.lineWidth = 1.5;
    roundedRect(x + 5, y + 5, w - 10, h - 10, 3, false, true);
    ctx.strokeStyle = "rgba(255, 210, 128, 0.5)";
    ctx.lineWidth = 1.5;
    for (const [sx, sy, dx, dy] of [
      [x + 18, y + 18, 24, 0],
      [x + 18, y + 18, 0, 24],
      [x + w - 18, y + 18, -24, 0],
      [x + w - 18, y + 18, 0, 24],
      [x + 18, y + h - 18, 24, 0],
      [x + 18, y + h - 18, 0, -24],
      [x + w - 18, y + h - 18, -24, 0],
      [x + w - 18, y + h - 18, 0, -24],
    ]) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + dx, sy + dy);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCornerGlyph(x, y, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(11, 0);
    ctx.lineTo(0, 12);
    ctx.lineTo(-11, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  return {
    drawCard,
    drawCornerGlyph,
  };
}

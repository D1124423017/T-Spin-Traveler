// The scenery is static. Cache only the current backdrop, without the cast,
// platforms or HUD, so the blur never runs in the board's per-frame loop.
let backdrop;

export function drawDistantScene(ctx, image, width, height, region, drawImageCover) {
  if (typeof document === "undefined") {
    drawImageCover(image, 0, 0, width, height);
    return;
  }
  if (backdrop?.image !== image || backdrop.region !== region ||
      backdrop.canvas.width !== width || backdrop.canvas.height !== height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const layer = canvas.getContext("2d");
    if (!layer) {
      drawImageCover(image, 0, 0, width, height);
      return;
    }
    // A little overscan keeps the softened horizon opaque all the way to the edge.
    const scale = Math.max((width + 20) / image.naturalWidth, (height + 20) / image.naturalHeight);
    const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
    layer.save();
    layer.filter = "saturate(80%) contrast(89%) blur(1.85px)";
    layer.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
    layer.restore();

    const veil = layer.createLinearGradient(0, 0, 0, height);
    veil.addColorStop(0, "#081a3517");
    veil.addColorStop(.48, region === "egypt" ? "#29365728" : "#092e4330");
    veil.addColorStop(.85, "#07162e69");
    veil.addColorStop(1, "#030f1eb8");
    layer.fillStyle = veil;
    layer.fillRect(0, 0, width, height);
    // Local pools of shadow suppress competing detail behind each silhouette.
    for (const [cx, cy, r] of [[.161, .57, .21], [.838, .682, .235]]) {
      const shade = layer.createRadialGradient(cx * width, cy * height, 0, cx * width, cy * height, r * width);
      shade.addColorStop(0, "#04132799");
      shade.addColorStop(.55, "#061b356a");
      shade.addColorStop(1, "#07183200");
      layer.fillStyle = shade;
      layer.fillRect(0, 0, width, height);
    }
    backdrop = { canvas, image, region };
  }
  ctx.drawImage(backdrop.canvas, 0, 0);
}

export function recoilDistance(elapsed, intensity) {
  if (elapsed < 0 || elapsed >= 215) return 0;
  const t = elapsed / 215;
  // Snap away from NOA, then settle without shaking the player's grid.
  return Math.min(25, 7 + intensity * 8) * Math.sin(t * Math.PI * 1.44) * (1 - t) ** 2 * 1.93;
}

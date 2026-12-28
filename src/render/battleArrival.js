// A skipped introduction may arrive before the selected region's art.
// Hold the first countdown only while its own assets are in flight. A bad
// request must never trap a player; normal fallback rendering still works.
export function createBattleArrival({
  ctx, state, width, height, drawImageCover, fallback, fitLabel, enemyName, t,
  now = () => performance.now(), maxWaitMs = 4500,
}) {
  let pending = null;
  let deadline = 0;
  let backdrop;

  function begin(records) {
    pending = records.filter(record => record.status === "loading");
    deadline = now() + maxWaitMs;
    backdrop = records[0]?.image;
    return advance();
  }

  function advance() {
    if (!pending) return true;
    if (now() < deadline && pending.some(record => record.status === "loading")) return false;
    pending = null;
    return true;
  }

  function draw() {
    if (!pending) return false;
    const region = state.expedition?.region || "egypt";
    const image = backdrop?.naturalWidth && backdrop.complete ? backdrop : fallback;
    ctx.save();
    if (image?.naturalWidth && image.complete) drawImageCover(image, 0, 0, width, height);
    const shade = ctx.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, "#060d1d36");
    shade.addColorStop(.47, "#060d1d0d");
    shade.addColorStop(1, "#030716fa");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.shadowBlur = 5;
    ctx.shadowColor = "#030817";
    fitLabel(t("voy." + region + ".name"), 68, height - 198, width - 140, 21, "#ffdc8b", 16, "700");
    fitLabel(t("voy." + region + ".area"), 66, height - 126, width - 135, 57, "#fff6de", 32, "900");
    fitLabel(enemyName(state.enemyType), 68, height - 81, width - 140, 20, "#d1eae4", 14, "700");
    ctx.restore();
    return true;
  }

  return { begin, advance, draw };
}

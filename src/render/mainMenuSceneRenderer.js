import { clamp } from "./drawUtils.js";

export function createMainMenuSceneRenderer({
  ctx,
  width,
  height,
  state,
  mainMenuBackground,
  fallbackBackground,
  isImageReady,
  prefersReducedMotion = () => false,
} = {}) {
  function drawMainMenuScene() {
    const reducedMotion = prefersReducedMotion();
    const pointerX = clamp((state.pointer.x / width) * 2 - 1, -1, 1);
    const pointerY = clamp((state.pointer.y / height) * 2 - 1, -1, 1);
    const parallaxX = reducedMotion ? 0 : pointerX * 5;
    const parallaxY = reducedMotion ? 0 : pointerY * 3;
    const background = isImageReady(mainMenuBackground)
      ? mainMenuBackground
      : fallbackBackground;

    ctx.save();
    if (isImageReady(background)) {
      ctx.drawImage(
        background,
        -8 - parallaxX,
        -5 - parallaxY,
        width + 16,
        height + 10,
      );
    }

    // Preserve the sunlit valley and reserve the cave wall for navigation.
    const ink = ctx.createLinearGradient(0, 0, width * 0.45, 0);
    ink.addColorStop(0, "rgba(5,19,36,.45)");
    ink.addColorStop(0.45, "rgba(5,19,36,.65)");
    ink.addColorStop(0.68, "rgba(5,19,36,.5)");
    ink.addColorStop(1, "rgba(5,19,36,0)");
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, width * 0.45, height);
    ctx.restore();
  }

  return { drawMainMenuScene };
}

import { CLASSIC_PREFIX, PROFILE_KEYS } from "../core/edition.js";
import { crossingArt } from "../data/crossingArt.js";
import { getWebAssetPath } from "../data/webAssetPaths.js";

function getSoundOptions() {
  try {
    const save = JSON.parse(localStorage.getItem(CLASSIC_PREFIX + PROFILE_KEYS[0]));
    const { muted, masterVolume = 1, sfxVolume = 0.78 } = save?.settings || {};
    return { muted, volume: masterVolume * sfxVolume };
  } catch { return { muted: true }; }
}

async function loadArt() {
  const art = {};
  await Promise.all(Object.entries(crossingArt).map(async ([key, source]) => {
    const image = new Image();
    image.src = getWebAssetPath(source);
    await image.decode();
    art[key] = image;
  }));
  return art;
}

function captureMenu(game) {
  const capture = document.createElement("canvas");
  capture.width = 1280;
  capture.height = 720;
  const ctx = capture.getContext("2d");
  // Save the last normal frame so the one-frame capture is invisible.
  ctx.drawImage(game, 0, 0, 1280, 720);
  const old = document.createElement("canvas");
  old.width = game.width;
  old.height = game.height;
  old.getContext("2d").drawImage(game, 0, 0);
  return new Promise(resolve => {
    game.onCaptureMenuPlate = frame => {
      delete game.onCaptureMenuPlate;
      ctx.drawImage(frame, 0, 0, 1280, 720);
      const scene = frame.getContext("2d");
      scene.save();
      scene.resetTransform();
      scene.drawImage(old, 0, 0);
      scene.restore();
      resolve(capture);
    };
  });
}

export async function playCrossing(labels) {
  const game = document.querySelector("#game");
  const overlay = document.createElement("div");
  overlay.className = "tst-crossing";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", labels["edition.scene"]);
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 720;
  const skip = document.createElement("button");
  const key = document.createElement("kbd");
  key.textContent = "Esc";
  skip.className = "tst-crossing-skip";
  skip.append(labels["edition.skip"], key);
  overlay.append(canvas, skip);
  game.parentElement.append(overlay);
  let frame, timer, stopSound, finish;
  const skipped = new Promise(resolve => { finish = resolve; });
  const block = event => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.key === "Tab") skip.focus();
    if (event.repeat) return;
    if (event.key === "Escape" || (document.activeElement === skip && ["Enter", " "].includes(event.key))) finish();
  };
  skip.onclick = () => finish();
  window.addEventListener("keydown", block, true);
  window.addEventListener("pagehide", finish, { once: true });
  const menu = document.querySelector(".tst-main-menu-overlay");
  menu.inert = true;
  try {
    // Optional media must never strand a player between the two games.
    timer = setTimeout(finish, 6000);
    const assets = await Promise.race([skipped.then(() => null), Promise.all([
      loadArt(), captureMenu(game), import("../render/crossingFilm.js"), import("../audio/invasionSound.js"),
    ])]);
    if (!assets) return;
    clearTimeout(timer);
    const [art, plate, { createCrossingFilm, DURATION }, { startInvasionSound }] = assets;
    const draw = createCrossingFilm(canvas.getContext("2d"), plate, art);
    stopSound = startInvasionSound(getSoundOptions());
    const start = performance.now();
    const completed = new Promise((resolve, reject) => {
      function tick(now) {
        const seconds = Math.max(0, (now - start) / 1000);
        try {
          draw(seconds);
          if (seconds >= DURATION) resolve(true);
          else frame = requestAnimationFrame(tick);
        } catch (error) { reject(error); }
      }
      tick(start);
    });
    if (await Promise.race([completed, skipped.then(() => false)])) {
      try { sessionStorage.setItem("tst.crossing.arrived", String(Date.now())); } catch { /* Optional transition. */ }
    }
  } finally {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    stopSound?.();
    delete game.onCaptureMenuPlate;
    window.removeEventListener("keydown", block, true);
    window.removeEventListener("pagehide", finish);
    menu.inert = false;
    // Leave the final frame in place until the browser commits the new page.
  }
}

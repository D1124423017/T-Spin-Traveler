import { chooseEdition, initializeClassic } from "./core/edition.js";
import { translations } from "./data/i18n.js";
import { crossingArt } from "./data/crossingArt.js";
import { getWebAssetPath } from "./data/webAssetPaths.js";

const edition = chooseEdition(location.search);
document.documentElement.dataset.edition = edition;
const shell = document.querySelector(".shell");

// Cover only the first paint following a completed film, never a normal boot.
function revealLanding() {
  try {
    const arrived = sessionStorage.getItem("tst.crossing.arrived");
    sessionStorage.removeItem("tst.crossing.arrived");
    if (edition !== "new" || !arrived || Math.abs(Date.now() - Number(arrived)) > 15000) return;
  } catch { return; }
  const veil = document.createElement("div");
  veil.style.cssText = "position:fixed;inset:0;z-index:9999;pointer-events:none;background:#090e18 center / contain no-repeat;transition:opacity .42s";
  veil.style.backgroundImage = "url(" + getWebAssetPath(crossingArt.destination) + ")";
  document.body.append(veil);
  const until = performance.now() + 3200;
  function check() {
    if (performance.now() < until && !document.querySelector("[data-main-menu-action]")) {
      requestAnimationFrame(check);
      return;
    }
    veil.style.opacity = "0";
    setTimeout(() => veil.remove(), 450);
  }
  requestAnimationFrame(check);
}

async function boot() {
  revealLanding();
  if (edition === "classic") {
    initializeClassic();
    document.title = "T-Spin Traveler · Classic";
    await import("../tmp/classic/src/main.js");
  } else {
    await import("./main.js");
  }
  shell.dataset.booted = edition;
}

boot().catch(error => {
  console.error(error);
  const reload = document.createElement("button");
  reload.textContent = translations[navigator.language.startsWith("zh") ? "zh" : "en"]["edition.retry"];
  reload.onclick = () => location.reload();
  document.body.prepend(reload);
});

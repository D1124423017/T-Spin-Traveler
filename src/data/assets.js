import { createStartupAssetScheduler } from "../core/assetLoadingController.js";
import { ASSET_LOADING_MAX_MS } from "../core/assetReadiness.js";
import { MAIN_MENU_FIRST_PAINT_REQUIRED_IMAGE_IDS } from "../core/firstPaintReadiness.js";
import { getWebAssetPath } from "./webAssetPaths.js";
import { illustrationPath } from "./illustrations.js";
import { markIllustratedSheet } from "../render/illustratedFrames.js";

export const ASSET_VERSION = "2026-12-28-seven";

const criticalImageIds = new Set(MAIN_MENU_FIRST_PAINT_REQUIRED_IMAGE_IDS);
const earlyGameplayImageIds = new Set([
  "default-ancient-rift-background",
  "rift-energy-icon",
  "battleframes-ally",
  "battleframes-foe",
  "battleframes-board",
  "dais-egypt",
  "dais-maya",
  "dais-atlantis",
  "enemy-battle-atlantis-crystal-jellyfish-scout",
  "enemy-battle-maya-stone-beast-scout",
  "stage-atlantis-sunken-crystal-temple-rift",
  "stage-maya-eclipse-temple-rift",
  "stage-egypt-star-tomb-exterior-rift",
  "enemy-battle-egypt-rift-scarab-scout-left",
  "enemy-egypt-rift-scarab-attack-sheet-16",
  "hero-line-clear-slash-sheet-16",
  "hero-hit-sheet-16",
  "menu-idle-meditate-sheet-16",
  "menu-idle-star-map-listener-sheet-16",
]);
const startupAssetScheduler = createStartupAssetScheduler({
  criticalIds: criticalImageIds,
  maxWaitMs: ASSET_LOADING_MAX_MS,
  maxConcurrent: 6,
});

function isExternalAssetPath(path) {
  return /^(data:|blob:|https?:|file:)/.test(path);
}

export function getRuntimeAssetBasePath(locationLike = typeof location !== "undefined" ? location : null) {
  if (!locationLike || locationLike.protocol === "file:") return "";
  const pathname = String(locationLike.pathname || "/");
  if (!pathname || pathname === "/") return "/";
  if (pathname.endsWith("/")) return pathname;
  const lastSlash = pathname.lastIndexOf("/");
  const lastSegment = pathname.slice(lastSlash + 1);
  if (lastSegment.includes(".")) return pathname.slice(0, lastSlash + 1) || "/";
  return `${pathname}/`;
}

function joinAssetBasePath(basePath, path) {
  if (!basePath || path.startsWith("/")) return path;
  return `${basePath}${path}`;
}

function versionedAssetPath(path) {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}v=${ASSET_VERSION}`;
}

export function assetPath(path) {
  const isFilePreview = typeof location !== "undefined" && location.protocol === "file:";
  const overrides = typeof window !== "undefined" ? window.TST_ASSET_OVERRIDES || {} : {};
  const resolvedPath = overrides[path] || path;
  const externalPath = isExternalAssetPath(resolvedPath);
  if (isFilePreview || externalPath) return resolvedPath;
  const webPath = overrides[path] ? resolvedPath : getWebAssetPath(resolvedPath);
  return versionedAssetPath(joinAssetBasePath(getRuntimeAssetBasePath(), webPath));
}

export const ASSET_REGISTRY = {
  images: [],
  byImage: new WeakMap(),
  warned: new Set(),
  fonts: [
    { id: "display-font-woff2", type: "font", path: "assets/fonts/TSpinTravelerDisplay.woff2", status: "css-managed" },
    { id: "display-font-ttf", type: "font", path: "assets/fonts/TSpinTravelerDisplay.ttf", status: "css-managed" },
  ],
  audio: [
    { id: "web-audio-synth", type: "audio", path: "", status: "generated" },
  ],
};

export function warnAssetOnce(record, message) {
  if (ASSET_REGISTRY.warned.has(record.id)) return;
  ASSET_REGISTRY.warned.add(record.id);
  console.warn(`[T-Spin Traveler] ${message}`, record.url);
}

function queueImage(record, priority) {
  record.status = "loading";
  startupAssetScheduler.enqueue(record.id, () => { record.image.src = record.url; }, { priority });
}

export function registerImageAsset(id, source) {
  const path = illustrationPath(source);
  const image = new Image();
  markIllustratedSheet(image, path);
  const record = {
    id,
    type: "image",
    source,
    path,
    url: assetPath(typeof window !== "undefined" && window.TST_ASSET_OVERRIDES?.[source] ? source : path),
    status: "loading",
    error: "",
    image,
  };
  ASSET_REGISTRY.images.push(record);
  ASSET_REGISTRY.byImage.set(image, record);
  image.decoding = "async";
  const priority = /^(tileart-|battleframes-|rift-energy-icon)/.test(id) ? 2
    : earlyGameplayImageIds.has(id) ? 1 : 0;
  image.fetchPriority = criticalImageIds.has(id) || priority > 0 ? "high" : "low";
  image.addEventListener("load", () => {
    record.status = image.naturalWidth > 0 ? "loaded" : "error";
    if (record.status === "error") {
      record.error = "Image loaded with empty dimensions.";
      warnAssetOnce(record, record.error);
    }
    startupAssetScheduler.settled(id);
  });
  image.addEventListener("error", () => {
    record.status = "error";
    record.error = `Failed to load image: ${record.path}`;
    warnAssetOnce(record, record.error);
    startupAssetScheduler.settled(id);
  });
  // The illustrated books are larger than the entire first chapter.
  // Fetch each full page only when displayed or requested as a turn-ahead.
  if (id.startsWith("chapter-")) record.status = "deferred";
  else queueImage(record, priority);
  return image;
}

export function registerAudioAsset(id, path, options = {}) {
  const audioElement = new Audio();
  const record = {
    id,
    type: "audio",
    path,
    url: assetPath(path),
    status: "loading",
    error: "",
    element: audioElement,
  };
  ASSET_REGISTRY.audio.push(record);
  audioElement.preload = path.startsWith("assets/audio/bgm/") ? "metadata" : "auto";
  audioElement.loop = Boolean(options.loop);
  const markLoaded = () => {
    if (record.status !== "error") record.status = "loaded";
  };
  audioElement.addEventListener("loadeddata", markLoaded, { once: true });
  audioElement.addEventListener("canplay", markLoaded, { once: true });
  audioElement.addEventListener("canplaythrough", () => {
    record.status = "loaded";
  }, { once: true });
  audioElement.addEventListener("error", () => {
    record.status = "error";
    record.error = `Failed to load audio: ${record.path}`;
    warnAssetOnce(record, record.error);
  });
  startupAssetScheduler.enqueue(id, () => {
    audioElement.src = record.url;
    audioElement.load();
  }, { unbounded: true });
  return audioElement;
}

// Give the selected scene precedence over unopened chapters. Promoting a
// request in the queue never creates a second Image or duplicates its URL.
export function prioritizeImage(image, priority = 10) {
  const record = getImageAssetRecord(image);
  if (record?.status === "deferred") {
    record.requested = priority;
    image.fetchPriority = "high";
    queueImage(record, priority);
  } else if (record?.status === "loading" && (record.requested || 0) < priority) {
    record.requested = priority;
    image.fetchPriority = "high";
    startupAssetScheduler.promote(record.id, priority);
  }
  return record;
}

export function isImageReady(image) {
  return Boolean(image && image.complete && image.naturalWidth > 0 && image.naturalHeight > 0);
}

export function getImageAssetRecord(image) {
  return image ? ASSET_REGISTRY.byImage.get(image) : null;
}

// An explicit full download for offline caches and asset audits. It uses
// the normal concurrency limit and never requeues an active illustration.
export function preloadAll() {
  for (const record of ASSET_REGISTRY.images) {
    if (record.status === "deferred") queueImage(record, -1);
  }
}

export function getAssetSummary() {
  const counts = ASSET_REGISTRY.images.reduce((result, record) => {
    result[record.status] = (result[record.status] || 0) + 1;
    return result;
  }, {});
  return {
    counts,
    images: ASSET_REGISTRY.images.map(({ id, path, url, status, error }) => ({ id, path, url, status, error })),
    fonts: ASSET_REGISTRY.fonts,
    audio: ASSET_REGISTRY.audio.map(({ id, type, path, url, status, error }) => ({ id, type, path, url, status, error })),
  };
}

if (typeof window !== "undefined") {
  window.TST_ASSETS = {
    images: ASSET_REGISTRY.images,
    fonts: ASSET_REGISTRY.fonts,
    audio: ASSET_REGISTRY.audio,
    getSummary: getAssetSummary,
    preloadAll,
  };
}

export const forestBg = registerImageAsset("default-ancient-rift-background", "assets/images/regions/egypt/backgrounds/egypt_star_tomb_exterior_rift_bg.png");
export const mainMenuHomeKingdomBg = registerImageAsset("main-menu-home-kingdom-background", "assets/images/ui/menu/main-menu-home-kingdom-bg.png");
export const mainMenuRiftKingdomBg = registerImageAsset("main-menu-rift-kingdom-background", "assets/images/ui/menu/main-menu-rift-kingdom-bg.png");
export const mainMenuRuneArcBack = registerImageAsset("main-menu-rune-arc-back", "assets/images/ui/menu/main-menu-rune-arc-back.png");
export const mainMenuPrimaryFrame = registerImageAsset("main-menu-primary-frame", "assets/images/ui/menu/main-menu-primary-frame.png");
export const mainMenuSecondaryFrame = registerImageAsset("main-menu-secondary-frame", "assets/images/ui/menu/main-menu-secondary-frame.png");
export const mainMenuDialogueFrame = registerImageAsset("main-menu-dialogue-frame", "assets/images/ui/menu/main-menu-dialogue-frame.png");
export const loadingScreenRoyalRiftBg = registerImageAsset("loading-screen-royal-rift-background", "assets/images/ui/loading/loading-screen-royal-rift-bg.png");
export const storyComicUiAssets = Object.freeze({
  titlePlaque: registerImageAsset(
    "story-ui-title-plaque",
    "assets/images/ui/story/story-title-plaque.png",
  ),
  dialoguePanel: registerImageAsset(
    "story-ui-dialogue-panel",
    "assets/images/ui/story/story-dialogue-panel.png",
  ),
  nextButton: registerImageAsset(
    "story-ui-next-button",
    "assets/images/ui/story/story-next-button.png",
  ),
  skipButton: registerImageAsset(
    "story-ui-skip-button",
    "assets/images/ui/story/story-skip-button.png",
  ),
});
export const storyProloguePanels = Object.freeze({
  panel01: registerImageAsset(
    "story-prologue-panel-01",
    "assets/images/story/prologue/prologue-panel-01-royal-rift-poker-table.png",
  ),
  panel02: registerImageAsset(
    "story-prologue-panel-02",
    "assets/images/story/prologue/prologue-panel-02-rift-cards-and-crystal-chips.png",
  ),
  panel03: registerImageAsset(
    "story-prologue-panel-03",
    "assets/images/story/prologue/prologue-panel-03-king-reveals-card.png",
  ),
  panel04: registerImageAsset(
    "story-prologue-panel-04",
    "assets/images/story/prologue/prologue-panel-04-noa-card-resonance.png",
  ),
  panel05: registerImageAsset(
    "story-prologue-panel-05",
    "assets/images/story/prologue/prologue-panel-05-host-accuses-cheating.png",
  ),
  panel06: registerImageAsset(
    "story-prologue-panel-06",
    "assets/images/story/prologue/prologue-panel-06-fractured-memory.png",
  ),
  panel07: registerImageAsset(
    "story-prologue-panel-07",
    "assets/images/story/prologue/prologue-panel-07-king-discovers-resonance.png",
  ),
  panel08: registerImageAsset(
    "story-prologue-panel-08",
    "assets/images/story/prologue/prologue-panel-08-sent-to-rift-mine.png",
  ),
  panel09: registerImageAsset(
    "story-prologue-panel-09",
    "assets/images/story/prologue/prologue-panel-09-rift-mine-slave-labor.png",
  ),
  panel10: registerImageAsset(
    "story-prologue-panel-10",
    "assets/images/story/prologue/prologue-panel-10-noa-mines-rift-energy.png",
  ),
  panel11: registerImageAsset(
    "story-prologue-panel-11",
    "assets/images/story/prologue/prologue-panel-11-noa-discovers-rift-core.png",
  ),
  panel12: registerImageAsset(
    "story-prologue-panel-12",
    "assets/images/story/prologue/prologue-panel-12-rift-core-absorbs-noa.png",
  ),
  panel13: registerImageAsset(
    "story-prologue-panel-13",
    "assets/images/story/prologue/prologue-panel-13-falls-into-egypt-ruins.png",
  ),
  panel14: registerImageAsset(
    "story-prologue-panel-14",
    "assets/images/story/prologue/prologue-panel-14-bound-in-egypt-research-hall.png",
  ),
  panel15: registerImageAsset(
    "story-prologue-panel-15",
    "assets/images/story/prologue/prologue-panel-15-restraint-overload.png",
  ),
  panel16: registerImageAsset(
    "story-prologue-panel-16",
    "assets/images/story/prologue/prologue-panel-16-escape-to-battle.png",
  ),
});
export const equipmentRouletteLayers = Object.freeze({
  1: Object.freeze({
    body: registerImageAsset(
      "equipment-roulette-body-lv1",
      "assets/images/equipment/roulette/equipment-roulette-body-lv1.png",
    ),
  }),
  2: Object.freeze({
    body: registerImageAsset(
      "equipment-roulette-body-lv2",
      "assets/images/equipment/roulette/equipment-roulette-body-lv2.png",
    ),
  }),
  3: Object.freeze({
    body: registerImageAsset(
      "equipment-roulette-body-lv3",
      "assets/images/equipment/roulette/equipment-roulette-body-lv3.png",
    ),
  }),
  4: Object.freeze({
    body: registerImageAsset(
      "equipment-roulette-body-lv4",
      "assets/images/equipment/roulette/equipment-roulette-body-lv4.png",
    ),
  }),
  5: Object.freeze({
    body: registerImageAsset(
      "equipment-roulette-body-lv5",
      "assets/images/equipment/roulette/equipment-roulette-body-lv5.png",
    ),
  }),
});
export const equipmentRoulettePointer = registerImageAsset(
  "equipment-roulette-pointer",
  "assets/images/equipment/equipment-roulette-pointer.png",
);
export const equipmentRarityEmblems = Object.freeze({
  common: registerImageAsset(
    "equipment-rarity-common",
    "assets/images/equipment/rarity/equipment-rarity-common.png",
  ),
  rare: registerImageAsset(
    "equipment-rarity-rare",
    "assets/images/equipment/rarity/equipment-rarity-rare.png",
  ),
  relic: registerImageAsset(
    "equipment-rarity-relic",
    "assets/images/equipment/rarity/equipment-rarity-relic.png",
  ),
  legendary: registerImageAsset(
    "equipment-rarity-legendary",
    "assets/images/equipment/rarity/equipment-rarity-legendary.png",
  ),
});
export const equipmentRewardPanelArts = Object.freeze({
  1: registerImageAsset(
    "equipment-reward-panel-lv1",
    "assets/images/equipment/reward/equipment-reward-panel-lv1.png",
  ),
  2: registerImageAsset(
    "equipment-reward-panel-lv2",
    "assets/images/equipment/reward/equipment-reward-panel-lv2.png",
  ),
  3: registerImageAsset(
    "equipment-reward-panel-lv3",
    "assets/images/equipment/reward/equipment-reward-panel-lv3.png",
  ),
  4: registerImageAsset(
    "equipment-reward-panel-lv4",
    "assets/images/equipment/reward/equipment-reward-panel-lv4.png",
  ),
  5: registerImageAsset(
    "equipment-reward-panel-lv5",
    "assets/images/equipment/reward/equipment-reward-panel-lv5.png",
  ),
});
export const noaCheatHandArt = registerImageAsset("equipment-noa-cheat-hand", "assets/images/equipment/noa-cheat-hand.png");
export const equipmentIcons = {
  "wanderer-observer-hood": registerImageAsset("equipment-icon-wanderer-observer-hood", "assets/images/equipment/icons/wanderer-observer-hood.png"),
  "torn-traveler-cloak": registerImageAsset("equipment-icon-torn-traveler-cloak", "assets/images/equipment/icons/torn-traveler-cloak.png"),
  "shard-crystal-dagger": registerImageAsset("equipment-icon-shard-crystal-dagger", "assets/images/equipment/icons/shard-crystal-dagger.png"),
  "star-pattern-headwrap": registerImageAsset("equipment-icon-star-pattern-headwrap", "assets/images/equipment/icons/star-pattern-headwrap.png"),
  "resonance-cloak": registerImageAsset("equipment-icon-resonance-cloak", "assets/images/equipment/icons/resonance-cloak.png"),
  "pulse-crystal-blade": registerImageAsset("equipment-icon-pulse-crystal-blade", "assets/images/equipment/icons/pulse-crystal-blade.png"),
  "rift-observer-crown": registerImageAsset("equipment-icon-rift-observer-crown", "assets/images/equipment/icons/rift-observer-crown.png"),
  "phase-long-cloak": registerImageAsset("equipment-icon-phase-long-cloak", "assets/images/equipment/icons/phase-long-cloak.png"),
  "orbital-longsword": registerImageAsset("equipment-icon-orbital-longsword", "assets/images/equipment/icons/orbital-longsword.png"),
  "royal-crystal-crown": registerImageAsset("equipment-icon-royal-crystal-crown", "assets/images/equipment/icons/royal-crystal-crown.png"),
  "royal-nightfall-cloak": registerImageAsset("equipment-icon-royal-nightfall-cloak", "assets/images/equipment/icons/royal-nightfall-cloak.png"),
  "rift-sovereignty-blade": registerImageAsset("equipment-icon-rift-sovereignty-blade", "assets/images/equipment/icons/rift-sovereignty-blade.png"),
  "rift-king-mask": registerImageAsset("equipment-icon-rift-king-mask", "assets/images/equipment/icons/rift-king-mask.png"),
  "fate-deception-cloak": registerImageAsset("equipment-icon-fate-deception-cloak", "assets/images/equipment/icons/fate-deception-cloak.png"),
  "cheaters-amethyst-sword": registerImageAsset("equipment-icon-cheaters-amethyst-sword", "assets/images/equipment/icons/cheaters-amethyst-sword.png"),
  "twin-line-rangefinder": registerImageAsset("equipment-icon-twin-line-rangefinder", "assets/images/equipment/icons/twin-line-rangefinder.png"),
  "dustwalk-guardcloak": registerImageAsset("equipment-icon-dustwalk-guardcloak", "assets/images/equipment/icons/dustwalk-guardcloak.png"),
  "four-column-riftblade": registerImageAsset("equipment-icon-four-column-riftblade", "assets/images/equipment/icons/four-column-riftblade.png"),
  "chain-rhythm-crown": registerImageAsset("equipment-icon-chain-rhythm-crown", "assets/images/equipment/icons/chain-rhythm-crown.png"),
  "vortex-guard-mantle": registerImageAsset("equipment-icon-vortex-guard-mantle", "assets/images/equipment/icons/vortex-guard-mantle.png"),
  "faultline-greatblade": registerImageAsset("equipment-icon-faultline-greatblade", "assets/images/equipment/icons/faultline-greatblade.png"),
  "timeshift-observer-ring": registerImageAsset("equipment-icon-timeshift-observer-ring", "assets/images/equipment/icons/timeshift-observer-ring.png"),
  "afterimage-lifeguard-cloak": registerImageAsset("equipment-icon-afterimage-lifeguard-cloak", "assets/images/equipment/icons/afterimage-lifeguard-cloak.png"),
  "zero-boundary-lance": registerImageAsset("equipment-icon-zero-boundary-lance", "assets/images/equipment/icons/zero-boundary-lance.png"),
  "infallible-star-crown": registerImageAsset("equipment-icon-infallible-star-crown", "assets/images/equipment/icons/infallible-star-crown.png"),
  "fate-reversal-barrier-cloak": registerImageAsset("equipment-icon-fate-reversal-barrier-cloak", "assets/images/equipment/icons/fate-reversal-barrier-cloak.png"),
  "continuous-riftbreaker-greatsword": registerImageAsset("equipment-icon-continuous-riftbreaker-greatsword", "assets/images/equipment/icons/continuous-riftbreaker-greatsword.png"),
};
export const stageEgyptStarTombRiftBg = registerImageAsset("stage-egypt-star-tomb-rift", "assets/images/regions/egypt/backgrounds/egypt_star_tomb_rift_battle_bg.png");
export const stageEgyptStarTombExteriorRiftBg = registerImageAsset("stage-egypt-star-tomb-exterior-rift", "assets/images/regions/egypt/backgrounds/egypt_star_tomb_exterior_rift_bg.png");
export const stageEgyptPyramidObservatoryRiftBg = registerImageAsset("stage-egypt-pyramid-observatory-rift", "assets/images/regions/egypt/backgrounds/egypt_pyramid_observatory_rift_bg.png");
export const stageMayaEclipseTempleRiftBg = registerImageAsset("stage-maya-eclipse-temple-rift", "assets/future/regions/maya/backgrounds/maya_eclipse_temple_rift_bg.png");
export const stageAtlantisSunkenCrystalTempleRiftBg = registerImageAsset("stage-atlantis-sunken-crystal-temple-rift", "assets/future/regions/atlantis/backgrounds/atlantis_sunken_crystal_temple_rift_bg.png");
export const slimeArt = registerImageAsset("fallback-enemy-battle-portrait", "assets/images/regions/egypt/enemies/enemy_egypt_rift_scarab_scout_battle.png");
export const heroIdleArt = registerImageAsset("hero-idle-canonical", "assets/images/characters/noa/ET_Character_fullbody_alpha.png");
export const noaBattleIdleArt = heroIdleArt;
export const noaCliffArt = registerImageAsset("menu-noa-cliff", "assets/images/engraved/actors/noa_cliff.png");
export const noaReadyArt = registerImageAsset("voyage-noa-ready", "assets/images/engraved/actors/noa_ready.png");
export const titleArt = registerImageAsset("main-menu-wordmark", "assets/images/engraved/ui/wordmark.png");
export const tileArt = Object.freeze({
  I: registerImageAsset("tileart-i", "assets/images/engraved/tiles/I.png"),
  O: registerImageAsset("tileart-o", "assets/images/engraved/tiles/O.png"),
  T: registerImageAsset("tileart-t", "assets/images/engraved/tiles/T.png"),
  S: registerImageAsset("tileart-s", "assets/images/engraved/tiles/S.png"),
  Z: registerImageAsset("tileart-z", "assets/images/engraved/tiles/Z.png"),
  J: registerImageAsset("tileart-j", "assets/images/engraved/tiles/J.png"),
  L: registerImageAsset("tileart-l", "assets/images/engraved/tiles/L.png"),
  G: registerImageAsset("tileart-g", "assets/images/engraved/tiles/G.png"),
  ivory: registerImageAsset("tileart-ivory", "assets/images/engraved/tiles/ivory.png"),
});
export const battleFrames = Object.freeze({
  egypt: registerImageAsset("dais-egypt", "assets/images/engraved/ui/dais-egypt.png"),
  atlantis: registerImageAsset("dais-atlantis", "assets/images/engraved/ui/dais-atlantis.png"),
  maya: registerImageAsset("dais-maya", "assets/images/engraved/ui/dais-maya.png"),
  babylon: registerImageAsset("dais-babylon", "assets/images/engraved/ui/dais-babylon.png"),
  qin: registerImageAsset("dais-qin", "assets/images/engraved/ui/dais-qin.png"),
  rapa: registerImageAsset("dais-rapa", "assets/images/engraved/ui/dais-rapa.png"),
  henge: registerImageAsset("dais-henge", "assets/images/engraved/ui/dais-henge.png"),
  casino: registerImageAsset("dais-casino", "assets/images/engraved/ui/dais-casino.png"),
  ally: registerImageAsset("battleframes-ally", "assets/images/engraved/ui/ally.png"),
  foe: registerImageAsset("battleframes-foe", "assets/images/engraved/ui/foe.png"),
  board: registerImageAsset("battleframes-board", "assets/images/engraved/ui/board.png"),
});
export const souvenirs = Object.freeze({
  egypt: registerImageAsset("souvenirs-egypt", "assets/images/engraved/souvenirs/egypt.png"),
  atlantis: registerImageAsset("souvenirs-atlantis", "assets/images/engraved/souvenirs/atlantis.png"),
  maya: registerImageAsset("souvenirs-maya", "assets/images/engraved/souvenirs/maya.png"),
  babylon: registerImageAsset("souvenirs-babylon", "assets/images/engraved/souvenirs/babylon.png"),
  qin: registerImageAsset("souvenirs-qin", "assets/images/engraved/souvenirs/qin.png"),
  rapa: registerImageAsset("souvenirs-rapa", "assets/images/engraved/souvenirs/rapa.png"),
  henge: registerImageAsset("souvenirs-henge", "assets/images/engraved/souvenirs/henge.png"),
  journal: registerImageAsset("souvenirs-journal", "assets/images/engraved/souvenirs/journal.png"),
  card: registerImageAsset("souvenirs-card", "assets/images/engraved/souvenirs/card.png"),
  shackle: registerImageAsset("souvenirs-shackle", "assets/images/engraved/souvenirs/shackle.png"),
  sand: registerImageAsset("souvenirs-sand", "assets/images/engraved/souvenirs/sand.png"),
  water: registerImageAsset("souvenirs-water", "assets/images/engraved/souvenirs/water.png"),
  eclipse: registerImageAsset("souvenirs-eclipse", "assets/images/engraved/souvenirs/eclipse.png"),
});
export const logbookArt = registerImageAsset("voyage-book", "assets/images/engraved/ui/logbook.png");
export const chapterPanels = Object.freeze({
  abyssA: registerImageAsset("chapter-abyssA", "assets/images/engraved/story/abyssA.png"),
  abyssB: registerImageAsset("chapter-abyssB", "assets/images/engraved/story/abyssB.png"),
  abyssC: registerImageAsset("chapter-abyssC", "assets/images/engraved/story/abyssC.png"),
  templeA: registerImageAsset("chapter-templeA", "assets/images/engraved/story/templeA.png"),
  templeB: registerImageAsset("chapter-templeB", "assets/images/engraved/story/templeB.png"),
  templeC: registerImageAsset("chapter-templeC", "assets/images/engraved/story/templeC.png"),
  dealA: registerImageAsset("chapter-dealA", "assets/images/engraved/story/dealA.png"),
  dealB: registerImageAsset("chapter-dealB", "assets/images/engraved/story/dealB.png"),
  dealC: registerImageAsset("chapter-dealC", "assets/images/engraved/story/dealC.png"),
  endEgypt: registerImageAsset("chapter-endEgypt", "assets/images/engraved/story/endEgypt.png"),
  endAtlantis: registerImageAsset("chapter-endAtlantis", "assets/images/engraved/story/endAtlantis.png"),
  endMaya: registerImageAsset("chapter-endMaya", "assets/images/engraved/story/endMaya.png"),
  endDealer: registerImageAsset("chapter-endDealer", "assets/images/engraved/story/endDealer.png"),
  mapCoda: registerImageAsset("chapter-mapCoda", "assets/images/engraved/story/mapCoda.png"),
  atl01: registerImageAsset("chapter-atl01", "assets/images/engraved/story/atl01.png"),
  atl02: registerImageAsset("chapter-atl02", "assets/images/engraved/story/atl02.png"),
  atl04: registerImageAsset("chapter-atl04", "assets/images/engraved/story/atl04.png"),
  atl05: registerImageAsset("chapter-atl05", "assets/images/engraved/story/atl05.png"),
  atl06: registerImageAsset("chapter-atl06", "assets/images/engraved/story/atl06.png"),
  atl07: registerImageAsset("chapter-atl07", "assets/images/engraved/story/atl07.png"),
  atl08: registerImageAsset("chapter-atl08", "assets/images/engraved/story/atl08.png"),
  atl09: registerImageAsset("chapter-atl09", "assets/images/engraved/story/atl09.png"),
  atl11: registerImageAsset("chapter-atl11", "assets/images/engraved/story/atl11.png"),
  atl12: registerImageAsset("chapter-atl12", "assets/images/engraved/story/atl12.png"),
  atl13: registerImageAsset("chapter-atl13", "assets/images/engraved/story/atl13.png"),
  atl14: registerImageAsset("chapter-atl14", "assets/images/engraved/story/atl14.png"),
  atl15: registerImageAsset("chapter-atl15", "assets/images/engraved/story/atl15.png"),
  atlFork: registerImageAsset("chapter-atlFork", "assets/images/engraved/story/atlFork.png"),
  may01: registerImageAsset("chapter-may01", "assets/images/engraved/story/may01.png"),
  may02: registerImageAsset("chapter-may02", "assets/images/engraved/story/may02.png"),
  may03: registerImageAsset("chapter-may03", "assets/images/engraved/story/may03.png"),
  may04: registerImageAsset("chapter-may04", "assets/images/engraved/story/may04.png"),
  may06: registerImageAsset("chapter-may06", "assets/images/engraved/story/may06.png"),
  may07: registerImageAsset("chapter-may07", "assets/images/engraved/story/may07.png"),
  may08: registerImageAsset("chapter-may08", "assets/images/engraved/story/may08.png"),
  may09: registerImageAsset("chapter-may09", "assets/images/engraved/story/may09.png"),
  may11: registerImageAsset("chapter-may11", "assets/images/engraved/story/may11.png"),
  may12: registerImageAsset("chapter-may12", "assets/images/engraved/story/may12.png"),
  may13: registerImageAsset("chapter-may13", "assets/images/engraved/story/may13.png"),
  may14: registerImageAsset("chapter-may14", "assets/images/engraved/story/may14.png"),
  may15: registerImageAsset("chapter-may15", "assets/images/engraved/story/may15.png"),
  mayFork: registerImageAsset("chapter-mayFork", "assets/images/engraved/story/mayFork.png"),
  bab01: registerImageAsset("chapter-bab01", "assets/images/engraved/story/bab01.png"),
  bab02: registerImageAsset("chapter-bab02", "assets/images/engraved/story/bab02.png"),
  bab03: registerImageAsset("chapter-bab03", "assets/images/engraved/story/bab03.png"),
  bab04: registerImageAsset("chapter-bab04", "assets/images/engraved/story/bab04.png"),
  bab05: registerImageAsset("chapter-bab05", "assets/images/engraved/story/bab05.png"),
  bab06: registerImageAsset("chapter-bab06", "assets/images/engraved/story/bab06.png"),
  bab07: registerImageAsset("chapter-bab07", "assets/images/engraved/story/bab07.png"),
  bab08: registerImageAsset("chapter-bab08", "assets/images/engraved/story/bab08.png"),
  bab09: registerImageAsset("chapter-bab09", "assets/images/engraved/story/bab09.png"),
  bab10: registerImageAsset("chapter-bab10", "assets/images/engraved/story/bab10.png"),
  bab11: registerImageAsset("chapter-bab11", "assets/images/engraved/story/bab11.png"),
  bab12: registerImageAsset("chapter-bab12", "assets/images/engraved/story/bab12.png"),
  bab13: registerImageAsset("chapter-bab13", "assets/images/engraved/story/bab13.png"),
  bab14: registerImageAsset("chapter-bab14", "assets/images/engraved/story/bab14.png"),
  bab15: registerImageAsset("chapter-bab15", "assets/images/engraved/story/bab15.png"),
  bab16: registerImageAsset("chapter-bab16", "assets/images/engraved/story/bab16.png"),
  qin01: registerImageAsset("chapter-qin01", "assets/images/engraved/story/qin01.png"),
  qin02: registerImageAsset("chapter-qin02", "assets/images/engraved/story/qin02.png"),
  qin03: registerImageAsset("chapter-qin03", "assets/images/engraved/story/qin03.png"),
  qin04: registerImageAsset("chapter-qin04", "assets/images/engraved/story/qin04.png"),
  qin05: registerImageAsset("chapter-qin05", "assets/images/engraved/story/qin05.png"),
  qin06: registerImageAsset("chapter-qin06", "assets/images/engraved/story/qin06.png"),
  qin07: registerImageAsset("chapter-qin07", "assets/images/engraved/story/qin07.png"),
  qin08: registerImageAsset("chapter-qin08", "assets/images/engraved/story/qin08.png"),
  qin09: registerImageAsset("chapter-qin09", "assets/images/engraved/story/qin09.png"),
  qin10: registerImageAsset("chapter-qin10", "assets/images/engraved/story/qin10.png"),
  qin11: registerImageAsset("chapter-qin11", "assets/images/engraved/story/qin11.png"),
  qin12: registerImageAsset("chapter-qin12", "assets/images/engraved/story/qin12.png"),
  qin13: registerImageAsset("chapter-qin13", "assets/images/engraved/story/qin13.png"),
  qin14: registerImageAsset("chapter-qin14", "assets/images/engraved/story/qin14.png"),
  qin15: registerImageAsset("chapter-qin15", "assets/images/engraved/story/qin15.png"),
  qin16: registerImageAsset("chapter-qin16", "assets/images/engraved/story/qin16.png"),
  rap01: registerImageAsset("chapter-rap01", "assets/images/engraved/story/rap01.png"),
  rap02: registerImageAsset("chapter-rap02", "assets/images/engraved/story/rap02.png"),
  rap03: registerImageAsset("chapter-rap03", "assets/images/engraved/story/rap03.png"),
  rap04: registerImageAsset("chapter-rap04", "assets/images/engraved/story/rap04.png"),
  rap05: registerImageAsset("chapter-rap05", "assets/images/engraved/story/rap05.png"),
  rap06: registerImageAsset("chapter-rap06", "assets/images/engraved/story/rap06.png"),
  rap07: registerImageAsset("chapter-rap07", "assets/images/engraved/story/rap07.png"),
  rap08: registerImageAsset("chapter-rap08", "assets/images/engraved/story/rap08.png"),
  rap09: registerImageAsset("chapter-rap09", "assets/images/engraved/story/rap09.png"),
  rap10: registerImageAsset("chapter-rap10", "assets/images/engraved/story/rap10.png"),
  rap11: registerImageAsset("chapter-rap11", "assets/images/engraved/story/rap11.png"),
  rap12: registerImageAsset("chapter-rap12", "assets/images/engraved/story/rap12.png"),
  rap13: registerImageAsset("chapter-rap13", "assets/images/engraved/story/rap13.png"),
  rap14: registerImageAsset("chapter-rap14", "assets/images/engraved/story/rap14.png"),
  rap15: registerImageAsset("chapter-rap15", "assets/images/engraved/story/rap15.png"),
  rap16: registerImageAsset("chapter-rap16", "assets/images/engraved/story/rap16.png"),
  hen01: registerImageAsset("chapter-hen01", "assets/images/engraved/story/hen01.png"),
  hen02: registerImageAsset("chapter-hen02", "assets/images/engraved/story/hen02.png"),
  hen03: registerImageAsset("chapter-hen03", "assets/images/engraved/story/hen03.png"),
  hen04: registerImageAsset("chapter-hen04", "assets/images/engraved/story/hen04.png"),
  hen05: registerImageAsset("chapter-hen05", "assets/images/engraved/story/hen05.png"),
  hen06: registerImageAsset("chapter-hen06", "assets/images/engraved/story/hen06.png"),
  hen07: registerImageAsset("chapter-hen07", "assets/images/engraved/story/hen07.png"),
  hen08: registerImageAsset("chapter-hen08", "assets/images/engraved/story/hen08.png"),
  hen09: registerImageAsset("chapter-hen09", "assets/images/engraved/story/hen09.png"),
  hen10: registerImageAsset("chapter-hen10", "assets/images/engraved/story/hen10.png"),
  hen11: registerImageAsset("chapter-hen11", "assets/images/engraved/story/hen11.png"),
  hen12: registerImageAsset("chapter-hen12", "assets/images/engraved/story/hen12.png"),
  hen13: registerImageAsset("chapter-hen13", "assets/images/engraved/story/hen13.png"),
  hen14: registerImageAsset("chapter-hen14", "assets/images/engraved/story/hen14.png"),
  hen15: registerImageAsset("chapter-hen15", "assets/images/engraved/story/hen15.png"),
  hen16: registerImageAsset("chapter-hen16", "assets/images/engraved/story/hen16.png"),
  fin01: registerImageAsset("chapter-fin01", "assets/images/engraved/story/fin01.png"),
  fin02: registerImageAsset("chapter-fin02", "assets/images/engraved/story/fin02.png"),
  fin03: registerImageAsset("chapter-fin03", "assets/images/engraved/story/fin03.png"),
  fin04: registerImageAsset("chapter-fin04", "assets/images/engraved/story/fin04.png"),
  fin05: registerImageAsset("chapter-fin05", "assets/images/engraved/story/fin05.png"),
  fin06: registerImageAsset("chapter-fin06", "assets/images/engraved/story/fin06.png"),
  fin07: registerImageAsset("chapter-fin07", "assets/images/engraved/story/fin07.png"),
  fin08: registerImageAsset("chapter-fin08", "assets/images/engraved/story/fin08.png"),
  fin09: registerImageAsset("chapter-fin09", "assets/images/engraved/story/fin09.png"),
  fin10: registerImageAsset("chapter-fin10", "assets/images/engraved/story/fin10.png"),
  fin11: registerImageAsset("chapter-fin11", "assets/images/engraved/story/fin11.png"),
  fin12: registerImageAsset("chapter-fin12", "assets/images/engraved/story/fin12.png"),
  fin13: registerImageAsset("chapter-fin13", "assets/images/engraved/story/fin13.png"),
  fin14: registerImageAsset("chapter-fin14", "assets/images/engraved/story/fin14.png"),
  fin15: registerImageAsset("chapter-fin15", "assets/images/engraved/story/fin15.png"),
  fin16: registerImageAsset("chapter-fin16", "assets/images/engraved/story/fin16.png"),
  endBabylon: registerImageAsset("chapter-endBabylon", "assets/images/engraved/story/endBabylon.png"),
  endQin: registerImageAsset("chapter-endQin", "assets/images/engraved/story/endQin.png"),
  endRapa: registerImageAsset("chapter-endRapa", "assets/images/engraved/story/endRapa.png"),
  endHenge: registerImageAsset("chapter-endHenge", "assets/images/engraved/story/endHenge.png"),
});
export const voyageScenes = Object.freeze({
  babylon: registerImageAsset("stage-babylon", "assets/images/engraved/scenes/babylon.png"),
  babylonRoad: registerImageAsset("stage-babylonRoad", "assets/images/engraved/scenes/babylonRoad.png"),
  babylonVault: registerImageAsset("stage-babylonVault", "assets/images/engraved/scenes/babylonVault.png"),
  babylonThrone: registerImageAsset("stage-babylonThrone", "assets/images/engraved/scenes/babylonThrone.png"),
  qin: registerImageAsset("stage-qin", "assets/images/engraved/scenes/qin.png"),
  qinRoad: registerImageAsset("stage-qinRoad", "assets/images/engraved/scenes/qinRoad.png"),
  qinVault: registerImageAsset("stage-qinVault", "assets/images/engraved/scenes/qinVault.png"),
  qinThrone: registerImageAsset("stage-qinThrone", "assets/images/engraved/scenes/qinThrone.png"),
  rapa: registerImageAsset("stage-rapa", "assets/images/engraved/scenes/rapa.png"),
  rapaRoad: registerImageAsset("stage-rapaRoad", "assets/images/engraved/scenes/rapaRoad.png"),
  rapaVault: registerImageAsset("stage-rapaVault", "assets/images/engraved/scenes/rapaVault.png"),
  rapaThrone: registerImageAsset("stage-rapaThrone", "assets/images/engraved/scenes/rapaThrone.png"),
  henge: registerImageAsset("stage-henge", "assets/images/engraved/scenes/henge.png"),
  hengeRoad: registerImageAsset("stage-hengeRoad", "assets/images/engraved/scenes/hengeRoad.png"),
  hengeVault: registerImageAsset("stage-hengeVault", "assets/images/engraved/scenes/hengeVault.png"),
  hengeThrone: registerImageAsset("stage-hengeThrone", "assets/images/engraved/scenes/hengeThrone.png"),
  orcaRoad: registerImageAsset("road-orcaRoad", "assets/images/engraved/scenes/orcaRoad.png"),
  lagoon: registerImageAsset("road-lagoon", "assets/images/engraved/scenes/lagoon.png"),
  coil: registerImageAsset("road-coil", "assets/images/engraved/scenes/coil.png"),
  quillRoad: registerImageAsset("road-quillRoad", "assets/images/engraved/scenes/quillRoad.png"),
  cenote: registerImageAsset("road-cenote", "assets/images/engraved/scenes/cenote.png"),
  court: registerImageAsset("road-court", "assets/images/engraved/scenes/court.png"),
  mine: registerImageAsset("stage-mine", "assets/images/engraved/scenes/mine.png"),
  merchants: registerImageAsset("stage-merchants", "assets/images/engraved/scenes/merchants.png"),
  atlantisVault: registerImageAsset("stage-atlantis-vault", "assets/images/engraved/scenes/reefVault.png"),
  mayaVault: registerImageAsset("stage-maya-vault", "assets/images/engraved/scenes/mirrorVault.png"),
  atlantisThrone: registerImageAsset("stage-atlantis-throne", "assets/images/engraved/scenes/atlantisThrone.png"),
  mayaThrone: registerImageAsset("stage-maya-throne", "assets/images/engraved/scenes/mayaThrone.png"),
  vault: registerImageAsset("stage-buried-vault", "assets/images/engraved/scenes/vault.png"),
  casino: mainMenuRiftKingdomBg,
  map: mainMenuHomeKingdomBg,
  egypt: stageEgyptStarTombExteriorRiftBg,
  atlantis: stageAtlantisSunkenCrystalTempleRiftBg,
  maya: stageMayaEclipseTempleRiftBg,
});
export const noaFeedbackBowArt = registerImageAsset("noa-feedback-thanks-canonical", "assets/images/characters/noa/noa_feedback_thanks_alpha.png");
export const menuIdleCubeSheet = registerImageAsset("menu-idle-cube-sheet-16", "assets/images/characters/noa/noa_menu_idle_cube_16.png");
export const menuIdleMeditateSheet = registerImageAsset("menu-idle-meditate-sheet-16", "assets/images/characters/noa/noa_menu_idle_meditate_16.png");
export const menuIdleRiftWayfinderSheet = registerImageAsset("menu-idle-rift-wayfinder-sheet-16", "assets/images/characters/noa/noa_menu_idle_rift_wayfinder_16.png");
export const menuIdleStarMapListenerSheet = registerImageAsset("menu-idle-star-map-listener-sheet-16", "assets/images/characters/noa/noa_menu_idle_star_map_listener_16.png");
export const heroLineClearSlashSheet = registerImageAsset("hero-line-clear-slash-sheet-16", "assets/images/characters/noa/noa_attack_line_clear_slash_16.png");
export const heroDoubleSlashSheet = registerImageAsset("hero-double-slash", "assets/images/engraved/motion/noa_double2.png");
export const heroTripleSlashSheet = registerImageAsset("hero-triple-slash", "assets/images/engraved/motion/noa_triple.png");
export const dealerProjectileSheet = registerImageAsset("dealer-projectile", "assets/images/engraved/effects/fx_card.png");
export const heroCombo1Sheet = registerImageAsset("hero-combo-1-sheet-16", "assets/images/characters/noa/noa_attack_combo1_16.png");
export const heroCombo2Sheet = registerImageAsset("hero-combo-2-sheet-16", "assets/images/characters/noa/noa_attack_combo2_16.png");
export const heroCombo3Sheet = registerImageAsset("hero-combo-3-sheet-16", "assets/images/characters/noa/noa_attack_combo3_16.png");
export const heroUltimateSheet = registerImageAsset("hero-ultimate-sheet-16", "assets/images/characters/noa/noa_attack_ultimate_16.png");
export const heroTetrisSheet = registerImageAsset("hero-tetris-sheet-16", "assets/images/characters/noa/noa_attack_tetris_16.png");
export const heroTSpinSheet = registerImageAsset("hero-tspin-sheet-16", "assets/images/characters/noa/noa_attack_tspin_16.png");
export const heroB2BSheet = registerImageAsset("hero-b2b-sheet-16", "assets/images/characters/noa/noa_attack_b2b_16.png");
export const heroSwordWaveSheet = registerImageAsset("hero-sword-wave-sheet-16", "assets/images/vfx/hero_sword_wave_16_spritesheet_alpha.png");
export const heroImpactBurstSheet = registerImageAsset("hero-impact-burst-sheet-16", "assets/images/vfx/hero_impact_burst_16_spritesheet_alpha.png");
export const heroHitSheet = registerImageAsset("hero-hit-sheet-16", "assets/images/characters/noa/hero_hit_16_spritesheet_alpha.png");
export const enemyRiftProjectileSheet = registerImageAsset("enemy-rift-projectile-sheet-16", "assets/images/vfx/enemy_rift_projectile_16_spritesheet_alpha.png");
export const enemyImpactPhysicalSheet = registerImageAsset("enemy-impact-physical-sheet-16", "assets/images/vfx/enemy_impact_physical_16_spritesheet_alpha.png");
export const enemyImpactArcaneSheet = registerImageAsset("enemy-impact-arcane-sheet-16", "assets/images/vfx/enemy_impact_arcane_16_spritesheet_alpha.png");
export const enemyImpactStoneSheet = registerImageAsset("enemy-impact-stone-sheet-16", "assets/images/vfx/enemy_impact_stone_16_spritesheet_alpha.png");
export const enemyDeathSheet = registerImageAsset("enemy-death-sheet-16", "assets/images/vfx/enemy_death_16_spritesheet_alpha.png");
export const enemyPharaohProjectileSheet = registerImageAsset("enemy-pharaoh-projectile-sheet-16", "assets/images/vfx/enemy_pharaoh_projectile_16_spritesheet_alpha.png");
export const enemyPharaohImpactSheet = registerImageAsset("enemy-pharaoh-impact-sheet-16", "assets/images/vfx/enemy_pharaoh_impact_16_spritesheet_alpha.png");
export const noaLevelUpSheet = registerImageAsset("noa-level-up-sheet-16", "assets/images/vfx/noa_level_up_16.png");
export const enemyBattlePortraits = {
  urchin: registerImageAsset("enemy-battle-urchin", "assets/images/engraved/actors/urchin.png"),
  treeFrog: registerImageAsset("enemy-battle-treeFrog", "assets/images/engraved/actors/treeFrog.png"),
  sealLion: registerImageAsset("enemy-battle-sealLion", "assets/images/engraved/actors/sealLion.png"),
  copperIbex: registerImageAsset("enemy-battle-copperIbex", "assets/images/engraved/actors/copperIbex.png"),
  inkSwift: registerImageAsset("enemy-battle-inkSwift", "assets/images/engraved/actors/inkSwift.png"),
  datePalm: registerImageAsset("enemy-battle-datePalm", "assets/images/engraved/actors/datePalm.png"),
  gateScorpion: registerImageAsset("enemy-battle-gateScorpion", "assets/images/engraved/actors/gateScorpion.png"),
  jarDjinn: registerImageAsset("enemy-battle-jarDjinn", "assets/images/engraved/actors/jarDjinn.png"),
  clayBow: registerImageAsset("enemy-battle-clayBow", "assets/images/engraved/actors/clayBow.png"),
  bronzeHound: registerImageAsset("enemy-battle-bronzeHound", "assets/images/engraved/actors/bronzeHound.png"),
  chime: registerImageAsset("enemy-battle-chime", "assets/images/engraved/actors/chime.png"),
  cavalry: registerImageAsset("enemy-battle-cavalry", "assets/images/engraved/actors/cavalry.png"),
  halberd: registerImageAsset("enemy-battle-halberd", "assets/images/engraved/actors/halberd.png"),
  mercury: registerImageAsset("enemy-battle-mercury", "assets/images/engraved/actors/mercury.png"),
  frigate: registerImageAsset("enemy-battle-frigate", "assets/images/engraved/actors/frigate.png"),
  crab: registerImageAsset("enemy-battle-crab", "assets/images/engraved/actors/crab.png"),
  waveTurtle: registerImageAsset("enemy-battle-waveTurtle", "assets/images/engraved/actors/waveTurtle.png"),
  basaltEel: registerImageAsset("enemy-battle-basaltEel", "assets/images/engraved/actors/basaltEel.png"),
  stormPetrel: registerImageAsset("enemy-battle-stormPetrel", "assets/images/engraved/actors/stormPetrel.png"),
  echoShell: registerImageAsset("enemy-battle-echoShell", "assets/images/engraved/actors/echoShell.png"),
  flintHare: registerImageAsset("enemy-battle-flintHare", "assets/images/engraved/actors/flintHare.png"),
  mossOx: registerImageAsset("enemy-battle-mossOx", "assets/images/engraved/actors/mossOx.png"),
  glintOwl: registerImageAsset("enemy-battle-glintOwl", "assets/images/engraved/actors/glintOwl.png"),
  rootMound: registerImageAsset("enemy-battle-rootMound", "assets/images/engraved/actors/rootMound.png"),
  antler: registerImageAsset("enemy-battle-antler", "assets/images/engraved/actors/antler.png"),
  umbra: registerImageAsset("enemy-battle-umbra", "assets/images/engraved/actors/umbra.png"),
  wingBull: registerImageAsset("enemy-battle-wingBull", "assets/images/engraved/actors/wingBull.png"),
  riverLion: registerImageAsset("enemy-battle-riverLion", "assets/images/engraved/actors/riverLion.png"),
  tigerMarshal: registerImageAsset("enemy-battle-tigerMarshal", "assets/images/engraved/actors/tigerMarshal.png"),
  tigerCart: registerImageAsset("enemy-battle-tigerCart", "assets/images/engraved/actors/tigerCart.png"),
  breaker: registerImageAsset("enemy-battle-breaker", "assets/images/engraved/actors/breaker.png"),
  moonWhale: registerImageAsset("enemy-battle-moonWhale", "assets/images/engraved/actors/moonWhale.png"),
  regent: registerImageAsset("enemy-battle-regent", "assets/images/engraved/actors/regent.png"),
  orrery: registerImageAsset("enemy-battle-orrery", "assets/images/engraved/actors/orrery.png"),
  solarFalcon: registerImageAsset("enemy-battle-solarFalcon", "assets/images/engraved/actors/solarFalcon.png"),
  abyssEye: registerImageAsset("enemy-battle-abyssEye", "assets/images/engraved/actors/abyssEye.png"),
  inkJaguar: registerImageAsset("enemy-battle-inkJaguar", "assets/images/engraved/actors/inkJaguar.png"),
  redCourt: registerImageAsset("enemy-battle-redCourt", "assets/images/engraved/actors/redCourt.png"),
  ray: registerImageAsset("enemy-battle-ray", "assets/images/engraved/actors/ray.png"),
  eel: registerImageAsset("enemy-battle-eel", "assets/images/engraved/actors/eel.png"),
  macaw: registerImageAsset("enemy-battle-macaw", "assets/images/engraved/actors/macaw.png"),
  armadillo: registerImageAsset("enemy-battle-armadillo", "assets/images/engraved/actors/armadillo.png"),
  keeper: registerImageAsset("enemy-battle-vault-keeper", "assets/images/engraved/actors/keeper.png"),
  wisp: registerImageAsset("enemy-battle-abyss-angler", "assets/images/engraved/actors/wisp.png"),
  mirror: registerImageAsset("enemy-battle-mirror-moth", "assets/images/engraved/actors/mirror.png"),
  dealer: registerImageAsset("enemy-battle-dealer", "assets/images/engraved/actors/dealer.png"),
  mist: registerImageAsset("enemy-battle-atlantis-crystal-jellyfish-scout", "assets/future/regions/atlantis/enemies/portraits/enemy_atlantis_crystal_jellyfish_scout_battle.png"),
  thorn: registerImageAsset("enemy-battle-atlantis-tidal-shell-guard", "assets/future/regions/atlantis/enemies/portraits/enemy_atlantis_tidal_shell_guard_battle.png"),
  tideKeeper: registerImageAsset("enemy-battle-atlantis-crystal-temple-sentinel", "assets/future/regions/atlantis/enemies/portraits/enemy_atlantis_crystal_temple_sentinel_battle.png"),
  stoneBeast: registerImageAsset("enemy-battle-maya-stone-beast-scout", "assets/future/regions/maya/enemies/portraits/enemy_maya_stone_beast_scout_battle.png"),
  sentinel: registerImageAsset("enemy-battle-maya-feathered-serpent-guard", "assets/future/regions/maya/enemies/portraits/enemy_maya_feathered_serpent_guard_battle.png"),
  eclipsePriest: registerImageAsset("enemy-battle-maya-eclipse-priest", "assets/future/regions/maya/enemies/portraits/enemy_maya_eclipse_priest_battle.png"),
  egyptRiftScarabScout: registerImageAsset("enemy-battle-egypt-rift-scarab-scout-left", "assets/images/regions/egypt/enemies/enemy_egypt_rift_scarab_scout_battle.png"),
  sandTombMummy: registerImageAsset("enemy-battle-egypt-sand-tomb-mummy-left", "assets/images/regions/egypt/enemies/enemy_egypt_sand_tomb_mummy_battle.png"),
  egyptianPriest: registerImageAsset("enemy-battle-egyptian-priest-left", "assets/images/regions/egypt/enemies/enemy_egyptian_priest_battle.png"),
  anubisGuard: registerImageAsset("enemy-battle-egypt-anubis-guard-left", "assets/images/regions/egypt/enemies/enemy_egypt_anubis_guard_battle.png"),
  sphinxStoneGuardian: registerImageAsset("enemy-battle-egypt-sphinx-stone-guardian-left", "assets/images/regions/egypt/enemies/enemy_egypt_sphinx_stone_guardian_battle.png"),
  pharaohKing: registerImageAsset("enemy-battle-egypt-pharaoh-king-left", "assets/images/regions/egypt/enemies/enemy_egypt_pharaoh_king_battle.png"),
};

export const upgradeCardFrames = {
  common: registerImageAsset("upgrade-card-frame-common-formal", "assets/images/cards/upgrade_cards/frames/formal_common_frame.png"),
  rare: registerImageAsset("upgrade-card-frame-rare-formal", "assets/images/cards/upgrade_cards/frames/formal_rare_frame.png"),
  relic: registerImageAsset("upgrade-card-frame-epic-formal", "assets/images/cards/upgrade_cards/frames/formal_epic_frame.png"),
  legendary: registerImageAsset("upgrade-card-frame-relic-formal", "assets/images/cards/upgrade_cards/frames/formal_relic_frame.png"),
};

export const upgradeTypeIcons = {
  attack: registerImageAsset("upgrade-type-icon-attack", "assets/images/cards/upgrade_cards/icons/upgrade_icon_attack.png"),
  defense: registerImageAsset("upgrade-type-icon-defense", "assets/images/cards/upgrade_cards/icons/upgrade_icon_defense.png"),
  survival: registerImageAsset("upgrade-type-icon-survival", "assets/images/cards/upgrade_cards/icons/upgrade_icon_survival.png"),
  guard: registerImageAsset("upgrade-type-icon-guard", "assets/images/cards/upgrade_cards/icons/upgrade_icon_guard.png"),
  combo: registerImageAsset("upgrade-type-icon-combo", "assets/images/cards/upgrade_cards/icons/upgrade_icon_combo.png"),
  spin: registerImageAsset("upgrade-type-icon-spin", "assets/images/cards/upgrade_cards/icons/upgrade_icon_spin.png"),
  garbage: registerImageAsset("upgrade-type-icon-garbage", "assets/images/cards/upgrade_cards/icons/upgrade_icon_garbage.png"),
  rift: registerImageAsset("upgrade-type-icon-rift", "assets/images/cards/upgrade_cards/icons/upgrade_icon_rift.png"),
};

export const legendaryUpgradeEmblems = {
  singularity_spin_core: registerImageAsset("upgrade-emblem-singularity-spin-core", "assets/images/cards/upgrade_cards/emblems/upgrade_emblem_singularity_spin_core.png"),
  combo_constellation: registerImageAsset("upgrade-emblem-combo-constellation", "assets/images/cards/upgrade_cards/emblems/upgrade_emblem_combo_constellation.png"),
  aegis_star_mirror: registerImageAsset("upgrade-emblem-aegis-star-mirror", "assets/images/cards/upgrade_cards/emblems/upgrade_emblem_aegis_star_mirror.png"),
  garbage_alchemy_core: registerImageAsset("upgrade-emblem-garbage-alchemy-core", "assets/images/cards/upgrade_cards/emblems/upgrade_emblem_garbage_alchemy_core.png"),
  perfect_rift_crown: registerImageAsset("upgrade-emblem-perfect-rift-crown", "assets/images/cards/upgrade_cards/emblems/upgrade_emblem_perfect_rift_crown.png"),
};

export const upgradeIllustrations = Object.freeze({
  ...legendaryUpgradeEmblems,
  tspin_amp: upgradeTypeIcons.spin,
  garbage_guard: upgradeTypeIcons.garbage,
  b2b_blade: upgradeTypeIcons.attack,
  vital_core: upgradeTypeIcons.survival,
  aegis_shell: upgradeTypeIcons.defense,
  b2b_preserver: upgradeTypeIcons.combo,
  void_carapace: upgradeTypeIcons.guard,
  combo_clock: registerImageAsset("upgrade-draft-combo_clock", "assets/images/engraved/cards/combo_clock.png"),
  star_mender: registerImageAsset("upgrade-draft-star_mender", "assets/images/engraved/cards/star_mender.png"),
  blade_polish: registerImageAsset("upgrade-draft-blade_polish", "assets/images/engraved/cards/blade_polish.png"),
  recovery_glyph: registerImageAsset("upgrade-draft-recovery_glyph", "assets/images/engraved/cards/recovery_glyph.png"),
  spin_circuit: registerImageAsset("upgrade-draft-spin_circuit", "assets/images/engraved/cards/spin_circuit.png"),
  spin_guard_reactor: registerImageAsset("upgrade-draft-spin_guard_reactor", "assets/images/engraved/cards/spin_guard_reactor.png"),
  combo_resonator: registerImageAsset("upgrade-draft-combo_resonator", "assets/images/engraved/cards/combo_resonator.png"),
  combo_echo_matrix: registerImageAsset("upgrade-draft-combo_echo_matrix", "assets/images/engraved/cards/combo_echo_matrix.png"),
  guard_lattice: registerImageAsset("upgrade-draft-guard_lattice", "assets/images/engraved/cards/guard_lattice.png"),
  combo_aegis: registerImageAsset("upgrade-draft-combo_aegis", "assets/images/engraved/cards/combo_aegis.png"),
  aegis_reprisal: registerImageAsset("upgrade-draft-aegis_reprisal", "assets/images/engraved/cards/aegis_reprisal.png"),
  all_spin_codex: registerImageAsset("upgrade-draft-all_spin_codex", "assets/images/engraved/cards/all_spin_codex.png"),
  garbage_furnace: registerImageAsset("upgrade-draft-garbage_furnace", "assets/images/engraved/cards/garbage_furnace.png"),
  tempo_engine: registerImageAsset("upgrade-draft-tempo_engine", "assets/images/engraved/cards/tempo_engine.png"),
  null_barrier: registerImageAsset("upgrade-draft-null_barrier", "assets/images/engraved/cards/null_barrier.png"),
  stellar_caliber: registerImageAsset("upgrade-draft-stellar_caliber", "assets/images/engraved/cards/stellar_caliber.png"),
  arcane_suture: registerImageAsset("upgrade-draft-arcane_suture", "assets/images/engraved/cards/arcane_suture.png"),
  spin_vamp: registerImageAsset("upgrade-draft-spin_vamp", "assets/images/engraved/cards/spin_vamp.png"),
  rift_battery: registerImageAsset("upgrade-draft-rift_battery", "assets/images/engraved/cards/rift_battery.png"),
  perfect_anchor: registerImageAsset("upgrade-draft-perfect_anchor", "assets/images/engraved/cards/perfect_anchor.png"),
  bossbreaker_relic: registerImageAsset("upgrade-draft-bossbreaker_relic", "assets/images/engraved/cards/bossbreaker_relic.png"),
  grey_star_reactor: registerImageAsset("upgrade-draft-grey_star_reactor", "assets/images/engraved/cards/grey_star_reactor.png"),
  angel_halo_sanctuary: registerImageAsset("upgrade-draft-angel_halo_sanctuary", "assets/images/engraved/cards/angel_halo_sanctuary.png"),
  angel_cleansing_prism: registerImageAsset("upgrade-draft-angel_cleansing_prism", "assets/images/engraved/cards/angel_cleansing_prism.png"),
  angel_perfect_benediction: registerImageAsset("upgrade-draft-angel_perfect_benediction", "assets/images/engraved/cards/angel_perfect_benediction.png"),
  devil_blood_moon_pact: registerImageAsset("upgrade-draft-devil_blood_moon_pact", "assets/images/engraved/cards/devil_blood_moon_pact.png"),
  devil_abyss_chain: registerImageAsset("upgrade-draft-devil_abyss_chain", "assets/images/engraved/cards/devil_abyss_chain.png"),
  devil_fallen_crown: registerImageAsset("upgrade-draft-devil_fallen_crown", "assets/images/engraved/cards/devil_fallen_crown.png"),
  spin_starter: registerImageAsset("upgrade-draft-spin_starter", "assets/images/engraved/cards/spin_starter.png"),
  b2b_compass: registerImageAsset("upgrade-draft-b2b_compass", "assets/images/engraved/cards/b2b_compass.png"),
  combo_safety_net: registerImageAsset("upgrade-draft-combo_safety_net", "assets/images/engraved/cards/combo_safety_net.png"),
  emergency_rift_shield: registerImageAsset("upgrade-draft-emergency_rift_shield", "assets/images/engraved/cards/emergency_rift_shield.png"),
  garbage_transmuter: registerImageAsset("upgrade-draft-garbage_transmuter", "assets/images/engraved/cards/garbage_transmuter.png"),
  perfect_echo: registerImageAsset("upgrade-draft-perfect_echo", "assets/images/engraved/cards/perfect_echo.png"),
  rift_overdrive: registerImageAsset("upgrade-draft-rift_overdrive", "assets/images/engraved/cards/rift_overdrive.png"),
  last_star_protocol: registerImageAsset("upgrade-draft-last_star_protocol", "assets/images/engraved/cards/last_star_protocol.png"),
});

const specialAngelCardFrame = registerImageAsset("special-upgrade-frame-angel-formal", "assets/images/cards/upgrade_cards/special/formal_angel_card.png");
const specialDevilCardFrame = registerImageAsset("special-upgrade-frame-devil-formal", "assets/images/cards/upgrade_cards/special/formal_devil_card.png");

export const specialUpgradeCardFrames = {
  angel_halo_sanctuary: specialAngelCardFrame,
  angel_cleansing_prism: specialAngelCardFrame,
  angel_perfect_benediction: specialAngelCardFrame,
  devil_blood_moon_pact: specialDevilCardFrame,
  devil_abyss_chain: specialDevilCardFrame,
  devil_fallen_crown: specialDevilCardFrame,
};

export const riftEnergyIcon = registerImageAsset("rift-energy-icon", "assets/images/ui/icons/rift_energy_icon.png");

export const metaUpgradeIcons = {
  hp: registerImageAsset("meta-upgrade-hp-icon", "assets/images/ui/meta_upgrades/meta_upgrade_hp.png"),
  attack: registerImageAsset("meta-upgrade-attack-icon", "assets/images/ui/meta_upgrades/meta_upgrade_attack.png"),
  guard: registerImageAsset("meta-upgrade-guard-icon", "assets/images/ui/meta_upgrades/meta_upgrade_guard.png"),
};

export const enemyAttackSheets = {
  urchin16: registerImageAsset("enemy-urchin-attack-sheet", "assets/images/engraved/motion/a_urchin.png"),
  treeFrog16: registerImageAsset("enemy-treeFrog-attack-sheet", "assets/images/engraved/motion/a_treeFrog.png"),
  sealLion16: registerImageAsset("enemy-sealLion-attack-sheet", "assets/images/engraved/motion/a_sealLion.png"),
  copperIbex16: registerImageAsset("enemy-copperIbex-attack-sheet", "assets/images/engraved/motion/a_copperIbex.png"),
  inkSwift16: registerImageAsset("enemy-inkSwift-attack-sheet", "assets/images/engraved/motion/a_inkSwift.png"),
  datePalm16: registerImageAsset("enemy-datePalm-attack-sheet", "assets/images/engraved/motion/a_datePalm.png"),
  gateScorpion16: registerImageAsset("enemy-gateScorpion-attack-sheet", "assets/images/engraved/motion/a_gateScorpion.png"),
  jarDjinn16: registerImageAsset("enemy-jarDjinn-attack-sheet", "assets/images/engraved/motion/a_jarDjinn.png"),
  clayBow16: registerImageAsset("enemy-clayBow-attack-sheet", "assets/images/engraved/motion/a_clayBow.png"),
  bronzeHound16: registerImageAsset("enemy-bronzeHound-attack-sheet", "assets/images/engraved/motion/a_bronzeHound.png"),
  chime16: registerImageAsset("enemy-chime-attack-sheet", "assets/images/engraved/motion/a_chime.png"),
  cavalry16: registerImageAsset("enemy-cavalry-attack-sheet", "assets/images/engraved/motion/a_cavalry.png"),
  halberd16: registerImageAsset("enemy-halberd-attack-sheet", "assets/images/engraved/motion/a_halberd.png"),
  mercury16: registerImageAsset("enemy-mercury-attack-sheet", "assets/images/engraved/motion/a_mercury.png"),
  frigate16: registerImageAsset("enemy-frigate-attack-sheet", "assets/images/engraved/motion/a_frigate.png"),
  crab16: registerImageAsset("enemy-crab-attack-sheet", "assets/images/engraved/motion/a_crab.png"),
  waveTurtle16: registerImageAsset("enemy-waveTurtle-attack-sheet", "assets/images/engraved/motion/a_waveTurtle.png"),
  basaltEel16: registerImageAsset("enemy-basaltEel-attack-sheet", "assets/images/engraved/motion/a_basaltEel.png"),
  stormPetrel16: registerImageAsset("enemy-stormPetrel-attack-sheet", "assets/images/engraved/motion/a_stormPetrel.png"),
  echoShell16: registerImageAsset("enemy-echoShell-attack-sheet", "assets/images/engraved/motion/a_echoShell.png"),
  flintHare16: registerImageAsset("enemy-flintHare-attack-sheet", "assets/images/engraved/motion/a_flintHare.png"),
  mossOx16: registerImageAsset("enemy-mossOx-attack-sheet", "assets/images/engraved/motion/a_mossOx.png"),
  glintOwl16: registerImageAsset("enemy-glintOwl-attack-sheet", "assets/images/engraved/motion/a_glintOwl.png"),
  rootMound16: registerImageAsset("enemy-rootMound-attack-sheet", "assets/images/engraved/motion/a_rootMound.png"),
  antler16: registerImageAsset("enemy-antler-attack-sheet", "assets/images/engraved/motion/a_antler.png"),
  umbra16: registerImageAsset("enemy-umbra-attack-sheet", "assets/images/engraved/motion/a_umbra.png"),
  wingBull16: registerImageAsset("enemy-wingBull-attack-sheet", "assets/images/engraved/motion/a_wingBull.png"),
  riverLion16: registerImageAsset("enemy-riverLion-attack-sheet", "assets/images/engraved/motion/a_riverLion.png"),
  tigerMarshal16: registerImageAsset("enemy-tigerMarshal-attack-sheet", "assets/images/engraved/motion/a_tigerMarshal.png"),
  tigerCart16: registerImageAsset("enemy-tigerCart-attack-sheet", "assets/images/engraved/motion/a_tigerCart.png"),
  breaker16: registerImageAsset("enemy-breaker-attack-sheet", "assets/images/engraved/motion/a_breaker.png"),
  moonWhale16: registerImageAsset("enemy-moonWhale-attack-sheet", "assets/images/engraved/motion/a_moonWhale.png"),
  regent16: registerImageAsset("enemy-regent-attack-sheet", "assets/images/engraved/motion/a_regent.png"),
  orrery16: registerImageAsset("enemy-orrery-attack-sheet", "assets/images/engraved/motion/a_orrery.png"),
  solarFalcon16: registerImageAsset("enemy-solarFalcon-attack", "assets/images/engraved/motion/a_solarFalcon.png"),
  abyssEye16: registerImageAsset("enemy-abyssEye-attack", "assets/images/engraved/motion/a_abyssEye.png"),
  inkJaguar16: registerImageAsset("enemy-inkJaguar-attack", "assets/images/engraved/motion/a_inkJaguar.png"),
  redCourt16: registerImageAsset("enemy-redCourt-attack", "assets/images/engraved/motion/a_redCourt.png"),
  ray16: registerImageAsset("enemy-ray-attack", "assets/images/engraved/motion/a_ray.png"),
  eel16: registerImageAsset("enemy-eel-attack", "assets/images/engraved/motion/a_eel.png"),
  macaw16: registerImageAsset("enemy-macaw-attack", "assets/images/engraved/motion/a_macaw.png"),
  armadillo16: registerImageAsset("enemy-armadillo-attack", "assets/images/engraved/motion/a_armadillo.png"),
  keeper16: registerImageAsset("enemy-vault-keeper-attack", "assets/images/engraved/motion/a_keeper.png"),
  mirror16: registerImageAsset("enemy-mirror-moth-attack", "assets/images/engraved/motion/a_mirror.png"),
  dealer16: registerImageAsset("enemy-dealer-attack", "assets/images/engraved/motion/a_dealer.png"),
  mist16: registerImageAsset("enemy-atlantis-crystal-jellyfish-scout-attack-sheet-16", "assets/future/regions/atlantis/enemies/attacks/enemy_attack_atlantis_crystal_jellyfish_scout_16.png"),
  thorn16: registerImageAsset("enemy-atlantis-tidal-shell-guard-attack-sheet-16", "assets/future/regions/atlantis/enemies/attacks/enemy_attack_atlantis_tidal_shell_guard_16.png"),
  tideKeeper16: registerImageAsset("enemy-atlantis-crystal-temple-sentinel-attack-sheet-16", "assets/future/regions/atlantis/enemies/attacks/enemy_attack_atlantis_crystal_temple_sentinel_16.png"),
  wisp16: registerImageAsset("enemy-atlantis-rift-jellyfish-attack-sheet-16", "assets/future/regions/atlantis/enemies/attacks/enemy_attack_atlantis_rift_jellyfish_16.png"),
  stoneBeast16: registerImageAsset("enemy-maya-stone-beast-scout-attack-sheet-16", "assets/future/regions/maya/enemies/attacks/enemy_attack_maya_stone_beast_scout_16.png"),
  sentinel16: registerImageAsset("enemy-maya-feathered-serpent-guard-attack-sheet-16", "assets/future/regions/maya/enemies/attacks/enemy_attack_maya_feathered_serpent_guard_16.png"),
  eclipsePriest16: registerImageAsset("enemy-maya-eclipse-priest-attack-sheet-16", "assets/future/regions/maya/enemies/attacks/enemy_attack_maya_eclipse_priest_16.png"),
  riftScarab16: registerImageAsset("enemy-egypt-rift-scarab-attack-sheet-16", "assets/images/regions/egypt/enemies/enemy_egypt_rift_scarab_attack_16_spritesheet_alpha.png"),
  mummy16: registerImageAsset("enemy-egypt-mummy-attack-sheet-16", "assets/images/regions/egypt/enemies/enemy_egypt_mummy_attack_16_spritesheet_alpha.png"),
  priest16: registerImageAsset("enemy-egypt-priest-attack-sheet-16", "assets/images/regions/egypt/enemies/enemy_egypt_priest_attack_16_spritesheet_alpha.png"),
  anubisGuard16: registerImageAsset("enemy-egypt-anubis-guard-attack-sheet-16", "assets/images/regions/egypt/enemies/enemy_egypt_anubis_guard_attack_16_spritesheet_alpha.png"),
  sphinx16: registerImageAsset("enemy-egypt-sphinx-attack-sheet-16", "assets/images/regions/egypt/enemies/enemy_egypt_sphinx_attack_16_spritesheet_alpha.png"),
  pharaohKing16: registerImageAsset("enemy-egypt-pharaoh-king-attack-sheet-16", "assets/images/regions/egypt/enemies/enemy_egypt_pharaoh_king_attack_16_spritesheet_alpha.png"),
};

export const musicLoopAssets = {
  bgmMenu01: registerAudioAsset("bgm-menu-01", "assets/audio/bgm/bgm_menu_01.wav"),
  bgmMenu02: registerAudioAsset("bgm-menu-02", "assets/audio/bgm/bgm_menu_02.wav"),
  bgmMenu03: registerAudioAsset("bgm-menu-03", "assets/audio/bgm/bgm_menu_03.wav"),
  bgmMenu04: registerAudioAsset("bgm-menu-04", "assets/audio/bgm/bgm_menu_04.wav"),
  bgmMenu05: registerAudioAsset("bgm-menu-05", "assets/audio/bgm/bgm_menu_05.wav"),
  bgmMenu06: registerAudioAsset("bgm-menu-06", "assets/audio/bgm/bgm_menu_06.wav"),
};

export const jingleAudioAssets = {
  jingleRiftEnergySettlement: registerAudioAsset("jingle-rift-energy-settlement", "assets/audio/jingles/jingle_rift_energy_settlement.wav"),
  jingleVictoryRelicCleansed: registerAudioAsset("jingle-victory-relic-cleansed", "assets/audio/jingles/jingle_victory_relic_cleansed.wav"),
  jingleDefeatRiftCollapse: registerAudioAsset("jingle-defeat-rift-collapse", "assets/audio/jingles/jingle_defeat_rift_collapse.wav"),
};

export const sfxAudioAssets = {
  sfxBlockMove01: registerAudioAsset("sfx-block-move-01", "assets/audio/engraved/sfx_block_move_01.wav"),
  sfxBlockMove02: registerAudioAsset("sfx-block-move-02", "assets/audio/engraved/sfx_block_move_02.wav"),
  sfxBlockMove03: registerAudioAsset("sfx-block-move-03", "assets/audio/engraved/sfx_block_move_03.wav"),
  sfxBlockRotate01: registerAudioAsset("sfx-block-rotate-01", "assets/audio/engraved/sfx_block_rotate_01.wav"),
  sfxBlockRotate02: registerAudioAsset("sfx-block-rotate-02", "assets/audio/engraved/sfx_block_rotate_02.wav"),
  sfxTPieceRotateSpecial01: registerAudioAsset("sfx-t-piece-rotate-special-01", "assets/audio/engraved/sfx_t_piece_rotate_special_01.wav"),
  sfxSoftDrop01: registerAudioAsset("sfx-soft-drop-01", "assets/audio/engraved/sfx_soft_drop_01.wav"),
  sfxHardDrop01: registerAudioAsset("sfx-hard-drop-01", "assets/audio/engraved/sfx_hard_drop_01.wav"),
  sfxBlockLock01: registerAudioAsset("sfx-block-lock-01", "assets/audio/engraved/sfx_block_lock_01.wav"),
  sfxHold01: registerAudioAsset("sfx-hold-01", "assets/audio/engraved/sfx_hold_01.wav"),
  sfxHoldUnavailable01: registerAudioAsset("sfx-hold-unavailable-01", "assets/audio/engraved/sfx_hold_unavailable_01.wav"),
  sfxInvalidMove01: registerAudioAsset("sfx-invalid-move-01", "assets/audio/engraved/sfx_invalid_move_01.wav"),
  sfxInvalidRotate01: registerAudioAsset("sfx-invalid-rotate-01", "assets/audio/engraved/sfx_invalid_rotate_01.wav"),
  sfxLineClear1: registerAudioAsset("sfx-line-clear-1", "assets/audio/engraved/sfx_line_clear_1.wav"),
  sfxLineClear2: registerAudioAsset("sfx-line-clear-2", "assets/audio/engraved/sfx_line_clear_2.wav"),
  sfxLineClear3: registerAudioAsset("sfx-line-clear-3", "assets/audio/engraved/sfx_line_clear_3.wav"),
  sfxLineClear4Tetris: registerAudioAsset("sfx-line-clear-4-tetris", "assets/audio/engraved/sfx_line_clear_4_tetris.wav"),
  sfxCombo1: registerAudioAsset("sfx-combo-1", "assets/audio/engraved/sfx_combo_1.wav"),
  sfxCombo2: registerAudioAsset("sfx-combo-2", "assets/audio/engraved/sfx_combo_2.wav"),
  sfxCombo3Plus: registerAudioAsset("sfx-combo-3-plus", "assets/audio/engraved/sfx_combo_3_plus.wav"),
  sfxBackToBack: registerAudioAsset("sfx-back-to-back", "assets/audio/engraved/sfx_back_to_back.wav"),
  sfxTspinSuccess: registerAudioAsset("sfx-tspin-success", "assets/audio/engraved/sfx_tspin_success.wav"),
  sfxSpinSuccess: registerAudioAsset("sfx-spin-success", "assets/audio/engraved/sfx_spin_success.wav"),
  sfxPerfectClear: registerAudioAsset("sfx-perfect-clear", "assets/audio/engraved/sfx_perfect_clear.wav"),
  sfxSpinReady01: registerAudioAsset("sfx-spin-ready-01", "assets/audio/engraved/sfx_spin_ready_01.wav"),
  sfxSpinReady02: registerAudioAsset("sfx-spin-ready-02", "assets/audio/engraved/sfx_spin_ready_02.wav"),
  sfxPlayerAttackLight01: registerAudioAsset("sfx-player-attack-light-01", "assets/audio/engraved/sfx_player_attack_light_01.wav"),
  sfxPlayerAttackHeavy01: registerAudioAsset("sfx-player-attack-heavy-01", "assets/audio/engraved/sfx_player_attack_heavy_01.wav"),
  sfxPlayerAttackArcane01: registerAudioAsset("sfx-player-attack-arcane-01", "assets/audio/engraved/sfx_player_attack_arcane_01.wav"),
  sfxEnemyHurtLight01: registerAudioAsset("sfx-enemy-hurt-light-01", "assets/audio/engraved/sfx_enemy_hurt_light_01.wav"),
  sfxEnemyHurtHeavy01: registerAudioAsset("sfx-enemy-hurt-heavy-01", "assets/audio/engraved/sfx_enemy_hurt_heavy_01.wav"),
  sfxEnemyAttackWarn01: registerAudioAsset("sfx-enemy-attack-warn-01", "assets/audio/engraved/sfx_enemy_attack_warn_01.wav"),
  sfxEnemyAttackHit01: registerAudioAsset("sfx-enemy-attack-hit-01", "assets/audio/engraved/sfx_enemy_attack_hit_01.wav"),
  sfxPlayerHurt01: registerAudioAsset("sfx-player-hurt-01", "assets/audio/engraved/sfx_player_hurt_01.wav"),
  sfxShieldBlock01: registerAudioAsset("sfx-shield-block-01", "assets/audio/engraved/sfx_shield_block_01.wav"),
  sfxShieldBreak01: registerAudioAsset("sfx-shield-break-01", "assets/audio/engraved/sfx_shield_break_01.wav"),
  sfxUpgradeReveal01: registerAudioAsset("sfx-upgrade-reveal-01", "assets/audio/engraved/sfx_upgrade_reveal_01.wav"),
  sfxUpgradeHover01: registerAudioAsset("sfx-upgrade-hover-01", "assets/audio/engraved/sfx_upgrade_hover_01.wav"),
  sfxUpgradeConfirm01: registerAudioAsset("sfx-upgrade-confirm-01", "assets/audio/engraved/sfx_upgrade_confirm_01.wav"),
  sfxMetaUpgradePurchaseSuccess01: registerAudioAsset("sfx-meta-upgrade-purchase-success-01", "assets/audio/engraved/sfx_meta_upgrade_purchase_success_01.wav"),
  sfxMetaUpgradePurchaseFail01: registerAudioAsset("sfx-meta-upgrade-purchase-fail-01", "assets/audio/engraved/sfx_meta_upgrade_purchase_fail_01.wav"),
  sfxRiftEnergyTick01: registerAudioAsset("sfx-rift-energy-tick-01", "assets/audio/engraved/sfx_rift_energy_tick_01.wav"),
  sfxRiftEnergyComplete01: registerAudioAsset("sfx-rift-energy-complete-01", "assets/audio/engraved/sfx_rift_energy_complete_01.wav"),
  sfxWaveStart01: registerAudioAsset("sfx-wave-start-01", "assets/audio/engraved/sfx_wave_start_01.wav"),
  sfxWaveVictory01: registerAudioAsset("sfx-wave-victory-01", "assets/audio/engraved/sfx_wave_victory_01.wav"),
  sfxBossEnter01: registerAudioAsset("sfx-boss-enter-01", "assets/audio/engraved/sfx_boss_enter_01.wav"),
  sfxBossDefeated01: registerAudioAsset("sfx-boss-defeated-01", "assets/audio/engraved/sfx_boss_defeated_01.wav"),
  sfxGameStart01: registerAudioAsset("sfx-game-start-01", "assets/audio/engraved/sfx_game_start_01.wav"),
  sfxGameOver01: registerAudioAsset("sfx-game-over-01", "assets/audio/engraved/sfx_game_over_01.wav"),
  sfxUiHover01: registerAudioAsset("sfx-ui-hover-01", "assets/audio/engraved/sfx_ui_hover_01.wav"),
  sfxUiConfirm01: registerAudioAsset("sfx-ui-confirm-01", "assets/audio/engraved/sfx_ui_confirm_01.wav"),
  sfxUiCancel01: registerAudioAsset("sfx-ui-cancel-01", "assets/audio/engraved/sfx_ui_cancel_01.wav"),
  sfxLoadingComplete01: registerAudioAsset("sfx-loading-complete-01", "assets/audio/engraved/sfx_loading_complete_01.wav"),
  sfxSandVow: registerAudioAsset("sfx-sand-vow", "assets/audio/engraved/sfx_sand_vow.wav"),
  sfxAbyssVow: registerAudioAsset("sfx-abyss-vow", "assets/audio/engraved/sfx_abyss_vow.wav"),
  sfxEclipseVow: registerAudioAsset("sfx-eclipse-vow", "assets/audio/engraved/sfx_eclipse_vow.wav"),
  sfxDealerVow: registerAudioAsset("sfx-dealer-vow", "assets/audio/engraved/sfx_dealer_vow.wav"),
  sfxSluicePull: registerAudioAsset("sfx-sluice-pull", "assets/audio/engraved/sfx_sluice_pull.wav"),
  sfxSluiceBurst: registerAudioAsset("sfx-sluice-burst", "assets/audio/engraved/sfx_sluice_burst.wav"),
  sfxRankStrike: registerAudioAsset("sfx-rank-strike", "assets/audio/engraved/sfx_rank_strike.wav"),
  sfxFlankCut: registerAudioAsset("sfx-flank-cut", "assets/audio/engraved/sfx_flank_cut.wav"),
  sfxReefCall: registerAudioAsset("sfx-reef-call", "assets/audio/engraved/sfx_reef_call.wav"),
  sfxReefSwell: registerAudioAsset("sfx-reef-swell", "assets/audio/engraved/sfx_reef_swell.wav"),
  sfxOrbitLock: registerAudioAsset("sfx-orbit-lock", "assets/audio/engraved/sfx_orbit_lock.wav"),
  sfxOrbitShear: registerAudioAsset("sfx-orbit-shear", "assets/audio/engraved/sfx_orbit_shear.wav"),
  sfxPhaseChange: registerAudioAsset("sfx-phase-change", "assets/audio/engraved/sfx_phase_change.wav"),
  sfxSignal: registerAudioAsset("sfx-signal", "assets/audio/engraved/sfx_signal.wav"),
  sfxParry: registerAudioAsset("sfx-parry", "assets/audio/engraved/sfx_parry.wav"),
  sfxUndertow: registerAudioAsset("sfx-undertow", "assets/audio/engraved/sfx_undertow.wav"),
  sfxDischarge: registerAudioAsset("sfx-discharge", "assets/audio/engraved/sfx_discharge.wav"),
  sfxWhistle: registerAudioAsset("sfx-whistle", "assets/audio/engraved/sfx_whistle.wav"),
  sfxRubble: registerAudioAsset("sfx-rubble", "assets/audio/engraved/sfx_rubble.wav"),
  sfxCountdownTick: registerAudioAsset("sfx-countdown-tick", "assets/audio/engraved/sfx_countdown_tick.wav"),
  sfxCountdownGo: registerAudioAsset("sfx-countdown-go", "assets/audio/engraved/sfx_countdown_go.wav"),
  sfxWarningPulse: registerAudioAsset("sfx-warning-pulse", "assets/audio/engraved/sfx_warning_pulse.wav"),
};

export const oneShotAudioAssets = {
  ...jingleAudioAssets,
  ...sfxAudioAssets,
};

export const BACKGROUND_STAGES = [
  {
    id: "egypt-star-tomb-exterior-rift",
    startWave: 1,
    image: stageEgyptStarTombExteriorRiftBg,
    fallback: forestBg,
    dim: 0.22,
    vignette: 0.48,
    tint: "rgba(52, 124, 148, 0.05)",
  },
  {
    id: "egypt-pyramid-observatory-rift",
    startWave: 2,
    image: stageEgyptPyramidObservatoryRiftBg,
    fallback: forestBg,
    dim: 0.3,
    vignette: 0.56,
    centerDim: 0.1,
    tint: "rgba(120, 80, 34, 0.06)",
  },
  {
    id: "egypt-star-tomb-rift",
    startWave: 3,
    image: stageEgyptStarTombRiftBg,
    fallback: forestBg,
    dim: 0.36,
    vignette: 0.62,
    centerDim: 0.12,
    tint: "rgba(120, 76, 36, 0.08)",
  },
];

export const BOSS_BACKGROUND_STAGE = {
  id: "egypt-star-tomb-rift-boss",
  bossOnly: true,
  image: stageEgyptStarTombRiftBg,
  fallback: forestBg,
  dim: 0.46,
  vignette: 0.7,
  centerDim: 0.24,
  tint: "rgba(142, 94, 36, 0.14)",
};

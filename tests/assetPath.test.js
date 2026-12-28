import { afterEach, describe, expect, it } from "vitest";

class MockMedia {
  addEventListener() {}
  load() {}
}

globalThis.Image = MockMedia;
globalThis.Audio = MockMedia;

const {
  ASSET_VERSION,
  chapterPanels,
  getAssetSummary,
  getImageAssetRecord,
  prioritizeImage,
  preloadAll,
  assetPath,
  getRuntimeAssetBasePath,
} = await import("../src/data/assets.js");

const originalLocation = globalThis.location;

function setLocation(value) {
  Object.defineProperty(globalThis, "location", {
    configurable: true,
    value,
  });
}

afterEach(() => {
  if (originalLocation) {
    setLocation(originalLocation);
  } else {
    delete globalThis.location;
  }
});

describe("asset path resolution", () => {
  it("uses the project directory as base when GitHub Pages URL has no trailing slash", () => {
    setLocation({ protocol: "https:", pathname: "/T-Spin-Traveler" });

    expect(getRuntimeAssetBasePath()).toBe("/T-Spin-Traveler/");
    expect(assetPath("assets/images/ui/menu/main-menu-home-kingdom-bg.png")).toBe(
      `/T-Spin-Traveler/assets/optimized/images/ui/menu/main-menu-home-kingdom-bg.webp?v=${ASSET_VERSION}`,
    );
  });

  it("keeps the same project base when GitHub Pages URL already has a trailing slash", () => {
    setLocation({ protocol: "https:", pathname: "/T-Spin-Traveler/" });

    expect(getRuntimeAssetBasePath()).toBe("/T-Spin-Traveler/");
    expect(assetPath("assets/images/ui/menu/main-menu-home-kingdom-bg.png")).toBe(
      `/T-Spin-Traveler/assets/optimized/images/ui/menu/main-menu-home-kingdom-bg.webp?v=${ASSET_VERSION}`,
    );
  });

  it("resolves dev-server root assets from slash root", () => {
    setLocation({ protocol: "http:", pathname: "/" });

    expect(getRuntimeAssetBasePath()).toBe("/");
    expect(assetPath("assets/images/ui/loading/loading-screen-royal-rift-bg.png")).toBe(
      `/assets/optimized/images/ui/loading/loading-screen-royal-rift-bg.webp?v=${ASSET_VERSION}`,
    );
  });

  it("does not rewrite file previews or external URLs", () => {
    setLocation({ protocol: "file:", pathname: "/C:/preview/index.html" });

    expect(assetPath("assets/images/ui/menu/main-menu-home-kingdom-bg.png")).toBe(
      "assets/images/ui/menu/main-menu-home-kingdom-bg.png",
    );
    expect(assetPath("https://example.test/asset.png")).toBe("https://example.test/asset.png");
  });

  it("uses compressed music on hosted pages", () => {
    setLocation({ protocol: "https:", pathname: "/" });
    expect(assetPath("assets/audio/bgm/bgm_menu_01.wav")).toBe(
      `/assets/audio/bgm/bgm_menu_01.mp3?v=${ASSET_VERSION}`,
    );
  });

  it("preserves explicit preview overrides", () => {
    setLocation({ protocol: "https:", pathname: "/" });
    globalThis.window = { TST_ASSET_OVERRIDES: { "assets/images/custom.png": "/preview/custom.png" } };
    try {
      expect(assetPath("assets/images/custom.png")).toBe(`/preview/custom.png?v=${ASSET_VERSION}`);
    } finally {
      delete globalThis.window;
    }
  });
});

describe("on-demand story plates", () => {
  it("opens and prefetches just the selected spread, then supports a full asset pass", () => {
    const pages = Object.values(chapterPanels);
    expect(pages.every(page => getImageAssetRecord(page).status === "deferred")).toBe(true);
    const before = getAssetSummary().counts;
    const cover = prioritizeImage(chapterPanels.hen01);
    expect(prioritizeImage(chapterPanels.hen01)).toBe(cover);
    expect(cover.status).toBe("loading");
    expect(getAssetSummary().counts.deferred).toBe(before.deferred - 1);
    prioritizeImage(chapterPanels.hen02);
    expect(getAssetSummary().counts.deferred).toBe(before.deferred - 2);
    expect(getImageAssetRecord(chapterPanels.fin01).status).toBe("deferred");
    preloadAll();
    const counts = getAssetSummary().counts;
    expect(counts.deferred || 0).toBe(0);
    preloadAll();
    expect(getAssetSummary().counts).toEqual(counts);
    expect(pages.every(page => getImageAssetRecord(page).status === "loading")).toBe(true);
  });
});

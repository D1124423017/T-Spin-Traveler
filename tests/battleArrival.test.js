import { afterEach, describe, expect, it, vi } from "vitest";
import { createBattleArrival } from "../src/render/battleArrival.js";
import { createFileSfxPlayer } from "../src/audio/audioManager.js";

afterEach(() => vi.unstubAllGlobals());

describe("battle assets on a cold launch", () => {
  it("starts at once if already cached and waits only for the chosen scene", () => {
    const gate = createBattleArrival({ now: () => 20 });
    const stage = { status: "loaded" }, foe = { status: "loading" };
    expect(gate.begin([stage])).toBe(true);
    expect(gate.draw()).toBe(false);
    expect(gate.begin([stage, foe])).toBe(false);
    expect(gate.advance()).toBe(false);
    foe.status = "loaded";
    expect(gate.advance()).toBe(true);
    expect(gate.draw()).toBe(false);
    expect(gate.advance()).toBe(true);
  });

  it("restarts immediately and allows a failed or stalled image to fall back", () => {
    let time = 0;
    const gate = createBattleArrival({ now: () => time });
    expect(gate.begin([{ status: "loading" }])).toBe(false);
    expect(gate.begin([{ status: "error" }])).toBe(true);
    expect(gate.begin([{ status: "loading" }])).toBe(false);
    time = 4499;
    expect(gate.advance()).toBe(false);
    time = 4500;
    expect(gate.advance()).toBe(true);
    expect(gate.draw()).toBe(false);
  });

  it("draws the selected location before the countdown with a cached fallback", () => {
    const fallback = { naturalWidth: 16, complete: true };
    const stage = { status: "loading", image: { naturalWidth: 0 } };
    const ctx = { save() {}, restore() {}, fillRect() {}, createLinearGradient: () => ({ addColorStop() {} }) };
    const drawImageCover = vi.fn(), fitLabel = vi.fn();
    const gate = createBattleArrival({
      ctx, width: 1280, height: 720, drawImageCover, fallback, fitLabel, now: () => 0,
      t: id => id, enemyName: () => "Manta", state: { expedition: { region: "atlantis" } },
    });
    gate.begin([stage]);
    expect(gate.draw()).toBe(true);
    expect(drawImageCover).toHaveBeenCalledWith(fallback, 0, 0, 1280, 720);
    expect(fitLabel.mock.calls.map(args => args[0])).toEqual(["voy.atlantis.name", "voy.atlantis.area", "Manta"]);
  });
});

describe("audio unlocked before the media queue is released", () => {
  function player(src, url) {
    const fetchFile = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) }));
    vi.stubGlobal("fetch", fetchFile);
    const media = { src };
    const audio = createFileSfxPlayer({
      getContext: () => ({ decodeAudioData: async () => ({}) }),
      getRecord: () => ({ url, status: "loading" }),
      eventMap: { launch: ["cue"] },
      assets: { cue: media },
    });
    return { audio, media, fetchFile };
  }
  it("uses the resolved URL just once when an early gesture occurs", async () => {
    const { audio, fetchFile } = player("", "/game/launch.wav");
    audio.preloadEvent("launch");
    audio.preloadAll();
    expect(fetchFile).toHaveBeenCalledExactlyOnceWith("/game/launch.wav", { signal: expect.any(AbortSignal) });
    await vi.waitFor(() => expect(audio.getLoadedCount()).toBe(1));
    expect(audio.getFailedCount()).toBe(0);
  });
  it("does not fetch the HTML page or blacklist an unassigned file", async () => {
    const { audio, media, fetchFile } = player("", "");
    audio.preloadAll();
    expect(fetchFile).not.toHaveBeenCalled();
    media.src = "/game/launch.wav";
    audio.preloadAll();
    await vi.waitFor(() => expect(audio.getLoadedCount()).toBe(1));
    expect(fetchFile).toHaveBeenCalledExactlyOnceWith(media.src, { signal: expect.any(AbortSignal) });
  });
});

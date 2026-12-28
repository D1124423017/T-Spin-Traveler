import { afterEach, describe, expect, it, vi } from "vitest";
import { createPlaybackController } from "../src/audio/playbackController.js";
import { createFileSfxPlayer } from "../src/audio/audioManager.js";

afterEach(() => vi.unstubAllGlobals());

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function playback() {
  const audio = { muted: false, masterVolume: 0.8, outputBoost: 2, musicVolume: 0.7, sfxVolume: 0.4 };
  const host = new EventTarget();
  host.clearInterval = vi.fn();
  host.AudioContext = class {
    state = "running";
    createGain() { return { gain: {}, connect() {} }; }
  };
  const track = {
    src: "/music.mp3", paused: true, currentTime: 12, duration: 100, volume: 0,
    play() { this.paused = false; return Promise.resolve(); },
    pause() { this.paused = true; },
  };
  const fileSfxPlayer = { preloadAll: vi.fn(), suspend: vi.fn(), resume: vi.fn(), stopAll: vi.fn() };
  const saved = [];
  const warn = vi.fn();
  const updateMusicPlayback = vi.fn(() => {
    if (track.paused && !audio.muted) return controls.playMusicLoopElement("menu", track);
  });
  const controls = createPlaybackController({
    host, audio, fileSfxPlayer, tracks: { menu: track }, warn,
    saveGame: () => saved.push(audio.muted),
    updateMusicPlayback,
    startMusic() {
      if (audio.musicTimer != null) return;
      audio.musicTimer = 11;
      audio.musicStepTimer = 12;
      updateMusicPlayback();
    },
  });
  return { audio, track, controls, fileSfxPlayer, host, warn, saved, updateMusicPlayback };
}

describe("audio across mute and navigation", () => {
  it("honours mute as the first action, then resumes the same song immediately", () => {
    const { audio, track, controls, saved, fileSfxPlayer } = playback();
    controls.toggleMute();
    controls.unlockAudio();
    expect(saved).toEqual([true]);
    expect(audio.ctx).toBeUndefined();
    expect(fileSfxPlayer.preloadAll).not.toHaveBeenCalled();
    controls.toggleMute();
    expect(audio.master.gain.value).toBe(1.6);
    expect(track.paused).toBe(false);
    controls.toggleMute();
    expect(audio.master.gain.value).toBe(0);
    expect(track.paused).toBe(true);
    controls.toggleMute();
    expect(saved).toEqual([true, false, true, false]);
    expect(track.paused).toBe(false);
    expect(track.currentTime).toBe(12);
    expect(audio.sfxGain.gain.value).toBe(0.4);
  });

  it("does not let a cancelled play promise invalidate the next attempt", async () => {
    const { track, controls, warn } = playback();
    const first = deferred(), next = deferred();
    track.play = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(next.promise);
    const previous = controls.playMusicLoopElement("menu", track);
    controls.pauseMusicLoop(track);
    const current = controls.playMusicLoopElement("menu", track);
    first.reject(new DOMException("pause", "AbortError"));
    await previous;
    await controls.playMusicLoopElement("menu", track);
    expect(track.play).toHaveBeenCalledTimes(2);
    next.resolve();
    await current;
    expect(warn).not.toHaveBeenCalled();
  });

  it("reports genuine playback failures, including unrelated aborts, once per failure streak", async () => {
    const { track, controls, warn } = playback();
    const error = new DOMException("blocked", "NotAllowedError");
    const abort = new DOMException("external", "AbortError");
    track.play = vi.fn().mockRejectedValueOnce(error).mockRejectedValueOnce(error)
      .mockResolvedValueOnce().mockRejectedValueOnce(abort);
    for (let i = 0; i < 4; i++) await controls.playMusicLoopElement("menu", track);
    expect(warn.mock.calls.map(call => call[1])).toEqual([error, abort]);
  });

  it("stops both timers and audio on departure, restoring only an active session", async () => {
    const { host, audio, track, controls, fileSfxPlayer } = playback();
    host.dispatchEvent(new Event("pageshow"));
    expect(audio.ctx).toBeUndefined();
    controls.unlockAudio();
    await Promise.resolve();
    host.dispatchEvent(new Event("pagehide"));
    expect(host.clearInterval.mock.calls).toEqual([[11], [12]]);
    expect([track.paused, audio.master.gain.value]).toEqual([true, 0]);
    expect(fileSfxPlayer.suspend).toHaveBeenCalledTimes(1);
    host.dispatchEvent(new Event("pageshow"));
    expect(fileSfxPlayer.resume).toHaveBeenCalledTimes(1);
    expect([track.paused, audio.master.gain.value]).toEqual([false, 1.6]);
    controls.toggleMute();
    host.dispatchEvent(new Event("pagehide"));
    host.dispatchEvent(new Event("pageshow"));
    expect([track.paused, audio.master.gain.value]).toEqual([true, 0]);
  });

  it("does not start playback from a late context resume after mute", async () => {
    const { controls, audio, track, updateMusicPlayback } = playback();
    controls.unlockAudio();
    const delayed = deferred();
    audio.ctx.state = "suspended";
    audio.ctx.resume = () => delayed.promise;
    controls.unlockAudio();
    controls.toggleMute();
    delayed.resolve();
    await delayed.promise;
    expect(updateMusicPlayback).toHaveBeenCalledTimes(1);
    expect(track.paused).toBe(true);
  });
});

function effects() {
  const voices = [];
  const ctx = {
    currentTime: 3, decodeAudioData: vi.fn(async bytes => bytes),
    createGain: () => ({ gain: {}, connect() {} }),
    createBufferSource: () => {
      const voice = { connect(node) { this.output = node; }, start: vi.fn(), stop: vi.fn() };
      voices.push(voice);
      return voice;
    },
  };
  const warn = vi.fn();
  const player = createFileSfxPlayer({
    assets: { drop1: { src: "/drop.wav" } }, eventMap: { drop: ["drop1"] },
    getContext: () => ctx, getDestination: () => ({}), warn,
    mixCombatSfx: null, mix: { drop: 0.5 },
  });
  return { player, voices, ctx, warn };
}

const response = bytes => ({ ok: true, arrayBuffer: async () => bytes });

describe("sound effect downloads", () => {
  it("aborts outstanding requests and allows immediate retry after a cached page returns", async () => {
    const { player, warn, voices } = effects();
    const first = deferred(), next = deferred();
    const fetchFile = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(next.promise);
    vi.stubGlobal("fetch", fetchFile);
    player.preloadAll();
    const signal = fetchFile.mock.calls[0][1].signal;
    player.suspend();
    expect(signal.aborted).toBe(true);
    player.resume();
    player.preloadAll();
    first.reject(new TypeError("Failed to fetch"));
    await new Promise(resolve => setTimeout(resolve, 0));
    player.preloadAll();
    expect(fetchFile).toHaveBeenCalledTimes(2);
    next.resolve(response("fresh"));
    await vi.waitFor(() => expect(player.getLoadedCount()).toBe(1));
    expect(player.getFailedCount()).toBe(0);
    expect(player.play("drop")).toBe(true);
    expect(voices[0].buffer).toBe("fresh");
    expect(warn).not.toHaveBeenCalled();
  });

  it("discards a stale decode and stops active voices without evicting cached effects", async () => {
    const { player, ctx, voices } = effects();
    const stale = deferred();
    vi.stubGlobal("fetch", vi.fn(async () => response("fresh")));
    ctx.decodeAudioData.mockImplementationOnce(() => stale.promise);
    player.preloadAll();
    await vi.waitFor(() => expect(ctx.decodeAudioData).toHaveBeenCalledTimes(1));
    player.suspend();
    player.resume();
    player.preloadAll();
    await vi.waitFor(() => expect(player.getLoadedCount()).toBe(1));
    stale.resolve("obsolete");
    await new Promise(resolve => setTimeout(resolve, 0));
    player.play("drop", { volume: 0.6 });
    player.play("drop", { when: 3.01 });
    expect(voices.map(v => v.buffer)).toEqual(["fresh", "fresh"]);
    expect(voices[0].output.gain.value).toBeCloseTo(0.3);
    expect(voices[1].start).toHaveBeenCalledWith(3.01);
    voices[0].onended();
    player.stopAll();
    expect(voices[0].stop).not.toHaveBeenCalled();
    expect(voices[1].stop).toHaveBeenCalledTimes(1);
    expect(player.getLoadedCount()).toBe(1);
  });

  it("keeps fallback and diagnostics for a genuinely missing file", async () => {
    const { player, warn } = effects();
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 404 })));
    player.preloadAll();
    await vi.waitFor(() => expect(player.getFailedCount()).toBe(1));
    expect(player.play("drop")).toBe(false);
    expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("drop1"), expect.objectContaining({ message: "HTTP 404" }));
  });
});

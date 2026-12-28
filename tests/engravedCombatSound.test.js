import fs from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createFileSfxPlayer } from "../src/audio/audioManager.js";
import { FILE_SFX_EVENTS, FILE_SFX_MIX } from "../src/audio/audioEvents.js";
import { createCombatSfxMix } from "../src/audio/combatSfxMix.js";

afterEach(() => vi.unstubAllGlobals());

describe("engraved combat cues", () => {
  it("separates placement, break and blade but leaves the animation's contact time intact", () => {
    const mix = createCombatSfxMix();
    expect(mix("drop", 10, 0).when).toBe(10);
    expect(mix("clear", 10.003, 0).when).toBeCloseTo(10.026);
    expect(mix("playerAttackLight", 10.004, 0).when).toBeCloseTo(10.079);
    expect(mix("hitLight", 10.538, 0).when).toBe(10.538);
    expect(mix("bigClear", 11, 0).when).toBe(11);
    expect(mix("enemyWarn", 11, 0)).toEqual({ when: 11, rate: 1, level: 1 });
  });

  it("preserves intentional rapid drops while softening repeats and rejecting duplicate contacts", () => {
    const mix = createCombatSfxMix();
    const drops = Array.from({ length: 15 }, (_, i) => mix("drop", 2 + i / 15, i));
    expect(drops.every(Boolean)).toBe(true);
    expect(drops[0].level).toBe(1);
    expect(drops.slice(1).every(({ level }) => level > 0.5 && level < 1)).toBe(true);
    expect(new Set(drops.map(({ rate }) => rate)).size).toBeGreaterThan(2);
    expect(mix("lock", 2.94, 0)).toBeNull();
    expect(mix("drop", 3.32, 15).level).toBe(1);
    expect(mix("shield", 3.33, 0).level).toBeLessThan(0.5);
    expect(mix("shield", 3.84, 0).level).toBe(1);
  });

  it("never doubles the heavy hit or plays the sword draw again on an arcane impact", () => {
    const mix = createCombatSfxMix();
    expect(FILE_SFX_EVENTS.hitArcane).toEqual(FILE_SFX_EVENTS.hitHeavy);
    expect(FILE_SFX_EVENTS.weakness).not.toEqual(FILE_SFX_EVENTS.hitHeavy);
    expect(mix("hitHeavy", 1, 0).level).toBe(1);
    expect(mix("weakness", 1.001, 0).when).toBeCloseTo(1.032);
    expect(mix("b2b", 1.002, 0)).toBeNull();
    expect(mix("combo", 1.003, 0)).toBeNull();
    expect(mix("combo", 1.2, 1)).toBeTruthy();
  });

  it("uses the configured SFX bus and consumes merged accents without triggering fallback", async () => {
    const sources = [];
    const bus = { gain: { value: 0.78 } };
    const ctx = {
      currentTime: 7,
      decodeAudioData: async () => ({}),
      createGain: () => ({ gain: {}, connect: vi.fn() }),
      createBufferSource: () => {
        const source = {
          playbackRate: { value: 1 },
          connect(gain) { this.output = gain; },
          start: vi.fn(),
        };
        sources.push(source);
        return source;
      },
    };
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) })));
    const assets = Object.fromEntries(["drop", "lock", "clear", "playerAttackLight", "combo", "b2b"]
      .flatMap(name => FILE_SFX_EVENTS[name]).map(key => [key, { src: key + ".wav" }]));
    const player = createFileSfxPlayer({ assets, getContext: () => ctx, getDestination: () => bus });
    player.preloadAll();
    await vi.waitFor(() => expect(player.getLoadedCount()).toBe(Object.keys(assets).length));
    for (const name of ["drop", "clear", "playerAttackLight", "b2b", "combo"]) {
      expect(player.play(name, { volume: 0.4 })).toBe(true);
    }
    expect(sources).toHaveLength(4);
    expect(sources[0].output.gain.value).toBeCloseTo(FILE_SFX_MIX.drop * 0.4);
    expect(sources[1].start.mock.calls[0][0]).toBeCloseTo(7.026);
    expect(sources[2].start.mock.calls[0][0]).toBeCloseTo(7.076);
    expect(sources[0].output.connect).toHaveBeenCalledWith(bus);
    expect(player.play("lock", { when: 9, volume: 0 })).toBe(true);
    expect(sources.at(-1).output.gain.value).toBe(0);
    expect(bus.gain.value).toBe(0.78);
  });
});

describe("engraved placement and contact samples", () => {
  it.each([
    ["hard_drop_01", 0.12], ["block_lock_01", 0.10],
    ["enemy_hurt_light_01", 0.14], ["enemy_hurt_heavy_01", 0.18],
  ])("starts %s promptly, centred, with headroom and a clean tail", (sample, maxDuration) => {
    const wav = fs.readFileSync("assets/audio/engraved/sfx_" + sample + ".wav");
    const rate = wav.readUInt32LE(24);
    expect(wav.readUInt16LE(22)).toBe(1);
    const frames = (wav.length - 44) / 2;
    expect(frames / rate).toBeLessThanOrEqual(maxDuration);
    let power = 0, early = 0, peak = 0, peakIndex = 0;
    for (let i = 0; i < frames; i++) {
      const value = wav.readInt16LE(44 + i * 2) / 32768;
      if (Math.abs(value) > peak) {
        peak = Math.abs(value);
        peakIndex = i;
      }
      power += value ** 2;
      if (i / rate < 0.06) early += value ** 2;
    }
    expect(peak).toBeGreaterThan(0.35);
    expect(peak).toBeLessThan(0.70);
    expect(peakIndex / rate).toBeLessThan(0.012);
    expect(early / power).toBeGreaterThan(0.90);
    expect(wav.readInt16LE(44)).toBe(0);
    expect(wav.readInt16LE(wav.length - 2)).toBe(0);
  });
});

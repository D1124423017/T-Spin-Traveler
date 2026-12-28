import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startInvasionSound } from "../src/audio/invasionSound.js";

function installAudio(state = "running") {
  const source = { connect: vi.fn(), start: vi.fn(), stop: vi.fn(), disconnect: vi.fn() };
  const gain = { value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() };
  const master = { gain, connect: vi.fn(), disconnect: vi.fn() };
  const context = {
    state, currentTime: 12, destination: {},
    createBuffer: (channels, length, sampleRate) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { sampleRate, duration: length / sampleRate, getChannelData: (i) => data[i] };
    },
    createBufferSource: () => source,
    createGain: () => master,
    resume: vi.fn().mockResolvedValue(undefined),
    close: vi.fn().mockResolvedValue(undefined),
  };
  const Context = vi.fn(function () { return context; });
  vi.stubGlobal("AudioContext", Context);
  return { context, source, gain, master, Context };
}

function measure(buffer, start, end, channel = 0) {
  const from = Math.round(start * buffer.sampleRate);
  const to = Math.round(end * buffer.sampleRate);
  const data = buffer.getChannelData(channel);
  let power = 0;
  let peak = 0;
  for (let i = from; i < to; i++) {
    power += data[i] ** 2;
    peak = Math.max(peak, Math.abs(data[i]));
  }
  return { rms: Math.sqrt(power / (to - from)), peak };
}

describe("invasion transition sound", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("webkitAudioContext", undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("keeps the exact blackout, spaced cannon hits and a restrained stereo mix", () => {
    const { source, master, context } = installAudio();
    const stop = startInvasionSound({ volume: 5 });
    expect(master.gain.value).toBe(1);
    expect(source.connect).toHaveBeenCalledWith(master);
    expect(master.connect).toHaveBeenCalledWith(context.destination);
    expect(source.start).toHaveBeenCalledWith(context.currentTime);
    const { buffer } = source;
    expect(buffer.duration).toBeCloseTo(8.4);
    for (const channel of [0, 1]) {
      const overall = measure(buffer, 0, 8.4, channel);
      expect(overall.peak).toBeLessThan(0.46);
      expect(overall.rms).toBeLessThan(0.06);
      expect(measure(buffer, 0.25, 1.3, channel).rms).toBeGreaterThan(0.02);
      expect(measure(buffer, 1.85, 2.25, channel).rms).toBeGreaterThan(0.02);
      for (const at of [2.35, 2.85, 3.35, 3.9]) {
        expect(measure(buffer, at - 0.04, at, channel).peak).toBe(0);
        expect(measure(buffer, at, at + 0.06, channel).rms).toBeGreaterThan(0.04);
      }
      expect(measure(buffer, 4.32, 4.51, channel).rms).toBeGreaterThan(0.002);
      expect(measure(buffer, 4.65, 5.5, channel).peak).toBe(0);
      expect(measure(buffer, 7.75, 7.92, channel).rms).toBeGreaterThan(0.04);
      expect(measure(buffer, 8.38, 8.4, channel).peak).toBeLessThan(0.001);
    }
    expect(measure(buffer, 2.35, 2.43, 0).rms).toBeGreaterThan(measure(buffer, 2.35, 2.43, 1).rms);
    expect(measure(buffer, 2.85, 2.93, 1).rms).toBeGreaterThan(measure(buffer, 2.85, 2.93, 0).rms);
    source.onended();
    stop();
    expect(context.close).toHaveBeenCalledOnce();
    expect(source.stop).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("alternates seven soft steps every 360 ms over the rising portal", () => {
    const { source } = installAudio();
    startInvasionSound();
    const { buffer } = source;
    for (let i = 0; i < 7; i++) {
      const at = 5.5 + i * 0.36;
      const side = i % 2;
      const step = measure(buffer, at, at + 0.045, side).rms;
      expect(step).toBeGreaterThan(measure(buffer, at - 0.045, at, side).rms);
      expect(step).toBeGreaterThan(measure(buffer, at, at + 0.045, 1 - side).rms);
    }
    expect(measure(buffer, 7.46, 7.6).rms).toBeGreaterThan(measure(buffer, 6.42, 6.55).rms);
    source.onended();
  });

  it("fades from the requested level on skip and releases once even without an ended event", () => {
    const { source, master, gain, context } = installAudio();
    const stop = startInvasionSound({ volume: 0.28 });
    context.currentTime = 14;
    stop();
    stop();
    expect(gain.setValueAtTime).toHaveBeenCalledWith(0.28, 14);
    expect(gain.linearRampToValueAtTime).toHaveBeenCalledWith(0, 14.035);
    expect(source.stop).toHaveBeenCalledExactlyOnceWith(14.04);
    expect(context.close).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(source.disconnect).toHaveBeenCalledOnce();
    expect(master.disconnect).toHaveBeenCalledOnce();
    expect(context.close).toHaveBeenCalledOnce();
    stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("skips muted, zero and invalid levels before allocating audio", () => {
    const { Context } = installAudio();
    startInvasionSound({ muted: true })();
    for (const volume of [0, -1, NaN, Infinity]) startInvasionSound({ volume })();
    expect(Context).not.toHaveBeenCalled();
  });

  it("returns a safe stop callback without Web Audio or when the device refuses setup", () => {
    vi.stubGlobal("AudioContext", undefined);
    expect(() => startInvasionSound()()).not.toThrow();
    const { context } = installAudio();
    context.createBuffer = () => { throw new Error("Device unavailable"); };
    expect(() => startInvasionSound()()).not.toThrow();
    expect(context.close).toHaveBeenCalledOnce();
  });

  it("handles a blocked resume without a rejected playback promise or leaked context", async () => {
    const { context } = installAudio("suspended");
    context.resume.mockRejectedValue(new Error("Playback blocked"));
    const stop = startInvasionSound();
    await Promise.resolve();
    expect(context.resume).toHaveBeenCalledOnce();
    expect(context.close).toHaveBeenCalledOnce();
    stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cleans up a suspended WebKit context even when the user leaves during startup", () => {
    const { context, source, Context } = installAudio("suspended");
    vi.stubGlobal("AudioContext", undefined);
    vi.stubGlobal("webkitAudioContext", Context);
    const stop = startInvasionSound();
    stop();
    expect(source.disconnect).toHaveBeenCalledOnce();
    expect(context.close).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import { connectPeakGuard } from "../src/audio/peakGuard.js";

// Evaluate the graph exactly as a native WaveShaper interpolates its table.
function fixture() {
  const wire = () => ({ connect(target) { this.output = target; } });
  const master = wire();
  const context = {
    destination: {},
    createGain: () => ({ ...wire(), gain: { value: 1 } }),
    createWaveShaper: wire,
  };
  connectPeakGuard(context, master);
  const input = master.output;
  expect(input.output.oversample).toBe("none");
  const { curve } = input.output;
  expect(input.output.output).toBe(context.destination);
  return level => {
    const scaled = Math.min(1, Math.max(-1, level * input.gain.value));
    const index = (scaled + 1) * (curve.length - 1) / 2;
    const first = Math.floor(index);
    const t = index - first;
    return (1 - t) * curve[first] + t * curve[Math.ceil(index)];
  };
}

describe("new edition master peak protection", () => {
  it("passes silence and normal attacks at their original level, including both polarities", () => {
    const output = fixture();
    expect(output(0)).toBe(0);
    for (let i = -625; i <= 625; i++) expect(output(i / 1000)).toBeCloseTo(i / 1000, 6);
    expect(output(0.626)).toBeCloseTo(0.626, 6);
    expect(output(0.75)).toBeGreaterThan(0.73);
  });

  it("gently reduces only the crest of a loud hit without delaying or ducking the next hit", () => {
    const output = fixture();
    const hit = [0, 0.25, -0.6, 1.56, -1.28, 0.61, -0.34, 0.25, 0];
    const rendered = hit.map(output);
    for (const i of [0, 1, 2, 5, 6, 7, 8]) expect(rendered[i]).toBeCloseTo(hit[i], 6);
    expect(rendered.indexOf(Math.max(...rendered))).toBe(3);
    expect(rendered[3]).toBeGreaterThan(0.83);
    expect(rendered[3]).toBeLessThan(0.84);
    expect(rendered[4]).toBeLessThan(-0.82);
  });

  it("is symmetric and monotonic even when multiple full-scale sources coincide", () => {
    const output = fixture();
    let last = 0;
    for (let i = 1; i <= 1200; i++) {
      const x = i / 100;
      const y = output(x);
      expect(y).toBeGreaterThanOrEqual(last);
      expect(y).toBeLessThanOrEqual(0.84);
      expect(output(-x)).toBeCloseTo(-y, 6);
      last = y;
    }
    expect(output(1.55)).toBeGreaterThan(output(1.05));
  });
});

import { describe, expect, it } from "vitest";
import {
  getAssetLoadingSummary,
  isAssetLoadingComplete,
} from "../src/core/assetReadiness.js";

describe("asset readiness helpers", () => {
  it("normalizes the asset loading summary", () => {
    const assetApi = {
      getSummary: () => ({
        counts: { loading: 2, loaded: 5, error: 1 },
        images: Array.from({ length: 8 }),
      }),
    };

    expect(getAssetLoadingSummary(assetApi)).toEqual({
      loading: 2,
      loaded: 5,
      error: 1,
      total: 8,
    });
  });

  it("counts only requested images for the loading meter", () => {
    const getSummary = () => ({ images: Array(10), counts: { loaded: 2, loading: 1, deferred: 7 } });
    expect(getAssetLoadingSummary({ getSummary })).toEqual({ loaded: 2, loading: 1, error: 0, total: 3 });
  });

  it("handles missing asset api", () => {
    expect(getAssetLoadingSummary(null)).toEqual({
      loading: 0,
      loaded: 0,
      error: 0,
      total: 0,
    });
  });

  it("respects minimum and maximum loading windows", () => {
    expect(isAssetLoadingComplete({ loading: 0 }, 400, { minMs: 450, maxMs: 2600 })).toBe(false);
    expect(isAssetLoadingComplete({ loading: 0 }, 450, { minMs: 450, maxMs: 2600 })).toBe(true);
    expect(isAssetLoadingComplete({ loading: 1 }, 2600, { minMs: 450, maxMs: 2600 })).toBe(true);
  });

  it("waits for critical first-paint assets before the timeout", () => {
    expect(isAssetLoadingComplete(
      { loading: 1 },
      2500,
      { minMs: 450, maxMs: 2600, criticalReady: false },
    )).toBe(false);
  });

  it("releases the loading screen when critical assets stall or fail", () => {
    expect(isAssetLoadingComplete(
      { loading: 1 },
      2600,
      { minMs: 450, maxMs: 2600, criticalReady: false },
    )).toBe(true);
    expect(isAssetLoadingComplete(
      { loading: 0, error: 1 },
      5000,
      { minMs: 450, maxMs: 2600, criticalReady: false },
    )).toBe(true);
  });

  it("opens the menu once critical assets are ready without waiting for optional assets", () => {
    expect(isAssetLoadingComplete(
      { loading: 100 },
      450,
      { minMs: 450, maxMs: 2600, criticalReady: true },
    )).toBe(true);
    expect(isAssetLoadingComplete(
      { loading: 100 },
      400,
      { minMs: 450, maxMs: 2600, criticalReady: true },
    )).toBe(false);
  });
});

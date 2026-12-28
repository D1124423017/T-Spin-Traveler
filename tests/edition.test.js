import { expect, it, describe } from "vitest";
import { loadMetaProgress, saveMetaProgress } from "../src/core/metaProgress.js";
import { CLASSIC_PREFIX, EDITION_KEY, PROFILE_KEYS, chooseEdition, editionUrl, initializeClassic } from "../src/core/edition.js";
import { fracturePlan, shots } from "../src/render/crossingShards.js";
import { DURATION, passage } from "../src/render/crossingFilm.js";
import { translations } from "../src/data/i18n.js";

function memory() {
  const map = new Map();
  return { getItem: key => map.get(key) ?? null, setItem: (key, v) => map.set(key, v), map };
}

describe("edition selection", () => {
  it("defaults to new, remembers explicit choices and ignores invalid requests", () => {
    const s = memory();
    expect(chooseEdition("", s)).toBe("new");
    expect(chooseEdition("?edition=classic", s)).toBe("classic");
    expect(chooseEdition("?edition=other", s)).toBe("classic");
    expect(chooseEdition("?edition=new", s)).toBe("new");
    expect(s.getItem(EDITION_KEY)).toBe("new");
  });
  it("preserves the project subpath and other flags when switching", () => {
    expect(editionUrl("https://host.test/path/?v=1&edition=new#top", "classic"))
      .toBe("https://host.test/path/?v=1&edition=classic#top");
  });
  it("does not require browser storage", () => {
    const fail = () => { throw new Error("Blocked"); };
    const s = { getItem: fail, setItem: fail };
    expect(chooseEdition("", s)).toBe("new");
    expect(chooseEdition("?edition=classic", s)).toBe("classic");
    expect(() => initializeClassic(s)).not.toThrow();
  });
  it("provides bilingual switch and film controls", () => {
    for (const key of ["new", "classic", "toNew", "toClassic", "skip", "scene", "retry"]) {
      for (const lang of ["zh", "en"]) expect(translations[lang]["edition." + key]).toBeTruthy();
    }
  });
});

describe("independent save slots", () => {
  it("starts when reading the browser storage property itself throws", () => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    try {
      Object.defineProperty(globalThis, "localStorage", {
        configurable: true, get() { throw new Error("Storage disabled"); },
      });
      expect(loadMetaProgress()).toEqual(loadMetaProgress(null));
      expect(() => saveMetaProgress(loadMetaProgress())).not.toThrow();
      expect(chooseEdition("?edition=classic")).toBe("classic");
      expect(() => initializeClassic()).not.toThrow();
    } finally {
      if (previous) Object.defineProperty(globalThis, "localStorage", previous);
      else delete globalThis.localStorage;
    }
  });
  it("forks only the common save and meta keys, once", () => {
    const s = memory();
    PROFILE_KEYS.forEach(k => s.setItem(k, '{"value":1}'));
    s.setItem("tspinTraveler.voyages.v1", '{"daily":true}');
    initializeClassic(s);
    for (const k of PROFILE_KEYS) {
      expect(s.getItem(CLASSIC_PREFIX + k)).toBe('{"value":1}');
      s.setItem(k, '{"value":2}');
    }
    s.map.delete(CLASSIC_PREFIX + PROFILE_KEYS[2]);
    initializeClassic(s);
    expect(s.getItem(CLASSIC_PREFIX + PROFILE_KEYS[0])).toBe('{"value":1}');
    expect(s.getItem(CLASSIC_PREFIX + PROFILE_KEYS[2])).toBeNull();
    expect(s.getItem(CLASSIC_PREFIX + "tspinTraveler.voyages.v1")).toBeNull();
  });
  it("protects an existing Classic slot and avoids combining two profiles", () => {
    const s = memory();
    s.setItem(CLASSIC_PREFIX + PROFILE_KEYS[0], '{"level":4}');
    s.setItem(PROFILE_KEYS[0], '{"level":7}');
    s.setItem(PROFILE_KEYS[1], '{"energy":100}');
    initializeClassic(s);
    expect(s.getItem(CLASSIC_PREFIX + PROFILE_KEYS[0])).toBe('{"level":4}');
    expect(s.getItem(CLASSIC_PREFIX + PROFILE_KEYS[1])).toBeNull();
  });
  it("ignores invalid data and never forks later play into an initially empty slot", () => {
    const s = memory();
    s.setItem(PROFILE_KEYS[0], "{");
    initializeClassic(s);
    s.setItem(PROFILE_KEYS[0], '{"level":5}');
    initializeClassic(s);
    expect(s.getItem(CLASSIC_PREFIX + PROFILE_KEYS[0])).toBeNull();
  });
});

describe("city crossing", () => {
  it("covers the whole frame and releases every piece before the walk", () => {
    const plan = fracturePlan();
    expect(plan).toEqual(fracturePlan());
    const area = plan.reduce((sum, { points: [[x,y],[u,v],[i,j]] }) =>
      sum + Math.abs((u-x)*(j-y)-(i-x)*(v-y))/2, 0);
    expect(area).toBeCloseTo(1280 * 720);
    expect(Math.max(...plan.map(p => p.time + p.duration))).toBeLessThan(5.41);
    expect(shots.map(s => s.time)).toEqual([2.35, 2.85, 3.35, 3.9]);
  });
  it("keeps NOA until after the city falls and enters through the fully open gate", () => {
    expect(passage(4.95)).toMatchObject({ gate: 0, vanish: 0, landing: 0 });
    expect(passage(6.6)).toMatchObject({ gate: 1, vanish: 0 });
    expect(passage(7.8).x).toBeGreaterThan(passage(5.5).x);
    expect(passage(DURATION)).toMatchObject({ x: 869, vanish: 1, landing: 1 });
  });
});

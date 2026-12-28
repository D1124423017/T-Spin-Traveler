import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { awakenedForm } from "../src/data/bossForms.js";
import { createCombatAnimationStateController } from "../src/render/combatAnimationStateController.js";
import { ILLUSTRATED_SHEETS } from "../src/debug/spriteSheetCatalog.js";
import { translations } from "../src/data/i18n.js";
import { CHAPTERS, FIELD_GUIDE } from "../src/data/expeditions.js";
import { FILE_SFX_EVENTS, encounterAudioEvent, temporaryGlobalBgmRotation } from "../src/audio/audioEvents.js";
import { getSpriteFrameRect } from "../src/render/drawUtils.js";
import { createSidePieceRenderer } from "../src/ui/sidePieceRenderer.js";

class Media {
  addEventListener() {}
  load() {}
  naturalWidth = 1344;
  naturalHeight = 1344;
}
globalThis.Image = Media;
globalThis.Audio = Media;

const { ASSET_REGISTRY, enemyBattlePortraits, getImageAssetRecord, sfxAudioAssets, upgradeIllustrations } = await import("../src/data/assets.js");
const { UPGRADES } = await import("../src/data/upgrades.js");
const { chapterArt } = await import("../src/ui/chapterArt.js");
const { resolveEnemyAttackVfx } = await import("../src/render/enemyAttackVfx.js");
const { PLAYER_ATTACK_HERO_ANIMATIONS } = await import("../src/render/playerAttackVfx.js");

const headers = new Map();
function header(file) {
  if (headers.has(file)) return headers.get(file);
  const fd = fs.openSync(file, "r");
  const bytes = Buffer.alloc(32);
  try {
    expect(fs.readSync(fd, bytes), file).toBe(bytes.length);
  } finally {
    fs.closeSync(fd);
  }
  expect(bytes.toString("hex", 0, 8), file).toBe("89504e470d0a1a0a");
  const info = [bytes.readUInt32BE(16), bytes.readUInt32BE(20), bytes.readUInt8(25)];
  headers.set(file, info);
  return info;
}

describe("illustrated travelogue", () => {
  it("ships only the illustrated edition for every registered game image", () => {
    const ids = new Set();
    for (const { id, path, url } of ASSET_REGISTRY.images) {
      expect(ids.has(id), id).toBe(false);
      ids.add(id);
      expect(path, id).toMatch(/^assets\/images\/engraved\//);
      expect(url, id).toContain("/engraved/");
      expect(url, id).toContain(".webp?");
    }
    expect(new Set(ASSET_REGISTRY.images.map(({ path }) => path)).size).toBe(470);
  });

  // Separate file I/O by art group so a slow filesystem reports which folder
  // failed. Every registered source remains covered, including shared portraits.
  const groups = new Map();
  for (const { path } of ASSET_REGISTRY.images) {
    const folder = path.slice(0, path.lastIndexOf("/"));
    if (!groups.has(folder)) groups.set(folder, new Set());
    groups.get(folder).add(path);
  }
  it.each([...groups])("verifies the source dimensions in %s", (folder, files) => {
    for (const file of files) {
      const dimensions = header(file).slice(0, 2);
      expect(Math.min(...dimensions), file).toBeGreaterThanOrEqual(512);
      if (/\/(story|scenes)$/.test(folder)) expect(dimensions, file).toEqual([1920, 1080]);
    }
  });

  it("has a distinct illustrated choice for all 48 upgrade cards", () => {
    const ids = UPGRADES.map(u => u.id);
    expect(ids.length).toBe(48);
    const art = ids.map(id => getImageAssetRecord(upgradeIllustrations[id]).path);
    expect(new Set(art).size).toBe(ids.length);
    for (const file of art) expect(header(file)[2]).toBe(6);
  });

  it("keeps artwork in the correct journal and out of daily and loss results", () => {
    const pages = journal => [...CHAPTERS, null].map((_, leaf) => chapterArt({ panel: "folio", leaf, journal }).plates);
    const journal = { wins: [], rooms: [] };
    expect(pages(journal).flat()).toEqual([]);
    journal.wins = ["egypt", "atlantis", "maya"];
    expect(pages(journal).map(p => p.length)).toEqual([17, 17, 17, 0, 0, 0, 0, 0]);
    journal.rooms = [...journal.wins];
    expect(pages(journal).at(-1)).toHaveLength(1);
    journal.wins.push("casino");
    expect(new Set(pages(journal).flat()).size).toBe(56);
    journal.wins.push("babylon", "qin", "rapa", "henge");
    expect(new Set(pages(journal).flat()).size).toBe(124);
    const chapter = { id: "atlantis" };
    const model = { panel: "result", chapter, state: { runMode: "daily" }, result: { row: { victory: true } } };
    expect(chapterArt(model).plates).toEqual([]);
    model.state.runMode = "storyAtlantis";
    expect(chapterArt(model).plates).toHaveLength(17);
    model.result.row.victory = false;
    expect(chapterArt(model).plates).toEqual([]);
    const intro = Array.from({ length: 16 }, (_, page) => chapterArt({ panel: "intro", page, chapter }));
    expect(new Set(intro.map(({ picture }) => picture)).size).toBe(16);
    expect(intro.every(({ plates }) => plates.length === 1)).toBe(true);
  });

  it("shows all 84 active 3 × 3 sheets in the inspector, including every attack and hit", () => {
    const paths = ASSET_REGISTRY.images.map(i => i.path).filter(p => /\/(motion|effects)\//.test(p));
    expect(ILLUSTRATED_SHEETS).toHaveLength(84);
    expect(ILLUSTRATED_SHEETS.map(s => s.path).sort()).toEqual([...new Set(paths)].sort());
    for (const sheet of ILLUSTRATED_SHEETS) {
      expect(sheet.frames).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
      expect(header(sheet.path), sheet.id).toEqual([1344, 1344, 6]);
      expect(sheet.columns * sheet.rows).toBe(9);
    }
  });

  it("exposes all nine cels without reading outside a sheet on the sixteen-beat clock", () => {
    const all = ASSET_REGISTRY.images
      .filter(({ path }) => /\/(motion|effects)\//.test(path))
      .map(({ image }) => ({ image, columns: 3, rows: 3 }));
    for (const config of [...all, ...Object.values(PLAYER_ATTACK_HERO_ANIMATIONS)]) {
      const seen = new Set();
      let prev = 0;
      for (let beat = 0; beat < 16; beat++) {
        const r = getSpriteFrameRect(config, beat);
        const cel = r.y / 448 * 3 + r.x / 448;
        expect(r.w).toBe(448);
        expect(r.h).toBe(448);
        expect(cel).toBeGreaterThanOrEqual(prev);
        prev = cel;
        seen.add(cel);
      }
      expect([...seen]).toEqual([0,1,2,3,4,5,6,7,8]);
    }
    const art = Object.values(PLAYER_ATTACK_HERO_ANIMATIONS).map(a => a.image);
    expect(new Set(art).size).toBe(10);
  });

  it.each(FIELD_GUIDE.map(({ id }) => [id]))("gives %s an individual take, name, trait, tell and field note", id => {
    const { bodyConfig, projectile } = resolveEnemyAttackVfx(id);
    const path = getImageAssetRecord(bodyConfig.image).path;
    expect(path).toBe("assets/images/engraved/motion/a_" + id + ".png");
    if (id === "dealer") expect(getImageAssetRecord(projectile.image).path).toContain("/fx_card.png");
    for (const language of ["zh", "en"]) {
      const t = translations[language];
      expect(t["enemy." + id + ".name"]).toBeTruthy();
      expect(t["enemy." + id + ".trait"]).toBeTruthy();
      expect(t["voy.notes." + id] || t["voy." + id + ".tip"]).toBeTruthy();
    }
  });

  it.each([
    ["king", "solarFalcon"], ["tideKeeper", "abyssEye"],
    ["eclipsePriest", "inkJaguar"], ["dealer", "redCourt"],
    ["wingBull", "riverLion"], ["tigerMarshal", "tigerCart"],
    ["breaker", "moonWhale"], ["regent", "orrery"],
  ])("switches %s into %s at 40 percent without retiming attacks", (boss, form) => {
    const phases = [1, 2, 3, 4].map(p => resolveEnemyAttackVfx(boss, p));
    for (let i = 0; i < phases.length; i++) {
      const vfx = phases[i];
      const current = i < 2 ? boss : form;
      expect(awakenedForm(boss, i + 1)).toBe(i < 2 ? null : form);
      expect(getImageAssetRecord(vfx.bodyConfig.image).path).toBe("assets/images/engraved/motion/a_" + current + ".png");
      expect(vfx.hitDelayMs).toBe(360);
      expect(vfx.bodyDurationMs).toEqual(phases[0].bodyDurationMs);
      const { x, y } = getSpriteFrameRect(vfx.bodyConfig, vfx.bodyConfig.hitFrame);
      expect([x, y]).toEqual([448, 448]);
    }
    for (const locale of Object.values(translations)) {
      expect(locale["enemy." + form + ".name"]).toBeTruthy();
      expect(locale["voy." + form + ".tip"]).toBeTruthy();
    }
    expect(getImageAssetRecord(enemyBattlePortraits[form]).path).toContain("/actors/" + form);
    const pending = [{ delay: 225 }];
    const state = {
      bossEncounter: { phase: 3 }, enemyType: { id: boss, boss: true }, pendingHits: pending,
      enemyAnimation: { kind: boss, config: phases[0].bodyConfig }, shake: 0,
    };
    const controller = createCombatAnimationStateController({
      state, playSfx() {}, spawnEnemyDeathParticles() {}, now: () => 50,
    });
    controller.triggerBossPhaseSignal(3);
    expect(state.enemyAnimation).toBeNull();
    expect(state.pendingHits).toBe(pending);
    expect(state.pendingHits[0].delay).toBe(225);
    controller.startEnemyDeathTransition(state.enemyType, true);
    expect(state.enemyDeathVfx.enemy.battleArt).toBe(form);
    expect(state.enemyType.battleArt).toBeUndefined();
  });

  it("uses the actual preview mask during a mirror attack and a daily royal seal, but leaves shuffled bags visible", () => {
    const types = ["I", "J", "L", "S", "Z"];
    const shown = (id, daily, queueHex) => {
      const drawn = [];
      const ctx = new Proxy({}, { get: () => () => {} });
      const { drawSidePieces } = createSidePieceRenderer({
        ctx, state: { queue: types, enemyType: { id }, queueHex, expedition: { daily } },
        pieces: Object.fromEntries(types.map(type => [type, [[1]]])),
        colors: Object.fromEntries(types.map(type => [type, type])),
        layout: { next: { count: 5, cellSize: 16 }, hold: {} },
        drawBlock: (x, y, color) => drawn.push(color), t: s => s,
        label() {}, roundedRect() {},
      });
      drawSidePieces();
      return drawn;
    };
    expect(shown("mirror", null, 2)).toEqual(["I"]);
    expect(shown("mirror", null, 0)).toEqual(types);
    expect(shown("macaw", null, 3)).toEqual(["I"]);
    expect(shown("macaw", null, 0)).toEqual(types);
    expect(shown("king", {}, 4)).toEqual(["I"]);
    expect(shown("king", null, 4)).toEqual(types);
    expect(shown("mushroom", null, 3)).toEqual(types);
  });
});

describe("new sound library", () => {
  it("uses all 75 PCM originals with a valid waveform, without moving any of the six BGM tracks", () => {
    const keys = new Set(Object.values(FILE_SFX_EVENTS).flat());
    expect(Object.keys(sfxAudioAssets)).toHaveLength(75);
    const paths = new Set();
    for (const [key, element] of Object.entries(sfxAudioAssets)) {
      expect(keys.has(key), key).toBe(true);
      const record = ASSET_REGISTRY.audio.find(a => a.element === element);
      expect(record.path).toMatch(/^assets\/audio\/engraved\/.+\.wav$/);
      const wav = fs.readFileSync(record.path);
      expect(wav.toString("ascii",0,4)).toBe("RIFF");
      expect(wav.toString("ascii",8,12)).toBe("WAVE");
      expect(wav.readUInt16LE(20)).toBe(1);
      expect(wav.readUInt32LE(24)).toBe(32000);
      expect(wav.readUInt16LE(34)).toBe(16);
      let peak = 0;
      for (let i=44; i<wav.length-1; i+=2) peak = Math.max(peak, Math.abs(wav.readInt16LE(i)));
      expect(peak, key).toBeGreaterThan(250);
      expect(peak, key).toBeLessThan(32767);
      paths.add(record.path);
    }
    expect(paths.size).toBe(75);
    expect(temporaryGlobalBgmRotation).toHaveLength(6);
    expect(ASSET_REGISTRY.audio.filter(a => a.path.startsWith("assets/audio/bgm/"))).toHaveLength(6);
  });
  it.each([
    ["wingBull",1,0,"sluicePull"], ["wingBull",4,1,"sluiceBurst"],
    ["tigerMarshal",1,0,"rankStrike"], ["tigerMarshal",3,1,"flankCut"],
    ["breaker",1,0,"reefCall"], ["breaker",2,1,"reefCall"],
    ["breaker",3,2,"reefCall"], ["breaker",4,3,"reefSwell"],
    ["regent",1,1,"sluiceBurst"], ["regent",2,1,"flankCut"], ["regent",3,3,"reefSwell"],
    ["regent",4,0,"orbitLock"], ["regent",4,1,"orbitShear"],
  ])("warns of %s phase %i charge %i without replaying the entrance", (id, phase, charge, cue) => {
    const boss = Object.freeze({ id, phase, charge });
    expect(encounterAudioEvent("enemyWarnStrong", boss)).toBe(cue);
    expect(FILE_SFX_EVENTS[cue]).toHaveLength(1);
    expect(FILE_SFX_EVENTS[cue]).not.toContain("sfxBossEnter01");
    expect(encounterAudioEvent("bossEnter", boss)).toBe("bossEnter");
  });
  it.each([["king","sandVow"],["tideKeeper","abyssVow"],["eclipsePriest","eclipseVow"],["dealer","dealerVow"]])(
    "selects a distinct warning for %s", (id, cue) => {
      expect(encounterAudioEvent("enemyWarnStrong", { id })).toBe(cue);
      expect(encounterAudioEvent("shieldBreak", { id })).toBe("shieldBreak");
      expect(FILE_SFX_EVENTS[cue]).toHaveLength(1);
    });
});

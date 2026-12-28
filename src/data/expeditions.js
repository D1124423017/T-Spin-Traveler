import { ENEMIES } from "./enemies.js";

// Five sentries, one fork, five returning sentries and a boss. A vault is
// optional and adds one encounter. Egypt keeps its original stat progression.
export const FORK_AFTER = 5;
function chapter(id, mode, label, boss, secret, tint, patrol) {
  return Object.freeze({ id, mode, label, boss, secret, waves: FORK_AFTER * 2 + 1,
    tint, patrol: Object.freeze(patrol) });
}

export const CHAPTERS = Object.freeze([
  chapter("egypt", "storyEgypt", "Egypt", "king", "keeper", "#f4c270",
    ["blue_slime", "slime", "mushroom", "beetle", "vine"]),
  chapter("atlantis", "storyAtlantis", "Atlantis", "tideKeeper", "wisp", "#72ebee",
    ["mist", "thorn", "ray", "urchin", "eel"]),
  chapter("maya", "storyMaya", "Maya", "eclipsePriest", "mirror", "#bfea8c",
    ["stoneBeast", "sentinel", "macaw", "treeFrog", "armadillo"]),
  chapter("babylon", "storyBabylon", "Babylon", "wingBull", "jarDjinn", "#66e5af",
    ["sealLion", "copperIbex", "inkSwift", "datePalm", "gateScorpion"]),
  chapter("qin", "storyQin", "Qin", "tigerMarshal", "mercury", "#ffa486",
    ["bronzeHound", "clayBow", "chime", "cavalry", "halberd"]),
  chapter("rapa", "storyRapa", "Rapa Nui", "breaker", "echoShell", "#81d6ff",
    ["crab", "waveTurtle", "frigate", "basaltEel", "stormPetrel"]),
  chapter("henge", "storyHenge", "Stonehenge", "regent", "umbra", "#ffd790",
    ["flintHare", "glintOwl", "mossOx", "rootMound", "antler"]),
]);

// Existing replays, daily seeds and the dealer's side story belong to the
// first three sites. Adding chapters never rotates a saved day's opponent.
export const ORIGINAL_SITES = Object.freeze(CHAPTERS.slice(0, 3));
export const LAST_TABLE = Object.freeze({
  id: "casino", mode: "storyDealer", boss: "dealer", waves: 1, tint: "#ffd693",
});

export const VOYAGE_TABS = Object.freeze(["atlas", "daily", "medals", "records", "fieldbook"]);
export const GUIDE_COLUMNS = 5;
export const GUIDE_PAGE_SIZE = GUIDE_COLUMNS * 4;
export const FIELD_GUIDE = Object.freeze(CHAPTERS.flatMap(ch =>
  [...ch.patrol, ch.secret, ch.boss].map(id => ({ id, region: ch.id })))
  .concat({ id: LAST_TABLE.boss, region: LAST_TABLE.id }));

export const EXPEDITION_MODES = Object.freeze({
  storyDealer: { label: "The last deal", targetWaves: 1, descriptionKey: "voy.casino.subtitle" },
  ...Object.fromEntries(CHAPTERS.slice(1).map(c => [c.mode,
    { label: c.label, targetWaves: c.waves, descriptionKey: "voy." + c.id + ".subtitle" }])),
  daily: { label: "Daily", targetWaves: 1, descriptionKey: "voy.daily" },
});

function foe(id, hp, damage, countdown, garbage, weakness, color, w, h, extra = {}) {
  return {
    id, hp, damage, countdown, garbage, weakness, color, hpScale: 0,
    artDraw: { x: -w / 2, y: -h, w, h }, battleArt: id, attackSprite: true,
    filter: "none", ...extra,
  };
}

export const REGION_ENEMIES = Object.freeze({
  ray: foe("ray", 127, 8, 7, 2, "spin", "#94ceff", 316, 304, { counter: "double" }),
  eel: foe("eel", 161, 12, 6, 2, "combo", "#ffe47f", 306, 318, { counter: "single" }),
  macaw: foe("macaw", 141, 9, 7, 1, "combo", "#ffc585", 306, 316, { counter: "combo" }),
  armadillo: foe("armadillo", 182, 14, 8, 2, "b2b", "#b2f0b8", 326, 266, { counter: "surge" }),
  mist: foe("mist", 78, 6, 7, 1, "spin", "#91f4fa", 272, 306),
  thorn: foe("thorn", 116, 9, 7, 1, "combo", "#6ae8cf", 292, 318),
  keeper: foe("keeper", 234, 11, 6, 2, "b2b", "#f6ce76", 296, 296),
  wisp: foe("wisp", 230, 11, 6, 2, "spin", "#83f1df", 292, 292),
  mirror: foe("mirror", 238, 11, 6, 2, "combo", "#cabeff", 300, 300),
  dealer: foe("dealer", 410, 13, 6, 1, "spin", "#ffbd87", 306, 326, { boss: true }),
  tideKeeper: foe("tideKeeper", 345, 13, 6, 1, "combo", "#73e8ff", 312, 332, { boss: true }),
  stoneBeast: foe("stoneBeast", 94, 8, 6, 0, "combo", "#bedb91", 298, 238),
  sentinel: foe("sentinel", 132, 10, 7, 1, "spin", "#ffcb77", 296, 322),
  eclipsePriest: foe("eclipsePriest", 375, 14, 6, 0, "b2b", "#ffd087", 298, 326, { boss: true }),
  urchin: foe("urchin", 136, 9, 7, 1, "combo", "#ff9873", 296, 300, { counter: "single" }),
  treeFrog: foe("treeFrog", 118, 8, 6, 1, "spin", "#efcf59", 296, 296, { counter: "double" }),

  sealLion: foe("sealLion", 118, 8, 7, 0, "combo", "#90c4ff", 330, 330, { counter: "single" }),
  copperIbex: foe("copperIbex", 123, 9, 7, 1, "spin", "#77dbb2", 314, 314, { counter: "combo" }),
  inkSwift: foe("inkSwift", 132, 8, 6, 1, "combo", "#84dfff", 308, 308, { counter: "double", seal: 2 }),
  datePalm: foe("datePalm", 155, 11, 8, 1, "b2b", "#ffb767", 314, 314, { counter: "double" }),
  gateScorpion: foe("gateScorpion", 159, 11, 7, 2, "spin", "#ffa368", 322, 322, { counter: "surge" }),
  jarDjinn: foe("jarDjinn", 245, 12, 7, 2, "combo", "#c3adff", 316, 316, { counter: "combo", drift: 3 }),
  wingBull: foe("wingBull", 557, 13, 7, 1, "b2b", "#a1e7fc", 326, 326, { boss: true }),

  bronzeHound: foe("bronzeHound", 119, 8, 6, 0, "combo", "#92dcc3", 301, 301, { counter: "combo" }),
  clayBow: foe("clayBow", 128, 10, 7, 1, "spin", "#efab77", 308, 308, { counter: "single" }),
  chime: foe("chime", 133, 9, 7, 1, "combo", "#97e6d5", 286, 286, { counter: "double", seal: 2 }),
  cavalry: foe("cavalry", 150, 11, 7, 1, "spin", "#f7a575", 322, 322, { counter: "double" }),
  halberd: foe("halberd", 166, 12, 8, 2, "b2b", "#fba28b", 322, 322, { counter: "surge" }),
  mercury: foe("mercury", 248, 11, 6, 1, "spin", "#ade9fd", 326, 326, { counter: "double", drift: 4 }),
  tigerMarshal: foe("tigerMarshal", 576, 13, 7, 1, "combo", "#ffb88b", 322, 322, { boss: true }),

  crab: foe("crab", 126, 10, 7, 0, "spin", "#ff8c69", 298, 298, { counter: "double" }),
  waveTurtle: foe("waveTurtle", 135, 9, 8, 1, "combo", "#84dcc6", 312, 312, { counter: "single" }),
  frigate: foe("frigate", 124, 8, 6, 1, "combo", "#ff9e89", 320, 320, { counter: "combo", seal: 3 }),
  basaltEel: foe("basaltEel", 153, 11, 7, 1, "spin", "#93d5ff", 314, 314, { counter: "double", drift: 3 }),
  stormPetrel: foe("stormPetrel", 158, 11, 7, 2, "b2b", "#95cef4", 326, 326, { counter: "surge" }),
  echoShell: foe("echoShell", 258, 12, 7, 2, "combo", "#89d4f6", 307, 307, { counter: "single", seal: 3 }),
  breaker: foe("breaker", 595, 13, 7, 1, "spin", "#88d3f8", 332, 332, { boss: true }),

  flintHare: foe("flintHare", 124, 8, 6, 0, "combo", "#eccca4", 291, 291, { counter: "single" }),
  glintOwl: foe("glintOwl", 122, 10, 6, 1, "combo", "#f4c38e", 311, 311, { counter: "double", seal: 3 }),
  mossOx: foe("mossOx", 161, 12, 8, 1, "spin", "#b3e798", 323, 323, { counter: "surge" }),
  rootMound: foe("rootMound", 166, 11, 8, 2, "b2b", "#b3dfaf", 311, 311, { counter: "combo" }),
  antler: foe("antler", 176, 11, 7, 2, "spin", "#ffdb92", 326, 326, { counter: "double" }),
  umbra: foe("umbra", 275, 12, 6, 1, "combo", "#c5b0f9", 317, 317, { counter: "combo", seal: 4 }),
  regent: foe("regent", 660, 14, 7, 1, "b2b", "#ffcb79", 328, 328, { boss: true }),
});

export function getVoyageEnemy(id) {
  return REGION_ENEMIES[id] || ENEMIES.find((enemy) => enemy.id === id);
}

// A fork always offers one risky way to the seal and one recovery route.
// Both the boon and the penalty depend on the draw.
export const ROAD_EVENTS = Object.freeze({
  blood: { key: true, hp: -14, power: 1.15 },
  debt: { key: true, hp: 0, garbage: 2, guard: 8 },
  chase: { key: true, speed: 2, power: 1.1 },
  well: { hp: 24, delay: 2 },
  shrine: { guard: 16, damage: -2 },
  camp: { hp: 12, guard: 8, purge: true },
});

export const DAY_RULES = Object.freeze([
  { id: "rush", countdown: -1, hp: 0.87 },
  { id: "siege", guard: 16, damage: 3 },
  { id: "undertow", garbage: 1, hp: 0.88 },
  { id: "duel", damage: 2, power: 1.15 },
]);

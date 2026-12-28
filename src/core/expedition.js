import { CHAPTERS, FORK_AFTER, ORIGINAL_SITES, LAST_TABLE, DAY_RULES, ROAD_EVENTS, getVoyageEnemy } from "../data/expeditions.js";

export function localDay(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(n => String(n).padStart(2, "0")).join("-");
}

// Separate streams keep a garbage attack or animation from changing a bag.
export function makeRunRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(1664525, value) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

export function dailyPlan(day = localDay()) {
  const cycle = Math.floor(Date.parse(day + "T00:00:00Z") / 86400000);
  const region = ORIGINAL_SITES[cycle % ORIGINAL_SITES.length];
  const rule = DAY_RULES[cycle % DAY_RULES.length];
  return { day, region: region.id, boss: region.boss, rule, seed: Math.imul(cycle, 2654435761) >>> 0 };
}

export function startExpedition(mode, { day = localDay(), random = Math.random } = {}) {
  const daily = mode === "daily" ? dailyPlan(day) : null;
  const chapter = mode === LAST_TABLE.mode ? LAST_TABLE : CHAPTERS.find(item => daily ? item.id === daily.region : item.mode === mode);
  if (!chapter) return null;
  const seed = daily?.seed ?? Math.floor(random() * 4294967296);
  return {
    chapter, region: chapter.id, daily, stage: daily || chapter === LAST_TABLE ? "boss" : "approach",
    key: false, clearedSecret: false, choices: [], event: null,
    power: daily?.rule.power ?? 1, seed, routeRandom: makeRunRandom(seed),
    bagRandom: daily ? makeRunRandom(seed ^ 0x46a) : Math.random,
    battleRandom: daily ? makeRunRandom(seed ^ 0x9da7) : Math.random,
  };
}

export function drawFork(random) {
  const take = (key) => {
    const pool = Object.keys(ROAD_EVENTS).filter(id => Boolean(ROAD_EVENTS[id].key) === key);
    return pool[Math.floor(random() * pool.length)];
  };
  const pair = [take(true), take(false)];
  return random() < 0.5 ? pair.reverse() : pair;
}

// Every site has two patrols. Visiting the optional vault adds one fight
// before the boss, so progress is based on wins, not a modulo calculation.
export function nextStop(run, defeated) {
  if (!run || run.daily || run.stage === "boss") return null;
  if (run.stage === "approach" && defeated === FORK_AFTER) {
    run.choices = drawFork(run.routeRandom);
    return "fork";
  }
  if (run.stage === "crossing" && defeated === run.chapter.waves - 1) {
    run.choices = run.key ? ["secret", "boss"] : ["boss"];
    return "gate";
  }
  if (run.stage === "secret") {
    run.clearedSecret = true;
    run.choices = ["boss"];
    return "relic";
  }
  return null;
}

export function travel(state, choice, giveGuard) {
  const run = state.expedition;
  if (!run || !run.choices.includes(choice)) return false;
  run.choices = [];
  if (choice === "boss" || choice === "secret") {
    run.stage = choice;
    if (run.clearedSecret) {
      giveGuard(12);
      state.pendingGarbage = 0;
    }
    return true;
  }
  const effect = ROAD_EVENTS[choice];
  run.event = choice;
  run.stage = "crossing";
  run.key ||= Boolean(effect.key);
  run.power = effect.power || 1;
  state.playerHp = Math.min(state.playerMaxHp, Math.max(1, state.playerHp + (effect.hp || 0)));
  if (effect.guard) giveGuard(effect.guard);
  if (effect.purge) state.pendingGarbage = 0;
  if (effect.garbage) {
    state.pendingGarbage += effect.garbage;
    state.garbageGrace = Math.max(2, state.garbageGrace);
  }
  return true;
}

// The two routes reorder the same five sentries. Keep the advertised enemy
// first and reserve the strongest sentry for the gate on both routes.
const RISK = [2, 0, 3, 1, 4];
const REST = [1, 3, 0, 2, 4];

export function crossingEnemy(run, event = run.event, step = 0) {
  const risk = ROAD_EVENTS[event]?.key;
  if (run.region === "egypt") return risk ? "beetle" : "blue_slime";
  return run.chapter.patrol[(risk ? RISK : REST)[step]];
}

export function encounterEnemy(run, wave) {
  if (!run) return null;
  if (run.daily) {
    const { boss, rule } = run.daily;
    const enemy = getVoyageEnemy(boss);
    return {
      ...enemy, hp: Math.round(290 * (rule.hp || 1)),
      countdown: enemy.countdown + (rule.countdown || 0),
      damage: 11 + (rule.damage || 0), garbage: enemy.garbage + (rule.garbage || 0),
    };
  }
  if (run.stage === "boss") {
    const enemy = getVoyageEnemy(run.chapter.boss);
    // These two old chapter bosses used to arrive on wave 4. Their daily
    // versions and the secret dealer use their original rules.
    if (run.region === "atlantis") return { ...enemy, hp: 510, countdown: 7 };
    if (run.region === "maya") return { ...enemy, hp: 535, countdown: 7 };
    return enemy;
  }
  if (run.stage === "secret") {
    const enemy = getVoyageEnemy(run.chapter.secret);
    return { ...enemy, secret: true };
  }
  const step = wave - FORK_AFTER - 1;
  const crossing = run.stage === "crossing";
  // Egypt uses the original pool and scaling except on the first fork battle.
  if (run.region === "egypt" && (!crossing || step !== 0)) return null;
  const id = crossing ? crossingEnemy(run, run.event, step) : run.chapter.patrol[wave - 1];
  const enemy = getVoyageEnemy(id);
  if (!enemy) return null;
  const effect = crossing && step === 0 ? ROAD_EVENTS[run.event] : null;
  // The existing loop scales attack damage. Match Egypt's health slope
  // locally and leave the shared roster untouched for the next adventure.
  const hp = run.region === "egypt" ? enemy.hp : Math.max(115, enemy.hp) + (wave - 1) * 10;
  return {
    ...enemy, hp,
    damage: enemy.damage + (effect?.damage || 0),
    countdown: enemy.countdown - (effect?.speed || 0) + (effect?.delay || 0),
  };
}

export function isFinalEncounter(state, targetWaves) {
  return state.expedition ? state.expedition.stage === "boss" : state.defeated + 1 >= targetWaves;
}

export function getVoyageTarget(run) {
  if (run.daily) return 1;
  return run.chapter.waves + Number(run.stage === "secret" || run.clearedSecret);
}

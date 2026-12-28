import { isBossEnemy } from "./enemyTypes.js";

const SUITS = ["king", "tideKeeper", "eclipsePriest", "dealer"];

const ALIGNMENTS = ["wingBull", "tigerMarshal", "breaker", "regent"];

export function wardType(boss) {
  if (boss.id === "dealer") return SUITS[boss.phase - 1];
  if (boss.id === "regent") return ALIGNMENTS[boss.phase - 1];
  return boss.id;
}

// The panel and the actual break check must switch on the same strike.
export function wardRule(boss) {
  const ward = wardType(boss);
  if (ward === "tigerMarshal" && boss.charge) return "flank";
  if (ward === "breaker" && boss.charge >= 3) return "answer";
  return ward;
}

const THRESHOLDS = [100, 70, 40, 20, 0];

export function phaseForHealth(hp, maxHp) {
  if (!maxHp) return 1;
  for (let phase = 4; phase >= 2; phase -= 1) {
    if (hp * 100 <= maxHp * THRESHOLDS[phase - 1]) return phase;
  }
  return 1;
}

export function beginBoss(enemy, weakened = false) {
  if (!isBossEnemy(enemy)) return null;
  const capacity = weakened ? 2 : 3;
  return {
    id: enemy.id, phase: 1, shield: capacity, capacity, exposed: 0,
    charge: 0, weakened, breaks: 0, stored: 0,
  };
}

// Crossed thresholds renew the ward. A hit that opens a new phase still earns
// both follow-up strikes before that ward can absorb another attack.
export function enterPhase(boss, phase) {
  if (!boss || phase <= boss.phase) return boss;
  const capacity = (boss.weakened ? 2 : 3) + (phase >= 3 ? 1 : 0);
  return { ...boss, phase, capacity, charge: boss.id === "dealer" || boss.id === "regent" ? 0 : boss.charge, shield: boss.exposed ? 0 : capacity };
}

// One impact can cross one threshold. Transfer surplus damage (already
// multiplied) to the next impact so a huge clear is never wasted or doubled.
export function resolveEnemyHealth(hp, maxHp, amount, boss, placed) {
  if (!boss) return { hp: Math.max(0, hp - amount), boss: null };
  if (amount <= 0 || hp <= 0) return { hp, boss };
  const incoming = amount + boss.stored;
  const threshold = Math.floor(maxHp * THRESHOLDS[boss.phase] / 100);
  // In story battles a single lock can resolve a clear, a relic and a
  // reflection together. Let further hits hurt, but keep the next phase
  // visible until at least one more piece lands. No timers or input freeze.
  const sameDrop = placed != null && boss.enteredOn === placed;
  const floor = sameDrop ? Math.min(hp, threshold + 1) : threshold;
  const remaining = Math.max(floor, hp - incoming);
  const stored = remaining > 0 ? Math.min(remaining, incoming - (hp - remaining)) : 0;
  const next = enterPhase(boss, phaseForHealth(remaining, maxHp));
  const result = { ...next, stored };
  if (placed != null && next.phase !== boss.phase) result.enteredOn = placed;
  return { hp: remaining, boss: result };
}

export function dealEnemyDamage(state, amount, signal) {
  const before = state.enemyHp;
  const run = state.expedition;
  const placed = run?.chapter?.patrol && !run.daily ? state.placed : undefined;
  const { hp, boss } = resolveEnemyHealth(before, state.enemyMaxHp, amount, state.bossEncounter, placed);
  state.enemyHpDisplay = Math.max(state.enemyHpDisplay || before, before);
  state.enemyHpTrail = Math.max(state.enemyHpTrail || before, before);
  state.enemyHp = hp;
  state.bossEncounter = boss;
  if (hp > 0 && boss && boss.phase > state.lastBossPhase) signal(boss.phase);
  return before - hp;
}

export function strikeWard(boss, { lines, spinType, combo, perfect }) {
  if (!boss || lines < 1) return { boss, factor: 1, delay: 0 };
  if (boss.exposed > 0) {
    const exposed = boss.exposed - 1;
    return {
      boss: { ...boss, exposed, shield: exposed ? 0 : boss.capacity },
      factor: 1.35, delay: 0,
    };
  }
  const ward = wardRule(boss);
  const exploit = perfect || ward === "dealer" || (ward === "king" && (spinType || lines >= 4))
    || (ward === "tideKeeper" && lines >= 2)
    || (ward === "eclipsePriest" && combo >= 2)
    || (ward === "wingBull" && lines % 2 === 1)
    || (ward === "tigerMarshal" && lines >= 2)
    || (ward === "flank" && lines === 1)
    || (ward === "breaker" && (spinType || lines >= 3))
    || (ward === "answer" && lines === 1)
    || (ward === "regent" && (spinType || combo >= 2));
  if (!exploit && boss.shield > 1) {
    return { boss: { ...boss, shield: boss.shield - 1 }, factor: 0.65, delay: 0 };
  }
  return {
    boss: { ...boss, shield: 0, exposed: 2, breaks: boss.breaks + 1, charge: 0 },
    factor: 1.35, delay: 2, break: true,
    drain: ward === "tideKeeper" ? 2 : ward === "wingBull" ? 1 : 0,
  };
}

// Intent and actual attacks share this calculation. Capture the attack at
// windup so a later break cannot retroactively change a projectile in flight.
export function bossIntent(boss, baseDamage, baseGarbage, wave = 1) {
  const { phase, charge } = boss;
  const id = wardType(boss);
  let damage = baseDamage;
  let garbage = baseGarbage;
  let intent = id;
  let nextCharge = 0;
  let drift = 0;
  let seal = 0;
  let faster = phase >= 3 ? 1 : 0;
  if (id === "king") {
    garbage += (wave % 3 === 0 ? 1 : 0) + phase - 1;
    if (phase === 4) faster += 1;
    if (phase >= 3) intent = "royalHex";
    else if (phase >= 2) intent = "sandstorm";
  } else if (id === "tideKeeper") {
    const high = charge > 0;
    intent = high ? "highTide" : "lowTide";
    nextCharge = high ? 0 : 1;
    if (high) garbage += phase >= 3 ? 2 : 1;
    if (phase >= 2) drift = phase + 1;
    if (phase === 4) damage += 3;
  } else if (id === "eclipsePriest") {
    const full = charge >= (phase >= 3 ? 1 : 2);
    intent = full ? "totality" : "sunrise";
    if (full) {
      damage += 6 + phase * 2;
      garbage += phase >= 2 ? 2 : 1;
    } else {
      nextCharge = charge + 1;
      damage -= 3;
    }
    if (phase === 4) garbage += 1;
  } else if (id === "wingBull") {
    // A quiet pulse followed by an increasingly high column of water.
    const peak = charge > 0;
    intent = peak ? "spill" : "lift";
    nextCharge = peak ? 0 : 1;
    if (peak) {
      garbage += phase >= 3 ? 3 : 2;
      drift = phase + 1;
    } else damage -= 4;
  } else if (id === "tigerMarshal") {
    intent = charge ? "flank" : "ranks";
    nextCharge = charge ? 0 : 1;
    if (charge) {
      damage += 2 + phase;
      seal = phase >= 3 ? 3 : 2;
    } else garbage += phase >= 3 ? 2 : 1;
  } else if (id === "breaker") {
    // Three short calls. Answer the last with a single before the swell.
    const crest = charge >= 3;
    intent = crest ? "swell" : "call" + (charge + 1);
    nextCharge = crest ? 0 : charge + 1;
    if (crest) {
      damage += 7 + phase;
      garbage += 3;
      drift = 5;
    } else {
      damage -= 6;
      garbage = 0;
      faster += 2;
    }
  } else if (id === "regent") {
    intent = charge ? "verdict" : "wager";
    nextCharge = charge ? 0 : 1;
    if (charge) {
      damage += 8;
      garbage += 2;
    } else {
      garbage += 1;
      drift = 3;
    }
  } else if (id === "dealer") {
    damage += 7;
    garbage += 3;
    faster += 1;
  }
  if (boss.id === "dealer" && phase === 1) intent = "firstDeal";
  return { damage, garbage, intent, nextCharge, drift, faster, phase, ...(seal ? { seal } : {}) };
}

export function currentIntent(state) {
  if (!state.bossEncounter) return null;
  const next = bossIntent(state.bossEncounter, state.enemyAttackDamage, state.enemyType.garbage, state.wave);
  // The daily challenge promises identical bags, even if the timing or number
  // of attacks changes. The Pharaoh blinds the preview instead of reordering it.
  if (next.intent === "royalHex" && state.expedition?.daily) next.intent = "royalSeal";
  return next;
}

export function resolveEncounterStrike(state, context, damage, multipliers, sources, { t, playSfx }) {
  if (context.lines <= 0) return damage;
  const expedition = state.expedition;
  if (expedition && !expedition.daily && (context.spinType || context.lines >= 4)) {
    expedition.key = true;
  }
  const hit = strikeWard(state.bossEncounter, {
    ...context, combo: state.combo, perfect: state.lastPerfectClear,
  });
  state.bossEncounter = hit.boss;
  if (hit.break) {
    state.enemyCountdown += hit.delay;
    state.pendingGarbage = Math.max(0, state.pendingGarbage - hit.drain);
    state.bossWindup = null;
    state.wardBreaks += 1;
    state.floaters.push({
      x: 925, y: 367, life: 1250, color: "#87ffdc", text: t("voy.break"),
    });
    state.bursts.push({ x: 1058, y: 476, radius: 35, color: "#88faff", life: 540, duration: 540, intensity: 1.45 });
    playSfx("shieldBreak");
  }
  const power = expedition?.power || 1;
  if (power !== 1) multipliers.push({ key: "voy.power", value: "x" + power });
  if (hit.factor !== 1) {
    multipliers.push({ key: hit.factor > 1 ? "voy.exposed" : "voy.ward", value: "x" + hit.factor });
  }
  const total = Math.floor(damage * power * hit.factor);
  if (total > damage) sources.weakness += total - damage;
  if (total < damage) {
    for (const key of Object.keys(sources)) sources[key] = Math.round(sources[key] * total / damage);
  }
  return total;
}

// The board, sword and hit are sent in simulation order. Only align sounds
// that belong to one action. Standalone events (e.g. trial clears) stay immediate.
const FAMILIES = Object.freeze({
  drop: "land", lock: "land",
  clear: "break", doubleClear: "break", tripleClear: "break", bigClear: "break",
  spin: "break", tspin: "break", perfect: "break",
  playerAttackLight: "draw", playerAttackHeavy: "draw", playerAttackArcane: "draw",
  hitLight: "impact", hitHeavy: "impact", hitArcane: "impact",
  weakness: "accent", b2b: "accent", combo: "accent",
});

const VARIATION = [1, 0.978, 1.017, 0.991, 1.026];
const MIN_INTERVAL = { land: 0.045, break: 0.022, draw: 0.046, impact: 0.02, accent: 0.065 };

// Each player owns its time history. No timers or gameplay randomness.
export function createCombatSfxMix() {
  const last = new Map();

  return function mixCombatSfx(name, at, sequence) {
    const family = FAMILIES[name];
    const elapsed = (group) => at - (last.get(group) ?? -Infinity);
    const recent = (group, seconds) => elapsed(group) >= 0 && elapsed(group) < seconds;
    if (!family) {
      // A Guard reward can arrive with the clear. Leave enemy blocks alone.
      const level = name === "shield" && recent("land", 0.025) ? 0.38 : 1;
      return { when: at, level, rate: 1 };
    }

    // A single frame can contain several eligible bonus cues. Keep the first
    // and consume the rest, so they cannot fall through to the synth fallback.
    if (recent(family, MIN_INTERVAL[family])) return null;
    const rapid = recent(family, 0.18);
    let level = rapid ? 0.76 : 1;
    let when = at;
    if (family === "break" && recent("land", 0.026)) when = last.get("land") + 0.026;
    if (family === "draw" && recent("break", 0.076)) when = last.get("break") + 0.076;
    if (family === "accent" && recent("impact", 0.032)) when = last.get("impact") + 0.032;
    if (family === "impact" && recent("land", 0.032)) level *= 0.78;
    if (family === "land" && recent("impact", 0.045)) level *= 0.76;
    if (family === "draw" && rapid) level *= 0.70;
    last.set(family, at);
    const rate = VARIATION[sequence % VARIATION.length] * (name === "hitArcane" ? 0.9 : 1);
    return { when, level, rate };
  };
}

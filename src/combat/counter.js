// At most three locks remain. A matching clear skips the attack and restores
// its full countdown. Already launched hits are owned by the impact queue.
export const COUNTER_WINDOW = 3;

export function counterAvailable(foe, countdown) {
  return Boolean(foe?.counter && countdown > 0 && countdown <= COUNTER_WINDOW);
}

export function matchesCounter(kind, { lines, spinType, combo, perfect }) {
  if (!(lines > 0)) return false;
  if (perfect) return true;
  switch (kind) {
    case "single": return lines === 1;
    case "double": return lines >= 2;
    case "combo": return combo >= 2;
    case "surge": return Boolean(spinType) || lines >= 3;
    default: return false;
  }
}

export function tryCounter(state, context, resetTo, { t, playSfx }) {
  const enemy = state.enemyType;
  if (!counterAvailable(enemy, state.enemyCountdown) || !matchesCounter(enemy.counter, context)) return false;
  state.enemyCountdown = resetTo;
  state.floaters.push({ x: 950, y: 365, life: 1050, color: "#acf5db", text: t("voy.countered") });
  state.bursts.push({ x: 1022, y: 463, radius: 30, color: "#9ef6e2", life: 365, duration: 365, intensity: 1.2 });
  playSfx("parry");
  return true;
}

export function nextIsSealed(state) {
  return state.queueHex > 0 && Boolean(state.expedition?.daily || state.enemyType?.seal || state.bossEncounter?.id === "tigerMarshal" || state.bossEncounter?.id === "regent"
    || state.enemyType?.id === "mirror" || state.enemyType?.id === "macaw");
}

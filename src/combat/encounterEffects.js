import { currentIntent } from "./bossEncounter.js";

export function createEncounterEffects({
  state, t, getGarbageDelayForWave, boardRight, boardTop, nextX, nextY,
}) {
  // Snapshot at launch. An attack already in flight keeps its phase and payload
  // even if another strike changes the enemy's ward before impact.
  function launchEnemyAttack(baseCountdown) {
    const enemy = state.enemyType;
    const intent = currentIntent(state);
    const garbageAdded = intent?.garbage ?? getEnemyAttackGarbage(enemy);
    const damageTaken = Math.max(1, (intent?.damage ?? state.enemyAttackDamage) - state.upgrades.defense);
    state.enemyCountdown = Math.max(3, baseCountdown - (intent?.faster || 0));
    if (intent) state.bossEncounter.charge = intent.nextCharge;
    return { enemy, intent, garbageAdded, damageTaken };
  }

  function battleRandom() {
    return (state.expedition?.battleRandom || Math.random)();
  }

  function getEnemyAttackGarbage(enemy) {
    if (enemy.id === "keeper" && state.guard > 0) return enemy.garbage - 1;
    return enemy.garbage + Number(enemy.id === "mushroom" && battleRandom() < 0.28);
  }

  // Read by every rendered frame. A preview must never advance the battle dice.
  function getEnemyAttackGarbagePreview(enemy) {
    const intent = currentIntent(state);
    if (intent) return intent.garbage + Number(enemy.id === "king" && intent.phase >= 2);
    if (enemy.id === "keeper") return getEnemyAttackGarbage(enemy);
    return enemy.garbage + Number(enemy.id === "mushroom");
  }

  function applyEnemyBoardEffect(enemy, intent) {
    if (enemy.id === "vine") {
      state.floaters.push({
        x: boardRight + 34,
        y: boardTop + 132,
        text: t("floaterRootPressure"),
        color: "#9de06c",
        life: 900,
      });
      return;
    }
    if (enemy.id === "mushroom") {
      scrambleNextQueue();
      return;
    }
    if (enemy.seal || intent?.seal || enemy.id === "mirror" || enemy.id === "macaw") {
      state.queueHex = Math.max(state.queueHex, enemy.seal || intent?.seal || (enemy.id === "macaw" ? 3 : 2));
      return;
    }
    if (enemy.id === "mist" || enemy.id === "wisp" || enemy.id === "eel" || enemy.drift || intent?.drift) {
      state.mistGarbage = Math.max(state.mistGarbage, intent?.drift || enemy.drift || 4);
      state.floaters.push({ x: 512, y: 606, text: t(intent?.drift ? "voy.tideDrift" : "floaterMistHolesDrift"), color: "#d2ceff", life: 1100 });
      return;
    }
    if (enemy.id === "king") {
      const phase = intent?.phase || state.bossEncounter?.phase || 1;
      if (phase >= 2) {
        state.pendingGarbage += 1;
        state.garbageGrace = Math.max(state.garbageGrace, getGarbageDelayForWave());
        state.floaters.push({
          x: boardRight + 34,
          y: boardTop + 132,
          text: t("floaterBossPressure"),
          color: "#ffb95f",
          life: 950,
        });
      }
      if (phase >= 3) {
        if (intent?.intent === "royalSeal") state.queueHex = Math.max(state.queueHex, 4);
        else scrambleNextQueue(4);
        state.mistGarbage = Math.max(state.mistGarbage, 3);
      }
    }
  }

  function scrambleNextQueue(turns = 3) {
    const windowSize = Math.min(5, state.queue.length);
    const front = state.queue.slice(0, windowSize);
    for (let i = front.length - 1; i > 0; i -= 1) {
      const j = Math.floor(battleRandom() * (i + 1));
      [front[i], front[j]] = [front[j], front[i]];
    }
    state.queue.splice(0, windowSize, ...front);
    state.queueHex = Math.max(state.queueHex, turns);
    state.floaters.push({ x: nextX - 4, y: nextY + 42, text: t("floaterQueueHex"), color: "#77e8ff", life: 1050 });
  }

  function chooseGarbageHole(holeMin, holeMax) {
    const previous = Number.isInteger(state.lastGarbageHole) && state.lastGarbageHole >= holeMin && state.lastGarbageHole <= holeMax
      ? state.lastGarbageHole
      : null;

    if (state.mistGarbage > 0 && previous !== null) {
      state.mistGarbage -= 1;
      state.garbageHoleRun = 0;
      const roll = battleRandom();
      if (roll < 0.66) {
        const direction = battleRandom() < 0.5 ? -1 : 1;
        const drifted = Math.max(holeMin, Math.min(previous + direction, holeMax));
        return drifted === previous ? randomGarbageHole(holeMin, holeMax, previous) : drifted;
      }
      if (roll < 0.82) return previous;
      return randomGarbageHole(holeMin, holeMax, previous);
    }

    if (previous === null) {
      state.garbageHoleRun = randomCleanGarbageRun();
      return randomGarbageHole(holeMin, holeMax);
    }

    if (state.garbageHoleRun > 0) {
      state.garbageHoleRun -= 1;
      return previous;
    }

    const next = battleRandom() < 0.78
      ? nearbyGarbageHole(previous, holeMin, holeMax)
      : randomGarbageHole(holeMin, holeMax, previous);
    state.garbageHoleRun = randomCleanGarbageRun();
    return next;
  }

  function randomCleanGarbageRun() {
    const roll = battleRandom();
    if (roll < 0.14) return 0;
    if (roll < 0.56) return 1;
    if (roll < 0.86) return 2;
    return 3;
  }

  function nearbyGarbageHole(previous, holeMin, holeMax) {
    const direction = battleRandom() < 0.5 ? -1 : 1;
    const shifted = Math.max(holeMin, Math.min(previous + direction, holeMax));
    return shifted === previous ? randomGarbageHole(holeMin, holeMax, previous) : shifted;
  }

  function randomGarbageHole(holeMin, holeMax, avoid = null) {
    const width = holeMax - holeMin + 1;
    if (width <= 1) return holeMin;
    let hole = holeMin + Math.floor(battleRandom() * width);
    if (avoid === null || hole !== avoid) return hole;
    hole = holeMin + ((hole - holeMin + 1 + Math.floor(battleRandom() * (width - 1))) % width);
    return hole;
  }

  return { launchEnemyAttack, applyEnemyBoardEffect, getEnemyAttackGarbagePreview, chooseGarbageHole };
}

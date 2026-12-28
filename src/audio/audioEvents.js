import { bossIntent } from "../combat/bossEncounter.js";

export const temporaryGlobalBgmRotation = Object.freeze([
  "bgmMenu01",
  "bgmMenu02",
  "bgmMenu03",
  "bgmMenu04",
  "bgmMenu05",
  "bgmMenu06",
]);

export const BGM_PLAYLISTS = Object.freeze({
  menu: temporaryGlobalBgmRotation,
  early: temporaryGlobalBgmRotation,
  mid: temporaryGlobalBgmRotation,
  late: temporaryGlobalBgmRotation,
  boss: temporaryGlobalBgmRotation,
  upgrade: temporaryGlobalBgmRotation,
});

export function pickNextBgmAssetKey(playlist, currentKey = "") {
  if (!playlist?.length) return "";
  const currentIndex = playlist.indexOf(currentKey);
  return playlist[(currentIndex + 1) % playlist.length];
}

export const FILE_SFX_EVENTS = Object.freeze({
  sandVow: Object.freeze(["sfxSandVow"]),
  abyssVow: Object.freeze(["sfxAbyssVow"]),
  eclipseVow: Object.freeze(["sfxEclipseVow"]),
  dealerVow: Object.freeze(["sfxDealerVow"]),
  sluicePull: Object.freeze(["sfxSluicePull"]),
  sluiceBurst: Object.freeze(["sfxSluiceBurst"]),
  rankStrike: Object.freeze(["sfxRankStrike"]),
  flankCut: Object.freeze(["sfxFlankCut"]),
  reefCall: Object.freeze(["sfxReefCall"]),
  reefSwell: Object.freeze(["sfxReefSwell"]),
  orbitLock: Object.freeze(["sfxOrbitLock"]),
  orbitShear: Object.freeze(["sfxOrbitShear"]),
  phaseChange: Object.freeze(["sfxPhaseChange"]),
  signal: Object.freeze(["sfxSignal"]),
  parry: Object.freeze(["sfxParry"]),
  undertow: Object.freeze(["sfxUndertow"]),
  discharge: Object.freeze(["sfxDischarge"]),
  whistle: Object.freeze(["sfxWhistle"]),
  rubble: Object.freeze(["sfxRubble"]),
  countdown: Object.freeze(["sfxCountdownTick"]),
  countdownStart: Object.freeze(["sfxCountdownGo"]),
  lowHp: Object.freeze(["sfxWarningPulse"]),
  start: Object.freeze(["sfxGameStart01"]),
  loadingComplete: Object.freeze(["sfxLoadingComplete01"]),
  move: Object.freeze(["sfxBlockMove01", "sfxBlockMove02", "sfxBlockMove03"]),
  softDrop: Object.freeze(["sfxSoftDrop01"]),
  rotate: Object.freeze(["sfxBlockRotate01", "sfxBlockRotate02"]),
  rotateT: Object.freeze(["sfxTPieceRotateSpecial01"]),
  spinReady: Object.freeze(["sfxSpinReady01", "sfxSpinReady02"]),
  drop: Object.freeze(["sfxHardDrop01"]),
  lock: Object.freeze(["sfxBlockLock01"]),
  hold: Object.freeze(["sfxHold01"]),
  holdUnavailable: Object.freeze(["sfxHoldUnavailable01"]),
  invalidMove: Object.freeze(["sfxInvalidMove01"]),
  invalidRotate: Object.freeze(["sfxInvalidRotate01"]),
  clear: Object.freeze(["sfxLineClear1"]),
  doubleClear: Object.freeze(["sfxLineClear2"]),
  tripleClear: Object.freeze(["sfxLineClear3"]),
  bigClear: Object.freeze(["sfxLineClear4Tetris"]),
  combo: Object.freeze(["sfxCombo1", "sfxCombo2", "sfxCombo3Plus"]),
  b2b: Object.freeze(["sfxBackToBack"]),
  tspin: Object.freeze(["sfxTspinSuccess"]),
  spin: Object.freeze(["sfxSpinSuccess"]),
  perfect: Object.freeze(["sfxPerfectClear"]),
  playerAttackLight: Object.freeze(["sfxPlayerAttackLight01"]),
  playerAttackHeavy: Object.freeze(["sfxPlayerAttackHeavy01"]),
  playerAttackArcane: Object.freeze(["sfxPlayerAttackArcane01"]),
  hitLight: Object.freeze(["sfxEnemyHurtLight01"]),
  hitHeavy: Object.freeze(["sfxEnemyHurtHeavy01"]),
  hitArcane: Object.freeze(["sfxEnemyHurtHeavy01"]),
  weakness: Object.freeze(["sfxSpinSuccess"]),
  enemyWarn: Object.freeze(["sfxEnemyAttackWarn01"]),
  enemyWarnStrong: Object.freeze(["sfxBossEnter01", "sfxEnemyAttackWarn01"]),
  enemy: Object.freeze(["sfxEnemyAttackHit01", "sfxPlayerHurt01"]),
  shield: Object.freeze(["sfxShieldBlock01"]),
  shieldBreak: Object.freeze(["sfxShieldBreak01"]),
  cancel: Object.freeze(["sfxUiCancel01"]),
  wave: Object.freeze(["sfxWaveStart01"]),
  waveVictory: Object.freeze(["sfxWaveVictory01"]),
  victory: Object.freeze(["jingleVictoryRelicCleansed"]),
  bossEnter: Object.freeze(["sfxBossEnter01"]),
  bossDefeated: Object.freeze(["sfxBossDefeated01"]),
  upgradeReady: Object.freeze(["sfxUpgradeHover01"]),
  upgradeReveal: Object.freeze(["sfxUpgradeReveal01"]),
  upgrade: Object.freeze(["sfxUpgradeConfirm01"]),
  upgradeConfirm: Object.freeze(["sfxUpgradeConfirm01"]),
  metaUpgradeSuccess: Object.freeze(["sfxMetaUpgradePurchaseSuccess01"]),
  metaUpgradeFail: Object.freeze(["sfxMetaUpgradePurchaseFail01"]),
  riftEnergyTick: Object.freeze(["sfxRiftEnergyTick01"]),
  riftEnergyComplete: Object.freeze(["jingleRiftEnergySettlement"]),
  riftEnergyCompleteShort: Object.freeze(["sfxRiftEnergyComplete01"]),
  uiHover: Object.freeze(["sfxUiHover01"]),
  uiConfirm: Object.freeze(["sfxUiConfirm01"]),
  uiCancel: Object.freeze(["sfxUiCancel01"]),
  defeat: Object.freeze(["jingleDefeatRiftCollapse"]),
  gameOver: Object.freeze(["sfxGameOver01"]),
});

export const FILE_SFX_MIX = Object.freeze({
  sandVow: 0.86,
  abyssVow: 0.88,
  eclipseVow: 0.77,
  dealerVow: 0.84,
  sluicePull: 0.78, sluiceBurst: 0.8,
  rankStrike: 0.83, flankCut: 0.83,
  reefCall: 0.76, reefSwell: 0.77,
  orbitLock: 0.84, orbitShear: 0.79,
  phaseChange: 0.76,
  signal: 0.91,
  parry: 0.73,
  undertow: 0.68,
  discharge: 0.64,
  whistle: 0.72,
  rubble: 0.68,
  countdown: 0.76,
  countdownStart: 0.85,
  lowHp: 0.7,
  move: 0.38,
  softDrop: 0.28,
  rotate: 0.46,
  rotateT: 0.58,
  spinReady: 0.46,
  drop: 0.78,
  lock: 0.62,
  hold: 0.5,
  holdUnavailable: 0.48,
  invalidMove: 0.4,
  invalidRotate: 0.42,
  clear: 0.56,
  doubleClear: 0.59,
  tripleClear: 0.64,
  bigClear: 0.68,
  combo: 0.37,
  b2b: 0.44,
  tspin: 0.68,
  spin: 0.58,
  perfect: 0.72,
  playerAttackLight: 0.54,
  playerAttackHeavy: 0.61,
  playerAttackArcane: 0.63,
  hitLight: 0.72,
  hitHeavy: 0.82,
  hitArcane: 0.88,
  weakness: 0.36,
  enemyWarn: 0.56,
  enemyWarnStrong: 0.72,
  enemy: 0.8,
  shield: 0.72,
  shieldBreak: 0.8,
  wave: 0.74,
  waveVictory: 0.82,
  victory: 0.9,
  bossEnter: 0.82,
  bossDefeated: 0.88,
  upgradeReady: 0.5,
  upgradeReveal: 0.78,
  upgrade: 0.78,
  upgradeConfirm: 0.8,
  metaUpgradeSuccess: 0.82,
  metaUpgradeFail: 0.54,
  riftEnergyTick: 0.38,
  riftEnergyComplete: 0.88,
  riftEnergyCompleteShort: 0.7,
  uiHover: 0.24,
  uiConfirm: 0.44,
  uiCancel: 0.42,
  loadingComplete: 0.48,
  start: 0.72,
  defeat: 0.88,
  gameOver: 0.78,
});

export const SPIN_READY_COOLDOWN_MS = 650;

// Use the shared warning priority and cooldown even when the boss has a
// distinctive tell. If the file is still decoding, keep the familiar warning.
const SIGNATURE_CUES = Object.freeze({
  king: "sandVow", tideKeeper: "abyssVow", eclipsePriest: "eclipseVow", dealer: "dealerVow",
});

// A warning describes the next strike, including a borrowed attack in
// the stone circle. Use the same prediction as the enemy panel.
const ATTACK_CUES = Object.freeze({
  lift: "sluicePull", spill: "sluiceBurst",
  ranks: "rankStrike", flank: "flankCut",
  call1: "reefCall", call2: "reefCall", call3: "reefCall", swell: "reefSwell",
  wager: "orbitLock", verdict: "orbitShear",
});

const WARNINGS = Object.freeze({ ray: "undertow", eel: "discharge", macaw: "whistle", armadillo: "rubble" });

export function encounterAudioEvent(event, boss, enemyId) {
  if (event === "enemyWarnStrong" && boss) {
    return SIGNATURE_CUES[boss.id] || ATTACK_CUES[bossIntent(boss, 0, 0).intent] || event;
  }
  if (event === "enemyWarn") return WARNINGS[enemyId] || event;
  return event;
}

export function getFileSfxAssetKeys(name, eventMap = FILE_SFX_EVENTS) {
  return eventMap[name] || Object.freeze([]);
}

export function pickFileSfxAssetKey(name, rotationState, eventMap = FILE_SFX_EVENTS) {
  const keys = getFileSfxAssetKeys(name, eventMap);
  if (!keys.length) return "";
  const index = rotationState.get(name) || 0;
  rotationState.set(name, index + 1);
  return keys[index % keys.length];
}

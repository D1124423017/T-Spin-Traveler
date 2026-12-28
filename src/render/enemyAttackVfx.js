import { awakenedForm } from "../data/bossForms.js";
import { CHAPTERS, REGION_ENEMIES } from "../data/expeditions.js";
import {
  enemyAttackSheets,
  enemyImpactArcaneSheet,
  enemyImpactPhysicalSheet,
  enemyImpactStoneSheet,
  enemyPharaohImpactSheet,
  enemyPharaohProjectileSheet,
  enemyRiftProjectileSheet,
  dealerProjectileSheet,
} from "../data/assets.js";
import { getAnimationDuration } from "./animationTiming.js";

const FRAMES_16 = Object.freeze(Array.from({ length: 16 }, (_, index) => index));
const FIXED_90_FRAME_TIMING = Object.freeze(FRAMES_16.map(() => 90));
const FIXED_80_FRAME_TIMING = Object.freeze(FRAMES_16.map(() => 80));
const FIXED_EFFECT_TIMING = Object.freeze(FRAMES_16.map(() => 60));

export const ENEMY_HIT_DELAY_MS = 360;
export const ENEMY_ATTACK_FRAME_MS = 90;
export const ENEMY_ATTACK_DURATION_MS = FRAMES_16.length * ENEMY_ATTACK_FRAME_MS;
export const SCARAB_ATTACK_FRAME_MS = 80;
export const SCARAB_ATTACK_DURATION_MS = FRAMES_16.length * SCARAB_ATTACK_FRAME_MS;
export const ENEMY_EFFECT_FRAME_MS = 60;
export const ENEMY_EFFECT_DURATION_MS = FRAMES_16.length * ENEMY_EFFECT_FRAME_MS;
export const BOSS_EFFECT_FRAME_MS = 60;
export const BOSS_EFFECT_DURATION_MS = FRAMES_16.length * BOSS_EFFECT_FRAME_MS;

function bodyConfig({
  id,
  image,
  draw,
  bottomOffset,
  frameMs = ENEMY_ATTACK_FRAME_MS,
}) {
  const timing = frameMs === SCARAB_ATTACK_FRAME_MS
    ? FIXED_80_FRAME_TIMING
    : FIXED_90_FRAME_TIMING;
  return Object.freeze({
    id,
    image,
    columns: 3,
    rows: 3,
    frames: FRAMES_16,
    frameMs,
    timing,
    hitFrame: Math.floor(ENEMY_HIT_DELAY_MS / frameMs),
    hitTimeMs: ENEMY_HIT_DELAY_MS,
    draw,
    bottomOffset,
    noKeying: true,
    cropInset: 0,
  });
}

// New encounters use square key art and the same pivot in all nine poses.
const routeBodies = ["urchin", "treeFrog", ...CHAPTERS.slice(3).flatMap(c => [...c.patrol, c.secret, c.boss])];

export const ENEMY_ATTACK_BODY_ANIMATIONS = Object.freeze({
  ...Object.fromEntries(routeBodies.map(id => [id, bodyConfig({
    id: "enemy-" + id, image: enemyAttackSheets[id + "16"],
    draw: REGION_ENEMIES[id].artDraw, bottomOffset: 0,
  })])),
  ray: bodyConfig({
    id: "enemy-ray", image: enemyAttackSheets.ray16,
    draw: { x: -158, y: -316, w: 316, h: 316 }, bottomOffset: 0,
  }),
  eel: bodyConfig({
    id: "enemy-eel", image: enemyAttackSheets.eel16,
    draw: { x: -158, y: -316, w: 316, h: 316 }, bottomOffset: 0,
  }),
  macaw: bodyConfig({
    id: "enemy-macaw", image: enemyAttackSheets.macaw16,
    draw: { x: -158, y: -316, w: 316, h: 316 }, bottomOffset: 0,
  }),
  armadillo: bodyConfig({
    id: "enemy-armadillo", image: enemyAttackSheets.armadillo16,
    draw: { x: -158, y: -316, w: 316, h: 316 }, bottomOffset: 0,
  }),
  keeper: bodyConfig({
    id: "enemy-vault-keeper", image: enemyAttackSheets.keeper16,
    draw: { x: -154, y: -308, w: 308, h: 308 }, bottomOffset: 0,
  }),
  mirror: bodyConfig({
    id: "enemy-mirror-moth", image: enemyAttackSheets.mirror16,
    draw: { x: -158, y: -316, w: 316, h: 316 }, bottomOffset: 0,
  }),
  dealer: bodyConfig({
    id: "enemy-last-deal", image: enemyAttackSheets.dealer16,
    draw: { x: -162, y: -324, w: 324, h: 324 }, bottomOffset: 0,
  }),
  blue_slime: bodyConfig({
    id: "enemy-egypt-rift-scarab-attack",
    image: enemyAttackSheets.riftScarab16,
    draw: { x: -195, y: -416, w: 390, h: 520 },
    bottomOffset: 40,
    frameMs: SCARAB_ATTACK_FRAME_MS,
  }),
  slime: bodyConfig({
    id: "enemy-egypt-mummy-attack",
    image: enemyAttackSheets.mummy16,
    draw: { x: -165, y: -336, w: 330, h: 440 },
    bottomOffset: 34,
  }),
  mushroom: bodyConfig({
    id: "enemy-egypt-priest-attack",
    image: enemyAttackSheets.priest16,
    draw: { x: -170, y: -349, w: 340, h: 453 },
    bottomOffset: 35,
  }),
  beetle: bodyConfig({
    id: "enemy-egypt-anubis-guard-attack",
    image: enemyAttackSheets.anubisGuard16,
    draw: { x: -170, y: -349, w: 340, h: 453 },
    bottomOffset: 35,
  }),
  vine: bodyConfig({
    id: "enemy-egypt-sphinx-attack",
    image: enemyAttackSheets.sphinx16,
    draw: { x: -200, y: -429, w: 400, h: 533 },
    bottomOffset: 42,
  }),
  king: bodyConfig({
    id: "enemy-egypt-pharaoh-king-attack",
    image: enemyAttackSheets.pharaohKing16,
    draw: { x: -244, y: -546, w: 488, h: 650 },
    bottomOffset: 34,
  }),
  mist: bodyConfig({
    id: "enemy-atlantis-crystal-jellyfish-scout-attack",
    image: enemyAttackSheets.mist16,
    draw: { x: -162, y: -405, w: 324, h: 432 },
    bottomOffset: 27,
  }),
  thorn: bodyConfig({
    id: "enemy-atlantis-tidal-shell-guard-attack",
    image: enemyAttackSheets.thorn16,
    draw: { x: -174, y: -435, w: 348, h: 464 },
    bottomOffset: 29,
  }),
  tideKeeper: bodyConfig({
    id: "enemy-atlantis-crystal-temple-sentinel-attack",
    image: enemyAttackSheets.tideKeeper16,
    draw: { x: -183, y: -458, w: 366, h: 488 },
    bottomOffset: 31,
  }),
  wisp: bodyConfig({
    id: "enemy-atlantis-rift-jellyfish-attack",
    image: enemyAttackSheets.wisp16,
    draw: { x: -171, y: -428, w: 342, h: 456 },
    bottomOffset: 29,
  }),
  stoneBeast: bodyConfig({
    id: "enemy-maya-stone-beast-scout-attack",
    image: enemyAttackSheets.stoneBeast16,
    draw: { x: -177, y: -443, w: 354, h: 472 },
    bottomOffset: 30,
  }),
  sentinel: bodyConfig({
    id: "enemy-maya-feathered-serpent-guard-attack",
    image: enemyAttackSheets.sentinel16,
    draw: { x: -197.5, y: -494, w: 395, h: 527 },
    bottomOffset: 33,
  }),
  eclipsePriest: bodyConfig({
    id: "enemy-maya-eclipse-priest-attack",
    image: enemyAttackSheets.eclipsePriest16,
    draw: { x: -183, y: -458, w: 366, h: 488 },
    bottomOffset: 31,
  }),
});

const ATTACK_STYLES = Object.freeze({
  urchin: Object.freeze({ impact: "physical", projectile: true, impactScale: 0.92 }),
  treeFrog: Object.freeze({ impact: "arcane", projectile: true, impactScale: 0.9 }),
  sealLion: Object.freeze({ impact: "physical", impactScale: 1.1 }),
  copperIbex: Object.freeze({ impact: "physical", impactScale: 1 }),
  inkSwift: Object.freeze({ impact: "arcane", projectile: true, impactScale: 1 }),
  datePalm: Object.freeze({ impact: "stone", impactScale: 1.1 }),
  gateScorpion: Object.freeze({ impact: "physical", impactScale: 1.2 }),
  jarDjinn: Object.freeze({ impact: "arcane", projectile: true, impactScale: 1.23, intensity: 1.23 }),
  clayBow: Object.freeze({ impact: "physical", projectile: true, solar: true, impactScale: 1.04 }),
  bronzeHound: Object.freeze({ impact: "physical", impactScale: 1 }),
  chime: Object.freeze({ impact: "arcane", projectile: true, solar: true, impactScale: 1.06 }),
  cavalry: Object.freeze({ impact: "stone", impactScale: 1.13 }),
  halberd: Object.freeze({ impact: "physical", impactScale: 1.19 }),
  mercury: Object.freeze({ impact: "arcane", projectile: true, impactScale: 1.26, intensity: 1.26 }),
  frigate: Object.freeze({ impact: "physical", impactScale: 1.08 }),
  crab: Object.freeze({ impact: "physical", impactScale: 0.97 }),
  waveTurtle: Object.freeze({ impact: "stone", impactScale: 1.1 }),
  basaltEel: Object.freeze({ impact: "arcane", projectile: true, impactScale: 1.18 }),
  stormPetrel: Object.freeze({ impact: "physical", projectile: true, impactScale: 1.23, intensity: 1.23 }),
  echoShell: Object.freeze({ impact: "arcane", projectile: true, impactScale: 1.26, intensity: 1.26 }),
  flintHare: Object.freeze({ impact: "stone", impactScale: 1.05 }),
  mossOx: Object.freeze({ impact: "physical", impactScale: 1.16 }),
  glintOwl: Object.freeze({ impact: "physical", projectile: true, solar: true, impactScale: 1.11 }),
  rootMound: Object.freeze({ impact: "stone", impactScale: 1.21 }),
  antler: Object.freeze({ impact: "physical", impactScale: 1.25, intensity: 1.25 }),
  umbra: Object.freeze({ impact: "arcane", projectile: true, impactScale: 1.27, intensity: 1.27 }),
  wingBull: Object.freeze({ impact: "stone", impactScale: 1.32, intensity: 1.32 }),
  riverLion: Object.freeze({ impact: "arcane", projectile: true, impactScale: 1.4, intensity: 1.4 }),
  tigerMarshal: Object.freeze({ impact: "physical", projectile: true, solar: true, impactScale: 1.3, intensity: 1.3 }),
  tigerCart: Object.freeze({ impact: "stone", impactScale: 1.47, intensity: 1.47 }),
  breaker: Object.freeze({ impact: "stone", impactScale: 1.32, intensity: 1.32 }),
  moonWhale: Object.freeze({ impact: "arcane", projectile: true, solar: true, impactScale: 1.46, intensity: 1.46 }),
  regent: Object.freeze({ impact: "arcane", projectile: true, solar: true, impactScale: 1.32, intensity: 1.32 }),
  orrery: Object.freeze({ impact: "arcane", projectile: true, impactScale: 1.55, intensity: 1.55 }),
  ray: Object.freeze({ impact: "arcane", projectile: true, impactScale: 1.13 }),
  eel: Object.freeze({ impact: "arcane", projectile: true, solar: true, intensity: 1.21 }),
  macaw: Object.freeze({ impact: "physical", projectile: true, solar: true, projectileScale: .88 }),
  armadillo: Object.freeze({ impact: "stone", impactScale: 1.28, intensity: 1.28 }),
  keeper: Object.freeze({ impact: "stone", projectile: true, solar: true, impactScale: 1.12 }),
  mirror: Object.freeze({ impact: "arcane", projectile: true, impactScale: 1.15 }),
  dealer: Object.freeze({ impact: "arcane", projectile: true, impactScale: 1.22, intensity: 1.32 }),
  mist: Object.freeze({ impact: "arcane", projectile: true, impactScale: 0.94 }),
  thorn: Object.freeze({ impact: "physical", impactScale: 1.06 }),
  tideKeeper: Object.freeze({ impact: "arcane", projectile: true, impactScale: 1.28, intensity: 1.28 }),
  wisp: Object.freeze({ impact: "arcane", projectile: true, impactScale: 1.08 }),
  stoneBeast: Object.freeze({ impact: "stone", impactScale: 0.92 }),
  sentinel: Object.freeze({ impact: "stone", impactScale: 1.12 }),
  eclipsePriest: Object.freeze({ impact: "arcane", projectile: true, impactScale: 1.3, intensity: 1.35 }),
  blue_slime: Object.freeze({ impact: "physical", projectile: true, solar: true, projectileScale: 0.67, impactScale: 0.82, intensity: 0.9 }),
  slime: Object.freeze({ impact: "physical", impactScale: 0.9, intensity: 0.95 }),
  mushroom: Object.freeze({
    impact: "arcane",
    projectile: true,
    projectileScale: 0.9,
    impactScale: 0.96,
    intensity: 1,
  }),
  beetle: Object.freeze({ impact: "physical", impactScale: 1.04, intensity: 1.1 }),
  vine: Object.freeze({ impact: "stone", impactScale: 1.12, intensity: 1.2 }),
});

const IMPACT_IMAGES = Object.freeze({
  physical: enemyImpactPhysicalSheet,
  arcane: enemyImpactArcaneSheet,
  stone: enemyImpactStoneSheet,
});

const BOSS_PHASE_STYLES = Object.freeze([
  Object.freeze({ bodyScale: 1, projectileScale: 1, impactScale: 1.08, intensity: 1.18, shake: 10 }),
  Object.freeze({ bodyScale: 1.04, projectileScale: 1.08, impactScale: 1.16, intensity: 1.34, shake: 12 }),
  Object.freeze({ bodyScale: 1.08, projectileScale: 1.16, impactScale: 1.24, intensity: 1.52, shake: 14 }),
  Object.freeze({ bodyScale: 1.12, projectileScale: 1.24, impactScale: 1.34, intensity: 1.72, shake: 16 }),
]);

function bodyForPhase(kind, phase) {
  const base = ENEMY_ATTACK_BODY_ANIMATIONS[kind];
  const form = awakenedForm(kind, phase);
  return form ? Object.freeze({
    ...base, form, id: "enemy-" + form, image: enemyAttackSheets[form + "16"],
  }) : base;
}

function createBossAttackVfx(phase, style) {
  const baseBodyConfig = bodyForPhase("king", phase);
  const bodyConfigValue = Object.freeze({
    ...baseBodyConfig,
    renderScale: style.bodyScale,
    intensity: style.intensity,
  });
  const projectile = Object.freeze({
    id: "enemy-pharaoh-projectile-king",
    image: enemyPharaohProjectileSheet,
    columns: 3,
    rows: 3,
    frames: FRAMES_16,
    frameMs: BOSS_EFFECT_FRAME_MS,
    timing: FIXED_EFFECT_TIMING,
    noKeying: true,
    cropInset: 0,
    startMs: 0,
    durationMs: ENEMY_HIT_DELAY_MS,
    scale: style.projectileScale,
    intensity: style.intensity,
  });
  const impact = Object.freeze({
    id: "enemy-pharaoh-impact-king",
    image: enemyPharaohImpactSheet,
    columns: 3,
    rows: 3,
    frames: FRAMES_16,
    frameMs: BOSS_EFFECT_FRAME_MS,
    timing: FIXED_EFFECT_TIMING,
    noKeying: true,
    cropInset: 0,
    startMs: ENEMY_HIT_DELAY_MS,
    durationMs: BOSS_EFFECT_DURATION_MS,
    scale: style.impactScale,
    intensity: style.intensity,
  });
  const bodyDurationMs = getAnimationDuration(bodyConfigValue);

  return Object.freeze({
    kind: "king",
    phase,
    bodyConfig: bodyConfigValue,
    bodyDurationMs,
    hitDelayMs: ENEMY_HIT_DELAY_MS,
    totalDurationMs: Math.max(
      bodyDurationMs,
      projectile.startMs + projectile.durationMs,
      impact.startMs + impact.durationMs,
    ),
    intensity: style.intensity,
    shake: style.shake,
    projectile,
    impact,
  });
}

const BOSS_ATTACK_VFX_BY_PHASE = Object.freeze(
  BOSS_PHASE_STYLES.map((style, index) => createBossAttackVfx(index + 1, style)),
);

export function resolveEnemyAttackVfx(kind, phase = 1) {
  if (kind === "king") {
    const phaseIndex = Math.min(BOSS_ATTACK_VFX_BY_PHASE.length, Math.max(1, Math.floor(phase))) - 1;
    return BOSS_ATTACK_VFX_BY_PHASE[phaseIndex];
  }

  const bodyConfigValue = bodyForPhase(kind, phase);
  const style = bodyConfigValue?.form === "inkJaguar"
    ? { impact: "physical", impactScale: 1.42, intensity: 1.52 }
    : ATTACK_STYLES[bodyConfigValue?.form] || ATTACK_STYLES[kind];
  if (!bodyConfigValue || !style) return null;

  const bodyDurationMs = getAnimationDuration(bodyConfigValue);
  const projectileStartMs = 0;
  const projectileDurationMs = ENEMY_HIT_DELAY_MS;
  const impactStartMs = ENEMY_HIT_DELAY_MS;
  const impactDurationMs = ENEMY_EFFECT_DURATION_MS;
  const impactImage = IMPACT_IMAGES[style.impact] || enemyImpactPhysicalSheet;
  const projectile = style.projectile
    ? Object.freeze({
      id: `enemy-rift-projectile-${kind}`,
      image: kind === "dealer" || (kind === "regent" && phase < 3) ? dealerProjectileSheet : style.solar ? enemyPharaohProjectileSheet : enemyRiftProjectileSheet,
      columns: 3,
      rows: 3,
      frames: FRAMES_16,
      frameMs: ENEMY_EFFECT_FRAME_MS,
      timing: FIXED_EFFECT_TIMING,
      noKeying: true,
      cropInset: 0,
      startMs: projectileStartMs,
      durationMs: projectileDurationMs,
      scale: style.projectileScale || 1,
    })
    : null;
  const impact = Object.freeze({
    id: `enemy-impact-${style.impact}-${kind}`,
    image: impactImage,
    columns: 3,
    rows: 3,
    frames: FRAMES_16,
    frameMs: ENEMY_EFFECT_FRAME_MS,
    timing: FIXED_EFFECT_TIMING,
    noKeying: true,
    cropInset: 0,
    startMs: impactStartMs,
    durationMs: impactDurationMs,
    scale: style.impactScale || 1,
  });

  return Object.freeze({
    kind,
    bodyConfig: bodyConfigValue,
    bodyDurationMs,
    hitDelayMs: ENEMY_HIT_DELAY_MS,
    totalDurationMs: Math.max(
      bodyDurationMs,
      projectile ? projectile.startMs + projectile.durationMs : 0,
      impact.startMs + impact.durationMs,
    ),
    intensity: style.intensity || 1,
    projectile,
    impact,
  });
}

const GRID_4_BY_4 = Object.freeze({
  columns: 4,
  rows: 4,
  frames: Object.freeze(Array.from({ length: 16 }, (_, index) => index)),
});

const FIXED_90_GRID = Object.freeze({
  ...GRID_4_BY_4,
  timing: Object.freeze(GRID_4_BY_4.frames.map(() => 90)),
});

const FIXED_80_GRID = Object.freeze({
  ...GRID_4_BY_4,
  timing: Object.freeze(GRID_4_BY_4.frames.map(() => 80)),
});

const FIXED_60_GRID = Object.freeze({
  ...GRID_4_BY_4,
  timing: Object.freeze(GRID_4_BY_4.frames.map(() => 60)),
});

const HERO_HIT_GRID = Object.freeze({
  ...FIXED_60_GRID,
});

const ENEMY_DEATH_GRID = Object.freeze({
  ...GRID_4_BY_4,
  timing: Object.freeze([
    54, 56, 58, 60,
    62, 66, 70, 74,
    78, 82, 80, 76,
    72, 68, 64, 60,
  ]),
});

function sheet(id, groupKey, path, frameMs, grid = GRID_4_BY_4) {
  return Object.freeze({
    id,
    groupKey,
    path,
    frameMs,
    ...grid,
  });
}

// Archive of the original source masters for regression checks.
export const SPRITE_SHEET_CATALOG = Object.freeze([
  sheet("menu-idle-cube-sheet-16", "spriteTestGroupMenu", "assets/images/characters/noa/noa_menu_idle_cube_16.png", 122),
  sheet("menu-idle-meditate-sheet-16", "spriteTestGroupMenu", "assets/images/characters/noa/noa_menu_idle_meditate_16.png", 142),
  sheet("menu-idle-rift-wayfinder-sheet-16", "spriteTestGroupMenu", "assets/images/characters/noa/noa_menu_idle_rift_wayfinder_16.png", 110),
  sheet("menu-idle-star-map-listener-sheet-16", "spriteTestGroupMenu", "assets/images/characters/noa/noa_menu_idle_star_map_listener_16.png", 125),
  sheet("hero-line-clear-slash-sheet-16", "spriteTestGroupHero", "assets/images/characters/noa/noa_attack_line_clear_slash_16.png", 58),
  sheet("hero-combo-1-sheet-16", "spriteTestGroupHero", "assets/images/characters/noa/noa_attack_combo1_16.png", 52),
  sheet("hero-combo-2-sheet-16", "spriteTestGroupHero", "assets/images/characters/noa/noa_attack_combo2_16.png", 54),
  sheet("hero-combo-3-sheet-16", "spriteTestGroupHero", "assets/images/characters/noa/noa_attack_combo3_16.png", 56),
  sheet("hero-tetris-sheet-16", "spriteTestGroupHero", "assets/images/characters/noa/noa_attack_tetris_16.png", 64),
  sheet("hero-tspin-sheet-16", "spriteTestGroupHero", "assets/images/characters/noa/noa_attack_tspin_16.png", 58),
  sheet("hero-b2b-sheet-16", "spriteTestGroupHero", "assets/images/characters/noa/noa_attack_b2b_16.png", 60),
  sheet("hero-ultimate-sheet-16", "spriteTestGroupHero", "assets/images/characters/noa/noa_attack_ultimate_16.png", 85),
  sheet("hero-hit-sheet-16", "spriteTestGroupHero", "assets/images/characters/noa/hero_hit_16_spritesheet_alpha.png", 60, HERO_HIT_GRID),
  sheet("hero-sword-wave-sheet-16", "spriteTestGroupEffect", "assets/images/vfx/hero_sword_wave_16_spritesheet_alpha.png", 42),
  sheet("hero-impact-burst-sheet-16", "spriteTestGroupEffect", "assets/images/vfx/hero_impact_burst_16_spritesheet_alpha.png", 36),
  sheet("enemy-rift-projectile-sheet-16", "spriteTestGroupEffect", "assets/images/vfx/enemy_rift_projectile_16_spritesheet_alpha.png", 60, FIXED_60_GRID),
  sheet("enemy-impact-physical-sheet-16", "spriteTestGroupEffect", "assets/images/vfx/enemy_impact_physical_16_spritesheet_alpha.png", 60, FIXED_60_GRID),
  sheet("enemy-impact-arcane-sheet-16", "spriteTestGroupEffect", "assets/images/vfx/enemy_impact_arcane_16_spritesheet_alpha.png", 60, FIXED_60_GRID),
  sheet("enemy-impact-stone-sheet-16", "spriteTestGroupEffect", "assets/images/vfx/enemy_impact_stone_16_spritesheet_alpha.png", 60, FIXED_60_GRID),
  sheet("enemy-pharaoh-projectile-sheet-16", "spriteTestGroupEffect", "assets/images/vfx/enemy_pharaoh_projectile_16_spritesheet_alpha.png", 60, FIXED_60_GRID),
  sheet("enemy-pharaoh-impact-sheet-16", "spriteTestGroupEffect", "assets/images/vfx/enemy_pharaoh_impact_16_spritesheet_alpha.png", 60, FIXED_60_GRID),
  sheet("enemy-death-sheet-16", "spriteTestGroupEffect", "assets/images/vfx/enemy_death_16_spritesheet_alpha.png", 68, ENEMY_DEATH_GRID),
  sheet("noa-level-up-sheet-16", "spriteTestGroupEffect", "assets/images/vfx/noa_level_up_16.png", 52),
  sheet("enemy-egypt-rift-scarab-attack-sheet-16", "spriteTestGroupEnemy", "assets/images/regions/egypt/enemies/enemy_egypt_rift_scarab_attack_16_spritesheet_alpha.png", 80, FIXED_80_GRID),
  sheet("enemy-egypt-mummy-attack-sheet-16", "spriteTestGroupEnemy", "assets/images/regions/egypt/enemies/enemy_egypt_mummy_attack_16_spritesheet_alpha.png", 90, FIXED_90_GRID),
  sheet("enemy-egypt-priest-attack-sheet-16", "spriteTestGroupEnemy", "assets/images/regions/egypt/enemies/enemy_egypt_priest_attack_16_spritesheet_alpha.png", 90, FIXED_90_GRID),
  sheet("enemy-egypt-anubis-guard-attack-sheet-16", "spriteTestGroupEnemy", "assets/images/regions/egypt/enemies/enemy_egypt_anubis_guard_attack_16_spritesheet_alpha.png", 90, FIXED_90_GRID),
  sheet("enemy-egypt-sphinx-attack-sheet-16", "spriteTestGroupEnemy", "assets/images/regions/egypt/enemies/enemy_egypt_sphinx_attack_16_spritesheet_alpha.png", 90, FIXED_90_GRID),
  sheet("enemy-egypt-pharaoh-king-attack-sheet-16", "spriteTestGroupEnemy", "assets/images/regions/egypt/enemies/enemy_egypt_pharaoh_king_attack_16_spritesheet_alpha.png", 90, FIXED_90_GRID),
]);

const PRINT_GRID = Object.freeze({
  columns: 3,
  rows: 3,
  frames: Object.freeze(Array.from({ length: 9 }, (_, i) => i)),
});
function prints(group, names, ms) {
  const dir = group === "Effect" ? "effects" : "motion";
  return names.map(name => sheet(name, "spriteTestGroup" + group,
    "assets/images/engraved/" + dir + "/" + name + ".png", ms, PRINT_GRID));
}

// The studio inspector advances one drawing at a time. Combat uses a separate
// sixteen-beat clock, with holds on selected drawings around each impact.
export const ILLUSTRATED_SHEETS = Object.freeze([
  ...prints("Menu", ["noa_cube", "noa_meditate", "noa_wayfinder", "noa_map"], 186),
  ...prints("Hero", [
    "noa_slash", "noa_double2", "noa_triple", "noa_combo1", "noa_combo2", "noa_combo3",
    "noa_spin", "noa_quad2", "noa_b2b", "noa_ultimate", "noa_hit",
  ], 100),
  ...prints("Enemy", [
    "a_blue_slime", "a_slime", "a_mushroom", "a_beetle", "a_vine", "a_keeper", "a_king",
    "a_mist", "a_thorn", "a_ray", "a_eel", "a_wisp", "a_tideKeeper", "a_stoneBeast", "a_sentinel", "a_macaw", "a_armadillo", "a_mirror",
    "a_eclipsePriest", "a_dealer",
    "a_solarFalcon", "a_abyssEye", "a_inkJaguar", "a_redCourt",
    "a_urchin", "a_treeFrog", "a_sealLion", "a_copperIbex", "a_inkSwift", "a_datePalm",
    "a_gateScorpion", "a_jarDjinn", "a_clayBow", "a_bronzeHound", "a_chime", "a_cavalry",
    "a_halberd", "a_mercury", "a_frigate", "a_crab", "a_waveTurtle", "a_basaltEel",
    "a_stormPetrel", "a_echoShell", "a_flintHare", "a_mossOx", "a_glintOwl", "a_rootMound",
    "a_antler", "a_umbra", "a_wingBull", "a_riverLion", "a_tigerMarshal", "a_tigerCart",
    "a_breaker", "a_moonWhale", "a_regent", "a_orrery",
  ], 142),
  ...prints("Effect", [
    "fx_wave", "fx_burst", "fx_shot", "fx_claw", "fx_arcane", "fx_rock", "fx_death",
    "fx_sunbolt", "fx_sunhit", "fx_level", "fx_card",
  ], 92),
]);

import { describe, expect, it, vi } from "vitest";
import {
  resolveEquipmentAttack,
  resolveEquipmentFatalHit,
  resolveEquipmentGuardGain,
  resolveEquipmentGuardImpact,
  startEquipmentCombatWave,
} from "../src/combat/equipmentEffects.js";
import { createEquipmentController } from "../src/core/equipmentController.js";
import {
  drawEquipment,
  equipOwnedItem,
  normalizeEquipmentProgress,
  unequipOwnedItem,
} from "../src/core/equipmentProgress.js";
import { getEquipmentStyleStatus } from "../src/core/equipmentStyles.js";
import { loadMetaProgress, normalizeMetaProgress, saveMetaProgress } from "../src/core/metaProgress.js";
import { EQUIPMENT_STYLES, getEquipmentById } from "../src/data/equipment.js";
import { translations } from "../src/data/i18n.js";
import { UPGRADES } from "../src/data/upgrades.js";
import { createEquipmentInputRouter } from "../src/input/equipmentInputRouter.js";
import { EQUIPMENT_INVENTORY_LAYOUT, EQUIPMENT_STYLE_LAYOUT } from "../src/ui/equipmentLayout.js";

function equipment(styleId, id) {
  const progress = normalizeEquipmentProgress({ styleId, ownedEquipment: id ? [id] : [] });
  return id ? equipOwnedItem(progress, id).progress : progress;
}

function clear(progress, context = {}, combatState) {
  return resolveEquipmentAttack({
    progress, combatState, context: { lines: 1, wave: 1, ...context },
  });
}

describe("battle style effects", () => {
  it("leaves existing saves, invalid IDs and fixed challenge loadouts unchanged", () => {
    const original = equipment(undefined, "wanderer-observer-hood");
    const invalid = { ...original, styleId: "unknown" };
    expect(normalizeEquipmentProgress(invalid)).toEqual(original);
    expect(getEquipmentStyleStatus(original)).toBeNull();
    expect(getEquipmentStyleStatus(invalid)).toBeNull();
    expect(clear(invalid)).toEqual(clear(original));
    expect(clear(original).combatState).not.toHaveProperty("style");
    const fresh = normalizeMetaProgress({}).equipment;
    expect(clear(fresh, { combo: 2, lines: 4, upgrades: { comboDamage: 3 } }))
      .toMatchObject({ damageBonus: 0, guardBonus: 0, enemyDelay: 0 });
  });

  it.each(["full", "mini", "all-mini"])("stores singles and spends them once on a %s Spin", (spinType) => {
    const star = equipment("star");
    expect(getEquipmentStyleStatus(star).vars).toEqual({ stars: 1, cap: 2 });
    const charged = clear(star);
    const maxed = clear(star, {}, charged.combatState);
    const miss = clear(star, { spinType, lines: 0 }, maxed.combatState);
    expect(miss.styleTrigger).toBeUndefined();
    expect(getEquipmentStyleStatus(star, miss.combatState).vars.stars).toBe(2);
    const fired = clear(star, { spinType }, miss.combatState);
    expect(fired.damageBonus).toBe(18);
    expect(fired.styleTrigger).toMatchObject({ nameKey: "style.star.name", damageBonus: 18 });
    expect(clear(star, { spinType }, fired.combatState).damageBonus).toBe(0);
    expect(clear(star, { lines: 4, wave: 2 }, fired.combatState).damageBonus).toBe(9);
    expect(charged.combatState.style.stars).toBe(2);
  });

  it("combines a weapon, its quad effect and a linked Spin upgrade without double counting", () => {
    const star = equipment("star", "four-column-riftblade");
    const base = equipment(undefined, "four-column-riftblade");
    const upgrades = { spinBonus: 8 };
    const first = clear(star, { upgrades });
    const charged = clear(star, { upgrades }, first.combatState);
    expect(getEquipmentStyleStatus(star, charged.combatState, upgrades).vars)
      .toEqual({ stars: 3, cap: 3 });
    const attack = clear(star, { lines: 4, upgrades }, charged.combatState);
    expect(attack.styleTrigger.damageBonus).toBe(36);
    expect(attack.damageBonus).toBe(clear(base, { lines: 4 }).damageBonus + 36);
    const fake = { ...star, ownedEquipment: [] };
    expect(clear(fake, { lines: 4 }).damageBonus).toBe(9);
  });

  it("grants Tidebeat only on even clear chains and one delay per linked wave", () => {
    const tide = equipment("tide");
    expect(clear(tide, { combo: 0 }).styleTrigger).toBeUndefined();
    expect(clear(tide, { combo: 3 }).styleTrigger).toBeUndefined();
    expect(clear(tide, { combo: 2 }).styleTrigger)
      .toMatchObject({ damageBonus: 7, guardBonus: 2, enemyDelay: 0 });
    const geared = equipment("tide", "wanderer-observer-hood");
    const upgrades = { comboDamage: 3 };
    const first = clear(geared, { combo: 2, upgrades });
    expect(first).toMatchObject({ damageBonus: 13, guardBonus: 2, enemyDelay: 1 });
    expect(getEquipmentStyleStatus(geared, first.combatState, upgrades).textKey).toBe("style.tide.hud");
    const next = clear(geared, { combo: 4, upgrades }, first.combatState);
    expect(next.enemyDelay).toBe(0);
    const reset = startEquipmentCombatWave(next.combatState, 2);
    expect(getEquipmentStyleStatus(geared, reset, upgrades).textKey).toBe("style.tide.ready");
    expect(clear(geared, { combo: 2, upgrades, wave: 2 }, reset).enemyDelay).toBe(1);
  });

  it("grants opening Guard and holds one counter through Guard gain, blocks and fatal hit checks", () => {
    const ward = equipment("ward");
    expect(clear(ward, { lines: 0 }).guardBonus).toBe(0);
    expect(clear(ward).guardBonus).toBe(5);
    const geared = equipment("ward", "torn-traveler-cloak");
    const first = clear(geared);
    expect(first.guardBonus).toBe(8);
    expect(clear(geared, {}, first.combatState).guardBonus).toBe(0);
    const gain = resolveEquipmentGuardGain({
      progress: geared, combatState: first.combatState, maxGuard: 6, baseGain: first.guardBonus,
    });
    expect(gain.gain).toBe(6);
    const block = (combatState, blocked) => resolveEquipmentGuardImpact({
      progress: geared, combatState, currentGuard: 6, blocked, incomingDamage: 4,
    }).combatState;
    const none = block(gain.combatState, 0);
    expect(getEquipmentStyleStatus(geared, none).textKey).toBe("style.ward.wait");
    const primed = block(block(none, 1), 3);
    const afterHit = resolveEquipmentFatalHit({
      progress: geared, combatState: primed, currentHp: 100, damage: 1,
    }).combatState;
    expect(getEquipmentStyleStatus(geared, afterHit).textKey).toBe("style.ward.ready");
    const miss = clear(geared, { lines: 0 }, afterHit);
    const counter = clear(geared, { upgrades: { guardGain: 1 } }, miss.combatState);
    expect(counter.styleTrigger).toMatchObject({ damageBonus: 9, guardBonus: 3 });
    expect(clear(geared, {}, counter.combatState).styleTrigger).toBeUndefined();
    expect(clear(geared, { wave: 2 }, primed).styleTrigger).toMatchObject({ damageBonus: 0, guardBonus: 8 });
  });
});

function createStyleMenu(initial = {}, blocked = false) {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key),
    setItem: (key, value) => values.set(key, value),
  };
  saveMetaProgress(initial, storage);
  const read = () => loadMetaProgress(storage);
  const state = { equipmentUi: {}, metaProgress: read() };
  if (blocked) storage.setItem = () => { throw new Error("Storage unavailable"); };
  const controller = createEquipmentController({
    state,
    loadMetaProgress: read,
    saveMetaProgress: (progress) => saveMetaProgress(progress, storage),
    setGameMode: vi.fn(),
    translate: (key) => translations.zh[key],
    playSfx: vi.fn(),
  });
  controller.openEquipmentScreen();
  const router = createEquipmentInputRouter({
    state,
    actions: {
      setEquipmentStyle: controller.setEquipmentStyle,
      backToInventory: controller.returnToEquipmentInventory,
      openRoulette: controller.openEquipmentRoulette,
    },
  });
  const key = (key, repeat = false) => router.handleKeyDown({ key, repeat });
  const click = ({ x, y, w, h }) => {
    expect(router.isInteractivePoint(x + w / 2, y + h / 2)).toBe(true);
    return router.handlePointerDown(x + w / 2, y + h / 2);
  };
  return { state, read, controller, key, click };
}

describe("battle style selection", () => {
  it("supports a free choice on a fresh save, preview, switch, reload and removal", () => {
    const { state, read, key } = createStyleMenu();
    const before = read();
    expect(key("b")).toBe(true);
    expect(key("ArrowLeft")).toBe(true);
    expect(state.equipmentUi.selectedStyleIndex).toBe(2);
    expect(key("Enter", true)).toBe(false);
    expect(read()).toEqual(before);
    key("Enter");
    expect(read().equipment.styleId).toBe("ward");
    key("2");
    expect(read().equipment.styleId).toBe("ward");
    key(" ");
    expect(read().equipment.styleId).toBe("tide");
    key("Escape");
    expect(state.equipmentUi.view).toBe("inventory");
    key("B");
    expect(state.equipmentUi.selectedStyleIndex).toBe(1);
    key("Enter");
    expect(read()).toEqual(before);
    key("Escape");
    key("r");
    expect(state.equipmentUi.view).toBe("roulette");
    expect(key("b")).toBe(false);
  });

  it("retains existing gear, currencies, upgrade progress and saved style through inventory changes", () => {
    const progress = equipment(undefined, "wanderer-observer-hood");
    const { click, read, state, controller } = createStyleMenu({
      equipment: progress, riftEnergy: 800, metaUpgrades: { hpLevel: 2 },
    });
    const before = read();
    expect(controller.setEquipmentStyle("star")).toBe(false);
    click(EQUIPMENT_INVENTORY_LAYOUT.styleButton);
    expect(controller.setEquipmentStyle("invalid")).toBe(false);
    click(EQUIPMENT_STYLE_LAYOUT.cards[0]);
    expect(read()).toEqual(before);
    click(EQUIPMENT_STYLE_LAYOUT.applyButton);
    expect(read()).toEqual({ ...before, equipment: { ...before.equipment, styleId: "star" } });
    click(EQUIPMENT_STYLE_LAYOUT.backButton);
    expect(state.equipmentUi.view).toBe("inventory");
    const unequipped = unequipOwnedItem(read().equipment, "wanderer-observer-hood").progress;
    expect(drawEquipment(unequipped, () => 0).progress.styleId).toBe("star");
  });

  it("reports blocked storage without claiming an unsaved selection", () => {
    const { state, key, read } = createStyleMenu({}, true);
    key("b");
    key("Enter");
    expect(state.equipmentUi.message.key).toBe("style.saveFailed");
    expect(state.metaProgress).toEqual(read());
    expect(read().equipment.styleId).toBeUndefined();
  });

  it.each(EQUIPMENT_STYLES)("links $id to real gear, upgrades and localized copy", (style) => {
    expect(getEquipmentById(style.art).slot).toBe(style.slot);
    for (const id of style.upgrades) {
      const upgrade = UPGRADES.find((entry) => entry.id === id);
      expect(upgrade.effects.some((effect) =>
        effect.type === "addUpgradeValue" && style.skillKeys.includes(effect.key) && effect.value > 0,
      )).toBe(true);
    }
    for (const locale of [translations.zh, translations.en]) {
      for (const suffix of ["name", "role", "gear", "upgrade", "rule", "hud"]) {
        expect(locale[`style.${style.id}.${suffix}`]).toBeTruthy();
      }
      for (const id of style.upgrades) expect(locale[`upgradeName.${id}`]).toBeTruthy();
    }
  });
});

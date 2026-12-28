import { getEquipmentById, getEquipmentStyle } from "../data/equipment.js";

// Check only the linked slot here. The HUD reads this on every frame.
function hasLinkedItem(progress, slot) {
  const id = progress?.equipped?.[slot];
  return getEquipmentById(id)?.slot === slot
    && Array.isArray(progress.ownedEquipment)
    && progress.ownedEquipment.includes(id);
}

// Only a style choice persists. The first clear, stored stars and counters reset each wave.
export function getEquipmentStyleLoadout(progress, combatState, upgrades) {
  const style = getEquipmentStyle(progress?.styleId);
  if (!style) return null;
  const state = combatState?.style?.id === style.id ? combatState.style : { id: style.id };
  const { values } = style;
  const linked = style.skillKeys.some((key) => Number(upgrades?.[key]) > 0);
  const bonus = hasLinkedItem(progress, style.slot) ? values.bonus : 0;
  const cap = linked ? values.linkedCap : values.cap;

  return {
    style,
    state,
    linked,
    cap,
    stars: style.id === "star" && Number.isInteger(state.stars)
      ? Math.max(0, Math.min(state.stars, cap))
      : 1,
    damage: values.damage + (style.id !== "ward" ? bonus : 0),
    guard: (values.guard || 0) + (style.id === "ward" ? bonus : 0),
  };
}

export function getEquipmentStyleStatus(progress, combatState, upgrades) {
  const loadout = getEquipmentStyleLoadout(progress, combatState, upgrades);
  if (!loadout) return null;
  const { style, state, cap, stars, linked, damage, guard } = loadout;
  const { id, nameKey, color } = style;
  if (id === "star") {
    return { id, nameKey, color, textKey: "style.star.hud", vars: { stars, cap } };
  }
  if (id === "tide") {
    const textKey = linked && !state.delayUsed ? "style.tide.ready" : "style.tide.hud";
    return { id, nameKey, color, textKey, vars: { damage } };
  }
  const textKey = state.counterReady
    ? "style.ward.ready"
    : state.guardGranted ? "style.ward.wait" : "style.ward.hud";
  return { id, nameKey, color, textKey, vars: { guard, damage } };
}

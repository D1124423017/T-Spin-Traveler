import { EQUIPMENT_STYLES, getEquipmentById, getEquipmentStyle } from "../data/equipment.js";
import { getEquippedEquipment } from "../core/equipmentProgress.js";
import { EQUIPMENT_STYLE_LAYOUT } from "./equipmentLayout.js";
import { clampEquipmentSelection, hexAlpha } from "./equipmentUiPrimitives.js";
import {
  drawOverlayGlassPanel,
  drawOverlayTitleRule,
  isOverlayPointerInRect,
} from "./overlayGlassSkin.js";

export function createEquipmentStyleScreenRenderer({
  ctx,
  state,
  t,
  fmt,
  label,
  fitLabel,
  wrapText,
  roundedRect,
  drawImageContain,
  drawMenuButton,
  equipmentIcons = {},
  isImageReady = () => false,
  now = () => performance.now(),
} = {}) {
  const layout = EQUIPMENT_STYLE_LAYOUT;
  const glass = { ctx, state, roundedRect, now };

  function draw() {
    const equipment = state.metaProgress?.equipment;
    const current = getEquipmentStyle(equipment?.styleId);
    const equipped = getEquippedEquipment(equipment);
    const index = clampEquipmentSelection(state.equipmentUi.selectedStyleIndex, EQUIPMENT_STYLES.length);
    const selected = EQUIPMENT_STYLES[index];
    const { backButton, applyButton } = layout;

    label(t("style.title"), 44, 57, 34, "#ffe4ae");
    fitLabel(t("style.subtitle"), 45, 86, 910, 16, "#f0e5d3");
    drawMenuButton(backButton.x, backButton.y, backButton.w, backButton.h,
      t("style.back"), "Esc");
    EQUIPMENT_STYLES.forEach((style, i) => {
      drawStyleCard(style, i, equipped[style.slot], style === selected, style === current);
    });

    const message = state.equipmentUi.message;
    const showMessage = message?.key && message.until > now();
    const currentText = current ? fmt("style.current", { name: t(current.nameKey) }) : t("style.none");
    const status = showMessage ? fmt(message.key, message.vars) : currentText;
    const color = showMessage && message.key === "style.saveFailed" ? "#ffaaa9" : current?.color || "#e4dbff";
    fitLabel(status, 46, 617, 785, 21, color);
    const action = current === selected ? "style.remove" : "style.apply";
    drawMenuButton(applyButton.x, applyButton.y, applyButton.w, applyButton.h,
      fmt(action, { name: t(selected.nameKey) }), "Enter", current === selected ? "secondary" : "primary");
    drawOverlayTitleRule(glass, 44, 658, 1192, selected.color);
    fitLabel(t("style.hint"), 46, 691, 1188, 16, "#cfcbe2");
  }

  function drawStyleCard(style, index, equipped, selected, active) {
    const card = layout.cards[index];
    const { x, y, w } = card;
    const { id, color, values } = style;
    const left = x + 26;
    const width = w - 52;
    const hovered = isOverlayPointerInRect(glass, card);
    drawOverlayGlassPanel(glass, card, {
      radius: 5,
      glowIntensity: 0.3,
      selected,
      topFill: selected ? "#232f43" : "rgba(8, 15, 31, 0.94)",
      middleFill: "rgba(10, 25, 40, 0.94)",
      bottomFill: "rgba(12, 25, 38, 0.95)",
      strokeStyle: selected ? color : hexAlpha(color, hovered ? 0.78 : 0.34),
      shadowColor: hexAlpha(color, selected ? 0.35 : 0.1),
      cornerColor: hexAlpha(color, selected ? 1 : 0.35),
      lineWidth: selected ? 3 : 1.5,
      colors: [color, "#bd8b52", color, "#f0e8ff"],
    });

    const art = equipped || getEquipmentById(style.art);
    const icon = equipmentIcons[art.iconAssetKey];
    if (isImageReady(icon)) {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = selected ? 6 : 2;
      drawImageContain(icon, left, y + 25, 80, 80);
      ctx.restore();
    } else {
      label(String(index + 1), left + 23, y + 82, 48, color);
    }
    fitLabel(t(style.nameKey), left + 96, y + 63, 162, 30, color, 19, "900");
    fitLabel(`${index + 1}  /  ${t(`style.${id}.role`)}`, left + 96, y + 91, width - 96, 16, "#e0dbf3");
    if (active) fitLabel(t("style.active"), x + w - 95, y + 57, 68, 14, "#a1ffe3", 12, "900");
    drawOverlayTitleRule(glass, left, y + 115, width, color);
    wrapText(fmt(`style.${id}.rule`, values), left, y + 146, width, 23, "#f4f5ff", 16);

    const equipmentText = equipped
      ? fmt("style.gearReady", { name: t(equipped.nameKey) })
      : fmt("style.gearMissing", { slot: t(`equipmentSlot.${style.slot}`) });
    fitLabel(equipmentText, left, y + 260, width, 16, equipped ? "#a1ffe3" : color, 12, "900");
    wrapText(fmt(`style.${id}.gear`, values), left, y + 286, width, 21, "#d5def4", 15);
    drawOverlayTitleRule(glass, left, y + 318, width, color);
    fitLabel(t("style.link"), left, y + 347, width, 16, color, 13, "900");
    const [a, b] = style.upgrades.map((key) => t(`upgradeName.${key}`));
    fitLabel(fmt("style.pair", { a, b }), left, y + 372, width, 15, "#f6f3ff", 12);
    wrapText(fmt(`style.${id}.upgrade`, values), left, y + 396, width, 20, "#d5def4", 15);
  }

  return { draw };
}

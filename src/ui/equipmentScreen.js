import { EQUIPMENT_SCREEN_VIEWS } from "../data/equipment.js";
import { OVERLAY_READABILITY } from "../render/drawUtils.js";
import { createEquipmentInventoryScreenRenderer } from "./equipmentInventoryScreen.js";
import { createEquipmentRouletteScreenRenderer } from "./equipmentRouletteScreen.js";
import { createEquipmentStyleScreenRenderer } from "./equipmentStyleScreen.js";

export function createEquipmentScreenRenderer({
  drawMainMenuScene,
  drawDimOverlay,
  backdrop,
  ...bindings
} = {}) {
  const inventoryRenderer = createEquipmentInventoryScreenRenderer(bindings);
  const rouletteRenderer = createEquipmentRouletteScreenRenderer(bindings);
  const styleRenderer = createEquipmentStyleScreenRenderer(bindings);

  function drawEquipmentScreen() {
    bindings.ctx.save();
    if (backdrop?.naturalWidth) bindings.ctx.drawImage(backdrop, 0, 0, 1280, 720);
    else drawMainMenuScene();
    drawDimOverlay(OVERLAY_READABILITY.scrim.standard * 0.52);
    if (bindings.state.equipmentUi?.view === EQUIPMENT_SCREEN_VIEWS.styles) {
      styleRenderer.draw();
    } else if (bindings.state.equipmentUi?.view === EQUIPMENT_SCREEN_VIEWS.roulette) {
      rouletteRenderer.draw();
    } else {
      inventoryRenderer.draw();
    }
    bindings.ctx.restore();
  }

  return {
    drawEquipmentScreen,
  };
}

import {
  EQUIPMENT_FILTER_ORDER,
  EQUIPMENT_SCREEN_VIEWS,
  EQUIPMENT_STYLES,
} from "../data/equipment.js";
import { getOwnedEquipmentForFilter } from "../core/equipmentProgress.js";
import { pointInRect } from "../render/drawUtils.js";
import {
  EQUIPMENT_INVENTORY_LAYOUT,
  EQUIPMENT_INVENTORY_PAGE_SIZE,
  EQUIPMENT_ROULETTE_LAYOUT,
  EQUIPMENT_STYLE_LAYOUT,
  getEquipmentFilterRects,
  getEquipmentInventoryPage,
  getEquipmentInventoryRects,
  getEquipmentPaginationRects,
} from "../ui/equipmentLayout.js";
import { clampEquipmentSelection } from "../ui/equipmentUiPrimitives.js";

export function createEquipmentInputRouter({
  state,
  actions,
  inventoryLayout = EQUIPMENT_INVENTORY_LAYOUT,
  rouletteLayout = EQUIPMENT_ROULETTE_LAYOUT,
  styleLayout = EQUIPMENT_STYLE_LAYOUT,
} = {}) {
  function handleKeyDown({ key, code, repeat = false } = {}) {
    if (repeat) return false;
    if (currentView() === EQUIPMENT_SCREEN_VIEWS.styles) {
      return handleStyleKeyDown(key, code);
    }
    if (currentView() === EQUIPMENT_SCREEN_VIEWS.roulette) {
      return handleRouletteKeyDown(key, code);
    }
    return handleInventoryKeyDown(key);
  }

  function handleInventoryKeyDown(key) {
    if (key === "Escape") {
      actions.backToMain?.();
      return true;
    }
    const normalized = String(key).toLowerCase();
    if (normalized === "b") {
      openStyles();
      return true;
    }
    if (normalized === "r") {
      actions.openRoulette?.();
      return true;
    }
    if (key === "ArrowLeft" || key === "ArrowRight") {
      cycleFilter(key === "ArrowLeft" ? -1 : 1);
      return true;
    }
    if (key === "ArrowUp" || key === "ArrowDown") {
      moveInventorySelection(key === "ArrowUp" ? -1 : 1);
      return true;
    }
    if (key === "PageUp" || key === "PageDown") {
      moveInventoryPage(key === "PageUp" ? -1 : 1);
      return true;
    }
    if (key === "Enter" || normalized === "e") {
      equipSelectedItem();
      return true;
    }
    return false;
  }

  function openStyles() {
    state.equipmentUi.view = EQUIPMENT_SCREEN_VIEWS.styles;
    state.equipmentUi.selectedStyleIndex = Math.max(0, EQUIPMENT_STYLES.findIndex(
      (style) => style.id === state.metaProgress?.equipment?.styleId,
    ));
    state.equipmentUi.message = { key: "", vars: {}, until: 0 };
  }

  function toggleStyle() {
    const index = clampEquipmentSelection(state.equipmentUi.selectedStyleIndex, EQUIPMENT_STYLES.length);
    const id = EQUIPMENT_STYLES[index].id;
    actions.setEquipmentStyle?.(id === state.metaProgress?.equipment?.styleId ? null : id);
  }

  function handleStyleKeyDown(key, code) {
    if (key === "Escape" || String(key).toLowerCase() === "b") {
      actions.backToInventory?.();
    } else if (key === "Enter" || key === " " || code === "Space") {
      toggleStyle();
    } else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(key)) {
      const count = EQUIPMENT_STYLES.length;
      const current = clampEquipmentSelection(state.equipmentUi.selectedStyleIndex, count);
      const direction = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1;
      state.equipmentUi.selectedStyleIndex = (current + direction + count) % count;
    } else if (/^[1-9]$/.test(key) && Number(key) <= EQUIPMENT_STYLES.length) {
      state.equipmentUi.selectedStyleIndex = Number(key) - 1;
    } else {
      return false;
    }
    return true;
  }

  function handleRouletteKeyDown(key, code) {
    if (key === "Escape") {
      actions.backToInventory?.();
      return true;
    }
    if (key === "Enter" || key === " " || code === "Space") {
      actions.draw?.();
      return true;
    }
    if (String(key).toLowerCase() === "u") {
      actions.upgrade?.();
      return true;
    }
    return false;
  }

  function handlePointerDown(x, y) {
    if (currentView() === EQUIPMENT_SCREEN_VIEWS.styles) {
      if (pointIn(styleLayout.backButton, x, y)) {
        actions.backToInventory?.();
      } else if (pointIn(styleLayout.applyButton, x, y)) {
        toggleStyle();
      } else {
        const index = styleLayout.cards.findIndex((rect) => pointIn(rect, x, y));
        if (index < 0) return false;
        state.equipmentUi.selectedStyleIndex = index;
      }
      return true;
    }
    if (currentView() === EQUIPMENT_SCREEN_VIEWS.roulette) {
      return handleRoulettePointerDown(x, y);
    }
    return handleInventoryPointerDown(x, y);
  }

  function handleInventoryPointerDown(x, y) {
    if (pointIn(inventoryLayout.styleButton, x, y)) {
      openStyles();
      return true;
    }
    if (pointIn(inventoryLayout.backButton, x, y)) {
      actions.backToMain?.();
      return true;
    }
    if (pointIn(inventoryLayout.rouletteButton, x, y)) {
      actions.openRoulette?.();
      return true;
    }
    const filterRect = getEquipmentFilterRects(inventoryLayout)
      .find((entry) => pointIn(entry, x, y));
    if (filterRect) {
      state.equipmentUi.filter = filterRect.filter;
      state.equipmentUi.selectedOwnedIndex = 0;
      return true;
    }
    const owned = filteredOwned();
    const page = currentInventoryPage(owned);
    const pagination = getEquipmentPaginationRects(inventoryLayout);
    if (page.pageCount > 1 && pointIn(pagination.previous, x, y)) {
      moveInventoryPage(-1);
      return true;
    }
    if (page.pageCount > 1 && pointIn(pagination.next, x, y)) {
      moveInventoryPage(1);
      return true;
    }
    const itemRect = getEquipmentInventoryRects(
      owned.length,
      inventoryLayout,
      page.pageIndex,
    )
      .find((entry) => pointIn(entry, x, y));
    if (itemRect) {
      state.equipmentUi.selectedOwnedIndex = itemRect.index;
      return true;
    }
    if (pointIn(inventoryLayout.equipButton, x, y)) {
      equipSelectedItem();
      return true;
    }
    return false;
  }

  function handleRoulettePointerDown(x, y) {
    if (pointIn(rouletteLayout.backButton, x, y)) {
      actions.backToInventory?.();
      return true;
    }
    if (pointIn(rouletteLayout.drawButton, x, y)) {
      actions.draw?.();
      return true;
    }
    if (pointIn(rouletteLayout.upgradeButton, x, y)) {
      actions.upgrade?.();
      return true;
    }
    return false;
  }

  function isInteractivePoint(x, y) {
    if (currentView() === EQUIPMENT_SCREEN_VIEWS.styles) {
      return [styleLayout.backButton, styleLayout.applyButton, ...styleLayout.cards]
        .some((rect) => pointIn(rect, x, y));
    }
    if (currentView() === EQUIPMENT_SCREEN_VIEWS.roulette) {
      return [
        rouletteLayout.backButton,
        rouletteLayout.drawButton,
        rouletteLayout.upgradeButton,
      ].some((rect) => pointIn(rect, x, y));
    }
    if ([
      inventoryLayout.backButton,
      inventoryLayout.styleButton,
      inventoryLayout.rouletteButton,
      inventoryLayout.equipButton,
      ...getEquipmentFilterRects(inventoryLayout),
    ].some((rect) => pointIn(rect, x, y))) {
      return true;
    }
    const owned = filteredOwned();
    const page = currentInventoryPage(owned);
    const pagination = getEquipmentPaginationRects(inventoryLayout);
    if (
      page.pageCount > 1
      && [pagination.previous, pagination.next].some((rect) => pointIn(rect, x, y))
    ) {
      return true;
    }
    return getEquipmentInventoryRects(
      owned.length,
      inventoryLayout,
      page.pageIndex,
    )
      .some((rect) => pointIn(rect, x, y));
  }

  function cycleFilter(direction) {
    const current = Math.max(0, EQUIPMENT_FILTER_ORDER.indexOf(currentFilter()));
    const next = (current + direction + EQUIPMENT_FILTER_ORDER.length)
      % EQUIPMENT_FILTER_ORDER.length;
    state.equipmentUi.filter = EQUIPMENT_FILTER_ORDER[next];
    state.equipmentUi.selectedOwnedIndex = 0;
  }

  function moveInventorySelection(direction) {
    const owned = filteredOwned();
    if (!owned.length) return;
    const current = clampEquipmentSelection(
      state.equipmentUi?.selectedOwnedIndex,
      owned.length,
    );
    state.equipmentUi.selectedOwnedIndex = (current + direction + owned.length)
      % owned.length;
  }

  function moveInventoryPage(direction) {
    const owned = filteredOwned();
    if (!owned.length) return;
    const current = currentInventoryPage(owned);
    const nextPage = (current.pageIndex + direction + current.pageCount)
      % current.pageCount;
    state.equipmentUi.selectedOwnedIndex = Math.min(
      owned.length - 1,
      nextPage * EQUIPMENT_INVENTORY_PAGE_SIZE,
    );
  }

  function equipSelectedItem() {
    const owned = filteredOwned();
    const index = clampEquipmentSelection(
      state.equipmentUi?.selectedOwnedIndex,
      owned.length,
    );
    const item = owned[index];
    if (item) actions.equip?.(item.id);
  }

  function filteredOwned() {
    return getOwnedEquipmentForFilter(
      state.metaProgress?.equipment,
      currentFilter(),
    );
  }

  function currentInventoryPage(owned = filteredOwned()) {
    return getEquipmentInventoryPage(
      state.equipmentUi?.selectedOwnedIndex,
      owned.length,
    );
  }

  function currentFilter() {
    return EQUIPMENT_FILTER_ORDER.includes(state.equipmentUi?.filter)
      ? state.equipmentUi.filter
      : "all";
  }

  function currentView() {
    return state.equipmentUi?.view || EQUIPMENT_SCREEN_VIEWS.inventory;
  }

  return {
    handleKeyDown,
    handlePointerDown,
    isInteractivePoint,
  };
}

function pointIn(rect, x, y) {
  return Boolean(rect) && pointInRect(x, y, rect.x, rect.y, rect.w, rect.h);
}

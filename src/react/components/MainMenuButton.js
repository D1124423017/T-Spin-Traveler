import React from "react";
import { createMainMenuLayout } from "../../ui/mainMenuLayout.js";

const h = React.createElement;

const BASE_WIDTH = 1280;
const BASE_HEIGHT = 720;
const layout = createMainMenuLayout();

function toPercent(value, base) {
  return `${(value / base * 100).toFixed(5)}%`;
}

function getButtonStyle(actionId) {
  const rect = layout.interactionRects[actionId] || layout.interactionRects.start;
  return {
    height: toPercent(rect.h, BASE_HEIGHT),
    left: toPercent(rect.x, BASE_WIDTH),
    top: toPercent(rect.y, BASE_HEIGHT),
    width: toPercent(rect.w, BASE_WIDTH),
  };
}

export default function MainMenuButton({
  action,
  dispatchIntent,
  frames = {},
  index = 0,
  selected = false,
} = {}) {
  const disabled = action?.enabled === false;

  const dispatch = (type) => {
    if (!action?.id || disabled) return;
    dispatchIntent?.({
      type,
      actionId: action.id,
      index,
    });
  };

  const handleKeyDown = (event) => {
    if (event.key !== "Enter" && event.key !== " " && event.code !== "Space") return;
    event.preventDefault();
    event.stopPropagation();
    dispatch("activateMenuAction");
  };
  const frameSrc = selected ? frames.primary : frames.secondary;

  return h("button", {
    type: "button",
    className: [
      "tst-main-menu-button",
      selected ? "is-selected" : "",
      disabled ? "is-disabled" : "",
      frameSrc ? "has-frame" : "no-frame",
    ].filter(Boolean).join(" "),
    "data-main-menu-action": action?.id || "",
    "data-main-menu-selected": selected ? "true" : "false",
    disabled,
    onClick: () => dispatch("activateMenuAction"),
    onFocus: () => dispatch("hoverMenuAction"),
    onPointerEnter: () => dispatch("hoverMenuAction"),
    onKeyDown: handleKeyDown,
    style: {
      "--menu-index": index,
      ...getButtonStyle(action?.id),
    },
    tabIndex: 0,
  },
    frameSrc && h("img", {
      alt: "",
      "aria-hidden": "true",
      className: "tst-main-menu-button-frame",
      draggable: false,
      src: frameSrc,
    }),
    h("span", { className: "tst-main-menu-button-inner" },
      h("span", { "aria-hidden": "true", className: "tst-main-menu-button-core" }, String(index + 1).padStart(2, "0")),
      h("span", { className: "tst-main-menu-button-label" }, action?.label || ""),
      action?.hint && h("span", { className: "tst-main-menu-button-hint" }, action.hint),
    ),
  );
}

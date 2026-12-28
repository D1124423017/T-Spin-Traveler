import { normalizeControlKey } from "./controlBindings.js";
import { pointInRect } from "../render/drawUtils.js";
import { TRIAL_MOVES } from "../tetris/trialBoard.js";
import { trialTargets } from "../ui/trialLayout.js";

export function getTrialKeys(action, getControlKeys) {
  if (action === "back") return ["escape"];
  if (TRIAL_MOVES.includes(action)) return getControlKeys(action).filter(key => key !== "escape");
  const key = { retry: "r", undo: "backspace", hint: "h", guide: "tab", mirror: "f" }[action];
  return key && ![...TRIAL_MOVES, "mute"].some(move => getControlKeys(move).includes(key)) ? [key] : [];
}

export function createTrialInputRouter({ trials, getControlKeys, setGameMode, playSfx, toggleMute }) {
  function trigger(action) {
    if (action === "back") {
      setGameMode("start");
      playSfx("uiCancel");
      return;
    }
    const sound = trials.act(action);
    if (sound) playSfx(sound);
  }

  function handleKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = normalizeControlKey(event.key);
    const { guide, position } = trials.trial;
    let action;
    if (key === "escape") action = guide ? "guide" : "back";
    else if (guide) {
      if (key === "tab" || key === "enter") action = "guide";
    } else if (position.result && key === "enter") action = "continue";
    else {
      action = TRIAL_MOVES.find(move => getControlKeys(move).includes(key));
      if (!action && getControlKeys("mute").includes(key)) {
        if (!event.repeat) toggleMute();
        event.preventDefault();
        return;
      }
      if (!action) action = { tab: "guide", backspace: "undo", h: "hint", r: "retry", f: "mirror" }[key];
      if (!action && /^[1-7]$/.test(key)) action = Number(key) - 1;
    }
    if (action == null) return;
    event.preventDefault();
    if (!event.repeat || action === "left" || action === "right") trigger(action);
  }

  function actionAt(x, y) {
    return trialTargets(trials.trial).find(([r]) => pointInRect(x, y, r.x, r.y, r.w, r.h))?.[1];
  }

  function handlePointerDown(x, y) {
    const action = actionAt(x, y);
    if (action != null) trigger(action);
  }
  return { handleKeyDown, handlePointerDown, actionAt };
}

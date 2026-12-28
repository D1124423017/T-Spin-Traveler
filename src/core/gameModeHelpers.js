import { clearHeldInput } from "../input/pieceHandling.js";

export function createGameModeSetter({
  state,
  setDomOverlayMode,
  setFeedbackMode,
} = {}) {
  return function setGameMode(mode) {
    if (state.mode === "playing" && mode !== "playing") clearHeldInput(state.input);
    state.mode = mode;
    setDomOverlayMode(mode);
    setFeedbackMode(mode);
    return mode;
  };
}

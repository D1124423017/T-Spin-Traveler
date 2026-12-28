import { RIFT_TRIALS } from "../data/riftTrials.js";
import { TRIAL_MOVES } from "../tetris/trialBoard.js";

const rect = (x, y, w, h) => ({ x, y, w, h });
export const TRIAL_LAYOUT = {
  back: rect(1042, 28, 194, 46),
  mirror: rect(215, 28, 168, 46),
  guide: rect(811, 28, 212, 46),
  closeGuide: rect(232, 606, 246, 40),
  stages: RIFT_TRIALS.map((_, i) => rect(44, 170 + i * 61, 312, 55)),
  action: rect(919, 533, 305, 54),
  retry: rect(925, 472, 139, 44),
  undo: rect(1074, 472, 144, 44),
  controls: TRIAL_MOVES.map((_, i) => rect(43 + i * 172, 625, 162, 68)),
};

export function trialTargets(trial) {
  const layout = TRIAL_LAYOUT;
  if (trial.guide) return [[layout.closeGuide, "guide"]];
  return [
    [layout.back, "back"], [layout.guide, "guide"],
    [layout.mirror, "mirror"],
    ...(trial.position.result ? [[layout.action, "continue"]] : trial.level.limit ? [] : [[layout.action, "hint"]]),
    [layout.retry, "retry"],
    ...(trial.canUndo ? [[layout.undo, "undo"]] : []),
    ...layout.stages.map((box, index) => [box, index]),
    ...(trial.position.result ? [] : layout.controls.map((box, index) => [box, TRIAL_MOVES[index]])),
  ];
}

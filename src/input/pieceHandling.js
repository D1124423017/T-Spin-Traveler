// Only skip empty headroom after the original spawn check. If the stack is
// high, keep the whole hidden area available for moving around the pile.
export function enterBoard(state, hidden, wall) {
  state.dropTimer = 0;
  state.lockTimer = null;
  state.input.softDropTimer = 0;
  for (let y = 0; y < hidden + 3; y++) {
    if (state.board[y]?.some(cell => cell && cell !== wall)) return;
  }
  state.active.y = hidden - state.active.shape.findIndex(row => row.some(Boolean));
}

export function clearHeldInput(input) {
  if (!input) return;
  input.left = input.right = input.softDrop = false;
  input.horizontalDir = input.das = input.arr = input.softDropTimer = 0;
}

export function createPieceHandling({ state, move, playSfx, isBattleCountdownActive }) {
  const input = state.input;

  function tap(dir) {
    playSfx(move(dir, 0) ? "move" : "invalidMove");
  }

  function pressHorizontal(dir) {
    input[dir < 0 ? "left" : "right"] = true;
    if (input.horizontalDir === dir) return;
    input.horizontalDir = dir;
    input.das = input.arr = 0;
    if (!isBattleCountdownActive()) tap(dir);
  }

  function releaseHorizontal(dir) {
    input[dir < 0 ? "left" : "right"] = false;
    const fallback = input.right ? 1 : input.left ? -1 : 0;
    if (input.horizontalDir === fallback) return;
    input.horizontalDir = fallback;
    input.das = input.arr = 0;
    if (fallback && state.mode === "playing" && !isBattleCountdownActive()) move(fallback, 0);
  }

  function startHeldInput() {
    input.das = input.arr = input.softDropTimer = 0;
    if (input.horizontalDir) tap(input.horizontalDir);
    if (input.softDrop) move(0, 1);
  }

  function updateHorizontalInput(dt) {
    const dir = input.horizontalDir;
    if (!dir) return;
    const { das, arr } = state.tuning;
    const before = input.das;
    input.das = Math.min(das, before + dt);
    if (input.das < das) return;
    if (arr <= 0) {
      // A charged instant shift remains charged through a spawn or hold.
      while (move(dir, 0)) {}
      return;
    }
    // The first repeat is due at DAS, independent of the rendering rate.
    // Only elapsed time *after* that crossing goes toward the next repeat.
    if (before < das) {
      input.arr = before + dt - das;
      if (!move(dir, 0)) { input.arr = 0; return; }
    } else {
      input.arr += dt;
    }
    while (input.arr >= arr) {
      input.arr -= arr;
      if (!move(dir, 0)) { input.arr = 0; break; }
    }
  }

  function updateSoftDrop(dt) {
    const interval = Math.max(1, state.tuning.softDrop);
    input.softDropTimer += dt;
    let moved = false;
    while (input.softDropTimer >= interval) {
      input.softDropTimer -= interval;
      if (!move(0, 1)) { input.softDropTimer = 0; break; }
      moved = true;
    }
    if (moved) playSfx("softDrop");
  }

  return { pressHorizontal, releaseHorizontal, startHeldInput, updateHorizontalInput, updateSoftDrop };
}

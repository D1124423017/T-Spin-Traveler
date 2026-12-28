import { clearFullLines, collides, makeBoard } from "./board.js";
import { createPiece, get180Kicks, I_KICKS, JLSTZ_KICKS, rotateMatrix } from "./pieces.js";
import { detectSpin } from "./spinDetection.js";

export const TRIAL_SIZE = { cols: 10, rows: 11, hidden: 0 };
export const TRIAL_MOVES = ["left", "right", "rotateCW", "rotateCCW", "rotate180", "softDrop", "hardDrop"];

export function startTrialBoard(level) {
  const board = makeBoard(TRIAL_SIZE);
  board.splice(board.length - level.rows.length, level.rows.length,
    ...level.rows.map(row => [...row].map(cell => cell === "#" ? "G" : null)));
  return { board, piece: createPiece(level.pieces[0], { y: 0 }), step: 0, moves: 0 };
}

// The fixed challenges use eleven rows. An isolated daily rehearsal uses the
// full visible stack. Every collision, spin test and clear must use the same floor.
const dimensions = board => board.length === TRIAL_SIZE.rows ? TRIAL_SIZE : { ...TRIAL_SIZE, rows: board.length };

export function landing(board, piece) {
  let y = piece.y;
  while (!collides(board, piece, piece.x, y + 1, piece.shape, dimensions(board))) y++;
  return { ...piece, y };
}

// Match battle rotation offsets. The 180-degree table uses screen coordinates.
function rotated(board, piece, action) {
  if (piece.type === "O") return null;
  const turn = action === "rotate180" ? 2 : action === "rotateCW" ? 1 : -1;
  const rotation = (piece.rotation + turn + 4) % 4;
  const table = piece.type === "I" ? I_KICKS : JLSTZ_KICKS;
  const kicks = turn === 2 ? get180Kicks(piece.type) : table[`${piece.rotation}>${rotation}`];
  const shape = turn === 2 ? rotateMatrix(rotateMatrix(piece.shape, 1), 1) : rotateMatrix(piece.shape, turn);
  for (const [index, [dx, dy]] of kicks.entries()) {
    const x = piece.x + dx;
    const y = piece.y + (turn === 2 ? dy : -dy);
    if (y < 0 || collides(board, piece, x, y, shape, dimensions(board))) continue;
    return {
      ...piece, x, y, rotation, shape,
      lastKickIndex: index,
      lastRotationKind: turn === 2 ? "180" : turn === 1 ? "cw" : "ccw",
    };
  }
  return null;
}

function shifted(board, piece, action) {
  if (action.startsWith("rotate")) return rotated(board, piece, action);
  // A practice soft drop goes to the floor without locking. A hard drop keeps spin eligibility.
  const next = action === "softDrop" ? landing(board, piece)
    : { ...piece, x: piece.x + (action === "left" ? -1 : 1) };
  if ((next.x === piece.x && next.y === piece.y)
    || collides(board, next, next.x, next.y, next.shape, dimensions(board))) return null;
  return { ...next, lastRotationKind: null, lastKickIndex: null };
}

function lock(level, position) {
  const { board, step, moves } = position;
  const piece = landing(board, position.piece);
  const spin = detectSpin({
    ...dimensions(board), board, piece,
    lastMoveWasRotate: Boolean(piece.lastRotationKind),
    lastRotationKind: piece.lastRotationKind, lastKickIndex: piece.lastKickIndex,
  });
  const merged = board.map(row => row.slice());
  piece.shape.forEach((row, r) => row.forEach((cell, c) => {
    if (cell) merged[piece.y + r][piece.x + c] = piece.type;
  }));
  const { board: clearedBoard, lines, cleared, perfect } = clearFullLines(merged, dimensions(board));
  const goal = level.goals[step];
  const passed = (goal.lines == null || goal.lines === cleared)
    && (goal.spin === true ? Boolean(spin) : !goal.spin || goal.spin === spin)
    && (!goal.perfect || perfect)
    && (!goal.cells || goal.cells.every(index => merged[Math.floor(index / 10)][index % 10] === piece.type));
  const next = level.pieces[step + 1];
  const last = { piece, merged, lines, cleared, spin, perfect };
  if (!passed || !next) {
    return { board: clearedBoard, step, moves: moves + 1, last, result: passed ? "won" : "miss" };
  }
  return { board: clearedBoard, piece: createPiece(next, { y: 0 }), step: step + 1, moves: moves + 1, last };
}

export function applyTrialMove(level, position, action) {
  if (position.result || !TRIAL_MOVES.includes(action)) return position;
  if (action === "hardDrop") return lock(level, position);
  const piece = shifted(position.board, position.piece, action);
  return piece ? { ...position, moves: position.moves + 1, piece } : position;
}

// Search legal moves from the actual position, including the next piece on two-piece boards.
// Rotation history matters even when two routes reach the same square.
export function findTrialRoute(level, position, actions = TRIAL_MOVES) {
  if (position.result || !actions.includes("hardDrop")) return null;
  const queue = [{ position, path: [] }];
  const seen = new Set();
  const continuations = new Map();
  const moves = actions.filter(action => action !== "hardDrop");
  for (let i = 0; i < queue.length; i++) {
    const { position: current, path } = queue[i];
    const p = current.piece;
    const key = [p.x, p.y, p.rotation, p.lastRotationKind, p.lastKickIndex > 0].join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    const dropped = lock(level, current);
    if (dropped.result === "won") return [...path, "hardDrop"];
    if (!dropped.result && canFinish(level, dropped)) {
      const boardKey = dropped.board.map(row => row.map(cell => cell || ".").join("")).join("/");
      if (!continuations.has(boardKey)) continuations.set(boardKey, findTrialRoute(level, dropped, actions));
      const route = continuations.get(boardKey);
      if (route) return [...path, "hardDrop", ...route];
    }
    for (const action of moves) {
      const next = applyTrialMove(level, current, action);
      if (next !== current) queue.push({ position: next, path: [...path, action] });
    }
  }
  return null;
}

function canFinish(level, { board, step }) {
  if (!level.goals[step].perfect) return true;
  // Every occupied row must disappear. A misplaced first piece can leave too many holes.
  const holes = board.reduce((sum, row) => sum + (row.some(Boolean) ? row.filter(cell => !cell).length : 0), 0);
  return holes <= 4 * (level.pieces.length - step);
}

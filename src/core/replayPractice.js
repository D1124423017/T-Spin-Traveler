import { canSpawnPiece } from "../tetris/board.js";
import { createPiece } from "../tetris/pieces.js";
import { applyTrialMove, findTrialRoute, landing } from "../tetris/trialBoard.js";

const SIZE = Object.freeze({ rows: 20, cols: 10, hidden: 0 });
const indexes = piece => {
  const cells = [];
  for (const [y, row] of piece.shape.entries()) {
    for (const [x, bit] of row.entries()) {
      if (bit) cells.push((piece.y + y) * SIZE.cols + piece.x + x);
    }
  }
  return cells;
};

// Isolate a single visible landing, with no clocks, bag, score or storage.
// Uppercase tiles belong to the existing stack, lowercase to this hand.
// If any cell fell above the recorded area we cannot faithfully rebuild it.
export function practiceStart(frame) {
  if (!frame || frame.last || !/^[IJLOSTZ]$/.test(frame.type) || frame.board?.length !== 200) return null;
  const target = [];
  const flat = Array.from(frame.board, (cell, index) => {
    if (cell === frame.type.toLowerCase()) {
      target.push(index);
      return null;
    }
    return cell === "." ? null : cell;
  });
  if (target.length !== 4 || flat.some(cell => cell && !/^[IJLOSTZUG]$/.test(cell))) return null;
  const board = Array.from({ length: SIZE.rows }, (_, y) => flat.slice(y * 10, y * 10 + 10));
  const piece = createPiece(frame.type, { y: 0 });
  piece.x = Math.floor((SIZE.cols - piece.shape.length) / 2);
  if (!canSpawnPiece(board, piece, SIZE)) return null;
  const goal = { lines: frame.lines, spin: frame.spin, cells: target };
  const level = { pieces: [frame.type], goals: [goal] };
  const position = { board, piece, step: 0, moves: 0 };
  return { frame, target, level, position, initial: position, hints: false };
}

export function practiceMove(session, action) {
  if (action === "retry") return { ...session, position: session.initial };
  if (action === "hint") return { ...session, hints: !session.hints };
  const position = applyTrialMove(session.level, session.position, action);
  return position === session.position ? session : { ...session, position };
}

export function practicePath({ level, position }) {
  return findTrialRoute(level, position);
}

export function practicePicture({ target, position }) {
  const locked = position.last;
  const board = (locked?.merged || position.board).flat().map(cell => cell || ".");
  const piece = locked?.piece || position.piece;
  for (const cell of indexes(piece)) board[cell] = piece.type.toLowerCase();
  return {
    board: board.join(""), last: !locked,
    ghost: locked ? [] : indexes(landing(position.board, piece)),
    target: locked ? [] : target,
  };
}

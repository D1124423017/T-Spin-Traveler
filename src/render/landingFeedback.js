// Cache the four contact cells, never a reference to the live falling piece.
// Placement and the next spawn stay synchronous even on a very fast stack.
export function landingStamp(cells, fromY, cleared, color, now) {
  const columns = new Map();
  for (const cell of cells) {
    const previous = columns.get(cell.x);
    const end = cell.y + 1;
    const start = fromY === null ? end : cell.y - Math.max(0, cell.boardY - cell.row - fromY);
    columns.set(cell.x, { x: cell.x, start: Math.max(0, Math.min(start, previous?.start ?? start)),
      end: Math.max(end, previous?.end ?? 0) });
  }
  return { cells, columns: [...columns.values()], cleared, color, time: now, hard: fromY !== null };
}

export function drawLandingFeedback(ctx, stamp, size, now, reduced) {
  const age = now - stamp.time;
  const life = 1 - Math.max(0, age) / (stamp.hard ? 144 : 98);
  if (life <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  if (!reduced && stamp.hard && age < 105) {
    const strength = 1 - Math.max(0, age) / 105;
    for (const lane of stamp.columns) {
      const x = lane.x * size;
      const bottom = lane.end * size;
      const length = Math.min(9, lane.end - lane.start) * size * strength;
      if (length < size) continue;
      const gradient = ctx.createLinearGradient(0, bottom - length, 0, bottom);
      gradient.addColorStop(0, "transparent");
      gradient.addColorStop(.86, stamp.color);
      gradient.addColorStop(1, "#fff1bf");
      ctx.fillStyle = gradient;
      ctx.globalAlpha = .28 * strength;
      ctx.fillRect(x + 2, bottom - length, size - 4, length);
      ctx.globalAlpha = .58 * strength;
      ctx.fillRect(x + 2, bottom - length, 1.4, length);
    }
  }
  ctx.fillStyle = "#fff3d6";
  ctx.globalAlpha = (reduced ? .13 : .48) * life ** 2;
  if (!stamp.cleared) {
    for (const cell of stamp.cells) ctx.fillRect(cell.x * size + 1, cell.y * size + 1, size - 2, size - 2);
  }
  ctx.globalAlpha = life * (reduced ? .35 : .93);
  for (const lane of stamp.columns) {
    ctx.fillRect(lane.x * size, lane.end * size - 3, size, 2.5);
  }
  ctx.restore();
}

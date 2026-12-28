import { drawLandingFeedback, landingStamp } from "./landingFeedback.js";

export function getTopBufferLayout(hiddenRows, tileSize, cols = 0) {
  const h = hiddenRows * tileSize;
  return { x: 0, y: -h, w: cols * tileSize, h, rowH: tileSize };
}

// A high stack needs the full spawn buffer. When the entire active piece is
// above the field, show its orientation and column in the gap under the HUD.
export function getEntryGuide(piece, hidden, tileSize) {
  if (!piece || piece.y >= hidden) return [];
  const cells = [];
  for (let row = 0; row < piece.shape.length; row++) {
    for (let col = 0; col < piece.shape[row].length; col++) {
      if (!piece.shape[row][col]) continue;
      if (piece.y + row >= hidden) return [];
      cells.push({ col, row });
    }
  }
  if (!cells.length) return [];
  const left = Math.min(...cells.map(cell => cell.col));
  const right = Math.max(...cells.map(cell => cell.col));
  const top = cells[0].row, bottom = cells[cells.length - 1].row;
  const size = Math.min(10, Math.floor(18 / (bottom - top + 1)));
  const center = (piece.x + (left + right + 1) / 2) * tileSize;
  return cells.map(({ col, row }) => ({
    x: Math.round(center + (col - (left + right + 1) / 2) * size),
    y: -2 - (bottom - row + 1) * size,
    size,
  }));
}

export function getGhostPiece(active, mode, collides) {
  if (!active || mode !== "playing") return null;
  const ghost = {
    ...active,
    shape: active.shape,
  };
  while (!collides(ghost, ghost.x, ghost.y + 1, ghost.shape)) ghost.y += 1;
  return ghost;
}

export function createBattleBoardRenderer({
  ctx,
  state,
  boardX,
  boardY,
  cols,
  rows,
  hiddenRows,
  tileSize,
  colors,
  tiles,
  ultimateWall,
  ultimateDurationMs,
  uiLayout,
  roundedRect,
  canvasFont,
  label,
  t,
  collides,
  getUltimateWellRange,
  getVisiblePieceCells,
  getUltimateTimerRatio,
  getUltimateCountdownSeconds,
  shouldShowUltimateCountdownWarning,
  prefersReducedMotion = () => false,
  now = () => performance.now(),
}) {
  const faces = new Map(Object.entries(colors || {}).map(([id, color]) => [color, tiles?.[id]]));
  let landing;

  function markLanding(piece, fromY, cleared) {
    const cells = getVisiblePieceCells(piece, { cols, rows, hidden: hiddenRows });
    landing = landingStamp(cells, fromY, cleared, colors[piece.type], now());
  }

  function drawBoard() {
    ctx.save();
    ctx.translate(boardX, boardY);
    ctx.fillStyle = "rgba(5,14,25,.79)";
    ctx.fillRect(-3, -3, cols * tileSize + 6, rows * tileSize + 6);
    ctx.fillStyle = "rgba(238,211,169,0.09)";
    for (let x = 0; x <= cols; x += 1) ctx.fillRect(x * tileSize, 0, 1, rows * tileSize);
    for (let y = 0; y <= rows; y += 1) ctx.fillRect(0, y * tileSize, cols * tileSize, 1);
    drawUltimateWellMask();

    drawHiddenBoardCells();
    for (let y = hiddenRows; y < rows + hiddenRows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const type = state.board[y][x];
        if (type === ultimateWall) continue;
        if (type) drawBlock(x * tileSize, (y - hiddenRows) * tileSize, colors[type]);
      }
    }

    if (landing) {
      const stamp = now();
      if (stamp - landing.time > 144 || state.mode !== "playing" || state.countdownMs) landing = null;
      else drawLandingFeedback(ctx, landing, tileSize, stamp, prefersReducedMotion());
    }
    const ghost = getGhostPiece(state.active, state.mode, collides);
    if (ghost) drawPiece(ghost, true);
    if (state.active) drawPiece(state.active, false);
    if (state.mode === "playing" && state.active?.y < hiddenRows) {
      for (const cell of getEntryGuide(state.active, hiddenRows, tileSize)) {
        drawBlock(cell.x, cell.y, colors[state.active.type], false, cell.size);
      }
    }

    for (const flash of state.lineFlash) {
      const y = (flash.y - hiddenRows) * tileSize;
      if (y < 0) continue;
      ctx.fillStyle = `rgba(245, 236, 190, ${Math.min(0.32, flash.life / 620)})`;
      const well = getUltimateWellRange();
      const flashX = state.ultimateActive ? well.start * tileSize : 0;
      const flashW = state.ultimateActive ? well.width * tileSize : cols * tileSize;
      ctx.fillRect(flashX, y, flashW, tileSize);
      const strength = Math.min(1, flash.life / 190);
      ctx.fillStyle = "rgba(255, 246, 197," + (.84 * strength ** 2) + ")";
      ctx.fillRect(flashX, y + tileSize * .5 - 2 * strength, flashW, 4 * strength);
    }
    ctx.restore();
    drawUltimateTimerUi();
    drawIncomingGarbageMeter();
  }

  function drawHiddenBoardCells() {
    const layout = getTopBufferLayout(hiddenRows, tileSize, cols);
    ctx.save();
    ctx.globalAlpha = 0.62;
    for (let y = 0; y < hiddenRows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const type = state.board[y]?.[x];
        if (!type || type === ultimateWall) continue;
        drawBlock(x * tileSize, layout.y + y * tileSize, colors[type]);
      }
    }
    ctx.restore();
  }

  function drawUltimateWellMask() {
    if (!state.ultimateActive) return;
    const well = getUltimateWellRange();
    const wellX = well.start * tileSize;
    const wellW = well.width * tileSize;
    const leftW = wellX;
    const rightX = wellX + wellW;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, cols * tileSize, rows * tileSize);
    ctx.clip();
    ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
    ctx.fillRect(0, 0, leftW, rows * tileSize);
    ctx.fillRect(rightX, 0, cols * tileSize - rightX, rows * tileSize);
    const pulse = 0.55 + Math.sin(performance.now() * 0.008) * 0.18;
    ctx.strokeStyle = `rgba(255, 190, 95, ${pulse})`;
    ctx.lineWidth = 3;
    roundedRect(wellX - 4, -5, wellW + 8, rows * tileSize + 10, 4, false, true);
    ctx.strokeStyle = "rgba(223, 243, 255, 0.64)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(wellX, 0);
    ctx.lineTo(wellX, rows * tileSize);
    ctx.moveTo(wellX + wellW, 0);
    ctx.lineTo(wellX + wellW, rows * tileSize);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 190, 95, 0.12)";
    ctx.fillRect(wellX, 0, wellW, rows * tileSize);
    ctx.restore();
  }

  function drawUltimateTimerUi() {
    const meter = uiLayout.ultimateMeter;
    if (!state.ultimateActive || !meter?.w) return;
    const remaining = Math.max(0, state.ultimateTimer);
    const ratio = getUltimateTimerRatio(true, remaining, state.ultimateTimerMax || ultimateDurationMs);
    const secondsText = `${getUltimateCountdownSeconds(remaining)}s`;
    const warning = shouldShowUltimateCountdownWarning(true, remaining);
    const accent = warning ? "#ff967b" : "#edcb88";
    const barW = meter.w - 18;
    ctx.save();
    ctx.translate(boardX + meter.x, boardY + meter.y);
    ctx.fillStyle = "rgba(8, 19, 32, 0.95)";
    ctx.strokeStyle = accent;
    ctx.lineWidth = warning ? 1.8 + 0.5 * Math.cos(remaining * 0.012) : 1;
    roundedRect(0, 0, meter.w, meter.h, 4, true, true);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = canvasFont("900", 11, "4-WIDE", true);
    ctx.fillStyle = accent;
    ctx.fillText("4-WIDE", meter.w / 2, 18, meter.w - 8);
    ctx.font = canvasFont("900", warning ? 32 : 27, secondsText, true);
    ctx.fillStyle = warning ? "#ffb297" : "#fff0ce";
    ctx.fillText(secondsText, meter.w / 2, 46, meter.w - 8);

    ctx.fillStyle = "#344351";
    ctx.fillRect(9, 69, barW, 5);
    ctx.fillStyle = warning ? accent : "#85e4d1";
    ctx.fillRect(9, 69, barW * ratio, 5);
    ctx.restore();
  }

  function drawIncomingGarbageMeter() {
    if (!state.pendingGarbage) return;
    const x = boardX - 46;
    const y = boardY;
    const maxRows = 10;
    ctx.save();
    label(
      `${t("incomingShort").toUpperCase()} ${state.pendingGarbage}`,
      x - 20,
      y - 12,
      12,
      "#ffd5b6",
    );
    ctx.fillStyle = "rgba(5, 8, 12, 0.55)";
    roundedRect(x, y + 128, 16, rows * tileSize - 128, 6, true, false);
    ctx.strokeStyle = "rgba(238,244,252,0.16)";
    roundedRect(x, y + 128, 16, rows * tileSize - 128, 6, false, true);
    const visible = Math.min(maxRows, state.pendingGarbage);
    for (let i = 0; i < visible; i += 1) {
      const by = y + rows * tileSize - 19 - i * 18;
      ctx.fillStyle = i < 3 ? "#c9d4da" : "#ff7782";
      roundedRect(x + 3, by, 10, 13, 3, true, false);
    }
    if (state.pendingGarbage > maxRows) {
      label(`+${state.pendingGarbage - maxRows}`, x - 3, y + rows * tileSize - 194, 12, "#ff7782");
    }
    ctx.restore();
  }

  function drawPiece(piece, ghost) {
    const constrainToUltimateWell = Boolean(state.ultimateActive);
    const well = getUltimateWellRange();
    const cells = getVisiblePieceCells(piece, {
      cols,
      rows,
      hidden: hiddenRows,
      minCol: constrainToUltimateWell ? well.start : 0,
      maxCol: constrainToUltimateWell ? well.end : cols,
    });
    for (const cell of cells) {
      drawBlock(
        cell.x * tileSize,
        cell.y * tileSize,
        colors[piece.type],
        ghost,
      );
    }
  }

  function drawBlock(x, y, color, ghost = false, size = tileSize) {
    ctx.save();
    const face = ghost ? tiles?.ivory : faces.get(color);
    if (face?.naturalWidth && face.complete) {
      if (ghost) ctx.globalAlpha *= 0.32;
      ctx.drawImage(face, x + 0.5, y + 0.5, size - 1, size - 1);
      if (ghost) {
        ctx.fillStyle = color;
        ctx.globalAlpha = .19;
        ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
        ctx.globalAlpha = .96;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.65;
        roundedRect(x + 1.75, y + 1.75, size - 3.5, size - 3.5, 2, false, true);
      }
      ctx.restore();
      return;
    }
    if (ghost) ctx.globalAlpha *= .4;
    ctx.fillStyle = color;
    roundedRect(x + 2, y + 2, size - 4, size - 4, 4, true, false);
    ctx.strokeStyle = ghost ? "rgba(232,240,255,0.32)" : "rgba(7,10,16,0.62)";
    ctx.lineWidth = 2;
    roundedRect(x + 2, y + 2, size - 4, size - 4, 4, false, true);
    if (!ghost) {
      ctx.fillStyle = "rgba(255,255,255,0.2)";
      ctx.fillRect(x + 6, y + 5, size - 12, 2);
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.fillRect(x + 5, y + size - 8, size - 10, 3);
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + size - 7);
      ctx.lineTo(x + size - 7, y + 8);
      ctx.stroke();
      if (color === colors.G) {
        ctx.strokeStyle = "rgba(229,235,240,0.22)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 9, y + 10);
        ctx.lineTo(x + 14, y + 17);
        ctx.lineTo(x + 11, y + 24);
        ctx.moveTo(x + size - 10, y + 9);
        ctx.lineTo(x + size - 17, y + 16);
        ctx.lineTo(x + size - 12, y + 25);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  return {
    drawBlock,
    drawBoard,
    markLanding,
  };
}

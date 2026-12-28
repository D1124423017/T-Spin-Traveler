// An illustrated record of each landing, not a second game simulation. Timing,
// equipment, random streams and scores never run again in the viewer.
export const REPLAY_KEY = "tspinTraveler.dailyReplays.v1";
export const REPLAY_LIMIT = 240;
const MAX_CHARACTERS = 400000;
const tapes = new WeakMap();
const tile = /^[IJLOSTZGU]$/;
const boardPattern = /^[.IJLOSTZGUijlostz]*$/;
const regions = ["egypt", "atlantis", "maya"];
const value = n => Number.isSafeInteger(n) && n >= 0 && n <= 1e9;

function snapshot(state, piece, spin) {
  const start = state.board.length - 20;
  const rows = state.board.slice(start).map(row => row.map(cell => tile.test(cell) ? cell : "."));
  if (piece) {
    for (const [dy, row] of piece.shape.entries()) {
      const target = rows[piece.y + dy - start];
      if (!target) continue;
      for (const [dx, filled] of row.entries()) {
        const x = piece.x + dx;
        if (filled && target[x] === piece.type) target[x] = piece.type.toLowerCase();
      }
    }
  }
  const grid = rows.map(row => row.join("")).join("").replace(/^\.+/, "");
  return {
    grid, type: piece?.type || "", spin: Boolean(spin),
    lines: piece ? rows.filter(row => !row.includes(".")).length : 0,
    hp: state.playerHp, guard: state.guard, foe: state.enemyHp,
    breaks: state.wardBreaks, phase: state.bossEncounter?.phase || state.lastBossPhase || 1,
    turns: state.enemyCountdown,
  };
}

// Called just after the piece joins the stack, before full rows disappear.
export function recordDailyLanding(state, piece, spin) {
  const run = state.expedition;
  if (!run?.daily) return;
  let frames = tapes.get(run);
  if (!frames) {
    frames = [];
    tapes.set(run, frames);
  }
  frames.push(snapshot(state, piece, spin));
  if (frames.length > REPLAY_LIMIT) frames.shift();
}

export function completeDailyReplay(state, row) {
  const run = state.expedition;
  const frames = tapes.get(run);
  if (!frames?.length || !run?.daily) return null;
  tapes.delete(run);
  return {
    region: run.region, row, maxHp: state.enemyMaxHp,
    frames: [...frames, snapshot(state, null, false)],
  };
}

function validFrame(frame) {
  return frame && typeof frame.grid === "string" && frame.grid.length <= 200
    && boardPattern.test(frame.grid) && typeof frame.type === "string" && /^[IJLOSTZ]?$/.test(frame.type)
    && typeof frame.spin === "boolean" && value(frame.hp) && value(frame.foe) && value(frame.guard)
    && value(frame.turns) && value(frame.breaks) && value(frame.lines) && frame.lines <= 4
    && value(frame.phase) && frame.phase >= 1 && frame.phase <= 4;
}

function validReplay(clip) {
  return clip && regions.includes(clip.region) && value(clip.maxHp) && clip.maxHp > 0 && clip.row
    && typeof clip.row.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(clip.row.day)
    && value(clip.row.pieces) && value(clip.row.score) && typeof clip.row.name === "string"
    && typeof clip.row.victory === "boolean" && Array.isArray(clip.frames)
    && clip.frames.length >= 2 && clip.frames.length <= REPLAY_LIMIT + 1
    && clip.frames.length <= clip.row.pieces + 1 && clip.frames.every(validFrame)
    && clip.frames.at(-1).type === "";
}

export function replayMoment(clip, index) {
  const frames = clip.frames;
  const last = index === frames.length - 1;
  const frame = frames[index];
  const move = clip.row.pieces - (frames.length - 1) + index + (last ? 0 : 1);
  const after = frames[index + 1];
  const previous = frames[index - 1];
  return {
    ...frame, move, last, board: frame.grid.padStart(200, "."),
    broken: Boolean(after && after.breaks > frame.breaks),
    hurt: previous ? Math.max(0, previous.hp - frame.hp) : 0,
    shifted: Boolean(previous && previous.phase !== frame.phase),
  };
}

export function findReplayEvent(clip, current, step) {
  step = step < 0 ? -1 : 1;
  const end = clip.frames.length - 1;
  for (let i = current + step; i > 0 && i < end; i += step) {
    const f = replayMoment(clip, i);
    if (f.lines || f.broken || f.hurt || f.shifted) return i;
  }
  return step > 0 ? end : 0;
}

// Keep at most one local best per day. The optional archive is independent of
// the score journal. A quota failure must never cost the player their results.
export function createReplayArchive(storage = () => window.localStorage) {
  let clips = [];
  let writable = true;

  function load() {
    if (!writable) return;
    try {
      const raw = storage().getItem(REPLAY_KEY);
      if (!raw) { clips = []; return; }
      const data = JSON.parse(raw);
      if (data?.version !== 1 || !Array.isArray(data.clips) || !data.clips.every(validReplay)) {
        writable = false;
        return;
      }
      clips = data.clips;
    } catch {
      writable = false;
    }
  }

  function best(row) {
    if (!row) return null;
    load();
    // After a reset or a write failure, never associate an old replay with a different result.
    return clips.find(clip => ["day", "name", "score", "pieces", "hp", "damage", "victory", "breaks"]
      .every(key => clip.row[key] === row[key])) || null;
  }

  function remember(clip, rank) {
    if (rank !== 1 || !validReplay(clip)) return false;
    load();
    clips = [clip, ...clips.filter(c => c.row.day !== clip.row.day)]
      .sort((a, b) => b.row.day.localeCompare(a.row.day)).slice(0, 30);
    if (!writable) return false;
    try {
      let text = JSON.stringify({ version: 1, clips });
      while (text.length > MAX_CHARACTERS && clips.length > 1) {
        clips.pop();
        text = JSON.stringify({ version: 1, clips });
      }
      storage().setItem(REPLAY_KEY, text);
      return clips.includes(clip);
    } catch {
      writable = false;
      return false;
    }
  }

  return { best, remember };
}

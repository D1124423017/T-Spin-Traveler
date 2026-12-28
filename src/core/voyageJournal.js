import { CHAPTERS, LAST_TABLE, ORIGINAL_SITES } from "../data/expeditions.js";
import { EQUIPMENT_STYLES } from "../data/equipment.js";
import { localDay } from "./expedition.js";

export const JOURNAL_KEY = "tspinTraveler.voyages.v1";
export const ACHIEVEMENTS = Object.freeze([
  { id: "first", goal: 1, stat: "kills" },
  { id: "breach", goal: 3, stat: "breaks" },
  { id: "combo", goal: 4, stat: "combo" },
  { id: "spin", goal: 5, stat: "spins" },
  { id: "secret", goal: 1, stat: "secrets" },
  { id: "atlas", goal: 3, stat: "chapters" },
  { id: "daily", goal: 1, stat: "dailyWins" },
  { id: "style", goal: 3, stat: "styles" },
  { id: "master", goal: 3, stat: "originalRooms" },
  { id: "dealerWin", goal: 1, stat: "dealer" },
  { id: "allSites", goal: CHAPTERS.length, stat: "chapters" },
  { id: "allRooms", goal: CHAPTERS.length, stat: "rooms" },
]);
const categories = [...CHAPTERS.map(c => c.id), "endless", LAST_TABLE.id];
const validDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s)
  && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const count = n => Number.isFinite(n) ? Math.min(999999999, Math.max(0, Math.floor(n))) : 0;
const distinct = (list, allowed) => allowed.filter(k => Array.isArray(list) && list.includes(k));
const byScore = (a, b) => b.score - a.score || a.pieces - b.pieces || b.hp - a.hp;

export function playerName(input) {
  const plain = String(input || "").normalize("NFC").replace(/[\p{Cc}\p{Cf}<>]/gu, "").trim();
  return [...plain].slice(0, 12).join("") || "NOA";
}

function normalizeRow(row) {
  return {
    name: playerName(row.name), day: row.day, victory: row.victory === true,
    score: count(row.score), pieces: count(row.pieces), hp: count(row.hp), wave: count(row.wave),
    damage: count(row.damage), combo: count(row.combo), breaks: count(row.breaks),
  };
}

function trimBoards(boards) {
  const days = Object.keys(boards).filter(validDate).sort().reverse().slice(0, 30);
  return Object.fromEntries([...categories, ...days]
    .filter(id => Array.isArray(boards[id]))
    .map(id => [id, boards[id].filter(row => row && validDate(row.day))
      .map(normalizeRow).sort(byScore).slice(0, 10)]));
}

export function normalizeJournal(data = {}) {
  const chapters = CHAPTERS.map(c => c.id);
  return {
    version: 1,
    name: playerName(data?.name),
    wins: distinct(data?.wins, [...chapters, LAST_TABLE.id]),
    rooms: distinct(data?.rooms, chapters),
    styles: distinct(data?.styles, EQUIPMENT_STYLES.map(style => style.id)),
    totals: Object.fromEntries(["kills", "breaks", "combo", "spins", "secrets", "dailyWins"]
      .map(k => [k, count(data?.totals?.[k])])),
    earned: Object.fromEntries(ACHIEVEMENTS.filter(a => validDate(data?.earned?.[a.id]))
      .map(a => [a.id, data.earned[a.id]])),
    boards: trimBoards(data?.boards || {}),
  };
}

export function achievementStatus(journal) {
  const stats = {
    ...journal.totals,
    chapters: CHAPTERS.filter(c => journal.wins.includes(c.id)).length,
    originalRooms: ORIGINAL_SITES.filter(c => journal.rooms.includes(c.id)).length,
    rooms: journal.rooms.length, styles: journal.styles.length,
    dealer: Number(journal.wins.includes(LAST_TABLE.id)),
  };
  return ACHIEVEMENTS.map(a => ({
    ...a, progress: Math.min(a.goal, stats[a.stat]), date: journal.earned[a.id] || null,
  }));
}

// Revisiting the ending must work even when Maya was the first chapter played.
export function codaAvailable(journal) {
  return journal.wins.includes("maya") && ORIGINAL_SITES.every(ch => journal.rooms.includes(ch.id));
}

// Derive the ending from the original journal. The last chapter can be
// completed first, and reading the ending never records a second victory.
export function finaleAvailable(journal) {
  return CHAPTERS.every(ch => journal.wins.includes(ch.id));
}

export function bonusAvailable(journal) {
  return finaleAvailable(journal) && CHAPTERS.every(ch => journal.rooms.includes(ch.id));
}

export function makeEntry(state, outcome, journal, day = localDay()) {
  const run = state.expedition;
  const daily = run?.daily;
  const victory = outcome === "victory";
  const hp = count(state.playerHp);
  const pieces = count(state.placed);
  const wave = count(state.wave);
  const breaks = count(state.wardBreaks);
  const combo = count(state.stats.maxCombo);
  const damage = count(state.stats.damage);
  const clearBonus = victory ? 10000 + Math.max(0, 5000 - pieces * 25) + hp * 10 : 0;
  // Don't reward overkill or stalling in the same one-boss challenge.
  const performance = daily
    ? Math.floor(4000 * (1 - state.enemyHp / Math.max(1, state.enemyMaxHp))) + Math.min(4, breaks) * 50
    : damage + state.defeated * 500 + combo * 40 + breaks * 100 + (run?.clearedSecret ? 1500 : 0);
  return {
    category: daily?.day || run?.region || "endless",
    row: normalizeRow({
      day: daily?.day || day, name: journal.name, victory, score: clearBonus + performance,
      hp, wave, pieces, damage, combo, breaks,
    }),
  };
}

function unlock(list, id) {
  if (id && !list.includes(id)) list.push(id);
}

export function recordVoyage(current, state, outcome, day = localDay()) {
  const journal = normalizeJournal(current);
  const { category, row } = makeEntry(state, outcome, journal, day);
  const board = [...(journal.boards[category] || []), row].sort(byScore);
  const rank = board.indexOf(row) + 1;
  journal.boards[category] = board;
  journal.boards = trimBoards(journal.boards);
  const run = state.expedition;
  const totals = journal.totals;
  totals.kills += state.defeated;
  totals.breaks += row.breaks;
  totals.spins += count(state.stats.spins);
  totals.combo = Math.max(totals.combo, row.combo);
  if (run?.clearedSecret) {
    unlock(journal.rooms, run.region);
    totals.secrets += 1;
  }
  if (row.victory && run?.daily) totals.dailyWins += 1;
  if (row.victory && run && !run.daily) unlock(journal.wins, run.region);
  if (!run?.daily && state.defeated > 0) unlock(journal.styles, state.metaProgress?.equipment?.styleId);
  const earned = achievementStatus(journal).filter(a => !a.date && a.progress >= a.goal).map(a => a.id);
  for (const id of earned) journal.earned[id] = row.day;
  return { journal, category, row, rank: rank <= 10 ? rank : null, earned };
}

// A denied or malformed storage area must never block play or get overwritten.
export function createVoyageJournal(getStorage = () => window.localStorage) {
  let data = normalizeJournal();
  let writable = true;
  function read() {
    if (!writable) return data;
    try {
      const text = getStorage().getItem(JOURNAL_KEY);
      if (text === null) data = normalizeJournal();
      else {
        const parsed = JSON.parse(text);
        if (parsed?.version !== 1) throw new Error("Unknown journal format");
        data = normalizeJournal(parsed);
      }
    } catch {
      writable = false;
    }
    return data;
  }
  function save(next) {
    data = next;
    if (!writable) return;
    try {
      getStorage().setItem(JOURNAL_KEY, JSON.stringify(data));
    } catch {
      writable = false;
    }
  }
  return {
    read,
    get temporary() { return !writable; },
    rename(name) { save({ ...read(), name: playerName(name) }); },
    finish(state, outcome) {
      const result = recordVoyage(read(), state, outcome);
      save(result.journal);
      return result;
    },
  };
}

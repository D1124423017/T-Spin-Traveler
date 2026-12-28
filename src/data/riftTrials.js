// Only the occupied rows, from top to bottom. A goal is checked on each lock.
export const RIFT_TRIALS = [
  {
    id: "gate",
    rows: ["...#......", "###...####", "####.#####"],
    pieces: "T",
    goals: [{ lines: 2, spin: "full" }],
  },
  {
    id: "mirror",
    rows: [".......#..", "#####...##", "....##.##."],
    pieces: "T",
    goals: [{ lines: 1, spin: "full" }],
  },
  {
    id: "crescent",
    rows: ["##...#####", "###.######"],
    pieces: "T",
    goals: [{ lines: 2, spin: "mini" }],
  },
  {
    id: "hook",
    rows: ["...#......", "###...####", "#####.####"],
    pieces: "J",
    goals: [{ lines: 2, spin: "all-mini" }],
  },
  {
    id: "twins",
    rows: ["#####....#", "#####....#"],
    pieces: "JJ",
    goals: [{}, { perfect: true }],
  },
  {
    id: "spire",
    rows: ["..###.....", "..#.......", "####.#####", "###..#####", "####.#####"],
    pieces: "T",
    goals: [{ lines: 3, spin: "full" }],
  },
  {
    id: "eclipse",
    rows: ["#####.####", "#####.####", "#####.####", "#####.####", ".....#....", "###...####", "####.#####"],
    pieces: "IT",
    goals: [{ lines: 4 }, { lines: 2, spin: "full" }],
  },
];

// The spawn column stays fixed. Reversing a well can therefore change the move budget.
const MIRROR_LIMITS = [5, 5, 4, 4, 6, 6, 7];
export const MIRROR_TRIALS = RIFT_TRIALS.map((level, index) => ({
  ...level,
  rows: level.rows.map(row => [...row].reverse().join("")),
  pieces: level.pieces.replaceAll("J", "L"),
  limit: MIRROR_LIMITS[index],
}));

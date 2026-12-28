// The opening in Egypt uses the original prologue player. Every main chapter
// has sixteen illustrations before combat and one earned on victory.
const sequence = (prefix, first = 1, last = 16) =>
  Array.from({ length: last - first + 1 }, (_, i) => prefix + String(i + first).padStart(2, "0"));

const abyss = sequence("atl");
const temple = sequence("may");
[3, 10, 16].forEach((n, i) => { abyss[n - 1] = ["abyssA", "abyssB", "abyssC"][i]; });
[5, 10, 16].forEach((n, i) => { temple[n - 1] = ["templeA", "templeB", "templeC"][i]; });

export const CHRONICLES = Object.freeze({
  egypt: { ending: "endEgypt" },
  atlantis: { panels: abyss, ending: "endAtlantis", fork: "atlFork" },
  maya: { panels: temple, ending: "endMaya", fork: "mayFork" },
  babylon: { panels: sequence("bab"), ending: "endBabylon" },
  qin: { panels: sequence("qin"), ending: "endQin" },
  rapa: { panels: sequence("rap"), ending: "endRapa" },
  henge: { panels: sequence("hen"), ending: "endHenge" },
  casino: { panels: ["dealA", "dealB", "dealC"], ending: "endDealer" },
});

export const DECISION_PAGE = 3;
export const ANSWERS = Object.freeze(["knock", "card"]);

// Two different accounts of the same trial. Turning back to the choice and
// reading the other account is free. Neither changes a score or a save.
export function homecoming(answer, bonus) {
  return [
    ...sequence("fin", 1, 4),
    ...(answer === "card" ? ["fin07", "fin08"] : ["fin05", "fin06"]),
    ...sequence("fin", 9, bonus ? 16 : 14),
  ];
}

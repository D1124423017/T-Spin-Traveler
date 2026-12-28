import { awakenedForm } from "../data/bossForms.js";
import {
  prioritizeImage, stageEgyptStarTombExteriorRiftBg,
  stageAtlantisSunkenCrystalTempleRiftBg, stageMayaEclipseTempleRiftBg,
  enemyBattlePortraits, heroIdleArt, riftEnergyIcon, upgradeTypeIcons,
  legendaryUpgradeEmblems, voyageScenes, souvenirs, chapterPanels,
} from "../data/assets.js";
import { resolveEnemyAttackVfx } from "../render/enemyAttackVfx.js";
import { CHAPTERS, FIELD_GUIDE, GUIDE_PAGE_SIZE, LAST_TABLE, ROAD_EVENTS, VOYAGE_TABS as tabs, getVoyageEnemy } from "../data/expeditions.js";
import { ANSWERS, CHRONICLES, DECISION_PAGE, homecoming } from "../data/chronicle.js";
import { crossingEnemy } from "../core/expedition.js";
import { achievementStatus, bonusAvailable, codaAvailable, finaleAvailable } from "../core/voyageJournal.js";
import { createVoyageNavigation } from "../input/voyageNavigation.js";
import { createReplayViewer } from "./replayViewer.js";
import { chapterArt, createPlateViewer } from "./chapterArt.js";

const numerals = ["I", "II", "III", "IV", "V", "VI", "VII", "✦"];
const skies = {
  ...voyageScenes,
  egypt: stageEgyptStarTombExteriorRiftBg, atlantis: stageAtlantisSunkenCrystalTempleRiftBg,
  maya: stageMayaEclipseTempleRiftBg, casino: voyageScenes.casino,
};
const portraits = Object.fromEntries([...CHAPTERS, LAST_TABLE].map(c => [c.id, enemyBattlePortraits[getVoyageEnemy(c.boss).battleArt]]));
const badges = [
  upgradeTypeIcons.attack, upgradeTypeIcons.defense, legendaryUpgradeEmblems.combo_constellation,
  legendaryUpgradeEmblems.singularity_spin_core, upgradeTypeIcons.rift, legendaryUpgradeEmblems.perfect_rift_crown,
  upgradeTypeIcons.survival, legendaryUpgradeEmblems.aegis_star_mirror, legendaryUpgradeEmblems.garbage_alchemy_core,
  souvenirs.card, souvenirs.henge, souvenirs.journal,
];

function node(tag, cls, ...children) {
  const element = document.createElement(tag);
  if (cls) element.className = cls;
  for (const item of children) if (item != null && item !== false) element.append(item);
  return element;
}

const box = (cls, ...items) => node("div", cls, ...items);
const txt = (cls, text) => node("span", cls, text);
const heading = text => node("h1", "", text);
const sub = text => node("p", "v-sub", text);
const row = (...items) => box("v-row", ...items);
const source = image => prioritizeImage(image).url;

function art(image, cls = "") {
  const img = node("img", cls);
  img.src = source(image);
  img.alt = "";
  img.draggable = false;
  return img;
}

function button(action, cls, ...items) {
  const el = node("button", cls, ...items);
  el.type = "button";
  el.dataset.action = action;
  return el;
}

function numbered(btn, index) {
  btn.dataset.number = String(index + 1);
  return btn;
}

function scene(parent, background, actor, accent) {
  parent.style.setProperty("--sky", 'url("' + source(background) + '")');
  if (accent) parent.style.setProperty("--accent", accent);
  if (actor) parent.append(art(actor, "v-actor"));
}

export function createVoyageScreen({ t, fmt, getControlKeys, playSfx, toggleMute }) {
  const layer = node("section", "voyage");
  layer.hidden = true;
  document.querySelector(".shell").append(layer);
  const nav = createVoyageNavigation(layer);
  const v = (key, vars) => vars ? fmt("voy." + key, vars) : t("voy." + key);
  const viewer = createPlateViewer({ layer, button, txt, box, art, v });
  const replay = createReplayViewer({ getControlKeys, playSfx, toggleMute, layer, node, box, txt, button, art, scene, skies, portraits, v, enemy });
  const primary = (action, label) => button(action, "v-action v-main", v(label));
  const secondary = (action, label) => button(action, "v-action", v(label));
  const title = (label, detail) => box("v-title", heading(label), sub(detail));
  function enemy(id) { return t("enemy." + id + ".name"); }

  function header(panel) {
    const active = panel === "rename" ? "records" : panel;
    const links = tabs.map(id => {
      const b = button("tab:" + id, "v-tab", v(id));
      if (active === id) b.setAttribute("aria-current", "page");
      return b;
    });
    return node("header", "v-header",
      box("v-brand", art(souvenirs.journal), t("startTitle")),
      node("nav", "", ...links), button("exit", "v-escape", txt("", "‹"), v("menu")));
  }

  function atlas({ journal }) {
    const won = CHAPTERS.filter(c => journal.wins.includes(c.id)).length;
    return box("v-atlas", box("v-between",
      title(v("atlasTitle"), v("atlasSub")),
      finaleAvailable(journal)
        ? button("finale", "v-action v-ending", txt("", "V"), v(bonusAvailable(journal) ? "extra" : "finale"), "  ›")
        : box("v-total", v("progress"), txt("", won + " / " + CHAPTERS.length))),
      box("v-portals", ...CHAPTERS.map((c, i) => {
        const clear = journal.wins.includes(c.id);
        const portal = button("chapter:" + c.id, "v-portal",
          art(skies[c.id], "v-sky"), art(portraits[c.id], "v-guardian"),
          box("v-ordinal", numerals[i]),
          clear && node("span", "v-stamp", "✓", txt("", v(journal.rooms.includes(c.id) ? "found" : "complete"))),
          journal.rooms.includes(c.id) && art(souvenirs[c.id], "v-token"),
          box("v-caption",
            txt("v-kicker", v("chapter", { n: i + 1 }) + "   /   " + v("waves", { n: c.waves })),
            node("h2", "", v(c.id + ".name")), txt("v-strap", v(c.id + ".subtitle")),
            box("v-enter", txt("v-num", i + 1), txt("v-go", v(clear ? "revisit" : "new")), txt("", "⟶"))));
        portal.style.setProperty("--accent", c.tint);
        return numbered(portal, i);
      })));
  }

  function daily(model) {
    const { day, rule, boss } = model.daily;
    const high = model.journal.boards[day]?.[0];
    return box("v-feature v-daily",
      txt("v-kicker", v("daily") + "   /   " + day), heading(enemy(boss)),
      sub(v("dailyCopy")),
      box("v-inset", node("strong", "", v("dailyRule") + "　" + v(rule.id + ".name")),
        sub(v(rule.id + ".desc"))),
      box("v-tip", node("strong", "", v("breakRule")), v(boss === "king" ? "king.dailyTip" : boss + ".tip")),
      sub(v("carry") + " " + v("scoreHint")),
      row(primary("daily", "dailyFight"), button("board:" + day, "v-action",
        v("todayBest", { score: high ? high.score.toLocaleString() : v("unplayed") }))));
  }

  function medals({ journal }) {
    const list = achievementStatus(journal);
    return box("v-medals", box("v-between",
      title(v("medalsTitle") + "   " + list.filter(a => a.date).length + " / " + list.length, v(bonusAvailable(journal) ? "allFound" : finaleAvailable(journal) ? "missingExtra" : "medalsSub")),
      button("folio", "v-action v-main", v("folio") + "   " + journal.rooms.length + " / " + CHAPTERS.length + "  ›")),
      box("v-collection", ...list.map((a, i) =>
        box("v-badge" + (a.date ? " v-earned" : ""), art(badges[i]),
          box("", node("strong", "", v(a.id + ".title")), sub(v(a.id + ".goal")),
            txt("", a.date ? "✓  " + a.date : a.progress + " / " + a.goal)),
          box("v-progress", node("i", ""))))));
  }

  function folio({ journal, leaf }) {
    const chapter = CHAPTERS[leaf];
    const id = chapter?.id;
    const recovered = journal.rooms.includes(id);
    const ending = codaAvailable(journal);
    const pages = [...CHAPTERS, null].map((ch, i) => {
      const known = ch ? journal.rooms.includes(ch.id) : ending;
      const tab = numbered(button("folio:" + i, "v-leaf",
        txt("", numerals[i]), ch ? v(ch.id + ".name") : v("coda"),
        txt("", known ? "✓" : "·")), i);
      if (i === leaf) tab.setAttribute("aria-current", "page");
      return tab;
    });
    const passage = (label, text) => box("v-dialogue", node("strong", "", v(label)), sub(v(text)));
    return box("v-folio",
      (chapter || !ending) && art(chapter ? recovered ? souvenirs[id] : souvenirs.shackle : souvenirs.journal, "v-souvenir"),
      box("v-feature",
        txt("v-kicker", v("folio") + "    /    " + journal.rooms.length + "  ·  " + CHAPTERS.length),
        heading(v(chapter ? id + ".secret" : "codaLabel")),
        chapter ? passage(recovered ? id + ".item" : "missing", recovered ? id + ".relic" : "findHint")
          : passage(ending ? "master.title" : "missing", ending ? "maya.trueEnd" : "codaHint"),
        chapter && journal.wins.includes(id) && passage(id + ".subtitle", id + ".end"),
        !chapter && ending && row(primary("lastDeal", "lastDeal"), journal.wins.includes(LAST_TABLE.id) && txt("v-stamp-end", "✓ " + v("complete")))),
      box("v-leaves", ...pages));
  }

  function formControl({ journal, specimen, secondForm }) {
    const { id, region } = FIELD_GUIDE[specimen];
    if (!awakenedForm(id, 3) || (id === LAST_TABLE.boss && !codaAvailable(journal))) return null;
    return journal.wins.includes(region)
      ? button("form", "v-back v-gallery", txt("", "F"), v(secondForm ? "formBack" : "formNext"))
      : txt("v-form-note", v("formLock"));
  }

  function fieldbook({ journal, specimen, secondForm }) {
    const sealed = id => id === LAST_TABLE.boss && !codaAvailable(journal);
    const index = Math.floor(specimen / GUIDE_PAGE_SIZE);
    const total = Math.ceil(FIELD_GUIDE.length / GUIDE_PAGE_SIZE);
    const first = index * GUIDE_PAGE_SIZE;
    const jump = step => "specimen:" + ((index + step + total) % total * GUIDE_PAGE_SIZE);
    const pages = FIELD_GUIDE.slice(first, first + GUIDE_PAGE_SIZE).map(({ id }, offset) => {
      const i = first + offset;
      const image = sealed(id) ? souvenirs.card : enemyBattlePortraits[getVoyageEnemy(id).battleArt];
      const entry = button("specimen:" + i, "v-specimen", art(image));
      entry.title = sealed(id) ? v("fieldLock") : enemy(id);
      entry.setAttribute("aria-label", entry.title);
      if (i === specimen) entry.setAttribute("aria-current", "true");
      return entry;
    });
    const { id, region } = FIELD_GUIDE[specimen];
    const locked = sealed(id);
    const form = awakenedForm(id, 3);
    const evolved = !locked && form && secondForm && journal.wins.includes(region);
    const identity = evolved ? form : id;
    const label = locked ? v("fieldLock") : enemy(identity);
    const note = locked ? "fieldSecret" : form ? identity + ".tip" : "notes." + id;
    const sprite = locked ? art(souvenirs.card) : art(resolveEnemyAttackVfx(id, evolved ? 3 : 1).bodyConfig.image, "v-strip");
    return box("v-field", box("v-notebook",
      box("v-grid", ...pages),
      box("v-pagination", button(jump(-1), "v-turn", "‹  " + v("pageBack")),
        txt("", (index + 1) + " / " + total), button(jump(1), "v-turn", v("pageNext") + "  ›"))),
      box("v-study",
        box("v-observation", sprite),
        box("v-entry", txt("v-kicker", String(specimen + 1).padStart(2, "0") + " / " + FIELD_GUIDE.length + "     ·     "
          + (locked ? v("missing") : v(region + ".name") + "  /  " + (evolved ? v("awakened") + "   ·   " + enemy(id) : t("enemy." + id + ".trait")))),
          heading(label), node("strong", "", v("fieldTitle")), sub(v(note)))));
  }

  function records({ journal, category, daily: plan }) {
    const options = [plan.day, ...CHAPTERS.map(c => c.id), "endless"];
    if (codaAvailable(journal) || journal.boards[LAST_TABLE.id]) options.push(LAST_TABLE.id);
    const dates = [plan.day, ...Object.keys(journal.boards).filter(s => !options.includes(s)).sort().reverse()];
    const d = dates.indexOf(category);
    const list = journal.boards[category] || [];
    const fields = ["ranking", "traveler", "outcome", "score", "pieces", "breaks", "date"];
    const entries = list.map((r, i) => node("tr", "",
      ...[String(i + 1).padStart(2, "0"), r.name, category === "endless" ? v("wave") + " " + r.wave
        : v(r.victory ? "victory" : "defeat"), r.score.toLocaleString(), r.pieces, r.breaks, r.day]
        .map(entry => node("td", "", String(entry)))));
    const dateButton = (step, label, sign) => {
      const target = dates[d + step];
      const b = button("board:" + target, "v-date", sign);
      b.setAttribute("aria-label", v(label));
      b.title = v(label);
      b.disabled = !target;
      return b;
    };
    return box("v-records",
      box("v-between", title(v("recordsTitle"), v("recordsSub")),
        button("rename", "v-action v-rename", txt("", journal.name), "  ·  " + v("rename"))),
      box("v-board-tabs", ...options.map((id, i) => {
        const active = i === 0 ? d >= 0 : category === id;
        const b = numbered(button("board:" + id, "v-tab", i === 0 ? v("daily")
          : v(id === "endless" ? id : id + ".name")), i);
        if (i === 9) b.dataset.number = "0";
        if (active) b.setAttribute("aria-current", "page");
        return b;
      }), d >= 0 && box("v-days", dateButton(1, "previous", "‹"), category, dateButton(-1, "following", "›"))),
      list.length ? node("table", "v-table",
        node("thead", "", node("tr", "", ...fields.map(key => node("th", "", v(key))))),
        node("tbody", "", ...entries))
        : box("v-empty", art(riftEnergyIcon), node("h2", "", v("empty")), sub(v("emptyNote"))));
  }

  function rename({ journal }) {
    const input = node("input", "v-input");
    input.value = journal.name;
    input.maxLength = 24;
    input.setAttribute("aria-label", v("edit"));
    input.autocomplete = "off";
    return box("v-feature", heading(v("edit")), sub(v("nameHelp")), input,
      row(primary("save", "save"), secondary("back", "back")));
  }

  function intro({ chapter, page, panel, answer, journal }) {
    const final = panel === "finale";
    const c = chapter.id;
    const panels = final ? homecoming(answer, bonusAvailable(journal)) : CHRONICLES[c].panels;
    const last = page + 1 === panels.length;
    const choice = final && page === DECISION_PAGE;
    const bonus = final && page >= 12;
    const key = final ? panels[page] : c + ".p" + page;
    const rescued = journal.wins.includes(LAST_TABLE.id) && (key === "fin06" || key === "fin12");
    const speaker = !final && chapter === LAST_TABLE
      ? [v(c + ".area"), enemy(chapter.boss), t("story.speaker.noa")][page] : v(key + ".voice");
    const folio = n => String(n).padStart(2, "0");
    const caption = final ? v(bonus ? "extra" : "finale") : v(c + ".name");
    const action = last ? final ? "closeBook" : "fight" : "next";
    if (choice) {
      prioritizeImage(chapterPanels.fin05);
      prioritizeImage(chapterPanels.fin07);
    } else if (!last) prioritizeImage(chapterPanels[panels[page + 1]]);
    return box("v-feature v-intro",
      txt("v-kicker", caption + "   ·   " + folio(page + 1) + " / " + folio(panels.length)),
      heading(final ? v(bonus ? "afterword" : "trial") : v(c + ".subtitle")),
      box("v-dialogue", node("strong", "", speaker), sub(v(rescued ? key + ".saved" : key))),
      row(...(choice ? ANSWERS.map((id, i) => numbered(
        (i ? secondary : primary)("answer:" + id, "choose." + id), i)) : [primary("next", action)]),
        page > 0 && secondary("prev", "prev"), !final && !last && secondary("skip", "skip")));
  }

  function roads({ chapter, panel, state }) {
    const run = state.expedition;
    const fork = panel === "fork";
    const boss = chapter.boss;
    const choices = run.choices.map((id, i) => {
      const event = ROAD_EVENTS[id];
      const secret = id === "secret";
      const label = event ? v(id + ".name") : secret ? v(chapter.id + ".secret") : enemy(boss);
      const detail = event ? v(id + ".desc") : secret ? v("secretRisk") : v(boss + ".tip");
      const icon = event ? souvenirs[{ blood: "card", debt: "shackle", chase: "sand", well: "water", shrine: "eclipse", camp: "egypt" }[id]]
        : secret ? souvenirs[chapter.id] : portraits[chapter.id];
      const badge = event ? (event.key ? "risk" : "rest") : secret ? "hidden" : "boss";
      const target = event ? crossingEnemy(run, id) : chapter.secret;
      return numbered(button("travel:" + id, "v-choice " + (event?.key || secret ? "v-risk" : ""),
        box("v-choice-head", art(icon), box("", txt("v-kicker", v(badge)), node("h2", "", label))),
        sub(detail), box("v-enter", !event && !secret ? v("faceBoss") : v("foe", { enemy: enemy(target) }), txt("", "⟶"))), i);
    });
    return box("v-roads",
      txt("v-kicker", v(chapter.id + ".name") + "     /     " + v("status", {
        hp: state.playerHp, max: state.playerMaxHp, guard: state.guard, garbage: state.pendingGarbage,
      })), heading(v(panel)),
      sub(v(chapter.id + "." + panel)),
      box("v-branches", ...choices), box("v-route-note",
        panel === "relic" ? v("secretReward") : fork ? v("keyHint") : !run.key ? v("locked") : v("chip"),
        panel === "gate" && node("div", "", v("storyCarry"))));
  }

  function result({ chapter, result, state, journal }) {
    const { row: score, rank, earned } = result;
    const daily = state.runMode === "daily";
    const win = score.victory;
    const storyWin = win && !daily && chapter !== LAST_TABLE;
    const ending = storyWin && finaleAvailable(journal);
    const next = storyWin && !ending && (CHAPTERS[CHAPTERS.indexOf(chapter) + 1]
      || CHAPTERS.find(ch => !journal.wins.includes(ch.id)));
    const dealer = storyWin && chapter.id === "maya" && codaAvailable(journal);
    const stats = ["score", "pieces", "breaks", "combo", "damage"];
    return box("v-feature v-result",
      txt("v-kicker", (daily ? v("daily") + "   /   " + score.day : v(chapter.id + ".name"))
        + (rank ? "     ·     " + v("rank", { rank }) : "")),
      heading(v(win ? daily ? "dailyWin" : "win" : "loss")),
      sub(!win ? t(state.messageKey) : daily ? v("dailyEnd") : v(ending && chapter.id === "henge" ? "henge.cleared" : chapter.id + ".end")),
      box("v-stats", ...stats.map(id => box("", txt("", v(id)), node("strong", "", score[id].toLocaleString())))),
      box("v-rewards", txt("", daily ? v("noReward") : v("energy", { n: state.runStats.riftEnergyEarned || 0 })),
        earned.length > 0 && txt("", v("earned") + "　" + earned.map(id => v(id + ".title")).join(" · "))),
      row(ending && primary("finale", bonusAvailable(journal) ? "extra" : "finale"),
        next && button("chapter:" + next.id, "v-action v-main", v("nextChapter") + "  ·  " + v(next.id + ".name")),
        (next || ending ? secondary : primary)("retry", "retry"),
        dealer && secondary("folio:" + CHAPTERS.length, "coda"),
        !daily && state.expedition.clearedSecret && !dealer && secondary("folio", "folio"),
        secondary("tab:records", "records"), secondary("tab:atlas", "atlasBack")));
  }

  function show(model, choose) {
    const { panel, state, chapter, focus, temporary } = model;
    const shell = box("v-stage v-" + panel + "-stage");
    const home = tabs.includes(panel);
    const day = CHAPTERS.find(c => c.id === model.daily.region);
    const c = panel === "daily" ? day : panel === "folio" ? CHAPTERS[model.leaf] || CHAPTERS.at(-1) : chapter;
    const { picture, plates } = chapterArt(model);
    const backdrop = panel === "folio" && model.leaf === CHAPTERS.length ? voyageScenes.mine
      : panel === "fieldbook" ? skies[FIELD_GUIDE[model.specimen].region]
        : (home && panel !== "daily") ? voyageScenes.map : skies[c.id];
    const actor = panel === "daily" || panel === "gate" || panel === "relic" ? portraits[c.id]
      : panel === "result" ? (model.result.row.victory ? heroIdleArt : portraits[c.id]) : null;
    scene(shell, picture || backdrop, picture ? null : actor, home && panel !== "daily" ? null : c.tint);
    if (home) shell.append(header(panel));
    const content = { atlas, daily, medals, folio, records, fieldbook, rename, intro, finale: intro, fork: roads, gate: roads, relic: roads, result };
    const body = panel === "abort"
      ? box("v-feature", heading(v("quit")), sub(v("quitNote")), row(primary("back", "returnTrip"), secondary("exit", "abandon")))
      : content[panel](model);
    if (panel === "medals") {
      const status = achievementStatus(model.journal);
      body.querySelectorAll(".v-progress i").forEach((bar, i) => {
        bar.style.width = (100 * status[i].progress / status[i].goal) + "%";
      });
    }
    const hint = { atlas: "atlasFoot", intro: "introHint", finale: model.page === DECISION_PAGE ? "answerHint" : "finalHint", result: "resultHint", daily: "dayHint",
      records: "recordsHint", fieldbook: "fieldHint", medals: "tabsHint", folio: "folioHint", rename: "nameHint" }[panel];
    const backKey = panel === "atlas" ? "menu"
      : panel === "result" && state.expedition?.daily ? "daily"
        : panel === "intro" && chapter === LAST_TABLE ? "folio"
          : panel === "result" || home || panel === "intro" ? "atlasBack" : "back";
    shell.append(body, node("footer", "v-footer",
      button("back", "v-back", node("kbd", "", "Esc"), v(backKey)),
      viewer.bind(shell, plates, picture),
      panel === "fieldbook" && formControl(model),
      replay.bind(shell, model.replay, panel === "result"),
      txt("", v(temporary ? "temporary" : hint || (home ? "atlasFoot" : "choicesHint")))));
    layer.lang = state.language === "zh" ? "zh-Hant" : "en";
    layer.setAttribute("aria-label", v(panel === "result" ? "score" : "atlasTitle"));
    layer.replaceChildren(shell);
    layer.hidden = false;
    nav.activate((action, value) => {
      if (action === "gallery") return viewer.open();
      if (action === "replay") return replay.open();
      choose(action, value);
    }, focus || (panel === "fieldbook" ? "specimen:" + model.specimen : null));
  }

  return {
    show, key: nav.key,
    plateKey: event => replay.key(event) || viewer.key(event),
    hide() {
      viewer.close();
      replay.close();
      layer.hidden = true;
      layer.replaceChildren();
    },
  };
}

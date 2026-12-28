import { practiceStart } from "../core/replayPractice.js";
import { rehearseTurn } from "./replayPracticeView.js";
import { awakenedForm } from "../data/bossForms.js";
import { findReplayEvent, replayMoment } from "../core/dailyReplay.js";
import { battleFrames, enemyBattlePortraits, tileArt, prioritizeImage } from "../data/assets.js";
import { CHAPTERS } from "../data/expeditions.js";

function drawStack(canvas, frame) {
  const ctx = canvas.getContext("2d");
  const size = canvas.width / 10;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < 20; y++) {
    const row = frame.board.slice(y * 10, y * 10 + 10);
    const clear = !row.includes(".") && !frame.last;
    for (let x = 0; x < 10; x++) {
      const cell = row[x];
      if (cell === ".") continue;
      const image = tileArt[cell === "U" ? "ivory" : cell.toUpperCase()];
      const left = x * size, top = y * size;
      if (image?.complete && image.naturalWidth) ctx.drawImage(image, left, top, size, size);
      if (cell !== cell.toUpperCase()) {
        ctx.strokeStyle = "#fffae5";
        ctx.lineWidth = 3;
        ctx.strokeRect(left + 2, top + 2, size - 4, size - 4);
      }
    }
    if (clear) {
      ctx.fillStyle = "#fff1a75b";
      ctx.fillRect(0, y * size, canvas.width, size);
      ctx.strokeStyle = "#fed77c";
      ctx.lineWidth = 3;
      ctx.strokeRect(2, y * size + 1, canvas.width - 4, size - 2);
    }
  }
  if (!frame.target?.length) return;
  ctx.save();
  ctx.fillStyle = "#48fff354";
  ctx.strokeStyle = "#69ffef";
  ctx.lineWidth = 2;
  for (const i of frame.ghost) {
    const x = (i % 10) * size, y = Math.floor(i / 10) * size;
    ctx.fillRect(x + 4, y + 4, size - 8, size - 8);
    ctx.strokeRect(x + 4, y + 4, size - 8, size - 8);
  }
  ctx.strokeStyle = "#ffcd69";
  ctx.setLineDash([10, 4]);
  ctx.lineWidth = 3.5;
  for (const i of frame.target) {
    ctx.strokeRect(i % 10 * size + 2, Math.floor(i / 10) * size + 2, size - 4, size - 4);
  }
  ctx.restore();
}

export function createReplayViewer({
  layer, node, box, txt, button, art, scene, skies, portraits, v, enemy, getControlKeys, playSfx, toggleMute,
}) {
  let stage, view, focus, clip, index = 0, rate = 1, timer = null;
  let controls, rehearsal;
  const paused = () => timer === null;
  const last = () => clip.frames.length - 1;

  function pause() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (controls) controls.play.textContent = "▶  " + v("play");
  }

  function refresh() {
    if (rehearsal) return rehearsal.refresh();
    const f = replayMoment(clip, index);
    const { row } = clip;
    const c = controls;
    c.step.textContent = v("step", { n: f.move, total: row.pieces });
    c.step.setAttribute("data-index", String(index));
    c.slider.value = index;
    c.slider.setAttribute("aria-valuetext", c.step.textContent);
    c.previous.disabled = index === 0;
    c.next.disabled = f.last;
    c.practice.disabled = !practiceStart(f);
    c.hp.textContent = f.hp;
    c.guard.textContent = f.guard;
    c.foe.textContent = f.foe + " / " + clip.maxHp;
    c.fill.style.width = Math.min(100, 100 * f.foe / clip.maxHp) + "%";
    c.phase.textContent = v("phase", { phase: f.phase });
    const form = awakenedForm(c.boss, f.phase);
    const identity = form || c.boss;
    if (identity !== c.identity) {
      c.identity = identity;
      c.name.textContent = enemy(identity);
      c.portrait.src = prioritizeImage(form ? enemyBattlePortraits[form] : portraits[clip.region]).url;
    }
    c.breaks.textContent = f.broken ? f.breaks + " → " + (f.breaks + 1) : f.breaks;
    c.turns.textContent = f.last ? "—" : f.turns;
    const event = f.last ? v(row.victory ? "victory" : "defeat")
      : f.type + "　" + (f.spin ? "SPIN  " : "") + (f.lines ? v("rows", { n: f.lines }) : v("setPiece"));
    c.event.textContent = event;
    c.caption.textContent = [
      f.broken ? v("breached") : "",
      f.shifted ? v("transition") : "",
      f.hurt > 0 ? "HP −" + f.hurt : "",
    ].filter(Boolean).join("　·　") || (f.last ? v("finished") : v("whiteEdge"));
    c.caption.classList.toggle("is-note", f.broken || f.shifted || f.hurt > 0);
    c.note.textContent = f.last ? v("endState") : v("snapshot");
    drawStack(c.canvas, f);
  }

  function seek(which) {
    pause();
    index = Math.max(0, Math.min(last(), which));
    refresh();
  }

  function schedule() {
    controls.play.textContent = "Ⅱ  " + v("stop");
    timer = setTimeout(() => {
      if (!view || document.hidden) return pause();
      index += 1;
      refresh();
      if (index === last()) pause();
      else schedule();
    }, 700 / rate);
  }

  function play() {
    if (!paused()) return pause();
    if (index === last()) seek(0);
    schedule();
  }

  function practice() {
    if (!view || rehearsal || controls.practice.disabled) return;
    const session = practiceStart(replayMoment(clip, index));
    if (!session) return;
    pause();
    rehearsal = rehearseTurn({
      view, session, canvas: controls.canvas, draw: drawStack, node, box, txt, button,
      v, getControlKeys, playSfx, toggleMute,
      done() {
        rehearsal = null;
        refresh();
        controls.practice.focus({ preventScroll: true });
      },
    });
  }

  function close() {
    if (!view) return;
    pause();
    view.remove();
    view = null;
    controls = null;
    rehearsal = null;
    stage.inert = false;
    focus?.focus({ preventScroll: true });
  }

  function open() {
    if (!clip || view) return;
    const { region, row } = clip;
    focus = document.activeElement;
    stage.inert = true;
    index = 0;
    rate = 1;
    view = box("v-reel");
    view.setAttribute("role", "dialog");
    view.setAttribute("aria-modal", "true");
    view.setAttribute("aria-label", v("replay"));
    const ch = CHAPTERS.find(item => item.id === region);
    scene(view, skies[region], null, ch.tint);
    const command = (id, label, handler, cls = "") => {
      const el = button("reel-" + id, cls, label);
      el.onclick = handler;
      return el;
    };
    const slider = node("input", "v-reel-range");
    slider.type = "range";
    slider.min = 0;
    slider.max = last();
    slider.step = 1;
    slider.setAttribute("aria-label", v("seek"));
    slider.oninput = () => seek(Number(slider.value));
    const canvas = node("canvas");
    canvas.width = 480;
    canvas.height = 960;
    const speed = command("speed", "1×", () => {
      rate = rate === 4 ? 1 : rate * 2;
      speed.textContent = rate + "×";
      if (!paused()) { pause(); schedule(); }
    });
    speed.setAttribute("aria-label", v("speed"));
    const number = () => node("strong");
    const c = controls = {
      name: node("h2"), boss: ch.boss, portrait: art(portraits[region], "v-reel-portrait"),
      slider, canvas, fill: node("i"), hp: number(), guard: number(), breaks: number(), turns: number(),
      foe: number(), phase: txt("v-kicker"), step: txt("v-kicker v-reel-step"),
      note: txt(""), event: node("h2"), caption: txt("v-reel-caption"),
      previous: command("prev", "◀", () => seek(index - 1)),
      next: command("next", "▶", () => seek(index + 1)),
      play: command("play", "▶  " + v("play"), play, "v-reel-play"),
      practice: command("practice", "P  " + v("drill.try"), practice, "v-reel-try"),
    };
    c.previous.setAttribute("aria-label", v("rewind"));
    c.next.setAttribute("aria-label", v("advance"));
    const stat = (label, value) => box("", txt("", label), value);
    const markers = box("v-reel-ticks");
    for (let i = 0; i <= last(); i++) {
      const moment = replayMoment(clip, i);
      if (!moment.broken && !moment.shifted && !moment.hurt) continue;
      const pin = node("i", moment.broken ? "breach" : moment.shifted ? "phase" : "hurt");
      pin.style.left = (i / last() * 100) + "%";
      markers.append(pin);
    }
    const first = row.pieces + 1 - clip.frames.length;
    view.append(
      box("v-reel-left",
        txt("v-kicker", v("daily") + "    /    " + row.day),
        node("h1", "", v("replay")), txt("v-reel-by", row.name + "    ·    " + v("points", { n: row.score.toLocaleString() })),
        box("v-reel-event", c.step, c.event, c.caption),
        box("v-reel-stats", stat("HP", c.hp), stat(v("guardLabel"), c.guard), stat(v("breaks"), c.breaks)),
        box("v-reel-note", c.note, first > 0 && txt("", v("tail", { n: clip.frames.length - 1 })))),
      box("v-reel-stack", art(battleFrames.board, "v-reel-frame"), canvas),
      box("v-reel-foe",
        txt("v-kicker", v(region + ".name")), c.name, c.portrait,
        box("v-reel-life", c.fill), box("v-reel-foe-hp", c.phase, c.foe),
        box("v-reel-turn", txt("", v("untilHit")), c.turns)),
      box("v-reel-footer",
        box("v-reel-actions", c.previous, c.play, c.next, speed, box("v-reel-scrub", markers, slider),
          c.practice, command("exit", "Esc  " + v("back"), close)),
        box("v-reel-guide", txt("", v("replayKeys")), txt("", v("traceMarks")))),
    );
    view.addEventListener("click", event => event.stopPropagation());
    layer.append(view);
    c.play.focus({ preventScroll: true });
    refresh();
    for (const image of Object.values(tileArt)) {
      prioritizeImage(image);
      if (!image.complete) image.addEventListener("load", () => {
        if (controls?.canvas === canvas) refresh();
      }, { once: true });
    }
  }

  function key(event) {
    const k = event.key.toLowerCase();
    if (!view && (!clip || k !== "v")) return false;
    event.preventDefault();
    if (rehearsal) {
      rehearsal.key(event);
      return true;
    }
    if (event.repeat && !["arrowleft", "arrowright"].includes(k)) return true;
    if (!view) open();
    else if (k === "v" || k === "escape") close();
    else if (k === "p") practice();
    else if (k === "arrowleft" || k === "arrowright") seek(index + (k === "arrowleft" ? -1 : 1));
    else if (k === "arrowup" || k === "arrowdown") seek(findReplayEvent(clip, index, k === "arrowup" ? -1 : 1));
    else if (k === "home" || k === "end") seek(k === "home" ? 0 : last());
    else if (k === " ") play();
    else if (k === "enter") {
      const el = document.activeElement;
      if (view.contains(el) && el.tagName === "BUTTON") el.click();
      else play();
    } else if (k === "tab") {
      const options = [...view.querySelectorAll("button:enabled,input")];
      const move = event.shiftKey ? -1 : 1;
      options[(options.indexOf(document.activeElement) + move + options.length) % options.length].focus();
    }
    return true;
  }

  function bind(shell, data, latest) {
    close();
    stage = shell;
    clip = data;
    if (!clip) return null;
    return button("replay", "v-back v-gallery", txt("", "V"), v(latest ? "replay" : "bestReplay"));
  }

  return { open, close, key, bind };
}

import { practiceMove, practicePath, practicePicture } from "../core/replayPractice.js";
import { TRIAL_MOVES } from "../tetris/trialBoard.js";
import { normalizeControlKey } from "../input/controlBindings.js";
import { formatControlKey } from "./formatters.js";

export function rehearseTurn({
  view, session, canvas, draw, node, box, txt, button, v, getControlKeys, playSfx, toggleMute, done,
}) {
  const { frame } = session;
  const prior = [view.querySelector(".v-reel-left"), view.querySelector(".v-reel-footer")];
  const bound = action => getControlKeys(action).filter(k => k !== "escape");
  const gameKeys = [...TRIAL_MOVES, "mute"];
  const available = key => !gameKeys.some(action => bound(action).includes(key));
  const extras = { hint: available("h") ? "h" : "", retry: available("r") ? "r" : "", leave: "escape" };
  const keys = action => (TRIAL_MOVES.includes(action) ? bound(action)[0] : extras[action]);
  const name = action => v("drill." + action);
  const face = action => keys(action) ? formatControlKey(keys(action)) : "";
  const moves = ["left", "right", "rotateCCW", "rotateCW", "rotate180", "softDrop", "hardDrop"];
  const controls = {};
  const make = action => {
    const b = button("drill-" + action, "", txt("", face(action)), name(action));
    b.onclick = () => dispatch(action);
    b.setAttribute("aria-label", name(action));
    controls[action] = b;
    return b;
  };
  const outcome = node("h2");
  const detail = txt("v-reel-caption");
  const prompt = txt("v-drill-hint");
  const original = (frame.spin ? "SPIN · " : "") + v("rows", { n: frame.lines });
  const event = box("v-reel-event", txt("v-kicker", v("drill.was") + "  ·  " + original), outcome, detail);
  event.setAttribute("aria-live", "polite");
  const left = box("v-reel-left v-drill",
    txt("v-kicker", v("drill.move", { n: frame.move }) + "    /    " + frame.type),
    node("h1", "", v("drill.title")), event, prompt,
    box("v-reel-note", txt("", v("drill.still")), txt("", v("drill.down"))));
  const footer = box("v-reel-footer v-drill-controls",
    box("v-reel-actions", ...moves.map(make), make("hint"), make("retry"), make("leave")),
    box("v-reel-guide", txt("", v("drill.key")), txt("", v("drill.practiceOnly"))));
  prior[0].replaceWith(left);
  prior[1].replaceWith(footer);
  view.classList.add("is-practicing");

  function exit() {
    left.replaceWith(prior[0]);
    footer.replaceWith(prior[1]);
    view.classList.remove("is-practicing");
    playSfx("uiCancel");
    done();
  }

  function refresh() {
    const { position, hints } = session;
    const completed = Boolean(position.result);
    const win = position.result === "won";
    const drop = position.last;
    for (const action of [...moves, "hint"]) controls[action].disabled = completed;
    controls.hint.setAttribute("aria-pressed", String(hints && !completed));
    left.dataset.result = position.result || "active";
    outcome.textContent = v(completed ? (win ? "drill.match" : "drill.other") : "drill.land");
    detail.textContent = completed
      ? v("drill.yours") + "  ·  " + (drop.spin ? "SPIN  " : "") + v("rows", { n: drop.cleared })
      : v(frame.spin ? "drill.spin" : "drill.target");
    prompt.removeAttribute("data-next");
    if (completed) {
      prompt.textContent = v("drill.again");
    } else if (hints) {
      const next = practicePath(session)?.[0];
      prompt.textContent = next
        ? v("drill.next") + "  ·  " + face(next) + "   " + name(next)
        : v("drill.noPath");
      if (next) prompt.dataset.next = next;
    } else {
      prompt.textContent = v("drill.guide");
    }
    draw(canvas, practicePicture(session));
  }

  function dispatch(action) {
    if (action === "leave") return exit();
    const next = practiceMove(session, action);
    if (next === session) return;
    session = next;
    if (session.position.result) {
      const { cleared, spin } = session.position.last;
      playSfx(spin && cleared ? "tspin" : cleared ? "clear" : "drop");
      controls.retry.focus({ preventScroll: true });
    } else {
      playSfx(action.startsWith("rotate") ? (frame.type === "T" ? "rotateT" : "rotate")
        : action === "softDrop" ? "softDrop" : action === "left" || action === "right" ? "move" : "uiConfirm");
    }
    refresh();
  }

  function key(event) {
    const k = normalizeControlKey(event.key);
    const action = gameKeys.find(a => bound(a).includes(k))
      || Object.keys(extras).find(a => extras[a] && extras[a] === k);
    if (event.repeat && !["left", "right"].includes(action)) return;
    if (action === "mute") toggleMute();
    else if (action) dispatch(action);
    else if (k === "enter" && footer.contains(document.activeElement)) document.activeElement.click();
    else if (k === "tab") {
      const buttons = Object.values(controls).filter(b => !b.disabled);
      const i = buttons.indexOf(document.activeElement);
      buttons[(i + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
    }
  }

  controls.hint.focus({ preventScroll: true });
  playSfx("uiConfirm");
  refresh();
  return { key, refresh };
}

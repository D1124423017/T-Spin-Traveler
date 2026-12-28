// The expedition owns its keys only while its overlay is visible.
// Keep the active element in the same order for keyboard and pointer users.
export function createVoyageNavigation(layer) {
  let choose;
  const controls = () => [...layer.querySelectorAll("button:not(:disabled), input")];
  // Mount the selected site at its final width. Only subsequent moves
  // should slide the cards; the first font and image decode can be slow.
  layer.addEventListener("focusout", event => {
    event.target.closest(".v-portals")?.classList.add("v-travelled");
  });
  layer.addEventListener("pointermove", event => {
    const target = event.target.closest(".v-portal, .v-choice");
    if (target && target !== document.activeElement) focus(target);
  });
  layer.addEventListener("click", event => {
    const target = event.target.closest("button[data-action]");
    if (!target) {
      const book = event.target.closest(".v-intro");
      if (book) book.querySelector('[data-action="next"]')?.click();
      return;
    }
    if (!layer.contains(target) || target.disabled) return;
    choose(target.dataset.action, layer.querySelector("input")?.value);
  });

  function focus(button) {
    button?.focus({ preventScroll: true });
  }

  function activate(select, preferred) {
    choose = select;
    const options = controls();
    const target = options.find(item => item.dataset.action === preferred && preferred)
      || layer.querySelector("input, .v-portal, .v-choice, .v-main, .v-board-tabs [aria-current]")
      || layer.querySelector("nav [aria-current]") || options[0];
    focus(target);
    if (target?.tagName === "INPUT") target.select();
  }

  function key(event) {
    const options = controls();
    const current = document.activeElement;
    const k = event.key;
    if (/^[0-9]$/.test(k)) {
      const target = options.find(b => b.dataset.number === k);
      if (target && !event.repeat) target.click();
      event.preventDefault();
      return;
    }
    if (["Enter", " "].includes(k)) {
      event.preventDefault();
      if (!event.repeat && layer.contains(current)) current.click();
      return;
    }
    if (k !== "Tab" && !k.startsWith("Arrow")) return;
    event.preventDefault();
    const step = k === "ArrowLeft" || k === "ArrowUp" || (k === "Tab" && event.shiftKey) ? -1 : 1;
    let list = options;
    if (k === "ArrowLeft" || k === "ArrowRight") {
      const siblings = options.filter(b => b.parentNode === current?.parentNode);
      if (siblings.length > 1) list = siblings;
    }
    focus(list[(list.indexOf(current) + step + list.length) % list.length]);
  }
  return { activate, key };
}

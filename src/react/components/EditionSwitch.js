import React, { useEffect, useRef } from "react";
import { translations } from "../../data/i18n.js";
import { editionUrl } from "../../core/edition.js";
import { playCrossing } from "../../ui/editionCrossing.js";
import "../styles/editionSwitch.css";

const h = React.createElement;

export default function EditionSwitch({ classic = false, language, readSnapshot }) {
  const labels = translations[language] || translations.zh;
  const busy = useRef(false);
  const target = classic ? "new" : "classic";
  const description = labels[classic ? "edition.toNew" : "edition.toClassic"];

  function change() {
    if (busy.current || !readSnapshot?.()?.enabled) return;
    busy.current = true;
    const url = editionUrl(location.href, target);
    if (!classic || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      location.replace(url);
      return;
    }
    playCrossing(labels)
      .catch(error => console.warn("Crossing unavailable", error))
      .finally(() => location.replace(url));
  }

  useEffect(() => {
    function shortcut(event) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey
        || event.key.toLowerCase() !== "v" || !readSnapshot?.()?.enabled) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      change();
    }
    window.addEventListener("keydown", shortcut, true);
    return () => window.removeEventListener("keydown", shortcut, true);
  }, [classic, language, readSnapshot]);

  return h("div", { className: "tst-editions", "data-current-edition": classic ? "classic" : "new" },
    ...["new", "classic"].map(key => key === target
      ? h("button", {
          type: "button", key, "data-switch-edition": key, title: description,
          "aria-label": description, "aria-keyshortcuts": "V", onClick: change,
          onKeyDown(event) {
            if (event.key === "Enter" || event.key === " ") {
              event.stopPropagation();
              event.preventDefault();
              change();
            }
          },
        }, labels["edition." + key], h("kbd", null, "V"))
      : h("span", { key, "aria-current": "true" }, labels["edition." + key])),
  );
}

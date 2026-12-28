import { getBrowserStorage } from "./browserStorage.js";

// Both editions run on one origin. Only Classic uses namespaced game keys.
export const EDITION_KEY = "tst.preferredEdition.v1";
export const CLASSIC_PREFIX = "tst.classic.";
export const PROFILE_KEYS = [
  "tspin-traveler-save-v1",
  "tspin-traveler-meta-progress-v2",
  "tspin-traveler-meta-progress-v1",
];
const seededKey = CLASSIC_PREFIX + "initialized.v1";

export function chooseEdition(search, storage = getBrowserStorage()) {
  const requested = new URLSearchParams(search).get("edition");
  if (requested === "classic" || requested === "new") {
    try { storage?.setItem(EDITION_KEY, requested); } catch { /* URL still works. */ }
    return requested;
  }
  try {
    if (storage?.getItem(EDITION_KEY) === "classic") return "classic";
  } catch { /* Use the default when storage is unavailable. */ }
  return "new";
}

// Fork the original save and progression once. Never reseed an existing
// Classic profile, even if the user later resets part of it in that edition.
export function initializeClassic(storage = getBrowserStorage()) {
  if (!storage) return;
  try {
    if (storage.getItem(seededKey) !== null) return;
    if (!PROFILE_KEYS.some(key => storage.getItem(CLASSIC_PREFIX + key) !== null)) {
      for (const key of PROFILE_KEYS) {
        const raw = storage.getItem(key);
        if (!raw) continue;
        let value;
        try { value = JSON.parse(raw); } catch { continue; }
        if (value && typeof value === "object" && !Array.isArray(value)) {
          storage.setItem(CLASSIC_PREFIX + key, raw);
        }
      }
    }
    storage.setItem(seededKey, "1");
  } catch { /* Both games support playing without persistent storage. */ }
}

export function editionUrl(href, edition) {
  const url = new URL(href);
  url.searchParams.set("edition", edition);
  return url.href;
}

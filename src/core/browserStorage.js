// Some privacy settings throw when accessing the property itself, before
// a game's getItem/setItem error handling can run.
export function getBrowserStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

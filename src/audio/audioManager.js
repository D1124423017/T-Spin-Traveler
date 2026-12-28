import {
  FILE_SFX_EVENTS,
  FILE_SFX_MIX,
  pickFileSfxAssetKey,
} from "./audioEvents.js";
import { createCombatSfxMix } from "./combatSfxMix.js";

export function createFileSfxPlayer({
  assets,
  eventMap = FILE_SFX_EVENTS,
  mix = FILE_SFX_MIX,
  getContext,
  getDestination,
  getRecord,
  mixCombatSfx = createCombatSfxMix(),
  warn = console.warn,
} = {}) {
  const buffers = new Map();
  const loading = new Map();
  const failed = new Set();
  const rotationState = new Map();
  const voices = new Set();
  let downloads = new AbortController();

  const getAsset = (key) => assets?.[key] || null;

  async function loadBuffer(key) {
    const { signal } = downloads;
    if (signal.aborted) return null;
    const element = getAsset(key);
    const ctx = getContext?.();
    if (!element || !ctx || failed.has(key)) return null;
    const record = getRecord?.(element);
    if (record?.status === "error") {
      failed.add(key);
      return null;
    }
    if (buffers.has(key)) return buffers.get(key);
    if (loading.has(key)) return loading.get(key);

    // A key press during the splash screen can unlock Web Audio before the
    // media element's deferred src is assigned. Never decode the HTML page.
    const url = element.src || record?.url;
    if (!url) return null;
    const promise = fetch(url, { signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.arrayBuffer();
      })
      .then((arrayBuffer) => signal.aborted ? null : ctx.decodeAudioData(arrayBuffer))
      .then((buffer) => {
        if (signal.aborted) return null;
        buffers.set(key, buffer);
        return buffer;
      })
      .catch((error) => {
        // Page teardown may reject as TypeError, even on a successful URL.
        // Only the signal for this specific download can excuse a failure.
        if (signal.aborted) return null;
        failed.add(key);
        warn(`[T-Spin Traveler] SFX file fallback to synth: ${key}`, error);
        return null;
      })
      .finally(() => {
        if (loading.get(key) === promise) loading.delete(key);
      });
    loading.set(key, promise);
    return promise;
  }

  function preloadEvent(name) {
    for (const key of eventMap[name] || []) {
      if (!buffers.has(key) && !loading.has(key) && !failed.has(key)) loadBuffer(key);
    }
  }

  function preloadAll() {
    for (const keys of Object.values(eventMap)) {
      for (const key of keys) {
        if (!buffers.has(key) && !loading.has(key) && !failed.has(key)) loadBuffer(key);
      }
    }
  }

  function play(name, { when = 0, volume = 1 } = {}) {
    if (downloads.signal.aborted) return false;
    const ctx = getContext?.();
    const destination = getDestination?.();
    if (!ctx || !destination) return false;
    const key = pickFileSfxAssetKey(name, rotationState, eventMap);
    if (!key) return false;
    const buffer = buffers.get(key);
    if (!buffer) {
      preloadEvent(name);
      return false;
    }
    const at = when || ctx.currentTime;
    const cue = mixCombatSfx ? mixCombatSfx(name, at, rotationState.get(name) - 1)
      : { when: at, level: 1, rate: 1 };
    if (!cue) return true;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    if (cue.rate !== 1) source.playbackRate.value = cue.rate;
    gain.gain.value = (mix[name] ?? 1) * volume * cue.level;
    source.connect(gain);
    gain.connect(destination);
    voices.add(source);
    source.onended = () => voices.delete(source);
    source.start(cue.when);
    return true;
  }

  function stopAll() {
    for (const source of voices) source.stop();
    voices.clear();
  }

  function suspend() {
    downloads.abort();
    loading.clear();
    stopAll();
  }

  function resume() {
    if (downloads.signal.aborted) downloads = new AbortController();
  }

  return {
    play,
    stopAll,
    suspend,
    resume,
    preloadAll,
    preloadEvent,
    getLoadedCount: () => buffers.size,
    getFailedCount: () => failed.size,
  };
}

// Each document owns one playback session. An edition change can unload the
// document before play() settles, and the browser may later restore it.
export function createPlaybackController({
  audio, tracks, fileSfxPlayer, startMusic, updateMusicPlayback, saveGame,
  connectOutput = (context, master) => master.connect(context.destination),
  host = window, warn = console.warn,
}) {
  const playing = new WeakMap();
  const blocked = new Set();
  let away = false;

  function pauseMusicLoop(element) {
    playing.delete(element);
    if (!element.paused) element.pause();
  }

  function stopMusic() {
    for (const element of Object.values(tracks)) {
      if (!element) continue;
      element.volume = 0;
      pauseMusicLoop(element);
    }
    audio.currentMusicLoopKey = "";
  }

  async function playMusicLoopElement(key, element) {
    if (away || audio.muted || !element.src || playing.has(element)) return;
    if (element.ended || (Number.isFinite(element.duration) && element.currentTime >= element.duration - 0.05)) {
      element.currentTime = 0;
    }
    const attempt = {};
    playing.set(element, attempt);
    try {
      await element.play();
      if (playing.get(element) === attempt) blocked.delete(key);
    } catch (error) {
      // Ignore only the interruption we requested. A rejected autoplay or
      // a broken file on the active page must still surface.
      if (error?.name === "AbortError" && playing.get(element) !== attempt) return;
      if (!blocked.has(key)) {
        blocked.add(key);
        warn(`[T-Spin Traveler] Music loop playback blocked: ${key}`, error);
      }
    } finally {
      if (playing.get(element) === attempt) playing.delete(element);
    }
  }

  function applyAudioSettings() {
    if (!audio.master) return;
    const silent = away || audio.muted || audio.masterVolume <= 0;
    audio.master.gain.value = silent ? 0 : audio.masterVolume * audio.outputBoost;
    audio.musicGain.gain.value = audio.musicVolume;
    audio.sfxGain.gain.value = audio.sfxVolume;
    if (silent || audio.musicVolume <= 0) stopMusic();
    if (silent || audio.sfxVolume <= 0) fileSfxPlayer.stopAll();
  }

  function unlockAudio() {
    if (away || audio.muted) return;
    if (!audio.ctx) {
      const AudioContext = host.AudioContext || host.webkitAudioContext;
      if (!AudioContext) return;
      audio.ctx = new AudioContext();
      audio.master = audio.ctx.createGain();
      audio.musicGain = audio.ctx.createGain();
      audio.sfxGain = audio.ctx.createGain();
      applyAudioSettings();
      audio.musicGain.connect(audio.master);
      audio.sfxGain.connect(audio.master);
      connectOutput(audio.ctx, audio.master);
    }
    if (audio.ctx.state === "suspended") {
      audio.ctx.resume().then(() => {
        if (!away && !audio.muted) updateMusicPlayback();
      }).catch(() => {});
    }
    startMusic();
    fileSfxPlayer.preloadAll();
  }

  function toggleMute() {
    // The very first gesture can itself be a mute request.
    audio.muted = !audio.muted;
    applyAudioSettings();
    if (!audio.muted) {
      const ticking = audio.musicTimer != null;
      unlockAudio();
      if (ticking && !away) updateMusicPlayback();
    }
    saveGame();
  }

  function leave() {
    away = true;
    fileSfxPlayer.suspend();
    applyAudioSettings();
    for (const clock of ["musicTimer", "musicStepTimer"]) {
      if (audio[clock] != null) host.clearInterval(audio[clock]);
      audio[clock] = null;
    }
  }

  function restore() {
    if (!away) return;
    away = false;
    fileSfxPlayer.resume();
    applyAudioSettings();
    if (audio.ctx) unlockAudio();
  }

  host.addEventListener("pagehide", leave);
  host.addEventListener("pageshow", restore);
  return { unlockAudio, applyAudioSettings, toggleMute, playMusicLoopElement, pauseMusicLoop };
}

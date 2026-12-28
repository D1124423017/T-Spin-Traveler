const SAMPLE_RATE = 16000;
const DURATION = 8.4;
const TAU = 2 * Math.PI;
const MIX_TRIM = 0.75;
const cube = (x) => x * x * x;
const noop = () => {};

// A single buffer keeps transients on the same clock, even if rendering stalls.
// Synthesis uses its own noise stream so it never advances gameplay randomness.
function makeInvasionBuffer(context) {
  const buffer = context.createBuffer(2, SAMPLE_RATE * DURATION, SAMPLE_RATE);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  let seed = 0x6a8037;
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  }

  function layer(start, duration, pan, sample) {
    const offset = Math.round(start * SAMPLE_RATE);
    const count = Math.round(duration * SAMPLE_RATE);
    const l = MIX_TRIM * Math.sqrt((1 - pan) / 2);
    const r = MIX_TRIM * Math.sqrt((1 + pan) / 2);
    for (let i = 0; i < count; i++) {
      const value = sample(i / SAMPLE_RATE, i / (count - 1));
      left[offset + i] += value * l;
      right[offset + i] += value * r;
    }
  }

  // Descending hull vibration and a pulsing wash of displaced air.
  let air = 0;
  let engine = 0;
  layer(0, 1.8, -0.12, (t, u) => {
    air += 0.075 * (noise() - air);
    engine += (TAU / SAMPLE_RATE) * (57 + 40 * (1 - u) ** 2 + 2 * Math.sin(t * 19));
    const hull = 0.086 * Math.sin(engine) + 0.047 * Math.sin(engine * 1.69);
    const pulse = 0.83 + 0.17 * Math.sin(t * 32);
    return (hull + 0.32 * air) * pulse * Math.min(1, u * 5, (1 - u) * 4);
  });

  let charge = 0;
  layer(1.3, 1, 0.13, (t, u) => {
    charge += (TAU / SAMPLE_RATE) * (139 + 950 * cube(u) + 18 * Math.sin(t * 41));
    const arc = Math.sin(charge + 0.42 * Math.sin(charge * 1.31));
    return (0.12 * arc + 0.05 * noise()) * u * Math.min(1, (1 - u) * 16);
  });

  // Three short, staggered discharges with a falling beam and a slower recoil.
  [-0.54, 0.54, 0].forEach((pan, i) => {
    let beam = 0;
    let recoil = 0;
    let blast = 0;
    layer(2.35 + i * 0.5, 0.45, pan, (t, u) => {
      beam += (TAU / SAMPLE_RATE) * (115 + (1610 - 176 * i) * Math.exp(-20 * t));
      recoil += (TAU / SAMPLE_RATE) * (62 + 103 * Math.exp(-24 * t));
      blast += 0.36 * (noise() - blast);
      const hit = 0.2 * Math.sin(beam) * Math.exp(-12 * t)
        + 0.19 * Math.sin(recoil) * Math.exp(-7 * t)
        + 0.62 * blast * Math.exp(-18 * t);
      return hit * Math.min(1, t * 340, (1 - u) * 5);
    });
  });

  // A broad crack disperses into tiny, spatially scattered glass fragments.
  let crack = 0;
  layer(3.9, 0.4, 0, (t, u) => {
    crack += 0.72 * (noise() - crack);
    return (0.56 * crack + 0.17 * Math.sin(t * 520)) * Math.min(1, t * 450) * (1 - u) * cube(1 - u);
  });
  for (let i = 0; i < 32; i++) {
    const pitch = 1720 + 1900 * (noise() + 1);
    const scatter = i / 31;
    const duration = 0.14 + noise() * 0.06;
    layer(3.92 + 0.53 * scatter ** 1.5, duration, noise() * 0.9, (t, u) => {
      const glint = Math.sin(TAU * pitch * t * (1 - u * 0.04));
      return (glint + noise() * 0.35) * 0.077 * (1 - scatter * 0.66)
        * Math.min(1, t * 750) * cube(1 - u);
    });
  }

  // Leave the blackout silent. Alternate heel impacts and lighter sole scuffs.
  for (let i = 0; i < 7; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    let sole = 0;
    layer(5.5 + i * 0.36, 0.15, side * 0.24, (t, u) => {
      sole += 0.19 * (noise() - sole);
      const heel = Math.sin(TAU * t * (128 + side * 9 - 51 * u));
      const scuff = 0.34 * sole * (1 + Math.exp(-Math.abs(t - 0.054) * 120));
      return (0.12 * heel + scuff) * Math.min(1, t * 320) * cube(1 - u);
    });
  }

  // The gate gathers behind the steps, then collapses into a passing rush.
  for (const side of [-1, 1]) {
    let vortex = 0;
    let wind = 0;
    layer(5.54, 2.86, side * 0.8, (t, u) => {
      const rise = Math.min(1, t / 2.21);
      const fade = Math.max(0, (t - 2.21) / 0.65);
      const sweep = rise ** 2 * (1 - fade);
      wind += (0.05 + 0.38 * sweep) * (noise() - wind);
      vortex += (TAU / SAMPLE_RATE) * (78 + 420 * sweep + side * 7 + 15 * Math.sin(t * 14));
      const swirl = Math.sin(vortex + 1.2 * Math.sin(23 * t));
      const rush = Math.exp(-Math.abs(t - 2.21) * 7);
      return (0.058 * swirl + wind * (0.18 + 0.31 * rush)) * sweep * Math.min(1, (1 - u) * 12);
    });
  }

  return buffer;
}

export function startInvasionSound({ muted = false, volume = 1 } = {}) {
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (muted || !Number.isFinite(volume) || volume <= 0 || !Context) return noop;

  let context;
  let source;
  let master;
  let stopping = false;
  let closed = false;
  let timeout;

  function release() {
    if (closed) return;
    closed = true;
    clearTimeout(timeout);
    if (source) source.onended = null;
    try { source?.disconnect(); } catch {}
    try { master?.disconnect(); } catch {}
    try { context?.close()?.catch(noop); } catch {}
    source = null;
    master = null;
    context = null;
  }

  try {
    context = new Context();
    if (context.state === "suspended") context.resume()?.catch(release);
    source = context.createBufferSource();
    master = context.createGain();
    source.buffer = makeInvasionBuffer(context);
    master.gain.value = Math.min(1, volume);
    source.connect(master);
    master.connect(context.destination);
    source.onended = release;
    source.start(context.currentTime);
    // A blocked or suspended context may never deliver an ended event.
    timeout = setTimeout(release, (DURATION + 0.25) * 1000);
  } catch {
    release();
    return noop;
  }

  return function stop() {
    if (closed || stopping) return;
    stopping = true;
    if (context.state !== "running") {
      release();
      return;
    }
    try {
      const now = context.currentTime;
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0, now + 0.035);
      source.stop(now + 0.04);
      clearTimeout(timeout);
      timeout = setTimeout(release, 100);
    } catch {
      release();
    }
  };
}

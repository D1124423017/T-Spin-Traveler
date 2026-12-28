// The master gain can reach 3.2. Give WaveShaperNode a wider input range
// so the browser doesn't clamp the mix to +/-1 before applying the knee.
const RANGE = 4;
// A broad, smooth transition leaves headroom for peaks between samples
// when the hard drop, heavy hit and line clear land together.
const KNEE = 0.625;
const CEILING = 0.84;
const HALF = 4096;

function makeCurve() {
  const curve = new Float32Array(2 * HALF + 1);
  const span = CEILING - KNEE;
  for (let i = 1; i <= HALF; i++) {
    const level = i * RANGE / HALF;
    const over = (level - KNEE) / span;
    // Unit slope at the knee. No gain envelope, look-ahead or recovery
    // time that could delay a hit or turn down the next one.
    const value = level <= KNEE ? level : KNEE + span * over / Math.hypot(1, over);
    curve[HALF + i] = value;
    curve[HALF - i] = -value;
  }
  return curve;
}

export function connectPeakGuard(context, master) {
  const input = context.createGain();
  input.gain.value = 1 / RANGE;
  const guard = context.createWaveShaper();
  guard.curve = makeCurve();
  guard.oversample = "none";
  master.connect(input);
  input.connect(guard);
  guard.connect(context.destination);
}

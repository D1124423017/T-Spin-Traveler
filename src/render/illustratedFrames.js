// Nine painted key poses, exposed on the original sixteen-beat clock. Short
// anticipation before a strike and a longer recovery keep collision timing,
// damage, hit-stop and upgrade choices independent of the art's frame count.
const BEATS = Object.freeze({
  player: [0, 0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7, 8],
  enemy:  [0, 1, 2, 3, 4, 5, 5, 6, 6, 7, 7, 7, 8, 8, 8, 8],
  impact: [0, 1, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 8],
});
const images = new WeakMap();

// Arrange held frames around each strike. Anticipation length varies with
// the attack but all nine drawings appear at least once on the 16-beat line.
export function swordExposure(hit = 8) {
  const contact = Math.max(4, Math.min(11, hit));
  return Object.freeze(Array.from({ length: 16 }, (_, beat) => {
    const cel = beat <= contact
      ? Math.round(4 * beat / contact)
      : 4 + Math.round(4 * (beat - contact) / (15 - contact));
    return Object.freeze({ x: (cel % 3) * 448, y: Math.floor(cel / 3) * 448, w: 448, h: 448 });
  }));
}

export function markIllustratedSheet(image, path) {
  if (!path.includes("/engraved/")) return;
  if (path.includes("/motion/")) {
    const reaction = path.endsWith("/noa_hit.png");
    images.set(image, path.includes("/a_") || reaction ? BEATS.enemy : BEATS.player);
  }
  if (path.includes("/effects/")) images.set(image, BEATS.impact);
}

export function paintedFrame(image, beat) {
  const beats = images.get(image);
  if (!beats) return null;
  const index = beats[beat] ?? 8;
  const w = image.naturalWidth / 3;
  const h = image.naturalHeight / 3;
  return { x: index % 3 * w, y: Math.floor(index / 3) * h, w, h };
}

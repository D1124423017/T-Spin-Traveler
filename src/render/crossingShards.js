// Fixed mesh for a repeatable cut. Its random stream never touches game RNG.
export function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export const shots = [
  { time: 2.35, x: 1016, y: 345, radius: 285, source: 1 },
  { time: 2.85, x: 202, y: 106, radius: 237, source: 0 },
  { time: 3.35, x: 668, y: 482, radius: 255, source: 2 },
  { time: 3.90, x: 650, y: 365, radius: 1500, source: 2 },
];

export function fracturePlan() {
  const random = randomStream(9301);
  const vertices = Array.from({ length: 10 }, (_, row) =>
    Array.from({ length: 17 }, (_, col) => [
      // Keep each offset under a quarter-cell so neither diagonal can fold.
      col * 80 + (col && col < 16 ? (random() - .5) * 39 : 0),
      row * 80 + (row && row < 9 ? (random() - .5) * 39 : 0),
    ]));
  const fragments = [];
  function piece(points) {
    const [x, y] = [0, 1].map(i => points.reduce((sum, p) => sum + p[i], 0) / 3);
    const hit = shots.find(s => Math.hypot(x - s.x, y - s.y) < s.radius);
    const dx = x - hit.x, dy = y - hit.y;
    const distance = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx) + (random() - .5) * .7;
    const speed = 140 + random() * 440;
    const delay = distance / 1750 + random() * .075;
    fragments.push({
      points, x, y, time: hit.time + delay,
      dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed - 125,
      spin: (random() - .5) * 12, flip: 2 + random() * 7,
      depth: random() * 1.4 - .6, duration: .38 + random() * .44,
    });
  }
  for (let j = 0; j < 9; j++) {
    for (let i = 0; i < 16; i++) {
      const a = vertices[j][i], b = vertices[j][i + 1];
      const c = vertices[j + 1][i + 1], d = vertices[j + 1][i];
      if (random() < .5) { piece([a, b, c]); piece([c, d, a]); }
      else { piece([a, b, d]); piece([b, c, d]); }
    }
  }
  return fragments;
}

export function shatter(plate) {
  const intact = document.createElement("canvas");
  intact.width = plate.width;
  intact.height = plate.height;
  const backing = intact.getContext("2d");
  backing.drawImage(plate, 0, 0);
  backing.globalCompositeOperation = "destination-out";
  backing.lineWidth = 1.4;
  const fragments = fracturePlan().map(f => {
    const path = new Path2D();
    path.moveTo(...f.points[0]);
    path.lineTo(...f.points[1]);
    path.lineTo(...f.points[2]);
    path.closePath();
    const bounds = [0, 1].map(i => f.points.map(p => p[i]));
    const [x, y] = bounds.map(values => Math.floor(Math.min(...values)));
    const [right, bottom] = bounds.map(values => Math.ceil(Math.max(...values)));
    return { ...f, path, rect: [x, y, right - x, bottom - y], broken: false };
  });
  return function render(ctx, time) {
    for (const f of fragments) {
      if (time >= f.time && !f.broken) {
        backing.fill(f.path);
        backing.stroke(f.path);
        f.broken = true;
      }
    }
    ctx.drawImage(intact, 0, 0);
    if (time < 2.27) return;
    for (const f of fragments) {
      const t = time - f.time;
      if (t < -.08 || t >= f.duration) continue;
      ctx.save();
      if (t < 0) {
        ctx.strokeStyle = "#ffc3a4";
        ctx.lineWidth = 1.3;
        ctx.globalAlpha = 1 + t / .08;
        ctx.stroke(f.path);
      } else {
        const size = 1 / (1 + t * f.depth);
        ctx.translate(f.x + f.dx * t * size, f.y + f.dy * t * size + 690 * t * t);
        ctx.rotate(t * f.spin);
        ctx.scale(size * Math.cos(f.flip * t), size);
        ctx.translate(-f.x, -f.y);
        ctx.globalAlpha = Math.min(1, 1.45 * (1 - t / f.duration));
        ctx.clip(f.path);
        ctx.drawImage(plate, ...f.rect, ...f.rect);
        ctx.lineWidth = 3;
        ctx.strokeStyle = t < .22 ? "#ff775e" : "#a272c6";
        ctx.stroke(f.path);
      }
      ctx.restore();
    }
  };
}

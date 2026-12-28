import { randomStream, shatter, shots } from "./crossingShards.js";

export const DURATION = 8.4;
const clamp = n => Math.max(0, Math.min(1, n));
function ease(start, end, t) {
  const p = clamp((t - start) / (end - start));
  return p * p * (3 - 2 * p);
}

export function passage(t) {
  const stride = clamp((t - 5.41) / 2.43);
  return {
    step: Math.floor(Math.max(0, t - 5.41) / .09) % 8,
    x: 306 + 563 * stride,
    y: 676 - 100 * stride * stride,
    height: 309 - 157 * stride,
    gate: ease(5.18, 6.17, t),
    vanish: ease(7.49, 7.88, t),
    landing: ease(7.94, 8.37, t),
  };
}

function glow(ctx, x, y, width, height, color, strength = 1) {
  if (strength <= 0 || width <= 0 || height <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width, height);
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, color);
  light.addColorStop(1, color + "00");
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha *= clamp(strength);
  ctx.fillStyle = light;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function flare(ctx, x, y, radius, alpha) {
  if (alpha <= 0) return;
  glow(ctx, x, y, radius * 2.2, radius * 2.2, "#fd1737", alpha * .74);
  glow(ctx, x, y, radius * 4, radius * .09, "#ff8941", alpha);
  glow(ctx, x, y, radius * .14, radius * 1.5, "#ff5739", alpha);
  glow(ctx, x, y, radius * .43, radius * .43, "#fff6dc", alpha);
}

function fleet(ctx, art, t) {
  const fade = 1 - ease(3.99, 4.51, t);
  if (!fade) return;
  const formation = [
    [272, 222, 207, .24], [994, 157, 217, .38], [637, 164, 601, .68],
    [106, 247, 117, .04], [1164, 211, 127, .1],
  ];
  const ships = formation.map(([x, y, width, start], i) => {
    const arrival = ease(start, start + .99, t);
    return {
      x: x + (x - 640) * .47 * (1 - arrival) + (i === 2 ? 0 : Math.cos(t * 1.9 + i) * 12),
      y: y - (1 - arrival) * 310 + 7 * Math.cos(t * 3 + i),
      w: width * (.28 + arrival * .72) * (1 + .063 * Math.sin(t * 2 + i)),
      arrival,
    };
  });
  ctx.save();
  ctx.globalAlpha = fade;
  for (const i of [3, 4, 0, 1, 2]) {
    const { x, y, w, arrival } = ships[i];
    if (!arrival) continue;
    const leader = i === 2;
    const sprite = leader ? art.sovereign : art.sentinel;
    const h = w * sprite.height / sprite.width;
    glow(ctx, x, y, w * .54, h * .53, "#e71547", .39);
    ctx.save();
    ctx.translate(x, y);
    if (!leader) {
      // Front rank faces outward to cast. The rear guard faces the emperor.
      ctx.scale(i === 0 || i === 4 ? -1 : 1, 1);
      ctx.rotate(-.18 * (1 - arrival) + .035 * Math.sin(t * 2 + i));
      if (i > 2) ctx.globalAlpha *= .76;
    }
    ctx.drawImage(sprite, -w * (leader ? .5 : .589), -h * (leader ? .302 : .428), w, h);
    ctx.restore();
    const charge = Math.max(...shots.map(s => s.source === i
      ? ease(s.time - .94, s.time, t) * (1 - ease(s.time, s.time + .42, t)) : 0));
    flare(ctx, x, y, w * (.026 + .116 * charge), .6 + .4 * charge);
  }
  for (const s of shots) {
    const dt = t - s.time;
    if (dt < -.11 || dt > .57) continue;
    const { x, y } = ships[s.source];
    const dx = s.x - x, dy = s.y - y;
    const length = Math.hypot(dx, dy);
    const alpha = 1 - ease(.07, .34, dt);
    const r = s.time > 3.8 ? 1.9 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    for (const [color, width, opacity] of [["#fe1742", 62, .19], ["#ff1431", 27, .53], ["#ffd191", 9, 1], ["#ffffff", 3, 1]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * r * Math.max(.1, alpha);
      ctx.globalAlpha = alpha * opacity * fade;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(length * ease(-.11, 0, dt), 0);
      ctx.stroke();
    }
    ctx.restore();
    if (dt >= 0) {
      flare(ctx, s.x, s.y, r * (102 + dt * 360), 1 - ease(.025, .5, dt));
      ctx.save();
      ctx.globalAlpha = .88 * (1 - ease(0, .51, dt));
      ctx.strokeStyle = "#ffab77";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(s.x, s.y, (1 - (1 - dt) ** 3) * 321 * r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function sparks(ctx, dust, t) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const s of shots) {
    const dt = t - s.time;
    if (dt <= 0 || dt > .97) continue;
    for (const p of dust) {
      const distance = (95 + 545 * p.v) * dt;
      ctx.globalAlpha = clamp(1 - dt / (.36 + p.u * .6));
      ctx.strokeStyle = p.v > .5 ? "#ffe2ae" : "#ff5346";
      ctx.lineWidth = p.u * 2 + .42;
      const x = s.x + p.dx * distance, y = s.y + p.dy * distance + 372 * dt * dt;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + p.dx * 13 * p.v, y + (p.dy + dt * 1.7) * 13 * p.v);
      ctx.stroke();
    }
  }
  for (const p of dust) {
    const warm = t > 5.15;
    const life = .5 + .5 * Math.sin(p.u * 317 + t * 3.3);
    ctx.globalAlpha = life * ease(.25, 1.75, t) * (1 - ease(4, 4.95, t) + ease(5.15, 6.7, t));
    ctx.fillStyle = warm ? "#ffd885" : "#ff6263";
    const x = p.u * 1280 + 39 * Math.sin(p.u * 933 + t * .8);
    const y = 720 - (p.v * 750 + 42 * t) % 750;
    ctx.fillRect(x, y, p.v * 2.7 + 1, 1 + p.v * 2.7);
  }
  ctx.restore();
}

function survivor(ctx, art, t) {
  const { x, y, height, step, gate, vanish } = passage(t);
  const turn = ease(5.16, 5.43, t);
  if (gate) {
    const w = 399 * gate, h = w * 1.5;
    glow(ctx, 869, 355, 482, 424, "#ffa245", gate * .27);
    glow(ctx, 855, 588, 561, 52, "#ffc152", gate * .44);
    ctx.drawImage(art.astrolabe, 869 - w / 2, 350 - h / 2, w, h);
  }
  ctx.save();
  ctx.globalAlpha = 1 - vanish;
  glow(ctx, x, y + 1, height * .61, 12, gate ? "#ffd477" : "#8c73ff", .66);
  glow(ctx, x, y - height / 2, height * .58, height * .77, "#9773ff", .24);
  if (turn < 1) {
    const w = 270, h = w * art.traveler.height / art.traveler.width;
    ctx.save();
    ctx.globalAlpha = 1 - turn;
    ctx.drawImage(art.traveler, x - w / 2, y - h * .922 + Math.cos(t * 3) * 3, w, h);
    ctx.restore();
  }
  if (turn) {
    // Hand-painted walk cycle. Register on the planted foot, per frame.
    const fw = art.walk.width / 4, fh = art.walk.height / 2;
    const foot = [.94, .94, .94, .94, .95, .95, .95, .95][step];
    const size = height / .9;
    ctx.globalAlpha *= turn;
    ctx.drawImage(art.walk, (step % 4) * fw, Math.floor(step / 4) * fh, fw, fh,
      x - size * .55, y - size * foot, size, size);
  }
  ctx.restore();
}

export function createCrossingFilm(ctx, plate, art) {
  const breakCity = shatter(plate);
  const random = randomStream(274);
  const dust = Array.from({ length: 117 }, () => {
    const angle = random() * Math.PI * 2;
    return { u: random(), v: random(), dx: Math.cos(angle), dy: Math.sin(angle) };
  });
  return function draw(t) {
    const { landing } = passage(t);
    ctx.fillStyle = "#04050c";
    ctx.fillRect(0, 0, 1280, 720);
    ctx.save();
    if (t < 5) {
      const shake = shots.reduce((acc, shot) => {
        const dt = t - shot.time;
        return acc + (dt > 0 ? Math.exp(-dt * 10) : 0);
      }, 0);
      ctx.translate(9 * shake * Math.sin(121 * t), 7 * shake * Math.cos(95 * t));
      ctx.save();
      ctx.globalAlpha = 1 - ease(4.04, 4.85, t);
      breakCity(ctx, t);
      ctx.restore();
      ctx.fillStyle = "rgba(6, 2, 19," + .39 * ease(0, 2.06, t) + ")";
      ctx.fillRect(-16, -16, 1312, 752);
      fleet(ctx, art, t);
    }
    const push = ease(7.58, 8.37, t);
    ctx.translate(-869 * push, -294 * push);
    ctx.scale(1 + push, 1 + push);
    sparks(ctx, dust, t);
    survivor(ctx, art, t);
    ctx.restore();
    const bars = 17 * ease(0, 1.15, t) * (1 - ease(7.4, 8.16, t));
    ctx.fillStyle = "#04050c";
    ctx.fillRect(0, 0, 1280, bars);
    ctx.fillRect(0, 720 - bars, 1280, bars);
    if (push) {
      glow(ctx, 863, 326, 2020 * push, 1350 * push, "#fff8ce", push);
      ctx.save();
      ctx.globalAlpha = landing;
      ctx.drawImage(art.destination, 0, 0, 1280, 720);
      ctx.restore();
    }
  };
}

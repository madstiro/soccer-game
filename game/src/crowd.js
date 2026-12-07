// The crowd: rows of supporters in the stands around the pitch who bounce
// when their team attacks and erupt when a goal goes in, plus the confetti
// that rains down on a goal. All dots are placed once from the seed, so the
// stands look the same every load.
import { PITCH, VIEW } from './config.js';
import { makeRng, pick, range } from './rng.js';

const SHIRT_COLORS = ['#e8483f', '#2f6fe0', '#f2c14e', '#ffffff', '#37b24d', '#f783ac', '#9775fa'];
const CONFETTI_COLORS = ['#e8483f', '#2f6fe0', '#f2c14e', '#ffffff', '#37b24d'];

export function createCrowd(seed) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const dots = [];
  const rows = [
    { y0: 8, y1: 100, x0: 40, x1: VIEW.width - 40 },
    { y0: 700, y1: 792, x0: 40, x1: VIEW.width - 40 },
    { y0: 130, y1: 660, x0: 12, x1: 132 },
    { y0: 130, y1: 660, x0: VIEW.width - 132, x1: VIEW.width - 12 },
  ];
  for (const row of rows) {
    const count = Math.floor(((row.x1 - row.x0) * (row.y1 - row.y0)) / 260);
    for (let i = 0; i < count; i += 1) {
      dots.push({
        x: range(rng, row.x0, row.x1),
        y: range(rng, row.y0, row.y1),
        r: range(rng, 3.2, 5.2),
        color: pick(rng, SHIRT_COLORS),
        phase: range(rng, 0, Math.PI * 2),
        speed: range(rng, 4, 9),
      });
    }
  }
  return { dots, excitement: 0, confetti: [] };
}

/** Raise the crowd's excitement (0..1); it decays on its own. */
export function exciteCrowd(crowd, amount) {
  crowd.excitement = Math.min(1, crowd.excitement + amount);
}

/** Throw confetti from the top of the screen for a goal celebration. */
export function burstConfetti(crowd, rng) {
  for (let i = 0; i < 160; i += 1) {
    crowd.confetti.push({
      x: range(rng, 0, VIEW.width),
      y: range(rng, -40, -4),
      vx: range(rng, -30, 30),
      vy: range(rng, 40, 130),
      size: range(rng, 4, 8),
      color: pick(rng, CONFETTI_COLORS),
      spin: range(rng, -6, 6),
      angle: range(rng, 0, Math.PI * 2),
    });
  }
}

/** Step the excitement decay and the falling confetti. */
export function stepCrowd(crowd, dt) {
  crowd.excitement = Math.max(0, crowd.excitement - dt * 0.25);
  for (const c of crowd.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.angle += c.spin * dt;
  }
  crowd.confetti = crowd.confetti.filter((c) => c.y < VIEW.height + 20);
}

/** Draw the stands' crowd dots, bouncing with the excitement level. */
export function drawCrowd(ctx, crowd, time) {
  const excite = crowd.excitement;
  for (const dot of crowd.dots) {
    const bounce = Math.abs(Math.sin(time * dot.speed + dot.phase)) * (2 + excite * 9);
    ctx.fillStyle = dot.color;
    ctx.globalAlpha = 0.55 + excite * 0.45;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const c of crowd.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}

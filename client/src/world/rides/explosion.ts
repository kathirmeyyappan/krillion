import type { View } from '../biome';
import { INK } from '../characters';
import { halo } from '../light';
import { clamp, draw, hash, shade, tone } from '../pixels';
import { FIRE, SOOT } from './smoke';

const scrap = Array.from({ length: 6 }, (_, i) =>
  shade(
    draw(16, 16, (art) => {
      const at = (angle: number, reach: number): [number, number] => [8 + Math.cos(angle) * reach, 8 + Math.sin(angle) * reach];
      art.polygon([0, 1, 2, 3, 4].map((n) => at(n * 1.26 + hash(i, n) * 0.7, 3 + hash(i, n, 1) * 4)), tone(0.6)).rect(6, 5, 3, 2, tone(0.95));
    }),
    { ramp: ['#170d14', '#4e2a24', '#8f5b3b', '#c79a68'] },
  ).outline(INK),
);
const wheel = shade(
  draw(30, 30, (art) => {
    art.disc(15, 15, 13, 13, tone(0.25)).disc(15, 15, 8, 8, tone(0.8)).disc(15, 15, 2, 2, tone(0));
    for (let i = 0; i < 5; i++) art.line(15, 15, 15 + Math.cos(i * 1.257) * 8, 15 + Math.sin(i * 1.257) * 8, tone(0.35));
  }),
  { ramp: ['#0f0c18', '#2c2638', '#8f5b3b', '#c79a68'] },
).outline(INK);

/** Bounces lower each time. */
const bounce = (t: number, high: number) => Math.abs(Math.sin(t * 4.2)) * high * Math.exp(-t * 1.5);

/** Flash, fireball, flying scrap, and one wheel that keeps going. `x` and `y` are the middle on the road. */
export function explosion({ ctx, snap }: View, x: number, y: number, age: number) {
  const fade = clamp((2.5 - age) / 0.5);
  ctx.fillStyle = `rgba(10,7,14,${0.7 * fade})`;
  ctx.fillRect(snap(x - 46), y - 1, 92, 3);
  ctx.fillRect(snap(x - 30), y + 2, 60, 2);

  for (const [puffs, count, life, spread, seed] of [[SOOT, 26, 2.2, 74, 5], [FIRE, 22, 0.75, 52, 9]] as const) {
    for (let i = 0; i < count; i++) {
      const t = (age - hash(i, seed) * 0.16) / (life * (0.6 + hash(i, seed, 1) * 0.4));
      if (t < 0 || t > 1) continue;
      const angle = -Math.PI * hash(i, seed, 2);
      const reach = spread * (0.3 + hash(i, seed, 3) * 0.7) * t ** 0.35;
      const puff = puffs[clamp(Math.floor((t ** 0.4 + hash(i, seed, 4) * 0.5) * 4), 0, 4)];
      ctx.globalAlpha = clamp((1 - t) * 2) * 0.95;
      ctx.drawImage(puff.canvas, snap(x + Math.cos(angle) * reach * 1.25 - puff.width / 2), snap(y - 26 + Math.sin(angle) * reach - (seed === 5 ? t * 34 : 0) - puff.height / 2));
    }
  }
  ctx.globalAlpha = fade;

  for (let i = 0; i < 11; i++) {
    const [out, up] = [(hash(i, 21) - 0.5) * 300, 150 + hash(i, 22) * 170];
    const t = age * 1.05;
    const fall = up * t - 330 * t * t;
    const landed = up / 330;
    const piece = scrap[i % scrap.length];
    ctx.drawImage(piece.canvas, snap(x + out * Math.min(t, landed) - 8), snap(y - 12 - Math.max(0, fall)));
  }
  ctx.save();
  ctx.translate(snap(x + 20 + age * 150), snap(y - 14 - bounce(age, 70)));
  ctx.rotate(Math.round(age * 9 * 4) / 4);
  ctx.drawImage(wheel.canvas, -15, -15);
  ctx.restore();
  ctx.globalAlpha = 1;

  const flash = clamp(1 - age / 0.35);
  if (flash) halo(ctx, x, y - 34, 150, '#ffb45a', flash);
  if (age < 0.07) {
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.arc(x, y - 32, 40, 0, 7);
    ctx.fill();
  }
}

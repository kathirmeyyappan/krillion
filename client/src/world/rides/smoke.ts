import type { View } from '../biome';
import { halo } from '../light';
import { clamp, draw, fbm, hash, shade, tone, type Art, type Ramp } from '../pixels';
import { KM } from '../biome';
import type { Mover } from './ride';

const SIZES = [4, 7, 10, 14, 19];
const cloud = (ramp: Ramp) =>
  SIZES.map((size, i) =>
    shade(
      draw(size * 2 + 6, size * 2 + 6, (art) => {
        for (let y = -size - 2; y <= size + 2; y++) {
          for (let x = -size - 2; x <= size + 2; x++) {
            const edge = Math.hypot(x, y) / size + (fbm(x / 4 + 20, y / 4 + 20, 999, i) - 0.5) * 0.8;
            if (edge < 0.9) art.dot(size + 3 + x, size + 3 + y, tone(0.5 + (x - y) / size / 4 + (fbm(x / 3 + 50, y / 3, 999, i + 9) - 0.5) * 0.5));
          }
        }
      }),
      { ramp },
    ),
  );
export const SOOT = cloud(['#14111c', '#241f2e', '#3a3444', '#575062']);
export const STEAM = cloud(['#8b95a6', '#b4bdc9', '#dfe5ea', '#ffffff']);

export const FIRE = cloud(['#8a1f14', '#e0511f', '#ffa03c', '#ffe9a0']);

/** When the engine coughs. */
export const GAP = 1.55;
/** 0–1 just after a backfire, else 0. */
export const backfire = (time: number) => clamp(1 - (time % GAP) / 0.22) * (time > GAP ? 1 : 0);

/** Just after every third backfire, for long enough to see a face change. */
export const startled = (time: number) => time > GAP && Math.floor(time / GAP) % 3 === 1 && time % GAP < 0.7;

/** Puffs stay where they were made, so they stream behind as the ride moves on. */
export function trail({ ctx, time, snap }: View, trip: Mover, puffs: Art[], options: { x: number; y: number; every: number; life: number; size: number; rise: number; alpha: number; seed: number }) {
  const { x, y, every, life, size, rise, alpha, seed } = options;
  const now = trip.km(time);
  for (let i = Math.floor((time - life) / every); i * every < time; i++) {
    const born = i * every;
    if (born < 0) continue;
    const age = (time - born) / life;
    if (age > 1) continue;
    const cough = backfire(born) > 0.2 ? 1 : 0;
    const art = puffs[clamp(Math.floor((age ** 0.6 * 0.75 + hash(i, seed) * 0.25) * size + cough * 1.5), 0, SIZES.length - 1)];
    const px = x - (now - trip.km(born)) * KM - age * 10 + (hash(i, seed, 2) - 0.5) * (4 + 26 * age);
    const py = y - rise * age ** 0.8 * (0.55 + hash(i, seed, 1) * 0.9) + Math.sin(i * 0.9 + age * 5) * 5 * age;
    ctx.globalAlpha = alpha * clamp((1 - age) * 1.8);
    ctx.drawImage(art.canvas, snap(px - art.width / 2), snap(py - art.height / 2));
  }
  ctx.globalAlpha = 1;
}

/** Everything that comes out of the tractor, or off it. `x` and `y` are its middle on the road. */
export function fumes(view: View, trip: Mover, x: number, y: number) {
  const { ctx, time, snap } = view;
  const now = trip.km(time);
  /** Where something left behind at a moment is now. */
  const left = (born: number) => (now - trip.km(born)) * KM;

  // Oil, all along the road.
  ctx.fillStyle = '#0c0a12';
  for (let i = Math.max(0, Math.floor((time - 5) / 0.16)); i * 0.16 < time; i++) {
    const [born, wide] = [i * 0.16, 2 + hash(i, 41) * 5];
    const fallen = clamp((time - born) / 0.18);
    ctx.fillRect(snap(x + 12 - left(born)), snap(y - 16 + fallen ** 2 * (16 + hash(i, 42) * 3)), fallen < 1 ? 1 : wide, fallen < 1 ? 3 : 1);
  }

  trail(view, trip, SOOT, { x: x + 20, y: y - 80, every: 0.011, life: 1.9, size: 5, rise: 54, alpha: 0.95, seed: 1 });
  trail(view, trip, SOOT, { x: x + 16, y: y - 56, every: 0.04, life: 0.6, size: 2.4, rise: 16, alpha: 0.8, seed: 4 });
  trail(view, trip, STEAM, { x: x + 44, y: y - 46, every: 0.035, life: 0.8, size: 2.8, rise: 30, alpha: 0.75, seed: 2 });
  trail(view, trip, SOOT, { x: x - 62, y: y - 6, every: 0.05, life: 0.6, size: 2.2, rise: 10, alpha: 0.5, seed: 3 });

  // Every cough shakes loose a few bolts. They bounce, and stay where they land.
  for (let cough = Math.max(1, Math.floor(time / GAP) - 2); cough * GAP <= time; cough++) {
    const age = time - cough * GAP;
    for (let i = 0; i < 4; i++) {
      const fall = age * (1.1 + hash(cough, i) * 0.5);
      const height = fall < 0.75 ? 34 + fall * 90 - fall * fall * 180 : Math.max(0, Math.sin((fall - 0.75) * 7) * 9 * Math.exp((0.75 - fall) * 5));
      ctx.fillStyle = i % 2 ? '#8f8a96' : '#a0633c';
      ctx.fillRect(snap(x + (hash(cough, i, 1) - 0.4) * 60 - left(cough * GAP) + Math.min(fall, 1) * (hash(cough, i, 2) - 0.5) * 60), snap(y - 2 - Math.max(0, height)), 2 + (i % 2), 2);
    }
  }

  const bang = backfire(time);
  if (!bang) return;
  halo(ctx, x + 20, y - 80, 44, '#ff9a3c', bang);
  for (let i = 0; i < 14; i++) {
    const reach = (1 - bang) * 26 + 3;
    const angle = -Math.PI / 2 + (hash(i, Math.floor(time / GAP)) - 0.5) * 2;
    ctx.fillStyle = i % 2 ? '#ffd76a' : '#ff7a2c';
    ctx.fillRect(Math.round(x + 20 + Math.cos(angle) * reach), Math.round(y - 80 + Math.sin(angle) * reach), 2, 3);
  }
}

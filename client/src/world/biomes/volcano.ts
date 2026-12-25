import { air, live, type BiomeKind, type Layer, type Live } from '../biome';
import { fan } from '../characters';
import { falls, halo, lights, motes } from '../light';
import { hash, lerp, mod } from '../pixels';
import { VOLCANO } from './palettes';

const FLOWS = 10;

/** A column of smoke, leaning back in the wind. */
function plume(ctx: CanvasRenderingContext2D, puffs: Layer[], x: number, y: number, time: number, size: number, count: number, pace = 0.07) {
  for (let i = 0; i < count; i++) {
    const age = mod(time * pace + i / count, 1);
    const puff = puffs[Math.min(3, Math.floor(age * 4.6))];
    const side = puff.width! * size;
    ctx.globalAlpha = Math.min(1, (1 - age) * 2.4) * 0.92;
    const [dx, dy] = [-(age ** 1.7) * 380 + Math.sin(i * 2.4) * 24 * (0.4 + age), -(age ** 0.75) * 200];
    ctx.drawImage(puff.image!, Math.round(x + dx * size - side / 2), Math.round(y + dy * size - side / 2), side, side);
  }
  ctx.globalAlpha = 1;
}

export const volcano: BiomeKind = {
  id: 'volcano',
  contrast: ['#7df0ff', '#ffb03a'],
  make(look, art) {
    const { lava, earth, rim } = VOLCANO[look];
    const puffs = [art.puff0, art.puff1, art.puff2, art.puff3];

    const smoking: Live = ({ ctx, width, time, spots }) =>
      spots(art.range, 'vent').forEach(([x, y], i) => {
        if (x < -40 || x > width + 160) return;
        halo(ctx, x, y, 30, lava[2], 0.7);
        plume(ctx, puffs, x, y, time + i * 3, 0.25, 9, 0.05);
      });

    const behind: Live = ({ ctx, time, spots }) => {
      const [[x, y]] = spots(art.cone, 'crater');
      const blast = eruption(time);
      halo(ctx, x, y, 190, lava[2], 0.55 + blast * 0.45);
      plume(ctx, puffs, x, y, time, 1, 30);
      const spark = Math.floor(time * 9);
      if (hash(Math.floor(spark / 9), look) < 0.5 || spark % 9 > 1) return;
      let [bx, by] = [x - 40 - hash(spark, 1) * 120, y - 160];
      halo(ctx, bx, by + 40, 150, '#c9b8ff', 0.6);
      ctx.fillStyle = '#f4ecff';
      for (let i = 0; i < 12; i++) {
        const next = bx + (hash(spark, i) - 0.5) * 30;
        for (let step = 0; step < 11; step++) ctx.fillRect(Math.round(lerp(bx, next, step / 11)), Math.round(by + step), i < 5 ? 2 : 1, 1);
        [bx, by] = [next, by + 11];
      }
    };

    /** How hard it is erupting, 0–1. It has a go every eight seconds. */
    const eruption = (time: number) => (time % 8 < 3.4 ? Math.sin(((time % 8) / 3.4) * Math.PI) ** 0.6 : 0);
    const erupting: Live = ({ ctx, time, spots }) => {
      const [[x, y]] = spots(art.cone, 'crater');
      const { width = 0, height = 0 } = art.cone;
      ctx.drawImage(art.flows.image!, 0, (Math.floor(time * 8) % FLOWS) * height, width, height, x - width / 2, y - 10, width, height);
      const blast = eruption(time);
      if (!blast) return;
      for (let i = 0; i < 170; i++) {
        const age = mod(time * 0.45 + hash(i, 3), 1);
        const [vx, vy] = [(hash(i, 4) - 0.5) * 300, 130 + hash(i, 5) * 190];
        ctx.fillStyle = lava[age < 0.25 ? 5 : age < 0.5 ? 4 : age < 0.75 ? 3 : 2];
        const size = i % 7 ? (i % 2) + 1 : 4;
        ctx.fillRect(Math.round(x + vx * age), Math.round(y - (vy * age * 1.6 - 330 * age * age) * (0.4 + blast * 0.6)), size, size + (age < 0.3 ? 3 : 0));
      }
      halo(ctx, x, y - 14, 80, lava[4], blast * 0.8);
    };

    /** Bubbles that swell and burst, and a shimmer. */
    const river: Live = ({ ctx, width, ground, scroll, time }) => {
      for (let i = 0; i < 18; i++) {
        const x = Math.round(mod(hash(i, 61) * 1500 - scroll * 0.72, 1500)) - 60;
        if (x > width + 40) continue;
        const y = ground - 20 - Math.round(hash(i, 62) * 30);
        const t = mod(time * (0.22 + hash(i, 63) * 0.1) + hash(i, 64), 1);
        if (t < 0.55) {
          const size = Math.round(Math.sin((t / 0.55) * Math.PI * 0.5) * 4);
          ctx.fillStyle = lava[3];
          ctx.fillRect(x - size, y - size + 1, size * 2, size);
          ctx.fillRect(x - size + 1, y - size, size * 2 - 2, 1);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x - size + 2, y - size + 2, 1, 1);
        } else if (t < 0.65) {
          ctx.fillStyle = lava[5];
          for (const dx of [-8, -3, 4, 9]) ctx.fillRect(x + dx, Math.round(y - (t - 0.55) * 150 + Math.abs(dx)), 1, 2);
        }
      }
      ctx.fillStyle = lava[5];
      for (let i = 0; i < 40; i++) {
        const x = mod(hash(i, 71) * 1500 - scroll * 0.72 + time * (6 + hash(i, 72) * 10), 1500) - 40;
        ctx.globalAlpha = Math.max(0, Math.sin(time * 1.5 + i * 2)) * 0.8;
        ctx.fillRect(Math.round(x), Math.round(ground - 8 - hash(i, 73) * 54), 3 + hash(i, 74) * 9, 1);
      }
      ctx.globalAlpha = 1;
    };
    const shining: Live = ({ ctx, width, ground, time }) => {
      for (let x = 0; x < width + 140; x += 140) halo(ctx, x, ground - 30, 130, lava[1], 0.42 + Math.sin(time * 1.3 + x) * 0.08);
    };
    /** Ash comes down in slow, swaying flakes, some of it close to the camera. */
    const ash: Live = ({ ctx, width, height, scroll, time }) => {
      for (let i = 0; i < 130; i++) {
        const close = i % 9 === 0;
        const pace = close ? 1.7 : 0.6 + hash(i, 1) * 0.5;
        const x = mod(hash(i, 2) * width * 2 - scroll * pace - time * 14 * pace + Math.sin(time * pace + i) * 12, width + 10) - 5;
        const y = mod(hash(i, 3) * height + time * 26 * pace, height + 6) - 3;
        ctx.globalAlpha = close ? 0.75 : 0.5;
        ctx.fillStyle = earth[close ? 6 : 5];
        ctx.fillRect(Math.round(x), Math.round(y), close ? 3 : 1, close ? 2 : 1);
      }
      ctx.globalAlpha = 1;
    };

    return {
      name: look ? 'Bluefire Crater' : 'Mount Grumble',
      sky: art.sky,
      rim,
      idle: fan,
      layers: [
        live(0.029, smoking),
        art.range,
        art.glow,
        live(0.089, behind),
        art.cone,
        live(0.091, erupting),
        art.smoke,
        art.cliffs,
        live(0.151, falls(art.cliffs, 'fall', 120)),
        live(0.152, lights(art.cliffs, { fall: [lava[2], 46] })),
        art.fumes,
        art.pillars,
        art.river,
        live(0.721, river),
        air(0.74, shining),
        art.road,
        air(1.1, ash),
        air(1.2, motes(34, lava[3], 1, 0.9, 40)),
        air(1.3, motes(8, lava[2], 2, 1.3, 50)),
        art.teeth,
      ],
    };
  },
};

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
    const { lava, near, earth, rim } = VOLCANO[look];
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

    /** Circles the crater, and breathes out now and then. */
    const flying: Live = ({ ctx, width, ground, scroll, time, snap }) => {
      const x = snap(mod(time * 34 - scroll * 0.12, width + 700) - 260);
      const y = snap(ground - 330 + Math.sin(time * 0.9) * 16);
      const breath = mod(time, 6) / 1.4;
      if (breath < 1) {
        for (let i = 0; i < 40; i++) {
          const age = mod(time * 1.6 + hash(i), 1);
          ctx.globalAlpha = 1 - age;
          ctx.fillStyle = lava[age < 0.3 ? 5 : age < 0.6 ? 3 : 2];
          const size = 1 + age * 7;
          ctx.fillRect(x + 132 + age * 86, y + 44 + age * 26 + (hash(i, 1) - 0.5) * age * 40, size, size);
        }
        ctx.globalAlpha = 1;
        halo(ctx, x + 160, y + 54, 60, lava[3], Math.sin(breath * Math.PI) * 0.8);
      }
      ctx.drawImage(art.dragon.image!, 0, (Math.floor(time * 7) % 6) * 90, 150, 90, x, y, 150, 90);
    };

    const smithing: Live = ({ ctx, time, spots }) => {
      const [[cx, cy]] = spots(art.forge, 'chimney');
      plume(ctx, puffs, cx, cy, time, 0.45, 12, 0.09);
      const [[x, y]] = spots(art.forge, 'anvil');
      const strike = mod(time, 1.6);
      if (strike > 0.5) return;
      halo(ctx, x, y, 60, lava[4], 1 - strike * 2);
      ctx.fillStyle = lava[5];
      for (let i = 0; i < 16; i++) ctx.fillRect(Math.round(x + (hash(i, Math.floor(time / 1.6)) - 0.5) * 240 * strike), Math.round(y - hash(i, 2) * 130 * strike + 260 * strike * strike), 2, 2);
    };

    /** Things that live in the lava, or at least visit it. */
    const river: Live = ({ ctx, width, ground, scroll, time }) => {
      for (let i = 0; i < 18; i++) {
        const x = Math.round(mod(hash(i, 61) * 1500 - scroll * 0.72, 1500)) - 60;
        if (x > width + 40) continue;
        const y = ground - 20 - Math.round(hash(i, 62) * 30);
        const t = mod(time * (0.22 + hash(i, 63) * 0.1) + hash(i, 64), 1);
        if (i % 3 === 0) {
          const jump = (t - 0.75) * 4;
          if (jump < 0) continue;
          const [fx, fy] = [x + jump * 64, y + 8 - Math.sin(jump * Math.PI) * 60];
          halo(ctx, fx, fy, 22, lava[3], 0.7);
          ctx.save();
          ctx.translate(Math.round(fx), Math.round(fy));
          ctx.rotate(Math.round((jump - 0.5) * 8) * 0.25);
          ctx.drawImage(art.fish.image!, -11, -8);
          ctx.restore();
        } else if (t < 0.55) {
          const size = Math.round(Math.sin((t / 0.55) * Math.PI * 0.5) * 6);
          ctx.fillStyle = lava[4];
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
    const cooking: Live = ({ ctx, time, spots }) => {
      const [[x, y]] = spots(art.turtle, 'chimney');
      plume(ctx, puffs, x, y, time, 0.14, 7, 0.16);
    };

    /** Little flames that hide behind the road and pop up to stare. */
    const sprites: Live = ({ ctx, width, time, spots }) =>
      spots(art.road, 'peek').forEach(([x, y], i) => {
        const up = Math.max(0, Math.sin(time * 0.8 + i * 1.9)) ** 0.5 * 15;
        if (up < 1 || x < -20 || x > width + 20) return;
        const top = Math.round(y - up);
        halo(ctx, x, top + 4, 34, lava[2], 0.6);
        const flick = Math.round(Math.sin(time * 11 + i));
        ctx.fillStyle = lava[2];
        ctx.fillRect(x - 6, top + 3, 12, up);
        ctx.fillRect(x - 4, top, 8, 4);
        ctx.fillRect(x - 2 + flick, top - 5, 3, 6);
        ctx.fillStyle = lava[4];
        ctx.fillRect(x - 4, top + 5, 8, up);
        ctx.fillStyle = near[0];
        const blink = mod(time + i, 2.7) < 0.12 ? 1 : 3;
        ctx.fillRect(x - 3, top + 6, 2, blink);
        ctx.fillRect(x + 2, top + 6, 2, blink);
      });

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
        air(0.12, flying),
        art.cliffs,
        live(0.151, falls(art.cliffs, 'fall', 120)),
        live(0.152, lights(art.cliffs, { fall: [lava[2], 46] })),
        art.skull,
        live(0.201, lights(art.skull, { eye: [lava[2], 60], mouth: [lava[3], 90] })),
        art.heat,
        live(0.299, smithing),
        art.forge,
        live(0.301, lights(art.forge, { window: [lava[2], 28], furnace: [lava[3], 90] })),
        art.fumes,
        art.pillars,
        live(0.501, lights(art.pillars, { crystal: [lava[3], 44] })),
        art.river,
        live(0.721, river),
        live(0.729, cooking),
        art.turtle,
        live(0.731, lights(art.turtle, { window: [lava[3], 24] })),
        air(0.74, shining),
        live(0.99, sprites),
        art.road,
        air(1.1, ash),
        air(1.2, motes(34, lava[3], 1, 0.9, 40)),
        air(1.3, motes(8, lava[2], 2, 1.3, 50)),
        art.teeth,
      ],
    };
  },
};

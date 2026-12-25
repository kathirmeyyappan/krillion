import { air, live, type BiomeKind, type Live } from '../biome';
import { gaze } from '../characters';
import { lights, motes } from '../light';
import { hash, mod } from '../pixels';
import { CAVE } from './palettes';

/** Glow-worms on the ceiling, like a sky full of stars. */
const worms: Live = ({ ctx, width, ground, scroll, time }) => {
  for (let i = 0; i < 170; i++) {
    const x = mod(hash(i, 1) * 1400 - scroll * 0.06, 1400);
    if (x > width) continue;
    const twinkle = 0.35 + 0.65 * Math.sin(time * (0.5 + hash(i, 2)) + i * 3) ** 2;
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = i % 5 ? '#8ff4ff' : '#f0ffff';
    const y = hash(i, 3) ** 1.7 * ground * 0.6;
    ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    if (i % 4 === 0) {
      ctx.globalAlpha = twinkle * 0.3;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 4 + hash(i, 4) * 12);
    }
  }
  ctx.globalAlpha = 1;
};

/** Drops from the ceiling, and rings where they land in the lake. */
const drips: Live = ({ ctx, width, ground, scroll, time }) => {
  ctx.fillStyle = '#c8f8ff';
  for (let i = 0; i < 9; i++) {
    const beat = time / (3 + hash(i, 1) * 3) + hash(i, 2);
    const t = mod(beat, 1) * 3;
    const x = Math.round(mod(hash(i, Math.floor(beat)) * width * 1.3 - scroll * 0.16, width + 40) - 20);
    const land = Math.round(ground - 38 + hash(i, 3) * 30);
    if (t < 0.5) ctx.fillRect(x, Math.round(land * (t / 0.5) ** 2), 1, 4);
    else if (t < 1.4) {
      const ring = (t - 0.5) * 22;
      ctx.globalAlpha = 1 - (t - 0.5) / 0.9;
      ctx.fillRect(Math.round(x - ring), land, 4, 1);
      ctx.fillRect(Math.round(x + ring - 4), land, 4, 1);
      ctx.fillRect(Math.round(x - ring * 0.6), land - 1, Math.round(ring * 1.2), 1);
      ctx.globalAlpha = 1;
    }
  }
};

const { ice, rose } = CAVE;

export const cave: BiomeKind = {
  id: 'cave',
  contrast: ['#ffe066'],
  make: (_, art) => ({
    name: 'Crystal Hollow',
    sky: art.sky,
    rim: CAVE.rim,
    idle: gaze,
    layers: [
      art.columns,
      air(0.06, worms),
      art.mist,
      art.roof,
      art.giants,
      live(0.131, lights(art.giants, { ice: [ice.mid, 170], rose: [rose.mid, 130] })),
      art.lake,
      live(0.161, drips),
      art.ceiling,
      art.garden,
      live(0.481, lights(art.garden, { ice: [ice.mid, 70], rose: [rose.mid, 110] })),
      art.road,
      live(1, lights(art.road, { ice: [ice.mid, 44], rose: [rose.mid, 40] })),
      air(1.1, motes(26, '#8fe8ff', 1, 0.8, 2)),
      art.fangs,
    ],
  }),
};

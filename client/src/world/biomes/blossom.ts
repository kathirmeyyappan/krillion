import { air, live, type BiomeKind, type Live } from '../biome';
import { sneeze } from '../characters';
import { flock, halo } from '../light';
import { hash, mod } from '../pixels';
import { BLOSSOM } from './palettes';

const sun: Live = ({ ctx, width, ground, time }) => halo(ctx, width * 0.66, ground - 280, 220, '#ffe8cc', 0.34 + Math.sin(time * 0.5) * 0.03);

const glinting: Live = ({ ctx, width, ground, scroll, time }) => {
  ctx.fillStyle = '#fffaf0';
  for (let i = 0; i < 60; i++) {
    const down = hash(i, 1);
    ctx.globalAlpha = Math.max(0, Math.sin(time * (0.7 + hash(i, 2)) + i * 2)) * 0.8;
    ctx.fillRect(Math.round(mod(hash(i, 3) * width - scroll * 0.13, width)), Math.round(ground - 56 + down * 40), Math.round(4 + down * 12), 1);
  }
  ctx.globalAlpha = 1;
};

/** Petals come down in gusts, turning over as they go. */
const falling: Live = ({ ctx, width, ground, scroll, time }) => {
  const gust = Math.sin(time * 0.3) * 40 + Math.sin(time * 0.7) * 18;
  for (let i = 0; i < 120; i++) {
    const close = i % 8 === 0;
    const pace = close ? 1.5 : 0.55 + hash(i, 1) * 0.5;
    const x = mod(hash(i, 2) * width * 2 - scroll * pace - (time * 22 + gust) * pace + Math.sin(time * 1.4 * pace + i) * 14, width + 10) - 5;
    const y = mod(hash(i, 3) * ground + time * 24 * pace + Math.cos(time * 1.9 + i) * 5, ground + 6) - 3;
    const turn = Math.sin(time * 4 * pace + i);
    ctx.fillStyle = BLOSSOM.petals[turn > 0 ? 4 : 3];
    const size = close ? 3 : 2;
    ctx.fillRect(Math.round(x), Math.round(y), size, Math.abs(turn) > 0.5 ? size - 1 : 1);
  }
};

export const blossom: BiomeKind = {
  id: 'blossom',
  contrast: ['#3cffd0'],
  make: (_, art) => ({
    name: 'Blossom Lake',
    sky: art.sky,
    rim: BLOSSOM.rim,
    idle: sneeze,
    layers: [
      air(0.01, sun),
      art.great,
      air(0.05, flock(7, '#ffffff', 0.4)),
      art.hills,
      art.mist,
      art.shore,
      art.lake,
      live(0.14, glinting),
      art.gate,
      art.groves,
      art.bank,
      art.road,
      air(1.1, falling),
    ],
  }),
};

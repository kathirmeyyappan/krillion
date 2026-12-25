import { air, live, type BiomeKind, type Live } from '../biome';
import { fan } from '../characters';
import { flock, halo, herd, motes } from '../light';
import { SAVANNAH } from './palettes';

/** Heat around the sun, and a slow shimmer over the plain. */
const glare: Live = ({ ctx, width, ground, time }) => {
  halo(ctx, width * 0.66, ground - 170, 260, '#ffb35a', 0.4 + Math.sin(time * 0.6) * 0.04);
  ctx.fillStyle = '#ffe6a8';
  for (let i = 0; i < 9; i++) {
    ctx.globalAlpha = 0.05 + 0.05 * Math.sin(time * 1.6 + i * 2);
    ctx.fillRect(0, Math.round(ground - 44 - i * 5 + Math.sin(time + i) * 2), width, 2);
  }
  ctx.globalAlpha = 1;
};

export const savannah: BiomeKind = {
  id: 'savannah',
  contrast: ['#7dfff0'],
  make: (_, art) => ({
    name: 'Golden Savannah',
    sky: art.sky,
    rim: SAVANNAH.rim,
    idle: fan,
    layers: [
      art.peak,
      art.dust,
      air(0.06, flock(11, '#5a2338', 0.34)),
      art.plain,
      air(0.08, glare),
      live(0.155, herd(art.giraffes, 6, 0.155, [420, 505, 610], 7, 18)),
      art.meadow,
      live(0.25, herd(art.elephants, 6, 0.25, [0, 110, 270], 11, 24)),
      live(0.251, herd(art.calf, 6, 0.25, [206], 11, 24)),
      art.shade,
      art.stones,
      art.road,
      air(1.1, motes(30, '#ffcf7a', 1, 0.9, 5)),
    ],
  }),
};

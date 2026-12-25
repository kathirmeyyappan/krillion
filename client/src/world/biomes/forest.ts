import { air, live, type BiomeKind, type Layer, type Live } from '../biome';
import { sneeze } from '../characters';
import { beams, falls, flock, halo, lights, motes } from '../light';
import { hash } from '../pixels';

const sun: Live = ({ ctx, width, ground, time }) => halo(ctx, width * 0.66, ground - 290, 210, '#ffe0a0', 0.36 + Math.sin(time * 0.7) * 0.04);

const turning = (mill: Layer, sails: Layer): Live => (view) => {
  const { ctx, time, spots } = view;
  const [[x, y]] = spots(mill, 'hub');
  if (x < -160 || x > view.width + 160) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.36);
  ctx.drawImage(sails.image!, -150, -150);
  ctx.restore();
};

/** Hares sit up, then bolt when anyone gets close. */
const hares: Live = ({ ctx, width, ground, into, time }) => {
  for (const at of [0.55, 1.18, 1.27, 2.4]) {
    const fled = Math.max(0, into - at + 0.17);
    const x = Math.round(width * 0.22 + (at - into) * 720 + fled * 1500);
    if (x < -20 || x > width + 20) continue;
    const y = Math.round(ground + 1 - (fled ? Math.abs(Math.sin(fled * 26)) * 9 : 0));
    const ears = !fled && time % 3 < 0.2 ? 1 : 0;
    ctx.fillStyle = '#1d2a2c';
    ctx.fillRect(x - 5, y - 6, 9, 6);
    ctx.fillRect(x + 2, y - 10, 5, 5);
    ctx.fillRect(x + (fled ? -1 : 2), y - 16 + ears, fled ? 5 : 2, fled ? 2 : 7);
    ctx.fillRect(x + (fled ? 0 : 5), y - 15, fled ? 4 : 1, fled ? 7 : 6);
    ctx.fillStyle = '#ffedb0';
    ctx.fillRect(x - 6, y - 5, 2, 2);
    ctx.fillRect(x + 5, y - 9, 1, 1);
  }
};

export const forest: BiomeKind = {
  id: 'forest',
  contrast: ['#ffd95a'],
  make: (_, art) => ({
    name: 'Windmill Woods',
    sky: art.sky,
    rim: '#ffedb0',
    idle: sneeze,
    layers: [
      air(0.01, sun),
      art.peaks,
      live(0.026, falls(art.peaks, 'fall', 200)),
      art.dawn,
      air(0.06, flock(9, '#1c4e5e', 0.3)),
      art.valley,
      live(0.071, falls(art.valley, 'fall', 170)),
      art.morning,
      art.woods,
      art.haze,
      art.mill,
      live(0.331, lights(art.mill, { window: ['#ffb84d', 30]})),
      live(0.332, turning(art.mill, art.sails)),
      air(0.333, beams('#ffe6a8', 0.15)),
      art.fog,
      art.grove,
      art.dew,
      art.wayside,
      live(0.99, hares),
      art.road,
      live(1, lights(art.road, { bloom: ['#ffb347', 12] })),
      air(1.1, motes(34, '#ffd98a', 1, 0.8)),
      air(1.2, motes(9, '#e8ff9a', 2, 1.2, 1)),
      art.canopy,
      art.undergrowth,
      air(1.7, beams('#ffe6a8', 0.05)),
    ],
  }),
};

import { air, live, type BiomeKind, type Layer, type Live } from '../biome';
import { sneeze } from '../characters';
import { beams, falls, flock, halo, lights, motes } from '../light';
import { clamp, hash, mod } from '../pixels';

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

/** It opens its eyes as you go by, watches you pass, and nods off again. */
const waking = (giant: Layer): Live => ({ ctx, width, time, spots }) => {
  const [[left], [right]] = spots(giant, 'eye');
  const aside = (left + right) / 2 / width - 0.5;
  const near = clamp(1.5 - Math.abs(aside) * 5);
  const open = time % 5 < 0.14 ? 0 : Math.round(near * 5);
  for (const [x, y] of open ? spots(giant, 'eye') : []) {
    halo(ctx, x, y, 34, '#8dffd8', near * 0.7);
    ctx.fillStyle = '#d8fff0';
    ctx.fillRect(x - 8, y - Math.ceil(open / 2), 16, open);
    ctx.fillStyle = '#123c40';
    ctx.fillRect(Math.round(x - 2 - clamp(aside * 14, -1, 1) * 4), y - Math.ceil(open / 2), 4, open);
  }
  const [[x, y]] = spots(giant, 'nest');
  ctx.fillStyle = '#ffd27a';
  for (let i = 0; i < 3; i++) if (hash(Math.floor(time * 2), i) > 0.4) ctx.fillRect(Math.round(x) - 6 + i * 5, y - 3, 2, 3);
};

/** Spores drift up off the big caps. */
const spores = (grove: Layer): Live => ({ ctx, time, spots }) =>
  spots(grove, 'cap').forEach(([x, y], i) => {
    halo(ctx, x, y + 10, 52, '#46d3c8', 0.42 + Math.sin(time * 1.4 + i) * 0.12);
    ctx.fillStyle = '#c9fff0';
    for (let j = 0; j < 7; j++) {
      const age = mod(time * 0.14 + hash(i, j), 1);
      ctx.globalAlpha = Math.sin(age * Math.PI);
      ctx.fillRect(Math.round(x + (hash(i, j, 1) - 0.5) * 60 + Math.sin(time + j) * 6), Math.round(y - age * 70), 1, 1);
    }
    ctx.globalAlpha = 1;
  });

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
      live(0.071, falls(art.valley, 'fall', 130)),
      live(0.072, lights(art.valley, { window: ['#ffb84d', 14] })),
      art.morning,
      art.woods,
      art.village,
      live(0.201, lights(art.village, { window: ['#ffb84d', 26], lantern: ['#ffc566', 18] })),
      art.haze,
      art.giant,
      live(0.271, waking(art.giant)),
      art.mill,
      live(0.331, lights(art.mill, { window: ['#ffb84d', 30], lantern: ['#ffc566', 24] })),
      live(0.332, turning(art.mill, art.sails)),
      air(0.333, beams('#ffe6a8', 0.15)),
      art.fog,
      art.grove,
      live(0.451, lights(art.grove, { window: ['#ffb84d', 44], lantern: ['#ffc566', 32], owl: ['#ffd36a', 26] })),
      live(0.452, spores(art.grove)),
      art.dew,
      art.wayside,
      live(0.721, lights(art.wayside, { lantern: ['#ffc566', 40], candle: ['#ffd98a', 14] })),
      live(0.99, hares),
      art.road,
      live(1, lights(art.road, { lantern: ['#ffc566', 58], bloom: ['#ffb347', 12], den: ['#ffb84d', 34], gem: ['#46d3c8', 16] })),
      air(1.1, motes(34, '#ffd98a', 1, 0.8)),
      air(1.2, motes(9, '#e8ff9a', 2, 1.2, 1)),
      art.canopy,
      art.undergrowth,
      air(1.7, beams('#ffe6a8', 0.05)),
    ],
  }),
};

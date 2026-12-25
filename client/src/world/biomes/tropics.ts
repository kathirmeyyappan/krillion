import { air, live, type BiomeKind, type Layer, type Live } from '../biome';
import { groove } from '../characters';
import { flock, halo } from '../light';
import { hash, mod } from '../pixels';
import { TROPICS } from './palettes';

const HORIZON = 104;

/** Sun on the water, and small waves running up the sand. */
const waves: Live = ({ ctx, width, ground, scroll, time }) => {
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 130; i++) {
    const down = hash(i, 1) ** 1.4;
    const x = mod(hash(i, 2) * (width + 200) - scroll * 0.1, width + 200) - 100;
    ctx.globalAlpha = Math.max(0, Math.sin(time * (0.9 + hash(i, 3)) + i * 2)) * (0.9 - Math.abs(x / width - 0.66) * 0.7);
    ctx.fillRect(Math.round(x), Math.round(ground - HORIZON + 3 + down * 78), Math.round(2 + down * 12 * hash(i, 4)), 1);
  }
  for (let row = 0; row < 3; row++) {
    const age = mod(time * 0.11 + row / 3, 1);
    ctx.globalAlpha = Math.sin(age * Math.PI) * 0.85;
    for (let x = 0; x < width; x += 3) {
      const at = x + scroll * 0.3;
      const y = ground - 40 + age * 26 + Math.sin(at / 47 + row * 2) * 3 + Math.sin(at / 17 + row) * 1.5;
      ctx.fillRect(x, Math.round(y), 3, hash(Math.floor(at / 9), row) > 0.3 ? 2 : 1);
    }
  }
  ctx.globalAlpha = 1;
};

/** Three dolphins, one after another, every so often. */
const dolphins = ({ image }: Layer): Live => ({ ctx, width, ground, scroll, time }) => {
  for (let i = 0; i < 3; i++) {
    const leap = (mod(time - i * 0.4, 9) / 1.3) * Math.PI;
    if (leap > Math.PI) continue;
    const round = Math.floor((time - i * 0.4) / 9);
    const x = mod(hash(round, 5) * width - scroll * 0.2, width + 100) + leap * 26 - 60 - i * 44;
    const y = ground - 52 - Math.sin(leap) * 40 + 10;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, ground - 50);
    ctx.clip();
    ctx.drawImage(image!, 0, Math.min(6, Math.floor((leap / Math.PI) * 7)) * 40, 48, 40, Math.round(x - 24), Math.round(y - 20), 48, 40);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    const splash = leap < 0.7 ? leap / 0.7 : leap > 2.5 ? (Math.PI - leap) / 0.64 : 0;
    for (let j = 0; splash && j < 9; j++) ctx.fillRect(Math.round(x + (hash(j, i) - 0.5) * 30), Math.round(ground - 52 - Math.sin(splash * Math.PI) * hash(j, 1) * 15), 2, 2);
  }
};

const sun: Live = ({ ctx, width, ground, time }) => halo(ctx, width * 0.66, ground - 430, 240, '#fff2c0', 0.3 + Math.sin(time * 0.5) * 0.03);

export const tropics: BiomeKind = {
  id: 'tropics',
  contrast: ['#ff4f9a'],
  make: (_, art) => ({
    name: 'Turquoise Bay',
    sky: art.sky,
    rim: TROPICS.rim,
    idle: groove,
    layers: [
      air(0.01, sun),
      art.clouds,
      art.isles,
      art.water,
      air(0.12, flock(7, '#ffffff', 0.36)),
      art.tower,
      air(0.14, waves),
      live(0.2, dolphins(art.dolphin)),
      art.palms,
      art.beach,
      art.road,
    ],
  }),
};

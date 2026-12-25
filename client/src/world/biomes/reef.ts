import { air, live, type BiomeKind, type Layer, type Live } from '../biome';
import { gaze } from '../characters';
import { beams } from '../light';
import { hash, mod } from '../pixels';
import { REEF } from './palettes';

/** A whale going by, its tail beating slowly. */
const passing = ({ image }: Layer): Live => ({ ctx, width, ground, scroll, time, snap }) => {
  const x = snap(mod(time * 13 - scroll * 0.14 + width * 0.9, width + 900) - 400);
  const y = snap(ground - 262 + Math.sin(time * 0.35) * 14);
  if (x > width) return;
  for (let at = 0; at < 330; at += 6) {
    const loose = (1 - at / 330) ** 1.8;
    ctx.drawImage(image!, at, 0, 6, 130, x + at, y + snap(Math.sin(time * 1.1 + at / 80) * 17 * loose), 6, 130);
  }
};

/** Shoals that turn together, flashing as they do. */
const shoals: Live = ({ ctx, width, ground, scroll, time }) => {
  [[46, 0.16, 210, '#bff4ee'], [30, 0.24, 120, '#ffd27a'], [38, 0.3, 285, '#d8fff4']].forEach(([count, depth, up, colour], shoal) => {
    const way = shoal % 2 ? -1 : 1;
    const lead = mod(time * way * (20 + shoal * 5) - scroll * (depth as number) + shoal * 370, width + 320) - 160;
    for (let i = 0; i < (count as number); i++) {
      const [out, turn] = [Math.sqrt(hash(i, shoal)), hash(i, shoal, 1) * Math.PI * 2];
      const wave = time * 0.9 + out * 2;
      const x = lead + Math.cos(turn) * out * 74 + Math.sin(wave + i) * 5;
      const y = ground - (up as number) + Math.sin(turn) * out * 27 + Math.sin(wave) * 11;
      ctx.fillStyle = Math.sin(wave * 1.6 + out * 3) > 0.75 ? '#ffffff' : (colour as string);
      ctx.fillRect(Math.round(x), Math.round(y), 5, 2);
      ctx.fillRect(Math.round(x - way * 3) + (way < 0 ? 2 : 0), Math.round(y - 1 + (Math.sin(time * 9 + i) > 0 ? 1 : 0)), 3, 3);
    }
  });
};

const BAND = 7;
const swaying = (layer: Layer): Live => ({ ctx, time, spots, snap }) => {
  const [[x, y]] = spots(layer, 'corner');
  const { image, width = 0, height = 0 } = layer;
  for (let band = 0; band < height; band += BAND) {
    const reach = (1 - band / height) ** 1.4;
    ctx.drawImage(image!, 0, band, width, BAND, x + snap(Math.sin(time * 0.7 + band / 90) * 26 * reach), y + band, width, BAND);
  }
};

const bubbles: Live = ({ ctx, width, height, ground, scroll, time }) => {
  ctx.fillStyle = '#d4fff6';
  for (let i = 0; i < 60; i++) {
    const vent = Math.floor(i / 10);
    const rise = mod(time * (0.09 + hash(i, 1) * 0.07) + hash(i, 2), 1);
    const x = mod(hash(vent, 3) * 1500 - scroll * (0.6 + (vent % 3) * 0.25), 1500) - 60 + Math.sin(time * 2 + i) * 4 + (hash(i, 4) - 0.5) * 16 * rise;
    if (x > width) continue;
    const y = ground - rise * height;
    const size = 1 + Math.round(hash(i, 5) * 2 + rise * 1.5);
    ctx.globalAlpha = 0.75 * (1 - rise);
    if (size < 3) ctx.fillRect(Math.round(x), Math.round(y), size, size);
    else {
      ctx.fillRect(Math.round(x), Math.round(y) - 1, size, 1);
      ctx.fillRect(Math.round(x), Math.round(y) + size, size, 1);
      ctx.fillRect(Math.round(x) - 1, Math.round(y), 1, size);
      ctx.fillRect(Math.round(x) + size, Math.round(y), 1, size);
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }
  ctx.globalAlpha = 1;
};

export const reef: BiomeKind = {
  id: 'reef',
  contrast: ['#ffe05a'],
  make: (_, art) => ({
    name: 'Sunken Reef',
    sky: art.sky,
    rim: REEF.rim,
    idle: gaze,
    layers: [
      art.ridge,
      art.arch,
      live(0.14, passing(art.whale)),
      air(0.15, beams('#8ff4e8', 0.12, 0.4)),
      live(0.2, shoals),
      live(0.44, swaying(art.forest)),
      art.gardens,
      art.road,
      air(1.1, bubbles),
      air(1.2, beams('#a8fff0', 0.06, 0.4)),
    ],
  }),
};

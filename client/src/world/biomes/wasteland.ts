import { air, live, type BiomeKind, type Layer, type Live } from '../biome';
import { sneeze } from '../characters';
import { halo } from '../light';
import { hash, mod } from '../pixels';
import { WASTELAND } from './palettes';

const sun: Live = ({ ctx, width, ground, time }) => halo(ctx, width * 0.66, ground - 240, 220, '#ffe2a0', 0.32 + Math.sin(time * 0.4) * 0.05);

/** Vultures, going round and round. */
const vultures: Live = ({ ctx, width, ground, scroll, time }) => {
  ctx.fillStyle = '#2c2f33';
  for (let i = 0; i < 4; i++) {
    const turn = time * 0.35 + i * 1.7;
    const x = Math.round(mod(width * 0.4 - scroll * 0.03, width + 300) - 100 + Math.cos(turn) * (50 + i * 9));
    const y = Math.round(ground - 262 + Math.sin(turn) * 14 + i * 7);
    const tilt = Math.round(Math.cos(turn) * 2);
    ctx.fillRect(x - 1, y, 4, 2);
    ctx.fillRect(x - 7, y - 1 + tilt, 6, 1);
    ctx.fillRect(x + 3, y - 1 - tilt, 6, 1);
    ctx.fillRect(x - 10, y - 2 + tilt, 3, 1);
    ctx.fillRect(x + 9, y - 2 - tilt, 3, 1);
  }
};

const rolling = ({ image }: Layer): Live => ({ ctx, width, ground, scroll, time }) => {
  for (let i = 0; i < 2; i++) {
    const x = width + 60 - mod(time * (58 + i * 24) + scroll + i * 900, 2200);
    if (x < -40) continue;
    const hop = Math.abs(Math.sin(time * (2.1 + i * 0.5))) * 15;
    ctx.drawImage(image!, 0, Math.floor(mod(-time * 9, 6)) * 30, 30, 30, Math.round(x), Math.round(ground - 27 - hop), 30, 30);
  }
};

/** Sand streaming along the ground. */
const blowing: Live = ({ ctx, width, ground, scroll, time }) => {
  ctx.fillStyle = '#ffe6ae';
  for (let i = 0; i < 90; i++) {
    const low = hash(i, 1) ** 2.4;
    const pace = 120 + hash(i, 2) * 160;
    const x = mod(hash(i, 3) * width * 2 - time * pace - scroll, width + 80) - 60;
    const y = ground + 6 - low * 170 + Math.sin(time * 2 + i) * 4;
    ctx.globalAlpha = (0.55 - low * 0.4) * (0.6 + 0.4 * Math.sin(time * 3 + i));
    ctx.fillRect(Math.round(x), Math.round(y), 8 + pace / 9, 1);
  }
  ctx.globalAlpha = 1;
};

export const wasteland: BiomeKind = {
  id: 'wasteland',
  contrast: ['#ff7ad0'],
  make: (_, art) => ({
    name: 'Rust Flats',
    sky: art.sky,
    rim: WASTELAND.rim,
    idle: sneeze,
    layers: [
      air(0.01, sun),
      air(0.03, vultures),
      art.ruins,
      art.storm,
      art.flyover,
      art.flats,
      art.pylons,
      art.haze,
      art.wrecks,
      art.road,
      live(1, rolling(art.tumbleweed)),
      air(1.1, blowing),
    ],
  }),
};

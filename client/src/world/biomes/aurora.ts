import { air, live, type BiomeKind, type Live } from '../biome';
import { shiver } from '../characters';
import { herd } from '../light';
import { Art, along, clamp, hash, mod, rgb } from '../pixels';
import { AURORA } from './palettes';

const FALL = 170;
let ray: HTMLCanvasElement | undefined;
/** One ray of the lights: sharp at the foot, fading upwards from green to violet. */
const rayed = () =>
  (ray ??= new Art(1, FALL).paint((_, y) => {
    const t = y / FALL;
    return [...along(AURORA.lights.map(rgb), t), t < 0.9 ? (t / 0.9) ** 1.7 : (1 - t) * 10];
  }, 60).canvas);

/** Curtains of light that fold slowly, with ripples running along them. */
const curtains = (step: number, count: number): Live => ({ ctx, width, ground, time }) => {
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    for (let x = 0; x < width; x += step) {
      const along = x + i * 410 + time * (4 + i * 2);
      const foot = ground - 118 - i * 42 + Math.sin(along / 97 + i) * 30 + Math.sin(along / 41 - time * 0.2) * 9;
      const fold = 0.5 + 0.5 * Math.sin(along / 53 + Math.sin(along / 131) * 3 - time * 0.35);
      const ripple = 0.7 + 0.3 * Math.sin(along / 9 + time * 1.7 + i);
      const reach = FALL * (0.75 + fold * 0.75) * (1 + i * 0.15);
      ctx.globalAlpha = clamp((0.16 + fold * 0.72) * ripple * (1 - i * 0.24));
      ctx.drawImage(rayed(), x, Math.round(foot - reach), step, Math.round(reach));
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
};

const reflected = curtains(10, 2);
/** The same lights, upside down in the ice. */
const shining: Live = (view) => {
  const { ctx, width, ground } = view;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, ground - 58, width, 58);
  ctx.clip();
  ctx.translate(0, ground - 58);
  ctx.scale(1, -0.36);
  ctx.translate(0, -(ground - 108));
  reflected(view);
  ctx.restore();
};

const snowing: Live = ({ ctx, width, height, scroll, time }) => {
  ctx.fillStyle = '#f2fff8';
  for (let i = 0; i < 110; i++) {
    const close = i % 11 === 0;
    const pace = close ? 1.6 : 0.5 + hash(i, 1) * 0.5;
    const x = mod(hash(i, 2) * width * 2 - scroll * pace - time * 9 * pace + Math.sin(time * pace + i) * 9, width + 8) - 4;
    const y = mod(hash(i, 3) * height + time * 22 * pace, height + 6) - 3;
    ctx.globalAlpha = close ? 0.85 : 0.55;
    ctx.fillRect(Math.round(x), Math.round(y), close ? 2 : 1, close ? 2 : 1);
  }
  ctx.globalAlpha = 1;
};

export const aurora: BiomeKind = {
  id: 'aurora',
  contrast: ['#ff9ecf'],
  make: (_, art) => ({
    name: 'Northern Lights',
    sky: art.sky,
    rim: AURORA.rim,
    idle: shiver,
    layers: [
      air(0.01, curtains(5, 3)),
      art.range,
      art.peak,
      art.mist,
      art.shore,
      art.lake,
      air(0.141, shining),
      live(0.2, herd(art.reindeer, 6, 0.2, [0, 74, 130, 210, 262], 9, 8)),
      art.firs,
      art.drifts,
      art.road,
      air(1.1, snowing),
    ],
  }),
};

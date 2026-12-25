import { AURORA } from '../src/world/biomes/palettes';
import { along, clamp, fbm, hash, mix, noise, rgb, tone } from '../src/world/pixels';
import { fir, mountain, soil } from '../src/world/shapes';
import { stag } from './animals';
import { long, mist, prop, sky, skyline, STRIP, strip } from './layers';

const { night, snow, ice, haze, rim } = AURORA;

const heavens = () => {
  const colours = night.map(rgb);
  return sky([1000, 420], (x, y) => {
    let colour = along(colours, clamp((y - 190) / 570) ** 1.15);
    const star = hash(x, y);
    const river = clamp(1 - Math.abs(y - 90 - x * 0.26 - fbm(x / 120, y / 90, 999, 4) * 110) / 120);
    if (star > 0.9972 - river * 0.006 && y < 640) colour = mix(colour, rgb('#eafff8'), hash(y, x) ** 2 * 0.9 + 0.1);
    return mix(colour, rgb('#3f6f9c'), river * fbm(x / 40, y / 40, 999, 9, 5) * 0.4);
  });
};

/** Fells along the horizon. */
const range = () =>
  strip(0.03, 190, { ramp: snow.slice(1), rim, haze: [haze, 0.3, 0.75] }, (art) => {
    for (let i = 0; i < 9; i++) mountain(art, 110 + i * 212 + hash(i, 1) * 70, 190, 150 + hash(i, 2) * 80, 90 + hash(i, 3) * 75, i + 20, { snow: 0.8 });
  });

const peak = () =>
  prop(0.06, 3.4, [760, 290], { ramp: snow, rim, haze: [haze, 0, 0.6] }, (art) => {
    mountain(art, 230, 290, 210, 130, 5, { snow: 0.75 });
    mountain(art, 560, 290, 200, 110, 8, { snow: 0.75 });
    mountain(art, 390, 290, 340, 232, 3, { snow: 0.85, steep: 1.45 });
  }, { drop: -30 });

/** The far shore of the lake. */
const shore = () =>
  strip(0.1, 90, { ramp: snow, rim, haze: [haze, 0.15, 0.5] }, (art) => {
    const top = skyline(76, 16, 9, 6);
    for (let i = 0; i < 190; i++) {
      const x = hash(i, 1) * STRIP;
      if (noise(x / 120, 0, 16, 4) > 0.42) fir(art, x, top(x) + 6, 16 + hash(i, 2) * 34, i, 0.24, 0.35);
    }
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 90; y++) art.dot(x, y, tone(0.62 + noise(x / 20, y / 5, 96, 7) * 0.25));
  }, { drop: -54 });

/** A frozen lake, swept clear by the wind in places. */
const lake = () => {
  const colours = ice.map(rgb);
  const white = rgb(snow[4]);
  return strip(0.14, 60, { ramp: ice }, (art) => {
    art.paint((x, y) => {
      const near = 6 + y * 0.9;
      const sheen = fbm(x / (near * 5), y / 7, 9999, 3, 4);
      const drift = clamp((fbm(x / (near * 4) + 50, y / 6, 9999, 5, 5) - 0.53) * 9);
      const crack = Math.abs(noise(x / (near * 3), y / 9, 9999, 8) - 0.5) < 0.012 ? 0.25 : 0;
      return [...mix(along(colours, clamp(0.86 - y / 100 + (sheen - 0.5) * 0.7 + crack)), white, drift * 0.55), 1];
    }, 34);
  });
};

const reindeer = () =>
  prop(0, 0, [70, 84 * 6], { ramp: snow.slice(0, 4), rim }, (art) => {
    for (let frame = 0; frame < 6; frame++) stag(art, 26, 84 * frame + 78, 0.3, frame / 6);
  });

/** Heavy firs close by, in two stands with a wide view between them. */
const firs = () =>
  strip(0.45, 330, { ramp: snow, rim, haze: [haze, 0, 0.18] }, (art) => {
    const top = skyline(312, 18, 9, 44);
    for (const [x, tall] of [[395, 170], [520, 210], [470, 300], [350, 110], [905, 130], [860, 230], [944, 90]]) fir(art, x, top(x) + 8, tall, x, 0.3, 0.42);
    for (let x = 0; x < long(0.45); x++) for (let y = Math.round(top(x)); y < 330; y++) art.dot(x, y, tone(0.6 + noise(x / 24, y / 6, 9999, 9) * 0.3 - (y - top(x)) * 0.008));
  }, { drop: 6 });

const drifts = () =>
  strip(0.74, 46, { ramp: snow, rim }, (art) => {
    const width = long(0.74);
    const top = (x: number) => 40 - fbm((x / (width - 320)) * 12, 0, 12, 12, 3) ** 1.6 * 46;
    for (let x = 0; x < width; x++) for (let y = Math.round(top(x)); y < 46; y++) art.dot(x, y, tone(0.86 - (y - top(x)) * 0.02 + (fbm(x / 26, y / 5, 9999, 13) - 0.5) * 0.35));
  }, { drop: 6 });

/** Snow over old blue ice. */
const road = () => {
  const [up, down] = [30, 170];
  return strip(1, up + down, { ramp: [...ice.slice(0, 4), ...snow.slice(4)], rim: '#ffffff', sun: [0, -1] }, (art) => {
    const width = long(1);
    soil(art, up, 5, 0.95, 0.9);
    for (let i = 0; i < 130; i++) {
      const [x, y] = [hash(i, 1) * width, up + 34 + hash(i, 2) * 120];
      art.disc(x, y, 1 + hash(i, 3) * 3, 1, tone(0.45));
    }
    for (let i = 0; i < 50; i++) {
      const x = hash(i, 11) * width;
      art.line(x, up + 30, x + (hash(i, 12) - 0.5) * 60, up + 60 + hash(i, 13) * 80, tone(0.42));
    }
    for (let x = 0; x < width; x++) {
      const bank = Math.round(fbm(x / 60, 0, 36, 14, 3) ** 2 * 22);
      for (let y = 0; y < bank; y++) art.dot(x, up - y, tone(0.95 - (bank - y) * 0.012));
    }
  }, { drop: down });
};

export const aurora = () => ({
  sky: heavens(),
  range: range(),
  peak: peak(),
  mist: mist(0.08, 120, rgb(haze), 0.6, 3, 3, -40),
  shore: shore(),
  lake: lake(),
  reindeer: reindeer(),
  firs: firs(),
  drifts: drifts(),
  road: road(),
});

import { SAVANNAH } from '../src/world/biomes/palettes';
import { along, clamp, fbm, hash, mix, noise, rgb, tone } from '../src/world/pixels';
import { acacia, boulder, foliage, grass, mountain, soil } from '../src/world/shapes';
import { elephant, giraffe } from './animals';
import { long, mist, prop, sky, skyline, STRIP, strip } from './layers';

const { dusk, far, mid, near, earth, haze, rim } = SAVANNAH;

/** A huge sun, low over the plain. */
const heavens = () => {
  const colours = dusk.map(rgb);
  const [sx, sy, size] = [1000, 590, 92];
  const [hot, pale] = [rgb('#ffdf8a'), rgb('#fff3c4')];
  const cloud = (x: number, y: number) => clamp((fbm(x / 210, y / 17 + 3, 9999, 6, 6) - 0.54) * 5);
  return sky([sx, sy], (x, y) => {
    const away = Math.hypot(x - sx, y - sy);
    let colour = along(colours, clamp((y - 120) / 640) ** 1.1);
    colour = mix(colour, hot, clamp(1 - away / 380) ** 2 * 0.7);
    if (away < size) colour = mix(pale, rgb('#ff9d45'), clamp((y - sy + size) / (size * 2)) ** 1.6 * 0.75);
    const lit = clamp((cloud(x, y) - cloud(x, y + 5)) * 1.6 + 0.35 + clamp(1 - away / 500) * 0.4);
    return mix(colour, mix(rgb('#7c3550'), rgb('#ffb45e'), lit), cloud(x, y) * (away < size ? 0.45 : 0.75) * clamp((y - 60) / 200));
  });
};

/** One great mountain, with the last of its snow. */
const peak = () =>
  prop(0.03, 1.6, [1100, 190], { ramp: far, rim: '#ffe2a6', haze: [haze, 0.25, 0.95] }, (art) => mountain(art, 550, 190, 520, 180, 4, { snow: 0.24, steep: 1.7, flat: 0.17 }));

/** The plain, going on for ever, dotted with thorn trees. */
const plain = () =>
  strip(0.07, 96, { ramp: far, rim, haze: [haze, 0.2, 0.62] }, (art) => {
    const top = skyline(62, 18, 7, 21);
    for (let i = 0; i < 46; i++) {
      const x = hash(i, 1) * STRIP;
      acacia(art, x, top(x) + 4, 16 + hash(i, 2) * 26, i, 0.3);
    }
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 96; y++) art.dot(x, y, tone(0.3 + noise(x / 30, y / 3, 64, 4) * 0.55));
  });
const meadow = () =>
  strip(0.16, 210, { ramp: mid, rim, haze: [haze, 0.05, 0.45] }, (art) => {
    const top = skyline(186, 22, 9, 33);
    for (const [x, tall] of [[300, 128], [720, 90], [1010, 160], [1500, 112], [1790, 84]]) acacia(art, x, top(x) + 6, tall, x, 0.32);
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 210; y++) art.dot(x, y, tone(0.42 + noise(x / 26, y / 3, 74, 8) * 0.4));
    for (let i = 0; i < 60; i++) {
      const x = hash(i, 21) * STRIP;
      foliage(art, x, top(x) + 4 + hash(i, 24) * 12, 7 + hash(i, 22) * 10, 3 + hash(i, 23) * 4, i, [0.08, 0.6], 2);
    }
    grass(art, 0, STRIP, (x) => top(x) + 3, 9, 71, [0.35, 0.95], 1);
  });

const walkers = (kind: typeof elephant, tall: number, wide: number, light: number) =>
  prop(0, 0, [wide, Math.round(tall * 1.15 + 8) * 6], { ramp: mid, rim, haze: [haze, 0.12, 0.12] }, (art) => {
    for (let frame = 0; frame < 6; frame++) kind(art, wide * 0.42, Math.round(tall * 1.15 + 8) * (frame + 1) - 5, tall, frame / 6, light);
  });

/** One old tree close by, over tall grass. */
const shade = () =>
  strip(0.45, 420, { ramp: near, rim, haze: [haze, 0, 0.2] }, (art) => {
    const top = skyline(404, 16, 9, 44);
    const width = long(0.45);
    acacia(art, 640, top(640) + 6, 272, 12, 0.42);
    for (let x = 0; x < width; x++) for (let y = Math.round(top(x)); y < 420; y++) art.dot(x, y, tone(0.35 + noise(x / 22, y / 3, 9999, 9) * 0.4));
    grass(art, 0, width, (x) => top(x) + 5, 24, 72, [0.12, 0.85], 1.9);
  }, { drop: 6 });
const stones = () =>
  strip(0.72, 66, { ramp: near, rim }, (art) => {
    const width = long(0.72);
    for (const [x, r] of [[520, 20], [548, 12], [1240, 26], [1280, 15]]) boulder(art, x, 62 - r * 0.4, r, r * 0.7, x, 0.7);
    grass(art, 0, width, () => 65, 30, 74, [0.1, 0.85], 1.5);
  }, { drop: 6 });

const road = () => {
  const [up, down] = [40, 170];
  return strip(1, up + down, { ramp: earth, rim: '#ffe2a0', sun: [0, -1] }, (art) => {
    const width = long(1);
    grass(art, 0, width, () => up + 3, 30, 81, [0.2, 0.95], 0.8);
    soil(art, up, 8, 0.72, 0.8);
    for (let i = 0; i < 60; i++) boulder(art, hash(i, 91) * width, up + 26 + hash(i, 92) ** 1.4 * 120, 3 + hash(i, 93) * 8, 2 + hash(i, 94) * 5, i, 0.32);
    grass(art, 0, width, () => up + 2, 7, 82, [0.5, 1], 0.7);
  }, { drop: down });
};

export const savannah = () => ({
  sky: heavens(),
  peak: peak(),
  dust: mist(0.05, 110, rgb(haze), 0.7, 3, 3),
  plain: plain(),
  meadow: meadow(),
  elephants: walkers(elephant, 68, 118, 0.34),
  calf: walkers(elephant, 34, 62, 0.34),
  giraffes: walkers(giraffe, 104, 74, 0.42),
  shade: shade(),
  stones: stones(),
  road: road(),
});

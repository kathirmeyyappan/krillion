import { CAVE } from '../src/world/biomes/palettes';
import { along, clamp, fbm, hash, mix, noise, rgb, tone, type Art } from '../src/world/pixels';
import { boulder, crystal, dripstone, soil, type Glass } from '../src/world/shapes';
import { long, mist, prop, sky, skyline, STRIP, strip } from './layers';

const { dark, rock, water, haze, rim, ice, rose } = CAVE;

/** No sky, only the far wall of an enormous cavern, lit from below. */
const heavens = () => {
  const colours = dark.map(rgb);
  return sky([1000, 560], (x, y) => {
    const away = Math.hypot((x - 1000) * 0.8, y - 620);
    const wall = fbm(x / 90, y / 210, 9999, 4, 5) * 0.6 + noise(x / 17, y / 130, 9999, 9) * 0.25;
    const colour = along(colours, clamp((y / 760) ** 1.5 * 0.75 + (wall - 0.42) * 0.55 * clamp(y / 420)));
    return mix(mix(colour, rgb('#2f7fc0'), clamp(1 - away / 430) ** 2 * 0.75), rgb('#c86ae0'), clamp(1 - Math.hypot(x - 640, y - 700) / 330) ** 2 * 0.4);
  });
};

/** Columns where the ceiling and the floor grew together. */
const columns = () =>
  strip(0.05, 760, { ramp: rock, rim, haze: [haze, 0.1, 0.8] }, (art) => {
    for (let i = 0; i < 11; i++) {
      const x = (i + 0.3 + hash(i, 1) * 0.5) * (STRIP / 11);
      const wide = 20 + hash(i, 2) * 34;
      const joined = hash(i, 3) > 0.45;
      dripstone(art, x, 760, wide * 2.2, joined ? 430 : 90 + hash(i, 4) * 130, i, -1, 0.6);
      if (joined) dripstone(art, x, 0, wide * 2.6, 640, i + 40, 1, 0.6);
    }
    const top = skyline(750, 40, 9, 6);
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 760; y++) art.dot(x, y, tone(0.2 + noise(x / 14, y / 7, 137, 4) * 0.4));
  });

const teeth = (depth: number, height: number, count: number, seed: number, thick: number, light: number) =>
  strip(depth, height, { ramp: rock, rim: depth > 1 ? '#3a3078' : rim, sun: [1, 1], haze: depth < 0.4 ? [haze, 0.05, 0.45] : undefined }, (art) => {
    const width = long(depth);
    for (let x = 0; x < width; x++) for (let y = 0; y < 8 + fbm(x / 60, 0, 9999, seed) * height * 0.2; y++) art.dot(x, y, tone(light * (0.5 + noise(x / 9, y / 5, 9999, seed) * 0.6)));
    for (let i = 0; i < count; i++) {
      // They grow in groups, with open ceiling between.
      const group = Math.floor(i / 5);
      const x = ((group + 0.5) / Math.ceil(count / 5)) * width + (hash(i, seed) - 0.5) * thick * 9;
      dripstone(art, x, 6, thick * (0.5 + hash(i, seed, 1)), height * (0.25 + hash(i, seed, 2) ** 1.5 * 0.7), i + seed, 1, light);
    }
  }, { hangs: true });

/** Crystals fanning out from one spot, the longest in the middle. */
function cluster(art: Art, x: number, floor: number, size: number, count: number, seed: number, glass: Glass) {
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => hash(b, seed) - hash(a, seed));
  for (const i of order) {
    const out = (i / (count - 1) - 0.5) * 2;
    const length = size * (1 - Math.abs(out) * 0.55) * (0.65 + hash(i, seed, 1) * 0.4);
    crystal(art, [x + out * size * 0.2, floor], -Math.PI / 2 + out * 0.95 + (hash(i, seed, 2) - 0.5) * 0.2, length, size * (0.075 + hash(i, seed, 3) * 0.055), i + seed, glass);
  }
}

/** Beams of crystal as big as buildings. */
const giants = () =>
  prop(0.13, 3.2, [620, 330], { ramp: rock, rim, haze: [haze, 0, 0.3] }, (art, mark) => {
    for (const [x, y, angle, length, wide, seed] of [
      [90, 330, -0.62, 420, 30, 1], [520, 330, -2.45, 330, 26, 2], [250, 330, -1.25, 250, 34, 3], [390, 330, -1.95, 270, 30, 4], [300, 330, -1.62, 300, 42, 5], [180, 330, -1.9, 170, 24, 6], [440, 330, -1.15, 170, 26, 7],
    ]) crystal(art, [x, y], angle, length, wide, seed, seed % 3 === 1 ? rose : ice);
    for (let i = 0; i < 22; i++) boulder(art, 60 + i * 24, 322 - hash(i, 1) * 12, 18 + hash(i, 2) * 16, 10 + hash(i, 3) * 10, i, 0.42);
    mark('ice', 300, 190);
    mark('rose', 180, 260);
    mark('ice', 420, 250);
  }, { drop: -34 });

const lake = () => {
  const colours = water.map(rgb);
  return strip(0.16, 46, { ramp: water }, (art) => {
    art.paint((x, y) => {
      const ripple = noise(x / (7 + y), y / 1.7, 9999, 5);
      const glow = (at: number, wide: number) => clamp(1 - Math.abs(x - at) / wide) * clamp((ripple - 0.35) * 3);
      let colour = along(colours, clamp(0.62 - y / 80 + (ripple - 0.5) * 0.4));
      for (const at of [420, 1120, 1700]) colour = mix(colour, rgb(ice.mid), glow(at, 170) * 0.7);
      for (const at of [240, 860, 1450]) colour = mix(colour, rgb(rose.mid), glow(at, 100) * 0.6);
      return [...colour, 1];
    }, 40);
  });
};

const garden = () =>
  strip(0.48, 200, { ramp: rock, rim, haze: [haze, 0, 0.14] }, (art, mark) => {
    const top = skyline(182, 22, 9, 44);
    const width = long(0.48);
    for (const [x, wide, tall] of [[930, 60, 150], [985, 40, 90], [1015, 26, 46], [400, 34, 60]]) dripstone(art, x, top(x) + 8, wide, tall, x, -1, 0.6);
    cluster(art, 520, top(520) + 10, 120, 9, 3, rose);
    mark('rose', 520, top(520) - 40);
    cluster(art, 850, top(850) + 8, 62, 7, 8, ice);
    mark('ice', 850, top(850) - 20);
    for (let x = 0; x < width; x++) for (let y = Math.round(top(x)); y < 200; y++) art.dot(x, y, tone(0.24 + noise(x / 13, y / 5, 9999, 9) * 0.4));
    for (let i = 0; i < 34; i++) {
      const x = hash(i, 1) * width;
      boulder(art, x, top(x) + 4, 8 + hash(i, 2) * 18, 5 + hash(i, 3) * 9, i, 0.5);
    }
  }, { drop: 6 });

const road = () => {
  const [up, down] = [50, 170];
  return strip(1, up + down, { ramp: [...rock, '#b8b0e4'], rim: '#d8f4ff', sun: [0, -1] }, (art, mark) => {
    const width = long(1);
    for (let i = 0; i < 30; i++) boulder(art, hash(i, 1) * width, up + 1, 5 + hash(i, 2) * 13, 4 + hash(i, 3) * 7, i, 0.6);
    soil(art, up, 11, 0.62, 0.5);
    for (const [x, size, seed] of [[640, 34, 1], [1210, 26, 2], [1700, 38, 3]]) {
      cluster(art, x, up + 4, size, 6, seed, seed % 2 ? ice : rose);
      mark(seed % 2 ? 'ice' : 'rose', x, up - 8);
    }
  }, { drop: down });
};

export const cave = () => ({
  sky: heavens(),
  columns: columns(),
  mist: mist(0.08, 150, rgb(haze), 0.6, 3, 3, -30),
  roof: teeth(0.1, 130, 60, 5, 26, 0.55),
  giants: giants(),
  lake: lake(),
  ceiling: teeth(0.3, 120, 30, 9, 38, 0.5),
  garden: garden(),
  road: road(),
  fangs: teeth(1.5, 110, 20, 14, 60, 0.3),
});

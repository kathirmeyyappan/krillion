import { BLOSSOM } from '../src/world/biomes/palettes';
import { along, clamp, fbm, hash, mix, noise, rgb, tone, type Art } from '../src/world/pixels';
import { boulder, foliage, grass, mountain, soil, tree } from '../src/world/shapes';
import { long, mist, prop, sky, skyline, STRIP, strip, tinted } from './layers';

const { sky: dawn, peak: stone, water, petals, bark, leaf, earth, red, haze, rim } = BLOSSOM;

const heavens = () => {
  const colours = dawn.map(rgb);
  const [sx, sy] = [1000, 480];
  return sky([sx, sy], (x, y) => {
    const away = Math.hypot(x - sx, y - sy);
    const cloud = (up: number) => clamp((fbm(x / 230, (y + up) / 24, 9999, 8, 6) - 0.5) * 4);
    const colour = mix(along(colours, clamp((y - 60) / 640)), rgb('#fff6dc'), clamp(1 - away / 280) ** 2 * 0.8);
    if (away < 34) return rgb('#fffdf0');
    return mix(colour, mix(rgb('#c89cc8'), rgb('#fff4ec'), clamp(0.55 + (cloud(0) - cloud(6)) * 1.6)), cloud(0) * 0.6);
  });
};

const great = () =>
  prop(0.04, 2, [1300, 250], { ramp: stone, rim, haze: [haze, 0.05, 0.95] }, (art) => mountain(art, 650, 250, 620, 232, 6, { snow: 0.42, steep: 1.75, flat: 0.075 }), { drop: -40 });

const hills = () =>
  strip(0.07, 90, { ramp: stone.slice(0, 4), rim, haze: [haze, 0.35, 0.85] }, (art) => {
    const top = skyline(78, 88, 8, 21, 4);
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 90; y++) art.dot(x, y, tone(0.2 + noise(x / 12, y / 8, 160, 4) * 0.4));
  }, { drop: -54 });

/** Cherry trees along the far shore. */
const shore = () =>
  strip(0.11, 60, { ramp: petals, rim: '#ffffff', haze: [haze, 0.1, 0.4] }, (art) => {
    for (let i = 0; i < 130; i++) {
      const x = hash(i, 1) * STRIP;
      if (noise(x / 160, 0, 12, 5) < 0.36) continue;
      const size = 9 + hash(i, 2) * 13;
      art.rect(x, 50 - size * 0.4, 2, 14, tone(0.05));
      foliage(art, x, 46 - size * 0.7, size, size * 0.6, i, [0.15, 1], 2);
    }
    tinted(art, { ramp: leaf, rim, haze: [haze, 0.2, 0.4] }, (green) => {
      for (let x = 0; x < STRIP; x++) for (let y = 52 - Math.round(noise(x / 30, 0, 64, 6) * 5); y < 60; y++) green.dot(x, y, tone(0.6 + noise(x / 8, y, 240, 7) * 0.4));
    });
  }, { drop: -52 });

const lake = () => {
  const colours = water.map(rgb);
  return strip(0.13, 60, { ramp: water }, (art) => {
    art.paint((x, y) => {
      const ripple = noise(x / (10 + y * 0.8), y / 1.8, 9999, 5);
      const trees = clamp((noise(x / 160, 0, 12, 5) - 0.36) * 5) * clamp(1 - y / 26);
      return [...mix(along(colours, clamp(0.95 - y / 80 + (ripple - 0.5) * 0.45)), rgb(petals[2]), trees * clamp(ripple * 1.5) * 0.7), 1];
    }, 40);
  });
};

/** A red gate standing in the lake, and itself upside down. */
const gate = () =>
  prop(0.2, 2.5, [190, 178], { ramp: red, rim: '#ffd0a0', haze: [haze, 0.05, 0.12] }, (art) => {
    const floor = 132;
    for (const side of [-1, 1]) {
      const x = 95 + side * 48;
      for (let y = 34; y < floor; y++) for (let dx = -6; dx <= 6; dx++) art.dot(x + dx - side * (floor - y) * 0.05, y, tone(0.5 + (dx / 6) * 0.35 + (noise(dx / 3, y / 20, 99, 3) - 0.5) * 0.2));
      for (const out of [-17, 17]) art.rect(x + out - 3, 84, 6, floor - 84, tone(0.45)).rect(x + out + 1, 84, 2, floor - 84, tone(0.8)).rect(x + out - 5, 81, 10, 4, tone(0.15));
      art.rect(x - 22, 98, 44, 5, tone(0.6)).rect(x - 9, floor - 9, 18, 9, tone(0.1));
    }
    art.rect(38, 50, 114, 9, tone(0.55)).rect(38, 50, 114, 2, tone(0.95)).rect(88, 30, 14, 20, tone(0.4)).rect(90, 33, 10, 15, '#3a2430');
    for (let x = -82; x <= 82; x++) {
      const lift = (Math.abs(x) / 82) ** 2.6 * 13;
      art.rect(95 + x, 24 - lift, 1, 9, tone(0.6)).rect(95 + x, 15 - lift, 1, 9, '#2e2036').rect(95 + x, 14 - lift, 1, 2, '#6a5470');
    }
    for (let y = floor; y < 178; y++) {
      const from = floor - (y - floor) * 2.5;
      const shift = Math.round((noise(1, y / 2, 99, 8) - 0.5) * 8);
      for (let x = 0; x < 190; x++) if (from > 0 && noise(x / 9, y / 1.5, 999, 9) > 0.28 + (y - floor) / 130 && art.solid(x + shift, Math.round(from))) art.dot(x, y, y % 3 ? '#c45a68' : '#d88088');
    }
  }, { drop: 0 });

const groves = () =>
  strip(0.46, 460, { ramp: bark, rim, haze: [haze, 0, 0.1] }, (art) => {
    const width = long(0.46);
    const top = (x: number) => 446 - noise(x / 82.8, 0, 12, 4) * 12;
    tinted(art, { ramp: petals, rim: '#ffffff' }, (pink) => {
      tree(art, 480, top(480) + 8, 300, 12, 0.6, 1.05, pink);
      tree(art, 940, top(940) + 8, 210, 31, 0.6, 1.1, pink);
    });
    tinted(art, { ramp: leaf, rim }, (green) => {
      for (let x = 0; x < width; x++) for (let y = Math.round(top(x)); y < 460; y++) green.dot(x, y, tone(0.5 + noise(x / 16, y / 4, 9999, 9) * 0.35));
      grass(green, 0, width, (x) => top(x) + 4, 13, 72, [0.25, 0.95], 1.4);
    });
    scatter(art, 160, 1, (x) => top(x) + 1);
  }, { drop: 6 });

/** Fallen petals. */
function scatter(art: Art, count: number, seed: number, at: (x: number) => number) {
  for (let i = 0; i < count; i++) {
    const x = hash(i, seed) * art.width;
    art.rect(x, at(x) - hash(i, seed, 1) * 5, 2, 1, hash(i, seed, 2) > 0.4 ? petals[3] : petals[4]);
  }
}

const bank = () =>
  strip(0.74, 44, { ramp: leaf, rim }, (art) => {
    const width = long(0.74);
    tinted(art, { ramp: bark, rim }, (grey) => {
      for (const [x, r] of [[470, 17], [500, 10], [1130, 22], [1166, 12]]) boulder(grey, x, 40 - r * 0.4, r, r * 0.7, x, 0.75);
    });
    grass(art, 0, width, () => 43, 20, 74, [0.15, 0.95], 1.5);
    scatter(art, 120, 3, () => 34);
  }, { drop: 6 });

const road = () => {
  const [up, down] = [30, 170];
  return strip(1, up + down, { ramp: earth, rim: '#ffffff', sun: [0, -1] }, (art) => {
    soil(art, up, 15, 0.84, 0.4);
    for (let i = 0; i < 70; i++) boulder(art, hash(i, 1) * long(1), up + 28 + hash(i, 2) * 120, 3 + hash(i, 3) * 7, 2 + hash(i, 4) * 5, i, 0.32);
    grass(art, 0, long(1), () => up + 2, 7, 82, [0.6, 1], 1);
    scatter(art, 420, 5, () => up + 5);
  }, { drop: down });
};

export const blossom = () => ({
  sky: heavens(),
  great: great(),
  hills: hills(),
  mist: mist(0.09, 90, rgb('#fbe4ea'), 0.8, 3, 3, -50),
  shore: shore(),
  lake: lake(),
  gate: gate(),
  groves: groves(),
  bank: bank(),
  road: road(),
});

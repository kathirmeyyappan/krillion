import { along, Art, clamp, fbm, hash, mix, noise, rgb, tone, type Point, type Ramp } from '../src/world/pixels';
import { long, mist, prop, sky, skyline, STRIP, strip } from './layers';
import { boulder, fern, foliage, grass, masonry, pane, stroke, tree, vine } from '../src/world/shapes';

const RIM = '#ffe6a4';
const LIGHT = '#ffd98a';

const heavens = () => {
  const ramp = ['#081426', '#0b2238', '#12404f', '#286a69', '#5f9b7e', '#b3bd83', '#f0cf8d', '#ffe9b4'].map(rgb);
  const [bright, dark, lit] = [rgb('#fff5d2'), rgb('#1c4e5e'), rgb('#ffe0a0')];
  const [sx, sy] = [1000, 470];
  const cloud = (x: number, y: number) => fbm(x / 150 + 3, y / 34 + 7, 9999, 5, 6);
  return sky([sx, sy], (x, y) => {
    const away = Math.hypot(x - sx, (y - sy) * 1.1);
    const low = clamp((y - 180) / 560);
    let colour = along(ramp, low * 0.94);
    colour = mix(colour, bright, clamp(1 - away / 330) ** 2.4 * 0.8);
    const star = hash(x, y);
    if (star > 0.9988 && y < 400) colour = mix(colour, bright, star > 0.9995 ? 1 : 0.6);
    const body = clamp((cloud(x, y) - 0.52) * 5) * clamp((y - 60) / 200);
    const toward = clamp((cloud(x + (sx - x) * 0.05, y + (sy - y) * 0.07) - 0.52) * 5);
    colour = mix(colour, mix(dark, lit, clamp(0.3 + (body - toward) * 1.4 + clamp(1 - away / 420) * 0.6)), body * 0.75);
    if (away < 40) colour = mix(rgb('#fffdf0'), bright, away / 40);
    return colour;
  });
};

/** Peaks with two waterfalls, a day's walk away. */
const peaks = () =>
  strip(0.025, 300, { ramp: ['#4d8a80', '#659a83', '#85ad86', '#b2c490'], rim: '#fff0c0', haze: ['#ecd394', 0.12, 0.9] }, (art, mark) => {
    const top = skyline(250, 130, 9, 4, 5);
    const line = (x: number) => top(x) - Math.max(0, noise(x / 96, 0, 20, 9) - 0.5) * 230;
    for (let x = 0; x < STRIP; x++) {
      const crest = Math.round(line(x));
      for (let y = crest; y < 300; y++) {
        const ridge = fbm(x / 26 + (y - crest) / 60, y / 46, 9999, 3, 5);
        art.dot(x, y, tone(0.12 + ridge * 1.05 - (y - crest) / 700));
      }
    }
    for (const x of [430, 1480]) {
      const y = Math.round(line(x)) + 34;
      for (let dy = 0; dy < 300 - y; dy++) for (let dx = -3; dx <= 4; dx++) if (noise(dx, dy / 9, 999, x) > 0.25) art.dot(x + dx + noise(dy / 20, 0, 99, x) * 6, y + dy, dx > 0 ? '#fff9e2' : '#d6e6cf');
      mark('fall', x + 3, y);
    }
  });

/** Rolling treetops, broken by a cliff that a whole river falls off. */
const valley = () =>
  strip(0.07, 270, { ramp: ['#205a66', '#2c706d', '#438976', '#6ba883', '#a3c68c'], rim: RIM, haze: ['#cfca90', 0.12, 0.75] }, (art, mark) => {
    const top = skyline(230, 70, 8, 21);
    const [from, to] = [300, 840];
    const cliff = (x: number) => 62 + noise(x / 40, 0, 999, 31) * 26 + Math.max(0, from + 70 - x) * 1.1 + Math.max(0, x - to + 90) * 0.9;
    for (let x = from; x < to; x++) {
      for (let y = Math.round(cliff(x)); y < 270; y++) art.dot(x, y, tone(0.12 + noise(x / 7, y / 44, 999, 32) * 0.55 + noise(x / 19, y / 10, 999, 33) * 0.35));
    }
    for (let i = 0; i < 34; i++) {
      const x = from + hash(i, 1) * (to - from);
      if (Math.abs(x - 566) > 34) foliage(art, x, cliff(x) + 1, 11 + hash(i, 5) * 13, 6 + hash(i, 6) * 7, i, [0.1, 0.9], 2);
    }
    for (const [x, half, at] of [[566, 21, 74], [629, 5, 96], [510, 4, 104]]) {
      for (let y = at; y < 262; y++) {
        for (let dx = -half; dx <= half; dx++) {
          const strand = noise(dx / 2.4 + 90, y / 26, 999, x);
          if (Math.abs(dx) < half * (0.62 + ((y - at) / 190) * 0.38 + (noise(y / 5, 0, 999, x) - 0.5) * 0.12)) art.dot(x + dx, y, strand > 0.6 ? '#fffbea' : strand > 0.38 ? '#e2efd6' : '#b9d8c6');
        }
      }
      mark('fall', x, at + 8);
    }
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 270; y++) art.dot(x, y, tone(0.2 + noise(x / 11, y / 6, 999, 4) * 0.35));
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 62; i++) {
        const x = (i + hash(i, 3, row) * 0.9) * (STRIP / 62);
        const y = top(x) + row * 16;
        if (hash(i, 7, row) > 0.7) {
          for (let j = 0; j < 9; j++) foliage(art, x, y - 58 + j * 7, 2 + j * 1.7, 5, i * 9 + j, [0.1, 0.95 - row * 0.1], 2);
        } else foliage(art, x, y - 4, 13 + hash(i, 4, row) * 17, 9 + hash(i, 5, row) * 11, i + row * 99, [0.05, 1 - row * 0.12], 2);
      }
    }
  });

const woods = () =>
  strip(0.16, 330, { ramp: ['#0e3a49', '#154e52', '#22675c', '#3d8466', '#74aa70'], rim: RIM, haze: ['#6da687', 0, 0.72] }, (art, mark) => {
    const top = skyline(300, 40, 8, 33);
    for (let i = 0; i < 13; i++) {
      const x = (i + 0.2 + hash(i, 13) * 0.6) * (STRIP / 13);
      if (hash(i, 14) > 0.35) tree(art, x, top(x) + 8, 170 + hash(i, 15) * 80, i + 60, 0.55, 0.85);
    }
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 330; y++) art.dot(x, y, tone(0.28 + noise(x / 10, y / 5, 999, 8) * 0.3));
    for (let i = 0; i < 90; i++) {
      const x = hash(i, 21) * STRIP;
      foliage(art, x, top(x) + 6, 10 + hash(i, 22) * 18, 6 + hash(i, 23) * 10, i + 200, [0.05, 0.85], 2);
    }
    // A stag, looking back.
    const [sx, sy] = [1405, Math.round(top(1405)) - 4];
    for (const [dx, lean] of [[-13, -0.05], [-9, 0.08], [9, -0.06], [13, 0.05]]) stroke(art, [sx + dx, sy - 16], Math.PI / 2 + lean, 19, 3, 1, 0, 0.35);
    art.disc(sx, sy - 22, 16, 7, tone(0.4)).disc(sx + 11, sy - 25, 7, 7, tone(0.45));
    stroke(art, [sx + 13, sy - 27], -1.15, 20, 6, 4, 0, 0.45);
    art.disc(sx + 23, sy - 47, 5, 3, tone(0.5)).disc(sx + 28, sy - 46, 3, 2, tone(0.5));
    for (const side of [-1, 1]) {
      stroke(art, [sx + 21, sy - 50], -Math.PI / 2 + side * 0.75, 20, 1, 1, -side * 1.1, 1.3);
      for (const t of [6, 11]) stroke(art, [sx + 21 + side * t * 0.8, sy - 50 - t * 0.7], -Math.PI / 2, 8, 1, 1, side * 0.4, 1.3);
    }
    mark('stag', sx + 24, sy - 47);
    grass(art, 0, STRIP, (x) => top(x) + 4, 13, 71, [0.2, 0.85], 1);
  });

const HAZE: [string, number, number] = ['#3d8073', 0, 0.45];
const mill = () =>
  prop(0.33, 2.6, [230, 390], { ramp: ['#0c303e', '#14454d', '#205c5c', '#39796a', '#6da07a', '#a9c98d'], rim: RIM, haze: HAZE }, (art, mark) => {
    const cx = 115;
    const half = (y: number) => 27 + ((y - 118) / 270) ** 1.5 * 44;
    masonry(art, [cx - 72, 118, cx + 72, 390], (x, y) => {
      const bite = Math.max(0, noise(y / 11, 1, 99, 3) - 0.5) * 9;
      return Math.abs(x - cx) < half(y) - bite && !(x < cx - 18 && y > 296 && y < 330 && noise(x / 7, y / 7, 999, 6) > 0.42);
    }, 3, 0.85, [15, 8]);
    for (let y = 66; y < 124; y++) {
      const wide = 34 * Math.sqrt((y - 65) / 58) + (y > 117 ? 6 : 0);
      for (let x = -wide; x < wide; x++) art.dot(cx + x, y, tone(0.32 + (x / wide) * 0.36 - (y % 6 === 0 ? 0.18 : 0) + hash(x / 6, y / 6) * 0.2));
    }
    art.rect(cx, 40, 2, 28, tone(0.4)).rect(cx - 9, 47, 20, 2, tone(0.5)).polygon([[cx + 11, 43], [cx + 18, 48], [cx + 11, 53]], tone(0.6)).disc(cx, 39, 2, 2, tone(0.7));
    for (const [x, y] of [[-12, 178], [10, 226], [-22, 268]]) {
      art.disc(cx + x, y - 5, 6, 6, tone(0.05)).disc(cx + x, y - 5, 4, 4, LIGHT);
      pane(art, cx + x - 5, y - 5, 10, 15);
      mark('window', cx + x, y);
    }
    const y = 158;
    art.rect(cx - 41, y + 92, 82, 4, tone(0.7)).rect(cx - 41, y + 96, 82, 2, tone(0.1));
    for (let x = -40; x <= 40; x += 8) art.rect(cx + x, y + 80, 1, 12, tone(0.5)).line(cx + x, y + 98, cx + x * 0.8, y + 112, tone(0.35), 2);
    art.rect(cx - 41, y + 80, 82, 1, tone(0.8));
    art.disc(cx + 8, 356, 15, 17, tone(0.04)).rect(cx - 7, 356, 31, 34, tone(0.04)).disc(cx + 8, 358, 11, 13, tone(0.28)).rect(cx - 3, 358, 23, 32, tone(0.28)).rect(cx + 8, 345, 1, 45, tone(0.05));
    for (const [x, at, rx, seed] of [[-60, 384, 24, 3], [58, 386, 26, 5], [-46, 300, 16, 8], [42, 262, 13, 4], [-26, 144, 14, 6], [30, 330, 12, 7]]) foliage(art, cx + x, at, rx, rx * 0.6, seed, [0.05, 0.8]);
    for (let i = 0; i < 12; i++) vine(art, cx + (i % 2 ? -1 : 1) * (26 + hash(i, 1) * 24), 180 + hash(i, 2) * 70, 24 + hash(i, 3) * 60, i, 0.6);
    mark('hub', cx, 140);
  }, { drop: 6 });
const sails = () =>
  prop(0.33, 2.6, [300, 300], { ramp: ['#0c303e', '#14454d', '#205c5c', '#39796a', '#6da07a', '#a9c98d'], haze: [HAZE[0], 0.1, 0.1] }, (art) => {
    const c = 150;
    for (let blade = 0; blade < 4; blade++) {
      const angle = blade * (Math.PI / 2);
      const at = (reach: number, out: number): Point => [c + Math.cos(angle) * reach - Math.sin(angle) * out, c + Math.sin(angle) * reach + Math.cos(angle) * out];
      const end = blade === 2 ? 108 : 146;
      for (let reach = 0; reach < end; reach += 0.5) art.rect(at(reach, 0)[0] - 1, at(reach, 0)[1] - 1, 3, 3, tone(0.22));
      for (let reach = 26; reach < end; reach += 0.5) {
        const torn = 29 - noise(reach / 9, blade, 99, 7) * (blade === 1 ? 32 : 12);
        for (let out = 3; out < 29; out += 0.7) {
          if (Math.floor(reach) % 13 === 0 || out > 27.6 || Math.abs(out - 15) < 0.4) art.dot(...at(reach, out), tone(0.18));
          else if (out < torn) art.dot(...at(reach, out), tone(0.66 + noise(reach / 12, out / 9, 99, blade) * 0.36));
        }
      }
    }
    art.disc(c, c, 8, 8, tone(0.2)).disc(c + 1, c - 1, 4, 4, tone(0.7));
  });

/** Big trees close by. */
const grove = () =>
  strip(0.45, 760, { ramp: ['#071f2d', '#0b2d39', '#124443', '#22624d', '#4a8a56', '#8dbb68'], rim: '#f7df96', haze: ['#2a6b64', 0, 0.34] }, (art, mark) => {
    const top = skyline(738, 22, 9, 44);
    const width = long(0.45);
    const trees: [number, number, number][] = [[440, 700, 3], [890, 730, 25]];
    for (const [at, tall, seed] of trees) {
      tree(art, at, top(at) + 10, tall, seed, 0.5, 0.92);
      for (let i = 0; i < 16; i++) vine(art, at + (hash(i, seed) - 0.5) * tall * 0.85, 755 - tall * (0.6 + hash(i, seed, 1) * 0.24), 26 + hash(i, seed, 2) * 84, i + seed, 0.5);
    }
    for (let x = 0; x < width; x++) for (let y = Math.round(top(x)); y < 760; y++) art.dot(x, y, tone(0.15 + noise(x / 9, y / 5, 999, 9) * 0.3));
    for (let i = 0; i < 44; i++) {
      const x = hash(i, 31) * width;
      foliage(art, x, top(x) + 6, 16 + hash(i, 32) * 22, 8 + hash(i, 33) * 12, i + 300, [0.02, 0.85]);
    }
    for (let i = 0; i < 46; i++) {
      const x = hash(i, 41) * width;
      for (const side of [-1, 1, 0.4]) fern(art, [x, top(x) + 2], -Math.PI / 2 + side * 0.4, 24 + hash(i, 42) * 20, side * 1.5, 0.65);
    }
    grass(art, 0, width, (x) => top(x) + 4, 18, 72, [0.1, 0.85], 1.4);
  });

/** Mossy stones and a fallen trunk by the road. */
const wayside = () =>
  strip(0.72, 110, { ramp: ['#0a2029', '#112f35', '#1f4b45', '#3c6f52', '#76a062', '#bcd382'], rim: '#fbe49b', haze: ['#2a6b64', 0, 0.12] }, (art) => {
    const width = long(0.72);
    const floor = 106;
    for (let i = 0; i < 40; i++) foliage(art, hash(i, 1) * width, floor + 2, 14 + hash(i, 2) * 20, 7 + hash(i, 3) * 11, i, [0.02, 0.8]);
    stroke(art, [1130, floor - 8], -0.12, 190, 30, 13, 0.1, 0.62, 5);
    for (let i = 0; i < 12; i++) foliage(art, 1140 + i * 15, floor - 21 - i * 1.4 + hash(i, 9) * 4, 11, 4, i + 60, [0.2, 1.05], 2);
    for (const side of [-1, 0, 1]) stroke(art, [1134, floor - 8], Math.PI + side * 0.6, 26, 9, 2, side * 0.8, 0.5, side + 4);
    for (const [x, r, seed] of [[430, 26, 3], [470, 14, 4], [800, 15, 6], [1430, 25, 7]]) {
      boulder(art, x, floor - r * 0.5, r, r * 0.75, seed, 0.65);
      for (let i = 0; i < 4; i++) foliage(art, x + (hash(i, seed) - 0.5) * r * 1.3, floor - r * 1.15, r * 0.4, r * 0.16 + 2, i + seed, [0.2, 1.05], 2);
    }
    grass(art, 0, width, () => floor + 3, 16, 74, [0.1, 0.85], 1.2);
  }, { drop: 6 });

/** The road, and the roots under it. */
const road = () => {
  const [up, down] = [70, 170];
  const EARTH: Ramp = ['#080a14', '#0b131d', '#102027', '#17342d', '#255639', '#4a8c4c', '#9dc65f', '#f0e592'];
  return strip(1, up + down, { ramp: EARTH, rim: '#ffefb0', sun: [0, -1] }, (art, mark) => {
    const width = long(1);
    const lip = (x: number) => up + 4 + noise(x / 13, 0, 999, 5) * 11;
    grass(art, 0, width, () => up + 2, 30, 81, [0.1, 0.6], 1.2);
    for (let i = 0; i < 50; i++) for (const side of [-1, 1]) fern(art, [hash(i, 51) * width, up + 2], -Math.PI / 2 + side * 0.3, 20 + hash(i, 52) * 14, side * 1.7, 0.6);
    for (let i = 0; i < 90; i++) {
      const [x, tall] = [hash(i, 61) * width, 14 + hash(i, 62) * 24];
      const [px, py] = [x + 2, up - tall];
      art.line(x, up, px, py, tone(0.55)).rect(px - 1, py - 1, 3, 3, i % 3 ? '#fff6d8' : '#ffc978').dot(px, py - 2, '#ffffff').dot(px, py + 2, '#e8c98a').dot(px, py, '#ffb347');
      if (i % 4 === 0) mark('bloom', px, py);
    }
    for (let x = 0; x < width; x++) {
      for (let y = up; y < up + down; y++) {
        const depth = y - lip(x);
        const rock = fbm(x / 30, y / 13, 9999, 6, 5);
        const seam = Math.abs(noise(x / 60, y / 24 + 3, 9999, 14) - 0.5) < 0.03 ? 0.08 : 0;
        art.dot(x, y, tone(depth < 0 ? 0.32 + rock * 0.55 - (y - up) * 0.02 : clamp(0.44 - depth * 0.004, 0.2) * (0.4 + rock * 1.15) + seam * clamp(1 - depth / 90)));
      }
    }
    for (let i = 0; i < 90; i++) boulder(art, hash(i, 91) * width, up + 24 + hash(i, 92) ** 1.4 * 130, 3 + hash(i, 93) * 9, 2 + hash(i, 94) * 6, i, 0.3);
    for (let i = 0; i < 80; i++) stroke(art, [hash(i, 95) * width, up + 11], Math.PI / 2 + (hash(i, 96) - 0.5), 14 + hash(i, 97) * 46, 3, 1, (hash(i, 98) - 0.5) * 2.4, 0.4, i);
    for (let i = 0; i < width * 0.9; i++) {
      const x = hash(i, 101) * width;
      const hang = 2 + hash(i, 102) * 6;
      for (let j = 0; j < hang; j++) art.dot(x, lip(x) - 1 + j, tone(0.55 - j * 0.06));
    }
    grass(art, 0, width, () => up + 1, 6, 82, [0.45, 0.95], 0.9);
  }, { drop: down });
};

const canopy = () =>
  strip(1.5, 150, { ramp: ['#03070f', '#050d18', '#081823', '#0d2a30'], rim: '#4f8a68', sun: [1, 1] }, (art) => {
    for (let i = 0; i < 13; i++) {
      const x = (i + 0.8 + hash(i, 1) * 0.5) * (long(1.5) / 14.5);
      if (hash(i, 2) < 0.62) continue;
      stroke(art, [x - 110, -6], 0.22, 200, 13, 2, 0.45, 0.3, i);
      for (let j = 0; j < 10; j++) foliage(art, x - 90 + j * 25, 2 + hash(i, j) * 20, 28, 13, i * 10 + j, [0, 0.9], 4);
      for (let j = 0; j < 12; j++) vine(art, x - 100 + hash(i, j, 3) * 230, 6, 24 + hash(i, j, 4) * 96, i + j, 0.5);
    }
  }, { hangs: true });

const undergrowth = () =>
  strip(1.6, 100, { ramp: ['#02050c', '#040a14', '#07141d'], rim: '#24564c' }, (art) => {
    for (let i = 0; i < 16; i++) {
      const x = (i + 1 + hash(i, 5) * 0.8) * (long(1.6) / 18);
      if (hash(i, 6) < 0.65) continue;
      grass(art, x - 90, x + 90, (at) => 102 + ((at - x) / 90) ** 2 * 30, 56, i, [0, 0.8], 1.2);
      for (let j = -2; j <= 2; j++) stroke(art, [x + j * 11, 104], -Math.PI / 2 + j * 0.2, 60 + hash(i, j + 5) * 32, 5, 1, j * 0.7 + 0.3, 0.4, i + j);
    }
  }, { sits: true });

export const forest = () => ({
  sky: heavens(),
  peaks: peaks(),
  dawn: mist(0.05, 130, rgb('#ffe9b8'), 0.75, 3, 3),
  valley: valley(),
  morning: mist(0.1, 140, rgb('#d8d8a0'), 0.6, 5, 5),
  woods: woods(),
  haze: mist(0.22, 150, rgb('#8fbd94'), 0.55, 6, 6),
  mill: mill(),
  sails: sails(),
  fog: mist(0.34, 150, rgb('#7fb08c'), 0.45, 7, 8),
  grove: grove(),
  dew: mist(0.6, 90, rgb('#5a9a84'), 0.4, 9, 12, 6),
  wayside: wayside(),
  road: road(),
  canopy: canopy(),
  undergrowth: undergrowth(),
});

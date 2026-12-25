import { REEF } from '../src/world/biomes/palettes';
import { along, clamp, fbm, hash, lerp, mix, noise, rgb, tone, type Art, type Point, type Ramp } from '../src/world/pixels';
import { boulder, grass, soil, stroke } from '../src/world/shapes';
import { long, prop, sky, skyline, STRIP, strip, tinted } from './layers';

const { sea, rock, kelp, coral, sand, haze, rim } = REEF;

/** Looking up at the surface from the bottom of the sea. */
const heavens = () => {
  const colours = sea.map(rgb);
  const [sx, sy] = [1000, 150];
  return sky([sx, sy], (x, y) => {
    const away = Math.hypot((x - sx) * 0.75, y - sy);
    const deep = clamp(0.86 - (y / 760) * 0.62 + (fbm(x / 160, y / 90, 9999, 4, 4) - 0.5) * 0.1);
    const ray = fbm((x - sx) / (30 + y * 0.12) + 40, 1, 9999, 6, 3);
    const colour = mix(along(colours, deep), rgb(sea[5]), clamp((ray - 0.5) * 3) * clamp(1 - y / 720) * 0.5);
    return mix(colour, rgb(sea[6]), clamp(1 - away / 330) ** 1.8 * 0.85);
  });
};

const ridge = () =>
  strip(0.05, 190, { ramp: rock, rim, haze: [haze, 0.55, 0.8] }, (art) => {
    const top = skyline(180, 170, 9, 6, 5);
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 190; y++) art.dot(x, y, tone(0.25 + fbm(x / 20, y / 26, 96, 4) * 0.6));
  });

/** A humpback. The world bends it as it swims. */
const whale = () =>
  prop(0, 0, [330, 130], { ramp: ['#04203e', '#0a3a5e', '#1a5c80', '#5a9cb0', '#c4e8e0'], rim, sun: [0, -1], haze: [haze, 0.3, 0.3] }, (art) => {
    const back = (t: number) => 46 - Math.sin(clamp((t - 0.1) / 0.9) ** 0.7 * Math.PI) * 20;
    const belly = (t: number) => (t < 0.1 ? 52 : 50 + Math.sin(clamp((t - 0.1) / 0.9) ** 1.5 * Math.PI) ** 0.8 * 34);
    for (let x = 0; x < 300; x++) {
      const t = x / 300;
      for (let y = Math.round(back(t)); y < belly(t); y++) {
        const down = (y - back(t)) / (belly(t) - back(t));
        // The pale throat tapers off towards the tail.
        const pale = down > 0.62 + clamp((0.66 - t) * 1.3);
        art.dot(24 + x, y, tone(pale && y % 4 === 0 ? 0.45 : pale ? 0.92 - down * 0.2 : 0.42 - down * 0.3 + noise(x / 14, y / 7, 99, 3) * 0.2));
      }
    }
    art.polygon([[30, 48], [2, 26], [0, 34], [16, 50], [0, 66], [3, 74], [30, 54]], tone(0.4));
    art.polygon([[118, 29], [106, 18], [104, 30]], tone(0.45));
    // The long fin nearest to us.
    art.polygon([[232, 72], [214, 76], [176, 112], [170, 124], [190, 118], [226, 90]], tone(0.55)).line(228, 84, 178, 120, tone(0.95), 2);
    art.disc(284, 56, 2, 2, tone(0)).dot(285, 55, '#d4fff0').line(270, 63, 322, 55, tone(0.1));
    for (let i = 0; i < 16; i++) art.dot(286 + hash(i, 1) * 34, 42 + hash(i, 2) * 10, tone(0.85));
  });

/** A rock arch, wide enough for the whale. */
const arch = () =>
  prop(0.13, 2.9, [470, 216], { ramp: rock, rim, haze: [haze, 0.05, 0.3] }, (art) => {
    const outer = (x: number) => 194 * (1 - (Math.abs(x - 235) / 235) ** 3.4) * (0.82 + noise(x / 44, 0, 99, 3) * 0.32);
    const inner = (x: number) => (Math.abs(x - 254) < 118 ? 138 * Math.sqrt(1 - ((x - 254) / 118) ** 2) * (0.88 + noise(x / 26, 1, 99, 4) * 0.2) : 0);
    for (let x = 0; x < 470; x++) {
      for (let y = inner(x); y < outer(x); y++) {
        const shelf = noise(x / 40, y / 9, 999, 5);
        art.dot(x, 216 - y, tone(-0.12 + (y / 194) * 0.4 + clamp((shelf - noise(x / 40, (y - 6) / 9, 999, 5)) * 1.4 + 0.2) * 0.55 + fbm(x / 13, y / 13, 999, 6) * 0.45 - (y - inner(x) < 7 && inner(x) ? 0.25 : 0)));
      }
    }
    coral.forEach((ramp, i) =>
      tinted(art, { ramp, rim, haze: [haze, 0.35, 0.5] }, (bright) => {
        for (let j = 0; j < 20; j++) {
          const x = 24 + hash(j, i) * 420;
          growth(bright, x, 218 - outer(x), 7 + hash(j, i, 1) * 13, j + i * 30, (j + i) % 3);
        }
      }),
    );
  });

/** Kinds of coral: branching, a fan, or a cluster of tubes. */
function growth(art: Art, x: number, floor: number, size: number, seed: number, kind: number) {
  if (kind === 0) {
    const branch = (from: Point, angle: number, length: number, depth: number, key: number) => {
      const { end, angle: out } = stroke(art, from, angle, length, Math.max(2, length * 0.3), 1, (hash(key, seed) - 0.5) * 0.9, 0.75, key);
      art.disc(end[0], end[1], 1, 1, tone(1));
      if (depth) for (const side of [-1, 1]) branch(end, out + side * (0.35 + hash(key, side, seed) * 0.35), length * 0.72, depth - 1, key * 3 + side);
    };
    for (const side of [-1, 0, 1]) branch([x + side * size * 0.12, floor], -Math.PI / 2 + side * 0.55, size * 0.42, size > 16 ? 3 : 2, seed + side + 5);
  } else if (kind === 1) {
    for (let i = 0; i < 9; i++) {
      const angle = -Math.PI / 2 + (i / 8 - 0.5) * 2.1;
      const { end } = stroke(art, [x, floor], angle, size * (0.85 + hash(i, seed) * 0.25), 2, 1, (hash(i, seed, 1) - 0.5) * 0.7, 0.7, i + seed);
      for (let j = 0.35; j < 1; j += 0.16) stroke(art, [lerp(x, end[0], j), lerp(floor, end[1], j)], angle + (i % 2 ? 0.8 : -0.8), size * 0.16, 1, 1, 0, 0.9);
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const [dx, tall, wide] = [(i - 2) * size * 0.24, size * (0.55 + hash(i, seed) * 0.5), size * 0.13 + 1];
      for (let y = 0; y < tall; y++) for (let w = -wide; w <= wide; w++) art.dot(x + dx + w + (dx * y) / tall / 3, floor - y, tone(0.45 + (w / wide) * 0.35 + (y / tall) * 0.15));
      art.disc(x + dx + dx / 3, floor - tall, wide, wide * 0.45, tone(1)).disc(x + dx + dx / 3, floor - tall, wide * 0.6, wide * 0.25, tone(0.05));
    }
  }
}

/** Tall kelp. It sways, so it is drawn a band at a time. */
const forest = () =>
  strip(0.44, 420, { ramp: kelp, rim, haze: [haze, 0.1, 0.3] }, (art, mark) => {
    mark('corner', 0, 0);
    for (const [from, count] of [[370, 4], [840, 5]]) {
      for (let i = 0; i < count; i++) {
        const [x, tall] = [from + i * 34 + hash(i, from) * 12, 210 + hash(i, from, 1) * 190];
        for (let y = 0; y < tall; y++) {
          const at = x + Math.sin(y / 46 + i * 2) * 7;
          art.rect(at, 420 - y, 2, 1, tone(0.4));
          if (y % 8 === 0 && y > 14) {
            const side = (y / 8) % 2 ? 1 : -1;
            stroke(art, [at, 420 - y], -Math.PI / 2 + side * 0.95, 20 + hash(y, i) * 12, 8, 1, -side * 0.8, 0.5 + hash(y, i, 1) * 0.4, y);
          }
        }
      }
    }
  }, { drop: 0 });

const gardens = () =>
  strip(0.5, 120, { ramp: rock, rim, haze: [haze, 0, 0.16] }, (art) => {
    const width = long(0.5);
    const top = (x: number) => 104 - fbm(x / 90, 0, 12, 5, 3) ** 1.6 * 50;
    coral.forEach((ramp, i) =>
      tinted(art, { ramp, rim }, (bright) => {
        for (let j = 0; j < 9; j++) {
          // Reefs, with bare sand between them.
          const x = [420, 660, 990][(i + j) % 3] + (hash(j, i) - 0.5) * 130;
          growth(bright, x, top(x) + 5, 16 + hash(j, i, 1) * 24, j + i * 20, (i + (j % 2)) % 3);
        }
      }),
    );
    tinted(art, { ramp: sand, rim }, (floor) => {
      for (let x = 0; x < width; x++) for (let y = Math.round(top(x)); y < 120; y++) floor.dot(x, y, tone(0.52 + (noise(x / 24, y / 3, 9999, 9) - 0.5) * 0.35 - (y - top(x)) * 0.004));
    });
    for (let i = 0; i < 11; i++) {
      const x = 340 + hash(i, 3) * 700;
      boulder(art, x, top(x) + 3, 9 + hash(i, 4) * 14, 6 + hash(i, 5) * 8, i, 0.75);
    }
  }, { drop: 6 });

const road = () => {
  const [up, down] = [40, 170];
  return strip(1, up + down, { ramp: sand, rim: '#ffffff', sun: [0, -1] }, (art) => {
    const width = long(1);
    const low: [number, Ramp, number][] = [[430, coral[0], 0], [1020, coral[2], 1], [1090, coral[1], 2], [1690, coral[1], 0], [2010, coral[0], 1]];
    for (const [x, ramp, kind] of low) tinted(art, { ramp, rim }, (bright) => growth(bright, x, up + 3, 22, x, kind));
    tinted(art, { ramp: kelp, rim }, (green) => {
      for (const x of [560, 1330, 1880]) grass(green, x, x + 110, () => up + 2, 28, x, [0.2, 1], 0.7);
    });
    soil(art, up, 17, 0.88, 0.5);
    for (let i = 0; i < 60; i++) boulder(art, hash(i, 1) * width, up + 28 + hash(i, 2) * 120, 3 + hash(i, 3) * 7, 2 + hash(i, 4) * 5, i, 0.34);
  }, { drop: down });
};

export const reef = () => ({
  sky: heavens(),
  ridge: ridge(),
  whale: whale(),
  arch: arch(),
  forest: forest(),
  gardens: gardens(),
  road: road(),
});

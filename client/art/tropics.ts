import { TROPICS } from '../src/world/biomes/palettes';
import { along, type Art, clamp, fbm, hash, mix, noise, rgb, tone } from '../src/world/pixels';
import { boulder, foliage, grass, karst, palm, soil, vine } from '../src/world/shapes';
import { long, prop, sky, STRIP, strip, tinted } from './layers';

const { sky: blue, cloud, sea, rock, leaf, bark, sand, haze, rim } = TROPICS;
/** How far above the road the horizon is. */
const HORIZON = 104;

const heavens = () => {
  const colours = blue.map(rgb);
  const [sx, sy] = [1000, 330];
  return sky([sx, sy], (x, y) => {
    const away = Math.hypot(x - sx, y - sy);
    let colour = along(colours, clamp((y - 60) / 600));
    colour = mix(colour, rgb('#ffffe8'), clamp(1 - away / 260) ** 2.2 * 0.9);
    const wisp = clamp((fbm(x / 240, y / 26, 9999, 8, 6) - 0.55) * 4) * clamp(1 - (y - 100) / 420);
    return away < 30 ? rgb('#fffff2') : mix(colour, rgb('#ffffff'), wisp * 0.55);
  });
};

/** Tall white clouds piled up over the sea. */
const clouds = () =>
  strip(0.015, 230, { ramp: cloud, rim: '#ffffff', haze: [haze, 0, 0.55] }, (art) => {
    for (const [x, wide, tall] of [[260, 170, 120], [700, 110, 60], [1130, 210, 175], [1330, 120, 80], [1700, 130, 95]]) {
      const puffs = Array.from({ length: 34 }, (_, i) => {
        const across = (hash(i, x) - 0.5) * 2;
        const high = hash(i, x, 1) * (1 - Math.abs(across) ** 1.5) * tall;
        return { x: x + across * wide * 0.8, y: 226 - high, r: wide * 0.13 + hash(i, x, 2) * wide * 0.12 };
      }).sort((a, b) => a.y - b.y);
      for (const { x: px, y, r } of puffs) {
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          const bump = noise((px + dx) / 7, (y + dy) / 7, 9999, 4) * 0.22;
          if (Math.hypot(dx, dy) / r < 0.86 + bump && y + dy < 228) art.dot(px + dx, y + dy, tone(0.74 + (dx / r) * 0.2 - (dy / r) * 0.42 + bump));
        }
      }
    }
  }, { drop: -HORIZON + 8, wind: 1.5 });

/** Islands on the horizon. */
const isles = () =>
  strip(0.04, 90, { ramp: rock, rim, haze: [haze, 0.55, 0.75] }, (art) => {
    for (const [x, half, tall] of [[150, 34, 60], [205, 22, 34], [620, 60, 44], [690, 28, 74], [1180, 40, 52], [1500, 26, 70], [1560, 50, 40]]) {
      const top = karst(art, x, 89, half, tall, x, 0.6);
      for (let i = 0; i < half / 3; i++) {
        const dx = (hash(i, x) - 0.5) * half * 1.6;
        foliage(art, x + dx, 89 - top(dx), 7, 4, i + x, [0, 0.4], 2);
      }
    }
  }, { drop: -HORIZON + 2 });

const water = () => {
  const colours = sea.map(rgb);
  return strip(0.1, HORIZON, { ramp: sea }, (art) => {
    art.paint((x, y) => {
      const t = y / HORIZON;
      const near = 3 + y * 0.42;
      const swell = noise(x / (near * 3), y / (1.4 + t * 3), 9999, 5);
      const reef = clamp((fbm(x / 90, y / 9, 9999, 8, 4) - 0.55) * 5) * clamp(t * 2) * (1 - t);
      const colour = along(colours, clamp(t ** 0.85 + (swell - 0.5) * 0.16));
      return [...mix(mix(colour, rgb(sea[0]), reef * 0.4), rgb('#ffffff'), swell > 0.8 && hash(x / 4, y) > 0.5 ? 0.45 : 0), 1];
    }, 40);
  });
};

/** Bushes and creepers in green on top of limestone. */
const jungle = (art: Art, x: number, floor: number, half: number, top: (dx: number) => number, amount: number) =>
  tinted(art, { ramp: leaf, rim: '#e6ffa0', haze: [haze, 0.1, 0.25] }, (green) => {
    for (let i = 0; i < amount; i++) {
      // Thick on top, with a few tufts hanging on to the ledges.
      const ledge = i % 5 === 0;
      const dx = (hash(i, x) - 0.5) * half * (ledge ? 1.5 : 1.72);
      const high = top(dx);
      const down = ledge ? hash(i, x, 1) * high * 0.6 : 2;
      const size = ledge ? 0.45 : 1;
      foliage(green, x + dx, floor - high + down, (9 + hash(i, x, 2) * 12) * size, (6 + hash(i, x, 3) * 6) * size, i + x, [0.08, 0.95], 2);
      if (ledge) for (let j = -1; j < 2; j++) vine(green, x + dx + j * 3, floor - high + down, 8 + hash(i, j, x) * 22, i + j + 9, 0.5);
    }
    for (let i = 0; i < 5; i++) {
      const dx = (hash(i, x, 5) - 0.5) * half;
      palm(green, x + dx, floor - top(dx) + 4, 34 + hash(i, x, 6) * 12, i + x, 'fronds');
    }
  });

/** The bay's great rock. */
const tower = () =>
  prop(0.13, 2.7, [420, 300], { ramp: rock, rim, haze: [haze, 0.1, 0.35] }, (art) => {
    const small = karst(art, 330, 297, 52, 120, 6);
    jungle(art, 330, 297, 52, small, 26);
    const big = karst(art, 170, 297, 112, 246, 3);
    jungle(art, 170, 297, 112, big, 70);
  }, { drop: -46 });

const palms = () =>
  strip(0.45, 420, { ramp: bark, rim }, (art) => {
    const top = (x: number) => 412 - fbm(x / 97.2, 0, 10, 5) * 14;
    const trees: [number, number, number][] = [[430, 250, 4], [505, 190, 9], [905, 300, 14]];
    for (const [x, tall, seed] of trees) palm(art, x, top(x) + 6, tall, seed, 'trunk');
    tinted(art, { ramp: leaf, rim: '#f0ffa8' }, (green) => {
      for (const [x, tall, seed] of trees) palm(green, x, top(x) + 6, tall, seed, 'fronds');
      for (let i = 0; i < 34; i++) {
        const x = (i % 2 ? 380 : 860) + hash(i, 1) * 190;
        foliage(green, x, top(x) + 2, 12 + hash(i, 2) * 12, 6 + hash(i, 3) * 8, i, [0.05, 0.95]);
      }
    });
    tinted(art, { ramp: sand.slice(1), rim: '#ffffff' }, (beach) => {
      for (let x = 0; x < beach.width; x++) for (let y = Math.round(top(x)); y < 420; y++) beach.dot(x, y, tone(0.72 + noise(x / 20, y / 3, 9999, 6) * 0.25));
    });
  }, { drop: 6 });

const beach = () =>
  strip(0.72, 40, { ramp: sand, rim: '#ffffff' }, (art) => {
    const lap = art.width - 320;
    const top = (x: number) => 34 - fbm((x / lap) * 11, 0, 11, 12, 3) ** 1.5 * 34;
    for (let x = 0; x < art.width; x++) for (let y = Math.round(top(x)); y < 40; y++) art.dot(x, y, tone(0.84 - (y - top(x)) * 0.012 + (noise(x / 9, y / 2, 9999, 13) - 0.5) * 0.22));
    tinted(art, { ramp: leaf, rim: '#e6ffa0' }, (green) => {
      for (const x of [560, 1180]) grass(green, x, x + 90, (at) => top(at) + 3, 26, x, [0.15, 1], 1);
    });
  }, { drop: 6 });

const road = () => {
  const [up, down] = [20, 170];
  return strip(1, up + down, { ramp: ['#241824', '#3d2730', ...sand], rim: '#ffffff', sun: [0, -1] }, (art) => {
    soil(art, up, 9, 0.95, 0.7);
    for (let i = 0; i < 40; i++) boulder(art, hash(i, 1) * long(1), up + 30 + hash(i, 2) * 120, 3 + hash(i, 3) * 8, 2 + hash(i, 4) * 4, i, 0.4);
    for (let i = 0; i < 26; i++) {
      const x = hash(i, 5) * long(1);
      art.disc(x, up - 1, 2, 1, i % 3 ? '#ffd9c8' : '#ff9f8f').dot(x + 1, up - 2, '#fffdf0');
    }
  }, { drop: down });
};

/** Leaping, nose up to nose down. */
const dolphin = () =>
  prop(0, 0, [48, 40 * 7], { ramp: ['#1d3450', '#34567a', '#5f8aa8', '#a9cbd6', '#eef8f4'], rim: '#ffffff' }, (art) => {
    for (let frame = 0; frame < 7; frame++) {
      const turn = ((frame / 6) * 2 - 1) * 0.85;
      // The body bends round a circle, so it always follows its own leap.
      const spine = (t: number): [number, number, number] => {
        const angle = turn + (t - 0.5) * 1.1;
        return [24 + Math.sin(angle) * 34 - Math.sin(turn) * 34, 40 * frame + 20 - Math.cos(angle) * 34 + Math.cos(turn) * 34, angle];
      };
      for (let t = 0; t <= 1; t += 0.008) {
        const [x, y, angle] = spine(t);
        const thick = t > 0.88 ? 1.6 : 1 + Math.sin(Math.min(1, t / 0.88) ** 0.75 * Math.PI) * 4.6;
        for (let w = -thick; w <= thick; w += 0.5) art.dot(x - Math.sin(angle) * w, y + Math.cos(angle) * w, tone(w > thick * 0.35 ? 0.95 : 0.35 - (w / thick) * 0.2));
      }
      const fin = (t: number, side: number, back: number, size: number) => {
        const [x, y, angle] = spine(t);
        const at = (along: number, up: number): [number, number] => [x + Math.cos(angle) * along + Math.sin(angle) * up, y + Math.sin(angle) * along - Math.cos(angle) * up];
        art.polygon([at(size * 0.6, side * 3), at(-back, side * (3 + size)), at(-size * 0.5, side * 3)], tone(0.25));
      };
      fin(0.52, 1, 6, 6);
      fin(0.66, -1, 5, 5);
      fin(0.04, 1, 7, 4);
      fin(0.04, -1, 7, 4);
    }
  });

export const tropics = () => ({
  sky: heavens(),
  clouds: clouds(),
  isles: isles(),
  water: water(),
  tower: tower(),
  dolphin: dolphin(),
  palms: palms(),
  beach: beach(),
  road: road(),
});

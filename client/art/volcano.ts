import { VOLCANO } from '../src/world/biomes/palettes';
import { along, type Art, clamp, fbm, hash, mix, noise, rgb, tone, type Point } from '../src/world/pixels';
import { basalt, boulder, tree } from '../src/world/shapes';
import { long, mist, prop, sky, skyline, STRIP, strip } from './layers';

/** How many pictures of the flowing lava there are, one above the other. */
const FLOWS = 10;

export function volcano(look: number) {
  const palette = VOLCANO[look];
  const { rim } = palette;
  const hot = palette.lava.map(rgb);
  const lava = (heat: number) => `#${along(hot, heat).map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
  /** Lava pouring down over an edge. */
  const pour = (art: Art, x: number, top: number, bottom: number, wide: number, seed: number, spread = 0) => {
    for (let y = top; y < bottom; y++) {
      const half = wide * (0.7 + noise(y / 13, seed, 999, 3) * 0.6 + spread * ((y - top) / (bottom - top)));
      const middle = x + (noise(y / 34, seed, 999, 4) - 0.5) * 8;
      for (let dx = -half; dx <= half; dx++) art.dot(middle + dx, y, lava(0.92 - Math.abs(dx / half) * 0.45 + (noise(dx * 0.7 + 40, y / 17, 999, seed) - 0.5) * 0.5));
    }
  };

  const heavens = () => {
    const colours = palette.sky.map(rgb);
    const [dark, lit] = [rgb(palette.smoke[0]), rgb(palette.lava[2])];
    const smoke = (x: number, y: number) => clamp((fbm(x / 170, y / 46 + 4, 9999, 8, 6) - 0.42) * 4);
    return sky([1000, 420], (x, y) => {
      const low = clamp((y - 160) / 600);
      let colour = along(colours, low ** 1.1);
      const body = smoke(x, y) * clamp(1.3 - low * 1.2);
      if (hash(x, y) > 0.9988 && y < 420) colour = mix(colour, [255, 240, 220], 0.6);
      colour = mix(colour, mix(dark, lit, clamp((body - smoke(x, y + 9)) * 1.2 + low * 0.3)), body * 0.85);
      return colour;
    });
  };

  const range = () =>
    strip(0.03, 230, { ramp: palette.far, rim, haze: [palette.haze, 0.1, 0.85] }, (art, mark) => {
      const top = skyline(212, 70, 8, 5, 5);
      const cones: Point[] = [[230, 150], [560, 90], [1190, 120], [1560, 170], [1800, 80]];
      for (let x = 0; x < STRIP; x++) {
        const cone = Math.max(...cones.map(([at, tall]) => tall * Math.exp(-Math.abs(x - at) / 72) - (Math.abs(x - at) < 9 ? 12 : 0)));
        const crest = Math.round(Math.min(top(x), 206 - cone));
        for (let y = crest; y < 230; y++) art.dot(x, y, tone(0.1 + fbm(x / 15 + (y - crest) / 50, y / 40, 9999, 3) * 0.95));
      }
      for (const [at, tall] of cones) {
        mark('vent', at, 206 - tall + 6);
        for (const side of [-1, 1]) for (let y = 0; y < tall * 0.7; y++) art.rect(at + side * (4 + y * 0.34) + noise(y / 9, side, 99, at) * 8, 210 - tall + y, 2, 1, lava(0.8 - (y / tall) * 0.8));
      }
    });

  // The great cone: half its width at a height, then rock, then lava that loops.
  const [wide, tall] = [880, 262];
  const half = (y: number) => 34 + (y / tall) ** 1.7 * 400;
  const cone = () =>
    prop(0.09, 4.2, [wide, tall], { ramp: palette.mid, rim, haze: [palette.haze, 0, 0.7] }, (art, mark) => {
      for (let y = 0; y < tall; y++) {
        for (let x = -half(y); x < half(y); x++) {
          if (y < 12 - Math.abs(x) * 0.22 + noise(x / 7, 2, 99, 3) * 7) continue;
          const across = x / half(y);
          const gully = noise(across * 15 + 40, y / 90, 999, 5) * 0.55 + noise(across * 44 + 80, y / 40, 999, 6) * 0.35 + noise((x + 999) / 5, y / 5, 999, 7) * 0.15;
          art.dot(wide / 2 + x, y, tone(0.08 + gully * 0.8 + across * 0.24 - (y / tall) * 0.1));
        }
      }
      mark('crater', wide / 2, 10);
    }, { drop: 6 });
  const flows = () =>
    prop(0.09, 4.2, [wide, tall * FLOWS], { ramp: palette.mid }, (art) => {
      for (let frame = 0; frame < FLOWS; frame++) {
        ([[-0.62, 0.95, 7], [-0.28, 0.7, 6], [-0.06, 1, 13], [0.26, 0.8, 8], [0.55, 0.97, 9]] as const).forEach(([lane, reach, thick], i) => {
          for (let y = 8; y < tall * reach; y++) {
            const at = lane * (0.4 + 0.6 * (y / tall)) + (noise(y / 28, i, 999, 11) - 0.5) * 0.2;
            const width = thick * (0.35 + noise(y / 14, i, 999, 12) * 0.95) * (1 - (y / tall / reach) ** 4);
            for (let w = -width / 2; w < width / 2; w++) {
              const flow = noise(y / 11 - (frame / FLOWS) * 8 + 800, i * 9 + w * 0.3, 8, 13);
              art.dot(wide / 2 + at * half(y) + w, y + frame * tall, lava(clamp(1 - (y / tall) * 0.5 + (flow - 0.5) * 0.7 - Math.abs(w / width) * 0.4)));
            }
          }
        });
      }
    });
  const puff = (i: number) => {
    const size = [20, 32, 46, 64][i];
    return prop(0, 0, [size * 2 + 8, size * 2 + 8], { ramp: palette.smoke }, (art) => {
      for (let y = -size; y <= size; y++) {
        for (let x = -size; x <= size; x++) {
          const reach = Math.hypot(x, y) / size + (fbm(x / 13 + 50, y / 13 + 50, 999, i + 20) - 0.5) * 0.8;
          if (reach < 0.85) art.dot(size + 4 + x, size + 4 + y, tone(0.36 + (y / size) * (0.6 - i * 0.16) + (fbm(x / 9 + 90, y / 9, 999, i + 30) - 0.5) * 0.75));
        }
      }
    });
  };

  // Black cliffs with lava pouring off them.
  const cliffs = () =>
    strip(0.15, 270, { ramp: palette.mid, rim, haze: [palette.haze, 0, 0.6] }, (art, mark) => {
      const top = (x: number) => 200 - Math.round(noise(x / 96, 0, 20, 41) * 5) * 26 + noise(x / 9, 0, 9999, 42) * 9;
      for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 270; y++) art.dot(x, y, tone(0.06 + noise(x / 6, y / 50, 320, 43) * 0.6 + noise(x / 17, y / 9, 9999, 44) * 0.35));
      for (const at of [170, 470, 830, 1130, 1490, 1760]) {
        pour(art, at, Math.round(top(at)), 270, 5 + hash(at) * 7, at, 0.6);
        mark('fall', at, top(at));
      }
    });

  const pillars = () =>
    strip(0.5, 420, { ramp: palette.near, rim, haze: [palette.haze, 0, 0.24] }, (art) => {
      const width = long(0.5);
      for (const [at, count, high] of [[430, 9, 130], [940, 9, 200], [1010, 6, 110]]) basalt(art, at, 424, count, high, at, 0.68);
      tree(art, 640, 416, 170, 560, 0.6, 0);
      for (let i = 0; i < 26; i++) boulder(art, 200 + hash(i, 5) * (width - 400), 412, 10 + hash(i, 6) * 22, 7 + hash(i, 7) * 14, i, 0.55);
    });

  /** The lava river, with a shore at both ends. */
  const river = () =>
    strip(0.72, 74, { ramp: palette.near }, (art) => {
      const width = long(0.72);
      for (let y = 0; y < 74; y++) {
        const near = 10 + y * 0.8;
        for (let x = 0; x < width; x++) {
          const swirl = fbm(x / (near * 2.4), y / 5, 9999, 51);
          const crust = fbm(x / (near * 2) + 70, y / 5.5, 9999, 52);
          if (crust > 0.52) art.dot(x, y, crust > 0.56 ? palette.near[crust > 0.64 ? 3 : 1] : palette.lava[0]);
          else art.dot(x, y, lava(0.02 + swirl * 0.78 - (y < 2 ? 0.1 : 0) + (1 - y / 74) * 0.12));
        }
      }
    }, { drop: 6, shore: true });

  /** The road, with lava showing through the cracks. */
  const road = () => {
    const [up, down] = [60, 170];
    return strip(1, up + down, { ramp: palette.earth, rim, sun: [0, -1] }, (art) => {
      const width = long(1);
      for (let i = 0; i < 9; i++) basalt(art, 100 + hash(i, 81) * (width - 200), up + 5, 3 + Math.floor(hash(i, 82) * 5), 10 + hash(i, 83) * 26, i + 90, 0.62);
      const lip = (x: number) => up + 5 + noise(x / 11, 0, 9999, 5) * 8;
      for (let x = 0; x < width; x++) {
        for (let y = up; y < up + down; y++) {
          const depth = y - lip(x);
          const rock = fbm(x / 28, y / 12, 9999, 7, 5);
          const crack = Math.abs(noise(x / 46, y / 26, 9999, 9) - 0.5) + Math.abs(noise(x / 11, y / 9, 9999, 10) - 0.5) * 0.12;
          const chamber = fbm(x / 90, y / 34 + 9, 9999, 15, 4);
          if (depth > 40 && chamber > 0.64) art.dot(x, y, lava(clamp(0.12 + (chamber - 0.64) * 4, 0, 0.55)));
          else if (depth > 40 && chamber > 0.62) art.dot(x, y, tone(0.5));
          else if (depth > 3 && crack < 0.03 * (1 - depth / 50)) art.dot(x, y, lava(clamp(0.8 - depth * 0.008)));
          else art.dot(x, y, tone(depth < 0 ? 0.52 + rock * 0.45 : clamp(0.42 - depth * 0.003, 0.2) * (0.45 + rock * 1.1)));
        }
      }
      for (let i = 0; i < 80; i++) boulder(art, hash(i, 91) * width, up + 20 + hash(i, 92) * 140, 3 + hash(i, 93) * 9, 2 + hash(i, 94) * 6, i, 0.32);
      for (let i = 0; i < 150; i++) {
        const [x, size] = [hash(i, 85) * width, 1 + hash(i, 86) * 4];
        art.rect(x, up - size + 1, size * 2, size, tone(0.4)).rect(x + 1, up - size, size, 1, tone(0.75));
      }
    }, { drop: down });
  };

  const teeth = () =>
    strip(1.6, 110, { ramp: palette.near.slice(0, 2), rim: palette.lava[0] }, (art) => {
      for (let i = 0; i < 15; i++) if (hash(i, 91) > 0.75) basalt(art, (i + 1 + hash(i, 92) * 0.7) * (long(1.6) / 17), 112, 4 + Math.floor(hash(i, 93) * 7), 40 + hash(i, 94) * 50, i + 120);
    }, { sits: true });

  const warm = rgb(palette.haze);
  return {
    sky: heavens(),
    range: range(),
    glow: mist(0.05, 130, warm, 0.6, 21, 3),
    cone: cone(),
    flows: flows(),
    puff0: puff(0),
    puff1: puff(1),
    puff2: puff(2),
    puff3: puff(3),
    smoke: mist(0.1, 130, warm, 0.55, 23, 5),
    cliffs: cliffs(),
    fumes: mist(0.32, 120, warm, 0.4, 25, 9),
    pillars: pillars(),
    river: river(),
    road: road(),
    teeth: teeth(),
  };
}

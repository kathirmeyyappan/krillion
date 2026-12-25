import { VOLCANO } from '../src/world/biomes/palettes';
import { along, Art, clamp, fbm, hash, mix, mod, noise, rgb, tone, type Point } from '../src/world/pixels';
import { basalt, boulder, masonry, sag, stroke, tree } from '../src/world/shapes';
import { long, mist, prop, sky, skyline, STRIP, strip, tinted } from './layers';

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
  const [wide, tall] = [820, 330];
  const half = (y: number) => 34 + (y / tall) ** 1.6 * 370;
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

  /** A dragon, wings up to wings down. */
  const dragon = () =>
    prop(0, 0, [150, 90 * 6], { ramp: palette.near, rim }, (art) => {
      for (let frame = 0; frame < 6; frame++) {
        const beat = Math.cos((frame / 6) * Math.PI * 2);
        const [cx, cy] = [70, 90 * frame + 48 + beat * 3];
        const wing = (dx: number, light: number, reach: number) => {
          const tip: Point = [cx + dx - 22, cy - beat * 40 * reach - 4];
          const elbow: Point = [cx + dx + 8, cy - 14 - beat * 20 * reach];
          art.polygon([[cx + dx + 10, cy - 2], elbow, tip, [cx + dx - 34, cy - beat * 24 * reach + 4], [cx + dx - 24, cy - beat * 12 * reach + 2], [cx + dx - 38, cy - beat * 8 * reach + 8], [cx + dx - 18, cy + 3]], tone(light));
          art.line(cx + dx + 10, cy - 2, ...elbow, tone(light + 0.25), 2).line(...elbow, ...tip, tone(light + 0.25), 2).line(...elbow, cx + dx - 24, cy - beat * 12 * reach + 2, tone(light + 0.15));
        };
        wing(6, 0.25, 0.85);
        stroke(art, [cx - 14, cy + 1], Math.PI, 52, 6, 1, Math.sin((frame / 6) * 6.28) * 0.5, 0.6, 2);
        art.polygon([[cx - 64, cy - 3 + beat * 4], [cx - 72, cy + beat * 5], [cx - 64, cy + 5 + beat * 4]], tone(0.6));
        art.disc(cx, cy, 19, 7, tone(0.5)).disc(cx + 2, cy + 3, 14, 4, tone(0.75));
        stroke(art, [cx + 14, cy + 3], -0.45, 30, 7, 5, 0.4, 0.6, 3);
        art.disc(cx + 45, cy - 7, 7, 5, tone(0.6)).polygon([[cx + 47, cy - 11], [cx + 62, cy - 6], [cx + 60, cy - 2], [cx + 46, cy - 2]], tone(0.7)).line(cx + 42, cy - 11, cx + 32, cy - 18, tone(0.9), 2).line(cx + 45, cy - 11, cx + 38, cy - 20, tone(0.9));
        art.disc(cx + 48, cy - 8, 1, 1, lava(0.8));
        for (let i = 0; i < 6; i++) art.polygon([[cx - 14 + i * 7, cy - 6], [cx - 11 + i * 7, cy - 11], [cx - 8 + i * 7, cy - 6]], tone(0.8));
        wing(-2, 0.42, 1);
      }
    });

  /** A mountain in the shape of a skull, being sick. */
  const skull = () =>
    prop(0.2, 0.7, [430, 330], { ramp: palette.mid, rim, haze: [palette.haze, 0, 0.42] }, (art, mark) => {
      for (let i = 0; i < 9; i++) boulder(art, 30 + i * 46, 300 - (i % 3) * 14, 46, 44, i + 40, 0.5);
      boulder(art, 210, 142, 122, 92, 2, 0.75);
      boulder(art, 104, 190, 46, 42, 3, 0.8);
      boulder(art, 316, 190, 46, 42, 4, 0.8);
      boulder(art, 210, 236, 82, 62, 5, 0.75);
      for (const side of [-1, 1]) {
        art.disc(210 + side * 52, 150, 32, 27, tone(0)).disc(210 + side * 52, 156, 24, 17, lava(0.12)).disc(210 + side * 50, 160, 14, 9, lava(0.35));
        mark('eye', 210 + side * 52, 154);
        stroke(art, [210 + side * 16, 124], side > 0 ? -0.35 : Math.PI + 0.35, 74, 13, 7, side * 0.55, 0.95, 8);
        for (const lean of [0, 1]) stroke(art, [210 + side * (58 + lean * 34), 74 + lean * 22], side > 0 ? -0.9 + lean * 0.35 : Math.PI + 0.9 - lean * 0.35, 58 - lean * 14, 16, 2, side * -1.1, 0.8, lean + 3);
      }
      art.polygon([[202, 172], [192, 200], [208, 196]], tone(0)).polygon([[218, 172], [228, 200], [212, 196]], tone(0));
      art.disc(210, 246, 54, 25, tone(0));
      pour(art, 210, 240, 330, 30, 7, 0.9);
      for (let i = 0; i < 8; i++) {
        const x = 163 + i * 12;
        const bend = Math.abs(i - 3.5) * 2.2;
        if (i !== 5) art.polygon([[x, 222 + bend], [x + 10, 222 + bend], [x + 8, 240 + bend], [x + 2, 240 + bend]], tone(0.95));
        if (i < 2 || i > 5) art.polygon([[x, 270 - bend], [x + 10, 270 - bend], [x + 8, 254 - bend], [x + 2, 254 - bend]], tone(0.85));
      }
      for (let i = 0; i < 24; i++) {
        const [x, y] = [150 + hash(i, 5) * 110, 80 + hash(i, 6) * 36];
        stroke(art, [x, y], hash(i, 7) * 6, 10 + hash(i, 8) * 22, 1, 1, 1.4, 0, i);
      }
      mark('mouth', 210, 268);
    }, { drop: 8 });

  /** A smithy for something with very large hands. */
  const forge = () =>
    prop(0.3, 3.7, [470, 420], { ramp: palette.near, rim, haze: [palette.haze, 0, 0.34] }, (art, mark) => {
      basalt(art, 235, 424, 46, 190, 4, 0.75);
      const tower = (x: number, wide: number, floor: number, tall: number, seed: number, spike = 40) => {
        masonry(art, [x - wide / 2, floor - tall, x + wide / 2, floor], () => true, seed, 0.85, [14, 8]);
        masonry(art, [x - wide / 2 - 5, floor - tall - 14, x + wide / 2 + 5, floor - tall], (px, py) => py > floor - tall - 8 || mod(px - x + 99, 12) < 7, seed, 1, [12, 7]);
        art.polygon([[x - wide / 2 + 3, floor - tall - 8], [x, floor - tall - spike - 14], [x + wide / 2 - 3, floor - tall - 8]], tone(0.3));
        for (let y = floor - tall + 16; y < floor - 20; y += 38) {
          art.polygon([[x - 4, y + 12], [x - 4, y + 3], [x, y - 3], [x + 4, y + 3], [x + 4, y + 12]], lava(0.62)).rect(x, y - 3, 1, 15, tone(0));
          mark('window', x, y + 5);
        }
      };
      tower(96, 44, 300, 150, 1, 52);
      tower(236, 66, 260, 176, 2, 0);
      tower(372, 48, 290, 196, 3, 60);
      tower(166, 30, 276, 96, 4, 30);
      tower(306, 32, 270, 112, 5, 34);
      // The furnace door, and the chimney over it.
      art.disc(236, 224, 24, 26, tone(0)).rect(212, 224, 49, 38, tone(0)).disc(236, 228, 19, 20, lava(0.55)).rect(217, 228, 39, 34, lava(0.6)).disc(236, 246, 13, 15, lava(0.85));
      for (let x = 217; x < 257; x += 8) art.rect(x, 206, 2, 56, tone(0));
      mark('furnace', 236, 240);
      masonry(art, [216, 26, 256, 86], () => true, 9, 0.8, [12, 7]);
      art.rect(210, 20, 52, 9, tone(0.9));
      mark('chimney', 236, 20);
      pour(art, 236, 262, 420, 9, 3, 0.7);
      // Chains, and an anvil the size of a barn.
      for (const [from, to, drop] of [[[118, 176], [206, 116], 26], [[266, 116], [350, 130], 30], [[74, 190], [6, 250], 20], [[396, 130], [464, 232], 24]] as [Point, Point, number][])
        sag(from, to, drop, (x, y, i) => i % 7 < 5 && art.rect(x, y + (i % 14 < 7 ? 0 : 1), 1, i % 14 < 7 ? 4 : 2, tone(0.75)));
      art.polygon([[176, 292], [288, 292], [300, 300], [262, 312], [258, 330], [274, 344], [198, 344], [214, 330], [210, 312], [184, 306]], tone(0.6)).rect(180, 292, 106, 3, tone(1)).rect(212, 288, 34, 4, lava(0.7));
      mark('anvil', 229, 288);
    }, { drop: 8 });

  // Black cliffs with lava pouring off them.
  const cliffs = () =>
    strip(0.15, 270, { ramp: palette.mid, rim, haze: [palette.haze, 0, 0.6] }, (art, mark) => {
      const top = (x: number) => 200 - Math.round(noise(x / 96, 0, 20, 41) * 5) * 26 + noise(x / 9, 0, 9999, 42) * 9;
      for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 270; y++) art.dot(x, y, tone(0.06 + noise(x / 6, y / 50, 320, 43) * 0.6 + noise(x / 17, y / 9, 9999, 44) * 0.35));
      for (const at of [170, 470, 830, 1130, 1490, 1760]) {
        pour(art, at, Math.round(top(at)), 270, 5 + hash(at) * 7, at, 0.6);
        mark('fall', at, top(at));
      }
      for (const at of [320, 990, 1640]) tree(art, at, top(at) + 6, 80, at, 0.4, 0);
      // An arch of rock with a bridge nobody maintains.
      for (const [from, to] of [[610, 760], [1240, 1400]]) sag([from, top(from) + 2], [to, top(to) + 2], 24, (x, y, i) => (i % 5 < 4 && art.rect(x, y, 1, 3, tone(0.9)), i % 15 === 0 && art.rect(x, y - 12, 1, 12, tone(0.6)), art.dot(x, y - 12, tone(0.7))));
    });

  const pillars = () =>
    strip(0.5, 420, { ramp: palette.near, rim, haze: [palette.haze, 0, 0.24] }, (art, mark) => {
      const width = long(0.5);
      for (const [at, count, high] of [[300, 11, 250], [350, 7, 120], [760, 8, 130], [1090, 14, 330], [1160, 7, 150]]) basalt(art, at, 424, count, high, at, 0.68);
      for (const [at, high] of [[560, 200], [880, 150]]) tree(art, at, 416, high, at, 0.6, 0);
      for (let i = 0; i < 26; i++) boulder(art, 200 + hash(i, 5) * (width - 400), 412, 10 + hash(i, 6) * 22, 7 + hash(i, 7) * 14, i, 0.55);
      for (let i = 0; i < 190; i++) {
        const [x, y] = [hash(i, 71) * width, 60 + hash(i, 72) * 340];
        if (art.solid(x, y) && !art.solid(x, y - 2)) art.rect(x, y - 1, 3, 1, lava(0.55 + hash(i, 73) * 0.3));
      }
      for (const [x, y] of [[430, 392], [690, 392], [960, 392]]) for (let j = 0; j < 7; j++) art.polygon([[x + j * 5 - 4, y + 30], [x + j * 7 - 12, y + 30 - 14 - hash(j, x) * 20], [x + j * 5 + 2, y + 30]], lava(0.45 + hash(j, x, 1) * 0.35)), j === 3 && mark('crystal', x + 8, y + 18);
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

  /** An old turtle that never noticed the lava. A small house is on its back. */
  const turtle = () =>
    prop(0.73, 1.75, [170, 120], { ramp: palette.earth.slice(1), rim }, (art, mark) => {
      boulder(art, 78, 92, 62, 34, 3, 0.55);
      for (let i = 0; i < 9; i++) art.polygon([[26 + i * 13, 84 - Math.sin((i / 8) * 3.1) * 22], [31 + i * 13, 74 - Math.sin((i / 8) * 3.1) * 24], [37 + i * 13, 84 - Math.sin((i / 8) * 3.1) * 22]], tone(0.75));
      art.rect(16, 98, 126, 5, tone(0.75)).rect(16, 103, 126, 3, tone(0.2));
      stroke(art, [136, 100], -0.5, 22, 13, 10, 0.5, 0.65, 4);
      art.disc(158, 90, 11, 8, tone(0.65)).rect(160, 92, 10, 1, tone(0.1)).disc(160, 87, 1, 1, tone(0)).rect(156, 83, 8, 1, tone(0.95));
      masonry(art, [62, 34, 90, 62], () => true, 3, 0.9, [8, 5]);
      art.polygon([[56, 36], [76, 14], [96, 36]], tone(0.4)).rect(72, 42, 8, 9, lava(0.75)).rect(76, 42, 1, 9, tone(0)).rect(84, 16, 4, 12, tone(0.6));
      mark('window', 76, 46);
      mark('chimney', 86, 14);
    }, { drop: 4 });

  const sprite = () =>
    prop(0, 0, [22, 16], { ramp: palette.near }, (art) => {
      art.polygon([[7, 8], [1, 2], [2, 8], [1, 14]], palette.lava[2]).disc(12, 8, 7, 5, palette.lava[2]).disc(13, 7, 5, 3, palette.lava[3]);
      art.polygon([[8, 4], [12, 0], [14, 4]], palette.lava[1]).disc(15, 6, 2, 2, '#fffffe').dot(16, 6, palette.near[0]).rect(16, 10, 3, 1, palette.near[0]).outline(palette.near[0]);
    });

  /** The road, with the bones of what used to live here, and a hot mess underneath. */
  const road = () => {
    const [up, down] = [230, 170];
    return strip(1, up + down, { ramp: palette.earth, rim, sun: [0, -1] }, (art, mark) => {
      const width = long(1);
      const bones = { ramp: look ? ['#16202e', '#33485a', '#688090', '#a9bcc0', '#e4efe8'] : ['#2a161c', '#5a3634', '#97695a', '#cfa586', '#f6dcb4'], rim: '#fff6da' };
      tinted(art, bones, (bone) => {
        const at = 780;
        for (let i = 0; i < 8; i++) stroke(bone, [at + i * 38, up + 6], -1.95 - i * 0.015, 210 - Math.abs(i - 3) * 22, 11, 2, 1.75, 0.95, i);
        for (let i = 0; i < 34; i++) bone.disc(at - 60 + i * 12, up - 6 + Math.sin(i / 5) * 4, 6, 5, tone(0.75)).rect(at - 62 + i * 12, up - 16, 3, 7, tone(0.9));
      });
      // Swords of people who came for the dragon.
      for (const [x, lean, size] of [[420, 0.12, 1], [446, -0.2, 0.75], [1420, 0.16, 1.3], [1980, -0.1, 0.9]]) {
        const at = (t: number, side = 0): Point => [x + lean * t * size + side, up + 4 - t * size];
        art.polygon([at(0, -3), at(46, -3), at(46, 3), at(0, 3)], '#7d8794').polygon([at(0, 0), at(46, 0), at(46, 3), at(0, 3)], '#c6d2da');
        art.rect(at(47)[0] - 9 * size, at(47)[1] - 2, 18 * size, 3, '#c9963f').rect(at(58)[0] - 1, at(60)[1], 3, 13 * size, '#6b3a2c').disc(...at(62), 2, 2, '#ffd97a');
      }
      for (let i = 0; i < 26; i++) basalt(art, 100 + hash(i, 81) * (width - 200), up + 5, 2 + Math.floor(hash(i, 82) * 5), 8 + hash(i, 83) * 28, i + 90, 0.62);
      const lip = (x: number) => up + 5 + noise(x / 11, 0, 9999, 5) * 8;
      for (let x = 0; x < width; x++) {
        for (let y = up; y < up + down; y++) {
          const depth = y - lip(x);
          const rock = fbm(x / 28, y / 12, 9999, 7, 5);
          const crack = Math.abs(noise(x / 46, y / 26, 9999, 9) - 0.5) + Math.abs(noise(x / 11, y / 9, 9999, 10) - 0.5) * 0.12;
          const chamber = fbm(x / 90, y / 34 + 9, 9999, 15, 4);
          if (depth > 40 && chamber > 0.61) art.dot(x, y, lava(clamp(0.12 + (chamber - 0.61) * 4, 0, 0.72)));
          else if (depth > 40 && chamber > 0.59) art.dot(x, y, tone(0.62));
          else if (depth > 3 && crack < 0.026) art.dot(x, y, lava(clamp(0.8 - depth * 0.008)));
          else art.dot(x, y, tone(depth < 0 ? 0.52 + rock * 0.45 : clamp(0.42 - depth * 0.003, 0.2) * (0.45 + rock * 1.1)));
        }
      }
      for (let i = 0; i < 80; i++) boulder(art, hash(i, 91) * width, up + 20 + hash(i, 92) * 140, 3 + hash(i, 93) * 9, 2 + hash(i, 94) * 6, i, 0.32);
      for (let i = 0; i < 150; i++) {
        const [x, size] = [hash(i, 85) * width, 1 + hash(i, 86) * 4];
        art.rect(x, up - size + 1, size * 2, size, tone(0.4)).rect(x + 1, up - size, size, 1, tone(0.75));
      }
      for (let i = 0; i < 7; i++) mark('peek', 340 + i * 270, up);
    }, { drop: down });
  };

  const teeth = () =>
    strip(1.6, 110, { ramp: palette.near.slice(0, 2), rim: palette.lava[0] }, (art) => {
      for (let i = 0; i < 15; i++) if (hash(i, 91) > 0.4) basalt(art, (i + 1 + hash(i, 92) * 0.7) * (long(1.6) / 17), 112, 4 + Math.floor(hash(i, 93) * 7), 40 + hash(i, 94) * 50, i + 120);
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
    dragon: dragon(),
    smoke: mist(0.1, 130, warm, 0.55, 23, 5),
    cliffs: cliffs(),
    skull: skull(),
    heat: mist(0.22, 130, warm, 0.45, 24, 7),
    forge: forge(),
    fumes: mist(0.32, 120, warm, 0.4, 25, 9),
    pillars: pillars(),
    river: river(),
    turtle: turtle(),
    fish: sprite(),
    road: road(),
    teeth: teeth(),
  };
}

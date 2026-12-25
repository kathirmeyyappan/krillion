import { along, Art, clamp, fbm, hash, mix, noise, rgb, tone, type Point, type Ramp } from '../src/world/pixels';
import { long, mist, prop, sky, skyline, STRIP, strip, tinted } from './layers';
import { boulder, bridge, cottage, fern, foliage, grass, masonry, pane, sag, stroke, toadstool, tree, vine } from '../src/world/shapes';

const RIM = '#ffe6a4';
const PAPER = ['#ffb84d', '#ffd98a', '#fff3cf'];

/** A round paper lantern on a string. */
function lantern(art: Art, x: number, y: number, string: number, mark?: (name: string, x: number, y: number) => void, size = 4) {
  art.rect(x, y - string, 1, string, tone(0.1)).disc(x, y + size, size, size, PAPER[0]).disc(x + 1, y + size - 1, size - 1, size - 1, PAPER[1]).disc(x + 1, y + size - 1, 1, 1, PAPER[2]);
  art.rect(x - 1, y - 1, 3, 1, tone(0.05)).rect(x - 1, y + size * 2, 3, 1, tone(0.05));
  mark?.('lantern', x, y + size);
}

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

/** Peaks with a castle and two waterfalls, a day's walk away. */
const peaks = () =>
  strip(0.025, 300, { ramp: ['#4d8a80', '#659a83', '#85ad86', '#b2c490'], rim: '#fff0c0', haze: ['#ecd394', 0.12, 0.9] }, (art, mark) => {
    const top = skyline(250, 130, 9, 4, 5);
    const line = (x: number) => top(x) - Math.max(0, noise(x / 62, 0, 31, 9) - 0.52) ** 0.9 * 270;
    for (let x = 0; x < STRIP; x++) {
      const crest = Math.round(line(x));
      for (let y = crest; y < 300; y++) {
        const ridge = fbm(x / 26 + (y - crest) / 60, y / 46, 9999, 3, 5);
        art.dot(x, y, tone(0.12 + ridge * 1.05 - (y - crest) / 700));
      }
    }
    const [cx, floor] = [1130, Math.round(line(1130)) + 26];
    const spire = (dx: number, wide: number, tall: number, roof: number) => {
      masonry(art, [cx + dx, floor - tall, cx + dx + wide, floor + 16], () => true, dx, 0.75, [6, 4]);
      art.polygon([[cx + dx - 2, floor - tall], [cx + dx + wide / 2, floor - tall - roof], [cx + dx + wide + 2, floor - tall]], tone(0.2));
      art.rect(cx + dx + wide / 2, floor - tall - roof - 6, 1, 6, tone(0.1));
      for (let i = 0; i < tall / 16; i++) art.rect(cx + dx + wide / 2 - 1, floor - tall + 6 + i * 13, 2, 4, PAPER[1]);
    };
    spire(-52, 12, 46, 22);
    spire(-34, 34, 30, 0);
    spire(-20, 16, 84, 34);
    spire(4, 26, 44, 0);
    spire(12, 13, 66, 28);
    spire(36, 11, 38, 20);
    for (const x of [430, 1480]) {
      const y = Math.round(line(x)) + 34;
      for (let dy = 0; dy < 300 - y; dy++) for (let dx = -3; dx <= 4; dx++) if (noise(dx, dy / 9, 999, x) > 0.25) art.dot(x + dx + noise(dy / 20, 0, 99, x) * 6, y + dy, dx > 0 ? '#fff9e2' : '#d6e6cf');
      mark('fall', x + 3, y);
    }
  });

/** Rolling treetops, with an aqueduct walking through them. */
const valley = () =>
  strip(0.07, 240, { ramp: ['#205a66', '#2c706d', '#438976', '#6ba883', '#a3c68c'], rim: RIM, haze: ['#cfca90', 0.02, 0.85] }, (art, mark) => {
    const top = skyline(200, 70, 8, 21);
    masonry(art, [160, 76, 900, 240], (x, y) => {
      if (x > 690 && y < 76 + (x - 690) * 0.35 + noise(x / 9, 0, 999, 4) * 30) return false;
      if (y < 96) return true;
      const [bay, row] = [((x - 160) % 62) - 31, y < 150 ? 0 : 1];
      const spring = row ? 172 : 114;
      const open = row ? 24 : 22;
      return y > spring ? Math.abs(bay) > open : Math.hypot(bay, y - spring) > open;
    }, 5, 0.85, [9, 5]);
    for (let x = 158; x < 700; x++) art.rect(x, 73, 1, 4, tone(0.9));
    for (let i = 0; i < 26; i++) vine(art, 170 + hash(i, 1) * 600, 90 + hash(i, 2) * 20, 14 + hash(i, 3) * 44, i, 0.45);
    for (let i = 0; i < 18; i++) foliage(art, 170 + hash(i, 4) * 520, 74, 9 + hash(i, 5) * 9, 4 + hash(i, 6) * 4, i, [0.1, 0.8], 2);
    for (let dy = 0; dy < 150; dy++) for (let dx = -3; dx < 4; dx++) if (noise(dx, dy / 8, 999, 8) > 0.2) art.dot(694 + dx + (dy / 30) ** 1.4, 78 + dy, dx > 0 ? '#fff9e2' : '#c9e2cf');
    mark('fall', 698, 80);
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 240; y++) art.dot(x, y, tone(0.2 + noise(x / 11, y / 6, 999, 4) * 0.35));
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 62; i++) {
        const x = (i + hash(i, 3, row) * 0.9) * (STRIP / 62);
        const y = top(x) + row * 16;
        if (hash(i, 7, row) > 0.86) {
          for (let j = 0; j < 9; j++) foliage(art, x, y - 58 + j * 7, 2 + j * 1.7, 5, i * 9 + j, [0.1, 0.95 - row * 0.1], 2);
        } else foliage(art, x, y - 4, 13 + hash(i, 4, row) * 17, 9 + hash(i, 5, row) * 11, i + row * 99, [0.05, 1 - row * 0.12], 2);
      }
    }
    for (const x of [1240, 1282, 1330]) cottage(art, x, top(x) - 2, 20, 11, x, 0.8, (wx, wy) => mark('window', wx, wy));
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

/** A whole village in one enormous tree. */
const village = () =>
  prop(0.2, 1.08, [560, 440], { ramp: ['#0c3340', '#13444a', '#1f5a53', '#35755d', '#639a67', '#a5c47c'], rim: RIM, haze: ['#5d987f', 0, 0.55] }, (art, mark) => {
    const cx = 280;
    for (let i = 0; i < 9; i++) stroke(art, [cx + (i - 4) * 13, 380], Math.PI / 2 - (i - 4) * 0.22, 74, 20, 3, (i - 4) * -0.12, 0.5, i);
    stroke(art, [cx + 4, 440], -Math.PI / 2, 250, 92, 58, 0.12, 0.55, 3);
    const crowns: [number, number, number, number][] = [];
    for (const [at, angle, length, thick, bend] of [[210, -2.75, 170, 34, 0.5], [240, -0.42, 175, 34, -0.4], [180, -2.25, 150, 34, 0.35], [184, -0.95, 150, 34, -0.3], [196, -1.6, 120, 40, 0.1]]) {
      const { end } = stroke(art, [cx, at], angle, length, thick, 8, bend, 0.5, at);
      for (let j = 0; j < 7; j++) crowns.push([end[0] + (hash(j, at) - 0.5) * 120, end[1] + (hash(j, at, 1) - 0.62) * 66, 34 + hash(j, at, 2) * 26, 19 + hash(j, at, 3) * 12]);
    }
    crowns.sort((a, b) => b[1] - a[1]).forEach(([x, y, rx, ry], i) => foliage(art, clamp(x, 55, 505), Math.max(34, y), rx, ry, i + 9, [0.05, 0.92]));
    const deck = (x: number, y: number, half: number) => {
      art.rect(x - half, y, half * 2, 4, tone(0.75)).rect(x - half, y + 4, half * 2, 2, tone(0.15));
      for (let dx = -half + 2; dx < half; dx += 7) art.rect(x + dx, y - 9, 1, 9, tone(0.45));
      art.rect(x - half, y - 9, half * 2, 1, tone(0.65));
      for (const side of [-1, 1]) stroke(art, [x + side * half * 0.7, y + 5], Math.PI / 2 + side * 0.7, 22, 3, 2, 0, 0.35);
    };
    const homes: [number, number, number, number][] = [[128, 214, 42, 26], [222, 262, 36, 24], [352, 236, 46, 28], [452, 196, 38, 24], [292, 168, 34, 22], [292, 322, 40, 26]];
    for (const [x, y, wide, tall] of homes) {
      deck(x, y, wide * 0.78);
      cottage(art, x, y - 1, wide, tall, x, 0.8, (wx, wy) => mark('window', wx, wy));
    }
    bridge(art, [160, 214], [196, 262], 6, 0.8);
    bridge(art, [250, 262], [318, 236], 18, 0.8);
    bridge(art, [386, 236], [424, 196], 8, 0.8);
    bridge(art, [318, 168], [424, 196], 26, 0.8);
    for (let y = 326; y < 432; y += 6) art.rect(316, y, 9, 1, tone(0.8));
    art.rect(316, 322, 1, 112, tone(0.6)).rect(324, 322, 1, 112, tone(0.6));
    art.disc(cx - 14, 414, 12, 15, tone(0.02)).rect(cx - 26, 414, 25, 26, tone(0.02)).disc(cx - 14, 417, 8, 11, '#ffb84d').rect(cx - 22, 417, 17, 23, '#ffb84d').rect(cx - 15, 408, 1, 32, tone(0.05));
    mark('window', cx - 14, 420);
    sag([90, 232], [208, 292], 34, (x, y, i) => (art.dot(x, y, tone(0.1)), i % 17 === 8 && lantern(art, x, y + 2, 2, mark, 3)));
    sag([352, 262], [500, 230], 40, (x, y, i) => (art.dot(x, y, tone(0.1)), i % 19 === 8 && lantern(art, x, y + 2, 2, mark, 3)));
    for (const [x, y, string] of [[86, 170, 40], [180, 176, 30], [404, 150, 34], [486, 168, 44], [244, 130, 26]]) lantern(art, x, y, string, mark);
    for (let i = 0; i < 22; i++) vine(art, 60 + hash(i, 5) * 440, 130 + hash(i, 6) * 50, 20 + hash(i, 7) * 60, i, 0.6);
    for (let i = 0; i < 24; i++) foliage(art, cx + (hash(i, 8) - 0.5) * 230, 436, 14, 8, i + 50, [0.05, 0.8]);
  }, { drop: 6 });

/** A stone giant that sat down for a nap a few centuries ago. */
const giant = () =>
  prop(0.27, 4.5, [400, 300], { ramp: ['#0b2c38', '#133d44', '#24544f', '#437160', '#739377', '#abbd8d'], rim: RIM, haze: ['#4f8d78', 0, 0.5] }, (canvas, spot) => {
    const art = new Art(330, 300);
    const mark = (name: string, x: number, y: number) => spot(name, x + 40, y);
    boulder(art, 165, 205, 98, 88, 1, 0.62);
    for (const [x, y, rx, ry] of [[72, 240, 58, 40], [262, 242, 60, 40]]) boulder(art, x, y, rx, ry, x, 0.68);
    for (const side of [-1, 1]) {
      const at = 165 + side * 104;
      boulder(art, at, 150, 44, 40, 7 + side, 0.7);
      boulder(art, at + side * 14, 200, 27, 42, 9 + side, 0.6);
      boulder(art, at - side * 6, 246, 30, 24, 12 + side, 0.75);
      for (let i = 0; i < 4; i++) boulder(art, at - side * (22 + i * 1.5) + (i - 1.5) * 9, 262 + (i % 2) * 3, 7, 10, 20 + i, 0.8);
    }
    boulder(art, 165, 108, 60, 54, 30, 0.72);
    boulder(art, 165, 139, 46, 26, 31, 0.7);
    // Heavy brows, shut eyes, a long nose, and a slight smile.
    for (const side of [-1, 1]) {
      art.disc(165 + side * 25, 105, 14, 8, tone(0.08));
      boulder(art, 165 + side * 26, 92, 23, 9, 33 + side, 0.85);
      mark('eye', 165 + side * 25, 107);
      stroke(art, [165 + side * 13, 107], side > 0 ? 0.25 : Math.PI - 0.25, 23, 2, 2, side * -0.5, 0.7);
    }
    boulder(art, 166, 118, 12, 23, 36, 0.92);
    stroke(art, [138, 144], 0.32, 56, 3, 2, -0.62, 0.05);
    for (const [x, y, rx, ry, n] of [[165, 58, 58, 14, 16], [60, 112, 40, 12, 10], [272, 112, 40, 12, 10], [66, 204, 42, 9, 6], [268, 206, 42, 9, 6], [165, 158, 40, 8, 6]]) {
      for (let i = 0; i < n; i++) foliage(art, x + (hash(i, x) - 0.5) * rx * 1.8, y + Math.abs(i / n - 0.5) * 12 + hash(i, y) * ry * 0.8, 13, 7, i + x, [0.12, 1.05], 2);
    }
    for (let i = 0; i < 18; i++) vine(art, 100 + hash(i, 41) * 130, 66 + hash(i, 42) * 12, 10 + hash(i, 43) * 34, i, 0.7);
    for (let i = 0; i < 14; i++) vine(art, (i % 2 ? 30 : 236) + hash(i, 44) * 64, 116, 14 + hash(i, 45) * 46, i, 0.65);
        // Birds keep house on its head.
    art.disc(172, 58, 12, 4, tone(0.3)).disc(172, 55, 10, 2, tone(0.05));
    mark('nest', 172, 55);
    canvas.stamp(art, 40, 0);
    tree(canvas, 90, 114, 92, 4, 0.7, 0.9);
    tree(canvas, 330, 116, 66, 9, 0.7, 0.9);
    grass(canvas, 0, 400, () => 292, 16, 3, [0.1, 0.8], 1.4);
  }, { drop: 6 });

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
      art.disc(cx + x, y - 5, 6, 6, tone(0.05)).disc(cx + x, y - 5, 4, 4, PAPER[1]);
      pane(art, cx + x - 5, y - 5, 10, 15);
      mark('window', cx + x, y);
    }
    const y = 158;
    art.rect(cx - 41, y + 92, 82, 4, tone(0.7)).rect(cx - 41, y + 96, 82, 2, tone(0.1));
    for (let x = -40; x <= 40; x += 8) art.rect(cx + x, y + 80, 1, 12, tone(0.5)).line(cx + x, y + 98, cx + x * 0.8, y + 112, tone(0.35), 2);
    art.rect(cx - 41, y + 80, 82, 1, tone(0.8));
    art.disc(cx + 8, 356, 15, 17, tone(0.04)).rect(cx - 7, 356, 31, 34, tone(0.04)).disc(cx + 8, 358, 11, 13, tone(0.28)).rect(cx - 3, 358, 23, 32, tone(0.28)).rect(cx + 8, 345, 1, 45, tone(0.05)).disc(cx + 15, 370, 1, 1, PAPER[1]);
    lantern(art, cx + 36, 338, 8, mark);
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

/** Big trees close by, each with someone living in it. */
const grove = () =>
  strip(0.45, 760, { ramp: ['#071f2d', '#0b2d39', '#124443', '#22624d', '#4a8a56', '#8dbb68'], rim: '#f7df96', haze: ['#2a6b64', 0, 0.34] }, (art, mark) => {
    const top = skyline(738, 22, 9, 44);
    const width = long(0.45);
    const trees: [number, number, number][] = [[330, 700, 3], [985, 730, 25]];
    for (const [at, tall, seed] of trees) {
      tree(art, at, top(at) + 10, tall, seed, 0.5, 0.92);
      for (let i = 0; i < 16; i++) vine(art, at + (hash(i, seed) - 0.5) * tall * 0.85, 755 - tall * (0.6 + hash(i, seed, 1) * 0.24), 26 + hash(i, seed, 2) * 84, i + seed, 0.5);
      for (let i = 0; i < 3; i++) lantern(art, at + (hash(i, seed, 5) - 0.5) * tall * 0.6, 760 - tall * 0.5 + hash(i, seed, 6) * 60, 70 + hash(i, seed, 7) * 30, mark);
    }
    // An owl's hollow, and a door with a light on.
    art.disc(326, 596, 11, 14, tone(0.02)).disc(326, 600, 8, 10, tone(0.42)).disc(322, 596, 3, 3, '#ffd36a').disc(330, 596, 3, 3, '#ffd36a').disc(322, 596, 1, 1, tone(0)).disc(330, 596, 1, 1, tone(0)).rect(325, 599, 3, 3, '#ff9f43');
    mark('owl', 326, 596);
    art.disc(985, 702, 13, 14, tone(0.02)).rect(972, 702, 27, 36, tone(0.02)).disc(985, 704, 10, 11, '#8a4f2c').rect(975, 704, 21, 32, '#8a4f2c').rect(982, 693, 1, 42, '#5f321d').rect(989, 693, 1, 42, '#5f321d').disc(985, 703, 4, 4, PAPER[1]).disc(993, 718, 1, 1, PAPER[2]);
    mark('window', 985, 703);
    for (let i = 0; i < 5; i++) art.rect(966 + i * 9, 736 + i * 3, 13, 3, tone(0.7));
    for (let x = 0; x < width; x++) for (let y = Math.round(top(x)); y < 760; y++) art.dot(x, y, tone(0.15 + noise(x / 9, y / 5, 999, 9) * 0.3));
    for (let i = 0; i < 44; i++) {
      const x = hash(i, 31) * width;
      foliage(art, x, top(x) + 6, 16 + hash(i, 32) * 22, 8 + hash(i, 33) * 12, i + 300, [0.02, 0.85]);
    }
    for (let i = 0; i < 46; i++) {
      const x = hash(i, 41) * width;
      for (const side of [-1, 1, 0.4]) fern(art, [x, top(x) + 2], -Math.PI / 2 + side * 0.4, 24 + hash(i, 42) * 20, side * 1.5, 0.65);
    }
    const glow: [string, string, string] = ['#1f8f9c', '#46d3c8', '#c9fff0'];
    for (const [x, tall, wide, seed] of [[552, 92, 76, 1], [604, 54, 50, 2], [512, 40, 40, 3], [580, 26, 24, 4], [640, 22, 26, 5]]) {
      toadstool(art, x, top(x) + 8, tall, wide, seed, 0.8, glow);
      mark('cap', x, top(x) + 4 - tall);
    }
    grass(art, 0, width, (x) => top(x) + 4, 18, 72, [0.1, 0.85], 1.4);
  });

/** Things by the road: a wayside shrine, a broken cart, mossy stones. */
const wayside = () =>
  strip(0.72, 150, { ramp: ['#0a2029', '#112f35', '#1f4b45', '#3c6f52', '#76a062', '#bcd382'], rim: '#fbe49b', haze: ['#2a6b64', 0, 0.12] }, (art, mark) => {
    const width = long(0.72);
    const floor = 146;
    for (let i = 0; i < 40; i++) foliage(art, hash(i, 1) * width, floor + 2, 14 + hash(i, 2) * 20, 7 + hash(i, 3) * 11, i, [0.02, 0.8]);
    const shrine = 470;
    masonry(art, [shrine - 46, 118, shrine + 46, 150], () => true, 4, 0.9, [15, 8]);
    masonry(art, [shrine - 34, 106, shrine + 34, 118], () => true, 5, 1, [12, 6]);
    for (const side of [-1, 1]) masonry(art, [shrine + side * 24 - 5, 52, shrine + side * 24 + 5, 106], () => true, 6, 0.9, [10, 9]);
    for (let y = 0; y < 20; y++) for (let x = -44 + y * 1.5; x < 44 - y * 1.5; x++) art.dot(shrine + x, 52 - y + Math.abs(x) * 0.14, tone(0.5 + x / 110 - (y % 5 === 0 ? 0.25 : 0)));
    art.disc(shrine, 90, 9, 8, tone(0.6)).disc(shrine, 78, 6, 6, tone(0.7)).polygon([[shrine - 6, 75], [shrine - 5, 66], [shrine - 1, 73]], tone(0.7)).polygon([[shrine + 6, 75], [shrine + 5, 66], [shrine + 1, 73]], tone(0.8)).rect(shrine - 4, 78, 2, 1, tone(0)).rect(shrine + 2, 78, 2, 1, tone(0));
    for (const dx of [-26, -14, 16, 27]) art.rect(shrine + dx, 101, 3, 5, '#f6ead0').rect(shrine + dx + 1, 98, 1, 3, PAPER[1]), mark('candle', shrine + dx + 1, 98);
    lantern(art, shrine - 38, 62, 10, mark, 5);
    lantern(art, shrine + 38, 62, 10, mark, 5);
    // The cart, one wheel short.
    const cart = 1130;
    art.polygon([[cart - 44, 96], [cart + 40, 112], [cart + 36, 132], [cart - 40, 118]], tone(0.45));
    for (let i = 0; i < 7; i++) art.line(cart - 42 + i * 12, 97 + i * 2.2, cart - 39 + i * 12, 118 + i * 2, tone(0.15));
    art.line(cart - 44, 96, cart + 40, 112, tone(0.9), 2);
    for (let a = 0; a < 6.28; a += 0.04) art.rect(cart - 22 + Math.cos(a) * 19, 128 + Math.sin(a) * 19, 3, 3, tone(0.5 - Math.sin(a) * 0.3));
    for (let i = 0; i < 6; i++) art.line(cart - 21, 129, cart - 21 + Math.cos(i * 1.05) * 18, 129 + Math.sin(i * 1.05) * 18, tone(0.5), 2);
    for (const [dx, dy, r] of [[-26, 92, 8], [-10, 93, 10], [8, 97, 9], [24, 102, 8], [46, 142, 9], [62, 144, 7]]) art.disc(cart + dx, dy, r, r * 0.8, '#d9702e').disc(cart + dx + 2, dy - 1, r * 0.6, r * 0.6, '#f49a45').rect(cart + dx, dy - r, 2, 3, tone(0.5));
    for (const [x, r, seed] of [[300, 22, 3], [335, 13, 4], [760, 30, 5], [805, 17, 6], [1390, 25, 7], [900, 12, 8]]) {
      boulder(art, x, floor - r * 0.5, r, r * 0.75, seed, 0.65);
      for (let i = 0; i < 4; i++) foliage(art, x + (hash(i, seed) - 0.5) * r * 1.3, floor - r * 1.15, r * 0.4, r * 0.16 + 2, i + seed, [0.2, 1.05], 2);
    }
    // One of the stones is watching.
    art.disc(753, 128, 3, 2, tone(0)).disc(768, 128, 3, 2, tone(0));
    mark('eyes', 760, 128);
    const red: [string, string, string] = ['#8f2438', '#d8434a', '#ff8a6b'];
    for (let i = 0; i < 9; i++) toadstool(art, [660, 676, 690, 1290, 1306, 360, 850, 868, 1010][i], floor + 2, 12 + hash(i, 5) * 22, 15 + hash(i, 6) * 16, i + 20, 1, red);
    grass(art, 0, width, () => floor + 3, 16, 74, [0.1, 0.85], 1.2);
  }, { drop: 6 });

/** The road, and what is under it. */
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
    // Homes under the road: moles, a hoard, and something much older.
    const den = (x: number, y: number, rx: number, ry: number) => {
      art.disc(x, y, rx + 2, ry + 2, tone(0.3)).disc(x, y, rx, ry, '#3a2018').disc(x, y - 1, rx - 3, ry - 3, '#6b3a22').rect(x - rx + 3, y + ry - 5, rx * 2 - 6, 3, '#8a5530');
      mark('den', x, y);
    };
    den(560, up + 48, 26, 14);
    art.rect(546, up + 50, 12, 7, '#c9583f').rect(546, up + 48, 4, 4, '#f6ead0').disc(570, up + 52, 5, 5, '#2b2230').disc(572, up + 50, 1, 1, '#ffffff').disc(575, up + 53, 1, 1, '#ff9fae').rect(562, up + 38, 1, 5, '#2b1a14').disc(562, up + 44, 2, 2, PAPER[1]);
    den(1330, up + 58, 30, 15);
    for (let i = 0; i < 34; i++) art.rect(1310 + hash(i, 5) * 40, up + 69 - hash(i, 6) * 12 * (1 - Math.abs(hash(i, 5) - 0.5) * 2), 2, 1, i % 3 ? '#ffd15a' : '#fff0a8');
    art.disc(1322, up + 60, 3, 3, '#e8435a').rect(1336, up + 56, 1, 10, '#d5e2ea').rect(1334, up + 58, 5, 1, '#d5e2ea');
    den(250 + 90, up + 100, 22, 12);
    toadstool(art, 334, up + 109, 9, 12, 3, 1, ['#1f8f9c', '#46d3c8', '#c9fff0']);
    toadstool(art, 346, up + 109, 6, 9, 4, 1, ['#1f8f9c', '#46d3c8', '#c9fff0']);
    // Ants at work, with a queen at the bottom.
    for (const [x0, y0, x1, y1] of [[1010, 8, 1000, 50], [1000, 50, 960, 72], [1000, 50, 1046, 84], [1046, 84, 1020, 122]]) art.line(x0, up + y0, x1, up + y1, '#2a1a18', 5);
    for (const [x, y, r] of [[960, 72, 15], [1046, 84, 12], [1020, 122, 22]]) den(x, up + y, r, r * 0.6);
    for (let i = 0; i < 26; i++) {
      const [x, y] = [[1008 + hash(i) * 4, 14 + hash(i, 1) * 34], [952 + hash(i) * 16, 78], [1040 + hash(i) * 12, 89], [1006 + hash(i) * 26, 131]][i % 4];
      art.rect(x, up + y, 3, 1, '#120a0c').rect(x + 1, up + y - 1, 1, 1, '#120a0c');
    }
    art.disc(1026, up + 126, 7, 4, '#120a0c').disc(1016, up + 126, 3, 3, '#120a0c').rect(1014, up + 121, 5, 2, '#ffd15a');
    // Something enormous and long dead. Its tail starts a good way back.
    tinted(art, { ramp: ['#1c1a24', '#3a3438', '#6b6156', '#a3957a', '#d8cba2'], rim: '#efe6c4' }, (bone) => {
      const skull = 1890;
      for (let i = 0; i < 46; i++) {
        const [x, y] = [skull - 40 - i * 10, up + 62 + Math.sin(i / 7) * 14];
        bone.disc(x, y, 4 - i * 0.055, 3.4 - i * 0.05, tone(0.8)).rect(x, y - 6 + i * 0.1, 2, 4, tone(0.7));
        if (i > 1 && i < 22 && i % 2) stroke(bone, [x, y + 2], 1.9, Math.sin(((i - 1) / 21) * Math.PI) * 52 + 12, 3, 1, -1.5, 0.9, i);
      }
      boulder(bone, skull, up + 62, 38, 23, 77, 0.95);
      boulder(bone, skull + 42, up + 70, 27, 11, 78, 0.9);
      bone.disc(skull + 13, up + 58, 9, 7, tone(0)).disc(skull + 60, up + 66, 2, 2, tone(0));
      stroke(bone, [skull + 2, up + 82], 0.05, 62, 6, 3, -0.2, 0.75);
      for (let i = 0; i < 8; i++) bone.polygon([[skull + 18 + i * 6, up + 76], [skull + 23 + i * 6, up + 76], [skull + 20 + i * 6, up + 85]], tone(0.95));
      for (const [dx, bend] of [[-14, -0.9], [-2, -0.7]]) stroke(bone, [skull + dx, up + 44], -2.4, 30, 5, 1, bend, 0.9);
    });
    for (let i = 0; i < 26; i++) {
      const [x, y] = [hash(i, 111) * width, up + 40 + hash(i, 112) * 90];
      art.polygon([[x - 3, y], [x, y - 8], [x + 3, y]], '#2c8c9c').polygon([[x, y], [x + 1, y - 8], [x + 3, y]], '#7ff0e0');
      if (i % 3 === 0) mark('gem', x, y - 4);
    }
    // By the road: a signpost, a bench, lamps.
    for (const x of [420, 1010, 1620, 2140]) {
      art.rect(x, up - 56, 3, 58, tone(0.3)).rect(x + 2, up - 56, 1, 58, tone(0.7)).line(x, up - 52, x + 13, up - 56, tone(0.4), 2);
      lantern(art, x + 13, up - 51, 3, mark, 5);
    }
    art.rect(780, up - 36, 3, 38, tone(0.5)).polygon([[768, up - 36], [798, up - 38], [804, up - 33], [798, up - 28], [768, up - 27]], tone(0.75)).polygon([[794, up - 24], [772, up - 25], [765, up - 20], [772, up - 16], [794, up - 16]], tone(0.6)).rect(774, up - 33, 18, 1, tone(0.2)).rect(774, up - 21, 15, 1, tone(0.2));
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
      if (hash(i, 2) < 0.4) continue;
      stroke(art, [x - 110, -6], 0.22, 200, 13, 2, 0.45, 0.3, i);
      for (let j = 0; j < 10; j++) foliage(art, x - 90 + j * 25, 2 + hash(i, j) * 20, 28, 13, i * 10 + j, [0, 0.9], 4);
      for (let j = 0; j < 12; j++) vine(art, x - 100 + hash(i, j, 3) * 230, 6, 24 + hash(i, j, 4) * 96, i + j, 0.5);
    }
  }, { hangs: true });

const undergrowth = () =>
  strip(1.6, 100, { ramp: ['#02050c', '#040a14', '#07141d'], rim: '#24564c' }, (art) => {
    for (let i = 0; i < 16; i++) {
      const x = (i + 1 + hash(i, 5) * 0.8) * (long(1.6) / 18);
      if (hash(i, 6) < 0.4) continue;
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
  village: village(),
  haze: mist(0.22, 150, rgb('#8fbd94'), 0.55, 6, 6),
  giant: giant(),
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

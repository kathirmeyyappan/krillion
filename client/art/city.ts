import { CITY, AMBER, CYAN, GREEN, PINK } from '../src/world/biomes/palettes';
import { characters, frame, still } from '../src/world/characters';
import { along, Art, clamp, fbm, hash, mix, mod, noise, rgb, tone } from '../src/world/pixels';
import { boulder, foliage, sag, stroke, toadstool } from '../src/world/shapes';
import { long, mist, prop, sky, STRIP, strip } from './layers';

const LETTERS: Record<string, string> = {
  A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01110100011000010000100001000101110', D: '11110100011000110001100011000111110',
  E: '11111100001000011110100001000011111', G: '01110100011000010111100011000101110', H: '10001100011000111111100011000110001', I: '11111001000010000100001000010011111',
  K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111', M: '10001110111010110001100011000110001', N: '10001110011010110011100011000110001',
  O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110',
  T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100', Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111',
  ' ': '0'.repeat(35), '!': '00100001000010000100001000000000100',
};
function word(art: Art, text: string, x: number, y: number, colour: string, { down = false, big = 1 } = {}) {
  [...text].forEach((letter, i) => {
    [...LETTERS[letter]].forEach((on, at) => {
      if (on === '1') art.rect(x + ((at % 5) + (down ? 0 : i * 6)) * big, y + (Math.floor(at / 5) + (down ? i * 9 : 0)) * big, big, big, colour);
    });
  });
}

const WARM = ['#ffcf7a', '#ffb352', '#ffe6ab', '#9fd8e8'];
/** A tower block: lit windows, ledges, and clutter on the roof. */
function block(art: Art, x: number, floor: number, wide: number, tall: number, seed: number, { light = 0.5, lit = 0.3, pane = [2, 3], step = [5, 7], clutter = true } = {}) {
  const top = Math.round(floor - tall);
  // Some step in towards the top.
  const inset = (y: number) => (hash(seed, 9) > 0.6 && tall > 90 ? (y < top + tall * 0.16 ? wide * 0.2 : y < top + tall * 0.34 ? wide * 0.1 : 0) : 0);
  for (let dx = 0; dx < wide; dx++) {
    for (let y = top; y < floor; y++) {
      if (dx < inset(y) || dx >= wide - inset(y)) continue;
      const side = dx > wide * 0.7 ? 1.3 : 0.8;
      art.dot(x + dx, y, tone(light * side * (0.75 + noise(dx / 6, y / 9, 999, seed) * 0.4 - ((y - top) / tall) * 0.25)));
    }
  }
  for (let y = top + 6; y < floor - step[1]; y += step[1]) {
    const row = hash(Math.floor(y / step[1]), seed);
    for (let dx = 3; dx < wide - pane[0] - 1; dx += step[0]) {
      if (dx < inset(y) + 2 || dx > wide - inset(y) - pane[0] - 2) continue;
      const on = hash(dx + seed * 31, y, seed) < lit * (0.4 + row * 1.3);
      art.rect(x + dx, y, pane[0], pane[1], on ? WARM[Math.floor(hash(dx, y, seed + 1) * 4)] : tone(light * 0.25));
      if (on && pane[0] > 5 && hash(dx, y, seed + 2) > 0.75) art.rect(x + dx + 1, y + pane[1] - 4, 6, 4, tone(0.05)).disc(x + dx + 4, y + pane[1] - 6, 2, 2, tone(0.05));
      if (pane[0] > 4 && hash(dx, y, seed + 3) > 0.82) art.rect(x + dx - 1, y + pane[1] + 1, pane[0] + 2, 4, tone(light * 1.2)).rect(x + dx, y + pane[1] + 2, pane[0], 1, tone(light * 0.4));
    }
    if (hash(y, seed) > 0.85) art.rect(x + inset(y) - 1, y + pane[1] + 1, wide - inset(y) * 2 + 2, 1, tone(light * 1.4));
  }
  const at = inset(top);
  art.rect(x + at - 1, top, wide - at * 2 + 2, 2, tone(light * 1.5));
  if (!clutter) return;
  if (hash(seed, 1) > 0.5) stroke(art, [x + wide * 0.4, top], -Math.PI / 2, 14 + hash(seed, 2) * 26, 1, 1, 0, light);
  if (hash(seed, 3) > 0.45) {
    const tank = x + wide * 0.5;
    for (const leg of [0, 5, 10]) art.rect(tank + leg, top - 8, 1, 8, tone(light * 0.5));
    art.rect(tank - 1, top - 21, 13, 13, tone(light * 0.9)).rect(tank + 7, top - 21, 5, 13, tone(light * 1.3)).polygon([[tank - 2, top - 21], [tank + 5, top - 28], [tank + 13, top - 21]], tone(light * 1.1));
  }
}

/** One of the cast, for a poster. */
const star = (id: string, mood: 'happy' | 'shock' | 'calm') => frame(characters.find((who) => who.id === id)!, { ...still, mood }, '#ffffff');

export function city(look: number) {
  const palette = CITY[look];
  const wet = look === 1;
  const { haze, rim } = palette;

  const heavens = () => {
    const night = palette.night.map(rgb);
    const pale = rgb(palette.moon);
    const [mx, my, size] = [1000, 460, 84];
    return sky([mx, my], (x, y) => {
      const away = Math.hypot(x - mx, y - my);
      const low = clamp((y - 150) / 610);
      let colour = along(night, low ** 1.15);
      const spark = hash(x, y);
      if (!wet && spark > 0.9975 && y < 560) colour = mix(colour, pale, spark > 0.9992 ? 1 : 0.55);
      colour = mix(colour, pale, clamp(1 - away / 300) ** 2 * 0.4);
      if (away < size) colour = mix(pale, rgb(haze), clamp((fbm(x / 30, y / 27, 999, 6, 4) - 0.45) * 3) * 0.45 + clamp((away / size) ** 4 * 0.2 + (y - my) / 240));
      const cloud = clamp((fbm(x / 170, y / 22 + 9, 999, 12, 6) - (wet ? 0.42 : 0.55)) * 4);
      return mix(colour, mix(night[1], rgb(haze), low), cloud * 0.8);
    });
  };

  const skyline = () =>
    strip(0.03, 330, { ramp: palette.far, rim, haze: [haze, 0.08, 0.8] }, (art, mark) => {
      for (let i = 0; i < 74; i++) {
        const tall = 60 + hash(i, 3) ** 2.4 * 230;
        const [x, wide] = [i * 26 + hash(i, 1) * 10, 20 + hash(i, 2) * 26];
        block(art, x, 330, wide, tall, i, { lit: 0.24, pane: [1, 2], step: [3, 5], light: 0.6 });
        if (tall > 190) {
          art.rect(x + wide / 2, 330 - tall - 34, 1, 34, tone(0.5));
          mark('beacon', x + wide / 2, 330 - tall - 34);
        }
      }
    });

  const uptown = () =>
    strip(0.09, 350, { ramp: palette.mid, rim, haze: [haze, 0, 0.62] }, (art) => {
      for (let i = 0; i < 40; i++) if (hash(i, 7) > 0.18) block(art, i * 49 + hash(i, 11) * 14, 350, 32 + hash(i, 12) * 30, 80 + hash(i, 13) ** 1.6 * 200, i + 100, { lit: 0.34, light: 0.55, pane: [2, 3], step: [5, 8] });
    });

  const wheel = () =>
    prop(0.13, 5.2, [250, 250], { ramp: palette.mid, rim }, (art, mark) => {
      const c = 125;
      for (let a = 0; a < Math.PI * 2; a += 0.005) for (const r of [110, 103, 60]) art.dot(c + Math.cos(a) * r, c + Math.sin(a) * r, tone(0.8));
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        art.line(c, c, c + Math.cos(a) * 108, c + Math.sin(a) * 108, i % 2 ? PINK : CYAN);
        mark('car', c + Math.cos(a) * 110, c + Math.sin(a) * 110);
      }
      for (let i = 0; i < 64; i++) art.rect(c + Math.cos(i / 10.2) * 106 - 1, c + Math.sin(i / 10.2) * 106 - 1, 2, 2, i % 2 ? AMBER : '#fff3cf');
      art.disc(c, c, 12, 12, tone(0.5)).disc(c, c, 8, 8, PINK).disc(c, c, 4, 4, '#ffe0ee');
    });

  /** Towers with a screen the size of a football pitch. */
  const plaza = () =>
    prop(0.2, 1.1, [420, 420], { ramp: palette.near, rim, haze: [haze, 0, 0.4] }, (art, mark) => {
      block(art, 20, 420, 92, 300, 301, { lit: 0.4, light: 0.7, pane: [4, 5], step: [8, 11] });
      block(art, 300, 420, 104, 340, 302, { lit: 0.36, light: 0.7, pane: [4, 5], step: [8, 11] });
      block(art, 104, 420, 206, 300, 303, { lit: 0.3, light: 0.62, pane: [4, 5], step: [8, 11], clutter: false });
      art.rect(118, 152, 178, 122, tone(0.05)).rect(116, 150, 182, 3, tone(1)).rect(116, 274, 182, 3, tone(1));
      for (const x of [130, 206, 282]) art.rect(x, 277, 4, 8, tone(0.8));
      mark('screen', 122, 156);
      word(art, 'KATHIRILLION', 101, 128, '#fff3cf', { big: 3 });
      mark('sign', 207, 138);
      for (let i = 0; i < 5; i++) art.rect(30, 150 + i * 26, 16, 20, [PINK, CYAN, AMBER, GREEN, PINK][i]).rect(32, 152 + i * 26, 12, 16, tone(0.05));
      [...'HOTEL'].forEach((letter, i) => word(art, letter, 36, 157 + i * 26, '#fff3cf'));
      mark('hotel', 38, 212);
      art.rect(346, 40, 3, 42, tone(0.6)).disc(347, 40, 13, 13, PINK).disc(347, 40, 10, 10, tone(0.03));
      word(art, 'GO', 342, 37, '#ffd0e0');
      mark('pink', 347, 40);
    }, { drop: 6 });
  /** Three adverts, one above the other. */
  const adverts = () =>
    prop(0, 0, [170, 114 * 3], { ramp: ['#000000', '#ffffff'] }, (art) => {
      const poster = (row: number, back: string, burst: string, id: string, mood: 'happy' | 'shock' | 'calm', top: string, bottom: string, ink: string) => {
        const y = row * 114;
        art.rect(0, y, 170, 114, back);
        for (let i = 0; i < 18; i += 2) {
          const [a, b] = [(i / 18) * Math.PI * 2, ((i + 1) / 18) * Math.PI * 2];
          const ray = new Art(170, 114).polygon([[52, 62], [52 + Math.cos(a) * 190, 62 + Math.sin(a) * 190], [52 + Math.cos(b) * 190, 62 + Math.sin(b) * 190]], burst);
          art.stamp(ray, 0, y);
        }
        const face = star(id, mood);
        const big = new Art(170, 114);
        for (let py = 0; py < 114; py++) for (let px = 0; px < 120; px++) {
          const [sx, sy] = [Math.floor(px / 2.1) + 18, Math.floor(py / 2.1) + 28];
          if (face.solid(sx, sy)) big.dot(px, py, face.at(sx, sy));
        }
        art.stamp(big, -4, y + 2);
        word(art, top, 97, y + 22, ink, { big: top.length > 3 ? 2 : 4 });
        word(art, bottom, 97, y + 62, ink, { big: 2 });
        for (let line = 0; line < 114; line += 3) for (let px = 0; px < 170; px += 2) art.dot(px, y + line, back);
      };
      poster(0, '#ffcf4a', '#ffdf86', 'cow', 'happy', 'MOO', 'COLA', '#d8324a');
      poster(1, '#2b1d5c', '#40298a', 'ghost', 'shock', 'BOO', 'TOURS', '#7dffa0');
      poster(2, '#e8447a', '#f56a96', 'monkey', 'happy', 'GO', 'BANANA', '#fff3cf');
    });

  // An elevated line, with a station.
  const rails = () =>
    strip(0.32, 150, { ramp: ['#0a0f20', '#141a30', '#232a42', '#3a4258'], rim: haze, haze: [haze, 0, 0.36] }, (art, mark) => {
      art.rect(0, 40, STRIP, 4, tone(0.85)).rect(0, 44, STRIP, 9, tone(0.35)).rect(0, 53, STRIP, 2, tone(0.7));
      for (let x = 0; x < STRIP; x += 12) art.line(x, 44, x + 6, 52, tone(0.95)).line(x + 6, 52, x + 12, 44, tone(0.95));
      for (let x = 40; x < STRIP; x += 160) {
        art.rect(x, 55, 9, 95, tone(0.5)).rect(x + 7, 55, 2, 95, tone(1)).line(x + 8, 78, x + 34, 55, tone(0.6), 3).line(x, 78, x - 26, 55, tone(0.6), 3);
        for (let y = 62; y < 150; y += 14) art.rect(x - 1, y, 11, 2, tone(0.8));
        art.disc(x + 4, 60, 2, 2, AMBER);
        mark('bulb', x + 4, 60);
      }
      for (const x of [520, 1480]) {
        art.rect(x, 30, 200, 10, tone(0.6)).rect(x - 6, 4, 212, 4, tone(1)).rect(x - 6, 8, 212, 3, tone(0.2));
        for (let i = 0; i < 6; i++) art.rect(x + 8 + i * 37, 8, 2, 24, tone(0.7));
        art.rect(x + 60, 12, 62, 11, tone(0.05));
        word(art, 'KATHIR ST', x + 65, 14, CYAN);
        mark('station', x + 91, 18);
      }
    });
  const carriage = () =>
    prop(0, 0, [112, 34], { ramp: ['#141a30', '#2b3550', '#4c5a78', '#8f9cb4'] }, (art) => {
      art.rect(0, 3, 110, 27, tone(0.6)).rect(2, 2, 106, 3, tone(1)).rect(0, 22, 110, 3, PINK).rect(0, 26, 110, 2, tone(0.2));
      for (let x = 6; x < 104; x += 14) art.rect(x, 9, 10, 9, '#ffe6ab').rect(x, 9, 10, 2, '#fff6dc');
      for (const [x, tall] of [[22, 5], [50, 6], [64, 4], [92, 6]]) art.rect(x, 18 - tall, 4, tall, tone(0.02)).disc(x + 1, 17 - tall, 2, 2, tone(0.02));
      for (const x of [12, 24, 82, 94]) art.disc(x, 31, 3, 3, tone(0.1));
    });

  /** Shops and signs right behind the pavement. */
  const street = () =>
    strip(0.52, 420, { ramp: palette.near, rim, haze: [haze, 0, 0.14] }, (art, mark) => {
      const homes: [x: number, wide: number, tall: number][] = [[210, 104, 210], [322, 86, 290], [520, 130, 170], [664, 96, 330], [880, 150, 230], [1040, 100, 300], [1150, 70, 190]];
      for (const [x, wide, tall] of homes) block(art, x, 420, wide, tall, x, { lit: 0.36, light: 0.62, pane: [8, 11], step: [16, 22] });
      const shop = (x: number, wide: number, awning: [string, string], inside: string) => {
        art.rect(x, 356, wide, 60, tone(0.25)).rect(x + 5, 368, wide - 10, 34, inside).rect(x + 5, 386, wide - 10, 2, tone(0.05)).rect(x + 5, 402, wide - 10, 14, tone(0.5));
        for (let i = 0; i < wide / 8; i++) art.polygon([[x + i * 8, 354], [x + i * 8 + 8, 354], [x + i * 8 + 10, 366], [x + i * 8 + 2, 366]], awning[i % 2]).disc(x + i * 8 + 6, 366, 3, 2, awning[i % 2]);
        mark('shop', x + wide / 2, 384);
      };
      const board = (x: number, y: number, text: string, colour: string, frame: string, big = 1) => {
        const wide = (text.length * 6 - 1) * big + 10;
        art.rect(x, y, wide, 7 * big + 10, frame).rect(x + 1, y + 1, wide - 2, 7 * big + 8, tone(0.03));
        word(art, text, x + 5, y + 5, colour, { big });
        mark(colour === PINK ? 'pink' : colour === CYAN ? 'cyan' : colour === GREEN ? 'green' : 'amber', x + wide / 2, y + 8);
      };
      shop(218, 92, ['#d94f5c', '#f2e3c4'], '#ffd890');
      board(226, 328, 'RAMEN', AMBER, PINK, 2);
      for (const x of [236, 258, 282]) art.disc(x, 384, 5, 6, '#2a1c30').rect(x - 6, 390, 13, 12, '#2a1c30');
      art.rect(330, 160, 19, 88, PINK).rect(331, 161, 17, 86, tone(0.03));
      word(art, 'MOTEL', 337, 201 - 38, CYAN, { down: true, big: 1 });
      word(art, 'OPEN', 337, 212, AMBER, { down: true });
      mark('pink', 339, 204);
      shop(530, 110, ['#2f8f8c', '#bfe9d8'], '#c8f4ff');
      board(536, 322, 'ARCADE', PINK, CYAN, 2);
      for (let i = 0; i < 5; i++) art.rect(540 + i * 19, 372, 12, 30, ['#6a3fd0', '#d0405a', '#2f8fd0', '#d0902f', '#3fa05a'][i]).rect(542 + i * 19, 375, 8, 8, ['#7dffa0', '#4fe3ff', '#ffd76a', '#ff86b8', '#c9fff0'][i]).rect(542 + i * 19, 386, 8, 2, '#1a1428');
      board(676, 226, 'KARAOKE', GREEN, PINK, 1);
      art.disc(712, 196, 18, 18, tone(0.03)).disc(712, 196, 16, 16, '#ffd95a').disc(706, 192, 2, 3, tone(0)).disc(718, 192, 2, 3, tone(0));
      stroke(art, [704, 200], 0.7, 18, 2, 2, -1.4, 0);
      mark('amber', 712, 196);
      shop(890, 130, ['#d98a2f', '#fff0c8'], '#ffe9b0');
      for (let i = 0; i < 6; i++) art.disc(908 + i * 19, 383, 5, 2, ['#d94f5c', '#f2f0e4', '#2f8f8c'][i % 3]).rect(904 + i * 19, 380, 9, 2, '#8a4a2a').rect(907 + i * 19, 402, 4, 14, tone(0.05)).disc(909 + i * 19, 401, 5, 2, '#c43f52');
      board(900, 318, 'NOODLE BAR', AMBER, GREEN, 2);
      board(1056, 170, 'MOO', CYAN, PINK, 3);
      // Washing lines, cables and fire escapes.
      for (const [from, to, y] of [[314, 330, 0], [424, 520, 250], [652, 664, 0], [764, 880, 214], [1030, 1040, 0]] as const) {
        if (!y) continue;
        sag([from, y], [to, y + 14], 12, (x, at, i) => {
          art.dot(x, at, tone(0.8));
          if (i % 17 === 8) art.rect(x - 4, at + 1, 9, 11, ['#d94f5c', '#e8e0d0', '#4f8fb0', '#e8b84f'][Math.floor(i / 17) % 4]).rect(x - 6, at + 1, 13, 4, ['#d94f5c', '#e8e0d0', '#4f8fb0', '#e8b84f'][Math.floor(i / 17) % 4]);
        });
      }
      for (const [x, top] of [[384, 150], [736, 110], [996, 220]]) {
        for (let y = top; y < 340; y += 44) art.rect(x, y, 28, 2, tone(0.9)).rect(x, y - 10, 28, 1, tone(0.7)).line(x + 2, y + 2, x + 26, y + 43, tone(0.7), 2);
        for (let dx = 0; dx <= 28; dx += 4) for (let y = top; y < 340; y += 44) art.rect(x + dx, y - 10, 1, 10, tone(0.55));
      }
      for (const [x, y] of [[560, 249], [1072, 119], [250, 209]]) {
        art.disc(x, y - 5, 7, 5, tone(0)).disc(x + 7, y - 11, 4, 4, tone(0)).polygon([[x + 4, y - 13], [x + 5, y - 18], [x + 8, y - 14]], tone(0)).polygon([[x + 8, y - 13], [x + 10, y - 18], [x + 11, y - 13]], tone(0));
        mark('cat', x + 7, y - 11);
      }
    }, { drop: 8 });

  /** A retired monster robot. Kids painted it. */
  const robot = () =>
    prop(0.36, 3.4, [250, 330], { ramp: wet ? ['#101c28', '#1c3240', '#33525c', '#5b8080', '#9ab8ac'] : ['#16142c', '#2a2444', '#4a3a5c', '#7c5c74', '#b88c90'], rim, haze: [haze, 0, 0.3] }, (art, mark) => {
      const plate = (x: number, y: number, wide: number, tall: number, light: number) => {
        for (let dy = 0; dy < tall; dy++) for (let dx = 0; dx < wide; dx++) {
          const edge = dx < 2 || dy < 2 ? 0.2 : dx > wide - 3 || dy > tall - 3 ? -0.25 : 0;
          art.dot(x + dx, y + dy, tone(light * (0.65 + (dx / wide) * 0.4) + edge + (noise((x + dx) / 9, (y + dy) / 9, 999, 3) - 0.5) * 0.35));
        }
        for (const [dx, dy] of [[4, 4], [wide - 6, 4], [4, tall - 6], [wide - 6, tall - 6]]) art.rect(x + dx, y + dy, 2, 2, tone(0.15));
      };
      plate(40, 270, 72, 56, 0.5);
      plate(140, 270, 72, 56, 0.55);
      plate(26, 300, 90, 28, 0.6);
      plate(136, 300, 90, 28, 0.65);
      plate(60, 140, 132, 136, 0.6);
      plate(76, 158, 100, 60, 0.45);
      plate(20, 138, 44, 50, 0.65);
      plate(188, 138, 44, 50, 0.7);
      plate(26, 188, 30, 66, 0.5);
      plate(198, 188, 30, 66, 0.55);
      plate(18, 250, 46, 34, 0.6);
      plate(190, 250, 46, 34, 0.65);
      plate(110, 124, 32, 18, 0.35);
      plate(74, 50, 104, 78, 0.65);
      art.rect(84, 72, 84, 26, tone(0.02));
      for (const x of [104, 148]) art.disc(x, 85, 9, 9, '#ff5a4a').disc(x, 85, 5, 5, '#ffd0a0'), mark('lamp', x, 85);
      for (let i = 0; i < 9; i++) art.rect(92 + i * 8, 108, 5, 11, tone(0.1));
      art.rect(124, 18, 3, 33, tone(0.7)).disc(125, 16, 5, 5, '#ff5a4a');
      mark('lamp', 125, 16);
      art.disc(126, 188, 20, 20, tone(0.05)).disc(126, 188, 15, 15, CYAN).disc(126, 188, 9, 9, '#d8fbff');
      mark('heart', 126, 188);
      word(art, 'HUG ME', 90, 234, PINK, { big: 2 });
      art.line(196, 208, 224, 216, '#7dffa0', 2).line(198, 220, 222, 228, '#ffd95a', 2);
      for (let i = 0; i < 9; i++) foliage(art, [30, 70, 180, 222, 96, 60, 200, 44, 150][i], [138, 52, 52, 138, 140, 300, 300, 252, 326][i], 13, 7, i, [0.02, 0.5], 2);
    }, { drop: 8 });

  /** The pavement, and the underground. */
  const road = () => {
    const [up, down] = [150, 170];
    return strip(1, up + down, { ramp: palette.street, rim, sun: [0, -1] }, (art, mark) => {
      const width = long(1);
      for (let x = 0; x < width; x++) {
        for (let y = up; y < up + down; y++) {
          const depth = y - up;
          const course = Math.floor(depth / 7);
          const brick = depth > 9 && (depth % 7 === 0 || mod(x + course * 8, 16) === 0);
          const light = depth < 6 ? 0.64 + noise(x / 7, y / 2, 9999, 3) * 0.16 - (x % 32 === 0 ? 0.3 : 0) : depth < 9 ? 0.36 : clamp(0.34 - depth * 0.001) * (0.6 + hash(Math.floor((x + course * 8) / 16), course) * 0.4 + noise(x / 14, y / 11, 9999, 4) * 0.45) - (brick ? 0.09 : 0);
          art.dot(x, y, tone(light));
        }
      }
      // A subway station, with a tiled platform.
      const [from, to] = [560, 1500];
      const [ceiling, floor] = [up + 24, up + 84];
      for (let x = from; x < to; x++) {
        for (let y = ceiling; y < floor + 34; y++) {
          const end = Math.min(x - from, to - x);
          if (y < ceiling + Math.max(0, 14 - end * 0.5)) continue;
          const tile = (y - ceiling) % 8 === 0 || x % 12 === 0;
          art.dot(x, y, y > floor ? tone(0.05 + (y > floor + 26 ? 0.12 : 0)) : y > ceiling + 38 ? (tile ? '#173a42' : '#23525a') : tile ? '#5a5550' : (x + y) % 37 ? '#8a816e' : '#a0967e');
        }
      }
      art.rect(from, ceiling + 35, to - from, 3, '#d8484f').rect(from, floor, to - from, 3, '#e8c84f').rect(from, floor + 28, to - from, 2, '#9aa4ac');
      for (let x = from + 60; x < to - 20; x += 130) {
        art.rect(x, ceiling, 9, floor - ceiling, '#39424c').rect(x + 6, ceiling, 2, floor - ceiling, '#66747c');
        art.rect(x + 44, ceiling + 4, 40, 3, '#fff6dc');
        mark('tube', x + 64, ceiling + 8);
      }
      for (const x of [from + 230, from + 620]) {
        art.rect(x, ceiling + 14, 66, 13, '#14304a');
        word(art, 'KATHIR ST', x + 7, ceiling + 17, '#ffffee');
      }
      for (const x of [from + 340, from + 730]) art.rect(x, floor - 34, 20, 34, '#c43f52').rect(x + 2, floor - 31, 12, 20, '#ffe0a0').rect(x + 15, floor - 28, 3, 8, '#5a1a28').rect(x + 3, floor - 8, 11, 4, '#4a1420');
      mark('subway', from, floor + 28);
      mark('subway', to, floor + 28);
      // Pipes, and what lives in them.
      for (const [y, a, b] of [[up + 40, 40, 520], [up + 82, 90, 470], [up + 36, 1540, 2400], [up + 134, 1580, 2440]]) {
        for (let x = a; x < b; x++) for (let dy = -5; dy <= 5; dy++) art.dot(x, y + dy, tone(0.62 - Math.abs(dy + 2) * 0.06 - (x % 60 < 2 ? 0.25 : 0)));
        for (let x = a; x < b; x += 60) art.rect(x - 2, y - 7, 6, 15, tone(0.55)).rect(x - 2, y - 7, 6, 2, tone(0.8));
      }
      const pool = 1840;
      art.disc(pool, up + 76, 74, 30, tone(0.03)).rect(pool - 70, up + 84, 140, 18, '#1d5a4a').rect(pool - 70, up + 84, 140, 1, '#6fd8a8');
      boulder(art, pool - 12, up + 82, 34, 8, 5, 0.6);
      art.polygon([[pool + 14, up + 76], [pool + 54, up + 79], [pool + 54, up + 84], [pool + 14, up + 86]], '#4f8a4a').polygon([[pool - 46, up + 77], [pool + 18, up + 73], [pool + 18, up + 86], [pool - 60, up + 85]], '#3d7340').rect(pool + 16, up + 70, 6, 6, '#4f8a4a').rect(pool + 18, up + 71, 3, 3, '#ffe04f').dot(pool + 19, up + 72, '#101010');
      for (let i = 0; i < 9; i++) art.polygon([[pool + 20 + i * 4, up + 80], [pool + 24 + i * 4, up + 80], [pool + 22 + i * 4, up + 83]], '#fff6e0');
      for (let i = 0; i < 6; i++) art.polygon([[pool - 44 + i * 10, up + 77], [pool - 40 + i * 10, up + 71], [pool - 35 + i * 10, up + 76]], '#5fa056');
      art.polygon([[pool + 10, up + 72], [pool + 24, up + 70], [pool + 22, up + 62], [pool + 12, up + 63]], '#d8324a').rect(pool + 8, up + 70, 18, 2, '#fff3cf');
      mark('gator', pool + 19, up + 72);
      for (const [x, tall] of [[1700, 12], [1714, 8], [2210, 14], [2226, 9], [300, 10]]) toadstool(art, x, up + 98, tall, tall * 1.1, x, 1, ['#1f8f9c', '#46d3c8', '#c9fff0']);
      // Lamps, hydrants, bins, benches and vending machines.
      for (let x = 250; x < width - 200; x += 330) {
        art.rect(x, 18, 3, 132, tone(0.45)).rect(x + 2, 18, 1, 132, tone(0.85)).rect(x - 3, 140, 9, 10, tone(0.5)).rect(x - 1, 60, 5, 2, tone(0.8));
        stroke(art, [x + 1, 20], -1.3, 32, 2, 2, 1.7, 0.7, x);
        art.rect(x + 17, 8, 17, 4, tone(0.5)).rect(x + 18, 12, 15, 2, '#fff0c0');
        mark('lamp', x + 25, 13);
        if (x % 660 < 330) art.rect(x + 1, 40, 22, 34, '#d8485f').rect(x + 1, 40, 22, 2, '#ff86a0'), word(art, 'GO', x + 6, 50, '#fff3cf');
      }
      for (const x of [190, 860, 1500, 2230]) art.rect(x, up - 14, 9, 15, '#c8443c').rect(x + 1, up - 18, 7, 4, '#e8665a').rect(x - 3, up - 10, 15, 4, '#8f2c34').rect(x + 6, up - 14, 2, 14, '#ff8a70');
      for (const x of [420, 1230, 2040]) art.rect(x, up - 28, 22, 29, tone(0.4)).rect(x + 17, up - 28, 5, 29, tone(0.6)).rect(x - 2, up - 31, 26, 4, tone(0.7)).rect(x + 5, up - 20, 9, 2, tone(0.1)).rect(x + 3, up - 35, 8, 5, '#e8e0d0');
      for (const [x, colour] of [[700, '#c43f52'], [724, '#2f7fae'], [1690, '#c43f52']] as const) {
        art.rect(x, up - 46, 22, 47, colour).rect(x + 2, up - 43, 14, 28, '#d8f4ff').rect(x + 18, up - 36, 2, 9, '#101422').rect(x + 3, up - 11, 13, 5, '#101422');
        for (let row = 0; row < 4; row++) for (let i = 0; i < 4; i++) art.rect(x + 3 + i * 3, up - 41 + row * 7, 2, 4, ['#e8435a', '#ffb648', '#3fa05a', '#6a3fd0'][(i + row) % 4]);
        mark('vending', x + 9, up - 28);
      }
      for (const x of [1010, 1900]) art.rect(x, up - 11, 48, 3, tone(0.9)).rect(x, up - 20, 48, 6, tone(0.7)).rect(x + 4, up - 8, 3, 9, tone(0.4)).rect(x + 41, up - 8, 3, 9, tone(0.4));
      if (wet) for (let i = 0; i < 40; i++) art.rect(hash(i, 31) * width, up, 26 + hash(i, 32) * 70, 2, [PINK, CYAN, AMBER, '#4a6f8a'][i % 4]);
    }, { drop: down });
  };

  const wires = () =>
    strip(1.5, 130, { ramp: ['#04050c', '#0a0c18'] }, (art) => {
      const width = long(1.5);
      for (const [y, dip] of [[4, 54], [14, 70], [2, 34], [30, 40]]) for (let x = 0; x < width; x++) art.rect(x, y + Math.sin((mod(x + y * 9, 620) / 620) * Math.PI) * dip, 1, 2, tone(0.5));
      for (const x of [640, 1490, 2600]) {
        const y = 4 + Math.sin((mod(x + 36, 620) / 620) * Math.PI) * 54;
        art.line(x, y, x - 4, y + 16, tone(1)).line(x, y, x + 7, y + 13, tone(1)).rect(x - 10, y + 15, 11, 5, tone(1)).rect(x + 3, y + 12, 11, 5, tone(1));
      }
      for (let i = 0; i < 9; i++) {
        const x = 300 + hash(i, 5) * (width - 600);
        const y = 14 + Math.sin((mod(x + 126, 620) / 620) * Math.PI) * 70;
        art.disc(x, y - 4, 5, 4, tone(1)).disc(x + 4, y - 8, 3, 3, tone(1)).rect(x + 7, y - 8, 3, 1, tone(1)).line(x - 4, y - 3, x - 10, y, tone(1), 2);
      }
    }, { hangs: true });
  const fence = () =>
    strip(1.6, 90, { ramp: ['#030409', '#090b16', '#11162a'], rim: '#2c3558' }, (art) => {
      for (const from of [420, 1700, 2900]) {
        for (let x = from; x < from + 380; x++) for (let y = 30; y < 90; y++) if (mod(x + y, 13) === 0 || mod(x - y, 13) === 0) art.dot(x, y, tone(0.8));
        for (let x = from; x <= from + 380; x += 76) art.rect(x, 22, 4, 68, tone(0.6));
        art.rect(from, 26, 384, 3, tone(0.8));
      }
    }, { sits: true });

  return {
    sky: heavens(),
    skyline: skyline(),
    smog: mist(0.06, 150, rgb(haze), 0.6, 33, 3),
    uptown: uptown(),
    wheel: wheel(),
    steam: mist(0.15, 140, rgb(haze), 0.45, 34, 5),
    plaza: plaza(),
    adverts: adverts(),
    rails: rails(),
    carriage: carriage(),
    robot: robot(),
    vapour: mist(0.4, 120, rgb(haze), 0.4, 35, 6),
    street: street(),
    road: road(),
    wires: wires(),
    fence: fence(),
  };
}

import { CITY, AMBER, CYAN, GREEN, PINK } from '../src/world/biomes/palettes';
import { along, type Art, clamp, fbm, hash, mix, mod, noise, rgb, tone } from '../src/world/pixels';
import { stroke } from '../src/world/shapes';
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

  /** A long bridge over the harbour, strung with lights. */
  const bridge = () =>
    strip(0.12, 262, { ramp: palette.mid, rim, haze: [haze, 0, 0.45] }, (art, mark) => {
      const deck = 172;
      const [left, right] = [430, 1130];
      const cable = (x: number) => {
        if (x > left && x < right) return 26 + (1 - ((x - (left + right) / 2) / ((right - left) / 2)) ** 2) * 132;
        const away = (x <= left ? left - x : x - right) / 300;
        return away < 1 ? 26 + away ** 0.8 * (deck - 26) : deck;
      };
      for (let x = left - 300; x < right + 300; x++) {
        const y = cable(x);
        art.rect(x, y, 1, 3, tone(0.75));
        if (x % 14 === 0) art.rect(x, y, 1, deck - y, tone(0.5));
        if (x % 21 === 0) art.rect(x, y - 1, 2, 2, x % 42 ? AMBER : '#fff3cf'), mark('bulb', x, y);
      }
      art.rect(0, deck, STRIP, 3, tone(0.95)).rect(0, deck + 3, STRIP, 7, tone(0.35)).rect(0, deck + 10, STRIP, 2, tone(0.6));
      for (let x = 0; x < STRIP; x += 10) art.line(x, deck + 3, x + 5, deck + 9, tone(0.7)).line(x + 5, deck + 9, x + 10, deck + 3, tone(0.7));
      for (const at of [left, right]) {
        for (const side of [-1, 1]) for (let y = 12; y < 262; y++) art.rect(at + side * (11 + y * 0.035) - 4, y, 8, 1, tone(side > 0 ? 0.7 : 0.45));
        for (const y of [18, 66, 118, 184]) art.rect(at - 14, y, 28, 7, tone(0.6)).rect(at - 14, y, 28, 1, tone(1));
        art.rect(at - 1, 4, 2, 14, tone(0.5)).rect(at - 1, 2, 3, 3, '#ff4a4a');
        mark('beacon', at, 3);
      }
      for (let x = 60; x < STRIP; x += 120) if (x < left - 200 || x > right + 200) art.rect(x, deck + 12, 9, 80, tone(0.45)).rect(x + 6, deck + 12, 3, 80, tone(0.75));
      for (let x = 0; x < STRIP; x += 30) art.dot(x, deck - 2, '#fff3cf');
    });
  const carriage = (wide: number, tall: number) =>
    prop(0, 0, [wide, tall], { ramp: ['#141a30', '#2b3550', '#4c5a78', '#8f9cb4'] }, (art) => {
      const pane = Math.round(tall * 0.36);
      art.rect(0, 1, wide - 2, tall - 4, tone(0.6)).rect(1, 0, wide - 4, 2, tone(1)).rect(0, tall - 8, wide - 2, 2, PINK);
      for (let x = pane * 0.6; x < wide - pane; x += pane * 1.5) art.rect(x, tall * 0.22, pane, pane, '#ffe6ab').rect(x, tall * 0.22, pane, 1, '#fff6dc');
    });

  /** The harbour, wearing the city upside down. */
  const water = () =>
    strip(0.14, 66, { ramp: palette.night }, (art) => {
      const night = palette.night.map(rgb);
      art.paint((x, y) => {
        const ripple = noise(x / (5 + y * 0.5), y / 1.6, 9999, 5);
        let colour = along(night, clamp(0.74 - y / 90 + (ripple - 0.5) * 0.24));
        const lamp = Math.floor(x / 9);
        if (hash(lamp, 7) > 0.5) {
          const bright = clamp((ripple - 0.42) * 4) * clamp(1.15 - y / (30 + hash(lamp, 8) * 60)) * (1 - Math.abs((x % 9) - 4) / 6);
          colour = mix(colour, rgb([AMBER, '#ffe6ab', PINK, CYAN, AMBER][Math.floor(hash(lamp, 9) * 5)]), bright * 0.85);
        }
        return [...(y < 2 ? night[2] : colour), 1];
      }, 40);
    });

  /** Shops and signs right behind the pavement. */
  const street = () =>
    strip(0.52, 420, { ramp: palette.near, rim, haze: [haze, 0, 0.14] }, (art, mark) => {
      const homes: [x: number, wide: number, tall: number][] = [[338, 104, 196], [450, 82, 262], [880, 150, 176], [1040, 84, 246]];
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
      shop(346, 92, ['#d94f5c', '#f2e3c4'], '#ffd890');
      board(354, 328, 'RAMEN', AMBER, PINK, 2);
      art.rect(458, 172, 19, 56, PINK).rect(459, 173, 17, 54, tone(0.03));
      word(art, 'HOTEL', 465, 178, CYAN, { down: true });
      mark('pink', 467, 200);
      shop(890, 130, ['#2f8f8c', '#bfe9d8'], '#c8f4ff');
      board(900, 318, 'NOODLE BAR', AMBER, GREEN, 2);
      for (let i = 0; i < 6; i++) art.rect(907 + i * 19, 402, 4, 14, tone(0.05)).disc(909 + i * 19, 401, 5, 2, '#c43f52');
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
          art.dot(x, y, y > floor ? tone(0.05 + (y > floor + 26 ? 0.12 : 0)) : y > ceiling + 38 ? (tile ? '#0e222c' : '#14303a') : tile ? '#23303a' : '#33424a');
        }
      }
      art.rect(from, ceiling + 35, to - from, 3, '#7a3a48').rect(from, floor, to - from, 3, '#a08a48').rect(from, floor + 28, to - from, 2, '#9aa4ac');
      for (let x = from + 60; x < to - 20; x += 130) {
        art.rect(x, ceiling, 9, floor - ceiling, '#39424c').rect(x + 6, ceiling, 2, floor - ceiling, '#66747c');
        art.rect(x + 44, ceiling + 4, 40, 3, '#fff6dc');
        mark('tube', x + 64, ceiling + 8);
      }
      mark('subway', from, floor + 28);
      mark('subway', to, floor + 28);
      // Pipes.
      for (const [y, a, b] of [[up + 40, 40, 520], [up + 36, 1540, 2400]]) {
        for (let x = a; x < b; x++) for (let dy = -5; dy <= 5; dy++) art.dot(x, y + dy, tone(0.62 - Math.abs(dy + 2) * 0.06 - (x % 60 < 2 ? 0.25 : 0)));
        for (let x = a; x < b; x += 60) art.rect(x - 2, y - 7, 6, 15, tone(0.55)).rect(x - 2, y - 7, 6, 2, tone(0.8));
      }
      // A railing along the water, then lamps, benches and vending machines.
      art.rect(0, up - 22, width, 2, tone(0.75)).rect(0, up - 12, width, 1, tone(0.5));
      for (let x = 0; x < width; x += 24) art.rect(x, up - 22, 2, 22, tone(0.55));
      for (let x = 250; x < width - 200; x += 330) {
        art.rect(x, 18, 3, 132, tone(0.45)).rect(x + 2, 18, 1, 132, tone(0.85)).rect(x - 3, 140, 9, 10, tone(0.5)).rect(x - 1, 60, 5, 2, tone(0.8));
        stroke(art, [x + 1, 20], -1.3, 32, 2, 2, 1.7, 0.7, x);
        art.rect(x + 17, 8, 17, 4, tone(0.5)).rect(x + 18, 12, 15, 2, '#fff0c0');
        mark('lamp', x + 25, 13);
      }
      for (const [x, colour] of [[700, '#c43f52'], [724, '#2f7fae']] as const) {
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
      for (const [y, dip] of [[4, 44], [14, 58]]) for (let x = 0; x < width; x++) art.rect(x, y + Math.sin((mod(x + y * 9, 540) / 540) * Math.PI) * dip, 1, 2, tone(0.5));
      for (let i = 0; i < 9; i++) {
        const x = 300 + hash(i, 5) * (width - 600);
        const y = 14 + Math.sin((mod(x + 126, 540) / 540) * Math.PI) * 70;
        art.disc(x, y - 4, 5, 4, tone(1)).disc(x + 4, y - 8, 3, 3, tone(1)).rect(x + 7, y - 8, 3, 1, tone(1)).line(x - 4, y - 3, x - 10, y, tone(1), 2);
      }
    }, { hangs: true });
  return {
    sky: heavens(),
    skyline: skyline(),
    smog: mist(0.06, 150, rgb(haze), 0.6, 33, 3),
    uptown: uptown(),
    water: water(),
    bridge: bridge(),
    carriage: carriage(56, 15),
    subway: carriage(112, 34),
    vapour: mist(0.4, 90, rgb(haze), 0.3, 35, 6),
    street: street(),
    road: road(),
    wires: wires(),
  };
}

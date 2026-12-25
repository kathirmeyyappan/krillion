import { air, live, mist, STRIP, strip, type Biome, type BiomeKind, type Live } from '../biome';
import { groove } from '../characters';
import { halo } from '../light';
import { along, Art, clamp, draw, fbm, hash, mix, mod, noise, rgb, shade, tone } from '../pixels';
import { stroke } from '../shapes';

const LETTERS: Record<string, string> = {
  M: '10001110111010110001100011000110001', O: '01110100011000110001100011000101110', T: '11111001000010000100001000010000100', E: '11111100001000011110100001000011111',
  L: '10000100001000010000100001000011111', D: '11110100011000110001100011000111110', I: '11111001000010000100001000010011111', N: '10001110011010110011100011000110001',
  R: '11110100011000111110101001001010001', B: '11110100011000111110100011000111110', A: '01110100011000111111100011000110001',
};

const [PINK, CYAN, AMBER, GREEN] = ['#ff4f8b', '#4fe3ff', '#ffb648', '#7dffa0'];
const WARM = ['#ffcf7a', '#ffb352', '#ffe6ab', '#9fd8e8'];

function word(art: Art, text: string, x: number, y: number, colour: string, down = false) {
  [...text].forEach((letter, i) => {
    [...LETTERS[letter]].forEach((on, at) => {
      if (on === '1') art.dot(x + (at % 5) + (down ? 0 : i * 7), y + Math.floor(at / 5) + (down ? i * 9 : 0), colour);
    });
  });
}

/** A block of flats: lit windows, ledges, and clutter on the roof. */
function block(art: Art, x: number, floor: number, wide: number, tall: number, seed: number, { light = 0.5, lit = 0.3, pane = [2, 3], step = [5, 7] } = {}) {
  const top = Math.round(floor - tall);
  for (let dx = 0; dx < wide; dx++) {
    for (let y = top; y < floor; y++) {
      const side = dx > wide * 0.72 ? 1.25 : 0.8;
      art.dot(x + dx, y, tone(light * side * (0.8 + noise(dx / 6, y / 9, 999, seed) * 0.4 - (y - top) / tall / 4)));
    }
  }
  for (let y = top + 5; y < floor - step[1]; y += step[1]) {
    for (let dx = 3; dx < wide - pane[0] - 1; dx += step[0]) {
      const on = hash(dx + seed * 31, y, seed) < lit * (0.5 + hash(Math.floor(y / step[1]), seed));
      art.rect(x + dx, y, pane[0], pane[1], on ? WARM[Math.floor(hash(dx, y, seed + 1) * 4)] : tone(light * 0.25));
    }
    if (hash(y, seed) > 0.8) art.rect(x - 1, y + pane[1] + 1, wide + 2, 1, tone(light * 1.4));
  }
  art.rect(x - 1, top, wide + 2, 2, tone(light * 1.5));
  if (hash(seed, 1) > 0.5) stroke(art, [x + wide * 0.3, top], -Math.PI / 2, 10 + hash(seed, 2) * 16, 1, 1, 0, light);
  if (hash(seed, 3) > 0.5) {
    const tank = x + wide * 0.55;
    for (const leg of [0, 4, 8]) art.rect(tank + leg, top - 6, 1, 6, tone(light * 0.5));
    art.rect(tank - 1, top - 16, 11, 10, tone(light * 0.9)).rect(tank + 6, top - 16, 4, 10, tone(light * 1.3)).polygon([[tank - 2, top - 16], [tank + 4, top - 21], [tank + 11, top - 16]], tone(light * 1.1));
  }
}

function make(look: number): Biome {
  const rainy = look === 1;
  const night = (rainy ? ['#070b16', '#0c1626', '#14283a', '#1f4250', '#35646a', '#6f9a8c'] : ['#060817', '#0c1230', '#1a2150', '#3a2f62', '#8a4a62', '#f09a5a']).map(rgb);
  const haze = rainy ? '#2f5f68' : '#a8586a';
  const rim = rainy ? '#8fe0e0' : '#ffb27a';
  const moonAt = (width: number, ground: number) => [width * 0.7, ground * 0.4] as const;

  function sky(width: number, height: number, ground: number) {
    const [mx, my] = moonAt(width, ground);
    const pale = rgb(rainy ? '#b9d8d0' : '#fff0d0');
    return new Art(width, height).paint((x, y) => {
      const away = Math.hypot(x - mx, y - my);
      let colour = along(night, (y / ground) ** 1.3);
      if (!rainy && hash(x, y) > 0.997 && y < ground * 0.6) colour = mix(colour, pale, 0.7);
      colour = mix(colour, pale, clamp(1 - away / 150) ** 2 * 0.35);
      if (away < 44) colour = mix(pale, rgb(haze), clamp((fbm(x / 17, y / 15, 999, 6, 3) - 0.47) * 3.2) * 0.4 + clamp((y - my) / 90) * 0.5);
      const cloud = clamp((fbm(x / 90, y / 13 + 9, 999, 12, 5) - (rainy ? 0.42 : 0.55)) * 4);
      return [...mix(colour, mix(night[1], rgb(haze), y / ground), cloud * 0.8), 1];
    }, 26);
  }

  const towers = strip(0.05, 150, { ramp: rainy ? ['#183443', '#21464f', '#2f5c60'] : ['#33294f', '#4a3459', '#6a4060'], rim, haze: [haze, 0.1, 0.75] }, (art) => {
    for (let i = 0; i < 44; i++) block(art, i * 22 + hash(i, 1) * 8, 150, 14 + hash(i, 2) * 16, 34 + hash(i, 3) ** 2 * 100, i, { lit: 0.22, pane: [1, 1], step: [3, 4], light: 0.6 });
  });
  const blocks = strip(0.16, 170, { ramp: rainy ? ['#0c1f2c', '#14303c', '#20464e', '#356468'] : ['#17173a', '#252048', '#3d2a55', '#643c5e'], rim, haze: [haze, 0, 0.45] }, (art) => {
    for (let i = 0; i < 27; i++) block(art, i * 36 + hash(i, 11) * 10, 170, 26 + hash(i, 12) * 16, 46 + hash(i, 13) * 84, i + 100, { lit: 0.34, light: 0.62 });
  });

  // An elevated line. A train comes by every few seconds.
  const rails = strip(0.3, 62, { ramp: ['#0a0f20', '#141a30', '#232a42'], rim: haze, haze: [haze, 0, 0.3] }, (art) => {
    art.rect(0, 0, STRIP, 3, tone(0.8)).rect(0, 3, STRIP, 5, tone(0.35));
    for (let x = 0; x < STRIP; x += 8) art.line(x, 3, x + 5, 7, tone(0.9));
    for (let x = 20; x < STRIP; x += 96) art.rect(x, 8, 5, 54, tone(0.5)).rect(x + 4, 8, 1, 54, tone(1)).line(x + 4, 20, x + 20, 8, tone(0.6), 2).line(x, 20, x - 16, 8, tone(0.6), 2);
  });
  const carriage = shade(
    draw(62, 20, (art) => {
      art.rect(0, 2, 61, 16, tone(0.6)).rect(0, 2, 61, 2, tone(1)).rect(0, 13, 61, 2, PINK);
      for (let x = 4; x < 56; x += 9) art.rect(x, 6, 6, 5, '#ffe6ab');
      for (const x of [8, 16, 44, 52]) art.rect(x, 18, 4, 2, tone(0.1));
    }),
    { ramp: ['#141a30', '#2b3550', '#4c5a78'] },
  );
  const train: Live = ({ ctx, width, ground, time, snap }) => {
    const lead = mod(time * 150, width + 1300) - 300;
    for (let car = 0; car < 5; car++) {
      const x = snap(lead - car * 63);
      if (x < -70 || x > width + 40) continue;
      ctx.drawImage(carriage.canvas, x, ground - 75);
      halo(ctx, x + 30, ground - 66, 34, AMBER, 0.35);
    }
  };

  // Shops and signs right behind the pavement.
  const signs: { x: number; y: number; colour: string; size: number }[] = [];
  const street = strip(0.55, 190, { ramp: rainy ? ['#060d15', '#0b1822', '#132732', '#234048'] : ['#080a1c', '#101130', '#1d1a40', '#3a2850'], rim, haze: [haze, 0, 0.12] }, (art) => {
    const neon = (x: number, y: number, colour: string, size: number) => signs.push({ x, y, colour, size });
    for (const [x, wide, tall, seed] of [[20, 74, 120, 1], [100, 58, 88, 2], [400, 88, 150, 3], [494, 60, 104, 4], [560, 46, 132, 5]]) block(art, x, 190, wide, tall, seed + 200, { lit: 0.3, light: 0.62, pane: [5, 7], step: [11, 14] });
    art.rect(130, 70, 13, 52, tone(0.05)).rect(129, 69, 15, 1, PINK).rect(129, 122, 15, 1, PINK).rect(129, 69, 1, 54, PINK).rect(143, 69, 1, 54, PINK);
    word(art, 'MOTEL', 134, 74, CYAN, true);
    neon(136, 96, PINK, 52);
    art.rect(414, 128, 42, 14, tone(0.05)).rect(413, 127, 44, 1, GREEN).rect(413, 142, 44, 1, GREEN);
    word(art, 'DINER', 418, 131, AMBER);
    neon(435, 135, AMBER, 50);
    for (let i = 0; i < 9; i++) art.rect(400 + i * 10, 146, 5, 7, i % 2 ? '#d94f5c' : '#f2e3c4');
    art.rect(404, 156, 78, 26, '#ffd890').rect(404, 168, 78, 1, '#b5713c');
    for (const x of [410, 428, 446, 466]) art.disc(x, 164, 3, 4, '#2a1c30').rect(x - 4, 169, 9, 13, '#2a1c30');
    word(art, 'BAR', 510, 112, PINK);
    art.rect(506, 108, 28, 1, CYAN).rect(506, 122, 28, 1, CYAN);
    neon(520, 115, PINK, 40);
    // A drive-in dinosaur, for no reason.
    stroke(art, [760, 190], -1.75, 62, 26, 12, -0.5, 0.7, 4);
    stroke(art, [748, 134], -1.35, 40, 12, 8, 1.2, 0.7, 5);
    art.disc(766, 98, 13, 7, tone(0.7)).rect(768, 100, 13, 2, tone(0.05)).disc(766, 95, 2, 2, '#ff5a4a');
    stroke(art, [770, 172], 0.1, 60, 18, 2, 0.6, 0.6, 6);
    for (const x of [744, 768]) art.rect(x, 176, 9, 14, tone(0.55));
    neon(766, 95, '#ff5a4a', 20);
  });
  const glows: Live = ({ ctx, ground, time, find }) =>
    signs.forEach(({ x, y, colour, size }, i) => {
      const flicker = hash(Math.floor(time * 11), i) > 0.93 ? 0.25 : 1;
      halo(ctx, find(street, x), ground - 190 + y, size, colour, (0.5 + Math.sin(time * 2 + i) * 0.06) * flicker);
    });

  const bank = strip(1, 176, { ramp: rainy ? ['#05080f', '#0a111a', '#121e28', '#203540', '#3a5a62', '#7fa8a4', '#d0ecdf'] : ['#06060f', '#0c0c1c', '#17152c', '#2a2444', '#493a5c', '#8a6a7c', '#f0c0a0'], rim, sun: [0, -1] }, (art) => {
    const line = 130;
    for (let x = 0; x < STRIP; x++) {
      for (let y = line; y < 176; y++) {
        const depth = y - line;
        const joint = depth < 5 && x % 24 === 0;
        const brick = depth > 9 && ((depth % 6 === 0) || mod(x + Math.floor(depth / 6) * 7, 14) === 0);
        art.dot(x, y, tone(depth < 5 ? 0.62 + noise(x / 5, y / 2, 192, 3) * 0.16 - (joint ? 0.3 : 0) : depth < 8 ? 0.38 : clamp(0.36 - depth * 0.006) * (0.6 + hash(Math.floor((x + Math.floor(depth / 6) * 7) / 14), Math.floor(depth / 6)) * 0.4 + noise(x / 9, y / 7, 107, 4) * 0.4) - (brick ? 0.1 : 0)));
      }
    }
    for (let i = 0; i < 4; i++) {
      const x = 90 + i * 240;
      art.rect(x, 34, 3, 98, tone(0.45)).rect(x + 2, 34, 1, 98, tone(0.8)).rect(x - 2, 124, 7, 7, tone(0.5));
      stroke(art, [x + 1, 36], -1.3, 26, 2, 2, 1.7, 0.7, i);
      art.rect(x + 14, 24, 13, 3, tone(0.5)).rect(x + 15, 27, 11, 2, '#fff0c0');
    }
    for (const x of [40, 470, 700]) art.rect(x, 119, 7, 12, '#c8443c').rect(x + 1, 116, 5, 3, '#e8665a').rect(x - 2, 122, 11, 3, '#8f2c34');
    for (const x of [200, 610]) art.rect(x, 108, 17, 23, tone(0.4)).rect(x + 13, 108, 4, 23, tone(0.6)).rect(x - 1, 106, 19, 3, tone(0.7)).rect(x + 4, 113, 6, 1, tone(0.1));
    for (let i = 0; i < 12; i++) art.rect(hash(i, 31) * STRIP, line, 24 + hash(i, 32) * 40, 1, i % 2 ? '#4a6f8a' : '#a05a70');
  }, { drop: 46 });
  const lamps: Live = ({ ctx, ground, time, find }) => {
    for (let i = 0; i < 4; i++) {
      const x = find(bank, 110 + i * 240);
      halo(ctx, x, ground - 102, 54, AMBER, hash(Math.floor(time * 9), i) > 0.97 ? 0.3 : 0.6);
      halo(ctx, x, ground + 2, 40, AMBER, 0.24);
    }
  };

  const wires = strip(1.5, 60, { ramp: ['#04050c', '#0a0c18'] }, (art) => {
    for (const [y, sag] of [[4, 26], [9, 34], [2, 16]]) for (let x = 0; x < STRIP; x++) art.dot(x, y + Math.sin((mod(x, 320) / 320) * Math.PI) * sag, tone(0.5));
    art.line(170, 33, 168, 42, tone(1)).line(170, 33, 174, 41, tone(1)).rect(164, 42, 7, 3, tone(1)).rect(172, 41, 7, 3, tone(1));
  }, { hangs: true });
  const fence = strip(1.5, 62, { ramp: ['#030409', '#090b16', '#11162a'], rim: '#2c3558' }, (art) => {
    for (const from of [60, 560]) {
      for (let x = from; x < from + 230; x++) for (let y = 26; y < 62; y++) if (mod(x + y, 9) === 0 || mod(x - y, 9) === 0) art.dot(x, y, tone(0.8));
      for (let x = from; x <= from + 230; x += 46) art.rect(x, 20, 3, 42, tone(0.6));
      art.rect(from, 23, 232, 2, tone(0.8));
    }
  }, { drop: 46 });

  const rain: Live = ({ ctx, width, height, ground, scroll, time }) => {
    for (let i = 0; i < 130; i++) {
      const pace = 0.7 + hash(i, 1) * 0.6;
      const y = mod(hash(i, 2) * height + time * 420 * pace, height + 20) - 20;
      const x = mod(hash(i, 3) * width * 1.5 - scroll * pace - y * 0.22, width + 10);
      ctx.fillStyle = i % 4 ? 'rgba(143, 200, 214, 0.35)' : 'rgba(210, 240, 240, 0.6)';
      for (let j = 0; j < 4; j++) ctx.fillRect(Math.round(x - j * 0.6), Math.round(y + j * 3), 1, 3);
    }
    ctx.fillStyle = '#bfe8ea';
    for (let i = 0; i < 26; i++) {
      const beat = time * 3 + hash(i, 4);
      const x = mod(hash(i, Math.floor(beat)) * width * 2 - scroll * mod(beat, 1) * 0.02, width);
      const open = mod(beat, 1) * 4;
      ctx.fillRect(Math.round(x - open), Math.round(ground + 2 - Math.sin(mod(beat, 1) * Math.PI) * 3), 1, 1);
      ctx.fillRect(Math.round(x + open), Math.round(ground + 2 - Math.sin(mod(beat, 1) * Math.PI) * 3), 1, 1);
    }
  };
  const shine: Live = ({ ctx, width, ground, time }) => {
    const [x, y] = moonAt(width, ground);
    halo(ctx, x, y, 100, rainy ? '#7fb0b0' : '#ffcf9a', 0.3 + Math.sin(time) * 0.02);
  };

  return {
    name: rainy ? 'Neon Rain' : 'Neon Night',
    sky,
    rim,
    idle: groove,
    layers: [
      air(0.01, shine),
      towers,
      mist(0.08, 70, rgb(haze), 0.6, 33, 3),
      blocks,
      rails,
      live(0.31, train),
      mist(0.33, 70, rgb(haze), 0.45, 35, 6),
      street,
      live(0.56, glows),
      bank,
      live(1, lamps),
      ...(rainy ? [air(1.1, rain)] : []),
      wires,
      fence,
    ],
  };
}

export const neon: BiomeKind = { contrast: ['#c6ff5e', '#ff86b8'], make };

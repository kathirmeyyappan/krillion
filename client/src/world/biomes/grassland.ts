import { mist, skyline, STRIP, strip, type Biome, type BiomeKind, type Live } from '../biome';
import { sneeze } from '../characters';
import { beams, halo, motes } from '../light';
import { along, Art, clamp, draw, fbm, hash, mix, mod, noise, rgb, shade, tone, type Point, type Ramp } from '../pixels';
import { fern, foliage, grass, stroke, tree, vine } from '../shapes';

function make(): Biome {
  const SKY = ['#0a1a30', '#0f2f45', '#1a5059', '#3a7f74', '#86ad82', '#e2c987', '#ffe7ab'].map(rgb);
  const GLOW = '#ffe0a0';
  const SUN: Point = [1, -1];

  /** Where the sun hangs, for a screen size. */
  const sunAt = (width: number, ground: number): Point => [width * 0.66, ground * 0.52];

  function sky(width: number, height: number, ground: number) {
    const [sx, sy] = sunAt(width, ground);
    const [bright, dark, lit] = [rgb('#fff3cf'), rgb('#1d4a5a'), rgb('#ffdf9c')];
    const cloud = (x: number, y: number) => fbm(x / 95 + 3, y / 24 + 7, 9999, 5, 5);
    return new Art(width, height).paint((x, y) => {
      const away = Math.hypot(x - sx, (y - sy) * 1.15);
      let colour = along(SKY, (y / ground) * 0.92 + 0.05);
      colour = mix(colour, bright, clamp(1 - away / 190) ** 2.2 * 0.75);
      if (hash(x, y) > 0.9985 && y < ground * 0.4) colour = mix(colour, bright, 0.8);
      const body = clamp((cloud(x, y) - 0.5) * 4);
      const toward = clamp((cloud(x + (sx - x) * 0.07, y + (sy - y) * 0.09) - 0.5) * 4);
      colour = mix(colour, mix(dark, lit, clamp(0.25 + (body - toward) * 1.3 + clamp(1 - away / 230) * 0.6)), body * 0.72);
      if (away < 31) colour = mix(rgb('#fffbe6'), bright, away / 31);
      return [...colour, 1];
    }, 26);
  }

  /** A ruined mill the size of a cathedral, still turning. */
  const { tower, sails } = (() => {
    const look = { ramp: ['#0e3543', '#174a52', '#236160', '#3b7d6c', '#6aa07a'], rim: '#ffe3a0', sun: SUN, haze: ['#6fa287', 0.05, 0.6] as [string, number, number] };
    const [width, height, cx] = [210, 236, 105];
    return {
      tower: shade(
        draw(width, height, (art) => {
          const half = (y: number) => 16 + ((y - 78) / 158) ** 1.5 * 26;
          for (let y = 78; y < height; y++) {
            const broken = y > 205 ? 0 : noise(y / 7, 1, 99, 3) * 3;
            for (let x = -half(y) + broken; x < half(y); x++) {
              const across = x / half(y);
              const course = Math.floor(y / 6);
              const mortar = y % 6 === 0 || mod(x + (course % 2) * 6 + 60, 12) < 1;
              art.dot(cx + x, y, tone(0.38 + across * 0.3 + (hash(course, (x + (course % 2) * 6 + 60) / 12) - 0.5) * 0.28 - (mortar ? 0.2 : 0)));
            }
          }
          for (let y = 46; y < 80; y++) {
            const wide = 20 * Math.sqrt((y - 45) / 34) + (y > 76 ? 4 : 0);
            for (let x = -wide; x < wide; x++) art.dot(cx + x, y, tone(0.3 + (x / wide) * 0.3 + (y % 5 === 0 ? -0.15 : 0) + hash(x / 4, y / 5) * 0.14));
          }
          art.rect(cx, 30, 1, 17, tone(0.4)).rect(cx - 2, 36, 5, 1, tone(0.4)).disc(cx, 29, 1, 1, tone(0.6));
          for (const [x, y, tall] of [[-7, 122, 12], [9, 150, 12], [-12, 178, 14]]) art.disc(cx + x, y, 3, 4, '#ffcf6e').rect(cx + x - 3, y, 7, tall - 4, '#ffb84d').rect(cx + x, y - 4, 1, tall, tone(0)).rect(cx + x - 3, y + 2, 7, 1, tone(0));
          art.disc(cx, 212, 9, 10, tone(0)).rect(cx - 9, 212, 19, 24, tone(0));
          for (const [x, y, seed] of [[-26, 214, 3], [30, 222, 5], [-34, 230, 8], [22, 140, 4], [-16, 104, 6]]) foliage(art, cx + x, y, 14, 8, seed, [0.05, 0.75]);
          for (const [x, y, long] of [[-15, 110, 40], [-19, 118, 24], [21, 146, 46], [16, 142, 26]]) vine(art, cx + x, y, long, x + 40, 0.55);
        }),
        look,
      ),
      sails: shade(
        draw(width, width, (art) => {
          const cy = cx;
          for (let blade = 0; blade < 4; blade++) {
            const angle = blade * (Math.PI / 2);
            const at = (reach: number, out: number): Point => [cx + Math.cos(angle) * reach - Math.sin(angle) * out, cy + Math.sin(angle) * reach + Math.cos(angle) * out];
            const long = blade === 2 ? 62 : 88;
            for (let reach = 0; reach < long; reach += 0.5) art.rect(at(reach, 0)[0] - 1, at(reach, 0)[1] - 1, 2, 2, tone(0.25));
            for (let reach = 16; reach < long; reach += 0.5) {
              const torn = 17 - noise(reach / 6, blade, 99, 7) * (blade === 1 ? 20 : 8);
              const frameLine = Math.floor(reach) % 9 === 0;
              for (let out = 2; out < 17; out += 0.7) {
                if (frameLine || out > 15.6) art.dot(...at(reach, out), tone(0.2));
                else if (out < torn) art.dot(...at(reach, out), tone(0.62 + noise(reach / 8, out / 6, 99, blade) * 0.35));
              }
            }
          }
          art.disc(cx, cy, 5, 5, tone(0.2)).disc(cx + 1, cy - 1, 2, 2, tone(0.8));
        }),
        { ...look, rim: undefined, haze: ['#6fa287', 0.12, 0.12] },
      ),
    };
  })();

  const mill: Live = ({ ctx, width, ground, scroll, time }) => {
    const span = 720;
    for (let x = mod(width * 0.8 - scroll * 0.3 + 160, span) - 160; x < width + 160; x += span) {
      const [left, top] = [Math.round(x), ground + 4 - tower.height];
      ctx.drawImage(tower.canvas, left - 105, top);
      for (const [dx, dy] of [[-7, 122], [9, 150], [-12, 178]]) halo(ctx, left + dx, top + dy, 16, '#ffb84d', 0.5);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(left, top + 92);
      ctx.rotate(Math.floor(time * 8) * 0.045);
      ctx.drawImage(sails.canvas, -105, -105);
      ctx.restore();
    }
  };

  const sunGlow: Live = ({ ctx, width, ground, time }) => halo(ctx, ...sunAt(width, ground), 120, GLOW, 0.34 + Math.sin(time * 0.7) * 0.04);

  const spires = strip(0.03, 130, { ramp: ['#5f9782', '#79a987', '#98b98a'], rim: '#ffe9b4', sun: SUN, haze: ['#e8cd8c', 0.25, 0.85] }, (art) => {
    const top = skyline(110, 90, 7, 4, 5);
    for (let x = 0; x < STRIP; x++) {
      const crag = Math.max(0, noise(x / 30, 0, 32, 9) - 0.55) ** 0.8 * 120;
      for (let y = Math.round(top(x) - crag); y < 130; y++) art.dot(x, y, tone(0.3 + fbm(x / 16, y / 26, STRIP / 16, 3) * 0.7 - 0.1));
    }
  });

  const farWoods = strip(0.08, 120, { ramp: ['#25616a', '#33766f', '#4b8d78', '#74a883'], rim: '#ffe4a4', sun: SUN, haze: ['#b9bf88', 0.12, 0.8] }, (art) => {
    const top = skyline(96, 44, 6, 21);
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 120; y++) art.dot(x, y, tone(0.25 + noise(x / 9, y / 5, 107, 4) * 0.35));
    for (let i = 0; i < 26; i++) {
      const x = (i + hash(i, 3) * 0.7) * (STRIP / 26);
      if (i % 4 === 0) stroke(art, [x, top(x) + 6], -Math.PI / 2, 46 + hash(i, 5) * 20, 5, 1, 0.3 * (hash(i, 6) - 0.5), 0.5, i);
      foliage(art, x, top(x) - 2, 15 + hash(i, 4) * 14, 9 + hash(i, 5) * 9, i, [0.05, 0.95], 2);
    }
  });

  const midWoods = strip(0.18, 190, { ramp: ['#0f3a48', '#17504f', '#23695a', '#418764', '#7dae6f'], rim: '#ffe49c', sun: SUN, haze: ['#5f9a80', 0.02, 0.62] }, (art) => {
    const top = skyline(172, 30, 7, 33);
    for (let i = 0; i < 9; i++) {
      const x = (i + 0.2 + hash(i, 13) * 0.6) * (STRIP / 9);
      if (hash(i, 14) > 0.3) tree(art, x, top(x) + 6, 92 + hash(i, 15) * 46, i + 60, 0.55, 0.9);
    }
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 190; y++) art.dot(x, y, tone(0.3 + noise(x / 8, y / 4, 120, 8) * 0.3));
    for (let i = 0; i < 40; i++) foliage(art, hash(i, 21) * STRIP, top(hash(i, 21) * STRIP) + 5, 9 + hash(i, 22) * 11, 5 + hash(i, 23) * 6, i + 200, [0.05, 0.85], 2);
    grass(art, 0, STRIP, (x) => top(x) + 3, 9, 71, [0.2, 0.8], 1);
  });

  const nearWoods = strip(0.45, 250, { ramp: ['#07202f', '#0b2e3a', '#124544', '#23624d', '#4d8a55'], rim: '#f2d98e', sun: SUN, haze: ['#2f7068', 0, 0.42] }, (art) => {
    const top = skyline(236, 16, 6, 44);
    for (const [at, tall, seed] of [[60, 236, 3], [560, 215, 18]]) {
      tree(art, at, top(at) + 8, tall, seed, 0.5, 0.95);
      for (let i = 0; i < 7; i++) vine(art, at + (hash(i, seed) - 0.5) * tall * 0.8, 246 - tall * (0.62 + hash(i, seed, 1) * 0.2), 22 + hash(i, seed, 2) * 42, i + seed, 0.5);
    }
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 250; y++) art.dot(x, y, tone(0.15 + noise(x / 7, y / 4, 137, 9) * 0.3));
    for (let i = 0; i < 22; i++) foliage(art, hash(i, 31) * STRIP, top(hash(i, 31) * STRIP) + 5, 14 + hash(i, 32) * 14, 7 + hash(i, 33) * 8, i + 300, [0.02, 0.8]);
    for (let i = 0; i < 26; i++) {
      const x = hash(i, 41) * STRIP;
      for (const side of [-1, 1, 0.4]) fern(art, [x, top(x) + 2], -Math.PI / 2 + side * 0.4, 18 + hash(i, 42) * 14, side * 1.5, 0.65);
    }
    grass(art, 0, STRIP, (x) => top(x) + 4, 15, 72, [0.1, 0.85], 1.4);
  });

  /** The bank the traveller walks on. It darkens until it meets the panel below. */
  const EARTH: Ramp = ['#0b0d18', '#0d1622', '#10242b', '#16382f', '#245a3f', '#4a8c4c', '#9dc65f', '#f0e592'];
  const bank = strip(1, 84, { ramp: EARTH, rim: '#ffefb0', sun: [0, -1] }, (art) => {
    const line = 38;
    const lip = (x: number) => line + 3 + noise(x / 11, 0, 87, 5) * 9;
    grass(art, 0, STRIP, () => line + 2, 24, 81, [0.1, 0.62], 1.3);
    for (let i = 0; i < 20; i++) {
      const x = hash(i, 51) * STRIP;
      for (const side of [-1, 1]) fern(art, [x, line + 2], -Math.PI / 2 + side * 0.3, 20 + hash(i, 52) * 12, side * 1.7, 0.6);
    }
    for (let i = 0; i < 46; i++) {
      const [x, tall] = [hash(i, 61) * STRIP, 14 + hash(i, 62) * 20];
      art.line(x, line, x + 2, line - tall, tone(0.55));
      const [px, py] = [x + 2, line - tall];
      art.rect(px - 1, py - 1, 3, 3, i % 3 ? '#fff6d8' : '#ffc978').dot(px, py - 2, '#ffffff').dot(px, py + 2, '#e8c98a').dot(px, py, '#ffb347');
    }
    for (let x = 0; x < STRIP; x++) {
      for (let y = line; y < 84; y++) {
        const depth = y - lip(x);
        const rock = fbm(x / 22, y / 9, Math.round(STRIP / 22), 6, 4);
        art.dot(x, y, tone(depth < 0 ? 0.3 + rock * 0.55 - (y - line) * 0.02 : clamp(0.46 - depth * 0.022) * (0.45 + rock * 1.05)));
      }
    }
    for (let i = 0; i < 26; i++) {
      const [x, y, size] = [hash(i, 91) * STRIP, line + 18 + hash(i, 92) * 14, 3 + hash(i, 93) * 6];
      for (let dy = -size * 0.6; dy < size * 0.6; dy++) for (let dx = -size; dx < size; dx++) if (Math.hypot(dx / size, dy / (size * 0.6)) < 0.95) art.dot(x + dx, y + dy, tone(0.24 - dy * 0.04 + hash(dx, dy, i) * 0.05));
    }
    for (let i = 0; i < 34; i++) stroke(art, [hash(i, 95) * STRIP, line + 11], Math.PI / 2 + (hash(i, 96) - 0.5), 9 + hash(i, 97) * 14, 2, 1, (hash(i, 98) - 0.5) * 2, 0.36, i);
    for (let i = 0; i < STRIP * 0.9; i++) {
      const x = hash(i, 101) * STRIP;
      const long = 2 + hash(i, 102) * 5;
      for (let j = 0; j < long; j++) art.dot(x, lip(x) - 1 + j, tone(0.55 - j * 0.07));
    }
    grass(art, 0, STRIP, () => line + 1, 6, 82, [0.45, 0.95], 0.9);
  }, { drop: 46 });

  const blooms: Live = ({ ctx, width, scroll, ground, time }) => {
    for (let i = 0; i < 46; i += 3) {
      const x = mod(hash(i, 61) * STRIP - scroll, STRIP);
      if (x < width + 20) halo(ctx, x + 2, ground - 14 - hash(i, 62) * 20 + 6, 11, '#ffb347', 0.28 + Math.sin(time * 1.5 + i) * 0.1);
    }
  };

  const canopy = strip(1.5, 96, { ramp: ['#03070f', '#050d18', '#081823', '#0d2a30'], rim: '#4f8a68', sun: [1, 1] }, (art) => {
    for (let i = 0; i < 9; i++) {
      const x = (i + hash(i, 1) * 0.8) * (STRIP / 9);
      if (hash(i, 2) < 0.35) continue;
      stroke(art, [x - 70, -4], 0.25, 120, 9, 2, 0.5, 0.3, i);
      for (let j = 0; j < 6; j++) foliage(art, x - 60 + j * 24, 2 + hash(i, j) * 13, 20, 10, i * 10 + j, [0, 0.9], 4);
      for (let j = 0; j < 7; j++) vine(art, x - 60 + hash(i, j, 3) * 130, 6, 24 + hash(i, j, 4) * 58, i + j, 0.5);
    }
  }, { hangs: true });

  const undergrowth = strip(1.5, 74, { ramp: ['#02050c', '#040a14', '#07141d'], rim: '#24564c', sun: SUN }, (art) => {
    grass(art, 0, STRIP, () => 76, 40, 5, [0, 0.8], 0.9);
    for (let i = 0; i < 7; i++) {
      const x = (i + hash(i, 5) * 0.8) * (STRIP / 7);
      for (let j = -2; j <= 2; j++) stroke(art, [x + j * 9, 76], -Math.PI / 2 + j * 0.2, 44 + hash(i, j + 5) * 24, 4, 1, j * 0.7 + 0.3, 0.4, i + j);
    }
  }, { drop: 46 });

  return {
    name: 'Windmill Hills',
    sky,
    rim: '#ffedb0',
    idle: sneeze,
    back: [
      sunGlow,
      spires,
      mist(0.05, 80, rgb('#ffe9b8'), 0.7, 3, 3),
      farWoods,
      mist(0.12, 80, rgb('#c9d29a'), 0.65, 5, 5),
      mill,
      midWoods,
      beams('#ffe6a8', 0.17),
      mist(0.3, 90, rgb('#7fb08c'), 0.5, 7, 8),
      nearWoods,
      mist(0.6, 60, rgb('#5a9a84'), 0.42, 9, 12, 6),
      bank,
      blooms,
    ],
    front: [motes(26, '#ffd98a', 1, 0.8), motes(7, '#e8ff9a', 2, 1.2, 1), canopy, undergrowth, beams('#ffe6a8', 0.05)],
  };
}

export const grassland: BiomeKind = { looks: 1, make };

import { birds, clouds, drift, road, skyline, STRIP, strip, type Biome, type View } from '../biome';
import { Art, draw, hash, INK, mod, type Ramp } from '../pixels';

const LEAF: Ramp = ['#1f8a5b', '#3fbf5a', '#93e05a'];
const FAR_LEAF: Ramp = ['#4db584', '#6fd08a', '#a3e697'];
const LEAF_EDGE = '#0f4a4a';
const BARK: Ramp = ['#7a3f2e', '#a85c38', '#d98a4e'];

const oak = (size: number, seed: number) =>
  draw(size * 3, size * 3 + 8, (art) => {
    const [middle, floor] = [size * 1.5, size * 3 + 8];
    art.part(LEAF_EDGE, (piece) => piece.polygon([[middle - 4, size * 1.6], [middle + 4, size * 1.6], [middle + 7, floor], [middle - 7, floor]], BARK[1]).polygon([[middle + 1, size * 1.6], [middle + 4, size * 1.6], [middle + 7, floor], [middle + 3, floor]], BARK[0]));
    art.disc(middle - 1, floor - size * 0.6, 2, 3, BARK[0]);
    art.part(LEAF_EDGE, (piece) => piece.blob(middle, size * 1.15, size * 1.3, size, LEAF, seed));
  });

const lollipop = (tall: number, seed: number) =>
  draw(44, tall, (art) => {
    art.part(LEAF_EDGE, (piece) => piece.rect(20, 24, 5, tall, BARK[1]).rect(23, 24, 2, tall, BARK[0]));
    art.part(LEAF_EDGE, (piece) => piece.ball(22, 22, 18, 20, LEAF));
    for (let i = 0; i < 6; i++) art.rect(10 + hash(i, seed) * 22, 14 + hash(i, seed, 1) * 20, 3, 3, '#ff5a4f');
  });

const bush = (seed: number) => draw(48, 26, (art) => art.part(LEAF_EDGE, (piece) => piece.blob(24, 18, 21, 15, LEAF, seed)));

const flowers = (colour: string, seed: number) =>
  draw(34, 18, (art) => {
    for (let i = 0; i < 4; i++) {
      const [x, y] = [5 + i * 8, 5 + hash(i, seed) * 5];
      art.rect(x, y, 1, 18, LEAF_EDGE);
      art.part(LEAF_EDGE, (piece) => piece.disc(x - 2, y, 1, 1, colour).disc(x + 2, y, 1, 1, colour).disc(x, y - 2, 1, 1, colour).disc(x, y + 2, 1, 1, colour).disc(x, y, 1, 1, '#ffe14d'));
    }
  });

const fence = draw(74, 24, (art) => {
  art.part(LEAF_EDGE, (piece) => piece.rect(1, 8, 72, 4, '#fff6df').rect(1, 16, 72, 4, '#ffe0b0'));
  for (let x = 6; x < 74; x += 16) art.part(LEAF_EDGE, (piece) => piece.rect(x, 4, 6, 20, '#fff6df').rect(x + 1, 2, 4, 2, '#fff6df').rect(x + 4, 4, 2, 20, '#ffe0b0'));
});

const sheep = [0, 1].map((step) =>
  draw(38, 32, (art) => {
    for (const x of [12, 22]) art.rect(x, 22, 3, 9 - ((x === 12 ? 1 : 0) ^ step) * 2, INK);
    art.part(INK, (piece) => piece.blob(17, 15, 14, 12, ['#c9d3ea', '#ffffff'], 4, 0.2));
    art.part(INK, (piece) => piece.ball(29, 12 + step, 6, 7, ['#3a2a55', '#59457d']));
    art.disc(28, 10 + step, 2, 2, '#ffffff').disc(32, 10 + step, 1, 2, '#ffffff').dot(29, 10 + step, INK).dot(32, 10 + step, INK);
  }),
);

const windmill = Array.from({ length: 12 }, (_, frame) =>
  draw(150, 160, (art) => {
    art.part(INK, (piece) => {
      piece.polygon([[58, 66], [92, 66], [106, 159], [44, 159]], '#fff1d6').polygon([[80, 66], [92, 66], [106, 159], [86, 159]], '#f0c9a0');
      for (const y of [84, 112, 140]) piece.polygon([[55 - (y - 84) * 0.15, y], [95 + (y - 84) * 0.15, y], [97 + (y - 84) * 0.15, y + 12], [53 - (y - 84) * 0.15, y + 12]], '#ff6b5e');
    });
    art.part(INK, (piece) => piece.ball(75, 62, 22, 20, ['#a82f56', '#e8466b', '#ff9aa8']).rect(52, 66, 48, 20, 'transparent'));
    art.part(INK, (piece) => piece.disc(74, 140, 8, 8, '#59457d').rect(66, 140, 17, 20, '#59457d')).disc(80, 149, 1, 1, '#ffe14d');
    art.part(INK, (piece) => piece.disc(74, 100, 5, 6, '#7fe0ff')).rect(74, 94, 1, 13, INK).rect(69, 100, 11, 1, INK);
    for (let blade = 0; blade < 4; blade++) {
      const angle = (blade + frame / 12) * (Math.PI / 2);
      const at = (along: number, out: number): [number, number] => [74 + Math.cos(angle) * along - Math.sin(angle) * out, 58 + Math.sin(angle) * along + Math.cos(angle) * out];
      art.part(INK, (piece) => piece.polygon([at(14, 0), at(56, 0), at(56, 14), at(14, 11)], '#ffffff').polygon([at(14, 0), at(56, 0), at(56, 4), at(14, 4)], '#ffcf3f'));
      art.line(...at(0, 0), ...at(56, 0), INK, 2);
    }
    art.part(INK, (piece) => piece.ball(74, 58, 5, 5, ['#e39a1f', '#ffcf3f', '#fff3b0']));
  }),
);

/** A cottage that has eaten too much. */
const cottage = draw(100, 92, (art) => {
  art.part(INK, (piece) => piece.polygon([[70, 8], [82, 6], [82, 34], [68, 34]], '#ff9a6b'));
  art.part(INK, (piece) => piece.polygon([[18, 44], [82, 44], [88, 91], [12, 91]], '#ffe9b8').polygon([[70, 44], [82, 44], [88, 91], [72, 91]], '#f5c583'));
  art.part(INK, (piece) => {
    piece.polygon([[4, 54], [26, 16], [48, 10], [74, 18], [97, 54], [74, 48], [50, 52], [26, 48]], '#ff5f5f').polygon([[74, 18], [97, 54], [74, 48], [62, 50]], '#d13d5c');
    for (const [x, y] of [[30, 28], [48, 24], [40, 38], [56, 40], [22, 42]]) piece.rect(x, y, 7, 2, '#ff9d8a');
  });
  art.part(INK, (piece) => piece.disc(50, 72, 8, 9, '#3a9bd9').rect(42, 72, 17, 20, '#3a9bd9')).disc(55, 80, 1, 1, '#ffe14d');
  for (const x of [28, 72]) art.part(INK, (piece) => piece.ball(x, 68, 6, 6, ['#ffd84d', '#fff3a3'])).rect(x, 62, 1, 13, INK).rect(x - 6, 68, 13, 1, INK);
});

const sunface = draw(70, 70, (art) => art.ball(35, 35, 30, 30, ['#ffd23f', '#ffee7a', '#ffffff']));

function sun({ ctx, width, ground, time }: View) {
  const [x, y] = [width * 0.68, ground * 0.34];
  const reach = Math.hypot(width, ground);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  for (let ray = 0; ray < 12; ray++) {
    const angle = time * 0.05 + (ray / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
    ctx.lineTo(x + Math.cos(angle + 0.24) * reach, y + Math.sin(angle + 0.24) * reach);
    ctx.fill();
  }
  ctx.drawImage(sunface.canvas, Math.round(x - 35), Math.round(y - 35));
}

const peaks = strip(0.04, 130, (art) => {
  for (let i = 0; i < 9; i++) {
    const [x, top, half] = [i * (STRIP / 9), 8 + hash(i, 3) * 45, 62 + hash(i, 4) * 26];
    const drop = 130 - top;
    art.polygon([[x, top], [x + half, 130], [x - half, 130]], '#8fa8f0').polygon([[x, top], [x + half, 130], [x + half * 0.2, 130], [x - 4, top + drop * 0.5]], '#6f86dd');
    const snow = 0.3;
    art.polygon([[x, top], [x + half * snow, top + drop * snow], [x + half * 0.12, top + drop * 0.22], [x, top + drop * 0.38], [x - half * 0.12, top + drop * 0.24], [x - half * snow, top + drop * snow]], '#ffffff');
    art.polygon([[x, top], [x + half * snow, top + drop * snow], [x + half * 0.12, top + drop * 0.22]], '#cfd9ff');
  }
});

/** Round hills with mown stripes. */
const hills = (art: Art, base: number, height: number, bumps: number, seed: number, [stripe, main, rim]: Ramp) => {
  const top = skyline(base, height, bumps, 1, seed);
  for (let x = 0; x < art.width; x++) {
    const start = Math.round(top(x));
    for (let y = start; y < art.height; y++) art.dot(x, y, y < start + 2 ? rim : mod(x + (y - start) * 1.4, 64) < 32 ? main : stripe);
  }
};

export const grassland: Biome = {
  name: 'Windmill Hills',
  sky: ['#1fa8f0', '#3db8f5', '#5cc8f7', '#80d8f7', '#a8e6f2', '#d0f2e4', '#f3f8cf'],
  light: ['#ffe9a8', 0.06],
  dust: '#f7d58b',
  backdrop: [
    sun,
    clouds(0.02, 150, ['#b8e2fb', '#ffffff'], 4, 26, 3),
    peaks,
    strip(0.08, 84, (art) => hills(art, 50, 34, 6, 12, ['#6fd6b0', '#7fdfb8', '#a8efcb'])),
    strip(0.15, 72, (art) => {
      hills(art, 44, 30, 7, 31, ['#5fcf7f', '#74da86', '#a9efa0']);
      for (let i = 0; i < 18; i++) art.blob(hash(i, 5) * STRIP, 44 + hash(i, 5, 1) * 14, 8 + hash(i, 5, 2) * 7, 6 + hash(i, 5, 3) * 5, FAR_LEAF, i);
    }),
    strip(0.28, 46, (art) => hills(art, 32, 24, 8, 44, ['#4cc45e', '#62d166', '#a6ee78'])),
  ],
  ground: road({ verge: ['#1f8a5b', '#3fbf5a', '#93e05a'], road: ['#d99a55', '#f5c878', '#ffe3a3'], edge: '#0f4a4a', seed: 7 }),
  far: [{ art: oak(24, 3) }, { art: oak(30, 8) }, { art: lollipop(74, 2) }, { art: lollipop(60, 5) }, { art: fence, weight: 1.5 }, { art: (time) => sheep[Math.floor(time * 2) % 2], weight: 1.5 }],
  near: [{ art: flowers('#ff5f8f', 1) }, { art: flowers('#ffffff', 2) }, { art: flowers('#b07cff', 3) }, { art: bush(12), weight: 0.6 }],
  front: [{ art: draw(90, 34, (art) => art.blob(45, 34, 42, 28, ['#0f5c50', '#187a5a'], 9)), sink: 8 }],
  landmarks: [{ art: cottage }, { art: (time) => windmill[Math.floor(time * 10) % 12] }],
  air(view) {
    birds(view, 5, '#2d4a8a', 30);
    drift(view, { count: 10, colours: ['#ffffff', '#ffee7a'], vx: -9, vy: 4, depth: 0.7, sway: 5, size: 2 });
  },
};

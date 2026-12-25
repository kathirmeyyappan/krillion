import { air, live, mist, skyline, STRIP, strip, type Biome, type BiomeKind, type Live } from '../biome';
import { fan } from '../characters';
import { halo, motes } from '../light';
import { along, Art, clamp, draw, fbm, hash, lerp, mix, mod, noise, rgb, shade, tone, type Point, type Ramp } from '../pixels';
import { basalt, stroke, tree } from '../shapes';

interface Palette {
  sky: Ramp;
  smoke: Ramp;
  /** Cool crust to white hot. */
  lava: Ramp;
  haze: string;
  far: Ramp;
  mid: Ramp;
  near: Ramp;
  earth: Ramp;
  rim: string;
}

const PALETTES: Palette[] = [
  {
    sky: ['#140b1c', '#2a1024', '#561a2b', '#93302c', '#d3602f', '#f8a94f'],
    smoke: ['#170d1a', '#2b1822', '#4a2529', '#8a3b2c'],
    lava: ['#5a1420', '#a82a1c', '#ee5a1c', '#ffa030', '#ffe07a', '#fffbe0'],
    haze: '#c9502e',
    far: ['#5a2230', '#7a2f33', '#a04436'],
    mid: ['#25111f', '#3a1a27', '#56262d', '#7d3830'],
    near: ['#0f0914', '#1c0f1c', '#301a26', '#4d2a30'],
    earth: ['#0a0810', '#130d17', '#20151f', '#33212a', '#523640', '#8a6a68', '#cdb2a2'],
    rim: '#ffb060',
  },
  {
    sky: ['#050a1c', '#0a1534', '#122a55', '#1f4c78', '#3f8a9c', '#a4d8c0'],
    smoke: ['#080d1c', '#111d33', '#1d3650', '#3a6f86'],
    lava: ['#0f2a6a', '#1d55c4', '#2f9cff', '#6fdcff', '#c8fbff', '#ffffff'],
    haze: '#2f6f94',
    far: ['#1a3a5c', '#24506f', '#357086'],
    mid: ['#0a1730', '#112744', '#1b3c5a', '#2c5a72'],
    near: ['#050914', '#0a1424', '#13243a', '#213c52'],
    earth: ['#06080f', '#0b111d', '#142030', '#213446', '#365466', '#7d9a8c', '#e6e49a'],
    rim: '#9fe8ff',
  },
];

function make(look: number): Biome {
  const palette = PALETTES[look];
  const hot = palette.lava.map(rgb);
  const lava = (heat: number) => `#${along(hot, heat).map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
  const bright = palette.lava[3];

  function sky(width: number, height: number, ground: number) {
    const colours = palette.sky.map(rgb);
    const [dark, lit] = [rgb(palette.smoke[0]), rgb(palette.lava[2])];
    return new Art(width, height).paint((x, y) => {
      let colour = along(colours, (y / ground) ** 1.25);
      const smoke = clamp((fbm(x / 110, y / 30 + 4, 9999, 8, 5) - 0.42) * 4) * clamp(1.25 - y / (ground * 0.75));
      const below = clamp((fbm(x / 110, (y + 7) / 30 + 4, 9999, 8, 5) - 0.42) * 4);
      colour = mix(colour, mix(dark, lit, clamp((smoke - below) * 1.1 + (y / ground) * 0.25)), smoke * 0.85);
      return [...colour, 1];
    }, 26);
  }

  const range = strip(0.04, 120, { ramp: palette.far, rim: palette.rim, haze: [palette.haze, 0.15, 0.85] }, (art) => {
    const top = skyline(112, 40, 6, 5);
    for (let x = 0; x < STRIP; x++) {
      const cone = Math.max(...[[130, 84], [470, 62], [800, 96]].map(([at, tall]) => tall * Math.exp(-Math.abs(x - at) / 46) - (Math.abs(x - at) < 7 ? 8 : 0)));
      for (let y = Math.round(top(x) - cone); y < 120; y++) art.dot(x, y, tone(0.2 + fbm(x / 10, y / 24, 96, 3) * 0.7));
    }
  });

  // The great cone: half its width at a height, then rock, then lava that loops.
  const [wide, tall] = [430, 176];
  const half = (y: number) => 19 + (y / tall) ** 1.55 * 190;
  const cone = shade(
    draw(wide, tall, (art) => {
      for (let y = 0; y < tall; y++) {
        for (let x = -half(y); x < half(y); x++) {
          if (y < 7 - Math.abs(x) * 0.25 + noise(x / 4, 2, 99, 3) * 4) continue;
          const across = x / half(y);
          const gully = noise(across * 13 + 40, y / 60, 999, 5) * 0.6 + noise(across * 34 + 80, y / 30, 999, 6) * 0.35;
          art.dot(wide / 2 + x, y, tone(0.12 + gully * 0.75 + across * 0.22 - (y / tall) * 0.1));
        }
      }
    }),
    { ramp: palette.mid, rim: palette.rim, haze: [palette.haze, 0, 0.62] },
  );
  const FLOWS = 14;
  const streams = Array.from({ length: FLOWS }, (_, frame) =>
    draw(wide, tall, (art) => {
      [[-0.55, 0.9, 5], [-0.12, 1, 8], [0.22, 0.72, 5], [0.62, 0.95, 6]].forEach(([lane, reach, thick], i) => {
        for (let y = 4; y < tall * reach; y++) {
          const at = lane * (0.45 + 0.55 * (y / tall)) + (noise(y / 17, i, 999, 11) - 0.5) * 0.22;
          const width = thick * (0.35 + noise(y / 9, i, 999, 12) * 0.9) * (1 - (y / tall / reach) ** 4);
          for (let w = -width / 2; w < width / 2; w++) {
            const flow = noise(y / 7 - (frame / FLOWS) * 8 + 800, i * 9 + w * 0.4, 8, 13);
            art.dot(wide / 2 + at * half(y) + w, y, lava(clamp(0.95 - (y / tall) * 0.5 + (flow - 0.5) * 0.7 - Math.abs(w / width) * 0.4)));
          }
        }
      });
    }),
  );
  const puffs = [16, 24, 34, 46].map((size, i) =>
    shade(
      draw(size * 2 + 8, size * 2 + 8, (art) => {
        const middle = size + 4;
        for (let y = -size; y <= size; y++) {
          for (let x = -size; x <= size; x++) {
            const reach = Math.hypot(x, y) / size + (fbm(x / 9 + 50, y / 9 + 50, 999, i + 20) - 0.5) * 0.7;
            if (reach < 0.85) art.dot(middle + x, middle + y, tone(0.42 + (y / size) * (0.75 - i * 0.2) + (fbm(x / 6 + 90, y / 6, 999, i + 30) - 0.5) * 0.7));
          }
        }
      }),
      { ramp: palette.smoke },
    ),
  );

  const volcano: Live = ({ ctx, width, ground, into, time, snap }) => {
    const x = snap(width * 0.6 - (into - 1.5) * 36);
    const top = ground - tall + 6;
    const cycle = time % 8;
    const blast = cycle < 3 ? Math.sin((cycle / 3) * Math.PI) ** 0.6 : 0;
    halo(ctx, x, top + 6, 110, palette.lava[2], 0.55 + blast * 0.45);
    for (let i = 0; i < 26; i++) {
      const age = mod(time * 0.07 + i / 26, 1);
      const puff = puffs[Math.min(3, Math.floor(age * 4.6))].canvas;
      const [dx, dy] = [-(age ** 1.7) * 210 + Math.sin(i * 2.4) * 14 * (0.4 + age), -(age ** 0.75) * 118];
      ctx.globalAlpha = Math.min(1, (1 - age) * 2.4) * 0.92;
      ctx.drawImage(puff, Math.round(x + dx - puff.width / 2), Math.round(top + dy - puff.height / 2 + 4));
    }
    ctx.globalAlpha = 1;
    const spark = Math.floor(time * 9);
    if (hash(Math.floor(spark / 9), look) > 0.55 && spark % 9 < 2) {
      let [bx, by] = [x - 20 - hash(spark, 1) * 60, top - 92];
      halo(ctx, bx, by + 20, 90, '#c9b8ff', 0.6);
      ctx.fillStyle = '#f4ecff';
      for (let i = 0; i < 9; i++) {
        const next = bx + (hash(spark, i) - 0.5) * 22;
        for (let step = 0; step < 8; step++) ctx.fillRect(Math.round(lerp(bx, next, step / 8)), Math.round(by + step), 1, 1);
        [bx, by] = [next, by + 8];
      }
    }
    ctx.drawImage(cone.canvas, x - wide / 2, top);
    ctx.drawImage(streams[Math.floor(time * 8) % FLOWS].canvas, x - wide / 2, top);
    if (blast) {
      for (let i = 0; i < 90; i++) {
        const age = mod(time * 0.55 + hash(i, 3), 1);
        const [vx, vy] = [(hash(i, 4) - 0.5) * 150, 70 + hash(i, 5) * 105];
        const y = top + 8 - (vy * age * 1.5 - 170 * age * age) * (0.4 + blast * 0.6);
        ctx.fillStyle = palette.lava[age < 0.25 ? 5 : age < 0.5 ? 4 : age < 0.75 ? 3 : 2];
        const size = i % 5 ? 1 : 3;
        ctx.fillRect(Math.round(x + vx * age), Math.round(y), size, size + (age < 0.3 ? 2 : 0));
      }
      halo(ctx, x, top - 8, 46, palette.lava[4], blast * 0.8);
    }
  };

  // Black cliffs with lava pouring off them.
  const cliffTop = (x: number) => 96 - Math.round(noise(x / 64, 0, 15, 41) * 4) * 14 + noise(x / 7, 0, 137, 42) * 5;
  const falls = [90, 330, 610, 820];
  const cliffs = strip(0.22, 140, { ramp: palette.mid, rim: palette.rim, haze: [palette.haze, 0, 0.5] }, (art) => {
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(cliffTop(x)); y < 140; y++) art.dot(x, y, tone(0.1 + noise(x / 4, y / 34, 240, 43) * 0.55 + noise(x / 11, y / 6, 87, 44) * 0.3));
    for (const at of [210, 500, 720]) {
      for (let rib = 0; rib < 7; rib++) stroke(art, [at + rib * 13, 134], -1.75 - rib * 0.03, 58 - Math.abs(rib - 3) * 7, 4, 1, 1.9, 1, rib);
      stroke(art, [at - 14, 90], -0.25, 116, 5, 3, 0.55, 1, 3);
    }
    for (const at of falls) {
      for (let w = -6; w <= 6; w++) for (let y = Math.round(cliffTop(at + w)); y < 140; y++) if (Math.abs(w) < 3 + noise(y / 8, w, 99, at) * 4) art.dot(at + w, y, lava(0.9 - Math.abs(w) * 0.09 + (noise(w * 0.9 + 40, y / 14, 99, 45) - 0.5) * 0.5));
    }
  });
  const pouring: Live = ({ ctx, width, ground, scroll, time }) => {
    for (const at of falls) {
      const x = Math.round(mod(at - scroll * 0.22, STRIP));
      if (x > width + 40) continue;
      const top = ground - 140 + cliffTop(at);
      for (let i = 0; i < 12; i++) {
        const y = top + mod(hash(i, at) * 90 + time * (50 + hash(i, 2) * 40), ground - top);
        ctx.fillStyle = palette.lava[i % 2 ? 5 : 4];
        ctx.fillRect(x - 4 + Math.round(hash(i, 3) * 8), Math.round(y), 1, 7);
      }
      halo(ctx, x, ground - 16, 46, palette.lava[2], 0.6 + Math.sin(time * 3 + at) * 0.1);
    }
  };

  // The river: a bright sheet with darker crust sliding over it.
  const sheet = (drift: number, crust: boolean) => {
    const art = new Art(STRIP, 38, true);
    for (let y = 0; y < 38; y++) {
      const near = 7 + y * 0.7;
      for (let x = 0; x < STRIP; x++) {
        const swirl = fbm(x / Math.round(near * 2), y / 3.2, Math.round(STRIP / Math.round(near * 2)), crust ? 52 : 51);
        if (!crust) art.dot(x, y, lava(0.35 + swirl * 0.75 - (y < 2 ? 0.3 : 0)));
        else if (swirl > 0.54) art.dot(x, y, swirl > 0.585 ? palette.near[swirl > 0.64 ? 2 : 1] : palette.lava[swirl > 0.56 ? 0 : 1]);
      }
    }
    return { depth: 0.72, art, wind: drift, drop: 4, shore: true };
  };
  const fish = draw(22, 16, (art) => {
    art.polygon([[7, 8], [1, 2], [2, 8], [1, 14]], palette.lava[2]).disc(12, 8, 7, 5, palette.lava[2]).disc(13, 7, 5, 3, palette.lava[3]);
    art.polygon([[8, 4], [12, 0], [14, 4]], palette.lava[1]).disc(15, 6, 2, 2, '#ffffff').dot(16, 6, palette.near[0]).rect(16, 10, 3, 1, palette.near[0]).outline(palette.near[0]);
  });
  /** Things that live in the lava, or at least visit it. */
  const river: Live = ({ ctx, width, ground, scroll, time }) => {
    for (let i = 0; i < 9; i++) {
      const x = Math.round(mod(hash(i, 61) * STRIP - scroll * 0.72 - time * 8, STRIP));
      if (x > width + 40) continue;
      const y = ground - 12 - Math.round(hash(i, 62) * 12);
      const t = mod(time * (0.22 + hash(i, 63) * 0.1) + hash(i, 64), 1);
      if (i % 3 === 0) {
        const jump = (t - 0.75) * 4;
        if (jump < 0) continue;
        const [fx, fy] = [x + jump * 46, y + 6 - Math.sin(jump * Math.PI) * 38];
        halo(ctx, fx, fy, 18, bright, 0.7);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.translate(Math.round(fx), Math.round(fy));
        ctx.rotate(Math.round((jump - 0.5) * 8) * 0.25);
        ctx.drawImage(fish.canvas, -11, -8);
        ctx.restore();
      } else if (t < 0.55) {
        const size = Math.round(Math.sin((t / 0.55) * Math.PI * 0.5) * 5);
        ctx.fillStyle = palette.lava[4];
        ctx.fillRect(x - size, y - size + 1, size * 2, size);
        ctx.fillRect(x - size + 1, y - size, size * 2 - 2, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - size + 2, y - size + 2, 1, 1);
      } else if (t < 0.65) {
        ctx.fillStyle = palette.lava[5];
        for (const dx of [-6, -2, 3, 7]) ctx.fillRect(x + dx, Math.round(y - (t - 0.55) * 110 + Math.abs(dx)), 1, 2);
      }
    }
  };
  const glow: Live = ({ ctx, width, ground, time }) => {
    for (let x = 0; x < width + 90; x += 90) halo(ctx, x, ground - 14, 80, palette.lava[1], 0.5 + Math.sin(time * 1.3 + x) * 0.08);
  };

  const pillars = strip(0.5, 210, { ramp: palette.near, rim: palette.rim, haze: [palette.haze, 0, 0.22] }, (art) => {
    [[60, 9, 150], [380, 6, 92], [660, 12, 185]].forEach(([at, count, high], i) => basalt(art, at, 212, count, high, i + 5));
    [[250, 120], [540, 90], [880, 128]].forEach(([at, high], i) => tree(art, at, 208, high, i + 30, 0.6, 0));
    for (let i = 0; i < 90; i++) {
      const [x, y] = [hash(i, 71) * STRIP, 60 + hash(i, 72) * 140];
      if (art.solid(x, y) && !art.solid(x, y - 2)) art.rect(x, y - 1, 2, 1, lava(0.55 + hash(i, 73) * 0.3));
    }
  });

  const bank = strip(1, 78, { ramp: palette.earth, rim: palette.rim, sun: [0, -1] }, (art) => {
    const line = 32;
    for (let i = 0; i < 13; i++) basalt(art, hash(i, 81) * STRIP, line + 4, 2 + Math.floor(hash(i, 82) * 4), 6 + hash(i, 83) * 20, i + 90, 0.62);
    const lip = (x: number) => line + 4 + noise(x / 9, 0, 107, 5) * 6;
    for (let x = 0; x < STRIP; x++) {
      for (let y = line; y < 78; y++) {
        const depth = y - lip(x);
        const rock = fbm(x / 20, y / 8, 48, 7);
        const crack = Math.abs(noise(x / 24, y / 13, 40, 9) - 0.5) + Math.abs(noise(x / 7, y / 6, 137, 10) - 0.5) * 0.12;
        if (depth > 3 && crack < 0.032) art.dot(x, y, lava(clamp(0.8 - depth * 0.022)));
        else art.dot(x, y, tone(depth < 0 ? 0.52 + rock * 0.45 : clamp(0.42 - depth * 0.015) * (0.5 + rock)));
      }
    }
    for (let i = 0; i < 70; i++) {
      const [x, size] = [hash(i, 85) * STRIP, 1 + hash(i, 86) * 3];
      art.rect(x, line - size + 1, size * 2, size, tone(0.4)).rect(x + 1, line - size, size, 1, tone(0.75));
    }
  }, { drop: 46 });

  const teeth = strip(1.5, 78, { ramp: palette.near.slice(0, 2), rim: palette.lava[0] }, (art) => {
    for (let i = 0; i < 9; i++) if (hash(i, 91) > 0.25) basalt(art, (i + hash(i, 92) * 0.7) * (STRIP / 9), 80, 3 + Math.floor(hash(i, 93) * 5), 26 + hash(i, 94) * 30, i + 120);
  }, { drop: 46 });

  /** Ash comes down in slow, swaying flakes, some of it close to the camera. */
  const ash: Live = ({ ctx, width, height, scroll, time }) => {
    for (let i = 0; i < 90; i++) {
      const close = i % 9 === 0;
      const pace = close ? 1.7 : 0.6 + hash(i, 1) * 0.5;
      const x = mod(hash(i, 2) * width * 2 - scroll * pace - time * 9 * pace + Math.sin(time * pace + i) * 9, width + 10) - 5;
      const y = mod(hash(i, 3) * height + time * 17 * pace, height + 6) - 3;
      ctx.globalAlpha = close ? 0.75 : 0.5;
      ctx.fillStyle = palette.earth[close ? 6 : 5];
      ctx.fillRect(Math.round(x), Math.round(y), close ? 2 : 1, close ? 2 : 1);
    }
    ctx.globalAlpha = 1;
  };

  return {
    name: look ? 'Bluefire Crater' : 'Mount Grumble',
    sky,
    rim: palette.rim,
    idle: fan,
    layers: [
      range,
      live(0.1, volcano),
      mist(0.12, 70, rgb(palette.haze), 0.55, 23, 5),
      cliffs,
      live(0.22, pouring),
      mist(0.3, 70, rgb(palette.haze), 0.4, 25, 9),
      pillars,
      sheet(5, false),
      sheet(9, true),
      live(0.73, river),
      air(0.74, glow),
      bank,
      air(1.1, ash),
      air(1.2, motes(22, palette.lava[3], 1, 0.9, 26)),
      air(1.3, motes(6, palette.lava[2], 2, 1.3, 34)),
      teeth,
    ],
  };
}

export const volcano: BiomeKind = { contrast: ['#7df0ff', '#ffb03a'], make };

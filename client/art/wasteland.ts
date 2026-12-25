import { WASTELAND } from '../src/world/biomes/palettes';
import { along, clamp, fbm, hash, mix, noise, rgb, tone, type Point } from '../src/world/pixels';
import { boulder, grass, sag, soil, stroke } from '../src/world/shapes';
import { long, mist, prop, sky, skyline, STRIP, strip, tinted } from './layers';

const { sky: dust, far, mid, near, earth, rust, haze, rim } = WASTELAND;

/** A pale sun behind a wall of dust. */
const heavens = () => {
  const colours = dust.map(rgb);
  const [sx, sy] = [1000, 520];
  return sky([sx, sy], (x, y) => {
    const away = Math.hypot(x - sx, y - sy);
    const storm = fbm(x / 260, y / 70, 9999, 8, 6);
    const colour = mix(along(colours, clamp((y - 130) / 600 + (storm - 0.5) * 0.45)), rgb('#fff0be'), clamp(1 - away / 300) ** 2 * 0.65);
    return away < 46 ? mix(rgb('#fffbe4'), rgb('#ffe9ae'), away / 46) : colour;
  });
};

/** What is left of a city. */
const ruins = () =>
  strip(0.04, 230, { ramp: far, rim, haze: [haze, 0.3, 0.92] }, (art) => {
    for (let i = 0; i < 40; i++) {
      const cluster = noise(i / 4.4, 0, 9, 3);
      const [x, wide] = [i * 48 + hash(i, 1) * 20, 22 + hash(i, 2) * 24];
      const tall = 24 + clamp(cluster - 0.3) * 260 * (0.4 + hash(i, 3) * 0.8);
      const slant = (hash(i, 4) - 0.5) * 1.6;
      for (let dx = 0; dx < wide; dx++) {
        const top = tall + dx * slant - noise(dx / 5, i, 99, 7) * 26;
        for (let y = 0; y < top; y++) {
          const hole = y % 9 > 2 && dx % 6 > 1 && noise(dx / 9 + 30, y / 16, 99, i) > 0.4;
          art.dot(x + dx, 230 - y, tone(hole ? 0.1 : 0.5 + (dx / wide) * 0.4));
        }
      }
      if (hash(i, 5) > 0.5) for (let j = 0; j < 4; j++) stroke(art, [x + wide * hash(j, i), 262 - tall], -Math.PI / 2 + (hash(j, i, 1) - 0.5) * 0.7, 8 + hash(j, i, 2) * 16, 1, 1, 0.5, 0.3, j);
    }
  });

/** A motorway on tall legs that stops in mid-air. */
const flyover = () =>
  prop(0.14, 3, [900, 260], { ramp: mid, rim, haze: [haze, 0.05, 0.6] }, (art) => {
    const deck = (from: number, to: number, y: number, tilt = 0) => {
      for (let x = from; x < to; x++) {
        const at = y + (x - from) * tilt;
        const chewed = Math.min(x - from, to - x) < 14 ? noise(x / 3, y, 999, 5) * 15 : 0;
        for (let dy = chewed * 0.4; dy < 20 - chewed * 0.6; dy++) art.dot(x, at + dy, tone(dy < 3 ? 0.95 : dy < 12 ? 0.5 + noise(x / 12, dy / 4, 999, 6) * 0.25 : 0.25));
        if ((x - from) % 5 < 4) art.rect(x, at - 6, 1, 1, tone(0.6));
        if ((x - from) % 20 === 0) art.rect(x, at - 6, 2, 6, tone(0.6));
      }
    };
    const pier = (x: number, top: number, wide = 17) => {
      for (let y = top; y < 260; y++) for (let dx = 0; dx < wide; dx++) art.dot(x + dx, y, tone(0.28 + (dx / wide) * 0.55 + (noise(dx / 5, y / 24, 999, x) - 0.5) * 0.35));
      art.polygon([[x - 20, top], [x + wide + 20, top], [x + wide, top + 16], [x, top + 16]], tone(0.6)).rect(x - 20, top, wide + 40, 2, tone(0.9));
    };
    const rebar = (x: number, y: number, way: number) => {
      for (let i = 0; i < 6; i++) stroke(art, [x, y + 4 + i * 2], way > 0 ? 0.1 : Math.PI - 0.1, 14 + hash(i, x) * 26, 1, 1, way * (0.8 + hash(i, x, 1) * 1.4), 0.35, i);
    };
    pier(70, 70);
    pier(250, 70);
    pier(430, 70);
    deck(0, 500, 50);
    rebar(498, 50, 1);
    // One slab came down, and leans where it fell.
    deck(506, 668, 74, 1.06);
    pier(690, 70);
    pier(850, 70);
    deck(640, 900, 50);
    rebar(642, 50, -1);
    for (let i = 0; i < 14; i++) boulder(art, 520 + hash(i, 1) * 190, 252 - hash(i, 3) * 8, 8 + hash(i, 2) * 18, 5 + hash(i, 4) * 9, i, 0.6);
    for (let i = 0; i < 15; i++) stroke(art, [hash(i, 5) * 480, 72], Math.PI / 2, 8 + hash(i, 6) * 32, 1, 1, 0.2, 0.3, i);
  }, { drop: -18 });

const flats = () =>
  strip(0.17, 60, { ramp: mid, rim, haze: [haze, 0.1, 0.5] }, (art) => {
    const top = skyline(44, 26, 7, 12);
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(top(x)); y < 60; y++) art.dot(x, y, tone(0.72 + (noise(x / 40, y / 3, 48, 4) - 0.5) * 0.5 - (y - top(x)) * 0.006));
  });

/** Dead power lines, walking off to nowhere. */
const pylons = () =>
  strip(0.28, 300, { ramp: near, rim, haze: [haze, 0.05, 0.38] }, (art) => {
    const at: [x: number, tall: number, lean: number][] = [[260, 236, 0.02], [900, 220, -0.03], [1540, 232, 0.09]];
    const arm = ([x, tall, lean]: (typeof at)[number], up: number, out: number): Point => [x + lean * tall * up + out, 292 - tall * up];
    for (const pylon of at) {
      const half = (up: number) => 25 * (1 - up) ** 1.5 + 4;
      for (let up = 0; up < 1; up += 0.09) {
        const next = Math.min(1, up + 0.09);
        for (const side of [-1, 1]) art.line(...arm(pylon, up, side * half(up)), ...arm(pylon, next, side * half(next)), tone(0.4), 2).line(...arm(pylon, up, side * half(up)), ...arm(pylon, next, -side * half(next)), tone(0.3));
      }
      for (const [up, out] of [[0.72, 40], [0.86, 30]]) {
        art.line(...arm(pylon, up, -out), ...arm(pylon, up, out), tone(0.45), 2);
        for (const side of [-1, 1]) art.line(...arm(pylon, up, side * out), ...arm(pylon, up + 0.06, side * 4), tone(0.35)).rect(arm(pylon, up, side * out)[0], arm(pylon, up, 0)[1], 2, 8, tone(0.6));
      }
    }
    // The wire past the last one has come down.
    for (const [up, out, dip] of [[0.72, 40, 60], [0.86, 30, 48], [0.72, -40, 66]]) {
      const ends = at.map((pylon) => arm(pylon, up, out));
      sag([ends[0][0], ends[0][1] + 8], [ends[1][0], ends[1][1] + 8], dip, (x, y) => art.dot(x, y, tone(0.3)));
      sag([ends[1][0], ends[1][1] + 8], [ends[2][0], ends[2][1] + 8], dip, (x, y) => art.dot(x, y, tone(0.3)));
    }
    for (let x = 0; x < STRIP; x++) for (let y = Math.round(286 - fbm(x / 120, 0, 16, 5) * 22); y < 300; y++) art.dot(x, y, tone(0.62 + noise(x / 20, y / 3, 96, 6) * 0.25));
  }, { drop: 6 });

const wrecks = () =>
  strip(0.55, 100, { ramp: near, rim, haze: [haze, 0, 0.16] }, (art) => {
    const width = long(0.55);
    const top = (x: number) => 82 - fbm(x / 99, 0, 12, 12, 4) ** 1.5 * 46;
    tinted(art, { ramp: rust, rim }, (metal) => {
      const [x, y] = [830, top(830) + 6];
      metal.polygon([[x - 52, y - 12], [x - 46, y - 25], [x - 28, y - 28], [x - 15, y - 43], [x + 17, y - 45], [x + 30, y - 28], [x + 54, y - 23], [x + 58, y - 8], [x + 56, y + 8], [x - 52, y + 8]], tone(0.55));
      metal.polygon([[x - 21, y - 28], [x - 12, y - 39], [x - 1, y - 40], [x - 1, y - 28]], tone(0.02)).polygon([[x + 4, y - 40], [x + 15, y - 41], [x + 24, y - 28], [x + 4, y - 28]], tone(0.02));
      metal.line(x + 1, y - 40, x + 1, y - 4, tone(0.2)).line(x - 50, y - 18, x + 54, y - 15, tone(0.85)).rect(x + 10, y - 22, 6, 2, tone(0.15));
      for (const dx of [-32, 36]) metal.disc(x + dx, y - 3, 12, 12, tone(0.04)).disc(x + dx, y - 1, 7, 7, tone(0.3));
      for (let i = 0; i < 130; i++) metal.solid(Math.round(x - 52 + hash(i, 1) * 108), Math.round(y - 42 + hash(i, 2) * 48)) && metal.rect(x - 52 + hash(i, 1) * 108, y - 42 + hash(i, 2) * 48, 3, 2, tone(0.25 + hash(i, 3) * 0.6));
    });
    tinted(art, { ramp: near, rim }, (sand) => {
      for (let x = 0; x < width; x++) for (let y = Math.round(top(x)); y < 100; y++) sand.dot(x, y, tone(0.74 + (noise(x / 26, y / 3, 9999, 9) - 0.5) * 0.4 - (y - top(x)) * 0.007));
      for (let i = 0; i < 16; i++) grass(sand, 340 + hash(i, 4) * 800, 352 + hash(i, 4) * 800, (x) => top(x) + 2, 17, i, [0.1, 0.6], 1.2);
    });
  }, { drop: 6 });

/** Cracked mud, baked hard. */
const road = () => {
  const [up, down] = [30, 170];
  return strip(1, up + down, { ramp: earth, rim: '#ffeebc', sun: [0, -1] }, (art) => {
    const width = long(1);
    for (let i = 0; i < 22; i++) grass(art, hash(i, 1) * width, hash(i, 1) * width + 14, () => up + 2, 20, i, [0.25, 0.8], 0.9);
    soil(art, up, 13, 0.82, 0.8);
    for (let i = 0; i < 46; i++) {
      const x = hash(i, 2) * width;
      stroke(art, [x, up + 2], Math.PI / 2 + (hash(i, 3) - 0.5) * 0.9, 6 + hash(i, 4) ** 2 * 26, 2, 1, (hash(i, 5) - 0.5) * 2, 0.2, i);
    }
    for (let i = 0; i < 70; i++) boulder(art, hash(i, 6) * width, up + 30 + hash(i, 7) * 120, 3 + hash(i, 8) * 8, 2 + hash(i, 9) * 5, i, 0.35);
  }, { drop: down });
};

/** A ball of dry twigs, turning. */
const tumbleweed = () =>
  prop(0, 0, [30, 30 * 6], { ramp: near, rim }, (art) => {
    for (let frame = 0; frame < 6; frame++) {
      for (let i = 0; i < 15; i++) {
        const angle = (i / 15) * Math.PI * 2 + (frame / 6) * Math.PI * 0.42;
        stroke(art, [15 + Math.cos(angle) * 3, 30 * frame + 15 + Math.sin(angle) * 3], angle, 15, 1, 1, 2.4, 0.5 + hash(i, 2) * 0.5, i);
      }
    }
  });

export const wasteland = () => ({
  sky: heavens(),
  ruins: ruins(),
  storm: mist(0.08, 190, rgb(haze), 0.75, 3, 16),
  flyover: flyover(),
  flats: flats(),
  pylons: pylons(),
  haze: mist(0.35, 120, rgb('#e0bf7c'), 0.5, 5, 40),
  wrecks: wrecks(),
  road: road(),
  tumbleweed: tumbleweed(),
});

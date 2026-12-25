import { Art, clamp, fbm, hash, lerp, noise, tone, type Point } from './pixels';

/** A bending, tapering stroke, lighter on the right. Returns where it ends and its direction there. */
export function stroke(art: Art, [x, y]: Point, angle: number, length: number, thick: number, thin: number, curl: number, light: number, seed = 1) {
  for (let i = 0; i < length; i++) {
    const t = i / length;
    const width = Math.max(1, lerp(thick, thin, t ** 0.8) + (noise(i / (4 + thick / 3), 0, 999, seed) - 0.5) * thick * 0.25);
    for (let w = 0; w < width; w++) {
      const across = w / width;
      const bark = noise(across * 5 + seed, i / 9, 999, seed) * 0.3 + (thick > 24 ? (noise((across * thick) / 4 + 60, i / 30, 999, seed + 1) - 0.5) * 0.7 : 0);
      art.dot(x - width / 2 + w, y, tone(light * (0.35 + across * 0.55 + bark)));
      if (width > 3) art.dot(x - width / 2 + w, y + 1, tone(light * (0.35 + across * 0.55 + bark)));
    }
    x += Math.cos(angle);
    y += Math.sin(angle);
    angle += (curl / length) * (0.4 + t * 1.2);
  }
  return { end: [x, y] as Point, angle };
}

/** A clump of leaves made of small dabs, dark underneath and bright where the light lands. */
export function foliage(art: Art, cx: number, cy: number, rx: number, ry: number, seed: number, [low, high]: Point = [0.05, 1], leaf = 3) {
  const dabs = Array.from({ length: Math.round((rx * ry * 2.6) / leaf) }, (_, i) => {
    const angle = hash(i, seed) * Math.PI * 2;
    const reach = Math.sqrt(hash(i, seed, 1)) * (1 + hash(Math.floor(angle * 3), seed, 2) * 0.22);
    const [dx, dy] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
    const clump = noise(dx * 2.4 + 9, dy * 2.4 + 9, 99, seed) - 0.5;
    return { x: cx + dx * rx, y: cy + dy * ry, light: 0.42 + dx * 0.2 - dy * 0.38 + clump * 0.75, slant: hash(i, seed, 3) };
  }).sort((a, b) => a.light - b.light);
  art.disc(cx, cy, rx * 0.86, ry * 0.86, tone(low));
  for (const { x, y, light, slant } of dabs) {
    const colour = tone(lerp(low, high, clamp(light)));
    if (slant < 0.34) art.rect(x, y, leaf, 1, colour).rect(x + 1, y + 1, leaf - 2, 1, colour);
    else if (slant < 0.67) art.rect(x, y, leaf - 1, 2, colour);
    else art.rect(x, y, leaf, 1, colour).rect(x + 1, y - 1, leaf - 2, 1, colour);
  }
}

/** An old twisted tree. Its leaves can go on a picture of their own, to get other colours. */
export function tree(art: Art, x: number, floor: number, tall: number, seed: number, light = 0.5, leaves = 1, crown = art) {
  const lean = (hash(seed, 1) - 0.5) * 0.5;
  const thick = tall * 0.09;
  const trunk = stroke(art, [x, floor], -Math.PI / 2 - lean, tall * 0.55, thick, thick * 0.55, lean * 2.4, light, seed);
  // Roots that fan out into the ground, along the same bend as the trunk.
  const [length, flare] = [tall * 0.55, tall * 0.24];
  let [cx, cy, angle] = [x, floor, -Math.PI / 2 - lean];
  for (let i = 0; i < flare; i++) {
    const spread = (1 - i / flare) ** 3.2;
    const wide = lerp(thick, thick * 0.55, (i / length) ** 0.8);
    const half = wide / 2 + thick * 1.25 * spread;
    for (let dx = -half; dx <= half; dx++) {
      const across = (dx / half + 1) / 2;
      const gap = Math.abs(dx) - wide * 0.45 > (half - wide * 0.45) * (0.35 + noise(across * 5 + 20, 0, 99, seed + 5) * 1.3);
      if (!gap) art.dot(cx + dx, cy, tone(light * (0.35 + across * 0.55 + noise(across * 5 + seed, cy / 9, 999, seed) * 0.3 + (noise((across * thick) / 4 + 60, i / 30, 999, seed + 1) - 0.5) * 0.7)));
    }
    cx += Math.cos(angle);
    cy += Math.sin(angle);
    angle += ((lean * 2.4) / length) * (0.4 + (i / length) * 1.2);
  }
  const tips: { at: Point; size: number }[] = [];
  const grow = (from: Point, angle: number, length: number, width: number, depth: number, key: number) => {
    const { end, angle: out } = stroke(art, from, angle, length, width, Math.max(1, width * 0.5), (hash(key, seed) - 0.5) * 1.8, light, key);
    if (depth === 0) return void tips.push({ at: end, size: length });
    if (depth === 1) tips.push({ at: end, size: length * 0.8 });
    for (const side of [-1, 1]) grow(end, out + side * (0.35 + hash(key, side + 5, seed) * 0.5), length * (0.62 + hash(key, side + 9) * 0.2), width * 0.55, depth - 1, key * 3 + side + 40);
  };
  for (const side of [-1, 0, 1]) grow(trunk.end, trunk.angle + side * 0.75, tall * 0.2, thick * 0.5, 2, seed * 7 + side + 3);
  if (!leaves) return;
  tips.sort((a, b) => b.at[1] - a.at[1]);
  tips.forEach(({ at, size }, i) => foliage(crown, at[0], at[1], size * 1.4 * leaves + 5, size * 0.62 * leaves + 3, seed + i * 13, [light * 0.1, light * 1.7]));
}

/** Blades growing from a line, darker at the root. */
export function grass(art: Art, from: number, to: number, floor: (x: number) => number, tall: number, seed: number, [low, high]: Point, density = 1.4) {
  for (let i = 0; i < (to - from) * density; i++) {
    const x = from + hash(i, seed) * (to - from);
    const patch = noise(x / 14, 0, Math.round(art.width / 14), seed);
    const length = tall * (0.25 + patch * 0.6 + hash(i, seed, 1) * 0.35);
    const bend = (hash(i, seed, 2) - 0.35) * length * 0.7;
    const y = floor(x);
    for (let j = 0; j < length; j++) {
      const t = j / length;
      art.dot(x + bend * t * t, y - j, tone(lerp(low, high, t * (0.6 + hash(i, seed, 3) * 0.5))));
    }
  }
}

/** A curling fern frond with leaflets. */
export function fern(art: Art, [x, y]: Point, angle: number, length: number, curl: number, light: number) {
  for (let i = 0; i < length; i++) {
    const t = i / length;
    art.dot(x, y, tone(light));
    if (i % 3 === 0 && t > 0.12) {
      const leaf = Math.sin(t * Math.PI * 0.95 + 0.15) * length * 0.2;
      for (const side of [-1, 1]) {
        const out = angle + side * 1.15;
        art.line(x, y, x + Math.cos(out) * leaf, y + Math.sin(out) * leaf + leaf * 0.25, tone(light * (side * Math.cos(out) > 0 ? 1.15 : 0.8)));
      }
    }
    x += Math.cos(angle);
    y += Math.sin(angle);
    angle += (curl / length) * (0.3 + t * 1.5);
  }
}

/** A hanging vine with leaves. */
export function vine(art: Art, x: number, y: number, length: number, seed: number, light: number) {
  for (let i = 0; i < length; i++) {
    const at = x + Math.sin(i / 11 + seed) * 2;
    art.dot(at, y + i, tone(light * 0.7));
    if (i % 5 === seed % 5) {
      const side = i % 2 ? 1 : -1;
      art.rect(side > 0 ? at + 1 : at - 3, y + i, 3, 1, tone(light)).rect(side > 0 ? at + 1 : at - 2, y + i + 1, 2, 1, tone(light * 0.8));
    }
  }
}

/** A cluster of six-sided stone pillars, tallest in the middle. */
export function basalt(art: Art, x: number, floor: number, count: number, tall: number, seed: number, light = 0.6) {
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => hash(a, seed) - hash(b, seed));
  for (const i of order) {
    const wide = 7 + hash(i, seed, 1) * 6;
    const left = x + (i - count / 2) * 8.5;
    const middle = 1 - Math.abs((i + 0.5) / count - 0.5) * 1.5;
    const top = Math.round(floor - tall * (0.25 + middle * 0.55 + hash(i, seed, 2) * 0.3));
    for (let dx = 0; dx < wide; dx++) {
      const side = dx / wide < 0.3 ? 0.35 : dx / wide < 0.72 ? 0.7 : 1;
      for (let y = top; y < floor; y++) {
        const joint = (y + Math.floor(hash(i, seed, 3) * 20)) % 23 === 0 ? 0.3 : 0;
        art.dot(left + dx, y, tone(light * (side - joint) + (noise(dx / 2 + i * 9, y / 9, 999, seed) - 0.5) * 0.22));
      }
    }
    art.rect(left + 1, top - 1, wide - 2, 1, tone(light * 1.3)).rect(left, top, wide, 2, tone(light * 1.45));
  }
}

/** A mossless rock: a lit, lumpy ball. */
export function boulder(art: Art, cx: number, cy: number, rx: number, ry: number, seed: number, light = 0.6) {
  for (let y = -ry; y <= ry; y++) {
    for (let x = -rx * 1.1; x <= rx * 1.1; x++) {
      const [dx, dy] = [x / rx, y / ry];
      const lump = noise(dx * 2 + 9, dy * 2 + 9, 99, seed) - 0.5;
      if (Math.hypot(dx, dy) > 0.95 + lump * 0.3) continue;
      const facet = noise(dx * 3.2 + 20, dy * 3.2 + 20, 99, seed + 1) * 0.5 + noise((cx + x) / 5, (cy + y) / 5, 9999, seed + 2) * 0.25;
      const crack = Math.abs(noise(dx * 2.3 + 40, dy * 2.3 + 40, 99, seed + 3) - 0.5) < 0.025 ? 0.3 : 0;
      art.dot(cx + x, cy + y, tone(light * (0.55 + dx * 0.35 - dy * 0.5 + facet * 0.7 - crack)));
    }
  }
}

/** Courses of stone blocks wherever `inside` says, with the light from the right. */
export function masonry(art: Art, [left, top, right, bottom]: [number, number, number, number], inside: (x: number, y: number) => boolean, seed: number, light = 0.6, size: Point = [13, 7]) {
  for (let y = Math.floor(top); y < bottom; y++) {
    const course = Math.floor(y / size[1]);
    for (let x = Math.floor(left); x < right; x++) {
      if (!inside(x, y)) continue;
      const shifted = x + (course % 2) * (size[0] / 2) + 999 * size[0];
      const block = hash(course, shifted / size[0], seed);
      const mortar = y % size[1] === 0 || Math.floor(shifted) % size[0] === 0;
      const lit = y % size[1] === 1 ? 0.12 : 0;
      const across = (x - left) / (right - left);
      art.dot(x, y, tone(light * (0.5 + across * 0.45 + (block - 0.5) * 0.4 + lit - (mortar ? 0.35 : 0) + (noise(x / 9, y / 9, 9999, seed) - 0.5) * 0.4)));
    }
  }
}

const GLASS = ['#ffcf6e', '#ffb84d', '#ffe3a0'];
/** A small lit window with a cross in it. */
export function pane(art: Art, x: number, y: number, wide = 6, tall = 8, colours = GLASS) {
  art.rect(x - 1, y - 1, wide + 2, tall + 2, tone(0.05)).rect(x, y, wide, tall, colours[1]).rect(x, y, wide, Math.ceil(tall / 2), colours[0]).rect(x, y, 1, 1, colours[2]);
  art.rect(x + Math.floor(wide / 2), y, 1, tall, tone(0.05)).rect(x, y + Math.floor(tall / 2), wide, 1, tone(0.05));
}

/** A mountain with one face in the light, and snow down to `snow` of its height. */
export function mountain(art: Art, x: number, floor: number, half: number, tall: number, seed: number, { snow = 0.6, steep = 1.25, flat = 0 } = {}) {
  for (let y = 0; y < tall; y++) {
    const t = y / tall;
    const wide = flat * half + (1 - flat) * half * t ** steep;
    const ridge = (noise(y / 26, seed, 999, seed) - 0.5) * wide * 0.7 + (noise(y / 6, seed, 999, seed + 1) - 0.5) * 7;
    const [left, right] = [wide + noise(y / 9, 1, 999, seed) * 7, wide + noise(y / 9, 2, 999, seed) * 7];
    for (let dx = -left; dx <= right; dx++) {
      if (y < flat * 40 * noise(dx / 15 + 40, 0, 99, seed + 9)) continue;
      const side = dx > ridge ? 1 : -1;
      const spur = noise((dx * 1.5 - side * y * 0.75) / (10 + t * 26) + 200, y / 60, 9999, seed + 2);
      const lit = 0.5 + side * 0.2 + (spur - 0.5) * 0.75 + (noise((dx + 999) / 4, y / 4, 9999, seed + 3) - 0.5) * 0.12;
      const white = t < snow + (spur - 0.5) * 0.5 + (noise((dx + 999) / 5, y / 9, 9999, seed + 4) - 0.5) * 0.3;
      art.dot(x + dx, floor - tall + y, tone(white ? 0.5 + lit * 0.5 : lit * 0.5));
    }
  }
}

/** A fir with drooping boughs, wearing as much snow as `snow` says. */
export function fir(art: Art, x: number, floor: number, tall: number, seed: number, light = 0.4, snow = 0) {
  art.rect(x - tall * 0.02, floor - tall * 0.2, Math.max(2, tall * 0.04), tall * 0.2, tone(light * 0.4));
  const tiers = Math.round(6 + tall / 22);
  const fine = 1.6 + tall / 80;
  for (let i = tiers - 1; i >= 0; i--) {
    const t = (i + 1) / tiers;
    const [half, deep] = [tall * 0.24 * t ** 0.85 * (0.85 + hash(i, seed) * 0.3), tall * 0.17 * (0.5 + t * 0.6)];
    const top = floor - tall + tall * 0.86 * (i / tiers);
    for (let dx = -half; dx <= half; dx++) {
      const out = Math.abs(dx) / half;
      const from = top + deep * out * 0.8 + noise(dx / 3 + 50, i, 99, seed) * 3;
      const to = top + deep * (0.75 + out * 0.45) + (noise(dx / fine + 90, i, 999, seed + 1) - 0.4) * deep * 0.55;
      for (let y = from; y < to; y++) {
        const down = (y - from) / Math.max(1, to - from);
        const frost = down < snow * (0.75 + noise(dx / fine / 1.8 + 70, i, 999, seed + 2) * 0.6);
        art.dot(x + dx, y, tone(frost ? 0.72 + (dx / half) * 0.2 - down * 0.2 : light * (0.75 + (dx / half) * 0.45 - down * 0.45)));
      }
    }
  }
}

/** A thorn tree with a wide flat crown. */
export function acacia(art: Art, x: number, floor: number, tall: number, seed: number, light = 0.4) {
  const lean = (hash(seed, 1) - 0.5) * 0.5;
  const trunk = stroke(art, [x, floor], -Math.PI / 2 + lean, tall * 0.48, tall * 0.075, tall * 0.045, -lean * 1.6, light, seed);
  const tips: Point[] = [];
  for (let i = 0; i < 6; i++) {
    const out = (i / 5 - 0.5) * 2;
    const { end } = stroke(art, trunk.end, trunk.angle + out * 1.05, tall * (0.4 + Math.abs(out) * 0.24), tall * 0.032, 1, -out * 0.75, light, seed + i);
    tips.push(end);
    for (const side of [-1, 1]) stroke(art, [lerp(trunk.end[0], end[0], 0.6), lerp(trunk.end[1], end[1], 0.6)], -Math.PI / 2 + out * 0.45 + side * 0.3, tall * 0.16, 2, 1, 0, light, seed + i * 9 + side);
  }
  tips.forEach(([tx, ty], i) => {
    for (let j = 0; j < 3; j++) foliage(art, tx + (hash(i, j, seed) - 0.5) * tall * 0.3, ty - tall * 0.02 + hash(j, i, seed) * tall * 0.05, tall * 0.17, tall * 0.045 + 2, seed + i * 7 + j, [light * 0.15, light * 1.9], tall > 90 ? 3 : 2);
  });
}

/** Quiet ground under the road: a bright crust on dark layers. Its noise repeats every 2160 pixels, a lap, so laps join without a seam. */
export function soil(art: Art, up: number, seed: number, crust = 0.55, stripes = 0) {
  const lip = (x: number) => up + 5 + noise(x / 15, 0, 144, seed) * 9;
  for (let x = 0; x < art.width; x++) {
    for (let y = up; y < art.height; y++) {
      const depth = y - lip(x);
      const rock = fbm(x / 36, y / 12, 60, seed + 1, 5);
      const band = noise(3, (y + noise(x / 90, 0, 24, seed + 2) * 26) / 9, 99, seed + 3) - 0.5;
      art.dot(x, y, tone(depth < 0 ? crust - 0.22 + rock * 0.5 : clamp(0.42 - depth * 0.004, 0.16) * (0.45 + rock * 1.05 + band * stripes)));
    }
  }
}

/** A leaning palm. Its fronds and trunk are drawn by separate calls, so they can have their own colours. */
export function palm(art: Art, x: number, floor: number, tall: number, seed: number, part: 'trunk' | 'fronds', light = 0.6) {
  const lean = (hash(seed, 1) - 0.5) * 0.9;
  const canvas = part === 'trunk' ? art : new Art(1, 1);
  const { end } = stroke(canvas, [x, floor], -Math.PI / 2 + lean, tall * 0.86, tall * 0.06 + 2, tall * 0.035 + 1, -lean * 1.1, light, seed);
  if (part === 'trunk') return;
  const count = 11;
  for (const i of Array.from({ length: count }, (_, i) => i).sort((a, b) => hash(a, seed) - hash(b, seed))) {
    const out = (i / (count - 1) - 0.5) * 2;
    const length = tall * (0.42 + hash(i, seed, 2) * 0.12);
    let [fx, fy, angle] = [end[0], end[1], -Math.PI / 2 + out * 1.75];
    for (let j = 0; j < length; j++) {
      const t = j / length;
      const leaf = Math.sin(clamp(t * 1.05 + 0.08) * Math.PI) ** 0.7 * tall * 0.13;
      const shine = light * (0.75 + hash(i, seed, 3) * 0.5 - Math.abs(out) * 0.15);
      if (j % 2 === 0) art.line(fx, fy, fx + Math.cos(angle) * leaf * 0.45 - leaf * 0.1, fy + leaf * (0.75 + hash(i, j) * 0.4), tone(shine * (0.7 + hash(j, i, 1) * 0.35)));
      art.rect(fx, fy, 2, tall > 120 ? 2 : 1, tone(shine * 1.5));
      fx += Math.cos(angle);
      fy += Math.sin(angle);
      angle += ((Math.cos(angle) > 0 ? 1 : -1) * 2.1 * (0.4 + t)) / length;
    }
  }
  for (let i = 0; i < 4; i++) art.disc(end[0] + (i - 1.5) * tall * 0.025, end[1] + tall * 0.03 + (i % 2) * 2, tall * 0.02 + 1, tall * 0.022 + 1, tone(light * 0.35));
}

/** A tower of limestone rising out of the sea, undercut by the waves. Returns the height of its top at any x. */
export function karst(art: Art, x: number, floor: number, half: number, tall: number, seed: number, light = 0.75) {
  const top = (dx: number) => {
    const across = Math.abs(dx) / half;
    const shoulder = noise(dx / (half * 0.42) + 50, 0, 99, seed) * 0.5;
    return across > 1 ? 0 : tall * Math.min(1, (1 - across ** (2.6 + shoulder * 4)) * (0.78 + shoulder * 0.5));
  };
  for (let dx = -half; dx <= half; dx++) {
    const high = top(dx);
    const cut = 9 * (1 - Math.abs(dx) / half) + noise(dx / 6 + 90, 1, 99, seed) * 4;
    for (let y = 0; y < high; y++) {
      if (y > 1 && y < 7 && Math.abs(dx) > half - 7) continue;
      const streak = noise(dx / 5 + 90, y / 55, 999, seed + 1) * 0.6 + noise(dx / 2 + 90, y / 24, 999, seed + 2) * 0.25;
      const ledge = noise(dx / 26 + 40, y / 8, 999, seed + 3) * 0.3;
      art.dot(x + dx, floor - y, tone(light * (0.32 + (dx / half) * 0.28 + streak * 0.75 + ledge - (y < cut ? 0.35 : 0))));
    }
  }
  return top;
}

export interface Glass {
  dark: string;
  mid: string;
  light: string;
  edge: string;
}
/** A long six-sided crystal that glows. `at` is the middle of its foot. */
export function crystal(art: Art, [x, y]: Point, angle: number, length: number, wide: number, seed: number, { dark, mid, light, edge }: Glass) {
  const [ax, ay] = [Math.cos(angle), Math.sin(angle)];
  const [bx, by] = [-ay, ax];
  const right = bx > 0 ? 1 : -1;
  const at = (along: number, across: number): Point => [x + ax * along + bx * across * right, y + ay * along + by * across * right];
  const [half, tip] = [wide / 2, wide * (0.8 + hash(seed) * 0.5)];
  const split = half * (0.1 + hash(seed, 1) * 0.35);
  const peak = at(length, -half * 0.15);
  art.polygon([at(0, -half), at(length - tip, -half), peak, at(length - tip * 0.7, split), at(0, split)], mid);
  art.polygon([at(0, split), at(length - tip * 0.7, split), peak, at(length - tip * 0.95, half), at(0, half)], light);
  art.polygon([at(0, -half), at(length - tip, -half), at(length - tip * 0.85, -half * 0.55), at(0, -half * 0.55)], dark);
  for (let i = 0; i < 2 + length / 40; i++) {
    const [from, across] = [hash(i, seed, 2) * (length - tip) * 0.8, (hash(i, seed, 3) - 0.5) * wide * 0.8];
    art.line(...at(from, across), ...at(from + wide * 0.5 + hash(i, seed, 4) * length * 0.2, across), i % 2 ? light : edge);
  }
  art.line(...at(0, split), ...at(length - tip * 0.7, split), edge).line(...at(length - tip * 0.7, split), ...peak, edge).line(...at(length - tip * 0.95, half), ...peak, edge).line(...at(0, half), ...at(length - tip * 0.95, half), edge);
}

/** Stone teeth along an edge. `way` is 1 to grow down and -1 to grow up. */
export function dripstone(art: Art, x: number, base: number, wide: number, tall: number, seed: number, way: 1 | -1, light = 0.5) {
  for (let i = 0; i < tall; i++) {
    const t = i / tall;
    const half = (wide / 2) * ((1 - t) ** 1.7 * 0.8 + (1 - t) * 0.2) * (0.88 + noise(i / 7, 0, 999, seed) * 0.28) + 0.5;
    for (let dx = -half; dx <= half; dx++) {
      const across = dx / half;
      art.dot(x + dx, base + i * way, tone(light * (0.55 + across * 0.35 + (noise(across * 3 + 20, i / 30, 999, seed + 1) - 0.5) * 0.7 + (i % 11 < 2 ? 0.12 : 0) + t * 0.2)));
    }
  }
}

/** A sagging line between two points, calling back along the way. */
export function sag([x0, y0]: Point, [x1, y1]: Point, drop: number, each: (x: number, y: number) => void) {
  const steps = Math.round(Math.abs(x1 - x0));
  for (let i = 0; i <= steps; i++) each(lerp(x0, x1, i / steps), lerp(y0, y1, i / steps) + Math.sin((i / steps) * Math.PI) * drop);
}

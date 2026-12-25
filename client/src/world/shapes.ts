import { type Art, clamp, hash, lerp, noise, tone, type Point } from './pixels';

/** A bending, tapering stroke, lighter on the right. Returns where it ends and its direction there. */
export function stroke(art: Art, [x, y]: Point, angle: number, length: number, thick: number, thin: number, curl: number, light: number, seed = 1) {
  for (let i = 0; i < length; i++) {
    const t = i / length;
    const width = Math.max(1, lerp(thick, thin, t ** 0.8) + (noise(i / 5, 0, 999, seed) - 0.5) * thick * 0.25);
    for (let w = 0; w < width; w++) {
      const across = w / width;
      const bark = noise(across * 5 + seed, i / 9, 999, seed) * 0.3;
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

/** An old twisted tree. */
export function tree(art: Art, x: number, floor: number, tall: number, seed: number, light = 0.5, leaves = 1) {
  const lean = (hash(seed, 1) - 0.5) * 0.5;
  const thick = tall * 0.09;
  for (const side of [-1, -0.4, 0.5, 1]) stroke(art, [x + side * thick * 0.4, floor - tall * 0.1], Math.PI / 2 - side * 0.9, tall * 0.14, thick * 0.5, 1, side * 0.5, light, seed + side);
  const trunk = stroke(art, [x, floor], -Math.PI / 2 - lean, tall * 0.55, thick, thick * 0.55, lean * 2.4, light, seed);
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
  tips.forEach(({ at, size }, i) => foliage(art, at[0], at[1], size * 1.4 * leaves + 5, size * 0.62 * leaves + 3, seed + i * 13, [light * 0.1, light * 1.7]));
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

/** A crooked wooden house with a steep, sagging roof. `x` is its middle. */
export function cottage(art: Art, x: number, floor: number, wide: number, tall: number, seed: number, light = 0.6, glow?: (x: number, y: number) => void) {
  const half = wide / 2;
  for (let y = 0; y < tall; y++) {
    const lean = Math.sin(y / tall) * (hash(seed) - 0.5) * 6;
    for (let dx = -half; dx < half; dx++) {
      const plank = Math.floor((dx + 99) / 4);
      art.dot(x + dx + lean, floor - y, tone(light * (0.45 + (dx / half) * 0.2 + hash(plank, seed) * 0.25 + (noise(plank * 3, y / 6, 999, seed) - 0.5) * 0.3 - ((dx + 99) % 4 < 1 ? 0.2 : 0))));
    }
  }
  const [eave, peak] = [half + 6, wide * 0.72];
  for (let y = 0; y < peak; y++) {
    const reach = eave * (1 - y / peak) ** 0.8;
    for (let dx = -reach; dx < reach; dx++) {
      const row = Math.floor(y / 4);
      art.dot(x + dx + (y / peak) * (hash(seed, 2) - 0.5) * 12, floor - tall - y + Math.abs(dx / eave) * 3, tone(light * (0.55 + (dx / eave) * 0.45 + hash(row, (dx + row * 3 + 99) / 5, seed) * 0.35 - (y % 4 === 0 ? 0.3 : 0))));
    }
  }
  const windows = wide > 34 ? [-half * 0.5, half * 0.45] : [0];
  for (const dx of windows) {
    pane(art, x + dx - 3, floor - tall * 0.72);
    glow?.(x + dx, floor - tall * 0.72 + 4);
  }
  if (hash(seed, 4) > 0.4) {
    art.rect(x + half * 0.4, floor - tall - peak * 0.85, 5, peak * 0.6, tone(light * 0.7)).rect(x + half * 0.4 - 1, floor - tall - peak * 0.85, 7, 2, tone(light));
  }
}

/** A sagging line between two points, calling back along the way. */
export function sag([x0, y0]: Point, [x1, y1]: Point, drop: number, each: (x: number, y: number, i: number) => void) {
  const steps = Math.round(Math.abs(x1 - x0));
  for (let i = 0; i <= steps; i++) each(lerp(x0, x1, i / steps), lerp(y0, y1, i / steps) + Math.sin((i / steps) * Math.PI) * drop, i);
}

/** A plank bridge hung from ropes. */
export function bridge(art: Art, from: Point, to: Point, drop: number, light = 0.6) {
  sag(from, to, drop, (x, y, i) => {
    if (i % 4 !== 3) art.rect(x, y, 1, 2, tone(light * (0.7 + hash(Math.floor(i / 4), 3) * 0.6)));
    if (i % 12 === 0) art.rect(x, y - 11 - Math.abs(i - 0) * 0, 1, 11, tone(light * 0.5));
  });
  sag([from[0], from[1] - 12], [to[0], to[1] - 12], drop, (x, y) => art.dot(x, y, tone(light * 0.9)));
}

/** A toadstool with a pale stalk. Caps are given as three colours that glow, or left grey. */
export function toadstool(art: Art, x: number, floor: number, tall: number, wide: number, seed: number, light = 0.6, cap?: [dark: string, mid: string, bright: string]) {
  const lean = (hash(seed) - 0.5) * tall * 0.3;
  for (let y = 0; y < tall; y++) {
    const t = y / tall;
    const half = Math.max(1, wide * (0.11 - t * 0.04) + (t < 0.15 ? 2 : 0));
    for (let dx = -half; dx <= half; dx++) art.dot(x + lean * t * t + dx, floor - y, tone(light * (0.75 + (dx / half) * 0.4 - t * 0.25)));
  }
  const [cx, cy, rx, ry] = [x + lean, floor - tall, wide / 2, wide * 0.32];
  for (let dx = -rx * 0.8; dx <= rx * 0.8; dx++) art.rect(cx + dx, cy, 1, 3 - Math.abs(dx / rx) * 2, Math.round(dx + 99) % 3 ? tone(light * 0.35) : tone(light * 0.7));
  for (let y = -ry; y <= 1; y++) {
    const half = rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2));
    for (let dx = -half; dx <= half; dx++) {
      const lit = 0.45 + (dx / rx) * 0.3 - (y / ry) * 0.35 + (noise((dx + 90) / 5, (y + 90) / 4, 999, seed) - 0.5) * 0.3;
      art.dot(cx + dx, cy + y, cap ? cap[lit < 0.42 ? 0 : lit < 0.74 ? 1 : 2] : tone(light * lit * 1.5));
    }
  }
  for (let i = 0; i < wide / 5; i++) {
    const [dx, dy] = [(hash(i, seed, 5) - 0.5) * rx * 1.4, -hash(i, seed, 6) * ry * 0.75];
    art.disc(cx + dx, cy + dy * Math.sqrt(1 - (dx / rx) ** 2) - 1, 1 + hash(i, seed, 7) * wide * 0.03, 1, cap ? '#fff6dc' : tone(light * 1.7));
  }
}

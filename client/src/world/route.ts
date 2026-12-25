import type { Biome } from './biome';
import { biomes } from './biomes';
import { hash } from './pixels';

export const BIOME_KM = 3;

const painted = new Map<string, Biome>();

/** The order of biomes for a room. Everyone with the same seed drives the same road. */
export class Route {
  private readonly order: number[] = [];

  constructor(readonly seed: number) {}

  /** Which stretch of road a distance is on. */
  static stretch = (km: number) => Math.max(0, Math.floor(km / BIOME_KM));

  private kind(stretch: number) {
    while (this.order.length <= stretch) {
      const lap = this.order.length;
      const next = biomes.map((_, i) => i).sort((a, b) => hash(this.seed, lap, a) - hash(this.seed, lap, b));
      if (next.length > 1 && next[0] === this.order.at(-1)) next.push(next.shift()!);
      this.order.push(...next);
    }
    return biomes[this.order[stretch]];
  }

  private look = (stretch: number) => Math.floor(hash(this.seed, stretch, 77) * this.kind(stretch).contrast.length);

  contrast = (stretch: number) => this.kind(stretch).contrast[this.look(stretch)];

  biome(stretch: number) {
    const kind = this.kind(stretch);
    const look = this.look(stretch);
    const key = `${biomes.indexOf(kind)}/${look}`;
    if (!painted.has(key)) painted.set(key, kind.make(look));
    return painted.get(key)!;
  }
}

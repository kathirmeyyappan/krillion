import { BIOME_KM, load, type Biome } from './biome';
import { biomes } from './biomes';
import { hash } from './pixels';

/** The road starts this far into its first biome, so its beginning is never on screen. */
const START = 1.2;

/** The order of biomes for a room. Everyone with the same seed drives the same road. */
export class Route {
  private readonly order: number[] = [];
  private readonly loaded = new Map<string, Biome | Promise<unknown>>();

  constructor(readonly seed: number) {}

  /** Which stretch of road a distance is on. */
  static stretch = (km: number) => Math.max(0, Math.floor((km + START) / BIOME_KM));
  /** The distance a stretch begins at. */
  static start = (stretch: number) => stretch * BIOME_KM - START;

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

  /** The biome on a stretch, or nothing while it loads. */
  biome(stretch: number) {
    const biome = this.fetch(stretch);
    return biome instanceof Promise ? undefined : (biome as Biome);
  }

  /** Loads everything a trip will pass. */
  ready = (from: number, to: number) =>
    Promise.all(Array.from({ length: Route.stretch(to) - Route.stretch(from) + 2 }, (_, i) => this.fetch(Route.stretch(from) + i)));

  private fetch(stretch: number) {
    const [kind, look] = [this.kind(stretch), this.look(stretch)];
    const key = `${kind.id}/${look}`;
    let biome = this.loaded.get(key);
    if (!biome) biome = load(kind, look).then((done) => this.loaded.set(key, done));
    // Most recent last, so the oldest can go.
    this.loaded.delete(key);
    this.loaded.set(key, biome);
    if (this.loaded.size > 6) this.loaded.delete(this.loaded.keys().next().value!);
    return biome;
  }
}

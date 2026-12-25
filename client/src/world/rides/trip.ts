import { clamp, lerp, smooth } from '../pixels';

const STEPS = 240;

/** A journey from one distance to another. The profile gives the pace at each moment, 0–1 through the trip. */
export class Trip {
  private readonly table: number[] = [0];

  constructor(
    readonly from: number,
    readonly distance: number,
    readonly seconds: number,
    profile: (t: number) => number,
  ) {
    for (let i = 0; i < STEPS; i++) this.table.push(this.table[i] + profile((i + 0.5) / STEPS));
  }

  km(time: number) {
    const at = clamp(time / this.seconds) * STEPS;
    const i = Math.min(STEPS - 1, Math.floor(at));
    return this.from + (lerp(this.table[i], this.table[i + 1], at - i) / this.table[STEPS]) * this.distance;
  }

  /** Kilometres per second. */
  speed(time: number) {
    return (this.km(time + 0.03) - this.km(time - 0.03)) / 0.06;
  }
}

/** Speeds up, cruises, then slows down. */
export const cruise = (start = 0.25, stop = 0.3) => (t: number) => smooth(clamp(t / start)) * smooth(clamp((1 - t) / stop));
/** The same, but the engine keeps nearly dying. */
export const sputter = (t: number) => cruise(0.2, 0.35)(t) * (0.72 + 0.28 * Math.sin(t * 34) * Math.sin(t * 13));

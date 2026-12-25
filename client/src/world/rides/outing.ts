import { clamp, smooth } from '../pixels';
import { sputter, Trip } from './trip';

/** How a traveller and their ride move, in seconds since it began. */
export interface Journey {
  /** Where the traveller is. */
  km: (time: number) => number;
  /** Where the ride is, if there is one. */
  ride?: (time: number) => number;
  /** From 0 on foot to 1 in the seat. */
  seated: (time: number) => number;
}

/** Never stops. */
export class Roam implements Journey {
  private readonly trip: Trip;

  constructor(from: number, speed: number) {
    this.trip = new Trip(from, speed * 36000, 36000, () => 1);
  }

  km = (time: number) => this.trip.km(time);
  ride = this.km;
  seated = () => 1;
}

const [ARRIVE, HOP, LEAVE] = [1.5, 0.6, 1.6];

/** The ride turns up, takes someone along, drops them off and leaves without them. */
export class Outing implements Journey {
  private readonly trip: Trip;
  private readonly start = ARRIVE + HOP;
  /** When they are back on their feet. */
  readonly done: number;
  /** When the ride is out of sight and its smoke is gone. */
  readonly over: number;

  constructor(
    private readonly from: number,
    private readonly distance: number,
  ) {
    this.trip = new Trip(from, distance, 4 + distance * 0.47, sputter);
    this.done = this.start + this.trip.seconds + HOP;
    this.over = this.done + LEAVE;
  }

  km = (time: number) => this.trip.km(time - this.start);

  get ride() {
    if (!this.distance) return;
    return (time: number) => {
      const early = 1 - clamp(time / ARRIVE);
      const late = clamp((time - this.done + HOP / 2) / LEAVE);
      return this.km(time) - 0.55 * early ** 2 + 1.5 * late ** 2;
    };
  }

  seated = (time: number) => (this.distance ? smooth(clamp((time - ARRIVE) / HOP)) - smooth(clamp((time - this.done + HOP) / HOP)) : 0);

  /** From 0 to 1, for everyone else on the road. */
  progress = (time: number) => smooth(clamp((time - this.start) / this.trip.seconds));
}

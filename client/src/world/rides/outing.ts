import { clamp, smooth, type Point } from '../pixels';
import type { Ride } from './ride';
import { Trip } from './trip';

/** How a traveller and their ride move, in seconds since it began. */
export interface Journey {
  /** Not there when they stay where they are. */
  ride?: Ride;
  km: (time: number) => number;
  /** Kilometres of scenery gone by. */
  road: (time: number) => number;
  /** Seconds since they set off. Below 0 until then. */
  driving: (time: number) => number;
  /** From 0 on foot to 1 on board. */
  seated: (time: number) => number;
  /** Where the ride is: kilometres along the road, and pixels above it. */
  at: (time: number) => Point;
  /** 0–1 through the drive. */
  drive: (time: number) => number;
  /** Seconds since they got off. */
  after: (time: number) => number;
}

/** Never stops. */
export class Roam implements Journey {
  private readonly trip: Trip;

  constructor(
    private readonly from: number,
    speed: number,
    readonly ride: Ride,
  ) {
    this.trip = new Trip(from, speed * 36000, 36000, () => 1);
  }

  km = (time: number) => this.trip.km(time);
  road = (time: number) => this.km(time) - this.from;
  driving = (time: number) => time;
  seated = () => 1;
  at = (time: number): Point => [this.km(time), 0];
  drive = () => 0;
  after = () => -1;
}

const COME = 1.4;

/** The ride turns up, takes someone along, drops them off and leaves without them. */
export class Outing implements Journey {
  private readonly trip: Trip;
  private readonly board: number;
  private readonly start: number;
  /** When they are back on their feet. */
  readonly done: number;
  /** When there is nothing left to see. */
  readonly over: number;

  constructor(
    private readonly from: number,
    distance: number,
    readonly ride?: Ride,
  ) {
    this.board = ride?.board ?? 0.6;
    this.trip = new Trip(from, distance, 4 + distance * 0.47, ride?.pace ?? (() => 1));
    this.start = COME + this.board;
    this.done = this.start + this.trip.seconds + this.board;
    this.over = this.done + (ride?.leave ?? 0);
  }

  km = (time: number) => this.trip.km(time - this.start);
  road = (time: number) => (this.km(time) - this.from) * (this.ride?.rush ?? 1);
  driving = (time: number) => time - this.start;
  seated = (time: number) => (this.ride ? clamp((time - COME) / this.board) - clamp(1 - (this.done - time) / this.board) : 0);
  drive = (time: number) => clamp((time - this.start) / this.trip.seconds);
  after = (time: number) => time - this.done;

  at = (time: number): Point => {
    const { come, go, leave } = this.ride!;
    const [ahead, up] = time < this.done ? come(clamp(time / COME)) : go(clamp(this.after(time) / leave));
    return [this.km(time) + ahead, up];
  };

  /** From 0 to 1, for everyone else on the road. */
  progress = (time: number) => smooth(this.drive(time));
}

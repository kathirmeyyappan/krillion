import type { View } from '../biome';
import type { Character, Mood } from '../characters';
import type { Art, Point } from '../pixels';

/** Anything that moves along the road. */
export interface Mover {
  km: (time: number) => number;
}

/** A moment of an outing, for drawing what goes on around a ride. */
export interface Moment {
  /** Its time counts from when the ride turned up. */
  view: View;
  /** The ride's middle, on the road or above it. */
  x: number;
  y: number;
  path: Mover;
  /** Seconds since it set off. Below 0 until then. */
  driving: number;
  /** 0–1 through the drive itself. */
  drive: number;
  /** 0 on foot, 1 on board. */
  seated: number;
  /** Seconds since the traveller got off. Below 0 until then. */
  after: number;
  /** The one the camera follows. */
  you: boolean;
}

/** Noises a ride makes. */
export type Cue = 'bang' | 'boom' | 'honk' | 'skid' | 'blast' | 'pops' | 'descend' | 'beam' | 'warp' | 'ascend';

/** How far along an outing is. */
export interface Beat {
  time: number;
  drive: number;
  seated: number;
  after: number;
}

export interface Ride {
  id: string;
  frames: number;
  /** Frames a second. */
  rate: number;
  /** The pixel of the picture that is on the road, under the middle. */
  base: Point;
  /** Where the traveller gets on, from the base. */
  seat: Point;
  /** Half as wide as the ride. */
  shadow: number;
  /** Where on the screen the traveller is on the way. */
  place: number;
  /** Seconds to get on, and to get off. */
  board: number;
  /** Seconds from when the traveller gets off until there is nothing left to see. */
  leave: number;
  /** Kilometres of scenery that fly past for each one travelled. */
  rush: number;
  /** Speed at each moment, 0–1 through the drive. Only the shape matters. */
  pace: (t: number) => number;
  /** How hard the engine sounds like it is working, where that isn't its pace. */
  revs?: (t: number) => number;
  /** Where it is while turning up and leaving, 0–1 through each: kilometres along, and pixels up. */
  come: (t: number) => Point;
  go: (t: number) => Point;
  /** How high the traveller is, 0–1 through getting on. */
  climb: (t: number) => number;
  /** The traveller goes behind the picture while getting on. */
  behind?: boolean;
  paint: (tick: number, rim: string, driver?: Character, mood?: Mood) => Art;
  /** The driver's face, and every face it can be. */
  mood?: (time: number, drive: number) => Mood;
  moods: Mood[];
  /** Behind the picture, and in front of it. */
  under?: (moment: Moment) => void;
  over?: (moment: Moment) => void;
  shake?: (time: number, drive: number) => number;
  /** How far the view stretches at the edges, 0–1. */
  warp?: (drive: number) => number;
  /** What there is to hear between one frame and the next. */
  cue?: (was: Beat, now: Beat) => Cue | undefined;
  /** Nothing left to draw. */
  gone?: (after: number) => boolean;
}

/** Jumps up and lands in the seat. */
export const hop = (height: number) => (t: number) => t * height + Math.sin(t * Math.PI) * 24;
export const rollIn = (t: number): Point => [-0.55 * (1 - t) ** 2, 0];
export const rollOut = (t: number): Point => [1.5 * t ** 2, 0];

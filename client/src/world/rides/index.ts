import { racer } from './racer';
import type { Ride } from './ride';
import { saucer } from './saucer';
import { taxi } from './taxi';
import { tractor } from './tractor';

/** What an answer worth this many metres rides in, before it is split. */
export const ride = (metres: number): Ride => (metres < 2500 ? tractor : metres < 5000 ? taxi : metres < 8000 ? racer : saucer);

/** From the most common to the rarest. */
export const RIDES = [tractor, taxi, racer, saucer];
export * from './outing';
export type { Beat, Cue, Ride } from './ride';

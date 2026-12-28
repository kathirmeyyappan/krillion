import { racer } from './racer';
import type { Ride } from './ride';
import { saucer } from './saucer';
import { taxi } from './taxi';
import { tractor } from './tractor';

/** What an answer worth this many metres rides in, going by the nearest that answers on the list are worth. */
export const ride = (metres: number): Ride => (metres < 2000 ? tractor : metres < 4500 ? taxi : metres < 7250 ? racer : saucer);

/** From the most common to the rarest. */
export const RIDES = [tractor, taxi, racer, saucer];
export * from './outing';
export type { Beat, Cue, Ride } from './ride';

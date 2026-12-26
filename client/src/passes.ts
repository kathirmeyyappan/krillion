import type { Actor } from './stage';
import { Outing } from './world/rides';

/** Someone overtaking others for good. */
export interface Pass {
  /** Seconds into the rides. */
  time: number;
  who: Actor;
  past: Actor[];
  /** Where it puts them, from 1. */
  place: number;
}

const STEP = 1 / 20;
/** Passes this close together are one. */
const TOGETHER = 0.7;

/** Everything that will happen on the rides these people are about to take, in order. */
export function passes(actors: Actor[]): Pass[] {
  const journeys = actors.map(({ km, gained, ride }) => new Outing(km, gained, ride));
  const longest = Math.max(...journeys.map(({ done }) => done));
  const frames = Array.from({ length: Math.ceil(longest / STEP) + 1 }, (_, i) => journeys.map((journey) => journey.km(i * STEP)));
  const [start, end] = [frames[0], frames.at(-1)!];
  return actors
    .flatMap((who, i) => {
      const mine: Pass[] = [];
      const moments = actors
        .map((past, j) => ({ past, at: start[i] < start[j] && end[i] > end[j] ? frames.findLastIndex((km) => km[i] <= km[j]) + 1 : 0 }))
        .filter(({ at }) => at)
        .sort((a, b) => a.at - b.at);
      for (const { past, at } of moments) {
        const last = mine.at(-1);
        const place = frames[at].filter((km) => km > frames[at][i]).length + 1;
        if (last && at * STEP - last.time < TOGETHER) [last.past, last.place] = [[...last.past, past], place];
        else mine.push({ time: at * STEP, who, past: [past], place });
      }
      return mine;
    })
    .sort((a, b) => a.time - b.time);
}

/** The most important passes that leave time to read about each, in order. */
export function highlights(all: Pass[], apart = 1.4) {
  const chosen: Pass[] = [];
  for (const pass of [...all].sort((a, b) => a.place - b.place || b.past.length - a.past.length)) {
    if (chosen.every(({ time }) => Math.abs(time - pass.time) >= apart)) chosen.push(pass);
  }
  return chosen.sort((a, b) => a.time - b.time);
}

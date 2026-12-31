import type { Settings } from './settings';
import type { Actor } from './stage';
import { characters } from './world/characters';
import { ride } from './world/rides';

/** How rare an answer was, by the ride it got. */
export const LEVELS: Record<string, [name: string, colour: string]> = {
  tractor: ['Common', '#b9bcc8'],
  taxi: ['Uncommon', '#7fd4ff'],
  racer: ['Rare', '#ff4a4a'],
  saucer: ['Ball knowledge', '#bf6bff'],
};

export interface Player {
  name: string;
  character: string;
  connected: boolean;
  /** Metres. */
  depth: number;
  locked: boolean;
  answer: string | null;
  /** Metres too, once revealed, for everyone who was asked. */
  gained: number | null;
  /** Not there for most answers. */
  verdict: 'up for a vote' | 'not on the list' | 'voted in' | 'voted out' | 'already used' | null;
}

/** An answer that isn't on the list. */
export interface Claim {
  answer: string;
  /** Whose it is. */
  by: string[];
  /** What it is worth so far, in metres. */
  score: number;
  /** What everyone who has voted gave it, in metres. */
  votes: Record<string, number>;
}

export interface State {
  phase: 'waiting' | 'ready' | 'question' | 'settled' | 'unlisted' | 'vote' | 'reveal' | 'ride' | 'finished';
  you: string;
  host: string;
  /** Whether that is you. */
  hosting: boolean;
  settings: Settings;
  seed: number;
  number: number;
  prompt: string | null;
  /** How long this question or vote takes. */
  seconds: number;
  remaining: number;
  playing: boolean;
  /** Who had already used your answer, and for which question. */
  usedBy: [name: string, number: number] | null;
  claims: Claim[];
  players: Player[];
}

const paint = document.createElement('canvas').getContext('2d')!;
/** Far apart for people who joined one after another, and never the same twice. */
const colour = (i: number) => {
  paint.fillStyle = `hsl(${275 + i * 137.5} 100% ${i % 2 ? 64 : 74}%)`;
  return paint.fillStyle;
};

export const km = (metres: number) => `${(metres / 1000).toFixed(1)} km`;
export const ordinal = (place: number) => place + { one: 'st', two: 'nd', few: 'rd', other: 'th', many: 'th', zero: 'th' }[new Intl.PluralRules('en', { type: 'ordinal' }).select(place)];
/** What someone answered, and what became of it. */
export const said = ({ answer, verdict }: Player) => (answer ? [answer, verdict].filter(Boolean).join(' · ') : 'No answer');
export const list = (names: string[]) => new Intl.ListFormat('en').format(names);

/** Who can start a game, in a sentence. */
export const leader = ({ host }: State) => (host === 'observer' ? 'the host' : host);

/** Everyone on the road. While answers show, they are still where they were before this question. */
export const actors = ({ players, you, phase }: State): Actor[] =>
  players.map((player, i) => {
    const gained = player.gained ?? 0;
    return {
      name: player.name,
      character: characters.find(({ id }) => id === player.character) ?? characters[0],
      colour: colour(i),
      km: (player.depth - gained) / 1000,
      gained: gained / 1000,
      ride: ride(gained),
      mood: player.gained === 0 ? 'sad' : undefined,
      you: player.name === you,
      ready: (phase === 'question' || phase === 'settled') && player.locked,
    };
  });

import './hud.css';
import { icon, type Character } from './world/characters';
import { Route } from './world/route';

export interface Racer {
  name: string;
  character: Character;
  /** Theirs alone in the room. */
  colour: string;
  km: number;
  you?: boolean;
  /** Marked with a tick. */
  ready?: boolean;
}

/** Rows shown before the list is cut short. You are always in it. */
const ROWS = 8;

const element = (className: string, parent: Element) => {
  const made = document.createElement('div');
  made.className = className;
  parent.append(made);
  return made;
};

const painted = new Map<string, string>();

export function badge({ character, colour }: Pick<Racer, 'character' | 'colour'>) {
  const image = new Image();
  const key = character.id + colour;
  if (!painted.has(key)) painted.set(key, icon(character, colour).canvas.toDataURL());
  image.src = painted.get(key)!;
  image.alt = '';
  return image;
}

/** One player's icon on the line and row in the standings. */
class Entry {
  readonly pin: HTMLElement;
  readonly row: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly rank: HTMLElement;
  private readonly distance: HTMLElement;

  constructor(private readonly racer: Racer, line: Element, list: Element) {
    this.pin = document.createElement('button');
    this.pin.className = 'pin';
    this.tip = document.createElement('span');
    this.pin.append(badge(racer), this.tip);
    line.append(this.pin);
    const open = (yes: boolean) => () => this.pin.classList.toggle('open', yes);
    this.pin.onpointerenter = open(true);
    // A finger leaves as soon as it lifts
    this.pin.onpointerleave = ({ pointerType }) => setTimeout(open(false), pointerType === 'touch' ? 2500 : 0);

    this.row = element('row', list);
    this.rank = element('rank', this.row);
    this.row.append(badge(racer));
    element('name', this.row).textContent = racer.name;
    this.distance = element('distance', this.row);
    for (const part of [this.pin, this.row]) {
      part.style.setProperty('--colour', racer.colour);
      part.classList.toggle('you', Boolean(racer.you));
    }
  }

  /** Someone can come back with another character. */
  fits = ({ character, colour }: Racer) => character === this.racer.character && colour === this.racer.colour;

  remove() {
    this.pin.remove();
    this.row.remove();
  }

  show(racer: Racer, along: number, lift: number, rank: number, slot: number) {
    const distance = `${racer.km.toFixed(1)} km`;
    this.pin.style.setProperty('--along', String(along));
    this.pin.style.setProperty('--lift', `${lift}px`);
    this.pin.setAttribute('aria-label', `${racer.name}, ${distance}`);
    this.tip.textContent = `${racer.name} · ${distance}`;
    this.rank.textContent = String(rank);
    this.distance.textContent = distance;
    for (const part of [this.pin, this.row]) part.classList.toggle('ready', Boolean(racer.ready));
    this.row.hidden = slot < 0;
    this.row.style.setProperty('--slot', String(slot));
  }
}

/** The line across the top, and the standings in the corner of bigger screens. */
export class Hud {
  private readonly root: HTMLElement;
  private readonly line: HTMLElement;
  private readonly marks: HTMLElement;
  private readonly list: HTMLElement;
  private readonly entries = new Map<string, Entry>();

  constructor(
    parent: Element,
    private readonly rows = ROWS,
  ) {
    this.root = element('hud', parent);
    this.line = element('line', this.root);
    this.marks = element('marks', this.line);
    this.list = element('standings', this.root);
  }

  /** Call as often as the distances change. The leader sits at nine tenths, so the line keeps growing under everyone. */
  update(racers: Racer[], route: Route) {
    const far = Math.max(1, ...racers.map(({ km }) => km)) / 0.9;
    const borders = Route.stretch(far);
    while (this.marks.childElementCount < borders) element('mark', this.marks);
    [...this.marks.children].forEach((mark, i) => {
      (mark as HTMLElement).style.setProperty('--along', String(Route.start(i + 1) / far));
      (mark as HTMLElement).hidden = i >= borders;
    });

    const ranked = [...racers].sort((a, b) => b.km - a.km);
    const mine = ranked.findIndex(({ you }) => you);
    const width = this.line.clientWidth;
    racers.forEach((racer, i) => {
      let entry = this.entries.get(racer.name);
      if (entry && !entry.fits(racer)) {
        entry.remove();
        entry = undefined;
      }
      if (!entry) this.entries.set(racer.name, (entry = new Entry(racer, this.line, this.list)));
      const place = ranked.indexOf(racer);
      // Everyone has a lane, and only moves into it when others are close.
      const crowd = racers.reduce((sum, other) => sum + (other === racer ? 0 : Math.max(0, 1 - (Math.abs(other.km - racer.km) / far) * (width / 52))), 0);
      const lift = racer.you ? 0 : [-13, 13, -6, 7][i % 4] * Math.min(1, crowd * 1.4);
      const last = Math.min(this.rows, racers.length) - 1;
      entry.show(racer, racer.km / far, lift, ranked.findIndex(({ km }) => km === racer.km) + 1, mine > last ? (place === mine ? last : place < last ? place : -1) : place <= last ? place : -1);
    });
    this.list.style.setProperty('--rows', String(Math.min(this.rows, racers.length)));
  }
}

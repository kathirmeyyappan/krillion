import type { Cast } from './cast';
import { badge, type Racer } from './hud';
import { Stage, type Display } from './stage';
import { ordinal } from './state';
import type { Route } from './world/route';

const element = (tag: string, className: string, parent: Element) => {
  const made = document.createElement(tag);
  made.className = className;
  parent.append(made);
  return made;
};

const put = (part: Element, text: string) => {
  if (part.textContent !== text) part.textContent = text;
};

/** One part of the split screen. It follows one player, whose name and place are in the corner. */
export class Camera implements Display {
  readonly root: HTMLElement;
  readonly stage: Stage;
  private readonly bar: HTMLElement;
  private readonly place: Element;
  private readonly name: Element;
  private readonly far: Element;
  private readonly news: HTMLElement;
  private star = '';

  constructor(
    parent: Element,
    route: Route,
    cast: Cast,
    /** Also told where everyone is. */
    private readonly display?: Display,
  ) {
    this.root = element('section', 'camera', parent);
    const canvas = element('canvas', '', this.root) as HTMLCanvasElement;
    this.bar = element('div', 'bar', this.root);
    this.bar.append(new Image());
    this.name = element('strong', '', this.bar);
    this.place = element('b', '', this.bar);
    this.far = element('span', '', this.bar);
    this.news = element('p', '', this.bar);
    this.stage = new Stage(canvas, route, this, cast);
  }

  update(racers: Racer[], route: Route) {
    this.display?.update(racers.map((racer) => ({ ...racer, you: false })), route);
    const star = racers.find(({ you }) => you);
    this.bar.hidden = !star;
    if (!star) return;
    const key = star.name + star.character.id;
    if (key !== this.star) {
      this.star = key;
      this.bar.querySelector('img')!.replaceWith(badge(star));
      this.root.style.setProperty('--colour', star.colour);
      put(this.name, star.name);
    }
    put(this.place, ordinal(racers.filter(({ km }) => km > star.km).length + 1));
    put(this.far, `${star.km.toFixed(1)} km`);
  }

  /** Something next to the name, until there is more. */
  say(text: string, colour = '') {
    if (this.news.textContent === text) return;
    this.news.textContent = text;
    this.news.style.color = colour;
    if (text) this.news.animate({ scale: [0.6, 1.15, 1], opacity: [0, 1, 1] }, { duration: 320, easing: 'ease-out' });
  }

  /** Lights up its frame. */
  flash() {
    this.root.animate({ boxShadow: ['inset 0 0 0 10px var(--colour)', 'inset 0 0 0 0 var(--colour)'] }, { duration: 900 });
  }
}

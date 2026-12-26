import { play } from './sound';
import { RESULTS_SECONDS, type State } from './state';

const [panel, clock, go, next] = ['.panel', '#clock', '#go', '#next'].map((selector) => document.querySelector<HTMLElement>(selector)!);
let ticking: number;
let draining: Animation | undefined;

export function stopTimers() {
  clearInterval(ticking);
  panel.classList.remove('late');
  next.textContent = '';
}

/** Counts the seconds down on a label. */
function count(label: HTMLElement, seconds: number, each: (left: number) => void) {
  const ends = performance.now() + seconds * 1000;
  const tick = () => {
    const left = Math.max(0, Math.ceil((ends - performance.now()) / 1000));
    if (label.textContent === String(left)) return;
    label.textContent = String(left);
    each(left);
  };
  ticking = setInterval(tick, 50);
  tick();
}

/** Time left to answer or vote. */
export function countDown({ seconds, remaining }: State) {
  draining?.cancel();
  draining = panel.animate({ '--left': [`${(remaining / seconds) * 100}%`, '0%'] }, remaining * 1000);
  count(clock, remaining, (left) => {
    panel.classList.toggle('late', left <= 5);
    if (left && left <= 5) play('tick');
  });
}

/** Time left to read the answers. */
export function readOut() {
  count(next, RESULTS_SECONDS, (left) => {
    if (left) play('tick');
  });
}

/** 3, 2, 1. */
export function getSet({ remaining }: State, each: () => void) {
  const ends = performance.now() + remaining * 1000;
  const tick = () => {
    const left = Math.max(1, Math.ceil((ends - performance.now()) / 1000));
    if (left > 3 || go.textContent === String(left)) return;
    go.textContent = String(left);
    go.animate({ scale: ['1.9', '1'], opacity: [0, 1] }, { duration: 260, easing: 'cubic-bezier(0.3, 1.8, 0.6, 1)' });
    each();
    play('count');
  };
  go.textContent = '';
  ticking = setInterval(tick, 50);
  tick();
}

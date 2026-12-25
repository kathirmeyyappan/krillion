import './fonts';
import { dock } from './dock';
import { badge, Hud } from './hud';
import { Stage, type Actor } from './stage';
import { characters, type Mood } from './world/characters';
import { ride } from './world/rides';

const HOME_URL = 'https://kathirm.com/krillion/';
/** The same as on the server. */
const RESULTS_SECONDS = 5;

interface Player {
  name: string;
  character: string;
  connected: boolean;
  /** Metres, as is `gained`. */
  depth: number;
  locked: boolean;
  answer: string | null;
  gained: number | null;
}

interface State {
  phase: 'waiting' | 'question' | 'reveal' | 'finished';
  you: string;
  host: string;
  seed: number;
  number: number;
  questions: number;
  prompt: string | null;
  seconds: number;
  remaining: number;
  playing: boolean;
  players: Player[];
}

const room = new URLSearchParams(location.search).get('room')!;

const find = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const panel = find('.panel');
const [timer, count, clock, title, locked, note] = ['#timer', '#count', '#clock', '#title', '#locked', '#note'].map((id) => find(id));
const [crew, board, lost, start, invite] = ['#crew', '#board', '#lost', '#start', '#invite'].map((id) => find(id));
const form = find<HTMLFormElement>('#guess');
const guess = find<HTMLInputElement>('#guess input');

let socket: WebSocket;
let state: State | undefined;
let stage: Stage;
let ticking: number;
let calming: number;

const paint = document.createElement('canvas').getContext('2d')!;
/** Far apart for people who joined one after another, and never the same twice. */
const colour = (i: number) => {
  paint.fillStyle = `hsl(${275 + i * 137.5} 100% ${i % 2 ? 64 : 74}%)`;
  return paint.fillStyle;
};

const wait = (seconds: number) => new Promise((done) => setTimeout(done, seconds * 1000));
const km = (metres: number) => `${(metres / 1000).toFixed(1)} km`;
const list = (names: string[]) => new Intl.ListFormat('en').format(names);

/** Everyone on the road. While `held`, they are still where they were before this question. */
const actors = ({ players, you, phase }: State, held = false): Actor[] =>
  players.map((player, i) => {
    const gained = held ? player.gained! : 0;
    return {
      name: player.name,
      character: characters.find(({ id }) => id === player.character) ?? characters[0],
      colour: colour(i),
      km: (player.depth - gained) / 1000,
      gained: gained / 1000,
      ride: ride(gained * players.filter(({ answer }) => answer === player.answer).length),
      you: player.name === you,
      ready: phase === 'question' && player.locked,
    };
  });

function react(mood: Mood, seconds: number) {
  stage.mood = mood;
  clearTimeout(calming);
  calming = setTimeout(() => (stage.mood = undefined), seconds * 1000);
}

function row(actor: Actor, detail: string, distance: string) {
  const item = document.createElement('li');
  const [name, small, far] = ['strong', 'span', 'b'].map((tag) => document.createElement(tag));
  [name.textContent, small.textContent, far.textContent] = [actor.name, detail, distance];
  item.classList.toggle('you', actor.you);
  item.style.setProperty('--colour', actor.colour);
  item.append(badge(actor), name, small, far);
  return item;
}

/** Best on top, turning up from the bottom. */
function rank(rows: [by: number, row: HTMLElement][]) {
  const sorted = rows.sort(([a], [b]) => b - a).map(([, item]) => item);
  const gap = Math.min(0.35, 2.4 / sorted.length);
  sorted.forEach((item, i) => item.style.setProperty('--delay', `${(sorted.length - 1 - i) * gap}s`));
  board.replaceChildren(...sorted);
  board.hidden = false;
}

function countDown({ seconds, remaining }: State) {
  const ends = performance.now() + remaining * 1000;
  timer.getAnimations().forEach((animation) => animation.cancel());
  timer.animate({ scale: [`${remaining / seconds} 1`, '0 1'] }, { duration: remaining * 1000, fill: 'forwards' });
  const tick = () => {
    const left = Math.max(0, Math.ceil((ends - performance.now()) / 1000));
    clock.textContent = String(left);
    panel.classList.toggle('late', left <= 5);
  };
  ticking = setInterval(tick, 200);
  tick();
}

/** Shows what everyone said, then takes them as far as it got them. */
async function reveal(now: State) {
  const everyone = (stage.actors = actors(now, true));
  const answers = now.players.map(({ answer }) => answer);
  rank(
    now.players.map(({ answer, gained }, i) => {
      const same = answers.filter((other) => other === answer).length;
      const detail = answer ? answer + (same > 1 ? ` · split ${same} ways` : '') : 'No answer';
      return [gained!, row(everyone[i], detail, `+${km(gained!)}`)];
    }),
  );
  const gained = everyone.find(({ you }) => you)!.gained;
  react(gained ? 'happy' : 'sad', gained ? RESULTS_SECONDS : 60);
  stage.warm();
  await wait(RESULTS_SECONDS);
  if (state!.phase !== 'reveal') return;
  board.hidden = true;
  stage.go();
}

function render(next: State) {
  const before = state;
  state = next;
  const { phase, players, number } = next;
  const fresh = before?.phase !== phase || before.number !== number;
  if (phase === 'reveal' && before && !fresh) return;

  if (!stage) {
    stage = new Stage(find<HTMLCanvasElement>('canvas'), next.seed, new Hud(document.body));
    dock(panel, stage);
  }
  const you = players.find(({ name }) => name === next.you)!;
  const host = next.host === next.you;
  const guessing = phase === 'question' && next.playing && !you.locked;
  const everyone = (stage.actors = actors(next));
  stage.ready(you.depth / 1000 + 9);
  clearInterval(ticking);

  panel.hidden = phase === 'reveal';
  panel.classList.remove('late');
  timer.hidden = clock.hidden = phase !== 'question';
  form.hidden = !guessing;
  locked.hidden = phase !== 'question' || !you.locked;
  crew.hidden = invite.hidden = phase !== 'waiting';
  start.hidden = !host || !['waiting', 'finished'].includes(phase);
  start.textContent = phase === 'finished' ? 'Play again' : 'Start';
  if (fresh) board.hidden = true;
  if (fresh || !guessing) note.textContent = '';

  for (const { name, locked } of players) {
    const was = before?.players.find((player) => player.name === name);
    if (before && (!was || (phase === 'question' && locked && !was.locked))) stage.leap(name, 34);
  }

  if (phase === 'waiting') {
    count.textContent = `Room ${room}`;
    title.textContent = host ? "Start when everyone's here" : `Waiting for ${next.host} to start`;
    crew.replaceChildren(
      ...everyone.map((actor, i) => {
        const item = document.createElement('li');
        item.classList.toggle('away', !players[i].connected);
        item.append(badge(actor), actor.name);
        return item;
      }),
    );
  }

  if (phase === 'question') {
    countDown(next);
    if (fresh) title.animate({ opacity: [0, 1], translate: ['0 14px', '0'] }, { duration: 260, easing: 'ease-out' });
    count.textContent = `${number} / ${next.questions}`;
    title.textContent = next.prompt;
    if (!next.playing) note.textContent = "You're in from the next question";
    if (you.locked) {
      const thinking = players.filter(({ locked, connected }) => connected && !locked).map(({ name }) => name);
      locked.textContent = you.answer;
      if (!before?.players.find(({ name }) => name === next.you)?.locked) react('happy', 2.4);
      note.textContent = `Waiting for ${thinking.length > 3 ? `${thinking.length} others` : list(thinking)}`;
    } else if (fresh && guessing) {
      stage.mood = undefined;
      form.classList.remove('sent');
      guess.value = '';
      guess.focus({ preventScroll: true });
    }
  }

  if (phase === 'reveal' && before) reveal(next);

  if (phase === 'finished') {
    const best = Math.max(...players.map(({ depth }) => depth));
    const winners = players.filter(({ depth }) => depth === best).map(({ name }) => name);
    count.textContent = 'The end';
    title.textContent = `${list(winners)} ${winners.length > 1 ? 'win' : 'wins'}!`;
    if (!host) note.textContent = `${next.host} can start another`;
    if (!fresh) return;
    rank(players.map(({ depth }, i) => [depth, row(everyone[i], '', km(depth))]));
    react(you.depth === best ? 'happy' : 'sad', 8);
  }
}

function reject(text: string) {
  form.classList.remove('sent');
  form.animate({ translate: ['0', '-12px', '11px', '-8px', '6px', '-3px', '0'] }, { duration: 380, easing: 'ease-out' });
  navigator.vibrate?.(60);
  react('cross', 1.2);
  note.textContent = `“${text}” isn't on the list`;
  guess.select();
}

function suggest(text: string) {
  form.classList.remove('sent');
  form.animate({ scale: ['1', '1.03', '1'] }, { duration: 220 });
  guess.value = text;
  note.textContent = 'Did you mean this? Press enter again to lock it in';
}

guess.oninput = () => {
  send({ type: 'draft', text: guess.value });
  stage.leap(state!.you, 5);
};

const send = (message: object) => socket.send(JSON.stringify(message));

form.onsubmit = (event) => {
  event.preventDefault();
  if (!guess.value.trim()) return;
  send({ type: 'guess', text: guess.value });
  form.classList.add('sent');
};
// Keeps a phone's keyboard open
form.querySelector('button')!.onpointerdown = (event) => event.preventDefault();

start.onclick = () => send({ type: 'start' });

invite.onclick = async () => {
  await navigator.clipboard.writeText(`${HOME_URL}?${new URLSearchParams({ room })}`);
  invite.textContent = 'Copied!';
  setTimeout(() => (invite.textContent = 'Copy invite'), 1500);
};

function connect() {
  socket = new WebSocket(`/ws${location.search}`);
  socket.onopen = () => (lost.hidden = true);
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if ('rejected' in message) reject(message.rejected);
    else if ('suggested' in message) suggest(message.suggested);
    else render(message);
  };
  socket.onclose = () => {
    lost.hidden = false;
    setTimeout(connect, 1000);
  };
}

connect();

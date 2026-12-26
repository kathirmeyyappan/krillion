import './fonts';
import { dock } from './dock';
import { badge, Hud } from './hud';
import { Stage, type Actor } from './stage';
import { characters, type Mood } from './world/characters';
import { ride } from './world/rides';
import { shake } from './shake';
import { awake, cry, isAwake, isMuted, mute, play } from './sound';

const HOME_URL = 'https://kathirm.com/krillion/';
/** Tries at getting back into the room before giving up. */
const TRIES = 5;
/** The same as on the server. */
const RESULTS_SECONDS = 5;

/** How rare an answer was, by the ride it got. */
const LEVELS: Record<string, [name: string, colour: string]> = {
  tractor: ['Common', '#b9bcc8'],
  taxi: ['Uncommon', '#7fd4ff'],
  racer: ['Rare', '#ff4a4a'],
  saucer: ['Ball knowledge', '#bf6bff'],
};

interface Player {
  name: string;
  character: string;
  connected: boolean;
  /** Metres, as is `gained`. */
  depth: number;
  locked: boolean;
  answer: string | null;
  gained: number | null;
  votedOut: boolean;
}

/** An answer that isn't on the list. */
interface Claim {
  answer: string;
  yours: boolean;
  vote: boolean | null;
}

interface State {
  phase: 'waiting' | 'ready' | 'question' | 'vote' | 'reveal' | 'finished';
  you: string;
  host: string;
  seed: number;
  number: number;
  questions: number;
  prompt: string | null;
  seconds: number;
  remaining: number;
  playing: boolean;
  claims: Claim[];
  players: Player[];
}

const room = new URLSearchParams(location.search).get('room')!;

const find = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const panel = find('.panel');
const [timer, count, clock, title, locked, note] = ['#timer', '#count', '#clock', '#title', '#locked', '#note'].map((id) => find(id));
const [crew, board, caption, gain, go, lost, start, invite, home, sound, claim, claims] = ['#crew', '#board', '#caption', '#gain', '#go', '#lost', '#start', '#invite', '#home', '#mute', '#claim', '#claims'].map((id) => find(id));
const form = find<HTMLFormElement>('#guess');
const guess = find<HTMLInputElement>('#guess input');

let socket: WebSocket;
let state: State | undefined;
let stage: Stage;
let ticking: number;
let calming: number;
let ending: number;

const paint = document.createElement('canvas').getContext('2d')!;
/** Far apart for people who joined one after another, and never the same twice. */
const colour = (i: number) => {
  paint.fillStyle = `hsl(${275 + i * 137.5} 100% ${i % 2 ? 64 : 74}%)`;
  return paint.fillStyle;
};

const wait = (seconds: number) => new Promise((done) => setTimeout(done, seconds * 1000));
const km = (metres: number) => `${(metres / 1000).toFixed(1)} km`;
const ordinal = (place: number) => place + { one: 'st', two: 'nd', few: 'rd', other: 'th', many: 'th', zero: 'th' }[new Intl.PluralRules('en', { type: 'ordinal' }).select(place)];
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

/** What an answer was worth, and what sharing it cost. */
function split(gained: number, ways: number) {
  const [sum, lost] = ['em', 'i'].map((tag) => document.createElement(tag));
  sum.textContent = `${(gained * ways / 1000).toFixed(1)} ÷ ${ways} = ${km(gained)}`;
  lost.textContent = `-${km(gained * (ways - 1))}`;
  return [sum, lost];
}

/** Best on top, turning up from the bottom. */
function rank(heading: string, rows: [by: number, row: HTMLElement][], seconds = 2.4) {
  const sorted = rows.sort(([a], [b]) => b - a).map(([, item]) => item);
  const gap = Math.min(0.35, seconds / sorted.length);
  sorted.forEach((item, i) => item.style.setProperty('--delay', `${(sorted.length - 1 - i) * gap}s`));
  board.querySelector('h2')!.textContent = heading;
  board.querySelector('ol')!.replaceChildren(...sorted);
  board.hidden = false;
}

function countDown({ seconds, remaining }: State) {
  const ends = performance.now() + remaining * 1000;
  timer.getAnimations().forEach((animation) => animation.cancel());
  timer.animate({ scale: [`${remaining / seconds} 1`, '0 1'] }, { duration: remaining * 1000, fill: 'forwards' });
  const tick = () => {
    const left = Math.max(0, Math.ceil((ends - performance.now()) / 1000));
    if (clock.textContent === String(left)) return;
    clock.textContent = String(left);
    panel.classList.toggle('late', left <= 5);
    if (left && left <= 5) play('tick');
  };
  ticking = setInterval(tick, 200);
  tick();
}

/** 3, 2, 1. */
function getSet({ remaining }: State) {
  const ends = performance.now() + remaining * 1000;
  const tick = () => {
    const left = Math.max(1, Math.ceil((ends - performance.now()) / 1000));
    if (left > 3 || go.textContent === String(left)) return;
    go.textContent = String(left);
    go.animate({ scale: ['1.9', '1'], opacity: [0, 1] }, { duration: 260, easing: 'cubic-bezier(0.3, 1.8, 0.6, 1)' });
    stage.leap(state!.you, 16);
    play('count');
  };
  go.textContent = '';
  ticking = setInterval(tick, 50);
  tick();
}

/** Shows what everyone said, then takes them as far as it got them. */
async function reveal(now: State) {
  const everyone = (stage.actors = actors(now, true));
  const answers = now.players.map(({ answer, votedOut }) => (votedOut ? null : answer));
  rank(
    now.prompt!,
    now.players.map(({ answer, gained, votedOut }, i) => {
      const same = answers.filter((other) => other === answer).length;
      const item = row(everyone[i], answer ? answer + (votedOut ? ' · voted out' : '') : 'No answer', `+${km(gained!)}`);
      if (gained && same > 1) item.append(...split(gained, same));
      return [gained!, item];
    }),
  );
  const { votedOut } = now.players.find(({ name }) => name === now.you)!;
  const { gained, ride } = everyone.find(({ you }) => you)!;
  react(gained ? 'happy' : 'sad', gained ? RESULTS_SECONDS : 60);
  play(gained ? 'end' : 'aww');
  await wait(RESULTS_SECONDS);
  if (state!.phase !== 'reveal') return;
  board.hidden = true;
  if (gained) flash(LEVELS[ride!.id], `+${gained.toFixed(1)} km`);
  else if (everyone.some((actor) => actor.gained)) say(`${votedOut ? 'Voted out' : 'No answer'}, so no ride this time`);
  stage.go();
}

/** Big, and gone before the ride sets off. */
function flash([level, colour]: string[], distance: string) {
  [gain.children[0].textContent, gain.children[1].textContent] = [level, distance];
  gain.style.color = colour;
  gain.animate({ scale: [0.3, 1.15, 1, 1, 1.1], opacity: [0, 1, 1, 1, 0], offset: [0, 0.12, 0.2, 0.8, 1] }, { duration: 1800, easing: 'ease-out' });
  play('start');
}

function say(text: string) {
  caption.textContent = text;
  caption.hidden = false;
}

/** Everyone else decides whether an answer counts. */
function poll({ claims: all }: State, fresh: boolean) {
  const items = all.map(({ answer, yours, vote }) => {
    const item = document.createElement('li');
    const name = document.createElement('b');
    name.textContent = answer;
    const buttons = [true, false].map((yes) => {
      const button = document.createElement('button');
      button.className = 'quiet';
      button.textContent = yes ? 'Yes' : 'No';
      button.setAttribute('aria-label', `${button.textContent} to ${answer}`);
      button.setAttribute('aria-pressed', String(vote === yes));
      button.onclick = () => send({ type: 'vote', answer, yes });
      return button;
    });
    item.append(name, ...(yours ? ['Yours'] : buttons));
    if (!fresh) item.style.animation = 'none';
    return item;
  });
  const top = claims.scrollTop;
  claims.replaceChildren(...items);
  claims.scrollTop = top;
  const left = all.some(({ yours, vote }) => !yours && vote === null);
  note.textContent = left ? `Not on the list, but someone said ${all.length > 1 ? 'these. Should they' : 'this. Should it'} count?` : 'Waiting for everyone else to vote';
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
  // Far enough for the longest ride, so nothing loads during one
  if (phase !== 'reveal' || !before) stage.ready(you.depth / 1000 + 12);
  stage.warm();
  clearInterval(ticking);
  if (fresh) {
    clearTimeout(ending);
    note.hidden = false;
  }
  if (fresh) clock.textContent = '';

  panel.hidden = phase === 'reveal';
  panel.classList.remove('late');
  timer.hidden = clock.hidden = phase !== 'question' && phase !== 'vote';
  claims.hidden = phase !== 'vote';
  form.hidden = !guessing;
  locked.hidden = phase !== 'question' || !you.locked;
  crew.hidden = invite.hidden = phase !== 'waiting';
  home.hidden = phase !== 'finished';
  start.hidden = !host || !['waiting', 'finished'].includes(phase);
  start.textContent = phase === 'finished' ? 'Play again' : 'Start';
  go.hidden = phase !== 'ready';
  if (fresh) board.hidden = caption.hidden = true;
  if (fresh || !guessing) {
    note.textContent = '';
    claim.hidden = true;
  }

  if (before) {
    for (const [i, { name, connected, locked }] of players.entries()) {
      const was = before.players.find((player) => player.name === name);
      const arrived = connected && !was?.connected;
      const answered = phase === 'question' && locked && !was?.locked;
      if (arrived || answered) stage.leap(name, 34);
      if (arrived) cry(everyone[i].character.id);
      if (answered) play(name === next.you ? 'lock' : 'pop');
      if (was?.connected && !connected) play('leave');
    }
    if (fresh && phase !== 'question') play('swish');
  }

  if (phase === 'waiting') {
    count.textContent = `Room ${room}`;
    title.textContent = host ? "Start when everyone's here" : `Waiting for ${next.host} to start`;
    note.textContent = 'Everyone gets the same question. The fewer people who would say your answer, the further it takes you.';
    crew.replaceChildren(
      ...everyone.map((actor, i) => {
        const item = document.createElement('li');
        item.classList.toggle('away', !players[i].connected);
        item.append(badge(actor), actor.name);
        return item;
      }),
    );
  }

  if (phase === 'ready') {
    getSet(next);
    count.textContent = `Question ${number} of ${next.questions}`;
    title.textContent = number > 1 ? 'Next question in' : 'First question in';
    note.textContent = `Everyone answers at once. You have ${next.seconds} seconds.`;
    if (fresh && number > 1) rank('Standings', players.map(({ depth }, i) => [depth, row(everyone[i], '', km(depth))]), 1);
  }

  if (phase === 'question') {
    countDown(next);
    if (fresh) play('go');
    if (fresh) title.animate({ opacity: [0, 1], translate: ['0 14px', '0'] }, { duration: 260, easing: 'ease-out' });
    count.textContent = `Question ${number} of ${next.questions}`;
    title.textContent = next.prompt;
    title.classList.toggle('long', next.prompt!.length > 100);
    if (!next.playing) note.textContent = "You're in from the next question";
    if (you.locked) {
      const thinking = players.filter(({ locked, connected }) => connected && !locked).map(({ name }) => name);
      locked.textContent = you.answer;
      if (!before?.players.find(({ name }) => name === next.you)?.locked) react('happy', 2.4);
      note.textContent = `Locked in! Waiting for ${thinking.length > 3 ? `${thinking.length} others` : list(thinking)}`;
    } else if (fresh && guessing) {
      stage.mood = undefined;
      note.textContent = 'Think of one nobody else will. Wrong guesses are free.';
      form.classList.remove('sent');
      guess.value = '';
      guess.focus({ preventScroll: true });
    }
  }

  if (phase === 'vote') {
    countDown(next);
    count.textContent = 'Vote';
    title.textContent = next.prompt;
    title.classList.toggle('long', next.prompt!.length > 100);
    poll(next, fresh);
  }

  if (phase === 'reveal') {
    if (before) reveal(next);
    else say("You're in from the next question");
  }

  if (fresh) stage.celebrate(phase === 'finished');

  if (phase === 'finished') {
    const best = Math.max(...players.map(({ depth }) => depth));
    const winners = players.filter(({ depth }) => depth === best).map(({ name }) => name);
    count.textContent = 'The end';
    const place = players.filter(({ depth }) => depth > you.depth).length + 1;
    note.textContent = `You came ${ordinal(place)} with ${km(you.depth)}${host ? '' : `. ${next.host} can start another game.`}`;
    if (!fresh) return;
    title.textContent = 'And the winner is…';
    note.hidden = true;
    ending = setTimeout(() => {
      title.textContent = winners.length > 3 ? `A ${winners.length}-way tie!` : `${list(winners)} ${winners.length > 1 ? 'win' : 'wins'}!`;
      note.hidden = false;
      play('cheer');
    }, 2600);
  }
}

function reject(text: string) {
  play('wrong');
  form.classList.remove('sent');
  shake(form);
  react('cross', 1.2);
  note.textContent = `“${text}” isn't on the list`;
  claim.hidden = !state!.players.some(({ name, connected }) => connected && name !== state!.you);
  guess.select();
}

function suggest(text: string) {
  play('suggest');
  form.classList.remove('sent');
  form.animate({ scale: ['1', '1.03', '1'] }, { duration: 220 });
  guess.value = text;
  note.textContent = 'Did you mean this? Press enter again to lock it in';
}

guess.oninput = () => {
  claim.hidden = true;
  send({ type: 'draft', text: guess.value });
  stage.leap(state!.you, 5);
};

home.onclick = () => location.assign(HOME_URL);

const send = (message: object) => socket.send(JSON.stringify(message));

form.onsubmit = (event) => {
  event.preventDefault();
  if (!guess.value.trim()) return;
  send({ type: 'guess', text: guess.value });
  form.classList.add('sent');
};
// Keeps a phone's keyboard open
form.querySelector('button')!.onpointerdown = (event) => event.preventDefault();

claim.onclick = () => send({ type: 'claim', text: guess.value });

start.onclick = () => send({ type: 'start' });

invite.onclick = async () => {
  await navigator.clipboard.writeText(`${HOME_URL}?${new URLSearchParams({ room })}`);
  invite.textContent = 'Copied!';
  play('copy');
  setTimeout(() => (invite.textContent = 'Copy invite'), 1500);
};

board.onanimationstart = ({ animationName, target }) => {
  if (animationName === 'pop') play('row');
  else if ((target as Element).closest('.you')) play('wrong');
};

const showSound = () => sound.classList.toggle('muted', isMuted());
// The first tap anywhere turns sound on, even here
let waking = false;
sound.onpointerdown = () => (waking = !isAwake());
sound.onclick = () => {
  if (!waking) mute();
  waking = false;
  showSound();
};
showSound();
awake.then(() => {
  if (state?.phase === 'waiting') cry(actors(state).find(({ you }) => you)!.character.id);
});

let tries = 0;

function connect() {
  socket = new WebSocket(`/ws${location.search}`);
  const hanging = setTimeout(() => socket.close(), 4000);
  socket.onopen = () => clearTimeout(hanging);
  socket.onmessage = (event) => {
    lost.hidden = true;
    tries = 0;
    const message = JSON.parse(event.data);
    if ('rejected' in message) reject(message.rejected);
    else if ('suggested' in message) suggest(message.suggested);
    else render(message);
  };
  socket.onclose = () => {
    clearTimeout(hanging);
    lost.textContent = 'Reconnecting…';
    if (lost.hidden) play('leave');
    lost.hidden = false;
    if (++tries > TRIES) location.replace(`${HOME_URL}?${new URLSearchParams({ room })}`);
    else setTimeout(connect, 1000);
  };
}

connect();

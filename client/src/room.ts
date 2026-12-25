const HOME_URL = 'https://kathirm.com/krillion/';

interface Player {
  name: string;
  connected: boolean;
  depth: number;
  locked: boolean;
  answer: string | null;
  gained: number | null;
}

interface State {
  phase: 'waiting' | 'question' | 'reveal' | 'finished';
  you: string;
  host: string;
  number: number;
  questions: number;
  prompt: string | null;
  remaining: number;
  playing: boolean;
  players: Player[];
}

const room = new URLSearchParams(location.search).get('room')!;

const invite = document.querySelector<HTMLAnchorElement>('#invite')!;
const title = document.querySelector('#title')!;
const status = document.querySelector('#status')!;
const form = document.querySelector<HTMLFormElement>('#guess')!;
const guess = form.querySelector('input')!;
const list = document.querySelector('#players')!;
const start = document.querySelector<HTMLButtonElement>('#start')!;

let socket: WebSocket;
let countdown: number;

invite.href = invite.textContent = `${HOME_URL}?${new URLSearchParams({ room })}`;

function describe({ name, connected, depth, locked, answer, gained }: Player, phase: State['phase']) {
  const parts = [name, `${depth / 1000} km`];
  if (phase === 'question') parts.push(locked ? 'locked in' : 'thinking');
  if (phase === 'reveal') parts.push(answer ? `${answer} +${gained! / 1000} km` : 'no answer');
  if (!connected) parts.push('away');
  return parts.join(' · ');
}

function tick(ends: number) {
  status.textContent = String(Math.max(0, Math.ceil((ends - performance.now()) / 1000)));
}

function render(state: State) {
  const { phase, prompt, number, questions, players } = state;
  const you = players.find((player) => player.name === state.you)!;
  const guessing = phase === 'question' && state.playing && !you.locked;

  title.textContent = { waiting: 'waiting for host', finished: 'final depths' }[phase as string] ?? `${number}/${questions} ${prompt}`;

  clearInterval(countdown);
  status.textContent = phase === 'question' && you.locked ? `locked in: ${you.answer}` : '';
  if (guessing) {
    const ends = performance.now() + state.remaining * 1000;
    tick(ends);
    countdown = setInterval(tick, 200, ends);
  }

  if (guessing && form.hidden) {
    guess.value = '';
    guess.placeholder = 'your answer';
  }
  form.hidden = !guessing;
  start.hidden = state.host !== state.you || !['waiting', 'finished'].includes(phase);

  const ranked = players.toSorted((a, b) => b.depth - a.depth);
  list.replaceChildren(
    ...ranked.map((player) => {
      const item = document.createElement('li');
      item.textContent = describe(player, phase);
      return item;
    }),
  );
}

form.onsubmit = (event) => {
  event.preventDefault();
  socket.send(JSON.stringify({ type: 'guess', text: guess.value }));
};

start.onclick = () => socket.send(JSON.stringify({ type: 'start' }));

function connect() {
  socket = new WebSocket(`/ws${location.search}`);
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if ('rejected' in message) {
      guess.value = '';
      guess.placeholder = `not "${message.rejected}"`;
    } else if ('suggested' in message) guess.value = message.suggested;
    else render(message);
  };
  socket.onclose = () => setTimeout(connect, 1000);
}

connect();

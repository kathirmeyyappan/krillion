import './fonts';
import { JOIN_URL } from './join';
import { km } from './state';

/** A finished game, with everyone who ever joined the room, best first. */
interface Game {
  at: string;
  room: string;
  players: { name: string; depth: number }[];
  questions: number;
  seconds: number;
  repeats: boolean;
  voting: boolean;
  auto_next: boolean;
  public: boolean;
}

const status = document.querySelector<HTMLElement>('#status')!;
const when = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function who(players: Game['players']) {
  const [details, summary, list] = ['details', 'summary', 'ol'].map((tag) => document.createElement(tag));
  summary.textContent = 'Show';
  list.append(
    ...players.map(({ name, depth }) => {
      const player = document.createElement('li');
      player.textContent = `${name} · ${km(depth)}`;
      return player;
    }),
  );
  details.append(summary, list);
  return details;
}

function row({ at, room, players, ...game }: Game) {
  const winners = players.filter(({ depth }) => depth && depth === players[0].depth).map(({ name }) => name);
  const tr = document.createElement('tr');
  const cells = [
    room,
    players.length,
    who(players),
    winners.join(', ') || 'Nobody',
    when.format(new Date(at)),
    game.questions,
    game.seconds,
    game.repeats ? 'Allowed' : 'Banned',
    game.voting ? 'Vote' : 'No vote',
    game.auto_next ? 'Auto' : 'Manual',
    game.public ? 'Public' : 'Private',
  ];
  for (const cell of cells) tr.insertCell().append(cell instanceof Node ? cell : String(cell));
  return tr;
}

try {
  const answer = await fetch(`${JOIN_URL}/logins`);
  if (!answer.ok) throw new Error(answer.statusText);
  const games: Game[] = await answer.json();
  document.querySelector('tbody')!.append(...games.map(row));
  status.textContent = games.length ? '' : 'No games yet';
} catch {
  status.textContent = 'Could not load. Try again in a moment.';
}

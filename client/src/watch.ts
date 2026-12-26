import './fonts';
import { rank, row } from './board';
import { Camera } from './camera';
import { Cast } from './cast';
import { connect, room } from './connection';
import { Hud } from './hud';
import { highlights, passes, type Pass } from './passes';
import { cry, play } from './sound';
import type { Actor } from './stage';
import { actors, km, LEVELS, list, ordinal, RESULTS_SECONDS, said, type State } from './state';
import { countDown, getSet, stopTimers } from './timers';
import { Outing } from './world/rides';
import './wake';
import { Route } from './world/route';

/** Most players on the screen at once. */
const CAMERAS = 6;
/** Most answers on the board, from the best. */
const ANSWERS = 18;
/** Seconds until the cameras move on, when there are more. */
const TURN = 5;
/** Rows in the standings. */
const ROWS = 16;
const REPLAY_SPEED = 0.3;
/** Kilometres between people who can share a camera. */
const CLOSE = 0.4;
/** Seconds of the ride before the moment it is about. */
const LEAD = 0.8;

const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const [grid, sign, board, count, title, note, clock, go, panel] = ['#cameras', '#sign', '#board', '#count', '#title', '#note', '#clock', '#go', '.panel'].map(find);

let state: State | undefined;
let cameras: Camera[] = [];
let replay: Camera;
/** Whose cameras are on. */
let stars: string[] = [];
/** The best moment of the last rides, and everyone as they were before them. */
let best: { everyone: Actor[]; star: string; time: number; text: string } | undefined;
let timers: number[] = [];

const later = (seconds: number, act: () => void) => timers.push(setTimeout(act, seconds * 1000));

function setUp({ seed }: State) {
  const route = new Route(seed, 12);
  const cast = new Cast();
  const hud = new Hud(document.body, ROWS);
  cameras = Array.from({ length: CAMERAS }, (_, i) => new Camera(grid, route, cast, i ? undefined : hud));
  replay = new Camera(grid, route, cast);
  replay.root.classList.add('replay');
  replay.root.hidden = true;
  // Far enough to have loaded every biome
  cameras[0].stage.ready(100);
  hear(cameras[0]);
}

function hear(camera: Camera) {
  for (const { stage } of [...cameras, replay]) stage.loud = stage === camera.stage;
}

/** Everyone, as seen by the camera on one of them. */
const seenBy = (everyone: Actor[], star: string) => everyone.map((actor) => ({ ...actor, you: actor.name === star }));

/** Points the cameras at players. Without any, a single one shows everybody. */
function show(everyone: Actor[], names: string[] = []) {
  const wide = !names.length;
  stars = wide ? everyone.slice(0, 1).map(({ name }) => name) : names;
  const shots = Math.max(1, stars.length);
  grid.dataset.shots = String(shots);
  grid.classList.toggle('wide', wide);
  cameras.forEach((camera, i) => {
    camera.root.hidden = i >= shots;
    camera.stage.small = shots > 1;
    camera.stage.named = wide;
    camera.stage.actors = i < shots ? seenBy(everyone, stars[i]) : [];
  });
}

/** Between rides, everyone who stands together shares a camera. When there are too many, they take turns. */
function visit() {
  const everyone = actors(state!);
  const groups: Actor[] = [];
  for (const actor of [...everyone].sort((a, b) => b.km - a.km)) if (!groups.length || groups.at(-1)!.km - actor.km > CLOSE) groups.push(actor);
  const from = Math.min((page % Math.ceil(groups.length / CAMERAS)) * CAMERAS, Math.max(0, groups.length - CAMERAS));
  show(everyone, groups.length > 1 ? groups.slice(from, from + CAMERAS).map(({ name }) => name) : []);
}

let page = 0;
setInterval(() => {
  if (!state || !['ready', 'question', 'unlisted', 'vote'].includes(state.phase)) return;
  page++;
  visit();
}, TURN * 1000);

const tell = (text: string) => {
  if (title.textContent === text) return;
  title.textContent = text;
  title.classList.toggle('long', text.length > 100);
  title.animate({ opacity: [0, 1], translate: ['0 14px', '0'] }, { duration: 260, easing: 'ease-out' });
};

/** Big, over the road. */
function announce(small: string, big: string) {
  [sign.querySelector('p')!.textContent, sign.querySelector('h1')!.textContent] = [small, big];
}

const describe = ({ who, past, place: n }: Pass) => `${who.name} passes ${past.length > 3 ? `${past.length} players` : list(past.map(({ name }) => name))} for ${n === 1 ? 'the lead' : ordinal(n)}!`;

/** Shrinks the answers until they all show. */
function fit(answers: HTMLElement) {
  let size = 1;
  do answers.style.setProperty('--size', String(size));
  while (answers.scrollHeight > answers.clientHeight && (size -= 0.05) > 0.2);
}

/** Votes on each answer, as they come in. */
function poll({ claims, prompt }: State, fresh: boolean) {
  const shown = claims.slice(0, ANSWERS);
  if (fresh) {
    rank(
      'Should these answers count?',
      shown.map(({ answer }) => {
        const item = document.createElement('li');
        const [name, bar] = ['strong', 'div'].map((tag) => document.createElement(tag));
        name.textContent = answer;
        bar.append(document.createElement('b'), document.createElement('b'));
        item.append(name, bar);
        return [0, item];
      }),
      1,
    );
    const question = document.createElement('small');
    question.textContent = `“${prompt}”`;
    board.querySelector('h2')!.append(question);
  }
  shown.forEach(({ yes, no }, i) => {
    const item = board.querySelectorAll('li')[i];
    item.style.setProperty('--yes', `${yes + no ? (yes / (yes + no)) * 100 : 50}%`);
    item.dataset.lead = yes > no ? 'yes' : yes + no ? 'no' : '';
    [`Yes ${yes}`, `No ${no}`].forEach((votes, side) => {
      const half = item.querySelectorAll('b')[side];
      if (half.textContent === votes) return;
      half.textContent = votes;
      if (fresh) return;
      half.animate({ filter: ['brightness(1.8)', 'none'] }, { duration: 400, easing: 'ease-out' });
      play('pop');
    });
  });
  if (fresh) fit(board.querySelector('ol')!);
}

/** Who to say it about. */
const who = (names: string[], one: string, many: string) => `${names.length > 3 ? `${names.length} players` : list(names)} ${names.length > 1 ? many : one}`;

/** What everyone said, then their rides. */
function reveal(now: State) {
  const everyone = actors(now, true);
  const answers = new Map(now.players.map((player) => [player.name, player]));
  const furthest = [...everyone].sort((a, b) => b.gained - a.gained);
  const top = furthest.filter(({ gained }) => gained && gained === furthest[0].gained);
  const news = highlights(passes(everyone));
  // One of every ride, then whoever has something to show for it
  const riding = [...top, ...news.flatMap(({ who, past }) => [who, ...past]), ...furthest].filter(({ gained }) => gained);
  const rides = new Map([...riding].reverse().map((actor) => [actor.ride!.id, actor]));
  const picked = [...new Set([...rides.values(), ...riding])]
    // One camera is enough for people who ride together
    .filter((actor, i, all) => all.findIndex((other) => other.gained === actor.gained && Math.abs(other.km - actor.km) < CLOSE) === i)
    .slice(0, CAMERAS);
  const riders = furthest.filter((actor) => picked.includes(actor));
  show(everyone, riders.map(({ name }) => name));

  rank(
    now.prompt!,
    furthest.slice(0, ANSWERS).map((actor) => [actor.gained, row(actor, said(answers.get(actor.name)!), `+${actor.gained.toFixed(1)} km`)]),
  );
  const leaders = top.map(({ name }) => name);
  tell(top.length ? `${who(leaders, 'goes', 'go')} furthest!` : 'Nobody got one');
  note.textContent = now.prompt;
  play(top.length ? 'end' : 'aww');

  const longest = furthest[0];
  best = undefined;
  if (longest.gained) {
    const pass = news.find(({ place }) => place === Math.min(...news.map(({ place }) => place)));
    const { ride } = longest;
    const outing = new Outing(longest.km, longest.gained, ride);
    best = pass
      ? { everyone, star: pass.who.name, time: pass.time, text: describe(pass) }
      : { everyone, star: longest.name, time: outing.done / 2, text: `${longest.name} goes ${longest.gained.toFixed(1)} km with “${answers.get(longest.name)!.answer}”` };
  }

  later(RESULTS_SECONDS, () => {
    board.hidden = true;
    if (!longest.gained) return;
    play('start');
    riders.forEach(({ name, gained, ride }, i) => {
      cameras[i].say(`${answers.get(name)!.answer} +${gained.toFixed(1)}`, LEVELS[ride!.id][1]);
      cameras[i].stage.go();
    });
    tell(`${LEVELS[longest.ride!.id][0]}! ${who(leaders, 'goes', 'go')} ${longest.gained.toFixed(1)} km`);
    for (const pass of news) {
      later(pass.time, () => {
        tell(describe(pass));
        cameras[riders.indexOf(pass.who)]?.flash();
      });
    }
    const [first, second] = [...now.players].sort((a, b) => b.depth - a.depth);
    if (second) later(Math.max(...riders.map(({ km, gained, ride }) => new Outing(km, gained, ride).done)), () => tell(first.depth > second.depth ? `${first.name} leads ${second.name} by ${km(first.depth - second.depth)}` : `${first.name} and ${second.name} share the lead`));
  });
}

function render(next: State) {
  const before = state;
  state = next;
  const { phase, players, number } = next;
  const fresh = before?.phase !== phase || before.number !== number;
  if (phase === 'reveal' && before && !fresh) return;
  if (!cameras.length) setUp(next);

  const everyone = actors(next);
  if (phase === 'waiting' || phase === 'finished') show(everyone);
  else if (phase !== 'reveal' || !before) visit();
  cameras[0].stage.warm();
  stopTimers();
  if (fresh) {
    timers.forEach(clearTimeout);
    timers = [];
    board.hidden = replay.root.hidden = true;
    hear(cameras[0]);
    clock.textContent = '';
    note.textContent = '';
    for (const camera of cameras) camera.say('');
    cameras[0].stage.celebrate(phase === 'finished');
    if (before) play(phase === 'question' ? 'go' : 'swish');
  }
  document.body.dataset.phase = phase;
  sign.hidden = phase !== 'waiting' && phase !== 'unlisted';
  board.classList.toggle('votes', phase === 'vote');
  clock.hidden = phase !== 'question' && phase !== 'vote';
  panel.classList.toggle('timed', !clock.hidden);
  go.hidden = phase !== 'ready';
  count.textContent = `Room ${room} · Question ${number} of ${next.questions}`;

  if (phase === 'waiting') {
    const here = players.filter(({ connected }) => connected).length;
    announce('Join at kathirm.com/krillion', room);
    count.textContent = 'Room ' + room;
    tell(here ? `${here} ${here > 1 ? 'players are' : 'player is'} here` : 'Nobody is here yet');
    note.textContent = (here ? `${next.host} starts the game. ` : '') + 'Click anywhere for sound and full screen.';
  }

  if (phase === 'ready') {
    getSet(next, () => stars.forEach((name, i) => cameras[i].stage.leap(name, 16)));
    if (fresh && best && number > 1) {
      replay.root.hidden = false;
      replay.stage.small = false;
      replay.stage.replay(seenBy(best.everyone, best.star), Math.max(0, best.time - LEAD), REPLAY_SPEED);
      hear(replay);
      tell(best.text);
    } else if (fresh) tell(number > 1 ? 'Next question' : 'Get ready');
    note.textContent = `Everyone answers at once, in ${next.seconds} seconds. The rarer the answer, the further it goes.`;
  }

  if (phase === 'question') {
    countDown(next);
    tell(next.prompt!);
    const [locked, playing] = [players.filter(({ locked }) => locked), players.filter(({ connected, locked }) => connected || locked)];
    note.textContent = `${locked.length} of ${playing.length} locked in`;
  }

  if (phase === 'unlisted' && fresh) {
    announce('Some players added answers not in the database…', 'Time to vote!');
    sign.animate({ scale: [0.4, 1.12, 1], opacity: [0, 1, 1] }, { duration: 500, easing: 'ease-out' });
    tell(next.prompt!);
    note.textContent = 'Get your phones ready';
    play('suggest');
  }

  if (phase === 'vote') {
    countDown(next);
    tell('Vote on your own screen');
    note.textContent = 'An answer is worth 60 points if more say yes than no.';
    poll(next, fresh);
  }

  if (phase === 'reveal' && before) reveal(next);

  if (phase === 'finished' && fresh) {
    const most = Math.max(...players.map(({ depth }) => depth));
    const winners = players.filter(({ depth }) => depth === most).map(({ name }) => name);
    count.textContent = `Room ${room} · The end`;
    tell('And the winner is…');
    later(2.6, () => {
      tell(winners.length > 3 ? `${winners.length}-way tie!` : `${list(winners)} ${winners.length > 1 ? 'win' : 'wins'}!`);
      note.textContent = `${km(most)}. ${next.host} can start another game.`;
      play('cheer');
    });
  }

  if (before) {
    for (const [i, { name, connected, locked }] of players.entries()) {
      const was = before.players.find((player) => player.name === name);
      const arrived = connected && !was?.connected;
      const answered = phase === 'question' && locked && !was?.locked;
      if (arrived || answered) for (const { stage } of cameras) stage.leap(name, 34);
      if (arrived) cry(everyone[i].character.id);
      if (answered) play('pop');
    }
  }
}

addEventListener('click', ({ target }) => {
  if (!(target as Element).closest('button')) document.documentElement.requestFullscreen();
});

let idle: number;
addEventListener('pointermove', () => {
  document.body.classList.remove('idle');
  clearTimeout(idle);
  idle = setTimeout(() => document.body.classList.add('idle'), 2500);
});

connect('/watch', render);

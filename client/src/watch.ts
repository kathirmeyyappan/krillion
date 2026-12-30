import './fonts';
import { ballot, tally } from './ballot';
import { rank, row } from './board';
import { Camera } from './camera';
import { Cast } from './cast';
import { connect, room, send } from './connection';
import { Hud } from './hud';
import { highlights, passes, type Pass } from './passes';
import { adjust } from './settings';
import { cry, play } from './sound';
import type { Actor } from './stage';
import { actors, km, leader, LEVELS, list, ordinal, said, type State } from './state';
import { countDown, getSet, readOut, stopTimers } from './timers';
import { Outing, RIDES } from './world/rides';
import './wake';
import { Route } from './world/route';

/** Most players on the screen at once. */
const CAMERAS = 6;
/** Most rides on the screen at once. */
const SHOTS = 3;
/** Most rows on the board, from the best. Three columns of eight. */
const ANSWERS = 24;
/** Seconds until the cameras move on, when there are more. */
const TURN = 5;
/** Rows in the standings. */
const ROWS = 16;
/** Kilometres between people who can share a camera. */
const CLOSE = 0.4;

const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const [grid, sign, board, count, title, note, clock, go, start, panel, settings] = ['#cameras', '#sign', '#board', '#count', '#title', '#note', '#clock', '#go', '#start', '.panel', '#settings'].map(find);

let state: State | undefined;
/** What the TV has picked for the next game, when it is the host. */
let picked: ReturnType<typeof adjust>;
let cameras: Camera[] = [];
/** Whose cameras are on. */
let stars: string[] = [];
let timers: number[] = [];

const later = (seconds: number, act: () => void) => timers.push(setTimeout(act, seconds * 1000));

function setUp({ seed }: State) {
  const route = new Route(seed, 12);
  const cast = new Cast();
  const hud = new Hud(document.body, ROWS);
  cameras = Array.from({ length: CAMERAS }, (_, i) => new Camera(grid, route, cast, i ? undefined : hud));
  // The rest would only make noise
  for (const { stage } of cameras.slice(1)) stage.loud = false;
  // Far enough to have loaded every biome
  cameras[0].stage.ready(100);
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
  if (!state || !['ready', 'question', 'settled', 'unlisted', 'vote'].includes(state.phase)) return;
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
function poll({ claims, prompt }: State, everyone: Actor[], fresh: boolean) {
  const shown = claims.slice(0, ANSWERS);
  if (fresh) {
    rank(
      'How far should these answers go?',
      shown.map(({ answer, by }) => [0, ballot(answer, everyone.filter(({ name }) => by.includes(name)))]),
      1,
    );
    const question = document.createElement('small');
    question.textContent = `“${prompt}”`;
    board.querySelector('h2')!.append(question);
  }
  shown.forEach((claim, i) => tally(board.querySelectorAll('li')[i], claim, everyone));
  if (fresh) fit(board.querySelector('ol')!);
}

/** Who to say it about. */
const who = (names: string[], one: string, many: string) => `${names.length > 3 ? `${names.length} players` : list(names)} ${names.length > 1 ? many : one}`;

/** Whose rides to show. The main one is fast, with the most overtaking. Others need plenty of it too, and one of them should be slow. */
function shots(furthest: Actor[], all: Pass[]) {
  const fast = ({ ride }: Actor) => RIDES.indexOf(ride!) > 1;
  const busy = (actor: Actor) => all.flatMap(({ who, past }) => (who === actor ? past : past.filter((other) => other === actor))).length;
  const riders = furthest
    .filter(({ gained }) => gained)
    .sort((a, b) => Number(fast(b)) - Number(fast(a)) || busy(b) - busy(a))
    // One camera is enough for people who ride together
    .filter((actor, i, all) => all.findIndex((other) => other.ride === actor.ride && Math.abs(other.km - actor.km) < CLOSE) === i);
  const [main, ...others] = riders;
  const good = others.filter((actor) => busy(actor) >= Math.max(2, furthest.length / 4));
  const slow = good.find((actor) => !fast(actor));
  return main ? [main, ...new Set([slow ?? good[0], ...good].filter(Boolean))].slice(0, SHOTS) : [];
}

const remind = (now: State) => (note.textContent = now.phase === 'ride' || now.settings.auto_next || now.hosting ? now.prompt : `Waiting for ${leader(now)} to press Next`);

/** What everyone said, or their rides. */
function reveal(now: State) {
  const everyone = actors(now);
  const answers = new Map(now.players.map((player) => [player.name, player]));
  const furthest = [...everyone].sort((a, b) => b.gained - a.gained);
  const top = furthest.filter(({ gained }) => gained && gained === furthest[0].gained);
  const leaders = top.map(({ name }) => name);
  const all = passes(everyone);
  const riders = shots(furthest, all);
  if (riders.length) show(everyone, riders.map(({ name }) => name));
  else visit();
  remind(now);

  if (now.phase === 'ride' && !riders.length) {
    tell('Everyone got cooked');
    play('aww');
    return;
  }

  if (now.phase === 'ride') {
    riders.forEach(({ name, gained, ride }, i) => {
      cameras[i].say(`+${gained.toFixed(1)} km ${answers.get(name)!.answer}`, LEVELS[ride!.id][1]);
      cameras[i].stage.go();
    });
    const [longest] = furthest;
    tell(`${LEVELS[longest.ride!.id][0]}! ${who(leaders, 'goes', 'go')} ${longest.gained.toFixed(1)} km`);
    for (const pass of highlights(all)) {
      later(pass.time, () => {
        tell(describe(pass));
        cameras[riders.indexOf(pass.who)]?.flash();
      });
    }
    const [first, second] = [...now.players].sort((a, b) => b.depth - a.depth);
    if (second) later(Math.max(...riders.map(({ km, gained, ride }) => new Outing(km, gained, ride).done)), () => tell(first.depth > second.depth ? `${first.name} leads ${second.name} by ${km(first.depth - second.depth)}` : `${first.name} and ${second.name} share the lead`));
    return;
  }

  rank(
    now.prompt!,
    furthest.slice(0, ANSWERS).map((actor) => [actor.gained, row(actor, said(answers.get(actor.name)!), `+${actor.gained.toFixed(1)} km`)]),
  );
  tell(top.length ? `${who(leaders, 'goes', 'go')} furthest!` : 'Nobody got one');
  play(top.length ? 'end' : 'aww');
  if (now.settings.auto_next) readOut(now);
}

function render(next: State) {
  const before = state;
  state = next;
  const { phase, players, number } = next;
  const fresh = before?.phase !== phase || before.number !== number;
  const revealing = phase === 'reveal' || phase === 'ride';
  const leading = { waiting: 'Start', reveal: next.settings.auto_next ? '' : 'Next', finished: 'Play again' }[phase as string];
  start.textContent = leading ?? '';
  start.hidden = !leading || !next.hosting || !players.some(({ connected }) => connected);
  if (phase === 'finished' && next.hosting && settings.hidden) picked = adjust(next.settings);
  settings.hidden = phase !== 'finished' || !next.hosting;
  if (revealing && before && !fresh) return void remind(next);
  if (!cameras.length) setUp(next);

  const everyone = actors(next);
  if (phase === 'waiting' || phase === 'finished') show(everyone);
  else if (!revealing || !before) visit();
  cameras[0].stage.warm();
  stopTimers();
  if (fresh) {
    timers.forEach(clearTimeout);
    timers = [];
    board.hidden = true;
    clock.textContent = '';
    note.textContent = '';
    for (const camera of cameras) camera.say('');
    cameras[0].stage.celebrate(phase === 'finished');
    if (before) play(phase === 'question' ? 'go' : phase === 'ride' ? 'start' : 'swish');
  }
  document.body.dataset.phase = phase;
  sign.hidden = phase !== 'waiting' && phase !== 'unlisted';
  board.classList.toggle('votes', phase === 'vote');
  board.classList.toggle('standings', phase === 'ready');
  clock.hidden = phase !== 'question' && phase !== 'vote';
  panel.classList.toggle('timed', !clock.hidden);
  go.hidden = phase !== 'ready';
  count.textContent = `Room ${room} · Question ${number} of ${next.settings.questions}`;

  if (phase === 'waiting') {
    const here = players.filter(({ connected }) => connected).length;
    announce('Join at krillion.kathirm.com', room);
    count.textContent = 'Room ' + room;
    tell(here ? `${here} ${here > 1 ? 'players are' : 'player is'} here` : 'Nobody is here yet');
    note.textContent = (here && !next.hosting ? `Waiting for ${leader(next)} to start. ` : '') + 'Click anywhere for sound and full screen.';
  }

  if (phase === 'ready') {
    getSet(next, () => stars.forEach((name, i) => cameras[i].stage.leap(name, 16)));
    if (fresh) tell(number > 1 ? 'Next question' : 'Get ready');
    if (fresh && number > 1) {
      const standings = everyone.map((actor): [number, HTMLElement] => [actor.km, row(actor, String(everyone.filter(({ km }) => km > actor.km).length + 1), `${actor.km.toFixed(1)} km`)]);
      rank('Standings', standings.sort(([a], [b]) => b - a).slice(0, ANSWERS), 1);
    }
    note.textContent = next.settings.repeats ? `Everyone answers at once, in ${next.settings.seconds} seconds. The rarer the answer, the further it goes.` : 'No repeats allowed!';
  }

  if (phase === 'question' || phase === 'settled') {
    if (phase === 'question') countDown(next);
    tell(phase === 'question' ? next.prompt! : next.remaining ? "Everyone's in!" : "Time's up!");
    const [locked, playing] = [players.filter(({ locked }) => locked), players.filter(({ connected, locked }) => connected || locked)];
    note.textContent = `${locked.length} of ${playing.length} locked in${next.settings.repeats ? '' : '. No repeats allowed!'}`;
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
    note.textContent = 'Each answer goes as far as the average vote.';
    poll(next, everyone, fresh);
  }

  if (phase === 'reveal' || (phase === 'ride' && before)) reveal(next);

  if (phase === 'finished' && fresh) {
    const most = Math.max(...players.map(({ depth }) => depth));
    const winners = players.filter(({ depth }) => depth === most).map(({ name }) => name);
    count.textContent = `Room ${room} · The end`;
    tell('And the winner is…');
    later(2.6, () => {
      tell(winners.length > 3 ? `${winners.length}-way tie!` : `${list(winners)} ${winners.length > 1 ? 'win' : 'wins'}!`);
      note.textContent = km(most) + (next.hosting ? '' : `. Only ${leader(next)} can start another game.`);
      play('cheer');
    });
  }

  if (before) {
    for (const [i, { name, connected, locked }] of players.entries()) {
      const was = before.players.find((player) => player.name === name);
      const arrived = connected && !was?.connected;
      const answered = ['question', 'settled'].includes(phase) && locked && !was?.locked;
      if (arrived || answered) for (const { stage } of cameras) stage.leap(name, 34);
      if (arrived) cry(everyone[i].character.id);
      if (answered) play('pop');
    }
  }
}

addEventListener('click', ({ target }) => {
  if (!(target as Element).closest('button, #settings')) document.documentElement.requestFullscreen();
});

start.onclick = () => send(state!.phase === 'reveal' ? { type: 'next' } : { type: 'start', settings: settings.hidden ? {} : picked() });

let idle: number;
addEventListener('pointermove', () => {
  document.body.classList.remove('idle');
  clearTimeout(idle);
  idle = setTimeout(() => document.body.classList.add('idle'), 2500);
});

connect('/watch', render);

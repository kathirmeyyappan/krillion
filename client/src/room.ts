import './fonts';
import { dock } from './dock';
import { ballot, level, tally, VOTES } from './ballot';
import { rank, row } from './board';
import { connect, HOME_URL, room, send } from './connection';
import { badge, Hud } from './hud';
import { adjust } from './settings';
import { shake } from './shake';
import { awake, cry, isAwake, isMuted, mute, play, type Sound } from './sound';
import { Stage, type Actor } from './stage';
import { actors, km, leader, LEVELS, list, ordinal, said, type Player, type State } from './state';
import { countDown, getSet, readOut, stopTimers } from './timers';
import type { Mood } from './world/characters';
import './wake';
import { Route } from './world/route';

const find = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const panel = find('.panel');
const [count, clock, title, locked, note] = ['#count', '#clock', '#title', '#locked', '#note'].map((id) => find(id));
const [crew, board, caption, gain, go, start, invite, home, sound, claim, claims, onward, wait, settings] = ['#crew', '#board', '#caption', '#gain', '#go', '#start', '#invite', '#home', '#mute', '#claim', '#claims', '#onward', '#wait', '#settings'].map((id) => find(id));
const form = find<HTMLFormElement>('#guess');
const guess = find<HTMLInputElement>('#guess input');

/** Instead of how rare an answer was, for no kilometres. */
const NOTHING = ['No ball?', '#ff9d9d'];

let state: State | undefined;
let stage: Stage;
/** What the host has picked for the next game. */
let picked: ReturnType<typeof adjust>;
let calming: number;
let pending: number;

function react(mood: Mood, seconds: number) {
  stage.mood = mood;
  clearTimeout(calming);
  calming = setTimeout(() => (stage.mood = undefined), seconds * 1000);
}

/** What became of what you typed. */
const FATES: Record<string, [note: string, mood: Mood, sound: Sound]> = {
  'locked in': ['Locked in!', 'happy', 'lock'],
  'up for a vote': ['Not on the list. Up for a vote!', 'happy', 'suggest'],
  'not on the list': ['Not on the list', 'cross', 'wrong'],
  'already used': ['', 'cross', 'wrong'],
  'no answer': ['', 'sad', 'aww'],
};

function alreadyUsed([name, number]: NonNullable<State['usedBy']>) {
  const when = ['this round', 'last round'][state!.number - number] ?? `in round ${number}`;
  return `${name === state!.you ? 'You' : name} already used that ${when}!`;
}

/** Slams your answer down, corrected first if it needs to be. */
function settle({ playing, remaining, usedBy }: State, { answer, verdict }: Player, corrected: boolean) {
  title.textContent = remaining ? "Everyone's in!" : "Time's up!";
  title.classList.remove('long');
  if (!playing) return void (note.textContent = "You're in from the next question");
  const fate = answer ? (verdict ?? 'locked in') : 'no answer';
  const [text, mood, sound] = FATES[fate];
  const land = () => {
    locked.textContent = answer ?? 'No answer';
    locked.dataset.fate = fate;
    note.textContent = fate === 'already used' ? alreadyUsed(usedBy!) : text;
    note.classList.toggle('error', sound === 'wrong');
    if (sound === 'wrong') shake(locked);
    else locked.animate({ scale: [1.5, 0.94, 1], opacity: [0, 1, 1], offset: [0, 0.6, 1] }, { duration: 320, easing: 'ease-in' });
    react(mood, 2.4);
    play(sound);
  };
  if (!corrected) return land();
  locked.textContent = guess.value;
  locked.dataset.fate = 'typed';
  pending = setTimeout(land, 700);
}

/** Shows what everyone said. */
function reveal(now: State, everyone: Actor[]) {
  rank(
    now.prompt!,
    now.players.map((player, i) => [player.gained ?? 0, row(everyone[i], said(player), `+${km(player.gained ?? 0)}`)]),
  );
  const { gained } = everyone.find(({ you }) => you)!;
  clearTimeout(calming);
  stage.mood = gained ? 'happy' : undefined;
  if (now.playing) play(gained ? 'end' : 'aww');
  if (now.settings.auto_next) readOut(now);
}

/** Takes everyone as far as their answer got them. */
function depart(now: State, everyone: Actor[]) {
  const { verdict } = now.players.find(({ name }) => name === now.you)!;
  const { gained, ride } = everyone.find(({ you }) => you)!;
  stage.mood = undefined;
  if (now.playing) flash(gained ? LEVELS[ride!.id] : NOTHING, `+${gained.toFixed(1)} km`, gained ? 'start' : 'aww');
  if (!now.playing) say("You're in from the next question");
  else if (!gained) say(`${verdict ? verdict[0].toUpperCase() + verdict.slice(1) : 'No answer'}, so no ride this time`);
  stage.go();
}

/** Big, and gone before the ride sets off. */
function flash([level, colour]: string[], distance: string, sound: Sound) {
  [gain.children[0].textContent, gain.children[1].textContent] = [level, distance];
  gain.style.color = colour;
  gain.animate({ scale: [0.3, 1.15, 1, 1, 1.1], opacity: [0, 1, 1, 1, 0], offset: [0, 0.12, 0.2, 0.8, 1] }, { duration: 1800, easing: 'ease-out' });
  play(sound);
}

function say(text: string) {
  caption.textContent = text;
  caption.hidden = false;
}

/** Everyone else decides how far an answer goes. */
function poll({ claims: all, prompt, you }: State, everyone: Actor[], fresh: boolean) {
  title.textContent = 'How far should these answers go?';
  note.textContent = `“${prompt}”`;
  if (fresh) {
    claims.replaceChildren(
      ...all.map(({ answer, by }, i) => {
        const item = ballot(answer, everyone.filter(({ name }) => by.includes(name)));
        item.style.animationDelay = `${i * 0.1}s`;
        if (by.includes(you)) return item;
        const buttons = document.createElement('nav');
        buttons.append(
          ...VOTES.map((metres) => {
            const button = document.createElement('button');
            button.className = 'quiet';
            button.value = String(metres);
            button.textContent = String(metres / 1000);
            button.ariaLabel = `${km(metres)} for ${answer}`;
            button.style.setProperty('--level', level(metres));
            button.onclick = () => send({ type: 'vote', answer, metres });
            return button;
          }),
        );
        item.firstChild!.after(buttons);
        return item;
      }),
    );
  }
  all.forEach((claim, i) => {
    tally(claims.children[i], claim, everyone);
    for (const button of claims.children[i].querySelectorAll('button')) button.ariaPressed = String(claim.votes[you] === Number(button.value));
  });
}

function render(next: State) {
  const before = state;
  state = next;
  const { phase, players, number } = next;
  const fresh = before?.phase !== phase || before.number !== number;
  const choosing = phase === 'reveal' && !next.settings.auto_next;
  onward.hidden = !choosing || !next.hosting;
  wait.hidden = !choosing || next.hosting;
  wait.textContent = `Waiting for ${leader(next)} to press Next`;
  if (['settled', 'reveal', 'ride'].includes(phase) && before && !fresh) return;

  if (!stage) {
    stage = new Stage(find<HTMLCanvasElement>('canvas'), new Route(next.seed), new Hud(document.body));
    dock(panel, stage);
  }
  const you = players.find(({ name }) => name === next.you)!;
  const host = next.hosting;
  const guessing = phase === 'question' && next.playing && !you.locked;
  const everyone = (stage.actors = actors(next));
  // Far enough for the longest ride, so nothing loads during one
  if (!['reveal', 'ride'].includes(phase) || !before) stage.ready(you.depth / 1000 + 12);
  stage.warm();
  stopTimers();
  if (fresh) {
    clearTimeout(pending);
    note.hidden = false;
  }
  if (fresh) clock.textContent = '';

  panel.hidden = phase === 'reveal' || phase === 'ride';
  clock.hidden = phase !== 'question' && phase !== 'vote';
  panel.classList.toggle('timed', !clock.hidden);
  claims.hidden = phase !== 'vote';
  panel.classList.toggle('voting', phase === 'vote');
  form.hidden = !guessing;
  locked.hidden = !(phase === 'question' && you.locked) && !(phase === 'settled' && next.playing);
  panel.classList.toggle('settled', phase === 'settled');
  crew.hidden = invite.hidden = phase !== 'waiting';
  home.hidden = phase !== 'finished';
  if (phase === 'finished' && host && settings.hidden) picked = adjust(next.settings);
  settings.hidden = phase !== 'finished' || !host;
  start.hidden = !host || !['waiting', 'finished'].includes(phase);
  start.textContent = phase === 'finished' ? 'Play again' : 'Start';
  go.hidden = phase !== 'ready';
  if (fresh) board.hidden = caption.hidden = true;
  if (fresh || !guessing) {
    note.textContent = '';
    note.classList.remove('error');
    claim.hidden = true;
  }

  if (before) {
    for (const [i, { name, connected, locked }] of players.entries()) {
      const was = before.players.find((player) => player.name === name);
      const arrived = connected && !was?.connected;
      const answered = ['question', 'settled'].includes(phase) && locked && !was?.locked;
      if (arrived || answered) stage.leap(name, 34);
      if (arrived) cry(everyone[i].character.id);
      if (answered && !(phase === 'settled' && name === next.you)) play(name === next.you ? 'lock' : 'pop');
      if (was?.connected && !connected) play('leave');
    }
    if (fresh && !['question', 'settled', 'ride'].includes(phase)) play('swish');
  }

  if (phase === 'waiting') {
    count.textContent = `Room ${room}`;
    title.textContent = host ? "Start when everyone's here" : `Waiting for ${leader(next)} to start`;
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
    getSet(next, () => stage.leap(next.you, 16));
    count.textContent = `Question ${number} of ${next.settings.questions}`;
    title.textContent = number > 1 ? 'Next question in' : 'First question in';
    note.textContent = `${next.settings.repeats ? 'Everyone answers at once.' : 'No repeats allowed!'} You have ${next.settings.seconds} seconds.`;
    if (fresh && number > 1) rank('Standings', players.map(({ depth }, i) => [depth, row(everyone[i], '', km(depth))]), 1);
  }

  if (phase === 'question') {
    countDown(next);
    if (fresh) play('go');
    if (fresh) title.animate({ opacity: [0, 1], translate: ['0 14px', '0'] }, { duration: 260, easing: 'ease-out' });
    count.textContent = `Question ${number} of ${next.settings.questions}`;
    title.textContent = next.prompt;
    title.classList.toggle('long', next.prompt!.length > 100);
    if (!next.playing) note.textContent = "You're in from the next question";
    if (you.locked) {
      const thinking = players.filter(({ locked, connected }) => connected && !locked).map(({ name }) => name);
      locked.textContent = you.answer;
      locked.dataset.fate = you.verdict ?? 'locked in';
      if (!before?.players.find(({ name }) => name === next.you)?.locked) react('happy', 2.4);
      note.textContent = `${you.verdict ? 'Up for a vote' : 'Locked in'}! Waiting for ${thinking.length > 3 ? `${thinking.length} others` : list(thinking)}`;
    } else if (fresh && guessing) {
      stage.mood = undefined;
      note.textContent = next.settings.repeats ? 'Think of one nobody else will. Wrong guesses are free.' : 'No repeats allowed!';
      form.classList.remove('sent');
      guess.value = '';
      guess.focus({ preventScroll: true });
    }
  }

  if (phase === 'settled') settle(next, you, !before?.players.find(({ name }) => name === next.you)?.locked && !!guess.value.trim() && guess.value.trim() !== you.answer);

  if (phase === 'unlisted') {
    count.textContent = 'Vote';
    title.textContent = 'Some players added answers not in the database…';
    title.classList.remove('long');
    note.textContent = 'Time to vote!';
    if (fresh) play('suggest');
  }

  if (phase === 'vote') {
    countDown(next);
    title.classList.remove('long');
    poll(next, everyone, fresh);
  }

  if (phase === 'reveal') reveal(next, everyone);

  if (phase === 'ride') {
    if (before) depart(next, everyone);
    else say("You're in from the next question");
  }

  if (fresh) stage.celebrate(phase === 'finished');

  if (phase === 'finished') {
    const best = Math.max(...players.map(({ depth }) => depth));
    const winners = players.filter(({ depth }) => depth === best).map(({ name }) => name);
    count.textContent = 'The end';
    const place = players.filter(({ depth }) => depth > you.depth).length + 1;
    note.textContent = `You came ${ordinal(place)} with ${km(you.depth)}${host ? '' : `. Only ${leader(next)} can start another game.`}`;
    if (!fresh) return;
    title.textContent = 'And the winner is…';
    note.hidden = true;
    pending = setTimeout(() => {
      title.textContent = winners.length > 3 ? `${winners.length}-way tie!` : `${list(winners)} ${winners.length > 1 ? 'win' : 'wins'}!`;
      note.hidden = false;
      play('cheer');
    }, 2600);
  }
}

function reject(why: string) {
  play('wrong');
  form.classList.remove('sent');
  shake(form);
  react('cross', 1.2);
  note.textContent = why;
  note.classList.add('error');
  claim.hidden = true;
  guess.select();
}

function suggest(text: string) {
  play('suggest');
  form.classList.remove('sent');
  form.animate({ scale: ['1', '1.03', '1'] }, { duration: 220 });
  guess.value = text;
  note.classList.remove('error');
  note.textContent = 'Did you mean this? Press enter again to lock it in';
}

guess.oninput = () => {
  claim.hidden = true;
  send({ type: 'draft', text: guess.value });
  stage.leap(state!.you, 5);
};

form.onsubmit = (event) => {
  event.preventDefault();
  if (!guess.value.trim()) return;
  send({ type: 'guess', text: guess.value.trim() });
  form.classList.add('sent');
};
// Keeps a phone's keyboard open
form.querySelector('button')!.onpointerdown = (event) => event.preventDefault();

claim.onclick = () => send({ type: 'claim', text: guess.value.trim() });

start.onclick = () => send({ type: 'start', settings: settings.hidden ? {} : picked() });
onward.onclick = () => send({ type: 'next' });

invite.onclick = async () => {
  await navigator.clipboard.writeText(`${HOME_URL}?${new URLSearchParams({ room })}`);
  invite.textContent = 'Copied!';
  play('copy');
  setTimeout(() => (invite.textContent = 'Copy invite'), 1500);
};

board.onanimationstart = () => play('row');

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

connect('/ws', (message) => {
  if ('rejected' in message) {
    reject(`“${message.rejected}” isn't on the list`);
    claim.hidden = !state!.settings.voting || !state!.players.some(({ name, connected }) => connected && name !== state!.you);
  } else if ('used' in message) {
    guess.value = '';
    reject(alreadyUsed(message.used));
  } else if ('suggested' in message) suggest(message.suggested);
  else render(message);
});

# kathrillion

Multiplayer rare-answer trivia for Kathir's family. Everyone answers the same prompt at once, and rarer answers dive deeper.

Follow https://github.com/kathirmeyyappan/agent-instructions (`AGENTS.md` and `claude/skills/`). Read it first if it isn't already loaded.

Update this file, and the README's redeploy commands, in the same PR as any change that makes them wrong.

## Principles

- Code is as simple and idiomatic as possible, and the Modal side is bare bones. Add things when they're needed, not before.
- The UI is the one place that may be elaborate.
- Keep server costs low: scale to zero, and leave all rendering, animation and timers to the client.

## How it works

1. `client/index.html` and `create.html` + `home.ts`: the menu, on GitHub Pages at krillion.kathirm.com. Picks name and character, and the room to join or the code and settings of a new one, then goes to the address `join` returns. The home page lists public rooms from its `/rooms`.
2. `server/app.py` (app `krillion`): everything on Modal, in one deploy.
   - `join` is the web function the menu calls. `/create` starts a sticky session for a new room, or returns a 409 if one with that code is open, and `/join` finds an existing one or returns a 404. Both return the room's address with its token, which Modal's proxy swaps for a cookie. `/warm` boots a room server while the player fills in the form.
     `/logins` returns every finished game, for `client/logins.html` + `logins.ts`, which nothing links to.
   - `Room` is the sessioned server. One session is one room, up to 10 rooms in each of 3 containers.
3. `server/game.py`: serves `client/room.html`, or `client/watch.html` to observers, and their WebSockets, and holds rooms in memory. The server owns all state and sends each player the whole of it on every change. When a game finishes, it adds a line to a file on the `krillion-games` Volume, which Modal saves by itself, so it costs nothing extra.
4. `server/prompts.py`: loads prompts and matches guesses.
5. `server/pull.py`: at 3am in New York, when the day before's answers are final, `pull` in `app.py` runs this to add new questions to the `krillion-new-questions` Volume. A room server sees them the next time one starts, so nothing needs deploying. It tries the last 30 days again each night, so a day that fails, or isn't published yet, gets picked up later. It never changes a question we have, and skips any that was asked before.

`.github/workflows/deploy.yml` builds every PR and checks that the server loads. On main it then deploys Modal, and the menu after it, except for changes to only Markdown or screenshots.

The page has to come from Modal, not Pages: the session cookie is `SameSite=Lax`, so a WebSocket from another site doesn't carry it.

The client, from the outside in:

- `room.ts` turns the server's state into the panel at the bottom and the board of answers.
- `stage.ts` puts everyone on the road and sends them on their rides. `cast.ts` draws them, `labels.ts` their names, and `podium.ts` the end of a game.
- `watch.ts` is the TV view, for anyone who joins as "observer". Each `camera.ts` is a `stage.ts` that follows one player, up to six at once. Rides usually get one, on a race car or UFO with the most overtaking. A second and third need plenty of it too, and one of them is a slow ride if it can be. People who are close share one. `passes.ts` works out who will overtake whom, for the play-by-play.
- `ballot.ts` is an answer being voted on, with its bar, for both views.
- `settings.ts` is the room's settings, for the create page and for the host after a game, in both views.
- `hud.ts` is the line at the top and the standings. `sound.ts` synthesizes most sounds and plays short character clips from `src/entrances`.
- `world/` draws the road at any distance and knows nothing about the game. `biomes/`, `characters/` and `rides/` each have one file per thing.
- `client/art/` paints the scenery when building, into `client/public/art/`. Nothing there reaches the browser as code.

Everyone in a room has the same `seed`, so they drive through the same biomes in the same order. A biome lasts 7.5 km. Its 3 km of scenery go round again until then, and faster rides go through them faster (`rush`), while other players still go by at the real distance.

`data/` holds one file per question: Krillion's daily questions up to 2026-12-29, without 2 to 7 December, whose full answers were never published, and one it asked twice. Later ones are only on the Volume, in the same format. To play with them locally, run `python server/pull.py`, which puts them in `new-questions/`.

- `answers` groups them by points. Each is a list, with the answer to show first and its other names after it.
- `sounds` lists Indian names for an answer, which match by how they sound.
- `data/names.json` holds names we add by hand, for every question with that answer. They also match by sound.
- `data/more-names.json` holds other names found later, by question. It is separate so that adding to it doesn't rewrite the big files.

The answers come from [krillion-solver](https://github.com/fwsoapy/krillion-solver) (MIT), The Word Finder and Minute Cryptic, and the other names from Krillion's own lists and Wikidata. Where an answer has kinds of its own on Wikidata that aren't answers themselves, they count as its other names: "100 metres" is "Athletics" when the question is about sports. So do the surnames of people, and the original titles of films, shows, books and games. Everyday English words were left out as other names for rare answers, so that nothing scores by fluke.

## Running locally

Build, serve, and open http://localhost:8000/?room=local&name=you&character=monkey:

```bash
(cd client && npm install && npm run build)
uvicorn --app-dir server game:api
```

To try the Modal side too, run `modal serve server/app.py`, then the menu with the `join` URL it prints: `(cd client && VITE_JOIN_URL=<url> npm run dev)`.

## Rules of the game

- Phases: `waiting` → (`ready` → `question` → `settled` → `unlisted` and `vote` if there is anything to vote on → `reveal` → `ride`) for each question → `finished`.
- Only "create a room" makes a room. Joining a room that doesn't exist is an error, and so is creating one that does. Room codes are a to z only.
- The home page lists the codes of public rooms that someone is in. Rooms are public unless the host picks private. Private rooms can still be joined by code.
- Whoever creates a room sets questions (default 7), seconds (default 25), and auto-next, repeat answers and voting (all on by default). The answers stay up for 5 seconds with up to four players, and longer for each one more, to 10 with eight. Without auto-next, they stay up until the host presses Next. After each game, the host sees all of these and whether the room is public, and can change them for the next one.
- A room never asks the same question again until it has asked them all, however many games it plays.
- The host is whoever created the room, player or TV. While they are disconnected, it is the earliest joiner who is connected. Only they can start, press Next or replay.
- Wrong guesses can be retried until time runs out. The first exact match locks, and a corrected guess needs Enter again. When time runs out, whatever is in the box counts, whether or not they pressed Enter. A question ends early once everyone connected has locked in. Either way, `settled` then shows each player what became of their answer.
- A guess that isn't on the list can be put to a vote, and one still in the box when time runs out goes to it. Everyone else has 10 seconds, or more the more answers there are (22 for five, 40 at most), to give each 0, 1, 3, 6 or 8.5 km, in a random order of their own, and sees whose it is. It goes as far as the average vote, to the nearest half a kilometre, and every screen shows that live as a bar in the colour of the nearest level, with the faces of everyone who has voted under what they gave it. If everyone here said it, it goes 6 km without a vote. Playing alone, or with voting off, there is no vote and it goes nowhere. A vote only counts for that question, and never changes the data.
- Without repeat answers, nobody can use an answer that anyone has used in that game, voted in or not. The first to lock it in gets it, or when time runs out, whoever had it in the box first. Everyone else gets an error that says who used it and in which round, and empties the box, so they can try another, or when time runs out, +0 km. A repeat never goes to a vote.
- "Join as observer" on the menu, when joining or creating a room, or the name "observer", shows the whole game on a TV. It is only for computers. Observers aren't players: they never play, vote or hold up a question. The TV shows no answers before the reveal.
- Others see that you locked in, but not your answer or its depth until the reveal.
- Tiers are worth 10, 15, 30, 60 and 85 points, at 100 m each. One in a Krillion counts as 85, the same as Deep Cut.
- Unless repeats are off, players who gave the same answer each get all of its depth.
- Matching follows the original's: exact names first, then typos, and nothing vague may land on a deep cut. No AI, and no lists written for one question: fix the rule or the data for all of them. The exact rules are in `autocorrect.md`. Update it in the same PR as any change to them, and keep it a short list.
- Players are kept by name, so rejoining under the same name resumes. New players play from the next question.

## Still needed

- More characters. There are seven.

## Design

A pixel art road trip. Lush, detailed scenery in the spirit of Hollow Knight and Cuphead, with simple, bouncy, expressive characters.

What Kathir has said:
- The game is called Kathrillion. The repo, its link and the Modal apps are still `krillion`.
- It should look excellent, tasteful and completely its own. No AI slop.
- No colours or theme from kathir-world.
- No ordinary people. Characters are animals, ghosts and cartoon versions of famous figures, who should be easy to recognise. Santa, Maye and Snoop are drawn from photos and should look real. Snoop wears shades.
- Scenery is the star, so characters and rides stay small.
- The road is flat. Everything else about a biome is its own: landmarks, things passing by, idle animations.
- A biome is sweeping, not cluttered: one big landmark with open space around it, and only things you would expect to find there. No gags in the scenery.
- Any biome can follow any other, and they never fade into each other. Layers change at their own speeds.
- The question and answer sit in a dark panel at the bottom, on phones and computers.
- The reveal is a screen of everyone's answers, with a ticking countdown in the corner, then a ride as far as yours got you. "+N km" flashes as it starts, under how rare it was: common (grey), uncommon (light blue), rare (red) or ball knowledge (purple).
- Settings step with `<` and `>` on either side of the value. Ones with two choices show both side by side, with the chosen one lit up.
- Good answers should feel ridiculously fast. The UFO is by far the fastest, and it and the race car explode sideways in fire, blur and fisheye. The UFO's fire is purple-hot, and the race car's is red and orange, never blue, with only a hint of fisheye.
- Everyone's ride plays at once, and their icon on the line moves with it. Whoever passes you laughs 😂, but only if they finish ahead of you. Whoever you pass is annoyed. Whoever got nothing stays where they are and cries, on every screen, under "No answer? +0.0 km" (light red) on their own.
- The TV view is full screen, with nothing to type or press but Home, and when it is the host, Start, Next and the settings after a game. It is split between players, with live standings and a play-by-play. Answers are in columns of eight, best first, and the whole standings show between rounds. No replays.
- Names hover over the other players on your screen.
- People who are new to games should always know what is happening and what comes next.
- The game ends on a podium, where people who tie share a step. Everyone who isn't on a step stands well back on either side and is sad. It should hold up with 100 players.
- Everything reacts, such as the box shaking on a wrong answer.
- Expressions only change for a reason, such as wide eyes on a boost.
- Every vehicle has its own sound, with plenty of bass. You only hear your own, one clear sound at a time, and it follows what you see. The race car idles until it moves, then revs like mad. The UFO makes crazy warp noises.
- Characters make their own noise, or say their line, when they turn up, and everything that changes on screen makes a small one.

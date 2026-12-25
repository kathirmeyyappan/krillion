# krillion

Multiplayer rare-answer trivia for Kathir's family. Everyone answers the same prompt at once, and rarer answers dive deeper.

Follow https://github.com/kathirmeyyappan/agent-instructions (`AGENTS.md` and `claude/skills/`). Read it first if it isn't already loaded.

Update this file, and the README's redeploy commands, in the same PR as any change that makes them wrong.

## Principles

- Code is as simple and idiomatic as possible, and the Modal side is bare bones. Add things when they're needed, not before.
- The UI is the one place that may be elaborate.
- Keep server costs low: scale to zero, and leave all rendering, animation and timers to the client.

## How it works

1. `client/index.html` and `create.html` + `home.ts`: the menu, on GitHub Pages at kathirm.com/krillion. Picks name, character and room, or settings for a new room, then goes to the lobby. `.github/workflows/pages.yml` deploys it from main.
2. `server/lobby.py` (app `krillion`): finds or starts the room's sticky session and redirects there with its token. Modal's proxy swaps the token for a cookie. The menu calls `/warm` as it opens, which boots a room server while the player fills in the form.
3. `server/room.py` (app `krillion-room`): the sessioned server. One session is one room, up to 10 rooms in one container.
4. `server/game.py`: serves `client/room.html` and its WebSocket, and holds rooms in memory. The server owns all state and sends each player the whole of it on every change.
5. `server/prompts.py`: loads prompts and matches guesses.

The page has to come from Modal, not Pages: the session cookie is `SameSite=Lax`, so a WebSocket from another site doesn't carry it.

The client, from the outside in:

- `room.ts` turns the server's state into the panel at the bottom and the board of answers.
- `stage.ts` puts everyone on the road, and plays rides. `hud.ts` is the line at the top and the standings.
- `world/` draws the road at any distance and knows nothing about the game. `biomes/`, `characters/` and `rides/` each have one file per thing.
- `client/art/` paints the scenery when building, into `client/public/art/`. Nothing there reaches the browser as code.

Everyone in a room has the same `seed`, so they drive through the same biomes in the same order.

Prompts come from [krillion-solver](https://github.com/fwsoapy/krillion-solver), pinned to a commit in `server/room.py` and below. Bump both together.

## Running locally

Download the prompts once:

```bash
mkdir -p dataset
curl -fL https://github.com/fwsoapy/krillion-solver/archive/2a58d46833bdeeae3476ea03621033caaec3e378.tar.gz | tar xz --strip-components=1 -C dataset
```

Then build, serve, and open http://localhost:8000/?room=local&name=you&character=monkey:

```bash
(cd client && npm install && npm run build)
uvicorn --app-dir server game:api
```

## Rules of the game

- Phases: `waiting` → (`question` → `reveal`) for each question → `finished`.
- The first person into a room sets questions (default 7) and seconds (default 25).
- The host is the earliest joiner who is connected. Only they can start or replay.
- Wrong guesses can be retried until time runs out. The first exact match locks, and a corrected guess needs Enter again. When time runs out, whatever is in the box counts. A question ends early once everyone connected has locked in.
- Others see that you locked in, but not your answer or its depth until the reveal.
- Tiers are worth 10, 15, 30, 60 and 85 points, at 100 m each. One in a Krillion counts as 85, the same as Deep Cut.
- Players who gave the same answer split its depth, rounded to the metre.
- Matching allows small typos in longer guesses. The exact rules are in `autocorrect.md`. Update it in the same PR as any change to them, and keep it a short list.
- Players are kept by name, so rejoining under the same name resumes. New players play from the next question.

## Still needed

- Other names, like "USA". The solver's `official/` files hold Krillion's own alternate names. Match them exactly, never with typos: that is how "sonos" scored in the original. No AI.
- Ended rooms. An open page retries forever instead of going back through the lobby.
- Rides for each tier: taxi, race car and UFO, and the tractor blowing up. Every answer gets the tractor for now.
- More biomes. There are three of at least ten.

## Design

A pixel art road trip. Lush, detailed scenery in the spirit of Hollow Knight and Cuphead, with simple, bouncy, expressive characters.

What Kathir has said:
- It should look excellent, tasteful and completely its own. No AI slop.
- No colours or theme from kathir-world.
- No people. Characters are animals and ghosts.
- Scenery is the star, so characters and rides stay small.
- The road is flat. Everything else about a biome is its own: landmarks, things passing by, idle animations.
- Any biome can follow any other, and they never fade into each other. Layers change at their own speeds.
- The question and answer sit in a dark panel at the bottom, on phones and computers.
- The reveal is a screen of everyone's answers, then a ride as far as yours got you.
- Settings step with `<` and `>` on either side of the value.
- Everything reacts, such as the box shaking on a wrong answer.

# krillion

Multiplayer rare-answer trivia for Kathir's family. Everyone answers the same prompt at once, and rarer answers dive deeper.

Follow https://github.com/kathirmeyyappan/agent-instructions (`AGENTS.md` and `claude/skills/`). Read it first if it isn't already loaded.

Update this file, and the README's redeploy commands, in the same PR as any change that makes them wrong.

## Principles

- Code is as simple and idiomatic as possible, and the Modal side is bare bones. Add things when they're needed, not before.
- The UI is the one place that may be elaborate.
- Keep server costs low: scale to zero, and leave all rendering, animation and timers to the client.

## How it works

1. `client/index.html` + `home.ts`: the menu, meant for GitHub Pages at kathirm.com/krillion. Picks name, room, questions and seconds, then goes to the lobby.
2. `server/lobby.py` (app `krillion`): finds or starts the room's sticky session and redirects there with its token. Modal's proxy swaps the token for a cookie.
3. `server/room.py` (app `krillion-room`): the sessioned server. One session is one room, up to 10 rooms in one container.
4. `server/game.py`: serves `client/room.html` and its WebSocket, and holds rooms in memory. The server owns all state and sends each player the whole of it on every change.
5. `server/prompts.py`: loads prompts and matches guesses.

The page has to come from Modal, not Pages: the session cookie is `SameSite=Lax`, so a WebSocket from another site doesn't carry it.

Prompts come from [krillion-solver](https://github.com/fwsoapy/krillion-solver), pinned to a commit in `server/room.py` and below. Bump both together.

## Running locally

Download the prompts once:

```bash
mkdir -p dataset
curl -fL https://github.com/fwsoapy/krillion-solver/archive/2a58d46833bdeeae3476ea03621033caaec3e378.tar.gz | tar xz --strip-components=1 -C dataset
```

Then build, serve, and open http://localhost:8000/?room=local&name=you:

```bash
(cd client && npm install && npm run build)
uvicorn --app-dir server game:api
```

## Rules of the game

- Phases: `waiting` → (`question` → `reveal`) for each question → `finished`.
- The first person into a room sets questions (default 7) and seconds (default 25).
- The host is the earliest joiner who is connected. Only they can start or replay.
- Wrong guesses can be retried until time runs out. The first accepted one locks. A question ends early once everyone connected has locked in.
- Others see that you locked in, but not your answer or its depth until the reveal.
- Tiers are worth 10, 15, 30, 60 and 85 points, at 100 m each. One in a Krillion counts as 85, the same as Deep Cut.
- Players who gave the same answer split its depth, rounded to the metre.
- Matching ignores case, accents, punctuation and a leading article, then allows one typo per four letters. Guesses under six letters get none, and the first letter has to be right. Ties go to the more common answer.
- Players are kept by name, so rejoining under the same name resumes. New players play from the next question.

## Still needed

- A full game on real Modal. Only joining through the lobby is confirmed there.
- A GitHub Pages deploy. The menu and invite links don't work until then.
- Other names, like "USA". The solver's `official/` files hold Krillion's own alternate names. Match them exactly, never with typos: that is how "sonos" scored in the original. No AI.
- Ended rooms. An open page retries forever instead of going back through the lobby.
- The UI.

## Design

Theme undecided. Kathir picks it, and it drives everything else, so propose directions before building one.

What he has said:
- It should look excellent, tasteful and completely its own. No AI slop.
- No colours or theme from kathir-world.
- The reveal is a screen of everyone's answers, then a cutscene of the depths adding up. Not players sinking into the sea, as the original does.
- Settings step with `<` and `>` on either side of the value.

The current fonts, greys and button shapes are placeholders.

import asyncio
import json
import random
import time
from contextlib import suppress
from dataclasses import asdict, dataclass, field, replace
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import Depends, FastAPI, Header, Query, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

import prompts

READY_SECONDS = 5
SETTLED_SECONDS = 2.5
UNLISTED_SECONDS = 3
VOTE_SECONDS = 10
LONGEST_VOTE_SECONDS = 40
# What an answer can be voted, in metres, and what the average is rounded to
VOTES = [0, 1000, 3000, 6000, 8500]
ROUNDED_TO = 500
# When everyone here said it, so there is nobody to vote
UNCONTESTED = 6000
LONGEST_CLAIM = 40
# Joining under this name shows the game on a TV instead
OBSERVER = "observer"
# Per answer to read, within limits
RESULTS_SECONDS = 1.25
SHORTEST_RESULTS_SECONDS = 5
LONGEST_RESULTS_SECONDS = 10
# Has to outlast `Outing` in the client
RIDE_SECONDS = 8.5
RIDE_SECONDS_PER_METRE = 0.0005
# When nobody goes anywhere
SULK_SECONDS = 4
# Every finished game, a line each. Each server has its own file, as two can't safely write to one
LOG = Path(f"games/{uuid4()}.jsonl")


@dataclass
class Player:
    name: str
    character: str = ""
    socket: WebSocket | None = None
    depth: int = 0
    playing: bool = False
    draft: str = ""
    drafted: float = 0
    answer: prompts.Answer | None = None
    gained: int = 0
    # What became of what they typed, unless it is on the list
    verdict: Literal["up for a vote", "voted in", "voted out", "already used", "not on the list"] | None = None
    # Who had already used their answer, and for which question
    used_by: tuple[str, int] | None = None


@dataclass
class Settings:
    room: str = ""
    questions: Annotated[int, Query(ge=1, le=20)] = 7
    seconds: Annotated[int, Query(ge=5, le=60)] = 25
    # Or the host says when to go on from the answers
    auto_next: bool = True
    # Or an answer can only be used once a game
    repeats: bool = True
    # Or answers that aren't on the list are worth nothing
    voting: bool = True
    public: bool = True


@dataclass
class Room:
    settings: Settings = field(default_factory=Settings)
    creator: str | None = None
    seed: int = field(default_factory=lambda: random.randrange(1_000_000))
    players: dict[str, Player] = field(default_factory=dict)
    observers: list[Player] = field(default_factory=list)
    phase: Literal["waiting", "ready", "question", "settled", "unlisted", "vote", "reveal", "ride", "finished"] = "waiting"
    number: int = 0
    prompt: prompts.Prompt | None = None
    deadline: float = 0
    # Answers that aren't on the list, and how many metres each voter would give them
    claims: dict[prompts.Answer, dict[str, int]] = field(default_factory=dict)
    # Questions this room hasn't had, over all of its games
    unasked: list[Path] = field(default_factory=list)
    # Every answer used so far this game, who by and for which question
    said: dict[prompts.Answer, tuple[str, int]] = field(default_factory=dict)
    everyone_done: asyncio.Event = field(default_factory=asyncio.Event)
    voted: asyncio.Event = field(default_factory=asyncio.Event)
    moved_on: asyncio.Event = field(default_factory=asyncio.Event)
    game: asyncio.Task | None = None

    @property
    def host(self) -> Player | None:
        creators = [player for player in [*self.observers, *self.players.values()] if player.name == self.creator]
        return next((player for player in [*creators, *self.players.values()] if player.socket), None)

    @property
    def vote_seconds(self) -> int:
        """More for more answers, but less for each."""
        return min(LONGEST_VOTE_SECONDS, round(VOTE_SECONDS * len(self.claims) ** 0.5))

    def voters(self, claim: prompts.Answer) -> list[Player]:
        return [player for player in self.players.values() if player.socket and player.answer != claim]

    def lead(self, viewer: Player, order: dict):
        if viewer is not self.host:
            return
        if order["type"] == "next":
            self.moved_on.set()
        elif order["type"] == "start" and any(player.socket for player in self.players.values()) and (not self.game or self.game.done()):
            self.settings = replace(self.settings, **order["settings"])
            self.game = asyncio.create_task(self.play())

    async def play(self):
        for player in self.players.values():
            player.depth = 0
        self.said.clear()
        for self.number in range(1, self.settings.questions + 1):
            self.unasked = self.unasked or random.sample(prompts.FILES, len(prompts.FILES))
            self.prompt = await asyncio.to_thread(prompts.load, self.unasked.pop())
            await self.ready()
            await self.ask()
            await self.vote()
            await self.reveal()
        self.phase = "finished"
        await self.broadcast()
        self.log()

    def log(self):
        players = sorted(self.players.values(), key=lambda player: -player.depth)
        game = {
            "at": datetime.now(UTC).isoformat(),
            **asdict(self.settings),
            "players": [{"name": player.name, "depth": player.depth} for player in players],
        }
        LOG.parent.mkdir(exist_ok=True)
        with LOG.open("a") as file:
            file.write(json.dumps(game) + "\n")

    async def ready(self):
        self.deadline = time.monotonic() + READY_SECONDS
        self.phase = "ready"
        await self.broadcast()
        await asyncio.sleep(READY_SECONDS)

    async def ask(self):
        for player in self.players.values():
            player.playing, player.draft, player.answer, player.gained, player.verdict = True, "", None, 0, None
        self.claims.clear()
        self.everyone_done.clear()
        self.deadline = time.monotonic() + self.settings.seconds
        self.phase = "question"
        await self.broadcast()
        with suppress(TimeoutError):
            await asyncio.wait_for(self.everyone_done.wait(), self.settings.seconds)
        # Whoever had theirs in the box first gets it
        for player in sorted(self.players.values(), key=lambda player: player.drafted):
            if player.answer:
                continue
            answer = prompts.match(player.draft, self.prompt) or self.unlisted(player, player.draft)
            if answer and (used_by := self.lock_in(player, answer)):
                player.draft, player.verdict, player.used_by = answer.text, "already used", used_by
            elif not answer and player.draft.strip():
                player.verdict = "not on the list"
        self.phase = "settled"
        await self.broadcast()
        await asyncio.sleep(SETTLED_SECONDS)

    async def vote(self):
        if any(self.voters(claim) for claim in self.claims):
            self.phase = "unlisted"
            await self.broadcast()
            await asyncio.sleep(UNLISTED_SECONDS)
            self.everyone_done.clear()
            self.deadline = time.monotonic() + self.vote_seconds
            self.phase = "vote"
            await self.broadcast()
            updates = asyncio.create_task(self.show_votes())
            with suppress(TimeoutError):
                await asyncio.wait_for(self.everyone_done.wait(), self.vote_seconds)
                # Time to see the last votes
                await asyncio.sleep(1)
            updates.cancel()
        for claim, votes in self.claims.items():
            depth = score(votes) if self.voters(claim) else UNCONTESTED
            for player in self.players.values():
                if player.answer == claim:
                    player.answer, player.verdict = replace(claim, depth=depth), "voted in" if depth else "voted out"

    async def show_votes(self):
        while True:
            await self.voted.wait()
            self.voted.clear()
            await self.broadcast()
            # A big room votes faster than everyone can be told
            await asyncio.sleep(0.25)

    async def reveal(self):
        for player in self.players.values():
            if player.answer:
                player.gained = player.answer.depth
                player.depth += player.gained
        self.moved_on.clear()
        seconds = min(LONGEST_RESULTS_SECONDS, max(SHORTEST_RESULTS_SECONDS, RESULTS_SECONDS * len(self.players)))
        self.deadline = time.monotonic() + seconds
        self.phase = "reveal"
        await self.broadcast()
        await (asyncio.sleep(seconds) if self.settings.auto_next else self.moved_on.wait())
        longest = max(player.gained for player in self.players.values())
        self.phase = "ride"
        await self.broadcast()
        await asyncio.sleep(RIDE_SECONDS + longest * RIDE_SECONDS_PER_METRE if longest else SULK_SECONDS)

    async def guess(self, player: Player, text: str):
        if self.phase != "question" or not player.playing or player.answer:
            return
        player.draft = text
        answer = prompts.match(text, self.prompt)
        if not answer:
            if used_by := self.used_by(prompts.Answer(text, 0, False)):
                await self.turn_down(player, used_by)
            else:
                await send(player.socket, {"rejected": text})
            return
        if prompts.normalize(text) != prompts.normalize(answer.text):
            await send(player.socket, {"suggested": answer.text})
            return
        if used_by := self.lock_in(player, answer):
            await self.turn_down(player, used_by)
            return
        await self.broadcast()
        self.end_early()

    async def claim(self, player: Player, text: str):
        if self.phase != "question" or not player.playing or player.answer or prompts.match(text, self.prompt):
            return
        answer = self.unlisted(player, text)
        if answer and (used_by := self.lock_in(player, answer)):
            await self.turn_down(player, used_by)
            return
        await self.broadcast()
        self.end_early()

    async def turn_down(self, player: Player, used_by: tuple[str, int]):
        """Empties their box, as someone has used that already."""
        player.draft = ""
        await send(player.socket, {"used": used_by})

    def used_by(self, answer: prompts.Answer) -> tuple[str, int] | None:
        if self.settings.repeats:
            return None
        text = prompts.normalize(answer.text)
        said = {prompts.normalize(used.text): used for used in self.said}
        used = said.get(text) or next((used for name, used in said.items() if self.prompt.names.get(name) == answer), None)
        # Nothing has corrected an answer that isn't on the list yet
        if not used and not answer.depth:
            used = prompts.misspelled(text, said)
        return self.said[used] if used else None

    def lock_in(self, player: Player, answer: prompts.Answer) -> tuple[str, int] | None:
        """Or returns who has already used it."""
        if used_by := self.used_by(answer):
            return used_by
        self.said[answer] = player.name, self.number
        player.answer = answer
        # Only answers that aren't on the list are worth nothing yet
        if not answer.depth:
            self.claims.setdefault(answer, {})
            player.verdict = "up for a vote"
        return None

    def unlisted(self, player: Player, text: str) -> prompts.Answer | None:
        """The answer to vote on, if there is someone to vote."""
        text = " ".join(text.split())[:LONGEST_CLAIM]
        guess = prompts.normalize(text)
        if not self.settings.voting or not guess or not any(other.socket for other in self.players.values() if other is not player):
            return None
        same = (claim for claim in self.claims if prompts.normalize(claim.text) == guess)
        return next(same, prompts.Answer(text, 0, False))

    async def cast(self, player: Player, text: str, metres: int):
        for claim, votes in self.claims.items():
            if self.phase == "vote" and claim.text == text and player.answer != claim and metres in VOTES:
                votes[player.name] = metres
                self.voted.set()
        self.end_early()

    def end_early(self):
        connected = [player for player in self.players.values() if player.playing and player.socket]
        if self.phase == "vote":
            done = all(player.name in votes for claim, votes in self.claims.items() for player in self.voters(claim))
        else:
            done = connected and all(player.answer for player in connected)
        if done:
            self.everyone_done.set()

    async def broadcast(self):
        for player in [*self.players.values(), *self.observers]:
            if player.socket:
                await send(player.socket, self.state(player))

    def state(self, viewer: Player) -> dict:
        def describe(player: Player) -> dict:
            revealed = self.phase in ("reveal", "ride")
            answer = player.answer.text if player.answer else player.draft if player.verdict else None
            return {
                "name": player.name,
                "character": player.character,
                "connected": player.socket is not None,
                "depth": player.depth,
                "locked": player.answer is not None,
                "answer": answer if revealed or player is viewer else None,
                "gained": player.gained if revealed and player.playing else None,
                "verdict": player.verdict if revealed or player is viewer else None,
            }

        return {
            "phase": self.phase,
            "you": viewer.name,
            "host": self.host.name if self.host else None,
            "hosting": viewer is self.host,
            "settings": asdict(self.settings),
            "seed": self.seed,
            "number": self.number,
            "prompt": self.prompt.text if self.prompt and self.phase != "ready" else None,
            "seconds": self.vote_seconds if self.phase == "vote" else self.settings.seconds,
            "remaining": max(0, self.deadline - time.monotonic()),
            "playing": viewer.playing,
            "usedBy": viewer.used_by,
            "claims": [
                {
                    "answer": claim.text,
                    "by": [player.name for player in self.players.values() if player.answer == claim],
                    "score": score(votes),
                    "votes": votes,
                }
                # In an order of their own, so that every answer gets votes in a big room
                for claim, votes in sorted(self.claims.items(), key=lambda item: hash((viewer.name, item[0].text)))
                if self.phase == "vote"
            ],
            "players": [describe(player) for player in self.players.values()],
        }


def score(votes: dict[str, int]) -> int:
    """The average vote, in metres."""
    return int(sum(votes.values()) / len(votes) / ROUNDED_TO + 0.5) * ROUNDED_TO if votes else 0


async def send(socket: WebSocket, message: dict):
    with suppress(WebSocketDisconnect, RuntimeError):
        await socket.send_json(message)


api = FastAPI()
rooms: dict[str, Room] = {}
SESSION_HEADER = "x-modal-server-session-id"


def find_room(socket: WebSocket, settings: Annotated[Settings, Depends()], name: str, creator: bool = False) -> Room:
    room = rooms.setdefault(socket.headers.get(SESSION_HEADER, "local"), Room())
    # Others can get in before them, and settings may have changed by the time they reconnect
    if creator and not room.creator:
        room.creator = OBSERVER if socket.url.path == "/watch" else name
        room.settings = settings
    return room


FoundRoom = Annotated[Room, Depends(find_room)]


@api.websocket("/watch")
async def watch(socket: WebSocket, room: FoundRoom):
    await socket.accept()
    observer = Player(OBSERVER, socket=socket)
    room.observers.append(observer)
    await room.broadcast()
    async for message in socket.iter_json():
        room.lead(observer, message)
    room.observers.remove(observer)
    await room.broadcast()


@api.websocket("/ws")
async def connect(socket: WebSocket, room: FoundRoom, name: str, character: str = ""):
    player = room.players.setdefault(name, Player(name))
    await socket.accept()
    player.socket, player.character = socket, character
    await room.broadcast()

    async for message in socket.iter_json():
        if message["type"] == "guess":
            await room.guess(player, message["text"])
        elif message["type"] == "claim":
            await room.claim(player, message["text"])
        elif message["type"] == "vote":
            await room.cast(player, message["answer"], message["metres"])
        elif message["type"] == "draft":
            player.draft, player.drafted = message["text"], time.monotonic()
        else:
            room.lead(player, message)

    # Skip if they already reconnected
    if player.socket is socket:
        player.socket = None
        await room.broadcast()
        room.end_early()


@api.get("/listed")
def listed(session: Annotated[str, Header(alias=SESSION_HEADER)] = "local") -> bool:
    room = rooms.get(session)
    return bool(room and room.host and room.settings.public)


@api.get("/")
def page(name: str = ""):
    return FileResponse(f"client/dist/{'watch' if name.lower() == OBSERVER else 'room'}.html")


api.mount("/", StaticFiles(directory="client/dist"))

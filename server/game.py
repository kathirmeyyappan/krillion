import asyncio
import random
import time
from contextlib import suppress
from dataclasses import dataclass, field, replace
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, Query, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

import prompts

READY_SECONDS = 5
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
RESULTS_SECONDS = 10
# Has to outlast `Outing` in the client
RIDE_SECONDS = 8.5
RIDE_SECONDS_PER_METRE = 0.0005


@dataclass
class Player:
    name: str
    character: str = ""
    socket: WebSocket | None = None
    depth: int = 0
    playing: bool = False
    draft: str = ""
    # Their last guess that isn't on the list
    rejected: str = ""
    answer: prompts.Answer | None = None
    gained: int = 0
    voted_in: bool | None = None


@dataclass
class Room:
    questions: int
    seconds: int
    # Or the host says when to go on from the answers
    auto_next: bool
    # An observer made it, so they host
    on_tv: bool
    seed: int = field(default_factory=lambda: random.randrange(1_000_000))
    players: dict[str, Player] = field(default_factory=dict)
    observers: list[Player] = field(default_factory=list)
    phase: Literal["waiting", "ready", "question", "unlisted", "vote", "reveal", "ride", "finished"] = "waiting"
    number: int = 0
    prompt: prompts.Prompt | None = None
    deadline: float = 0
    # Answers that aren't on the list, and how many metres each voter would give them
    claims: dict[prompts.Answer, dict[str, int]] = field(default_factory=dict)
    everyone_done: asyncio.Event = field(default_factory=asyncio.Event)
    voted: asyncio.Event = field(default_factory=asyncio.Event)
    moved_on: asyncio.Event = field(default_factory=asyncio.Event)
    game: asyncio.Task | None = None

    @property
    def host(self) -> Player | None:
        everyone = [*(self.observers if self.on_tv else []), *self.players.values()]
        return next((player for player in everyone if player.socket), None)

    @property
    def vote_seconds(self) -> int:
        """More for more answers, but less for each."""
        return min(LONGEST_VOTE_SECONDS, round(VOTE_SECONDS * len(self.claims) ** 0.5))

    def voters(self, claim: prompts.Answer) -> list[Player]:
        return [player for player in self.players.values() if player.socket and player.answer != claim]

    def lead(self, viewer: Player, order: str):
        if viewer is not self.host:
            return
        if order == "next":
            self.moved_on.set()
        elif order == "start" and any(player.socket for player in self.players.values()) and (not self.game or self.game.done()):
            self.game = asyncio.create_task(self.play())

    async def play(self):
        for player in self.players.values():
            player.depth = 0
        for self.number, file in enumerate(random.sample(prompts.FILES, self.questions), 1):
            self.prompt = await asyncio.to_thread(prompts.load, file)
            await self.ready()
            await self.ask()
            await self.vote()
            await self.reveal()
        self.phase = "finished"
        await self.broadcast()

    async def ready(self):
        self.deadline = time.monotonic() + READY_SECONDS
        self.phase = "ready"
        await self.broadcast()
        await asyncio.sleep(READY_SECONDS)

    async def ask(self):
        for player in self.players.values():
            player.playing, player.draft, player.rejected, player.answer, player.gained, player.voted_in = True, "", "", None, 0, None
        self.claims.clear()
        self.everyone_done.clear()
        self.deadline = time.monotonic() + self.seconds
        self.phase = "question"
        await self.broadcast()
        with suppress(TimeoutError):
            await asyncio.wait_for(self.everyone_done.wait(), self.seconds)
        for player in self.players.values():
            player.answer = player.answer or prompts.match(player.draft, self.prompt)
            if not player.answer and player.draft == player.rejected:
                self.put_up(player, player.draft)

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
                    player.answer, player.voted_in = replace(claim, depth=depth), depth > 0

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
        self.deadline = time.monotonic() + RESULTS_SECONDS
        self.phase = "reveal"
        await self.broadcast()
        await (asyncio.sleep(RESULTS_SECONDS) if self.auto_next else self.moved_on.wait())
        if longest := max(player.gained for player in self.players.values()):
            self.phase = "ride"
            await self.broadcast()
            await asyncio.sleep(RIDE_SECONDS + longest * RIDE_SECONDS_PER_METRE)

    async def guess(self, player: Player, text: str):
        if self.phase != "question" or not player.playing or player.answer:
            return
        player.draft = text
        answer = prompts.match(text, self.prompt)
        if not answer:
            player.rejected = text
            await send(player.socket, {"rejected": text})
            return
        if prompts.normalize(text) != prompts.normalize(answer.text):
            await send(player.socket, {"suggested": answer.text})
            return
        player.answer = answer
        await self.broadcast()
        self.end_early()

    async def claim(self, player: Player, text: str):
        if self.phase != "question" or not player.playing or player.answer or prompts.match(text, self.prompt):
            return
        self.put_up(player, text)
        await self.broadcast()
        self.end_early()

    def put_up(self, player: Player, text: str):
        text = " ".join(text.split())[:LONGEST_CLAIM]
        guess = prompts.normalize(text)
        if not guess or not any(other.socket for other in self.players.values() if other is not player):
            return
        same = (claim for claim in self.claims if prompts.normalize(claim.text) == guess)
        player.answer = next(same, prompts.Answer(text, 0, False))
        self.claims.setdefault(player.answer, {})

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
            return {
                "name": player.name,
                "character": player.character,
                "connected": player.socket is not None,
                "depth": player.depth,
                "locked": player.answer is not None,
                "answer": player.answer.text if player.answer and (revealed or player is viewer) else None,
                "gained": player.gained if revealed else None,
                "votedIn": player.voted_in if revealed else None,
            }

        return {
            "phase": self.phase,
            "you": viewer.name,
            "host": self.host.name if self.host else None,
            "hosting": viewer is self.host,
            "autoNext": self.auto_next,
            "seed": self.seed,
            "number": self.number,
            "questions": self.questions,
            "prompt": self.prompt.text if self.prompt and self.phase != "ready" else None,
            "seconds": self.vote_seconds if self.phase == "vote" else self.seconds,
            "remaining": max(0, self.deadline - time.monotonic()),
            "playing": viewer.playing,
            "claims": [
                {
                    "answer": claim.text,
                    "by": [player.name for player in self.players.values() if player.answer == claim],
                    "vote": votes.get(viewer.name),
                    "score": score(votes),
                    "votes": len(votes),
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


def find_room(
    socket: WebSocket,
    questions: Annotated[int, Query(ge=1, le=20)] = 7,
    seconds: Annotated[int, Query(ge=5, le=60)] = 25,
    auto_next: bool = True,
) -> Room:
    room = Room(questions, seconds, auto_next, on_tv=socket.url.path == "/watch")
    return rooms.setdefault(socket.headers.get("x-modal-server-session-id", "local"), room)


FoundRoom = Annotated[Room, Depends(find_room)]


@api.websocket("/watch")
async def watch(socket: WebSocket, room: FoundRoom):
    await socket.accept()
    observer = Player(OBSERVER, socket=socket)
    room.observers.append(observer)
    await room.broadcast()
    async for message in socket.iter_json():
        room.lead(observer, message["type"])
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
            player.draft = message["text"]
        else:
            room.lead(player, message["type"])

    # Skip if they already reconnected
    if player.socket is socket:
        player.socket = None
        await room.broadcast()
        room.end_early()


@api.get("/")
def page(name: str = ""):
    return FileResponse(f"client/dist/{'watch' if name.lower() == OBSERVER else 'room'}.html")


api.mount("/", StaticFiles(directory="client/dist"))

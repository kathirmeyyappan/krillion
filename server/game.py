import asyncio
import random
import time
from contextlib import suppress
from dataclasses import dataclass, field
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, Query, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

import prompts

READY_SECONDS = 5
VOTE_SECONDS = 15
VOTED_IN_METRES = 60 * prompts.METRES_PER_POINT
LONGEST_CLAIM = 40
# Joining under this name shows the game on a TV instead
OBSERVER = "observer"
RESULTS_SECONDS = 5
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
    answer: prompts.Answer | None = None
    gained: int = 0
    voted_out: bool = False


@dataclass
class Room:
    questions: int
    seconds: int
    seed: int = field(default_factory=lambda: random.randrange(1_000_000))
    players: dict[str, Player] = field(default_factory=dict)
    observers: list[Player] = field(default_factory=list)
    phase: Literal["waiting", "ready", "question", "vote", "reveal", "finished"] = "waiting"
    number: int = 0
    prompt: prompts.Prompt | None = None
    deadline: float = 0
    # Answers that aren't on the list, and who voted for or against each
    claims: dict[prompts.Answer, dict[str, bool]] = field(default_factory=dict)
    everyone_done: asyncio.Event = field(default_factory=asyncio.Event)
    game: asyncio.Task | None = None

    @property
    def host(self) -> Player | None:
        return next((player for player in self.players.values() if player.socket), None)

    def voters(self, claim: prompts.Answer) -> list[Player]:
        return [player for player in self.players.values() if player.socket and player.answer != claim]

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
            player.playing, player.draft, player.answer, player.gained, player.voted_out = True, "", None, 0, False
        self.claims.clear()
        self.everyone_done.clear()
        self.deadline = time.monotonic() + self.seconds
        self.phase = "question"
        await self.broadcast()
        with suppress(TimeoutError):
            await asyncio.wait_for(self.everyone_done.wait(), self.seconds)
        for player in self.players.values():
            player.answer = player.answer or prompts.match(player.draft, self.prompt)

    async def vote(self):
        if any(self.voters(claim) for claim in self.claims):
            self.everyone_done.clear()
            self.deadline = time.monotonic() + VOTE_SECONDS
            self.phase = "vote"
            await self.broadcast()
            with suppress(TimeoutError):
                await asyncio.wait_for(self.everyone_done.wait(), VOTE_SECONDS)
        for claim, votes in self.claims.items():
            # It counts if everyone here said it
            if self.voters(claim) and sum(votes.values()) * 2 <= len(votes):
                for player in self.players.values():
                    player.voted_out |= player.answer == claim
            else:
                print(f"Voted in for {self.prompt.text!r}: {claim.text!r}")

    async def reveal(self):
        for player in self.players.values():
            if player.answer and not player.voted_out:
                player.gained = player.answer.depth
                player.depth += player.gained
        self.phase = "reveal"
        await self.broadcast()
        await asyncio.sleep(RESULTS_SECONDS)
        if longest := max(player.gained for player in self.players.values()):
            await asyncio.sleep(RIDE_SECONDS + longest * RIDE_SECONDS_PER_METRE)

    async def guess(self, player: Player, text: str):
        if self.phase != "question" or not player.playing or player.answer:
            return
        player.draft = text
        answer = prompts.match(text, self.prompt)
        if not answer:
            await send(player.socket, {"rejected": text})
            return
        if prompts.normalize(text) != prompts.normalize(answer.text):
            await send(player.socket, {"suggested": answer.text})
            return
        player.answer = answer
        await self.broadcast()
        self.end_early()

    async def claim(self, player: Player, text: str):
        text = " ".join(text.split())[:LONGEST_CLAIM]
        guess = prompts.normalize(text)
        if self.phase != "question" or not player.playing or player.answer or not guess or prompts.match(text, self.prompt):
            return
        if not any(other.socket for other in self.players.values() if other is not player):
            return
        same = (claim for claim in self.claims if prompts.normalize(claim.text) == guess)
        player.answer = next(same, prompts.Answer(text, VOTED_IN_METRES, False))
        self.claims.setdefault(player.answer, {})
        await self.broadcast()
        self.end_early()

    async def cast(self, player: Player, text: str, yes: bool):
        for claim, votes in self.claims.items():
            if self.phase == "vote" and claim.text == text and player.answer != claim:
                votes[player.name] = yes
                await send(player.socket, self.state(player))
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
            revealed = self.phase == "reveal"
            return {
                "name": player.name,
                "character": player.character,
                "connected": player.socket is not None,
                "depth": player.depth,
                "locked": player.answer is not None,
                "answer": player.answer.text if player.answer and (revealed or player is viewer) else None,
                "gained": player.gained if revealed else None,
                "votedOut": revealed and player.voted_out,
            }

        return {
            "phase": self.phase,
            "you": viewer.name,
            "host": self.host.name if self.host else None,
            "seed": self.seed,
            "number": self.number,
            "questions": self.questions,
            "prompt": self.prompt.text if self.prompt and self.phase != "ready" else None,
            "seconds": VOTE_SECONDS if self.phase == "vote" else self.seconds,
            "remaining": max(0, self.deadline - time.monotonic()),
            "playing": viewer.playing,
            "claims": [
                {"answer": claim.text, "yours": viewer.answer == claim, "vote": votes.get(viewer.name)}
                for claim, votes in self.claims.items()
                if self.phase == "vote"
            ],
            "players": [describe(player) for player in self.players.values()],
        }


async def send(socket: WebSocket, message: dict):
    with suppress(WebSocketDisconnect, RuntimeError):
        await socket.send_json(message)


api = FastAPI()
rooms: dict[str, Room] = {}


def find_room(
    socket: WebSocket,
    questions: Annotated[int, Query(ge=1, le=20)] = 7,
    seconds: Annotated[int, Query(ge=5, le=60)] = 25,
) -> Room:
    return rooms.setdefault(socket.headers.get("x-modal-server-session-id", "local"), Room(questions, seconds))


FoundRoom = Annotated[Room, Depends(find_room)]


@api.websocket("/watch")
async def watch(socket: WebSocket, room: FoundRoom):
    await socket.accept()
    observer = Player(OBSERVER, socket=socket)
    room.observers.append(observer)
    await send(socket, room.state(observer))
    async for _ in socket.iter_json():
        pass
    room.observers.remove(observer)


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
            await room.cast(player, message["answer"], message["yes"] is True)
        elif message["type"] == "draft":
            player.draft = message["text"]
        elif message["type"] == "start" and player is room.host and (not room.game or room.game.done()):
            room.game = asyncio.create_task(room.play())

    # Skip if they already reconnected
    if player.socket is socket:
        player.socket = None
        await room.broadcast()
        room.end_early()


@api.get("/")
def page(name: str = ""):
    return FileResponse(f"client/dist/{'watch' if name.lower() == OBSERVER else 'room'}.html")


api.mount("/", StaticFiles(directory="client/dist"))

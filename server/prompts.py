import json
import math
import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path

from rapidfuzz import process
from rapidfuzz.distance import OSA

FILES = list(Path("dataset/data").glob("20*/p*.json"))
POINTS = {"plankton": 10, "tooclever": 15, "schooler": 30, "rare": 60, "deepcut": 85, "krillion": 85}
METRES_PER_POINT = 100
COMMON = POINTS["schooler"] * METRES_PER_POINT


@dataclass(frozen=True)
class Answer:
    text: str
    depth: int


@dataclass
class Prompt:
    text: str
    answers: dict[str, Answer]


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    text = re.sub(r"['`]", "", text.replace("&", " and "))
    text = re.sub(r"[^a-z0-9]+", " ", text).strip()
    return re.sub(r"^(a|an|the) ", "", text)


def load(file: Path) -> Prompt:
    data = json.loads(file.read_text())
    answers = {
        normalize(text): Answer(text, points * METRES_PER_POINT)
        for tier, points in POINTS.items()
        for text in data["tiers"].get(tier, [])
    }
    answers.pop("", None)
    return Prompt(data["t"], answers)


def match(guess: str, prompt: Prompt) -> Answer | None:
    guess = normalize(guess)
    if guess in prompt.answers:
        return prompt.answers[guess]
    # Made-up short words would land on rare answers
    limit = COMMON if len(guess) < 6 else math.inf
    same_start = [key for key, answer in prompt.answers.items() if key[:1] == guess[:1] and answer.depth <= limit]
    # Answers are ordered most common first, and ties go to the first
    closest = process.extractOne(guess, same_start, scorer=OSA.distance, score_cutoff=len(guess) // 4)
    return prompt.answers[closest[0]] if closest else None

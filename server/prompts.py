import json
import re
import unicodedata
from bisect import bisect
from dataclasses import dataclass
from pathlib import Path

from rapidfuzz import process
from rapidfuzz.distance import OSA

FILES = list(Path("dataset/data").glob("20*/p*.json"))
POINTS = {"plankton": 10, "tooclever": 15, "schooler": 30, "rare": 60, "deepcut": 85, "krillion": 85}
METRES_PER_POINT = 100
# Answers this long get 1, 2, 3 and 4 typos
TYPO_LENGTHS = [5, 9, 14, 19]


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
    typos = bisect(TYPO_LENGTHS, len(guess))
    closest = process.extract(guess, prompt.answers.keys(), scorer=OSA.distance, score_cutoff=typos, limit=2)
    if not closest or (len(closest) == 2 and closest[0][1] == closest[1][1]):
        return None
    return prompt.answers[closest[0][0]]

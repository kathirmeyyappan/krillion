import gzip
import json
import math
import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path

from rapidfuzz import process
from rapidfuzz.distance import OSA

FILES = list(Path("data").glob("*.json.gz"))
OUR_NAMES = json.loads(Path("data/names.json").read_text())
METRES_PER_POINT = 100
COMMON = 30 * METRES_PER_POINT

# Spellings of the same sound in Indian words, in the order they are replaced
SAME_SOUNDS = [("zh", "l"), ("ch|sh", "s"), ("(?<=[bdgjkpt])h", ""), ("ck", "k"), ("oo|ou", "u"), ("ee", "i"), ("i*y", "i"), ("ai", "a"), ("m(?=[pb])", "n")]
SAME_LETTERS = str.maketrans("bcdefgjoqvwz", "pktipksukuus")


@dataclass(frozen=True)
class Answer:
    text: str
    depth: int


@dataclass
class Prompt:
    text: str
    answers: dict[str, Answer]
    names: dict[str, Answer]
    sounds: dict[str, Answer]


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    text = re.sub(r"['`]", "", text.replace("&", " and "))
    text = re.sub(r"[^a-z0-9]+", " ", text).strip()
    text = re.sub(r"^(a|an|the) ", "", text)
    return re.sub(r"(?<=\d)(?=[a-z])|(?<=[a-z])(?=\d)", " ", text)


def sound(text: str) -> str:
    text = normalize(text)
    for spelling, same in SAME_SOUNDS:
        text = re.sub(spelling, same, text)
    return re.sub(r"([a-z])\1+", r"\1", text.translate(SAME_LETTERS).replace(" ", ""))


def numbers(text: str) -> list[str]:
    return re.findall(r"\d+", text)


def load(file: Path) -> Prompt:
    data = json.loads(gzip.decompress(file.read_bytes()))
    prompt = Prompt(data["prompt"], {}, {}, {})
    for points, answers in data["answers"].items():
        for text, *names in answers:
            answer = prompt.answers[normalize(text)] = Answer(text, int(points) * METRES_PER_POINT)
            prompt.names |= {normalize(name): answer for name in names}
    prompt.names = {name: answer for name, answer in prompt.names.items() if name not in prompt.answers}
    for text, sounds in [*data["sounds"].items(), *OUR_NAMES.items()]:
        if answer := prompt.answers.get(normalize(text)):
            prompt.sounds |= {sound(name): answer for name in sounds}
    return prompt


def match(guess: str, prompt: Prompt) -> Answer | None:
    guess = normalize(guess)
    if answer := prompt.answers.get(guess) or prompt.names.get(guess) or prompt.sounds.get(sound(guess)):
        return answer
    # Made-up short words would land on rare answers
    limit = COMMON if len(guess) < 6 else math.inf
    # Answers are ordered most common first, and ties go to the first
    for known, typos in [(prompt.answers, len(guess) // 4), (prompt.names, len(guess) // 8)]:
        close = [key for key, answer in known.items() if key[:1] == guess[:1] and answer.depth <= limit and numbers(key) == numbers(guess)]
        if closest := process.extractOne(guess, close, scorer=OSA.distance, score_cutoff=typos):
            return known[closest[0]]
    return None

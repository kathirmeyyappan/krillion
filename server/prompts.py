import gzip
import json
import re
import unicodedata
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from rapidfuzz import process
from rapidfuzz.distance import OSA
from Stemmer import Stemmer

FILES = list(Path("data").glob("*.json.gz"))
OUR_NAMES = json.loads(Path("data/names.json").read_text())
MORE_NAMES = json.loads(Path("data/more-names.json").read_text())
METRES_PER_POINT = 100
COMMON = 30 * METRES_PER_POINT
DEEP = 85 * METRES_PER_POINT
MANY = 300
NUMBER = re.compile(r"\d+|\b[ivx]+\b")

# Spellings of the same sound in Indian words, in the order they are replaced
SAME_SOUNDS = [("zh", "l"), ("ch|sh", "s"), ("(?<=[bdgjkpt])h", ""), ("ck", "k"), ("oo|ou", "u"), ("ee", "i"), ("i*y", "i"), ("ai", "a"), ("m(?=[pb])", "n")]
SAME_LETTERS = str.maketrans("bcdefgjoqvwz", "pktipksukuus")

stemmer = Stemmer("english")


@dataclass(frozen=True)
class Answer:
    text: str
    depth: int
    # Deep cuts among many answers are easy to hit by luck
    lucky: bool


@dataclass
class Prompt:
    text: str
    names: dict[str, Answer]
    singulars: dict[str, Answer]
    stems: dict[str, Answer]
    sounds: dict[str, Answer]
    parts: dict[str, Answer]


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    text = re.sub(r"['`]", "", text.replace("&", " and "))
    text = re.sub(r"[^a-z0-9]+", " ", text).strip()
    return re.sub(r"^(a|an|the) ", "", text)


def singular(name: str) -> str:
    return re.sub(r"(?<=[^s ]{2})s$", "", name).replace(" ", "")


def stem(name: str) -> str:
    return "".join(stemmer.stemWords(name.split()))


def sound(text: str) -> str:
    text = normalize(text)
    for spelling, same in SAME_SOUNDS:
        text = re.sub(spelling, same, text)
    return re.sub(r"([a-z])\1+", r"\1", text.translate(SAME_LETTERS).replace(" ", ""))


def ends(text: str) -> list[str]:
    words = text.split()
    parts = [part for length in range(len(words) - 1, 0, -1) for part in (words[:length], words[-length:])]
    return [" ".join(part) for part in parts if len(" ".join(part)) > 2]


def load(file: Path) -> Prompt:
    data = json.loads(gzip.decompress(file.read_bytes()))
    prompt = Prompt(data["prompt"], {}, {}, {}, {}, {})
    more = MORE_NAMES.get(file.name.removesuffix(".json.gz"), {})
    groups = [(names + more.get(names[0], []), int(points) * METRES_PER_POINT) for points, group in data["answers"].items() for names in group]
    answers = [(names, Answer(names[0], depth, depth == DEEP and len(groups) > MANY)) for names, depth in groups]
    for names, answer in answers:
        prompt.names |= {normalize(name): answer for name in names[1:]}
    prompt.names |= {normalize(answer.text): answer for _, answer in answers}
    for name, answer in sorted(prompt.names.items(), key=lambda item: item[1].depth):
        prompt.singulars.setdefault(singular(name), answer)
        if not answer.lucky:
            prompt.stems.setdefault(stem(name), answer)
    for text, sounds in [*data["sounds"].items(), *OUR_NAMES.items()]:
        if answer := prompt.names.get(normalize(text)):
            prompt.sounds |= {sound(name): answer for name in sounds}
    for _, answer in answers:
        if answer.depth <= COMMON:
            for part in ends(normalize(answer.text)):
                prompt.parts.setdefault(singular(part), answer)
    said = set(stemmer.stemWords(normalize(prompt.text).split()))
    texts = [normalize(answer.text).split() for _, answer in answers]
    firsts, lasts = (Counter(words[end] for words in texts) for end in (0, -1))
    for name, answer in sorted(prompt.names.items(), key=lambda item: item[1].depth):
        first, _, after = name.partition(" ")
        before, _, last = name.rpartition(" ")
        for word, rest, uses in ((first, after, firsts), (last, before, lasts)):
            obvious = uses[word] >= max(3, len(answers) / 10) or stemmer.stemWord(word) in said
            if len(rest) > 2 and (not answer.lucky or " " in rest) and obvious:
                prompt.parts.setdefault(singular(rest), answer)
    return prompt


def match(guess: str, prompt: Prompt) -> Answer | None:
    guess = normalize(guess)
    return same(guess, prompt) or misspelled(guess, prompt) or longer(guess, prompt) or prompt.parts.get(singular(guess))


def same(guess: str, prompt: Prompt) -> Answer | None:
    return prompt.names.get(guess) or prompt.singulars.get(singular(guess)) or prompt.stems.get(stem(guess)) or prompt.sounds.get(sound(guess))


def misspelled(guess: str, prompt: Prompt) -> Answer | None:
    allowed = typos_allowed(guess)
    close = process.extract(guess, prompt.names.keys(), scorer=OSA.distance, score_cutoff=allowed, limit=None) if allowed else []
    matches = [(typos, prompt.names[name]) for name, typos, _ in close if is_typo(guess, name, prompt.names[name])]
    return min(matches, key=lambda match: (match[0], match[1].depth), default=(0, None))[1]


def typos_allowed(text: str) -> int:
    return len(text) // 4 if len(text) > 4 else 0


def is_typo(guess: str, name: str, answer: Answer) -> bool:
    if NUMBER.findall(guess) != NUMBER.findall(name):
        return False
    if not answer.lucky:
        return True
    # Stricter, or made-up words would land on deep cuts
    words, others = guess.split(), name.split()
    return len(guess) > 10 and len(words) == len(others) and all(OSA.distance(a, b) <= typos_allowed(b) for a, b in zip(words, others))


def longer(guess: str, prompt: Prompt) -> Answer | None:
    found = [(-len(part.split()), answer.depth, answer) for part in ends(guess) if (answer := same(part, prompt)) and (not answer.lucky or len(part) > 10)]
    return min(found, key=lambda match: match[:2], default=(0, 0, None))[2]

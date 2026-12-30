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
from wordfreq import top_n_list

NEW_FILES = Path("new-questions")
FILES = [*Path("data").glob("*.json.gz"), *NEW_FILES.glob("*.json.gz")]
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

SMALL_WORDS = set("a an the of and in on to for at or with by from".split())
SAME_WORDS = {"mt": "mount", "st": "saint", "dr": "doctor", "vs": "versus", "ii": "2", "iii": "3"}
SAME_WORDS |= {word: str(i) for i, word in enumerate("one two three four five six seven eight nine ten".split(), 1)}
EVERYDAY = set(top_n_list("en", 15000))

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
    initials: dict[str, Answer]
    singulars: dict[str, Answer]
    stems: dict[str, Answer]
    sounds: dict[str, Answer]
    parts: dict[str, Answer]
    unusual: dict[str, Answer]


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    text = re.sub(r"['`]", "", text.replace("&", " and "))
    text = re.sub(r"[^a-z0-9]+", " ", text).strip()
    return re.sub(r"^(a|an|the) ", "", text)


def singular(name: str) -> str:
    return re.sub(r"(?<=[^s ]{2})s$", "", name).replace(" ", "")


def stem(name: str) -> str:
    words = [word for word in name.split() if word not in SMALL_WORDS] or name.split()
    return "".join(sorted(stemmer.stemWords([SAME_WORDS.get(word, word) for word in words])))


def sound(text: str) -> str:
    text = normalize(text)
    for spelling, same in SAME_SOUNDS:
        text = re.sub(spelling, same, text)
    return re.sub(r"([a-z])\1+", r"\1", text.translate(SAME_LETTERS).replace(" ", ""))


def ends(text: str) -> list[str]:
    words = text.split()
    parts = [part for length in range(len(words) - 1, 0, -1) for part in (words[:length], words[-length:])]
    return [" ".join(part) for part in parts if len(" ".join(part)) > 2]


def initials(name: str) -> list[str]:
    words = name.split()
    return ["".join(word[0] for word in kept) for kept in (words, [word for word in words if word not in SMALL_WORDS])]


def load(file: Path) -> Prompt:
    data = json.loads(gzip.decompress(file.read_bytes()))
    prompt = Prompt(data["prompt"], {}, {}, {}, {}, {}, {}, {})
    more = MORE_NAMES.get(file.name.removesuffix(".json.gz"), {})
    groups = [(names + more.get(names[0], []), int(points) * METRES_PER_POINT) for points, group in data["answers"].items() for names in group]
    answers = [(names, Answer(names[0], depth, depth == DEEP and len(groups) > MANY)) for names, depth in groups]
    for names, answer in answers:
        prompt.names |= {normalize(name): answer for name in names[1:]}
    prompt.names |= {normalize(answer.text): answer for _, answer in answers}
    for name, answer in sorted(prompt.names.items(), key=lambda item: item[1].depth):
        prompt.singulars.setdefault(singular(name), answer)
        if not answer.lucky or " " in name:
            prompt.stems.setdefault(stem(name), answer)
    for text, sounds in [*data["sounds"].items(), *OUR_NAMES.items()]:
        if answer := prompt.names.get(normalize(text)):
            prompt.sounds |= {sound(name): answer for name in sounds}
    for _, answer in answers:
        if answer.depth <= COMMON:
            for part in ends(normalize(answer.text)):
                prompt.parts.setdefault(part, answer)
    whole = [(normalize(answer.text), answer) for _, answer in answers if not answer.lucky]
    for name, answer in whole + [(part, answer) for name, answer in whole if answer.depth <= COMMON for part in ends(name)]:
        for letters in initials(name):
            if len(letters) > 2 and (answer.depth <= COMMON or letters not in EVERYDAY):
                prompt.initials.setdefault(letters, answer)
    said = set(stemmer.stemWords(normalize(prompt.text).split()))
    texts = [normalize(answer.text).split() for _, answer in answers]
    firsts, lasts = (Counter(words[end] for words in texts) for end in (0, -1))
    for name, answer in sorted(prompt.names.items(), key=lambda item: item[1].depth):
        first, _, after = name.partition(" ")
        before, _, last = name.rpartition(" ")
        for word, rest, uses in ((first, after, firsts), (last, before, lasts)):
            obvious = uses[word] >= max(3, len(answers) / 10) or stemmer.stemWord(word) in said
            if len(rest) > 2 and (not answer.lucky or " " in rest) and obvious:
                prompt.parts.setdefault(rest, answer)
        words = name.split()
        for length in range(2, len(words)):
            if len(start := " ".join(words[:length])) > 6 and words[length - 1] not in SMALL_WORDS:
                prompt.parts.setdefault(start, answer)
        for word in words:
            if len(word) > 4 and len(word) * 3 >= len(name) and word not in EVERYDAY:
                prompt.unusual.setdefault(word, answer)
    return prompt


def match(guess: str, prompt: Prompt) -> Answer | None:
    guess = normalize(guess)
    one_word = " " not in guess
    part = prompt.parts.get(guess) or prompt.unusual.get(guess)
    parts = prompt.unusual if one_word else prompt.parts
    return same(guess, prompt) or part or misspelled(guess, prompt.names) or misspelled(guess, parts, strict=one_word) or longer(guess, prompt)


def same(guess: str, prompt: Prompt) -> Answer | None:
    known = prompt.singulars.get(singular(guess)) or prompt.stems.get(stem(guess)) or prompt.sounds.get(sound(guess))
    found = filter(None, [known, prompt.initials.get(guess.replace(" ", ""))])
    return prompt.names.get(guess) or min(found, key=lambda answer: answer.depth, default=None)


def misspelled(guess: str, names: dict[str, Answer], strict: bool = False) -> Answer | None:
    allowed = typos_allowed(guess)
    close = process.extract(guess, names.keys(), scorer=OSA.distance, score_cutoff=allowed, limit=None) if allowed else []
    matches = [(typos, names[name]) for name, typos, _ in close if is_typo(guess, name, typos, names[name], strict)]
    return min(matches, key=lambda match: (match[0], match[1].depth), default=(0, None))[1]


def typos_allowed(text: str) -> int:
    return len(text) // 4 if len(text) > 4 else 0


def is_typo(guess: str, name: str, typos: int, answer: Answer, strict: bool) -> bool:
    if NUMBER.findall(guess) != NUMBER.findall(name):
        return False
    if answer.depth > COMMON and guess in EVERYDAY:
        return False
    # Or made-up words would land on deep cuts
    return not (strict or answer.lucky) or len(guess) > 6 and guess[0] == name[0] and typos <= len(guess) // 5


def longer(guess: str, prompt: Prompt) -> Answer | None:
    found = [(-len(part.split()), answer.depth, answer) for part in ends(guess) if (answer := same(part, prompt)) and (not answer.lucky or len(part) > 10)]
    return min(found, key=lambda match: match[:2], default=(0, 0, None))[2]

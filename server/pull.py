import gzip
import json
import re
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from functools import cache
from itertools import batched
from pathlib import Path

import httpx
from indic_transliteration import detect, sanscript
from tenacity import retry, retry_if_not_exception_type, stop_after_attempt, wait_random_exponential

import prompts

SOURCE = "https://raw.githubusercontent.com/fwsoapy/krillion-solver/HEAD"
POINTS = {"plankton": 10, "tooclever": 15, "schooler": 30, "rare": 60, "deepcut": 85, "krillion": 85}
COMMON = 30
DEEP = 85
HUMAN = "Q5"
# Letters that the transliteration leaves as they are
LETTERS = str.maketrans({"ன": "ந", "ൺ": "ണ്", "ൻ": "ന്", "ർ": "ര്", "ൽ": "ല്", "ൾ": "ള്", "ॉ": "ो", "ऑ": "ओ"})
SPELLING = re.compile(r"\b(letter|word|start|end|spell|rhyme|syllable|contain)")

# Everything called one of these labels
ITEMS = """SELECT ?label ?item ?links ?class WHERE {
  VALUES ?label { %s }
  ?item rdfs:label ?label; wikibase:sitelinks ?links; wdt:P31|wdt:P279 ?class. FILTER(?links > 1)
}"""

# Other names, original titles and how to say them, and names in Indian languages
NAMES = """SELECT DISTINCT ?item ?name ?indian WHERE {
  VALUES ?item { %s }
  { ?item skos:altLabel ?name FILTER(LANG(?name) IN ("en", "mul")) }
  UNION { ?item wdt:P1476 ?name }
  UNION { ?item p:P1476/pq:P2125 ?name }
  UNION { ?item rdfs:label ?indian FILTER(LANG(?indian) IN ("ta", "hi", "ml", "te", "kn", "bn")) }
  UNION { ?item skos:altLabel ?indian FILTER(LANG(?indian) IN ("ta", "hi", "ml", "te", "kn", "bn")) }
}"""

# Well-known kinds of these things or animals, and the events of these sports
KINDS = """SELECT DISTINCT ?item ?name WHERE {
  VALUES ?item { %s }
  { ?kind wdt:P279 ?item } UNION { ?kind wdt:P171 ?item }
  UNION { ?kind wdt:P641 ?item; wdt:P31 ?event VALUES ?event { wd:Q2312410 wd:Q31629 } }
  ?kind wikibase:sitelinks ?links; rdfs:label|skos:altLabel ?name. FILTER(?links >= 5 && LANG(?name) = "en")
}"""

client = httpx.Client(timeout=70, headers={"User-Agent": "trivia-dataset-builder/1.0"})


@retry(retry=retry_if_not_exception_type(PermissionError), stop=stop_after_attempt(6), wait=wait_random_exponential(min=5, max=60), reraise=True)
def query(sparql: str) -> list[dict[str, str]]:
    answer = client.post("https://query.wikidata.org/sparql", data={"query": sparql}, headers={"Accept": "application/json"})
    # Asking again won't help, and it says why
    if answer.status_code == 403:
        raise PermissionError(answer.text)
    answer.raise_for_status()
    return [{name: cell["value"].removeprefix("http://www.wikidata.org/entity/") for name, cell in row.items()} for row in answer.json()["results"]["bindings"]]


def wikidata(sparql: str, values: list[str], size: int) -> list[dict[str, str]]:
    with ThreadPoolExecutor(3) as pool:
        return [row for rows in pool.map(query, [sparql % " ".join(batch) for batch in batched(values, size)]) for row in rows]


@cache
def fetch_official(day: date) -> dict[str, dict]:
    answer = client.get(f"{SOURCE}/official/{day}.json.gz")
    # Only days with every answer have one
    if answer.status_code == 404:
        return {}
    questions = json.loads(gzip.decompress(answer.raise_for_status().content))["prompts"]
    return {question["id"]: question for question in questions}


def fetch(day: date, number: int) -> dict | None:
    # The answers settle over the day, but only the official list has their other names
    if official := fetch_official(day).get(f"p{number}"):
        return official | client.get(f"{SOURCE}/data/{day}/p{number}.json").raise_for_status().json()


def find_items(answers: dict[str, tuple[str, int]]) -> dict[str, dict]:
    # Wikidata writes most things in lower case. Too many deep cuts to try both
    texts = {spelling for text, points in answers.values() for spelling in ((text,) if points == DEEP else (text, text.lower(), text[0].lower() + text[1:]))}
    labels = [f"{json.dumps(text, ensure_ascii=False)}@{language}" for text in sorted(texts) for language in ("en", "mul")]
    found = defaultdict(dict)
    for row in wikidata(ITEMS, labels, 1000):
        item = found[prompts.normalize(row["label"])].setdefault(row["item"], {"id": row["item"], "links": int(row["links"]), "classes": set()})
        item["classes"].add(row["class"])
    found = {key: list(items.values()) for key, items in found.items() if key in answers}

    # The right meaning of a word is the one most like the other answers
    classes = Counter(value for items in found.values() for value in set().union(*(item["classes"] for item in items)))
    chosen = {}
    for key, items in found.items():
        for item in items:
            item["alike"] = max((classes[value] for value in item["classes"]), default=0)
        best = max(items, key=lambda item: item["alike"] * item["links"])
        if len(items) == 1 or best["alike"] > 3:
            chosen[key] = best
    return chosen


def build(text: str, tiers: dict[str, list[str]], known: dict[str, list[str]]) -> dict:
    answers = {}
    for tier, points in POINTS.items():
        for answer in tiers[tier]:
            answers.setdefault(prompts.normalize(answer), (answer.strip(), points))
    answers.pop("", None)
    items = find_items(answers)
    names, sounds = defaultdict(list), defaultdict(list)
    taken = set(answers)
    heard = {prompts.sound(word) for word in [*answers, *prompts.EVERYDAY]}

    def add(key: str, name: str):
        short = prompts.normalize(name)
        # Anything short or everyday lands on rare answers by accident
        fluke = answers[key][1] > COMMON and (len(short) < 4 or short in prompts.EVERYDAY)
        if short and short not in taken and not fluke and max(map(ord, name)) < 0x250:
            taken.add(short)
            names[key].append(name.strip())

    def hear(key: str, name: str):
        latin = sanscript.transliterate(name.translate(LETTERS), detect.detect(name).lower(), sanscript.ITRANS)
        # Hindi doesn't say the last a
        for word in (latin, re.sub(r"a\b", "", latin)):
            if 4 < len(sound := prompts.sound(word)) < 25 and sound not in heard:
                heard.add(sound)
                sounds[answers[key][0]].append(prompts.normalize(word))

    for answer, others in known.items():
        for name in others:
            if (key := prompts.normalize(answer)) in answers:
                add(key, name)
    keys = {items[key]["id"]: key for key in reversed(answers) if key in items}

    def look_up(sparql: str, ids: list[str]) -> list[dict[str, str]]:
        rows = wikidata(sparql, [f"wd:{item}" for item in ids], 200)
        # The most common answer gets a name that several have
        return sorted(rows, key=lambda row: (answers[keys[row["item"]]][1], *row.values()))

    for row in look_up(NAMES, list(keys)):
        if "name" in row:
            add(keys[row["item"]], row["name"])
        else:
            hear(keys[row["item"]], row["indian"])
    if not SPELLING.search(text):
        usual = max(3, len(items) * 0.08)
        parents = [item for item, key in keys.items() if answers[key][1] < DEEP and items[key]["alike"] >= usual and HUMAN not in items[key]["classes"]]
        for row in look_up(KINDS, parents):
            add(keys[row["item"]], row["name"])

    groups = defaultdict(list)
    for key, (answer, points) in answers.items():
        groups[points].append([answer, *names[key]])
    return {"prompt": text, "answers": groups, "sounds": sounds}


def pull(folder: Path):
    have = {file.name for file in prompts.FILES}
    asked = {prompts.normalize(json.loads(gzip.decompress(file.read_bytes()))["prompt"]) for file in prompts.FILES}
    errors = []
    for days_ago in range(30, 0, -1):
        day = date.today() - timedelta(days=days_ago)
        for number in range(1, 8):
            file = f"{day}-{number}.json.gz"
            try:
                if file not in have and (question := fetch(day, number)) and prompts.normalize(question["t"]) not in asked:
                    built = build(question["t"], question["tiers"], question["aliases"])
                    packed = gzip.compress(json.dumps(built, ensure_ascii=False, separators=(",", ":")).encode(), mtime=0)
                    (folder / file).write_bytes(packed)
                    asked.add(prompts.normalize(question["t"]))
                    print("Added", day, number, question["t"], flush=True)
            except Exception as error:
                errors.append(error)
    if errors:
        raise ExceptionGroup("Some questions will be tried again next time", errors)


if __name__ == "__main__":
    prompts.NEW_FILES.mkdir(exist_ok=True)
    pull(prompts.NEW_FILES)

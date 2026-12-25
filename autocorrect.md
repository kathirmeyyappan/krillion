# Autocorrect

How a guess becomes an answer. The code is `normalize` and `match` in `server/prompts.py`.

## 1. Clean up

Guesses and answers are both cleaned the same way:

- Case and accents are ignored: "CAFÉ" is "cafe".
- "&" becomes "and".
- Apostrophes are dropped: "McDonald's" is "mcdonalds".
- Other punctuation becomes a space: "T-Rex" is "t rex".
- A leading "a", "an" or "the" is dropped.

## 2. Exact match

If the cleaned guess is on the list, that answer wins, whatever its length.

## 3. Typos

Otherwise the closest answer wins, if it starts with the same character and is within the limit:

| Characters in the guess, with spaces | Typos allowed |
|---|---|
| 1–5 | 0 |
| 6–7 | 1 |
| 8–11 | 2 |
| 12–15 | 3 |
| 16–19 | 4 |
| Every 4 more | 1 more |

A typo is one wrong, missing or extra character, or two neighbours swapped. Ties go to the more common answer.

If nothing is close enough, the guess is rejected and the player can try again.

## Examples

| Guess | On the list | Result |
|---|---|---|
| meen kozhambu | Meen kulambu | Accepted, 3 typos |
| phillipines | Philippines | Accepted, 2 typos |
| icecream | Ice cream | Accepted, 1 typo |
| bonos | Bones | Rejected, too short |
| bagle | Bagel | Rejected, too short |
| nigerian | Algerian | Rejected, first letter |

## Not handled

- Other names: "USA" doesn't find "United States".
- Part of a name: "potter" doesn't find "Harry Potter".
- Plurals, spaces and numbers get no special treatment. "tigers" finds "Tiger" as a typo, but "dogs" doesn't find "Dog" and "trex" doesn't find "T-Rex". "windows 97" finds "Windows 95".
- A real answer missing from the list can turn into a similar one: "beach bag" becomes "Bean bag".

## Why these limits

- Made-up short words like "bonos" and "sonos" scored in the original Krillion, so short guesses get no typos.
- Against about 30,000 misspellings stored by Krillion, 71% find the right answer and 3% a wrong one.

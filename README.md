# kathrillion

I was sort of frustrated with the low quality of existing multiplayer Krillion clones out there so decided to make my own to play with family.

## Screenshots

<p>
  <img src="screenshots/menu.webp" alt="Menu" width="49%" />
  <img src="screenshots/lobby.webp" alt="TV waiting for players" width="49%" />
  <img src="screenshots/question.webp" alt="Question" width="49%" />
  <img src="screenshots/vote.webp" alt="Vote on an answer" width="49%" />
  <img src="screenshots/answers.webp" alt="Answers" width="49%" />
  <img src="screenshots/ufo.webp" alt="UFO ride" width="49%" />
  <img src="screenshots/racer.webp" alt="Race car ride" width="49%" />
  <img src="screenshots/tv.webp" alt="TV during rides" width="49%" />
  <img src="screenshots/biomes.webp" alt="TV following six players" width="49%" />
  <img src="screenshots/podium.webp" alt="Podium" width="49%" />
</p>

## Redeploy

Merging to main redeploys everything, using the `MODAL_TOKEN_ID` and `MODAL_TOKEN_SECRET` secrets of the repo. To do it by hand, with Python 3.11 or newer:

```bash
git checkout main && git pull
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
(cd client && npm install && npm run build)
modal deploy server/app.py
```

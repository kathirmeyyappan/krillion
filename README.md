# kathirillion

I was sort of frustrated with the low quality of existing multiplayer Krillion clones out there so decided to make my own to play with family.

## Redeploy

```bash
pip install -r requirements.txt
(cd client && npm install && npm run build)
modal deploy server/room.py
modal deploy server/lobby.py
```

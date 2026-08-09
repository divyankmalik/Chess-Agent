# Chess vs AI

A chess.com-style chess app you can only play against the computer — no
human opponent, no online matchmaking. Smooth drag-and-drop, sliding
piece animations, move highlights, captured-piece tray, move list, and
four AI difficulty levels.

- **Backend (Python):** all chess rules and the AI engine. Board
  legality/FEN/SAN come from the well-tested [`python-chess`](https://python-chess.readthedocs.io/)
  library; the "brain" — [`backend/app/ai_engine.py`](backend/app/ai_engine.py) — is a
  from-scratch negamax search with alpha-beta pruning, iterative
  deepening, a quiescence search, null-move pruning, a transposition
  table, MVV-LVA/killer-move ordering, and a hand-tuned evaluation
  function (material, piece-square tables, mobility, pawn structure,
  bishop pair). Exposed over a small FastAPI REST API.
- **Frontend (TypeScript):** React + Vite. The frontend has zero chess
  logic of its own — it renders whatever the backend says is true and
  turns each new board snapshot into an animated diff (slides, capture
  fades, promotion swaps) via [`frontend/src/hooks/useAnimatedBoard.ts`](frontend/src/hooks/useAnimatedBoard.ts).

## Project layout

```
backend/
  app/
    ai_engine.py     # search + evaluation (the AI)
    main.py          # FastAPI endpoints
    game_store.py     # in-memory per-game session store
  requirements.txt
frontend/
  src/
    components/       # Board, Controls, MoveHistory, modals, ...
    hooks/useAnimatedBoard.ts
    pieces.tsx         # original hand-drawn SVG piece set
    api.ts, types.ts
  vite.config.ts       # dev proxy: /api -> http://127.0.0.1:8000
```

## Run it

You need Python 3.11+ and Node 18+.

**1. Backend** — Windows PowerShell (run each line separately; PowerShell
5.1 doesn't support `&&` as a statement separator):

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

If `activate` is blocked by the execution policy, run once:
`Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`

macOS/Linux/bash:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**2. Frontend** (separate terminal)

```
cd frontend
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173). The dev
server proxies `/api/*` to the backend on port 8000, so both just need
to be running — no environment variables to set.

## How a move happens

1. You drag or click-click a piece. The frontend only lets you touch
   squares the backend already told it are legal (`legal_moves` in the
   game state) — it never re-derives chess rules itself.
2. `POST /api/games/{id}/move` applies it server-side and returns the
   new board.
3. If it's now the AI's turn, the frontend calls
   `POST /api/games/{id}/ai-move`; the engine searches (bounded by a
   per-difficulty time budget) and the move comes back the same way.
4. Both moves animate identically through the same board-diffing
   hook — the UI doesn't know or care which side just moved.

## Difficulty levels

| Level  | Search depth | Time budget | Notes |
|--------|-------------|-------------|-------|
| Easy   | 2 ply       | ~0.6s       | Plays a bit loosely on purpose |
| Medium | 3 ply       | ~1.2s       | Solid club-level play |
| Hard   | up to 5 ply | ~3s         | Sharp tactically |
| Expert | up to 8 ply | ~6s         | Strongest, thinks the longest |

Depths are targets for iterative deepening — the engine always returns
the best move found within its time budget, deepening further if time
allows.

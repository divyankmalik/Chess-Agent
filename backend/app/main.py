"""FastAPI app exposing the chess game + AI as a small REST API for the
TypeScript frontend. All chess rules/state live here; the frontend is a
pure renderer of whatever this API returns."""

from __future__ import annotations

from typing import Optional

import chess
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .ai_engine import DIFFICULTIES, make_engine
from .game_store import GameSession, store

app = FastAPI(title="Chess vs AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # local hobby app; tighten if ever exposed beyond localhost
    allow_methods=["*"],
    allow_headers=["*"],
)

TERMINATION_TEXT = {
    chess.Termination.CHECKMATE: "Checkmate",
    chess.Termination.STALEMATE: "Stalemate",
    chess.Termination.INSUFFICIENT_MATERIAL: "Draw — insufficient material",
    chess.Termination.THREEFOLD_REPETITION: "Draw — threefold repetition",
    chess.Termination.FIVEFOLD_REPETITION: "Draw — fivefold repetition",
    chess.Termination.FIFTY_MOVES: "Draw — fifty-move rule",
    chess.Termination.SEVENTYFIVE_MOVES: "Draw — seventy-five-move rule",
    chess.Termination.VARIANT_WIN: "Game over",
    chess.Termination.VARIANT_LOSS: "Game over",
    chess.Termination.VARIANT_DRAW: "Draw",
}


class NewGameRequest(BaseModel):
    difficulty: str = "medium"
    player_color: str = "white"


class MoveRequest(BaseModel):
    from_square: str
    to_square: str
    promotion: Optional[str] = None  # 'Q' | 'R' | 'B' | 'N'


class DifficultyRequest(BaseModel):
    difficulty: str


def _color_to_bool(color: str) -> bool:
    return chess.WHITE if color.lower().startswith("w") else chess.BLACK


def _bool_to_color(color: bool) -> str:
    return "white" if color == chess.WHITE else "black"


def _promo_piece_type(letter: Optional[str]) -> Optional[int]:
    if not letter:
        return None
    return {"Q": chess.QUEEN, "R": chess.ROOK, "B": chess.BISHOP, "N": chess.KNIGHT}.get(letter.upper())


def _board_map(board: chess.Board) -> dict[str, str]:
    out = {}
    for sq in chess.SQUARES:
        piece = board.piece_at(sq)
        if piece:
            color = "w" if piece.color == chess.WHITE else "b"
            out[chess.square_name(sq)] = color + piece.symbol().upper()
    return out


def _legal_moves(board: chess.Board) -> list[dict]:
    groups: dict[tuple[str, str], list[str]] = {}
    for m in board.legal_moves:
        key = (chess.square_name(m.from_square), chess.square_name(m.to_square))
        promo = chess.piece_symbol(m.promotion).upper() if m.promotion else None
        groups.setdefault(key, [])
        if promo:
            groups[key].append(promo)
    result = []
    for (frm, to), promos in groups.items():
        result.append({"from": frm, "to": to, "promotion_choices": promos})
    return result


def _last_move(session: GameSession) -> Optional[dict]:
    board = session.board
    if not board.move_stack:
        return None
    move = board.peek()
    san = session.san_history[-1] if session.san_history else None
    promo = chess.piece_symbol(move.promotion).upper() if move.promotion else None
    return {
        "from": chess.square_name(move.from_square),
        "to": chess.square_name(move.to_square),
        "san": san,
        "promotion": promo,
    }


def _history(session: GameSession) -> list[dict]:
    """One entry per ply played so far, each carrying a full board snapshot —
    lets the frontend show/scrub through any earlier position without ever
    having to understand chess rules itself."""
    entries = []
    moves = session.board.move_stack
    for i, san in enumerate(session.san_history):
        move = moves[i]
        snapshot = chess.Board(session.fen_history[i + 1])
        entries.append({
            "ply": i + 1,
            "san": san,
            "color": "white" if i % 2 == 0 else "black",
            "board": _board_map(snapshot),
            "from": chess.square_name(move.from_square),
            "to": chess.square_name(move.to_square),
        })
    return entries


def _game_over_info(board: chess.Board):
    outcome = board.outcome(claim_draw=True)
    if outcome is None:
        return False, None, None
    result = outcome.result()
    reason = TERMINATION_TEXT.get(outcome.termination, "Game over")
    return True, result, reason


def serialize(game_id: str, session: GameSession) -> dict:
    board = session.board
    is_over, result, reason = _game_over_info(board)
    return {
        "game_id": game_id,
        "fen": board.fen(),
        "turn": _bool_to_color(board.turn),
        "player_color": _bool_to_color(session.player_color),
        "difficulty": session.difficulty,
        "board": _board_map(board),
        "legal_moves": [] if is_over else _legal_moves(board),
        "last_move": _last_move(session),
        "in_check": board.is_check(),
        "is_game_over": is_over,
        "result": result,
        "game_over_reason": reason,
        "san_history": session.san_history,
        "move_count": len(board.move_stack),
        "history": _history(session),
    }


def _get_session(game_id: str) -> GameSession:
    session = store.get(game_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Game not found")
    return session


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/difficulties")
def difficulties():
    return {key: cfg["label"] for key, cfg in DIFFICULTIES.items()}


@app.post("/api/games")
def create_game(req: NewGameRequest):
    game_id, session = store.create(difficulty=req.difficulty, player_color=_color_to_bool(req.player_color))
    return serialize(game_id, session)


@app.get("/api/games/{game_id}")
def get_game(game_id: str):
    session = _get_session(game_id)
    return serialize(game_id, session)


@app.post("/api/games/{game_id}/reset")
def reset_game(game_id: str, req: NewGameRequest):
    session = _get_session(game_id)
    with session.lock:
        session.board = chess.Board()
        session.san_history = []
        session.fen_history = [chess.STARTING_FEN]
        session.difficulty = req.difficulty if req.difficulty in DIFFICULTIES else session.difficulty
        session.player_color = _color_to_bool(req.player_color)
    return serialize(game_id, session)


@app.patch("/api/games/{game_id}/difficulty")
def set_difficulty(game_id: str, req: DifficultyRequest):
    if req.difficulty not in DIFFICULTIES:
        raise HTTPException(status_code=400, detail="Unknown difficulty")
    session = _get_session(game_id)
    with session.lock:
        session.difficulty = req.difficulty
    return serialize(game_id, session)


@app.post("/api/games/{game_id}/move")
def play_move(game_id: str, req: MoveRequest):
    session = _get_session(game_id)
    with session.lock:
        board = session.board
        if board.outcome(claim_draw=True) is not None:
            raise HTTPException(status_code=400, detail="Game is already over")
        try:
            from_sq = chess.parse_square(req.from_square)
            to_sq = chess.parse_square(req.to_square)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid square")

        promo_type = _promo_piece_type(req.promotion)
        move = chess.Move(from_sq, to_sq, promotion=promo_type)

        if move not in board.legal_moves:
            # Maybe it's a promotion move and the client didn't specify one yet.
            needs_promo = any(
                m.from_square == from_sq and m.to_square == to_sq and m.promotion
                for m in board.legal_moves
            )
            if needs_promo and promo_type is None:
                raise HTTPException(status_code=409, detail="Promotion piece required")
            raise HTTPException(status_code=400, detail="Illegal move")

        san = board.san(move)
        board.push(move)
        session.san_history.append(san)
        session.fen_history.append(board.fen())

    return serialize(game_id, session)


@app.post("/api/games/{game_id}/ai-move")
def ai_move(game_id: str):
    session = _get_session(game_id)
    with session.lock:
        board = session.board
        if board.outcome(claim_draw=True) is not None:
            raise HTTPException(status_code=400, detail="Game is already over")
        if board.turn == session.player_color:
            raise HTTPException(status_code=400, detail="It is the player's turn, not the AI's")

        engine = make_engine(session.difficulty)
        move = engine.find_best_move(board)
        if move is None:
            raise HTTPException(status_code=400, detail="No legal moves for AI")

        san = board.san(move)
        board.push(move)
        session.san_history.append(san)
        session.fen_history.append(board.fen())

    state = serialize(game_id, session)
    state["ai_stats"] = {"nodes": engine.stats.nodes, "depth_reached": engine.stats.depth_reached}
    return state


@app.post("/api/games/{game_id}/undo")
def undo(game_id: str):
    session = _get_session(game_id)
    with session.lock:
        board = session.board
        if not board.move_stack:
            raise HTTPException(status_code=400, detail="Nothing to undo")
        # Undo a full round: the AI's reply (if any) plus the player's move that
        # prompted it, landing back on the player's turn.
        board.pop()
        while board.move_stack and board.turn != session.player_color:
            board.pop()
        session.san_history = session.san_history[: len(board.move_stack)]
        session.fen_history = session.fen_history[: len(board.move_stack) + 1]
    return serialize(game_id, session)

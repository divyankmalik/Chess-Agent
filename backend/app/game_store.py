"""In-memory game session store. A local single-player app doesn't need a
database — each browser session gets a game_id (kept in localStorage) that
maps to a chess.Board plus some bookkeeping, held in process memory."""

from __future__ import annotations

import threading
import uuid
from dataclasses import dataclass, field

import chess

from .ai_engine import DIFFICULTIES


@dataclass
class GameSession:
    board: chess.Board = field(default_factory=chess.Board)
    difficulty: str = "medium"
    player_color: bool = chess.WHITE
    san_history: list[str] = field(default_factory=list)
    # FEN snapshot after each ply, index 0 = starting position. Lets the API
    # hand the frontend a full board snapshot for any point in the game
    # (move-history review) without the frontend knowing any chess rules.
    fen_history: list[str] = field(default_factory=lambda: [chess.STARTING_FEN])
    lock: threading.Lock = field(default_factory=threading.Lock)


class GameStore:
    def __init__(self):
        self._games: dict[str, GameSession] = {}
        self._store_lock = threading.Lock()

    def create(self, difficulty: str = "medium", player_color: bool = chess.WHITE) -> tuple[str, GameSession]:
        if difficulty not in DIFFICULTIES:
            difficulty = "medium"
        game_id = uuid.uuid4().hex
        session = GameSession(board=chess.Board(), difficulty=difficulty, player_color=player_color)
        with self._store_lock:
            self._games[game_id] = session
        return game_id, session

    def get(self, game_id: str) -> GameSession | None:
        with self._store_lock:
            return self._games.get(game_id)

    def delete(self, game_id: str) -> None:
        with self._store_lock:
            self._games.pop(game_id, None)


store = GameStore()

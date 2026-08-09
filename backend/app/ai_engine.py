"""
ai_engine.py

The "AI brain" the user plays against: a from-scratch negamax search with
alpha-beta pruning, iterative deepening, a quiescence search, a
transposition table (keyed by Zobrist hashing from python-chess), MVV-LVA +
killer-move ordering, and a hand-tuned evaluation function (material,
piece-square tables, mobility, pawn structure, king safety, bishop pair).

Board/legality/FEN/SAN all come from the well-tested `chess` library so all
of our own logic goes into search quality, not re-deriving chess rules.
"""

from __future__ import annotations

import time
import random
from dataclasses import dataclass, field
from typing import Optional

import chess
import chess.polyglot

MATE_SCORE = 100_000
DRAW_SCORE = 0

PIECE_VALUES = {
    chess.PAWN: 100,
    chess.KNIGHT: 320,
    chess.BISHOP: 330,
    chess.ROOK: 500,
    chess.QUEEN: 900,
    chess.KING: 20_000,
}

# Piece-square tables from White's perspective, square index 0=a1 .. 63=h8.
PST_PAWN = [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, -20, -20, 10, 10, 5,
    5, -5, -10, 0, 0, -10, -5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, 5, 10, 25, 25, 10, 5, 5,
    10, 10, 20, 30, 30, 20, 10, 10,
    50, 50, 50, 50, 50, 50, 50, 50,
    0, 0, 0, 0, 0, 0, 0, 0,
]
PST_KNIGHT = [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
]
PST_BISHOP = [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
]
PST_ROOK = [
    0, 0, 0, 5, 5, 0, 0, 0,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    5, 10, 10, 10, 10, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
]
PST_QUEEN = [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
]
PST_KING_MID = [
    20, 30, 10, 0, 0, 10, 30, 20,
    20, 20, 0, 0, 0, 0, 20, 20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
]
PST_KING_END = [
    -50, -30, -30, -30, -30, -30, -30, -50,
    -30, -30, 0, 0, 0, 0, -30, -30,
    -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -10, 30, 40, 40, 30, -10, -30,
    -30, -10, 30, 40, 40, 30, -10, -30,
    -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -20, -10, 0, 0, -10, -20, -30,
    -50, -40, -30, -20, -20, -30, -40, -50,
]

PST = {
    chess.PAWN: PST_PAWN,
    chess.KNIGHT: PST_KNIGHT,
    chess.BISHOP: PST_BISHOP,
    chess.ROOK: PST_ROOK,
    chess.QUEEN: PST_QUEEN,
}


def _mirror(sq: int) -> int:
    return chess.square_mirror(sq)


def _has_non_pawn_material(board: chess.Board, color: bool) -> bool:
    for piece_type in (chess.KNIGHT, chess.BISHOP, chess.ROOK, chess.QUEEN):
        if board.pieces(piece_type, color):
            return True
    return False


def _is_endgame(board: chess.Board) -> bool:
    non_pawn_material = 0
    for piece_type in (chess.KNIGHT, chess.BISHOP, chess.ROOK, chess.QUEEN):
        non_pawn_material += len(board.pieces(piece_type, chess.WHITE)) * PIECE_VALUES[piece_type]
        non_pawn_material += len(board.pieces(piece_type, chess.BLACK)) * PIECE_VALUES[piece_type]
    return non_pawn_material <= 1300 * 2


def evaluate(board: chess.Board) -> int:
    """Static evaluation from White's perspective (positive favors White)."""
    endgame = _is_endgame(board)
    score = 0
    pawn_files = {chess.WHITE: [0] * 8, chess.BLACK: [0] * 8}

    for square, piece in board.piece_map().items():
        sign = 1 if piece.color == chess.WHITE else -1
        pst_sq = square if piece.color == chess.WHITE else _mirror(square)
        score += sign * PIECE_VALUES[piece.piece_type]
        if piece.piece_type == chess.KING:
            score += sign * (PST_KING_END[pst_sq] if endgame else PST_KING_MID[pst_sq])
        else:
            score += sign * PST[piece.piece_type][pst_sq]
        if piece.piece_type == chess.PAWN:
            pawn_files[piece.color][chess.square_file(square)] += 1

    for color in (chess.WHITE, chess.BLACK):
        sign = 1 if color == chess.WHITE else -1
        files = pawn_files[color]
        for f in range(8):
            count = files[f]
            if count > 1:
                score -= sign * 12 * (count - 1)
            if count > 0:
                left = files[f - 1] > 0 if f > 0 else False
                right = files[f + 1] > 0 if f < 7 else False
                if not left and not right:
                    score -= sign * 10 * count

    if len(board.pieces(chess.BISHOP, chess.WHITE)) >= 2:
        score += 30
    if len(board.pieces(chess.BISHOP, chess.BLACK)) >= 2:
        score -= 30

    # Cheap mobility proxy (pseudo-legal counts, ignores pins/checks for speed).
    turn = board.turn
    board.turn = chess.WHITE
    w_mob = board.pseudo_legal_moves.count()
    board.turn = chess.BLACK
    b_mob = board.pseudo_legal_moves.count()
    board.turn = turn
    score += (w_mob - b_mob) * 2

    return score


_MVV_LVA = {
    chess.PAWN: 1, chess.KNIGHT: 2, chess.BISHOP: 3,
    chess.ROOK: 4, chess.QUEEN: 5, chess.KING: 6,
}


@dataclass
class TTEntry:
    depth: int
    score: int
    flag: str  # 'exact' | 'lower' | 'upper'
    best_move: Optional[chess.Move]


@dataclass
class SearchStats:
    nodes: int = 0
    depth_reached: int = 0


class Engine:
    """Negamax + alpha-beta search producing a move for the side to move."""

    def __init__(self, max_depth: int = 4, time_limit_s: float = 1.5, randomness_cp: int = 0):
        self.max_depth = max_depth
        self.time_limit_s = time_limit_s
        self.randomness_cp = randomness_cp
        self.tt: dict[int, TTEntry] = {}
        self.killers: dict[int, list[Optional[chess.Move]]] = {}
        self.stats = SearchStats()
        self._deadline = 0.0

    def _time_up(self) -> bool:
        return time.monotonic() >= self._deadline

    def _move_order_score(self, board: chess.Board, move: chess.Move, ply: int, tt_move) -> int:
        if tt_move is not None and move == tt_move:
            return 1_000_000
        if board.is_capture(move):
            victim = board.piece_type_at(move.to_square)
            if victim is None:  # en passant
                victim = chess.PAWN
            attacker = board.piece_type_at(move.from_square)
            return 10_000 + _MVV_LVA.get(victim, 0) * 10 - _MVV_LVA.get(attacker, 0)
        if move.promotion:
            return 9_000
        k = self.killers.get(ply)
        if k and move in k:
            return 8_000
        return 0

    def _ordered_moves(self, board: chess.Board, ply: int, tt_move=None):
        moves = list(board.legal_moves)
        moves.sort(key=lambda m: self._move_order_score(board, m, ply, tt_move), reverse=True)
        return moves

    def find_best_move(self, board: chess.Board) -> Optional[chess.Move]:
        legal = list(board.legal_moves)
        if not legal:
            return None
        if len(legal) == 1:
            return legal[0]

        self._deadline = time.monotonic() + self.time_limit_s
        self.stats = SearchStats()
        self.killers = {}
        self.tt = {}

        best_move = legal[0]
        all_scored: list[tuple[chess.Move, int]] = []

        for depth in range(1, self.max_depth + 1):
            alpha, beta = -10 ** 9, 10 ** 9
            ordered = self._ordered_moves(board, 0)
            scored: list[tuple[chess.Move, int]] = []
            current_best = None
            current_best_score = -10 ** 9
            aborted = False

            for move in ordered:
                if self._time_up():
                    aborted = True
                    break
                board.push(move)
                score = -self._negamax(board, depth - 1, -beta, -alpha, 1)
                board.pop()

                scored.append((move, score))
                if score > current_best_score:
                    current_best_score = score
                    current_best = move
                if score > alpha:
                    alpha = score

            if aborted and depth > 1:
                break
            if not aborted:
                best_move = current_best
                all_scored = scored
                self.stats.depth_reached = depth
            if self._time_up():
                break
            if abs(current_best_score) > MATE_SCORE - 1000:
                break

        if self.randomness_cp > 0 and len(all_scored) > 1:
            all_scored.sort(key=lambda t: t[1], reverse=True)
            threshold = all_scored[0][1] - self.randomness_cp
            candidates = [m for m, s in all_scored if s >= threshold]
            return random.choice(candidates)

        return best_move

    def _negamax(self, board: chess.Board, depth: int, alpha: int, beta: int, ply: int) -> int:
        self.stats.nodes += 1
        if self.stats.nodes % 2048 == 0 and self._time_up():
            return 0

        alpha_orig = alpha
        key = chess.polyglot.zobrist_hash(board)
        tt_entry = self.tt.get(key)
        tt_move = None
        if tt_entry is not None:
            tt_move = tt_entry.best_move
            if tt_entry.depth >= depth:
                if tt_entry.flag == 'exact':
                    return tt_entry.score
                if tt_entry.flag == 'lower' and tt_entry.score > alpha:
                    alpha = tt_entry.score
                elif tt_entry.flag == 'upper' and tt_entry.score < beta:
                    beta = tt_entry.score
                if alpha >= beta:
                    return tt_entry.score

        # Repetition/threefold checks are deliberately skipped inside the hot search
        # loop (they scan the move stack and would be O(history) per node); the API
        # layer checks them once per real move via board.outcome() instead.
        if board.halfmove_clock >= 100 or board.is_insufficient_material():
            return DRAW_SCORE

        if depth <= 0:
            return self._quiescence(board, alpha, beta, ply)

        in_check = board.is_check()

        # Null-move pruning: skip our turn and see if opponent still can't beat beta
        # even with a free move. Skipped in check, near the leaves, and in king+pawn
        # endings where "zugzwang" makes passing unsound.
        if depth >= 3 and not in_check and ply > 0 and _has_non_pawn_material(board, board.turn):
            board.push(chess.Move.null())
            null_score = -self._negamax(board, depth - 3, -beta, -beta + 1, ply + 1)
            board.pop()
            if null_score >= beta:
                return beta

        legal = list(board.legal_moves)
        if not legal:
            if in_check:
                return -MATE_SCORE + ply
            return DRAW_SCORE

        ordered = self._ordered_moves(board, ply, tt_move)
        best_score = -10 ** 9
        best_move_here = None
        for move in ordered:
            board.push(move)
            score = -self._negamax(board, depth - 1, -beta, -alpha, ply + 1)
            board.pop()

            if score > best_score:
                best_score = score
                best_move_here = move
            if score > alpha:
                alpha = score
            if alpha >= beta:
                if not board.is_capture(move):
                    self.killers.setdefault(ply, [None, None])
                    self.killers[ply][1] = self.killers[ply][0]
                    self.killers[ply][0] = move
                break
            if self._time_up():
                break

        flag = 'exact'
        if best_score <= alpha_orig:
            flag = 'upper'
        elif best_score >= beta:
            flag = 'lower'
        self.tt[key] = TTEntry(depth=depth, score=best_score, flag=flag, best_move=best_move_here)

        return best_score

    def _quiescence(self, board: chess.Board, alpha: int, beta: int, ply: int) -> int:
        self.stats.nodes += 1
        color_sign = 1 if board.turn == chess.WHITE else -1
        stand_pat = color_sign * evaluate(board)
        if stand_pat >= beta:
            return beta
        if stand_pat > alpha:
            alpha = stand_pat
        if ply > 24:
            return stand_pat

        captures = [m for m in board.legal_moves if board.is_capture(m) or m.promotion]
        captures.sort(key=lambda m: self._move_order_score(board, m, ply, None), reverse=True)
        for move in captures:
            board.push(move)
            score = -self._quiescence(board, -beta, -alpha, ply + 1)
            board.pop()
            if score >= beta:
                return beta
            if score > alpha:
                alpha = score
            if self._time_up():
                break
        return alpha


DIFFICULTIES = {
    "easy": dict(max_depth=2, time_limit_s=0.6, randomness_cp=60, label="Easy"),
    "medium": dict(max_depth=3, time_limit_s=1.2, randomness_cp=25, label="Medium"),
    "hard": dict(max_depth=5, time_limit_s=3.0, randomness_cp=0, label="Hard"),
    "expert": dict(max_depth=8, time_limit_s=6.0, randomness_cp=0, label="Expert"),
}


def make_engine(difficulty: str) -> Engine:
    cfg = DIFFICULTIES.get(difficulty, DIFFICULTIES["medium"])
    return Engine(max_depth=cfg["max_depth"], time_limit_s=cfg["time_limit_s"], randomness_cp=cfg["randomness_cp"])

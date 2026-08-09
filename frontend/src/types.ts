// Mirrors the JSON shapes returned by the Python backend (backend/app/main.py).

export type Color = 'white' | 'black'
export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert'

export type PieceCode = string // e.g. "wP", "bQ"

export type BoardMap = Record<string, PieceCode> // square -> piece code, e.g. { e2: "wP" }

export interface LegalMove {
  from: string
  to: string
  promotion_choices: string[] // empty = no promotion; else e.g. ["Q","R","B","N"]
}

export interface LastMove {
  from: string
  to: string
  san: string | null
  promotion: string | null
}

export interface AiStats {
  nodes: number
  depth_reached: number
}

export interface HistoryEntry {
  ply: number
  san: string
  color: Color
  board: BoardMap // full board snapshot right after this ply
  from: string
  to: string
}

export interface GameState {
  game_id: string
  fen: string
  turn: Color
  player_color: Color
  difficulty: Difficulty
  board: BoardMap
  legal_moves: LegalMove[]
  last_move: LastMove | null
  in_check: boolean
  is_game_over: boolean
  result: string | null
  game_over_reason: string | null
  san_history: string[]
  move_count: number
  history: HistoryEntry[]
  ai_stats?: AiStats
}

import type { Color, Difficulty, GameState } from './types'

const BASE = '/api'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    let detail = res.statusText
    try {
      const body = await res.json()
      detail = body.detail ?? detail
    } catch {
      // ignore — body wasn't JSON
    }
    const err = new Error(detail) as Error & { status?: number }
    err.status = res.status
    throw err
  }
  return res.json() as Promise<T>
}

export const api = {
  newGame(difficulty: Difficulty, playerColor: Color) {
    return request<GameState>('/games', {
      method: 'POST',
      body: JSON.stringify({ difficulty, player_color: playerColor }),
    })
  },
  resetGame(gameId: string, difficulty: Difficulty, playerColor: Color) {
    return request<GameState>(`/games/${gameId}/reset`, {
      method: 'POST',
      body: JSON.stringify({ difficulty, player_color: playerColor }),
    })
  },
  getGame(gameId: string) {
    return request<GameState>(`/games/${gameId}`)
  },
  setDifficulty(gameId: string, difficulty: Difficulty) {
    return request<GameState>(`/games/${gameId}/difficulty`, {
      method: 'PATCH',
      body: JSON.stringify({ difficulty }),
    })
  },
  move(gameId: string, from: string, to: string, promotion?: string) {
    return request<GameState>(`/games/${gameId}/move`, {
      method: 'POST',
      body: JSON.stringify({ from_square: from, to_square: to, promotion: promotion ?? null }),
    })
  },
  aiMove(gameId: string) {
    return request<GameState>(`/games/${gameId}/ai-move`, { method: 'POST' })
  },
  undo(gameId: string) {
    return request<GameState>(`/games/${gameId}/undo`, { method: 'POST' })
  },
}

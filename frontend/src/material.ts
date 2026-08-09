import type { BoardMap } from './types'

const START_COUNTS: Record<string, number> = { P: 8, N: 2, B: 2, R: 2, Q: 1 }
const VALUES: Record<string, number> = { P: 1, N: 3, B: 3, R: 5, Q: 9 }
const ORDER = ['Q', 'R', 'B', 'N', 'P']

export interface MaterialInfo {
  capturedByWhite: string[] // opponent (black) piece types White has captured
  capturedByBlack: string[]
  advantage: number // positive = White ahead
}

export function computeMaterial(board: BoardMap): MaterialInfo {
  const onBoard: Record<string, number> = { wP: 0, wN: 0, wB: 0, wR: 0, wQ: 0, bP: 0, bN: 0, bB: 0, bR: 0, bQ: 0 }
  for (const code of Object.values(board)) {
    if (code in onBoard) onBoard[code]++
  }

  const capturedByWhite: string[] = [] // black pieces missing
  const capturedByBlack: string[] = [] // white pieces missing
  let advantage = 0

  for (const type of ORDER) {
    const blackMissing = START_COUNTS[type] - onBoard['b' + type]
    const whiteMissing = START_COUNTS[type] - onBoard['w' + type]
    for (let i = 0; i < blackMissing; i++) capturedByWhite.push(type)
    for (let i = 0; i < whiteMissing; i++) capturedByBlack.push(type)
    advantage += (blackMissing - whiteMissing) * VALUES[type]
  }

  return { capturedByWhite, capturedByBlack, advantage }
}

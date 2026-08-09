import type { Color } from './types'

const FILES = 'abcdefgh'

export function squareToRowCol(square: string, orientation: Color): { row: number; col: number } {
  const file = FILES.indexOf(square[0])
  const rank = parseInt(square[1], 10) - 1
  if (orientation === 'white') {
    return { col: file, row: 7 - rank }
  }
  return { col: 7 - file, row: rank }
}

export function rowColToSquare(row: number, col: number, orientation: Color): string {
  let file: number, rank: number
  if (orientation === 'white') {
    file = col
    rank = 7 - row
  } else {
    file = 7 - col
    rank = row
  }
  return FILES[file] + (rank + 1)
}

export function squareToPercent(square: string, orientation: Color): { left: number; top: number } {
  const { row, col } = squareToRowCol(square, orientation)
  return { left: (col * 100) / 8, top: (row * 100) / 8 }
}

export function pointerToSquare(
  clientX: number,
  clientY: number,
  boardRect: DOMRect,
  orientation: Color,
): string | null {
  const relX = clientX - boardRect.left
  const relY = clientY - boardRect.top
  if (relX < 0 || relY < 0 || relX >= boardRect.width || relY >= boardRect.height) return null
  const col = Math.min(7, Math.max(0, Math.floor((relX / boardRect.width) * 8)))
  const row = Math.min(7, Math.max(0, Math.floor((relY / boardRect.height) * 8)))
  return rowColToSquare(row, col, orientation)
}

export function isLightSquare(square: string): boolean {
  const file = FILES.indexOf(square[0])
  const rank = parseInt(square[1], 10) - 1
  return (file + rank) % 2 === 1
}

export const ALL_SQUARES: string[] = (() => {
  const squares: string[] = []
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      squares.push(FILES[file] + (rank + 1))
    }
  }
  return squares
})()

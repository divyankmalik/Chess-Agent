import { useCallback, useRef, useState } from 'react'
import type { BoardMap } from '../types'

export interface PieceInstance {
  id: number
  code: string
  square: string
  status: 'idle' | 'entering' | 'leaving'
}

let nextId = 1

/**
 * Turns a sequence of full-board snapshots into a stable, animatable list of
 * pieces. Instead of re-keying every piece on every render (which would kill
 * CSS transitions), it diffs the previous square->piece map against the new
 * one and works out which piece *instance* actually moved where, which one
 * was captured, and which one is newly created (pawn promotion, new game).
 *
 * Matching strategy per diff:
 *  1) squares whose piece is unchanged keep their instance untouched.
 *  2) removed-vs-added pairs with an identical piece code are treated as a
 *     slide (covers normal moves, captures, castling's rook+king, en passant
 *     mover, and the promoting pawn's own square).
 *  3) leftover removed/added pairs sharing only a color are treated as a
 *     promotion (pawn disappears, a new-type piece appears at the same or a
 *     nearby square) and animated as a slide too.
 *  4) anything still unmatched on the "removed" side truly vanished (a
 *     capture with no mover landing there, e.g. en passant's victim) and is
 *     marked 'leaving' so it can fade out before being dropped.
 *  5) anything still unmatched on the "added" side is a brand new piece
 *     (initial mount / reset) and is marked 'entering' for a fade-in.
 */
export function useAnimatedBoard(initialBoard: BoardMap) {
  const [pieces, setPieces] = useState<PieceInstance[]>(() => mountAll(initialBoard))
  const bySquareRef = useRef<Map<string, PieceInstance>>(new Map(pieces.map((p) => [p.square, p])))

  const applyBoard = useCallback((nextBoard: BoardMap, opts?: { instant?: boolean }) => {
    const prevBySquare = bySquareRef.current
    const nextEntries = Object.entries(nextBoard)
    const nextBySquare = new Map(nextEntries)

    const removed: PieceInstance[] = []
    for (const p of prevBySquare.values()) {
      if (nextBySquare.get(p.square) !== p.code) removed.push(p)
    }
    const added: { square: string; code: string }[] = []
    for (const [square, code] of nextEntries) {
      const existing = prevBySquare.get(square)
      if (!existing || existing.code !== code) added.push({ square, code })
    }

    const usedAdded = new Set<number>()
    const resultBySquare = new Map<string, PieceInstance>()

    // Unchanged pieces
    for (const p of prevBySquare.values()) {
      if (!removed.includes(p)) resultBySquare.set(p.square, p)
    }

    const stillRemoved: PieceInstance[] = []
    // Pass 1: exact code match -> plain slide
    for (const r of removed) {
      const idx = added.findIndex((a, i) => !usedAdded.has(i) && a.code === r.code)
      if (idx >= 0) {
        usedAdded.add(idx)
        const moved: PieceInstance = { ...r, square: added[idx].square, status: opts?.instant ? 'idle' : r.status }
        resultBySquare.set(moved.square, moved)
      } else {
        stillRemoved.push(r)
      }
    }

    // Pass 2: same-color match -> promotion (pawn -> new piece type)
    const stillRemoved2: PieceInstance[] = []
    for (const r of stillRemoved) {
      const idx = added.findIndex((a, i) => !usedAdded.has(i) && a.code[0] === r.code[0])
      if (idx >= 0) {
        usedAdded.add(idx)
        const moved: PieceInstance = { id: r.id, code: added[idx].code, square: added[idx].square, status: 'idle' }
        resultBySquare.set(moved.square, moved)
      } else {
        stillRemoved2.push(r)
      }
    }

    // Pass 3: leftover removed -> captured/vanished, fade out then drop.
    // Pass 4: leftover added -> brand new piece, fade in.
    for (let i = 0; i < added.length; i++) {
      if (usedAdded.has(i)) continue
      const a = added[i]
      resultBySquare.set(a.square, { id: nextId++, code: a.code, square: a.square, status: 'entering' })
    }

    const finalPieces = Array.from(resultBySquare.values())
    for (const r of stillRemoved2) {
      finalPieces.push({ ...r, status: 'leaving' })
    }

    bySquareRef.current = resultBySquare
    setPieces(finalPieces)

    if (stillRemoved2.length > 0) {
      // Purge the fading pieces after their CSS transition finishes.
      const leavingIds = new Set(stillRemoved2.map((p) => p.id))
      window.setTimeout(() => {
        setPieces((prev) => prev.filter((p) => !leavingIds.has(p.id)))
      }, 260)
    }
    if (added.length > 0) {
      // Settle 'entering' pieces to 'idle' after their fade-in so future
      // moves of that same piece get the normal slide transition.
      window.setTimeout(() => {
        setPieces((prev) => prev.map((p) => (p.status === 'entering' ? { ...p, status: 'idle' } : p)))
      }, 30)
    }
  }, [])

  const resetBoard = useCallback((board: BoardMap) => {
    const mounted = mountAll(board)
    bySquareRef.current = new Map(mounted.map((p) => [p.square, p]))
    setPieces(mounted)
  }, [])

  // Used right when the player drops a dragged piece: places it at the target
  // square with no transition (it's already visually there under the cursor)
  // instead of waiting for the network round-trip and then sliding it, which
  // would look like a stutter-step. The next applyBoard() from the server's
  // authoritative state is then a no-op for this square (or, for special
  // moves like promotion/castling/en passant, a small corrective diff).
  const movePieceInstantly = useCallback((from: string, to: string) => {
    const bySquare = bySquareRef.current
    const mover = bySquare.get(from)
    if (!mover) return
    const captured = bySquare.get(to)
    const newMap = new Map(bySquare)
    newMap.delete(from)
    newMap.set(to, { ...mover, square: to, status: 'idle' })
    let list = Array.from(newMap.values())
    if (captured && captured.id !== mover.id) {
      const leavingId = captured.id
      list = list.concat({ ...captured, status: 'leaving' })
      window.setTimeout(() => {
        setPieces((prev) => prev.filter((p) => p.id !== leavingId))
      }, 260)
    }
    bySquareRef.current = newMap
    setPieces(list)
  }, [])

  return { pieces, applyBoard, resetBoard, movePieceInstantly }
}

function mountAll(board: BoardMap): PieceInstance[] {
  return Object.entries(board).map(([square, code]) => ({ id: nextId++, code, square, status: 'idle' }))
}

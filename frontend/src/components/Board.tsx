import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { ALL_SQUARES, isLightSquare, pointerToSquare, squareToPercent, squareToRowCol } from '../boardCoords'
import { useAnimatedBoard } from '../hooks/useAnimatedBoard'
import { PieceIcon } from '../pieces'
import { PromotionPicker } from './PromotionPicker'
import type { BoardMap, Color, LastMove, LegalMove } from '../types'

interface DragState {
  square: string
  code: string
  x: number
  y: number
  pointerId: number
}

interface PendingPromotion {
  from: string
  to: string
  instant: boolean
}

interface BoardProps {
  gameId: string
  board: BoardMap
  legalMoves: LegalMove[]
  lastMove: LastMove | null
  inCheck: boolean
  turn: Color
  playerColor: Color
  orientation: Color
  locked: boolean
  /** Skip the slide animation and hard-remount pieces instantly (new game / reviewing history). */
  forceInstant?: boolean
  onMove: (from: string, to: string, promotion?: string) => void
  onIllegal?: () => void
}

export function Board({
  gameId,
  board,
  legalMoves,
  lastMove,
  inCheck,
  turn,
  playerColor,
  orientation,
  locked,
  forceInstant,
  onMove,
  onIllegal,
}: BoardProps) {
  const { pieces, applyBoard, resetBoard, movePieceInstantly } = useAnimatedBoard(board)
  const prevGameId = useRef(gameId)
  const boardRef = useRef<HTMLDivElement>(null)

  const [selected, setSelected] = useState<string | null>(null)
  const [dragging, setDragging] = useState<DragState | null>(null)
  const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null)

  useEffect(() => {
    // A hard, non-animated remount is correct whenever there's no sensible
    // "slide" from whatever was on screen before: a different game entirely,
    // or a fresh position with zero moves played (New Game / rematch reuses
    // the same game_id — animating a diff from a scrambled mid-game board
    // back to the starting position is exactly what left pieces stuck
    // mid-transition before). Everything else — actual moves, undo, review —
    // is a real position-to-position transition worth animating.
    if (gameId !== prevGameId.current || forceInstant) {
      resetBoard(board)
      prevGameId.current = gameId
      setSelected(null)
      setDragging(null)
      setPendingPromotion(null)
    } else {
      applyBoard(board)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, gameId, forceInstant])

  const legalTargets = useMemo(() => {
    const m = new Map<string, string[]>()
    if (!selected) return m
    for (const lm of legalMoves) {
      if (lm.from === selected) m.set(lm.to, lm.promotion_choices)
    }
    return m
  }, [legalMoves, selected])

  const kingInCheckSquare = useMemo(() => {
    if (!inCheck) return null
    const kingCode = (turn === 'white' ? 'w' : 'b') + 'K'
    return Object.keys(board).find((sq) => board[sq] === kingCode) ?? null
  }, [inCheck, turn, board])

  const myPrefix = playerColor === 'white' ? 'w' : 'b'
  const isMyTurn = turn === playerColor && !locked

  function attemptMove(from: string, to: string, instant: boolean) {
    const choices = legalMoves.find((m) => m.from === from && m.to === to)?.promotion_choices ?? []
    if (choices.length > 0) {
      setPendingPromotion({ from, to, instant })
      return
    }
    commit(from, to, undefined, instant)
  }

  function commit(from: string, to: string, promotion: string | undefined, instant: boolean) {
    setSelected(null)
    setPendingPromotion(null)
    if (instant) movePieceInstantly(from, to)
    onMove(from, to, promotion)
  }

  function handlePointerDown(square: string, e: ReactPointerEvent) {
    if (!isMyTurn || pendingPromotion) return
    if (selected && legalTargets.has(square)) {
      attemptMove(selected, square, false)
      return
    }
    const code = board[square]
    const isOwn = !!code && code[0] === myPrefix
    if (isOwn) {
      if (selected === square) {
        setSelected(null)
        return
      }
      setSelected(square)
      setDragging({ square, code: code!, x: e.clientX, y: e.clientY, pointerId: e.pointerId })
      try {
        ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
      } catch {
        /* ignore */
      }
      return
    }
    if (selected) onIllegal?.()
    setSelected(null)
  }

  function handlePointerMove(e: ReactPointerEvent) {
    if (!dragging || e.pointerId !== dragging.pointerId) return
    setDragging({ ...dragging, x: e.clientX, y: e.clientY })
  }

  function handlePointerUp(e: ReactPointerEvent) {
    if (!dragging || e.pointerId !== dragging.pointerId) return
    const rect = boardRef.current?.getBoundingClientRect()
    const dropSquare = rect ? pointerToSquare(e.clientX, e.clientY, rect, orientation) : null
    const source = dragging.square
    setDragging(null)
    if (dropSquare && dropSquare !== source) {
      if (legalTargets.has(dropSquare)) {
        attemptMove(source, dropSquare, true)
      } else {
        onIllegal?.()
      }
    }
  }

  return (
    <div className="board-wrapper">
      <div
        className={`board ${orientation}`}
        ref={boardRef}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => setDragging(null)}
      >
        {ALL_SQUARES.map((square) => {
          const { left, top } = squareToPercent(square, orientation)
          const light = isLightSquare(square)
          const isSelected = selected === square
          const isLastMove = lastMove && (lastMove.from === square || lastMove.to === square)
          const isTarget = legalTargets.has(square)
          const isOccupiedTarget = isTarget && !!board[square]
          const isCheck = kingInCheckSquare === square
          const file = square[0]
          const rank = square[1]
          const { row, col } = squareToRowCol(square, orientation)
          const isOwnPiece = isMyTurn && board[square]?.[0] === myPrefix

          return (
            <div
              key={square}
              className={[
                'square',
                light ? 'light' : 'dark',
                isSelected ? 'selected' : '',
                isLastMove ? 'last-move' : '',
                isCheck ? 'in-check' : '',
                isOwnPiece ? 'own-piece' : '',
              ].join(' ').trim()}
              style={{ left: `${left}%`, top: `${top}%`, width: '12.5%', height: '12.5%' }}
              onPointerDown={(e) => handlePointerDown(square, e)}
            >
              {isTarget && !isOccupiedTarget && <div className="move-dot" />}
              {isOccupiedTarget && <div className="capture-ring" />}
              {row === 7 && <span className="coord coord-file">{file}</span>}
              {col === 0 && <span className="coord coord-rank">{rank}</span>}
            </div>
          )
        })}

        {pieces.map((p) => {
          if (dragging && p.square === dragging.square) return null
          const { left, top } = squareToPercent(p.square, orientation)
          return (
            <div
              key={p.id}
              className={`piece-slot status-${p.status}`}
              style={{ left: `${left}%`, top: `${top}%`, width: '12.5%', height: '12.5%' }}
            >
              <PieceIcon code={p.code} />
            </div>
          )
        })}

        {dragging &&
          boardRef.current &&
          (() => {
            const rect = boardRef.current.getBoundingClientRect()
            const size = rect.width / 8
            return (
              <div
                className="piece-slot dragging"
                style={{
                  left: dragging.x - rect.left - size / 2,
                  top: dragging.y - rect.top - size / 2,
                  width: `${size}px`,
                  height: `${size}px`,
                }}
              >
                <PieceIcon code={dragging.code} />
              </div>
            )
          })()}

        {pendingPromotion && (
          <PromotionPicker
            square={pendingPromotion.to}
            color={playerColor}
            orientation={orientation}
            onPick={(type) => commit(pendingPromotion.from, pendingPromotion.to, type, pendingPromotion.instant)}
            onCancel={() => setPendingPromotion(null)}
          />
        )}
      </div>
    </div>
  )
}

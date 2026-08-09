import { useEffect, useRef } from 'react'

interface Props {
  sanHistory: string[]
  /** Ply currently being reviewed (1-based), or null when showing the live position. */
  reviewPly: number | null
  onSelectPly: (ply: number) => void
}

export function MoveHistory({ sanHistory, reviewPly, onSelectPly }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current && reviewPly === null) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [sanHistory.length, reviewPly])

  const rows: Array<{ n: number; whitePly?: number; white?: string; blackPly?: number; black?: string }> = []
  for (let i = 0; i < sanHistory.length; i += 2) {
    rows.push({
      n: i / 2 + 1,
      whitePly: i + 1,
      white: sanHistory[i],
      blackPly: i + 2 <= sanHistory.length ? i + 2 : undefined,
      black: sanHistory[i + 1],
    })
  }

  return (
    <div className="move-history" ref={scrollRef}>
      {rows.length === 0 && <div className="move-history-empty">Moves will appear here</div>}
      {rows.map((row) => (
        <div className="move-row" key={row.n}>
          <span className="move-num">{row.n}.</span>
          <button
            className={`move-san-btn ${reviewPly === row.whitePly ? 'active' : ''}`}
            onClick={() => row.whitePly && onSelectPly(row.whitePly)}
          >
            {row.white}
          </button>
          {row.black && (
            <button
              className={`move-san-btn ${reviewPly === row.blackPly ? 'active' : ''}`}
              onClick={() => row.blackPly && onSelectPly(row.blackPly)}
            >
              {row.black}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

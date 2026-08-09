import { PieceIcon } from '../pieces'
import type { BoardMap } from '../types'
import { computeMaterial } from '../material'

export function CapturedPieces({ board, side }: { board: BoardMap; side: 'white' | 'black' }) {
  const { capturedByWhite, capturedByBlack, advantage } = computeMaterial(board)
  const pieces = side === 'white' ? capturedByWhite : capturedByBlack
  const opponentCode = side === 'white' ? 'b' : 'w'
  const showAdvantage = side === 'white' ? advantage > 0 : advantage < 0

  return (
    <div className="captured-row">
      <div className="captured-icons">
        {pieces.map((type, i) => (
          <span key={i} className="captured-icon">
            <PieceIcon code={opponentCode + type} />
          </span>
        ))}
      </div>
      {showAdvantage && <span className="material-advantage">+{Math.abs(advantage)}</span>}
    </div>
  )
}

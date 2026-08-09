interface Props {
  result: string | null
  reason: string | null
  playerColor: 'white' | 'black'
  onRematch: () => void
  onClose: () => void
}

export function GameOverModal({ result, reason, playerColor, onRematch, onClose }: Props) {
  if (!result) return null

  let headline = 'Game Over'
  if (result === '1/2-1/2') {
    headline = "It's a Draw"
  } else {
    const playerWon = (result === '1-0' && playerColor === 'white') || (result === '0-1' && playerColor === 'black')
    headline = playerWon ? 'You Won!' : 'The AI Wins'
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>{headline}</h2>
        <p className="modal-reason">{reason}</p>
        <div className="modal-actions">
          <button className="action-btn primary" onClick={onRematch}>
            Rematch
          </button>
          <button className="action-btn" onClick={onClose}>
            Review Board
          </button>
        </div>
      </div>
    </div>
  )
}

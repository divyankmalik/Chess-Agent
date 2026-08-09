import type { Color, Difficulty } from '../types'

const DIFFICULTIES: { value: Difficulty; label: string; hint: string }[] = [
  { value: 'easy', label: 'Easy', hint: 'Casual, a little random' },
  { value: 'medium', label: 'Medium', hint: 'Solid club-level play' },
  { value: 'hard', label: 'Hard', hint: 'Sharp tactics, deep search' },
  { value: 'expert', label: 'Expert', hint: 'Strongest, thinks longest' },
]

interface Props {
  difficulty: Difficulty
  playerColor: Color
  onDifficultyChange: (d: Difficulty) => void
  onNewGame: (color: Color) => void
  onUndo: () => void
  onFlip: () => void
  canUndo: boolean
  thinking: boolean
  soundOn: boolean
  onToggleSound: () => void
}

export function Controls({
  difficulty,
  playerColor,
  onDifficultyChange,
  onNewGame,
  onUndo,
  onFlip,
  canUndo,
  thinking,
  soundOn,
  onToggleSound,
}: Props) {
  return (
    <div className="controls">
      <div className="control-group">
        <label className="control-label">AI difficulty</label>
        <div className="difficulty-buttons">
          {DIFFICULTIES.map((d) => (
            <button
              key={d.value}
              className={`difficulty-btn ${difficulty === d.value ? 'active' : ''}`}
              title={d.hint}
              onClick={() => onDifficultyChange(d.value)}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      <div className="control-group">
        <label className="control-label">Play as</label>
        <div className="difficulty-buttons">
          <button className={`difficulty-btn ${playerColor === 'white' ? 'active' : ''}`} onClick={() => onNewGame('white')}>
            White
          </button>
          <button className={`difficulty-btn ${playerColor === 'black' ? 'active' : ''}`} onClick={() => onNewGame('black')}>
            Black
          </button>
        </div>
      </div>

      <div className="control-row">
        <button className="action-btn primary" onClick={() => onNewGame(playerColor)}>
          New Game
        </button>
        <button className="action-btn" onClick={onUndo} disabled={!canUndo || thinking}>
          Undo
        </button>
        <button className="action-btn" onClick={onFlip}>
          Flip Board
        </button>
        <button className="action-btn icon-btn" onClick={onToggleSound} title={soundOn ? 'Mute' : 'Unmute'}>
          {soundOn ? '🔊' : '🔇'}
        </button>
      </div>

      {thinking && (
        <div className="thinking-indicator">
          <span className="spinner" />
          AI is thinking…
        </div>
      )}
    </div>
  )
}

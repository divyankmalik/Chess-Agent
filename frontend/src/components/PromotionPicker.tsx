import { PieceIcon } from '../pieces'
import { squareToPercent } from '../boardCoords'
import type { Color } from '../types'

interface Props {
  square: string
  color: Color
  orientation: Color
  onPick: (type: 'Q' | 'R' | 'B' | 'N') => void
  onCancel: () => void
}

const ORDER: Array<'Q' | 'N' | 'R' | 'B'> = ['Q', 'N', 'R', 'B']

export function PromotionPicker({ square, color, orientation, onPick, onCancel }: Props) {
  const { left } = squareToPercent(square, orientation)
  const fromTop = (color === 'white') === (orientation === 'white')
  const pieceColor = color === 'white' ? 'w' : 'b'

  return (
    <div className="promotion-overlay" onClick={onCancel}>
      <div
        className="promotion-picker"
        style={{
          left: `${left}%`,
          flexDirection: fromTop ? 'column' : 'column-reverse',
          [fromTop ? 'top' : 'bottom']: 0,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {ORDER.map((type) => (
          <button key={type} className="promotion-choice" onClick={() => onPick(type)} aria-label={`Promote to ${type}`}>
            <PieceIcon code={pieceColor + type} />
          </button>
        ))}
      </div>
    </div>
  )
}

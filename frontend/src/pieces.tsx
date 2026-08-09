// Original, hand-drawn flat-style SVG chess pieces (not a redistribution of any
// existing piece set). Each shape is defined once and reused for both colors
// via fill/stroke, matching the classic 45x45 viewBox convention.

import type { JSX } from 'react'

interface PieceProps {
  color: 'w' | 'b'
}

function palette(color: 'w' | 'b') {
  return color === 'w'
    ? { fill: '#fbfaf6', stroke: '#3a3a3a', accent: '#d8d6cd' }
    : { fill: '#3d3a36', stroke: '#0d0d0c', accent: '#59554e' }
}

function Base({ accent, stroke }: { accent: string; stroke: string }) {
  return (
    <rect x="7" y="37" width="31" height="4.5" rx="1.5" fill={accent} stroke={stroke} strokeWidth="1.25" />
  )
}

export function Pawn({ color }: PieceProps) {
  const { fill, stroke, accent } = palette(color)
  return (
    <svg viewBox="0 0 45 45" className="piece-svg">
      <circle cx="22.5" cy="14" r="6.5" fill={fill} stroke={stroke} strokeWidth="1.5" />
      <path
        d="M17 21 C17 26, 13 27, 12.5 33 L32.5 33 C32 27, 28 26, 28 21 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="11" y="33" width="23" height="4" rx="1.5" fill={accent} stroke={stroke} strokeWidth="1.25" />
      <Base accent={accent} stroke={stroke} />
    </svg>
  )
}

export function Rook({ color }: PieceProps) {
  const { fill, stroke, accent } = palette(color)
  return (
    <svg viewBox="0 0 45 45" className="piece-svg">
      <path
        d="M12 9 H17 V13 H20 V9 H25 V13 H28 V9 H33 V17 L29 21 V30 L33 33 V33 H12 V33 L16 30 V21 L12 17 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="14" y="33" width="17" height="4" rx="1" fill={accent} stroke={stroke} strokeWidth="1.25" />
      <Base accent={accent} stroke={stroke} />
    </svg>
  )
}

export function Knight({ color }: PieceProps) {
  const { fill, stroke, accent } = palette(color)
  return (
    <svg viewBox="0 0 45 45" className="piece-svg">
      <path
        d="M31 36
           C31 30, 29 27, 25 25
           L27 17
           C27.5 13, 25 9, 20 8
           C20.8 10, 20.5 11.5, 19 12.5
           C15.5 9.5, 11.5 10, 9.5 13
           C8 15.3, 8.5 17.5, 10.5 18.5
           C9 19.3, 8.3 20.8, 9 22
           C10 23.7, 12.3 23.6, 13.7 22.3
           C14.6 24, 16.7 24.6, 18 24
           L16.5 29
           C16.2 31.5, 16.7 34, 18 36
           Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="12.6" cy="15.2" r="1" fill={stroke} />
      <path d="M22 14 L25.5 15.3" stroke={stroke} strokeWidth="1" strokeLinecap="round" fill="none" />
      <rect x="14" y="36" width="17" height="1.5" fill={accent} />
      <Base accent={accent} stroke={stroke} />
    </svg>
  )
}

export function Bishop({ color }: PieceProps) {
  const { fill, stroke, accent } = palette(color)
  return (
    <svg viewBox="0 0 45 45" className="piece-svg">
      <circle cx="22.5" cy="8.5" r="2.2" fill={fill} stroke={stroke} strokeWidth="1.3" />
      <path
        d="M22.5 12
           C28 16, 30 21, 28.5 26
           C31 28, 32 30.5, 31.5 33
           L13.5 33
           C13 30.5, 14 28, 16.5 26
           C15 21, 17 16, 22.5 12 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M18.5 21 L26.5 21" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M22.5 17 L22.5 25 M18.8 21 L26.2 21" stroke={stroke} strokeWidth="1" opacity="0.5" />
      <rect x="13" y="33" width="19" height="4" rx="1.5" fill={accent} stroke={stroke} strokeWidth="1.25" />
      <Base accent={accent} stroke={stroke} />
    </svg>
  )
}

export function Queen({ color }: PieceProps) {
  const { fill, stroke, accent } = palette(color)
  const tips = [7.5, 14.5, 22.5, 30.5, 37.5]
  return (
    <svg viewBox="0 0 45 45" className="piece-svg">
      {tips.map((cx) => (
        <circle key={cx} cx={cx} cy={cx === 22.5 ? 7 : 9} r="2.3" fill={fill} stroke={stroke} strokeWidth="1.3" />
      ))}
      <path
        d="M8 11 L12 25 L9 26 L11.5 34 L33.5 34 L36 26 L33 25 L37 11
           L30 18 L26.5 10.5 L22.5 19 L18.5 10.5 L15 18 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="11.5" y="34" width="22" height="3.2" rx="1.2" fill={accent} stroke={stroke} strokeWidth="1.25" />
      <Base accent={accent} stroke={stroke} />
    </svg>
  )
}

export function King({ color }: PieceProps) {
  const { fill, stroke, accent } = palette(color)
  return (
    <svg viewBox="0 0 45 45" className="piece-svg">
      <path d="M22.5 6 L22.5 13 M19 9.5 L26 9.5" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
      <path
        d="M22.5 13
           C29 16, 32 21, 30 26
           C33 28, 34 30.5, 33.5 33
           L11.5 33
           C11 30.5, 12 28, 15 26
           C13 21, 16 16, 22.5 13 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M15.5 22 C19 20, 26 20, 29.5 22" stroke={stroke} strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <rect x="11" y="33" width="23" height="4" rx="1.5" fill={accent} stroke={stroke} strokeWidth="1.25" />
      <Base accent={accent} stroke={stroke} />
    </svg>
  )
}

const COMPONENTS: Record<string, (p: PieceProps) => JSX.Element> = {
  P: Pawn,
  R: Rook,
  N: Knight,
  B: Bishop,
  Q: Queen,
  K: King,
}

// code is e.g. "wP", "bQ"
//
// The wrapper span is deliberate: the piece SVGs are absolutely positioned
// (see .piece-svg in App.css) so they can be inset with padding without the
// flex/percentage sizing quirks SVGs have as direct flex children. That
// absolute positioning resolves against the nearest *positioned* ancestor —
// without this wrapper providing one, a caller that forgets to set
// `position: relative` on its own container gets a piece that balloons up
// against whatever distant positioned ancestor it finds instead (this has
// happened twice — don't remove the wrapper).
export function PieceIcon({ code }: { code: string }) {
  const color = code[0] as 'w' | 'b'
  const type = code[1]
  const Component = COMPONENTS[type]
  if (!Component) return null
  return (
    <span className="piece-icon-wrap">
      <Component color={color} />
    </span>
  )
}

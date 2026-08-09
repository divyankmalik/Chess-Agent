import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api'
import { Board } from './components/Board'
import { Controls } from './components/Controls'
import { MoveHistory } from './components/MoveHistory'
import { CapturedPieces } from './components/CapturedPieces'
import { GameOverModal } from './components/GameOverModal'
import { sound } from './sound'
import type { Color, Difficulty, GameState } from './types'
import './App.css'

const LS_GAME_ID = 'chess_game_id'
const LS_DIFFICULTY = 'chess_difficulty'
const LS_PLAYER_COLOR = 'chess_player_color'
const LS_SOUND = 'chess_sound_on'

function isMissingGameError(e: unknown): boolean {
  return e instanceof Error && (e as Error & { status?: number }).status === 404
}

function playMoveSound(state: GameState) {
  if (state.is_game_over) {
    sound.gameEnd()
  } else if (state.in_check) {
    sound.check()
  } else if (state.last_move?.san?.includes('x')) {
    sound.capture()
  } else {
    sound.move()
  }
}

export default function App() {
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [orientation, setOrientation] = useState<Color>('white')
  const [thinking, setThinking] = useState(false)
  const [moveInFlight, setMoveInFlight] = useState(false)
  const [showGameOver, setShowGameOver] = useState(false)
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem(LS_SOUND) !== 'off')
  const [error, setError] = useState<string | null>(null)
  const [reviewPly, setReviewPly] = useState<number | null>(null)

  const soundOnRef = useRef(soundOn)
  soundOnRef.current = soundOn
  const aiInFlight = useRef(false)
  const bootstrapped = useRef(false)

  const maybePlaySound = useCallback((state: GameState) => {
    if (soundOnRef.current) playMoveSound(state)
  }, [])

  // The backend keeps games in memory only, so a server restart (e.g. uvicorn
  // --reload picking up a file change) wipes every in-progress game. Any API
  // call against a since-vanished game_id 404s; recover by quietly starting a
  // fresh game instead of leaving the player stuck looking at a dead error.
  const recoverMissingGame = useCallback(
    async (color?: Color) => {
      const diff = (localStorage.getItem(LS_DIFFICULTY) as Difficulty) || gameState?.difficulty || 'medium'
      const playerColor = color ?? (localStorage.getItem(LS_PLAYER_COLOR) as Color) ?? gameState?.player_color ?? 'white'
      try {
        const state = await api.newGame(diff, playerColor)
        localStorage.setItem(LS_GAME_ID, state.game_id)
        setGameState(state)
        setOrientation(playerColor)
        setShowGameOver(false)
        setReviewPly(null)
        setError('Your previous game session expired (the server restarted) — started a new game.')
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    },
    [gameState],
  )

  // Bootstrap: resume a saved game, or start a fresh one.
  // (Guarded against React 18/19 StrictMode's dev-only double-invoke of effects.)
  useEffect(() => {
    if (bootstrapped.current) return
    bootstrapped.current = true
    const savedId = localStorage.getItem(LS_GAME_ID)
    const savedDifficulty = (localStorage.getItem(LS_DIFFICULTY) as Difficulty) || 'medium'
    const savedColor = (localStorage.getItem(LS_PLAYER_COLOR) as Color) || 'white'

    async function bootstrap() {
      try {
        if (savedId) {
          const state = await api.getGame(savedId)
          setGameState(state)
          setOrientation(state.player_color)
          return
        }
      } catch {
        // saved game no longer exists server-side (e.g. server restarted); fall through
      }
      const state = await api.newGame(savedDifficulty, savedColor)
      localStorage.setItem(LS_GAME_ID, state.game_id)
      setGameState(state)
      setOrientation(state.player_color)
    }
    bootstrap().catch((e) => setError(String(e)))
  }, [])

  // Whenever it becomes the AI's turn, let it think and move automatically.
  useEffect(() => {
    if (!gameState || gameState.is_game_over) return
    if (gameState.turn === gameState.player_color) return
    if (aiInFlight.current) return
    aiInFlight.current = true
    setThinking(true)
    api
      .aiMove(gameState.game_id)
      .then((state) => {
        setGameState(state)
        maybePlaySound(state)
      })
      .catch((e) => (isMissingGameError(e) ? recoverMissingGame() : setError(String(e))))
      .finally(() => {
        aiInFlight.current = false
        setThinking(false)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState?.game_id, gameState?.move_count, gameState?.turn, gameState?.is_game_over])

  useEffect(() => {
    if (gameState?.is_game_over) setShowGameOver(true)
  }, [gameState?.is_game_over])

  const handleMove = useCallback(
    async (from: string, to: string, promotion?: string) => {
      if (!gameState) return
      setMoveInFlight(true)
      try {
        const state = await api.move(gameState.game_id, from, to, promotion)
        setGameState(state)
        maybePlaySound(state)
      } catch (e) {
        if (isMissingGameError(e)) {
          await recoverMissingGame()
        } else {
          sound.illegal()
          setError(e instanceof Error ? e.message : String(e))
        }
      } finally {
        setMoveInFlight(false)
      }
    },
    [gameState, maybePlaySound, recoverMissingGame],
  )

  const handleNewGame = useCallback(
    async (color: Color, difficulty?: Difficulty) => {
      const diff = difficulty ?? gameState?.difficulty ?? 'medium'
      try {
        let state: GameState
        try {
          state = gameState ? await api.resetGame(gameState.game_id, diff, color) : await api.newGame(diff, color)
        } catch (e) {
          if (!isMissingGameError(e)) throw e
          state = await api.newGame(diff, color) // session vanished (server restart) — start fresh
        }
        localStorage.setItem(LS_GAME_ID, state.game_id)
        localStorage.setItem(LS_DIFFICULTY, diff)
        localStorage.setItem(LS_PLAYER_COLOR, color)
        setGameState(state)
        setOrientation(color)
        setShowGameOver(false)
        setReviewPly(null)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    },
    [gameState],
  )

  const handleDifficultyChange = useCallback(
    async (difficulty: Difficulty) => {
      if (!gameState) return
      localStorage.setItem(LS_DIFFICULTY, difficulty)
      try {
        const state = await api.setDifficulty(gameState.game_id, difficulty)
        setGameState(state)
      } catch (e) {
        if (isMissingGameError(e)) await recoverMissingGame()
        else setError(e instanceof Error ? e.message : String(e))
      }
    },
    [gameState, recoverMissingGame],
  )

  const handleUndo = useCallback(async () => {
    if (!gameState) return
    try {
      const state = await api.undo(gameState.game_id)
      setGameState(state)
      setShowGameOver(false)
      setReviewPly(null)
    } catch (e) {
      if (isMissingGameError(e)) await recoverMissingGame()
      else setError(e instanceof Error ? e.message : String(e))
    }
  }, [gameState, recoverMissingGame])

  const handleToggleSound = useCallback(() => {
    setSoundOn((v) => {
      localStorage.setItem(LS_SOUND, !v ? 'on' : 'off')
      return !v
    })
  }, [])

  if (!gameState) {
    return (
      <div className="app-loading">
        <div className="spinner" />
        <p>Setting up the board…</p>
      </div>
    )
  }

  const reviewEntry = reviewPly !== null ? gameState.history.find((h) => h.ply === reviewPly) ?? null : null
  const isReviewing = reviewEntry !== null
  const displayBoard = reviewEntry ? reviewEntry.board : gameState.board
  const displayLastMove = reviewEntry
    ? { from: reviewEntry.from, to: reviewEntry.to, san: reviewEntry.san, promotion: null }
    : gameState.last_move
  const locked = thinking || moveInFlight || gameState.is_game_over || isReviewing

  return (
    <div className="app">
      <header className="app-header">
        <h1>♞ Chess vs AI</h1>
        <p className="app-subtitle">Play against a search-based engine — no human opponents here.</p>
      </header>

      <main className="app-main">
        <div className="board-column">
          <CapturedPieces board={displayBoard} side={orientation === 'white' ? 'black' : 'white'} />
          <Board
            gameId={gameState.game_id}
            board={displayBoard}
            legalMoves={isReviewing ? [] : gameState.legal_moves}
            lastMove={displayLastMove}
            inCheck={isReviewing ? false : gameState.in_check}
            turn={gameState.turn}
            playerColor={gameState.player_color}
            orientation={orientation}
            locked={locked}
            forceInstant={!isReviewing && gameState.move_count === 0}
            onMove={handleMove}
            onIllegal={() => soundOnRef.current && sound.illegal()}
          />
          <CapturedPieces board={displayBoard} side={orientation === 'white' ? 'white' : 'black'} />
        </div>

        <aside className="side-panel">
          <Controls
            difficulty={gameState.difficulty}
            playerColor={gameState.player_color}
            onDifficultyChange={handleDifficultyChange}
            onNewGame={(color) => handleNewGame(color)}
            onUndo={handleUndo}
            onFlip={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
            canUndo={gameState.move_count > 0 && !locked}
            thinking={thinking}
            soundOn={soundOn}
            onToggleSound={handleToggleSound}
          />
          {isReviewing && (
            <div className="review-banner">
              <span>
                Reviewing move {reviewEntry!.ply}: <strong>{reviewEntry!.san}</strong>
              </span>
              <button className="action-btn primary" onClick={() => setReviewPly(null)}>
                Back to current
              </button>
            </div>
          )}
          <MoveHistory
            sanHistory={gameState.san_history}
            reviewPly={reviewPly}
            onSelectPly={(ply) => setReviewPly((prev) => (prev === ply ? null : ply))}
          />
          {error && (
            <div className="error-banner" onClick={() => setError(null)}>
              {error}
            </div>
          )}
        </aside>
      </main>

      {showGameOver && (
        <GameOverModal
          result={gameState.result}
          reason={gameState.game_over_reason}
          playerColor={gameState.player_color}
          onRematch={() => handleNewGame(gameState.player_color)}
          onClose={() => setShowGameOver(false)}
        />
      )}
    </div>
  )
}

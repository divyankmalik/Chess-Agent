// Small synthesized sound effects via WebAudio — no external audio files to
// fetch or license, just short oscillator blips in the style of a move click,
// a capture thud, and a check alert.

let ctx: AudioContext | null = null

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  if (!ctx) ctx = new AC()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function blip(freq: number, duration: number, type: OscillatorType, gain: number, delay = 0) {
  const audio = getCtx()
  if (!audio) return
  const osc = audio.createOscillator()
  const g = audio.createGain()
  osc.type = type
  osc.frequency.value = freq
  const start = audio.currentTime + delay
  g.gain.setValueAtTime(0, start)
  g.gain.linearRampToValueAtTime(gain, start + 0.01)
  g.gain.exponentialRampToValueAtTime(0.001, start + duration)
  osc.connect(g).connect(audio.destination)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

export const sound = {
  move: () => blip(440, 0.08, 'triangle', 0.18),
  capture: () => {
    blip(220, 0.12, 'square', 0.16)
    blip(140, 0.14, 'sine', 0.14, 0.03)
  },
  check: () => {
    blip(660, 0.09, 'sawtooth', 0.14)
    blip(880, 0.12, 'sawtooth', 0.12, 0.08)
  },
  gameEnd: () => {
    blip(523, 0.14, 'triangle', 0.16)
    blip(392, 0.18, 'triangle', 0.14, 0.12)
    blip(261, 0.24, 'triangle', 0.14, 0.24)
  },
  illegal: () => blip(120, 0.1, 'square', 0.12),
}

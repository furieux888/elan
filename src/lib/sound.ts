import type { Settings } from '../types'

let ctx: AudioContext | null = null

/** À appeler lors d'un appui de l'utilisateur : les navigateurs bloquent le son sinon. */
export function unlockAudio() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    /* son indisponible */
  }
}

function tone(freq: number, startOffset: number, duration: number, volume = 0.25) {
  if (!ctx) return
  const t0 = ctx.currentTime + startOffset
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + duration + 0.05)
}

export type Signal = 'tick' | 'end' | 'switch' | 'finish'

const PATTERNS: Record<Signal, { tones: [number, number, number][]; vibrate: number[] }> = {
  tick: { tones: [[660, 0, 0.12]], vibrate: [60] },
  end: { tones: [[880, 0, 0.18], [1175, 0.2, 0.3]], vibrate: [250, 100, 250] },
  switch: { tones: [[740, 0, 0.15], [740, 0.2, 0.15]], vibrate: [120, 80, 120] },
  finish: { tones: [[523, 0, 0.18], [659, 0.18, 0.18], [784, 0.36, 0.18], [1047, 0.54, 0.45]], vibrate: [100, 60, 100, 60, 300] },
}

export function signal(kind: Signal, settings: Pick<Settings, 'sound' | 'vibration'>) {
  const p = PATTERNS[kind]
  if (settings.sound) {
    unlockAudio()
    p.tones.forEach(([f, start, dur]) => tone(f, start, dur))
  }
  if (settings.vibration && 'vibrate' in navigator) {
    try {
      navigator.vibrate(p.vibrate)
    } catch {
      /* vibration indisponible */
    }
  }
}

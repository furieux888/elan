import type { WorkoutLog } from '../types'
import { uid } from './util'

export const ACTIVITIES = [
  { id: 'course', label: 'Course', emoji: '🏃', distance: true },
  { id: 'marche', label: 'Marche', emoji: '🚶', distance: true },
  { id: 'velo', label: 'Vélo', emoji: '🚴', distance: true },
  { id: 'natation', label: 'Natation', emoji: '🏊', distance: true },
  { id: 'rameur', label: 'Rameur', emoji: '🚣', distance: true },
  { id: 'corde', label: 'Corde à sauter', emoji: '🪢', distance: false },
  { id: 'autre', label: 'Autre', emoji: '⚡', distance: true },
] as const

export type ActivityId = (typeof ACTIVITIES)[number]['id']

export function activityLabel(id: string): string {
  return ACTIVITIES.find((a) => a.id === id)?.label ?? id
}
export function activityEmoji(label: string): string {
  return ACTIVITIES.find((a) => a.label === label || a.id === label)?.emoji ?? '⏱️'
}

/** Allure (min/km) et vitesse (km/h). */
export function paceText(durationSec: number, km?: number): string | null {
  if (!km || km <= 0 || durationSec <= 0) return null
  const pace = durationSec / km
  const m = Math.floor(pace / 60)
  const s = Math.round(pace % 60)
  const speed = (km / durationSec) * 3600
  return `${m}:${String(s).padStart(2, '0')} /km · ${speed.toFixed(1).replace('.', ',')} km/h`
}

export function cardioLog(opts: { activity: string; startedAt: number; durationSec: number; distanceKm?: number; feeling?: number }): WorkoutLog {
  return {
    id: uid(),
    kind: 'cardio',
    name: opts.activity,
    startedAt: opts.startedAt,
    endedAt: opts.startedAt + opts.durationSec * 1000,
    durationSec: Math.round(opts.durationSec),
    items: [],
    volume: 0,
    setsDone: 0,
    feeling: opts.feeling,
    cardio: { activity: opts.activity, distanceKm: opts.distanceKm && opts.distanceKm > 0 ? opts.distanceKm : undefined },
  }
}

// ───────────── Chronomètre ─────────────

export interface Stopwatch {
  activity: ActivityId
  startedAt: number
  pausedAt: number | null
  pausedTotal: number
}

export function stopwatchElapsed(w: Stopwatch, now: number): number {
  const end = w.pausedAt ?? now
  return Math.max(0, (end - w.startedAt - w.pausedTotal) / 1000)
}

// ───────────── Minuteur d'intervalles (HIIT / Tabata) ─────────────

export interface IntervalConfig {
  name: string
  work: number
  rest: number
  rounds: number
  /** secondes */
  warmup: number
  /** secondes */
  cooldown: number
  exercise?: string
}

export const PRESETS: IntervalConfig[] = [
  { name: 'Tabata', work: 20, rest: 10, rounds: 8, warmup: 180, cooldown: 120 },
  { name: 'HIIT 30/30', work: 30, rest: 30, rounds: 10, warmup: 180, cooldown: 120 },
  { name: 'HIIT 40/20', work: 40, rest: 20, rounds: 8, warmup: 180, cooldown: 120 },
  { name: 'Débutant 20/40', work: 20, rest: 40, rounds: 6, warmup: 180, cooldown: 120 },
]

export type IntervalKind = 'warmup' | 'work' | 'rest' | 'cooldown'

export interface Segment {
  kind: IntervalKind
  duration: number
  round: number
  start: number
}

export function buildTimeline(c: IntervalConfig): Segment[] {
  const segs: Segment[] = []
  let t = 0
  const push = (kind: IntervalKind, duration: number, round: number) => {
    if (duration <= 0) return
    segs.push({ kind, duration, round, start: t })
    t += duration
  }
  push('warmup', c.warmup, 0)
  for (let r = 1; r <= c.rounds; r++) {
    push('work', c.work, r)
    if (r < c.rounds) push('rest', c.rest, r)
  }
  push('cooldown', c.cooldown, 0)
  return segs
}

export function totalDuration(c: IntervalConfig): number {
  return buildTimeline(c).reduce((s, x) => s + x.duration, 0)
}

export interface IntervalRun {
  config: IntervalConfig
  startedAt: number
  pausedAt: number | null
  pausedTotal: number
  /** secondes sautées avec « Passer » */
  skipped: number
}

export function runPosition(run: IntervalRun, now: number) {
  const timeline = buildTimeline(run.config)
  const total = timeline.reduce((s, x) => s + x.duration, 0)
  const end = run.pausedAt ?? now
  const t = Math.max(0, (end - run.startedAt - run.pausedTotal) / 1000 + run.skipped)
  const index = timeline.findIndex((s) => t < s.start + s.duration)
  if (index < 0) return { timeline, total, t: total, index: timeline.length, segment: undefined, remaining: 0, done: true }
  const segment = timeline[index]
  return { timeline, total, t, index, segment, remaining: segment.start + segment.duration - t, done: false }
}

export function pauseRun(r: IntervalRun, now: number): IntervalRun {
  return r.pausedAt ? r : { ...r, pausedAt: now }
}
export function resumeRun(r: IntervalRun, now: number): IntervalRun {
  return r.pausedAt ? { ...r, pausedAt: null, pausedTotal: r.pausedTotal + (now - r.pausedAt) } : r
}
export function skipSegment(r: IntervalRun, now: number): IntervalRun {
  const pos = runPosition(r, now)
  return pos.done ? r : { ...r, skipped: r.skipped + pos.remaining }
}
/** Temps réellement passé (sans les phases sautées ni les pauses). */
export function runActiveSeconds(r: IntervalRun, now: number): number {
  const end = r.pausedAt ?? now
  return Math.max(0, (end - r.startedAt - r.pausedTotal) / 1000)
}

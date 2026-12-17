import { getExercise, isWeighted } from '../data/exercises'
import type { WorkoutLog } from '../types'
import { addDays, startOfWeek } from './util'

export type RecordKind = 'weight' | 'reps' | 'duration'

export interface ExerciseRecord {
  exerciseId: string
  kind: RecordKind
  value: number
  date: number
  logId: string
}

export function bestInLog(log: WorkoutLog, exerciseId: string): { kind: RecordKind; value: number } | null {
  const e = getExercise(exerciseId)
  if (!e || e.category !== 'force') return null
  const sets = log.items.filter((i) => i.exerciseId === exerciseId && i.phase === 'main').flatMap((i) => i.sets.filter((s) => s.done))
  if (!sets.length) return null
  if (isWeighted(e)) {
    const w = Math.max(...sets.map((s) => (s.reps && s.reps > 0 ? (s.weight ?? 0) : 0)))
    return w > 0 ? { kind: 'weight', value: w } : null
  }
  if (e.mode === 'reps') {
    const r = Math.max(...sets.map((s) => s.reps ?? 0))
    return r > 0 ? { kind: 'reps', value: r } : null
  }
  const d = Math.max(...sets.map((s) => s.duration ?? 0))
  return d > 0 ? { kind: 'duration', value: d } : null
}

function exerciseIds(logs: WorkoutLog[]): string[] {
  return [...new Set(logs.flatMap((l) => l.items.filter((i) => i.phase === 'main').map((i) => i.exerciseId)))]
}

/** Meilleure performance par exercice. */
export function exerciseRecords(logs: WorkoutLog[]): ExerciseRecord[] {
  const chrono = [...logs].sort((a, b) => a.startedAt - b.startedAt)
  const best = new Map<string, ExerciseRecord>()
  for (const log of chrono) {
    for (const id of exerciseIds([log])) {
      const b = bestInLog(log, id)
      if (!b) continue
      const cur = best.get(id)
      if (!cur || b.value > cur.value) best.set(id, { exerciseId: id, ...b, date: log.startedAt, logId: log.id })
    }
  }
  return [...best.values()].sort((a, b) => b.date - a.date)
}

/** Records battus pendant cette séance (il fallait un record précédent à battre). */
export function newRecordsIn(log: WorkoutLog, allLogs: WorkoutLog[]): ExerciseRecord[] {
  const before = allLogs.filter((l) => l.id !== log.id && l.startedAt < log.startedAt)
  const prev = new Map(exerciseRecords(before).map((r) => [r.exerciseId, r]))
  const out: ExerciseRecord[] = []
  for (const id of exerciseIds([log])) {
    const b = bestInLog(log, id)
    const p = prev.get(id)
    if (b && p && b.kind === p.kind && b.value > p.value) out.push({ exerciseId: id, ...b, date: log.startedAt, logId: log.id })
  }
  return out
}

export interface GlobalRecords {
  longestSession?: WorkoutLog
  biggestVolume?: WorkoutLog
  longestDistance?: WorkoutLog
  longestCardio?: WorkoutLog
}

export function globalRecords(logs: WorkoutLog[]): GlobalRecords {
  const maxBy = (list: WorkoutLog[], f: (l: WorkoutLog) => number) => list.reduce<WorkoutLog | undefined>((m, l) => (f(l) > 0 && (!m || f(l) > f(m)) ? l : m), undefined)
  const cardio = logs.filter((l) => l.kind === 'cardio')
  return {
    longestSession: maxBy(logs.filter((l) => l.kind === 'seance'), (l) => l.durationSec),
    biggestVolume: maxBy(logs, (l) => l.volume),
    longestDistance: maxBy(cardio, (l) => l.cardio?.distanceKm ?? 0),
    longestCardio: maxBy(cardio, (l) => l.durationSec),
  }
}

/** Évolution d'un exercice : meilleure valeur à chaque séance. */
export function exerciseSeries(logs: WorkoutLog[], exerciseId: string): { date: number; value: number; kind: RecordKind }[] {
  return [...logs]
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((l) => ({ date: l.startedAt, b: bestInLog(l, exerciseId) }))
    .filter((x): x is { date: number; b: { kind: RecordKind; value: number } } => !!x.b)
    .map((x) => ({ date: x.date, value: x.b.value, kind: x.b.kind }))
}

/** Exercices ayant au moins une performance, du plus pratiqué au moins pratiqué. */
export function trackedExercises(logs: WorkoutLog[]): string[] {
  const count = new Map<string, number>()
  for (const l of logs) for (const id of exerciseIds([l])) if (bestInLog(l, id)) count.set(id, (count.get(id) ?? 0) + 1)
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id)
}

export interface WeekBucket {
  start: Date
  sessions: number
  minutes: number
  volume: number
}

export function weeklyBuckets(logs: WorkoutLog[], weeks = 8, today = new Date()): WeekBucket[] {
  const first = addDays(startOfWeek(today), -7 * (weeks - 1))
  const buckets: WeekBucket[] = Array.from({ length: weeks }, (_, i) => ({ start: addDays(first, 7 * i), sessions: 0, minutes: 0, volume: 0 }))
  for (const l of logs) {
    const idx = Math.round((startOfWeek(l.startedAt).getTime() - first.getTime()) / (7 * 86_400_000))
    if (idx < 0 || idx >= weeks) continue
    buckets[idx].sessions++
    buckets[idx].minutes += l.durationSec / 60
    buckets[idx].volume += l.volume
  }
  return buckets.map((b) => ({ ...b, minutes: Math.round(b.minutes) }))
}

/** Nombre de séances où au moins un record personnel a été battu. */
export function recordsBrokenCount(logs: WorkoutLog[]): number {
  const best = new Map<string, number>()
  let n = 0
  for (const log of [...logs].sort((a, b) => a.startedAt - b.startedAt)) {
    let broke = false
    for (const id of exerciseIds([log])) {
      const b = bestInLog(log, id)
      if (!b) continue
      const cur = best.get(id)
      if (cur !== undefined && b.value > cur) broke = true
      if (cur === undefined || b.value > cur) best.set(id, b.value)
    }
    if (broke) n++
  }
  return n
}

import type { Program, WorkoutLog } from '../types'
import { addDays, dayKey, startOfDay, startOfWeek, weekdayIndex } from './util'

/** Séance prévue un jour donné (null = repos). */
export function plannedFor(program: Program | undefined, d: Date | number): string | null {
  if (!program) return null
  return program.days[weekdayIndex(d)] ?? null
}

/** Prochain jour d'entraînement prévu après aujourd'hui. */
export function nextPlanned(program: Program | undefined, today = new Date()): { date: Date; templateId: string } | null {
  if (!program) return null
  for (let i = 1; i <= 7; i++) {
    const d = addDays(startOfDay(today), i)
    const t = plannedFor(program, d)
    if (t) return { date: d, templateId: t }
  }
  return null
}

/**
 * Série de jours : on remonte le temps jour par jour.
 * Un jour compte s'il y a eu une séance OU si c'était un repos prévu.
 * Un jour d'entraînement prévu sans séance casse la série.
 * Aujourd'hui ne casse jamais la série (la journée n'est pas finie).
 */
export function computeStreak(logs: WorkoutLog[], program: Program | undefined, today = new Date()): number {
  if (!logs.length) return 0
  const done = new Set(logs.map((l) => dayKey(l.startedAt)))
  const first = startOfDay(Math.min(...logs.map((l) => l.startedAt)))
  let count = 0
  let d = startOfDay(today)
  if (done.has(dayKey(d)) || !plannedFor(program, d)) count++
  d = addDays(d, -1)
  while (d >= first) {
    if (done.has(dayKey(d)) || !plannedFor(program, d)) count++
    else break
    d = addDays(d, -1)
  }
  return count
}

export interface WeekDay {
  date: Date
  planned: string | null
  done: boolean
  isToday: boolean
  isPast: boolean
}

export interface WeekSummary {
  days: WeekDay[]
  doneCount: number
  plannedCount: number
  minutes: number
  volume: number
  sets: number
}

export function weekSummary(logs: WorkoutLog[], program: Program | undefined, today = new Date()): WeekSummary {
  const start = startOfWeek(today)
  const end = addDays(start, 7)
  const weekLogs = logs.filter((l) => l.startedAt >= start.getTime() && l.startedAt < end.getTime())
  const doneDays = new Set(weekLogs.map((l) => dayKey(l.startedAt)))
  const todayKey = dayKey(today)
  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i)
    return {
      date,
      planned: plannedFor(program, date),
      done: doneDays.has(dayKey(date)),
      isToday: dayKey(date) === todayKey,
      isPast: date < startOfDay(today),
    }
  })
  return {
    days,
    doneCount: doneDays.size,
    plannedCount: days.filter((d) => d.planned).length,
    minutes: Math.round(weekLogs.reduce((s, l) => s + l.durationSec, 0) / 60),
    volume: weekLogs.reduce((s, l) => s + l.volume, 0),
    sets: weekLogs.reduce((s, l) => s + l.setsDone, 0),
  }
}

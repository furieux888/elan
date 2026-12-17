import { describe, expect, it } from 'vitest'
import type { SetRecord, WorkoutLog } from '../types'
import { exerciseRecords, exerciseSeries, globalRecords, newRecordsIn, trackedExercises, weeklyBuckets } from './records'

let n = 0
function log(day: Date, items: { id: string; sets: SetRecord[]; phase?: 'main' | 'warmup' }[], extra: Partial<WorkoutLog> = {}): WorkoutLog {
  return {
    id: `l${++n}`,
    kind: 'seance',
    name: 'Séance',
    startedAt: +day,
    endedAt: +day + 1800_000,
    durationSec: 1800,
    volume: 0,
    setsDone: items.reduce((s, i) => s + i.sets.length, 0),
    items: items.map((i, k) => ({ uid: String(k), exerciseId: i.id, phase: i.phase ?? 'main', target: { sets: i.sets.length, rest: 60 }, sets: i.sets })),
    ...extra,
  }
}
const d = (day: number) => new Date(2026, 11, day, 18)
const w = (weight: number, reps = 8): SetRecord => ({ done: true, reps, weight })

describe('records', () => {
  const a = log(d(1), [{ id: 'developpe-couche', sets: [w(40), w(42.5), w(45, 0)] }, { id: 'pompes', sets: [{ done: true, reps: 12 }] }])
  const b = log(d(3), [{ id: 'developpe-couche', sets: [w(47.5, 6), { done: false, reps: 8, weight: 60 }] }, { id: 'planche', sets: [{ done: true, duration: 45 }] }])
  const c = log(d(5), [{ id: 'pompes', sets: [{ done: true, reps: 15 }] }, { id: 'e-cercles-bras', sets: [{ done: true, duration: 60 }], phase: 'warmup' }])
  const logs = [c, a, b]

  it('garde la meilleure valeur par exercice (séries faites, avec répétitions)', () => {
    const recs = new Map(exerciseRecords(logs).map((r) => [r.exerciseId, r]))
    expect(recs.get('developpe-couche')).toMatchObject({ kind: 'weight', value: 47.5, logId: b.id })
    expect(recs.get('pompes')).toMatchObject({ kind: 'reps', value: 15, logId: c.id })
    expect(recs.get('planche')).toMatchObject({ kind: 'duration', value: 45 })
    expect(recs.has('e-cercles-bras')).toBe(false)
  })

  it('détecte les records battus pendant une séance', () => {
    expect(newRecordsIn(b, logs).map((r) => r.exerciseId)).toEqual(['developpe-couche'])
    expect(newRecordsIn(c, logs).map((r) => r.exerciseId)).toEqual(['pompes'])
    // première fois : pas un « record battu »
    expect(newRecordsIn(a, logs)).toEqual([])
  })

  it('trace la progression dans l’ordre chronologique', () => {
    expect(exerciseSeries(logs, 'developpe-couche').map((p) => p.value)).toEqual([42.5, 47.5])
    expect(trackedExercises(logs)[0]).toMatch(/developpe-couche|pompes/)
    expect(trackedExercises(logs)).toHaveLength(3)
  })

  it('records globaux', () => {
    const run = log(d(6), [], { kind: 'cardio', durationSec: 3000, cardio: { activity: 'course', distanceKm: 8 } })
    const walk = log(d(7), [], { kind: 'cardio', durationSec: 3600, cardio: { activity: 'marche', distanceKm: 4 } })
    const big = log(d(8), [], { volume: 5000, durationSec: 2400 })
    const g = globalRecords([...logs, run, walk, big])
    expect(g.longestDistance?.id).toBe(run.id)
    expect(g.longestCardio?.id).toBe(walk.id)
    expect(g.biggestVolume?.id).toBe(big.id)
    expect(g.longestSession?.id).toBe(big.id)
    expect(globalRecords([])).toEqual({ longestSession: undefined, biggestVolume: undefined, longestDistance: undefined, longestCardio: undefined })
  })
})

describe('semaines', () => {
  it('range les séances par semaine (lundi → dimanche)', () => {
    const today = new Date(2026, 11, 17, 12) // jeudi
    const logs = [
      log(new Date(2026, 11, 14, 7), [], { durationSec: 1800, volume: 100 }), // lundi, cette semaine
      log(new Date(2026, 11, 13, 22), [], { durationSec: 600 }), // dimanche, semaine d’avant
      log(new Date(2026, 9, 1), [], {}), // trop ancien
    ]
    const b = weeklyBuckets(logs, 8, today)
    expect(b).toHaveLength(8)
    expect(b[7]).toMatchObject({ sessions: 1, minutes: 30, volume: 100 })
    expect(b[6]).toMatchObject({ sessions: 1, minutes: 10 })
    expect(b.slice(0, 6).every((x) => x.sessions === 0)).toBe(true)
    expect(b[7].start.getDay()).toBe(1)
  })

  it('résiste au changement d’heure', () => {
    const today = new Date(2026, 3, 1, 12) // après le passage à l’heure d’été
    const logs = [log(new Date(2026, 2, 23, 9), [], {})]
    const b = weeklyBuckets(logs, 4, today)
    expect(b.findIndex((x) => x.sessions === 1)).toBe(2)
  })
})

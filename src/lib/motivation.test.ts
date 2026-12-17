import { describe, expect, it } from 'vitest'
import type { Program, WorkoutLog } from '../types'
import {
  BADGES,
  CHALLENGES,
  challengeDay,
  challengePoints,
  challengeStreak,
  challengeTarget,
  dayStatus,
  isOver,
  isSuccess,
  levelInfo,
  logPoints,
  maxStreak,
  motivation,
  perfectWeeks,
  pointsForLevel,
  remainingEffortDays,
  rewardsFor,
  startChallenge,
  validateToday,
} from './motivation'
import { addDays } from './util'

let n = 0
const log = (d: Date, extra: Partial<WorkoutLog> = {}): WorkoutLog => ({
  id: `m${++n}`,
  kind: 'seance',
  name: 'x',
  startedAt: +d,
  endedAt: +d,
  durationSec: 1800,
  items: [],
  volume: 0,
  setsDone: 12,
  ...extra,
})
// lundi, mercredi, vendredi
const program: Program = { days: ['a', null, 'b', null, 'c', null, null], createdAt: 0 }
const mon = new Date(2026, 10, 2, 18) // lundi 2 novembre 2026

describe('points et niveaux', () => {
  it('compte les points d’une séance et d’un cardio', () => {
    expect(logPoints(log(mon))).toBe(50 + 60 + 30)
    expect(logPoints(log(mon, { kind: 'cardio', setsDone: 0, durationSec: 2400 }))).toBe(30 + 80)
  })
  it('niveaux croissants', () => {
    expect(levelInfo(0)).toMatchObject({ level: 1, into: 0, span: 150 })
    expect(levelInfo(149).level).toBe(1)
    expect(levelInfo(150).level).toBe(2)
    expect(levelInfo(pointsForLevel(5) + 10)).toMatchObject({ level: 5, into: 10, title: 'Brasier' })
  })
})

describe('séries et semaines', () => {
  it('meilleure série : les repos prévus comptent, un jour prévu manqué casse', () => {
    // lun, mer, ven faits → lun..dim = 7 jours
    const logs = [0, 2, 4].map((i) => log(addDays(mon, i)))
    expect(maxStreak(logs, program, addDays(mon, 6))).toBe(7)
    // lundi suivant manqué → la série retombe, mais le maximum reste 7
    expect(maxStreak(logs, program, addDays(mon, 9))).toBe(7)
    // séance du mercredi manquée → série coupée
    const holes = [0, 4].map((i) => log(addDays(mon, i)))
    expect(maxStreak(holes, program, addDays(mon, 6))).toBe(4) // jeu → dim
  })
  it('semaine parfaite', () => {
    const logs = [0, 2, 4].map((i) => log(addDays(mon, i)))
    expect(perfectWeeks(logs, program, addDays(mon, 6))).toBe(1)
    expect(perfectWeeks(logs.slice(0, 2), program, addDays(mon, 6))).toBe(0)
  })
})

describe('badges et récompenses', () => {
  it('chaque badge a un identifiant unique', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length)
  })
  it('débloque premier pas, lève-tôt, cardio et HIIT', () => {
    const logs = [
      log(new Date(2026, 10, 2, 7)),
      log(new Date(2026, 10, 3, 12), { kind: 'cardio', cardio: { activity: 'Course', distanceKm: 5.2 } }),
      log(new Date(2026, 10, 4, 12), { kind: 'cardio', cardio: { activity: 'Tabata' } }),
    ]
    const m = motivation(logs, program, [], new Date(2026, 10, 4, 20))
    for (const id of ['premiere', 'matinal', 'cardio', 'km-5', 'hiit']) expect(m.badges.has(id)).toBe(true)
    expect(m.badges.has('soir')).toBe(false)
    expect(m.badges.has('cinq')).toBe(false)
  })
  it('n’annonce que les nouveaux badges de la séance', () => {
    const first = log(addDays(mon, 0))
    const second = log(addDays(mon, 2))
    const r1 = rewardsFor(first, [first, second], program, [])
    expect(r1.newBadges.map((b) => b.id)).toContain('premiere')
    expect(r1.levelUp).toBeNull()
    const r2 = rewardsFor(second, [first, second], program, [])
    expect(r2.newBadges.map((b) => b.id)).not.toContain('premiere')
    expect(r2.points).toBe(140)
    // 140 + 140 = 280 → niveau 2 atteint pendant la deuxième séance
    expect(r2.levelUp?.level).toBe(2)
  })
})

describe('défis de 30 jours', () => {
  const def = CHALLENGES.find((c) => c.id === 'gainage')!
  const start = new Date(2026, 10, 2, 9)

  it('progression graduelle et adaptée au niveau', () => {
    const t = (d: number) => challengeTarget(def, d, 'intermediaire')
    expect(t(1)).toBe(20)
    expect(t(30)).toBe(90)
    const efforts = Array.from({ length: 30 }, (_, i) => i + 1).filter((d) => d % 7 !== 0)
    for (let i = 1; i < efforts.length; i++) expect(t(efforts[i])).toBeGreaterThanOrEqual(t(efforts[i - 1]))
    expect(challengeTarget(def, 1, 'debutant')).toBeLessThan(t(1))
    expect(challengeTarget(def, 30, 'avance')).toBeGreaterThan(t(30))
  })

  it('valide un jour par jour, les repos ne cassent pas la série', () => {
    let c = startChallenge('gainage', 'intermediaire', start)
    for (let d = 0; d < 8; d++) {
      const now = addDays(start, d)
      c = validateToday(c, now)
      c = validateToday(c, now) // double appui : sans effet
    }
    expect(c.done).toEqual([1, 2, 3, 4, 5, 6, 8])
    const day9 = addDays(start, 8)
    expect(challengeDay(c, day9)).toBe(9)
    expect(dayStatus(c, 7, day9)).toBe('rest')
    expect(dayStatus(c, 9, day9)).toBe('today')
    expect(challengeStreak(c, day9)).toBe(7) // 6 + 1, le repos du jour 7 ne casse rien
    // jour 9 manqué
    const day10 = addDays(start, 9)
    expect(dayStatus(c, 9, day10)).toBe('missed')
    expect(challengeStreak(c, day10)).toBe(0)
    expect(remainingEffortDays(c, day10)).toBe(18)
    expect(challengePoints([c])).toBe(7 * 20)
  })

  it('réussite et fin du défi', () => {
    let c = startChallenge('squats', 'debutant', start)
    for (let d = 0; d < 30; d++) c = validateToday(c, addDays(start, d))
    expect(c.done).toHaveLength(26)
    expect(c.finishedAt).toBeDefined()
    expect(isSuccess(c)).toBe(true)
    expect(isOver(c, addDays(start, 29))).toBe(true)
    expect(challengePoints([c])).toBe(26 * 20 + 150)
    expect(motivation([], program, [c]).badges.has('defi-reussi')).toBe(true)
  })

  it('un défi abandonné n’est pas réussi', () => {
    let c = startChallenge('pompes', 'avance', start)
    for (let d = 0; d < 25; d++) c = validateToday(c, addDays(start, d))
    c = { ...c, finishedAt: +addDays(start, 25), abandoned: true }
    expect(isSuccess(c)).toBe(false)
    expect(validateToday(c, addDays(start, 26))).toBe(c)
  })
})

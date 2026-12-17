import { describe, expect, it } from 'vitest'
import { buildTimeline, cardioLog, paceText, pauseRun, resumeRun, runPosition, skipSegment, totalDuration, type IntervalRun } from './cardio'

const tabata = { name: 'Tabata', work: 20, rest: 10, rounds: 8, warmup: 180, cooldown: 120 }

describe('minuteur d’intervalles', () => {
  it('construit échauffement, tours et retour au calme', () => {
    const tl = buildTimeline(tabata)
    expect(tl[0].kind).toBe('warmup')
    expect(tl.at(-1)!.kind).toBe('cooldown')
    expect(tl.filter((s) => s.kind === 'work')).toHaveLength(8)
    expect(tl.filter((s) => s.kind === 'rest')).toHaveLength(7)
    expect(totalDuration(tabata)).toBe(180 + 8 * 20 + 7 * 10 + 120)
  })
  it('suit la position, la pause et le saut de phase', () => {
    let run: IntervalRun = { config: tabata, startedAt: 0, pausedAt: null, pausedTotal: 0, skipped: 0 }
    let p = runPosition(run, 185_000)
    expect(p.segment?.kind).toBe('work')
    expect(p.segment?.round).toBe(1)
    expect(p.remaining).toBe(15)
    run = pauseRun(run, 185_000)
    expect(runPosition(run, 999_000).remaining).toBe(15)
    run = resumeRun(run, 200_000)
    expect(runPosition(run, 200_000).remaining).toBe(15)
    run = skipSegment(run, 200_000)
    expect(runPosition(run, 200_000).segment?.kind).toBe('rest')
    expect(runPosition(run, 10_000_000).done).toBe(true)
  })
  it('calcule l’allure', () => {
    expect(paceText(1800, 5)).toBe('6:00 /km · 10,0 km/h')
    expect(paceText(1800)).toBeNull()
  })
  it('crée un journal cardio', () => {
    const l = cardioLog({ activity: 'Course', startedAt: 0, durationSec: 600, distanceKm: 2 })
    expect(l.kind).toBe('cardio')
    expect(l.cardio?.distanceKm).toBe(2)
  })
})

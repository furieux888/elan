import { getExercise, isWeighted, weightStep } from '../data/exercises'
import type { ActiveSession, SessionItem, SetRecord, TemplateItem, WorkoutLog, WorkoutTemplate } from '../types'
import { fmtWeight, uid } from './util'

function findLastItem(exerciseId: string, logs: WorkoutLog[]): SessionItem | undefined {
  for (const log of logs) {
    const item = log.items.find((i) => i.exerciseId === exerciseId && i.sets.some((s) => s.done))
    if (item) return item
  }
  return undefined
}

function summarizeSets(sets: SetRecord[], unit: 'kg' | 'lb', weighted: boolean): string {
  const done = sets.filter((s) => s.done)
  const parts = done.map((s) => (s.duration != null && s.reps == null ? `${s.duration} s` : `${s.reps ?? 0}`))
  const w = weighted ? done.reduce((m, s) => Math.max(m, s.weight ?? 0), 0) : 0
  return `${parts.join(' · ')}${w ? ` à ${fmtWeight(w, unit)}` : ''}`
}

/**
 * Progression graduelle : on part de la dernière performance.
 * Si tout a été réussi, on augmente un peu (charge, répétitions ou durée).
 */
export function suggestTarget(
  item: TemplateItem,
  logs: WorkoutLog[],
  unit: 'kg' | 'lb',
): { target: SessionItem['target']; hint?: string } {
  const target = { sets: item.sets, reps: item.reps, duration: item.duration, rest: item.rest, weight: item.weight }
  const e = getExercise(item.exerciseId)
  if (!e || item.phase !== 'main' || e.category !== 'force') return { target }
  const weighted = isWeighted(e)
  const last = findLastItem(e.id, logs)
  if (!last) {
    if (weighted && target.weight == null) {
      return { target, hint: 'Première fois : choisis une charge qui te laisse 2 ou 3 répétitions en réserve.' }
    }
    return { target }
  }
  const done = last.sets.filter((s) => s.done)
  const prevReps = last.target.reps ?? 0
  const prevDur = last.target.duration ?? 0
  const allSets = done.length >= last.target.sets
  const summary = summarizeSets(last.sets, unit, weighted)

  if (e.mode === 'reps' && weighted) {
    const lastW = done.reduce((m, s) => Math.max(m, s.weight ?? 0), 0)
    if (lastW > 0) {
      const allHit = allSets && done.every((s) => (s.reps ?? 0) >= prevReps)
      if (allHit) {
        target.weight = lastW + weightStep(e)
        return { target, hint: `La dernière fois : ${summary}. Tout est passé : on tente ${fmtWeight(target.weight, unit)} !` }
      }
      target.weight = lastW
      return { target, hint: `La dernière fois : ${summary}. Même charge, vise toutes les répétitions.` }
    }
    return { target, hint: `La dernière fois : ${summary}.` }
  }

  if (e.mode === 'reps') {
    const base = item.reps ?? 10
    const allHit = allSets && done.every((s) => (s.reps ?? 0) >= prevReps)
    if (allHit && prevReps > 0) {
      target.reps = Math.min(Math.max(prevReps + 1, base), base + 6)
      if (target.reps > prevReps) {
        return { target, hint: `La dernière fois : ${summary}. Bien joué : une répétition de plus aujourd’hui.` }
      }
    } else if (prevReps > 0) {
      target.reps = Math.min(Math.max(prevReps, base), base + 6)
    }
    return { target, hint: `La dernière fois : ${summary}.` }
  }

  // Exercices en durée (gainage, chaise…)
  const base = item.duration ?? 30
  const allHit = allSets && done.every((s) => (s.duration ?? 0) >= prevDur)
  if (allHit && prevDur > 0) {
    target.duration = Math.min(Math.max(prevDur + 5, base), base + 30)
    if (target.duration > prevDur) {
      return { target, hint: `La dernière fois : ${summary}. On ajoute 5 secondes.` }
    }
  } else if (prevDur > 0) {
    target.duration = Math.min(Math.max(prevDur, base), base + 30)
  }
  return { target, hint: `La dernière fois : ${summary}.` }
}

export function buildSession(
  template: Pick<WorkoutTemplate, 'id' | 'name' | 'items'>,
  logs: WorkoutLog[],
  unit: 'kg' | 'lb',
  now = Date.now(),
): ActiveSession {
  const items: SessionItem[] = template.items
    .filter((it) => getExercise(it.exerciseId))
    .map((it) => {
      const { target, hint } = suggestTarget(it, logs, unit)
      return {
        uid: it.uid || uid(),
        exerciseId: it.exerciseId,
        phase: it.phase,
        target,
        hint,
        sets: Array.from({ length: Math.max(1, target.sets) }, () => ({ done: false })),
      }
    })
  return {
    id: uid(),
    templateId: template.id,
    name: template.name,
    startedAt: now,
    items,
    itemIndex: 0,
    setIndex: 0,
    stage: 'intro',
    restEndsAt: null,
    restTotal: 0,
    workEndsAt: null,
    paused: false,
    pausedAt: null,
    pausedTotal: 0,
  }
}

function firstUndone(item: SessionItem, from = 0): number {
  for (let j = from; j < item.sets.length; j++) if (!item.sets[j].done) return j
  return -1
}

/** Prochaine série à faire après (i, j), ou null si tout est fait. */
export function nextPosition(s: ActiveSession, i: number, j: number): { itemIndex: number; setIndex: number } | null {
  const cur = s.items[i]
  if (cur && !cur.skipped) {
    const k = firstUndone(cur, j + 1)
    if (k >= 0) return { itemIndex: i, setIndex: k }
  }
  const order = [...s.items.keys()].slice(i + 1).concat([...s.items.keys()].slice(0, i + 1))
  for (const idx of order) {
    const it = s.items[idx]
    if (it.skipped) continue
    const k = firstUndone(it)
    if (k >= 0) return { itemIndex: idx, setIndex: k }
  }
  return null
}

export function startSession(s: ActiveSession, now = Date.now()): ActiveSession {
  const first = nextPosition(s, -1, 0)
  if (!first) return { ...s, stage: 'done' }
  return { ...s, ...first, stage: 'exercise', startedAt: now, pausedTotal: 0, paused: false, pausedAt: null }
}

export function completeSet(s: ActiveSession, record: Omit<SetRecord, 'done'>, now = Date.now()): ActiveSession {
  const items = s.items.map((it, i) =>
    i === s.itemIndex ? { ...it, sets: it.sets.map((st, j) => (j === s.setIndex ? { ...record, done: true } : st)) } : it,
  )
  const updated = { ...s, items, workEndsAt: null }
  const next = nextPosition(updated, s.itemIndex, s.setIndex)
  if (!next) return { ...updated, stage: 'done', restEndsAt: null }
  const rest = s.items[s.itemIndex].target.rest
  if (rest > 0) {
    return { ...updated, ...next, stage: 'rest', restEndsAt: now + rest * 1000, restTotal: rest }
  }
  return { ...updated, ...next, stage: 'exercise', restEndsAt: null }
}

export function skipItem(s: ActiveSession): ActiveSession {
  const items = s.items.map((it, i) => (i === s.itemIndex ? { ...it, skipped: true } : it))
  const updated = { ...s, items, workEndsAt: null, restEndsAt: null }
  const next = nextPosition(updated, s.itemIndex, Infinity)
  if (!next) return { ...updated, stage: 'done' }
  return { ...updated, ...next, stage: 'exercise' }
}

export function jumpTo(s: ActiveSession, itemIndex: number): ActiveSession {
  const items = s.items.map((it, i) => (i === itemIndex ? { ...it, skipped: false } : it))
  const k = firstUndone(items[itemIndex])
  if (k < 0) return s
  return { ...s, items, itemIndex, setIndex: k, stage: 'exercise', restEndsAt: null, workEndsAt: null }
}

export function endRest(s: ActiveSession): ActiveSession {
  return { ...s, stage: 'exercise', restEndsAt: null }
}

export function adjustRest(s: ActiveSession, deltaSec: number, now = Date.now()): ActiveSession {
  if (s.restEndsAt == null) return s
  const base = s.paused && s.pausedAt ? s.pausedAt : now
  const restEndsAt = Math.max(base, s.restEndsAt + deltaSec * 1000)
  return { ...s, restEndsAt, restTotal: Math.max(1, s.restTotal + deltaSec) }
}

/** Durée totale du chrono d'une série en durée (les deux côtés si besoin). */
export function workSeconds(s: ActiveSession): number {
  const item = s.items[s.itemIndex]
  const e = getExercise(item.exerciseId)
  return (item.target.duration ?? 30) * (e?.perSide ? 2 : 1)
}

export function startWork(s: ActiveSession, now = Date.now()): ActiveSession {
  return { ...s, workEndsAt: now + workSeconds(s) * 1000 }
}

export function stopWork(s: ActiveSession): ActiveSession {
  return { ...s, workEndsAt: null }
}

export function pause(s: ActiveSession, now = Date.now()): ActiveSession {
  if (s.paused) return s
  return { ...s, paused: true, pausedAt: now }
}

export function resume(s: ActiveSession, now = Date.now()): ActiveSession {
  if (!s.paused || s.pausedAt == null) return s
  const delta = now - s.pausedAt
  return {
    ...s,
    paused: false,
    pausedAt: null,
    pausedTotal: s.pausedTotal + delta,
    restEndsAt: s.restEndsAt != null ? s.restEndsAt + delta : null,
    workEndsAt: s.workEndsAt != null ? s.workEndsAt + delta : null,
  }
}

export function elapsedSec(s: ActiveSession, now = Date.now()): number {
  if (s.stage === 'intro') return 0
  const end = s.paused && s.pausedAt != null ? s.pausedAt : now
  return Math.max(0, (end - s.startedAt - s.pausedTotal) / 1000)
}

export function progress(s: ActiveSession): { done: number; total: number } {
  let done = 0
  let total = 0
  for (const it of s.items) {
    if (it.skipped) {
      done += it.sets.filter((x) => x.done).length
      total += it.sets.filter((x) => x.done).length
      continue
    }
    total += it.sets.length
    done += it.sets.filter((x) => x.done).length
  }
  return { done, total }
}

export function setVolume(item: Pick<SessionItem, 'exerciseId' | 'sets'>): number {
  const e = getExercise(item.exerciseId)
  const sides = e?.perSide ? 2 : 1
  return item.sets.reduce((sum, st) => sum + (st.done && st.weight && st.reps ? st.weight * st.reps * sides : 0), 0)
}

export function hasDoneSets(s: ActiveSession): boolean {
  return s.items.some((it) => it.sets.some((st) => st.done))
}

export function toLog(s: ActiveSession, now = Date.now()): WorkoutLog {
  const volume = s.items.reduce((sum, it) => sum + setVolume(it), 0)
  const setsDone = s.items
    .filter((it) => it.phase === 'main')
    .reduce((n, it) => n + it.sets.filter((st) => st.done).length, 0)
  return {
    id: s.id,
    kind: 'seance',
    templateId: s.templateId,
    name: s.name,
    startedAt: s.startedAt,
    endedAt: now,
    durationSec: Math.round(elapsedSec(s, now)),
    items: s.items,
    volume: Math.round(volume),
    setsDone,
  }
}

import { getExercise } from '../data/exercises'
import type { Phase, Profile, Program, TemplateItem, WorkoutTemplate } from '../types'
import { deleteTemplate, getProgram, saveProgram, saveTemplate } from './db'
import { cooldownFor, LEVEL_PARAMS, phaseItems, warmupFor } from './generator'
import { uid } from './util'

export function defaultWarmup(profile: Pick<Profile, 'level'>): TemplateItem[] {
  return phaseItems(warmupFor([], 'strength'), 'warmup', LEVEL_PARAMS[profile.level].warmupTime)
}

export function defaultCooldown(profile: Pick<Profile, 'level'>, mainIds: string[] = []): TemplateItem[] {
  const muscles = mainIds.flatMap((id) => getExercise(id)?.muscles ?? [])
  return phaseItems(cooldownFor(muscles, new Set(mainIds)), 'cooldown', LEVEL_PARAMS[profile.level].stretchTime)
}

export function newCustomTemplate(profile: Pick<Profile, 'level'>, now = Date.now()): WorkoutTemplate {
  return {
    id: uid(),
    name: '',
    source: 'custom',
    items: [...defaultWarmup(profile), ...defaultCooldown(profile)],
    createdAt: now,
    updatedAt: now,
  }
}

/** Réglages par défaut d'un exercice ajouté à la main. */
export function newItem(exerciseId: string, phase: Phase, profile: Pick<Profile, 'level'>): TemplateItem {
  const e = getExercise(exerciseId)
  const p = LEVEL_PARAMS[profile.level]
  const base = { uid: uid(), exerciseId, phase }
  if (phase !== 'main') return { ...base, sets: 1, duration: phase === 'warmup' ? p.warmupTime : p.stretchTime, rest: 0 }
  if (!e || e.mode === 'time') {
    const d = e?.baseTime ?? 30
    return { ...base, sets: p.sets, duration: Math.max(15, Math.round((d * p.timeFactor) / 5) * 5), rest: e?.category === 'cardio' ? 30 : p.rest }
  }
  return { ...base, sets: p.sets, reps: Math.max(4, Math.round((e.baseReps ?? 10) * p.repsFactor)), rest: p.rest }
}

export function duplicate(t: WorkoutTemplate, now = Date.now()): WorkoutTemplate {
  return {
    ...t,
    id: uid(),
    name: `${t.name} (copie)`,
    source: 'custom',
    items: t.items.map((i) => ({ ...i, uid: uid() })),
    createdAt: now,
    updatedAt: now,
  }
}

/** Supprime une séance et la retire du planning. */
export async function removeTemplate(id: string) {
  const program = await getProgram()
  if (program && program.days.includes(id)) {
    await saveProgram({ ...program, days: program.days.map((d) => (d === id ? null : d)) })
  }
  await deleteTemplate(id)
}

export async function setDay(program: Program, weekday: number, templateId: string | null) {
  const days = [...program.days]
  days[weekday] = templateId
  await saveProgram({ ...program, days })
}

export async function saveEdited(t: WorkoutTemplate) {
  await saveTemplate({ ...t, name: t.name.trim(), updatedAt: Date.now() })
}

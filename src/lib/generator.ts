import { EXERCISES, getExercise, isWeighted } from '../data/exercises'
import type { Category, Exercise, Level, Muscle, Phase, Profile, Program, TemplateItem, WorkoutTemplate } from '../types'
import { LEVELS, MUSCLES } from './labels'
import { uid } from './util'

interface LevelParams {
  sets: number
  repsFactor: number
  timeFactor: number
  rest: number
  mainCount: number
  warmupTime: number
  stretchTime: number
  hiitWork: number
  hiitRest: number
  hiitRounds: number
  enduranceTime: number
  mobilityTime: number
  mobilitySets: number
}

export const LEVEL_PARAMS: Record<Level, LevelParams> = {
  debutant: {
    sets: 2, repsFactor: 0.8, timeFactor: 0.75, rest: 75, mainCount: 5, warmupTime: 40, stretchTime: 30,
    hiitWork: 20, hiitRest: 40, hiitRounds: 2, enduranceTime: 90, mobilityTime: 30, mobilitySets: 2,
  },
  intermediaire: {
    sets: 3, repsFactor: 1, timeFactor: 1, rest: 75, mainCount: 6, warmupTime: 45, stretchTime: 30,
    hiitWork: 30, hiitRest: 30, hiitRounds: 3, enduranceTime: 120, mobilityTime: 40, mobilitySets: 2,
  },
  avance: {
    sets: 4, repsFactor: 1, timeFactor: 1.4, rest: 90, mainCount: 6, warmupTime: 45, stretchTime: 40,
    hiitWork: 40, hiitRest: 20, hiitRounds: 4, enduranceTime: 180, mobilityTime: 45, mobilitySets: 2,
  },
}

/** Jours d'entraînement (0 = lundi) selon le nombre de séances par semaine. */
export const DAY_PATTERNS: Record<number, number[]> = {
  1: [2],
  2: [0, 3],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 4, 5],
  6: [0, 1, 2, 3, 4, 5],
}

type Slot = Muscle
type Style = 'strength' | 'hiit' | 'endurance' | 'mobility' | 'mixed'

interface Blueprint {
  key: string
  name: string
  description: string
  style: Style
  slots: Slot[]
  /** Favorise les exercices qui sollicitent aussi ce muscle. */
  prefer?: Muscle
  /** Évite les exercices qui sollicitent ce muscle. */
  avoid?: Muscle
  /** Varie les exercices d'une séance à l'autre (A, B, C…). */
  rotate?: boolean
}

const BP: Record<string, Blueprint> = {
  fullA: { key: 'fullA', name: 'Corps entier A', description: 'Jambes, poussée, tirage et gainage', rotate: true, style: 'strength',
    slots: ['quadriceps', 'pectoraux', 'dos', 'epaules', 'ischios', 'abdos', 'biceps'] },
  fullB: { key: 'fullB', name: 'Corps entier B', description: 'Fessiers, dos et haut du corps', rotate: true, style: 'strength',
    slots: ['fessiers', 'dos', 'pectoraux', 'quadriceps', 'triceps', 'abdos', 'epaules'] },
  fullC: { key: 'fullC', name: 'Corps entier C', description: 'Chaîne arrière, épaules et gainage', rotate: true, style: 'strength',
    slots: ['ischios', 'epaules', 'dos', 'pectoraux', 'quadriceps', 'abdos', 'mollets'] },
  haut: { key: 'haut', name: 'Haut du corps', description: 'Pectoraux, dos, épaules et bras', style: 'strength',
    slots: ['pectoraux', 'dos', 'epaules', 'dos', 'biceps', 'triceps', 'abdos'] },
  bas: { key: 'bas', name: 'Bas du corps', description: 'Cuisses, fessiers et mollets', style: 'strength',
    slots: ['quadriceps', 'ischios', 'fessiers', 'quadriceps', 'abdos', 'mollets', 'lombaires'] },
  push: { key: 'push', name: 'Poussée', description: 'Pectoraux, épaules et triceps', style: 'strength',
    slots: ['pectoraux', 'epaules', 'pectoraux', 'triceps', 'epaules', 'abdos', 'triceps'], avoid: 'dos' },
  pull: { key: 'pull', name: 'Tirage', description: 'Dos, arrière d’épaules et biceps', style: 'strength',
    slots: ['dos', 'dos', 'biceps', 'epaules', 'lombaires', 'abdos', 'biceps'], prefer: 'dos', avoid: 'triceps' },
  jambes: { key: 'jambes', name: 'Jambes', description: 'Quadriceps, ischios, fessiers', style: 'strength',
    slots: ['quadriceps', 'fessiers', 'ischios', 'quadriceps', 'mollets', 'abdos', 'lombaires'] },
  hiit: { key: 'hiit', name: 'HIIT express', description: 'Intervalles intenses, récupération courte', rotate: true, style: 'hiit',
    slots: ['cardio', 'cardio', 'cardio', 'cardio', 'cardio', 'cardio'] },
  endurance: { key: 'endurance', name: 'Cardio endurance', description: 'Efforts plus longs à rythme régulier', style: 'endurance',
    slots: ['cardio', 'cardio', 'cardio', 'cardio'] },
  cardioRenfo: { key: 'cardioRenfo', name: 'Cardio & renfo', description: 'Cardio et renforcement en alternance', rotate: true, style: 'mixed',
    slots: ['cardio', 'quadriceps', 'cardio', 'pectoraux', 'cardio', 'abdos', 'dos'] },
  mobBas: { key: 'mobBas', name: 'Mobilité hanches & jambes', description: 'Ouvre les hanches et assouplis les jambes', style: 'mobility',
    slots: ['hanches', 'ischios', 'fessiers', 'quadriceps', 'hanches', 'mollets'] },
  mobHaut: { key: 'mobHaut', name: 'Mobilité dos & épaules', description: 'Libère le dos, les épaules et la poitrine', style: 'mobility',
    slots: ['dos', 'epaules', 'lombaires', 'pectoraux', 'dos', 'abdos'] },
  mobFlow: { key: 'mobFlow', name: 'Flow souplesse complet', description: 'Tout le corps, en douceur', style: 'mobility',
    slots: ['ischios', 'hanches', 'dos', 'epaules', 'fessiers', 'lombaires'] },
  formeFull: { key: 'formeFull', name: 'Forme : corps entier', description: 'Renforcement global et accessible', style: 'strength',
    slots: ['quadriceps', 'pectoraux', 'dos', 'fessiers', 'abdos', 'epaules'] },
  formeCardio: { key: 'formeCardio', name: 'Forme : cardio & gainage', description: 'Du souffle et un tronc solide', rotate: true, style: 'mixed',
    slots: ['cardio', 'abdos', 'cardio', 'lombaires', 'cardio', 'abdos'] },
  formeMob: { key: 'formeMob', name: 'Forme : force & mobilité', description: 'Renforcement doux puis mobilité', rotate: true, style: 'mixed',
    slots: ['fessiers', 'dos', 'hanches', 'quadriceps', 'epaules', 'ischios'] },
}

export function blueprintsFor(profile: Pick<Profile, 'goal' | 'daysPerWeek'>): Blueprint[] {
  const n = profile.daysPerWeek
  switch (profile.goal) {
    case 'muscle':
      if (n <= 3) return [BP.fullA, BP.fullB, BP.fullC]
      if (n === 4) return [BP.haut, BP.bas]
      return [BP.push, BP.pull, BP.jambes]
    case 'cardio':
      return [BP.hiit, BP.endurance, BP.cardioRenfo]
    case 'souplesse':
      return [BP.mobBas, BP.mobHaut, BP.mobFlow]
    case 'forme':
    default:
      return [BP.formeFull, BP.formeCardio, BP.formeMob]
  }
}

const rank = (l: Level) => LEVELS[l].rank

export function isAvailable(e: Exercise, profile: Pick<Profile, 'level' | 'equipment'>): boolean {
  return rank(e.level) <= rank(profile.level) && e.equipment.every((q) => profile.equipment.includes(q))
}

function categoriesFor(style: Style, slot: Slot): Category[] {
  if (slot === 'cardio') return ['cardio']
  if (style === 'mobility') return ['mobilite', 'etirement']
  if (style === 'mixed' && (slot === 'hanches')) return ['mobilite']
  return ['force']
}

/** Cardio d'endurance : seulement des efforts tenables plusieurs minutes. */
const ENDURANCE_OK = ['jumping-jacks', 'genoux-hauts', 'boxe', 'pas-chasses', 'corde', 'rameur', 'velo']

function pickForSlot(
  slot: Slot,
  bp: Blueprint,
  profile: Pick<Profile, 'level' | 'equipment' | 'goal'>,
  used: Set<string>,
  variant: number,
  covered: Set<Muscle>,
): Exercise | undefined {
  const style = bp.style
  const cats = categoriesFor(style, slot)
  const userRank = rank(profile.level)
  const gym = profile.equipment.includes('machines')
  const pool = EXERCISES.filter(
    (e) =>
      cats.includes(e.category) &&
      !used.has(e.id) &&
      isAvailable(e, profile) &&
      e.muscles.includes(slot) &&
      (style !== 'endurance' || ENDURANCE_OK.includes(e.id)),
  )
  // Muscle principal d'abord ; sinon, un exercice qui ne refait pas un mouvement déjà présent.
  const primary = pool.filter((e) => e.muscles[0] === slot)
  const fallback = pool.filter((e) => !covered.has(e.muscles[0]) && !bp.slots.includes(e.muscles[0]))
  const candidates = (primary.length ? primary : fallback)
    .map((e) => {
      let score = e.muscles[0] === slot ? 10 : 4
      score -= Math.abs(rank(e.level) - userRank) * 2
      if (profile.goal === 'muscle' && isWeighted(e)) score += 3
      // En salle : on profite du matériel (et des machines, faciles à prendre en main pour débuter)
      if (gym && e.category === 'force' && e.equipment.length > 0) score += 2
      if (gym && userRank === 0 && e.equipment.includes('machines')) score += 1
      if (style === 'mixed' && e.category === 'force' && e.mode === 'time') score += 1
      if (style === 'strength' && e.mode === 'reps') score += 1
      if (bp.prefer && e.muscles.includes(bp.prefer)) score += 4
      if (bp.avoid && e.muscles.includes(bp.avoid)) score -= 6
      return { e, score }
    })
    .sort((a, b) => b.score - a.score || EXERCISES.indexOf(a.e) - EXERCISES.indexOf(b.e))
  if (!candidates.length) return undefined
  if (!bp.rotate) return candidates[0].e
  const top = candidates.slice(0, Math.min(2, candidates.length))
  return top[variant % top.length].e
}

function scaleReps(e: Exercise, p: LevelParams): number {
  return Math.max(4, Math.round((e.baseReps ?? 10) * p.repsFactor))
}

function scaleTime(base: number, factor: number): number {
  return Math.max(15, Math.round((base * factor) / 5) * 5)
}

function mainItem(e: Exercise, style: Style, p: LevelParams): TemplateItem {
  const base = { uid: uid(), exerciseId: e.id, phase: 'main' as Phase }
  if (e.category === 'cardio') {
    if (style === 'hiit') return { ...base, sets: p.hiitRounds, duration: p.hiitWork, rest: p.hiitRest }
    if (style === 'endurance') {
      const long = e.equipment.includes('machines') ? 2 : 1
      return { ...base, sets: 2, duration: p.enduranceTime * long, rest: 45 }
    }
    return { ...base, sets: p.sets, duration: scaleTime(e.baseTime ?? 30, p.timeFactor), rest: 30 }
  }
  if (e.category === 'mobilite' || e.category === 'etirement') {
    if (e.mode === 'reps') return { ...base, sets: p.mobilitySets, reps: e.baseReps ?? 10, rest: 15 }
    return { ...base, sets: p.mobilitySets, duration: p.mobilityTime, rest: 15 }
  }
  if (e.mode === 'time') {
    return { ...base, sets: p.sets, duration: scaleTime(e.baseTime ?? 30, p.timeFactor), rest: p.rest }
  }
  return { ...base, sets: p.sets, reps: scaleReps(e, p), rest: p.rest }
}

const WARMUP_BASE = ['e-marche-genoux', 'e-cercles-bras', 'e-rotations-hanches']
const WARMUP_LOWER = ['e-squat-lent', 'e-balancier-jambes']
const WARMUP_UPPER = ['e-ouvertures-thoraciques', 'e-chevilles-poignets']
const WARMUP_CARDIO = ['e-talons-fesses', 'e-chevilles-poignets']
const WARMUP_MOBILITY = ['e-chat-vache', 'e-balancier-jambes']

const LOWER: Muscle[] = ['quadriceps', 'ischios', 'fessiers', 'mollets', 'hanches']

export function warmupFor(muscles: Muscle[], style: Style): string[] {
  let extra: string[]
  if (style === 'hiit' || style === 'endurance') extra = WARMUP_CARDIO
  else if (style === 'mobility') extra = WARMUP_MOBILITY
  else {
    const lower = muscles.filter((m) => LOWER.includes(m)).length
    const upper = muscles.length - lower
    extra = lower >= upper ? WARMUP_LOWER : WARMUP_UPPER
  }
  return [...WARMUP_BASE, ...extra]
}

const STRETCH_BY_MUSCLE: Partial<Record<Muscle, string>> = {
  quadriceps: 's-quadriceps',
  ischios: 's-ischios',
  fessiers: 's-fessiers',
  mollets: 's-mollets',
  hanches: 's-flechisseurs',
  pectoraux: 's-pectoraux',
  epaules: 's-epaules',
  triceps: 's-triceps',
  dos: 's-enfant',
  lombaires: 's-enfant',
  biceps: 's-pectoraux',
  cardio: 's-quadriceps',
  corps_entier: 's-ischios',
}

export function cooldownFor(muscles: Muscle[], exclude: Set<string> = new Set()): string[] {
  const ids: string[] = []
  const ok = (id: string) => !ids.includes(id) && !exclude.has(id)
  for (const m of muscles) {
    const s = STRETCH_BY_MUSCLE[m]
    if (s && ok(s)) ids.push(s)
    if (ids.length >= 4) break
  }
  const others = EXERCISES.filter((e) => e.category === 'etirement' && e.id !== 's-respiration').map((e) => e.id)
  for (const fallback of ['s-ischios', 's-enfant', 's-quadriceps', ...others]) {
    if (ids.length >= 3) break
    if (ok(fallback)) ids.push(fallback)
  }
  ids.push('s-respiration')
  return ids
}

export function phaseItems(ids: string[], phase: Phase, seconds: number): TemplateItem[] {
  return ids.map((id) => ({ uid: uid(), exerciseId: id, phase, sets: 1, duration: seconds, rest: 0 }))
}

export function buildTemplate(
  bp: Blueprint,
  profile: Pick<Profile, 'level' | 'equipment' | 'goal'>,
  variant: number,
  now = Date.now(),
): WorkoutTemplate {
  const p = LEVEL_PARAMS[profile.level]
  const used = new Set<string>()
  const covered = new Set<Muscle>()
  const main: Exercise[] = []
  const max = bp.style === 'strength' ? p.mainCount : bp.slots.length
  for (const slot of bp.slots) {
    if (main.length >= max) break
    const e = pickForSlot(slot, bp, profile, used, variant, covered)
    if (e) {
      used.add(e.id)
      if (e.category !== 'cardio') covered.add(e.muscles[0])
      main.push(e)
    }
  }
  // Filet de sécurité : au moins 3 exercices
  if (main.length < 3) {
    for (const e of EXERCISES) {
      if (main.length >= 3) break
      if (e.category === 'force' && !used.has(e.id) && isAvailable(e, profile)) {
        used.add(e.id)
        main.push(e)
      }
    }
  }
  const muscles = main.flatMap((e) => e.muscles)
  const items: TemplateItem[] = [
    ...phaseItems(warmupFor(muscles, bp.style), 'warmup', p.warmupTime),
    ...main.map((e) => mainItem(e, bp.style, p)),
    ...phaseItems(cooldownFor(muscles, used), 'cooldown', p.stretchTime),
  ]
  return {
    id: uid(),
    name: bp.name,
    description: bp.description,
    source: 'program',
    items,
    createdAt: now,
    updatedAt: now,
  }
}

export function generateProgram(profile: Profile, now = Date.now()): { program: Program; templates: WorkoutTemplate[] } {
  const bps = blueprintsFor(profile)
  const pattern = DAY_PATTERNS[Math.min(6, Math.max(1, profile.daysPerWeek))]
  const count = Math.min(bps.length, pattern.length)
  const templates = bps.slice(0, count).map((bp, i) => buildTemplate(bp, profile, i, now))
  const days: (string | null)[] = Array(7).fill(null)
  pattern.forEach((weekday, i) => {
    days[weekday] = templates[i % templates.length].id
  })
  return { program: { days, createdAt: now }, templates }
}

/** Durée estimée d'une séance, en secondes. */
export function estimateSeconds(items: Pick<TemplateItem, 'exerciseId' | 'sets' | 'reps' | 'duration' | 'rest'>[]): number {
  let total = 0
  for (const it of items) {
    const e = getExercise(it.exerciseId)
    const sides = e?.perSide ? 2 : 1
    const work = it.duration != null ? it.duration * sides : (it.reps ?? 10) * 3.5 * sides
    total += it.sets * (work + it.rest) + 10
  }
  return total
}

// ───────────── Séance ciblée : muscles choisis par l'utilisateur ─────────────

/** Muscles proposés au choix, du plus « gros » au plus petit (ordre des exercices dans la séance). */
export const TARGET_MUSCLES: Muscle[] = ['pectoraux', 'dos', 'quadriceps', 'ischios', 'fessiers', 'epaules', 'biceps', 'triceps', 'mollets', 'lombaires', 'abdos', 'cardio']
const BIG: Muscle[] = ['pectoraux', 'dos', 'quadriceps', 'ischios', 'fessiers']

/** Répartit les exercices : 2 parts pour un gros muscle, 1 pour un petit, puis on alterne. */
export function targetSlots(muscles: Muscle[], count: number): Muscle[] {
  const sorted = [...muscles].sort((a, b) => TARGET_MUSCLES.indexOf(a) - TARGET_MUSCLES.indexOf(b))
  const weight = (m: Muscle) => (BIG.includes(m) ? 2 : 1)
  const rounds: Muscle[] = []
  for (let r = 0; r < 2; r++) for (const m of sorted) if (weight(m) > r) rounds.push(m)
  const slots: Muscle[] = []
  for (let i = 0; slots.length < count && rounds.length; i++) slots.push(rounds[i % rounds.length])
  // Les gros muscles d'abord, les petits et les abdos à la fin
  return slots.sort((a, b) => TARGET_MUSCLES.indexOf(a) - TARGET_MUSCLES.indexOf(b))
}

export function targetName(muscles: Muscle[]): string {
  const sorted = [...muscles].sort((a, b) => TARGET_MUSCLES.indexOf(a) - TARGET_MUSCLES.indexOf(b))
  // Quadriceps + ischios + fessiers (+ mollets) = « Jambes »
  const legs: Muscle[] = ['quadriceps', 'ischios', 'fessiers', 'mollets']
  const allLegs = legs.slice(0, 3).every((m) => sorted.includes(m))
  const labels = allLegs ? ['Jambes', ...sorted.filter((m) => !legs.includes(m)).map((m) => MUSCLES[m])] : sorted.map((m) => MUSCLES[m])
  return labels.length <= 1 ? (labels[0] ?? 'Séance ciblée') : `${labels.slice(0, -1).join(', ')} & ${labels.at(-1)}`
}

/** `stretch` : accepte un exercice d'un niveau au-dessus quand rien n'est possible au niveau actuel. */
function pickTargeted(slot: Muscle, profile: Pick<Profile, 'level' | 'equipment' | 'goal'>, used: Set<string>, stretch = false): Exercise | undefined {
  const userRank = rank(profile.level)
  const cap = userRank + (stretch ? 1 : 0)
  const ok = (e: Exercise) => rank(e.level) <= cap && e.equipment.every((q) => profile.equipment.includes(q))
  const gym = profile.equipment.includes('machines')
  const cats: Category[] = slot === 'cardio' ? ['cardio'] : ['force']
  return EXERCISES.filter((e) => cats.includes(e.category) && !used.has(e.id) && ok(e) && e.muscles.includes(slot))
    .map((e) => {
      let score = e.muscles[0] === slot ? 10 : e.muscles[1] === slot ? 5 : 3
      score -= Math.abs(rank(e.level) - userRank) * 2
      if (isWeighted(e)) score += profile.goal === 'muscle' ? 3 : 1
      if (gym && e.equipment.length > 0) score += 2
      if (gym && userRank === 0 && e.equipment.includes('machines')) score += 1
      if (e.mode === 'reps') score += 1
      return { e, score }
    })
    .sort((a, b) => b.score - a.score || EXERCISES.indexOf(a.e) - EXERCISES.indexOf(b.e))[0]?.e
}

export interface TargetResult {
  template: WorkoutTemplate
  /** Muscles pour lesquels aucun exercice n'est possible avec le matériel et le niveau actuels */
  missing: Muscle[]
}

/** Compose une séance pour les muscles choisis : échauffement, exercices ciblés, retour au calme. */
export function buildTargetedTemplate(muscles: Muscle[], profile: Pick<Profile, 'level' | 'equipment' | 'goal'>, now = Date.now()): TargetResult {
  const p = LEVEL_PARAMS[profile.level]
  const count = Math.min(7, p.mainCount + (muscles.length >= 3 ? 1 : 0))
  const used = new Set<string>()
  const main: Exercise[] = []
  const missing: Muscle[] = []
  for (const slot of targetSlots(muscles, count)) {
    const e = pickTargeted(slot, profile, used) ?? pickTargeted(slot, profile, used, true)
    if (e) {
      used.add(e.id)
      main.push(e)
    } else if (!main.some((x) => x.muscles.includes(slot)) && !missing.includes(slot)) missing.push(slot)
  }
  // Trop peu d'exercices possibles (souvent au poids du corps) : on complète avec du gainage
  for (const extra of ['abdos', 'lombaires', 'abdos'] as Muscle[]) {
    if (main.length >= 3) break
    const e = pickTargeted(extra, profile, used)
    if (e) {
      used.add(e.id)
      main.push(e)
    }
  }
  const style: Style = muscles.every((m) => m === 'cardio') ? 'hiit' : muscles.includes('cardio') ? 'mixed' : 'strength'
  const all = main.flatMap((e) => e.muscles)
  const items: TemplateItem[] = [
    ...phaseItems(warmupFor(all.length ? all : muscles, style), 'warmup', p.warmupTime),
    ...main.map((e) => mainItem(e, style, p)),
    ...phaseItems(cooldownFor([...muscles, ...all], used), 'cooldown', p.stretchTime),
  ]
  return {
    template: {
      id: uid(),
      name: targetName(muscles),
      description: `Séance ciblée : ${muscles.map((m) => MUSCLES[m].toLowerCase()).join(', ')}`,
      source: 'custom',
      muscles: [...muscles],
      items,
      createdAt: now,
      updatedAt: now,
    },
    missing,
  }
}

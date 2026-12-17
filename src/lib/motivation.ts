import type { Level, Program, WorkoutLog } from '../types'
import { ACTIVITIES } from './cardio'
import { recordsBrokenCount } from './records'
import { plannedFor } from './stats'
import { addDays, dayKey, startOfDay, startOfWeek } from './util'

// ───────────── Points et niveaux ─────────────

/** Points gagnés pour une séance ou une activité cardio. */
export function logPoints(l: WorkoutLog): number {
  const min = Math.round(l.durationSec / 60)
  if (l.kind === 'cardio') return 30 + 2 * Math.min(min, 120)
  return 50 + 5 * l.setsDone + Math.min(min, 60)
}

export const CHALLENGE_DAY_POINTS = 20
export const CHALLENGE_DONE_POINTS = 150

/** Points totaux nécessaires pour atteindre le niveau L. */
export function pointsForLevel(level: number): number {
  return 75 * level * (level - 1)
}

export interface LevelInfo {
  level: number
  title: string
  emoji: string
  points: number
  /** points depuis le début du niveau */
  into: number
  /** points nécessaires pour passer au niveau suivant */
  span: number
}

const TITLES: { from: number; title: string; emoji: string }[] = [
  { from: 1, title: 'Étincelle', emoji: '✨' },
  { from: 3, title: 'Flamme', emoji: '🔥' },
  { from: 5, title: 'Brasier', emoji: '🌋' },
  { from: 8, title: 'Fusée', emoji: '🚀' },
  { from: 11, title: 'Météore', emoji: '☄️' },
  { from: 15, title: 'Étoile', emoji: '🌟' },
]

export function levelInfo(points: number): LevelInfo {
  let level = 1
  while (pointsForLevel(level + 1) <= points) level++
  const t = [...TITLES].reverse().find((x) => level >= x.from)!
  const base = pointsForLevel(level)
  return { level, title: t.title, emoji: t.emoji, points, into: points - base, span: pointsForLevel(level + 1) - base }
}

// ───────────── Défis de 30 jours ─────────────

export type ChallengeUnit = 'reps' | 'sec' | 'min'

export interface ChallengeDef {
  id: string
  emoji: string
  name: string
  description: string
  unit: ChallengeUnit
  /** objectif du jour 1 et du jour 30, niveau intermédiaire */
  from: number
  to: number
  /** exercices à pratiquer */
  exercises: string[]
  tip: string
  /** complément du nom pour l'objectif du jour (« de gainage ») */
  noun: string
  /** ouvre le chrono cardio */
  cardio?: boolean
}

export const CHALLENGES: ChallengeDef[] = [
  {
    id: 'gainage',
    noun: 'de gainage',
    emoji: '🧱',
    name: '30 jours de gainage',
    description: 'Une planche par jour, un peu plus longue chaque fois. Idéal pour un ventre solide et un dos protégé.',
    unit: 'sec',
    from: 20,
    to: 90,
    exercises: ['planche'],
    tip: 'Corps aligné, fesses serrées, respire calmement. Si le dos se creuse, arrête-toi.',
  },
  {
    id: 'squats',
    noun: 'squats',
    emoji: '🦵',
    name: '30 jours de squats',
    description: 'Des squats chaque jour, en une ou plusieurs fois. Jambes et fessiers plus forts.',
    unit: 'reps',
    from: 15,
    to: 50,
    exercises: ['squat'],
    tip: 'Tu peux découper en plusieurs séries. Genoux dans l’axe des pieds, talons au sol.',
  },
  {
    id: 'pompes',
    noun: 'pompes',
    emoji: '💪',
    name: '30 jours de pompes',
    description: 'Des pompes chaque jour pour le haut du corps. Sur les genoux, c’est très bien aussi.',
    unit: 'reps',
    from: 8,
    to: 30,
    exercises: ['pompes', 'pompes-genoux'],
    tip: 'Découpe en petites séries si besoin. Corps gainé, coudes à 45°.',
  },
  {
    id: 'souplesse',
    noun: 'd’étirements',
    emoji: '🧘',
    name: '30 jours de souplesse',
    description: 'Quelques minutes d’étirements doux chaque jour pour gagner en mobilité et mieux récupérer.',
    unit: 'min',
    from: 5,
    to: 12,
    exercises: ['s-ischios', 's-quadriceps', 'm-chien-tete-bas', 's-enfant', 's-respiration'],
    tip: 'Étire sans à-coups et sans douleur, en respirant lentement.',
  },
  {
    id: 'marche',
    noun: 'de marche',
    emoji: '🚶',
    name: '30 jours de marche',
    description: 'Une marche active chaque jour. Simple, efficace, excellent pour le cœur et le moral.',
    unit: 'min',
    from: 15,
    to: 40,
    exercises: [],
    tip: 'Marche d’un bon pas : tu dois pouvoir parler, mais pas chanter.',
    cardio: true,
  },
]

export const CHALLENGE_DAYS = 30
/** Jours de repos prévus dans chaque défi : ils ne cassent pas la série. */
export const CHALLENGE_REST_DAYS = [7, 14, 21, 28]
export const EFFORT_DAYS = CHALLENGE_DAYS - CHALLENGE_REST_DAYS.length
/** Jours validés nécessaires pour réussir un défi. */
export const CHALLENGE_PASS = 20

export function getChallenge(id: string): ChallengeDef | undefined {
  return CHALLENGES.find((c) => c.id === id)
}

export function isRestDay(day: number): boolean {
  return CHALLENGE_REST_DAYS.includes(day)
}

const LEVEL_FACTOR: Record<Level, number> = { debutant: 0.6, intermediaire: 1, avance: 1.5 }

/** Objectif d'un jour donné : progression graduelle, adaptée au niveau. */
export function challengeTarget(def: ChallengeDef, day: number, level: Level): number {
  const efforts = Array.from({ length: CHALLENGE_DAYS }, (_, i) => i + 1).filter((d) => !isRestDay(d))
  const idx = Math.max(0, efforts.indexOf(day))
  const f = def.unit === 'min' ? 1 : LEVEL_FACTOR[level]
  const v = (def.from + ((def.to - def.from) * idx) / (efforts.length - 1)) * f
  if (def.unit === 'sec') return Math.max(10, Math.round(v / 5) * 5)
  return Math.max(3, Math.round(v))
}

export function fmtTarget(def: ChallengeDef, v: number): string {
  if (def.unit === 'sec') return v >= 60 ? `${Math.floor(v / 60)} min${v % 60 ? ` ${v % 60} s` : ''}` : `${v} s`
  if (def.unit === 'min') return `${v} min`
  return `${v} ${def.noun}`
}

/** Objectif complet : « 25 s de gainage », « 12 squats ». */
export function targetLabel(def: ChallengeDef, v: number): string {
  return def.unit === 'reps' ? fmtTarget(def, v) : `${fmtTarget(def, v)} ${def.noun}`
}

export interface ChallengeState {
  id: string
  /** début du jour 1 */
  startedAt: number
  level: Level
  /** jours validés (1 à 30) */
  done: number[]
  finishedAt?: number
  abandoned?: boolean
}

/** Numéro du jour du défi (1 = premier jour). Peut dépasser 30. */
export function challengeDay(c: ChallengeState, now = new Date()): number {
  return Math.round((startOfDay(now).getTime() - startOfDay(c.startedAt).getTime()) / 86_400_000) + 1
}

export type DayStatus = 'done' | 'rest' | 'missed' | 'today' | 'future'

export function dayStatus(c: ChallengeState, day: number, now = new Date()): DayStatus {
  const today = challengeDay(c, now)
  if (c.done.includes(day)) return 'done'
  if (isRestDay(day)) return 'rest'
  if (c.finishedAt || day < today) return 'missed'
  if (day === today) return 'today'
  return 'future'
}

/** Défi terminé (fin des 30 jours ou abandon) ? */
export function isOver(c: ChallengeState, now = new Date()): boolean {
  return !!c.finishedAt || challengeDay(c, now) > CHALLENGE_DAYS
}

export function isSuccess(c: ChallengeState): boolean {
  return !c.abandoned && c.done.length >= CHALLENGE_PASS
}

/** Série du défi : jours d'effort validés d'affilée (repos compris), aujourd'hui ne casse pas. */
export function challengeStreak(c: ChallengeState, now = new Date()): number {
  let day = Math.min(challengeDay(c, now), CHALLENGE_DAYS)
  let n = 0
  if (!c.done.includes(day) && !isRestDay(day)) day-- // aujourd'hui n'est pas fini
  for (; day >= 1; day--) {
    if (c.done.includes(day)) n++
    else if (!isRestDay(day)) break
  }
  return n
}

/** Nombre de jours validés possibles encore (pour savoir si la réussite reste atteignable). */
export function remainingEffortDays(c: ChallengeState, now = new Date()): number {
  const today = challengeDay(c, now)
  let n = 0
  for (let d = Math.max(today, 1); d <= CHALLENGE_DAYS; d++) if (!isRestDay(d) && !c.done.includes(d)) n++
  return n
}

export function startChallenge(id: string, level: Level, now = new Date()): ChallengeState {
  return { id, startedAt: startOfDay(now).getTime(), level, done: [] }
}

export function validateToday(c: ChallengeState, now = new Date()): ChallengeState {
  const day = challengeDay(c, now)
  if (day < 1 || day > CHALLENGE_DAYS || isRestDay(day) || c.done.includes(day) || c.finishedAt) return c
  const done = [...c.done, day].sort((a, b) => a - b)
  const last = Math.max(...Array.from({ length: CHALLENGE_DAYS }, (_, i) => i + 1).filter((d) => !isRestDay(d)))
  return { ...c, done, finishedAt: day === last ? now.getTime() : undefined }
}

export function challengePoints(list: ChallengeState[]): number {
  return list.reduce((s, c) => s + c.done.length * CHALLENGE_DAY_POINTS + (isSuccess(c) ? CHALLENGE_DONE_POINTS : 0), 0)
}

/** Défi en cours (un seul à la fois par défi). */
export function activeChallenges(list: ChallengeState[], now = new Date()): ChallengeState[] {
  return list.filter((c) => !isOver(c, now))
}

// ───────────── Badges ─────────────

export interface BadgeContext {
  logs: WorkoutLog[]
  sessions: number
  cardio: WorkoutLog[]
  maxStreak: number
  perfectWeeks: number
  totalKm: number
  bestKm: number
  totalVolume: number
  bestVolume: number
  recordsBroken: number
  feelings: number
  early: boolean
  late: boolean
  hiit: boolean
  challengesStarted: number
  challengesWon: number
}

export interface BadgeDef {
  id: string
  emoji: string
  name: string
  description: string
  /** progression [actuel, objectif] */
  progress: (c: BadgeContext) => [number, number]
}

const bool = (v: boolean): [number, number] => [v ? 1 : 0, 1]

export const BADGES: BadgeDef[] = [
  { id: 'premiere', emoji: '🌱', name: 'Premier pas', description: 'Termine ta première séance.', progress: (c) => [c.logs.length, 1] },
  { id: 'cinq', emoji: '🖐️', name: 'Bien lancé', description: 'Termine 5 séances.', progress: (c) => [c.logs.length, 5] },
  { id: 'dix', emoji: '🔟', name: 'Dix sur dix', description: 'Termine 10 séances.', progress: (c) => [c.logs.length, 10] },
  { id: 'vingt-cinq', emoji: '🏅', name: 'Habitude prise', description: 'Termine 25 séances.', progress: (c) => [c.logs.length, 25] },
  { id: 'cinquante', emoji: '🥇', name: 'Cinquantaine', description: 'Termine 50 séances.', progress: (c) => [c.logs.length, 50] },
  { id: 'cent', emoji: '💯', name: 'Centurion', description: 'Termine 100 séances.', progress: (c) => [c.logs.length, 100] },
  { id: 'serie-3', emoji: '🔥', name: 'Ça chauffe', description: 'Atteins une série de 3 jours (les repos prévus comptent).', progress: (c) => [c.maxStreak, 3] },
  { id: 'serie-7', emoji: '☄️', name: 'Semaine en feu', description: 'Atteins une série de 7 jours.', progress: (c) => [c.maxStreak, 7] },
  { id: 'serie-30', emoji: '🌋', name: 'Inarrêtable', description: 'Atteins une série de 30 jours.', progress: (c) => [c.maxStreak, 30] },
  { id: 'semaine-parfaite', emoji: '✅', name: 'Semaine parfaite', description: 'Fais toutes les séances prévues d’une semaine.', progress: (c) => [c.perfectWeeks, 1] },
  { id: 'cardio', emoji: '❤️', name: 'Cœur vaillant', description: 'Enregistre ta première activité cardio.', progress: (c) => [c.cardio.length, 1] },
  { id: 'hiit', emoji: '⚡', name: 'Haute intensité', description: 'Termine un entraînement fractionné (HIIT ou Tabata).', progress: (c) => bool(c.hiit) },
  { id: 'km-5', emoji: '📍', name: 'Cinq bornes', description: 'Parcours 5 km en une seule activité.', progress: (c) => [Math.min(c.bestKm, 5), 5] },
  { id: 'km-50', emoji: '🗺️', name: 'Grand voyage', description: 'Cumule 50 km en cardio.', progress: (c) => [Math.round(c.totalKm), 50] },
  { id: 'tonne', emoji: '🏋️', name: 'Une tonne', description: 'Soulève 1 000 kg au total dans une séance.', progress: (c) => [Math.min(Math.round(c.bestVolume), 1000), 1000] },
  { id: 'dix-tonnes', emoji: '🐘', name: 'Poids lourd', description: 'Cumule 10 000 kg soulevés.', progress: (c) => [Math.round(c.totalVolume), 10000] },
  { id: 'record', emoji: '📈', name: 'Je progresse', description: 'Bats un de tes records personnels.', progress: (c) => [c.recordsBroken, 1] },
  { id: 'records-10', emoji: '🚀', name: 'Toujours plus', description: 'Bats tes records lors de 10 séances.', progress: (c) => [c.recordsBroken, 10] },
  { id: 'matinal', emoji: '🌅', name: 'Lève-tôt', description: 'Commence une séance avant 8 h.', progress: (c) => bool(c.early) },
  { id: 'soir', emoji: '🌙', name: 'Oiseau de nuit', description: 'Commence une séance après 21 h.', progress: (c) => bool(c.late) },
  { id: 'ecoute', emoji: '👂', name: 'À l’écoute', description: 'Note ton ressenti après 10 séances.', progress: (c) => [c.feelings, 10] },
  { id: 'defi', emoji: '🎯', name: 'Défi lancé', description: 'Commence un défi de 30 jours.', progress: (c) => [c.challengesStarted, 1] },
  { id: 'defi-reussi', emoji: '🏆', name: 'Défi relevé', description: `Réussis un défi de 30 jours (au moins ${CHALLENGE_PASS} jours validés).`, progress: (c) => [c.challengesWon, 1] },
]

/** Meilleure série de jours (séance faite ou repos prévu) jusqu'à `asOf`. */
export function maxStreak(logs: WorkoutLog[], program: Program | undefined, asOf = new Date()): number {
  if (!logs.length) return 0
  const done = new Set(logs.map((l) => dayKey(l.startedAt)))
  const end = startOfDay(asOf)
  let best = 0
  let run = 0
  for (let d = startOfDay(Math.min(...logs.map((l) => l.startedAt))); d <= end; d = addDays(d, 1)) {
    const isToday = d.getTime() === end.getTime()
    if (done.has(dayKey(d)) || !plannedFor(program, d)) run++
    else if (!isToday) run = 0
    best = Math.max(best, run)
  }
  return best
}

/** Semaines complètes (lundi → dimanche, terminées) où toutes les séances prévues ont été faites. */
export function perfectWeeks(logs: WorkoutLog[], program: Program | undefined, asOf = new Date()): number {
  if (!logs.length || !program || !program.days.some(Boolean)) return 0
  const done = new Set(logs.map((l) => dayKey(l.startedAt)))
  let n = 0
  const thisWeek = startOfWeek(asOf)
  for (let w = startOfWeek(Math.min(...logs.map((l) => l.startedAt))); w <= thisWeek; w = addDays(w, 7)) {
    const days = Array.from({ length: 7 }, (_, i) => addDays(w, i))
    const planned = days.filter((d) => plannedFor(program, d))
    // la semaine en cours compte dès que tout ce qui était prévu est fait
    if (planned.length && planned.every((d) => done.has(dayKey(d)))) n++
  }
  return n
}

export function isIntervalLog(l: WorkoutLog): boolean {
  return l.kind === 'cardio' && !ACTIVITIES.some((a) => a.label === l.cardio?.activity || a.id === l.cardio?.activity)
}

export function badgeContext(logs: WorkoutLog[], program: Program | undefined, challenges: ChallengeState[], asOf = new Date()): BadgeContext {
  const cardio = logs.filter((l) => l.kind === 'cardio')
  const kms = cardio.map((l) => l.cardio?.distanceKm ?? 0)
  const hours = logs.map((l) => new Date(l.startedAt).getHours())
  return {
    logs,
    sessions: logs.filter((l) => l.kind === 'seance').length,
    cardio,
    maxStreak: maxStreak(logs, program, asOf),
    perfectWeeks: perfectWeeks(logs, program, asOf),
    totalKm: kms.reduce((a, b) => a + b, 0),
    bestKm: Math.max(0, ...kms),
    totalVolume: logs.reduce((s, l) => s + l.volume, 0),
    bestVolume: Math.max(0, ...logs.map((l) => l.volume)),
    recordsBroken: recordsBrokenCount(logs),
    feelings: logs.filter((l) => l.feeling != null).length,
    early: hours.some((h) => h >= 4 && h < 8),
    late: hours.some((h) => h >= 21),
    hiit: cardio.some(isIntervalLog),
    challengesStarted: challenges.length,
    challengesWon: challenges.filter(isSuccess).length,
  }
}

export function earnedBadges(ctx: BadgeContext): Set<string> {
  return new Set(BADGES.filter((b) => {
    const [cur, goal] = b.progress(ctx)
    return cur >= goal
  }).map((b) => b.id))
}

// ───────────── Bilan ─────────────

export interface Motivation {
  points: number
  level: LevelInfo
  badges: Set<string>
  ctx: BadgeContext
}

export function motivation(logs: WorkoutLog[], program: Program | undefined, challenges: ChallengeState[], asOf = new Date()): Motivation {
  const points = logs.reduce((s, l) => s + logPoints(l), 0) + challengePoints(challenges)
  const ctx = badgeContext(logs, program, challenges, asOf)
  return { points, level: levelInfo(points), badges: earnedBadges(ctx), ctx }
}

/** Ce que cette séance a rapporté : points, passage de niveau, nouveaux badges. */
export function rewardsFor(log: WorkoutLog, allLogs: WorkoutLog[], program: Program | undefined, challenges: ChallengeState[]) {
  const asOf = new Date(log.startedAt)
  const before = allLogs.filter((l) => l.id !== log.id && l.startedAt <= log.startedAt)
  const a = motivation(before, program, challenges, asOf)
  const b = motivation([...before, log], program, challenges, asOf)
  const now = motivation(allLogs, program, challenges)
  return {
    points: logPoints(log),
    levelUp: b.level.level > a.level.level ? b.level : null,
    newBadges: BADGES.filter((x) => b.badges.has(x.id) && !a.badges.has(x.id)),
    current: now.level,
  }
}

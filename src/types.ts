export type Goal = 'muscle' | 'cardio' | 'souplesse' | 'forme'
export type Level = 'debutant' | 'intermediaire' | 'avance'
export type Equipment =
  | 'halteres'
  | 'barre'
  | 'banc'
  | 'kettlebell'
  | 'elastique'
  | 'barre_traction'
  | 'corde'
  | 'machines'
export type Muscle =
  | 'pectoraux'
  | 'dos'
  | 'epaules'
  | 'biceps'
  | 'triceps'
  | 'abdos'
  | 'lombaires'
  | 'fessiers'
  | 'quadriceps'
  | 'ischios'
  | 'mollets'
  | 'hanches'
  | 'cardio'
  | 'corps_entier'
export type Category = 'force' | 'cardio' | 'mobilite' | 'echauffement' | 'etirement'
export type Phase = 'warmup' | 'main' | 'cooldown'

export interface Exercise {
  id: string
  name: string
  category: Category
  /** Le premier muscle est le muscle principal. */
  muscles: Muscle[]
  level: Level
  /** Tout le matériel listé est nécessaire. Vide = poids du corps. */
  equipment: Equipment[]
  mode: 'reps' | 'time'
  /** Répétitions de référence (niveau intermédiaire). */
  baseReps?: number
  /** Durée de référence en secondes (niveau intermédiaire). */
  baseTime?: number
  /** Exercice à faire de chaque côté. */
  perSide?: boolean
  instructions: string[]
  mistakes: string[]
  tip?: string
}

export interface Profile {
  name: string
  goal: Goal
  level: Level
  equipment: Equipment[]
  daysPerWeek: number
  createdAt: number
}

export interface Settings {
  /** 'system' : suit le réglage du téléphone */
  theme: 'dark' | 'light' | 'system'
  unit: 'kg' | 'lb'
  sound: boolean
  vibration: boolean
}

export interface ItemTarget {
  sets: number
  reps?: number
  /** secondes (par côté si l'exercice se fait de chaque côté) */
  duration?: number
  /** repos après chaque série, en secondes */
  rest: number
  /** kg */
  weight?: number
}

export interface TemplateItem extends ItemTarget {
  uid: string
  exerciseId: string
  phase: Phase
}

export interface WorkoutTemplate {
  id: string
  name: string
  description?: string
  source: 'program' | 'custom'
  /** Séance ciblée composée à partir de muscles choisis (ex. dos + biceps) */
  muscles?: Muscle[]
  items: TemplateItem[]
  createdAt: number
  updatedAt: number
}

export interface Program {
  /** Index 0 = lundi … 6 = dimanche. null = jour de repos. */
  days: (string | null)[]
  createdAt: number
}

export interface SetRecord {
  done: boolean
  reps?: number
  /** kg */
  weight?: number
  duration?: number
}

export interface SessionItem {
  uid: string
  exerciseId: string
  phase: Phase
  target: ItemTarget
  sets: SetRecord[]
  skipped?: boolean
  hint?: string
}

export type Stage = 'intro' | 'exercise' | 'rest' | 'done'

export interface ActiveSession {
  id: string
  templateId?: string
  name: string
  startedAt: number
  items: SessionItem[]
  itemIndex: number
  setIndex: number
  stage: Stage
  restEndsAt: number | null
  restTotal: number
  /** Fin du chrono d'un exercice en durée. */
  workEndsAt: number | null
  paused: boolean
  pausedAt: number | null
  pausedTotal: number
}

export interface CardioInfo {
  activity: string
  distanceKm?: number
}

export interface WorkoutLog {
  id: string
  kind: 'seance' | 'cardio'
  templateId?: string
  name: string
  startedAt: number
  endedAt: number
  durationSec: number
  items: SessionItem[]
  /** kg soulevés au total */
  volume: number
  setsDone: number
  feeling?: number
  cardio?: CardioInfo
}

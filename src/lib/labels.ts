import type { Category, Equipment, Goal, Level, Muscle, Phase } from '../types'

export const GOALS: Record<Goal, { label: string; emoji: string; desc: string }> = {
  muscle: { label: 'Prendre du muscle', emoji: '💪', desc: 'Force et renforcement musculaire' },
  cardio: { label: 'Cardio', emoji: '🫀', desc: 'Endurance, souffle et énergie' },
  souplesse: { label: 'Souplesse', emoji: '🧘', desc: 'Mobilité, étirements et détente' },
  forme: { label: 'Forme générale', emoji: '⚡', desc: 'Un peu de tout, pour être bien' },
}

export const LEVELS: Record<Level, { label: string; desc: string; rank: number }> = {
  debutant: { label: 'Débutant', desc: 'Je commence ou je reprends après une longue pause', rank: 0 },
  intermediaire: { label: 'Intermédiaire', desc: 'Je m’entraîne régulièrement depuis quelques mois', rank: 1 },
  avance: { label: 'Avancé', desc: 'Je m’entraîne depuis plus d’un an, technique maîtrisée', rank: 2 },
}

export const EQUIPMENT: Record<Equipment, { label: string; emoji: string }> = {
  halteres: { label: 'Haltères', emoji: '🏋️' },
  barre: { label: 'Barre et disques', emoji: '🏋️‍♂️' },
  banc: { label: 'Banc', emoji: '🪑' },
  kettlebell: { label: 'Kettlebell', emoji: '🔔' },
  elastique: { label: 'Élastique', emoji: '🎗️' },
  barre_traction: { label: 'Barre de traction', emoji: '🚪' },
  corde: { label: 'Corde à sauter', emoji: '🪢' },
  machines: { label: 'Machines (salle)', emoji: '🏢' },
}

export const MUSCLES: Record<Muscle, string> = {
  pectoraux: 'Pectoraux',
  dos: 'Dos',
  epaules: 'Épaules',
  biceps: 'Biceps',
  triceps: 'Triceps',
  abdos: 'Abdos',
  lombaires: 'Lombaires',
  fessiers: 'Fessiers',
  quadriceps: 'Quadriceps',
  ischios: 'Ischio-jambiers',
  mollets: 'Mollets',
  hanches: 'Hanches',
  cardio: 'Cardio',
  corps_entier: 'Corps entier',
}

export const CATEGORIES: Record<Category, { label: string; emoji: string }> = {
  force: { label: 'Renforcement', emoji: '💪' },
  cardio: { label: 'Cardio', emoji: '🔥' },
  mobilite: { label: 'Mobilité', emoji: '🧘' },
  echauffement: { label: 'Échauffement', emoji: '🌡️' },
  etirement: { label: 'Étirement', emoji: '🌙' },
}

export const PHASES: Record<Phase, { label: string; className: string }> = {
  warmup: { label: 'Échauffement', className: 'bg-amber-400/15 text-amber-600 dark:text-amber-300' },
  main: { label: 'Corps de séance', className: 'bg-primary/15 text-primary-ink' },
  cooldown: { label: 'Retour au calme', className: 'bg-sky-400/15 text-sky-700 dark:text-sky-300' },
}

export const WEEKDAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']
export const WEEKDAYS_SHORT = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

export const ALL_EQUIPMENT = Object.keys(EQUIPMENT) as Equipment[]

/** Tout le matériel coché = salle de sport. */
export function isGym(list: Equipment[]): boolean {
  return ALL_EQUIPMENT.every((q) => list.includes(q))
}

export function equipmentText(list: Equipment[]): string {
  if (isGym(list)) return 'Salle de sport (tout le matériel)'
  return list.length ? list.map((q) => EQUIPMENT[q].label).join(', ') : 'Poids du corps'
}

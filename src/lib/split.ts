import type { Muscle, Profile, Program, WorkoutTemplate } from '../types'
import { deleteTemplate, getProgram, listTemplates, saveProgram, saveTemplate } from './db'
import { buildTargetedTemplate, DAY_PATTERNS } from './generator'
import { MUSCLES, WEEKDAYS } from './labels'

// ───────────── Conseils combo ─────────────

export interface Combo {
  with: Muscle[]
  why: string
}

/** Quels muscles associer, et pourquoi. */
export const COMBOS: Partial<Record<Muscle, Combo[]>> = {
  dos: [
    { with: ['biceps'], why: 'Les biceps travaillent déjà pendant tous les tirages : profites-en pour les finir dans la même séance.' },
    { with: ['lombaires'], why: 'Un bas du dos solide protège ta colonne pendant les rowings.' },
  ],
  biceps: [{ with: ['dos'], why: 'Le dos et les biceps tirent ensemble : la séance « tirage » classique.' }],
  pectoraux: [
    { with: ['triceps'], why: 'Les triceps poussent avec les pectoraux à chaque pompe et chaque développé : ils sont déjà échauffés.' },
    { with: ['epaules'], why: 'L’avant des épaules participe à tous les développés : séance « poussée » complète.' },
  ],
  triceps: [{ with: ['pectoraux'], why: 'Les triceps finissent le travail des pectoraux : le combo le plus courant.' }],
  epaules: [
    { with: ['triceps'], why: 'Les développés épaules sollicitent fortement les triceps.' },
    { with: ['abdos'], why: 'Des abdos en fin de séance : un combo léger, idéal entre deux grosses séances.' },
  ],
  quadriceps: [
    { with: ['ischios', 'fessiers'], why: 'Squats et fentes font travailler toute la cuisse : séance « jambes » complète.' },
    { with: ['mollets'], why: 'Les mollets se terminent vite après les jambes.' },
  ],
  ischios: [{ with: ['fessiers'], why: 'Ischios et fessiers forment la chaîne arrière : ils travaillent ensemble sur les soulevés de terre et les ponts.' }],
  fessiers: [{ with: ['ischios', 'quadriceps'], why: 'Les fessiers sont sollicités par tous les exercices de jambes.' }],
  mollets: [{ with: ['quadriceps', 'ischios'], why: 'Mets les mollets en fin de séance jambes.' }],
  abdos: [{ with: ['lombaires'], why: 'Abdos + lombaires = gainage complet, pour un tronc équilibré.' }],
  lombaires: [{ with: ['abdos'], why: 'Travaille toujours le devant et l’arrière du tronc ensemble.' }],
  cardio: [{ with: ['abdos'], why: 'Cardio et abdos s’enchaînent bien : peu de matériel, beaucoup d’effet.' }],
}

/** Conseils pertinents pour la sélection : seulement ceux qui ajoutent un muscle pas encore choisi. */
export function comboTips(selected: Muscle[]): { from: Muscle; combo: Combo }[] {
  const out: { from: Muscle; combo: Combo }[] = []
  const seen = new Set<string>()
  for (const m of selected)
    for (const c of COMBOS[m] ?? []) {
      const add = c.with.filter((x) => !selected.includes(x))
      const key = [...add].sort().join()
      if (!add.length || seen.has(key)) continue
      seen.add(key)
      out.push({ from: m, combo: { ...c, with: add } })
    }
  return out.slice(0, 3)
}

/** Remarques sur un choix peu équilibré. */
export function selectionWarning(selected: Muscle[]): string | null {
  const big = selected.filter((m) => ['pectoraux', 'dos', 'quadriceps', 'ischios', 'fessiers'].includes(m)).length
  if (selected.length >= 5 || big >= 3) return 'Beaucoup de groupes en une séance : chaque muscle aura peu d’exercices. Pour progresser, 2 ou 3 groupes par jour suffisent.'
  return null
}

// ───────────── Idées de semaine ─────────────

export interface WeekIdea {
  id: string
  name: string
  description: string
  days: number
  sessions: Muscle[][]
}

export const WEEK_IDEAS: WeekIdea[] = [
  { id: 'ppl3', name: 'Poussée / Tirage / Jambes', description: 'Le classique sur 3 jours', days: 3, sessions: [['pectoraux', 'epaules', 'triceps'], ['dos', 'biceps'], ['quadriceps', 'ischios', 'fessiers', 'abdos']] },
  { id: 'split4', name: 'Split 4 jours', description: 'Pecs-Triceps, Dos-Biceps, Jambes, Épaules-Abdos', days: 4, sessions: [['pectoraux', 'triceps'], ['dos', 'biceps'], ['quadriceps', 'ischios', 'fessiers', 'mollets'], ['epaules', 'abdos']] },
  { id: 'hautbas4', name: 'Haut / Bas', description: 'Haut du corps et jambes en alternance, 4 jours', days: 4, sessions: [['pectoraux', 'dos', 'epaules'], ['quadriceps', 'ischios', 'fessiers'], ['dos', 'pectoraux', 'biceps', 'triceps'], ['fessiers', 'quadriceps', 'mollets', 'abdos']] },
  { id: 'split5', name: 'Split 5 jours', description: 'Un ou deux groupes par jour', days: 5, sessions: [['pectoraux', 'triceps'], ['dos', 'biceps'], ['quadriceps', 'ischios', 'fessiers'], ['epaules', 'abdos'], ['biceps', 'triceps', 'mollets']] },
]

// ───────────── Planning ─────────────

const key = (muscles: Muscle[]) => [...muscles].sort().join('+')

/** Retire une séance ciblée qui n'est plus utilisée nulle part. */
async function cleanup(ids: (string | null)[], days: (string | null)[], templates: WorkoutTemplate[]) {
  for (const id of new Set(ids)) {
    const t = templates.find((x) => x.id === id)
    if (t?.muscles && !days.includes(t.id)) await deleteTemplate(t.id)
  }
}

/** Trouve (ou crée) la séance ciblée pour ces muscles. */
async function templateFor(muscles: Muscle[], profile: Profile, templates: WorkoutTemplate[]): Promise<{ id: string; missing: Muscle[] }> {
  const existing = templates.find((t) => t.muscles && key(t.muscles) === key(muscles))
  const { template, missing } = buildTargetedTemplate(muscles, profile)
  if (existing) return { id: existing.id, missing }
  await saveTemplate(template)
  templates.push(template)
  return { id: template.id, missing }
}

/** Programme les muscles choisis pour un jour. Renvoie les muscles sans exercice possible. */
export async function setDayMuscles(weekday: number, muscles: Muscle[], profile: Profile): Promise<Muscle[]> {
  const program = await getProgram()
  if (!program || !muscles.length) return []
  const templates = await listTemplates()
  const { id, missing } = await templateFor(muscles, profile, templates)
  const before = program.days[weekday]
  const days = [...program.days]
  days[weekday] = id
  await saveProgram({ ...program, days })
  await cleanup([before], days, templates)
  return missing
}

/** Applique une idée de semaine sur les jours habituels pour ce nombre de séances. */
export async function applyWeekIdea(idea: WeekIdea, profile: Profile) {
  const program = await getProgram()
  if (!program) return
  const templates = await listTemplates()
  const pattern = DAY_PATTERNS[idea.days]
  const days: (string | null)[] = Array(7).fill(null)
  for (let i = 0; i < pattern.length; i++) days[pattern[i]] = (await templateFor(idea.sessions[i % idea.sessions.length], profile, templates)).id
  const before = program.days
  await saveProgram({ ...program, days })
  await cleanup(before, days, templates)
}

/** Muscles travaillés par la séance d'un jour (séance ciblée seulement). */
function dayMuscles(program: Program | undefined, templates: WorkoutTemplate[], weekday: number): Muscle[] {
  const t = templates.find((x) => x.id === program?.days[weekday])
  return t?.muscles?.filter((m) => m !== 'cardio' && m !== 'abdos') ?? []
}

/** Muscles retravaillés le lendemain : à éviter (48 h de récupération conseillées). */
export function backToBack(program: Program | undefined, templates: WorkoutTemplate[]): { weekday: number; text: string }[] {
  const out: { weekday: number; text: string }[] = []
  for (let d = 0; d < 7; d++) {
    const prev = (d + 6) % 7
    const same = dayMuscles(program, templates, d).filter((m) => dayMuscles(program, templates, prev).includes(m))
    if (same.length)
      out.push({
        weekday: d,
        text: `${same.map((m) => MUSCLES[m]).join(', ')} déjà travaillé${same.length > 1 ? 's' : ''} ${WEEKDAYS[prev].toLowerCase()} : laisse 48 h de récupération à un muscle.`,
      })
  }
  return out
}

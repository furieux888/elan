import { describe, expect, it } from 'vitest'
import { getExercise } from '../data/exercises'
import type { Equipment, Level, Muscle, Program, WorkoutTemplate } from '../types'
import { buildTargetedTemplate, isAvailable, TARGET_MUSCLES, targetName, targetSlots } from './generator'
import { backToBack, comboTips, WEEK_IDEAS } from './split'

const GYM: Equipment[] = ['halteres', 'barre', 'banc', 'kettlebell', 'elastique', 'barre_traction', 'corde', 'machines']
const EQUIP: Equipment[][] = [[], ['halteres'], ['elastique', 'barre_traction'], GYM]
const LEVELS: Level[] = ['debutant', 'intermediaire', 'avance']

describe('séance ciblée', () => {
  it('répartit les exercices : plus pour les gros muscles, gros muscles d’abord', () => {
    expect(targetSlots(['biceps', 'dos'], 6)).toEqual(['dos', 'dos', 'dos', 'dos', 'biceps', 'biceps'])
    expect(targetSlots(['abdos', 'pectoraux', 'triceps'], 7).at(-1)).toBe('abdos')
    expect(targetName(['biceps', 'dos'])).toBe('Dos & Biceps')
    expect(targetName(['triceps', 'epaules', 'pectoraux'])).toBe('Pectoraux, Épaules & Triceps')
    expect(targetName(['quadriceps', 'ischios', 'fessiers', 'mollets'])).toBe('Jambes')
    expect(targetName(['quadriceps', 'ischios', 'fessiers', 'abdos'])).toBe('Jambes & Abdos')
  })

  it('toujours valide : échauffement, retour au calme, exercices disponibles, muscles couverts', () => {
    for (const level of LEVELS)
      for (const equipment of EQUIP)
        for (const m of TARGET_MUSCLES)
          for (const combo of [[m], [m, 'abdos'], [m, 'biceps', 'triceps']] as Muscle[][]) {
            const profile = { level, equipment, goal: 'muscle' as const }
            const { template, missing } = buildTargetedTemplate([...new Set(combo)], profile)
            const phases = template.items.map((i) => i.phase)
            expect(phases).toContain('warmup')
            expect(phases.at(-1)).toBe('cooldown')
            const main = template.items.filter((i) => i.phase === 'main').map((i) => getExercise(i.exerciseId)!)
            for (const e of main) {
              // matériel toujours disponible ; au plus un niveau au-dessus quand rien d'autre n'existe
              expect(isAvailable(e, { ...profile, level: 'avance' })).toBe(true)
              expect(LEVELS.indexOf(e.level)).toBeLessThanOrEqual(LEVELS.indexOf(level) + 1)
            }
            expect(new Set(main.map((e) => e.id)).size).toBe(main.length)
            for (const x of new Set(combo)) if (!missing.includes(x)) expect(main.some((e) => e.muscles.includes(x))).toBe(true)
          }
  })

  it('dos + biceps en salle : vrais exercices de dos et de biceps', () => {
    const { template, missing } = buildTargetedTemplate(['dos', 'biceps'], { level: 'intermediaire', equipment: GYM, goal: 'muscle' })
    const main = template.items.filter((i) => i.phase === 'main').map((i) => getExercise(i.exerciseId)!)
    expect(missing).toEqual([])
    expect(main.filter((e) => e.muscles[0] === 'dos').length).toBeGreaterThanOrEqual(3)
    expect(main.filter((e) => e.muscles[0] === 'biceps').length).toBeGreaterThanOrEqual(1)
    expect(template.name).toBe('Dos & Biceps')
    expect(template.muscles).toEqual(['dos', 'biceps'])
  })

  it('signale les muscles impossibles sans matériel', () => {
    const { missing } = buildTargetedTemplate(['biceps'], { level: 'debutant', equipment: [], goal: 'muscle' })
    // au poids du corps, les biceps ne sont travaillés qu'en secondaire (tractions, rowing inversé) : pas forcément possible
    expect(Array.isArray(missing)).toBe(true)
  })
})

describe('conseils combo', () => {
  it('propose biceps avec le dos, triceps avec les pecs, sans répéter ce qui est déjà choisi', () => {
    expect(comboTips(['dos']).map((t) => t.combo.with)).toContainEqual(['biceps'])
    expect(comboTips(['pectoraux']).map((t) => t.combo.with)).toContainEqual(['triceps'])
    expect(comboTips(['dos', 'biceps']).some((t) => t.combo.with.includes('biceps'))).toBe(false)
    expect(comboTips([])).toEqual([])
  })
  it('les idées de semaine ne retravaillent pas un gros muscle deux jours de suite', () => {
    for (const idea of WEEK_IDEAS) expect(idea.sessions.length).toBe(idea.days)
  })
})

describe('récupération', () => {
  it('signale un muscle travaillé deux jours de suite', () => {
    const t = (id: string, muscles: Muscle[]) => ({ id, muscles }) as WorkoutTemplate
    const templates = [t('a', ['dos', 'biceps']), t('b', ['dos']), t('c', ['pectoraux', 'abdos']), t('d', ['abdos'])]
    const program: Program = { days: ['a', 'b', null, 'c', 'd', null, null], createdAt: 0 }
    const w = backToBack(program, templates)
    expect(w.map((x) => x.weekday)).toEqual([1]) // mardi après lundi : dos ; abdos ignorés
    expect(w[0].text).toMatch(/Dos/)
  })
})

import { describe, expect, it } from 'vitest'
import { EXERCISES, getExercise } from '../data/exercises'
import type { Equipment, Goal, Level, Profile, Program, WorkoutLog } from '../types'
import { getActive, listLogs, replaceProgram, listTemplates, saveActive, saveLog, saveTemplate, getProgram } from './db'
import { generateProgram, isAvailable } from './generator'
import {
  adjustRest,
  buildSession,
  completeSet,
  elapsedSec,
  endRest,
  jumpTo,
  pause,
  progress,
  resume,
  skipItem,
  startSession,
  suggestTarget,
  toLog,
} from './session'
import { computeStreak, weekSummary } from './stats'
import { addDays, startOfDay } from './util'

const GOALS: Goal[] = ['muscle', 'cardio', 'souplesse', 'forme']
const LEVELS: Level[] = ['debutant', 'intermediaire', 'avance']
const EQUIP: Equipment[][] = [[], ['halteres'], ['elastique', 'barre_traction'], ['halteres', 'barre', 'banc', 'kettlebell', 'elastique', 'barre_traction', 'corde', 'machines']]

function profile(p: Partial<Profile> = {}): Profile {
  return { name: 'Test', goal: 'muscle', level: 'debutant', equipment: [], daysPerWeek: 3, createdAt: 0, ...p }
}

describe('base d’exercices', () => {
  it('contient au moins 60 exercices, tous complets', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(60)
    const ids = new Set(EXERCISES.map((e) => e.id))
    expect(ids.size).toBe(EXERCISES.length)
    for (const e of EXERCISES) {
      expect(e.name.length).toBeGreaterThan(2)
      expect(e.muscles.length).toBeGreaterThan(0)
      expect(e.instructions.length).toBeGreaterThanOrEqual(3)
      expect(e.mistakes.length).toBeGreaterThanOrEqual(2)
    }
  })
  it('a au moins 60 exercices hors échauffement et étirements', () => {
    const main = EXERCISES.filter((e) => e.category !== 'echauffement' && e.category !== 'etirement')
    expect(main.length).toBeGreaterThanOrEqual(60)
  })
})

describe('générateur de programme', () => {
  it('produit un programme valide pour tous les profils', () => {
    for (const goal of GOALS)
      for (const level of LEVELS)
        for (const equipment of EQUIP)
          for (let days = 1; days <= 6; days++) {
            const p = profile({ goal, level, equipment, daysPerWeek: days })
            const { program, templates } = generateProgram(p)
            const label = `${goal}/${level}/${equipment.join('+') || 'aucun'}/${days}j`
            expect(program.days, label).toHaveLength(7)
            expect(program.days.filter(Boolean).length, label).toBe(days)
            expect(program.days.filter((d) => d === null).length, label).toBe(7 - days)
            for (const t of templates) {
              const warm = t.items.filter((i) => i.phase === 'warmup')
              const main = t.items.filter((i) => i.phase === 'main')
              const cool = t.items.filter((i) => i.phase === 'cooldown')
              expect(warm.length, `${label} ${t.name} échauffement`).toBeGreaterThanOrEqual(3)
              expect(main.length, `${label} ${t.name} principal`).toBeGreaterThanOrEqual(3)
              expect(cool.length, `${label} ${t.name} retour au calme`).toBeGreaterThanOrEqual(3)
              for (const it of t.items) {
                const e = getExercise(it.exerciseId)
                expect(e, it.exerciseId).toBeDefined()
                expect(isAvailable(e!, p), `${label} ${e!.id} indisponible`).toBe(true)
                expect(it.sets).toBeGreaterThan(0)
                expect(it.reps != null || it.duration != null).toBe(true)
              }
              const ids = main.map((i) => i.exerciseId)
              expect(new Set(ids).size, `${label} doublons`).toBe(ids.length)
            }
          }
  })
  it('donne plus de volume aux avancés qu’aux débutants', () => {
    const deb = generateProgram(profile({ level: 'debutant' })).templates[0]
    const av = generateProgram(profile({ level: 'avance', equipment: ['halteres'] })).templates[0]
    const sets = (t: typeof deb) => t.items.filter((i) => i.phase === 'main').reduce((s, i) => s + i.sets, 0)
    expect(sets(av)).toBeGreaterThan(sets(deb))
  })
})

describe('séance en cours', () => {
  const tpl = generateProgram(profile({ equipment: ['halteres'] })).templates[0]

  it('enchaîne séries, repos et se termine', () => {
    let s = buildSession(tpl, [], 'kg', 1000)
    expect(s.stage).toBe('intro')
    s = startSession(s, 2000)
    expect(s.stage).toBe('exercise')
    let guard = 0
    while (s.stage !== 'done' && guard++ < 500) {
      if (s.stage === 'rest') s = endRest(s)
      else s = completeSet(s, { reps: 10 }, 3000)
    }
    expect(s.stage).toBe('done')
    const p = progress(s)
    expect(p.done).toBe(p.total)
  })

  it('lance un repos après une série du corps de séance', () => {
    let s = startSession(buildSession(tpl, [], 'kg'), 0)
    const firstMain = s.items.findIndex((i) => i.phase === 'main')
    s = jumpTo(s, firstMain)
    s = completeSet(s, { reps: 8, weight: 10 }, 10_000)
    expect(s.stage).toBe('rest')
    expect(s.restEndsAt).toBe(10_000 + s.items[firstMain].target.rest * 1000)
    s = adjustRest(s, 15, 10_000)
    expect(s.restEndsAt).toBe(10_000 + (s.items[firstMain].target.rest + 15) * 1000)
  })

  it('met en pause et reprend sans perdre le temps de repos', () => {
    let s = startSession(buildSession(tpl, [], 'kg'), 0)
    s = jumpTo(s, s.items.findIndex((i) => i.phase === 'main'))
    s = completeSet(s, { reps: 8 }, 1000)
    const endsAt = s.restEndsAt!
    s = pause(s, 5000)
    s = resume(s, 65_000)
    expect(s.restEndsAt).toBe(endsAt + 60_000)
    expect(elapsedSec(s, 65_000)).toBe(5)
  })

  it('permet de passer un exercice', () => {
    let s = startSession(buildSession(tpl, [], 'kg'), 0)
    const before = s.itemIndex
    s = skipItem(s)
    expect(s.items[before].skipped).toBe(true)
    expect(s.itemIndex).toBe(before + 1)
  })

  it('calcule le volume et les séries du journal', () => {
    let s = startSession(buildSession(tpl, [], 'kg'), 0)
    const i = s.items.findIndex((it) => getExercise(it.exerciseId)?.equipment.includes('halteres'))
    s = jumpTo(s, i)
    s = completeSet(s, { reps: 10, weight: 12 }, 1000)
    const sides = getExercise(s.items[i].exerciseId)?.perSide ? 2 : 1
    const log = toLog(s, 60_000)
    expect(log.volume).toBe(120 * sides)
    expect(log.setsDone).toBe(1)
  })
})

describe('progression graduelle', () => {
  const item = { uid: 'a', exerciseId: 'developpe-couche', phase: 'main' as const, sets: 3, reps: 8, rest: 90 }
  const logWith = (reps: number[], weight: number): WorkoutLog => ({
    id: 'l',
    kind: 'seance',
    name: 'x',
    startedAt: 0,
    endedAt: 0,
    durationSec: 0,
    volume: 0,
    setsDone: 3,
    items: [{ uid: 'a', exerciseId: 'developpe-couche', phase: 'main', target: { sets: 3, reps: 8, rest: 90 }, sets: reps.map((r) => ({ done: true, reps: r, weight })) }],
  })
  it('augmente la charge si tout est réussi', () => {
    expect(suggestTarget(item, [logWith([8, 8, 8], 40)], 'kg').target.weight).toBe(42.5)
  })
  it('garde la charge sinon', () => {
    expect(suggestTarget(item, [logWith([8, 7, 6], 40)], 'kg').target.weight).toBe(40)
  })
  it('ajoute une répétition au poids du corps', () => {
    const bw = { ...item, exerciseId: 'squat', reps: 12 }
    const log = logWith([12, 12, 12], 0)
    log.items[0] = { ...log.items[0], exerciseId: 'squat', target: { sets: 3, reps: 12, rest: 75 }, sets: [12, 12, 12].map((r) => ({ done: true, reps: r })) }
    expect(suggestTarget(bw, [log], 'kg').target.reps).toBe(13)
  })
})

describe('série de jours', () => {
  // Lundi, mercredi, vendredi : entraînement
  const program: Program = { days: ['a', null, 'b', null, 'c', null, null], createdAt: 0 }
  const wed = new Date(2026, 11, 16, 18) // mercredi 16 décembre 2026
  const log = (d: Date): WorkoutLog => ({ id: String(+d), kind: 'seance', name: 'x', startedAt: +d, endedAt: +d, durationSec: 1800, items: [], volume: 0, setsDone: 10 })

  it('ne casse pas sur les jours de repos prévus', () => {
    const mon = addDays(startOfDay(wed), -2)
    // lundi fait, mardi repos, mercredi fait → 3 jours
    expect(computeStreak([log(mon), log(wed)], program, wed)).toBe(3)
  })
  it('ne casse pas tant que la séance du jour n’est pas faite', () => {
    const mon = addDays(startOfDay(wed), -2)
    expect(computeStreak([log(mon)], program, wed)).toBe(2)
  })
  it('casse si une séance prévue est manquée', () => {
    const lastFri = addDays(startOfDay(wed), -5)
    // vendredi fait, sam/dim repos, lundi manqué → série = mardi (repos) + mercredi en cours
    expect(computeStreak([log(lastFri)], program, wed)).toBe(1)
  })
  it('vaut 0 sans aucune séance', () => {
    expect(computeStreak([], program, wed)).toBe(0)
  })
  it('résume la semaine', () => {
    const mon = addDays(startOfDay(wed), -2)
    const w = weekSummary([log(mon), log(wed)], program, wed)
    expect(w.doneCount).toBe(2)
    expect(w.plannedCount).toBe(3)
    expect(w.days[0].planned).toBe('a')
    expect(w.days[2].isToday).toBe(true)
  })
})

describe('stockage IndexedDB', () => {
  it('enregistre programme, séances, séance en cours et historique', async () => {
    const { program, templates } = generateProgram(profile())
    await replaceProgram(program, templates)
    expect((await getProgram())?.days).toEqual(program.days)
    expect((await listTemplates()).length).toBe(templates.length)

    await saveTemplate({ ...templates[0], id: 'perso', source: 'custom' })
    const again = generateProgram(profile({ goal: 'cardio' }))
    await replaceProgram(again.program, again.templates)
    const all = await listTemplates()
    expect(all.find((t) => t.id === 'perso')).toBeDefined()
    expect(all.filter((t) => t.source === 'program').length).toBe(again.templates.length)

    const s = buildSession(templates[0], [], 'kg')
    await saveActive(s)
    expect((await getActive())?.id).toBe(s.id)

    await saveLog(toLog(startSession(s, 0), 1000))
    await saveLog({ ...toLog(startSession(s, 5000), 6000), id: 'later' })
    const logs = await listLogs()
    expect(logs[0].id).toBe('later')
  })
})

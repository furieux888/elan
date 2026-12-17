import { CalendarCheck, ChevronRight, Clock, Dumbbell, Play, RotateCcw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, cx, SafetyNote, Tag } from '../components/ui'
import { LevelBar, useMotivation } from '../components/rewards'
import { useStartWorkout } from '../components/workout'
import { getExercise } from '../data/exercises'
import { getActive, listLogs, listTemplates } from '../lib/db'
import { estimateSeconds } from '../lib/generator'
import { activeChallenges, challengeDay, challengeTarget, dayStatus, getChallenge, targetLabel } from '../lib/motivation'
import { useDb } from '../lib/hooks'
import { MUSCLES, WEEKDAYS, WEEKDAYS_SHORT } from '../lib/labels'
import { progress } from '../lib/session'
import { computeStreak, nextPlanned, plannedFor, weekSummary } from '../lib/stats'
import { fmtDate, fmtDuration, fmtNumber, plural, sameDay, toDisplayWeight, weekdayIndex } from '../lib/util'
import { useApp } from '../store/AppContext'
import type { Muscle, WorkoutTemplate } from '../types'

function greeting(): string {
  const h = new Date().getHours()
  if (h < 5) return 'Bonsoir'
  if (h < 12) return 'Bonjour'
  if (h < 18) return 'Salut'
  return 'Bonsoir'
}

function templateMuscles(t: WorkoutTemplate): Muscle[] {
  const set = new Set<Muscle>()
  t.items
    .filter((i) => i.phase === 'main')
    .forEach((i) => getExercise(i.exerciseId)?.muscles.slice(0, 1).forEach((m) => set.add(m)))
  return [...set].slice(0, 4)
}

function SessionCard({ t, label, onStart, secondary }: { t: WorkoutTemplate; label: string; onStart: () => void; secondary?: boolean }) {
  const nav = useNavigate()
  const main = t.items.filter((i) => i.phase === 'main').length
  return (
    <div className={cx('overflow-hidden rounded-[28px]', secondary ? 'bg-surface' : 'bg-energy text-on-primary')}>
      <div className="p-5">
        <div className={cx('text-sm font-bold uppercase tracking-wider', secondary ? 'text-muted' : 'opacity-80')}>{label}</div>
        <button type="button" onClick={() => nav(`/seances/${t.id}`)} className="mt-1 block text-left text-3xl leading-tight font-black tracking-tight">
          {t.name}
        </button>
        <div className={cx('mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold', secondary ? 'text-muted' : 'opacity-90')}>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-4" /> ≈ {fmtDuration(estimateSeconds(t.items))}
          </span>
          <span className="inline-flex items-center gap-1">
            <Dumbbell className="size-4" /> {plural(main, 'exercice', 'exercices')}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {templateMuscles(t).map((m) => (
            <span key={m} className={cx('rounded-full px-2.5 py-1 text-xs font-bold', secondary ? 'bg-surface-2' : 'bg-black/15')}>
              {MUSCLES[m]}
            </span>
          ))}
        </div>
        <Button
          size="xl"
          block
          onClick={onStart}
          className="mt-5"
          variant={secondary ? 'primary' : 'inverse'}
        >
          <Play className="size-6 fill-current" /> Commencer
        </Button>
      </div>
    </div>
  )
}

export function Home() {
  const { profile, program, settings } = useApp()
  const nav = useNavigate()
  const { start, dialog } = useStartWorkout()
  const m = useMotivation()
  const data = useDb(async () => {
    const [logs, templates, active] = await Promise.all([listLogs(), listTemplates(), getActive()])
    return { logs, templates, active }
  })
  if (!data || !profile) return null
  const { logs, templates, active } = data
  const today = new Date()
  const tplById = (id: string | null) => templates.find((t) => t.id === id)
  const todayTpl = tplById(plannedFor(program, today))
  const doneToday = logs.some((l) => sameDay(l.startedAt, today))
  const next = nextPlanned(program, today)
  const nextTpl = next ? tplById(next.templateId) : undefined
  const streak = computeStreak(logs, program, today)
  const week = weekSummary(logs, program, today)
  const activeProgress = active ? progress(active) : null

  return (
    <div className="px-4 pt-safe">
      <header className="animate-fade-up pt-6 pb-4">
        <p className="text-sm font-semibold text-muted">{fmtDate(Date.now())}</p>
        <h1 className="text-3xl font-black tracking-tight">
          {greeting()} {profile.name} 👋
        </h1>
      </header>

      <div className="stagger space-y-4">
        {active && (
          <Card className="border-2 border-primary">
            <div className="flex items-center gap-3">
              <div className="flex size-12 items-center justify-center rounded-full bg-primary/15 text-2xl">⏸️</div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-primary-ink">Séance en cours</div>
                <div className="truncate text-lg font-extrabold">{active.name}</div>
                {activeProgress && activeProgress.done > 0 && (
                  <div className="text-sm text-muted">
                    {activeProgress.done} / {activeProgress.total} séries faites
                  </div>
                )}
              </div>
            </div>
            <Button block className="mt-3" onClick={() => nav('/entrainement')}>
              <RotateCcw className="size-5" /> Reprendre
            </Button>
          </Card>
        )}

        {todayTpl && !doneToday && <SessionCard t={todayTpl} label="Séance du jour" onStart={() => start(todayTpl)} />}

        {todayTpl && doneToday && (
          <Card className="text-center">
            <div className="animate-pop text-5xl">🏆</div>
            <h2 className="mt-2 text-2xl font-black">Séance du jour faite !</h2>
            <p className="text-muted">Bravo {profile.name}. Hydrate-toi et récupère bien.</p>
            <Button variant="secondary" className="mt-4" onClick={() => start(todayTpl)}>
              <RotateCcw className="size-5" /> Refaire « {todayTpl.name} »
            </Button>
          </Card>
        )}

        {!todayTpl && (
          <>
            <Card>
              <div className="flex items-center gap-4">
                <div className="text-5xl">{doneToday ? '🏆' : '😌'}</div>
                <div>
                  <h2 className="text-2xl font-black">{doneToday ? 'Bonus réalisé !' : 'Jour de repos'}</h2>
                  <p className="text-muted">
                    {doneToday
                      ? 'Séance faite un jour de repos. Pense à bien récupérer.'
                      : 'Le repos fait partie de l’entraînement : tes muscles se renforcent maintenant. Ta série continue.'}
                  </p>
                </div>
              </div>
            </Card>
            {nextTpl && next && (
              <SessionCard
                t={nextTpl}
                secondary
                label={`Prochaine séance : ${WEEKDAYS[weekdayIndex(next.date)].toLowerCase()}`}
                onStart={() => start(nextTpl)}
              />
            )}
          </>
        )}

        {m &&
          activeChallenges(m.challenges).map((c) => {
            const def = getChallenge(c.id)
            const day = challengeDay(c)
            const st = dayStatus(c, day)
            if (!def || st !== 'today') return null
            return (
              <button
                key={c.id + c.startedAt}
                type="button"
                onClick={() => nav(`/defis/${c.id}`)}
                className="flex w-full items-center gap-3 rounded-3xl border-2 border-dashed border-primary bg-surface p-4 text-left transition active:scale-[0.98]"
              >
                <span className="text-3xl" aria-hidden>
                  {def.emoji}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-bold tracking-wider text-primary-ink uppercase">Défi du jour · jour {day}/30</span>
                  <span className="block text-lg font-extrabold">
                    {targetLabel(def, challengeTarget(def, day, c.level))}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted" />
              </button>
            )
          })}

        <div className="grid grid-cols-2 gap-3">
          <Card>
            <div className="text-4xl">
              <span className={cx(streak > 0 && 'animate-flame')}>🔥</span>
            </div>
            <div className="mt-1 text-4xl font-black tabular-nums">{streak}</div>
            <div className="text-sm font-semibold text-muted">jour{streak > 1 ? 's' : ''} de suite</div>
            <div className="mt-1 text-xs text-muted">Les repos prévus comptent.</div>
          </Card>
          <Card>
            <div className="text-4xl">🎯</div>
            <div className="mt-1 text-4xl font-black tabular-nums">
              {week.doneCount}
              <span className="text-xl text-muted">/{week.plannedCount}</span>
            </div>
            <div className="text-sm font-semibold text-muted">séances cette semaine</div>
          </Card>
        </div>

        {m && (
          <Card onClick={() => nav('/recompenses')} className="text-left">
            <LevelBar level={m.level} compact />
            <div className="mt-3 flex items-center justify-between text-sm font-bold">
              <span>
                🏅 {m.badges.size} badge{m.badges.size > 1 ? 's' : ''} · 🎯 défis de 30 jours
              </span>
              <ChevronRight className="size-5 text-muted" />
            </div>
          </Card>
        )}

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-extrabold">Ma semaine</h2>
            <CalendarCheck className="size-5 text-muted" />
          </div>
          <ol className="flex justify-between gap-1">
            {week.days.map((d, i) => {
              const missed = d.planned && !d.done && d.isPast
              return (
                <li key={i} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className={cx('text-xs font-bold', d.isToday ? 'text-primary-ink' : 'text-muted')}>{WEEKDAYS_SHORT[i]}</span>
                  <span
                    aria-label={`${WEEKDAYS[i]} : ${d.done ? 'séance faite' : d.planned ? (missed ? 'séance manquée' : 'séance prévue') : 'repos'}`}
                    className={cx(
                      'flex size-10 items-center justify-center rounded-full text-sm font-black',
                      d.done && 'bg-energy text-on-primary',
                      !d.done && d.planned && !missed && 'border-2 border-dashed border-primary text-primary-ink',
                      missed && 'bg-surface-2 text-muted line-through',
                      !d.done && !d.planned && 'bg-surface-2 text-muted',
                      d.isToday && 'ring-2 ring-fg ring-offset-2 ring-offset-surface',
                    )}
                  >
                    {d.done ? '✓' : d.planned ? '•' : 'z'}
                  </span>
                </li>
              )
            })}
          </ol>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-surface-2 p-2">
              <div className="text-xl font-black tabular-nums">{week.minutes}</div>
              <div className="text-xs text-muted">minutes</div>
            </div>
            <div className="rounded-2xl bg-surface-2 p-2">
              <div className="text-xl font-black tabular-nums">{week.sets}</div>
              <div className="text-xs text-muted">séries</div>
            </div>
            <div className="rounded-2xl bg-surface-2 p-2">
              <div className="text-xl font-black tabular-nums">{fmtNumber(Math.round(toDisplayWeight(week.volume, settings.unit)))}</div>
              <div className="text-xs text-muted">{settings.unit} soulevés</div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <span className="size-3 rounded-full bg-energy" /> Fait
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-3 rounded-full border-2 border-dashed border-primary" /> Prévu
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-3 rounded-full bg-surface-2" /> Repos
            </span>
          </div>
        </Card>

        {logs.length === 0 && (
          <Card>
            <Tag className="bg-primary/15 text-primary-ink">Conseil</Tag>
            <p className="mt-2">
              Chaque séance commence par un <strong>échauffement</strong> et finit par un <strong>retour au calme</strong>. Ne les saute pas : ils protègent tes
              articulations.
            </p>
          </Card>
        )}

        <SafetyNote compact />
      </div>
      {dialog}
    </div>
  )
}

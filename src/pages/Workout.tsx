import { Check, CircleAlert, Info, ListOrdered, Pause, Play, SkipForward, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, cx, Dialog, EmptyState, IconButton, ProgressRing, SafetyNote, Sheet, Stepper, Tag } from '../components/ui'
import { ExerciseIcon, PhaseList, targetText } from '../components/workout'
import { getExercise, isWeighted, weightStep } from '../data/exercises'
import { clearActive, getActive, saveActive, saveLog } from '../lib/db'
import { estimateSeconds } from '../lib/generator'
import { useNow, useWakeLock } from '../lib/hooks'
import { MUSCLES, PHASES } from '../lib/labels'
import {
  adjustRest,
  completeSet,
  elapsedSec,
  endRest,
  hasDoneSets,
  jumpTo,
  pause,
  progress,
  resume,
  skipItem,
  startSession,
  startWork,
  toLog,
  workSeconds,
} from '../lib/session'
import { signal, unlockAudio } from '../lib/sound'
import { fmtClock, fmtDuration, fromDisplayWeight, plural, toDisplayWeight } from '../lib/util'
import { ExerciseInfo } from './ExerciseDetail'
import { useApp } from '../store/AppContext'
import type { ActiveSession } from '../types'

function enterFullscreen() {
  try {
    if (window.matchMedia('(display-mode: standalone)').matches) return
    const el = document.documentElement
    if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {})
  } catch {
    /* non disponible */
  }
}
function exitFullscreen() {
  try {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  } catch {
    /* non disponible */
  }
}

export function Workout() {
  const nav = useNavigate()
  const { settings, profile } = useApp()
  const [s, setS] = useState<ActiveSession | null | undefined>(undefined)
  const [dialog, setDialog] = useState<null | 'quit' | 'abandon' | 'pain'>(null)
  const [sheet, setSheet] = useState<null | 'list' | 'info'>(null)
  const finishing = useRef(false)

  useEffect(() => {
    getActive().then((a) => setS(a ?? null))
  }, [])

  const apply = useCallback((fn: (cur: ActiveSession) => ActiveSession) => {
    setS((cur) => {
      if (!cur) return cur
      const next = fn(cur)
      void saveActive(next)
      return next
    })
  }, [])

  const running = !!s && s.stage !== 'intro' && !s.paused
  const now = useNow(!!s && s.stage !== 'intro', 200)
  useWakeLock(!!s && s.stage !== 'intro')

  // ── Saisie de la série en cours ──
  const item = s?.items[s.itemIndex]
  const ex = item ? getExercise(item.exerciseId) : undefined
  const weighted = !!ex && isWeighted(ex)
  const [reps, setReps] = useState(0)
  const [weight, setWeight] = useState(0)
  const posKey = s ? `${s.itemIndex}-${s.setIndex}` : ''
  useEffect(() => {
    if (!s || !item) return
    const prev = [...item.sets.slice(0, s.setIndex)].reverse().find((x) => x.done)
    setReps(prev?.reps ?? item.target.reps ?? 10)
    setWeight(toDisplayWeight(prev?.weight ?? item.target.weight ?? 0, settings.unit))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posKey, s?.id])

  // ── Fin de séance ──
  const finish = useCallback(
    async (cur: ActiveSession) => {
      if (finishing.current) return
      finishing.current = true
      const log = toLog(cur)
      await saveLog(log)
      await clearActive()
      signal('finish', settings)
      exitFullscreen()
      nav(`/bravo/${log.id}`, { replace: true })
    },
    [nav, settings],
  )

  useEffect(() => {
    if (s?.stage === 'done') void finish(s)
  }, [s, finish])

  // ── Chronos : bips, fin du repos, fin d'un effort en durée ──
  const lastBeep = useRef<string>('')
  const beepOnce = (key: string, kind: 'tick' | 'end' | 'switch') => {
    if (lastBeep.current === key) return
    lastBeep.current = key
    signal(kind, settings)
  }

  const ref = s?.paused && s.pausedAt ? s.pausedAt : now
  const restRemaining = s?.restEndsAt != null ? Math.max(0, (s.restEndsAt - ref) / 1000) : 0
  const workTotal = s && s.stage === 'exercise' && ex?.mode === 'time' ? workSeconds(s) : 0
  const workRemaining = s?.workEndsAt != null ? Math.max(0, (s.workEndsAt - ref) / 1000) : workTotal

  useEffect(() => {
    if (!s || !running) return
    if (s.stage === 'rest' && s.restEndsAt != null) {
      const left = Math.ceil(restRemaining)
      if (restRemaining <= 0) {
        if (now - s.restEndsAt < 5000) beepOnce(`rest-end-${s.restEndsAt}`, 'end')
        const endsAt = s.restEndsAt
        apply((cur) => (cur.restEndsAt === endsAt && cur.stage === 'rest' ? endRest(cur) : cur))
      } else if (left <= 3) beepOnce(`rest-${s.restEndsAt}-${left}`, 'tick')
    }
    if (s.stage === 'exercise' && s.workEndsAt != null && ex) {
      const left = Math.ceil(workRemaining)
      if (workRemaining <= 0) {
        if (now - s.workEndsAt < 5000) beepOnce(`work-end-${s.workEndsAt}`, 'end')
        const dur = item?.target.duration
        const endsAt = s.workEndsAt
        apply((cur) => (cur.workEndsAt === endsAt ? completeSet(cur, { duration: dur }) : cur))
      } else if (ex.perSide && Math.abs(workRemaining - workTotal / 2) < 0.4 && workRemaining < workTotal - 1) {
        beepOnce(`work-switch-${s.workEndsAt}`, 'switch')
      } else if (left <= 3) beepOnce(`work-${s.workEndsAt}-${left}`, 'tick')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, running])

  if (s === undefined) return null
  if (s === null) {
    return (
      <div className="pt-safe mx-auto max-w-lg px-4">
        <EmptyState emoji="🏁" title="Aucune séance en cours">
          <p>Lance une séance depuis l’accueil ou l’onglet Séances.</p>
          <Button className="mt-5" onClick={() => nav('/', { replace: true })}>
            Retour à l’accueil
          </Button>
        </EmptyState>
      </div>
    )
  }

  const prog = progress(s)
  const pct = prog.total ? prog.done / prog.total : 0
  const elapsed = elapsedSec(s, now)

  // ─────────── Écran d'introduction ───────────
  if (s.stage === 'intro') {
    const main = s.items.filter((i) => i.phase === 'main').length
    return (
      <div className="pt-safe mx-auto flex min-h-dvh max-w-lg flex-col">
        <div className="flex items-center justify-between px-4 pt-3">
          <IconButton label="Fermer" onClick={() => setDialog('quit')}>
            <X className="size-6" />
          </IconButton>
        </div>
        <div className="animate-fade-up flex-1 space-y-5 px-4 pt-2 pb-6">
          <div>
            <Tag className="bg-primary/15 text-primary-ink">À toi de jouer</Tag>
            <h1 className="mt-2 text-4xl font-black tracking-tight">{s.name}</h1>
            <p className="mt-1 text-muted">
              ≈ {fmtDuration(estimateSeconds(s.items.map((i) => ({ exerciseId: i.exerciseId, ...i.target }))))} · {plural(main, 'exercice', 'exercices')} · échauffement et retour au calme inclus
            </p>
          </div>
          <SafetyNote />
          <PhaseList items={s.items.map((i) => ({ uid: i.uid, exerciseId: i.exerciseId, phase: i.phase, ...i.target }))} />
        </div>
        <div className="pb-safe sticky bottom-0 bg-bg/95 px-4 pt-2 pb-4 backdrop-blur">
          <Button
            size="xl"
            block
            className="animate-pulse-soft"
            onClick={() => {
              unlockAudio()
              enterFullscreen()
              apply((cur) => startSession(cur))
            }}
          >
            <Play className="size-6 fill-current" /> C’est parti !
          </Button>
        </div>
        {renderDialogs()}
      </div>
    )
  }

  if (!item || !ex) return null
  const phase = PHASES[item.phase]
  const mainItems = s.items.filter((i) => i.phase === item.phase)
  const posInPhase = mainItems.indexOf(item) + 1

  function completeCurrent() {
    unlockAudio()
    if (!s || !item || !ex) return
    if (ex.mode === 'time') {
      let duration = item.target.duration
      if (s.workEndsAt != null) {
        const sides = ex.perSide ? 2 : 1
        duration = Math.max(1, Math.round((workTotal - workRemaining) / sides))
      }
      apply((cur) => completeSet(cur, { duration }))
    } else {
      const w = weighted && weight > 0 ? fromDisplayWeight(weight, settings.unit) : undefined
      apply((cur) => completeSet(cur, { reps, weight: w }))
    }
  }

  function renderDialogs() {
    if (!s) return null
    const canSave = hasDoneSets(s)
    return (
      <>
        <Dialog
          open={dialog === 'quit'}
          onClose={() => setDialog(null)}
          title="Quitter la séance ?"
          actions={[
            { label: 'Continuer la séance', variant: 'primary', onClick: () => setDialog(null) },
            {
              label: 'Reprendre plus tard',
              onClick: () => {
                exitFullscreen()
                nav('/', { replace: true })
              },
            },
            ...(canSave ? [{ label: 'Terminer et enregistrer', onClick: () => void finish(s) }] : []),
            { label: 'Abandonner la séance', variant: 'ghost' as const, onClick: () => setDialog('abandon') },
          ]}
        >
          Ta progression est sauvegardée sur ton téléphone : tu peux revenir plus tard et reprendre là où tu en étais.
        </Dialog>
        <Dialog
          open={dialog === 'abandon'}
          onClose={() => setDialog(null)}
          icon="🗑️"
          title="Abandonner sans enregistrer ?"
          actions={[
            {
              label: 'Oui, abandonner',
              variant: 'danger',
              onClick: async () => {
                await clearActive()
                exitFullscreen()
                nav('/', { replace: true })
              },
            },
            { label: 'Non, revenir', onClick: () => setDialog(null) },
          ]}
        >
          Les séries de cette séance ne seront pas gardées dans ton historique.
        </Dialog>
        <Dialog
          open={dialog === 'pain'}
          onClose={() => setDialog(null)}
          icon="🛑"
          title="Tu as mal ? Arrête-toi."
          actions={[
            ...(canSave ? [{ label: 'Terminer la séance ici', variant: 'primary' as const, onClick: () => void finish(s) }] : []),
            ...(s.stage === 'exercise' || s.stage === 'rest'
              ? [
                  {
                    label: 'Passer cet exercice',
                    onClick: () => {
                      apply(skipItem)
                      setDialog(null)
                    },
                  },
                ]
              : []),
            { label: 'Fausse alerte, je continue', variant: 'ghost' as const, onClick: () => setDialog(null) },
          ]}
        >
          <p>Une douleur vive, articulaire ou qui augmente n’est pas normale : ne force pas. Une simple sensation de brûlure musculaire, elle, est habituelle.</p>
          <p className="mt-2">
            En cas de douleur dans la poitrine, de malaise ou de difficulté à respirer, <strong>appelle le 15 ou le 112</strong>. Si la douleur persiste, consulte un
            médecin ou un kinésithérapeute.
          </p>
        </Dialog>
      </>
    )
  }

  const nextItem = s.stage === 'rest' ? s.items[s.itemIndex] : undefined
  const nextEx = nextItem ? getExercise(nextItem.exerciseId) : undefined
  const sideLabel = ex.perSide && ex.mode === 'time' && s.workEndsAt != null ? (workRemaining > workTotal / 2 ? 'Côté 1' : 'Côté 2 : change de côté') : null

  return (
    <div className="pt-safe mx-auto flex min-h-dvh max-w-lg flex-col">
      {/* Barre du haut */}
      <div className="flex items-center gap-2 px-3 pt-3">
        <IconButton label="Quitter la séance" onClick={() => setDialog('quit')}>
          <X className="size-6" />
        </IconButton>
        <div className="flex-1 text-center">
          <div className="text-xs font-bold text-muted uppercase">Durée</div>
          <div className="text-xl font-black tabular-nums" aria-live="off">
            {fmtClock(elapsed)}
          </div>
        </div>
        <IconButton label="Douleur ?" onClick={() => setDialog('pain')} className="text-red-600 dark:text-red-400">
          <CircleAlert className="size-6" />
        </IconButton>
        <IconButton label="Liste des exercices" onClick={() => setSheet('list')}>
          <ListOrdered className="size-6" />
        </IconButton>
        <IconButton label="Mettre en pause" onClick={() => apply((cur) => pause(cur))}>
          <Pause className="size-6 fill-current" />
        </IconButton>
      </div>
      <div className="mx-4 mt-3 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Progression de la séance">
        <div className="bg-energy h-full rounded-full transition-all duration-500" style={{ width: `${pct * 100}%` }} />
      </div>

      {/* ─────────── Repos ─────────── */}
      {s.stage === 'rest' && (
        <div key={`rest-${s.restEndsAt}`} className="animate-fade-in flex flex-1 flex-col px-4 pt-6">
          <div className="flex flex-1 flex-col items-center">
            <ProgressRing value={s.restTotal ? restRemaining / s.restTotal : 0} color="#38bdf8">
              <div className="text-lg font-bold text-muted">Repos</div>
              <div className="text-7xl font-black tabular-nums" aria-live="polite">
                {Math.ceil(restRemaining)}
              </div>
              <div className="text-sm font-semibold text-muted">secondes</div>
            </ProgressRing>
            <div className="mt-6 flex w-full gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => apply((cur) => adjustRest(cur, -15))}>
                −15 s
              </Button>
              <Button variant="secondary" className="flex-1" onClick={() => apply((cur) => adjustRest(cur, 15))}>
                +15 s
              </Button>
            </div>
            {nextEx && nextItem && (
              <div className="mt-6 flex w-full items-center gap-3 rounded-3xl bg-surface p-4">
                <ExerciseIcon e={nextEx} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-muted uppercase">À suivre</div>
                  <div className="truncate text-lg font-extrabold">{nextEx.name}</div>
                  <div className="text-sm text-muted">
                    Série {s.setIndex + 1} sur {nextItem.sets.length} · {targetText({ ...nextItem.target, sets: 1 }, nextEx, settings.unit)}
                  </div>
                </div>
              </div>
            )}
            <p className="mt-4 text-center text-sm text-muted">Respire profondément. Bois une gorgée d’eau.</p>
          </div>
          <div className="pb-safe sticky bottom-0 pt-3 pb-4">
            <Button size="xl" block onClick={() => apply(endRest)}>
              <SkipForward className="size-6" /> Passer le repos
            </Button>
          </div>
        </div>
      )}

      {/* ─────────── Exercice ─────────── */}
      {s.stage === 'exercise' && (
        <div key={`ex-${posKey}`} className="animate-fade-up flex flex-1 flex-col px-4 pt-4">
          <div className="flex-1 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <Tag className={phase.className}>{phase.label}</Tag>
              <span className="text-sm font-semibold text-muted">
                {posInPhase} / {mainItems.length}
              </span>
            </div>
            <div>
              <h1 className="text-3xl leading-tight font-black tracking-tight">{ex.name}</h1>
              <p className="mt-1 text-muted">{ex.muscles.slice(0, 3).map((m) => MUSCLES[m]).join(' · ')}</p>
            </div>
            <div className="flex items-center gap-2">
              {item.sets.length > 1 && (
                <div className="flex gap-1.5" aria-label={`Série ${s.setIndex + 1} sur ${item.sets.length}`}>
                  {item.sets.map((st, j) => (
                    <span
                      key={j}
                      className={cx(
                        'flex size-9 items-center justify-center rounded-full text-sm font-black',
                        st.done ? 'bg-energy text-on-primary' : j === s.setIndex ? 'border-2 border-primary text-primary-ink' : 'bg-surface-2 text-muted',
                      )}
                    >
                      {st.done ? <Check className="size-4" strokeWidth={3} /> : j + 1}
                    </span>
                  ))}
                </div>
              )}
              <button type="button" onClick={() => setSheet('info')} className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface-2 px-4 text-sm font-bold">
                <Info className="size-4" /> Consignes
              </button>
            </div>
            {item.hint && <p className="rounded-2xl bg-primary/10 p-3 text-sm leading-relaxed">💡 {item.hint}</p>}

            {ex.mode === 'time' ? (
              <div className="flex flex-col items-center pt-2">
                <ProgressRing value={workTotal ? workRemaining / workTotal : 0} size={220}>
                  <div className="text-6xl font-black tabular-nums" aria-live="polite">
                    {fmtClock(Math.ceil(workRemaining))}
                  </div>
                  <div className="mt-1 text-sm font-bold text-muted">
                    {sideLabel ?? (ex.perSide ? `${item.target.duration} s par côté` : s.workEndsAt ? 'Tiens bon !' : 'On y va ?')}
                  </div>
                </ProgressRing>
              </div>
            ) : (
              <div className="space-y-3">
                <Stepper label={`Répétitions${ex.perSide ? ' par côté' : ''} · objectif ${item.target.reps ?? '–'}`} value={reps} onChange={setReps} max={200} />
                {weighted && (
                  <Stepper
                    label="Charge"
                    value={weight}
                    onChange={setWeight}
                    step={settings.unit === 'kg' ? weightStep(ex) : weightStep(ex) >= 2.5 ? 5 : 2.5}
                    max={1000}
                    suffix={settings.unit}
                    decimals={1}
                  />
                )}
              </div>
            )}
          </div>

          <div className="pb-safe sticky bottom-0 space-y-2 bg-bg pt-3 pb-4">
            {ex.mode === 'time' && s.workEndsAt == null ? (
              <>
                <Button
                  size="xl"
                  block
                  onClick={() => {
                    unlockAudio()
                    apply((cur) => startWork(cur))
                  }}
                >
                  <Play className="size-6 fill-current" /> Démarrer le chrono
                </Button>
                <Button variant="ghost" size="md" block onClick={completeCurrent}>
                  Déjà fait, valider
                </Button>
              </>
            ) : (
              <Button size="xl" block onClick={completeCurrent}>
                <Check className="size-7" strokeWidth={3} /> {ex.mode === 'time' ? 'Terminé' : 'Série terminée'}
              </Button>
            )}
            {!(ex.mode === 'time' && s.workEndsAt == null) && (
              <Button variant="ghost" size="md" block onClick={() => apply(skipItem)}>
                <SkipForward className="size-5" /> Passer l’exercice
              </Button>
            )}
          </div>
        </div>
      )}

      {/* ─────────── Pause ─────────── */}
      {s.paused && (
        <div className="animate-fade-in fixed inset-0 z-40 flex flex-col items-center justify-center bg-bg px-6 text-center" role="dialog" aria-modal="true" aria-label="Séance en pause">
          <div className="text-6xl">⏸️</div>
          <h2 className="mt-4 text-4xl font-black">En pause</h2>
          <p className="mt-2 text-muted">Les chronos sont arrêtés. Prends ton temps{profile ? `, ${profile.name}` : ''}.</p>
          <Button
            size="xl"
            className="mt-8 w-full max-w-sm"
            onClick={() => {
              unlockAudio()
              apply((cur) => resume(cur))
            }}
          >
            <Play className="size-6 fill-current" /> Reprendre
          </Button>
          <Button variant="secondary" className="mt-3 w-full max-w-sm" onClick={() => setDialog('quit')}>
            Quitter ou terminer
          </Button>
        </div>
      )}

      <Sheet open={sheet === 'info'} onClose={() => setSheet(null)} title={ex.name}>
        <ExerciseInfo e={ex} />
      </Sheet>

      <Sheet open={sheet === 'list'} onClose={() => setSheet(null)} title="Exercices de la séance">
        <p className="mb-3 text-sm text-muted">Touche un exercice pour y aller directement.</p>
        <ul className="space-y-2">
          {s.items.map((it, i) => {
            const e = getExercise(it.exerciseId)
            if (!e) return null
            const done = it.sets.every((x) => x.done)
            const doneCount = it.sets.filter((x) => x.done).length
            const current = i === s.itemIndex
            return (
              <li key={it.uid}>
                <button
                  type="button"
                  disabled={done}
                  onClick={() => {
                    apply((cur) => jumpTo(cur, i))
                    setSheet(null)
                  }}
                  className={cx('flex w-full items-center gap-3 rounded-2xl p-3 text-left transition', current ? 'border-2 border-primary bg-primary/10' : 'bg-surface-2', done && 'opacity-60')}
                >
                  <ExerciseIcon e={e} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-bold">{e.name}</div>
                    <div className="text-xs text-muted">
                      {PHASES[it.phase].label} · {doneCount}/{it.sets.length} série{it.sets.length > 1 ? 's' : ''}
                      {it.skipped && !done ? ' · passé' : ''}
                    </div>
                  </div>
                  {done && <Check className="size-6 text-success" strokeWidth={3} />}
                </button>
              </li>
            )
          })}
        </ul>
      </Sheet>

      {renderDialogs()}
    </div>
  )
}

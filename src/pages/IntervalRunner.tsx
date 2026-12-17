import { CircleAlert, Pause, Play, SkipForward, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, cx, Dialog, EmptyState, IconButton, ProgressRing } from '../components/ui'
import { getExercise } from '../data/exercises'
import { cardioLog, pauseRun, resumeRun, runActiveSeconds, runPosition, skipSegment, type IntervalKind, type IntervalRun } from '../lib/cardio'
import { deleteValue, getValue, saveLog, setValue } from '../lib/db'
import { useNow, useWakeLock } from '../lib/hooks'
import { signal, unlockAudio } from '../lib/sound'
import { fmtClock } from '../lib/util'
import { useApp } from '../store/AppContext'

const LOOK: Record<IntervalKind, { label: string; bg: string; ring: string; tip: string }> = {
  warmup: { label: 'Échauffement', bg: 'bg-amber-500/15', ring: '#f59e0b', tip: 'Bouge doucement : marche active, cercles de bras, montées de genoux.' },
  work: { label: 'Effort !', bg: 'bg-primary/20', ring: 'var(--primary)', tip: 'À fond, mais avec une bonne technique.' },
  rest: { label: 'Récupération', bg: 'bg-sky-500/15', ring: '#38bdf8', tip: 'Respire profondément, secoue les jambes.' },
  cooldown: { label: 'Retour au calme', bg: 'bg-violet-500/15', ring: '#a78bfa', tip: 'Marche lentement, puis étire-toi doucement.' },
}

export function IntervalRunner() {
  const nav = useNavigate()
  const { settings } = useApp()
  const [run, setRun] = useState<IntervalRun | null | undefined>(undefined)
  const [dialog, setDialog] = useState<null | 'quit' | 'pain'>(null)
  const finished = useRef(false)
  const lastBeep = useRef('')

  useEffect(() => {
    getValue<IntervalRun>('interval').then((r) => setRun(r ?? null))
  }, [])

  const now = useNow(!!run && !run.pausedAt, 200)
  useWakeLock(!!run)
  const pos = run ? runPosition(run, now) : null

  const update = (r: IntervalRun) => {
    setRun(r)
    void setValue('interval', r)
  }

  const finish = async (r: IntervalRun) => {
    if (finished.current) return
    finished.current = true
    const ex = r.config.exercise ? getExercise(r.config.exercise)?.name : undefined
    const log = cardioLog({ activity: r.config.name + (ex ? ` · ${ex}` : ''), startedAt: r.startedAt, durationSec: runActiveSeconds(r, Date.now()) })
    await saveLog(log)
    await deleteValue('interval')
    signal('finish', settings)
    nav(`/bravo/${log.id}`, { replace: true })
  }

  useEffect(() => {
    if (!run || !pos || run.pausedAt) return
    if (pos.done) {
      void finish(run)
      return
    }
    const left = Math.ceil(pos.remaining)
    const key = `${pos.index}-${left}`
    if (left <= 3 && left >= 1 && lastBeep.current !== key) {
      lastBeep.current = key
      signal('tick', settings)
    }
    const startKey = `start-${pos.index}`
    if (pos.index > 0 && lastBeep.current !== startKey && pos.remaining > pos.segment!.duration - 0.5) {
      lastBeep.current = startKey
      signal('end', settings)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now])

  if (run === undefined) return null
  if (run === null || !pos) {
    return (
      <div className="pt-safe mx-auto max-w-lg px-4">
        <EmptyState emoji="⏱️" title="Aucun minuteur en cours">
          <Button className="mt-4" onClick={() => nav('/cardio?onglet=hiit', { replace: true })}>
            Configurer un minuteur
          </Button>
        </EmptyState>
      </div>
    )
  }

  const seg = pos.segment
  const look = seg ? LOOK[seg.kind] : LOOK.cooldown
  const rounds = run.config.rounds
  const next = pos.timeline[pos.index + 1]
  const exName = run.config.exercise ? getExercise(run.config.exercise)?.name : undefined

  return (
    <div className={cx('pt-safe flex min-h-dvh flex-col transition-colors duration-500', look.bg)}>
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4">
        <div className="flex items-center gap-2 pt-3">
          <IconButton label="Quitter" onClick={() => setDialog('quit')}>
            <X className="size-6" />
          </IconButton>
          <div className="flex-1 text-center">
            <div className="text-xs font-bold text-muted uppercase">{run.config.name}</div>
            <div className="text-lg font-black tabular-nums">
              {fmtClock(pos.t)} / {fmtClock(pos.total)}
            </div>
          </div>
          <IconButton label="Douleur ?" onClick={() => setDialog('pain')} className="text-red-600 dark:text-red-400">
            <CircleAlert className="size-6" />
          </IconButton>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="bg-energy h-full rounded-full transition-all" style={{ width: `${(pos.t / pos.total) * 100}%` }} />
        </div>

        <div key={pos.index} className="animate-pop flex flex-1 flex-col items-center justify-center text-center">
          <div className="text-4xl font-black tracking-tight uppercase">{look.label}</div>
          {seg && (seg.kind === 'work' || seg.kind === 'rest') && (
            <div className="mt-1 text-lg font-bold text-muted">
              Tour {seg.round} / {rounds}
            </div>
          )}
          {seg?.kind === 'work' && exName && <div className="mt-1 text-xl font-extrabold">{exName}</div>}
          <div className="mt-6">
            <ProgressRing value={seg ? pos.remaining / seg.duration : 0} color={look.ring} size={260} stroke={18}>
              <div className="text-8xl font-black tabular-nums" aria-live="polite">
                {seg && seg.duration >= 60 ? fmtClock(Math.ceil(pos.remaining)) : Math.ceil(pos.remaining)}
              </div>
            </ProgressRing>
          </div>
          <p className="mt-6 max-w-xs text-muted">{look.tip}</p>
          {next && (
            <p className="mt-3 text-sm font-bold">
              Ensuite : {LOOK[next.kind].label.replace(' !', '')} · {next.duration} s
            </p>
          )}
        </div>

        <div className="pb-safe space-y-2 pb-4">
          <Button
            size="xl"
            block
            onClick={() => {
              unlockAudio()
              update(run.pausedAt ? resumeRun(run, Date.now()) : pauseRun(run, Date.now()))
            }}
          >
            {run.pausedAt ? <Play className="size-6 fill-current" /> : <Pause className="size-6 fill-current" />}
            {run.pausedAt ? 'Reprendre' : 'Pause'}
          </Button>
          <Button variant="ghost" block size="md" onClick={() => update(skipSegment(run, Date.now()))}>
            <SkipForward className="size-5" /> Passer cette phase
          </Button>
        </div>
      </div>

      <Dialog
        open={dialog === 'quit'}
        onClose={() => setDialog(null)}
        title="Arrêter le minuteur ?"
        actions={[
          { label: 'Continuer', variant: 'primary', onClick: () => setDialog(null) },
          { label: 'Terminer et enregistrer', onClick: () => void finish(run) },
          {
            label: 'Abandonner sans enregistrer',
            variant: 'ghost',
            onClick: async () => {
              await deleteValue('interval')
              nav('/cardio?onglet=hiit', { replace: true })
            },
          },
        ]}
      />
      <Dialog
        open={dialog === 'pain'}
        onClose={() => setDialog(null)}
        icon="🛑"
        title="Tu as mal ? Arrête-toi."
        actions={[
          { label: 'Terminer ici', variant: 'primary', onClick: () => void finish(run) },
          { label: 'Fausse alerte, je continue', variant: 'ghost', onClick: () => setDialog(null) },
        ]}
      >
        <p>Une douleur vive ou qui augmente n’est pas normale : ne force pas.</p>
        <p className="mt-2">
          En cas de douleur dans la poitrine, de malaise ou de difficulté à respirer, <strong>appelle le 15 ou le 112</strong>. Si la douleur persiste, consulte un
          médecin.
        </p>
      </Dialog>
    </div>
  )
}

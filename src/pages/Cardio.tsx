import { Flag, Pause, Play, RotateCcw, Zap } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button, Chip, cx, Dialog, MiniStepper, PageHeader, SafetyNote } from '../components/ui'
import { EXERCISES } from '../data/exercises'
import {
  ACTIVITIES,
  cardioLog,
  PRESETS,
  paceText,
  stopwatchElapsed,
  totalDuration,
  type ActivityId,
  type IntervalConfig,
  type IntervalRun,
  type Stopwatch,
} from '../lib/cardio'
import { deleteValue, getValue, saveLog, setValue } from '../lib/db'
import { useDb, useNow } from '../lib/hooks'
import { unlockAudio } from '../lib/sound'
import { dayKey, fmtClock, fmtDuration } from '../lib/util'
import { useApp } from '../store/AppContext'
import { FEELINGS } from './Celebration'

type Tab = 'chrono' | 'hiit' | 'saisie'
const TABS: { id: Tab; label: string }[] = [
  { id: 'chrono', label: 'Chrono' },
  { id: 'hiit', label: 'HIIT / Tabata' },
  { id: 'saisie', label: 'Saisie' },
]

function ActivityPicker({ value, onChange }: { value: ActivityId; onChange: (a: ActivityId) => void }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" role="radiogroup" aria-label="Activité">
      {ACTIVITIES.map((a) => (
        <Chip key={a.id} active={value === a.id} onClick={() => onChange(a.id)}>
          {a.emoji} {a.label}
        </Chip>
      ))}
    </div>
  )
}

function FeelingPicker({ value, onChange }: { value?: number; onChange: (v: number) => void }) {
  return (
    <div className="flex justify-between gap-1" role="radiogroup" aria-label="Ressenti">
      {FEELINGS.map((f) => (
        <button
          key={f.v}
          type="button"
          role="radio"
          aria-checked={value === f.v}
          onClick={() => onChange(f.v)}
          className={cx('flex flex-1 flex-col items-center gap-1 rounded-2xl py-2 transition active:scale-90', value === f.v ? 'bg-primary/15 ring-2 ring-primary' : 'bg-surface-2')}
        >
          <span className="text-2xl">{f.emoji}</span>
          <span className="text-[10px] font-semibold text-muted">{f.label}</span>
        </button>
      ))}
    </div>
  )
}

function DistanceInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-bold text-muted">Distance (facultatif)</span>
      <span className="flex items-center rounded-2xl border-2 border-line bg-surface px-4 focus-within:border-primary">
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ''))}
          placeholder="0"
          aria-label="Distance en kilomètres"
          className="min-w-0 flex-1 bg-transparent py-3 text-2xl font-black outline-none placeholder:text-muted focus-visible:outline-none"
        />
        <span className="font-bold text-muted">km</span>
      </span>
    </label>
  )
}

const parseKm = (s: string) => {
  const n = parseFloat(s.replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : undefined
}

// ───────────── Chronomètre ─────────────

function ChronoTab() {
  const nav = useNavigate()
  const watch = useDb(() => getValue<Stopwatch>('stopwatch'))
  const [activity, setActivity] = useState<ActivityId>('course')
  const [finishing, setFinishing] = useState(false)
  const [reset, setReset] = useState(false)
  const [km, setKm] = useState('')
  const [feeling, setFeeling] = useState<number | undefined>()
  const running = !!watch && watch.pausedAt == null
  const now = useNow(running, 250)
  const elapsed = watch ? stopwatchElapsed(watch, now) : 0
  const act = ACTIVITIES.find((a) => a.id === (watch?.activity ?? activity))!

  const start = () => {
    unlockAudio()
    void setValue('stopwatch', { activity, startedAt: Date.now(), pausedAt: null, pausedTotal: 0 } satisfies Stopwatch)
  }
  const toggle = () => {
    if (!watch) return start()
    const t = Date.now()
    void setValue('stopwatch', watch.pausedAt ? { ...watch, pausedAt: null, pausedTotal: watch.pausedTotal + (t - watch.pausedAt) } : { ...watch, pausedAt: t })
  }
  const save = async () => {
    if (!watch) return
    const log = cardioLog({ activity: act.label, startedAt: watch.startedAt, durationSec: elapsed, distanceKm: act.distance ? parseKm(km) : undefined, feeling })
    await saveLog(log)
    await deleteValue('stopwatch')
    nav(`/bravo/${log.id}`, { replace: true })
  }

  return (
    <div className="space-y-5">
      {!watch && <ActivityPicker value={activity} onChange={setActivity} />}
      <div className="flex flex-col items-center rounded-[28px] bg-surface py-8">
        <div className="text-4xl">{act.emoji}</div>
        <div className="mt-1 font-bold text-muted">{act.label}</div>
        <div className={cx('mt-2 text-7xl font-black tabular-nums', running && 'text-energy')} aria-live="off">
          {fmtClock(elapsed)}
        </div>
        {watch?.pausedAt && <div className="mt-1 text-sm font-bold text-muted">En pause</div>}
      </div>
      <div className="flex gap-3">
        <Button size="xl" className="flex-1" onClick={toggle}>
          {running ? <Pause className="size-6 fill-current" /> : <Play className="size-6 fill-current" />}
          {!watch ? 'Démarrer' : running ? 'Pause' : 'Reprendre'}
        </Button>
      </div>
      {watch && (
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => setReset(true)}>
            <RotateCcw className="size-5" /> Remettre à zéro
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              if (running) toggle()
              setFinishing(true)
            }}
          >
            <Flag className="size-5" /> Terminer
          </Button>
        </div>
      )}
      <p className="rounded-2xl bg-surface p-4 text-sm text-muted">
        🌡️ Commence par 5 minutes à allure très douce pour t’échauffer, et termine par 5 minutes de retour au calme puis quelques étirements. Le chrono continue même si tu
        quittes l’appli.
      </p>

      <Dialog
        open={finishing}
        onClose={() => setFinishing(false)}
        title={`${act.emoji} ${act.label} · ${fmtDuration(elapsed)}`}
        actions={[
          { label: 'Enregistrer', variant: 'primary', onClick: save },
          { label: 'Continuer le chrono', onClick: () => setFinishing(false) },
        ]}
      >
        <div className="space-y-4 text-fg">
          {act.distance && <DistanceInput value={km} onChange={setKm} />}
          {paceText(elapsed, parseKm(km)) && <p className="text-sm font-semibold text-muted">Allure : {paceText(elapsed, parseKm(km))}</p>}
          <div>
            <div className="mb-2 text-sm font-bold text-muted">Ressenti</div>
            <FeelingPicker value={feeling} onChange={setFeeling} />
          </div>
        </div>
      </Dialog>
      <Dialog
        open={reset}
        onClose={() => setReset(false)}
        title="Remettre le chrono à zéro ?"
        actions={[
          {
            label: 'Remettre à zéro',
            variant: 'danger',
            onClick: async () => {
              await deleteValue('stopwatch')
              setReset(false)
            },
          },
          { label: 'Annuler', onClick: () => setReset(false) },
        ]}
      >
        Le temps en cours ne sera pas enregistré.
      </Dialog>
    </div>
  )
}

// ───────────── HIIT / Tabata ─────────────

function HiitTab() {
  const nav = useNavigate()
  const { profile } = useApp()
  const active = useDb(() => getValue<IntervalRun>('interval'))
  const [cfg, setCfg] = useState<IntervalConfig>(() => {
    const p = profile?.level === 'debutant' ? PRESETS[3] : PRESETS[0]
    return { ...p }
  })
  const set = (patch: Partial<IntervalConfig>) => setCfg((c) => ({ ...c, ...patch, name: patch.name ?? 'Personnalisé' }))
  const cardioEx = EXERCISES.filter((e) => e.category === 'cardio' && e.mode === 'time' && (!profile || e.equipment.every((q) => profile.equipment.includes(q))))

  const launch = async () => {
    unlockAudio()
    await setValue('interval', { config: cfg, startedAt: Date.now(), pausedAt: null, pausedTotal: 0, skipped: 0 } satisfies IntervalRun)
    nav('/cardio/intervalles')
  }

  return (
    <div className="space-y-5">
      {active && (
        <div className="rounded-3xl border-2 border-primary bg-surface p-4">
          <div className="text-sm font-bold text-primary-ink">Minuteur en cours</div>
          <div className="text-lg font-extrabold">{active.config.name}</div>
          <Button block className="mt-3" onClick={() => nav('/cardio/intervalles')}>
            Reprendre
          </Button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        {PRESETS.map((p) => {
          const on = cfg.name === p.name
          return (
            <button
              key={p.name}
              type="button"
              aria-pressed={on}
              onClick={() => setCfg({ ...p, exercise: cfg.exercise })}
              className={cx('rounded-2xl p-3 text-left transition active:scale-[0.97]', on ? 'bg-primary/10 ring-2 ring-primary' : 'bg-surface')}
            >
              <div className="font-extrabold">{p.name}</div>
              <div className="text-sm text-muted">
                {p.work} s / {p.rest} s × {p.rounds}
              </div>
            </button>
          )
        })}
      </div>

      <div className="space-y-3 rounded-3xl bg-surface p-4">
        <div className="flex gap-2">
          <MiniStepper label="Effort" suffix="s" value={cfg.work} min={5} max={300} step={5} onChange={(work) => set({ work })} />
          <MiniStepper label="Récup" suffix="s" value={cfg.rest} min={0} max={300} step={5} onChange={(rest) => set({ rest })} />
          <MiniStepper label="Tours" value={cfg.rounds} min={1} max={50} onChange={(rounds) => set({ rounds })} />
        </div>
        <div className="flex gap-2">
          <MiniStepper label="Échauffement" suffix="min" value={cfg.warmup / 60} min={0} max={15} onChange={(m) => set({ warmup: m * 60, name: cfg.name })} />
          <MiniStepper label="Retour au calme" suffix="min" value={cfg.cooldown / 60} min={0} max={15} onChange={(m) => set({ cooldown: m * 60, name: cfg.name })} />
        </div>
        {(cfg.warmup === 0 || cfg.cooldown === 0) && (
          <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">Garde au moins 2 à 3 minutes d’échauffement et de retour au calme : c’est plus sûr.</p>
        )}
      </div>

      <div>
        <div className="mb-2 text-sm font-bold text-muted">Exercice pendant l’effort</div>
        <div className="flex flex-wrap gap-2">
          <Chip active={!cfg.exercise} onClick={() => setCfg((c) => ({ ...c, exercise: undefined }))}>
            Au choix
          </Chip>
          {cardioEx.map((e) => (
            <Chip key={e.id} active={cfg.exercise === e.id} onClick={() => setCfg((c) => ({ ...c, exercise: e.id }))}>
              {e.name}
            </Chip>
          ))}
        </div>
      </div>

      <Button size="xl" block onClick={launch}>
        <Zap className="size-6 fill-current" /> Lancer · {fmtDuration(totalDuration(cfg))}
      </Button>
      <SafetyNote compact />
    </div>
  )
}

// ───────────── Saisie manuelle ─────────────

function ManualTab() {
  const nav = useNavigate()
  const [activity, setActivity] = useState<ActivityId>('course')
  const [date, setDate] = useState(dayKey(Date.now()))
  const [hours, setHours] = useState(0)
  const [minutes, setMinutes] = useState(30)
  const [km, setKm] = useState('')
  const [feeling, setFeeling] = useState<number | undefined>()
  const act = ACTIVITIES.find((a) => a.id === activity)!
  const durationSec = (hours * 60 + minutes) * 60

  const save = async () => {
    const [y, m, d] = date.split('-').map(Number)
    const isToday = date === dayKey(Date.now())
    const startedAt = isToday ? Date.now() - durationSec * 1000 : new Date(y, m - 1, d, 12).getTime()
    const log = cardioLog({ activity: act.label, startedAt, durationSec, distanceKm: act.distance ? parseKm(km) : undefined, feeling })
    await saveLog(log)
    nav(`/bravo/${log.id}`)
  }

  return (
    <div className="space-y-5">
      <ActivityPicker value={activity} onChange={setActivity} />
      <label className="block">
        <span className="mb-1 block text-sm font-bold text-muted">Date</span>
        <input
          type="date"
          value={date}
          max={dayKey(Date.now())}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className="w-full rounded-2xl border-2 border-line bg-surface px-4 py-3 text-lg font-bold outline-none focus:border-primary focus-visible:outline-none"
        />
      </label>
      <div>
        <span className="mb-1 block text-sm font-bold text-muted">Durée</span>
        <div className="flex gap-2 rounded-3xl bg-surface p-3">
          <MiniStepper label="Heures" value={hours} min={0} max={23} onChange={setHours} />
          <MiniStepper label="Minutes" value={minutes} min={0} max={59} step={5} onChange={setMinutes} />
        </div>
      </div>
      {act.distance && <DistanceInput value={km} onChange={setKm} />}
      {paceText(durationSec, parseKm(km)) && <p className="text-sm font-semibold text-muted">Allure : {paceText(durationSec, parseKm(km))}</p>}
      <div>
        <div className="mb-2 text-sm font-bold text-muted">Ressenti</div>
        <FeelingPicker value={feeling} onChange={setFeeling} />
      </div>
      <Button size="xl" block disabled={durationSec <= 0} onClick={save}>
        Enregistrer
      </Button>
    </div>
  )
}

export function Cardio() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('onglet') as Tab) || 'chrono'
  return (
    <div>
      <PageHeader title="Cardio" back />
      <div className="space-y-5 px-4">
        <div className="flex rounded-2xl bg-surface p-1" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setParams({ onglet: t.id }, { replace: true })}
              className={cx('min-h-12 flex-1 rounded-xl text-sm font-bold transition', tab === t.id ? 'bg-energy text-on-primary' : 'text-muted')}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div key={tab} className="animate-fade-up" role="tabpanel">
          {tab === 'chrono' && <ChronoTab />}
          {tab === 'hiit' && <HiitTab />}
          {tab === 'saisie' && <ManualTab />}
        </div>
      </div>
    </div>
  )
}

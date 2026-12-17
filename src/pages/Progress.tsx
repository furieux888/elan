import { ChevronRight, Trophy } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BarChart, ChartCard, DataTable, LineChart } from '../components/charts'
import { MonthCalendar } from '../components/MonthCalendar'
import { Button, Chip, cx, EmptyState, PageHeader, Stat } from '../components/ui'
import { getExercise } from '../data/exercises'
import { activityEmoji } from '../lib/cardio'
import { listLogs } from '../lib/db'
import { useDb } from '../lib/hooks'
import { exerciseRecords, exerciseSeries, globalRecords, trackedExercises, weeklyBuckets, type RecordKind } from '../lib/records'
import { dayKey, fmtDate, fmtDuration, fmtNumber, toDisplayWeight } from '../lib/util'
import { useApp } from '../store/AppContext'
import type { WorkoutLog } from '../types'
import { FEELINGS } from './Celebration'

export function LogRow({ l, onClick }: { l: WorkoutLog; onClick: () => void }) {
  const { settings } = useApp()
  const feeling = FEELINGS.find((f) => f.v === l.feeling)
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-3xl bg-surface p-4 text-left transition active:scale-[0.98]">
      <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-surface-2 leading-none">
        <span className="text-lg font-black">{new Date(l.startedAt).getDate()}</span>
        <span className="text-[10px] font-bold text-muted uppercase">{new Date(l.startedAt).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-extrabold">
          {l.kind === 'cardio' ? `${activityEmoji(l.cardio?.activity ?? l.name)} ` : ''}
          {l.name}
        </div>
        <div className="text-sm text-muted">
          {fmtDuration(l.durationSec)}
          {l.setsDone > 0 && ` · ${l.setsDone} séries`}
          {l.volume > 0 && ` · ${fmtNumber(Math.round(toDisplayWeight(l.volume, settings.unit)))} ${settings.unit}`}
          {l.cardio?.distanceKm ? ` · ${fmtNumber(l.cardio.distanceKm)} km` : ''}
        </div>
      </div>
      {feeling && <span className="text-2xl" title={feeling.label}>{feeling.emoji}</span>}
      <ChevronRight className="size-5 shrink-0 text-muted" />
    </button>
  )
}

/** Valeur d'un record, dans l'unité choisie. */
export function useRecordFormat() {
  const { settings } = useApp()
  return (kind: RecordKind, v: number) => {
    if (kind === 'weight') return `${fmtNumber(toDisplayWeight(v, settings.unit))} ${settings.unit}`
    if (kind === 'reps') return `${fmtNumber(v)} rép.`
    return fmtDuration(v)
  }
}

type Metric = 'sessions' | 'minutes' | 'volume'

function WeeklyChart({ logs }: { logs: WorkoutLog[] }) {
  const { settings } = useApp()
  const [metric, setMetric] = useState<Metric>('minutes')
  const buckets = weeklyBuckets(logs, 8)
  const hasVolume = buckets.some((b) => b.volume > 0)
  const m: Metric = metric === 'volume' && !hasVolume ? 'minutes' : metric
  const metrics: { id: Metric; label: string; unit: string; get: (b: (typeof buckets)[number]) => number; fmt: (v: number) => string }[] = [
    { id: 'sessions', label: 'Séances', unit: 'séances', get: (b) => b.sessions, fmt: (v) => `${fmtNumber(v)} séance${v > 1 ? 's' : ''}` },
    { id: 'minutes', label: 'Minutes', unit: 'minutes', get: (b) => b.minutes, fmt: (v) => `${fmtNumber(v)} min` },
    ...(hasVolume
      ? [{ id: 'volume' as Metric, label: 'Volume', unit: settings.unit, get: (b: (typeof buckets)[number]) => Math.round(toDisplayWeight(b.volume, settings.unit)), fmt: (v: number) => `${fmtNumber(v)} ${settings.unit}` }]
      : []),
  ]
  const cur = metrics.find((x) => x.id === m)!
  const short = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}`
  const data = buckets.map((b, i) => ({
    label: i === buckets.length - 1 ? 'Cette sem.' : short(b.start),
    title: i === buckets.length - 1 ? 'Cette semaine' : `Semaine du ${fmtDate(b.start.getTime(), { day: 'numeric', month: 'long' })}`,
    value: cur.get(b),
  }))
  // On n'affiche qu'un libellé sur deux pour éviter les chevauchements
  const shown = data.map((d, i) => ({ ...d, label: (data.length - 1 - i) % 2 === 0 ? d.label : '' }))

  return (
    <ChartCard title="8 dernières semaines">
      <div className="mb-3 flex gap-2" role="group" aria-label="Mesure affichée">
        {metrics.map((x) => (
          <Chip key={x.id} active={m === x.id} onClick={() => setMetric(x.id)}>
            {x.label}
          </Chip>
        ))}
      </div>
      <BarChart data={shown} format={cur.fmt} unitLabel={cur.unit} />
      <DataTable head={['Semaine', cur.label]} rows={data.map((d) => [d.title, cur.fmt(d.value)])} />
    </ChartCard>
  )
}

function ExerciseChart({ logs }: { logs: WorkoutLog[] }) {
  const ids = trackedExercises(logs)
  const [picked, setPicked] = useState<string | null>(null)
  const fmtRecord = useRecordFormat()
  const { settings } = useApp()
  if (!ids.length) return null
  const id = picked && ids.includes(picked) ? picked : ids[0]
  const series = exerciseSeries(logs, id)
  const kind = series[0].kind
  const toShown = (v: number) => (kind === 'weight' ? toDisplayWeight(v, settings.unit) : v)
  const fmt = (v: number) => (kind === 'weight' ? `${fmtNumber(v)} ${settings.unit}` : kind === 'reps' ? `${fmtNumber(v)} rép.` : fmtDuration(v))
  const points = series.map((p) => ({ x: p.date, y: toShown(p.value), title: fmtDate(p.date, { weekday: 'short', day: 'numeric', month: 'long' }) }))
  const best = Math.max(...series.map((p) => p.value))
  const gain = series.at(-1)!.value - series[0].value
  const what = kind === 'weight' ? 'Charge maximale' : kind === 'reps' ? 'Meilleure série (répétitions)' : 'Meilleur temps tenu'

  return (
    <ChartCard title="Progression par exercice">
      <label className="mb-1 block text-sm font-semibold text-muted" htmlFor="ex-pick">
        Exercice
      </label>
      <select
        id="ex-pick"
        value={id}
        onChange={(e) => setPicked(e.target.value)}
        className="mb-3 min-h-12 w-full rounded-2xl border border-line bg-surface-2 px-3 font-bold text-fg"
      >
        {ids.map((x) => (
          <option key={x} value={x}>
            {getExercise(x)?.name ?? x}
          </option>
        ))}
      </select>
      <p className="mb-2 text-sm text-muted">{what}, à chaque séance</p>
      {points.length > 1 ? (
        <LineChart points={points} format={fmt} />
      ) : (
        <p className="rounded-2xl bg-surface-2 p-4 text-sm text-muted">
          Une seule séance pour l’instant ({fmtRecord(kind, series[0].value)}). Refais cet exercice pour voir ta courbe se dessiner.
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Stat label="Record" value={fmtRecord(kind, best)} />
        <Stat label="Depuis le début" value={gain > 0 ? `+${fmtRecord(kind, gain)}` : gain === 0 ? '=' : `−${fmtRecord(kind, -gain)}`} />
      </div>
      {points.length > 1 && <DataTable head={['Séance', 'Valeur']} rows={points.map((p) => [p.title, fmt(p.y)])} />}
    </ChartCard>
  )
}

function Records({ logs }: { logs: WorkoutLog[] }) {
  const nav = useNavigate()
  const { settings } = useApp()
  const fmtRecord = useRecordFormat()
  const [all, setAll] = useState(false)
  const recs = exerciseRecords(logs)
  const g = globalRecords(logs)
  const tiles = [
    g.longestSession && { emoji: '⏱️', label: 'Séance la plus longue', value: fmtDuration(g.longestSession.durationSec), log: g.longestSession },
    g.biggestVolume && { emoji: '🏋️', label: 'Plus gros volume', value: `${fmtNumber(Math.round(toDisplayWeight(g.biggestVolume.volume, settings.unit)))} ${settings.unit}`, log: g.biggestVolume },
    g.longestDistance && { emoji: '📍', label: 'Plus longue distance', value: `${fmtNumber(g.longestDistance.cardio!.distanceKm!)} km`, log: g.longestDistance },
    g.longestCardio && { emoji: '❤️', label: 'Cardio le plus long', value: fmtDuration(g.longestCardio.durationSec), log: g.longestCardio },
  ].filter((t): t is { emoji: string; label: string; value: string; log: WorkoutLog } => !!t)
  const list = all ? recs : recs.slice(0, 5)

  return (
    <section>
      <h2 className="mb-2 flex items-center gap-2 text-lg font-extrabold">
        <Trophy className="size-5 text-primary-ink" /> Records personnels
      </h2>
      <div className="grid grid-cols-2 gap-3">
        {tiles.map((t) => (
          <button key={t.label} type="button" onClick={() => nav(`/historique/${t.log.id}`)} className="rounded-2xl bg-surface p-3 text-left transition active:scale-95">
            <div className="text-xl" aria-hidden>
              {t.emoji}
            </div>
            <div className="text-xl font-black tabular-nums">{t.value}</div>
            <div className="text-xs font-semibold text-muted">{t.label}</div>
            <div className="text-xs text-muted">{fmtDate(t.log.startedAt, { day: 'numeric', month: 'short' })}</div>
          </button>
        ))}
      </div>
      {recs.length > 0 && (
        <ul className="mt-3 divide-y divide-line rounded-3xl bg-surface">
          {list.map((r) => (
            <li key={r.exerciseId}>
              <button type="button" onClick={() => nav(`/exercices/${r.exerciseId}`)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{getExercise(r.exerciseId)?.name}</span>
                  <span className="text-xs text-muted">{fmtDate(r.date, { day: 'numeric', month: 'long' })}</span>
                </span>
                <span className="font-black tabular-nums">{fmtRecord(r.kind, r.value)}</span>
                <ChevronRight className="size-4 shrink-0 text-muted" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {recs.length > 5 && (
        <Button variant="ghost" size="sm" className="mt-2 w-full" onClick={() => setAll(!all)}>
          {all ? 'Voir moins' : `Voir les ${recs.length} records`}
        </Button>
      )}
    </section>
  )
}

function StatsTab({ logs }: { logs: WorkoutLog[] }) {
  const nav = useNavigate()
  const [day, setDay] = useState<string | null>(null)
  const dayLogs = day ? logs.filter((l) => dayKey(l.startedAt) === day) : []
  return (
    <div className="space-y-6">
      <div>
        <MonthCalendar logs={logs} selected={day} onSelect={setDay} />
        {day && (
          <div className="mt-3 animate-fade-up space-y-2" aria-live="polite">
            {dayLogs.length === 0 ? (
              <p className="rounded-2xl bg-surface p-4 text-center text-sm text-muted">Pas de séance ce jour-là.</p>
            ) : (
              dayLogs.map((l) => <LogRow key={l.id} l={l} onClick={() => nav(`/historique/${l.id}`)} />)
            )}
          </div>
        )}
      </div>
      <WeeklyChart logs={logs} />
      <ExerciseChart logs={logs} />
      <Records logs={logs} />
    </div>
  )
}

function HistoryTab({ logs }: { logs: WorkoutLog[] }) {
  const nav = useNavigate()
  const groups = new Map<string, WorkoutLog[]>()
  for (const l of logs) {
    const key = fmtDate(l.startedAt, { month: 'long', year: 'numeric' })
    groups.set(key, [...(groups.get(key) ?? []), l])
  }
  return (
    <div className="space-y-6">
      {[...groups.entries()].map(([month, list]) => (
        <section key={month}>
          <h2 className="mb-2 text-lg font-extrabold first-letter:uppercase">
            {month} <span className="text-sm font-semibold text-muted">· {list.length}</span>
          </h2>
          <ul className="space-y-2">
            {list.map((l) => (
              <li key={l.id}>
                <LogRow l={l} onClick={() => nav(`/historique/${l.id}`)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

const TABS = [
  { id: 'stats', label: 'Statistiques' },
  { id: 'historique', label: 'Historique' },
] as const

export function Progress() {
  const nav = useNavigate()
  const { settings } = useApp()
  const logs = useDb(listLogs)
  const [params, setParams] = useSearchParams()
  const tab = params.get('onglet') === 'historique' ? 'historique' : 'stats'
  if (!logs) return null

  const totalSec = logs.reduce((s, l) => s + l.durationSec, 0)
  const totalVolume = logs.reduce((s, l) => s + l.volume, 0)
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const thisMonth = logs.filter((l) => l.startedAt >= monthStart.getTime()).length

  return (
    <div>
      <PageHeader title="Progrès" subtitle="Tes stats, tes records, ton historique" />
      <div className="stagger space-y-6 px-4">
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Séances au total" value={logs.length} />
          <Stat label="Ce mois-ci" value={thisMonth} />
          <Stat label="Temps d’entraînement" value={fmtDuration(totalSec)} />
          <Stat label={`${settings.unit} soulevés`} value={fmtNumber(Math.round(toDisplayWeight(totalVolume, settings.unit)))} />
        </div>

        {logs.length === 0 ? (
          <EmptyState emoji="📈" title="Rien à afficher pour l’instant">
            <p>Termine ta première séance : ton calendrier, tes graphiques et tes records apparaîtront ici.</p>
            <Button className="mt-4" onClick={() => nav('/')}>
              Voir la séance du jour
            </Button>
          </EmptyState>
        ) : (
          <>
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
              {tab === 'stats' ? <StatsTab logs={logs} /> : <HistoryTab logs={logs} />}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

import { ChevronRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button, EmptyState, PageHeader, Stat } from '../components/ui'
import { activityEmoji } from '../lib/cardio'
import { listLogs } from '../lib/db'
import { useDb } from '../lib/hooks'
import { fmtDate, fmtDuration, fmtNumber, toDisplayWeight } from '../lib/util'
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

export function Progress() {
  const nav = useNavigate()
  const { settings } = useApp()
  const logs = useDb(listLogs)
  if (!logs) return null

  const totalSec = logs.reduce((s, l) => s + l.durationSec, 0)
  const totalVolume = logs.reduce((s, l) => s + l.volume, 0)
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const thisMonth = logs.filter((l) => l.startedAt >= monthStart.getTime()).length

  const groups = new Map<string, WorkoutLog[]>()
  for (const l of logs) {
    const key = fmtDate(l.startedAt, { month: 'long', year: 'numeric' })
    groups.set(key, [...(groups.get(key) ?? []), l])
  }

  return (
    <div>
      <PageHeader title="Progrès" subtitle="Ton historique d’entraînement" />
      <div className="stagger space-y-6 px-4">
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Séances au total" value={logs.length} />
          <Stat label="Ce mois-ci" value={thisMonth} />
          <Stat label="Temps d’entraînement" value={fmtDuration(totalSec)} />
          <Stat label={`${settings.unit} soulevés`} value={fmtNumber(Math.round(toDisplayWeight(totalVolume, settings.unit)))} />
        </div>

        {logs.length === 0 ? (
          <EmptyState emoji="📈" title="Ton historique est vide">
            <p>Termine ta première séance : elle apparaîtra ici.</p>
            <Button className="mt-4" onClick={() => nav('/')}>
              Voir la séance du jour
            </Button>
          </EmptyState>
        ) : (
          [...groups.entries()].map(([month, list]) => (
            <section key={month}>
              <h2 className="mb-2 text-lg font-extrabold">{month}</h2>
              <ul className="space-y-2">
                {list.map((l) => (
                  <li key={l.id}>
                    <LogRow l={l} onClick={() => nav(`/historique/${l.id}`)} />
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  )
}

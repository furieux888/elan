import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { WEEKDAYS_SHORT } from '../lib/labels'
import { addDays, dayKey, sameDay, startOfWeek } from '../lib/util'
import type { WorkoutLog } from '../types'
import { cx, IconButton } from './ui'

/** Calendrier mensuel : les jours avec séance sont marqués, un appui les sélectionne. */
export function MonthCalendar({ logs, selected, onSelect }: { logs: WorkoutLog[]; selected: string | null; onSelect: (key: string | null) => void }) {
  const today = new Date()
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const counts = new Map<string, number>()
  for (const l of logs) counts.set(dayKey(l.startedAt), (counts.get(dayKey(l.startedAt)) ?? 0) + 1)

  const first = startOfWeek(month)
  const nextMonth = new Date(month.getFullYear(), month.getMonth() + 1, 1)
  const days: Date[] = []
  for (let d = first; d < nextMonth || days.length % 7; d = addDays(d, 1)) days.push(d)
  const inMonth = logs.filter((l) => l.startedAt >= month.getTime() && l.startedAt < nextMonth.getTime())
  const activeDays = new Set(inMonth.map((l) => dayKey(l.startedAt))).size
  const isCurrent = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth()
  const firstLog = logs.length ? Math.min(...logs.map((l) => l.startedAt)) : today.getTime()
  const canPrev = month.getTime() > new Date(new Date(firstLog).getFullYear(), new Date(firstLog).getMonth() - 11, 1).getTime()
  const title = month.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })

  const go = (delta: number) => {
    setMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1))
    onSelect(null)
  }

  return (
    <section className="rounded-3xl bg-surface p-4" aria-label="Calendrier des séances">
      <div className="mb-3 flex items-center gap-2">
        <IconButton label="Mois précédent" onClick={() => go(-1)} disabled={!canPrev}>
          <ChevronLeft />
        </IconButton>
        <div className="flex-1 text-center">
          <h2 className="text-lg font-extrabold capitalize">{title}</h2>
          <p className="text-xs font-semibold text-muted">{activeDays === 0 ? 'Aucune séance' : `${activeDays} jour${activeDays > 1 ? 's' : ''} actif${activeDays > 1 ? 's' : ''}`}</p>
        </div>
        <IconButton label="Mois suivant" onClick={() => go(1)} disabled={isCurrent}>
          <ChevronRight />
        </IconButton>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center" role="grid">
        {WEEKDAYS_SHORT.map((w, i) => (
          <div key={i} className="pb-1 text-xs font-bold text-muted" aria-hidden>
            {w}
          </div>
        ))}
        {days.map((d) => {
          const k = dayKey(d)
          const n = counts.get(k) ?? 0
          const out = d.getMonth() !== month.getMonth()
          const future = d > today && !sameDay(d, today)
          const isToday = sameDay(d, today)
          const sel = selected === k
          const label = `${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} : ${n ? `${n} séance${n > 1 ? 's' : ''}` : 'aucune séance'}`
          if (out) return <div key={k} aria-hidden />
          return (
            <button
              key={k}
              type="button"
              aria-label={label}
              aria-pressed={sel}
              disabled={future}
              onClick={() => onSelect(sel ? null : k)}
              className={cx(
                'relative mx-auto flex aspect-square w-full max-w-11 items-center justify-center rounded-full text-sm font-bold tabular-nums transition active:scale-90',
                n ? 'bg-energy text-on-primary' : 'text-fg',
                future && 'text-muted/50',
                isToday && !n && 'ring-2 ring-primary ring-inset',
                sel && 'outline-3 outline-offset-2 outline-fg',
              )}
            >
              {d.getDate()}
              {n > 1 && <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-fg text-[10px] text-bg">{n}</span>}
            </button>
          )
        })}
      </div>
    </section>
  )
}

import { ChevronRight, Clock } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Card, cx, EmptyState, PageHeader } from '../components/ui'
import { listTemplates } from '../lib/db'
import { estimateSeconds } from '../lib/generator'
import { useDb } from '../lib/hooks'
import { WEEKDAYS } from '../lib/labels'
import { fmtDuration, weekdayIndex } from '../lib/util'
import { useApp } from '../store/AppContext'
import type { WorkoutTemplate } from '../types'

export function TemplateRow({ t, onClick, sub }: { t: WorkoutTemplate; onClick: () => void; sub?: string }) {
  const main = t.items.filter((i) => i.phase === 'main').length
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-3xl bg-surface p-4 text-left transition active:scale-[0.98]">
      <div className="bg-energy flex size-12 shrink-0 items-center justify-center rounded-2xl text-xl font-black text-on-primary">{t.name.slice(0, 1)}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-lg font-extrabold">{t.name}</div>
        <div className="flex items-center gap-1 text-sm text-muted">
          <Clock className="size-3.5" /> ≈ {fmtDuration(estimateSeconds(t.items))} · {main} exercices
        </div>
        {sub && <div className="truncate text-xs font-semibold text-primary-ink">{sub}</div>}
      </div>
      <ChevronRight className="size-5 shrink-0 text-muted" />
    </button>
  )
}

export function Sessions() {
  const nav = useNavigate()
  const { program } = useApp()
  const templates = useDb(listTemplates)
  if (!templates) return null
  const today = weekdayIndex(new Date())
  const programTpls = templates.filter((t) => t.source === 'program')
  const daysOf = (id: string) =>
    program?.days
      .map((d, i) => (d === id ? WEEKDAYS[i] : null))
      .filter(Boolean)
      .join(', ')

  return (
    <div>
      <PageHeader title="Séances" subtitle="Ton programme de la semaine" />
      <div className="stagger space-y-6 px-4">
        <Card>
          <h2 className="mb-3 text-lg font-extrabold">Planning</h2>
          <ul className="space-y-1.5">
            {WEEKDAYS.map((d, i) => {
              const t = templates.find((x) => x.id === program?.days[i])
              return (
                <li key={d}>
                  <button
                    type="button"
                    disabled={!t}
                    onClick={() => t && nav(`/seances/${t.id}`)}
                    className={cx('flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 text-left', i === today ? 'bg-primary/10 ring-2 ring-primary' : 'bg-surface-2')}
                  >
                    <span className="w-24 shrink-0 font-bold">
                      {d}
                      {i === today && <span className="block text-xs text-primary-ink">Aujourd’hui</span>}
                    </span>
                    <span className={cx('min-w-0 flex-1 truncate', t ? 'font-semibold' : 'text-muted')}>{t ? t.name : '😌 Repos'}</span>
                    {t && <ChevronRight className="size-5 shrink-0 text-muted" />}
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>

        <section>
          <h2 className="mb-3 text-lg font-extrabold">Séances du programme</h2>
          {programTpls.length === 0 ? (
            <EmptyState emoji="📋" title="Pas encore de programme" />
          ) : (
            <ul className="space-y-2">
              {programTpls.map((t) => (
                <li key={t.id}>
                  <TemplateRow t={t} onClick={() => nav(`/seances/${t.id}`)} sub={daysOf(t.id) || undefined} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

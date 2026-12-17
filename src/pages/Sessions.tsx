import { Check, ChevronRight, Clock, Plus, Timer } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, cx, PageHeader, Sheet } from '../components/ui'
import { listTemplates } from '../lib/db'
import { estimateSeconds } from '../lib/generator'
import { useDb } from '../lib/hooks'
import { WEEKDAYS } from '../lib/labels'
import { setDay } from '../lib/templates'
import { fmtDuration, weekdayIndex } from '../lib/util'
import { useApp } from '../store/AppContext'
import type { WorkoutTemplate } from '../types'

export function TemplateRow({ t, onClick, sub }: { t: WorkoutTemplate; onClick: () => void; sub?: string }) {
  const main = t.items.filter((i) => i.phase === 'main').length
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-3xl bg-surface p-4 text-left transition active:scale-[0.98]">
      <div className="bg-energy flex size-12 shrink-0 items-center justify-center rounded-2xl text-xl font-black text-on-primary">{t.name.slice(0, 1).toUpperCase()}</div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-lg font-extrabold">{t.name}</div>
        <div className="flex items-center gap-1 text-sm text-muted">
          <Clock className="size-3.5" /> ≈ {fmtDuration(estimateSeconds(t.items))} · {main} exercice{main > 1 ? 's' : ''}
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
  const [editDay, setEditDay] = useState<number | null>(null)
  if (!templates) return null
  const today = weekdayIndex(new Date())
  const programTpls = templates.filter((t) => t.source === 'program')
  const customTpls = templates.filter((t) => t.source === 'custom').sort((a, b) => b.updatedAt - a.updatedAt)
  const daysOf = (id: string) =>
    program?.days
      .map((d, i) => (d === id ? WEEKDAYS[i] : null))
      .filter(Boolean)
      .join(', ')
  const trainingDays = program?.days.filter(Boolean).length ?? 0
  const current = editDay != null ? (program?.days[editDay] ?? null) : null

  return (
    <div>
      <PageHeader title="Séances" subtitle="Ton programme et tes séances" />
      <div className="stagger space-y-6 px-4">
        <Card onClick={() => nav('/cardio')} className="flex items-center gap-4">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-rose-500/15">
            <Timer className="size-7 text-rose-600 dark:text-rose-300" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-lg font-extrabold">Cardio</div>
            <div className="text-sm text-muted">Chronomètre, HIIT / Tabata, saisie d’une sortie</div>
          </div>
          <ChevronRight className="size-5 text-muted" />
        </Card>

        <Card>
          <div className="mb-1 flex items-baseline justify-between">
            <h2 className="text-lg font-extrabold">Planning</h2>
            <span className="text-sm text-muted">
              {trainingDays} séance{trainingDays > 1 ? 's' : ''} · {7 - trainingDays} repos
            </span>
          </div>
          <p className="mb-3 text-sm text-muted">Touche un jour pour changer sa séance.</p>
          <ul className="space-y-1.5">
            {WEEKDAYS.map((d, i) => {
              const t = templates.find((x) => x.id === program?.days[i])
              return (
                <li key={d}>
                  <button
                    type="button"
                    onClick={() => setEditDay(i)}
                    className={cx('flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 text-left transition active:scale-[0.98]', i === today ? 'bg-primary/10 ring-2 ring-primary' : 'bg-surface-2')}
                  >
                    <span className="w-24 shrink-0 font-bold">
                      {d}
                      {i === today && <span className="block text-xs text-primary-ink">Aujourd’hui</span>}
                    </span>
                    <span className={cx('min-w-0 flex-1 truncate', t ? 'font-semibold' : 'text-muted')}>{t ? t.name : '😌 Repos'}</span>
                    <ChevronRight className="size-5 shrink-0 text-muted" />
                  </button>
                </li>
              )
            })}
          </ul>
          {trainingDays >= 7 && <p className="mt-3 text-sm font-semibold text-amber-700 dark:text-amber-300">Garde au moins un jour de repos par semaine pour récupérer.</p>}
        </Card>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-extrabold">Mes séances</h2>
          </div>
          <Button block variant="secondary" onClick={() => nav('/seances/nouvelle')}>
            <Plus className="size-5" /> Créer une séance
          </Button>
          {customTpls.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {customTpls.map((t) => (
                <li key={t.id}>
                  <TemplateRow t={t} onClick={() => nav(`/seances/${t.id}`)} sub={daysOf(t.id) || undefined} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted">Crée tes propres séances, ou duplique une séance du programme pour l’adapter.</p>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-lg font-extrabold">Séances du programme</h2>
          <ul className="space-y-2">
            {programTpls.map((t) => (
              <li key={t.id}>
                <TemplateRow t={t} onClick={() => nav(`/seances/${t.id}`)} sub={daysOf(t.id) || undefined} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <Sheet open={editDay !== null} onClose={() => setEditDay(null)} title={editDay != null ? WEEKDAYS[editDay] : ''}>
        <div className="space-y-2" role="radiogroup">
          {[null, ...templates.map((t) => t.id)].map((tid) => {
            const t = templates.find((x) => x.id === tid)
            const selected = current === tid
            return (
              <button
                key={tid ?? 'rest'}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={async () => {
                  if (program && editDay != null) await setDay(program, editDay, tid)
                  setEditDay(null)
                }}
                className={cx('flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 text-left transition active:scale-[0.98]', selected ? 'bg-primary/10 ring-2 ring-primary' : 'bg-surface-2')}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{t ? t.name : '😌 Repos'}</span>
                  <span className="block text-xs text-muted">{t ? (t.source === 'custom' ? 'Ma séance' : 'Programme') : 'Récupération : la série continue'}</span>
                </span>
                {selected && <Check className="size-5 text-primary-ink" strokeWidth={3} />}
              </button>
            )
          })}
        </div>
        {current && (
          <Button
            variant="ghost"
            block
            className="mt-3"
            onClick={() => {
              setEditDay(null)
              nav(`/seances/${current}`)
            }}
          >
            Voir la séance prévue
          </Button>
        )}
      </Sheet>
    </div>
  )
}

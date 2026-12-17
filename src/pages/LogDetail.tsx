import { Check, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { cx, Dialog, EmptyState, IconButton, PageHeader, Stat, Tag } from '../components/ui'
import { ExerciseIcon } from '../components/workout'
import { getExercise } from '../data/exercises'
import { paceText } from '../lib/cardio'
import { deleteLog, getLog } from '../lib/db'
import { useDb } from '../lib/hooks'
import { PHASES } from '../lib/labels'
import { fmtDate, fmtDuration, fmtNumber, fmtTime, fmtWeight, toDisplayWeight } from '../lib/util'
import { useApp } from '../store/AppContext'
import { FEELINGS } from './Celebration'

export function LogDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { settings } = useApp()
  const [confirm, setConfirm] = useState(false)
  const log = useDb(async () => (id ? ((await getLog(id)) ?? null) : null), [id])
  if (log === undefined) return null
  if (log === null) {
    return (
      <>
        <PageHeader title="Séance" back />
        <EmptyState emoji="🤷" title="Séance introuvable" />
      </>
    )
  }
  const feeling = FEELINGS.find((f) => f.v === log.feeling)
  const items = log.items.filter((i) => i.sets.some((s) => s.done))

  return (
    <div>
      <PageHeader
        title={log.name}
        back
        subtitle={`${fmtDate(log.startedAt)} · ${fmtTime(log.startedAt)}`}
        right={
          <IconButton label="Supprimer cette séance" onClick={() => setConfirm(true)}>
            <Trash2 className="size-5" />
          </IconButton>
        }
      />
      <div className="animate-fade-up space-y-5 px-4">
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Durée" value={fmtDuration(log.durationSec)} />
          {log.kind === 'cardio' ? (
            <Stat label="Distance" value={log.cardio?.distanceKm ? `${fmtNumber(log.cardio.distanceKm)} km` : '–'} />
          ) : (
            <>
              <Stat label="Séries" value={log.setsDone} />
              <Stat label={`${settings.unit} soulevés`} value={fmtNumber(Math.round(toDisplayWeight(log.volume, settings.unit)))} />
            </>
          )}
          <Stat label="Ressenti" value={feeling ? `${feeling.emoji}` : '–'} sub={feeling?.label} />
        </div>
        {log.cardio && (
          <div className="rounded-3xl bg-surface p-4">
            <div className="font-extrabold">{log.cardio.activity}</div>
            {log.cardio.distanceKm ? <div className="text-muted">{fmtNumber(log.cardio.distanceKm)} km</div> : null}
            {paceText(log.durationSec, log.cardio.distanceKm) && <div className="text-muted">Allure : {paceText(log.durationSec, log.cardio.distanceKm)}</div>}
          </div>
        )}
        {items.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-lg font-extrabold">Exercices réalisés</h2>
            {items.map((it) => {
              const e = getExercise(it.exerciseId)
              if (!e) return null
              return (
                <div key={it.uid} className="rounded-3xl bg-surface p-3">
                  <div className="flex items-center gap-3">
                    <ExerciseIcon e={e} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-bold">{e.name}</div>
                      <Tag className={PHASES[it.phase].className}>{PHASES[it.phase].label}</Tag>
                    </div>
                  </div>
                  <ol className="mt-2 flex flex-wrap gap-1.5">
                    {it.sets.map((s, j) => (
                      <li
                        key={j}
                        className={cx('inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold', s.done ? 'bg-surface-2' : 'bg-surface-2 text-muted line-through opacity-60')}
                      >
                        {s.done && <Check className="size-3.5 text-success" strokeWidth={3} />}
                        {s.reps != null ? `${s.reps} rép.` : s.duration != null ? `${s.duration} s` : '–'}
                        {s.weight ? ` · ${fmtWeight(s.weight, settings.unit)}` : ''}
                      </li>
                    ))}
                  </ol>
                </div>
              )
            })}
          </section>
        )}
      </div>
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        icon="🗑️"
        title="Supprimer cette séance ?"
        actions={[
          {
            label: 'Supprimer',
            variant: 'danger',
            onClick: async () => {
              await deleteLog(log.id)
              nav('/progres', { replace: true })
            },
          },
          { label: 'Annuler', onClick: () => setConfirm(false) },
        ]}
      >
        Elle disparaîtra de ton historique. Cette action est définitive.
      </Dialog>
    </div>
  )
}

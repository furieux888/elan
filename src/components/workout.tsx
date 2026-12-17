import { ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { getExercise, isWeighted } from '../data/exercises'
import { getActive, listLogs, saveActive } from '../lib/db'
import { CATEGORIES, LEVELS, PHASES } from '../lib/labels'
import { buildSession } from '../lib/session'
import { fmtWeight } from '../lib/util'
import { useApp } from '../store/AppContext'
import type { Exercise, ItemTarget, Phase, WorkoutTemplate } from '../types'
import { cx, Dialog, Tag } from './ui'
import { MUSCLES } from '../lib/labels'

export function levelTagClass(level: Exercise['level']): string {
  return {
    debutant: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    intermediaire: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    avance: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  }[level]
}

export function ExerciseIcon({ e, size = 'md' }: { e: Exercise; size?: 'md' | 'lg' }) {
  const bg = {
    force: 'bg-primary/15',
    cardio: 'bg-rose-500/15',
    mobilite: 'bg-violet-500/15',
    echauffement: 'bg-amber-400/15',
    etirement: 'bg-sky-400/15',
  }[e.category]
  return (
    <div className={cx('flex shrink-0 items-center justify-center rounded-2xl', bg, size === 'lg' ? 'size-16 text-3xl' : 'size-12 text-2xl')} aria-hidden>
      {CATEGORIES[e.category].emoji}
    </div>
  )
}

export function ExerciseRow({ e, onClick, right, missing }: { e: Exercise; onClick: () => void; right?: ReactNode; missing?: boolean }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-3xl bg-surface p-3 text-left transition active:scale-[0.98]">
      <ExerciseIcon e={e} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-base font-bold">{e.name}</div>
        <div className="truncate text-sm text-muted">{e.muscles.map((m) => MUSCLES[m]).join(' · ')}</div>
        <div className="mt-1 flex gap-1.5">
          <Tag className={levelTagClass(e.level)}>{LEVELS[e.level].label}</Tag>
          {e.equipment.length === 0 && <Tag>Sans matériel</Tag>}
          {missing && <Tag className="border border-line text-muted">Matériel manquant</Tag>}
        </div>
      </div>
      {right ?? <ChevronRight className="size-5 shrink-0 text-muted" />}
    </button>
  )
}

export function targetText(t: Pick<ItemTarget, 'sets' | 'reps' | 'duration' | 'weight'>, e: Exercise | undefined, unit: 'kg' | 'lb'): string {
  const side = e?.perSide ? ' / côté' : ''
  const work = t.duration != null ? `${t.duration} s${side}` : `${t.reps ?? 0} rép.${side}`
  const w = t.weight && e && isWeighted(e) ? ` · ${fmtWeight(t.weight, unit)}` : ''
  return t.sets > 1 ? `${t.sets} × ${work}${w}` : `${work}${w}`
}

/** Liste des exercices d'une séance, groupés par phase. */
export function PhaseList({
  items,
  onSelect,
}: {
  items: { uid: string; exerciseId: string; phase: Phase; sets: number; reps?: number; duration?: number; weight?: number; rest: number }[]
  onSelect?: (exerciseId: string) => void
}) {
  const { settings } = useApp()
  const phases: Phase[] = ['warmup', 'main', 'cooldown']
  return (
    <div className="space-y-5">
      {phases.map((ph) => {
        const list = items.filter((i) => i.phase === ph)
        if (!list.length) return null
        return (
          <section key={ph}>
            <div className="mb-2 flex items-center gap-2">
              <Tag className={PHASES[ph].className}>{PHASES[ph].label}</Tag>
              <span className="text-xs text-muted">{list.length} exercice{list.length > 1 ? 's' : ''}</span>
            </div>
            <ul className="space-y-2">
              {list.map((it) => {
                const e = getExercise(it.exerciseId)
                if (!e) return null
                const content = (
                  <>
                    <ExerciseIcon e={e} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-bold">{e.name}</div>
                      <div className="text-sm text-muted">
                        {targetText(it, e, settings.unit)}
                        {ph === 'main' && it.rest > 0 && ` · repos ${it.rest} s`}
                      </div>
                    </div>
                  </>
                )
                return (
                  <li key={it.uid}>
                    {onSelect ? (
                      <button type="button" onClick={() => onSelect(e.id)} className="flex w-full items-center gap-3 rounded-2xl bg-surface p-3 text-left transition active:scale-[0.98]">
                        {content}
                        <ChevronRight className="size-5 shrink-0 text-muted" />
                      </button>
                    ) : (
                      <div className="flex items-center gap-3 rounded-2xl bg-surface p-3">{content}</div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

/** Démarre une séance, en demandant confirmation si une autre est en cours. */
export function useStartWorkout() {
  const nav = useNavigate()
  const { settings } = useApp()
  const [pending, setPending] = useState<WorkoutTemplate | null>(null)

  const begin = async (t: WorkoutTemplate) => {
    const logs = await listLogs()
    await saveActive(buildSession(t, logs, settings.unit))
    nav('/entrainement')
  }

  const start = async (t: WorkoutTemplate) => {
    const active = await getActive()
    if (active) setPending(t)
    else await begin(t)
  }

  const dialog = (
    <Dialog
      open={!!pending}
      onClose={() => setPending(null)}
      icon="⏸️"
      title="Une séance est déjà en cours"
      actions={[
        { label: 'Reprendre la séance en cours', variant: 'primary', onClick: () => nav('/entrainement') },
        { label: 'La remplacer par celle-ci', onClick: () => pending && begin(pending) },
        { label: 'Annuler', variant: 'ghost', onClick: () => setPending(null) },
      ]}
    >
      La séance commencée et non terminée sera perdue si tu la remplaces.
    </Dialog>
  )

  return { start, dialog }
}

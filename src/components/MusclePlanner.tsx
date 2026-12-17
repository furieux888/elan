import { Clock, Lightbulb, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { getExercise } from '../data/exercises'
import { buildTargetedTemplate, estimateSeconds, TARGET_MUSCLES, targetName } from '../lib/generator'
import { MUSCLES, WEEKDAYS } from '../lib/labels'
import { applyWeekIdea, comboTips, selectionWarning, setDayMuscles, WEEK_IDEAS, type WeekIdea } from '../lib/split'
import { fmtDuration } from '../lib/util'
import { useApp } from '../store/AppContext'
import type { Muscle } from '../types'
import { Button, cx, Dialog } from './ui'

const LEGS: Muscle[] = ['quadriceps', 'ischios', 'fessiers', 'mollets']

/** Choix des muscles d'un jour, avec conseils d'association et aperçu de la séance. */
export function DayMuscleEditor({ weekday, initial, onDone, onBack }: { weekday: number; initial: Muscle[]; onDone: (missing: Muscle[]) => void; onBack: () => void }) {
  const { profile } = useApp()
  const [sel, setSel] = useState<Muscle[]>(initial)
  const [saving, setSaving] = useState(false)
  const toggle = (m: Muscle) => setSel((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]))
  const add = (ms: Muscle[]) => setSel((s) => [...s, ...ms.filter((m) => !s.includes(m))])
  const preview = useMemo(() => (profile && sel.length ? buildTargetedTemplate(sel, profile) : null), [sel, profile])
  if (!profile) return null
  const tips = comboTips(sel)
  const warning = selectionWarning(sel)
  const main = preview?.template.items.filter((i) => i.phase === 'main') ?? []
  const legsOn = LEGS.every((m) => sel.includes(m))

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Choisis ce que tu veux travailler {WEEKDAYS[weekday].toLowerCase()}. La séance est composée pour toi, avec échauffement et retour au calme.</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Muscles du jour">
        {TARGET_MUSCLES.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={sel.includes(m)}
            onClick={() => toggle(m)}
            className={cx(
              'flex min-h-12 items-center justify-center rounded-2xl border-2 px-1 text-sm font-bold transition active:scale-95',
              sel.includes(m) ? 'border-primary bg-primary/10' : 'border-transparent bg-surface-2',
            )}
          >
            {MUSCLES[m]}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-pressed={legsOn}
        onClick={() => (legsOn ? setSel((s) => s.filter((m) => !LEGS.includes(m))) : add(LEGS))}
        className={cx('w-full rounded-2xl border-2 px-3 py-2.5 text-sm font-bold transition active:scale-[0.98]', legsOn ? 'border-primary bg-primary/10' : 'border-transparent bg-surface-2')}
      >
        Jambes complètes (quadriceps, ischios, fessiers, mollets)
      </button>

      {tips.length > 0 && (
        <section className="rounded-2xl bg-primary/10 p-3" aria-label="Conseils combo">
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-primary-ink">
            <Lightbulb className="size-4" /> Conseils combo
          </h3>
          <ul className="space-y-2.5">
            {tips.map(({ from, combo }) => (
              <li key={from + combo.with.join()} className="flex items-start gap-2">
                <p className="min-w-0 flex-1 text-sm">
                  <strong>
                    {MUSCLES[from]} + {combo.with.map((m) => MUSCLES[m]).join(' + ')}
                  </strong>{' '}
                  : {combo.why}
                </p>
                <button
                  type="button"
                  onClick={() => add(combo.with)}
                  className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-surface px-3 text-xs font-bold transition active:scale-95"
                >
                  <Plus className="size-3.5" /> Ajouter
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {warning && <p className="rounded-2xl bg-amber-500/15 p-3 text-sm font-semibold text-amber-800 dark:text-amber-200">{warning}</p>}

      {preview && (
        <section className="rounded-2xl bg-surface-2 p-3" aria-label="Aperçu de la séance">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-extrabold">{preview.template.name}</h3>
            <span className="inline-flex shrink-0 items-center gap-1 text-sm text-muted">
              <Clock className="size-3.5" /> ≈ {fmtDuration(estimateSeconds(preview.template.items))}
            </span>
          </div>
          <ol className="mt-2 space-y-1 text-sm">
            {main.map((i, n) => (
              <li key={i.uid} className="flex gap-2">
                <span className="w-4 shrink-0 text-muted">{n + 1}.</span>
                <span className="min-w-0 flex-1">{getExercise(i.exerciseId)?.name}</span>
                <span className="shrink-0 text-muted">
                  {i.sets} × {i.reps ?? `${i.duration} s`}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-muted">+ échauffement et retour au calme. Tu pourras modifier la séance ensuite.</p>
          {preview.missing.length > 0 && (
            <p className="mt-2 text-sm font-semibold text-amber-800 dark:text-amber-200">
              Pas d’exercice possible pour : {preview.missing.map((m) => MUSCLES[m].toLowerCase()).join(', ')} avec ton matériel. Ajoute du matériel dans ton profil (haltères, élastique…).
            </p>
          )}
        </section>
      )}

      <div className="space-y-2 pt-1">
        <Button
          block
          size="lg"
          disabled={!sel.length || saving || main.length === 0}
          onClick={async () => {
            setSaving(true)
            const missing = await setDayMuscles(weekday, sel, profile)
            setSaving(false)
            onDone(missing)
          }}
        >
          {sel.length ? `Valider pour ${WEEKDAYS[weekday].toLowerCase()}` : 'Choisis au moins un muscle'}
        </Button>
        <Button variant="ghost" block onClick={onBack}>
          Retour
        </Button>
      </div>
    </div>
  )
}

/** Semaines toutes prêtes (Poussée / Tirage / Jambes…). */
export function WeekIdeas({ onApplied }: { onApplied: () => void }) {
  const { profile } = useApp()
  const [confirm, setConfirm] = useState<WeekIdea | null>(null)
  if (!profile) return null
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Des semaines classiques, déjà équilibrées. Les séances sont adaptées à ton niveau et ton matériel.</p>
      {WEEK_IDEAS.map((idea) => (
        <section key={idea.id} className="rounded-2xl bg-surface-2 p-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-extrabold">{idea.name}</h3>
            <span className="shrink-0 text-sm font-semibold text-muted">{idea.days} jours</span>
          </div>
          <p className="text-sm text-muted">{idea.description}</p>
          <ol className="mt-2 space-y-0.5 text-sm">
            {idea.sessions.map((s, i) => (
              <li key={i}>
                <span className="font-semibold">{['A', 'B', 'C', 'D', 'E'][i]}.</span> {targetName(s)}
              </li>
            ))}
          </ol>
          <Button size="sm" className="mt-3" onClick={() => setConfirm(idea)}>
            Utiliser cette semaine
          </Button>
        </section>
      ))}
      <Dialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        icon="📅"
        title={`Passer en « ${confirm?.name ?? ''} » ?`}
        actions={[
          {
            label: 'Remplacer mon planning',
            variant: 'primary',
            onClick: async () => {
              if (confirm) await applyWeekIdea(confirm, profile)
              setConfirm(null)
              onApplied()
            },
          },
          { label: 'Annuler', onClick: () => setConfirm(null) },
        ]}
      >
        Ton planning de la semaine sera remplacé ({confirm?.days} séances). Tes séances perso et ton historique sont conservés.
      </Dialog>
    </div>
  )
}

import { CheckCircle2, Lightbulb, XCircle } from 'lucide-react'
import { useParams } from 'react-router-dom'
import { EmptyState, PageHeader, SafetyNote, Tag } from '../components/ui'
import { ExerciseIcon, levelTagClass } from '../components/workout'
import { getExercise } from '../data/exercises'
import { CATEGORIES, EQUIPMENT, LEVELS, MUSCLES } from '../lib/labels'
import type { Exercise } from '../types'

export function ExerciseInfo({ e }: { e: Exercise }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-1.5">
        <Tag className={levelTagClass(e.level)}>{LEVELS[e.level].label}</Tag>
        <Tag>
          {CATEGORIES[e.category].emoji} {CATEGORIES[e.category].label}
        </Tag>
        {e.perSide && <Tag>De chaque côté</Tag>}
        {e.mode === 'time' && <Tag>⏱️ En durée</Tag>}
      </div>

      <section>
        <h3 className="mb-2 text-sm font-bold tracking-wider text-muted uppercase">Muscles ciblés</h3>
        <div className="flex flex-wrap gap-2">
          {e.muscles.map((m, i) => (
            <span key={m} className={i === 0 ? 'rounded-full bg-primary/15 px-3 py-1.5 text-sm font-bold text-primary-ink' : 'rounded-full bg-surface-2 px-3 py-1.5 text-sm font-semibold'}>
              {MUSCLES[m]}
              {i === 0 && ' · principal'}
            </span>
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-bold tracking-wider text-muted uppercase">Matériel</h3>
        <p className="font-semibold">{e.equipment.length ? e.equipment.map((q) => `${EQUIPMENT[q].emoji} ${EQUIPMENT[q].label}`).join(' + ') : '🤸 Aucun, poids du corps'}</p>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-bold tracking-wider text-muted uppercase">Comment faire</h3>
        <ol className="space-y-2">
          {e.instructions.map((s, i) => (
            <li key={i} className="flex gap-3 rounded-2xl bg-surface-2 p-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-energy text-sm font-black text-on-primary">{i + 1}</span>
              <span className="leading-relaxed">{s}</span>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-bold tracking-wider text-muted uppercase">Erreurs à éviter</h3>
        <ul className="space-y-2">
          {e.mistakes.map((s, i) => (
            <li key={i} className="flex gap-3 rounded-2xl bg-red-500/10 p-3">
              <XCircle className="mt-0.5 size-5 shrink-0 text-red-600 dark:text-red-400" />
              <span className="leading-relaxed">{s}</span>
            </li>
          ))}
        </ul>
      </section>

      {e.tip && (
        <div className="flex gap-3 rounded-2xl bg-sky-500/10 p-3">
          <Lightbulb className="mt-0.5 size-5 shrink-0 text-sky-600 dark:text-sky-300" />
          <span className="leading-relaxed">{e.tip}</span>
        </div>
      )}

      <div className="flex gap-3 rounded-2xl bg-emerald-500/10 p-3">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span className="leading-relaxed">Mouvement lent et contrôlé, respiration régulière : expire pendant l’effort.</span>
      </div>
    </div>
  )
}

export function ExerciseDetail() {
  const { id } = useParams()
  const e = id ? getExercise(id) : undefined
  if (!e) {
    return (
      <>
        <PageHeader title="Exercice" back />
        <EmptyState emoji="🤷" title="Exercice introuvable" />
      </>
    )
  }
  return (
    <div>
      <PageHeader title={e.name} back />
      <div className="animate-fade-up space-y-5 px-4">
        <div className="flex items-center gap-4">
          <ExerciseIcon e={e} size="lg" />
          <p className="text-muted">
            {e.mode === 'time' ? 'Exercice en durée' : 'Exercice en répétitions'}
            {e.perSide ? ', à faire de chaque côté' : ''}.
          </p>
        </div>
        <ExerciseInfo e={e} />
        <SafetyNote compact />
      </div>
    </div>
  )
}

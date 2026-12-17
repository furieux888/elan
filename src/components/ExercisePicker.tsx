import { Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { EXERCISES } from '../data/exercises'
import { CATEGORIES, MUSCLES } from '../lib/labels'
import { normalize } from '../lib/text'
import { useApp } from '../store/AppContext'
import type { Category, Phase } from '../types'
import { Chip, Sheet } from './ui'
import { ExerciseRow } from './workout'

const DEFAULT_CAT: Record<Phase, Category | null> = { warmup: 'echauffement', main: null, cooldown: 'etirement' }

export function ExercisePicker({
  open,
  phase,
  onClose,
  onPick,
}: {
  open: boolean
  phase: Phase
  onClose: () => void
  onPick: (exerciseId: string) => void
}) {
  const { profile } = useApp()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<Category | null | undefined>(undefined)
  const [mine, setMine] = useState(true)
  const category = cat === undefined ? DEFAULT_CAT[phase] : cat

  const list = useMemo(() => {
    const words = normalize(q.trim()).split(/\s+/).filter(Boolean)
    return EXERCISES.filter((e) => {
      if (category && e.category !== category) return false
      if (!category && phase === 'main' && (e.category === 'echauffement' || e.category === 'etirement')) return false
      if (mine && profile && !e.equipment.every((x) => profile.equipment.includes(x))) return false
      if (words.length) {
        const hay = normalize(`${e.name} ${e.muscles.map((m) => MUSCLES[m]).join(' ')}`)
        if (!words.every((w) => hay.includes(w))) return false
      }
      return true
    }).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  }, [q, category, mine, profile, phase])

  const close = () => {
    setQ('')
    setCat(undefined)
    onClose()
  }

  return (
    <Sheet open={open} onClose={close} title="Ajouter un exercice">
      <div className="sticky top-0 z-10 -mx-5 space-y-3 bg-surface px-5 pb-3">
        <label className="flex min-h-12 items-center gap-2 rounded-2xl bg-surface-2 px-4">
          <Search className="size-5 text-muted" />
          <span className="sr-only">Rechercher</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher…" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" />
        </label>
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
          <Chip active={!category} onClick={() => setCat(null)}>
            Tous
          </Chip>
          {(Object.keys(CATEGORIES) as Category[]).map((c) => (
            <Chip key={c} active={category === c} onClick={() => setCat(c)}>
              {CATEGORIES[c].emoji} {CATEGORIES[c].label}
            </Chip>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="size-5 accent-[var(--primary)]" />
          Seulement avec mon matériel
        </label>
      </div>
      <ul className="space-y-2">
        {list.map((e) => (
          <li key={e.id}>
            <ExerciseRow
              e={e}
              onClick={() => {
                onPick(e.id)
                close()
              }}
              right={
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                  <Plus className="size-5" strokeWidth={3} />
                </span>
              }
            />
          </li>
        ))}
        {list.length === 0 && <li className="py-8 text-center text-muted">Aucun exercice trouvé.</li>}
      </ul>
    </Sheet>
  )
}

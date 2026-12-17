import { Search, SlidersHorizontal, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Chip, cx, EmptyState, PageHeader, Sheet } from '../components/ui'
import { ExerciseRow } from '../components/workout'
import { EXERCISES } from '../data/exercises'
import { isAvailable } from '../lib/generator'
import { CATEGORIES, EQUIPMENT, LEVELS, MUSCLES } from '../lib/labels'
import { useApp } from '../store/AppContext'
import type { Category, Equipment, Level, Muscle } from '../types'

interface Filters {
  q: string
  category: Category | null
  muscles: Muscle[]
  equipment: (Equipment | 'aucun')[]
  levels: Level[]
  mine: boolean
}

const EMPTY: Filters = { q: '', category: null, muscles: [], equipment: [], levels: [], mine: false }
const KEY = 'elan-exercise-filters'

function loadFilters(): Filters {
  try {
    return { ...EMPTY, ...JSON.parse(sessionStorage.getItem(KEY) ?? '{}') }
  } catch {
    return EMPTY
  }
}

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ')
}

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v]
}

export function Exercises() {
  const nav = useNavigate()
  const { profile } = useApp()
  const [f, setF] = useState<Filters>(loadFilters)
  const [open, setOpen] = useState(false)

  const update = (patch: Partial<Filters>) =>
    setF((cur) => {
      const next = { ...cur, ...patch }
      sessionStorage.setItem(KEY, JSON.stringify(next))
      return next
    })

  const list = useMemo(() => {
    const q = normalize(f.q.trim())
    return EXERCISES.filter((e) => {
      if (f.category && e.category !== f.category) return false
      if (f.muscles.length && !e.muscles.some((m) => f.muscles.includes(m))) return false
      if (f.levels.length && !f.levels.includes(e.level)) return false
      if (f.equipment.length) {
        const ok = f.equipment.some((q) => (q === 'aucun' ? e.equipment.length === 0 : e.equipment.includes(q)))
        if (!ok) return false
      }
      if (f.mine && profile && !e.equipment.every((q) => profile.equipment.includes(q))) return false
      if (q) {
        const hay = normalize([e.name, ...e.muscles.map((m) => MUSCLES[m]), CATEGORIES[e.category].label, ...e.equipment.map((x) => EQUIPMENT[x].label)].join(' '))
        if (!q.split(/\s+/).every((w) => hay.includes(w))) return false
      }
      return true
    }).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  }, [f, profile])

  const extraCount = f.muscles.length + f.equipment.length + f.levels.length + (f.mine ? 1 : 0)

  return (
    <div>
      <PageHeader title="Exercices" subtitle={`${EXERCISES.length} exercices expliqués`} />
      <div className="space-y-3 px-4">
        <div className="flex gap-2">
          <label className="flex min-h-14 flex-1 items-center gap-2 rounded-2xl bg-surface px-4">
            <Search className="size-5 shrink-0 text-muted" />
            <span className="sr-only">Rechercher un exercice</span>
            <input
              type="search"
              value={f.q}
              onChange={(e) => update({ q: e.target.value })}
              placeholder="Squat, dos, haltères…"
              className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
            />
            {f.q && (
              <button type="button" aria-label="Effacer la recherche" onClick={() => update({ q: '' })} className="flex size-10 items-center justify-center">
                <X className="size-5 text-muted" />
              </button>
            )}
          </label>
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={`Filtres${extraCount ? ` (${extraCount} actifs)` : ''}`}
            className={cx('relative flex size-14 items-center justify-center rounded-2xl transition active:scale-95', extraCount ? 'bg-fg text-bg' : 'bg-surface')}
          >
            <SlidersHorizontal className="size-6" />
            {extraCount > 0 && (
              <span className="absolute -top-1 -right-1 flex size-6 items-center justify-center rounded-full bg-primary text-xs font-black text-on-primary">{extraCount}</span>
            )}
          </button>
        </div>

        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <Chip active={!f.category} onClick={() => update({ category: null })}>
            Tous
          </Chip>
          {(Object.keys(CATEGORIES) as Category[]).map((c) => (
            <Chip key={c} active={f.category === c} onClick={() => update({ category: f.category === c ? null : c })}>
              {CATEGORIES[c].emoji} {CATEGORIES[c].label}
            </Chip>
          ))}
        </div>

        <p className="text-sm font-semibold text-muted" aria-live="polite">
          {list.length} résultat{list.length > 1 ? 's' : ''}
        </p>

        {list.length === 0 ? (
          <EmptyState emoji="🔍" title="Aucun exercice trouvé">
            <Button variant="secondary" className="mt-4" onClick={() => update(EMPTY)}>
              Effacer les filtres
            </Button>
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {list.map((e) => (
              <li key={e.id}>
                <ExerciseRow
                  e={e}
                  onClick={() => nav(`/exercices/${e.id}`)}
                  missing={!!profile && !isAvailable(e, { level: 'avance', equipment: profile.equipment })}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title="Filtres">
        <div className="space-y-6">
          <label className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4">
            <span className="font-bold">Seulement avec mon matériel</span>
            <input type="checkbox" checked={f.mine} onChange={(e) => update({ mine: e.target.checked })} className="size-6 accent-[var(--primary)]" />
          </label>
          <fieldset>
            <legend className="mb-2 font-extrabold">Muscles</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(MUSCLES) as Muscle[]).map((m) => (
                <Chip key={m} active={f.muscles.includes(m)} onClick={() => update({ muscles: toggle(f.muscles, m) })}>
                  {MUSCLES[m]}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 font-extrabold">Matériel</legend>
            <div className="flex flex-wrap gap-2">
              <Chip active={f.equipment.includes('aucun')} onClick={() => update({ equipment: toggle(f.equipment, 'aucun') })}>
                🤸 Sans matériel
              </Chip>
              {(Object.keys(EQUIPMENT) as Equipment[]).map((q) => (
                <Chip key={q} active={f.equipment.includes(q)} onClick={() => update({ equipment: toggle(f.equipment, q) })}>
                  {EQUIPMENT[q].emoji} {EQUIPMENT[q].label}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 font-extrabold">Niveau</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(LEVELS) as Level[]).map((l) => (
                <Chip key={l} active={f.levels.includes(l)} onClick={() => update({ levels: toggle(f.levels, l) })}>
                  {LEVELS[l].label}
                </Chip>
              ))}
            </div>
          </fieldset>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => update({ muscles: [], equipment: [], levels: [], mine: false })}>
              Réinitialiser
            </Button>
            <Button className="flex-1" onClick={() => setOpen(false)}>
              Voir {list.length} exercice{list.length > 1 ? 's' : ''}
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}

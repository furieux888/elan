import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ExercisePicker } from '../components/ExercisePicker'
import { Button, Dialog, EmptyState, IconButton, MiniStepper, PageHeader, Tag } from '../components/ui'
import { ExerciseIcon } from '../components/workout'
import { getExercise } from '../data/exercises'
import { getTemplate } from '../lib/db'
import { estimateSeconds } from '../lib/generator'
import { PHASES } from '../lib/labels'
import { defaultCooldown, defaultWarmup, newCustomTemplate, newItem, saveEdited } from '../lib/templates'
import { fmtDuration } from '../lib/util'
import { useApp } from '../store/AppContext'
import type { Phase, TemplateItem, WorkoutTemplate } from '../types'

const PHASE_ORDER: Phase[] = ['warmup', 'main', 'cooldown']

function ItemEditor({
  item,
  onChange,
  onRemove,
  onMove,
  first,
  last,
}: {
  item: TemplateItem
  onChange: (it: TemplateItem) => void
  onRemove: () => void
  onMove: (dir: -1 | 1) => void
  first: boolean
  last: boolean
}) {
  const e = getExercise(item.exerciseId)
  if (!e) return null
  const timed = item.duration != null
  return (
    <div className="rounded-3xl bg-surface p-3">
      <div className="flex items-center gap-2">
        <ExerciseIcon e={e} />
        <div className="min-w-0 flex-1">
          <div className="leading-tight font-bold">{e.name}</div>
          {e.perSide && <div className="text-xs text-muted">De chaque côté</div>}
        </div>
        <IconButton label={`Monter ${e.name}`} disabled={first} onClick={() => onMove(-1)} className="size-9 shrink-0 disabled:opacity-30">
          <ArrowUp className="size-4" />
        </IconButton>
        <IconButton label={`Descendre ${e.name}`} disabled={last} onClick={() => onMove(1)} className="size-9 shrink-0 disabled:opacity-30">
          <ArrowDown className="size-4" />
        </IconButton>
        <IconButton label={`Retirer ${e.name}`} onClick={onRemove} className="size-9 shrink-0 text-red-600 dark:text-red-400">
          <Trash2 className="size-4" />
        </IconButton>
      </div>
      <div className="mt-3 flex gap-2">
        <MiniStepper label="Séries" value={item.sets} min={1} max={10} onChange={(sets) => onChange({ ...item, sets })} />
        {timed ? (
          <MiniStepper label={e.perSide ? 'Durée / côté' : 'Durée'} suffix="s" value={item.duration ?? 30} min={5} max={1800} step={5} onChange={(duration) => onChange({ ...item, duration })} />
        ) : (
          <MiniStepper label={e.perSide ? 'Rép. / côté' : 'Répétitions'} value={item.reps ?? 10} min={1} max={100} onChange={(reps) => onChange({ ...item, reps })} />
        )}
        {item.phase === 'main' && <MiniStepper label="Repos" suffix="s" value={item.rest} min={0} max={600} step={15} onChange={(rest) => onChange({ ...item, rest })} />}
      </div>
    </div>
  )
}

export function TemplateEditor() {
  const { id } = useParams()
  const nav = useNavigate()
  const { profile } = useApp()
  const [draft, setDraft] = useState<WorkoutTemplate | null | undefined>(undefined)
  const [dirty, setDirty] = useState(false)
  const [picker, setPicker] = useState<Phase | null>(null)
  const [leave, setLeave] = useState(false)
  const [warn, setWarn] = useState<string | null>(null)

  useEffect(() => {
    if (!profile) return
    if (!id) setDraft(newCustomTemplate(profile))
    else getTemplate(id).then((t) => setDraft(t ?? null))
  }, [id, profile])

  if (draft === undefined || !profile) return null
  if (draft === null) {
    return (
      <>
        <PageHeader title="Séance" back />
        <EmptyState emoji="🤷" title="Séance introuvable" />
      </>
    )
  }

  const update = (t: WorkoutTemplate) => {
    setDraft(t)
    setDirty(true)
  }
  const setItems = (items: TemplateItem[]) => update({ ...draft, items })
  const byPhase = (ph: Phase) => draft.items.filter((i) => i.phase === ph)

  const move = (it: TemplateItem, dir: -1 | 1) => {
    const list = byPhase(it.phase)
    const i = list.indexOf(it)
    const j = i + dir
    if (j < 0 || j >= list.length) return
    const swapped = [...list]
    ;[swapped[i], swapped[j]] = [swapped[j], swapped[i]]
    setItems(PHASE_ORDER.flatMap((ph) => (ph === it.phase ? swapped : byPhase(ph))))
  }

  const add = (phase: Phase, exerciseId: string) => {
    setItems(PHASE_ORDER.flatMap((ph) => (ph === phase ? [...byPhase(ph), newItem(exerciseId, phase, profile)] : byPhase(ph))))
  }

  const save = async () => {
    if (!draft.name.trim()) return setWarn('Donne un nom à ta séance.')
    if (!byPhase('main').length) return setWarn('Ajoute au moins un exercice au corps de séance.')
    if (!byPhase('warmup').length || !byPhase('cooldown').length) {
      return setWarn('Pour ta sécurité, chaque séance doit avoir un échauffement et un retour au calme. Ajoute-les, ou utilise ceux proposés.')
    }
    await saveEdited(draft)
    nav(`/seances/${draft.id}`, { replace: true })
  }

  const fixSafety = () => {
    const mainIds = byPhase('main').map((i) => i.exerciseId)
    setItems([
      ...(byPhase('warmup').length ? byPhase('warmup') : defaultWarmup(profile)),
      ...byPhase('main'),
      ...(byPhase('cooldown').length ? byPhase('cooldown') : defaultCooldown(profile, mainIds)),
    ])
    setWarn(null)
  }

  const isNew = !id
  return (
    <div>
      <PageHeader
        title={isNew ? 'Nouvelle séance' : 'Modifier la séance'}
        back
        subtitle={`≈ ${fmtDuration(estimateSeconds(draft.items))}`}
        onBack={() => (dirty ? setLeave(true) : nav(-1))}
      />
      <div className="space-y-6 px-4 pb-28">
        <label className="block">
          <span className="mb-1 block text-sm font-bold text-muted">Nom de la séance</span>
          <input
            value={draft.name}
            maxLength={40}
            onChange={(e) => update({ ...draft, name: e.target.value })}
            placeholder="Ex. : Haut du corps express"
            className="w-full rounded-2xl border-2 border-line bg-surface px-4 py-3 text-xl font-bold outline-none focus:border-primary focus-visible:outline-none"
          />
        </label>

        {PHASE_ORDER.map((ph) => {
          const list = byPhase(ph)
          return (
            <section key={ph}>
              <div className="mb-2 flex items-center justify-between">
                <Tag className={PHASES[ph].className}>{PHASES[ph].label}</Tag>
                <span className="text-xs text-muted">{list.length} exercice{list.length > 1 ? 's' : ''}</span>
              </div>
              <div className="space-y-2">
                {list.map((it, i) => (
                  <ItemEditor
                    key={it.uid}
                    item={it}
                    first={i === 0}
                    last={i === list.length - 1}
                    onChange={(n) => setItems(draft.items.map((x) => (x.uid === it.uid ? n : x)))}
                    onRemove={() => setItems(draft.items.filter((x) => x.uid !== it.uid))}
                    onMove={(d) => move(it, d)}
                  />
                ))}
                {ph !== 'main' && list.length === 0 && (
                  <p className="rounded-2xl border border-dashed border-amber-500/60 p-3 text-sm text-muted">
                    {ph === 'warmup' ? 'Un échauffement prépare tes articulations : ne le saute pas.' : 'Le retour au calme aide à récupérer.'}
                  </p>
                )}
                <Button variant="secondary" block size="md" onClick={() => setPicker(ph)}>
                  <Plus className="size-5" /> Ajouter un exercice
                </Button>
              </div>
            </section>
          )
        })}
      </div>

      <div className="pb-safe fixed inset-x-0 bottom-16 z-20 mx-auto max-w-lg bg-gradient-to-t from-bg via-bg to-transparent px-4 pt-6 pb-4">
        <Button size="xl" block onClick={save}>
          Enregistrer
        </Button>
      </div>

      <ExercisePicker open={picker !== null} phase={picker ?? 'main'} onClose={() => setPicker(null)} onPick={(exId) => picker && add(picker, exId)} />

      <Dialog
        open={!!warn}
        onClose={() => setWarn(null)}
        icon="✋"
        title="Presque prêt"
        actions={
          warn?.startsWith('Pour ta sécurité')
            ? [
                { label: 'Ajouter ceux proposés', variant: 'primary', onClick: fixSafety },
                { label: 'Je les choisis moi-même', onClick: () => setWarn(null) },
              ]
            : [{ label: 'OK', variant: 'primary', onClick: () => setWarn(null) }]
        }
      >
        {warn}
      </Dialog>

      <Dialog
        open={leave}
        onClose={() => setLeave(false)}
        title="Quitter sans enregistrer ?"
        actions={[
          { label: 'Quitter', variant: 'danger', onClick: () => nav(-1) },
          { label: 'Continuer la modification', onClick: () => setLeave(false) },
        ]}
      >
        Tes modifications seront perdues.
      </Dialog>
    </div>
  )
}

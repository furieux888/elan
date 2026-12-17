import { Copy, Pencil, Play, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, Dialog, EmptyState, PageHeader, SafetyNote, Tag } from '../components/ui'
import { PhaseList, useStartWorkout } from '../components/workout'
import { getTemplate, saveTemplate } from '../lib/db'
import { estimateSeconds } from '../lib/generator'
import { useDb } from '../lib/hooks'
import { WEEKDAYS } from '../lib/labels'
import { duplicate, removeTemplate } from '../lib/templates'
import { fmtDuration, plural } from '../lib/util'
import { useApp } from '../store/AppContext'

export function TemplateDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { program } = useApp()
  const { start, dialog } = useStartWorkout()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const t = useDb(async () => (id ? ((await getTemplate(id)) ?? null) : null), [id])
  if (t === undefined) return null
  if (t === null) {
    return (
      <>
        <PageHeader title="Séance" back />
        <EmptyState emoji="🤷" title="Séance introuvable" />
      </>
    )
  }
  const main = t.items.filter((i) => i.phase === 'main').length
  const days = program?.days.map((d, i) => (d === t.id ? WEEKDAYS[i] : null)).filter(Boolean) ?? []

  const onDuplicate = async () => {
    const copy = duplicate(t)
    await saveTemplate(copy)
    nav(`/seances/${copy.id}/modifier`, { replace: true })
  }

  return (
    <div>
      <PageHeader title={t.name} back subtitle={`≈ ${fmtDuration(estimateSeconds(t.items))} · ${plural(main, 'exercice', 'exercices')}`} />
      <div className="animate-fade-up space-y-5 px-4 pb-24">
        <div className="flex flex-wrap gap-1.5">
          <Tag className={t.source === 'custom' ? 'bg-primary/15 text-primary-ink' : undefined}>{t.source === 'custom' ? 'Ma séance' : 'Programme'}</Tag>
          {days.length > 0 && <Tag>📅 {days.join(', ')}</Tag>}
        </div>
        {t.description && <p className="text-muted">{t.description}</p>}
        <div className="grid grid-cols-3 gap-2">
          <Button variant="secondary" size="md" className="px-2 text-sm" onClick={() => nav(`/seances/${t.id}/modifier`)}>
            <Pencil className="size-4" /> Modifier
          </Button>
          <Button variant="secondary" size="md" className="px-2 text-sm" onClick={onDuplicate}>
            <Copy className="size-4" /> Dupliquer
          </Button>
          <Button variant="secondary" size="md" className="px-2 text-sm" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="size-4" /> Supprimer
          </Button>
        </div>
        <PhaseList items={t.items} onSelect={(exId) => nav(`/exercices/${exId}`)} />
        <SafetyNote compact />
      </div>
      <div className="pb-safe fixed inset-x-0 bottom-16 z-20 mx-auto max-w-lg bg-gradient-to-t from-bg via-bg to-transparent px-4 pt-6 pb-4">
        <Button size="xl" block onClick={() => start(t)}>
          <Play className="size-6 fill-current" /> Commencer
        </Button>
      </div>
      {dialog}
      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        icon="🗑️"
        title={`Supprimer « ${t.name} » ?`}
        actions={[
          {
            label: 'Supprimer',
            variant: 'danger',
            onClick: async () => {
              await removeTemplate(t.id)
              nav('/seances', { replace: true })
            },
          },
          { label: 'Annuler', onClick: () => setConfirmDelete(false) },
        ]}
      >
        {days.length > 0 ? `Elle est prévue le ${days.join(', ').toLowerCase()} : ces jours deviendront des jours de repos. ` : ''}
        Ton historique n’est pas touché.
      </Dialog>
    </div>
  )
}

import { Play } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, EmptyState, PageHeader, SafetyNote } from '../components/ui'
import { PhaseList, useStartWorkout } from '../components/workout'
import { getTemplate } from '../lib/db'
import { estimateSeconds } from '../lib/generator'
import { useDb } from '../lib/hooks'
import { fmtDuration } from '../lib/util'

export function TemplateDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { start, dialog } = useStartWorkout()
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
  return (
    <div>
      <PageHeader title={t.name} back subtitle={`≈ ${fmtDuration(estimateSeconds(t.items))} · ${main} exercices`} />
      <div className="animate-fade-up space-y-5 px-4 pb-24">
        {t.description && <p className="text-muted">{t.description}</p>}
        <PhaseList items={t.items} onSelect={(exId) => nav(`/exercices/${exId}`)} />
        <SafetyNote compact />
      </div>
      <div className="pb-safe fixed inset-x-0 bottom-16 z-20 mx-auto max-w-lg bg-gradient-to-t from-bg via-bg to-transparent px-4 pt-6 pb-4">
        <Button size="xl" block onClick={() => start(t)}>
          <Play className="size-6 fill-current" /> Commencer
        </Button>
      </div>
      {dialog}
    </div>
  )
}

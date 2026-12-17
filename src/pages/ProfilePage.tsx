import { ChevronRight, Pencil, RefreshCw, Settings as SettingsIcon, WifiOff } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LevelBar, useMotivation } from '../components/rewards'
import { Button, Card, Dialog, IconButton, PageHeader, SafetyNote } from '../components/ui'
import { BADGES } from '../lib/motivation'
import { replaceProgram } from '../lib/db'
import { generateProgram } from '../lib/generator'
import { EQUIPMENT, GOALS, LEVELS } from '../lib/labels'
import { fmtDate } from '../lib/util'
import { useApp } from '../store/AppContext'

export function ProfilePage() {
  const nav = useNavigate()
  const { profile } = useApp()
  const [regen, setRegen] = useState(false)
  const [done, setDone] = useState(false)
  const m = useMotivation()
  if (!profile) return null

  return (
    <div>
      <PageHeader
        title="Profil"
        right={
          <IconButton label="Réglages" onClick={() => nav('/reglages')}>
            <SettingsIcon />
          </IconButton>
        }
      />
      <div className="stagger space-y-4 px-4">
        <Card className="flex items-center gap-4">
          <div className="bg-energy flex size-16 shrink-0 items-center justify-center rounded-full text-3xl font-black text-on-primary">
            {profile.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-2xl font-black">{profile.name}</div>
            <div className="text-sm text-muted">Membre depuis le {fmtDate(profile.createdAt, { day: 'numeric', month: 'long', year: 'numeric' })}</div>
          </div>
        </Card>

        {m && (
          <Card onClick={() => nav('/recompenses')}>
            <LevelBar level={m.level} compact />
            <div className="mt-3 flex items-center justify-between text-sm font-bold">
              <span>
                Récompenses · {m.badges.size}/{BADGES.length} badges
              </span>
              <ChevronRight className="size-5 text-muted" />
            </div>
          </Card>
        )}

        <Card>
          <h2 className="mb-3 text-lg font-extrabold">Mon profil sportif</h2>
          <dl className="space-y-3">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Objectif</dt>
              <dd className="text-right font-bold">
                {GOALS[profile.goal].emoji} {GOALS[profile.goal].label}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Niveau</dt>
              <dd className="text-right font-bold">{LEVELS[profile.level].label}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Rythme</dt>
              <dd className="text-right font-bold">{profile.daysPerWeek} jours / semaine</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="shrink-0 text-muted">Matériel</dt>
              <dd className="text-right font-bold">{profile.equipment.length ? profile.equipment.map((q) => EQUIPMENT[q].label).join(', ') : 'Poids du corps'}</dd>
            </div>
          </dl>
          <Button variant="secondary" block className="mt-4" onClick={() => nav('/profil/modifier')}>
            <Pencil className="size-5" /> Modifier mon profil
          </Button>
          <Button variant="ghost" block className="mt-2" onClick={() => setRegen(true)}>
            <RefreshCw className="size-5" /> Régénérer mon programme
          </Button>
          {done && <p className="mt-2 text-center text-sm font-semibold text-success">Programme régénéré ✓</p>}
        </Card>

        <Card onClick={() => nav('/reglages')} className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-2">
            <SettingsIcon className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold">Réglages</span>
            <span className="block text-sm text-muted">Thème, unités, sons, sauvegarde des données</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted" />
        </Card>

        <SafetyNote />

        <Card className="flex gap-3">
          <WifiOff className="mt-0.5 size-5 shrink-0 text-muted" />
          <p className="text-sm text-muted">
            Élan fonctionne sans compte et sans connexion. Tes données restent uniquement sur cet appareil, dans ce navigateur.
          </p>
        </Card>
      </div>

      <Dialog
        open={regen}
        onClose={() => setRegen(false)}
        icon="🔄"
        title="Régénérer le programme ?"
        actions={[
          {
            label: 'Régénérer',
            variant: 'primary',
            onClick: async () => {
              const { program, templates } = generateProgram(profile)
              await replaceProgram(program, templates)
              setRegen(false)
              setDone(true)
            },
          },
          { label: 'Annuler', onClick: () => setRegen(false) },
        ]}
      >
        Les séances du programme seront recréées avec de nouveaux exercices adaptés à ton profil. Ton historique est conservé.
      </Dialog>
    </div>
  )
}

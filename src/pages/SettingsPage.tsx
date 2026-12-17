import { Download, Monitor, Moon, RefreshCw, Sun, Trash2, Upload, Volume2 } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, cx, Dialog, PageHeader } from '../components/ui'
import { backupFileName, downloadJson, parseBackup } from '../lib/backup'
import { clearAll, dumpAll, restoreAll, type Backup } from '../lib/db'
import { BUILD_DATE, checkForUpdate } from '../lib/pwa'
import { signal, unlockAudio } from '../lib/sound'
import { fmtDate } from '../lib/util'
import { useApp } from '../store/AppContext'
import type { Settings } from '../types'

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { v: T; label: string; icon?: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-2xl bg-surface-2 p-1" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={cx(
            'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-bold transition [&>svg]:size-4 [&>svg]:shrink-0',
            value === o.v ? 'bg-surface text-fg shadow-sm' : 'text-muted',
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Toggle({ label, hint, checked, disabled, onChange }: { label: string; hint?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-12 w-full items-center gap-3 text-left disabled:opacity-50"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{label}</span>
        {hint && <span className="block text-sm text-muted">{hint}</span>}
      </span>
      <span className={cx('relative h-8 w-14 shrink-0 rounded-full transition-colors', checked ? 'bg-energy' : 'bg-surface-2 ring-1 ring-line ring-inset')}>
        <span className={cx('absolute top-1 size-6 rounded-full bg-white shadow transition-[left]', checked ? 'left-7' : 'left-1')} />
      </span>
    </button>
  )
}

export function SettingsPage() {
  const nav = useNavigate()
  const { settings, updateSettings } = useApp()
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<Backup | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [reset, setReset] = useState(false)
  const [update, setUpdate] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const lookForUpdate = async () => {
    setChecking(true)
    setUpdate(null)
    try {
      const r = await checkForUpdate()
      setUpdate(
        r === 'found'
          ? 'Nouvelle version trouvée : l’appli va redémarrer dans un instant…'
          : r === 'none'
            ? 'Tu as la dernière version ✓'
            : 'Impossible de vérifier pour l’instant (pas de connexion ?).',
      )
    } catch {
      setUpdate('Impossible de vérifier pour l’instant (pas de connexion ?).')
    }
    setChecking(false)
  }
  const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator
  const set = (patch: Partial<Settings>) => {
    setMessage(null)
    return updateSettings(patch)
  }

  const exportData = async () => {
    const data = await dumpAll()
    downloadJson(data, backupFileName())
    setMessage(`Sauvegarde téléchargée : ${data.logs.length} séance${data.logs.length > 1 ? 's' : ''} dans l’historique.`)
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setMessage(null)
    const res = parseBackup(await file.text())
    if (typeof res === 'string') setError(res)
    else setPending(res)
    if (fileRef.current) fileRef.current.value = ''
  }

  const confirmImport = async () => {
    if (!pending) return
    await restoreAll(pending)
    setPending(null)
    setMessage('Données importées ✓')
  }

  return (
    <div>
      <PageHeader title="Réglages" back />
      <div className="stagger space-y-4 px-4">
        <Card className="space-y-3">
          <h2 className="text-lg font-extrabold">Apparence</h2>
          <Segmented
            label="Thème"
            value={settings.theme}
            onChange={(theme) => set({ theme })}
            options={[
              { v: 'dark', label: 'Sombre', icon: <Moon /> },
              { v: 'light', label: 'Clair', icon: <Sun /> },
              { v: 'system', label: 'Auto', icon: <Monitor /> },
            ]}
          />
          {settings.theme === 'system' && <p className="text-sm text-muted">Suit le thème de ton téléphone.</p>}
        </Card>

        <Card className="space-y-3">
          <h2 className="text-lg font-extrabold">Unité de poids</h2>
          <Segmented
            label="Unité de poids"
            value={settings.unit}
            onChange={(unit) => set({ unit })}
            options={[
              { v: 'kg', label: 'Kilogrammes (kg)' },
              { v: 'lb', label: 'Livres (lb)' },
            ]}
          />
          <p className="text-sm text-muted">Les charges déjà enregistrées sont converties automatiquement.</p>
        </Card>

        <Card>
          <h2 className="mb-1 text-lg font-extrabold">Sons et vibrations</h2>
          <p className="mb-2 text-sm text-muted">Pour les fins de repos, les chronos et les changements de phase.</p>
          <div className="divide-y divide-line">
            <Toggle label="Sons" checked={settings.sound} onChange={(sound) => set({ sound })} />
            <Toggle
              label="Vibrations"
              hint={canVibrate ? undefined : 'Non prises en charge par ce navigateur (c’est le cas sur iPhone).'}
              checked={settings.vibration && canVibrate}
              disabled={!canVibrate}
              onChange={(vibration) => set({ vibration })}
            />
          </div>
          <Button
            variant="secondary"
            block
            className="mt-3"
            disabled={!settings.sound && !(settings.vibration && canVibrate)}
            onClick={() => {
              unlockAudio()
              signal('end', settings)
            }}
          >
            <Volume2 className="size-5" /> Tester
          </Button>
          <p className="mt-2 text-xs text-muted">Sur iPhone, le bouton silencieux coupe aussi les sons de l’appli.</p>
        </Card>

        <Card>
          <h2 className="mb-1 text-lg font-extrabold">Mes données</h2>
          <p className="mb-3 text-sm text-muted">
            Tout reste sur cet appareil. Fais une sauvegarde de temps en temps, et pour changer de téléphone : exporte ici, puis importe le fichier sur le nouveau.
          </p>
          <div className="space-y-2">
            <Button variant="secondary" block onClick={exportData}>
              <Download className="size-5" /> Exporter mes données
            </Button>
            <Button variant="secondary" block onClick={() => fileRef.current?.click()}>
              <Upload className="size-5" /> Importer une sauvegarde
            </Button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" aria-label="Fichier de sauvegarde" onChange={(e) => onFile(e.target.files?.[0])} />
          </div>
          {message && (
            <p className="mt-3 text-sm font-semibold text-success" role="status">
              {message}
            </p>
          )}
          {error && (
            <p className="mt-3 text-sm font-semibold text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          )}
        </Card>

        <Card>
          <h2 className="mb-1 text-lg font-extrabold">Application</h2>
          <p className="mb-3 text-sm text-muted">
            Version du {fmtDate(Date.parse(BUILD_DATE), { day: 'numeric', month: 'long', year: 'numeric' })} à {new Date(BUILD_DATE).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}.
            Les mises à jour s’installent toutes seules quand tu ouvres l’appli avec une connexion.
          </p>
          <Button variant="secondary" block onClick={lookForUpdate} disabled={checking}>
            <RefreshCw className={cx('size-5', checking && 'animate-spin')} /> {checking ? 'Recherche…' : 'Rechercher une mise à jour'}
          </Button>
          {update && (
            <p className="mt-3 text-sm font-semibold" role="status">
              {update}
            </p>
          )}
        </Card>

        <Card>
          <h2 className="mb-1 text-lg font-extrabold">Recommencer à zéro</h2>
          <p className="mb-3 text-sm text-muted">Efface ton profil, tes séances, ton historique et tes défis sur cet appareil.</p>
          <Button variant="danger" block onClick={() => setReset(true)}>
            <Trash2 className="size-5" /> Effacer toutes mes données
          </Button>
        </Card>
        <p className="pb-2 text-center text-xs text-muted">Élan · fonctionne sans compte et hors connexion</p>
      </div>

      <Dialog
        open={!!pending}
        onClose={() => setPending(null)}
        icon="📥"
        title="Importer cette sauvegarde ?"
        actions={[
          { label: 'Remplacer mes données', variant: 'danger', onClick: confirmImport },
          { label: 'Annuler', onClick: () => setPending(null) },
        ]}
      >
        {pending && (
          <>
            <p>
              Sauvegarde de {String((pending.kv.profile as { name?: string })?.name ?? '')} du {fmtDate(pending.exportedAt, { day: 'numeric', month: 'long', year: 'numeric' })} :{' '}
              {pending.logs.length} séance{pending.logs.length > 1 ? 's' : ''} dans l’historique, {pending.templates.length} séance{pending.templates.length > 1 ? 's' : ''} enregistrée
              {pending.templates.length > 1 ? 's' : ''}.
            </p>
            <p className="mt-2 font-semibold text-fg">Toutes les données actuelles de cet appareil seront remplacées.</p>
          </>
        )}
      </Dialog>

      <Dialog
        open={reset}
        onClose={() => setReset(false)}
        icon="⚠️"
        title="Tout effacer ?"
        actions={[
          {
            label: 'Oui, tout effacer',
            variant: 'danger',
            onClick: async () => {
              setReset(false)
              await clearAll()
              nav('/bienvenue', { replace: true })
            },
          },
          { label: 'Annuler', variant: 'primary', onClick: () => setReset(false) },
        ]}
      >
        C’est définitif. Pense à exporter tes données avant si tu veux les garder.
      </Dialog>
    </div>
  )
}

import { useNavigate, useParams } from 'react-router-dom'
import { Confetti } from '../components/Confetti'
import { Button, cx, EmptyState, Stat } from '../components/ui'
import { paceText } from '../lib/cardio'
import { getLog, listLogs, saveLog } from '../lib/db'
import { useDb } from '../lib/hooks'
import { fmtDuration, fmtNumber, toDisplayWeight } from '../lib/util'
import { useApp } from '../store/AppContext'

export const FEELINGS = [
  { v: 1, emoji: '😫', label: 'À bout' },
  { v: 2, emoji: '😮‍💨', label: 'Difficile' },
  { v: 3, emoji: '🙂', label: 'Correct' },
  { v: 4, emoji: '😄', label: 'Bien' },
  { v: 5, emoji: '🤩', label: 'Au top' },
]

const CHEERS = ['Énorme !', 'Bravo !', 'Quelle séance !', 'Tu assures !', 'Mission accomplie !']

export function Celebration() {
  const { id } = useParams()
  const nav = useNavigate()
  const { profile, settings } = useApp()
  const data = useDb(async () => ({ log: id ? await getLog(id) : undefined, count: (await listLogs()).length }), [id])
  if (!data) return null
  const { log, count } = data
  if (!log) {
    return (
      <EmptyState emoji="🤷" title="Séance introuvable">
        <Button className="mt-4" onClick={() => nav('/', { replace: true })}>
          Accueil
        </Button>
      </EmptyState>
    )
  }
  const exercises = log.items.filter((i) => i.phase === 'main' && i.sets.some((s) => s.done)).length
  const cheer = CHEERS[count % CHEERS.length]
  return (
    <div className="pt-safe mx-auto flex min-h-dvh max-w-lg flex-col px-5">
      <Confetti />
      <div className="flex-1 pt-6 text-center">
        <div className="animate-pop text-7xl">🏆</div>
        <h1 className="animate-fade-up mt-4 text-4xl font-black tracking-tight">
          <span className="text-energy">{cheer}</span>
        </h1>
        <p className="animate-fade-up mt-2 text-lg text-muted">
          {profile?.name ? `${profile.name}, tu` : 'Tu'} as terminé « {log.name} ».
          {count === 1 ? ' Ta toute première séance !' : ` C’est ta ${count}e séance.`}
        </p>

        <div className="animate-fade-up mt-6 rounded-3xl bg-surface p-4">
          <h2 className="font-extrabold">Comment tu te sens ?</h2>
          <div className="mt-3 flex justify-between gap-1" role="radiogroup" aria-label="Ressenti">
            {FEELINGS.map((f) => (
              <button
                key={f.v}
                type="button"
                role="radio"
                aria-checked={log.feeling === f.v}
                onClick={() => saveLog({ ...log, feeling: f.v })}
                className={cx(
                  'flex flex-1 flex-col items-center gap-1 rounded-2xl py-2 transition active:scale-90',
                  log.feeling === f.v ? 'bg-primary/15 ring-2 ring-primary' : 'bg-surface-2',
                )}
              >
                <span className="text-3xl">{f.emoji}</span>
                <span className="text-[11px] font-semibold text-muted">{f.label}</span>
              </button>
            ))}
          </div>
          {log.feeling != null && log.feeling <= 2 && (
            <p className="mt-3 text-sm text-muted">Écoute ton corps : prends un vrai jour de repos, dors bien, et allège la prochaine séance si besoin.</p>
          )}
        </div>
        {log.kind === 'cardio' ? (
          <div className="stagger mt-4 grid grid-cols-2 gap-3 text-left">
            <Stat label="Durée" value={fmtDuration(log.durationSec)} />
            <Stat label="Distance" value={log.cardio?.distanceKm ? `${fmtNumber(log.cardio.distanceKm)} km` : '–'} />
            {paceText(log.durationSec, log.cardio?.distanceKm) && (
              <div className="col-span-2">
                <Stat label="Allure moyenne" value={<span className="text-xl">{paceText(log.durationSec, log.cardio?.distanceKm)}</span>} />
              </div>
            )}
          </div>
        ) : (
          <div className="stagger mt-4 grid grid-cols-2 gap-3 text-left">
            <Stat label="Durée" value={fmtDuration(log.durationSec)} />
            <Stat label="Exercices" value={exercises} />
            <Stat label="Séries" value={log.setsDone} />
            <Stat label={`${settings.unit} soulevés`} value={fmtNumber(Math.round(toDisplayWeight(log.volume, settings.unit)))} />
          </div>
        )}

      </div>
      <div className="pb-safe sticky bottom-0 space-y-2 bg-bg pt-4 pb-5">
        <Button size="xl" block onClick={() => nav('/', { replace: true })}>
          Retour à l’accueil
        </Button>
        <Button variant="ghost" block onClick={() => nav(`/historique/${log.id}`, { replace: true })}>
          Voir le détail
        </Button>
      </div>
    </div>
  )
}

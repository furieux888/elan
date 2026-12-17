import { useNavigate, useParams } from 'react-router-dom'
import { Confetti } from '../components/Confetti'
import { Button, cx, EmptyState, Stat } from '../components/ui'
import { paceText } from '../lib/cardio'
import { getChallenges, getLog, listLogs, saveLog } from '../lib/db'
import { rewardsFor } from '../lib/motivation'
import { newRecordsIn } from '../lib/records'
import { getExercise } from '../data/exercises'
import { LevelBar, useRecordFormat } from '../components/rewards'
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
  const { profile, settings, program } = useApp()
  const fmtRecord = useRecordFormat()
  const data = useDb(async () => {
    const [log, logs, challenges] = await Promise.all([id ? getLog(id) : undefined, listLogs(), getChallenges()])
    return { log, logs, challenges, count: logs.length }
  }, [id])
  if (!data) return null
  const { log, count, logs, challenges } = data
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
  const rewards = rewardsFor(log, logs, program, challenges)
  const records = newRecordsIn(log, logs)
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
        <section className="animate-fade-up mt-4 rounded-3xl bg-surface p-4 text-left" aria-label="Récompenses">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-extrabold">Récompenses</h2>
            <span className="animate-pop text-energy text-2xl font-black">+{rewards.points} pts</span>
          </div>
          {rewards.levelUp && (
            <div className="animate-pop mb-3 rounded-2xl bg-primary/15 p-3 text-center">
              <div className="text-3xl">{rewards.levelUp.emoji}</div>
              <div className="text-lg font-black">Niveau {rewards.levelUp.level} atteint !</div>
              <div className="text-sm font-bold text-primary-ink">{rewards.levelUp.title}</div>
            </div>
          )}
          {!rewards.levelUp && <LevelBar level={rewards.current} compact />}
          {(rewards.newBadges.length > 0 || records.length > 0) && (
            <ul className="mt-3 space-y-2">
              {rewards.newBadges.map((b) => (
                <li key={b.id} className="flex items-center gap-3 rounded-2xl bg-surface-2 p-2.5">
                  <span className="text-3xl">{b.emoji}</span>
                  <span>
                    <span className="block text-xs font-bold text-primary-ink uppercase">Nouveau badge</span>
                    <span className="block font-extrabold">{b.name}</span>
                  </span>
                </li>
              ))}
              {records.map((r) => (
                <li key={r.exerciseId} className="flex items-center gap-3 rounded-2xl bg-surface-2 p-2.5">
                  <span className="text-3xl">📈</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-primary-ink uppercase">Nouveau record</span>
                    <span className="block truncate font-extrabold">{getExercise(r.exerciseId)?.name}</span>
                  </span>
                  <span className="font-black tabular-nums">{fmtRecord(r.kind, r.value)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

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

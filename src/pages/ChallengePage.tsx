import { Check, Play, Timer, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Confetti } from '../components/Confetti'
import { useMotivation } from '../components/rewards'
import { Button, Card, cx, Dialog, EmptyState, PageHeader, ProgressRing, SafetyNote, Stat } from '../components/ui'
import { ExerciseRow } from '../components/workout'
import { getExercise } from '../data/exercises'
import { getChallenges, listLogs, saveChallenges } from '../lib/db'
import { useNow, useWakeLock } from '../lib/hooks'
import {
  BADGES,
  CHALLENGE_DAY_POINTS,
  CHALLENGE_DAYS,
  CHALLENGE_DONE_POINTS,
  CHALLENGE_PASS,
  EFFORT_DAYS,
  challengeDay,
  challengeStreak,
  challengeTarget,
  dayStatus,
  fmtTarget,
  getChallenge,
  isOver,
  isRestDay,
  isSuccess,
  motivation,
  remainingEffortDays,
  startChallenge,
  validateToday,
  type BadgeDef,
  type ChallengeState,
  type DayStatus,
} from '../lib/motivation'
import { signal, unlockAudio } from '../lib/sound'
import { fmtDate } from '../lib/util'
import { useApp } from '../store/AppContext'

const PREP_SEC = 5

const DAY_CLASS: Record<DayStatus, string> = {
  done: 'bg-energy text-on-primary',
  rest: 'bg-surface-2 text-muted',
  missed: 'bg-surface-2 text-muted line-through opacity-60',
  today: 'border-2 border-dashed border-primary text-primary-ink',
  future: 'bg-surface-2/50 text-muted',
}
const DAY_LABEL: Record<DayStatus, string> = { done: 'validé', rest: 'repos', missed: 'manqué', today: 'aujourd’hui, à faire', future: 'à venir' }

interface Reward {
  points: number
  success: boolean
  badges: BadgeDef[]
}

/** Chrono du défi : 5 s de préparation puis le temps demandé. */
function ChallengeTimer({ seconds, onDone, onCancel }: { seconds: number; onDone: () => void; onCancel: () => void }) {
  const { settings } = useApp()
  const [startAt] = useState(() => Date.now())
  const now = useNow(true, 200)
  const lastTick = useRef<number | null>(null)
  const finished = useRef(false)
  useWakeLock(true)
  const prepLeft = Math.ceil((startAt + PREP_SEC * 1000 - now) / 1000)
  const prep = prepLeft > 0
  const left = Math.max(0, Math.ceil((startAt + (PREP_SEC + seconds) * 1000 - now) / 1000))
  const shown = prep ? prepLeft : left

  useEffect(() => {
    if (finished.current) return
    if (!prep && left === 0) {
      finished.current = true
      signal('finish', settings)
      onDone()
      return
    }
    if (shown <= 3 && shown > 0 && lastTick.current !== shown) {
      lastTick.current = shown
      signal('tick', settings)
    }
    if (!prep && lastTick.current !== -1 && left === seconds) {
      lastTick.current = -1
      signal('switch', settings)
    }
  }, [prep, left, shown, seconds, settings, onDone])

  return (
    <div className="pt-safe fixed inset-0 z-40 flex flex-col items-center justify-center gap-6 bg-bg px-6 text-center">
      <p className="text-lg font-bold text-muted">{prep ? 'Mets-toi en position…' : 'Tiens bon !'}</p>
      <ProgressRing value={prep ? 1 - prepLeft / PREP_SEC : 1 - left / seconds} color={prep ? 'var(--muted)' : undefined}>
        <span className="text-7xl font-black tabular-nums" aria-live="polite">
          {shown}
        </span>
        <span className="text-sm font-semibold text-muted">secondes</span>
      </ProgressRing>
      <p className="max-w-xs text-sm text-muted">Douleur ou gêne inhabituelle ? Arrête-toi tout de suite.</p>
      <Button variant="secondary" size="lg" onClick={onCancel}>
        <X className="size-5" /> Arrêter
      </Button>
    </div>
  )
}

export function ChallengePage() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const { profile, program } = useApp()
  const m = useMotivation()
  const [timer, setTimer] = useState(false)
  const [abandon, setAbandon] = useState(false)
  const [reward, setReward] = useState<Reward | null>(null)
  const def = getChallenge(id)
  if (!def) {
    return (
      <EmptyState emoji="🤷" title="Défi introuvable">
        <Button className="mt-4" onClick={() => nav('/recompenses')}>
          Voir les défis
        </Button>
      </EmptyState>
    )
  }
  if (!m || !profile) return null

  const mine = m.challenges.filter((c) => c.id === id).sort((a, b) => b.startedAt - a.startedAt)
  const c = mine[0]
  const running = c && !isOver(c) ? c : undefined
  const level = running?.level ?? profile.level
  const target = (day: number) => challengeTarget(def, day, level)

  /** Enregistre la liste des défis et calcule ce qui vient d'être gagné. */
  const commit = async (update: (list: ChallengeState[]) => ChallengeState[], celebrate: boolean) => {
    const [list, logs] = await Promise.all([getChallenges(), listLogs()])
    const next = update(list)
    const before = motivation(logs, program, list)
    const after = motivation(logs, program, next)
    await saveChallenges(next)
    const badges = BADGES.filter((b) => after.badges.has(b.id) && !before.badges.has(b.id))
    const wonBefore = list.filter(isSuccess).length
    const wonAfter = next.filter(isSuccess).length
    if (celebrate || badges.length) setReward({ points: after.points - before.points, success: wonAfter > wonBefore, badges })
  }

  const start = () => {
    unlockAudio()
    commit((list) => [...list, startChallenge(id, profile.level)], false)
  }
  const validate = () => {
    setTimer(false)
    commit((list) => list.map((x) => (x === list.find((y) => y.id === id && !isOver(y)) ? validateToday(x) : x)), true)
  }
  const doAbandon = () => {
    setAbandon(false)
    commit((list) => list.map((x) => (x.id === id && !isOver(x) ? { ...x, finishedAt: Date.now(), abandoned: true } : x)), false)
  }

  return (
    <div>
      <PageHeader title={def.name} back />
      <div className="stagger space-y-4 px-4">
        {running ? (
          <RunningView
            c={running}
            target={target}
            fmt={(v) => fmtTarget(def, v)}
            unit={def.unit}
            cardio={def.cardio}
            onTimer={() => {
              unlockAudio()
              setTimer(true)
            }}
            onValidate={validate}
          />
        ) : (
          <>
            {c && (
              <Card className="text-center">
                <div className="text-5xl">{isSuccess(c) ? '🏆' : c.abandoned ? '🏳️' : '🏁'}</div>
                <h2 className="mt-2 text-2xl font-black">{isSuccess(c) ? 'Défi relevé !' : c.abandoned ? 'Défi abandonné' : 'Défi terminé'}</h2>
                <p className="text-muted">
                  {c.done.length} jour{c.done.length > 1 ? 's' : ''} validé{c.done.length > 1 ? 's' : ''} sur {EFFORT_DAYS}, commencé le {fmtDate(c.startedAt, { day: 'numeric', month: 'long' })}.
                  {!isSuccess(c) && ' Chaque essai compte : retente-le quand tu veux.'}
                </p>
              </Card>
            )}
            <Card>
              <div className="text-5xl">{def.emoji}</div>
              <p className="mt-2">{def.description}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Stat label="Jour 1" value={fmtTarget(def, target(1))} />
                <Stat label="Jour 30" value={fmtTarget(def, target(30))} />
              </div>
              <p className="mt-3 text-sm text-muted">
                Objectif adapté à ton niveau, qui augmente un peu chaque jour. Jours {[7, 14, 21, 28].join(', ')} : repos. Valide au moins {CHALLENGE_PASS} jours sur {EFFORT_DAYS} pour
                réussir le défi.
              </p>
              <Button size="xl" block className="mt-4" onClick={start}>
                <Play className="size-6 fill-current" /> {c ? 'Recommencer le défi' : 'Commencer le défi'}
              </Button>
            </Card>
          </>
        )}

        {def.exercises.length > 0 && (
          <section>
            <h2 className="mb-2 text-lg font-extrabold">{def.exercises.length > 1 ? 'Les exercices' : 'L’exercice'}</h2>
            <ul className="space-y-2">
              {def.exercises.map((x) => {
                const e = getExercise(x)
                return e ? (
                  <li key={x}>
                    <ExerciseRow e={e} onClick={() => nav(`/exercices/${x}`)} />
                  </li>
                ) : null
              })}
            </ul>
          </section>
        )}
        <Card>
          <h2 className="font-extrabold">💡 Conseil</h2>
          <p className="mt-1 text-muted">{def.tip}</p>
        </Card>
        <SafetyNote compact />

        {running && (
          <Button variant="ghost" block onClick={() => setAbandon(true)}>
            Abandonner ce défi
          </Button>
        )}
      </div>

      {timer && running && <ChallengeTimer seconds={target(challengeDay(running))} onDone={validate} onCancel={() => setTimer(false)} />}

      <Dialog
        open={abandon}
        onClose={() => setAbandon(false)}
        icon="🏳️"
        title="Abandonner le défi ?"
        actions={[
          { label: 'Abandonner', variant: 'danger', onClick: doAbandon },
          { label: 'Continuer le défi', variant: 'primary', onClick: () => setAbandon(false) },
        ]}
      >
        Tes jours validés et tes points sont conservés. Tu pourras le recommencer plus tard.
      </Dialog>

      {reward && (
        <>
          {(reward.points > 0 || reward.success) && <Confetti count={reward.success ? 90 : 40} />}
          <Dialog
            open
            onClose={() => setReward(null)}
            icon={reward.success ? '🏆' : reward.points > 0 ? '🎉' : '🏅'}
            title={reward.success ? 'Défi relevé !' : reward.points > 0 ? 'Jour validé !' : 'Nouveau badge !'}
            actions={[{ label: 'Super !', variant: 'primary', onClick: () => setReward(null) }]}
          >
            {reward.points > 0 && (
              <p className="text-lg font-black text-fg">
                +{reward.points} pts{' '}
                <span className="text-sm font-semibold text-muted">
                  ({CHALLENGE_DAY_POINTS} pour le jour{reward.success ? `, ${CHALLENGE_DONE_POINTS} de bonus` : ''})
                </span>
              </p>
            )}
            {reward.badges.map((b) => (
              <p key={b.id} className="mt-2 flex items-center gap-2 font-bold text-fg">
                <span className="text-2xl">{b.emoji}</span> Badge « {b.name} » débloqué
              </p>
            ))}
            {reward.points > 0 && !reward.success && <p className="mt-2">Reviens demain pour la suite !</p>}
          </Dialog>
        </>
      )}
    </div>
  )
}

function RunningView({
  c,
  target,
  fmt,
  unit,
  cardio,
  onTimer,
  onValidate,
}: {
  c: ChallengeState
  target: (day: number) => number
  fmt: (v: number) => string
  unit: 'reps' | 'sec' | 'min'
  cardio?: boolean
  onTimer: () => void
  onValidate: () => void
}) {
  const nav = useNavigate()
  const day = challengeDay(c)
  const status = dayStatus(c, day)
  const nextEffort = (() => {
    for (let d = day + 1; d <= CHALLENGE_DAYS; d++) if (!isRestDay(d)) return d
    return null
  })()
  const streak = challengeStreak(c)
  const reachable = c.done.length + remainingEffortDays(c) >= CHALLENGE_PASS

  return (
    <>
      <section className={cx('overflow-hidden rounded-[28px] p-5', status === 'today' ? 'bg-energy text-on-primary' : 'bg-surface')}>
        <div className={cx('text-sm font-bold tracking-wider uppercase', status === 'today' ? 'opacity-80' : 'text-muted')}>
          Jour {day} / {CHALLENGE_DAYS}
        </div>
        {status === 'today' && (
          <>
            <div className="mt-1 text-5xl font-black tracking-tight">{fmt(target(day))}</div>
            <p className="mt-1 font-semibold opacity-90">Ton défi du jour. Tu peux le découper en plusieurs fois.</p>
            <div className="mt-5 space-y-2">
              {unit === 'sec' && (
                <Button size="xl" block variant="inverse" onClick={onTimer}>
                  <Timer className="size-6" /> Lancer le chrono
                </Button>
              )}
              {cardio && (
                <Button size="lg" block variant="inverse" onClick={() => nav('/cardio?onglet=chrono')}>
                  <Timer className="size-5" /> Ouvrir le chronomètre
                </Button>
              )}
              <Button size={unit === 'sec' ? 'lg' : 'xl'} block variant={unit === 'sec' ? 'ghost' : 'inverse'} className={unit === 'sec' ? 'text-on-primary' : ''} onClick={onValidate}>
                <Check className="size-6" /> C’est fait !
              </Button>
            </div>
          </>
        )}
        {status === 'done' && (
          <>
            <div className="mt-1 text-3xl font-black">Validé ✓</div>
            <p className="mt-1 text-muted">
              {nextEffort ? `Rendez-vous demain${isRestDay(day + 1) ? ' pour un jour de repos, puis' : ''} : ${fmt(target(nextEffort))}.` : 'Dernier jour validé, bravo !'}
            </p>
          </>
        )}
        {status === 'rest' && (
          <>
            <div className="mt-1 text-3xl font-black">Jour de repos 😌</div>
            <p className="mt-1 text-muted">Il est prévu : ta série continue. {nextEffort && `Demain : ${fmt(target(nextEffort))}.`}</p>
          </>
        )}
      </section>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="série" value={`${streak} 🔥`} />
        <Stat label={`validés / ${EFFORT_DAYS}`} value={c.done.length} />
        <Stat label="points" value={c.done.length * CHALLENGE_DAY_POINTS} />
      </div>
      {!reachable && (
        <p className="rounded-2xl bg-surface p-3 text-sm text-muted">
          Il ne reste plus assez de jours pour atteindre {CHALLENGE_PASS} jours validés, mais chaque jour compte encore pour tes points et ta forme.
        </p>
      )}

      <Card>
        <h2 className="mb-3 text-lg font-extrabold">Mes 30 jours</h2>
        <ol className="grid grid-cols-6 gap-2">
          {Array.from({ length: CHALLENGE_DAYS }, (_, i) => i + 1).map((d) => {
            const st = dayStatus(c, d)
            return (
              <li
                key={d}
                aria-label={`Jour ${d} : ${DAY_LABEL[st]}`}
                className={cx('flex aspect-square items-center justify-center rounded-xl text-sm font-black tabular-nums', DAY_CLASS[st], d === day && st !== 'today' && 'ring-2 ring-fg')}
              >
                {st === 'done' ? '✓' : st === 'rest' ? 'z' : d}
              </li>
            )
          })}
        </ol>
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <span className="bg-energy size-3 rounded" /> Validé
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-3 rounded border-2 border-dashed border-primary" /> Aujourd’hui
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-3 rounded bg-surface-2" /> Repos (z) / à venir
          </span>
        </div>
      </Card>
    </>
  )
}

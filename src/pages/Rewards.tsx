import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BadgeTile, LevelBar, useMotivation } from '../components/rewards'
import { Card, PageHeader, Sheet, Tag } from '../components/ui'
import {
  BADGES,
  CHALLENGE_DAY_POINTS,
  CHALLENGE_DAYS,
  CHALLENGE_DONE_POINTS,
  CHALLENGES,
  challengeDay,
  dayStatus,
  isOver,
  isSuccess,
  type BadgeDef,
  type ChallengeState,
} from '../lib/motivation'
import { fmtNumber } from '../lib/util'

export function challengeBadge(c: ChallengeState | undefined): { text: string; className: string } | null {
  if (!c) return null
  if (isOver(c)) return isSuccess(c) ? { text: 'Réussi 🏆', className: 'bg-success/15 text-success' } : null
  const day = Math.min(challengeDay(c), CHALLENGE_DAYS)
  const st = dayStatus(c, day)
  if (st === 'done') return { text: `Jour ${day} validé ✓`, className: 'bg-success/15 text-success' }
  if (st === 'rest') return { text: `Jour ${day} · repos`, className: 'bg-surface-2 text-muted' }
  return { text: `Jour ${day} à faire`, className: 'bg-primary/15 text-primary-ink' }
}

export function Rewards() {
  const nav = useNavigate()
  const m = useMotivation()
  const [badge, setBadge] = useState<BadgeDef | null>(null)
  if (!m) return null
  const latest = (id: string) => m.challenges.filter((c) => c.id === id).sort((a, b) => b.startedAt - a.startedAt)[0]
  const sorted = [...CHALLENGES].sort((a, b) => Number(!!latest(b.id) && !isOver(latest(b.id)!)) - Number(!!latest(a.id) && !isOver(latest(a.id)!)))

  return (
    <div>
      <PageHeader title="Récompenses" back subtitle="Points, badges et défis" />
      <div className="stagger space-y-6 px-4">
        <Card>
          <LevelBar level={m.level} />
          <details className="mt-3 text-sm">
            <summary className="inline-flex min-h-10 cursor-pointer items-center font-semibold text-muted">Comment gagner des points ?</summary>
            <ul className="mt-1 space-y-1.5 text-muted">
              <li>🏋️ Séance : 50 pts + 5 pts par série + 1 pt par minute</li>
              <li>❤️ Cardio : 30 pts + 2 pts par minute</li>
              <li>🎯 Défi : {CHALLENGE_DAY_POINTS} pts par jour validé, {CHALLENGE_DONE_POINTS} pts de bonus si réussi</li>
            </ul>
          </details>
        </Card>

        <section>
          <h2 className="mb-1 text-lg font-extrabold">Défis de 30 jours</h2>
          <p className="mb-3 text-sm text-muted">Un petit effort chaque jour, qui augmente doucement. Les jours de repos prévus ne cassent pas ta série.</p>
          <ul className="space-y-2">
            {sorted.map((d) => {
              const c = latest(d.id)
              const tag = challengeBadge(c)
              const running = c && !isOver(c)
              return (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() => nav(`/defis/${d.id}`)}
                    className="flex w-full items-center gap-3 rounded-3xl bg-surface p-4 text-left transition active:scale-[0.98]"
                  >
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-surface-2 text-2xl" aria-hidden>
                      {d.emoji}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-extrabold">{d.name}</span>
                      {running ? (
                        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2">
                          <span className="bg-energy block h-full" style={{ width: `${(Math.min(challengeDay(c), CHALLENGE_DAYS) / CHALLENGE_DAYS) * 100}%` }} />
                        </span>
                      ) : (
                        <span className="line-clamp-1 text-sm text-muted">{d.description}</span>
                      )}
                      {tag && <Tag className={`mt-1.5 ${tag.className}`}>{tag.text}</Tag>}
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted" />
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        <section>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-lg font-extrabold">Badges</h2>
            <span className="text-sm font-semibold text-muted">
              {m.badges.size} / {BADGES.length} obtenus
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[...BADGES]
              .sort((a, b) => Number(m.badges.has(b.id)) - Number(m.badges.has(a.id)))
              .map((b) => (
                <BadgeTile key={b.id} b={b} ctx={m.ctx} earned={m.badges.has(b.id)} onClick={() => setBadge(b)} />
              ))}
          </div>
        </section>
      </div>

      <Sheet open={!!badge} onClose={() => setBadge(null)} title="Badge">
        {badge &&
          (() => {
            const earned = m.badges.has(badge.id)
            const [cur, goal] = badge.progress(m.ctx)
            return (
              <div className="pb-4 text-center">
                <div className={`animate-pop mx-auto flex size-24 items-center justify-center rounded-full text-6xl ${earned ? 'bg-primary/15' : 'bg-surface-2 grayscale'}`}>
                  {badge.emoji}
                </div>
                <h3 className="mt-3 text-2xl font-black">{badge.name}</h3>
                <p className="mt-1 text-muted">{badge.description}</p>
                <p className={`mt-4 font-bold ${earned ? 'text-success' : 'text-muted'}`}>
                  {earned ? 'Obtenu ✓' : goal > 1 ? `Progression : ${fmtNumber(Math.min(cur, goal))} / ${fmtNumber(goal)}` : 'Pas encore obtenu'}
                </p>
              </div>
            )
          })()}
      </Sheet>
    </div>
  )
}

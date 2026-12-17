import { Lock } from 'lucide-react'
import { getChallenges, listLogs } from '../lib/db'
import { useDb } from '../lib/hooks'
import { motivation, type BadgeContext, type BadgeDef, type LevelInfo } from '../lib/motivation'
import type { RecordKind } from '../lib/records'
import { fmtDuration, fmtNumber, toDisplayWeight } from '../lib/util'
import { useApp } from '../store/AppContext'
import { cx } from './ui'

/** Historique + défis + bilan de motivation, rechargés automatiquement. */
export function useMotivation() {
  const { program } = useApp()
  const data = useDb(async () => {
    const [logs, challenges] = await Promise.all([listLogs(), getChallenges()])
    return { logs, challenges }
  })
  if (!data) return null
  return { ...data, ...motivation(data.logs, program, data.challenges) }
}

export function LevelBar({ level, compact }: { level: LevelInfo; compact?: boolean }) {
  const pct = Math.round((level.into / level.span) * 100)
  return (
    <div>
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className={cx('font-black tracking-tight', compact ? 'text-xl' : 'text-3xl')}>
            <span aria-hidden>{level.emoji}</span> Niveau {level.level}
          </div>
          <div className="text-sm font-bold text-primary-ink">{level.title}</div>
        </div>
        <div className="text-right text-sm font-semibold text-muted tabular-nums">{fmtNumber(level.points)} pts</div>
      </div>
      <div
        className="mt-2 h-3 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={level.span}
        aria-valuenow={level.into}
        aria-label={`Progression vers le niveau ${level.level + 1}`}
      >
        <div className="bg-energy h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.max(3, pct)}%` }} />
      </div>
      <div className="mt-1 text-xs text-muted">
        Encore {fmtNumber(level.span - level.into)} pts pour le niveau {level.level + 1}
      </div>
    </div>
  )
}

export function BadgeTile({ b, ctx, earned, onClick }: { b: BadgeDef; ctx: BadgeContext; earned: boolean; onClick?: () => void }) {
  const [cur, goal] = b.progress(ctx)
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${b.name} : ${earned ? 'obtenu' : 'à débloquer'}. ${b.description}`}
      className={cx('flex flex-col items-center rounded-2xl p-2 pt-3 text-center transition active:scale-95', earned ? 'bg-surface' : 'bg-surface/60')}
    >
      <span className={cx('relative flex size-14 items-center justify-center rounded-full text-3xl', earned ? 'bg-primary/15' : 'bg-surface-2 grayscale')}>
        <span className={cx(!earned && 'opacity-40')} aria-hidden>
          {b.emoji}
        </span>
        {!earned && <Lock className="absolute -right-0.5 -bottom-0.5 size-5 rounded-full bg-surface-2 p-1 text-muted" />}
      </span>
      <span className={cx('mt-1.5 text-xs leading-tight font-bold', !earned && 'text-muted')}>{b.name}</span>
      {!earned && goal > 1 && (
        <span className="mt-1 h-1 w-10 overflow-hidden rounded-full bg-surface-2">
          <span className="block h-full bg-muted" style={{ width: `${Math.min(100, (cur / goal) * 100)}%` }} />
        </span>
      )}
    </button>
  )
}

/** Valeur d'un record, dans l'unité choisie. */
export function useRecordFormat() {
  const { settings } = useApp()
  return (kind: RecordKind, v: number) => {
    if (kind === 'weight') return `${fmtNumber(toDisplayWeight(v, settings.unit))} ${settings.unit}`
    if (kind === 'reps') return `${fmtNumber(v)} rép.`
    return fmtDuration(v)
  }
}

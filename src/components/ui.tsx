import { AlertTriangle, ChevronLeft, Minus, Plus, X } from 'lucide-react'
import { useEffect, useId, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'

function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}
export { cx }

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'inverse'
type Size = 'xl' | 'lg' | 'md' | 'sm'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-energy text-on-primary shadow-lg shadow-primary/25 active:brightness-95',
  secondary: 'bg-surface-2 text-fg active:bg-line',
  ghost: 'bg-transparent text-fg active:bg-surface-2',
  danger: 'bg-red-600 text-white active:bg-red-700',
  inverse: 'bg-[#160700] text-white active:bg-black',
}
const SIZES: Record<Size, string> = {
  xl: 'min-h-[72px] px-6 text-xl rounded-3xl',
  lg: 'min-h-14 px-5 text-lg rounded-2xl',
  md: 'min-h-12 px-4 text-base rounded-xl',
  sm: 'min-h-10 px-3 text-sm rounded-xl',
}

export function Button({
  variant = 'primary',
  size = 'lg',
  block,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; block?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'inline-flex items-center justify-center gap-2 font-bold transition active:scale-[0.97] disabled:opacity-40 disabled:active:scale-100 [&>svg]:shrink-0',
        VARIANTS[variant],
        SIZES[size],
        block && 'w-full',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function IconButton({
  label,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cx('inline-flex size-12 items-center justify-center rounded-full bg-surface-2 text-fg transition active:scale-95 disabled:opacity-35 disabled:active:scale-100', className)}
    >
      {children}
    </button>
  )
}

export function Card({ className, children, onClick }: { className?: string; children: ReactNode; onClick?: () => void }) {
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cx('block w-full rounded-3xl bg-surface p-4 text-left transition active:scale-[0.98]', className)}>
        {children}
      </button>
    )
  }
  return <div className={cx('rounded-3xl bg-surface p-4', className)}>{children}</div>
}

export function Chip({
  active,
  onClick,
  children,
  className,
}: {
  active?: boolean
  onClick?: () => void
  children: ReactNode
  className?: string
}) {
  const cls = cx(
    'inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold whitespace-nowrap transition',
    active ? 'bg-fg text-bg' : 'bg-surface-2 text-fg',
    onClick && 'min-h-10 active:scale-95',
    className,
  )
  if (onClick)
    return (
      <button type="button" aria-pressed={active} onClick={onClick} className={cls}>
        {children}
      </button>
    )
  return <span className={cls}>{children}</span>
}

export function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold', className ?? 'bg-surface-2 text-muted')}>{children}</span>
}

export function PageHeader({
  title,
  back,
  right,
  subtitle,
  onBack,
}: {
  title: string
  back?: boolean
  right?: ReactNode
  subtitle?: string
  onBack?: () => void
}) {
  const nav = useNavigate()
  return (
    <header className="pt-safe sticky top-0 z-20 bg-bg/90 backdrop-blur-md">
      <div className="flex min-h-16 items-center gap-2 px-4 py-2">
        {back && (
          <IconButton label="Retour" onClick={() => (onBack ? onBack() : window.history.length > 1 ? nav(-1) : nav('/'))} className="-ml-1 bg-transparent">
            <ChevronLeft className="size-7" />
          </IconButton>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-extrabold tracking-tight">{title}</h1>
          {subtitle && <p className="truncate text-sm text-muted">{subtitle}</p>}
        </div>
        {right}
      </div>
    </header>
  )
}

function useLockScroll(open: boolean) {
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])
}

/** Panneau qui monte du bas de l'écran. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const id = useId()
  useLockScroll(open)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-labelledby={id}>
      <div className="animate-fade-in absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="animate-sheet pb-safe relative flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl bg-surface">
        <div className="flex items-center gap-2 px-5 pt-4 pb-2">
          <h2 id={id} className="flex-1 text-xl font-extrabold">
            {title}
          </h2>
          <IconButton label="Fermer" onClick={onClose} className="size-11">
            <X className="size-5" />
          </IconButton>
        </div>
        <div className="overflow-y-auto px-5 pb-6">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export interface DialogAction {
  label: string
  onClick: () => void
  variant?: Variant
}

/** Fenêtre de confirmation avec de gros boutons. */
export function Dialog({
  open,
  onClose,
  title,
  children,
  actions,
  icon,
}: {
  open: boolean
  onClose: () => void
  title: string
  children?: ReactNode
  actions: DialogAction[]
  icon?: ReactNode
}) {
  const id = useId()
  useLockScroll(open)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center" role="alertdialog" aria-modal="true" aria-labelledby={id}>
      <div className="animate-fade-in absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="animate-pop pb-safe relative w-full max-w-md rounded-3xl bg-surface p-5">
        {icon && <div className="mb-3 text-4xl">{icon}</div>}
        <h2 id={id} className="text-xl font-extrabold">
          {title}
        </h2>
        {children && <div className="mt-2 text-base text-muted">{children}</div>}
        <div className="mt-5 flex flex-col gap-2">
          {actions.map((a) => (
            <Button key={a.label} variant={a.variant ?? 'secondary'} block onClick={a.onClick}>
              {a.label}
            </Button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** Gros sélecteur numérique avec boutons − et +, et saisie directe. */
export function Stepper({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
  max = 999,
  suffix,
  decimals = 0,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  step?: number
  min?: number
  max?: number
  suffix?: string
  decimals?: number
}) {
  const [text, setText] = useState(String(value))
  const [editing, setEditing] = useState(false)
  const clamp = (v: number) => Math.min(max, Math.max(min, Number(v.toFixed(decimals || 2))))
  const shown = editing ? text : String(value).replace('.', ',')
  return (
    <div className="rounded-3xl bg-surface-2 p-3">
      <div className="mb-1 text-center text-sm font-semibold text-muted">{label}</div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Moins ${label.toLowerCase()}`}
          onClick={() => onChange(clamp(value - step))}
          className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-surface text-fg transition active:scale-90"
        >
          <Minus className="size-7" strokeWidth={3} />
        </button>
        <div className="flex min-w-0 flex-1 items-baseline justify-center">
          <input
            aria-label={label}
            inputMode={decimals ? 'decimal' : 'numeric'}
            value={shown}
            onFocus={(e) => {
              setEditing(true)
              setText(String(value).replace('.', ','))
              e.currentTarget.select()
            }}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => {
              setEditing(false)
              const n = parseFloat(text.replace(',', '.'))
              if (!Number.isNaN(n)) onChange(clamp(n))
            }}
            onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
            className="w-full min-w-0 bg-transparent text-center text-4xl font-black tabular-nums outline-none"
          />
          {suffix && <span className="ml-1 shrink-0 text-lg font-bold text-muted">{suffix}</span>}
        </div>
        <button
          type="button"
          aria-label={`Plus ${label.toLowerCase()}`}
          onClick={() => onChange(clamp(value + step))}
          className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-surface text-fg transition active:scale-90"
        >
          <Plus className="size-7" strokeWidth={3} />
        </button>
      </div>
    </div>
  )
}

export function SafetyNote({ compact, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cx('flex gap-3 rounded-2xl border border-amber-500/40 bg-amber-400/10 p-4', className)} role="note">
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-300" />
      <p className="text-sm leading-relaxed">
        <strong>Ta santé d’abord.</strong> En cas de douleur, de vertige ou d’essoufflement inhabituel, arrête-toi tout de suite.
        {!compact && ' Si une douleur persiste, ou si tu as un problème de santé, demande l’avis d’un médecin ou d’un kinésithérapeute avant de continuer.'}
      </p>
    </div>
  )
}

export function EmptyState({ emoji, title, children }: { emoji: string; title: string; children?: ReactNode }) {
  return (
    <div className="animate-fade-up flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-3 text-5xl">{emoji}</div>
      <h2 className="text-xl font-extrabold">{title}</h2>
      {children && <div className="mt-2 text-muted">{children}</div>}
    </div>
  )
}

export function ProgressRing({
  value,
  size = 240,
  stroke = 16,
  children,
  color = 'var(--primary)',
}: {
  value: number
  size?: number
  stroke?: number
  children?: ReactNode
  color?: string
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.min(1, Math.max(0, value))
  return (
    <div className="relative" style={{ width: size, height: size, maxWidth: '72vw', maxHeight: '72vw' }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          style={{ transition: 'stroke-dashoffset 0.3s linear' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  )
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="rounded-2xl bg-surface-2 p-3">
      <div className="text-2xl font-black tabular-nums">{value}</div>
      <div className="text-xs font-semibold text-muted">{label}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
    </div>
  )
}

/** Petit sélecteur numérique pour les formulaires. */
export function MiniStepper({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
  max = 999,
  suffix,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  step?: number
  min?: number
  max?: number
  suffix?: string
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v))
  return (
    <div className="min-w-0 flex-1">
      <div className="mb-1 truncate text-center text-xs font-semibold text-muted">
        {label}
        {suffix && ` (${suffix})`}
      </div>
      <div className="flex items-center rounded-xl bg-surface-2">
        <button type="button" aria-label={`Moins (${label})`} onClick={() => onChange(clamp(value - step))} className="flex h-11 w-9 shrink-0 items-center justify-center active:scale-90">
          <Minus className="size-4" strokeWidth={3} />
        </button>
        <input
          aria-label={label}
          inputMode="numeric"
          value={value}
          onChange={(e) => {
            const n = parseInt(e.target.value.replace(/\D/g, ''), 10)
            onChange(Number.isNaN(n) ? min : clamp(n))
          }}
          className="w-full min-w-0 bg-transparent px-0 text-center text-lg font-black tabular-nums outline-none"
        />
        <button type="button" aria-label={`Plus (${label})`} onClick={() => onChange(clamp(value + step))} className="flex h-11 w-9 shrink-0 items-center justify-center active:scale-90">
          <Plus className="size-4" strokeWidth={3} />
        </button>
      </div>
    </div>
  )
}

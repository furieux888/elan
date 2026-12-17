export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
}

export const DAY_MS = 86_400_000

export function startOfDay(t: number | Date): Date {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

/** 0 = lundi … 6 = dimanche */
export function weekdayIndex(d: Date | number): number {
  return (new Date(d).getDay() + 6) % 7
}

export function startOfWeek(d: Date | number): Date {
  const s = startOfDay(d)
  return addDays(s, -weekdayIndex(s))
}

export function dayKey(t: number | Date): string {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function sameDay(a: number | Date, b: number | Date): boolean {
  return dayKey(a) === dayKey(b)
}

export function fmtClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const mm = h ? String(m).padStart(2, '0') : String(m)
  return `${h ? h + ':' : ''}${mm}:${String(sec).padStart(2, '0')}`
}

export function fmtDuration(totalSec: number): string {
  if (totalSec < 60) return `${Math.max(0, Math.round(totalSec))} s`
  const min = Math.round(totalSec / 60)
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })
export function fmtNumber(n: number): string {
  return nf.format(n)
}

export function fmtDate(t: number, opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }): string {
  const s = new Date(t).toLocaleDateString('fr-FR', opts)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function fmtTime(t: number): string {
  return new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

export const LB_PER_KG = 2.20462

export function toDisplayWeight(kg: number, unit: 'kg' | 'lb'): number {
  const v = unit === 'kg' ? kg : kg * LB_PER_KG
  return Math.round(v * 2) / 2
}

export function fromDisplayWeight(v: number, unit: 'kg' | 'lb'): number {
  return unit === 'kg' ? v : v / LB_PER_KG
}

export function fmtWeight(kg: number, unit: 'kg' | 'lb'): string {
  return `${fmtNumber(toDisplayWeight(kg, unit))} ${unit}`
}

export function plural(n: number, one: string, many: string): string {
  return `${fmtNumber(n)} ${n > 1 ? many : one}`
}

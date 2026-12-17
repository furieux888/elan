import { useEffect, useRef, useState, type ReactNode } from 'react'

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [w, setW] = useState(320)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.round(e.contentRect.width))))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

/** Graduations « rondes » de 0 au maximum. */
export function niceTicks(max: number, count = 3): number[] {
  if (max <= 0) return [0, 1]
  const raw = max / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag
  const ticks: number[] = []
  for (let v = 0; v <= max + step * 0.999; v += step) ticks.push(Math.round(v * 100) / 100)
  return ticks
}

const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 })

/** Barre arrondie en haut (4 px), carrée à la base. */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, h, w / 2)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

function Tooltip({ x, y, width, value, label }: { x: number; y: number; width: number; value: string; label: string }) {
  const left = Math.min(Math.max(x, 70), width - 70)
  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl bg-fg px-3 py-1.5 text-center whitespace-nowrap text-bg shadow-lg"
      style={{ left, top: y - 8 }}
      role="status"
    >
      <div className="text-base font-black tabular-nums">{value}</div>
      <div className="text-xs opacity-80">{label}</div>
    </div>
  )
}

export function DataTable({ head, rows }: { head: [string, string]; rows: [string, string][] }) {
  return (
    <details className="mt-2 text-sm">
      <summary className="inline-flex min-h-10 cursor-pointer items-center font-semibold text-muted">Voir les données</summary>
      <table className="mt-1 w-full">
        <thead>
          <tr className="text-left text-muted">
            <th className="py-1 font-semibold">{head[0]}</th>
            <th className="py-1 text-right font-semibold">{head[1]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([a, b], i) => (
            <tr key={i} className="border-t border-line">
              <td className="py-1.5">{a}</td>
              <td className="py-1.5 text-right font-bold tabular-nums">{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}

export interface BarDatum {
  label: string
  /** libellé long pour l'infobulle et le tableau */
  title: string
  value: number
}

export function BarChart({ data, format, unitLabel, height = 180 }: { data: BarDatum[]; format: (v: number) => string; unitLabel: string; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [sel, setSel] = useState<number | null>(null)
  const padL = 36
  const padB = 24
  const padT = 22
  const padR = 20
  const plotW = width - padL - padR
  const plotH = height - padB - padT
  const max = Math.max(...data.map((d) => d.value), 0)
  const ticks = niceTicks(max)
  const top = ticks.at(-1)!
  const band = plotW / data.length
  const barW = Math.min(24, band * 0.6)
  const yOf = (v: number) => padT + plotH - (v / top) * plotH
  const lastIdx = data.map((d) => d.value > 0).lastIndexOf(true)
  /** Garde un texte centré sur cx dans la zone visible. */
  const fit = (cx: number, text: string, px: number) => {
    const half = (text.length * px * 0.62) / 2
    if (cx + half > width - 2) return { x: width - 2, textAnchor: 'end' as const }
    return { x: cx, textAnchor: 'middle' as const }
  }
  // Libellés de l'axe : de droite à gauche, on masque ceux qui chevaucheraient leur voisin
  const labels = data.map((d, i) => ({ text: d.label, ...fit(padL + band * i + band / 2, d.label, 11) }))
  let leftEdge = Infinity
  for (let i = labels.length - 1; i >= 0; i--) {
    const l = labels[i]
    if (!l.text) continue
    const w = l.text.length * 11 * 0.6
    const start = l.textAnchor === 'end' ? l.x - w : l.x - w / 2
    const end = l.textAnchor === 'end' ? l.x : l.x + w / 2
    if (end > leftEdge - 6) l.text = ''
    else leftEdge = start
  }

  return (
    <div ref={ref} className="relative select-none" onPointerLeave={() => setSel(null)}>
      <svg width={width} height={height} role="group" aria-label={`Graphique en barres : ${unitLabel}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={width - padR} y1={yOf(t)} y2={yOf(t)} stroke="var(--line)" strokeWidth={1} />
            <text x={padL - 6} y={yOf(t)} dy="0.35em" textAnchor="end" fontSize={11} fill="var(--muted)">
              {t >= 10000 ? compact.format(t) : t.toLocaleString('fr-FR')}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = padL + band * i + band / 2
          const h = (d.value / top) * plotH
          const active = sel === i
          return (
            <g
              key={i}
              tabIndex={0}
              role="img"
              aria-label={`${d.title} : ${format(d.value)}`}
              onPointerEnter={() => setSel(i)}
              onPointerDown={() => setSel(i)}
              onFocus={() => setSel(i)}
              onBlur={() => setSel(null)}
              className="cursor-pointer outline-none"
            >
              <rect x={padL + band * i} y={padT} width={band} height={plotH + padB} fill="transparent" />
              {d.value > 0 && <path d={barPath(cx - barW / 2, yOf(d.value), barW, h)} fill="var(--primary)" opacity={sel === null || active ? 1 : 0.45} />}
              <text x={labels[i].x} textAnchor={labels[i].textAnchor} y={height - 6} fontSize={11} fill={active ? 'var(--fg)' : 'var(--muted)'} fontWeight={active ? 700 : 400}>
                {labels[i].text}
              </text>
              {sel === null && i === lastIdx && (
                <text
                  {...fit(cx, format(d.value), 12)}
                  y={yOf(d.value) - 6}
                  fontSize={12}
                  fontWeight={800} stroke="var(--surface)" strokeWidth={4} paintOrder="stroke" strokeLinejoin="round"
                  fill="var(--fg)"
                >
                  {format(d.value)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      {sel !== null && <Tooltip x={padL + band * sel + band / 2} y={yOf(data[sel].value)} width={width} value={format(data[sel].value)} label={data[sel].title} />}
    </div>
  )
}

export interface LinePoint {
  x: number
  y: number
  title: string
}

export function LineChart({ points, format, height = 190 }: { points: LinePoint[]; format: (v: number) => string; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [sel, setSel] = useState<number | null>(null)
  const padL = 40
  const padR = 20
  const padT = 24
  const padB = 22
  const plotW = width - padL - padR
  const plotH = height - padT - padB
  const ys = points.map((p) => p.y)
  const maxY = Math.max(...ys)
  const minY = Math.min(...ys)
  const ticksAll = niceTicks(maxY * 1.05)
  // Échelle qui démarre près du minimum pour bien voir la progression
  const step = ticksAll[1] - ticksAll[0]
  const lo = Math.max(0, Math.floor((minY - step / 2) / step) * step)
  const ticks = ticksAll.filter((t) => t >= lo)
  if (ticks[0] !== lo) ticks.unshift(lo)
  const hi = ticks.at(-1)!
  const x0 = points[0].x
  const x1 = points.at(-1)!.x
  const xOf = (x: number) => (x1 === x0 ? padL + plotW / 2 : padL + ((x - x0) / (x1 - x0)) * plotW)
  const yOf = (y: number) => padT + plotH - ((y - lo) / (hi - lo || 1)) * plotH
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${xOf(p.x)},${yOf(p.y)}`).join('')
  const area = points.length > 1 ? `${d}L${xOf(x1)},${padT + plotH}L${xOf(x0)},${padT + plotH}Z` : ''
  const fmtDay = (t: number) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

  const pick = (clientX: number, el: Element) => {
    const rx = clientX - el.getBoundingClientRect().left
    let best = 0
    points.forEach((p, i) => {
      if (Math.abs(xOf(p.x) - rx) < Math.abs(xOf(points[best].x) - rx)) best = i
    })
    setSel(best)
  }
  const last = points.at(-1)!

  return (
    <div ref={ref} className="relative touch-pan-y select-none" onPointerLeave={() => setSel(null)}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`Courbe de progression, de ${format(points[0].y)} à ${format(last.y)}`}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={width - padR} y1={yOf(t)} y2={yOf(t)} stroke="var(--line)" strokeWidth={1} />
            <text x={padL - 6} y={yOf(t)} dy="0.35em" textAnchor="end" fontSize={11} fill="var(--muted)">
              {t.toLocaleString('fr-FR')}
            </text>
          </g>
        ))}
        <text x={padL} y={height - 5} fontSize={11} fill="var(--muted)">
          {fmtDay(x0)}
        </text>
        {x1 !== x0 && (
          <text x={width - padR} y={height - 5} fontSize={11} textAnchor="end" fill="var(--muted)">
            {fmtDay(x1)}
          </text>
        )}
        {area && <path d={area} fill="var(--primary)" opacity={0.1} />}
        <path d={d} fill="none" stroke="var(--primary)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {sel !== null && <line x1={xOf(points[sel].x)} x2={xOf(points[sel].x)} y1={padT} y2={padT + plotH} stroke="var(--muted)" strokeWidth={1} />}
        {points.map((p, i) => (
          <circle key={i} cx={xOf(p.x)} cy={yOf(p.y)} r={sel === i ? 6 : 4} fill="var(--primary)" stroke="var(--surface)" strokeWidth={2} />
        ))}
        {sel === null && (
          <text x={Math.min(xOf(last.x), width - padR)} y={yOf(last.y) - 10} textAnchor="end" fontSize={12} fontWeight={800} stroke="var(--surface)" strokeWidth={4} paintOrder="stroke" strokeLinejoin="round" fill="var(--fg)">
            {format(last.y)}
          </text>
        )}
      </svg>
      {sel !== null && <Tooltip x={xOf(points[sel].x)} y={yOf(points[sel].y)} width={width} value={format(points[sel].y)} label={points[sel].title} />}
    </div>
  )
}

export function ChartCard({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="rounded-3xl bg-surface p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}

import { ChartColumn, ChartLine } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtDate, fmtDateFull, monthLabel, monthShort } from '../lib/dates'
import { moneyCompact, pct } from '../lib/format'
import { useMoney, useStore } from '../store'
import type { ChartKind } from '../types'
import { Legend, Panel, cn } from './ui'

/** Shared chart chrome: hairline solid grid, recessive axes, ink-colored text. */
export const GRID = { stroke: '#211d30', vertical: false } as const
export const AXIS = { tickLine: false, axisLine: false, tick: { fill: '#857f9e', fontSize: 11 } } as const
export const X_AXIS = { ...AXIS, axisLine: { stroke: '#2e2942' }, tickMargin: 8 } as const
export const CURSOR_LINE = { stroke: '#4a4366', strokeWidth: 1 } as const
export const CURSOR_BAND = { fill: 'rgb(157 123 255 / 0.07)' } as const
export const SURFACE = '#110f1a'

export const monthTick = (m: string) => monthShort(m)
export const moneyTick = (hidden: boolean) => (v: number) => (hidden ? '' : moneyCompact(v))

interface TipItem {
  name?: string
  value?: number
  color?: string
  dataKey?: string | number
  payload?: Record<string, unknown>
}

/**
 * Tooltip body: a colored mark beside ink-colored text. Rows keep the series order;
 * zero-valued series are dropped so the list stays scannable.
 */
export function ChartTip({
  active,
  payload,
  label,
  labelFormat = (l) => (/^\d{4}-\d{2}$/.test(String(l)) ? monthLabel(String(l)) : String(l)),
  valueFormat,
  showTotal,
}: {
  active?: boolean
  payload?: TipItem[]
  label?: string | number
  labelFormat?: (l: string | number) => string
  valueFormat?: (v: number, key: string) => string
  showTotal?: boolean
}) {
  const { m } = useMoney()
  if (!active || !payload?.length) return null
  const fmt = valueFormat ?? ((v: number) => m(v))
  const rows = payload.filter((p) => typeof p.value === 'number' && p.value !== 0)
  const total = rows.reduce((a, p) => a + (p.value ?? 0), 0)
  return (
    <div className="min-w-40 rounded-xl border border-line bg-[#0b0a12]/95 px-3 py-2.5 shadow-[0_18px_50px_-12px_rgb(0_0_0/0.9)] backdrop-blur">
      <div className="mb-1.5 text-xs font-medium text-fg-2">{label !== undefined ? labelFormat(label) : ''}</div>
      <ul className="flex flex-col gap-1">
        {rows.map((p) => (
          <li key={String(p.dataKey)} className="flex items-center justify-between gap-5 text-xs">
            <span className="flex items-center gap-1.5 text-fg-2">
              <span className="h-2 w-2 rounded-[2px]" style={{ background: p.color }} />
              {p.name}
            </span>
            <span className="num font-medium text-fg">{fmt(p.value ?? 0, String(p.dataKey))}</span>
          </li>
        ))}
      </ul>
      {showTotal && rows.length > 1 && (
        <div className="mt-1.5 flex justify-between gap-5 border-t border-line pt-1.5 text-xs">
          <span className="text-fg-3">Total</span>
          <span className="num font-medium text-fg">{fmt(total, 'total')}</span>
        </div>
      )}
    </div>
  )
}

// ── Bar or line: one chart, two forms ───────────────────────────────────────

export interface SeriesDef {
  key: string
  label: string
  color: string
}

interface SeriesChartProps {
  data: Record<string, number | string>[]
  series: SeriesDef[]
  kind: ChartKind
  /** Series add up to a whole (stacked columns / stacked areas) rather than being compared side by side. */
  stacked?: boolean
  xKey?: string
  height?: number
  xFormat?: (v: string) => string
  /** Axis tick format; defaults to compact dollars. */
  yFormat?: (v: number) => string
  /** Tooltip value format; defaults to whole dollars. */
  valueFormat?: (v: number, key: string) => string
  labelFormat?: (l: string | number) => string
  yWidth?: number
}

/**
 * The time-series chart used across the app. `kind` switches the form without
 * changing the data: columns, or lines (stacked areas when the series form a whole).
 */
export function SeriesChart({ data: raw, series, kind, stacked, xKey = 'month', height = 280, xFormat = monthTick, yFormat, valueFormat, labelFormat, yWidth = 52 }: SeriesChartProps) {
  const { hidden } = useMoney()
  // A month with nothing in a series is a zero, not a gap: without this, stacked areas break apart.
  const data = useMemo(() => raw.map((row) => ({ ...Object.fromEntries(series.map((s) => [s.key, 0])), ...row })), [raw, series])
  const margin = { top: 8, right: 12, bottom: 0, left: 0 }
  const tip = <Tooltip isAnimationActive={false} cursor={kind === 'bar' ? CURSOR_BAND : CURSOR_LINE} content={<ChartTip showTotal={stacked} valueFormat={valueFormat} labelFormat={labelFormat} />} />
  const grid = <CartesianGrid {...GRID} />
  const x = <XAxis dataKey={xKey} {...X_AXIS} tickFormatter={xFormat} />
  const y = <YAxis {...AXIS} width={yWidth} tickFormatter={yFormat ?? moneyTick(hidden)} />
  const single = series.length === 1
  const dotted = data.length <= 14

  if (kind === 'bar') {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={margin} barGap={2}>
          {grid}
          {x}
          {y}
          {tip}
          {series.map((s) =>
            stacked ? (
              <Bar key={s.key} dataKey={s.key} name={s.label} stackId="stack" fill={s.color} stroke={SURFACE} strokeWidth={2} maxBarSize={24} isAnimationActive={false} />
            ) : (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={single ? 24 : 20} isAnimationActive={false} />
            ),
          )}
        </BarChart>
      </ResponsiveContainer>
    )
  }

  if (stacked) {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={margin}>
          {grid}
          {x}
          {y}
          {tip}
          {series.map((s) => (
            <Area key={s.key} type="linear" dataKey={s.key} name={s.label} stackId="stack" stroke={SURFACE} strokeWidth={2} fill={s.color} fillOpacity={0.6} isAnimationActive={false} activeDot={false} />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    )
  }

  if (single) {
    const s = series[0]
    const gid = `wash-${s.key}`
    return (
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={margin}>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.2} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0} />
            </linearGradient>
          </defs>
          {grid}
          {x}
          {y}
          {tip}
          <Area
            type="monotone"
            dataKey={s.key}
            name={s.label}
            stroke={s.color}
            strokeWidth={2}
            strokeLinecap="round"
            fill={`url(#${gid})`}
            isAnimationActive={false}
            dot={dotted ? { r: 3, fill: s.color, stroke: SURFACE, strokeWidth: 2 } : false}
            activeDot={{ r: 5, fill: s.color, stroke: SURFACE, strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={margin}>
        {grid}
        {x}
        {y}
        {tip}
        {series.map((s) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label}
            stroke={s.color}
            strokeWidth={2}
            strokeLinecap="round"
            isAnimationActive={false}
            dot={dotted ? { r: 3, fill: s.color, stroke: SURFACE, strokeWidth: 2 } : false}
            activeDot={{ r: 5, fill: s.color, stroke: SURFACE, strokeWidth: 2 }}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}

/** The viewer's saved bar-or-line choice for a chart, falling back to that chart's default. */
export function useChartKind(id: string, fallback: ChartKind): [ChartKind, (k: ChartKind) => void] {
  const kind = useStore((s) => s.chartKinds[id]) ?? fallback
  const set = useStore((s) => s.setChartKind)
  return [kind, (k) => set(id, k)]
}

export function KindToggle({ value, onChange }: { value: ChartKind; onChange: (k: ChartKind) => void }) {
  const opts = [
    { kind: 'bar' as const, label: 'Bar chart', Icon: ChartColumn },
    { kind: 'line' as const, label: 'Line chart', Icon: ChartLine },
  ]
  return (
    <div role="radiogroup" aria-label="Chart type" className="inline-flex rounded-[10px] border border-line bg-[#0b0a12] p-0.5">
      {opts.map(({ kind, label, Icon }) => (
        <button
          key={kind}
          type="button"
          role="radio"
          aria-checked={value === kind}
          aria-label={label}
          title={label}
          onClick={() => onChange(kind)}
          className={cn('press grid h-7 w-8 place-items-center rounded-lg', value === kind ? 'bg-surface-3 text-fg' : 'text-fg-3 hover:text-fg')}
        >
          <Icon size={15} />
        </button>
      ))}
    </div>
  )
}

/** A titled chart with its bar/line switch in the corner and a legend when there is more than one series. */
export function ChartPanel({
  id,
  title,
  subtitle,
  defaultKind,
  className,
  empty = 'Nothing to chart in this range yet.',
  ...chart
}: Omit<SeriesChartProps, 'kind'> & { id: string; title: string; subtitle?: ReactNode; defaultKind: ChartKind; className?: string; empty?: string }) {
  const [kind, setKind] = useChartKind(id, defaultKind)
  const hasData = chart.data.some((row) => chart.series.some((s) => typeof row[s.key] === 'number' && row[s.key] !== 0))
  return (
    <Panel className={className} title={title} subtitle={subtitle} action={<KindToggle value={kind} onChange={setKind} />}>
      {hasData ? (
        <>
          <SeriesChart {...chart} kind={kind} />
          {chart.series.length > 1 && (
            <div className="mt-3">
              <Legend items={chart.series.map((s) => ({ label: s.label, color: s.color }))} />
            </div>
          )}
        </>
      ) : (
        <p className="grid place-items-center text-center text-[13px] text-fg-3" style={{ height: chart.height ?? 280 }}>
          {empty}
        </p>
      )}
    </Panel>
  )
}

// ── Net worth: the hero chart ───────────────────────────────────────────────

/** Daily net worth with a hover readout: the value on that day and the change since the start of the range. */
export function NetWorthChart({ data, height = 220 }: { data: { date: string; total: number }[]; height?: number }) {
  const { m, hidden } = useMoney()
  const base = data[0]?.total ?? 0
  const last = data.length - 1
  const color = '#c9b8ff'
  return (
    <div>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 10, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="wash-networth" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.32} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="date" hide />
          <YAxis hide domain={['dataMin', 'dataMax']} padding={{ top: 8, bottom: 8 }} />
          <Tooltip
            isAnimationActive={false}
            cursor={{ stroke: 'rgb(255 255 255 / 0.35)', strokeWidth: 1 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as { date: string; total: number } | undefined
              if (!active || !row) return null
              const change = row.total - base
              return (
                <div className="rounded-xl border border-white/15 bg-[#0b0a12]/95 px-3 py-2 shadow-[0_18px_50px_-12px_rgb(0_0_0/0.9)] backdrop-blur">
                  <p className="text-xs text-fg-2">{fmtDateFull(row.date)}</p>
                  <p className="num font-display text-lg font-semibold text-fg">{m(row.total)}</p>
                  {!hidden && row.date !== data[0].date && (
                    <p className={cn('num text-xs font-medium', change >= 0 ? 'text-up' : 'text-down')}>
                      {change >= 0 ? '+' : '−'}
                      {m(Math.abs(change))} · {base ? pct(Math.abs(change / base), 1) : '—'} since {fmtDate(data[0].date)}
                    </p>
                  )}
                </div>
              )
            }}
          />
          <Area
            type="monotone"
            dataKey="total"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="url(#wash-networth)"
            isAnimationActive={false}
            activeDot={{ r: 5, fill: color, stroke: '#150e30', strokeWidth: 2 }}
            dot={(p: { cx?: number; cy?: number; index?: number }) =>
              p.index === last && p.cx != null && p.cy != null ? <circle key="end" cx={p.cx} cy={p.cy} r={4.5} fill={color} stroke="#150e30" strokeWidth={2} /> : <g key={`d${p.index}`} />
            }
          />
        </AreaChart>
      </ResponsiveContainer>
      {data.length > 1 && (
        <div className="num flex justify-between px-6 pb-4 pt-1 text-xs text-fg-2 sm:px-8">
          {/* Spell out the year when the range crosses one. */}
          <span>{(data[0].date.slice(0, 4) === data[last].date.slice(0, 4) ? fmtDate : fmtDateFull)(data[0].date)}</span>
          <span>{(data[0].date.slice(0, 4) === data[last].date.slice(0, 4) ? fmtDate : fmtDateFull)(data[last].date)}</span>
        </div>
      )}
    </div>
  )
}

// ── Donut ───────────────────────────────────────────────────────────────────

export interface Slice {
  key: string
  label: string
  value: number
  color: string
  /** Extra line in the tooltip, e.g. what "Everything else" contains. */
  detail?: string
}

/** Part-to-whole ring with the total in the middle; slices are separated by a surface-colored gap. */
export function Donut({ slices, centerLabel, centerValue, size = 208 }: { slices: Slice[]; centerLabel: string; centerValue: string; size?: number }) {
  const { m } = useMoney()
  const [hover, setHover] = useState<string | null>(null)
  const shown = slices.filter((s) => s.value > 0)
  const total = shown.reduce((a, s) => a + s.value, 0)
  const active = shown.find((s) => s.key === hover)
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }} onMouseLeave={() => setHover(null)}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={shown}
            dataKey="value"
            nameKey="label"
            innerRadius="68%"
            outerRadius="100%"
            startAngle={90}
            endAngle={-270}
            stroke={SURFACE}
            strokeWidth={2}
            isAnimationActive={false}
            onMouseEnter={(_, i) => setHover(shown[i]?.key ?? null)}
          >
            {shown.map((s) => (
              <Cell key={s.key} fill={s.color} fillOpacity={hover && hover !== s.key ? 0.35 : 1} style={{ transition: 'fill-opacity 150ms ease', outline: 'none' }} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      {/* The middle of the ring is the readout: the total at rest, the slice under the pointer on hover. */}
      <div className="pointer-events-none absolute inset-0 grid place-content-center px-9 text-center">
        <span className="truncate text-xs text-fg-3">{active ? active.label : centerLabel}</span>
        <span className="num font-display text-xl font-semibold tracking-tight">{active ? m(active.value) : centerValue}</span>
        {active && <span className="num text-xs text-fg-2">{total ? pct(active.value / total, 1) : '—'}</span>}
      </div>
    </div>
  )
}

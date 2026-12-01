import type { ReactNode } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { monthLabel, monthShort } from '../lib/dates'
import { moneyCompact } from '../lib/format'
import { useMoney } from '../store'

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
  footer,
}: {
  active?: boolean
  payload?: TipItem[]
  label?: string | number
  labelFormat?: (l: string | number) => string
  valueFormat?: (v: number, key: string) => string
  showTotal?: boolean
  footer?: (rows: TipItem[]) => ReactNode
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
      {footer?.(rows)}
    </div>
  )
}

/** Single-series trend: 2px line, ~10% wash, emphasized endpoint. */
export function TrendArea({
  data,
  dataKey,
  name,
  height = 240,
  color = '#9d7bff',
  bare,
}: {
  data: Record<string, number | string>[]
  dataKey: string
  name: string
  height?: number
  color?: string
  /** Sparkline mode: no axes or grid. */
  bare?: boolean
}) {
  const { hidden } = useMoney()
  const last = data.length - 1
  const gid = `wash-${dataKey}-${bare ? 'b' : 'f'}`
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={bare ? { top: 6, right: 8, bottom: 0, left: 8 } : { top: 8, right: 12, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={bare ? 0.35 : 0.22} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        {!bare && <CartesianGrid {...GRID} />}
        <XAxis dataKey="month" {...X_AXIS} tickFormatter={monthTick} hide={bare} />
        <YAxis {...AXIS} width={52} tickFormatter={moneyTick(hidden)} domain={['auto', 'auto']} hide={bare} />
        <Tooltip content={<ChartTip />} cursor={CURSOR_LINE} />
        <Area
          type="monotone"
          dataKey={dataKey}
          name={name}
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill={`url(#${gid})`}
          isAnimationActive={false}
          activeDot={{ r: 5, fill: color, stroke: bare ? '#150e30' : SURFACE, strokeWidth: 2 }}
          dot={(p: { cx?: number; cy?: number; index?: number }) =>
            p.index === last && p.cx != null && p.cy != null ? (
              <circle key="end" cx={p.cx} cy={p.cy} r={4.5} fill={color} stroke={bare ? '#150e30' : SURFACE} strokeWidth={2} />
            ) : (
              <g key={`d${p.index}`} />
            )
          }
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

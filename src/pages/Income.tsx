import { Banknote, ChevronDown, Pencil, Plus } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AXIS, CURSOR_BAND, ChartTip, GRID, SURFACE, X_AXIS, moneyTick, monthTick } from '../components/charts'
import { Badge, Button, Delta, Empty, IconButton, Legend, Panel, SegBar, Stat, cn } from '../components/ui'
import { delta, filterRange, total } from '../lib/analytics'
import { fmtDateFull, monthKey, trendMonths } from '../lib/dates'
import { pct } from '../lib/format'
import { INCOME_PARTS } from '../lib/meta'
import { useMoney, usePeriod, useStore, useUI } from '../store'
import type { Paycheck } from '../types'

type PartKey = (typeof INCOME_PARTS)[number]['key']

export default function Income() {
  const { m, m2, hidden } = useMoney()
  const { range, prev } = usePeriod()
  const open = useUI((u) => u.open)
  const paychecks = useStore((s) => s.paychecks)
  const [expanded, setExpanded] = useState<string | null>(null)

  const rows = useMemo(() => filterRange(paychecks, range), [paychecks, range])
  const before = useMemo(() => filterRange(paychecks, prev), [paychecks, prev])
  const sumOf = (xs: Paycheck[], k: keyof Paycheck) => total(xs, (p) => p[k] as number)
  const gross = sumOf(rows, 'gross')
  const net = sumOf(rows, 'net')
  const taxes = sumOf(rows, 'federalTax') + sumOf(rows, 'stateTax') + sumOf(rows, 'fica')
  const retirement = sumOf(rows, 'retirement')

  const parts = INCOME_PARTS.map((p) => ({ key: p.key, label: p.label, color: p.color, value: sumOf(rows, p.key) }))
  const months = useMemo(() => trendMonths(range), [range])
  const monthly = useMemo(
    () =>
      months.map((month) => {
        const ps = paychecks.filter((p) => monthKey(p.date) === month)
        const row: Record<string, number | string> = { month }
        for (const part of INCOME_PARTS) row[part.key] = sumOf(ps, part.key)
        return row
      }),
    [months, paychecks],
  )

  if (!paychecks.length) {
    return (
      <Panel>
        <Empty icon={Banknote} title="No paychecks yet" body="Add a paycheck to see your take-home pay, withholdings and retirement contributions over time." action={<Button variant="primary" icon={Plus} onClick={() => open({ type: 'paycheck' })}>Add paycheck</Button>} />
      </Panel>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Gross pay" value={m(gross)}>
          <Delta value={delta(gross, sumOf(before, 'gross'))} suffix={prev.label} />
        </Stat>
        <Stat label="Take-home" value={m(net)}>
          {gross > 0 ? `${pct(net / gross)} of gross` : 'No paychecks in range'}
        </Stat>
        <Stat label="Taxes withheld" value={m(taxes)}>
          {gross > 0 ? `${pct(taxes / gross, 1)} effective rate` : '—'}
        </Stat>
        <Stat label="401(k) contributions" value={m(retirement)}>
          {gross > 0 ? `${pct(retirement / gross, 1)} of gross, pre-tax` : '—'}
        </Stat>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Where each paycheck goes" subtitle="Gross pay by month, split into take-home and withholdings">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={monthly} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="month" {...X_AXIS} tickFormatter={monthTick} />
              <YAxis {...AXIS} width={52} tickFormatter={moneyTick(hidden)} />
              <Tooltip cursor={CURSOR_BAND} content={<ChartTip showTotal />} />
              {INCOME_PARTS.map((p, i) => (
                <Bar key={p.key} dataKey={p.key} name={p.label} stackId="gross" fill={p.color} stroke={SURFACE} strokeWidth={2} maxBarSize={24} radius={i === INCOME_PARTS.length - 1 ? [4, 4, 0, 0] : 0} isAnimationActive={false} />
              ))}
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-3">
            <Legend items={INCOME_PARTS.map((p) => ({ label: p.label, color: p.color }))} />
          </div>
        </Panel>

        <Panel title="Breakdown" subtitle={`${range.label} · ${rows.length} ${rows.length === 1 ? 'paycheck' : 'paychecks'}`}>
          {gross > 0 ? (
            <div className="flex flex-col gap-4">
              <SegBar segments={parts} height={14} />
              <ul className="flex flex-col">
                {parts.map((p) => (
                  <li key={p.key} className="flex items-center gap-2.5 border-t border-line-soft py-2 text-[13px] first:border-t-0">
                    <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: p.color }} />
                    <span className="flex-1 text-fg-2">{p.label}</span>
                    <span className="num text-xs text-fg-3">{pct(p.value / gross, 1)}</span>
                    <span className="num w-20 text-right font-medium">{m(p.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="py-8 text-center text-[13px] text-fg-3">No paychecks landed in this range.</p>
          )}
        </Panel>
      </div>

      <Panel
        flush
        title="Paychecks"
        subtitle="Select a row to see its withholdings"
        action={
          <Button size="sm" variant="primary" icon={Plus} onClick={() => open({ type: 'paycheck' })}>
            Add paycheck
          </Button>
        }
      >
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-[13px]">
              <thead>
                <tr className="text-xs text-fg-3">
                  <th className="px-5 pb-2 font-medium">Pay date</th>
                  <th className="px-3 pb-2 font-medium">Source</th>
                  <th className="px-3 pb-2 text-right font-medium">Gross</th>
                  <th className="px-3 pb-2 text-right font-medium">Taxes</th>
                  <th className="px-3 pb-2 text-right font-medium">401(k)</th>
                  <th className="px-3 pb-2 text-right font-medium">Take-home</th>
                  <th className="w-20 px-5 pb-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const isOpen = expanded === p.id
                  return (
                    <Fragment key={p.id}>
                      <tr className="table-row cursor-pointer" onClick={() => setExpanded(isOpen ? null : p.id)}>
                        <td className="num whitespace-nowrap px-5 py-3">{fmtDateFull(p.date)}</td>
                        <td className="px-3 py-3">
                          <span className="flex items-center gap-2 text-fg-2">
                            {p.employer}
                            {p.note && <Badge tone="accent">{p.note}</Badge>}
                          </span>
                        </td>
                        <td className="num px-3 py-3 text-right text-fg-2">{m2(p.gross)}</td>
                        <td className="num px-3 py-3 text-right text-fg-2">{m2(p.federalTax + p.stateTax + p.fica)}</td>
                        <td className="num px-3 py-3 text-right text-fg-2">{m2(p.retirement)}</td>
                        <td className="num px-3 py-3 text-right font-medium">{m2(p.net)}</td>
                        <td className="px-5 py-1.5">
                          <span className="flex items-center justify-end">
                            <IconButton icon={Pencil} label="Edit paycheck" onClick={(e) => (e.stopPropagation(), open({ type: 'paycheck', item: p }))} />
                            <IconButton icon={ChevronDown} label={isOpen ? 'Hide breakdown' : 'Show breakdown'} aria-expanded={isOpen} className={cn('transition-transform', isOpen && 'rotate-180')} />
                          </span>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-white/[0.015]">
                          <td colSpan={7} className="px-5 pb-4 pt-1">
                            <SegBar segments={INCOME_PARTS.map((part) => ({ key: part.key, label: part.label, color: part.color, value: p[part.key as PartKey] }))} height={10} />
                            <div className="mt-3">
                              <Legend items={INCOME_PARTS.map((part) => ({ label: part.label, color: part.color, value: m2(p[part.key as PartKey]) }))} />
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 pb-8 pt-4 text-center text-[13px] text-fg-3">No paychecks in {range.label.toLowerCase()}. Choose a longer range above.</p>
        )}
      </Panel>
    </div>
  )
}

import { Pencil, Plus, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AXIS, CURSOR_LINE, ChartTip, GRID, SURFACE, TrendArea, X_AXIS, moneyTick, monthTick } from '../components/charts'
import { Button, Chip, Delta, Empty, IconButton, Legend, Panel, Progress, SegBar, Segmented, Stat } from '../components/ui'
import { delta, equity, netWorthSeries, total } from '../lib/analytics'
import { lastMonths } from '../lib/dates'
import { pct } from '../lib/format'
import { ACCOUNT_TYPES, ACCT } from '../lib/meta'
import { useMoney, useStore, useUI } from '../store'
import type { AccountType, InvestmentAccount } from '../types'

const FILTERS: { id: string; label: string; types: AccountType[] | null }[] = [
  { id: 'all', label: 'All accounts', types: null },
  { id: 'retirement', label: 'Retirement', types: ['k401', 'roth', 'hsa'] },
  { id: 'taxable', label: 'Brokerage & cash', types: ['brokerage', 'cash'] },
  { id: 'property', label: 'Housing', types: ['realestate'] },
  { id: 'alt', label: 'Crypto & other', types: ['crypto', 'other'] },
]

export default function Investments() {
  const { m, mc, hidden } = useMoney()
  const open = useUI((u) => u.open)
  const accounts = useStore((s) => s.accounts)
  const [filter, setFilter] = useState('all')
  const [view, setView] = useState<'stacked' | 'total'>('stacked')

  const types = FILTERS.find((f) => f.id === filter)!.types
  const shown = useMemo(() => (types ? accounts.filter((a) => types.includes(a.type)) : accounts), [accounts, types])
  const months = useMemo(() => lastMonths(12), [])
  const series = useMemo(() => netWorthSeries(shown, months), [shown, months])

  const value = total(shown, (a) => a.value)
  const debt = total(shown, (a) => a.debt)
  const net = value - debt
  const first = (series[0]?.total as number) ?? 0
  const prev = (series[series.length - 2]?.total as number) ?? 0
  const ytd = total(shown, (a) => a.contributedYtd)
  const monthly = total(shown, (a) => a.monthlyContribution)
  const present = ACCOUNT_TYPES.filter((t) => shown.some((a) => a.type === t.id))
  const allocation = present.map((t) => ({ key: t.id, label: t.label, color: t.color, value: total(shown.filter((a) => a.type === t.id), equity) }))

  if (!accounts.length) {
    return (
      <Panel>
        <Empty icon={TrendingUp} title="No investment accounts yet" body="Add your 401(k), Roth IRA, brokerage, home equity or anything else you own to track your net worth." action={<Button variant="primary" icon={Plus} onClick={() => open({ type: 'account' })}>Add account</Button>} />
      </Panel>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Chip key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
            </Chip>
          ))}
        </div>
        <Button variant="primary" icon={Plus} onClick={() => open({ type: 'account' })}>
          Add account
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Net value" value={m(net)}>
          <Delta value={delta(net, prev)} suffix="since last month" />
        </Stat>
        <Stat label="12-month change" value={hidden ? '••••' : `${net - first >= 0 ? '+' : '−'}${m(Math.abs(net - first))}`}>
          <Delta value={delta(net, first)} suffix="including contributions" />
        </Stat>
        <Stat label="Contributed this year" value={m(ytd)}>
          {m(monthly)} going in each month
        </Stat>
        <Stat label="Assets and debt" value={m(value)}>
          {debt > 0 ? `${m(debt)} owed against them` : 'No debt against these accounts'}
        </Stat>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="Growth"
          subtitle="Equity by month, last 12 months"
          action={<Segmented size="sm" label="Chart view" value={view} onChange={setView} options={[{ value: 'stacked', label: 'By type' }, { value: 'total', label: 'Total' }]} />}
        >
          {view === 'total' ? (
            <TrendArea data={series} dataKey="total" name="Net value" height={290} />
          ) : (
            <>
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="month" {...X_AXIS} tickFormatter={monthTick} />
                  <YAxis {...AXIS} width={52} tickFormatter={moneyTick(hidden)} />
                  <Tooltip cursor={CURSOR_LINE} content={<ChartTip showTotal />} />
                  {present.map((t) => (
                    <Area key={t.id} type="monotone" dataKey={t.id} name={t.label} stackId="eq" stroke={SURFACE} strokeWidth={2} fill={t.color} fillOpacity={0.6} isAnimationActive={false} activeDot={false} />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
              <div className="mt-3">
                <Legend items={present.map((t) => ({ label: t.label, color: t.color }))} />
              </div>
            </>
          )}
        </Panel>

        <Panel title="Allocation" subtitle="Share of equity by account type">
          <div className="flex flex-col gap-4">
            <SegBar segments={allocation} height={14} />
            <ul className="flex flex-col">
              {allocation
                .slice()
                .sort((a, b) => b.value - a.value)
                .map((a) => (
                  <li key={a.key} className="flex items-center gap-2.5 border-t border-line-soft py-2 text-[13px] first:border-t-0">
                    <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: a.color }} />
                    <span className="flex-1 text-fg-2">{a.label}</span>
                    <span className="num text-xs text-fg-3">{net > 0 ? pct(a.value / net, 1) : '—'}</span>
                    <span className="num w-20 text-right font-medium">{mc(a.value)}</span>
                  </li>
                ))}
            </ul>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {shown
          .slice()
          .sort((a, b) => equity(b) - equity(a))
          .map((a) => (
            <AccountCard key={a.id} account={a} onEdit={() => open({ type: 'account', item: a })} />
          ))}
      </div>
    </div>
  )
}

function AccountCard({ account: a, onEdit }: { account: InvestmentAccount; onEdit: () => void }) {
  const { m } = useMoney()
  const meta = ACCT[a.type]
  const prev = a.history[a.history.length - 2]
  const change = prev ? delta(equity(a), prev.value - prev.debt) : null
  return (
    <article className="panel flex flex-col gap-4 p-5">
      <header className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-fg" style={{ background: `color-mix(in oklab, ${meta.color} 22%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${meta.color} 38%, transparent)` }}>
          <meta.icon size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold">{a.name}</h3>
          <p className="truncate text-xs text-fg-3">
            {meta.label}
            {a.institution && ` · ${a.institution}`}
          </p>
        </div>
        <IconButton icon={Pencil} label={`Update ${a.name}`} onClick={onEdit} />
      </header>
      <div>
        <p className="num font-display text-2xl font-semibold tracking-tight">{m(equity(a))}</p>
        <div className="mt-1">
          <Delta value={change} suffix="since last month" />
        </div>
      </div>
      {a.debt > 0 && (
        <div className="flex flex-col gap-1.5 text-xs text-fg-3">
          <Progress value={a.debt} max={a.value} tone="accent" />
          <div className="flex justify-between gap-2">
            <span>
              <span className="num text-fg-2">{m(a.debt)}</span> owed
            </span>
            <span>
              on <span className="num text-fg-2">{m(a.value)}</span> · {pct(a.debt / a.value)} loan-to-value
            </span>
          </div>
        </div>
      )}
      {meta.limit && (
        <div className="flex flex-col gap-1.5 text-xs text-fg-3">
          <Progress value={a.contributedYtd} max={meta.limit} tone={a.contributedYtd > meta.limit ? 'down' : 'accent'} />
          <div className="flex justify-between gap-2">
            <span>
              <span className="num text-fg-2">{m(a.contributedYtd)}</span> contributed this year
            </span>
            <span className="num">of {m(meta.limit)} limit</span>
          </div>
        </div>
      )}
      {!meta.limit && a.debt === 0 && (
        <p className="text-xs text-fg-3">{a.monthlyContribution > 0 ? `${m(a.monthlyContribution)} added each month` : 'No recurring contribution'}</p>
      )}
    </article>
  )
}

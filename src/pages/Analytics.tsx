import { useMemo, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CardSwatch } from '../components/CardFace'
import { AXIS, CURSOR_BAND, CURSOR_LINE, ChartTip, GRID, SURFACE, X_AXIS, moneyTick, monthTick } from '../components/charts'
import { CategoryIcon, Chip, Delta, Legend, Panel, RankBars, SegBar, Segmented, Stat } from '../components/ui'
import { SERIES_CATEGORIES, byCategory, byKey, delta, filterRange, monthlyByCategory, monthlyFlow, netWorthSeries, returnRate, total } from '../lib/analytics'
import { addDays, daysBetween, lastMonths, monthLabel, trendMonths, weekday } from '../lib/dates'
import { pct } from '../lib/format'
import { ACCOUNT_TYPES, CAT, CATEGORIES, SERIES, SERIES_OTHER, catColor } from '../lib/meta'
import { useExpenses, useMoney, usePeriod, useStore } from '../store'
import type { CategoryId, Expense } from '../types'

type Tab = 'spending' | 'cashflow' | 'networth' | 'cards'
const TABS: { value: Tab; label: string }[] = [
  { value: 'spending', label: 'Spending' },
  { value: 'cashflow', label: 'Cash flow' },
  { value: 'networth', label: 'Net worth' },
  { value: 'cards', label: 'Cards' },
]

export default function Analytics() {
  const [tab, setTab] = useState<Tab>('spending')
  return (
    <div className="flex flex-col gap-5">
      <div>
        <Segmented label="Analysis" value={tab} onChange={setTab} options={TABS} />
      </div>
      {tab === 'spending' && <Spending />}
      {tab === 'cashflow' && <CashFlow />}
      {tab === 'networth' && <NetWorth />}
      {tab === 'cards' && <CardUsage />}
    </div>
  )
}

// ── Spending ────────────────────────────────────────────────────────────────

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function Spending() {
  const { m, hidden } = useMoney()
  const { range, prev } = usePeriod()
  const cards = useStore((s) => s.cards)
  const expenses = useExpenses()
  const [source, setSource] = useState<'all' | 'card' | 'bill'>('all')
  const [cardId, setCardId] = useState('all')
  const [picked, setPicked] = useState<CategoryId[]>([])

  const match = (e: Expense) => (source === 'all' || e.source === source) && (cardId === 'all' || e.cardId === cardId) && (picked.length === 0 || picked.includes(e.category))
  const scoped = useMemo(() => expenses.filter(match), [expenses, source, cardId, picked])
  const rows = useMemo(() => filterRange(scoped, range), [scoped, range])
  const before = useMemo(() => filterRange(scoped, prev), [scoped, prev])

  const spent = total(rows, (e) => e.amount)
  const spentBefore = total(before, (e) => e.amount)
  const days = daysBetween(range.start, range.end) + 1
  const cats = byCategory(rows)
  const catsBefore = new Map(byCategory(before).map((c) => [c.id, c.value]))
  const merchants = byKey(rows, (e) => e.label, (e) => e.amount).slice(0, 8)

  const months = useMemo(() => trendMonths(range), [range])
  const monthly = useMemo(() => monthlyByCategory(months, scoped), [months, scoped])
  const series = [...SERIES_CATEGORIES.map((c) => ({ key: c.id as string, label: c.label, color: c.color! })), { key: 'rest', label: 'Everything else', color: SERIES_OTHER }].filter((s) => monthly.some((r) => (r[s.key] as number) > 0))

  const byDay = useMemo(() => {
    const sums = Array(7).fill(0) as number[]
    const counts = Array(7).fill(0) as number[]
    for (let d = range.start; d <= range.end; d = addDays(d, 1)) counts[weekday(d)]++
    for (const e of rows) if (e.source === 'card') sums[weekday(e.date)] += e.amount
    return DAYS.map((day, i) => ({ day, value: counts[i] ? sums[i] / counts[i] : 0 }))
  }, [rows, range])

  const flip = (c: CategoryId) => setPicked(picked.includes(c) ? picked.filter((x) => x !== c) : [...picked, c])

  return (
    <>
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented label="Spending source" value={source} onChange={(v) => (setSource(v), v === 'bill' && setCardId('all'))} options={[{ value: 'all', label: 'All spending' }, { value: 'card', label: 'Cards only' }, { value: 'bill', label: 'Bills only' }]} />
          {source !== 'bill' && (
            <select id="an-card" aria-label="Card" className="field w-auto" value={cardId} onChange={(e) => setCardId(e.target.value)}>
              <option value="all">All cards</option>
              {cards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Chip active={picked.length === 0} onClick={() => setPicked([])}>
            All categories
          </Chip>
          {CATEGORIES.map((c) => (
            <Chip key={c.id} active={picked.includes(c.id)} icon={c.icon} onClick={() => flip(c.id)}>
              {c.label}
            </Chip>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Total spending" value={m(spent)}>
          <Delta value={delta(spent, spentBefore)} goodWhen="down" suffix={prev.label} />
        </Stat>
        <Stat label="Per day" value={m(spent / days)}>
          Over {days} {days === 1 ? 'day' : 'days'}
        </Stat>
        <Stat label="Purchases and payments" value={rows.length.toLocaleString()}>
          {rows.length ? `${m(spent / rows.length)} on average` : 'None in this range'}
        </Stat>
        <Stat label="Largest category" value={cats[0] ? CAT[cats[0].id].label : '—'}>
          {cats[0] && spent > 0 ? `${m(cats[0].value)} · ${pct(cats[0].value / spent)} of the total` : 'No spending yet'}
        </Stat>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Spending over time" subtitle={`By category, ${monthLabel(months[0])} to ${monthLabel(months[months.length - 1])}`}>
          <ResponsiveContainer width="100%" height={290}>
            <BarChart data={monthly} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="month" {...X_AXIS} tickFormatter={monthTick} />
              <YAxis {...AXIS} width={52} tickFormatter={moneyTick(hidden)} />
              <Tooltip cursor={CURSOR_BAND} content={<ChartTip showTotal />} />
              {series.map((s) => (
                <Bar key={s.key} dataKey={s.key} name={s.label} stackId="spend" fill={s.color} stroke={SURFACE} strokeWidth={2} maxBarSize={24} isAnimationActive={false} />
              ))}
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-3">
            <Legend items={series.map((s) => ({ label: s.label, color: s.color }))} />
          </div>
        </Panel>

        <Panel title="By day of the week" subtitle="Average card spending per day">
          <ResponsiveContainer width="100%" height={290}>
            <BarChart data={byDay} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="day" {...X_AXIS} />
              <YAxis {...AXIS} width={44} tickFormatter={moneyTick(hidden)} />
              <Tooltip cursor={CURSOR_BAND} content={<ChartTip labelFormat={(l) => `${l} average`} />} />
              <Bar dataKey="value" name="Card spending" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Panel flush title="Categories" subtitle={`${range.label}, ${prev.label}`}>
          {cats.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[440px] text-left text-[13px]">
                <thead>
                  <tr className="text-xs text-fg-3">
                    <th className="px-5 pb-2 font-medium">Category</th>
                    <th className="px-3 pb-2 text-right font-medium">Share</th>
                    <th className="px-3 pb-2 text-right font-medium">Change</th>
                    <th className="px-5 pb-2 text-right font-medium">Spent</th>
                  </tr>
                </thead>
                <tbody>
                  {cats.map((c) => (
                    <tr key={c.id} className="table-row">
                      <td className="px-5 py-2.5">
                        <span className="flex items-center gap-3 font-medium">
                          <CategoryIcon id={c.id} size={30} />
                          {CAT[c.id].label}
                        </span>
                      </td>
                      <td className="num px-3 py-2.5 text-right text-fg-2">{spent > 0 ? pct(c.value / spent, 1) : '—'}</td>
                      <td className="px-3 py-2.5 text-right">
                        <Delta value={delta(c.value, catsBefore.get(c.id) ?? 0)} goodWhen="down" />
                      </td>
                      <td className="num px-5 py-2.5 text-right font-medium">{m(c.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-5 pb-8 pt-4 text-center text-[13px] text-fg-3">No spending matches these filters.</p>
          )}
        </Panel>

        <Panel title="Top merchants and payees" subtitle={range.label}>
          {merchants.length ? (
            <RankBars format={m} rows={merchants.map((x) => ({ key: x.key, label: x.key, value: x.value, sub: `${x.count} ${x.count === 1 ? 'payment' : 'payments'}` }))} />
          ) : (
            <p className="py-8 text-center text-[13px] text-fg-3">Nothing to rank yet.</p>
          )}
        </Panel>
      </div>
    </>
  )
}

// ── Cash flow ───────────────────────────────────────────────────────────────

function CashFlow() {
  const { m, hidden } = useMoney()
  const { range } = usePeriod()
  const paychecks = useStore((s) => s.paychecks)
  const expenses = useExpenses()
  const months = useMemo(() => trendMonths(range), [range])
  const flow = useMemo(() => monthlyFlow(months, paychecks, expenses), [months, paychecks, expenses])
  const income = total(flow, (f) => f.income)
  const spending = total(flow, (f) => f.spending)
  const best = flow.reduce((a, f) => (f.net > a.net ? f : a), flow[0])
  const rateData = flow.map((f) => ({ month: f.month, rate: Math.round(f.rate * 1000) / 10 }))

  return (
    <>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Take-home" value={m(income)}>
          {months.length} months · {m(income / months.length)} a month
        </Stat>
        <Stat label="Spending" value={m(spending)}>
          {m(spending / months.length)} a month
        </Stat>
        <Stat label="Saved" value={m(income - spending)}>
          {income > 0 ? `${pct((income - spending) / income, 1)} savings rate` : '—'}
        </Stat>
        <Stat label="Best month" value={best ? monthLabel(best.month) : '—'}>
          {best ? `${m(best.net)} kept` : ''}
        </Stat>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="Money in, money out"
          subtitle="Take-home pay against total spending by month"
          action={<Legend items={[{ label: 'Take-home', color: SERIES[0] }, { label: 'Spending', color: SERIES[1] }]} />}
        >
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={flow} barGap={2} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="month" {...X_AXIS} tickFormatter={monthTick} />
              <YAxis {...AXIS} width={52} tickFormatter={moneyTick(hidden)} />
              <Tooltip cursor={CURSOR_BAND} content={<ChartTip />} />
              <Bar dataKey="income" name="Take-home" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={20} isAnimationActive={false} />
              <Bar dataKey="spending" name="Spending" fill={SERIES[1]} radius={[4, 4, 0, 0]} maxBarSize={20} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Savings rate" subtitle="Share of take-home kept each month">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={rateData} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="month" {...X_AXIS} tickFormatter={monthTick} />
              <YAxis {...AXIS} width={40} tickFormatter={(v: number) => `${v}%`} />
              <Tooltip cursor={CURSOR_LINE} content={<ChartTip valueFormat={(v) => `${v.toFixed(1)}%`} />} />
              <Line type="monotone" dataKey="rate" name="Savings rate" stroke={SERIES[0]} strokeWidth={2} strokeLinecap="round" dot={{ r: 3, fill: SERIES[0], stroke: SURFACE, strokeWidth: 2 }} activeDot={{ r: 5, fill: SERIES[0], stroke: SURFACE, strokeWidth: 2 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      <Panel flush title="Month by month" subtitle="The same figures as a table">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-[13px]">
            <thead>
              <tr className="text-xs text-fg-3">
                <th className="px-5 pb-2 font-medium">Month</th>
                <th className="px-3 pb-2 text-right font-medium">Take-home</th>
                <th className="px-3 pb-2 text-right font-medium">Spending</th>
                <th className="px-3 pb-2 text-right font-medium">Saved</th>
                <th className="px-5 pb-2 text-right font-medium">Savings rate</th>
              </tr>
            </thead>
            <tbody>
              {[...flow].reverse().map((f) => (
                <tr key={f.month} className="table-row">
                  <td className="px-5 py-2.5 font-medium">{monthLabel(f.month)}</td>
                  <td className="num px-3 py-2.5 text-right text-fg-2">{m(f.income)}</td>
                  <td className="num px-3 py-2.5 text-right text-fg-2">{m(f.spending)}</td>
                  <td className={`num px-3 py-2.5 text-right font-medium ${f.net < 0 ? 'text-down' : ''}`}>{m(f.net)}</td>
                  <td className="num px-5 py-2.5 text-right text-fg-2">{f.income > 0 ? pct(f.rate, 1) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  )
}

// ── Net worth ───────────────────────────────────────────────────────────────

function NetWorth() {
  const { m, hidden } = useMoney()
  const accounts = useStore((s) => s.accounts)
  const months = useMemo(() => lastMonths(12), [])
  const series = useMemo(() => netWorthSeries(accounts, months), [accounts, months])
  const present = ACCOUNT_TYPES.filter((t) => accounts.some((a) => a.type === t.id))
  const last = series[series.length - 1]
  const first = series[0]
  const net = (last?.total as number) ?? 0
  const start = (first?.total as number) ?? 0
  const contributed = total(accounts, (a) => a.monthlyContribution) * 11
  const debtPaid = ((first?.debt as number) ?? 0) - ((last?.debt as number) ?? 0)

  return (
    <>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Net worth" value={m(net)}>
          <Delta value={delta(net, start)} suffix="over 12 months" />
        </Stat>
        <Stat label="Grew by" value={m(net - start)}>
          Since {monthLabel(months[0])}
        </Stat>
        <Stat label="From contributions" value={m(contributed)}>
          About {net - start > 0 ? pct(Math.min(1, contributed / (net - start))) : '—'} of the growth, at today’s rates
        </Stat>
        <Stat label="Debt paid down" value={m(Math.max(0, debtPaid))}>
          {m((last?.debt as number) ?? 0)} still owed
        </Stat>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Net worth by account type" subtitle="Equity (value minus debt), last 12 months">
          <ResponsiveContainer width="100%" height={290}>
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
        </Panel>

        <Panel title="Assets and debt" subtitle="What you own against what you owe" action={<Legend items={[{ label: 'Assets', color: SERIES[0] }, { label: 'Debt', color: SERIES[1] }]} />}>
          <ResponsiveContainer width="100%" height={290}>
            <LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="month" {...X_AXIS} tickFormatter={monthTick} />
              <YAxis {...AXIS} width={52} tickFormatter={moneyTick(hidden)} />
              <Tooltip cursor={CURSOR_LINE} content={<ChartTip />} />
              <Line type="monotone" dataKey="assets" name="Assets" stroke={SERIES[0]} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: SURFACE, strokeWidth: 2 }} isAnimationActive={false} />
              <Line type="monotone" dataKey="debt" name="Debt" stroke={SERIES[1]} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: SURFACE, strokeWidth: 2 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </Panel>
      </div>
    </>
  )
}

// ── Cards ───────────────────────────────────────────────────────────────────

function CardUsage() {
  const { m, m2 } = useMoney()
  const { range } = usePeriod()
  const cards = useStore((s) => s.cards)
  const transactions = useStore((s) => s.transactions)
  const rows = useMemo(() => filterRange(transactions, range), [transactions, range])
  const spent = total(rows, (t) => t.amount)

  const perCard = cards
    .map((card) => {
      const ts = rows.filter((t) => t.cardId === card.id)
      const cats = byKey(ts, (t) => t.category, (t) => t.amount)
      return { card, spend: total(ts, (t) => t.amount), count: ts.length, earned: total(ts, (t) => t.amount * returnRate(card, CAT[t.category].reward)), cats }
    })
    .filter((c) => c.count > 0)
    .sort((a, b) => b.spend - a.spend)
  const earned = total(perCard, (c) => c.earned)
  const usedCats = CATEGORIES.filter((c) => rows.some((t) => t.category === c.id))

  if (!perCard.length) {
    return (
      <Panel>
        <p className="py-10 text-center text-[13px] text-fg-3">No card spending in {range.label.toLowerCase()}. Choose a longer range above.</p>
      </Panel>
    )
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Card spending" value={m(spent)}>
          {rows.length.toLocaleString()} purchases
        </Stat>
        <Stat label="Rewards earned" value={m2(earned)}>
          Estimated at each card’s point value
        </Stat>
        <Stat label="Effective return" value={spent > 0 ? pct(earned / spent, 2) : '—'}>
          Rewards as a share of spending
        </Stat>
        <Stat label="Most used" value={perCard[0].card.name}>
          {pct(perCard[0].spend / spent)} of card spending
        </Stat>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Panel title="Spending by card" subtitle={range.label}>
          <RankBars format={m} rows={perCard.map((c) => ({ key: c.card.id, label: c.card.name, value: c.spend, lead: <CardSwatch theme={c.card.theme} />, sub: `${c.count} purchases${c.card.active ? '' : ' · now inactive'}` }))} />
        </Panel>
        <Panel title="Rewards by card" subtitle="Estimated cash value earned">
          <RankBars
            format={m2}
            rows={[...perCard].sort((a, b) => b.earned - a.earned).map((c) => ({ key: c.card.id, label: c.card.name, value: c.earned, lead: <CardSwatch theme={c.card.theme} />, sub: c.spend > 0 ? `${pct(c.earned / c.spend, 2)} return on ${m(c.spend)}` : undefined }))}
          />
        </Panel>
      </div>

      <Panel title="What each card is used for" subtitle="Share of each card’s spending by category">
        <div className="flex flex-col gap-5">
          {perCard.map((c) => (
            <div key={c.card.id} className="grid grid-cols-1 items-center gap-x-4 gap-y-2 sm:grid-cols-[11rem_minmax(0,1fr)_5rem]">
              <span className="flex items-center gap-2 text-[13px] font-medium">
                <CardSwatch theme={c.card.theme} />
                <span className="truncate">{c.card.name}</span>
              </span>
              <SegBar
                segments={[
                  ...SERIES_CATEGORIES.map((cat) => ({ key: cat.id as string, label: cat.label, color: catColor(cat.id), value: c.cats.find((x) => x.key === cat.id)?.value ?? 0 })),
                  { key: 'rest', label: 'Everything else', color: SERIES_OTHER, value: total(c.cats.filter((x) => !CAT[x.key as CategoryId].color), (x) => x.value) },
                ]}
                height={12}
              />
              <span className="num text-[13px] text-fg-2 sm:text-right">{m(c.spend)}</span>
            </div>
          ))}
          <Legend items={[...usedCats.filter((c) => c.color).map((c) => ({ label: c.label, color: c.color! })), ...(usedCats.some((c) => !c.color) ? [{ label: 'Everything else', color: SERIES_OTHER }] : [])]} />
        </div>
      </Panel>
    </>
  )
}

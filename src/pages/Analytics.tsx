import { useMemo, useState } from 'react'
import { CardSwatch } from '../components/CardFace'
import { ChartPanel, type SeriesDef } from '../components/charts'
import { CategoryIcon, Delta, Panel, RankBars, Segmented, StatStrip } from '../components/ui'
import { SERIES_CATEGORIES, byCategory, byKey, delta, filterRange, monthlyByCategory, monthlyFlow, netWorthSeries, returnRate, total } from '../lib/analytics'
import { addDays, daysBetween, lastMonths, monthKey, monthLabel, trendMonths, weekday } from '../lib/dates'
import { pct } from '../lib/format'
import { ACCOUNT_TYPES, CAT, CATEGORIES, SERIES, SERIES_OTHER } from '../lib/meta'
import { useExpenses, useMoney, usePeriod, useStore } from '../store'
import type { CategoryId } from '../types'

type Tab = 'spending' | 'cashflow' | 'networth' | 'cards'
const TABS: { value: Tab; label: string }[] = [
  { value: 'spending', label: 'Spending' },
  { value: 'cashflow', label: 'Cash flow' },
  { value: 'networth', label: 'Net worth' },
  { value: 'cards', label: 'Cards' },
]

type Row = Record<string, number | string>

export default function Analytics() {
  const [tab, setTab] = useState<Tab>('spending')
  return (
    <div className="flex flex-col gap-6">
      <Segmented label="Analysis" value={tab} onChange={setTab} options={TABS} />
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
  const { m } = useMoney()
  const { range, prev } = usePeriod()
  const cards = useStore((s) => s.cards)
  const expenses = useExpenses()
  const [category, setCategory] = useState<CategoryId | 'all'>('all')
  const [cardId, setCardId] = useState('all')

  const scoped = useMemo(() => expenses.filter((e) => (category === 'all' || e.category === category) && (cardId === 'all' || e.cardId === cardId)), [expenses, category, cardId])
  const rows = useMemo(() => filterRange(scoped, range), [scoped, range])
  const before = useMemo(() => filterRange(scoped, prev), [scoped, prev])

  const spent = total(rows, (e) => e.amount)
  const days = daysBetween(range.start, range.end) + 1
  const cats = byCategory(rows)
  const catsBefore = new Map(byCategory(before).map((c) => [c.id, c.value]))
  const merchants = byKey(rows, (e) => e.label, (e) => e.amount).slice(0, 7)

  const months = useMemo(() => trendMonths(range), [range])
  const monthly = useMemo(() => monthlyByCategory(months, scoped), [months, scoped])
  const series: SeriesDef[] = [...SERIES_CATEGORIES.map((c) => ({ key: c.id as string, label: c.label, color: c.color! })), { key: 'rest', label: 'Everything else', color: SERIES_OTHER }].filter((s) =>
    monthly.some((r) => (r[s.key] as number) > 0),
  )

  const byDay = useMemo(() => {
    const sums = Array(7).fill(0) as number[]
    const counts = Array(7).fill(0) as number[]
    for (let d = range.start; d <= range.end; d = addDays(d, 1)) counts[weekday(d)]++
    for (const e of rows) if (e.source === 'card') sums[weekday(e.date)] += e.amount
    return DAYS.map((day, i) => ({ day, value: counts[i] ? sums[i] / counts[i] : 0 }))
  }, [rows, range])

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <select id="an-category" aria-label="Category" className="field w-auto" value={category} onChange={(e) => setCategory(e.target.value as CategoryId | 'all')}>
          <option value="all">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select id="an-card" aria-label="Paid with" className="field w-auto" value={cardId} onChange={(e) => setCardId(e.target.value)}>
          <option value="all">Cards and bills</option>
          {cards.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} only
            </option>
          ))}
        </select>
      </div>

      <StatStrip
        items={[
          { label: 'Total spending', value: m(spent), note: <Delta value={delta(spent, total(before, (e) => e.amount))} goodWhen="down" suffix={prev.label} /> },
          { label: 'Per day', value: m(spent / days), note: `Over ${days} ${days === 1 ? 'day' : 'days'}` },
          { label: 'Largest category', value: cats[0] ? CAT[cats[0].id].label : '—', note: cats[0] && spent > 0 ? `${m(cats[0].value)} · ${pct(cats[0].value / spent)} of the total` : 'No spending yet' },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ChartPanel
          id="an-spending"
          className="xl:col-span-2"
          title="Spending over time"
          subtitle={`By category, ${monthLabel(months[0])} to ${monthLabel(months[months.length - 1])}`}
          defaultKind="bar"
          stacked
          totalLabel="Total spending"
          data={monthly}
          series={series}
        />
        <ChartPanel
          id="an-weekday"
          title="By day of the week"
          subtitle="Average card spending per day"
          defaultKind="bar"
          data={byDay}
          xKey="day"
          xFormat={(v) => v}
          labelFormat={(l) => `${l} average`}
          series={[{ key: 'value', label: 'Card spending', color: SERIES[0] }]}
          yWidth={44}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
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
  const { m } = useMoney()
  const { range } = usePeriod()
  const paychecks = useStore((s) => s.paychecks)
  const expenses = useExpenses()
  const months = useMemo(() => trendMonths(range), [range])
  const flow = useMemo(() => monthlyFlow(months, paychecks, expenses), [months, paychecks, expenses])
  const income = total(flow, (f) => f.income)
  const spending = total(flow, (f) => f.spending)
  const rateData = flow.map((f) => ({ month: f.month, rate: Math.round(f.rate * 1000) / 10 }))
  const span = `${monthLabel(months[0])} to ${monthLabel(months[months.length - 1])}`

  return (
    <>
      <StatStrip
        items={[
          { label: 'Take-home', value: m(income), note: `${m(income / months.length)} a month` },
          { label: 'Spending', value: m(spending), note: `${m(spending / months.length)} a month` },
          { label: 'Saved', value: m(income - spending), note: income > 0 ? `${pct((income - spending) / income, 1)} savings rate` : '—' },
        ]}
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ChartPanel
          id="an-cashflow"
          className="xl:col-span-2"
          title="Money in, money out"
          subtitle={`Take-home pay against spending, ${span}`}
          defaultKind="bar"
          data={flow as unknown as Row[]}
          series={[
            { key: 'income', label: 'Take-home', color: SERIES[0] },
            { key: 'spending', label: 'Spending', color: SERIES[1] },
          ]}
        />
        <ChartPanel
          id="an-savings-rate"
          title="Savings rate"
          subtitle="Share of take-home kept each month"
          defaultKind="line"
          data={rateData}
          series={[{ key: 'rate', label: 'Savings rate', color: SERIES[0] }]}
          yFormat={(v) => `${v}%`}
          valueFormat={(v) => `${v.toFixed(1)}%`}
          yWidth={40}
        />
      </div>
    </>
  )
}

// ── Net worth ───────────────────────────────────────────────────────────────

function NetWorth() {
  const { m } = useMoney()
  const { range } = usePeriod()
  const accounts = useStore((s) => s.accounts)
  const months = useMemo(() => trendMonths(range), [range])
  // One extra month at the front gives the first plotted month something to be measured against.
  const series = useMemo(() => netWorthSeries(accounts, [lastMonths(months.length + 1, `${months[months.length - 1]}-01`)[0], ...months]), [accounts, months])
  const present = ACCOUNT_TYPES.filter((t) => accounts.some((a) => a.type === t.id))
  const first = series[0]
  const last = series[series.length - 1]
  const plotted = series.slice(1) as Row[]
  const debtPaid = first.debt - last.debt
  const span = `${monthLabel(months[0])} to ${monthLabel(months[months.length - 1])}`

  return (
    <>
      <StatStrip
        items={[
          { label: 'Net worth', value: m(last.total), note: <Delta value={delta(last.total, first.total)} suffix={`over ${months.length} months`} /> },
          { label: 'Grew by', value: m(last.total - first.total), note: `Since ${monthLabel(monthKey(String(first.month)))}` },
          { label: 'Debt paid down', value: m(Math.max(0, debtPaid)), note: `${m(last.debt)} still owed` },
        ]}
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ChartPanel
          id="an-networth"
          className="xl:col-span-2"
          title="Net worth by account type"
          subtitle={`Value minus debt at each month end, ${span}`}
          defaultKind="line"
          stacked
          totalLabel="Net worth"
          summary="last"
          data={plotted}
          series={present.map((t) => ({ key: t.id, label: t.label, color: t.color }))}
        />
        <ChartPanel
          id="an-assets-debt"
          title="Assets and debt"
          subtitle="What you own against what you owe"
          summary="last"
          defaultKind="line"
          data={plotted}
          series={[
            { key: 'assets', label: 'Assets', color: SERIES[0] },
            { key: 'debt', label: 'Debt', color: SERIES[1] },
          ]}
        />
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
  const months = useMemo(() => trendMonths(range), [range])

  const perCard = cards
    .map((card) => {
      const ts = rows.filter((t) => t.cardId === card.id)
      return { card, spend: total(ts, (t) => t.amount), count: ts.length, earned: total(ts, (t) => t.amount * returnRate(card, CAT[t.category].reward)) }
    })
    .filter((c) => c.count > 0)
    .sort((a, b) => b.earned - a.earned)
  const earned = total(perCard, (c) => c.earned)

  // Colors follow the card's place in the wallet, so a card keeps its color as the range changes.
  const series: SeriesDef[] = cards.slice(0, SERIES.length).map((c, i) => ({ key: c.id, label: c.name, color: SERIES[i] }))
  const monthly = useMemo(() => {
    const out = new Map<string, Row>(months.map((mo) => [mo, { month: mo }]))
    for (const t of transactions) {
      const row = out.get(monthKey(t.date))
      if (row) row[t.cardId] = ((row[t.cardId] as number) ?? 0) + t.amount
    }
    return [...out.values()]
  }, [months, transactions])
  const used = series.filter((s) => monthly.some((r) => (r[s.key] as number) > 0))

  return (
    <>
      <StatStrip
        items={[
          { label: 'Card spending', value: m(spent), note: `${rows.length.toLocaleString()} purchases` },
          { label: 'Rewards earned', value: m2(earned), note: 'Estimated at each card’s point value' },
          { label: 'Effective return', value: spent > 0 ? pct(earned / spent, 2) : '—', note: 'Rewards as a share of spending' },
        ]}
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ChartPanel
          id="an-cards"
          className="xl:col-span-2"
          title="Spending by card"
          subtitle={`${monthLabel(months[0])} to ${monthLabel(months[months.length - 1])}`}
          defaultKind="bar"
          stacked
          totalLabel="Card spending"
          data={monthly}
          series={used}
          empty="No card spending in these months."
        />
        <Panel title="Rewards by card" subtitle={`Estimated value earned, ${range.label.toLowerCase()}`}>
          {perCard.length ? (
            <RankBars
              format={m2}
              rows={perCard.map((c) => ({ key: c.card.id, label: c.card.name, value: c.earned, lead: <CardSwatch theme={c.card.theme} />, sub: c.spend > 0 ? `${pct(c.earned / c.spend, 2)} back on ${m(c.spend)}` : undefined }))}
            />
          ) : (
            <p className="py-8 text-center text-[13px] text-fg-3">No card spending in this range.</p>
          )}
        </Panel>
      </div>
    </>
  )
}

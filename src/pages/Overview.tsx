import { ArrowRight, Banknote, CalendarClock, Check, PiggyBank, Receipt, ShoppingCart, Zap } from 'lucide-react'
import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CardSwatch } from '../components/CardFace'
import { AXIS, CURSOR_BAND, ChartTip, GRID, TrendArea, X_AXIS, moneyTick, monthTick } from '../components/charts'
import { Badge, Button, CategoryIcon, Delta, Legend, Panel, RankBars, SegBar, Stat } from '../components/ui'
import { bestCard, byCategory, delta, equity, filterRange, monthlyFlow, netWorthSeries, outstandingBills, total } from '../lib/analytics'
import { fmtDate, lastMonths, relativeDay, relativeDayInline } from '../lib/dates'
import { pct, rate } from '../lib/format'
import { ACCOUNT_TYPES, CAT, REWARD, SERIES } from '../lib/meta'
import { useExpenses, useMoney, usePeriod, useStore } from '../store'
import type { RewardCategory } from '../types'

const QUICK_CRITERIA: RewardCategory[] = ['dining', 'groceries', 'travel', 'stay', 'gas', 'shopping']

export default function Overview() {
  const { m, m2, mc, hidden } = useMoney()
  const { range, prev } = usePeriod()
  const paychecks = useStore((s) => s.paychecks)
  const transactions = useStore((s) => s.transactions)
  const accounts = useStore((s) => s.accounts)
  const bills = useStore((s) => s.bills)
  const cards = useStore((s) => s.cards)
  const togglePaid = useStore((s) => s.toggleBillPaid)
  const expenses = useExpenses()

  const months = useMemo(() => lastMonths(12), [])
  const worth = useMemo(() => netWorthSeries(accounts, months), [accounts, months])
  const netWorth = total(accounts, equity)
  const assets = total(accounts, (a) => a.value)
  const debt = total(accounts, (a) => a.debt)
  const prevWorth = (worth[worth.length - 2]?.total as number) ?? 0
  const yearAgo = (worth[0]?.total as number) ?? 0

  const income = total(filterRange(paychecks, range), (p) => p.net)
  const incomePrev = total(filterRange(paychecks, prev), (p) => p.net)
  const spent = filterRange(expenses, range)
  const spending = total(spent, (e) => e.amount)
  const spendingPrev = total(filterRange(expenses, prev), (e) => e.amount)
  const saved = income - spending
  const savingsRate = income > 0 ? saved / income : 0

  const flow = useMemo(() => monthlyFlow(months.slice(-6), paychecks, expenses), [months, paychecks, expenses])
  const cats = byCategory(spent).slice(0, 5)
  const due = useMemo(() => outstandingBills(bills), [bills])
  const dueTotal = total(due.slice(0, 5), (o) => o.bill.amount)
  const active = cards.filter((c) => c.active)
  const cardById = new Map(cards.map((c) => [c.id, c]))

  const allocation = ACCOUNT_TYPES.map((t) => ({ key: t.id, label: t.label, color: t.color, value: total(accounts.filter((a) => a.type === t.id), equity) })).filter((s) => s.value > 0)

  return (
    <div className="flex flex-col gap-5">
      {/* Net worth: the one loud surface on the page */}
      <section className="hero grid grid-cols-1 gap-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="relative z-10 flex flex-col justify-between gap-8 p-6 sm:p-8">
          <div>
            <p className="eyebrow !text-accent-soft/80">Net worth</p>
            <p className="num mt-2 font-display text-[44px] font-semibold leading-none tracking-tight sm:text-[56px]">{m(netWorth)}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
              <Delta value={delta(netWorth, prevWorth)} suffix="since last month" />
              {!hidden && <span className="num text-xs text-fg-2">{netWorth - prevWorth >= 0 ? '+' : '−'}{m(Math.abs(netWorth - prevWorth))}</span>}
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-4 border-t border-white/10 pt-5">
            {[
              ['Assets', m(assets)],
              ['Debt', m(debt)],
              ['12-month change', hidden ? '••••' : `${netWorth >= yearAgo ? '+' : '−'}${mc(Math.abs(netWorth - yearAgo)).replace('-', '')}`],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="truncate text-xs text-fg-2">{k}</dt>
                <dd className="num mt-0.5 truncate font-display text-base font-semibold sm:text-lg">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="relative z-10 flex min-h-44 flex-col justify-end pb-2 lg:pt-6">
          <p className="absolute right-6 top-6 hidden text-xs text-fg-2 lg:block">Last 12 months</p>
          <TrendArea data={worth} dataKey="total" name="Net worth" height={210} color="#c9b8ff" bare />
        </div>
      </section>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Take-home pay" value={m(income)} icon={Banknote}>
          <Delta value={delta(income, incomePrev)} suffix={prev.label} />
        </Stat>
        <Stat label="Spending" value={m(spending)} icon={ShoppingCart}>
          <Delta value={delta(spending, spendingPrev)} goodWhen="down" suffix={prev.label} />
        </Stat>
        <Stat label="Saved" value={m(saved)} icon={PiggyBank}>
          {income > 0 ? <span>{pct(savingsRate)} of take-home, after 401(k)</span> : <span>No paychecks in this range</span>}
        </Stat>
        <Stat label="Bills to pay" value={m(dueTotal)} icon={CalendarClock}>
          {due.length ? (
            due[0].status === 'overdue' ? (
              <span className="text-down">Overdue: {due[0].bill.name}</span>
            ) : (
              <span>
                Next: {due[0].bill.name}, {relativeDayInline(due[0].date)}
              </span>
            )
          ) : (
            <span>You are all caught up</span>
          )}
        </Stat>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="Cash flow"
          subtitle="Take-home pay against total spending, last 6 months"
          action={<Legend items={[{ label: 'Take-home', color: SERIES[0] }, { label: 'Spending', color: SERIES[1] }]} />}
        >
          {flow.every((f) => f.income === 0 && f.spending === 0) ? (
            <p className="py-16 text-center text-[13px] text-fg-3">Add a paycheck or a purchase and your monthly cash flow will chart here.</p>
          ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={flow} barGap={2} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="month" {...X_AXIS} tickFormatter={monthTick} />
              <YAxis {...AXIS} width={52} tickFormatter={moneyTick(hidden)} />
              <Tooltip
                cursor={CURSOR_BAND}
                content={
                  <ChartTip
                    footer={(rows) => {
                      const inc = rows.find((r) => r.dataKey === 'income')?.value ?? 0
                      const sp = rows.find((r) => r.dataKey === 'spending')?.value ?? 0
                      return (
                        <div className="mt-1.5 flex justify-between gap-5 border-t border-line pt-1.5 text-xs">
                          <span className="text-fg-3">Saved</span>
                          <span className="num font-medium text-fg">{m(inc - sp)}</span>
                        </div>
                      )
                    }}
                  />
                }
              />
              <Bar dataKey="income" name="Take-home" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={20} isAnimationActive={false} />
              <Bar dataKey="spending" name="Spending" fill={SERIES[1]} radius={[4, 4, 0, 0]} maxBarSize={20} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
          )}
        </Panel>

        <Panel title="Where it went" subtitle={`${range.label} · cards and paid bills`} action={<LinkButton to="analytics">Analytics</LinkButton>}>
          {cats.length ? (
            <RankBars
              format={m}
              rows={cats.map((c) => ({ key: c.id, label: CAT[c.id].label, value: c.value, lead: <CategoryIcon id={c.id} size={30} />, sub: spending > 0 ? `${pct(c.value / spending)} of spending` : undefined }))}
            />
          ) : (
            <p className="py-8 text-center text-[13px] text-fg-3">No spending recorded in this range yet.</p>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="Upcoming bills" subtitle="Unpaid, soonest first" action={<LinkButton to="bills">All bills</LinkButton>}>
          {due.length ? (
            <ul className="flex flex-col">
              {due.slice(0, 5).map((o) => (
                <li key={`${o.bill.id}${o.month}`} className="flex items-center gap-3 border-t border-line-soft py-2.5 first:border-t-0 first:pt-0 last:pb-0">
                  <CategoryIcon id={o.bill.category} size={32} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{o.bill.name}</p>
                    <p className="flex items-center gap-1.5 text-xs text-fg-3">
                      {o.status === 'overdue' ? <Badge tone="down">Overdue</Badge> : relativeDay(o.date)}
                      {o.bill.autopay && (
                        <span className="inline-flex items-center gap-0.5">
                          · <Zap size={11} /> Autopay
                        </span>
                      )}
                    </p>
                  </div>
                  <span className="num text-[13px] font-medium">{m2(o.bill.amount)}</span>
                  <Button size="sm" icon={Check} onClick={() => togglePaid(o.bill.id, o.month)} aria-label={`Mark ${o.bill.name} paid`}>
                    Paid
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-[13px] text-fg-3">Nothing due. Every bill through next month is paid.</p>
          )}
        </Panel>

        <Panel title="Recent transactions" subtitle="Latest card activity" action={<LinkButton to="transactions">View all</LinkButton>}>
          {transactions.length ? (
            <ul className="flex flex-col">
              {transactions.slice(0, 6).map((t) => (
                <li key={t.id} className="flex items-center gap-3 border-t border-line-soft py-2.5 first:border-t-0 first:pt-0 last:pb-0">
                  <CategoryIcon id={t.category} size={32} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{t.merchant}</p>
                    <p className="truncate text-xs text-fg-3">
                      {fmtDate(t.date)} · {cardById.get(t.cardId)?.name ?? 'Removed card'}
                    </p>
                  </div>
                  <span className={`num text-[13px] font-medium ${t.amount < 0 ? 'text-up' : ''}`}>{t.amount < 0 ? `+${m2(-t.amount)}` : m2(t.amount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 py-8 text-center text-[13px] text-fg-3">
              <Receipt size={20} />
              No transactions yet. Use Add to record your first purchase.
            </div>
          )}
        </Panel>

        <Panel className="lg:col-span-2 xl:col-span-1" title="Best card to use" subtitle="Among your active cards" action={<LinkButton to="cards">Compare</LinkButton>}>
          {active.length ? (
            <ul className="flex flex-col">
              {QUICK_CRITERIA.map((cat) => {
                const best = bestCard(active, cat)!
                const Icon = REWARD[cat].icon
                return (
                  <li key={cat} className="flex items-center gap-3 border-t border-line-soft py-2.5 first:border-t-0 first:pt-0 last:pb-0">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-white/6 text-fg-2">
                      <Icon size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-fg-3">{REWARD[cat].label}</p>
                      <p className="truncate text-[13px] font-medium">{best.name}</p>
                    </div>
                    <CardSwatch theme={best.theme} />
                    <span className="num w-10 text-right text-[13px] font-semibold">{rate(best.rates[cat], best.rewardUnit)}</span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="py-8 text-center text-[13px] text-fg-3">Activate a card in your wallet to see recommendations.</p>
          )}
        </Panel>
      </div>

      <Panel title="What you own" subtitle="Equity by account type" action={<LinkButton to="investments">Investments</LinkButton>}>
        {allocation.length ? (
          <div className="flex flex-col gap-4">
            <SegBar segments={allocation} height={14} />
            <Legend items={allocation.map((a) => ({ label: a.label, color: a.color, value: hidden ? pct(a.value / netWorth) : `${mc(a.value)} · ${pct(a.value / netWorth)}` }))} />
          </div>
        ) : (
          <p className="py-6 text-center text-[13px] text-fg-3">Add an investment account to see your allocation.</p>
        )}
      </Panel>
    </div>
  )
}

function LinkButton({ to, children }: { to: string; children: string }) {
  return (
    <a href={`#${to}`} className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs font-medium text-accent-soft transition hover:bg-accent/10">
      {children} <ArrowRight size={12} />
    </a>
  )
}

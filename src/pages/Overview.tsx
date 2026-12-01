import { ArrowRight, Check, Receipt, Zap } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useMemo } from 'react'
import { ChartPanel, NetWorthChart } from '../components/charts'
import { Badge, Button, CategoryIcon, Delta, EASE_OUT, Panel, RankBars, StatStrip } from '../components/ui'
import { byCategory, delta, equity, filterRange, monthlyFlow, netWorthDaily, outstandingBills, total } from '../lib/analytics'
import { addDays, eachDay, fmtDate, lastMonths, relativeDay } from '../lib/dates'
import { pct } from '../lib/format'
import { CAT, SERIES } from '../lib/meta'
import { useExpenses, useMoney, usePeriod, useStore } from '../store'

const FLOW_SERIES = [
  { key: 'income', label: 'Take-home', color: SERIES[0] },
  { key: 'spending', label: 'Spending', color: SERIES[1] },
]

export default function Overview() {
  const { m, m2, hidden } = useMoney()
  const { range, prev } = usePeriod()
  const paychecks = useStore((s) => s.paychecks)
  const transactions = useStore((s) => s.transactions)
  const accounts = useStore((s) => s.accounts)
  const bills = useStore((s) => s.bills)
  const cards = useStore((s) => s.cards)
  const togglePaid = useStore((s) => s.toggleBillPaid)
  const expenses = useExpenses()

  // Net worth for every day of the selected range, starting from the day before it as the baseline.
  const worth = useMemo(() => netWorthDaily(accounts, eachDay(addDays(range.start, -1), range.end)), [accounts, range])
  const netWorth = total(accounts, equity)
  const start = worth[0]?.total ?? 0
  const end = worth[worth.length - 1]?.total ?? 0
  const change = end - start

  const income = total(filterRange(paychecks, range), (p) => p.net)
  const incomePrev = total(filterRange(paychecks, prev), (p) => p.net)
  const spent = filterRange(expenses, range)
  const spending = total(spent, (e) => e.amount)
  const spendingPrev = total(filterRange(expenses, prev), (e) => e.amount)
  const saved = income - spending

  const flow = useMemo(() => monthlyFlow(lastMonths(6), paychecks, expenses), [paychecks, expenses])
  const cats = byCategory(spent).slice(0, 5)
  const due = useMemo(() => outstandingBills(bills), [bills])
  const cardById = new Map(cards.map((c) => [c.id, c]))

  return (
    <div className="flex flex-col gap-6">
      {/* Net worth: the one loud surface on the page. The chart follows the date range above. */}
      <section className="hero">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 px-6 pt-6 sm:px-8 sm:pt-8">
          <div>
            <p className="text-[13px] text-accent-soft/80">Net worth</p>
            <p className="num mt-1 font-display text-[44px] font-semibold leading-none tracking-tight sm:text-[56px]">{m(netWorth)}</p>
          </div>
          <div className="pb-1 text-right">
            <p className="text-xs text-fg-2">{range.label}</p>
            <p className="mt-0.5 flex items-center justify-end gap-2">
              {!hidden && (
                <span className="num font-display text-lg font-semibold">
                  {change >= 0 ? '+' : '−'}
                  {m(Math.abs(change))}
                </span>
              )}
              <Delta value={delta(end, start)} />
            </p>
          </div>
        </div>
        <div className="relative z-10 mt-2">
          {accounts.length ? <NetWorthChart data={worth} /> : <p className="px-8 pb-10 pt-6 text-[13px] text-fg-2">Add an investment account to start tracking your net worth.</p>}
        </div>
      </section>

      <StatStrip
        items={[
          { label: 'Take-home pay', value: m(income), note: <Delta value={delta(income, incomePrev)} suffix={prev.label} /> },
          { label: 'Spending', value: m(spending), note: <Delta value={delta(spending, spendingPrev)} goodWhen="down" suffix={prev.label} /> },
          { label: 'Saved', value: m(saved), note: income > 0 ? `${pct(saved / income)} of take-home` : 'No paychecks in this range' },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <ChartPanel
          id="overview-cashflow"
          className="xl:col-span-2"
          title="Cash flow"
          subtitle="Take-home pay against spending, last 6 months"
          defaultKind="bar"
          data={flow as unknown as Record<string, number | string>[]}
          series={FLOW_SERIES}
          height={330}
          empty="Add a paycheck or a purchase and your monthly cash flow will chart here."
        />

        <Panel title="Where it went" subtitle={range.label} action={<More to="analytics">Analytics</More>}>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Upcoming bills" subtitle="Unpaid, soonest first" action={<More to="bills">All bills</More>}>
          {due.length ? (
            <ul className="relative flex flex-col">
              {/* A paid bill fades out while the rows below slide up into its place. */}
              <AnimatePresence mode="popLayout" initial={false}>
              {due.slice(0, 5).map((o) => (
                <motion.li
                  key={`${o.bill.id}${o.month}`}
                  layout="position"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.22, ease: EASE_OUT }}
                  className="flex items-center gap-3 border-t border-line-soft py-2.5 first:border-t-0 first:pt-0 last:pb-0"
                >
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
                </motion.li>
              ))}
              </AnimatePresence>
            </ul>
          ) : (
            <p className="py-8 text-center text-[13px] text-fg-3">Nothing due. Every bill through next month is paid.</p>
          )}
        </Panel>

        <Panel title="Recent transactions" subtitle="Latest card activity" action={<More to="transactions">View all</More>}>
          {transactions.length ? (
            <ul className="flex flex-col">
              {transactions.slice(0, 5).map((t) => (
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
      </div>
    </div>
  )
}

function More({ to, children }: { to: string; children: string }) {
  return (
    <a href={`#${to}`} className="press inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs font-medium text-accent-soft hover:bg-accent/10">
      {children} <ArrowRight size={12} />
    </a>
  )
}

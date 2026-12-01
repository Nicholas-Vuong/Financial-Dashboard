import { ChevronLeft, ChevronRight, History, Scale } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge, Button, CategoryIcon, IconButton, Panel, Progress, Segmented, Stat, cn } from '../components/ui'
import { byCategory, total } from '../lib/analytics'
import { addMonths, daysInMonth, monthKey, monthLong, today } from '../lib/dates'
import { pct } from '../lib/format'
import { CATEGORIES } from '../lib/meta'
import { useExpenses, useMoney, useStore, useUI } from '../store'
import type { CategoryId } from '../types'

type Source = 'all' | 'card' | 'bill'
type Group = 'all' | 'needs' | 'wants'

const RULES = [
  { id: '50-30-20', label: '50 / 30 / 20', needs: 0.5, wants: 0.3, save: 0.2 },
  { id: '60-20-20', label: '60 / 20 / 20', needs: 0.6, wants: 0.2, save: 0.2 },
  { id: '70-20-10', label: '70 / 20 / 10', needs: 0.7, wants: 0.2, save: 0.1 },
] as const
type RuleId = (typeof RULES)[number]['id']

const round5 = (n: number) => Math.round(n / 5) * 5

export default function Budget() {
  const { m, hidden } = useMoney()
  const notify = useUI((u) => u.notify)
  const budgets = useStore((s) => s.budgets)
  const setBudget = useStore((s) => s.setBudget)
  const setBudgets = useStore((s) => s.setBudgets)
  const paychecks = useStore((s) => s.paychecks)
  const cards = useStore((s) => s.cards)
  const expenses = useExpenses()

  const now = today()
  const thisMonth = monthKey(now)
  const [month, setMonth] = useState(thisMonth)
  const [source, setSource] = useState<Source>('all')
  const [group, setGroup] = useState<Group>('all')
  const [cardId, setCardId] = useState('all')
  const [ruleId, setRuleId] = useState<RuleId>('50-30-20')

  const inMonth = useMemo(() => expenses.filter((e) => monthKey(e.date) === month), [expenses, month])
  const filtered = useMemo(
    () => inMonth.filter((e) => (source === 'all' || e.source === source) && (cardId === 'all' || source === 'bill' || e.source === 'bill' || e.cardId === cardId)),
    [inMonth, source, cardId],
  )
  const spentBy = useMemo(() => new Map(byCategory(filtered).map((c) => [c.id, c.value])), [filtered])

  const rows = CATEGORIES.filter((c) => group === 'all' || c.group === group)
    .map((c) => ({ ...c, limit: budgets[c.id] ?? 0, spent: spentBy.get(c.id) ?? 0 }))
    .filter((r) => r.limit > 0 || r.spent > 0)
    .sort((a, b) => (b.limit ? b.spent / b.limit : 9) - (a.limit ? a.spent / a.limit : 9))

  const budgeted = total(rows, (r) => r.limit)
  const spent = total(rows, (r) => r.spent)
  const left = budgeted - spent
  const over = rows.filter((r) => r.limit > 0 && r.spent > r.limit)
  const isCurrent = month === thisMonth
  const day = +now.slice(8, 10)
  const days = daysInMonth(month)
  const daysLeft = days - day + 1

  // Rule targets are based on recent take-home, which is steadier than a single month.
  const basisMonths = [1, 2, 3].map((i) => addMonths(thisMonth, -i))
  const takeHome = total(paychecks.filter((p) => basisMonths.includes(monthKey(p.date))), (p) => p.net) / 3
  const rule = RULES.find((r) => r.id === ruleId)!
  const groupOf = new Map(CATEGORIES.map((c) => [c.id, c.group]))
  const needs = total(inMonth.filter((e) => groupOf.get(e.category) === 'needs'), (e) => e.amount)
  const wants = total(inMonth.filter((e) => groupOf.get(e.category) === 'wants'), (e) => e.amount)
  const ruleRows = [
    { key: 'needs', label: 'Needs', hint: 'Housing, utilities, groceries, transport, health, insurance', target: takeHome * rule.needs, actual: needs, goodWhen: 'under' as const },
    { key: 'wants', label: 'Wants', hint: 'Dining, shopping, travel, entertainment, subscriptions', target: takeHome * rule.wants, actual: wants, goodWhen: 'under' as const },
    { key: 'save', label: 'Savings', hint: isCurrent ? 'Take-home not yet spent this month; final once the month closes' : 'What was left of take-home after needs and wants', target: takeHome * rule.save, actual: takeHome - needs - wants, goodWhen: 'over' as const },
  ]

  const fitToRule = () => {
    const next = { ...budgets }
    for (const g of ['needs', 'wants'] as const) {
      const cats = CATEGORIES.filter((c) => c.group === g)
      const current = total(cats, (c) => budgets[c.id] ?? 0)
      const target = takeHome * rule[g]
      for (const c of cats) next[c.id] = round5(current > 0 ? ((budgets[c.id] ?? 0) / current) * target : target / cats.length)
    }
    setBudgets(next)
    notify(`Limits rebalanced to ${rule.label}`)
  }
  const fitToHistory = () => {
    const next: Partial<Record<CategoryId, number>> = {}
    for (const c of CATEGORIES) {
      const avg = total(expenses.filter((e) => e.category === c.id && basisMonths.includes(monthKey(e.date))), (e) => e.amount) / 3
      next[c.id] = Math.ceil(Math.max(0, avg) / 10) * 10
    }
    setBudgets(next)
    notify('Limits set from your last 3 months')
  }

  return (
    <div className="flex flex-col gap-5">
      {/* One row of filters above everything they scope */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
          <IconButton icon={ChevronLeft} label="Previous month" onClick={() => setMonth(addMonths(month, -1))} />
          <span className="min-w-36 text-center font-display text-sm font-semibold">{monthLong(month)}</span>
          <IconButton icon={ChevronRight} label="Next month" disabled={isCurrent} className="disabled:opacity-30" onClick={() => setMonth(addMonths(month, 1))} />
        </div>
        <Segmented label="Spending source" value={source} onChange={setSource} options={[{ value: 'all', label: 'All spending' }, { value: 'card', label: 'Cards only' }, { value: 'bill', label: 'Bills only' }]} />
        <Segmented label="Category group" value={group} onChange={setGroup} options={[{ value: 'all', label: 'All' }, { value: 'needs', label: 'Needs' }, { value: 'wants', label: 'Wants' }]} />
        {source !== 'bill' && (
          <select id="budget-card" aria-label="Card" className="field w-auto" value={cardId} onChange={(e) => setCardId(e.target.value)}>
            <option value="all">All cards</option>
            {cards.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Budgeted" value={m(budgeted)}>
          {rows.filter((r) => r.limit > 0).length} categories with a limit
        </Stat>
        <Stat label="Spent" value={m(spent)}>
          <div className="flex flex-col gap-1.5">
            <Progress value={spent} max={budgeted} />
            <span>{budgeted > 0 ? pct(spent / budgeted) : '—'} of budget{isCurrent && ` · day ${day} of ${days}`}</span>
          </div>
        </Stat>
        <Stat label={left >= 0 ? 'Left to spend' : 'Over budget'} value={<span className={left < 0 ? 'text-down' : undefined}>{m(Math.abs(left))}</span>}>
          {isCurrent && left > 0 ? `${m(left / daysLeft)} a day for the next ${daysLeft} days` : isCurrent ? 'No room left this month' : 'Month closed'}
        </Stat>
        <Stat label="Over their limit" value={over.length}>
          {over.length ? <span className="truncate">{over.map((r) => r.label).join(', ')}</span> : 'Every category is within its limit'}
        </Stat>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Category limits" subtitle="Edit a limit to change it. Unpaid bills count once they are marked paid.">
          {rows.length ? (
            <ul className="flex flex-col">
              {rows.map((r) => {
                const ratio = r.limit > 0 ? r.spent / r.limit : r.spent > 0 ? 2 : 0
                const rest = r.limit - r.spent
                return (
                  <li key={r.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-t border-line-soft py-3.5 first:border-t-0 first:pt-0 last:pb-0">
                    <CategoryIcon id={r.id} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <span className="flex items-center gap-2">
                          <span className="whitespace-nowrap text-sm font-medium">{r.label}</span>
                          {ratio > 1 ? <Badge tone="down">Over</Badge> : ratio > 0.85 ? <Badge tone="warn">Close</Badge> : null}
                        </span>
                        <span className="num shrink-0 text-[13px] text-fg-2">
                          <span className="font-medium text-fg">{m(r.spent)}</span> of {r.limit > 0 ? m(r.limit) : 'no limit'}
                        </span>
                      </div>
                      <div className="mt-2">
                        <Progress value={r.spent} max={r.limit || r.spent || 1} tone={r.limit === 0 && r.spent > 0 ? 'warn' : undefined} />
                      </div>
                      <p className={cn('mt-1.5 text-xs', rest < 0 ? 'text-down' : 'text-fg-3')}>
                        {r.limit === 0 ? 'Set a limit to track this category' : rest >= 0 ? `${m(rest)} left` : `${m(-rest)} over`}
                        {r.limit > 0 && ` · ${pct(Math.min(ratio, 9.99))} used`}
                      </p>
                    </div>
                    <label className="relative w-24 self-start">
                      <span className="sr-only">Monthly limit for {r.label}</span>
                      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-fg-3">$</span>
                      <input
                        id={`limit-${r.id}`}
                        className="field field-sm num pl-5 text-right"
                        inputMode="numeric"
                        value={hidden ? '' : r.limit || ''}
                        placeholder={hidden ? '••••' : '0'}
                        disabled={hidden}
                        onChange={(e) => setBudget(r.id, parseFloat(e.target.value.replace(/[^0-9.]/g, '')) || 0)}
                      />
                    </label>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="py-10 text-center text-[13px] text-fg-3">No limits or spending match these filters.</p>
          )}
        </Panel>

        <Panel title="Budget rule" subtitle={`${monthLong(month)} against a share of take-home`}>
          <div className="flex flex-col gap-5">
            <Segmented size="sm" label="Budget rule" value={ruleId} onChange={setRuleId} options={RULES.map((r) => ({ value: r.id, label: r.label }))} />
            <p className="text-xs text-fg-3">
              Based on <span className="num text-fg-2">{m(takeHome)}</span> average monthly take-home over the last 3 months. Needs / wants / savings.
            </p>
            <ul className="flex flex-col gap-4">
              {ruleRows.map((r) => {
                const off = r.goodWhen === 'under' ? r.actual > r.target : r.actual < r.target
                return (
                  <li key={r.key}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-medium">{r.label}</span>
                      <span className="num text-[13px] text-fg-2">
                        <span className={cn('font-medium', off ? 'text-down' : 'text-fg')}>{m(r.actual)}</span> / {m(r.target)}
                      </span>
                    </div>
                    <div className="mt-2">
                      <Progress value={Math.max(0, r.actual)} max={r.target} tone={off ? 'down' : 'accent'} />
                    </div>
                    <p className="mt-1.5 text-xs text-fg-3">
                      {takeHome > 0 ? `${pct(Math.max(0, r.actual) / takeHome)} of take-home · ` : ''}
                      {r.hint}
                    </p>
                  </li>
                )
              })}
            </ul>
            <div className="flex flex-col gap-2 border-t border-line-soft pt-4">
              <Button icon={Scale} onClick={fitToRule} disabled={takeHome <= 0}>
                Rebalance limits to {rule.label}
              </Button>
              <Button variant="ghost" icon={History} onClick={fitToHistory}>
                Set limits from my 3-month average
              </Button>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  )
}

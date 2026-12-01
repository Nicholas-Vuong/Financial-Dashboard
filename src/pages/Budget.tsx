import { ChevronLeft, ChevronRight, Scale } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Donut, type Slice } from '../components/charts'
import { Badge, Button, CategoryIcon, IconButton, Panel, Progress, Segmented, StatStrip, cn } from '../components/ui'
import { byCategory, total } from '../lib/analytics'
import { addMonths, daysInMonth, monthKey, monthLong, today } from '../lib/dates'
import { pct } from '../lib/format'
import { CATEGORIES, SERIES_OTHER } from '../lib/meta'
import { useExpenses, useMoney, useStore, useUI } from '../store'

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
  const expenses = useExpenses()

  const now = today()
  const thisMonth = monthKey(now)
  const [month, setMonth] = useState(thisMonth)
  const [group, setGroup] = useState<Group>('all')
  const [ringOf, setRingOf] = useState<'limit' | 'spent'>('limit')
  const [ruleId, setRuleId] = useState<RuleId>('50-30-20')

  const inMonth = useMemo(() => expenses.filter((e) => monthKey(e.date) === month), [expenses, month])
  const spentBy = useMemo(() => new Map(byCategory(inMonth).map((c) => [c.id, c.value])), [inMonth])

  const all = CATEGORIES.filter((c) => group === 'all' || c.group === group)
    .map((c) => ({ ...c, limit: budgets[c.id] ?? 0, spent: spentBy.get(c.id) ?? 0 }))
    .filter((r) => r.limit > 0 || r.spent > 0)
  const rows = [...all].sort((a, b) => (b.limit ? b.spent / b.limit : 9) - (a.limit ? a.spent / a.limit : 9))

  const budgeted = total(all, (r) => r.limit)
  const spent = total(all, (r) => r.spent)
  const left = budgeted - spent
  const isCurrent = month === thisMonth
  const day = +now.slice(8, 10)
  const days = daysInMonth(month)
  const daysLeft = days - day + 1

  // The ring: one slice per color-carrying category, the smaller ones gathered into "Everything else".
  const slices: Slice[] = useMemo(() => {
    const val = (r: (typeof all)[number]) => Math.max(0, ringOf === 'limit' ? r.limit : r.spent)
    const named = all.filter((r) => r.color).map((r) => ({ key: r.id as string, label: r.label, value: val(r), color: r.color! }))
    const rest = all.filter((r) => !r.color && val(r) > 0)
    const out = [...named]
    if (rest.length) out.push({ key: 'rest', label: 'Everything else', value: total(rest, val), color: SERIES_OTHER, detail: rest.map((r) => r.label).join(', ') } as Slice)
    return out.filter((s) => s.value > 0).sort((a, b) => (a.key === 'rest' ? 1 : b.key === 'rest' ? -1 : b.value - a.value))
  }, [all, ringOf])
  const ringTotal = total(slices, (s) => s.value)

  // Rule targets use recent take-home, which is steadier than a single month.
  const basisMonths = [1, 2, 3].map((i) => addMonths(thisMonth, -i))
  const takeHome = total(paychecks.filter((p) => basisMonths.includes(monthKey(p.date))), (p) => p.net) / 3
  const rule = RULES.find((r) => r.id === ruleId)!
  const groupOf = new Map(CATEGORIES.map((c) => [c.id, c.group]))
  const needs = total(inMonth.filter((e) => groupOf.get(e.category) === 'needs'), (e) => e.amount)
  const wants = total(inMonth.filter((e) => groupOf.get(e.category) === 'wants'), (e) => e.amount)
  const ruleRows = [
    { key: 'needs', label: 'Needs', target: takeHome * rule.needs, actual: needs, goodWhen: 'under' as const },
    { key: 'wants', label: 'Wants', target: takeHome * rule.wants, actual: wants, goodWhen: 'under' as const },
    { key: 'save', label: isCurrent ? 'Savings so far' : 'Savings', target: takeHome * rule.save, actual: takeHome - needs - wants, goodWhen: 'over' as const },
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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
          <IconButton icon={ChevronLeft} label="Previous month" onClick={() => setMonth(addMonths(month, -1))} />
          <span className="min-w-36 text-center font-display text-sm font-semibold">{monthLong(month)}</span>
          <IconButton icon={ChevronRight} label="Next month" disabled={isCurrent} className="disabled:opacity-30" onClick={() => setMonth(addMonths(month, 1))} />
        </div>
        <Segmented label="Show" value={group} onChange={setGroup} options={[{ value: 'all', label: 'Everything' }, { value: 'needs', label: 'Needs' }, { value: 'wants', label: 'Wants' }]} />
      </div>

      <StatStrip
        items={[
          { label: 'Budgeted', value: m(budgeted), note: `${all.filter((r) => r.limit > 0).length} categories` },
          { label: 'Spent', value: m(spent), note: `${budgeted > 0 ? pct(spent / budgeted) : '—'} of budget${isCurrent ? ` · day ${day} of ${days}` : ''}` },
          {
            label: left >= 0 ? 'Left to spend' : 'Over budget',
            value: <span className={left < 0 ? 'text-down' : undefined}>{m(Math.abs(left))}</span>,
            note: isCurrent && left > 0 ? `${m(left / daysLeft)} a day for ${daysLeft} more days` : isCurrent ? 'No room left this month' : 'Month closed',
          },
        ]}
      />

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">
        <div className="flex flex-col gap-6 xl:order-2">
          <Panel
            title="Where the budget goes"
            subtitle={ringOf === 'limit' ? 'Each category’s share of your limits' : 'Each category’s share of what you spent'}
            action={<Segmented size="sm" label="Ring shows" value={ringOf} onChange={setRingOf} options={[{ value: 'limit', label: 'Limits' }, { value: 'spent', label: 'Spent' }]} />}
          >
            {slices.length ? (
              <div className="flex flex-col gap-5">
                <Donut slices={slices} centerLabel={ringOf === 'limit' ? 'Budgeted' : 'Spent'} centerValue={m(ringTotal)} />
                <ul className="flex flex-col">
                  {slices.map((s) => (
                    <li key={s.key} className="flex items-center gap-2.5 border-t border-line-soft py-2 text-[13px] first:border-t-0">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} />
                      <span className="min-w-0 flex-1 truncate text-fg-2" title={s.detail}>
                        {s.label}
                      </span>
                      <span className="num text-xs text-fg-3">{pct(s.value / ringTotal, 1)}</span>
                      <span className="num w-16 text-right font-medium">{m(s.value)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="py-10 text-center text-[13px] text-fg-3">{ringOf === 'limit' ? 'Set a limit on a category to see how your budget divides up.' : 'Nothing spent in this month yet.'}</p>
            )}
          </Panel>

          <Panel title="Budget rule" subtitle={`Against ${hidden ? 'your' : m(takeHome)} average take-home`}>
            <div className="flex flex-col gap-5">
              <Segmented size="sm" label="Budget rule" value={ruleId} onChange={setRuleId} options={RULES.map((r) => ({ value: r.id, label: r.label }))} />
              <ul className="flex flex-col gap-4">
                {ruleRows.map((r) => {
                  const off = r.goodWhen === 'under' ? r.actual > r.target : !isCurrent && r.actual < r.target
                  return (
                    <li key={r.key}>
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-sm font-medium">{r.label}</span>
                        <span className="num text-[13px] text-fg-2">
                          <span className={cn('font-medium', off ? 'text-down' : 'text-fg')}>{m(r.actual)}</span> of {m(r.target)}
                        </span>
                      </div>
                      <div className="mt-2">
                        <Progress value={Math.max(0, r.actual)} max={r.target} tone={off ? 'down' : 'accent'} />
                      </div>
                    </li>
                  )
                })}
              </ul>
              <Button icon={Scale} onClick={fitToRule} disabled={takeHome <= 0}>
                Rebalance limits to {rule.label}
              </Button>
            </div>
          </Panel>
        </div>

        <Panel className="xl:col-span-2" title="Category limits" subtitle="Type in a box to change a limit. Bills count once they are marked paid.">
          {rows.length ? (
            <ul className="flex flex-col">
              {rows.map((r) => {
                const ratio = r.limit > 0 ? r.spent / r.limit : r.spent > 0 ? 2 : 0
                const rest = r.limit - r.spent
                return (
                  <li key={r.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 border-t border-line-soft py-3.5 first:border-t-0 first:pt-0 last:pb-0">
                    <CategoryIcon id={r.id} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <span className="flex items-center gap-2">
                          <span className="whitespace-nowrap text-sm font-medium">{r.label}</span>
                          {ratio > 1 ? <Badge tone="down">Over</Badge> : ratio > 0.85 ? <Badge tone="warn">Close</Badge> : null}
                        </span>
                        <span className={cn('num text-[13px]', rest < 0 ? 'text-down' : 'text-fg-2')}>
                          {r.limit === 0 ? `${m(r.spent)} spent, no limit` : rest >= 0 ? `${m(rest)} left` : `${m(-rest)} over`}
                        </span>
                      </div>
                      <div className="mt-2">
                        <Progress value={r.spent} max={r.limit || r.spent || 1} tone={r.limit === 0 && r.spent > 0 ? 'warn' : undefined} />
                      </div>
                      <p className="num mt-1.5 text-xs text-fg-3">
                        {m(r.spent)} spent{r.limit > 0 && ` · ${pct(Math.min(ratio, 9.99))}`}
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
            <p className="py-10 text-center text-[13px] text-fg-3">No limits or spending here yet.</p>
          )}
        </Panel>
      </div>
    </div>
  )
}

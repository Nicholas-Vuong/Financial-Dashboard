import { CalendarClock, Check, ChevronLeft, ChevronRight, Pencil, Plus, Undo2, Zap } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge, Button, CategoryIcon, Empty, IconButton, Legend, Panel, Progress, SegBar, Stat, cn } from '../components/ui'
import { billMonthly, billOccurrences, byKey, total, type BillOccurrence, type BillStatus } from '../lib/analytics'
import { addMonths, daysInMonth, fmtDate, monthKey, monthLong, parse, relativeDayInline, today } from '../lib/dates'
import { pct } from '../lib/format'
import { CAT, catColor } from '../lib/meta'
import { useMoney, useStore, useUI } from '../store'
import type { CategoryId } from '../types'

const GROUPS: { status: BillStatus; label: string }[] = [
  { status: 'overdue', label: 'Overdue' },
  { status: 'due-soon', label: 'Due in the next 7 days' },
  { status: 'upcoming', label: 'Later this month' },
  { status: 'paid', label: 'Paid' },
]

const FREQ = { monthly: 'Monthly', quarterly: 'Quarterly', yearly: 'Yearly' }

export default function Bills() {
  const { m, m2 } = useMoney()
  const open = useUI((u) => u.open)
  const bills = useStore((s) => s.bills)
  const togglePaid = useStore((s) => s.toggleBillPaid)
  const now = today()
  const thisMonth = monthKey(now)
  const [month, setMonth] = useState(thisMonth)

  const occurrences = useMemo(() => billOccurrences(bills, [month], now), [bills, month, now])
  // Unpaid bills from the month before stay visible until they are dealt with.
  const carried = useMemo(() => (month === thisMonth ? billOccurrences(bills, [addMonths(month, -1)], now).filter((o) => o.status === 'overdue') : []), [bills, month, thisMonth, now])
  const all = [...carried, ...occurrences]

  const dueTotal = total(occurrences, (o) => o.bill.amount)
  const paidTotal = total(occurrences.filter((o) => o.status === 'paid'), (o) => o.bill.amount)
  const active = bills.filter((b) => b.active)
  const monthlyCost = total(active, billMonthly)
  const autopayShare = monthlyCost > 0 ? total(active.filter((b) => b.autopay), billMonthly) / monthlyCost : 0
  const byCat = byKey(active, (b) => b.category, billMonthly)

  if (!bills.length) {
    return (
      <Panel>
        <Empty icon={CalendarClock} title="No bills yet" body="Add rent or mortgage, utilities, insurance and loans to see what is due and when." action={<Button variant="primary" icon={Plus} onClick={() => open({ type: 'bill' })}>Add bill</Button>} />
      </Panel>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
          <IconButton icon={ChevronLeft} label="Previous month" onClick={() => setMonth(addMonths(month, -1))} />
          <span className="min-w-36 text-center font-display text-sm font-semibold">{monthLong(month)}</span>
          <IconButton icon={ChevronRight} label="Next month" onClick={() => setMonth(addMonths(month, 1))} />
        </div>
        <div className="flex items-center gap-2">
          {month !== thisMonth && <Button onClick={() => setMonth(thisMonth)}>Back to this month</Button>}
          <Button variant="primary" icon={Plus} onClick={() => open({ type: 'bill' })}>
            Add bill
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Due this month" value={m(dueTotal)}>
          {occurrences.length} {occurrences.length === 1 ? 'bill' : 'bills'}
        </Stat>
        <Stat label="Paid so far" value={m(paidTotal)}>
          <div className="flex flex-col gap-1.5">
            <Progress value={paidTotal} max={dueTotal} tone="accent" />
            <span>{dueTotal > 0 ? pct(paidTotal / dueTotal) : '0%'} of the month’s bills</span>
          </div>
        </Stat>
        <Stat label="Still to pay" value={m(dueTotal - paidTotal + total(carried, (o) => o.bill.amount))}>
          {carried.length ? <span className="text-down">Includes {carried.length} overdue from last month</span> : 'Nothing carried over'}
        </Stat>
        <Stat label="Monthly fixed costs" value={m(monthlyCost)}>
          {pct(autopayShare)} on autopay · yearly bills spread evenly
        </Stat>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title={`Bills for ${monthLong(month)}`} subtitle="Paid bills count toward spending and budgets">
          {all.length ? (
            <div className="flex flex-col gap-5">
              {GROUPS.map((g) => {
                const rows = all.filter((o) => o.status === g.status)
                if (!rows.length) return null
                return (
                  <div key={g.status}>
                    <div className="mb-1 flex items-center justify-between">
                      <h3 className={cn('eyebrow', g.status === 'overdue' && '!text-down')}>{g.label}</h3>
                      <span className="num text-xs text-fg-3">{m(total(rows, (o) => o.bill.amount))}</span>
                    </div>
                    <ul>
                      {rows.map((o) => (
                        <BillRow key={`${o.bill.id}${o.month}`} o={o} amount={m2(o.bill.amount)} onToggle={() => togglePaid(o.bill.id, o.month)} onEdit={() => open({ type: 'bill', item: o.bill })} />
                      ))}
                    </ul>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="py-10 text-center text-[13px] text-fg-3">No bills fall due in {monthLong(month)}.</p>
          )}
        </Panel>

        <div className="flex flex-col gap-5">
          <Panel title="Calendar" subtitle="Days with a bill due">
            <Calendar month={month} occurrences={occurrences} now={now} />
            <div className="mt-4">
              <Legend items={[{ label: 'Due', color: '#9d7bff' }, { label: 'Paid', color: '#5a5570' }, { label: 'Overdue', color: '#ff7088' }]} />
            </div>
          </Panel>
          <Panel title="Fixed costs by category" subtitle="Average per month across active bills">
            <div className="flex flex-col gap-4">
              <SegBar segments={byCat.map((c) => ({ key: c.key, label: CAT[c.key as CategoryId].label, value: c.value, color: catColor(c.key as CategoryId) }))} />
              <ul className="flex flex-col">
                {byCat.map((c) => (
                  <li key={c.key} className="flex items-center gap-2.5 border-t border-line-soft py-2 text-[13px] first:border-t-0">
                    <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: catColor(c.key as CategoryId) }} />
                    <span className="flex-1 text-fg-2">{CAT[c.key as CategoryId].label}</span>
                    <span className="text-xs text-fg-3">
                      {c.count} {c.count === 1 ? 'bill' : 'bills'}
                    </span>
                    <span className="num w-16 text-right font-medium">{m(c.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}

function BillRow({ o, amount, onToggle, onEdit }: { o: BillOccurrence; amount: string; onToggle: () => void; onEdit: () => void }) {
  const paid = o.status === 'paid'
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line-soft py-3 first:border-t-0">
      <CategoryIcon id={o.bill.category} />
      <div className="min-w-0 flex-1 basis-40">
        <p className={cn('truncate text-sm font-medium', paid && 'text-fg-2')}>{o.bill.name}</p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-3">
          <span>
            {paid ? 'Due' : o.status === 'overdue' ? 'Was due' : 'Due'} {fmtDate(o.date)}
            {!paid && o.status === 'due-soon' && ` · ${relativeDayInline(o.date)}`}
          </span>
          {o.bill.autopay && (
            <Badge tone="accent" icon={Zap}>
              Autopay
            </Badge>
          )}
          {o.bill.frequency !== 'monthly' && <Badge>{FREQ[o.bill.frequency]}</Badge>}
        </p>
      </div>
      <span className={cn('num text-sm font-medium', paid && 'text-fg-2')}>{amount}</span>
      <div className="flex items-center gap-1">
        {paid ? (
          <Button size="sm" variant="ghost" icon={Undo2} onClick={onToggle} aria-label={`Mark ${o.bill.name} unpaid`}>
            Undo
          </Button>
        ) : (
          <Button size="sm" icon={Check} onClick={onToggle} aria-label={`Mark ${o.bill.name} paid`}>
            Mark paid
          </Button>
        )}
        <IconButton icon={Pencil} label={`Edit ${o.bill.name}`} onClick={onEdit} />
      </div>
    </li>
  )
}

function Calendar({ month, occurrences, now }: { month: string; occurrences: BillOccurrence[], now: string }) {
  const first = parse(`${month}-01`).getDay()
  const days = daysInMonth(month)
  const byDay = new Map<number, BillOccurrence[]>()
  for (const o of occurrences) {
    const d = +o.date.slice(8, 10)
    byDay.set(d, [...(byDay.get(d) ?? []), o])
  }
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  return (
    <div className="grid grid-cols-7 gap-1 text-center">
      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
        <span key={i} className="pb-1 text-[11px] font-medium text-fg-3">
          {d}
        </span>
      ))}
      {cells.map((d, i) => {
        if (d === null) return <span key={i} />
        const os = byDay.get(d) ?? []
        const isToday = `${month}-${String(d).padStart(2, '0')}` === now
        return (
          <div
            key={i}
            title={os.map((o) => `${o.bill.name} — ${o.status === 'paid' ? 'paid' : 'due'}`).join('\n') || undefined}
            className={cn('flex aspect-square flex-col items-center justify-center gap-0.5 rounded-lg text-xs', os.length ? 'bg-white/5 text-fg' : 'text-fg-3', isToday && 'ring-1 ring-accent')}
          >
            <span className="num leading-none">{d}</span>
            <span className="flex h-1.5 gap-0.5">
              {os.slice(0, 3).map((o) => (
                <span key={o.bill.id} className="h-1.5 w-1.5 rounded-full" style={{ background: o.status === 'paid' ? '#5a5570' : o.status === 'overdue' ? '#ff7088' : '#9d7bff' }} />
              ))}
            </span>
          </div>
        )
      })}
    </div>
  )
}

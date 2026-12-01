import { ChevronLeft, ChevronRight, Plus, Receipt, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CardSwatch } from '../components/CardFace'
import { Badge, Button, CategoryIcon, Empty, Panel, RankBars, Stat } from '../components/ui'
import { byKey, filterRange, total } from '../lib/analytics'
import { fmtDateFull } from '../lib/dates'
import { pct } from '../lib/format'
import { CAT, CATEGORIES } from '../lib/meta'
import { useMoney, usePeriod, useStore, useUI } from '../store'
import type { CategoryId } from '../types'

const PAGE = 20
type Sort = 'newest' | 'oldest' | 'largest' | 'smallest'

export default function Transactions() {
  const { m, m2 } = useMoney()
  const { range } = usePeriod()
  const open = useUI((u) => u.open)
  const transactions = useStore((s) => s.transactions)
  const cards = useStore((s) => s.cards)
  const cardById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards])

  const [q, setQ] = useState('')
  const [category, setCategory] = useState<CategoryId | 'all'>('all')
  const [cardId, setCardId] = useState('all')
  const [min, setMin] = useState('')
  const [sort, setSort] = useState<Sort>('newest')
  const [page, setPage] = useState(0)

  const inPeriod = useMemo(() => filterRange(transactions, range), [transactions, range])
  // Everything except the category filter, so the breakdown can act as the category picker.
  const base = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const floor = parseFloat(min) || 0
    return inPeriod.filter((t) => (cardId === 'all' || t.cardId === cardId) && Math.abs(t.amount) >= floor && (!needle || t.merchant.toLowerCase().includes(needle) || (t.note ?? '').toLowerCase().includes(needle)))
  }, [inPeriod, q, cardId, min])
  const rows = useMemo(() => {
    const xs = category === 'all' ? [...base] : base.filter((t) => t.category === category)
    const cmp: Record<Sort, (a: (typeof xs)[0], b: (typeof xs)[0]) => number> = {
      newest: (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0),
      oldest: (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0),
      largest: (a, b) => b.amount - a.amount,
      smallest: (a, b) => a.amount - b.amount,
    }
    return xs.sort(cmp[sort])
  }, [base, category, sort])

  const spent = total(rows, (t) => t.amount)
  const largest = rows.reduce<(typeof rows)[0] | null>((a, t) => (!a || t.amount > a.amount ? t : a), null)
  const breakdown = byKey(base, (t) => t.category, (t) => t.amount)
  const baseTotal = total(base, (t) => t.amount)
  const filtered = q !== '' || category !== 'all' || cardId !== 'all' || min !== ''
  const pages = Math.max(1, Math.ceil(rows.length / PAGE))
  const current = Math.min(page, pages - 1)
  const visible = rows.slice(current * PAGE, current * PAGE + PAGE)
  const reset = () => {
    setQ('')
    setCategory('all')
    setCardId('all')
    setMin('')
    setPage(0)
  }
  const pick = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(0)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Card spending" value={m(spent)}>
          {range.label}
          {filtered && ' · filtered'}
        </Stat>
        <Stat label="Transactions" value={rows.length.toLocaleString()}>
          {rows.length ? `${(rows.length / Math.max(1, new Set(rows.map((t) => t.date)).size)).toFixed(1)} per active day` : 'None in this range'}
        </Stat>
        <Stat label="Average purchase" value={rows.length ? m2(spent / rows.length) : '—'}>
          Across the rows below
        </Stat>
        <Stat label="Largest purchase" value={largest ? m2(largest.amount) : '—'}>
          {largest ? <span className="truncate">{largest.merchant}</span> : 'No purchases'}
        </Stat>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
        <Panel
          flush
          className="xl:col-span-2"
          title="Card transactions"
          subtitle={`${rows.length.toLocaleString()} in ${range.label.toLowerCase()}`}
          action={
            <Button size="sm" variant="primary" icon={Plus} onClick={() => open({ type: 'transaction' })}>
              Add
            </Button>
          }
        >
          <div className="grid grid-cols-2 gap-2 px-5 pb-4 md:grid-cols-4">
            <div className="relative col-span-full">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-3" />
              <input id="tx-search" className="field field-sm pl-9" placeholder="Search merchant or note" value={q} onChange={(e) => pick(setQ)(e.target.value)} />
            </div>
            <select id="tx-filter-category" aria-label="Category" className="field field-sm" value={category} onChange={(e) => pick(setCategory)(e.target.value as CategoryId | 'all')}>
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <select id="tx-filter-card" aria-label="Card" className="field field-sm" value={cardId} onChange={(e) => pick(setCardId)(e.target.value)}>
              <option value="all">All cards</option>
              {cards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.active ? '' : ' (inactive)'}
                </option>
              ))}
            </select>
            <select id="tx-filter-min" aria-label="Minimum amount" className="field field-sm" value={min} onChange={(e) => pick(setMin)(e.target.value)}>
              <option value="">Any amount</option>
              <option value="25">$25 and up</option>
              <option value="100">$100 and up</option>
              <option value="250">$250 and up</option>
              <option value="500">$500 and up</option>
            </select>
            <select id="tx-sort" aria-label="Sort" className="field field-sm" value={sort} onChange={(e) => pick(setSort)(e.target.value as Sort)}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="largest">Largest first</option>
              <option value="smallest">Smallest first</option>
            </select>
          </div>

          {visible.length ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-[13px]">
                  <thead>
                    <tr className="text-xs text-fg-3">
                      <th className="px-5 pb-2 font-medium">Merchant</th>
                      <th className="px-3 pb-2 font-medium">Category</th>
                      <th className="px-3 pb-2 font-medium">Card</th>
                      <th className="px-3 pb-2 font-medium">Date</th>
                      <th className="px-5 pb-2 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((t) => {
                      const card = cardById.get(t.cardId)
                      return (
                        <tr key={t.id} tabIndex={0} className="table-row cursor-pointer" onClick={() => open({ type: 'transaction', item: t })} onKeyDown={(e) => e.key === 'Enter' && open({ type: 'transaction', item: t })}>
                          <td className="px-5 py-2.5">
                            <div className="flex items-center gap-3">
                              <CategoryIcon id={t.category} size={30} />
                              <div className="min-w-0">
                                <p className="truncate font-medium">{t.merchant}</p>
                                {t.note && <p className="truncate text-xs text-fg-3">{t.note}</p>}
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-fg-2">{CAT[t.category].label}</td>
                          <td className="px-3 py-2.5">
                            <span className="flex items-center gap-2 text-fg-2">
                              {card && <CardSwatch theme={card.theme} className="!h-4 !w-6 !rounded-[3px]" />}
                              <span className="truncate">{card ? card.name : 'Removed card'}</span>
                            </span>
                          </td>
                          <td className="num whitespace-nowrap px-3 py-2.5 text-fg-2">{fmtDateFull(t.date)}</td>
                          <td className="num whitespace-nowrap px-5 py-2.5 text-right font-medium">{t.amount < 0 ? <Badge tone="up">Refund {m2(-t.amount)}</Badge> : m2(t.amount)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-line-soft px-5 py-3 text-xs text-fg-3">
                <span className="num">
                  {current * PAGE + 1}–{Math.min(rows.length, current * PAGE + PAGE)} of {rows.length.toLocaleString()}
                </span>
                <div className="flex items-center gap-1">
                  {filtered && (
                    <Button size="sm" variant="ghost" icon={X} onClick={reset}>
                      Clear filters
                    </Button>
                  )}
                  <Button size="sm" icon={ChevronLeft} disabled={current === 0} onClick={() => setPage(current - 1)} aria-label="Previous page" />
                  <span className="num px-1">
                    {current + 1} / {pages}
                  </span>
                  <Button size="sm" icon={ChevronRight} disabled={current >= pages - 1} onClick={() => setPage(current + 1)} aria-label="Next page" />
                </div>
              </div>
            </>
          ) : (
            <Empty
              icon={Receipt}
              title={filtered ? 'No transactions match these filters' : 'No transactions in this range'}
              body={filtered ? 'Try a wider date range or remove a filter.' : 'Pick a longer date range above, or add a purchase.'}
              action={filtered ? <Button onClick={reset}>Clear filters</Button> : <Button variant="primary" icon={Plus} onClick={() => open({ type: 'transaction' })}>Add transaction</Button>}
            />
          )}
        </Panel>

        <Panel title="Spending by category" subtitle="Select a category to filter the list">
          {breakdown.length ? (
            <RankBars
              format={m}
              selected={category === 'all' ? null : category}
              onSelect={(k) => pick(setCategory)(category === k ? 'all' : (k as CategoryId))}
              rows={breakdown.map((b) => ({
                key: b.key,
                label: CAT[b.key as CategoryId].label,
                value: b.value,
                lead: <CategoryIcon id={b.key as CategoryId} size={30} />,
                sub: `${b.count} ${b.count === 1 ? 'purchase' : 'purchases'} · ${baseTotal > 0 ? pct(b.value / baseTotal) : '0%'}`,
              }))}
            />
          ) : (
            <p className="py-8 text-center text-[13px] text-fg-3">Nothing to break down yet.</p>
          )}
        </Panel>
      </div>
    </div>
  )
}

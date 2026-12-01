import { CreditCard as CardIcon, Crown, Pencil, Plus, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CardFace, CardSwatch } from '../components/CardFace'
import { Badge, Button, Chip, Empty, IconButton, Panel, RankBars, Segmented, Stat, Toggle, cn } from '../components/ui'
import { CARD_CATALOG } from '../data/cardCatalog'
import { cardAnnualValue, filterRange, returnRate, rewardAnalysis, total } from '../lib/analytics'
import { lastMonths } from '../lib/dates'
import { money, pct, rate } from '../lib/format'
import { CAT, REWARD, REWARD_CATEGORIES } from '../lib/meta'
import { useMoney, usePeriod, useStore, useUI } from '../store'
import type { CreditCard, RewardCategory } from '../types'

type Scope = 'active' | 'wallet' | 'catalog'

export default function Cards() {
  const { m, m2, hidden } = useMoney()
  const { range } = usePeriod()
  const open = useUI((u) => u.open)
  const notify = useUI((u) => u.notify)
  const cards = useStore((s) => s.cards)
  const transactions = useStore((s) => s.transactions)
  const toggle = useStore((s) => s.toggleCard)

  const [scope, setScope] = useState<Scope>('active')
  const [criteria, setCriteria] = useState<RewardCategory[]>([])

  const active = cards.filter((c) => c.active)
  const inPeriod = useMemo(() => filterRange(transactions, range), [transactions, range])
  const analysis = useMemo(() => rewardAnalysis(inPeriod, cards), [inPeriod, cards])
  const earned = total(analysis, (r) => r.earned)
  const potential = total(analysis, (r) => r.potential)
  const spendByCard = useMemo(() => {
    const map = new Map<string, number>()
    for (const t of inPeriod) map.set(t.cardId, (map.get(t.cardId) ?? 0) + t.amount)
    return map
  }, [inPeriod])

  // A year of card spending per criterion: the basis for "my spending mix".
  const yearSpend = useMemo(() => {
    const start = `${lastMonths(12)[0]}-01`
    const out: Partial<Record<RewardCategory, number>> = {}
    for (const t of transactions) if (t.date >= start) out[CAT[t.category].reward] = (out[CAT[t.category].reward] ?? 0) + t.amount
    return out
  }, [transactions])

  const compared: (CreditCard & { external?: boolean })[] = useMemo(() => {
    if (scope === 'active') return active
    if (scope === 'wallet') return cards
    const owned = new Set(cards.map((c) => c.catalogId))
    return [...cards, ...CARD_CATALOG.filter((c) => !owned.has(c.catalogId)).map((c) => ({ ...c, id: `catalog:${c.catalogId}`, last4: '', active: true, limit: 0, external: true }))]
  }, [scope, cards, active])

  const byMix = criteria.length === 0
  const ranked = useMemo(
    () =>
      compared
        .map((c) => {
          const score = byMix ? cardAnnualValue(c, yearSpend, 1).net : total(criteria, (k) => returnRate(c, k)) / criteria.length
          return { card: c, score }
        })
        .sort((a, b) => b.score - a.score),
    [compared, byMix, criteria, yearSpend],
  )
  const maxReturn = Math.max(0.0001, ...compared.flatMap((c) => REWARD_CATEGORIES.map((r) => returnRate(c, r.id))))
  const bestIn = (cat: RewardCategory) => Math.max(...compared.map((c) => returnRate(c, cat)))
  const flip = (c: RewardCategory) => setCriteria(criteria.includes(c) ? criteria.filter((x) => x !== c) : [...criteria, c])

  if (!cards.length) {
    return (
      <Panel>
        <Empty icon={CardIcon} title="Your wallet is empty" body="Add the cards you carry to compare their rewards and see which one to use for each purchase." action={<Button variant="primary" icon={Plus} onClick={() => open({ type: 'card' })}>Add a card</Button>} />
      </Panel>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Active cards" value={`${active.length} of ${cards.length}`}>
          Inactive cards are left out of recommendations
        </Stat>
        <Stat label="Annual fees" value={m(total(active, (c) => c.annualFee))}>
          Across active cards, per year
        </Stat>
        <Stat label="Rewards earned" value={m2(earned)}>
          Estimated · {range.label.toLowerCase()}
        </Stat>
        <Stat label="Left on the table" value={m2(Math.max(0, potential - earned))}>
          {potential > earned ? 'If each purchase had gone on your best active card' : 'You used the best card every time'}
        </Stat>
      </div>

      <Panel
        title="Wallet"
        subtitle="Switch a card off when you stop using it. Its history stays."
        action={
          <Button size="sm" variant="primary" icon={Plus} onClick={() => open({ type: 'card' })}>
            Add card
          </Button>
        }
      >
        <ul className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {cards.map((c) => {
            const top = REWARD_CATEGORIES.map((r) => ({ r, v: c.rates[r.id] })).sort((a, b) => b.v - a.v)[0]
            return (
              <li key={c.id} className="flex flex-col gap-3">
                <CardFace card={c} />
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-[13px] font-medium">
                      <span className="truncate">{c.name}</span>
                      {!c.active && <Badge>Inactive</Badge>}
                    </p>
                    <p className="truncate text-xs text-fg-3">
                      {c.annualFee ? `${money(c.annualFee)}/yr` : 'No fee'} · {rate(top.v, c.rewardUnit)} {top.r.label.toLowerCase()}
                    </p>
                    <p className="num truncate text-xs text-fg-3">{spendByCard.get(c.id) ? `${m(spendByCard.get(c.id)!)} spent ${range.label.toLowerCase()}` : `No spending ${range.label.toLowerCase()}`}</p>
                  </div>
                  <IconButton icon={Pencil} label={`Edit ${c.name}`} onClick={() => open({ type: 'card', item: c })} />
                  <Toggle
                    checked={c.active}
                    label={`${c.name} is ${c.active ? 'active' : 'inactive'}`}
                    onChange={() => {
                      toggle(c.id)
                      notify(`${c.name} ${c.active ? 'deactivated' : 'activated'}`)
                    }}
                  />
                </div>
              </li>
            )
          })}
          <li>
            <button
              type="button"
              onClick={() => open({ type: 'card' })}
              className="flex aspect-[1.586] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#37314f] text-[13px] font-medium text-fg-2 transition hover:border-accent/60 hover:bg-accent/6 hover:text-fg"
            >
              <span className="grid h-9 w-9 place-items-center rounded-full bg-accent/12 text-accent-soft">
                <Plus size={18} />
              </span>
              Add a card
            </button>
          </li>
        </ul>
      </Panel>

      <Panel title="Compare cards" subtitle="Pick what matters to you. With nothing picked, cards are ranked by your own last 12 months of spending.">
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <Chip active={byMix} icon={Sparkles} onClick={() => setCriteria([])}>
              My spending mix
            </Chip>
            {REWARD_CATEGORIES.map((r) => (
              <Chip key={r.id} active={criteria.includes(r.id)} icon={r.icon} onClick={() => flip(r.id)}>
                {r.label}
              </Chip>
            ))}
            <div className="ml-auto">
              <Segmented size="sm" label="Cards to compare" value={scope} onChange={setScope} options={[{ value: 'active', label: 'Active' }, { value: 'wallet', label: 'Whole wallet' }, { value: 'catalog', label: 'Wallet + catalog' }]} />
            </div>
          </div>

          {compared.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-fg-3">No active cards to compare. Activate one above or widen the comparison.</p>
          ) : (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <div>
                <h3 className="eyebrow mb-2">{byMix ? 'Estimated yearly value, after fee' : `Average return on ${criteria.map((c) => REWARD[c].label.toLowerCase()).join(' + ')}`}</h3>
                <RankBars
                  format={(v) => (byMix ? m(v) : pct(v, 1))}
                  rows={ranked.map(({ card, score }, i) => ({
                    key: card.id,
                    value: score,
                    display: byMix ? (hidden ? '••••' : `${score < 0 ? '−' : ''}${money(Math.abs(score))}`) : pct(score, 1),
                    lead: <CardSwatch theme={card.theme} />,
                    label: (
                      <span className="flex items-center gap-1.5">
                        <span className="truncate">{card.name}</span>
                        {i === 0 && <Crown size={13} className="shrink-0 text-warn" aria-label="Top pick" />}
                      </span>
                    ),
                    sub: card.external ? 'Not in your wallet' : !card.active ? 'Inactive' : byMix ? `${card.annualFee ? `${money(card.annualFee)} fee` : 'No fee'}` : undefined,
                  }))}
                />
              </div>

              <div className="min-w-0">
                <h3 className="eyebrow mb-2">Earn rate by category</h3>
                <div className="overflow-x-auto rounded-xl border border-line">
                  <table className="w-full min-w-[720px] border-separate border-spacing-0 text-[13px]">
                    <thead>
                      <tr className="text-xs text-fg-3">
                        <th className="sticky left-0 z-10 bg-surface px-3 py-2.5 text-left font-medium">Card</th>
                        {REWARD_CATEGORIES.map((r) => (
                          <th key={r.id} className={cn('px-1.5 py-2.5 text-center font-medium', criteria.includes(r.id) && 'text-accent-soft')}>
                            <span className="inline-flex flex-col items-center gap-1">
                              <r.icon size={14} />
                              {r.label}
                            </span>
                          </th>
                        ))}
                        <th className="px-3 py-2.5 text-right font-medium">Fee</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ranked.map(({ card }) => (
                        <tr key={card.id}>
                          <th scope="row" className="sticky left-0 z-10 border-t border-line-soft bg-surface px-3 py-2 text-left font-medium">
                            <span className="flex items-center gap-2">
                              <CardSwatch theme={card.theme} className="!h-5 !w-8" />
                              <span className="min-w-0">
                                <span className="block max-w-36 truncate">{card.name}</span>
                                <span className="block text-[11px] font-normal text-fg-3">{card.external ? 'Catalog' : card.active ? card.issuer : 'Inactive'}</span>
                              </span>
                            </span>
                          </th>
                          {REWARD_CATEGORIES.map((r) => {
                            const ret = returnRate(card, r.id)
                            const best = ret >= bestIn(r.id) - 1e-9
                            return (
                              <td key={r.id} className="border-t border-line-soft p-1 text-center">
                                <span
                                  title={`${card.name} · ${r.label}: ${rate(card.rates[r.id], card.rewardUnit)} ≈ ${pct(ret, 1)} back`}
                                  className={cn('num flex h-9 items-center justify-center rounded-lg font-medium', best && 'ring-1 ring-inset ring-accent-soft/70')}
                                  style={{ background: `rgb(157 123 255 / ${(0.05 + 0.5 * (ret / maxReturn)).toFixed(3)})` }}
                                >
                                  {rate(card.rates[r.id], card.rewardUnit)}
                                </span>
                              </td>
                            )
                          })}
                          <td className="num border-t border-line-soft px-3 py-2 text-right text-fg-2">{card.annualFee ? money(card.annualFee) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-xs text-fg-3">
                  Deeper shade means a higher cash-equivalent return (points and miles are converted at each card’s point value). Outlined cells lead their column. Rates are simplified defaults; edit a card to match your current terms.
                </p>
              </div>
            </div>
          )}
        </div>
      </Panel>

      <Panel flush title="Which card to use" subtitle={`Based on your card spending in ${range.label.toLowerCase()}`}>
        {analysis.length && active.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead>
                <tr className="text-xs text-fg-3">
                  <th className="px-5 pb-2 font-medium">Category</th>
                  <th className="px-3 pb-2 text-right font-medium">You spent</th>
                  <th className="px-3 pb-2 font-medium">Best active card</th>
                  <th className="px-3 pb-2 text-right font-medium">You earned</th>
                  <th className="px-3 pb-2 text-right font-medium">Could earn</th>
                  <th className="px-5 pb-2 text-right font-medium">Difference</th>
                </tr>
              </thead>
              <tbody>
                {analysis.map((r) => {
                  const Icon = REWARD[r.cat].icon
                  const gap = r.potential - r.earned
                  return (
                    <tr key={r.cat} className="table-row">
                      <td className="px-5 py-3">
                        <span className="flex items-center gap-2.5 font-medium">
                          <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-white/6 text-fg-2">
                            <Icon size={15} />
                          </span>
                          {REWARD[r.cat].label}
                        </span>
                      </td>
                      <td className="num px-3 py-3 text-right text-fg-2">{m(r.spend)}</td>
                      <td className="px-3 py-3">
                        {r.best && (
                          <span className="flex items-center gap-2">
                            <CardSwatch theme={r.best.theme} className="!h-5 !w-8" />
                            <span className="truncate">{r.best.name}</span>
                            <Badge tone="accent">{rate(r.best.rates[r.cat], r.best.rewardUnit)}</Badge>
                          </span>
                        )}
                      </td>
                      <td className="num px-3 py-3 text-right text-fg-2">{m2(r.earned)}</td>
                      <td className="num px-3 py-3 text-right font-medium">{m2(r.potential)}</td>
                      <td className="num px-5 py-3 text-right">{gap > 0.005 ? <span className="font-medium text-warn">+{m2(gap)}</span> : <span className="text-fg-3">Already optimal</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 pb-8 pt-4 text-center text-[13px] text-fg-3">{active.length ? 'No card spending in this range yet.' : 'Activate at least one card to get recommendations.'}</p>
        )}
      </Panel>
    </div>
  )
}

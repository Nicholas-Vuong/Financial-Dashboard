import { ChevronLeft, Plus, Sparkles, Trash2 } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { BLANK_CARD, CARD_CATALOG } from '../data/cardCatalog'
import { today } from '../lib/dates'
import { money2, rate } from '../lib/format'
import { ACCOUNT_TYPES, ACCT, CARD_THEMES, CATEGORIES, REWARD_CATEGORIES } from '../lib/meta'
import { useStore, useUI, type ModalState } from '../store'
import type { AccountType, Bill, BillFrequency, CardTemplate, CategoryId, CreditCard, InvestmentAccount, Paycheck, RewardCategory, RewardUnit, Transaction } from '../types'
import { Button, Field, Modal, Toggle, cn } from './ui'

const n = (s: string) => {
  const v = parseFloat(s.replace(/[^0-9.-]/g, ''))
  return isFinite(v) ? v : 0
}
const s = (v: number | undefined) => (v === undefined || v === 0 ? '' : String(v))

function Money({ id, value, onChange, placeholder = '0.00', prefix = '$', autoFocus }: { id: string; value: string; onChange: (v: string) => void; placeholder?: string; prefix?: string; autoFocus?: boolean }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-3">{prefix}</span>
      <input id={id} className="field num pl-7" inputMode="decimal" value={value} placeholder={placeholder} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function Row({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
}

function Footer({ onDelete, onCancel, saveLabel, disabled }: { onDelete?: () => void; onCancel: () => void; saveLabel: string; disabled?: boolean }) {
  return (
    <>
      {onDelete && (
        <Button variant="danger" icon={Trash2} onClick={onDelete} className="mr-auto">
          Delete
        </Button>
      )}
      <Button variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
      <Button variant="primary" type="submit" disabled={disabled}>
        {saveLabel}
      </Button>
    </>
  )
}

/** Wraps a modal body in a form so Enter submits and the footer's submit button works. */
function FormModal({ title, subtitle, onSubmit, footer, children, wide }: { title: string; subtitle?: string; onSubmit: () => void; footer?: ReactNode; children: ReactNode; wide?: boolean }) {
  const close = useUI((u) => u.close)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <Modal title={title} subtitle={subtitle} onClose={close} footer={footer} wide={wide}>
        <div className="flex flex-col gap-4">{children}</div>
      </Modal>
    </form>
  )
}

// ── Transaction ─────────────────────────────────────────────────────────────

function TransactionForm({ item }: { item?: Transaction }) {
  const { close, notify } = useUI()
  const cards = useStore((st) => st.cards)
  const save = useStore((st) => st.saveTransaction)
  const del = useStore((st) => st.deleteTransaction)
  const usable = cards.filter((c) => c.active || c.id === item?.cardId)
  const [f, setF] = useState({
    date: item?.date ?? today(),
    merchant: item?.merchant ?? '',
    amount: item ? String(Math.abs(item.amount)) : '',
    category: (item?.category ?? 'dining') as CategoryId,
    cardId: item?.cardId ?? usable[0]?.id ?? '',
    note: item?.note ?? '',
    refund: (item?.amount ?? 0) < 0,
  })
  const valid = f.merchant.trim() && n(f.amount) > 0 && f.cardId
  return (
    <FormModal
      title={item ? 'Edit transaction' : 'Add transaction'}
      subtitle="Card purchases feed spending, budgets and reward estimates."
      onSubmit={() => {
        if (!valid) return
        save({ id: item?.id, date: f.date, merchant: f.merchant.trim(), amount: (f.refund ? -1 : 1) * n(f.amount), category: f.category, cardId: f.cardId, note: f.note.trim() || undefined })
        notify(item ? 'Transaction updated' : 'Transaction added')
        close()
      }}
      footer={
        <Footer
          onDelete={item ? () => (del(item.id), notify('Transaction deleted'), close()) : undefined}
          onCancel={close}
          saveLabel={item ? 'Save changes' : 'Add transaction'}
          disabled={!valid}
        />
      }
    >
      {usable.length === 0 && <p className="rounded-xl border border-warn/25 bg-warn/10 px-3 py-2 text-[13px] text-warn">Add or activate a card first — every transaction belongs to a card.</p>}
      <Row>
        <Field label="Merchant">
          <input id="tx-merchant" className="field" value={f.merchant} placeholder="e.g. Whole Foods" autoFocus onChange={(e) => setF({ ...f, merchant: e.target.value })} />
        </Field>
        <Field label="Amount">
          <Money id="tx-amount" value={f.amount} onChange={(amount) => setF({ ...f, amount })} />
        </Field>
      </Row>
      <Row>
        <Field label="Date">
          <input id="tx-date" type="date" className="field" value={f.date} max={today()} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
        <Field label="Category">
          <select id="tx-category" className="field" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as CategoryId })}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
      </Row>
      <Row>
        <Field label="Card">
          <select id="tx-card" className="field" value={f.cardId} onChange={(e) => setF({ ...f, cardId: e.target.value })}>
            {usable.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ···· {c.last4}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Note (optional)">
          <input id="tx-note" className="field" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </Field>
      </Row>
      <div className="flex items-center justify-between rounded-xl border border-line bg-[#0b0a12] px-3 py-2.5">
        <div>
          <p className="text-[13px] font-medium">This is a refund</p>
          <p className="text-xs text-fg-3">Refunds reduce spending in their category.</p>
        </div>
        <Toggle checked={f.refund} onChange={(refund) => setF({ ...f, refund })} label="Refund" />
      </div>
    </FormModal>
  )
}

// ── Paycheck ────────────────────────────────────────────────────────────────

function PaycheckForm({ item }: { item?: Paycheck }) {
  const { close, notify } = useUI()
  const save = useStore((st) => st.savePaycheck)
  const del = useStore((st) => st.deletePaycheck)
  const lastEmployer = useStore((st) => st.paychecks[0]?.employer ?? '')
  const [f, setF] = useState({
    date: item?.date ?? today(),
    employer: item?.employer ?? lastEmployer,
    gross: s(item?.gross),
    federalTax: s(item?.federalTax),
    stateTax: s(item?.stateTax),
    fica: s(item?.fica),
    retirement: s(item?.retirement),
    benefits: s(item?.benefits),
    note: item?.note ?? '',
  })
  const gross = n(f.gross)
  const deductions = n(f.federalTax) + n(f.stateTax) + n(f.fica) + n(f.retirement) + n(f.benefits)
  const net = gross - deductions
  const valid = f.employer.trim() && gross > 0 && net >= 0
  const estimate = () => {
    const retirement = gross * 0.1
    const taxable = gross - retirement
    setF({ ...f, retirement: retirement.toFixed(2), federalTax: (taxable * 0.17).toFixed(2), stateTax: (taxable * 0.06).toFixed(2), fica: (gross * 0.0765).toFixed(2) })
  }
  const part = (key: 'federalTax' | 'stateTax' | 'fica' | 'retirement' | 'benefits', label: string) => (
    <Field label={label}>
      <Money id={`pc-${key}`} value={f[key]} onChange={(v) => setF({ ...f, [key]: v })} />
    </Field>
  )
  return (
    <FormModal
      title={item ? 'Edit paycheck' : 'Add paycheck'}
      subtitle="Enter the figures from your pay stub; take-home is worked out for you."
      onSubmit={() => {
        if (!valid) return
        save({ id: item?.id, date: f.date, employer: f.employer.trim(), gross, federalTax: n(f.federalTax), stateTax: n(f.stateTax), fica: n(f.fica), retirement: n(f.retirement), benefits: n(f.benefits), net, note: f.note.trim() || undefined })
        notify(item ? 'Paycheck updated' : 'Paycheck added')
        close()
      }}
      footer={<Footer onDelete={item ? () => (del(item.id), notify('Paycheck deleted'), close()) : undefined} onCancel={close} saveLabel={item ? 'Save changes' : 'Add paycheck'} disabled={!valid} />}
    >
      <Row>
        <Field label="Employer / source">
          <input id="pc-employer" className="field" value={f.employer} autoFocus placeholder="e.g. Northwind Labs" onChange={(e) => setF({ ...f, employer: e.target.value })} />
        </Field>
        <Field label="Pay date">
          <input id="pc-date" type="date" className="field" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
      </Row>
      <div className="flex items-end gap-3">
        <Field label="Gross pay" className="flex-1">
          <Money id="pc-gross" value={f.gross} onChange={(v) => setF({ ...f, gross: v })} />
        </Field>
        <Button icon={Sparkles} onClick={estimate} disabled={gross <= 0} title="Fill withholdings with typical rates">
          Estimate withholdings
        </Button>
      </div>
      <Row>
        {part('federalTax', 'Federal tax')}
        {part('stateTax', 'State tax')}
      </Row>
      <Row>
        {part('fica', 'FICA (Social Security + Medicare)')}
        {part('retirement', '401(k) contribution')}
      </Row>
      <Row>
        {part('benefits', 'Benefits (health, dental…)')}
        <Field label="Note (optional)">
          <input id="pc-note" className="field" value={f.note} placeholder="e.g. Bonus" onChange={(e) => setF({ ...f, note: e.target.value })} />
        </Field>
      </Row>
      <div className={cn('flex items-center justify-between rounded-xl border px-4 py-3', net < 0 ? 'border-down/30 bg-down/10' : 'border-accent/25 bg-accent/8')}>
        <span className="text-[13px] text-fg-2">{net < 0 ? 'Deductions exceed gross pay' : 'Take-home pay'}</span>
        <span className="num font-display text-lg font-semibold">{money2(net)}</span>
      </div>
    </FormModal>
  )
}

// ── Bill ────────────────────────────────────────────────────────────────────

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function BillForm({ item }: { item?: Bill }) {
  const { close, notify } = useUI()
  const save = useStore((st) => st.saveBill)
  const del = useStore((st) => st.deleteBill)
  const [f, setF] = useState({
    name: item?.name ?? '',
    category: (item?.category ?? 'utilities') as CategoryId,
    amount: s(item?.amount),
    dueDay: String(item?.dueDay ?? 1),
    frequency: (item?.frequency ?? 'monthly') as BillFrequency,
    anchorMonth: item?.anchorMonth ?? new Date().getMonth() + 1,
    autopay: item?.autopay ?? false,
    active: item?.active ?? true,
  })
  const day = Math.round(n(f.dueDay))
  const valid = f.name.trim() && n(f.amount) > 0 && day >= 1 && day <= 31
  return (
    <FormModal
      title={item ? 'Edit bill' : 'Add bill'}
      subtitle="Recurring bills show up in your calendar, budget and cash-flow totals once paid."
      onSubmit={() => {
        if (!valid) return
        save({ id: item?.id, name: f.name.trim(), category: f.category, amount: n(f.amount), dueDay: day, frequency: f.frequency, anchorMonth: f.anchorMonth, autopay: f.autopay, active: f.active })
        notify(item ? 'Bill updated' : 'Bill added')
        close()
      }}
      footer={<Footer onDelete={item ? () => (del(item.id), notify('Bill deleted'), close()) : undefined} onCancel={close} saveLabel={item ? 'Save changes' : 'Add bill'} disabled={!valid} />}
    >
      <Row>
        <Field label="Bill name">
          <input id="bill-name" className="field" value={f.name} autoFocus placeholder="e.g. Electric" onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Amount">
          <Money id="bill-amount" value={f.amount} onChange={(amount) => setF({ ...f, amount })} />
        </Field>
      </Row>
      <Row>
        <Field label="Category">
          <select id="bill-category" className="field" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as CategoryId })}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Repeats">
          <select id="bill-frequency" className="field" value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value as BillFrequency })}>
            <option value="monthly">Every month</option>
            <option value="quarterly">Every 3 months</option>
            <option value="yearly">Once a year</option>
          </select>
        </Field>
      </Row>
      <Row>
        <Field label="Due on day" hint="Days past the end of a month fall on its last day.">
          <input id="bill-day" className="field num" inputMode="numeric" value={f.dueDay} onChange={(e) => setF({ ...f, dueDay: e.target.value })} />
        </Field>
        {f.frequency !== 'monthly' && (
          <Field label={f.frequency === 'yearly' ? 'Due in' : 'Cycle includes'}>
            <select id="bill-anchor" className="field" value={f.anchorMonth} onChange={(e) => setF({ ...f, anchorMonth: +e.target.value })}>
              {MONTH_NAMES.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </Field>
        )}
      </Row>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-xl border border-line bg-[#0b0a12] px-3 py-2.5">
          <span className="text-[13px] font-medium">Autopay</span>
          <Toggle checked={f.autopay} onChange={(autopay) => setF({ ...f, autopay })} label="Autopay" />
        </div>
        <div className="flex items-center justify-between rounded-xl border border-line bg-[#0b0a12] px-3 py-2.5">
          <span className="text-[13px] font-medium">Active</span>
          <Toggle checked={f.active} onChange={(active) => setF({ ...f, active })} label="Active" />
        </div>
      </div>
    </FormModal>
  )
}

// ── Investment account ──────────────────────────────────────────────────────

function AccountForm({ item }: { item?: InvestmentAccount }) {
  const { close, notify } = useUI()
  const save = useStore((st) => st.saveAccount)
  const del = useStore((st) => st.deleteAccount)
  const [f, setF] = useState({
    name: item?.name ?? '',
    type: (item?.type ?? 'brokerage') as AccountType,
    institution: item?.institution ?? '',
    value: s(item?.value),
    debt: s(item?.debt),
    monthlyContribution: s(item?.monthlyContribution),
    contributedYtd: s(item?.contributedYtd),
  })
  const isProperty = f.type === 'realestate'
  const valid = f.name.trim() && n(f.value) >= 0 && f.value !== ''
  return (
    <FormModal
      title={item ? 'Update account' : 'Add investment account'}
      subtitle={item ? 'Saving records this month’s balance in the account history.' : ACCT[f.type].hint}
      onSubmit={() => {
        if (!valid) return
        save({ id: item?.id, name: f.name.trim(), type: f.type, institution: f.institution.trim(), value: n(f.value), debt: n(f.debt), monthlyContribution: n(f.monthlyContribution), contributedYtd: n(f.contributedYtd) })
        notify(item ? 'Account updated' : 'Account added')
        close()
      }}
      footer={<Footer onDelete={item ? () => (del(item.id), notify('Account removed'), close()) : undefined} onCancel={close} saveLabel={item ? 'Save changes' : 'Add account'} disabled={!valid} />}
    >
      <Field label="Account type">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ACCOUNT_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={f.type === t.id}
              onClick={() => setF({ ...f, type: t.id })}
              className={cn(
                'flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[13px] font-medium transition',
                f.type === t.id ? 'border-accent/50 bg-accent/12 text-fg' : 'border-line bg-[#0b0a12] text-fg-2 hover:border-[#37314f]',
              )}
            >
              <t.icon size={15} className={f.type === t.id ? 'text-accent-soft' : 'text-fg-3'} />
              {t.short}
            </button>
          ))}
        </div>
      </Field>
      <Row>
        <Field label="Account name">
          <input id="acct-name" className="field" value={f.name} autoFocus placeholder={isProperty ? 'e.g. Home — Alder Street' : 'e.g. Roth IRA'} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label={isProperty ? 'Description' : 'Institution'}>
          <input id="acct-inst" className="field" value={f.institution} placeholder={isProperty ? 'Primary residence' : 'e.g. Vanguard'} onChange={(e) => setF({ ...f, institution: e.target.value })} />
        </Field>
      </Row>
      <Row>
        <Field label={isProperty ? 'Estimated market value' : 'Current balance'}>
          <Money id="acct-value" value={f.value} onChange={(value) => setF({ ...f, value })} />
        </Field>
        <Field label={isProperty ? 'Mortgage balance' : 'Loan against it (optional)'} hint="Subtracted from the value to get your equity.">
          <Money id="acct-debt" value={f.debt} onChange={(debt) => setF({ ...f, debt })} />
        </Field>
      </Row>
      <Row>
        <Field label="Monthly contribution">
          <Money id="acct-monthly" value={f.monthlyContribution} onChange={(monthlyContribution) => setF({ ...f, monthlyContribution })} />
        </Field>
        <Field label="Contributed this year" hint={ACCT[f.type].limit ? `Tracked against the $${ACCT[f.type].limit!.toLocaleString()} annual limit.` : undefined}>
          <Money id="acct-ytd" value={f.contributedYtd} onChange={(contributedYtd) => setF({ ...f, contributedYtd })} />
        </Field>
      </Row>
    </FormModal>
  )
}

// ── Credit card ─────────────────────────────────────────────────────────────

function CardForm({ item }: { item?: CreditCard }) {
  const { close, notify } = useUI()
  const save = useStore((st) => st.saveCard)
  const remove = useStore((st) => st.removeCard)
  const owned = useStore((st) => st.cards)
  const [tpl, setTpl] = useState<CardTemplate | null>(item ?? null)
  const [f, setF] = useState(() => toFields(item ?? BLANK_CARD, item))

  function toFields(t: CardTemplate, c?: CreditCard) {
    return {
      name: t.name,
      issuer: t.issuer,
      network: t.network,
      annualFee: String(t.annualFee),
      rewardUnit: t.rewardUnit,
      centsPerPoint: String(t.centsPerPoint),
      theme: t.theme,
      last4: c?.last4 ?? '',
      limit: s(c?.limit),
      rates: Object.fromEntries(REWARD_CATEGORIES.map((r) => [r.id, String(t.rates[r.id])])) as Record<RewardCategory, string>,
    }
  }
  const choose = (t: CardTemplate) => {
    setTpl(t)
    setF(toFields(t))
  }

  if (!tpl) {
    const ownedIds = new Set(owned.map((c) => c.catalogId))
    return (
      // Same wrapper as the details step, so moving between the two swaps the content without replaying the dialog's entrance.
      <FormModal title="Add a card" subtitle="Pick a known card to prefill its earn rates, or start from scratch." onSubmit={() => {}} wide>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {CARD_CATALOG.map((c) => (
            <button key={c.catalogId} type="button" onClick={() => choose(c)} className="press flex items-center gap-3 rounded-xl border border-line bg-[#0b0a12] p-3 text-left hover:border-accent/50 hover:bg-accent/6">
              <span className="h-9 w-14 shrink-0 rounded-md shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]" style={{ background: CARD_THEMES[c.theme].bg }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">
                  {c.issuer} {c.name}
                </span>
                <span className="block text-xs text-fg-3">
                  {c.annualFee ? `$${c.annualFee}/yr` : 'No annual fee'} · up to {rate(Math.max(...Object.values(c.rates)), c.rewardUnit)}
                </span>
              </span>
              {ownedIds.has(c.catalogId) && <span className="text-[11px] text-fg-3">In wallet</span>}
            </button>
          ))}
          <button type="button" onClick={() => choose(BLANK_CARD)} className="press flex items-center gap-3 rounded-xl border border-dashed border-[#37314f] p-3 text-left hover:border-accent/60 hover:bg-accent/6">
            <span className="grid h-9 w-14 shrink-0 place-items-center rounded-md bg-white/5 text-fg-2">
              <Plus size={16} />
            </span>
            <span>
              <span className="block text-[13px] font-medium">Custom card</span>
              <span className="block text-xs text-fg-3">Enter the name and earn rates yourself</span>
            </span>
          </button>
        </div>
        <p className="text-xs text-fg-3">Catalog rates are simplified starting points and issuers change them often. Check your card’s current terms and adjust.</p>
      </FormModal>
    )
  }

  const valid = f.name.trim() !== ''
  const unit = f.rewardUnit as RewardUnit
  return (
    <FormModal
      wide
      title={item ? 'Edit card' : 'Card details'}
      subtitle="Earn rates drive the comparison and the best-card recommendations."
      onSubmit={() => {
        if (!valid) return
        save({
          id: item?.id,
          catalogId: tpl.catalogId,
          name: f.name.trim(),
          issuer: f.issuer.trim(),
          network: f.network,
          annualFee: n(f.annualFee),
          rewardUnit: unit,
          centsPerPoint: unit === 'cash' ? 1 : n(f.centsPerPoint) || 1,
          rates: Object.fromEntries(REWARD_CATEGORIES.map((r) => [r.id, n(f.rates[r.id])])) as Record<RewardCategory, number>,
          theme: f.theme,
          perks: tpl.perks,
          note: tpl.note,
          last4: (f.last4.replace(/\D/g, '') || '0000').slice(-4).padStart(4, '0'),
          limit: n(f.limit),
          active: item?.active ?? true,
        })
        notify(item ? 'Card updated' : 'Card added to wallet')
        close()
      }}
      footer={
        <>
          {!item && (
            <Button variant="ghost" icon={ChevronLeft} onClick={() => setTpl(null)} className="mr-auto">
              Back to catalog
            </Button>
          )}
          <Footer onDelete={item ? () => (remove(item.id), notify('Card removed from wallet'), close()) : undefined} onCancel={close} saveLabel={item ? 'Save changes' : 'Add to wallet'} disabled={!valid} />
        </>
      }
    >
      <Row>
        <Field label="Card name">
          <input id="card-name" className="field" value={f.name} autoFocus={!item} placeholder="e.g. Everyday Rewards" onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Issuer">
          <input id="card-issuer" className="field" value={f.issuer} placeholder="e.g. Chase" onChange={(e) => setF({ ...f, issuer: e.target.value })} />
        </Field>
      </Row>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Field label="Network">
          <select id="card-network" className="field" value={f.network} onChange={(e) => setF({ ...f, network: e.target.value as CreditCard['network'] })}>
            {['Visa', 'Mastercard', 'Amex', 'Discover'].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field label="Last 4 digits">
          <input id="card-last4" className="field num" inputMode="numeric" maxLength={4} value={f.last4} placeholder="0000" onChange={(e) => setF({ ...f, last4: e.target.value })} />
        </Field>
        <Field label="Annual fee">
          <Money id="card-fee" value={f.annualFee} placeholder="0" onChange={(annualFee) => setF({ ...f, annualFee })} />
        </Field>
        <Field label="Credit limit">
          <Money id="card-limit" value={f.limit} placeholder="0" onChange={(limit) => setF({ ...f, limit })} />
        </Field>
      </div>
      <Row>
        <Field label="Rewards are earned as">
          <select id="card-unit" className="field" value={f.rewardUnit} onChange={(e) => setF({ ...f, rewardUnit: e.target.value as RewardUnit })}>
            <option value="cash">Cash back (%)</option>
            <option value="points">Points (x per $1)</option>
            <option value="miles">Miles (x per $1)</option>
          </select>
        </Field>
        {unit !== 'cash' && (
          <Field label={`Value of one ${unit === 'miles' ? 'mile' : 'point'}`} hint="In cents. Used to compare against cash-back cards.">
            <Money id="card-cpp" prefix="¢" value={f.centsPerPoint} placeholder="1" onChange={(centsPerPoint) => setF({ ...f, centsPerPoint })} />
          </Field>
        )}
      </Row>
      <div>
        <p className="mb-2 text-xs font-medium text-fg-2">Earn rate by category ({unit === 'cash' ? '% back' : `${unit} per $1`})</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {REWARD_CATEGORIES.map((r) => (
            <label key={r.id} className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-xs text-fg-3">
                <r.icon size={12} /> {r.label}
              </span>
              <input id={`card-rate-${r.id}`} className="field field-sm num" inputMode="decimal" value={f.rates[r.id]} onChange={(e) => setF({ ...f, rates: { ...f.rates, [r.id]: e.target.value } })} />
            </label>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs font-medium text-fg-2">Card face</p>
        <div className="flex flex-wrap gap-2">
          {CARD_THEMES.map((t, i) => (
            <button
              key={t.name}
              type="button"
              aria-label={t.name}
              aria-pressed={f.theme === i}
              title={t.name}
              onClick={() => setF({ ...f, theme: i })}
              className={cn('h-9 w-14 rounded-md transition', f.theme === i ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : 'opacity-70 hover:opacity-100')}
              style={{ background: t.bg }}
            />
          ))}
        </div>
      </div>
    </FormModal>
  )
}

function ModalFor({ modal }: { modal: NonNullable<ModalState> }) {
  switch (modal.type) {
    case 'transaction':
      return <TransactionForm item={modal.item} />
    case 'paycheck':
      return <PaycheckForm item={modal.item} />
    case 'bill':
      return <BillForm item={modal.item} />
    case 'account':
      return <AccountForm item={modal.item} />
    case 'card':
      return <CardForm item={modal.item} />
  }
}

export function ModalHost() {
  const modal = useUI((u) => u.modal)
  // AnimatePresence keeps a closing dialog mounted until its exit has played.
  return <AnimatePresence>{modal && <ModalFor key={`${modal.type}:${modal.item?.id ?? 'new'}`} modal={modal} />}</AnimatePresence>
}

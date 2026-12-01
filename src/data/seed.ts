import type { AccountType, Bill, CategoryId, CreditCard, FinanceData, InvestmentAccount, Paycheck, Transaction } from '../types'
import { addDays, addMonths, iso, lastMonths, parse } from '../lib/dates'
import { CARD_CATALOG } from './cardCatalog'

/** Deterministic PRNG so the demo looks the same on every reset. */
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100

type MerchantDef = [name: string, min: number, max: number]

const MERCHANTS: Partial<Record<CategoryId, MerchantDef[]>> = {
  groceries: [
    ['Whole Foods Market', 38, 165],
    ["Trader Joe's", 24, 96],
    ['Costco', 85, 290],
    ['Safeway', 18, 110],
    ['Instacart', 45, 140],
  ],
  dining: [
    ['Sweetgreen', 13, 19],
    ['Blue Bottle Coffee', 5, 14],
    ['Chipotle', 11, 24],
    ['DoorDash', 22, 58],
    ['Nopa', 68, 190],
    ['Tartine Bakery', 9, 31],
    ['Souvla', 16, 44],
    ['Zuni Café', 74, 165],
  ],
  transport: [
    ['Shell', 38, 72],
    ['Chevron', 41, 78],
    ['Uber', 9, 46],
    ['Lyft', 8, 39],
    ['Clipper Transit', 20, 40],
  ],
  shopping: [
    ['Amazon', 12, 180],
    ['Target', 21, 140],
    ['Apple Store', 29, 349],
    ['Uniqlo', 30, 150],
    ['REI', 40, 260],
    ['Etsy', 15, 85],
  ],
  entertainment: [
    ['AMC Theatres', 16, 48],
    ['Ticketmaster', 65, 240],
    ['Steam', 10, 60],
    ['Chase Center', 80, 260],
  ],
  health: [
    ['CVS Pharmacy', 8, 64],
    ['One Medical', 25, 90],
    ['Walgreens', 7, 45],
  ],
  other: [
    ['USPS', 6, 28],
    ['Dry Cleaning Co.', 18, 55],
    ['Petco', 22, 95],
    ['Venmo', 15, 80],
  ],
}

const SUBSCRIPTIONS: [string, number, number, CategoryId][] = [
  ['Netflix', 17.99, 4, 'subscriptions'],
  ['Spotify', 11.99, 9, 'subscriptions'],
  ['iCloud+', 9.99, 14, 'subscriptions'],
  ['YouTube Premium', 13.99, 21, 'subscriptions'],
  ['The New York Times', 25, 26, 'subscriptions'],
]

/** How the demo persona picks a card per category — deliberately imperfect, so the optimizer has something to find. */
const CARD_HABITS: Partial<Record<CategoryId, [string, number][]>> = {
  groceries: [['gold', 0.45], ['double', 0.4], ['bcp', 0.15]],
  dining: [['gold', 0.5], ['csp', 0.3], ['double', 0.2]],
  transport: [['double', 0.6], ['csp', 0.4]],
  shopping: [['double', 0.55], ['vx', 0.25], ['csp', 0.2]],
  entertainment: [['csp', 0.5], ['double', 0.5]],
  subscriptions: [['csp', 0.6], ['double', 0.4]],
  health: [['double', 1]],
  other: [['double', 0.7], ['vx', 0.3]],
  travel: [['vx', 0.6], ['csp', 0.4]],
  lodging: [['csp', 0.55], ['vx', 0.45]],
}

export function buildSeed(now: Date = new Date()): FinanceData {
  const rnd = mulberry32(20261201)
  const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)]
  const between = (lo: number, hi: number) => lo + rnd() * (hi - lo)
  const weighted = <T,>(xs: [T, number][]) => {
    let r = rnd() * xs.reduce((a, [, w]) => a + w, 0)
    for (const [v, w] of xs) if ((r -= w) <= 0) return v
    return xs[xs.length - 1][0]
  }

  const todayIso = iso(now)
  const months = lastMonths(13, todayIso)
  const thisMonth = months[months.length - 1]
  let n = 0
  const id = (p: string) => `${p}_${(n++).toString(36)}`

  // ── Cards ────────────────────────────────────────────────────────────────
  const fromCatalog = (catalogId: string, cid: string, last4: string, limit: number, active = true): CreditCard => ({
    ...CARD_CATALOG.find((c) => c.catalogId === catalogId)!,
    id: cid,
    last4,
    limit,
    active,
  })
  const cards: CreditCard[] = [
    fromCatalog('chase-sapphire-preferred', 'csp', '4417', 18_000),
    fromCatalog('amex-gold', 'gold', '1008', 25_000),
    fromCatalog('capital-one-venture-x', 'vx', '7723', 30_000),
    fromCatalog('citi-double-cash', 'double', '9052', 12_500),
    fromCatalog('amex-blue-cash-preferred', 'bcp', '3310', 10_000, false),
  ]

  // ── Card transactions: 13 months of everyday spending ────────────────────
  const transactions: Transaction[] = []
  const dayWeights: [CategoryId, number][] = [
    ['groceries', 0.21],
    ['dining', 0.31],
    ['transport', 0.17],
    ['shopping', 0.14],
    ['entertainment', 0.05],
    ['health', 0.05],
    ['other', 0.07],
  ]
  const start = `${months[0]}-01`
  // The Blue Cash card was retired about three months ago; newer purchases go on the Gold Card instead.
  const retiredAfter = addDays(todayIso, -100)
  const cardFor = (category: CategoryId, date: string) => {
    const c = weighted(CARD_HABITS[category]!)
    return c === 'bcp' && date > retiredAfter ? 'gold' : c
  }
  for (let d = start; d <= todayIso; d = addDays(d, 1)) {
    const dow = parse(d).getDay()
    const season = d.slice(5, 7) === '12' || d.slice(5, 7) === '11' ? 1.08 : 1
    const count = Math.floor(between(0, dow === 0 || dow === 6 ? 3.2 : 2.3) * season)
    for (let i = 0; i < count; i++) {
      const category = weighted(dayWeights)
      const [merchant, lo, hi] = pick(MERCHANTS[category]!)
      const amount = round2(lo + Math.pow(rnd(), 1.7) * (hi - lo))
      transactions.push({ id: id('t'), date: d, merchant, category, amount, cardId: cardFor(category, d) })
    }
    for (const [name, amount, day, category] of SUBSCRIPTIONS) {
      if (+d.slice(8, 10) === day) transactions.push({ id: id('t'), date: d, merchant: name, category, amount, cardId: cardFor('subscriptions', d) })
    }
  }
  // A few trips, each a flight plus a stay.
  const trips: [monthsAgo: number, day: number, airline: string, fare: number, hotel: string, rate: number][] = [
    [10, 12, 'Delta Air Lines', 428, 'Ace Hotel Palm Springs', 612],
    [6, 18, 'United Airlines', 684, 'The Hoxton, Portland', 548],
    [4, 6, 'Alaska Airlines', 312, 'Airbnb', 890],
    [1, 9, 'JetBlue', 356, 'Marriott Marquis', 734],
  ]
  for (const [ago, day, airline, fare, hotel, rate] of trips) {
    const m = addMonths(thisMonth, -ago)
    const flightDate = `${m}-${String(day).padStart(2, '0')}`
    const stayDate = addDays(flightDate, 3)
    if (stayDate > todayIso) continue
    transactions.push({ id: id('t'), date: flightDate, merchant: airline, category: 'travel', amount: fare, cardId: weighted(CARD_HABITS.travel!) })
    transactions.push({ id: id('t'), date: stayDate, merchant: hotel, category: 'lodging', amount: rate, cardId: weighted(CARD_HABITS.lodging!) })
  }
  // Make sure today is never empty, so the current month has something in it from day one.
  if (!transactions.some((t) => t.date === todayIso)) {
    transactions.push({ id: id('t'), date: todayIso, merchant: 'Blue Bottle Coffee', category: 'dining', amount: 6.75, cardId: 'gold' })
    transactions.push({ id: id('t'), date: todayIso, merchant: 'Whole Foods Market', category: 'groceries', amount: 64.18, cardId: 'gold' })
  }
  transactions.push({ id: id('t'), date: addDays(todayIso, -17), merchant: 'REI', category: 'shopping', amount: -64.5, cardId: 'double', note: 'Refund' })
  transactions.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))

  // ── Paychecks: biweekly, with a raise seven months ago ───────────────────
  const paychecks: Paycheck[] = []
  const raiseFrom = `${addMonths(thisMonth, -7)}-01`
  let payDate = addDays(todayIso, -3)
  while (payDate >= start) {
    const gross = payDate >= raiseFrom ? 5576.92 : 5192.31 // $145,000 / $135,000 a year
    const retirement = round2(gross * 0.1)
    const benefits = 186.4
    const taxable = gross - retirement - benefits
    const federalTax = round2(taxable * 0.172)
    const stateTax = round2(taxable * 0.061)
    const fica = round2((gross - benefits) * 0.0765)
    paychecks.push({
      id: id('p'),
      date: payDate,
      employer: 'Northwind Labs',
      gross,
      federalTax,
      stateTax,
      fica,
      retirement,
      benefits,
      net: round2(gross - federalTax - stateTax - fica - retirement - benefits),
    })
    payDate = addDays(payDate, -14)
  }
  // Annual bonus, paid in March of the current year when that falls inside the window.
  const bonusDate = `${todayIso.slice(0, 4)}-03-14`
  if (bonusDate >= start && bonusDate <= todayIso) {
    const gross = 9000
    const federalTax = round2(gross * 0.22)
    const stateTax = round2(gross * 0.066)
    const fica = round2(gross * 0.0765)
    paychecks.push({ id: id('p'), date: bonusDate, employer: 'Northwind Labs', gross, federalTax, stateTax, fica, retirement: 0, benefits: 0, net: round2(gross - federalTax - stateTax - fica), note: 'Annual bonus' })
  }
  paychecks.sort((a, b) => (a.date < b.date ? 1 : -1))

  // ── Bills ────────────────────────────────────────────────────────────────
  const billDefs: [string, CategoryId, number, number, Bill['frequency'], number, boolean][] = [
    ['Mortgage', 'housing', 2385, 1, 'monthly', 1, true],
    ['HOA dues', 'housing', 310, 5, 'monthly', 1, true],
    ['PG&E electric & gas', 'utilities', 142, 12, 'monthly', 1, false],
    ['Water & garbage', 'utilities', 96, 20, 'quarterly', 1, false],
    ['Fiber internet', 'utilities', 70, 15, 'monthly', 1, true],
    ['Mobile plan', 'utilities', 65, 18, 'monthly', 1, true],
    ['Auto insurance', 'insurance', 148, 22, 'monthly', 1, true],
    ['Home insurance', 'insurance', 1640, 10, 'yearly', +addMonths(thisMonth, 2).slice(5, 7), false],
    ['Student loan', 'other', 284, 25, 'monthly', 1, true],
    ['Climbing gym', 'health', 89, 3, 'monthly', 1, true],
  ]
  const day = +todayIso.slice(8, 10)
  const bills: Bill[] = billDefs.map(([name, category, amount, dueDay, frequency, anchorMonth, autopay]) => {
    const paid = months.filter((m) => m < thisMonth || dueDay <= day)
    // Leave one manual bill from last month unpaid so the overdue state is visible.
    const unpaidLast = name === 'PG&E electric & gas' ? months[months.length - 2] : null
    return { id: id('b'), name, category, amount, dueDay, frequency, anchorMonth, autopay, active: true, startMonth: months[0], paid: paid.filter((m) => m !== unpaidLast) }
  })

  // ── Investments: today's balances, walked backwards into a history ───────
  const acctDefs: [string, string, AccountType, string, number, number, number, number, number][] = [
    // id, name, type, institution, value, debt, monthly contribution, mean monthly return, volatility
    ['k401', 'Northwind 401(k)', 'k401', 'Fidelity', 168_420, 0, 1611, 0.0078, 0.024],
    ['home', 'Home — Alder Street', 'realestate', 'Primary residence', 742_000, 468_300, 0, 0.0031, 0.004],
    ['brokerage', 'Individual brokerage', 'brokerage', 'Charles Schwab', 84_260, 0, 600, 0.0085, 0.031],
    ['roth', 'Roth IRA', 'roth', 'Vanguard', 52_910, 0, 625, 0.0076, 0.026],
    ['hysa', 'High-yield savings', 'cash', 'Marcus', 31_800, 0, 400, 0.0035, 0.0002],
    ['hsa', 'Health savings', 'hsa', 'Fidelity', 11_640, 0, 180, 0.006, 0.02],
    ['crypto', 'Crypto', 'crypto', 'Coinbase', 9_870, 0, 100, 0.012, 0.11],
    ['angel', 'Startup equity (est.)', 'other', 'Carta', 15_000, 0, 0, 0, 0],
  ]
  const monthsThisYear = +thisMonth.slice(5, 7)
  const WEEKS_PER_MONTH = 4.345
  const firstSnapshot = addDays(start, -7)
  const accounts: InvestmentAccount[] = acctDefs.map(([aid, name, type, institution, value, debt, monthly, mean, vol]) => {
    // Weekly balances, walked backwards from today.
    const history = [{ date: todayIso, value, debt }]
    let v = value
    let d = debt
    for (let day = addDays(todayIso, -7); day >= firstSnapshot; day = addDays(day, -7)) {
      const r = mean / WEEKS_PER_MONTH + ((rnd() - 0.5) * 2 * vol) / Math.sqrt(WEEKS_PER_MONTH)
      v = Math.max(0, (v - monthly / WEEKS_PER_MONTH) / (1 + r))
      if (d > 0) d += 742 / WEEKS_PER_MONTH // principal portion of the mortgage payment
      history.unshift({ date: day, value: Math.round(v), debt: Math.round(d) })
    }
    return { id: aid, name, type, institution, value, debt, monthlyContribution: monthly, contributedYtd: monthly * monthsThisYear, history }
  })

  const budgets: FinanceData['budgets'] = {
    housing: 2800,
    utilities: 320,
    groceries: 650,
    dining: 480,
    transport: 260,
    shopping: 350,
    entertainment: 120,
    subscriptions: 80,
    health: 160,
    insurance: 150,
    travel: 250,
    lodging: 250,
    other: 420,
  }

  return { paychecks, transactions, accounts, bills, budgets, cards }
}

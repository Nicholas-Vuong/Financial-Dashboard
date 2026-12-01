export type CategoryId =
  | 'housing'
  | 'utilities'
  | 'groceries'
  | 'dining'
  | 'travel'
  | 'lodging'
  | 'transport'
  | 'shopping'
  | 'entertainment'
  | 'subscriptions'
  | 'health'
  | 'insurance'
  | 'other'

/** The criteria credit cards are compared on. */
export type RewardCategory = 'travel' | 'stay' | 'groceries' | 'dining' | 'gas' | 'shopping' | 'entertainment' | 'other'

export interface Paycheck {
  id: string
  date: string // YYYY-MM-DD
  employer: string
  gross: number
  federalTax: number
  stateTax: number
  fica: number
  retirement: number // pre-tax 401(k)
  benefits: number // health, dental, etc.
  net: number
  note?: string
}

export interface Transaction {
  id: string
  date: string
  merchant: string
  category: CategoryId
  amount: number // positive = purchase, negative = refund
  cardId: string
  note?: string
}

export type AccountType = 'k401' | 'roth' | 'brokerage' | 'hsa' | 'realestate' | 'crypto' | 'cash' | 'other'

/** A recorded balance on a given day. Values between snapshots are interpolated. */
export interface AccountSnapshot {
  date: string // YYYY-MM-DD
  value: number
  debt: number
}

export interface InvestmentAccount {
  id: string
  name: string
  type: AccountType
  institution: string
  value: number
  debt: number // e.g. mortgage balance against a property
  monthlyContribution: number
  contributedYtd: number
  history: AccountSnapshot[]
}

export type BillFrequency = 'monthly' | 'quarterly' | 'yearly'

export interface Bill {
  id: string
  name: string
  category: CategoryId
  amount: number
  dueDay: number // 1–31, clamped to month length
  frequency: BillFrequency
  anchorMonth: number // 1–12; the month a quarterly/yearly cycle lands on
  autopay: boolean
  active: boolean
  startMonth: string // YYYY-MM, first month the bill applies
  paid: string[] // YYYY-MM keys that have been paid
}

export type RewardUnit = 'points' | 'miles' | 'cash'

export interface CardTemplate {
  catalogId: string
  name: string
  issuer: string
  network: 'Visa' | 'Mastercard' | 'Amex' | 'Discover'
  annualFee: number
  rewardUnit: RewardUnit
  /** Redemption value of one point/mile in cents. Cash-back cards use 1. */
  centsPerPoint: number
  /** Earn multiplier per criterion (points per $ or % cash back). */
  rates: Record<RewardCategory, number>
  theme: number
  perks: string[]
  note?: string
}

export interface CreditCard extends CardTemplate {
  id: string
  last4: string
  active: boolean
  limit: number
}

export type PeriodKey = 'this-month' | 'last-month' | '3m' | '6m' | '12m'

export type ChartKind = 'bar' | 'line'

/** How a chart with several series is shown: summed into one, one small chart each, or all on one plot. */
export type ChartView = 'total' | 'split' | 'all'

export interface FinanceData {
  paychecks: Paycheck[]
  transactions: Transaction[]
  accounts: InvestmentAccount[]
  bills: Bill[]
  budgets: Partial<Record<CategoryId, number>>
  cards: CreditCard[]
}

/** A unified spending record: a card transaction or a paid bill. */
export interface Expense {
  id: string
  date: string
  label: string
  category: CategoryId
  amount: number
  source: 'card' | 'bill'
  cardId?: string
}

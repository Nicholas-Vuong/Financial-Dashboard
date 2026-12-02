import {
  BedDouble,
  Bitcoin,
  Briefcase,
  CircleEllipsis,
  Clapperboard,
  Fuel,
  HeartPulse,
  House,
  Landmark,
  LineChart,
  PiggyBank,
  Plane,
  Repeat,
  ShieldCheck,
  ShoppingBag,
  ShoppingBasket,
  Sprout,
  Stethoscope,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { AccountType, CategoryId, RewardCategory } from '../types'

/**
 * Categorical chart colors. The order is the colorblind-safety mechanism: this
 * sequence passes the adjacent-pair checks on the chart surface (#1f2530).
 * Colors follow the entity (a category keeps its hue under any filter); entities
 * past the eighth slot fold into a neutral "everything else".
 */
export const SERIES = ['#bf9143', '#b76fd0', '#5fa85a', '#5f8fe0', '#d9668a', '#9182e0', '#2fa898', '#dd7250'] as const
export const SERIES_OTHER = '#4c5974'
/** The exact brand gold, for a chart that plots one thing. */
export const GOLD = '#c3a06a'
/** Two-series comparisons (take-home vs spending, assets vs debt): gold against blue. */
export const PAIR = [SERIES[0], SERIES[3]] as const

export interface CategoryMeta {
  id: CategoryId
  label: string
  icon: LucideIcon
  /** Chart color, or null when the category folds into "Everything else" in multi-series charts. */
  color: string | null
  group: 'needs' | 'wants'
  reward: RewardCategory
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'housing', label: 'Housing', icon: House, color: SERIES[0], group: 'needs', reward: 'other' },
  { id: 'dining', label: 'Dining', icon: Utensils, color: SERIES[1], group: 'wants', reward: 'dining' },
  { id: 'groceries', label: 'Groceries', icon: ShoppingBasket, color: SERIES[2], group: 'needs', reward: 'groceries' },
  { id: 'travel', label: 'Travel', icon: Plane, color: SERIES[3], group: 'wants', reward: 'travel' },
  { id: 'shopping', label: 'Shopping', icon: ShoppingBag, color: SERIES[4], group: 'wants', reward: 'shopping' },
  { id: 'transport', label: 'Gas & transit', icon: Fuel, color: SERIES[5], group: 'needs', reward: 'gas' },
  { id: 'lodging', label: 'Stays', icon: BedDouble, color: SERIES[6], group: 'wants', reward: 'stay' },
  { id: 'entertainment', label: 'Entertainment', icon: Clapperboard, color: SERIES[7], group: 'wants', reward: 'entertainment' },
  { id: 'utilities', label: 'Utilities', icon: Zap, color: null, group: 'needs', reward: 'other' },
  { id: 'subscriptions', label: 'Subscriptions', icon: Repeat, color: null, group: 'wants', reward: 'entertainment' },
  { id: 'health', label: 'Health', icon: HeartPulse, color: null, group: 'needs', reward: 'other' },
  { id: 'insurance', label: 'Insurance', icon: ShieldCheck, color: null, group: 'needs', reward: 'other' },
  { id: 'other', label: 'Other', icon: CircleEllipsis, color: null, group: 'wants', reward: 'other' },
]

export const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<CategoryId, CategoryMeta>
export const catColor = (id: CategoryId) => CAT[id].color ?? SERIES_OTHER

export interface RewardMeta {
  id: RewardCategory
  label: string
  icon: LucideIcon
}

export const REWARD_CATEGORIES: RewardMeta[] = [
  { id: 'travel', label: 'Travel', icon: Plane },
  { id: 'stay', label: 'Stays', icon: BedDouble },
  { id: 'groceries', label: 'Groceries', icon: ShoppingBasket },
  { id: 'dining', label: 'Dining', icon: Utensils },
  { id: 'gas', label: 'Gas & transit', icon: Fuel },
  { id: 'shopping', label: 'Shopping', icon: ShoppingBag },
  { id: 'entertainment', label: 'Entertainment', icon: Clapperboard },
  { id: 'other', label: 'Everything else', icon: CircleEllipsis },
]
export const REWARD = Object.fromEntries(REWARD_CATEGORIES.map((c) => [c.id, c])) as Record<RewardCategory, RewardMeta>

export interface AccountTypeMeta {
  id: AccountType
  label: string
  short: string
  icon: LucideIcon
  color: string
  /** Annual contribution limit for tax-advantaged accounts (2026, under age 50). */
  limit?: number
  hint: string
}

export const ACCOUNT_TYPES: AccountTypeMeta[] = [
  { id: 'k401', label: '401(k)', short: '401(k)', icon: Briefcase, color: SERIES[0], limit: 24_500, hint: 'Employer retirement plan' },
  { id: 'realestate', label: 'Real estate', short: 'Housing', icon: House, color: SERIES[1], hint: 'Home or rental property; equity = value − mortgage' },
  { id: 'brokerage', label: 'Brokerage', short: 'Brokerage', icon: LineChart, color: SERIES[2], hint: 'Taxable investment account' },
  { id: 'roth', label: 'Roth IRA', short: 'Roth IRA', icon: Sprout, color: SERIES[3], limit: 7_500, hint: 'After-tax retirement account' },
  { id: 'cash', label: 'Cash & savings', short: 'Cash', icon: PiggyBank, color: SERIES[4], hint: 'High-yield savings, CDs, money market' },
  { id: 'hsa', label: 'HSA', short: 'HSA', icon: Stethoscope, color: SERIES[5], limit: 4_400, hint: 'Health savings account' },
  { id: 'crypto', label: 'Crypto', short: 'Crypto', icon: Bitcoin, color: SERIES[6], hint: 'Digital assets' },
  { id: 'other', label: 'Other', short: 'Other', icon: Landmark, color: SERIES[7], hint: 'Private equity, bonds, collectibles, 529…' },
]
export const ACCT = Object.fromEntries(ACCOUNT_TYPES.map((a) => [a.id, a])) as Record<AccountType, AccountTypeMeta>

export const INCOME_PARTS = [
  { key: 'net', label: 'Take-home', color: SERIES[0] },
  { key: 'federalTax', label: 'Federal tax', color: SERIES[1] },
  { key: 'retirement', label: '401(k)', color: SERIES[2] },
  { key: 'fica', label: 'FICA', color: SERIES[3] },
  { key: 'stateTax', label: 'State tax', color: SERIES[4] },
  { key: 'benefits', label: 'Benefits', color: SERIES[5] },
] as const

export const NAV_ICON = { Wallet }

/** Card-face gradients. Deliberately abstract: no issuer artwork. */
export const CARD_THEMES = [
  { name: 'Gold', bg: 'linear-gradient(135deg,#a8854f 0%,#c3a06a 50%,#e6d3ad 125%)', ink: '#1a1f28' },
  { name: 'Midnight', bg: 'linear-gradient(135deg,#343d4f 0%,#1f2530 55%,#12161c 100%)', ink: '#cdcdb6' },
  { name: 'Slate', bg: 'linear-gradient(135deg,#333d52 0%,#4c5974 55%,#7b89a6 125%)', ink: '#f1efe0' },
  { name: 'Bronze', bg: 'linear-gradient(135deg,#5b4424 0%,#8f6f3f 55%,#c3a06a 125%)', ink: '#fbf5e6' },
  { name: 'Ink', bg: 'linear-gradient(135deg,#10151c 0%,#232c3d 50%,#4c5974 135%)', ink: '#dfe4ee' },
  { name: 'Cream', bg: 'linear-gradient(135deg,#e9e7d6 0%,#cdcdb6 60%,#a9a98f 125%)', ink: '#1a1f28' },
]

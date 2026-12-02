# Amethyst Finance

A personal finance dashboard in navy, gold, muted blue and cream: paychecks, card spending, bills, budgets, investments and a credit-card wallet you can compare and optimize. Built as a first draft to refine.

Everything runs in the browser. Data is stored in `localStorage` on the device; there is no backend and no bank connection yet. The app opens with a year of sample data so every screen has something to show.

## Run it

```bash
npm install
```

```bash
npm run dev
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run build` | Type-checks, then builds to `dist/` |
| `npm run preview` | Serves the production build |
| `npm run build:single` | Builds one self-contained `dist-single/index.html` you can open from disk or share |
| `npm run typecheck` | TypeScript only |

## What is in it

| Page | What you can do |
| --- | --- |
| **Overview** | Net worth chart that follows the date range and reads out any day on hover; take-home, spending and saved; cash flow; top categories; upcoming bills; recent transactions |
| **Transactions** | Search card purchases and filter by category or card; sort by date or amount from the column headers; add, edit, delete, record refunds |
| **Income** | Paychecks with gross, federal/state tax, FICA, 401(k) and benefits; take-home is calculated; monthly breakdown chart |
| **Bills** | Monthly, quarterly and yearly bills; mark paid or undo; autopay flags; overdue carry-over; due-date calendar |
| **Budget** | Per-category limits you edit in place; a ring chart of each category's share of the budget (limits or actual spending); needs vs wants; 50/30/20, 60/20/20 and 70/20/10 rules with one-click rebalancing |
| **Investments** | 401(k), Roth IRA, brokerage, HSA, real estate (value minus mortgage), cash, crypto and other; growth by type; contribution-limit tracking |
| **Cards** | Activate or deactivate cards; compare by travel, stays, groceries, dining, gas, shopping, entertainment or your own spending mix, optionally against cards you don't have; see which card to use and what you left on the table |
| **Analytics** | Spending, cash flow, net worth and card usage. Every chart has a bar/line switch, and charts with several series can be viewed as a total, as one graph per series, or combined |
| **Preferences** | Reached from the profile chip: display name, hide amounts, backup/restore as JSON, reload sample data, start empty |

The date-range control in the top bar (this month, last month, 3M, 6M, 1Y) drives Overview, Transactions, Income, Cards and Analytics. The eye button masks every dollar amount.

## How it is put together

- **Stack**: Vite, React 19, TypeScript, Tailwind CSS v4, Recharts, Motion, Zustand (persisted), lucide-react.
- `src/types.ts`: the data model.
- `src/store.ts`: state, actions and persistence.
- `src/lib/analytics.ts`: all calculations (bill schedules, unified spending, cash flow, net worth, reward math).
- `src/data/seed.ts`: the deterministic sample data, generated relative to today's date.
- `src/data/cardCatalog.ts`: the catalog of known cards.
- `src/components/`: UI kit, chart chrome, forms.
- `src/pages/`: one file per screen.

Routing is a plain hash (`#overview`, `#cards`, …), so the single-file build works without a server.

## Things to know

- **Card earn rates are simplified defaults.** Caps, portal-only bonuses and rotating categories are collapsed into one number per category, and issuers change terms often. Every rate, fee and point value is editable per card; check them against your current terms.
- **Points are compared in dollars.** A card's return is `earn rate × cents per point`, so a 3x card valued at 1.25¢ counts as 3.75% back.
- **Spending = card transactions + paid bills.** A bill counts toward spending and budgets once it is marked paid.
- **Contribution limits** on 401(k), Roth IRA and HSA are the 2026 under-50 figures in `src/lib/meta.ts`.
- **Net worth between balance updates is estimated.** Each account stores dated balances; the value on any other day is a straight line between the two nearest ones.
- **Motion** follows the design-engineering skill pack in `.agents/skills/` (installed with `npx skills add emilkowalski/skill`). What animates, what deliberately does not, and the exact timings are in `docs/changes/0.3.0-motion.md`. Charts and page-to-page navigation stay still on purpose.
- **Colors** come from four brand values defined at the top of `src/index.css`: navy `#1A1F28` (page), gold `#C3A06A` (accent), muted blue `#4C5974` (quiet structure) and cream `#CDCDB6` (text). Change them there to re-theme the app.
- **Chart colors** are a fixed eight-color order led by a gold, checked for colorblind separation against the panel color. Categories keep their color under any filter; smaller categories fold into "Everything else", drawn in the muted blue.

## Version history

See [CHANGELOG.md](CHANGELOG.md). Each push adds a row there and a write-up in `docs/changes/`.

## Ideas for next steps

- Bank and card sync (e.g. Plaid) or CSV/OFX import instead of manual entry
- Accounts and sign-in with cloud sync
- Savings goals, debt payoff planner, recurring-transaction detection
- Holdings-level investment tracking with live prices
- Card details such as statement credits, sign-up bonuses and spending caps
- Alerts for bills due and budgets close to their limit
